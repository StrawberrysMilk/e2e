import type { AndroidSelector } from '../../../core/adapters/android-adb.adapter';

export const ESTEEM_ID = {
  queryEdit: 'com.zly.esteem:id/query_edit',
  queryBtn: 'com.zly.esteem:id/query_btn',
  modeSpinner: 'com.zly.esteem:id/mode_spinner',
  loginInfo: 'com.zly.esteem:id/login_info_tv',
  version: 'com.zly.esteem:id/version_tv',
  mainGridView: 'com.zly.esteem:id/main_grid_view',
  moduleName: 'com.zly.esteem:id/module_name',
  headerSubtitle: 'com.zly.esteem:id/header_htv_subtitle',
  // 个人健康档案与家庭档案
  jkdafm: 'com.zly.esteem:id/jkdafm_tv',
  sfzlxValue: 'com.zly.esteem:id/sfzlx_value',
  fileNumberValue: 'com.zly.esteem:id/file_number_value',
  jdrEdit: 'com.zly.esteem:id/jdr_edit',
  jtbhValue: 'com.zly.esteem:id/jtbh_value',
  huzhuValue: 'com.zly.esteem:id/huzhu_value',
  jtrksEdit: 'com.zly.esteem:id/jtrks_eidt',
  // 居民检索弹窗与居民档案中心
  fileNumberText: 'com.zly.esteem:id/file_number_text',
  zxqkHead: 'com.zly.esteem:id/zxqk_head_tv',
  dynamicTitle: 'com.zly.esteem:id/dynamic_title_tv',
  dynamicContent: 'com.zly.esteem:id/dynamic_content_tv',
  tabText: 'com.zly.esteem:id/tab_text_tv',
} as const;

export const byId = (resourceId: string): AndroidSelector => ({ resourceId });

export const byIdAndText = (resourceId: string, text: string): AndroidSelector => ({
  resourceId,
  text,
});

export const byIdAndContains = (resourceId: string, textContains: string): AndroidSelector => ({
  resourceId,
  textContains,
});

export const moduleTileByName = (name: string): AndroidSelector =>
  byIdAndText(ESTEEM_ID.moduleName, name);

export const headerTitleByName = (title: string): AndroidSelector =>
  byIdAndText(ESTEEM_ID.headerSubtitle, title);
