import { expect, type Locator, type Page, type Response } from '@playwright/test';

/**
 * Ant Design 中后台通用交互与抗抖动封装
 * 仅收敛易变的控件结构与同步细节，不承载具体业务断言
 */
export class AntdHelper {
  constructor(private readonly page: Page) {}

  /**
   * 等待页面或指定容器内的 Ant Design Spin 加载遮罩消失
   */
  async waitForSpinDone(container?: Locator, timeout = 15_000): Promise<void> {
    const scope = container ?? this.page;
    const spinning = scope.locator('.ant-spin-spinning');
    if ((await spinning.count()) > 0) {
      await expect(spinning.first()).toBeHidden({ timeout });
    }
  }

  /**
   * 等待表格加载完成（表格容器可见、Spin 结束，且不再处于骨架/加载态）
   */
  async waitForTableReady(container?: Locator, timeout = 20_000): Promise<Locator> {
    const scope = container ?? this.page;
    const table = scope.locator('.ant-table').first();
    await expect(table).toBeVisible({ timeout });
    await this.waitForSpinDone(container, timeout);
    return table;
  }

  /**
   * 获取当前表格的有效数据行（自动排除 Ant Design 用于测量列宽的 .ant-table-measure-row 与占位行）
   */
  getTableDataRows(container?: Locator): Locator {
    const scope = container ?? this.page;
    return scope.locator(
      '.ant-table-tbody > tr.ant-table-row:not(.ant-table-measure-row):not(.ant-table-placeholder)'
    );
  }

  /**
   * 等待指定 URL 模式的接口响应成功（用于替代硬等待 sleep）
   */
  async waitForApiResponse(
    urlPattern: string | RegExp,
    action: () => Promise<void>,
    timeout = 20_000
  ): Promise<Response> {
    const responsePromise = this.page.waitForResponse(
      (res) => {
        const matched =
          typeof urlPattern === 'string'
            ? res.url().includes(urlPattern)
            : urlPattern.test(res.url());
        return matched && res.request().method() !== 'OPTIONS';
      },
      { timeout }
    );
    await action();
    return await responsePromise;
  }

  /**
   * 断言 Ant Design 顶部全局提示（message）包含期望文案
   */
  async expectMessage(text: string | RegExp, timeout = 10_000): Promise<void> {
    const notice = this.page.locator('.ant-message-notice-content').filter({ hasText: text });
    await expect(notice.first()).toBeVisible({ timeout });
  }

  /**
   * 断言容器内出现表单校验错误提示（适配 Ant Design Vue v1/v3/v4 的 explain-error / has-error 结构）
   */
  async expectFormValidationErrors(
    container?: Locator,
    minCount = 1,
    timeout = 10_000
  ): Promise<number> {
    const scope = container ?? this.page;
    const errors = scope.locator(
      '.ant-form-item-explain-error, .ant-form-explain, .ant-form-item-has-error, .has-error'
    );
    await expect(errors.first()).toBeVisible({ timeout });
    const count = await errors.count();
    expect(count).toBeGreaterThanOrEqual(minCount);
    return count;
  }

  /**
   * 选择 Ant Design Select 下拉框中的指定选项；不传 optionText 时选择第一个非禁用选项
   */
  async selectOption(selectTrigger: Locator, optionText?: string): Promise<string> {
    await selectTrigger.click();
    // 兼容 Ant Design Vue 保留旧隐藏节点在 DOM 中的情况，只匹配当前 :visible 的下拉面板
    const dropdown = this.page
      .locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden):visible')
      .last();
    await expect(dropdown).toBeVisible({ timeout: 10_000 });
    const options = dropdown.locator(
      '.ant-select-item-option:not(.ant-select-item-option-disabled):visible, .ant-select-dropdown-menu-item:not(.ant-select-dropdown-menu-item-disabled):visible'
    );
    const target = optionText ? options.filter({ hasText: optionText }).first() : options.first();
    await expect(target).toBeVisible({ timeout: 10_000 });
    const chosenText = (await target.innerText()).trim();
    await target.click();
    return chosenText;
  }

  /**
   * 展开 Ant Design Cascader 级联选择器并逐级选择首个可用项，直到选至叶子节点关闭面板
   */
  async selectCascaderFirstLeaf(cascaderTrigger: Locator, maxDepth = 6): Promise<string[]> {
    await cascaderTrigger.click();
    const menusContainer = this.page
      .locator('.ant-cascader-menus:not(.ant-cascader-menus-hidden):visible')
      .last();
    await expect(menusContainer).toBeVisible({ timeout: 10_000 });

    const picked: string[] = [];
    for (let depth = 0; depth < maxDepth; depth += 1) {
      if (!(await menusContainer.isVisible().catch(() => false))) {
        break;
      }
      const columns = menusContainer.locator('.ant-cascader-menu');
      const colCount = await columns.count();
      if (colCount <= depth) {
        // 等待下一级菜单异步加载出来
        const loaded = await expect
          .poll(() => columns.count(), { timeout: 3_000 })
          .toBeGreaterThan(depth)
          .then(() => true)
          .catch(() => false);
        if (!loaded) break;
      }

      const currentCol = columns.nth(depth);
      const items = currentCol.locator(
        '.ant-cascader-menu-item:not(.ant-cascader-menu-item-disabled)'
      );
      if ((await items.count()) === 0) break;

      const firstItem = items.first();
      await expect(firstItem).toBeVisible({ timeout: 5_000 });
      picked.push((await firstItem.innerText()).trim());
      await firstItem.click();
      // 给异步级联请求或面板自动收起一点反应时间
      await this.page.waitForTimeout(300);
    }

    return picked;
  }

  /**
   * 点击 Ant Design 日期选择器并选择“今天”（兼容 Ant Design Vue v1/v3/v4）
   */
  async pickCalendarToday(calendarPicker: Locator): Promise<void> {
    await calendarPicker.click();
    const panel = this.page
      .locator('.ant-calendar-picker-container:visible, .ant-picker-dropdown:not(.ant-picker-dropdown-hidden)')
      .last();
    await expect(panel).toBeVisible({ timeout: 10_000 });
    const todayBtn = panel
      .locator('.ant-calendar-today-btn, .ant-picker-today-btn, .ant-calendar-today, .ant-picker-cell-today')
      .first();
    await expect(todayBtn).toBeVisible({ timeout: 5_000 });
    await todayBtn.click();
  }

  /**
   * 点击可见的 Ant Design 下拉菜单项（如表格行“更多”菜单中的“删除”）
   */
  async clickVisibleDropdownItem(itemText: string | RegExp): Promise<void> {
    const dropdown = this.page.locator('.ant-dropdown:not(.ant-dropdown-hidden)').last();
    await expect(dropdown).toBeVisible({ timeout: 10_000 });
    const item = dropdown
      .locator('.ant-dropdown-menu-item, li[role="menuitem"], a, span')
      .filter({ hasText: itemText })
      .first();
    await expect(item).toBeVisible({ timeout: 5_000 });
    await item.click();
  }

  /**
   * 获取当前最顶层可见的 Ant Design Modal 弹窗定位器
   */
  getActiveModal(): Locator {
    return this.page.locator('.ant-modal-wrap:visible .ant-modal').last();
  }
}
