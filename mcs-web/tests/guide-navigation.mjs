import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { startTestServer } from './helpers.mjs';
import { MCS_WEB_ROOT } from '../core/ontology.mjs';
import { PLAYWRIGHT_SPECIFIER, CHROME_PATH } from './browser-runtime.mjs';

const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
const server = await startTestServer({ staticDir: resolve(MCS_WEB_ROOT, 'web', 'dist') });
const paths = ['/intro', '/manual', '/maintenance', '/authoring'];
const failures = [];
let browser;
try {
  browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  // 模拟身份只用来核对视图。后端授权另由 auth.test.mjs 用真实会话验证。
  for (const role of ['local', 'guest', 'user', 'admin']) {
    const context = await browser.newContext({ viewport: { width: 1320, height: 810 } });
    const page = await context.newPage();
    page.on('pageerror', error => failures.push(error.message));
    const limited = role === 'guest' || role === 'user';
    let inventoryRequests = 0;
    let revisionRequests = 0;
    page.on('request', req => {
      const path = new URL(req.url()).pathname;
      if (path.startsWith('/api/v2/tutor/')) failures.push(path);
      if (path === '/api/v2/maintenance/sources') inventoryRequests++;
      if (path === '/api/v2/authoring/revisions') revisionRequests++;
      if (limited && (path.startsWith('/api/v2/authoring/') || path.startsWith('/api/v2/relation-discovery/'))) {
        failures.push(role + ' requested ' + path);
      }
    });
    if (role !== 'local') {
      await page.route('**/api/v2/auth/session*', async route => {
        const data = { mode: 'supabase', user: role === 'guest' ? null : { role, id: role, email: null }, csrfToken: null };
        await route.fulfill({ json: { ok: true, data } });
      });
    }
    await page.goto(server.origin + '/start');
    const links = page.locator('.sidebar .nav-secondary a');
    await links.first().waitFor();
    assert.deepEqual(await links.allTextContents(), ['介绍与手册', '学习方法论', '提示词与模板', '新的创造']);
    assert.equal(await page.locator('.nav-group-title,.nav-secondary-title,.nav-secondary-note,.nav-badge,a[href*="/tutor"]').count(), 0);
    await links.first().click();
    await page.locator('.manual-page').waitFor();
    for (const route of ['/maintenance', '/authoring', '/intro', '/manual']) {
      const tabs = page.locator('.guide-switch a');
      assert.deepEqual(await tabs.allTextContents(), ['网站介绍', '用户手册', '网站维护', '自动关联']);
      await page.locator('.guide-switch a[href="' + route + '"]').click();
      await page.waitForURL(server.origin + route);
      await page.locator('.guide-switch [aria-current="page"][href="' + route + '"]').waitFor();
      assert.equal(await page.locator('.guide-switch [aria-current="page"]').getAttribute('href'), route);
      assert.equal(await page.locator('.sidebar [aria-current="page"]').getAttribute('href'), '/manual');
      if (route === '/maintenance') {
        if (limited) {
          await page.getByText(/这份资料清单仅供管理员/).waitFor();
          assert.equal(inventoryRequests, 0);
        } else {
          await page.locator('h2').filter({ hasText: /专稿分章/ }).first().waitFor();
          assert.ok(inventoryRequests > 0);
        }
        await page.getByRole('button', { name: '专稿覆盖', exact: true }).click();
        await page.locator('main table').first().waitFor();
      }
      if (route === '/authoring') {
        await page.locator('.authoring-steps').waitFor();
        assert.equal(await page.getByText(/保存到服务器、自动发现关系和入库/).count(), limited ? 1 : 0);
        const save = page.locator('.authoring-draftbar button').first();
        assert.equal(await save.isDisabled(), limited);
        if (limited) {
          const steps = page.locator('.authoring-steps button');
          await steps.nth(1).click();
          assert.ok(await page.locator('section.card button.primary', { hasText: '检查表达' }).first().isEnabled());
          await steps.nth(2).click();
          await page.getByText('自动发现关系需要管理员权限。', { exact: true }).first().waitFor();
          await steps.nth(4).click();
          await page.locator('.pub-diff').getByText('本地预演', { exact: true }).first().waitFor();
          assert.equal(await page.locator('.pub-diff button').count(), 0);
          await steps.nth(5).click();
          await page.getByText(/确认入库、查看发布记录和回滚需要管理员权限/).waitFor();
          assert.equal(await page.locator('.pub-revisions').count(), 0);
          assert.equal(revisionRequests, 0);
        }
      }
    }
    if (limited) {
      await page.goto(server.origin + '/authoring?draft=private-test');
      await page.locator('.authoring-steps').waitFor();
      await page.locator('.guide-switch a[href="/manual"]').click();
      await page.locator('.manual-page').waitFor();
      assert.equal(revisionRequests, 0);
    } else {
      assert.ok(revisionRequests > 0);
    }
    console.log('✓ 四个入口与权限提示', role);
    if (role === 'local') {
      for (const prefix of ['', '/en']) {
        await page.goto(server.origin + prefix + '/manual');
        await page.locator('.manual-page').waitFor();
        assert.deepEqual(await page.locator('.guide-switch a').evaluateAll(items => items.map(a => a.getAttribute('href'))), paths.map(p => prefix + p));
        for (const width of [320, 375, 480, 640, 641, 860, 900]) {
          await page.setViewportSize({ width, height: 750 });
          const fits = await page.locator('.guide-switch a').evaluateAll(items => items.every(a => {
            const rect = a.getBoundingClientRect();
            return rect.left >= 0 && rect.right <= innerWidth && rect.height >= 44 && a.scrollWidth <= a.clientWidth + 1;
          }));
          assert.ok(fits, '导航溢出或触控区域过小 ' + prefix + ' ' + width);
        }
        await page.goto(server.origin + prefix + '/tutor?node=limit%3Abridge');
        await page.locator('.node-page').waitFor();
        assert.equal(decodeURIComponent(new URL(page.url()).pathname), prefix + '/nodes/limit:bridge');
        assert.equal(await page.locator('a[href*="/tutor"]').count(), 0);
        await page.goto(server.origin + prefix + '/tutor');
        await page.waitForURL(server.origin + prefix + '/start');
        assert.doesNotMatch(await page.locator('body').innerText(), /DeepTutor|辅导入口|Tutoring entry/);
      }
      console.log('✓ 双语、窄屏与旧书签');
    }
    await page.unrouteAll({ behavior: 'wait' });
    await context.close();
  }
  assert.deepEqual(failures, []);
} finally {
  await browser?.close();
  await server.cleanup();
}
