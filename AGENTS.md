# AGENTS.md — YST_e2e 项目开发指南

本仓库是面向 **Web / H5 / APP / 小程序** 的多端 E2E 自动化测试工程，统一基于 `TypeScript + Playwright Test + Allure` 运行并输出双报告（Playwright HTML Report + Allure Report）。

## 必读项目规则（后续所有开发必须遵守）

开始任何设计、编码、重构或评审前，先阅读并严格遵守以下规则文件：

- **[.agents/rules/e2e-architecture.md](./.agents/rules/e2e-architecture.md)**：`function` 第一公民（禁止新建 `class`）、三层分离（`Locator` → `常用动作` → `业务动作`）、`parent: Scope (Page | Locator)` 复用、先查复用再写新代码。
- **[.agents/rules/e2e-conventions.md](./.agents/rules/e2e-conventions.md)**：多系统“只增不改”配置、鉴权安全红线、禁用 `waitForTimeout` 与 ESLint 约束、数据隔离与诚实阻塞、Allure 多端标签与验收标准。

## 目录结构

```text
YST_e2e/
├── .agents/rules/          # 项目级强制规则
├── config/                 # 多系统注册表 (apps.ts) 与环境变量读取 (env.ts)
├── core/                   # 跨系统、跨端共享基建（fixtures / helpers / adapters）
├── apps/
│   ├── web-public-health/  # 区域公共卫生系统 (Web)
│   ├── web-chronic-disease/# 县域慢病管理中心系统 (Web)
│   ├── app/                # 医事通 Esteem (Android APP)
│   ├── h5/                 # H5 端预留
│   └── miniprogram/        # 微信小程序端预留
├── scripts/                # 工具脚本（如 save-auth.ts）
└── reports/                # 测试报告与失败取证产物（不入库）
```

## 常用命令

```powershell
# 静态检查（每次改动必跑）
pnpm typecheck
pnpm lint

# 登录态保存（适配图形验证码，按系统独立保存）
pnpm auth:save                        # 区域公共卫生系统
pnpm auth:save -- --app=web-chronic-disease  # 县域慢病管理中心系统
pnpm auth:save -- --app=<appId>       # 其他已注册系统

# 执行测试
pnpm test                             # 全部已注册项目
pnpm test:smoke                       # 全端冒烟
pnpm test:web                         # 全部已注册 Web 系统（公卫 + 慢病）
pnpm test:app                         # Android APP 全部用例
pnpm test:h5                          # H5 端预留

# 生成与查看双报告
pnpm report:allure:generate
pnpm report:allure:open
pnpm report:pw
```
