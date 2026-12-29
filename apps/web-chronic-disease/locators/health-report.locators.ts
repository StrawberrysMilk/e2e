import type { Locator } from '@playwright/test';
import { buttonByName, pageOf, textByContent, type Scope } from '@/core/antd';

export const extendedBizTrigger = (parent: Scope): Locator =>
  textByContent(parent, '拓展业务');

export const extendedBizMenuItem = (parent: Scope, name: string | RegExp): Locator =>
  pageOf(parent)
    .locator('.ant-dropdown:not(.ant-dropdown-hidden):visible .ant-dropdown-menu-item, .ant-dropdown:not(.ant-dropdown-hidden):visible li, .ant-popover:visible li, .ant-popover:visible a')
    .filter({ hasText: name })
    .first();

export const extendedBizVisibleItems = (parent: Scope): Locator =>
  pageOf(parent)
    .locator('.ant-dropdown:not(.ant-dropdown-hidden):visible .ant-dropdown-menu-item, .ant-dropdown:not(.ant-dropdown-hidden):visible li[role="menuitem"]');

// 健康管理评估报告弹窗容器与固定头/尾/滚动区
export const reportModalWrap = (parent: Scope): Locator =>
  pageOf(parent).locator('.ant-modal-wrap.hzpgbg-modal-wrap:visible').first();

export const reportHeader = (modal: Scope): Locator =>
  modal.locator('.hzpgbg-header').first();

export const reportFooter = (modal: Scope): Locator =>
  modal.locator('.hzpgbg-footer').first();

export const reportScrollBody = (modal: Scope): Locator =>
  modal.locator('.hzpgbg-scroll').first();

export const reportCloseIconBtn = (modal: Scope): Locator =>
  reportHeader(modal).locator('.hzpgbg-icon-btn').last();

export const reportCloseFooterBtn = (modal: Scope): Locator =>
  buttonByName(reportFooter(modal), /关\s*闭$/);

export const printReportBtn = (modal: Scope): Locator =>
  buttonByName(reportHeader(modal), /打印报告/);

export const pushMiniProgramBtn = (modal: Scope): Locator =>
  buttonByName(reportHeader(modal), /推送小程序/);

export const templateBtn = (modal: Scope): Locator =>
  buttonByName(modal, /建议模板/);

export const saveSummaryBtn = (modal: Scope): Locator =>
  buttonByName(modal, /保存总结/);

export const summaryTextarea = (modal: Scope): Locator =>
  modal.locator('textarea').last();

export const retryDetailBtns = (modal: Scope): Locator =>
  modal.getByRole('button', { name: /重\s*试/ });

export const scrollTableShells = (modal: Scope): Locator =>
  modal.locator('.hzpgbg-table-shell--scroll');

export const bloodPressureTable = (modal: Scope): Locator =>
  modal.locator('table').filter({ hasText: '最高值（收/舒）' }).first();

export const templateSubModal = (parent: Scope): Locator =>
  pageOf(parent)
    .getByText('选择模板引用到医生总结，或维护常用模板')
    .first();
