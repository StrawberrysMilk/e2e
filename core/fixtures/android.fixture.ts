import { test as base, expect } from '@playwright/test';
import { AndroidAdbAdapter } from '../adapters/android-adb.adapter';

export interface AndroidFixtures {
  /** Android ADB 自动化适配器实例 */
  android: AndroidAdbAdapter;
}

const DEFAULT_PACKAGE = process.env.APP_ESTEEM_PACKAGE || 'com.zly.esteem';

export const test = base.extend<AndroidFixtures>({
  android: async ({}, use, testInfo) => {
    const detector = new AndroidAdbAdapter({ packageName: DEFAULT_PACKAGE });
    const devices = await detector.listOnlineDevices().catch(() => []);
    if (devices.length === 0) {
      testInfo.skip(true, '未检测到在线的 Android 设备或模拟器（请先启动模拟器并确认 adb devices 可见）。');
    }

    const serial = process.env.ANDROID_DEVICE_SERIAL || devices[0];
    const adapter = new AndroidAdbAdapter({
      serial,
      packageName: DEFAULT_PACKAGE,
    });

    await use(adapter);

    // 失败时自动截取真机/模拟器屏幕附加到 Playwright HTML 与 Allure 双报告
    if (testInfo.status !== testInfo.expectedStatus) {
      try {
        const png = await adapter.screenshot();
        await testInfo.attach('android-failure-screenshot', {
          body: png,
          contentType: 'image/png',
        });
      } catch (err) {
        console.warn('[Android Screenshot Warning]', err);
      }
    }
  },
});

export { expect };
