import { test, expect } from '../../../core/fixtures/base.fixture';
import { hasWebAuthState } from '../../../config/env';
import { applyAllureMeta } from '../../../core/helpers/allure.helper';
import {
  generateTestIdCard,
  generateTestResidentName,
} from '../../../core/helpers/data.helper';
import { PublicHealthLayoutPage } from '../pages/layout.page';
import { WelcomePage } from '../pages/welcome.page';
import { ResidentHealthRecordPage } from '../pages/resident-health-record.page';

test.describe('区域公共卫生系统 - 居民健康档案 @health-record', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    testInfo.skip(
      !hasWebAuthState(),
      '未检测到本地登录态文件（.auth/web-admin.json），请先运行 `pnpm auth:save` 手工登录一次保存登录态。'
    );

    await applyAllureMeta({
      platform: 'Web',
      feature: '区域公共卫生系统 / 健康档案',
      story: '居民健康档案核心查询与表单校验',
      severity: 'critical',
    });

    // 统一从真实工作台入口进入，保证每条用例独立可复跑
    const welcome = new WelcomePage(page);
    const layout = new PublicHealthLayoutPage(page);
    await welcome.goto();
    await welcome.expectAuthenticated();
    await layout.expectReady();
  });

  test('从侧边菜单进入居民健康档案，首屏列表与分页数据正常加载 @smoke', async ({ page }) => {
    const layout = new PublicHealthLayoutPage(page);
    const recordPage = new ResidentHealthRecordPage(page);

    await test.step('从左侧「健康档案 -> 居民健康档案」打开列表页', async () => {
      await layout.openSidebarSubmenu('健康档案', '居民健康档案');
      await layout.expectActiveTab('居民健康档案');
    });

    await test.step('验证列表表格、分页总数与右侧档案概况区域可见', async () => {
      await recordPage.expectListLoaded();
      const total = await recordPage.getPaginationTotal();
      expect(total).toBeGreaterThan(0);

      const firstRow = await recordPage.getFirstRowSummary();
      expect(firstRow.archiveNo.length).toBeGreaterThanOrEqual(8);
      await expect(recordPage.overviewHeading).toBeVisible();
    });
  });

  test('按已知档案号精确查询可命中目标记录，清空后可恢复完整列表且联动概况面板', async ({
    page,
  }) => {
    const layout = new PublicHealthLayoutPage(page);
    const recordPage = new ResidentHealthRecordPage(page);

    await layout.openSidebarSubmenu('健康档案', '居民健康档案');
    await recordPage.expectListLoaded();

    const initialTotal = await recordPage.getPaginationTotal();
    const target = await recordPage.getFirstRowSummary();

    await test.step(`按已知档案号 ${target.archiveNo} 执行精确检索`, async () => {
      await recordPage.searchByKeyword(target.archiveNo);
      await expect
        .poll(() => recordPage.getPaginationTotal(), { timeout: 15_000 })
        .toBeLessThan(initialTotal);
      await expect(recordPage.getDataRows().first()).toContainText(target.archiveNo);
      expect(await recordPage.getPaginationTotal()).toBeGreaterThanOrEqual(1);
    });

    await test.step('选中命中记录，验证右侧「档案概况」面板正常呈现', async () => {
      await recordPage.selectFirstRow();
      await expect(recordPage.overviewHeading).toBeVisible();
      await expect(page.getByText('待做事项', { exact: false }).first()).toBeVisible();
    });

    await test.step('清空查询条件并重新查询，验证列表恢复初始全量数据', async () => {
      await recordPage.clearSearchAndReload();
      await expect
        .poll(() => recordPage.getPaginationTotal(), { timeout: 15_000 })
        .toBe(initialTotal);
    });
  });

  test('新建个人档案未填必填项时应拦截提交并给出校验提示', async ({ page, antd }) => {
    const layout = new PublicHealthLayoutPage(page);
    const recordPage = new ResidentHealthRecordPage(page);

    await layout.openSidebarSubmenu('健康档案', '居民健康档案');
    await recordPage.expectListLoaded();

    const modal = await test.step('点击「+ 新增」打开「【新建】个人档案」弹窗', async () => {
      const activeModal = await recordPage.openCreateModal();
      await expect(activeModal).toContainText('居民基本信息');
      return activeModal;
    });

    await test.step('不填写必填字段直接点击「保存」，验证触发校验拦截且未提交关闭', async () => {
      await recordPage.clickModalSave(modal);

      // 校验方式：弹窗内字段级错误提示 或 Ant Design 全局 message 提示至少出现一种，且弹窗仍打开
      const validationFeedback = modal
        .locator('.ant-form-item-explain-error, .ant-form-explain, .ant-form-item-has-error, .has-error')
        .or(page.locator('.ant-message-notice-content'));

      await expect(validationFeedback.first()).toBeVisible({ timeout: 10_000 });
      await expect(modal).toBeVisible();
      await antd.waitForSpinDone(modal);
    });

    await test.step('点击「取消」安全关闭弹窗，不产生脏数据', async () => {
      await recordPage.closeModalSafely(modal);
    });
  });

  test('打开既有居民档案编辑弹窗可正确回填基础信息并安全取消退出', async ({ page }) => {
    const layout = new PublicHealthLayoutPage(page);
    const recordPage = new ResidentHealthRecordPage(page);

    await layout.openSidebarSubmenu('健康档案', '居民健康档案');
    await recordPage.expectListLoaded();

    const target = await recordPage.getFirstRowSummary();

    const modal = await test.step(`点击首行「编辑」打开档案 ${target.archiveNo}`, async () => {
      const activeModal = await recordPage.openFirstRowEditModal();
      await expect(activeModal).toContainText('居民基本信息');
      return activeModal;
    });

    await test.step('核验编辑弹窗已回填对应档案信息（只读验证不提交）', async () => {
      // 档案号可能在只读文本或 input value 中回填，两者兼容校验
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
      await recordPage.closeModalSafely(modal);
      await expect(page).toHaveURL(/\/grjkdaList/);
    });
  });

  test('新建测试个人档案并回列表核验命中后，通过更多菜单删除回收 @crud', async ({
    page,
    runId,
    registerCleanup,
  }) => {
    test.setTimeout(120_000);
    const layout = new PublicHealthLayoutPage(page);
    const recordPage = new ResidentHealthRecordPage(page);

    const testName = generateTestResidentName(runId);
    const testIdCard = generateTestIdCard({ gender: 'male' });
    const addressDetail = `自动化测试街道_${runId.slice(-6)}`;
    let createdArchiveNo = '';
    let savedInTest = false;
    let deletedInTest = false;

    await layout.openSidebarSubmenu('健康档案', '居民健康档案');
    await recordPage.expectListLoaded();

    // 兜底清理钩子：仅在已提交保存且尚未完成删除时执行回收，避免未保存阶段误操作列表
    registerCleanup(async () => {
      if (!savedInTest || deletedInTest) return;
      const cleanupKey = createdArchiveNo || testName;
      await recordPage.cleanupResidentByKeyword(cleanupKey);
    });

    const modal = await test.step('打开「【新建】个人档案」弹窗并填写 12 个必填项', async () => {
      const activeModal = await recordPage.openCreateModal();
      const filled = await recordPage.fillRequiredCreateForm(activeModal, {
        name: testName,
        idCard: testIdCard,
        addressDetail,
      });
      createdArchiveNo = filled.archiveNo;
      return activeModal;
    });

    await test.step('提交保存并确认新建弹窗正常关闭（兼容保存后系统评分提示弹窗）', async () => {
      await recordPage.clickModalSave(modal);

      // 服务端保存后会弹出语义化 dialog“系统提示（如得分/评分结果）”（底层可能是 el-message-box）
      const confirmDialog = page
        .getByRole('dialog', { name: /系统提示/ })
        .or(
          page
            .locator('.ant-modal-confirm:visible, .el-message-box:visible')
            .filter({ hasNotText: '【新建】个人档案' })
        )
        .last();

      const deadline = Date.now() + 30_000;
      while (Date.now() < deadline) {
        if (!(await modal.isVisible().catch(() => false))) {
          break;
        }
        if (await confirmDialog.isVisible().catch(() => false)) {
          const okBtn = confirmDialog
            .getByRole('button', { name: /确\s*定|保\s*存|继\s*续|是/ })
            .first();
          if (await okBtn.isVisible().catch(() => false)) {
            await okBtn.click();
          }
          await confirmDialog.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
          break;
        }
        await page.waitForTimeout(300);
      }

      await expect(modal).toBeHidden({ timeout: 25_000 }).catch(async (err) => {
        const msg = (
          await page.locator('.ant-message-notice-content:visible').allInnerTexts().catch(() => [])
        ).join(' | ');
        throw new Error(`新建弹窗未关闭。页面提示: "${msg || '无'}"。原始错误: ${err.message}`);
      });

      savedInTest = true;
      await recordPage.antd.waitForTableReady(recordPage.mainArea, 20_000);
    });

    const searchKey = createdArchiveNo || testName;
    expect(createdArchiveNo.length).toBeGreaterThanOrEqual(12);
    await test.step(`回列表按唯一档案号 ${searchKey} 精确检索并核验新建记录存在`, async () => {
      await recordPage.searchByKeyword(searchKey);
      await expect
        .poll(() => recordPage.getPaginationTotalOrZero(), { timeout: 15_000 })
        .toBeGreaterThanOrEqual(1);
      await expect(recordPage.getDataRows().first()).toContainText(searchKey);
    });

    await test.step('通过行操作「更多 -> 删除」回收测试档案并验证已移除', async () => {
      await recordPage.deleteRowByMoreMenu(0);
      deletedInTest = true;

      await expect
        .poll(
          async () => {
            await recordPage.searchByKeyword(searchKey);
            const rowCount = await recordPage.getDataRows().count();
            if (rowCount === 0) return true;
            const firstText = (await recordPage.getDataRows().first().innerText().catch(() => '')).trim();
            return !firstText.includes(searchKey);
          },
          { timeout: 25_000, intervals: [1000, 1500, 2000] }
        )
        .toBe(true);
    });
  });
});
