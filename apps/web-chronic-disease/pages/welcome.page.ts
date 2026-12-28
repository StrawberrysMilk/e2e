import { expect, type Locator, type Page } from '@playwright/test';
import { AntdHelper } from '../../../core/helpers/antd.helper';

/**
 * 县域慢病管理中心系统 - 首页工作台（/welcome）
 */
export class ChronicDiseaseWelcomePage {
  readonly antd: AntdHelper;
  readonly statsOverviewHeading: Locator;
  readonly shortcutsHeading: Locator;
  readonly pendingScreeningHeading: Locator;
  readonly todoHeading: Locator;
  readonly alertHeading: Locator;
  readonly refreshStatsButton: Locator;

  constructor(private readonly page: Page) {
    this.antd = new AntdHelper(page);
    this.statsOverviewHeading = page.getByText('数据统计概览', { exact: false }).first();
    this.shortcutsHeading = page.getByText('快捷功能', { exact: false }).first();
    this.pendingScreeningHeading = page.getByText('待筛查人员', { exact: false }).first();
    this.todoHeading = page.getByText('待办事项', { exact: false }).first();
    this.alertHeading = page.getByText('患者异常体征预警', { exact: false }).first();
    this.refreshStatsButton = page.getByText('统计刷新', { exact: false }).first();
  }

  async goto(): Promise<void> {
    await this.page.goto('/welcome', { waitUntil: 'domcontentloaded' });
    await this.antd.waitForSpinDone();
  }

  /**
   * 校验当前处于已登录状态，而不是被重定向到登录页
   */
  async expectAuthenticated(): Promise<void> {
    await expect(this.page).toHaveURL(/\/welcome/);
    await expect(this.statsOverviewHeading).toBeVisible({ timeout: 15_000 });
  }

  /**
   * 断言首页核心工作台区域已渲染完整
   */
  async expectCoreWidgetsVisible(): Promise<void> {
    await expect(this.statsOverviewHeading).toBeVisible();
    await expect(this.shortcutsHeading).toBeVisible();
    await expect(this.pendingScreeningHeading).toBeVisible();
    await expect(this.todoHeading).toBeVisible();
    await expect(this.alertHeading).toBeVisible();
  }

  /**
   * 切换“待筛查人员”区域的病种单选按钮（Ant Design Radio.Button 的 input 为隐藏样式，点击可见 label）
   */
  async selectScreeningDisease(diseaseName: string): Promise<void> {
    const label = this.page
      .locator('.ant-radio-button-wrapper, .ant-radio-wrapper')
      .filter({ hasText: diseaseName })
      .first();
    await expect(label).toBeVisible({ timeout: 10_000 });
    await label.click();
    await this.antd.waitForSpinDone();
  }

  /**
   * 点击“统计刷新”触发数据刷新并等待加载完成
   */
  async refreshStats(): Promise<void> {
    await expect(this.refreshStatsButton).toBeVisible();
    await this.refreshStatsButton.click();
    await this.antd.waitForSpinDone();
  }
}
