import path from 'node:path';
import dotenv from 'dotenv';
import { getWebAppConfig, hasAuthStateFile } from '@/config/apps';

// 优先加载本地 .env，不覆盖已注入的 CI 环境变量
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function toNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function toBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value.toLowerCase() === 'true';
}

const defaultWebApp = getWebAppConfig('web-public-health');

export const env = {
  testEnv: process.env.TEST_ENV || 'test',
  /** 保留既有字段以兼容现有调用；实际多系统配置统一在 config/apps.ts 中只增不改地维护 */
  webPublicHealthUrl: defaultWebApp.baseUrl,
  webAuthStatePath: defaultWebApp.authStatePath,
  h5BaseUrl: (
    process.env.H5_BASE_URL || 'http://40.142.195.226:30006'
  ).replace(/\/+$/, ''),
  testTimeoutMs: toNumber(process.env.TEST_TIMEOUT_MS, 60_000),
  actionTimeoutMs: toNumber(process.env.ACTION_TIMEOUT_MS, 15_000),
  expectTimeoutMs: toNumber(process.env.EXPECT_TIMEOUT_MS, 15_000),
  headless: toBoolean(process.env.HEADLESS, true),
  isCI: Boolean(process.env.CI),
} as const;

/**
 * 检查默认 Web 试点（web-public-health）登录态文件是否存在且非空
 */
export function hasWebAuthState(): boolean {
  return hasAuthStateFile(env.webAuthStatePath);
}

export { WEB_APPS, getWebAppConfig, hasAuthStateFile } from '@/config/apps';
