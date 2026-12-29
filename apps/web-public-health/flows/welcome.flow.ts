import { expect, type Page } from '@playwright/test';
import { waitForSpinDone } from '@/core/antd';
import { assertSessionAlive } from '@/core/fixtures/base.fixture';
import {
  notificationsHeading,
  refreshReminderButton,
  serviceReminderHeading,
  shortcutsHeading,
} from '@/apps/web-public-health/locators/welcome.locators';

export async function gotoWelcome(page: Page): Promise<void> {
  await page.goto('/welcome', { waitUntil: 'domcontentloaded' });
  await waitForSpinDone(page);
}

export async function expectAuthenticated(page: Page): Promise<void> {
  await assertSessionAlive(page, 'web-public-health');
  await expect(page).toHaveURL(/\/welcome/);
  await expect(shortcutsHeading(page)).toBeVisible();
}

export async function expectCoreWidgetsVisible(page: Page): Promise<void> {
  await expect(shortcutsHeading(page)).toBeVisible();
  await expect(serviceReminderHeading(page)).toBeVisible();
  await expect(notificationsHeading(page)).toBeVisible();
}

export async function refreshServiceReminders(page: Page): Promise<void> {
  const btn = refreshReminderButton(page);
  await expect(btn).toBeVisible();
  await btn.click();
  await waitForSpinDone(page);
}
