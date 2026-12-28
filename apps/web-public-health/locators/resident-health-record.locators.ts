import type { Locator } from '@playwright/test';
import {
  buttonByName,
  cascaderInScope,
  modalByText,
  textByContent,
  textboxByName,
  type Scope,
} from '../../../core/antd';

export const searchInput = (parent: Scope): Locator =>
  textboxByName(parent, '查询条件');

export const searchButton = (parent: Scope): Locator =>
  buttonByName(parent, /查\s*询$/);

export const addButton = (parent: Scope): Locator =>
  buttonByName(parent, /新\s*增$/);

export const overviewHeading = (parent: Scope): Locator =>
  textByContent(parent, '档案概况');

export const createRecordModal = (parent: Scope): Locator =>
  modalByText(parent, '【新建】个人档案').first();

export const archiveCascader = (modal: Scope): Locator =>
  cascaderInScope(modal, '请选择').first();

export const emptyAddressCascaders = (modal: Scope): Locator =>
  cascaderInScope(modal, '请选择地址');

export const addressDetailInputs = (modal: Scope): Locator =>
  modal.getByRole('textbox', { name: '请输入补充现住址' });

export const archivePrefixInput = (modal: Scope): Locator =>
  modal.locator('input[disabled]').first();

export const archiveSeqInput = (modal: Scope): Locator =>
  modal.locator('input[placeholder="请输入内容"]').first();

export const deleteReasonModal = (parent: Scope): Locator =>
  modalByText(parent, /删除原因/).last();
