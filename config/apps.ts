import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

// 优先加载本地 .env，不覆盖已注入的 CI 环境变量
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export interface WebAppConfig {
  /** 应用唯一标识（与 playwright.config.ts 的 project name、apps/ 目录名保持一致） */
  id: string;
  /** 中文展示名称（用于日志提示与报告） */
  label: string;
  /** 业务系统根地址（从独立环境变量读取） */
  baseUrl: string;
  /** 手工保存登录态时默认打开的路径 */
  authEntryPath: string;
  /** 登录态文件绝对路径（独立文件，不同系统互不覆盖） */
  authStatePath: string;
  /** 对应 apps/ 下的用例目录 */
  testDir: string;
  /** 可选：手工登录完成后用于自动检测就绪的首页特征文案 */
  authReadyText?: string;
}

function normalizeUrl(raw: string): string {
  return raw.replace(/\/+$/, '');
}

function resolveAuthPath(raw: string): string {
  return path.resolve(process.cwd(), raw);
}

/**
 * 多 Web 系统独立配置注册表（只增不改）
 *
 * 接入新 Web 系统时：
 * 1. 在 .env 中新增独立变量（如 WEB_XXX_URL / WEB_XXX_AUTH_STATE_PATH），无需改动已有系统变量；
 * 2. 在下方 WEB_APPS 中追加一项配置即可自动获得独立登录态、独立 Project 与 `pnpm auth:save -- --app=web-xxx` 支持。
 */
export const WEB_APPS: Record<string, WebAppConfig> = {
  'web-public-health': {
    id: 'web-public-health',
    label: '区域公共卫生系统(测试)',
    baseUrl: normalizeUrl(
      process.env.WEB_PUBLIC_HEALTH_URL || 'http://40.142.195.226:30006'
    ),
    authEntryPath: process.env.WEB_PUBLIC_HEALTH_AUTH_ENTRY || '/welcome',
    authStatePath: resolveAuthPath(
      process.env.WEB_PUBLIC_HEALTH_AUTH_STATE_PATH ||
        process.env.WEB_AUTH_STATE_PATH ||
        '.auth/web-admin.json'
    ),
    testDir: './apps/web-public-health/tests',
    authReadyText: '快捷功能',
  },
  'web-chronic-disease': {
    id: 'web-chronic-disease',
    label: '县域慢病管理中心系统(测试)',
    baseUrl: normalizeUrl(
      process.env.WEB_CHRONIC_DISEASE_URL || 'http://10.207.42.120:30018'
    ),
    authEntryPath: process.env.WEB_CHRONIC_DISEASE_AUTH_ENTRY || '/welcome',
    authStatePath: resolveAuthPath(
      process.env.WEB_CHRONIC_DISEASE_AUTH_STATE_PATH || '.auth/web-chronic-disease.json'
    ),
    testDir: './apps/web-chronic-disease/tests',
    authReadyText: '数据统计概览',
  },
};

/**
 * 获取指定 Web 系统配置；未注册时直接抛出清晰错误
 */
export function getWebAppConfig(appId: string): WebAppConfig {
  const config = WEB_APPS[appId];
  if (!config) {
    const available = Object.keys(WEB_APPS).join(', ');
    throw new Error(`未找到 Web 系统配置 "${appId}"。当前已注册: ${available}`);
  }
  return config;
}

/**
 * 检查某个登录态文件是否存在且非空
 */
export function hasAuthStateFile(filePath: string): boolean {
  if (!fs.existsSync(filePath)) {
    return false;
  }
  const stat = fs.statSync(filePath);
  return stat.isFile() && stat.size > 2;
}
