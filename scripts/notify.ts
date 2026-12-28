import fs from 'node:fs';
import path from 'node:path';

type NotifyPlatform = 'feishu' | 'dingtalk' | 'wecom';

interface AllureSummary {
  statistic: {
    failed: number;
    broken: number;
    skipped: number;
    passed: number;
    unknown: number;
    total: number;
  };
  time?: {
    duration?: number;
  };
}

function detectPlatform(webhookUrl: string, explicit?: string): NotifyPlatform {
  const normalized = (explicit || '').toLowerCase();
  if (normalized === 'feishu' || normalized === 'dingtalk' || normalized === 'wecom') {
    return normalized;
  }
  if (webhookUrl.includes('feishu.cn') || webhookUrl.includes('larksuite.com')) return 'feishu';
  if (webhookUrl.includes('dingtalk.com')) return 'dingtalk';
  return 'wecom';
}

function readAllureSummary(): AllureSummary | null {
  const summaryPath = path.resolve(process.cwd(), 'reports/allure-html/widgets/summary.json');
  if (!fs.existsSync(summaryPath)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(summaryPath, 'utf-8')) as AllureSummary;
}

function formatDuration(ms = 0): string {
  if (ms < 1000) return `${ms}ms`;
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${min}m ${rem}s`;
}

function buildMarkdownSummary(summary: AllureSummary): { title: string; text: string; ok: boolean } {
  const s = summary.statistic;
  const bad = s.failed + s.broken;
  const executed = s.passed + bad;
  const passRate = executed > 0 ? ((s.passed / executed) * 100).toFixed(1) : '0.0';
  const duration = formatDuration(summary.time?.duration ?? 0);
  const envName = process.env.TEST_ENV || 'test';
  const scope = process.env.TEST_SCOPE || 'YST_e2e 回归测试';
  const reportUrl = process.env.REPORT_URL || '';
  const ok = bad === 0;
  const title = `${ok ? '✅' : '❌'} [${envName}] ${scope}结果`;

  const lines = [
    `**${title}**`,
    `- 总计：${s.total} | 通过：${s.passed} | 失败/异常：${bad} | 跳过/阻塞：${s.skipped}`,
    `- 执行通过率：${passRate}%`,
    `- 总耗时：${duration}`,
  ];
  if (reportUrl) {
    lines.push(`- 报告地址：${reportUrl}`);
  }

  return { title, text: lines.join('\n'), ok };
}

function buildWebhookPayload(platform: NotifyPlatform, title: string, text: string): unknown {
  if (platform === 'feishu') {
    return {
      msg_type: 'interactive',
      card: {
        header: {
          title: { tag: 'plain_text', content: title },
        },
        elements: [{ tag: 'markdown', content: text }],
      },
    };
  }
  if (platform === 'dingtalk') {
    return {
      msgtype: 'markdown',
      markdown: { title, text },
    };
  }
  // 企业微信 (wecom)
  return {
    msgtype: 'markdown',
    markdown: { content: text },
  };
}

/**
 * 读取 Allure 汇总统计并推送到飞书 / 钉钉 / 企业微信机器人
 *
 * 环境变量：
 * - NOTIFY_WEBHOOK_URL（必填才会真正发请求；未配置或传入 --dry-run 时仅打印预览）
 * - NOTIFY_PLATFORM（可选：feishu | dingtalk | wecom；默认按域名自动识别）
 * - REPORT_URL（可选：报告访问链接）
 * - TEST_SCOPE（可选：本次任务名称）
 */
async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const summary = readAllureSummary();
  if (!summary) {
    console.warn('[notify] 未找到 reports/allure-html/widgets/summary.json，请先运行 pnpm report:allure:generate');
    return;
  }

  const { title, text } = buildMarkdownSummary(summary);
  const webhookUrl = process.env.NOTIFY_WEBHOOK_URL || '';

  if (dryRun || !webhookUrl) {
    console.log('\n[notify] 预览模式（未发送实际 HTTP 请求）：');
    console.log(text);
    console.log('');
    return;
  }

  const platform = detectPlatform(webhookUrl, process.env.NOTIFY_PLATFORM);
  const payload = buildWebhookPayload(platform, title, text);

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`[notify] 推送失败 (${platform}): HTTP ${res.status} ${body.slice(0, 200)}`);
  }

  console.log(`[notify] 已成功推送至 ${platform}。`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
