import type { Locator } from '@playwright/test';
import { textByContent, type Scope } from '../../../core/antd';

export const statsOverviewHeading = (parent: Scope): Locator =>
  textByContent(parent, '数据统计概览');

export const shortcutsHeading = (parent: Scope): Locator =>
  textByContent(parent, '快捷功能');

export const pendingScreeningHeading = (parent: Scope): Locator =>
  textByContent(parent, '待筛查人员');

export const todoHeading = (parent: Scope): Locator =>
  textByContent(parent, '待办事项');

export const alertHeading = (parent: Scope): Locator =>
  textByContent(parent, '患者异常体征预警');

export const refreshStatsButton = (parent: Scope): Locator =>
  textByContent(parent, '统计刷新');
