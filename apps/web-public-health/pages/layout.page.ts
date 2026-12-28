import { expect, type Locator, type Page } from '@playwright/test';
import { AntdHelper } from '../../../core/helpers/antd.helper';

/**
 * 区域公共卫生系统 - 通用壳层布局（顶部一级导航、左侧菜单、多标签 Tab 栏）
 */
export class PublicHealthLayoutPage {
  readonly header: Locator;
  readonly topMenu: Locator;
  readonly sidebar: Locator;
  readonly tablist: Locator;
  readonly antd: AntdHelper;

  constructor(private readonly page: Page) {
    this.header = page.locator('.ant-layout-header').first();
    // 使用语义化 ARIA 角色定位，避免强耦合具体 UI 框架类名
    this.topMenu = page.getByRole('menu').nth(0);
    this.sidebar = page.getByRole('menu').nth(1);
    this.tablist = page.locator('main').getByRole('tablist').first();
    this.antd = new AntdHelper(page);
  }

  /**
   * 断言系统主框架已就绪（顶部导航与左侧菜单均可见）
   */
  async expectReady(): Promise<void> {
    await expect(this.header).toBeVisible();
    await expect(this.topMenu).toBeVisible();
    await expect(this.sidebar).toBeVisible();
    await this.antd.waitForSpinDone();
  }

  /**
   * 切换顶部一级业务模块（如：档案管理、疾病管理、妇幼系统、三高共管、健康教育、其他服务）
   */
  async switchTopModule(moduleName: string): Promise<void> {
    const item = this.topMenu.getByRole('menuitem', { name: moduleName }).first();
    await expect(item).toBeVisible();
    await item.click();
    await this.antd.waitForSpinDone();
  }

  /**
   * 点击左侧菜单项
   */
  async clickSidebarMenu(menuName: string): Promise<void> {
    const item = this.sidebar.getByRole('menuitem', { name: menuName }).first();
    await expect(item).toBeVisible();
    await item.click();
    await this.antd.waitForSpinDone();
  }

  /**
   * 展开左侧一级菜单并点击其下的二级子菜单（例如：健康档案 -> 居民健康档案）
   */
  async openSidebarSubmenu(parentMenuName: string, childMenuName: string): Promise<void> {
    const child = this.sidebar.getByRole('menuitem', { name: childMenuName, exact: true }).first();
    if (!(await child.isVisible())) {
      await this.clickSidebarMenu(parentMenuName);
    }
    await expect(child).toBeVisible({ timeout: 10_000 });
    await child.click();
    await this.antd.waitForSpinDone();
  }

  /**
   * 断言多标签栏中存在且激活了指定标题的 Tab
   */
  async expectActiveTab(tabTitle: string): Promise<void> {
    const tab = this.page.getByRole('tab', { name: tabTitle }).first();
    await expect(tab).toBeVisible({ timeout: 15_000 });
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }
}
