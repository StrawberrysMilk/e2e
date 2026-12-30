import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { getWebAppConfig } from '@/config/apps';

interface StorageOriginItem {
  name: string;
  value: string;
}

interface StorageStateFile {
  cookies: unknown[];
  origins: Array<{
    origin: string;
    localStorage: StorageOriginItem[];
  }>;
}

const PUBLIC_HEALTH_AES_KEY = Buffer.from('C0D2ACC1205B4028A4888CAC475FBE35', 'utf8');
const CHRONIC_DISEASE_AES_KEY = Buffer.from('GVvVJyrsFRKms8XKhwfwpgB47DtIaZ2p', 'utf8');
const CHRONIC_DISEASE_AES_IV = Buffer.from('4XEUxWxkTSGcEZxe', 'utf8');
const DEFAULT_EXPIRE_MS = 7 * 24 * 60 * 60 * 1000;

function encryptAesEcb(plain: string, key: Buffer): string {
  const cipher = crypto.createCipheriv('aes-256-ecb', key, null);
  cipher.setAutoPadding(true);
  return Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]).toString('base64');
}

function decryptAesEcb(base64Cipher: string, key: Buffer): string {
  const decipher = crypto.createDecipheriv('aes-256-ecb', key, null);
  decipher.setAutoPadding(true);
  return Buffer.concat([decipher.update(Buffer.from(base64Cipher, 'base64')), decipher.final()]).toString('utf8');
}

function encryptAesCbc(plain: string, key: Buffer, iv: Buffer): string {
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  cipher.setAutoPadding(true);
  return Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]).toString('base64');
}

function decryptAesCbc(base64Cipher: string, key: Buffer, iv: Buffer): string {
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  decipher.setAutoPadding(true);
  return Buffer.concat([decipher.update(Buffer.from(base64Cipher, 'base64')), decipher.final()]).toString('utf8');
}

function wrapVueLs(value: unknown, expireMs = DEFAULT_EXPIRE_MS): string {
  return JSON.stringify({
    value,
    expire: Date.now() + expireMs,
  });
}

function readExistingState(filePath: string, origin: string): StorageStateFile {
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as StorageStateFile;
      if (parsed && Array.isArray(parsed.origins)) {
        return parsed;
      }
    } catch {
      // 损坏时重建
    }
  }
  return {
    cookies: [],
    origins: [{ origin, localStorage: [] }],
  };
}

function upsertLocalStorage(
  state: StorageStateFile,
  origin: string,
  entries: Record<string, string>
): StorageStateFile {
  let target = state.origins.find((item) => item.origin === origin);
  if (!target) {
    target = { origin, localStorage: [] };
    state.origins.push(target);
  }
  const map = new Map<string, string>();
  for (const item of target.localStorage) {
    map.set(item.name, item.value);
  }
  for (const [k, v] of Object.entries(entries)) {
    map.set(k, v);
  }
  target.localStorage = Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  return state;
}

function saveState(filePath: string, state: StorageStateFile): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf8');
}

function parseAppTargets(argv: string[]): string[] {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--app=')) {
      const val = arg.slice('--app='.length).trim();
      return val === 'all' ? ['web-public-health', 'web-chronic-disease'] : [val];
    }
    if (arg === '--app' && argv[i + 1]) {
      const val = argv[i + 1].trim();
      return val === 'all' ? ['web-public-health', 'web-chronic-disease'] : [val];
    }
  }
  return ['web-public-health', 'web-chronic-disease'];
}

