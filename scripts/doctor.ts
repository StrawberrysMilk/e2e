import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WEB_APPS, hasAuthStateFile } from '../config/apps';
import { createAndroidDevice } from '../core/adapters/android-adb.adapter';

const execFileAsync = promisify(execFile);

type CheckStatus = 'OK' | 'WARN' | 'FAIL';

interface CheckResult {
  name: string;
  status: CheckStatus;
  detail: string;
}

const results: CheckResult[] = [];

function record(name: string, status: CheckStatus, detail: string): void {
  results.push({ name, status, detail });
}

async function checkCommand(cmd: string, args: string[]): Promise<{ ok: boolean; output: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 8_000 });
    return { ok: true, output: (stdout || stderr).trim().split(/\r?\n/)[0] || 'available' };
  } catch (err) {
    return { ok: false, output: err instanceof Error ? err.message.split(/\r?\n/)[0] : String(err) };
  }
}

async function checkHttpReachable(url: string): Promise<{ ok: boolean; detail: string }> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(6_000),
    });
    const ok = res.status >= 200 && res.status < 500;
    return { ok, detail: `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
}

function inspectAuthFile(filePath: string): { status: CheckStatus; detail: string } {
  if (!hasAuthStateFile(filePath)) {
    return { status: 'WARN', detail: `缺失（请执行 pnpm auth:save 保存）: ${filePath}` };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as {
      cookies?: Array<{ expires?: number }>;
      origins?: unknown[];
    };
    const nowSec = Math.floor(Date.now() / 1000);
    const cookies = raw.cookies ?? [];
    const expiredCookies = cookies.filter(
      (c) => typeof c.expires === 'number' && c.expires > 0 && c.expires < nowSec
    );
    if (cookies.length > 0 && expiredCookies.length === cookies.length) {
      return { status: 'WARN', detail: `所有 Cookie 已过期（${cookies.length} 个），请重新保存登录态` };
    }
    return {
      status: 'OK',
      detail: `有效（cookies=${cookies.length}, origins=${(raw.origins ?? []).length}, expired=${expiredCookies.length}）`,
    };
  } catch (err) {
    return { status: 'FAIL', detail: `JSON 解析失败: ${err instanceof Error ? err.message : String(err)}` };
  }
}

async function main(): Promise<void> {
  // 1. Node 与 Java / Allure 环境
  record('Node.js', 'OK', process.version);

  const java = await checkCommand('java', ['-version']);
  record('Java (Allure 依赖)', java.ok ? 'OK' : 'WARN', java.output);

  // 2. 所有已注册 Web 系统（连通性 + 独立登录态健康度）
  for (const app of Object.values(WEB_APPS)) {
    const reach = await checkHttpReachable(`${app.baseUrl}${app.authEntryPath}`);
    record(`Web 连通性 [${app.id}]`, reach.ok ? 'OK' : 'FAIL', `${app.baseUrl}${app.authEntryPath} -> ${reach.detail}`);

    const auth = inspectAuthFile(app.authStatePath);
    record(`Web 登录态 [${app.id}]`, auth.status, auth.detail);
  }

  // 3. Android ADB 与模拟器状态
  const android = createAndroidDevice({ packageName: process.env.APP_ESTEEM_PACKAGE || 'com.zly.esteem' });
  try {
    const devices = await android.listOnlineDevices();
    if (devices.length === 0) {
      record('Android 设备/模拟器', 'WARN', '未检测到在线设备（运行 pnpm test:app 前请先启动模拟器）');
    } else {
      record('Android 设备/模拟器', 'OK', `在线: ${devices.join(', ')}`);
    }
  } catch (err) {
    record(
      'Android 设备/模拟器',
      'WARN',
      `adb 不可用: ${err instanceof Error ? err.message.split(/\r?\n/)[0] : String(err)}`
    );
  }

  // 输出格式化汇总
  console.log('\n=== YST_e2e 环境预检报告 (pnpm doctor) ===\n');
  const iconMap: Record<CheckStatus, string> = { OK: '✅', WARN: '⚠️', FAIL: '❌' };
  for (const r of results) {
    console.log(`${iconMap[r.status]} [${r.status.padEnd(4)}] ${r.name}: ${r.detail}`);
  }

  const failCount = results.filter((r) => r.status === 'FAIL').length;
  const warnCount = results.filter((r) => r.status === 'WARN').length;
  console.log(`\n汇总: ${results.length} 项检查 | FAIL=${failCount} | WARN=${warnCount}\n`);

  if (failCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[doctor] 预检执行失败:', err);
  process.exit(1);
});
