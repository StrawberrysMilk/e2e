import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { stdin as input, stdout as output } from 'node:process';
import { chromium } from '@playwright/test';
import { getWebAppConfig, WEB_APPS } from '../config/apps';

function parseAppId(argv: string[]): string {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--app=')) {
      return arg.slice('--app='.length).trim();
    }
    if (arg === '--app' && argv[i + 1]) {
      return argv[i + 1].trim();
    }
  }
  return process.env.E2E_APP || 'web-public-health';
}

/**
 * 手工登录一次并保存指定系统的登录态（Cookie + LocalStorage）
 *
 * 用法：
 * - 默认公卫系统：pnpm auth:save
 * - 指定其他已注册 Web 系统：pnpm auth:save -- --app=web-xxx
 *   每个系统使用独立环境变量与独立 .auth/<appId>.json 文件，互不覆盖。
 */
async function main() {
  const appId = parseAppId(process.argv.slice(2));
  const appConfig = getWebAppConfig(appId);
  const targetUrl = `${appConfig.baseUrl}${appConfig.authEntryPath}`;
  const authDir = path.dirname(appConfig.authStatePath);
  fs.mkdirSync(authDir, { recursive: true });

  console.log(`\n[auth:save] 目标系统: ${appConfig.label} (${appConfig.id})`);
  console.log(`[auth:save] 打开地址: ${targetUrl}`);
  console.log(`[auth:save] 保存路径: ${appConfig.authStatePath}`);
  console.log('[auth:save] 请在弹出的浏览器窗口中手工完成账号、密码与图形验证码登录。');
  console.log('[auth:save] 登录成功后会自动检测保存（也可直接按 Enter 手动保存）。\n');

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true,
    locale: 'zh-CN',
  });
  const page = await context.newPage();

  await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });

  const rl = readline.createInterface({ input, output });
  let closed = false;

  const waitManualEnter = new Promise<string>((resolve) => {
    rl.once('line', () => resolve('manual-enter'));
  });

  const waitDashboardReady = (async () => {
    if (appConfig.authReadyText) {
      await page
        .locator('.ant-layout-header')
        .first()
        .waitFor({ state: 'visible', timeout: 300_000 });
      await page
        .getByText(appConfig.authReadyText, { exact: false })
        .first()
        .waitFor({ state: 'visible', timeout: 300_000 });
      await page.waitForTimeout(2000);
      return 'auto-detected';
    }
    return new Promise<string>(() => {
      // 其他未配置就绪特征的系统，等待用户按 Enter 或关闭浏览器
    });
  })();

  const waitBrowserClosed = new Promise<string>((resolve) => {
    browser.once('disconnected', () => {
      closed = true;
      resolve('browser-closed');
    });
  });

  try {
    const trigger = await Promise.race([
      waitManualEnter,
      waitDashboardReady,
      waitBrowserClosed,
    ]);

    if (trigger === 'browser-closed' || closed) {
      console.error('[auth:save] 浏览器在保存登录态前被关闭，已取消。');
      process.exitCode = 1;
      return;
    }

    await context.storageState({ path: appConfig.authStatePath });
    console.log(
      `\n[auth:save] 登录态已保存到: ${appConfig.authStatePath} (触发方式: ${trigger})`
    );
    console.log(`[auth:save] 当前已注册系统: ${Object.keys(WEB_APPS).join(', ')}`);
    console.log(`[auth:save] 现在可以运行: pnpm exec playwright test --project=${appConfig.id}\n`);
  } finally {
    rl.close();
    if (!closed) {
      await browser.close();
    }
  }
}

main().catch((error) => {
  console.error('[auth:save] 保存登录态失败:', error);
  process.exit(1);
});
