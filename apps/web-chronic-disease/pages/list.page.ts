import { expect, type Locator, type Page } from '@playwright/test';
import { AntdHelper } from '../../../core/helpers/antd.helper';

/**
 * 县域慢病管理中心系统 - 通用列表页操作封装
 * 适用于 档案管理 / 筛查管理 / 专病人群管理 等统一 Ant Design Vue 列表结构
 */
export class ChronicListPage {
  readonly antd: AntdHelper;
  readonly mainArea: Locator;
  readonly keywordInput: Locator;
  readonly searchButton: Locator;

  constructor(private readonly page: Page) {
    this.antd = new AntdHelper(page);
    this.mainArea = page.locator('main').first();
    this.keywordInput = this.mainArea
      .locator('input[placeholder*="姓名"], input[placeholder*="关键字"], input[placeholder*="身份证"]')
      .first();
    this.searchButton = this.mainArea.getByRole('button', { name: /查\s*询$/ }).first();
  }

  /**
   * 等待列表路由、查询按钮、表格与首屏数据就绪
   */
  async expectLoaded(urlPattern: RegExp, requireRows = true): Promise<void> {
    await expect(this.page).toHaveURL(urlPattern, { timeout: 20_000 });
    await expect(this.searchButton).toBeVisible({ timeout: 15_000 });
    await this.antd.waitForTableReady(this.mainArea, 20_000);
    if (requireRows) {
      await expect(this.getDataRows().first()).toBeVisible({ timeout: 20_000 });
    }
  }

  /**
   * 获取当前主表格有效数据行（排除 Ant Design 测量行、固定列重复行与空占位行）
   */
  getDataRows(): Locator {
    return this.mainArea.locator(
      '.ant-table-scroll .ant-table-tbody > tr.ant-table-row:not(.ant-table-measure-row):not(.ant-table-placeholder)'
    );
  }

  /**
   * 解析分页区域总记录数（例如：“共 622171 条” -> 622171）
   */
  async getPaginationTotal(): Promise<number> {
    const totalLocator = this.mainArea
      .locator('.ant-pagination-total-text')
      .or(this.mainArea.getByText(/^共\s*\d+\s*条$/))
      .first();
    await expect(totalLocator).toBeVisible({ timeout: 15_000 });
    const text = (await totalLocator.innerText()).trim();
    const match = text.match(/(\d+)/);
    if (!match) {
      throw new Error(`未能从分页文本中解析记录总数: "${text}"`);
    }
    return Number(match[1]);
  }

  /**
   * 尝试读取分页总数（空结果时分页区域可能隐藏，返回 0）
   */
  async getPaginationTotalOrZero(): Promise<number> {
    const totalLocator = this.mainArea
      .locator('.ant-pagination-total-text')
      .or(this.mainArea.getByText(/^共\s*\d+\s*条$/))
      .first();
    if (!(await totalLocator.isVisible().catch(() => false))) {
      return 0;
    }
    const text = (await totalLocator.innerText()).trim();
    const match = text.match(/(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  /**
   * 按关键字触发查询
   */
  async searchByKeyword(keyword: string): Promise<void> {
    await expect(this.keywordInput).toBeVisible({ timeout: 10_000 });
    await this.keywordInput.click();
    await this.keywordInput.fill(keyword);
    await this.searchButton.click();
    await this.antd.waitForTableReady(this.mainArea, 20_000);
  }

  /**
   * 清空关键字并重新查询
   */
  async clearKeywordAndReload(): Promise<void> {
    await expect(this.keywordInput).toBeVisible({ timeout: 10_000 });
    await this.keywordInput.click();
    await this.keywordInput.fill('');
    await this.searchButton.click();
    await this.antd.waitForTableReady(this.mainArea, 20_000);
  }

  /**
   * 安全关闭当前可见弹窗
   */
  async closeActiveModalSafely(modal: Locator): Promise<void> {
    const cancelBtn = modal.getByRole('button', { name: /取\s*消$/ }).first();
    if (await cancelBtn.isVisible().catch(() => false)) {
      await cancelBtn.click();
    } else {
      await modal.locator('.ant-modal-close').first().click();
    }
    const confirmModal = this.page.locator('.ant-modal-confirm:visible').last();
    if (await confirmModal.isVisible().catch(() => false)) {
      const okBtn = confirmModal.getByRole('button', { name: /确\s*定|是/ }).first();
      if (await okBtn.isVisible().catch(() => false)) {
        await okBtn.click();
      }
    }
    await expect(modal).toBeHidden({ timeout: 10_000 });
  }
}
