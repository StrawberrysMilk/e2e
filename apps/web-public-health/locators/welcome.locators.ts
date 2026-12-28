import type { Locator } from '@playwright/test';
import { textByContent, type Scope } from '../../../core/antd';

export const shortcutsHeading = (parent: Scope): Locator =>
  textByContent(parent, '快捷功能');

export const serviceReminderHeading = (parent: Scope): Locator =>
  textByContent(parent, '服务提醒');

export const refreshReminderButton = (parent: Scope): Locator =>
  textByContent(parent, '刷新', true);

export const notificationsHeading = (parent: Scope): Locator =>
  textByContent(parent, '消息通知');
