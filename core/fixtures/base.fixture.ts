import { test as base, expect, type Page } from '@playwright/test';
import { createApiClient, type ApiClient } from '@/core/api';
import {
  attachDiagnosticsCollector,
  type DiagnosticsCollector,
} from '@/core/diagnostics/collector';
import { createRunId } from '@/core/helpers/data.helper';
import { markFailureCategory } from '@/core/helpers/allure.helper';

type CleanupFn = () => Promise<void> | void;

export interface BaseFixtures {
  /** 本轮用例唯一标识，用于标记测试数据并在报告中定位 */
  runId: string;
  /** 当前用例的运行时异常采集器（pageerror / console.error / HTTP >= 400） */
  diagnostics: DiagnosticsCollector;
  /** 复用当前浏览器上下文 Cookie 的轻量 API 客户端（按需用于造数/清理/预检） */
  api: ApiClient;
  /** 注册用例结束后的清理钩子（无论成功或失败均尝试回收） */
  registerCleanup: (fn: CleanupFn) => void;
}

const LOGIN_URL_PATTERN = /\/(login|signin|auth|sso)(\/|\?|$)/i;

/**
 * 登录态守卫：检查页面是否因 Cookie/Token 过期被重定向回登录页，
 * 避免后续报出难以理解的“元素找不到超时”。
 */
export async function assertSessionAlive(page: Page, appId?: string): Promise<void> {
  const currentUrl = page.url();
  if (LOGIN_URL_PATTERN.test(currentUrl)) {
    const saveCmd =
      appId && appId !== 'web-public-health'
        ? `pnpm auth:save -- --app=${appId}`
        : 'pnpm auth:save';
    const msg = `blocked(setup): 登录态已失效，当前被重定向到登录页 (${currentUrl})，请重新执行 \`${saveCmd}\``;
    await markFailureCategory('setup', msg);
    throw new Error(msg);
  }
}

export const test = base.extend<BaseFixtures>({
  runId: async ({}, use, testInfo) => {
    const id = createRunId(`w${testInfo.parallelIndex}`);
    await use(id);
  },

  diagnostics: [
    async ({ page }, use, testInfo) => {
      const collector = attachDiagnosticsCollector(page);
      await use(collector);

      const failed = testInfo.status !== testInfo.expectedStatus;
      if (failed || collector.hasErrors()) {
        await collector.attachToTestInfo(testInfo, failed).catch((err) => {
          console.warn('[Diagnostics Attach Warning]', err);
        });
      }
      collector.dispose();
    },
    { auto: true },
  ],

  api: async ({ context }, use, testInfo) => {
    const baseURL = testInfo.project.use.baseURL || '';
    const client = createApiClient({
      request: context.request,
      baseURL,
    });
    await use(client);
  },

  registerCleanup: async ({}, use) => {
    const cleanups: CleanupFn[] = [];
    await use((fn: CleanupFn) => {
      cleanups.push(fn);
    });

    // 逆序执行资源清理，记录清理异常但不掩盖主业务失败
    for (const fn of cleanups.reverse()) {
      try {
        await fn();
      } catch (error) {
        await markFailureCategory('cleanup', String(error)).catch(() => {});
        console.warn('[E2E Cleanup Warning]', error);
      }
    }
  },
});

export { expect };
