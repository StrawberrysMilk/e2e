import { test, expect } from '../../../core/fixtures/base.fixture';
import { getWebAppConfig, hasAuthStateFile } from '../../../config/env';
import { applyAllureMeta } from '../../../core/helpers/allure.helper';
import { ChronicDiseaseLayoutPage } from '../pages/layout.page';
import { ChronicDiseaseWelcomePage } from '../pages/welcome.page';
import { ChronicListPage } from '../pages/list.page';

const appConfig = getWebAppConfig('web-chronic-disease');

test.describe('县域慢病管理中心系统 - 筛查管理 @chronic-screening', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    testInfo.skip(
      !hasAuthStateFile(appConfig.authStatePath),
      `未检测到本地登录态文件（${appConfig.authStatePath}），请先运行 \`pnpm auth:save:chronic\` 手工登录一次。`
    );

    await applyAllureMeta({
      platform: 'Web',
      feature: '县域慢病管理中心系统 / 筛查管理',
      story: '风险评估管理与筛查核心入口验证',
      severity: 'critical',
    });

    const welcome = new ChronicDiseaseWelcomePage(page);
    const layout = new ChronicDiseaseLayoutPage(page);
    await welcome.goto();
    await welcome.expectAuthenticated();
    await layout.expectReady();
  });

  test('进入风险评估管理列表，筛选区与核心操作按钮正常展示 @smoke', async ({ page }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const list = new ChronicListPage(page);

    await test.step('从左侧「筛查管理 -> 风险评估管理」打开页面', async () => {
      await layout.openSidebarSubmenu('筛查管理', '风险评估管理');
      await layout.expectActiveTab('风险评估管理');
    });

    await test.step('验证列表路由、查询条件、筛查评估按钮与表格就绪', async () => {
      await list.expectLoaded(/\/wjsclb/, false);
      await expect(list.mainArea.getByRole('button', { name: /筛查评估/ }).first()).toBeVisible();
      await expect(list.mainArea.getByText('评估时间', { exact: false }).first()).toBeVisible();
      const total = await list.getPaginationTotalOrZero();
      expect(total).toBeGreaterThanOrEqual(0);
    });
  });

  test('筛查管理下可正常切换至待筛查人员与慢病筛查任务页', async ({ page }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const list = new ChronicListPage(page);

    await test.step('打开「待筛查人员」并确认标签页激活与表格就绪', async () => {
      await layout.openSidebarSubmenu('筛查管理', '待筛查人员');
      await layout.expectActiveTab('待筛查人员');
      await list.antd.waitForTableReady(list.mainArea, 20_000);
    });

    await test.step('切换至「慢病筛查任务」并确认页面正常加载', async () => {
      await layout.openSidebarSubmenu('筛查管理', '慢病筛查任务');
      await layout.expectActiveTab('慢病筛查任务');
      await list.antd.waitForTableReady(list.mainArea, 20_000);
    });
  });
});
