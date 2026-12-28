# YST_e2e 多端自动化测试基建

面向 **Web / H5 / APP / 小程序** 的端到端（E2E）自动化测试工程，第一阶段以 `区域公共卫生系统(测试)` 为 Web 试点落地，预留 H5 / APP / 小程序统一扩展结构。

## 技术栈

- **运行时与包管理**：Node.js 24 + pnpm
- **开发语言**：TypeScript
- **核心 E2E 引擎**：Playwright（原生覆盖 Web & H5）
- **测试报告（双输出）**：
  - **Playwright HTML Report**：含失败截图、录屏与 Trace 时间线回放（偏问题排查）
  - **Allure Report**：支持多端结果汇总与质量趋势统计（偏交付看板）
- **配置与脚本**：dotenv + tsx

## 快速开始

### 1. 安装依赖与浏览器（首次执行）

```bash
pnpm install
pnpm exec playwright install chromium
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env`（按需修改地址与超时）：

```bash
cp .env.example .env
```

### 3. 手工登录一次并保存登录态（适配图形验证码）

```bash
pnpm auth:save
```

在弹出的浏览器窗口中完成账号、密码与图形验证码登录，进入首页后回到终端按 **Enter** 即可将登录态保存到 `.auth/web-admin.json`（已被 `.gitignore` 忽略，不会入库）。

### 4. 运行测试

```bash
# 运行 Web 冒烟用例（无头模式）
pnpm test:web:smoke

# 有头模式观察执行过程
pnpm test:web:headed

# 运行全部 Web 用例
pnpm test:web

# TypeScript 类型检查
pnpm typecheck
```

### 5. 查看双报告

```bash
# 查看 Playwright HTML 报告（含 Trace 回放）
pnpm report:pw

# 生成并打开 Allure 报告
pnpm report:allure:generate
pnpm report:allure:open
```
