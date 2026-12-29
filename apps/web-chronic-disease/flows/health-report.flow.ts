import { expect, type Locator, type Page } from '@playwright/test';
import { waitForSpinDone } from '@/core/antd';
import { assertSessionAlive } from '@/core/fixtures/base.fixture';
import {
  extendedBizMenuItem,
  extendedBizTrigger,
  reportCloseFooterBtn,
  reportModalWrap,
  reportScrollBody,
} from '@/apps/web-chronic-disease/locators/health-report.locators';

export const HMR_OVERVIEW_API = '/api/grjkdaGroup/getHealthReportOverview';
export const HMR_DETAILS_API = '/api/grjkdaGroup/getHealthReportDetails';

/**
 * 从环境变量读取健康管理评估报告测试患者夹具（严禁在源码中硬编码完整身份证号）
 */
export function getHmrPatientFixture(): { sfzh: string; guid: string } | null {
  const sfzh = (process.env.CHRONIC_HMR_SFZH || '').trim();
  const guid = (process.env.CHRONIC_HMR_GUID || '').trim();
  if (!sfzh || !guid) return null;
  return { sfzh, guid };
}

/**
 * 直接进入患者 360（hzInfo）并校验登录态有效
 */
export async function gotoPatient360(
  page: Page,
  fixture: { sfzh: string; guid: string }
): Promise<void> {
  // 部分患者进入 360 后会异步弹出“异常查看”提醒框，用 addLocatorHandler 自动安全关闭，不浪费等待时间
  await page.addLocatorHandler(
    page.locator('.ant-modal-wrap.abnormal-detail-modal:visible .ant-modal').first(),
    async (popup) => {
      const closeBtn = popup.getByRole('button', { name: /关\s*闭/ }).first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click();
      } else {
        await popup.locator('.ant-modal-close').first().click();
      }
    }
  );

  await page.goto(
    `/hzInfo?sfzh=${encodeURIComponent(fixture.sfzh)}&guid=${encodeURIComponent(fixture.guid)}`,
    { waitUntil: 'domcontentloaded' }
  );
  await waitForSpinDone(page, 20_000);
  await expect(extendedBizTrigger(page))
    .toBeVisible({ timeout: 20_000 })
    .catch(async (err) => {
      await assertSessionAlive(page, 'web-chronic-disease');
      throw err;
    });
}

/**
 * 展开患者 360 的「拓展业务」下拉菜单
 */
export async function openExtendedBizMenu(page: Page): Promise<void> {
  const trigger = extendedBizTrigger(page);
  await expect(trigger).toBeVisible({ timeout: 15_000 });
  await trigger.hover();
  const item = extendedBizMenuItem(page, '健康管理评估报告');
  if (!(await item.isVisible().catch(() => false))) {
    await trigger.click();
  }
  await expect(item).toBeVisible({ timeout: 10_000 });
}

/**
 * 打开「健康管理评估报告」弹窗并返回外层容器 Locator
 */
export async function openHealthReportModal(page: Page): Promise<Locator> {
  await openExtendedBizMenu(page);
  await extendedBizMenuItem(page, '健康管理评估报告').click();
  const modal = reportModalWrap(page);
  await expect(modal).toBeVisible({ timeout: 15_000 });
  return modal;
}

/**
 * 等待报告双接口渲染完毕（打印报告与推送小程序均解除禁用）
 */
export async function waitForReportSectionsReady(modal: Locator): Promise<void> {
  await expect(reportScrollBody(modal)).toBeVisible({ timeout: 15_000 });
  await expect(modal).toContainText(/01\s*患者基本信息/, { timeout: 20_000 });
  await expect(modal).toContainText(/08\s*医生总结与健康建议/, { timeout: 20_000 });
  await expect(modal.getByRole('button', { name: /打印报告/ }).first()).toBeEnabled({
    timeout: 25_000,
  });
  await expect(modal.getByRole('button', { name: /推送小程序/ }).first()).toBeEnabled({
    timeout: 25_000,
  });
}

/**
 * 通过底栏「关闭」按钮安全关闭报告弹窗
 */
export async function closeReportByFooter(modal: Locator): Promise<void> {
  const btn = reportCloseFooterBtn(modal);
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(modal).toBeHidden({ timeout: 10_000 });
}
