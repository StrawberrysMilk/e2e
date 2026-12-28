import type { ConsoleMessage, Page, Response, TestInfo } from '@playwright/test';

export interface DiagnosticEntry {
  kind: 'pageerror' | 'console.error' | 'http_error';
  message: string;
  url?: string;
  status?: number;
  timestamp: string;
}

export interface DiagnosticsCollector {
  getEntries: () => DiagnosticEntry[];
  hasErrors: () => boolean;
  attachToTestInfo: (testInfo: TestInfo, force?: boolean) => Promise<void>;
  dispose: () => void;
}

const IGNORED_URL_PATTERNS = [/favicon\.ico/i, /sockjs-node/i, /hot-update/i];

function shouldIgnoreUrl(url: string): boolean {
  return IGNORED_URL_PATTERNS.some((re) => re.test(url));
}

function sanitizeUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    // 避免把 token/ticket/password 等查询参数明文写入报告
    for (const key of ['token', 'access_token', 'password', 'pwd', 'ticket']) {
      if (u.searchParams.has(key)) {
        u.searchParams.set(key, '***');
      }
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * 为 Playwright Page 挂载轻量异常与 HTTP 错误采集器（纯工厂函数，无 class）
 * 自动收集 pageerror、console.error 与 HTTP >= 400 响应，并在失败或存在异常时附加到双报告。
 */
export function attachDiagnosticsCollector(page: Page): DiagnosticsCollector {
  const entries: DiagnosticEntry[] = [];

  const onPageError = (error: Error): void => {
    entries.push({
      kind: 'pageerror',
      message: error.message || String(error),
      timestamp: new Date().toISOString(),
    });
  };

  const onConsole = (msg: ConsoleMessage): void => {
    if (msg.type() !== 'error') return;
    const locUrl = msg.location().url || '';
    if (locUrl && shouldIgnoreUrl(locUrl)) return;
    entries.push({
      kind: 'console.error',
      message: msg.text().slice(0, 500),
      url: locUrl ? sanitizeUrl(locUrl) : undefined,
      timestamp: new Date().toISOString(),
    });
  };

  const onResponse = (res: Response): void => {
    const status = res.status();
    if (status < 400) return;
    const url = res.url();
    if (shouldIgnoreUrl(url)) return;
    entries.push({
      kind: 'http_error',
      status,
      url: sanitizeUrl(url),
      message: `${res.request().method()} ${status} ${res.statusText()}`.trim(),
      timestamp: new Date().toISOString(),
    });
  };

  page.on('pageerror', onPageError);
  page.on('console', onConsole);
  page.on('response', onResponse);

  const dispose = (): void => {
    page.off('pageerror', onPageError);
    page.off('console', onConsole);
    page.off('response', onResponse);
  };

  const attachToTestInfo = async (testInfo: TestInfo, force = false): Promise<void> => {
    if (!force && entries.length === 0) return;
    await testInfo.attach('runtime-diagnostics.json', {
      body: Buffer.from(
        JSON.stringify(
          {
            total: entries.length,
            pageErrors: entries.filter((e) => e.kind === 'pageerror').length,
            consoleErrors: entries.filter((e) => e.kind === 'console.error').length,
            httpErrors: entries.filter((e) => e.kind === 'http_error').length,
            entries: entries.slice(0, 50),
          },
          null,
          2
        ),
        'utf-8'
      ),
      contentType: 'application/json',
    });
  };

  return {
    getEntries: () => [...entries],
    hasErrors: () => entries.length > 0,
    attachToTestInfo,
    dispose,
  };
}
