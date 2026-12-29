import { expect, type Locator, type Page } from '@playwright/test';
import {
  buttonByName,
  clickVisibleDropdownItem,
  confirmDialogByText,
  datePickerInScope,
  formItemByLabel,
  mainArea,
  messageNotice,
  openRowMoreMenu,
  pickCalendarToday,
  searchByKeyword,
  selectCascaderFirstLeaf,
  selectInScope,
  selectOption,
  systemPromptDialog,
  tableDataRows,
  visiblePopconfirm,
  waitForSpinDone,
  waitForTableReady,
} from '@/core/antd';
import {
  addButton,
  addressDetailInputs,
  archiveCascader,
  archivePrefixInput,
  archiveSeqInput,
  createRecordModal,
  deleteReasonModal,
  emptyAddressCascaders,
  searchButton,
  searchInput,
} from '@/apps/web-public-health/locators/resident-health-record.locators';

export interface ResidentRowSummary {
  archiveNo: string;
  rowText: string;
}

export interface CreateResidentInput {
  name: string;
  idCard: string;
  addressDetail: string;
  nation?: string;
}

export async function expectResidentListLoaded(page: Page): Promise<void> {
  const area = mainArea(page);
  await expect(page).toHaveURL(/\/grjkdaList/, { timeout: 20_000 });
  await expect(searchButton(area)).toBeVisible({ timeout: 15_000 });
  await waitForTableReady(area, 20_000);
  await expect(tableDataRows(area).first()).toBeVisible({ timeout: 20_000 });
}

export async function getFirstResidentRowSummary(page: Page): Promise<ResidentRowSummary> {
  const firstRow = tableDataRows(mainArea(page)).first();
  await expect(firstRow).toBeVisible({ timeout: 15_000 });
  const rowText = (await firstRow.innerText()).trim();
  const digitMatch = rowText.match(/\b\d{10,22}\b/);
  const archiveNo = digitMatch ? digitMatch[0] : '';
  if (!archiveNo) {
    throw new Error(`未能从首行提取档案号，首行文本: "${rowText}"`);
  }
  return { archiveNo, rowText };
}

export async function searchResident(page: Page, keyword: string): Promise<void> {
  const area = mainArea(page);
  await searchByKeyword(area, searchInput(area), keyword);
}

export async function openCreateResidentModal(page: Page): Promise<Locator> {
  const area = mainArea(page);
  await expect(addButton(area)).toBeVisible();
  await addButton(area).click();
  const modal = createRecordModal(page);
  await expect(modal).toBeVisible({ timeout: 15_000 });
  await waitForSpinDone(modal);
  return modal;
}

export async function fillRequiredCreateForm(
  modal: Locator,
  input: CreateResidentInput
): Promise<{ archiveNo: string }> {
  // 1. 健康档案号（右侧级联选择器选至村/居委会后自动生成前缀与流水号并联动地址）
  const cascader = archiveCascader(modal);
  await expect(cascader).toBeVisible({ timeout: 10_000 });
  await selectCascaderFirstLeaf(cascader);
  await waitForSpinDone(modal);

  // 2. 建档单位
  const orgSelect = selectInScope(formItemByLabel(modal, /建档单位/));
  if (await orgSelect.isVisible().catch(() => false)) {
    const selected = (await orgSelect.innerText()).trim();
    if (!selected || selected.includes('请选择')) {
      await selectOption(orgSelect);
    }
  }

  // 3. 建档日期
  const dateItem = formItemByLabel(modal, /建档日期/);
  const dateInput = dateItem.locator('input').first();
  if (
    (await dateInput.isVisible().catch(() => false)) &&
    !(await dateInput.inputValue().catch(() => ''))
  ) {
    await pickCalendarToday(datePickerInScope(dateItem));
  }

  // 4. 责任医生
  const doctorSelect = selectInScope(formItemByLabel(modal, /责任医生/));
  if (await doctorSelect.isVisible().catch(() => false)) {
    const selected = (await doctorSelect.innerText()).trim();
    if (!selected || selected.includes('请选择')) {
      await selectOption(doctorSelect);
    }
  }

  // 5. 姓名
  const nameInput = formItemByLabel(modal, /^[\s*]*姓名/).locator('input.ant-input').first();
  await expect(nameInput).toBeVisible();
  await nameInput.fill(input.name);

  // 6. 证件类型
  const idTypeSelect = selectInScope(formItemByLabel(modal, /证件类型/));
  if (await idTypeSelect.isVisible().catch(() => false)) {
    const selected = (await idTypeSelect.innerText()).trim();
    if (!selected.includes('居民身份证')) {
      await selectOption(idTypeSelect, '居民身份证');
    }
  }

  // 7. 证件号码（失焦后自动带出性别与出生日期）
  const idCardInput = formItemByLabel(modal, /证件号码/).locator('input.ant-input').first();
  await expect(idCardInput).toBeVisible();
  await idCardInput.fill(input.idCard);
  await idCardInput.blur();

  // 8. 性别（等待自动带出，若仍为空则手动选“男”）
  const genderSelect = selectInScope(formItemByLabel(modal, /性别/));
  if (await genderSelect.isVisible().catch(() => false)) {
    await expect
      .poll(async () => (await genderSelect.innerText()).trim(), { timeout: 1_500 })
      .not.toMatch(/^$|请选择/)
      .catch(async () => {
        await selectOption(genderSelect, '男');
      });
  }

  // 9. 出生日期
  const birthItem = formItemByLabel(modal, /出生日期/);
  const birthInput = birthItem.locator('input').first();
  if (
    (await birthInput.isVisible().catch(() => false)) &&
    !(await birthInput.inputValue().catch(() => ''))
  ) {
    await pickCalendarToday(datePickerInScope(birthItem));
  }

  // 10. 现住址与 11. 户籍地址
  const emptyCascaders = emptyAddressCascaders(modal);
  while ((await emptyCascaders.count()) > 0) {
    await selectCascaderFirstLeaf(emptyCascaders.first());
  }
  const details = addressDetailInputs(modal);
  if ((await details.count()) >= 1) {
    await details.nth(0).fill(input.addressDetail);
  }
  if ((await details.count()) >= 2) {
    await details.nth(1).fill(input.addressDetail);
  }

  // 12. 民族
  const nationSelect = selectInScope(formItemByLabel(modal, /民族/));
  if (await nationSelect.isVisible().catch(() => false)) {
    const selected = (await nationSelect.innerText()).trim();
    if (!selected || selected.includes('请选择')) {
      try {
        await selectOption(nationSelect, input.nation ?? '汉族');
      } catch {
        await selectOption(nationSelect);
      }
    }
  }

  const prefix = (await archivePrefixInput(modal).inputValue().catch(() => '')).trim();
  const seq = (await archiveSeqInput(modal).inputValue().catch(() => '')).trim();
  return { archiveNo: prefix && seq ? `${prefix}${seq}` : '' };
}

