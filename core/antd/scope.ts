import type { Locator, Page } from '@playwright/test';

/**
 * 统一作用域类型：Page 或任意容器 Locator（如 main、modal、drawer）
 * 所有 Locator 与常用动作函数均接收 parent: Scope，确保同一套函数可跨页面/弹窗复用。
 */
export type Scope = Page | Locator;

/**
 * 判断 Scope 是否为 Page
 */
export function isPage(scope: Scope): scope is Page {
  return 'locator' in scope && 'goto' in scope && typeof scope.goto === 'function';
}

/**
 * 从 Scope 中安全获取所属 Page 实例（用于访问挂在 body 上的下拉/弹窗/浮层等）
 */
export function pageOf(scope: Scope): Page {
  return isPage(scope) ? scope : scope.page();
}
