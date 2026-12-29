import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@/core/fixtures/android.fixture';
import { applyAllureMeta } from '@/core/helpers/allure.helper';
import { headerTitleByName } from '@/apps/app/locators/esteem.locators';
import {
  ensureInResidentCenter,
  findDynamicRowWithScroll,
  waitAndCollectDetailFields,
} from '@/apps/app/flows/esteem.flow';

interface JmdazxCaseItem {
  id: 'E01' | 'E02' | 'E03' | 'E04';
  param: string;
  type: number;
  dynamicTitle: string;
  guid: string | null;
  agreementNo?: string;
  ywrq: string | null;
  expectedDynamicText?: string;
  expectedActivity: string;
  expectedFields: string[];
}

interface JmdazxFixture {
  runId: string;
  dah: string;
  cases: JmdazxCaseItem[];
}

const fixturePath = path.resolve(
  process.cwd(),
  'apps/app/fixtures/jmdazx-service-dynamics.json'
);
const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf-8')) as JmdazxFixture;

test.describe(`居民档案中心「最新服务动态」Android E2E @app @jmdazx (${fixture.dah})`, () => {
  test.beforeEach(async ({}, testInfo) => {
    const caseId = testInfo.title.split(' ')[0] || 'E01';
    await applyAllureMeta({
      platform: 'APP',
      feature: '医事通 APP (Android) / 居民档案中心',
      story: `${caseId} 最新服务动态详情跳转与数据一致性`,
      severity: caseId === 'E01' || caseId === 'E02' ? 'blocker' : 'critical',
    });
  });

  for (const item of fixture.cases) {
    test(`${item.id} [${item.param}] TYPE ${item.type} 跳转 ${item.expectedActivity} 并核验详情字段`, async ({
      android,
    }, testInfo) => {
      // 缺乏夹具数据时如实标为 blocked(setup)，不得用旧数据替代判通过
      testInfo.skip(
        !item.guid || !item.ywrq,
        `blocked(setup): 测试数据清单中缺少 ${item.param} (TYPE ${item.type}) 的有效 GUID 夹具记录`
      );

      await test.step('进入居民档案中心「概览 -> 最新服务动态」', async () => {
        await ensureInResidentCenter(android, fixture.dah);
      });

      await test.step(`定位并点击「${item.dynamicTitle}」行（期望包含 ${item.ywrq}）`, async () => {
        const { rowNode, matchedYwrqCount } = await findDynamicRowWithScroll(
          android,
          item.dynamicTitle,
          item.expectedDynamicText ? item.ywrq : undefined
        );
        expect(
          matchedYwrqCount,
          `最新服务动态「${item.dynamicTitle}」摘要应包含业务日期 ${item.ywrq}`
        ).toBeGreaterThanOrEqual(1);
        await android.tapNode(rowNode);
      });

      await test.step(`校验跳转目标 Activity 包含 ${item.expectedActivity} 并核验详情字段`, async () => {
        const { matchedFields, screenshot } = await waitAndCollectDetailFields(
          android,
          item.expectedActivity,
          item.expectedFields
        );

        await testInfo.attach(`jmdazx-${item.param}-detail`, {
          body: screenshot,
          contentType: 'image/png',
        });

        expect(
          matchedFields.length,
          `详情页 (${item.expectedActivity}) 未命中预期业务字段。预期: ${JSON.stringify(item.expectedFields)}，实际命中: ${JSON.stringify(matchedFields)}`
        ).toBeGreaterThanOrEqual(1);
      });

      await test.step('返回居民档案中心概览页', async () => {
        await android.pressBack();
        // 兼容列表已向下滚动导致 zxqk_head_tv 滚出可视区的情况
        await android.waitFor(headerTitleByName('居民档案中心'), 10_000);
      });
    });
  }
});
