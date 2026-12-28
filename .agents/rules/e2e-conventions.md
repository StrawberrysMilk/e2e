---
trigger: always_on
description: YST_e2e 多系统配置、鉴权安全、稳定性、数据隔离与验收规范
---

# E2E 工程与测试约定

## 1. 多系统配置“只增不改”

- 接入新 Web / H5 / APP / 小程序系统时，在 `.env` 中**新增独立环境变量**（如 `WEB_<APP>_URL`、`WEB_<APP>_AUTH_STATE_PATH`），并在 `config/apps.ts` 的 `WEB_APPS` 中追加登记。
- **严禁**为了接入新系统去覆写已有系统的默认地址、入口路径或登录态文件（`.auth/*.json`）。

## 2. 鉴权与安全红线

- 带图形验证码的系统统一通过 `pnpm auth:save -- --app=<appId>` 手工登录一次并复用 `storageState`，**严禁**尝试识别/破解验证码。
- **严禁**在代码、用例、夹具 JSON、日志或提交记录中硬编码账号、密码、Token 或真实完整身份证号码。
- `.env`、`.auth/`、`reports/` 必须保持在 `.gitignore` 中，严禁入库。

## 3. 定位稳定性与 ESLint 规范

- 严格遵守 `eslint.config.mjs`：**禁止使用 `waitForTimeout`**（`playwright/no-wait-for-timeout: 'error'`）。改用 `expect(locator).toBeVisible/toBeHidden`、`expect.poll` 或等待接口响应。
- 优先使用语义化定位（`getByRole`、`getByText`）并配合 `:visible` 避开 Vue 残留的隐藏 DOM 节点（如下拉面板、隐藏的 `radio` input）。
- 对 Ant Design Vue 等混合弹窗（如 `el-message-box`、`Popconfirm`、普通 `Modal`），先确认真实 DOM 角色再写定位，不盲猜类名。

## 4. 数据隔离、清理与诚实阻塞

- 会写入测试数据库的用例（`@crud`）必须使用 `runId` 生成唯一测试数据，并通过 `registerCleanup` 注册兜底回收（仅在**已确认保存落库且尚未完成删除**时执行列表清理）。
- 若目标页面无删除/作废/复位入口（如 `web-chronic-disease` 健康档案列表），**禁止盲目编写写入脏数据的用例**，应在汇报中显式记录覆盖缺口。
- 数据驱动或参数化用例若缺少真实夹具（如缺少某 `TYPE` 的 `GUID`），必须调用 `testInfo.skip(true, 'blocked(setup): ...')` 如实标为阻塞，**严禁**拿无关旧数据替代判通过。

## 5. 双报告与多端分类

- 所有用例必须在 `beforeEach` 调用 `applyAllureMeta({ platform, feature, story, severity })`，确保 Web / H5 / APP / 小程序统一按端别与模块汇总到同一份 Allure 报告。
- Android / 移动端用例在失败或关键校验点应附带真机/模拟器截图到报告。

## 6. 变更验收标准

- 每次改动完成后，至少执行：
  1. `pnpm typecheck`
  2. `pnpm lint`
  3. 受影响范围的最小 Playwright 测试集（如定向 `--project` 或 `--grep`）
- 交付汇报必须明确区分“已验证通过”与“未验证”，绝不虚报结果。
