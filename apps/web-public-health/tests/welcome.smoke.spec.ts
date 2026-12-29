import { test, expect } from '@/core/fixtures/base.fixture';
import { hasWebAuthState } from '@/config/env';
import { applyAllureMeta } from '@/core/helpers/allure.helper';
import {
  sidebarMenu,
  switchTopModule,
  waitForLayoutReady,
} from '@/core/antd';
import { serviceReminderHeading } from '@/apps/web-public-health/locators/welcome.locators';
import {
  expectAuthenticated,
  expectCoreWidgetsVisible,
  gotoWelcome,
  refreshServiceReminders,
} from '@/apps/web-public-health/flows/welcome.flow';

test.describe('区域公共卫生系统 - 首页工作台冒烟 @smoke', () => {
  test.beforeEach(async ({}, testInfo) => {
    testInfo.skip(
      !hasWebAuthState(),
      '未检测到本地登录态文件（.auth/web-admin.json），请先运行 `pnpm auth:save` 手工登录一次保存登录态。'
    );
    await applyAllureMeta({
      platform: 'Web',
      feature: '区域公共卫生系统 / 首页工作台',
      story: '工作台加载与主导航冒烟',
      severity: 'blocker',
    });
  });

  test('已登录管理员访问工作台可正常看到主导航与核心卡片', async ({ page }) => {
    await test.step('打开首页工作台并确认免登复用生效', async () => {
      await gotoWelcome(page);
      await expectAuthenticated(page);
    });

    await test.step('验证主框架与首页核心业务区域展示完整', async () => {
      await waitForLayoutReady(page);
      await expectCoreWidgetsVisible(page);
      await expect(page.getByText('待处理业务汇总')).toBeVisible();
    });
  });

  test('工作台支持切换顶部一级业务模块并刷新服务提醒', async ({ page }) => {
    await gotoWelcome(page);
    await expectAuthenticated(page);
    await waitForLayoutReady(page);

    await test.step('切换顶部模块「疾病管理」后再切回「档案管理」', async () => {
      await switchTopModule(page, '疾病管理');
      await switchTopModule(page, '档案管理');
      await expect(sidebarMenu(page).getByText('健康档案').first()).toBeVisible();
    });

    await test.step('点击刷新服务提醒，页面保持可用且无异常跳转', async () => {
      await refreshServiceReminders(page);
      await expect(page).toHaveURL(/\/welcome/);
      await expect(serviceReminderHeading(page)).toBeVisible();
    });
  });
});