export async function saveCreateModalWithScoreDialog(page: Page, modal: Locator): Promise<void> {
  await buttonByName(modal, /保\s*存$/).click();

  // 服务端保存后会弹出“系统提示（得分/评分结果）”el-message-box dialog，点击确定后主弹窗才关闭
  const confirmDialog = systemPromptDialog(page);
  await expect
    .poll(
      async () => {
        if (!(await modal.isVisible().catch(() => false))) {
          return 'closed';
        }
        if (await confirmDialog.isVisible().catch(() => false)) {
          const okBtn = buttonByName(confirmDialog, /确\s*定|保\s*存|继\s*续|是/);
          if (await okBtn.isVisible().catch(() => false)) {
            await okBtn.click();
          }
          await confirmDialog.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
          return 'confirmed';
        }
        return 'waiting';
      },
      { timeout: 30_000, intervals: [300, 500, 800] }
    )
    .not.toBe('waiting');

  await expect(modal).toBeHidden({ timeout: 25_000 }).catch(async (err) => {
    const msg = (await messageNotice(page).allInnerTexts().catch(() => [])).join(' | ');
    throw new Error(`新建弹窗未关闭。页面提示: "${msg || '无'}"。原始错误: ${String(err)}`);
  });

  await waitForTableReady(mainArea(page), 20_000);
}

/**
 * 三步删除居民健康档案：
 * 1. Popconfirm 气泡框「确认删除？」 -> 确定
 * 2. 模态提示框「你真的要删除【xxx】的健康档案吗？」 -> 确定
 * 3. 「删除原因」必填弹窗 -> 填写原因 -> 保存
 */
export async function deleteResidentWithTripleConfirm(page: Page, rowIndex = 0): Promise<void> {
  const area = mainArea(page);
  await openRowMoreMenu(area, rowIndex);
  await clickVisibleDropdownItem(area, /^删\s*除$/);

  const popconfirm = visiblePopconfirm(page, /确认删除/);
  await expect(popconfirm).toBeVisible({ timeout: 10_000 });
  await buttonByName(popconfirm, /确\s*定|删\s*除|是/).click();

  const secondConfirm = confirmDialogByText(page, /真的要删除/);
  const hasSecond = await secondConfirm
    .waitFor({ state: 'visible', timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (hasSecond) {
    await buttonByName(secondConfirm, /确\s*定|删\s*除|是/).click();
    await expect(secondConfirm).toBeHidden({ timeout: 10_000 });
  }

  const reasonModal = deleteReasonModal(page);
  const hasReason = await reasonModal
    .waitFor({ state: 'visible', timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (hasReason) {
    const reasonInput = reasonModal.locator('textarea').first();
    await expect(reasonInput).toBeVisible({ timeout: 5_000 });
    await reasonInput.fill('E2E 自动化测试清理数据');
    await buttonByName(reasonModal, /保\s*存|确\s*定/).click();
    await expect(reasonModal).toBeHidden({ timeout: 15_000 });
  }

  await waitForSpinDone(area, 20_000);
  await waitForTableReady(area, 20_000);
}

export async function cleanupResidentByKeyword(page: Page, keyword: string): Promise<boolean> {
  if (!keyword) return false;
  await searchResident(page, keyword);
  const rows = tableDataRows(mainArea(page));
  if ((await rows.count()) === 0) return false;
  const firstText = (await rows.first().innerText()).trim();
  if (!firstText.includes(keyword)) return false;
  await deleteResidentWithTripleConfirm(page, 0);
  return true;
}
