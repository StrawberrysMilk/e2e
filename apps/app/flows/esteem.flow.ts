import { expect } from '@playwright/test';
import type { AndroidDevice, AndroidNode } from '@/core/adapters/android-adb.adapter';
import {
  byId,
  byIdAndContains,
  byIdAndText,
  ESTEEM_ID,
  headerTitleByName,
  moduleTileByName,
} from '@/apps/app/locators/esteem.locators';

/**
 * 确保当前回到医事通 APP 首页九宫格
 */
export async function ensureOnEsteemHome(android: AndroidDevice): Promise<void> {
  const initialAct = await android.getCurrentActivity();
  if (!initialAct.includes('com.zly.esteem')) {
    await android.launchApp('com.zly.esteem');
  }

  for (let i = 0; i < 4; i += 1) {
    const ui = await android.dumpUi();
    if (android.findMatching(ui, byId(ESTEEM_ID.mainGridView)).length > 0) {
      return;
    }
    await android.pressBack();
  }

  await android.waitFor(byId(ESTEEM_ID.mainGridView), 10_000);
}

/**
 * 首页 -> 公共卫生 -> 指定二级模块（如：档案信息、家庭档案、慢病管理）
 */
export async function openPublicHealthSubmodule(
  android: AndroidDevice,
  submoduleName: string
): Promise<void> {
  await android.tap(moduleTileByName('公共卫生'));
  await android.waitFor(headerTitleByName('公共卫生'), 10_000);
  await android.tap(moduleTileByName(submoduleName));
}

/**
 * 逐级返回首页并确认恢复九宫格
 */
export async function returnToHomeFromPublicHealthSub(android: AndroidDevice): Promise<void> {
  await android.pressBack();
  await android.waitFor(headerTitleByName('公共卫生'), 10_000);
  await android.pressBack();
  await android.waitFor(byId(ESTEEM_ID.mainGridView), 10_000);
}

/**
 * 确保当前停留在「居民档案中心 -> 概览」页面
 */
export async function ensureInResidentCenter(android: AndroidDevice, dah: string): Promise<void> {
  const initialAct = await android.getCurrentActivity();
  if (!initialAct.includes('com.zly.esteem')) {
    await android.launchApp('com.zly.esteem');
  }

  for (let i = 0; i < 4; i += 1) {
    const act = await android.getCurrentActivity();
    if (!act.includes('com.zly.esteem')) {
      await android.launchApp('com.zly.esteem');
      break;
    }
    const ui = await android.dumpUi();
    if (act.includes('JmdazxActivity')) {
      if (android.findMatching(ui, byId(ESTEEM_ID.zxqkHead)).length > 0) {
        return;
      }
      if (android.findMatching(ui, byIdAndText(ESTEEM_ID.tabText, '概览')).length > 0) {
        await android.tap(byIdAndText(ESTEEM_ID.tabText, '概览'));
        await android.waitFor(byId(ESTEEM_ID.zxqkHead), 10_000);
        return;
      }
    }
    if (android.findMatching(ui, byId(ESTEEM_ID.mainGridView)).length > 0) {
      break;
    }
    await android.pressBack();
  }

  const currentUi = await android.dumpUi();
  const alreadyResult = android.findMatching(
    currentUi,
    byIdAndContains(ESTEEM_ID.fileNumberText, dah)
  );
  if (alreadyResult.length > 0) {
    await android.tapNode(alreadyResult[0]);
  } else {
    await android.waitFor(byId(ESTEEM_ID.queryEdit), 10_000);
    await android.inputText(byId(ESTEEM_ID.queryEdit), dah);
    await android.tap(byIdAndText(ESTEEM_ID.queryBtn, '检索'));
    await android.waitFor(byIdAndContains(ESTEEM_ID.fileNumberText, dah), 15_000);
    await android.tap(byIdAndContains(ESTEEM_ID.fileNumberText, dah));
  }

  await android.waitFor(headerTitleByName('居民档案中心'), 15_000);
}

/**
 * 在「最新服务动态」中查找目标标题行（必要时自动下滑最多 3 次）并返回节点与当前 UI
 */
export async function findDynamicRowWithScroll(
  android: AndroidDevice,
  dynamicTitle: string,
  expectedYwrq?: string | null
): Promise<{ rowNode: AndroidNode; matchedYwrqCount: number }> {
  let ui = await android.dumpUi();
  let titleNodes = android.findMatching(ui, byIdAndText(ESTEEM_ID.dynamicTitle, dynamicTitle));

  for (let attempt = 0; attempt < 3 && titleNodes.length === 0; attempt += 1) {
    await android.scrollDown(0.5);
    ui = await android.dumpUi();
    titleNodes = android.findMatching(ui, byIdAndText(ESTEEM_ID.dynamicTitle, dynamicTitle));
  }

  expect(titleNodes.length, `未在最新服务动态中找到标题「${dynamicTitle}」`).toBeGreaterThanOrEqual(
    1
  );

  const matchedYwrqCount = expectedYwrq
    ? android.findMatching(ui, byIdAndContains(ESTEEM_ID.dynamicContent, expectedYwrq)).length
    : 1;

  return { rowNode: titleNodes[0], matchedYwrqCount };
}

/**
 * 等待详情 Activity 切换并收集当前页面匹配的预期业务字段
 */
export async function waitAndCollectDetailFields(
  android: AndroidDevice,
  expectedActivity: string,
  expectedFields: string[]
): Promise<{ matchedFields: string[]; screenshot: Buffer }> {
  await expect
    .poll(() => android.getCurrentActivity(), { timeout: 15_000 })
    .toContain(expectedActivity);

  await expect
    .poll(
      async () => {
        const ui = await android.dumpUi();
        const allTexts = ui.map((n) => n.text).filter(Boolean).join('\n');
        return expectedFields.filter((f) => allTexts.includes(f)).length;
      },
      { timeout: 10_000, intervals: [500, 800, 1000] }
    )
    .toBeGreaterThanOrEqual(1);

  const detailUi = await android.dumpUi();
  const allTexts = detailUi.map((n) => n.text).filter(Boolean).join('\n');
  const matchedFields = expectedFields.filter((f) => allTexts.includes(f));
  const screenshot = await android.screenshot();
  return { matchedFields, screenshot };
}
