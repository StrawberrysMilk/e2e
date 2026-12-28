import { expect, type Locator, type Page } from '@playwright/test';
import { AntdHelper } from '../../../core/helpers/antd.helper';

export interface ResidentRowSummary {
  archiveNo: string;
  rowText: string;
}

export interface CreateResidentInput {
  name: string;
  idCard: string;
  addressDetail: string;
  /** 可选指定民族，默认选择汉族（找不到则选第一个可用项） */
  nation?: string;
}

/**
 * 区域公共卫生系统 - 居民健康档案列表与建档弹窗（/grjkdaList）
 */
export class ResidentHealthRecordPage {
  readonly antd: AntdHelper;
  readonly mainArea: Locator;
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly addButton: Locator;
  readonly overviewHeading: Locator;

  constructor(private readonly page: Page) {
    this.antd = new AntdHelper(page);
    this.mainArea = page.locator('main').first();
    this.searchInput = this.mainArea.getByRole('textbox', { name: '查询条件' }).first();
    // 按钮内含 Ant Design 图标 aria-label（如 "图标: search 查询"），用结尾锚定避开“高级查询”
    this.searchButton = this.mainArea.getByRole('button', { name: /查\s*询$/ }).first();
    this.addButton = this.mainArea.getByRole('button', { name: /新\s*增$/ }).first();
    this.overviewHeading = this.mainArea.getByText('档案概况', { exact: false }).first();
  }

