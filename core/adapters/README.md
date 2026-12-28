# 多端测试适配器扩展规范

本仓库以 `TypeScript + Playwright + Allure` 作为统一测试底座，各端按如下方式接入并统一输出到 `reports/allure-results`：

1. **Web 端（已落地）**
   - 驱动：Playwright 原生浏览器（Chromium / Firefox / WebKit）
   - 目录：`apps/web-<系统名>/`
   - 鉴权：优先通过 `pnpm auth:save` 保存并复用 `storageState`

2. **H5 端（已预留 Project）**
   - 驱动：Playwright 移动端设备仿真（`devices['iPhone 13']` / `devices['Pixel 7']`）
   - 目录：`apps/h5/tests/`
   - 运行：`pnpm test:h5`

3. **APP 端（后续扩展）**
   - 驱动：推荐 **Appium**（WebdriverIO / Node 客户端）或 **Maestro**
   - 目录：`apps/app/`
   - 报告汇总：执行结果写入 `reports/allure-results`，与 Web/H5 合并生成同一份 Allure 总报告

4. **微信小程序端（后续扩展）**
   - 驱动：微信官方 **`miniprogram-automator`**（驱动微信开发者工具）
   - 目录：`apps/miniprogram/`
   - 报告汇总：测试运行器接入 Allure reporter，结果统一写入 `reports/allure-results`
