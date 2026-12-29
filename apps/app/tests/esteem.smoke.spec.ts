import { test, expect } from '@/core/fixtures/android.fixture';
import { applyAllureMeta } from '@/core/helpers/allure.helper';
import {
  byId,
  byIdAndText,
  ESTEEM_ID,
  headerTitleByName,
  moduleTileByName,
} from '@/apps/app/locators/esteem.locators';
import { ensureOnEsteemHome } from '@/apps/app/flows/esteem.flow';

const MAIN_MODULES = [
  '公共卫生',
  '智能评估',
  '健康教育',
  '家庭签约',
  '工作助手',
  '医疗咨询',
  '决策分析',
  '自助服务',
  '关于我们',
];

const PUBLIC_HEALTH_SUBMODULES = [
  '家庭档案',
  '档案信息',
  '慢病管理',
  '健康体检',
  '档案迁移',
  '档案终结',
];

test.describe('医事通 Esteem APP - Android 冒烟测试 @app @smoke', () => {
  test.beforeEach(async ({ android }) => {
    await applyAllureMeta({
      platform: 'APP',
      feature: '医事通 APP (Android) / 首页与公共卫生',
      story: '首页九宫格、机构信息与公共卫生入口导航',
      severity: 'blocker',
    });

    await ensureOnEsteemHome(android);
  });

  test('APP 首页正常展示检索栏、联网模式、机构版本信息与九宫格并附带截图', async ({
    android,
  }, testInfo) => {
    const info = await android.getDeviceInfo();
    console.log(`[Android] Android ${info.androidVersion} | ${info.screenSize}`);

    const nodes = await test.step('导出首页界面节点树并核验关键控件', async () => {
      const ui = await android.dumpUi();
      expect(android.findMatching(ui, byId(ESTEEM_ID.queryEdit))).toHaveLength(1);
      expect(android.findMatching(ui, byIdAndText(ESTEEM_ID.queryBtn, '检索'))).toHaveLength(1);
      expect(android.findMatching(ui, byId(ESTEEM_ID.modeSpinner))).toHaveLength(1);
      expect(android.findMatching(ui, byId(ESTEEM_ID.loginInfo))).toHaveLength(1);
      expect(android.findMatching(ui, byId(ESTEEM_ID.version))).toHaveLength(1);
      return ui;
    });

    await test.step('核验首页 9 个核心业务入口全部可见', async () => {
      for (const moduleName of MAIN_MODULES) {
        const matched = android.findMatching(nodes, moduleTileByName(moduleName));
        expect(matched.length, `首页应展示模块入口「${moduleName}」`).toBeGreaterThanOrEqual(1);
      }
    });

    await test.step('抓取真机/模拟器首页截图写入双报告', async () => {
      const png = await android.screenshot();
      await testInfo.attach('esteem-home-screen', {
        body: png,
        contentType: 'image/png',
      });
    });
  });

  test('点击「公共卫生」可进入子模块列表并按返回键回到首页', async ({ android }, testInfo) => {
    await test.step('确认当前处于首页后点击「公共卫生」', async () => {
      await android.waitFor(moduleTileByName('公共卫生'));
      await android.tap(moduleTileByName('公共卫生'));
    });

    await test.step('核验进入公共卫生二级页并包含核心子模块，附带截图留痕', async () => {
      await android.waitFor(headerTitleByName('公共卫生'), 10_000);
      const ui = await android.dumpUi();
      for (const subName of PUBLIC_HEALTH_SUBMODULES) {
        const matched = android.findMatching(ui, moduleTileByName(subName));
        expect(matched.length, `公共卫生页应包含「${subName}」`).toBeGreaterThanOrEqual(1);
      }

      const png = await android.screenshot();
      await testInfo.attach('esteem-public-health-screen', {
        body: png,
        contentType: 'image/png',
      });
    });

    await test.step('按系统返回键回到首页并确认检索栏与九宫格恢复可见', async () => {
      await android.pressBack();
      await android.waitFor(byId(ESTEEM_ID.queryEdit), 15_000);
      await android.waitFor(byId(ESTEEM_ID.mainGridView), 10_000);
    });
  });
});
