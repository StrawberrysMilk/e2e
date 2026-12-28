import { allure } from 'allure-playwright';

export type PlatformKind = 'Web' | 'H5' | 'APP' | 'MiniProgram';
export type SeverityLevel = 'blocker' | 'critical' | 'normal' | 'minor' | 'trivial';

export interface AllureMeta {
  /** 端别（用于多端总报告顶级分组） */
  platform: PlatformKind;
  /** 被测系统与业务模块 */
  feature: string;
  /** 子功能或用户故事 */
  story: string;
  /** 业务风险等级 */
  severity?: SeverityLevel;
}

/**
 * 为用例注入统一的 Allure 多端分类标签
 * 后续接入 H5 / APP / 小程序后，可在同一份 Allure 报告中按端别与模块聚合统计
 */
export async function applyAllureMeta(meta: AllureMeta): Promise<void> {
  await allure.epic(`${meta.platform} 端自动化`);
  await allure.feature(meta.feature);
  await allure.story(meta.story);
  await allure.layer('e2e');
  await allure.tag(meta.platform.toLowerCase());
  if (meta.severity) {
    await allure.severity(meta.severity);
  }
}