  /**
   * 等待列表页路由、表格和首行数据加载就绪
   */
  async expectListLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/grjkdaList/, { timeout: 20_000 });
    await expect(this.searchButton).toBeVisible({ timeout: 15_000 });
    await this.antd.waitForTableReady(this.mainArea, 20_000);
    await expect(this.getDataRows().first()).toBeVisible({ timeout: 20_000 });
  }

  /**
   * 获取主表格有效数据行（优先锁定 Ant Design 拆分表格的主滚动区，避免与固定操作列重复计数）
   */
  getDataRows(): Locator {
    return this.mainArea.locator(
      '.ant-table-scroll .ant-table-tbody > tr.ant-table-row:not(.ant-table-measure-row):not(.ant-table-placeholder)'
    );
  }

  /**
   * 读取分页总数文本中的记录条数（例如：“共 142773 条” -> 142773）
   */
  async getPaginationTotal(): Promise<number> {
    const totalLocator = this.mainArea
      .locator('.ant-pagination-total-text')
      .or(this.mainArea.getByText(/^共\s*\d+\s*条$/))
      .first();
    await expect(totalLocator).toBeVisible({ timeout: 15_000 });
    const text = (await totalLocator.innerText()).trim();
    const match = text.match(/(\d+)/);
    if (!match) {
      throw new Error(`未能从分页文本中解析记录总数: "${text}"`);
    }
    return Number(match[1]);
  }

  /**
   * 尝试读取分页总数（空结果时分页区域可能隐藏，返回 0）
   */
  async getPaginationTotalOrZero(): Promise<number> {
    const totalLocator = this.mainArea
      .locator('.ant-pagination-total-text')
      .or(this.mainArea.getByText(/^共\s*\d+\s*条$/))
      .first();
    if (!(await totalLocator.isVisible().catch(() => false))) {
      return 0;
    }
    const text = (await totalLocator.innerText()).trim();
    const match = text.match(/(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  /**
   * 读取当前列表首行记录的档案号与完整行文本
   */
  async getFirstRowSummary(): Promise<ResidentRowSummary> {
    const firstRow = this.getDataRows().first();
    await expect(firstRow).toBeVisible({ timeout: 15_000 });
    const rowText = (await firstRow.innerText()).trim();
    const digitMatch = rowText.match(/\b\d{10,22}\b/);
    const archiveNo = digitMatch ? digitMatch[0] : '';
    if (!archiveNo) {
      throw new Error(`未能从首行提取档案号，首行文本: "${rowText}"`);
    }
    return { archiveNo, rowText };
  }

  /**
   * 输入查询条件并点击“查询”
   */
  async searchByKeyword(keyword: string): Promise<void> {
    await expect(this.searchInput).toBeVisible();
    await this.searchInput.click();
    await this.searchInput.fill(keyword);
    await this.searchButton.click();
    await this.antd.waitForTableReady(this.mainArea, 20_000);
  }

  /**
   * 清空查询条件并重新查询恢复列表
   */
  async clearSearchAndReload(): Promise<void> {
    await expect(this.searchInput).toBeVisible();
    await this.searchInput.click();
    await this.searchInput.fill('');
    await this.searchButton.click();
    await this.antd.waitForTableReady(this.mainArea, 20_000);
  }

  /**
   * 选中当前列表首行，触发右侧“档案概况”面板联动
   */
  async selectFirstRow(): Promise<void> {
    const firstRow = this.getDataRows().first();
    await expect(firstRow).toBeVisible();
    await firstRow.click();
    await this.antd.waitForSpinDone(this.mainArea);
  }

  /**
   * 点击“+ 新增”按钮打开“【新建】个人档案”弹窗
   */
  async openCreateModal(): Promise<Locator> {
    await expect(this.addButton).toBeVisible();
    await this.addButton.click();
    const modal = this.page
      .locator('.ant-modal-wrap:visible .ant-modal')
      .filter({ hasText: '【新建】个人档案' })
      .first();
    await expect(modal).toBeVisible({ timeout: 15_000 });
    await this.antd.waitForSpinDone(modal);
    return modal;
  }

  /**
   * 定位建档弹窗内指定 label 的表单项容器
   */
  private getFormItem(modal: Locator, labelPattern: RegExp): Locator {
    return modal
      .locator('.ant-form-item')
      .filter({
        has: this.page.locator('.ant-form-item-label').filter({ hasText: labelPattern }),
      })
      .first();
  }

  /**
   * 填写“【新建】个人档案”弹窗中的 12 个必填项，并返回生成/读取到的档案号（若已生成）
   */
  async fillRequiredCreateForm(
    modal: Locator,
    input: CreateResidentInput
  ): Promise<{ archiveNo: string }> {
    // 1. 健康档案号（右侧级联选择器 wrapper 选至村/居委会后自动生成左侧档案号）
    const archiveCascader = modal
      .locator('.ant-cascader-picker:has(input[placeholder="请选择"])')
      .first();
    await expect(archiveCascader).toBeVisible({ timeout: 10_000 });
    await this.antd.selectCascaderFirstLeaf(archiveCascader);
    await this.antd.waitForSpinDone(modal);

    // 2. 建档单位（Select，若为空则选首项）
    const orgItem = this.getFormItem(modal, /建档单位/);
    const orgSelect = orgItem.locator('.ant-select').first();
    if (await orgSelect.isVisible().catch(() => false)) {
      const selected = (await orgSelect.innerText()).trim();
      if (!selected || selected.includes('请选择')) {
        await this.antd.selectOption(orgSelect);
      }
    }

    // 3. 建档日期（DatePicker，默认选今天）
    const dateItem = this.getFormItem(modal, /建档日期/);
    const dateInput = dateItem.locator('input').first();
    if (
      (await dateInput.isVisible().catch(() => false)) &&
      !(await dateInput.inputValue().catch(() => ''))
    ) {
      await this.antd.pickCalendarToday(dateItem.locator('.ant-calendar-picker, .ant-picker').first());
    }

    // 4. 责任医生（Select，选首项）
    const doctorItem = this.getFormItem(modal, /责任医生/);
    const doctorSelect = doctorItem.locator('.ant-select').first();
    if (await doctorSelect.isVisible().catch(() => false)) {
      const selected = (await doctorSelect.innerText()).trim();
      if (!selected || selected.includes('请选择')) {
        await this.antd.selectOption(doctorSelect);
      }
    }

    // 5. 姓名
    const nameInput = this.getFormItem(modal, /^[\s*]*姓名/).locator('input.ant-input').first();
    await expect(nameInput).toBeVisible();
    await nameInput.fill(input.name);

    // 6. 证件类型（默认“居民身份证”，若未选则选中）
    const idTypeItem = this.getFormItem(modal, /证件类型/);
    const idTypeSelect = idTypeItem.locator('.ant-select').first();
    if (await idTypeSelect.isVisible().catch(() => false)) {
      const selected = (await idTypeSelect.innerText()).trim();
      if (!selected.includes('居民身份证')) {
        await this.antd.selectOption(idTypeSelect, '居民身份证');
      }
    }

    // 7. 证件号码（失焦后自动带出性别与出生日期）
    const idCardInput = this.getFormItem(modal, /证件号码/).locator('input.ant-input').first();
    await expect(idCardInput).toBeVisible();
    await idCardInput.fill(input.idCard);
    await idCardInput.blur();
    await this.page.waitForTimeout(300);

    // 8. 性别（若未自动带出，则手动选“男”）
    const genderItem = this.getFormItem(modal, /性别/);
    const genderSelect = genderItem.locator('.ant-select').first();
    if (await genderSelect.isVisible().catch(() => false)) {
      const selected = (await genderSelect.innerText()).trim();
      if (!selected || selected.includes('请选择')) {
        await this.antd.selectOption(genderSelect, '男');
      }
    }

    // 9. 出生日期（若未自动带出，则选择今天）
    const birthItem = this.getFormItem(modal, /出生日期/);
    const birthInput = birthItem.locator('input').first();
    if (
      (await birthInput.isVisible().catch(() => false)) &&
      !(await birthInput.inputValue().catch(() => ''))
    ) {
      await this.antd.pickCalendarToday(birthItem.locator('.ant-calendar-picker, .ant-picker').first());
    }

    // 10. 现住址与 11. 户籍地址（选择健康档案号后通常会自动联动填充，仅在未填充时选择）
    const emptyAddressCascaders = modal.locator(
      '.ant-cascader-picker:has(input[placeholder="请选择地址"])'
    );
    while ((await emptyAddressCascaders.count()) > 0) {
      await this.antd.selectCascaderFirstLeaf(emptyAddressCascaders.first());
    }
    const addressDetails = modal.getByRole('textbox', { name: '请输入补充现住址' });
    if ((await addressDetails.count()) >= 1) {
      await addressDetails.nth(0).fill(input.addressDetail);
    }
    if ((await addressDetails.count()) >= 2) {
      await addressDetails.nth(1).fill(input.addressDetail);
    }

    // 12. 民族（优先选择汉族）
    const nationItem = this.getFormItem(modal, /民族/);
    const nationSelect = nationItem.locator('.ant-select').first();
    if (await nationSelect.isVisible().catch(() => false)) {
      const selected = (await nationSelect.innerText()).trim();
      if (!selected || selected.includes('请选择')) {
        try {
          await this.antd.selectOption(nationSelect, input.nation ?? '汉族');
        } catch {
          await this.antd.selectOption(nationSelect);
        }
      }
    }

    // 读取生成的档案号前缀与流水号（健康档案号区块未包裹在 .ant-form-item-label 内，直接按结构读取）
    const archivePrefix = (
      await modal.locator('input[disabled]').first().inputValue().catch(() => '')
    ).trim();
    const archiveSeq = (
      await modal.locator('input[placeholder="请输入内容"]').first().inputValue().catch(() => '')
    ).trim();
    const archiveNo = archivePrefix && archiveSeq ? `${archivePrefix}${archiveSeq}` : '';
    return { archiveNo };
  }

  /**
   * 点击首行操作列的“编辑”触发器并等待编辑弹窗加载完成
   */
  async openFirstRowEditModal(): Promise<Locator> {
    const fixedRightRow = this.mainArea
      .locator('.ant-table-fixed-right .ant-table-tbody > tr.ant-table-row')
      .first();
    const scope = (await fixedRightRow.count()) > 0 ? fixedRightRow : this.getDataRows().first();
    const editTrigger = scope.getByText('编辑', { exact: true }).first();
    await expect(editTrigger).toBeVisible({ timeout: 15_000 });
    await editTrigger.click();

    const modal = this.antd.getActiveModal();
    await expect(modal).toBeVisible({ timeout: 15_000 });
    await this.antd.waitForSpinDone(modal);
    return modal;
  }

  /**
   * 通过指定行的“更多 -> 删除”菜单删除记录并处理确认弹窗
   * @param rowIndex 目标行下标（默认 0，建议先按唯一标识精确筛选后再调用，防止误删）
   */
  async deleteRowByMoreMenu(rowIndex = 0): Promise<void> {
    const fixedRightRows = this.mainArea.locator(
      '.ant-table-fixed-right .ant-table-tbody > tr.ant-table-row'
    );
    const scope =
      (await fixedRightRows.count()) > rowIndex
        ? fixedRightRows.nth(rowIndex)
        : this.getDataRows().nth(rowIndex);

    const moreTrigger = scope.getByText('更多', { exact: true }).first();
    await expect(moreTrigger).toBeVisible({ timeout: 15_000 });
    // Ant Design 下拉菜单可能是 hover 或 click 触发，先 click 再兼容 hover
    await moreTrigger.click();
    const dropdownVisible = await this.page
      .locator('.ant-dropdown:not(.ant-dropdown-hidden)')
      .first()
      .isVisible()
      .catch(() => false);
    if (!dropdownVisible) {
      await moreTrigger.hover();
    }

    await this.antd.clickVisibleDropdownItem(/^删\s*除$/);

    // 处理删除二次确认（第 1 层：Popconfirm 气泡框“确认删除？”）
    const popconfirm = this.page
      .locator('.ant-popover:visible')
      .or(this.page.getByRole('tooltip').filter({ hasText: /确认删除/ }))
      .last();
    await expect(popconfirm).toBeVisible({ timeout: 10_000 });
    await popconfirm.getByRole('button', { name: /确\s*定|删\s*除|是/ }).first().click();

    // 处理删除二次确认（第 2 层：模态提示框“你真的要删除【xxx】的健康档案吗？”）
    const secondConfirm = this.page
      .locator('.ant-modal-confirm:visible, .el-message-box:visible, .ant-modal-wrap:visible .ant-modal')
      .filter({ hasText: /真的要删除/ })
      .last();
    const hasSecondConfirm = await secondConfirm
      .waitFor({ state: 'visible', timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    if (hasSecondConfirm) {
      await secondConfirm.getByRole('button', { name: /确\s*定|删\s*除|是/ }).first().click();
      await expect(secondConfirm).toBeHidden({ timeout: 10_000 });
    }

    // 处理删除三次确认（第 3 层：“删除原因”必填弹窗 -> 填写原因并点击“保存”）
    const reasonModal = this.page
      .locator('.ant-modal-wrap:visible .ant-modal')
      .filter({ hasText: /删除原因/ })
      .last();
    const hasReasonModal = await reasonModal
      .waitFor({ state: 'visible', timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    if (hasReasonModal) {
      const reasonInput = reasonModal.locator('textarea').first();
      await expect(reasonInput).toBeVisible({ timeout: 5_000 });
      await reasonInput.fill('E2E 自动化测试清理数据');
      await reasonModal.getByRole('button', { name: /保\s*存|确\s*定/ }).first().click();
      await expect(reasonModal).toBeHidden({ timeout: 15_000 });
    }

    await this.antd.waitForSpinDone(this.mainArea, 20_000);
    await this.antd.waitForTableReady(this.mainArea, 20_000);
  }

  /**
   * 按唯一关键字尝试清理测试档案（用于 registerCleanup 兜底回收，找不到时不报错）
   */
  async cleanupResidentByKeyword(keyword: string): Promise<boolean> {
    if (!keyword) return false;
    await this.searchByKeyword(keyword);
    const rows = this.getDataRows();
    const count = await rows.count();
    if (count === 0) {
      return false;
    }
    const firstText = (await rows.first().innerText()).trim();
    if (!firstText.includes(keyword)) {
      return false;
    }
    await this.deleteRowByMoreMenu(0);
    return true;
  }

  /**
   * 点击当前弹窗中的“保存”按钮
   */
  async clickModalSave(modal: Locator): Promise<void> {
    const saveBtn = modal.getByRole('button', { name: /保\s*存$/ }).first();
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
  }

  /**
   * 安全关闭当前弹窗（点击“取消”并确认弹窗消失）
   */
  async closeModalSafely(modal: Locator): Promise<void> {
    const cancelBtn = modal.getByRole('button', { name: /取\s*消$/ }).first();
    if (await cancelBtn.isVisible()) {
      await cancelBtn.click();
    } else {
      await modal.locator('.ant-modal-close').first().click();
    }
    const confirmModal = this.page.locator('.ant-modal-confirm:visible').last();
    if (await confirmModal.isVisible().catch(() => false)) {
      const okBtn = confirmModal.getByRole('button', { name: /确\s*定|是/ }).first();
      if (await okBtn.isVisible()) {
        await okBtn.click();
      }
    }
    await expect(modal).toBeHidden({ timeout: 10_000 });
  }
}
