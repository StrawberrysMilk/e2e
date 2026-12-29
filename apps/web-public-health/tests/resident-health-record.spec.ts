import { test, expect } from '@/core/fixtures/base.fixture';
import { hasWebAuthState } from '@/config/env';
import { applyAllureMeta } from '@/core/helpers/allure.helper';
import {
  generateTestIdCard,
  generateTestResidentName,
} from '@/core/helpers/data.helper';
import {
  buttonByName,
  clearSearchAndReload,
  closeModalSafely,
  formValidationErrors,
  getPaginationTotal,
  mainArea,
  messageNotice,
  openRowEditModal,
  openSidebarSubmenu,
  tableDataRows,
  waitForActiveTab,
  waitForLayoutReady,
  waitForSpinDone,
} from '@/core/antd';
import {
  overviewHeading,
  searchInput,
} from '@/apps/web-public-health/locators/resident-health-record.locators';
import {
  expectAuthenticated,
  gotoWelcome,
} from '@/apps/web-public-health/flows/welcome.flow';
import {
  cleanupResidentByKeyword,
  deleteResidentWithTripleConfirm,
  expectResidentListLoaded,
  fillRequiredCreateForm,
  getFirstResidentRowSummary,
  openCreateResidentModal,
  saveCreateModalWithScoreDialog,
  searchResident,
} from '@/apps/web-public-health/flows/resident-health-record.flow';

