import type { Locator } from '@playwright/test';
import {
  buttonByName,
  formItemByLabel,
  selectInScope,
  type Scope,
} from '../../../core/antd';

export const keywordSearchInput = (parent: Scope): Locator =>
  parent
    .locator('input[placeholder*="姓名"], input[placeholder*="关键字"], input[placeholder*="身份证"]')
    .first();

export const searchButton = (parent: Scope): Locator =>
  buttonByName(parent, /查\s*询$/);

export const addButton = (parent: Scope): Locator =>
  buttonByName(parent, /新\s*增$/);

export const editNameInput = (modal: Scope): Locator =>
  modal.locator('input[placeholder="姓名"]').first();

export const editIdCardInput = (modal: Scope): Locator =>
  modal.locator('input[placeholder="证件号码"]').first();

export const editBirthInput = (modal: Scope): Locator =>
  modal.locator('input[placeholder="请选择日期"]').first();

export const editGenderSelect = (modal: Scope): Locator =>
  selectInScope(formItemByLabel(modal, /性别/));
