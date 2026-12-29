import { test, expect } from '@/core/fixtures/base.fixture';
import { getWebAppConfig, hasAuthStateFile } from '@/config/env';
import { applyAllureMeta } from '@/core/helpers/allure.helper';
import {
  clearSearchAndReload,
  getPaginationTotal,
  getPaginationTotalOrZero,
  mainArea,
  openSidebarSubmenu,
  searchByKeyword,
  waitForActiveTab,
  waitForLayoutReady,
  waitForTableReady,
} from '@/core/antd';
import { keywordSearchInput } from '@/apps/web-chronic-disease/locators/health-record.locators';
import {
  expectChronicAuthenticated,
  gotoChronicWelcome,
} from '@/apps/web-chronic-disease/flows/welcome.flow';
import { expectChronicListLoaded } from '@/apps/web-chronic-disease/flows/health-record.flow';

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

    await gotoChronicWelcome(page);
    await expectChronicAuthenticated(page);
    await waitForLayoutReady(page);
  });

  test('进入高血压专病管理列表后首屏在管记录正常加载 @smoke', async ({ page }) => {
    const area = mainArea(page);

    await test.step('从左侧「专病人群管理 -> 高血压专病管理」打开列表', async () => {
      await openSidebarSubmenu(page, '专病人群管理', '高血压专病管理');
      await waitForActiveTab(page, '高血压专病管理');
    });

    await test.step('校验列表路由、首屏数据行与分页总数', async () => {
      await expectChronicListLoaded(page, /\/gxygl/);
      expect(await getPaginationTotal(area)).toBeGreaterThan(0);
    });
  });

  test('高血压专病列表按不存在的关键字查询返回空结果，清空后可恢复', async ({ page, runId }) => {
    const area = mainArea(page);
    const input = keywordSearchInput(area);

    await openSidebarSubmenu(page, '专病人群管理', '高血压专病管理');
    await expectChronicListLoaded(page, /\/gxygl/);
    const initialTotal = await getPaginationTotal(area);

    await test.step('搜索不存在的唯一测试关键字应返回空结果', async () => {
      await searchByKeyword(area, input, `不存在_${runId}`);
      await expect
        .poll(() => getPaginationTotalOrZero(area), { timeout: 15_000 })
        .toBe(0);
    });

    await test.step('清空关键字并重新查询，验证恢复初始总数', async () => {
      await clearSearchAndReload(area, input);
      await expect
        .poll(() => getPaginationTotal(area), { timeout: 15_000 })
        .toBe(initialTotal);
    });
  });

  test('专病人群管理下可切换至糖尿病专病管理列表并正常渲染', async ({ page }) => {
    const area = mainArea(page);

    await openSidebarSubmenu(page, '专病人群管理', '糖尿病专病管理');
    await waitForActiveTab(page, '糖尿病专病管理');
    await waitForTableReady(area, 20_000);
    expect(await getPaginationTotalOrZero(area)).toBeGreaterThanOrEqual(0);
  });
});