test.describe('区域公共卫生系统 - 居民健康档案 @health-record', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    testInfo.skip(
      !hasWebAuthState(),
      '未检测到本地登录态文件（.auth/web-admin.json），请先运行 `pnpm auth:save` 手工登录一次保存登录态。'
    );

    await applyAllureMeta({
      platform: 'Web',
      feature: '区域公共卫生系统 / 健康档案',
      story: '居民健康档案核心查询、校验与读写回收',
      severity: 'critical',
    });

    await gotoWelcome(page);
    await expectAuthenticated(page);
    await waitForLayoutReady(page);
  });

  test('从侧边菜单进入居民健康档案，首屏列表与分页数据正常加载 @smoke', async ({ page }) => {
    const area = mainArea(page);

    await test.step('从左侧「健康档案 -> 居民健康档案」打开列表页', async () => {
      await openSidebarSubmenu(page, '健康档案', '居民健康档案');
      await waitForActiveTab(page, '居民健康档案');
    });

    await test.step('验证列表表格、分页总数与右侧档案概况区域可见', async () => {
      await expectResidentListLoaded(page);
      const total = await getPaginationTotal(area);
      expect(total).toBeGreaterThan(0);

      const firstRow = await getFirstResidentRowSummary(page);
      expect(firstRow.archiveNo.length).toBeGreaterThanOrEqual(8);
      await expect(overviewHeading(area)).toBeVisible();
    });
  });

  test('按已知档案号精确查询可命中目标记录，清空后可恢复完整列表且联动概况面板', async ({
    page,
  }) => {
    const area = mainArea(page);

    await openSidebarSubmenu(page, '健康档案', '居民健康档案');
    await expectResidentListLoaded(page);

    const initialTotal = await getPaginationTotal(area);
    const target = await getFirstResidentRowSummary(page);

    await test.step(`按已知档案号 ${target.archiveNo} 执行精确检索`, async () => {
      await searchResident(page, target.archiveNo);
      await expect
        .poll(() => getPaginationTotal(area), { timeout: 15_000 })
        .toBeLessThan(initialTotal);
      await expect(tableDataRows(area).first()).toContainText(target.archiveNo);
      expect(await getPaginationTotal(area)).toBeGreaterThanOrEqual(1);
    });

    await test.step('选中命中记录，验证右侧「档案概况」面板正常呈现', async () => {
      await tableDataRows(area).first().click();
      await waitForSpinDone(area);
      await expect(overviewHeading(area)).toBeVisible();
      await expect(page.getByText('待做事项', { exact: false }).first()).toBeVisible();
    });

    await test.step('清空查询条件并重新查询，验证列表恢复初始全量数据', async () => {
      await clearSearchAndReload(area, searchInput(area));
      await expect
        .poll(() => getPaginationTotal(area), { timeout: 15_000 })
        .toBe(initialTotal);
    });
  });

  test('新建个人档案未填必填项时应拦截提交并给出校验提示', async ({ page }) => {
    await openSidebarSubmenu(page, '健康档案', '居民健康档案');
    await expectResidentListLoaded(page);

    const modal = await test.step('点击「+ 新增」打开「【新建】个人档案」弹窗', async () => {
      const activeModal = await openCreateResidentModal(page);
      await expect(activeModal).toContainText('居民基本信息');
      return activeModal;
    });

    await test.step('不填写必填字段直接点击「保存」，验证触发校验拦截且未提交关闭', async () => {
      await buttonByName(modal, /保\s*存$/).click();
      const feedback = formValidationErrors(modal).or(messageNotice(page));
      await expect(feedback.first()).toBeVisible({ timeout: 10_000 });
      await expect(modal).toBeVisible();
      await waitForSpinDone(modal);
    });

    await test.step('点击「取消」安全关闭弹窗，不产生脏数据', async () => {
      await closeModalSafely(modal);
    });
  });

  test('打开既有居民档案编辑弹窗可正确回填基础信息并安全取消退出', async ({ page }) => {
    const area = mainArea(page);

    await openSidebarSubmenu(page, '健康档案', '居民健康档案');
    await expectResidentListLoaded(page);

    const target = await getFirstResidentRowSummary(page);

    const modal = await test.step(`点击首行「编辑」打开档案 ${target.archiveNo}`, async () => {
      const activeModal = await openRowEditModal(area, 0);
      await expect(activeModal).toContainText('居民基本信息');
      return activeModal;
    });

    await test.step('核验编辑弹窗已回填对应档案信息（只读验证不提交）', async () => {
      const hasArchiveInText = (await modal.innerText()).includes(target.archiveNo);
      const hasArchiveInInput =
        (await modal.locator(`input[value*="${target.archiveNo}"]`).count()) > 0;
      const nonEmptyInputs = await modal
        .locator('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])')
        .evaluateAll((els) =>
          els.map((el) => (el as HTMLInputElement).value.trim()).filter((v) => v.length > 0)
        );

      expect(
        hasArchiveInText || hasArchiveInInput || nonEmptyInputs.includes(target.archiveNo)
      ).toBeTruthy();
    });

    await test.step('点击「取消」安全退出编辑弹窗，不改动原记录', async () => {
      await closeModalSafely(modal);
      await expect(page).toHaveURL(/\/grjkdaList/);
    });
  });

  test('新建测试个人档案并回列表核验命中后，通过更多菜单删除回收 @crud', async ({
    page,
    runId,
    registerCleanup,
  }) => {
    test.setTimeout(120_000);
    const area = mainArea(page);

    const testName = generateTestResidentName(runId);
    const testIdCard = generateTestIdCard({ gender: 'male' });
    const addressDetail = `自动化测试街道_${runId.slice(-6)}`;
    let createdArchiveNo = '';
    let savedInTest = false;
    let deletedInTest = false;

    await openSidebarSubmenu(page, '健康档案', '居民健康档案');
    await expectResidentListLoaded(page);

    registerCleanup(async () => {
      if (!savedInTest || deletedInTest) return;
      await cleanupResidentByKeyword(page, createdArchiveNo || testName);
    });

    const modal = await test.step('打开「【新建】个人档案」弹窗并填写 12 个必填项', async () => {
      const activeModal = await openCreateResidentModal(page);
      const filled = await fillRequiredCreateForm(activeModal, {
        name: testName,
        idCard: testIdCard,
        addressDetail,
      });
      createdArchiveNo = filled.archiveNo;
      return activeModal;
    });

    await test.step('提交保存并确认评分提示弹窗与主弹窗关闭', async () => {
      await saveCreateModalWithScoreDialog(page, modal);
      savedInTest = true;
    });

    const searchKey = createdArchiveNo || testName;
    expect(createdArchiveNo.length).toBeGreaterThanOrEqual(12);

    await test.step(`回列表按唯一档案号 ${searchKey} 精确检索并核验新建记录存在`, async () => {
      await searchResident(page, searchKey);
      await expect
        .poll(() => getPaginationTotal(area), { timeout: 15_000 })
        .toBeGreaterThanOrEqual(1);
      await expect(tableDataRows(area).first()).toContainText(searchKey);
    });

    await test.step('通过行操作「更多 -> 删除」回收测试档案并验证已移除', async () => {
      await deleteResidentWithTripleConfirm(page, 0);
      deletedInTest = true;

      await expect
        .poll(
          async () => {
            await searchResident(page, searchKey);
            const rowCount = await tableDataRows(area).count();
            if (rowCount === 0) return true;
            const firstText = (await tableDataRows(area).first().innerText().catch(() => '')).trim();
            return !firstText.includes(searchKey);
          },
          { timeout: 25_000, intervals: [1000, 1500, 2000] }
        )
        .toBe(true);
    });
  });
});
