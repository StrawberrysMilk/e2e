import { expect, type Page } from '@playwright/test';
import { clickRadioOption, waitForSpinDone } from '@/core/antd';
import { assertSessionAlive } from '@/core/fixtures/base.fixture';
import {
  alertHeading,
  pendingScreeningHeading,
  refreshStatsButton,
  shortcutsHeading,
  statsOverviewHeading,
  todoHeading,
} from '@/apps/web-chronic-disease/locators/welcome.locators';

export async function gotoChronicWelcome(page: Page): Promise<void> {
  await page.goto('/welcome', { waitUntil: 'domcontentloaded' });
  await waitForSpinDone(page);
}

export async function expectChronicAuthenticated(page: Page): Promise<void> {
  await assertSessionAlive(page, 'web-chronic-disease');
  await expect(page).toHaveURL(/\/welcome/);
  await expect(statsOverviewHeading(page)).toBeVisible({ timeout: 15_000 });
}

export async function expectChronicCoreWidgetsVisible(page: Page): Promise<void> {
  await expect(statsOverviewHeading(page)).toBeVisible();
  await expect(shortcutsHeading(page)).toBeVisible();
  await expect(pendingScreeningHeading(page)).toBeVisible();
  await expect(todoHeading(page)).toBeVisible();
  await expect(alertHeading(page)).toBeVisible();
}

export async function selectScreeningDisease(page: Page, diseaseName: string): Promise<void> {
  await clickRadioOption(page, diseaseName);
}

export async function refreshChronicStats(page: Page): Promise<void> {
  const btn = refreshStatsButton(page);
  await expect(btn).toBeVisible();
  await btn.click();
  await waitForSpinDone(page);
}
