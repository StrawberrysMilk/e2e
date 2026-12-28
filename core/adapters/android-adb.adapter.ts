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

export interface AndroidDevice {
  readonly serial?: string;
  readonly packageName?: string;
  listOnlineDevices: () => Promise<string[]>;
  shell: (args: string[], timeout?: number) => Promise<string>;
  getDeviceInfo: () => Promise<{ androidVersion: string; screenSize: string }>;
  dumpUi: () => Promise<AndroidNode[]>;
  findMatching: (nodes: AndroidNode[], selector: AndroidSelector) => AndroidNode[];
  waitFor: (selector: AndroidSelector, timeout?: number) => Promise<AndroidNode>;
  tap: (selector: AndroidSelector, timeout?: number) => Promise<AndroidNode>;
  tapNode: (node: AndroidNode) => Promise<void>;
  inputText: (selector: AndroidSelector, text: string, timeout?: number) => Promise<void>;
  getCurrentActivity: () => Promise<string>;
  launchApp: (pkg?: string) => Promise<void>;
  scrollDown: (distanceRatio?: number) => Promise<void>;
  pressBack: () => Promise<void>;
  screenshot: () => Promise<Buffer>;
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

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 创建轻量级 Android 原生自动化设备句柄（工厂函数，无 class）
 * 基于 ADB + UiAutomator，直接接入 Playwright Test 与 Allure 统一报告。
 */
export function createAndroidDevice(options: AndroidDeviceOptions = {}): AndroidDevice {
  const adbPath = options.adbPath || process.env.ADB_PATH || 'adb';
  const serial = options.serial || process.env.ANDROID_DEVICE_SERIAL || undefined;
  const packageName = options.packageName || undefined;

  const buildArgs = (args: string[]): string[] => (serial ? ['-s', serial, ...args] : args);

  const shell = async (args: string[], timeout = 15_000): Promise<string> => {
    const { stdout } = await execFileAsync(adbPath, buildArgs(['shell', ...args]), {
      timeout,
      maxBuffer: 10 * 1024 * 1024,
    });
    return stdout;
  };

  const listOnlineDevices = async (): Promise<string[]> => {
    const { stdout } = await execFileAsync(adbPath, ['devices'], { timeout: 10_000 });
    return stdout
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim())
      .filter((line) => line.endsWith('\tdevice') || /\s+device$/.test(line))
      .map((line) => line.split(/\s+/)[0]);
  };

  const getDeviceInfo = async (): Promise<{ androidVersion: string; screenSize: string }> => {
    const [verOut, sizeOut] = await Promise.all([
      shell(['getprop', 'ro.build.version.release']),
      shell(['wm', 'size']),
    ]);
    return {
      androidVersion: verOut.trim(),
      screenSize: sizeOut.replace('Physical size:', '').trim(),
    };
  };

  const dumpUi = async (): Promise<AndroidNode[]> => {
    const remotePath = '/sdcard/yst_e2e_ui.xml';
    await shell(['uiautomator', 'dump', remotePath], 15_000);
    const xml = await shell(['cat', remotePath], 15_000);
    return parseUiXml(xml);
  };

  const findMatching = (nodes: AndroidNode[], selector: AndroidSelector): AndroidNode[] =>
    nodes.filter((n) => {
      if (packageName && n.packageName !== packageName) return false;
      if (selector.resourceId && n.resourceId !== selector.resourceId) return false;
      if (selector.text !== undefined && n.text !== selector.text) return false;
      if (selector.textContains && !n.text.includes(selector.textContains)) return false;
      if (selector.contentDesc !== undefined && n.contentDesc !== selector.contentDesc) return false;
      return true;
    });

  const waitFor = async (selector: AndroidSelector, timeout = 15_000): Promise<AndroidNode> => {
    const deadline = Date.now() + timeout;
    let lastError: unknown;
    while (Date.now() < deadline) {
      try {
        const nodes = await dumpUi();
        const matches = findMatching(nodes, selector);
        if (matches.length > 0) {
          return matches[0];
        }
      } catch (err) {
        lastError = err;
      }
      await delay(600);
    }
    throw new Error(
      `等待 Android 控件超时 (${timeout}ms): ${JSON.stringify(selector)}${lastError ? ` | 最后异常: ${String(lastError)}` : ''}`
    );
  };

