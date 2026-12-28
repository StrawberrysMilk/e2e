import { test, expect } from '../../../core/fixtures/base.fixture';
import { getWebAppConfig, hasAuthStateFile } from '../../../config/env';
import { applyAllureMeta } from '../../../core/helpers/allure.helper';
import { ChronicDiseaseLayoutPage } from '../pages/layout.page';
import { ChronicDiseaseWelcomePage } from '../pages/welcome.page';
import { ChronicHealthRecordPage } from '../pages/health-record.page';

const appConfig = getWebAppConfig('web-chronic-disease');

test.describe('县域慢病管理中心系统 - 健康档案列表功能 @chronic-record', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    testInfo.skip(
      !hasAuthStateFile(appConfig.authStatePath),
      `未检测到本地登录态文件（${appConfig.authStatePath}），请先运行 \`pnpm auth:save:chronic\` 手工登录一次。`
    );

    await applyAllureMeta({
      platform: 'Web',
      feature: '县域慢病管理中心系统 / 档案管理',
      story: '健康档案列表检索、筛选、弹窗校验与操作入口',
      severity: 'critical',
    });

    const welcome = new ChronicDiseaseWelcomePage(page);
    const layout = new ChronicDiseaseLayoutPage(page);
    await welcome.goto();
    await welcome.expectAuthenticated();
    await layout.expectReady();
  });

  test('进入健康档案列表后首屏数据、筛选区与分页正常展示 @smoke', async ({ page }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const recordPage = new ChronicHealthRecordPage(page);

    await test.step('从左侧「档案管理 -> 健康档案列表」打开页面', async () => {
      await layout.openSidebarSubmenu('档案管理', '健康档案列表');
      await layout.expectActiveTab('健康档案列表');
    });

    await test.step('校验列表路由、首屏数据行、分页总数与筛选控件', async () => {
      await recordPage.expectHealthRecordListLoaded();
      const total = await recordPage.getPaginationTotal();
      expect(total).toBeGreaterThan(0);

      await expect(recordPage.mainArea.getByText('档案完整', { exact: false }).first()).toBeVisible();
      await expect(recordPage.mainArea.getByText('管理级别', { exact: false }).first()).toBeVisible();
      await expect(recordPage.mainArea.getByText('档案管理情况', { exact: false }).first()).toBeVisible();
    });
  });

  test('从首行编辑弹窗读取真实姓名/证件号并验证回填完整，取消不修改数据', async ({ page }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const recordPage = new ChronicHealthRecordPage(page);

    await layout.openSidebarSubmenu('档案管理', '健康档案列表');
    await recordPage.expectHealthRecordListLoaded();

    const modal = await test.step('打开首行「编辑」弹窗', async () => {
      return await recordPage.openFirstRowEditModal();
    });

    await test.step('核验关键基础字段已回填非空值', async () => {
      const snapshot = await recordPage.readEditModalSnapshot(modal);
      expect(snapshot.name.length).toBeGreaterThan(0);
      expect(snapshot.idCard.length).toBeGreaterThanOrEqual(8);
    });

    await test.step('点击取消安全关闭弹窗，不修改原记录', async () => {
      await recordPage.closeActiveModalSafely(modal);
      await expect(page).toHaveURL(/\/mbjkdalb/);
    });
  });

  test('按真实档案姓名精确查询可命中目标记录，按不存在关键字返回空，清空后恢复全量', async ({
    page,
    runId,
  }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const recordPage = new ChronicHealthRecordPage(page);

    await layout.openSidebarSubmenu('档案管理', '健康档案列表');
    await recordPage.expectHealthRecordListLoaded();
    const initialTotal = await recordPage.getPaginationTotal();

    // 从首行编辑弹窗读取未脱敏的真实姓名作为已知输入（列表内姓名通常脱敏）
    const editModal = await recordPage.openFirstRowEditModal();
    const snapshot = await recordPage.readEditModalSnapshot(editModal);
    await recordPage.closeActiveModalSafely(editModal);
    expect(snapshot.name.length).toBeGreaterThan(0);

    await test.step(`按真实姓名「${snapshot.name}」精确查询并验证命中`, async () => {
      await recordPage.searchByKeyword(snapshot.name);
      await expect
        .poll(() => recordPage.getPaginationTotalOrZero(), { timeout: 15_000 })
        .toBeGreaterThanOrEqual(1);
      expect(await recordPage.getPaginationTotal()).toBeLessThanOrEqual(initialTotal);
    });

    await test.step('搜索不存在的唯一测试关键字应返回空结果', async () => {
      await recordPage.searchByKeyword(`不存在_${runId}`);
      await expect
        .poll(() => recordPage.getPaginationTotalOrZero(), { timeout: 15_000 })
        .toBe(0);
    });

    await test.step('清空关键字并重新查询，验证恢复初始总数', async () => {
      await recordPage.clearKeywordAndReload();
      await expect
        .poll(() => recordPage.getPaginationTotal(), { timeout: 15_000 })
        .toBe(initialTotal);
    });
  });

  test('新建个人基本信息未填必填项时应拦截提交并给出校验提示', async ({ page, antd }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const recordPage = new ChronicHealthRecordPage(page);

    await layout.openSidebarSubmenu('档案管理', '健康档案列表');
    await recordPage.expectHealthRecordListLoaded();

    const modal = await test.step('点击「新增」打开「【新增】个人基本信息」弹窗', async () => {
      const activeModal = await recordPage.openCreateModal();
      await expect(activeModal.getByRole('button', { name: /保存并在管/ }).first()).toBeVisible();
      return activeModal;
    });

    await test.step('空表单直接点击「保存」，验证触发必填校验拦截且弹窗未关闭', async () => {
      await recordPage.clickModalSave(modal);

      const validationFeedback = modal
        .locator('.ant-form-item-explain-error, .ant-form-explain, .ant-form-item-has-error, .has-error')
        .or(page.locator('.ant-message-notice-content:visible'));

      await expect(validationFeedback.first()).toBeVisible({ timeout: 10_000 });
      await expect(modal).toBeVisible();
      await antd.waitForSpinDone(modal);
    });

    await test.step('点击「取消」安全关闭弹窗，不产生脏数据', async () => {
      await recordPage.closeActiveModalSafely(modal);
    });
  });

  test('首行「更多」操作菜单完整包含分级管理级别与状态标记入口', async ({ page }) => {
    const layout = new ChronicDiseaseLayoutPage(page);
    const recordPage = new ChronicHealthRecordPage(page);

    await layout.openSidebarSubmenu('档案管理', '健康档案列表');
    await recordPage.expectHealthRecordListLoaded();

    await test.step('展开首行「更多」菜单并核验预期菜单项', async () => {
      const items = await recordPage.openFirstRowMoreMenuAndReadItems();
      expect(items).toContain('设置分级管理级别');
      expect(items).toContain('状态标记');
      // 安全收起菜单，避免误触发操作
      await page.locator('h1').first().click({ position: { x: 10, y: 10 } }).catch(() => {});
    });
  });
});
