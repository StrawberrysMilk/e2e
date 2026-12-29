import { expect, type Locator, type Response } from '@playwright/test';
import {
  activeModal,
  buttonByName,
  fixedRightTableRows,
  layoutHeader,
  menuItemByName,
  paginationTotalText,
  radioLabelByName,
  sidebarMenu,
  spinOverlay,
  tabByName,
  tableDataRows,
  tableRoot,
  topMenu,
  visibleCalendarPanel,
  visibleCascaderMenus,
  visibleDropdownMenu,
  visibleSelectOptions,
} from '@/core/antd/locators';
import { pageOf, type Scope } from '@/core/antd/scope';

// ==========================================================
// 1. 同步与等待原语（严禁 waitForTimeout）
// ==========================================================

export async function waitForSpinDone(parent: Scope, timeout = 15_000): Promise<void> {
  const spinning = spinOverlay(parent);
  if ((await spinning.count()) > 0) {
    await expect(spinning.first()).toBeHidden({ timeout });
  }
}

export async function waitForTableReady(parent: Scope, timeout = 20_000): Promise<Locator> {
  const table = tableRoot(parent);
  await expect(table).toBeVisible({ timeout });
  await waitForSpinDone(parent, timeout);
  return table;
}

export async function waitForApiResponse(
  parent: Scope,
  urlPattern: string | RegExp,
  action: () => Promise<void>,
  timeout = 20_000
): Promise<Response> {
  const page = pageOf(parent);
  const responsePromise = page.waitForResponse(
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

// ==========================================================
// 2. 壳层导航常用动作
// ==========================================================

export async function waitForLayoutReady(parent: Scope): Promise<void> {
  await expect(layoutHeader(parent)).toBeVisible();
  await expect(topMenu(parent)).toBeVisible();
  await expect(sidebarMenu(parent)).toBeVisible();
  await waitForSpinDone(parent);
}

export async function switchTopModule(parent: Scope, moduleName: string): Promise<void> {
  const item = menuItemByName(topMenu(parent), moduleName);
  await expect(item).toBeVisible();
  await item.click();
  await waitForSpinDone(parent);
}

export async function clickSidebarMenu(parent: Scope, menuName: string): Promise<void> {
  const item = menuItemByName(sidebarMenu(parent), menuName);
  await expect(item).toBeVisible();
  await item.click();
  await waitForSpinDone(parent);
}

export async function openSidebarSubmenu(
  parent: Scope,
  parentMenuName: string,
  childMenuName: string
): Promise<void> {
  const child = menuItemByName(sidebarMenu(parent), childMenuName, true);
  if (!(await child.isVisible())) {
    await clickSidebarMenu(parent, parentMenuName);
  }
  await expect(child).toBeVisible({ timeout: 10_000 });
  await child.click();
  await waitForSpinDone(parent);
}

export async function waitForActiveTab(parent: Scope, tabTitle: string): Promise<void> {
  const tab = tabByName(parent, tabTitle);
  await expect(tab).toBeVisible({ timeout: 15_000 });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
}

// ==========================================================
// 3. 控件交互常用动作（下拉、级联、日期、单选、下拉菜单）
// ==========================================================

export async function selectOption(selectTrigger: Locator, optionText?: string): Promise<string> {
  await selectTrigger.click();
  const target = visibleSelectOptions(selectTrigger, optionText);
  await expect(target).toBeVisible({ timeout: 10_000 });
  const chosenText = (await target.innerText()).trim();
  await target.click();
  return chosenText;
}

export async function selectCascaderFirstLeaf(
  cascaderTrigger: Locator,
  maxDepth = 6
): Promise<string[]> {
  await cascaderTrigger.click();
  const menusContainer = visibleCascaderMenus(cascaderTrigger);
  await expect(menusContainer).toBeVisible({ timeout: 10_000 });

  const picked: string[] = [];
  for (let depth = 0; depth < maxDepth; depth += 1) {
    if (!(await menusContainer.isVisible().catch(() => false))) {
      break;
    }
    const columns = menusContainer.locator('.ant-cascader-menu');
    const colCount = await columns.count();
    if (colCount <= depth) {
      const loaded = await expect
        .poll(() => columns.count(), { timeout: 3_000 })
        .toBeGreaterThan(depth)
        .then(() => true)
        .catch(() => false);
      if (!loaded) break;
    }

    const items = columns
      .nth(depth)
      .locator('.ant-cascader-menu-item:not(.ant-cascader-menu-item-disabled)');
    if ((await items.count()) === 0) break;

    const firstItem = items.first();
    await expect(firstItem).toBeVisible({ timeout: 5_000 });
    picked.push((await firstItem.innerText()).trim());
    await firstItem.click();

    // 等待下一列异步加载或级联面板自动收起（替代固定 sleep）
    await expect
      .poll(
        async () => {
          const visible = await menusContainer.isVisible().catch(() => false);
          if (!visible) return true;
          return (await columns.count()) > depth + 1;
        },
        { timeout: 1_500 }
      )
      .toBe(true)
      .catch(() => {});
  }

  return picked;
}

export async function pickCalendarToday(calendarPicker: Locator): Promise<void> {
  await calendarPicker.click();
  const panel = visibleCalendarPanel(calendarPicker);
  await expect(panel).toBeVisible({ timeout: 10_000 });
  const todayBtn = panel
    .locator('.ant-calendar-today-btn, .ant-picker-today-btn, .ant-calendar-today, .ant-picker-cell-today')
    .first();
  await expect(todayBtn).toBeVisible({ timeout: 5_000 });
  await todayBtn.click();
}

export async function clickRadioOption(parent: Scope, name: string | RegExp): Promise<void> {
  const label = radioLabelByName(parent, name);
  await expect(label).toBeVisible({ timeout: 10_000 });
  await label.click();
  await waitForSpinDone(parent);
}

export async function clickVisibleDropdownItem(parent: Scope, itemText: string | RegExp): Promise<void> {
  const dropdown = visibleDropdownMenu(parent);
  await expect(dropdown).toBeVisible({ timeout: 10_000 });
  const item = dropdown
    .locator('.ant-dropdown-menu-item, li[role="menuitem"], a, span')
    .filter({ hasText: itemText })
    .first();
  await expect(item).toBeVisible({ timeout: 5_000 });
  await item.click();
}

// ==========================================================
// 4. 列表查询、分页读取、行操作与弹窗关闭
// ==========================================================

export async function searchByKeyword(
  parent: Scope,
  input: Locator,
  keyword: string
): Promise<void> {
  await expect(input).toBeVisible({ timeout: 10_000 });
  await input.click();
  await input.fill(keyword);
  await buttonByName(parent, /查\s*询$/).click();
  await waitForTableReady(parent, 20_000);
}

export async function clearSearchAndReload(parent: Scope, input: Locator): Promise<void> {
  await searchByKeyword(parent, input, '');
}

export async function getPaginationTotal(parent: Scope): Promise<number> {
  const totalLocator = paginationTotalText(parent);
  await expect(totalLocator).toBeVisible({ timeout: 15_000 });
  const text = (await totalLocator.innerText()).trim();
  const match = text.match(/(\d+)/);
  if (!match) {
    throw new Error(`未能从分页文本中解析记录总数: "${text}"`);
  }
  return Number(match[1]);
}

export async function getPaginationTotalOrZero(parent: Scope): Promise<number> {
  const totalLocator = paginationTotalText(parent);
  if (!(await totalLocator.isVisible().catch(() => false))) {
    return 0;
  }
  const text = (await totalLocator.innerText()).trim();
  const match = text.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export async function getRowActionScope(parent: Scope, rowIndex = 0): Promise<Locator> {
  const fixedRows = fixedRightTableRows(parent);
  return (await fixedRows.count()) > rowIndex
    ? fixedRows.nth(rowIndex)
    : tableDataRows(parent).nth(rowIndex);
}

export async function openRowEditModal(parent: Scope, rowIndex = 0): Promise<Locator> {
  const scope = await getRowActionScope(parent, rowIndex);
  const editTrigger = scope.getByText('编辑', { exact: true }).first();
  await expect(editTrigger).toBeVisible({ timeout: 15_000 });
  await editTrigger.click();

  const modal = activeModal(parent);
  await expect(modal).toBeVisible({ timeout: 15_000 });
  await waitForSpinDone(modal);
  return modal;
}

export async function openRowMoreMenu(parent: Scope, rowIndex = 0): Promise<Locator> {
  const scope = await getRowActionScope(parent, rowIndex);
  const moreTrigger = scope.getByText('更多', { exact: true }).first();
  await expect(moreTrigger).toBeVisible({ timeout: 15_000 });
  await moreTrigger.hover();

  const dropdown = visibleDropdownMenu(parent);
  if (!(await dropdown.isVisible().catch(() => false))) {
    await moreTrigger.click();
  }
  await expect(dropdown).toBeVisible({ timeout: 10_000 });
  return dropdown;
}

export async function readRowMoreMenuItems(parent: Scope, rowIndex = 0): Promise<string[]> {
  const dropdown = await openRowMoreMenu(parent, rowIndex);
  const items = await dropdown
    .locator('.ant-dropdown-menu-item, li[role="menuitem"]')
    .allInnerTexts();
  return items.map((t) => t.trim()).filter(Boolean);
}

export async function closeModalSafely(modal: Locator): Promise<void> {
  const cancelBtn = buttonByName(modal, /取\s*消$/);
  if (await cancelBtn.isVisible().catch(() => false)) {
    await cancelBtn.click();
  } else {
    await modal.locator('.ant-modal-close').first().click();
  }
  const confirmModal = pageOf(modal).locator('.ant-modal-confirm:visible').last();
  if (await confirmModal.isVisible().catch(() => false)) {
    const okBtn = buttonByName(confirmModal, /确\s*定|是/);
    if (await okBtn.isVisible().catch(() => false)) {
      await okBtn.click();
    }
  }
  await expect(modal).toBeHidden({ timeout: 10_000 });
}