async function refreshPublicHealth(): Promise<void> {
  const cfg = getWebAppConfig('web-public-health');
  const gh = process.env.WEB_PUBLIC_HEALTH_USERNAME;
  const mm = process.env.WEB_PUBLIC_HEALTH_PASSWORD;
  if (!gh || !mm) {
    console.log('[auth:refresh] web-public-health 跳过：未配置 WEB_PUBLIC_HEALTH_USERNAME / PASSWORD');
    return;
  }

  const payload = {
    gh,
    mm,
    password: mm,
    verificationCode: '123',
    ISWEB: true,
    UKEY: '',
    Objects: { pramInfo: { gh, mm, password: mm, verificationCode: '123' } },
  };
  const body = JSON.stringify({
    RSASTR: encryptAesEcb(JSON.stringify(payload), PUBLIC_HEALTH_AES_KEY),
    ISWEB: true,
  });

  const res = await fetch(`${cfg.baseUrl}/api/api/Login/GetLoginUserInfo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`web-public-health 登录接口返回 HTTP ${res.status}`);
  }

  const rawText = (await res.text()).replace(/^"|"$/g, '').trim();
  const envelope = JSON.parse(decryptAesEcb(rawText, PUBLIC_HEALTH_AES_KEY)) as {
    success?: boolean;
    state?: boolean;
    code?: number;
    message?: string | null;
    data?: string;
  };
  if (!envelope.success && !envelope.state) {
    throw new Error(`web-public-health 登录失败：${envelope.message || `code=${envelope.code}`}`);
  }
  if (!envelope.data) {
    throw new Error('web-public-health 登录响应缺少 data 字段');
  }

  const unzipped = zlib.gunzipSync(Buffer.from(envelope.data, 'base64')).toString('utf8');
  const inner = JSON.parse(unzipped) as {
    token?: string;
    jti?: string;
    loginInfo?: Record<string, unknown>;
    loginOutput?: Record<string, unknown>;
  };
  if (!inner.token) {
    throw new Error('web-public-health 登录响应解压后缺少 token');
  }

  const state = readExistingState(cfg.authStatePath, cfg.baseUrl);
  const updates: Record<string, string> = {
    'pro__Access-Token': wrapVueLs(inner.token),
  };
  if (inner.jti) {
    updates['pro__Access-JTI'] = wrapVueLs(inner.jti);
  }
  if (inner.loginInfo) {
    // 与前端登录逻辑一致：删除密码字段后再写入 LOGIN_INFO，避免敏感值落盘
    const safeLoginInfo = { ...inner.loginInfo };
    delete safeLoginInfo.mm;
    updates['pro__LOGIN_INFO'] = wrapVueLs(JSON.stringify(safeLoginInfo));
  }
  if (inner.loginOutput) {
    updates['pro__LOGIN_userInfo'] = wrapVueLs(inner.loginOutput);
    if (inner.loginOutput.menus) {
      updates['pro__LOGIN_Menus'] = wrapVueLs(inner.loginOutput.menus);
    }
    if (inner.loginOutput.adminType !== undefined) {
      updates['pro__ADMINTYPE'] = wrapVueLs(inner.loginOutput.adminType);
    }
  }

  upsertLocalStorage(state, cfg.baseUrl, updates);
  saveState(cfg.authStatePath, state);
  console.log(`[auth:refresh] web-public-health 登录态已刷新 -> ${cfg.authStatePath}`);
}

async function refreshChronicDisease(): Promise<void> {
  const cfg = getWebAppConfig('web-chronic-disease');
  const account = process.env.WEB_CHRONIC_DISEASE_USERNAME;
  const password = process.env.WEB_CHRONIC_DISEASE_PASSWORD;
  if (!account || !password) {
    console.log('[auth:refresh] web-chronic-disease 跳过：未配置 WEB_CHRONIC_DISEASE_USERNAME / PASSWORD');
    return;
  }

  const payload = {
    account,
    password,
    verificationCode: '123',
  };
  const encryptedBody = encryptAesCbc(
    JSON.stringify(payload),
    CHRONIC_DISEASE_AES_KEY,
    CHRONIC_DISEASE_AES_IV
  );

  const res = await fetch(`${cfg.baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: encryptedBody,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`web-chronic-disease 登录接口返回 HTTP ${res.status}`);
  }

  const rawText = (await res.text()).replace(/^"|"$/g, '').trim();
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    parsed = JSON.parse(
      decryptAesCbc(rawText, CHRONIC_DISEASE_AES_KEY, CHRONIC_DISEASE_AES_IV)
    ) as Record<string, unknown>;
  }

  const result = (parsed.result || parsed.data || parsed) as Record<string, unknown>;
  const token = (result.token || result.accessToken || parsed.token) as string | undefined;
  if (!token) {
    throw new Error(
      `web-chronic-disease 登录响应未找到 token (message=${String(parsed.message ?? parsed.msg ?? '')})`
    );
  }

  const state = readExistingState(cfg.authStatePath, cfg.baseUrl);
  const updates: Record<string, string> = {
    'pro__Access-Token': wrapVueLs(token),
  };
  upsertLocalStorage(state, cfg.baseUrl, updates);
  saveState(cfg.authStatePath, state);
  console.log(`[auth:refresh] web-chronic-disease 登录态已刷新 -> ${cfg.authStatePath}`);
}

async function main(): Promise<void> {
  const targets = parseAppTargets(process.argv.slice(2));
  let hasError = false;
  for (const target of targets) {
    try {
      if (target === 'web-public-health') {
        await refreshPublicHealth();
      } else if (target === 'web-chronic-disease') {
        await refreshChronicDisease();
      } else {
        console.warn(`[auth:refresh] 暂不支持自动刷新的系统: ${target}`);
      }
    } catch (error) {
      hasError = true;
      const msg = error instanceof Error ? error.message : String(error);
      console.error(`[auth:refresh] ${target} 刷新失败（保留原文件）: ${msg}`);
    }
  }
  if (hasError && process.argv.includes('--strict')) {
    process.exitCode = 1;
  }
}

void main();
