import { expect, type Locator, type Page } from '@playwright/test';
import { ChronicListPage } from './list.page';

export interface ChronicEditRecordSnapshot {
  name: string;
  idCard: string;
  gender: string;
  birthDate: string;
}

/**
 * 县域慢病管理中心系统 - 健康档案列表（/mbjkdalb）
 * 说明：该页面行操作“更多”仅含“设置分级管理级别”“状态标记”，无删除入口，
 * 本模块用例采用严格零污染设计，避免向测试库写入无法回收的脏数据。
 */
export class ChronicHealthRecordPage extends ChronicListPage {
  readonly addButton: Locator;

  constructor(page: Page) {
    super(page);
    this.addButton = this.mainArea.getByRole('button', { name: /新\s*增$/ }).first();
  }

  /**
   * 等待健康档案列表页加载就绪
   */
  async expectHealthRecordListLoaded(): Promise<void> {
    await this.expectLoaded(/\/mbjkdalb/, true);
    await expect(this.addButton).toBeVisible();
  }

  /**
   * 点击“新增”打开“【新增】个人基本信息”弹窗
   */
  async openCreateModal(): Promise<Locator> {
    await expect(this.addButton).toBeVisible();
    await this.addButton.click();
    const modal = this.antd.getActiveModal();
    await expect(modal).toBeVisible({ timeout: 15_000 });
    await expect(modal).toContainText('个人基本信息');
    await this.antd.waitForSpinDone(modal);
    return modal;
  }

  /**
   * 点击首行操作列的“编辑”打开“【编辑】个人基本信息”弹窗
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
    await expect(modal).toContainText('个人基本信息');
    await this.antd.waitForSpinDone(modal);
    return modal;
  }

  /**
   * 从编辑弹窗中读取核心回填字段（只读，等待异步详情接口回填完成后读取）
   */
  async readEditModalSnapshot(modal: Locator): Promise<ChronicEditRecordSnapshot> {
    const nameInput = modal.locator('input[placeholder="姓名"]').first();
    const idCardInput = modal.locator('input[placeholder="证件号码"]').first();
    const birthInput = modal.locator('input[placeholder="请选择日期"]').first();

    // 等待编辑弹窗的异步详情请求完成回填，避免读到初始空值
    await expect(nameInput).toBeVisible({ timeout: 15_000 });
    await expect(nameInput).not.toHaveValue('', { timeout: 15_000 });
    await this.antd.waitForSpinDone(modal, 15_000);

    const genderItem = modal
      .locator('.ant-form-item')
      .filter({
        has: modal.page().locator('.ant-form-item-label').filter({ hasText: /性别/ }),
      })
      .first();

    const name = (await nameInput.inputValue().catch(() => '')).trim();
    const idCard = (await idCardInput.inputValue().catch(() => '')).trim();
    const birthDate = (await birthInput.inputValue().catch(() => '')).trim();
    const gender = (await genderItem.locator('.ant-select').first().innerText().catch(() => '')).trim();

    return { name, idCard, gender, birthDate };
  }

  /**
   * 点击新建弹窗中的“保存”按钮（仅用于空表单必填拦截验证）
   */
  async clickModalSave(modal: Locator): Promise<void> {
    const saveBtn = modal.getByRole('button', { name: /保\s*存$/ }).first();
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
  }

  /**
   * 打开首行操作列“更多”下拉菜单并返回可见菜单文本（不点击菜单项）
   */
  async openFirstRowMoreMenuAndReadItems(): Promise<string[]> {
    const fixedRightRow = this.mainArea
      .locator('.ant-table-fixed-right .ant-table-tbody > tr.ant-table-row')
      .first();
    const scope = (await fixedRightRow.count()) > 0 ? fixedRightRow : this.getDataRows().first();
    const moreTrigger = scope.getByText('更多', { exact: true }).first();
    await expect(moreTrigger).toBeVisible({ timeout: 15_000 });
    await moreTrigger.hover();

    const dropdown = this.antd['page']
      .locator('.ant-dropdown:not(.ant-dropdown-hidden):visible')
      .last();
    if (!(await dropdown.isVisible().catch(() => false))) {
      await moreTrigger.click();
    }
    await expect(dropdown).toBeVisible({ timeout: 10_000 });

    const items = await dropdown
      .locator('.ant-dropdown-menu-item, li[role="menuitem"]')
      .allInnerTexts();
    return items.map((t) => t.trim()).filter(Boolean);
  }

  /**
   * 按标签名切换顶部筛选区的下拉选项（如“档案完整” -> “完整” / “全部”）
   */
  async selectFilterByLabel(labelText: string, optionText: string): Promise<void> {
    const filterSelect = this.mainArea
      .locator('.ant-form-item, .ant-row > div')
      .filter({ hasText: labelText })
      .locator('.ant-select')
      .first();
    await expect(filterSelect).toBeVisible({ timeout: 10_000 });
    await this.antd.selectOption(filterSelect, optionText);
    await this.searchButton.click();
    await this.antd.waitForTableReady(this.mainArea, 20_000);
  }
}
