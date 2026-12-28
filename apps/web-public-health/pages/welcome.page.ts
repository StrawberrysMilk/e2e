import { expect, type Locator, type Page } from '@playwright/test';
import { AntdHelper } from '../../../core/helpers/antd.helper';

/**
 * 区域公共卫生系统 - 首页工作台（/welcome）
 */
export class WelcomePage {
  readonly antd: AntdHelper;
  readonly shortcutsHeading: Locator;
  readonly serviceReminderHeading: Locator;
  readonly refreshReminderButton: Locator;
  readonly notificationsHeading: Locator;

  constructor(private readonly page: Page) {
    this.antd = new AntdHelper(page);
    this.shortcutsHeading = page.getByText('快捷功能', { exact: false }).first();
    this.serviceReminderHeading = page.getByText('服务提醒', { exact: false }).first();
    this.refreshReminderButton = page.getByText('刷新', { exact: true }).first();
    this.notificationsHeading = page.getByText('消息通知', { exact: false }).first();
  }

  async goto(): Promise<void> {
    await this.page.goto('/welcome', { waitUntil: 'domcontentloaded' });
    await this.antd.waitForSpinDone();
  }

  /**
   * 校验当前处于已登录的工作台状态，而不是被重定向到登录页
   */
  async expectAuthenticated(): Promise<void> {
    await expect(this.page).toHaveURL(/\/welcome/);
    await expect(this.shortcutsHeading).toBeVisible();
  }

  /**
   * 断言首页核心工作台区域已渲染
   */
  async expectCoreWidgetsVisible(): Promise<void> {
    await expect(this.shortcutsHeading).toBeVisible();
    await expect(this.serviceReminderHeading).toBeVisible();
    await expect(this.notificationsHeading).toBeVisible();
  }

  /**
   * 点击服务提醒区域的刷新按钮并等待加载完成
   */
  async refreshServiceReminders(): Promise<void> {
    await expect(this.refreshReminderButton).toBeVisible();
    await this.refreshReminderButton.click();
    await this.antd.waitForSpinDone();
  }
}
