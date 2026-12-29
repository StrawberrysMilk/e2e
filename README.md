# YST_e2e 多端自动化测试工程

面向 **Web / H5 / APP / 小程序** 的多端 E2E 自动化测试工程，统一基于 `TypeScript + Playwright Test + Allure` 运行并输出双报告（Playwright HTML Report + Allure Report）。

当前已注册项目：
- `web-public-health`：区域公共卫生系统（Web）
- `web-chronic-disease`：县域慢病管理中心系统（Web）
- `app-android`：医事通 Esteem（Android APP，基于 ADB 驱动）
- `h5-mobile`：H5 端预留

## 环境要求

- **Node.js 24** + **pnpm**
- **Java**（可选，生成 Allure 报告时需要）
- **ADB + 真机/模拟器**（可选，仅执行 Android APP 用例时需要）
- 内网访问权限：确保可访问目标测试环境地址（如区域公卫、县域慢病系统）

## 快速开始

### 1. 安装依赖与浏览器（首次执行）

```powershell
pnpm install
pnpm exec playwright install chromium
```

### 2. 配置本地环境变量

复制 `.env.example` 为 `.env`（`.env` 已被 `.gitignore` 忽略，严禁入库）：

```powershell
Copy-Item .env.example .env
```

按需确认或修改 `.env` 中的系统地址与超时参数。若要运行依赖专项夹具的用例（如 `#11232` 健康管理评估报告），请在本地 `.env` 自行补充 `CHRONIC_HMR_SFZH`、`CHRONIC_HMR_GUID`。

### 3. 手工登录并保存登录态（适配图形验证码）

带图形验证码的 Web 系统统一通过手工登录一次并复用 `storageState`（保存在 `.auth/` 目录，已被 `.gitignore` 忽略，不同系统互不覆盖）：

```powershell
# 区域公共卫生系统
pnpm auth:save

# 县域慢病管理中心系统
pnpm auth:save -- --app=web-chronic-disease
```

在弹出的浏览器窗口中完成账号、密码与图形验证码登录，进入首页后回到终端按 **Enter** 即可保存登录态。

### 4. 一键环境自检（推荐）

```powershell
pnpm doctor
```

自动检查 Node.js、Java（Allure 依赖）、各 Web 系统连通性、`.auth/*.json` 登录态是否缺失/过期，以及 Android 设备在线状态。

## 常用执行命令

### 运行测试

```powershell
# 运行全部已注册项目
pnpm test

# 运行全端冒烟用例
pnpm test:smoke

# 运行全部 Web 系统（公卫 + 慢病）
pnpm test:web

# 运行 Android APP 全部用例（需先连接真机/模拟器）
pnpm test:app

# 运行 H5 端预留用例
pnpm test:h5

# 定向运行单个系统或有头调试（使用 Playwright 原生参数）
pnpm exec playwright test --project=web-public-health
pnpm exec playwright test --project=web-chronic-disease --headed
```

### 查看双报告

```powershell
# 查看 Playwright HTML 报告（含失败截图、录屏与 Trace 时间线回放）
pnpm report:pw

# 生成并打开 Allure 报告（多端汇总看板与趋势）
pnpm report:allure:generate
pnpm report:allure:open
```

### 代码静态检查（提交前必跑）

```powershell
pnpm typecheck
pnpm lint
```

## 团队协作与扩展规范

编写新用例、封装公共能力或接入新系统前，请先阅读：

- [AGENTS.md](./AGENTS.md)：目录结构与项目总览
- [.agents/rules/e2e-architecture.md](./.agents/rules/e2e-architecture.md)：纯函数优先（禁止新建 `class`）、三层分离（`locators` → `actions` → `flows`）、复用 `core/`
- [.agents/rules/e2e-conventions.md](./.agents/rules/e2e-conventions.md)：多系统“只增不改”配置、鉴权安全红线、禁用 `waitForTimeout`、数据隔离与诚实阻塞、Allure 标签约定

### 接入新 Web 系统

1. 在 `.env`（及 `.env.example`）中**追加**独立环境变量（如 `WEB_HIS_URL`、`WEB_HIS_AUTH_ENTRY`、`WEB_HIS_AUTH_STATE_PATH`），不要覆盖已有系统默认值。
2. 在 `config/apps.ts` 的 `WEB_APPS` 中登记对应配置项，`playwright.config.ts` 会自动生成对应的 Project。
3. 保存该系统登录态：`pnpm auth:save -- --app=web-his`。
4. 执行验证：`pnpm exec playwright test --project=web-his`。

## 常见问题

- **提示未登录或跳回登录页**：运行 `pnpm doctor` 检查登录态是否过期，重新执行对应系统的 `pnpm auth:save`。
- **用例被跳过（skipped）**：部分数据驱动或专项用例缺少本地夹具（如 `.env` 中的 `CHRONIC_HMR_SFZH` / `CHRONIC_HMR_GUID`）时会诚实标记为 `blocked(setup)`，按提示补充夹具后重跑即可。
- **Allure 报告无法生成**：确认本机已安装 Java 并已加入 `PATH`（可通过 `pnpm doctor` 确认）。
- **测试账号与环境信息**：请联系项目负责人获取，严禁在代码、夹具、日志或文档中硬编码敏感信息。
