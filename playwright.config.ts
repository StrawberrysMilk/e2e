import { defineConfig, devices } from '@playwright/test';
import { env, hasAuthStateFile, WEB_APPS } from '@/config/env';

// 从 config/apps.ts 自动生成所有已注册 Web 系统的 Project（新增系统无需改动默认配置）
const webProjects = Object.values(WEB_APPS).map((app) => ({
  name: app.id,
  testDir: app.testDir,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL: app.baseUrl,
    ...(hasAuthStateFile(app.authStatePath)
      ? { storageState: app.authStatePath }
      : {}),
  },
}));

export default defineConfig({
  testDir: './apps',
  fullyParallel: false,
  forbidOnly: env.isCI,
  retries: env.isCI ? 2 : 0,
  workers: env.isCI ? 2 : 1,
  timeout: env.testTimeoutMs,
  expect: {
    timeout: env.expectTimeoutMs,
  },

  // 失败取证与中间产物统一收拢到 reports/ 目录
  outputDir: 'reports/test-results',

  // 双报告输出：Playwright HTML 报告（含 Trace） + Allure 报告（支持多端汇总）
  reporter: [
    ['list'],
    [
      'html',
      {
        outputFolder: 'reports/playwright-html',
        open: 'never',
      },
    ],
    [
      'allure-playwright',
      {
        resultsDir: 'reports/allure-results',
        detail: true,
        suiteTitle: true,
        environmentInfo: {
          TEST_ENV: env.testEnv,
          REGISTERED_WEB_APPS: Object.keys(WEB_APPS).join(', '),
          NODE_VERSION: process.version,
        },
      },
    ],
  ],

  use: {
    headless: env.headless,
    actionTimeout: env.actionTimeoutMs,
    navigationTimeout: 30_000,
    ignoreHTTPSErrors: true,
    // 失败自动取证：截图、录屏、完整 Trace 回放
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  },

  // 多端 Project 编排（后续 Web 系统直接追加到 config/apps.ts 即可自动生效）
  projects: [
    ...webProjects,
    {
      name: 'h5-mobile',
      testDir: './apps/h5/tests',
      use: {
        ...devices['iPhone 13'],
        baseURL: env.h5BaseUrl,
      },
    },
    {
      name: 'app-android',
      testDir: './apps/app/tests',
      // Android 原生用例通过 core/adapters/android-adb.adapter.ts 驱动设备，无需拉起浏览器
    },
  ],
});
