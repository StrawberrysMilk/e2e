import { test, expect } from '@/core/fixtures/base.fixture';
import { getWebAppConfig, hasAuthStateFile } from '@/config/env';
import { applyAllureMeta } from '@/core/helpers/allure.helper';
import {
  sidebarMenu,
  switchTopModule,
  waitForLayoutReady,
} from '@/core/antd';
import { statsOverviewHeading } from '@/apps/web-chronic-disease/locators/welcome.locators';
import {
  expectChronicAuthenticated,
  expectChronicCoreWidgetsVisible,
  gotoChronicWelcome,
  refreshChronicStats,
  selectScreeningDisease,
} from '@/apps/web-chronic-disease/flows/welcome.flow';

const appConfig = getWebAppConfig('web-chronic-disease');

test.describe('县域慢病管理中心系统 - 首页工作台冒烟 @smoke', () => {
  test.beforeEach(async ({}, testInfo) => {
    testInfo.skip(
      !hasAuthStateFile(appConfig.authStatePath),
      `未检测到本地登录态文件（${appConfig.authStatePath}），请先运行 \`pnpm auth:save:chronic\` 手工登录一次保存登录态。`
    );

    await applyAllureMeta({
      platform: 'Web',
      feature: '县域慢病管理中心系统 / 首页工作台',
      story: '工作台加载与核心组件冒烟',
      severity: 'blocker',
    });
  });

  test('已登录管理员访问工作台可正常看到主导航与核心统计卡片', async ({ page }) => {
    await test.step('打开首页工作台并确认免登复用生效', async () => {
      await gotoChronicWelcome(page);
      await expectChronicAuthenticated(page);
    });

    await test.step('验证主框架与首页五大核心区域展示完整', async () => {
      await waitForLayoutReady(page);
      await expectChronicCoreWidgetsVisible(page);
      await expect(page.getByText('档案总数', { exact: false }).first()).toBeVisible();
    });
  });

  test('工作台支持切换顶部模块、筛选待筛查病种并刷新统计概览', async ({ page }) => {
    await gotoChronicWelcome(page);
    await expectChronicAuthenticated(page);
    await waitForLayoutReady(page);

    await test.step('切换顶部模块「统计中心」后再切回「业务管理」', async () => {
      await switchTopModule(page, '统计中心');
      await switchTopModule(page, '业务管理');
      await expect(sidebarMenu(page).getByText('档案管理').first()).toBeVisible();
    });

    await test.step('切换待筛查病种筛选为「高血压」并执行统计刷新', async () => {
      await selectScreeningDisease(page, '高血压');
      await refreshChronicStats(page);
      await expect(page).toHaveURL(/\/welcome/);
      await expect(statsOverviewHeading(page)).toBeVisible();
    });
  });
});
