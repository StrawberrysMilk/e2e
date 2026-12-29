---
trigger: always_on
description: YST_e2e 项目架构与封装分层规范（function 第一公民、三层分离、parent Scope 复用）
---

# E2E 架构与封装规范

## 1. 先查复用，再写新代码

- 编写任何新定位器、动作或业务流程前，**必须先检查 `core/` 和当前 `apps/<app>/` 下是否已有可复用能力**。
- 跨系统通用的中后台组件（如 Ant Design Vue 的表格、分页、下拉、级联、日期、弹窗、Loading）和壳层能力（顶部模块、侧边菜单、多标签 Tab），必须下沉到 `core/` 共享，禁止在多个 `apps/` 目录里重复拷贝。

## 2. `function` 第一公民，禁止新建 `class`

- 页面定位、控件交互、业务流程**统一使用纯函数导出**，禁止新增 `class XxxPage` / `new XxxPage(page)` 风格的类封装。
- 仅当模块真正持有外部连接或设备上下文（如 Android 设备序列号、包名）时，才允许使用工厂函数（例如 `createAndroidDevice(options)`）返回方法对象，避免无意义的 `this` 和继承层级。

## 3. 严格三层分离（职责单一）

所有测试辅助代码必须按变化原因拆成 3 层，禁止把定位、通用交互和业务流程揉进同一个文件或函数：

1. **Locator 层（定位层）**
   - 只负责描述“元素在哪里”，纯返回 `Locator`。
   - **禁止**在 Locator 层执行点击、输入、等待或断言。
   - **必须接收 `parent: Scope`**（`export type Scope = Page | Locator;`），确保同一套定位函数既能在主工作区 `main` 里用，也能在弹窗 `modal`、抽屉 `drawer` 等任意容器内复用。

2. **常用动作层（交互层）**
   - 封装跨页面通用的原子交互与同步等待（如：点击下拉选择、级联选至叶子、按关键字查询、读取分页总数、关闭弹窗、等待表格/Spin 就绪）。
   - 接收明确的 `parent: Scope`、参数和目标值；**不包含具体业务规则和业务断言**。

3. **业务动作层（流程层）**
   - 组合 Locator 层和常用动作层，完成有业务含义的流程阶段（如：填写建档必填项并处理评分提示弹窗、三步删除健康档案、从居民档案中心校验详情字段）。
   - **关键业务断言保留在测试用例 `.spec.ts` 中**，让用例正文可以直接读出前置条件、被测动作和验收依据。

## 4. 推荐分层示例

```ts
import type { Locator, Page } from '@playwright/test';

export type Scope = Page | Locator;

// 1. Locator 层（必须接收 parent: Scope）
export const tableRows = (parent: Scope): Locator =>
  parent.locator(
    '.ant-table-scroll .ant-table-tbody > tr.ant-table-row:not(.ant-table-measure-row):not(.ant-table-placeholder)'
  );

export const buttonByName = (parent: Scope, name: string | RegExp): Locator =>
  parent.getByRole('button', { name }).first();

// 2. 常用动作层（无业务规则）
export async function clickSearchButton(parent: Scope): Promise<void> {
  await buttonByName(parent, /查\s*询$/).click();
}

// 3. 业务动作层（组合具体业务流程）
export async function deleteResidentWithConfirm(page: Page, rowIndex = 0): Promise<void> {
  // 组合：展开“更多 -> 删除” -> Popconfirm -> 二次确认 -> 删除原因填写并保存
}
```

## 5. 渐进迁移原则

- 现有存量 `apps/**/pages/*.page.ts` 类文件不在无需求时一次性重写；
- **所有新增模块与新用例必须严格遵守三层纯函数规范**；后续触及旧文件进行较大改造时，按模块渐进迁移至 `locators / actions / flows`。

## 6. 路径导入规范

- 仓库内所有 TypeScript 模块导入**统一使用 `@/` 路径别名**（指向仓库根目录，已在 `tsconfig.json` 中配置 `"@/*": ["./*"]`），禁止在代码中使用 `../` 或 `./` 相对路径导入。
- 示例：`@/core/fixtures/base.fixture`、`@/config/env`、`@/apps/web-chronic-disease/locators/health-report.locators`。
