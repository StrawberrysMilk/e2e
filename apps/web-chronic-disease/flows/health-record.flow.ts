import { expect, type Locator, type Page } from '@playwright/test';
import {
  activeModal,
  mainArea,
  tableDataRows,
  waitForSpinDone,
  waitForTableReady,
} from '@/core/antd';
import {
  addButton,
  editBirthInput,
  editGenderSelect,
  editIdCardInput,
  editNameInput,
  searchButton,
} from '@/apps/web-chronic-disease/locators/health-record.locators';

export interface ChronicEditRecordSnapshot {
  name: string;
  idCard: string;
  gender: string;
  birthDate: string;
}

export async function expectChronicListLoaded(
  page: Page,
  urlPattern: RegExp,
  requireRows = true
): Promise<void> {
  const area = mainArea(page);
  await expect(page).toHaveURL(urlPattern, { timeout: 20_000 });
  await expect(searchButton(area)).toBeVisible({ timeout: 15_000 });
  await waitForTableReady(area, 20_000);
  if (requireRows) {
    await expect(tableDataRows(area).first()).toBeVisible({ timeout: 20_000 });
  }
}

export async function openChronicCreateModal(page: Page): Promise<Locator> {
  const area = mainArea(page);
  await expect(addButton(area)).toBeVisible();
  await addButton(area).click();
  const modal = activeModal(page);
  await expect(modal).toBeVisible({ timeout: 15_000 });
  await expect(modal).toContainText('个人基本信息');
  await waitForSpinDone(modal);
  return modal;
}

/**
 * 从编辑弹窗中读取核心回填字段（只读，等待异步详情接口回填完成后读取）
 */
export async function readChronicEditSnapshot(
  modal: Locator
): Promise<ChronicEditRecordSnapshot> {
  const nameInput = editNameInput(modal);
  await expect(nameInput).toBeVisible({ timeout: 15_000 });
  await expect(nameInput).not.toHaveValue('', { timeout: 15_000 });
  await waitForSpinDone(modal, 15_000);

  const name = (await nameInput.inputValue().catch(() => '')).trim();
  const idCard = (await editIdCardInput(modal).inputValue().catch(() => '')).trim();
  const birthDate = (await editBirthInput(modal).inputValue().catch(() => '')).trim();
  const gender = (await editGenderSelect(modal).innerText().catch(() => '')).trim();

  return { name, idCard, gender, birthDate };
}
