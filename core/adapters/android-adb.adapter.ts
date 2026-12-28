import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface AndroidNode {
  index: string;
  text: string;
  resourceId: string;
  contentDesc: string;
  className: string;
  packageName: string;
  clickable: boolean;
  enabled: boolean;
  bounds: { left: number; top: number; right: number; bottom: number };
}

export interface AndroidSelector {
  resourceId?: string;
  text?: string;
  textContains?: string;
  contentDesc?: string;
}

export interface AndroidDeviceOptions {
  serial?: string;
  packageName?: string;
  adbPath?: string;
}

function parseBounds(raw: string): AndroidNode['bounds'] {
  const m = raw.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
  if (!m) {
    return { left: 0, top: 0, right: 0, bottom: 0 };
  }
  return {
    left: Number(m[1]),
    top: Number(m[2]),
    right: Number(m[3]),
    bottom: Number(m[4]),
  };
}

function decodeXmlAttr(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseUiXml(xml: string): AndroidNode[] {
  const nodes: AndroidNode[] = [];
  const nodeRegex = /<node\s+([^>]+?)\/?>/g;
  let match: RegExpExecArray | null;
  while ((match = nodeRegex.exec(xml)) !== null) {
    const attrText = match[1];
    const attrs: Record<string, string> = {};
    const attrRegex = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
    let am: RegExpExecArray | null;
    while ((am = attrRegex.exec(attrText)) !== null) {
      attrs[am[1]] = decodeXmlAttr(am[2]);
    }
    nodes.push({
      index: attrs.index ?? '',
      text: attrs.text ?? '',
      resourceId: attrs['resource-id'] ?? '',
      contentDesc: attrs['content-desc'] ?? '',
      className: attrs.class ?? '',
      packageName: attrs.package ?? '',
      clickable: attrs.clickable === 'true',
      enabled: attrs.enabled !== 'false',
      bounds: parseBounds(attrs.bounds ?? ''),
    });
  }
  return nodes;
}

/**
 * 轻量级 Android 原生自动化适配器（基于 ADB + UiAutomator）
 * 优势：零额外守护进程依赖（无需先装 Appium/Maestro），可直接接入 Playwright Test 与 Allure 统一报告。
 * 后续如需复杂手势或 iOS 支持，可与 Appium / Maestro 适配器并存。
 */
export class AndroidAdbAdapter {
  private readonly adbPath: string;
  readonly serial?: string;
  readonly packageName?: string;

  constructor(options: AndroidDeviceOptions = {}) {
    this.adbPath = options.adbPath || process.env.ADB_PATH || 'adb';
    this.serial = options.serial || process.env.ANDROID_DEVICE_SERIAL || undefined;
    this.packageName = options.packageName || undefined;
  }

  private buildArgs(args: string[]): string[] {
    return this.serial ? ['-s', this.serial, ...args] : args;
  }

  /**
   * 列出当前在线的 Android 设备/模拟器序列号
   */
  async listOnlineDevices(): Promise<string[]> {
    const { stdout } = await execFileAsync(this.adbPath, ['devices'], {
      timeout: 10_000,
    });
    return stdout
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim())
      .filter((line) => line.endsWith('\tdevice') || /\s+device$/.test(line))
      .map((line) => line.split(/\s+/)[0]);
  }

  /**
   * 执行 ADB shell 命令
   */
  async shell(args: string[], timeout = 15_000): Promise<string> {
    const { stdout } = await execFileAsync(
      this.adbPath,
      this.buildArgs(['shell', ...args]),
      { timeout, maxBuffer: 10 * 1024 * 1024 }
    );
    return stdout;
  }

  /**
   * 获取设备基础信息（Android 版本、分辨率）
   */
  async getDeviceInfo(): Promise<{ androidVersion: string; screenSize: string }> {
    const [verOut, sizeOut] = await Promise.all([
      this.shell(['getprop', 'ro.build.version.release']),
      this.shell(['wm', 'size']),
    ]);
    return {
      androidVersion: verOut.trim(),
      screenSize: sizeOut.replace('Physical size:', '').trim(),
    };
  }

  /**
   * 导出并解析当前屏幕的 UiAutomator 节点树
   */
  async dumpUi(): Promise<AndroidNode[]> {
    const remotePath = '/sdcard/yst_e2e_ui.xml';
    await this.shell(['uiautomator', 'dump', remotePath], 15_000);
    const xml = await this.shell(['cat', remotePath], 15_000);
    return parseUiXml(xml);
  }

  /**
   * 按条件查找节点（支持 resourceId、精确文本、包含文本、contentDesc）
   */
  findMatching(nodes: AndroidNode[], selector: AndroidSelector): AndroidNode[] {
    return nodes.filter((n) => {
      if (this.packageName && n.packageName !== this.packageName) return false;
      if (selector.resourceId && n.resourceId !== selector.resourceId) return false;
      if (selector.text !== undefined && n.text !== selector.text) return false;
      if (selector.textContains && !n.text.includes(selector.textContains)) return false;
      if (selector.contentDesc !== undefined && n.contentDesc !== selector.contentDesc) return false;
      return true;
    });
  }

  /**
   * 等待目标控件出现并返回首个匹配节点
   */
  async waitFor(selector: AndroidSelector, timeout = 15_000): Promise<AndroidNode> {
    const deadline = Date.now() + timeout;
    let lastError: unknown;
    while (Date.now() < deadline) {
      try {
        const nodes = await this.dumpUi();
        const matches = this.findMatching(nodes, selector);
        if (matches.length > 0) {
          return matches[0];
        }
      } catch (err) {
        lastError = err;
      }
      await new Promise((r) => setTimeout(r, 600));
    }
    throw new Error(
      `等待 Android 控件超时 (${timeout}ms): ${JSON.stringify(selector)}${lastError ? ` | 最后异常: ${String(lastError)}` : ''}`
    );
  }

  /**
   * 点击指定控件中心坐标
   */
  async tap(selector: AndroidSelector, timeout = 15_000): Promise<AndroidNode> {
    const node = await this.waitFor(selector, timeout);
    const cx = Math.round((node.bounds.left + node.bounds.right) / 2);
    const cy = Math.round((node.bounds.top + node.bounds.bottom) / 2);
    await this.shell(['input', 'tap', String(cx), String(cy)]);
    await new Promise((r) => setTimeout(r, 600));
    return node;
  }

  /**
   * 发送系统返回键
   */
  async pressBack(): Promise<void> {
    await this.shell(['input', 'keyevent', '4']);
    await new Promise((r) => setTimeout(r, 600));
  }

  /**
   * 抓取当前设备屏幕 PNG 截图（直接用于 Playwright HTML / Allure 报告附件）
   */
  async screenshot(): Promise<Buffer> {
    const { stdout } = await execFileAsync(
      this.adbPath,
      this.buildArgs(['exec-out', 'screencap', '-p']),
      { encoding: 'buffer', maxBuffer: 20 * 1024 * 1024, timeout: 15_000 }
    );
    return stdout as Buffer;
  }
}
