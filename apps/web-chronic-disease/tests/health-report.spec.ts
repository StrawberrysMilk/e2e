import { test, expect } from '@/core/fixtures/base.fixture';
import { getWebAppConfig, hasAuthStateFile } from '@/config/env';
import { applyAllureMeta, markFailureCategory } from '@/core/helpers/allure.helper';
import {
  bloodPressureTable,
  extendedBizVisibleItems,
  printReportBtn,
  pushMiniProgramBtn,
  reportCloseIconBtn,
  reportFooter,
  reportHeader,
  reportScrollBody,
  retryDetailBtns,
  scrollTableShells,
  summaryTextarea,
  templateBtn,
  templateSubModal,
} from '@/apps/web-chronic-disease/locators/health-report.locators';
import {
  closeReportByFooter,
  getHmrPatientFixture,
  gotoPatient360,
  HMR_DETAILS_API,
  openExtendedBizMenu,
  openHealthReportModal,
  waitForReportSectionsReady,
} from '@/apps/web-chronic-disease/flows/health-report.flow';

const appConfig = getWebAppConfig('web-chronic-disease');

test.describe('县域慢病管理中心系统 - 健康管理评估报告 (#11232) @hmr', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (!hasAuthStateFile(appConfig.authStatePath)) {
      await markFailureCategory('setup', '缺少 web-chronic-disease 登录态文件');
      testInfo.skip(true, 'blocked(setup): 请先执行 pnpm auth:save -- --app=web-chronic-disease');
    }

    const fixture = getHmrPatientFixture();
    if (!fixture) {
      await markFailureCategory('setup', '缺少 CHRONIC_HMR_SFZH / CHRONIC_HMR_GUID 环境变量');
      testInfo.skip(
        true,
        'blocked(setup): 请在本地 .env 配置 CHRONIC_HMR_SFZH 与 CHRONIC_HMR_GUID 测试夹具'
      );
    }

    await applyAllureMeta({
      platform: 'Web',
      feature: '县域慢病管理中心系统 / 健康管理评估报告 (#11232)',
      story: '患者 360 入口、双接口守卫、血压分列与总结草稿状态',
      severity: 'blocker',
    });

    await gotoPatient360(page, fixture!);
  });

  test('HMR-E2E-001 菜单改名、固定头尾滚动与多方式关闭（含上层子弹窗 Esc 优先） @smoke', async ({
    page,
  }) => {
    await test.step('校验「拓展业务」菜单文案为「健康管理评估报告」且不再是「新AI评估报告」', async () => {
      await openExtendedBizMenu(page);
      const texts = await extendedBizVisibleItems(page).allInnerTexts();
      const joined = texts.join(' | ');
      expect(joined).toContain('健康管理评估报告');
      expect(joined).not.toContain('新AI评估报告');
    });

    const modal = await test.step('打开报告并验证固定头尾在滚动时始终可见', async () => {
      await page.keyboard.press('Escape');
      const m = await openHealthReportModal(page);
      await waitForReportSectionsReady(m);

      await reportScrollBody(m).evaluate((el) => {
        el.scrollTop = Math.floor(el.scrollHeight / 2);
      });
      await expect(reportHeader(m)).toBeVisible();
      await expect(reportFooter(m)).toBeVisible();
      return m;
    });

    await test.step('打开「建议模板」后按 Esc 优先关闭上层弹窗，再按 Esc 关闭主报告', async () => {
      await templateBtn(modal).click();
      const subModal = templateSubModal(page);
      await expect(subModal).toBeVisible({ timeout: 10_000 });

      await page.keyboard.press('Escape');
      await expect(subModal).toBeHidden({ timeout: 10_000 });
      await expect(modal).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(modal).toBeHidden({ timeout: 10_000 });
    });

    await test.step('再次打开后分别验证顶栏「×」与底栏「关闭」可干净关闭', async () => {
      const m1 = await openHealthReportModal(page);
      await reportCloseIconBtn(m1).click();
      await expect(m1).toBeHidden({ timeout: 10_000 });

      const m2 = await openHealthReportModal(page);
      await closeReportByFooter(m2);
    });
  });

  test('HMR-E2E-002 首屏先行渲染、详情延迟期间禁用打印/推送，双成功后解除', async ({
    page,
  }) => {
    let releaseDetails!: () => void;
    const detailsGate = new Promise<void>((resolve) => {
      releaseDetails = resolve;
    });

    await page.route(`**${HMR_DETAILS_API}*`, async (route) => {
      await detailsGate;
      await route.continue();
    });

    const modal = await test.step('打开报告并验证 Overview 先行返回时打印与推送处于禁用态', async () => {
      const m = await openHealthReportModal(page);
      await expect(m).toContainText(/01\s*患者基本信息/, { timeout: 20_000 });
      await expect(m).toContainText(/08\s*医生总结与健康建议/, { timeout: 20_000 });
      await expect(printReportBtn(m)).toBeDisabled();
      await expect(pushMiniProgramBtn(m)).toBeDisabled();
      return m;
    });

    await test.step('放行 Details 接口后，打印与推送按钮恢复可用', async () => {
      releaseDetails();
      await waitForReportSectionsReady(modal);
      await closeReportByFooter(modal);
    });
  });

  test('HMR-E2E-003 详情接口首次失败时保持禁用并支持局部重试恢复', async ({ page }) => {
    let attempt = 0;

    await page.route(`**${HMR_DETAILS_API}*`, async (route) => {
      attempt += 1;
      if (attempt === 1) {
        // 使用业务级失败响应（HTTP 200）验证局部重试；注：HTTP 500 会被前端全局拦截器直接重定向回 /welcome
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            code: 500,
            message: 'E2E 模拟详情接口失败',
            data: null,
          }),
        });
        return;
      }
      await route.continue();
    });

    const modal = await test.step('首次打开报告：首屏可见、打印/推送保持禁用且出现局部重试按钮', async () => {
      const m = await openHealthReportModal(page);
      await expect(m).toContainText(/01\s*患者基本信息/, { timeout: 20_000 });
      await expect(retryDetailBtns(m).first()).toBeVisible({ timeout: 15_000 });
      await expect(printReportBtn(m)).toBeDisabled();
      await expect(pushMiniProgramBtn(m)).toBeDisabled();
      return m;
    });

    await test.step('点击「重试」后仅恢复详情并解除按钮禁用', async () => {
      await retryDetailBtns(modal).first().click();
      await waitForReportSectionsReady(modal);
      expect(attempt).toBeGreaterThanOrEqual(2);
      await closeReportByFooter(modal);
    });
  });

  test('HMR-E2E-005 测量表固定高度滚动且血压最高/最低/平均值按收/舒独立分列展示', async ({
    page,
  }) => {
    const modal = await openHealthReportModal(page);
    await waitForReportSectionsReady(modal);

    await test.step('校验两张测量表使用 .hzpgbg-table-shell--scroll 固定高度滚动容器', async () => {
      const shells = scrollTableShells(modal);
      await expect(shells).toHaveCount(2);

      const maxHeight = await shells.first().evaluate((el) => getComputedStyle(el).maxHeight);
      expect(maxHeight).toBe('280px');
    });

    await test.step('校验血压测量表最高/最低/平均值表头为 colspan=2 且数据行分列为 8 格', async () => {
      const table = bloodPressureTable(modal);
      await expect(table).toBeVisible();

      const headerInfo = await table.locator('thead th').evaluateAll((ths) =>
        ths.map((th) => ({
          text: (th.textContent || '').trim(),
          colSpan: (th as HTMLTableCellElement).colSpan,
        }))
      );

      expect(headerInfo.find((h) => h.text.includes('最高值'))?.colSpan).toBe(2);
      expect(headerInfo.find((h) => h.text.includes('最低值'))?.colSpan).toBe(2);
      expect(headerInfo.find((h) => h.text.includes('平均值'))?.colSpan).toBe(2);

      await expect(table.locator('tbody tr').first().locator('td')).toHaveCount(8);
    });

    await closeReportByFooter(modal);
  });

  test('HMR-E2E-006(只读守卫) 修改医生总结未保存时状态切换为未保存（不保存不改库）', async ({
    page,
  }) => {
    const modal = await openHealthReportModal(page);
    await waitForReportSectionsReady(modal);

    await test.step('在总结框追加临时字符但不点击保存，校验未保存提示出现', async () => {
      const textarea = summaryTextarea(modal);
      await expect(textarea).toBeVisible();
      const original = await textarea.inputValue();
      await textarea.fill(`${original} `);
      await expect(modal).toContainText('内容已修改，尚未保存', { timeout: 5_000 });
    });

    await test.step('直接关闭弹窗不保存，避免污染真实患者总结', async () => {
      await closeReportByFooter(modal);
    });
  });
});
