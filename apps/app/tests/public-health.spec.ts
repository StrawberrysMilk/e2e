import { test, expect } from '../../../core/fixtures/android.fixture';
import { applyAllureMeta } from '../../../core/helpers/allure.helper';

const CHRONIC_SUBMODULES = [
  '慢病登记管理',
  '慢病随访',
  '肺结核入户随访',
  '肺结核随访',
  '精神病随访',
  '慢性阻塞性肺病登记报告卡',
];

test.describe('医事通 Esteem APP - 公共卫生模块 @app @app-public-health', () => {
  test.beforeEach(async ({ android }) => {
    await applyAllureMeta({
      platform: 'APP',
      feature: '医事通 APP (Android) / 公共卫生',
      story: '档案信息、家庭档案与慢病管理入口巡检',
      severity: 'critical',
    });

    // 确保每条用例从首页开始（最多按两次返回键回到九宫格首页）
    for (let i = 0; i < 3; i += 1) {
      const ui = await android.dumpUi();
      if (android.findMatching(ui, { resourceId: 'com.zly.esteem:id/main_grid_view' }).length > 0) {
        break;
      }
      await android.pressBack();
    }
    await android.waitFor({ resourceId: 'com.zly.esteem:id/module_name', text: '公共卫生' }, 10_000);
  });

  test('进入「档案信息」核验个人健康档案表单关键字段与默认建档信息', async ({
    android,
  }, testInfo) => {
    await test.step('首页 -> 公共卫生 -> 档案信息', async () => {
      await android.tap({ resourceId: 'com.zly.esteem:id/module_name', text: '公共卫生' });
      await android.waitFor(
        { resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '公共卫生' },
        10_000
      );
      await android.tap({ resourceId: 'com.zly.esteem:id/module_name', text: '档案信息' });
    });

    await test.step('验证进入「健康档案」页且核心表单控件与默认值正常', async () => {
      await android.waitFor(
        { resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '健康档案' },
        10_000
      );
      const ui = await android.dumpUi();
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/query_edit' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/query_btn', text: '检索' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/jkdafm_tv' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/sfzlx_value', text: '居民身份证' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/file_number_value' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/jdr_edit' }).length).toBe(1);

      const png = await android.screenshot();
      await testInfo.attach('app-health-archive-info', { body: png, contentType: 'image/png' });
    });

    await test.step('逐级返回首页并确认恢复九宫格', async () => {
      await android.pressBack();
      await android.waitFor({ resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '公共卫生' }, 10_000);
      await android.pressBack();
      await android.waitFor({ resourceId: 'com.zly.esteem:id/main_grid_view' }, 10_000);
    });
  });

  test('进入「家庭档案」核验家庭编号、户主、人口数等基础表单元素', async ({
    android,
  }, testInfo) => {
    await test.step('首页 -> 公共卫生 -> 家庭档案', async () => {
      await android.tap({ resourceId: 'com.zly.esteem:id/module_name', text: '公共卫生' });
      await android.waitFor(
        { resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '公共卫生' },
        10_000
      );
      await android.tap({ resourceId: 'com.zly.esteem:id/module_name', text: '家庭档案' });
    });

    await test.step('验证进入「家庭档案」页且基础表单控件完整', async () => {
      await android.waitFor(
        { resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '家庭档案' },
        10_000
      );
      const ui = await android.dumpUi();
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/query_edit' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/query_btn', text: '检索' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/jtbh_value' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/huzhu_value' }).length).toBe(1);
      expect(android.findMatching(ui, { resourceId: 'com.zly.esteem:id/jtrks_eidt' }).length).toBe(1);

      const png = await android.screenshot();
      await testInfo.attach('app-family-archive', { body: png, contentType: 'image/png' });
    });

    await test.step('逐级返回首页并确认恢复九宫格', async () => {
      await android.pressBack();
      await android.waitFor({ resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '公共卫生' }, 10_000);
      await android.pressBack();
      await android.waitFor({ resourceId: 'com.zly.esteem:id/main_grid_view' }, 10_000);
    });
  });

  test('进入「慢病管理」核验慢病登记、随访及重点病种入口完整', async ({
    android,
  }, testInfo) => {
    await test.step('首页 -> 公共卫生 -> 慢病管理', async () => {
      await android.tap({ resourceId: 'com.zly.esteem:id/module_name', text: '公共卫生' });
      await android.waitFor(
        { resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '公共卫生' },
        10_000
      );
      await android.tap({ resourceId: 'com.zly.esteem:id/module_name', text: '慢病管理' });
    });

    await test.step('验证慢病管理核心子模块入口全部可见并附带截图', async () => {
      await android.waitFor(
        { resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '慢病管理' },
        10_000
      );
      const ui = await android.dumpUi();
      for (const name of CHRONIC_SUBMODULES) {
        const matched = android.findMatching(ui, {
          resourceId: 'com.zly.esteem:id/module_name',
          text: name,
        });
        expect(matched.length, `慢病管理页应展示「${name}」`).toBeGreaterThanOrEqual(1);
      }

      const png = await android.screenshot();
      await testInfo.attach('app-chronic-disease-menu', { body: png, contentType: 'image/png' });
    });

    await test.step('逐级返回首页并确认恢复九宫格', async () => {
      await android.pressBack();
      await android.waitFor({ resourceId: 'com.zly.esteem:id/header_htv_subtitle', text: '公共卫生' }, 10_000);
      await android.pressBack();
      await android.waitFor({ resourceId: 'com.zly.esteem:id/main_grid_view' }, 10_000);
    });
  });
});
