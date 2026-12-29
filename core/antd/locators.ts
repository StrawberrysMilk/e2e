import type { Locator } from '@playwright/test';
import { pageOf, type Scope } from '@/core/antd/scope';

// ==========================================================
// 1. 中后台通用壳层（顶部导航、左侧菜单、主工作区、多标签 Tab）
// ==========================================================

export const layoutHeader = (parent: Scope): Locator =>
  parent.locator('.ant-layout-header').first();

export const topMenu = (parent: Scope): Locator =>
  parent.getByRole('menu').nth(0);

export const sidebarMenu = (parent: Scope): Locator =>
  parent.getByRole('menu').nth(1);

export const mainArea = (parent: Scope): Locator =>
  parent.locator('main').first();

export const menuItemByName = (parent: Scope, name: string | RegExp, exact = false): Locator =>
  parent.getByRole('menuitem', { name, exact }).first();

export const tabByName = (parent: Scope, name: string | RegExp): Locator =>
  parent.getByRole('tab', { name }).first();

// ==========================================================
// 2. 通用按钮、输入框、单选、表单项
// ==========================================================

export const buttonByName = (parent: Scope, name: string | RegExp): Locator =>
  parent.getByRole('button', { name }).first();

export const textboxByName = (parent: Scope, name: string | RegExp): Locator =>
  parent.getByRole('textbox', { name }).first();

export const textByContent = (parent: Scope, text: string | RegExp, exact = false): Locator =>
  parent.getByText(text, { exact }).first();

export const radioLabelByName = (parent: Scope, name: string | RegExp): Locator =>
  parent
    .locator('.ant-radio-button-wrapper, .ant-radio-wrapper')
    .filter({ hasText: name })
    .first();

export const formItemByLabel = (parent: Scope, labelPattern: RegExp): Locator =>
  parent
    .locator('.ant-form-item')
    .filter({
      has: pageOf(parent).locator('.ant-form-item-label').filter({ hasText: labelPattern }),
    })
    .first();

export const selectInScope = (parent: Scope): Locator =>
  parent.locator('.ant-select').first();

export const cascaderInScope = (parent: Scope, placeholder?: string): Locator =>
  placeholder
    ? parent.locator(`.ant-cascader-picker:has(input[placeholder="${placeholder}"])`)
    : parent.locator('.ant-cascader-picker');

export const datePickerInScope = (parent: Scope): Locator =>
  parent.locator('.ant-calendar-picker, .ant-picker').first();

export const formValidationErrors = (parent: Scope): Locator =>
  parent.locator(
    '.ant-form-item-explain-error, .ant-form-explain, .ant-form-item-has-error, .has-error'
  );

// ==========================================================
// 3. 表格与分页（兼容 Ant Design 固定列拆分表格结构）
// ==========================================================

export const tableRoot = (parent: Scope): Locator =>
  parent.locator('.ant-table').first();

export const tableDataRows = (parent: Scope): Locator =>
  parent.locator(
    '.ant-table-scroll .ant-table-tbody > tr.ant-table-row:not(.ant-table-measure-row):not(.ant-table-placeholder)'
  );

export const fixedRightTableRows = (parent: Scope): Locator =>
  parent.locator('.ant-table-fixed-right .ant-table-tbody > tr.ant-table-row');

export const paginationTotalText = (parent: Scope): Locator =>
  parent
    .locator('.ant-pagination-total-text')
    .or(parent.getByText(/^共\s*\d+\s*条$/))
    .first();

// ==========================================================
// 4. 全局加载、提示、浮层与弹窗（挂在 body，自动通过 pageOf 定位）
// ==========================================================

export const spinOverlay = (parent: Scope): Locator =>
  parent.locator('.ant-spin-spinning');

export const messageNotice = (parent: Scope, text?: string | RegExp): Locator => {
  const base = pageOf(parent).locator('.ant-message-notice-content:visible');
  return text ? base.filter({ hasText: text }) : base;
};

export const activeModal = (parent: Scope): Locator =>
  pageOf(parent).locator('.ant-modal-wrap:visible .ant-modal').last();

export const modalByText = (parent: Scope, text: string | RegExp): Locator =>
  pageOf(parent).locator('.ant-modal-wrap:visible .ant-modal').filter({ hasText: text });

export const visibleSelectDropdown = (parent: Scope): Locator =>
  pageOf(parent).locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden):visible').last();

export const visibleSelectOptions = (parent: Scope, optionText?: string): Locator => {
  const options = visibleSelectDropdown(parent).locator(
    '.ant-select-item-option:not(.ant-select-item-option-disabled):visible, .ant-select-dropdown-menu-item:not(.ant-select-dropdown-menu-item-disabled):visible'
  );
  return optionText ? options.filter({ hasText: optionText }).first() : options.first();
};

export const visibleCascaderMenus = (parent: Scope): Locator =>
  pageOf(parent).locator('.ant-cascader-menus:not(.ant-cascader-menus-hidden):visible').last();

export const visibleCalendarPanel = (parent: Scope): Locator =>
  pageOf(parent)
    .locator('.ant-calendar-picker-container:visible, .ant-picker-dropdown:not(.ant-picker-dropdown-hidden):visible')
    .last();

export const visibleDropdownMenu = (parent: Scope): Locator =>
  pageOf(parent).locator('.ant-dropdown:not(.ant-dropdown-hidden):visible').last();

export const visiblePopconfirm = (parent: Scope, textPattern = /确认删除/): Locator =>
  pageOf(parent)
    .locator('.ant-popover:visible')
    .or(pageOf(parent).getByRole('tooltip').filter({ hasText: textPattern }))
    .last();

export const confirmDialogByText = (parent: Scope, textPattern: RegExp): Locator =>
  pageOf(parent)
    .locator('.ant-modal-confirm:visible, .el-message-box:visible, .ant-modal-wrap:visible .ant-modal')
    .filter({ hasText: textPattern })
    .last();

export const systemPromptDialog = (parent: Scope): Locator =>
  pageOf(parent)
    .getByRole('dialog', { name: /系统提示/ })
    .or(
      pageOf(parent)
        .locator('.ant-modal-confirm:visible, .el-message-box:visible')
        .filter({ hasNotText: '【新建】个人档案' })
    )
    .last();
