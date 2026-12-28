import { test as base, expect } from '@playwright/test';
import { AntdHelper } from '../helpers/antd.helper';
import { createRunId } from '../helpers/data.helper';

type CleanupFn = () => Promise<void> | void;

export interface BaseFixtures {
  /** 本轮用例唯一标识，用于标记测试数据并在报告中定位 */
  runId: string;
  /** Ant Design 通用抗抖动与控件交互辅助 */
  antd: AntdHelper;
  /** 注册用例结束后的清理钩子（无论成功或失败均尝试回收） */
  registerCleanup: (fn: CleanupFn) => void;
}

export const test = base.extend<BaseFixtures>({
  runId: async ({}, use, testInfo) => {
    const id = createRunId(`w${testInfo.parallelIndex}`);
    await use(id);
  },

  antd: async ({ page }, use) => {
    await use(new AntdHelper(page));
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
        console.warn('[E2E Cleanup Warning]', error);
      }
    }
  },
});

export { expect };