  const tapNode = async (node: AndroidNode): Promise<void> => {
    const cx = Math.round((node.bounds.left + node.bounds.right) / 2);
    const cy = Math.round((node.bounds.top + node.bounds.bottom) / 2);
    await shell(['input', 'tap', String(cx), String(cy)]);
    await delay(600);
  };

  const tap = async (selector: AndroidSelector, timeout = 15_000): Promise<AndroidNode> => {
    const node = await waitFor(selector, timeout);
    await tapNode(node);
    return node;
  };

  const inputText = async (
    selector: AndroidSelector,
    text: string,
    timeout = 15_000
  ): Promise<void> => {
    const node = await waitFor(selector, timeout);
    await tapNode(node);
    await shell(['input', 'keyevent', '123']);
    const delCount = Math.min(Math.max((node.text || '').length + 8, 20), 40);
    const dels = Array.from({ length: delCount }, () => '67');
    await shell(['input', 'keyevent', ...dels]);
    const escaped = text.replace(/ /g, '%s');
    await shell(['input', 'text', escaped]);
    await delay(400);
  };

  const getCurrentActivity = async (): Promise<string> => {
    const out = await shell(['dumpsys', 'activity', 'activities'], 10_000);
    const patterns = [
      /topResumedActivity=ActivityRecord\{[^}]*\s+([^\s/}]+)\/([^\s}]+)\s+t\d+\}/,
      /mResumedActivity:\s*ActivityRecord\{[^}]*\s+([^\s/}]+)\/([^\s}]+)\s+t\d+\}/,
      /ResumedActivity:\s*ActivityRecord\{[^}]*\s+([^\s/}]+)\/([^\s}]+)\s+t\d+\}/,
    ];
    for (const re of patterns) {
      const m = out.match(re);
      if (m) return `${m[1]}/${m[2]}`;
    }
    const winOut = await shell(['dumpsys', 'window'], 10_000);
    const wm = winOut.match(/mCurrentFocus=Window\{[^}]*\s+([^\s/}]+)\/([^\s}]+)\}/);
    return wm ? `${wm[1]}/${wm[2]}` : '';
  };

  const launchApp = async (pkg = packageName): Promise<void> => {
    if (!pkg) return;
    await shell(['monkey', '-p', pkg, '-c', 'android.intent.category.LAUNCHER', '1'], 10_000);
    await delay(1500);
  };

  const scrollDown = async (distanceRatio = 0.5): Promise<void> => {
    const { screenSize } = await getDeviceInfo();
    const m = screenSize.match(/(\d+)x(\d+)/);
    const w = m ? Number(m[1]) : 1080;
    const h = m ? Number(m[2]) : 1920;
    const x = Math.round(w / 2);
    const startY = Math.round(h * (0.5 + distanceRatio / 2));
    const endY = Math.round(h * (0.5 - distanceRatio / 2));
    await shell(['input', 'swipe', String(x), String(startY), String(x), String(endY), '400']);
    await delay(600);
  };

  const pressBack = async (): Promise<void> => {
    await shell(['input', 'keyevent', '4']);
    await delay(600);
  };

  const screenshot = async (): Promise<Buffer> => {
    const { stdout } = await execFileAsync(adbPath, buildArgs(['exec-out', 'screencap', '-p']), {
      encoding: 'buffer',
      maxBuffer: 20 * 1024 * 1024,
      timeout: 15_000,
    });
    return stdout as Buffer;
  };

  return {
    serial,
    packageName,
    listOnlineDevices,
    shell,
    getDeviceInfo,
    dumpUi,
    findMatching,
    waitFor,
    tap,
    tapNode,
    inputText,
    getCurrentActivity,
    launchApp,
    scrollDown,
    pressBack,
    screenshot,
  };
}
