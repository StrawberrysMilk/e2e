import fs from 'node:fs';
import path from 'node:path';

/**
 * 在执行 `allure generate --clean` 之前，把上一轮生成的 history/
 * 复制回 allure-results/history/，从而在 Allure 报告中持续保留通过率与耗时趋势图。
 */
function main(): void {
  const prevHistoryDir = path.resolve(process.cwd(), 'reports/allure-html/history');
  const resultsDir = path.resolve(process.cwd(), 'reports/allure-results');
  const targetHistoryDir = path.resolve(resultsDir, 'history');

  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }

  if (!fs.existsSync(prevHistoryDir)) {
    console.log('[allure-history] 未检测到上一轮历史数据，本次将作为趋势起点。');
    return;
  }

  fs.mkdirSync(targetHistoryDir, { recursive: true });
  const files = fs.readdirSync(prevHistoryDir);
  let copied = 0;

  for (const file of files) {
    const src = path.join(prevHistoryDir, file);
    const dest = path.join(targetHistoryDir, file);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dest);
      copied += 1;
    }
  }

  console.log(`[allure-history] 已保留上一轮 Allure 历史趋势文件 (${copied} 个)。`);
}

main();
