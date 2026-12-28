import { test, expect } from '../../../core/fixtures/base.fixture';
import { getWebAppConfig, hasAuthStateFile } from '../../../config/env';
import { applyAllureMeta } from '../../../core/helpers/allure.helper';
import { ChronicDiseaseLayoutPage } from '../pages/layout.page';
import { ChronicDiseaseWelcomePage } from '../pages/welcome.page';
import { ChronicListPage } from '../pages/list.page';

const appConfig = getWebAppConfig('web-chronic-disease');

test.describe('县域慢病管理中心系统 - 专病人群管理 @chronic-disease', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    testInfo.skip(
      !hasAuthStateFile(appConfig.authStatePath),
      `未检测到本地登录态文件（${appConfig.authStatePath}），请先运行 \`pnpm auth:save:chronic\` 手工登录一次。`
    );

    await applyAllureMeta({
      platform: 'Web',
      feature: '县域慢病管理中心系统 / 专病人群管理',
      story: '高血压与糖尿病专病列表加载与筛选验证',
      severity: 'critical',
    });

    const welcome = new ChronicDiseaseWelcomePage(page);
    const layout = new ChronicDiseaseLayoutPage(page);
    await welcome.goto();
    await welcome.expectAuthenticated();
    await layout.expectReady();
  });

  test('进入高血压专病管理列表后首屏在管记录正常加载 @smoke', async ({ page }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const list = new ChronicListPage(page);

    await test.step('从左侧「专病人群管理 -> 高血压专病管理」打开列表', async () => {
      await layout.openSidebarSubmenu('专病人群管理', '高血压专病管理');
      await layout.expectActiveTab('高血压专病管理');
    });

    await test.step('校验列表路由、首屏数据行与分页总数', async () => {
      await list.expectLoaded(/\/gxygl/);
      const total = await list.getPaginationTotal();
      expect(total).toBeGreaterThan(0);
    });
  });

  test('高血压专病列表按不存在的关键字查询返回空结果，清空后可恢复', async ({ page, runId }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const list = new ChronicListPage(page);

    await layout.openSidebarSubmenu('专病人群管理', '高血压专病管理');
    await list.expectLoaded(/\/gxygl/);
    const initialTotal = await list.getPaginationTotal();

    await test.step('搜索不存在的唯一测试关键字应返回空结果', async () => {
      await list.searchByKeyword(`不存在_${runId}`);
      await expect
        .poll(() => list.getPaginationTotalOrZero(), { timeout: 15_000 })
        .toBe(0);
    });

    await test.step('清空关键字并重新查询，验证恢复初始总数', async () => {
      await list.clearKeywordAndReload();
      await expect
        .poll(() => list.getPaginationTotal(), { timeout: 15_000 })
        .toBe(initialTotal);
    });
  });

  test('专病人群管理下可切换至糖尿病专病管理列表并正常渲染', async ({ page }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const list = new ChronicListPage(page);

    await layout.openSidebarSubmenu('专病人群管理', '糖尿病专病管理');
    await layout.expectActiveTab('糖尿病专病管理');
    await list.antd.waitForTableReady(list.mainArea, 20_000);
    const total = await list.getPaginationTotalOrZero();
    expect(total).toBeGreaterThanOrEqual(0);
  });
});
