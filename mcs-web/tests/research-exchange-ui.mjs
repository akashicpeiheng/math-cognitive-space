import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { build } from 'vite';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';
import { createResearchPackage } from '../web/src/research/exchange.ts';

const question = { id: 'q', version: '1', title: '原问题', kind: 'question', body: '原文', evidence: 'NOT-CLAIMED', refs: [] };
const snapshot = { schema: 'mcs-research/1', projectId: 'test', title: '研究', revision: 'r1', questionId: 'q@1', assets: [question] };

// Use a fresh browser profile with real IndexedDB and OPFS. Only the system
// directory picker is substituted. No app server or account is needed.
async function bundle() {
  const entry = resolve('tmp/research-exchange-browser.jsx');
  const result = await build({
    configFile: false, logLevel: 'error',
    plugins: [{
      name: 'exchange-test-host', enforce: 'pre',
      resolveId(id) { if (id === entry) return id; },
      load(id) {
        if (id === entry) return `
          import React from 'react';
          import { createRoot } from 'react-dom/client';
          import { BrowserRouter } from 'react-router-dom';
          import { I18nProvider } from '../web/src/i18n';
          import { ExchangePanel } from '../web/src/research/ExchangePanel';
          import { linkedDirectory } from '../web/src/research/exchange-directory';
          import '../web/src/styles.css';
          import { saveStudy } from '../web/src/research/repository';
          import { createStudy } from '../web/src/research/study';
          import { scanVault, prepareVault, commitLocalVault } from '../web/src/vault-local';
          window.seedLibrary = async () => {
            const study = createStudy({ objectVersion: 'test-v1' }, '隔离研究');
            const note = { ...window.study.assets[0], id: 'private-note', kind: 'note', body: 'Chosen study material', title: '本机材料' };
            await saveStudy({ ...study, additions: [note], rev: 1, draft: 'DO_NOT_EXPORT' }, 0, true);
            const scan = await scanVault([{path: 'folder/paper.md',file: new Blob(['# Local paper'])}], '隔离笔记库');
            await commitLocalVault(await prepareVault(scan, new Set(['folder/paper.md'])));
          };
          window.addAnotherStudy = async () => {
            const study = createStudy({ objectVersion: 'test-v1' }, '刷新后可见');
            await saveStudy({ ...study, additions: [window.study.assets[0]], rev: 1 }, 0, true);
          };
          window.seedLarge = async () => {
            const study = createStudy({ objectVersion: 'test-v1' }, '十轮研究');
            const row = (id, kind, refs) => ({ ...window.study.assets[0], id, kind, title: id, body: id, refs });
            const additions = Array.from({ length: 10 }, (_, i) => [
              row('premise-' + i, 'assumption', []),
              row('question-' + i, 'question', ['premise-' + i + '@1']),
              ...Array.from({ length: 35 }, (_, n) => row('trial-' + i + '-' + n, 'experiment', ['question-' + i + '@1'])),
            ]).flat();
            additions.push({ ...row('secret-scan', 'note', ['question-9@1']), file: {
              name: 'UNSELECTED.pdf', mime: 'application/pdf', base64: 'AQID'
            } });
            await saveStudy({ ...study, additions, selectedQuestion: 'question-2@1', rev: 1 }, 0, true);
            window.renderStudy({ ...window.study, assets: [window.study.assets[0],
              ...Array.from({length: 369}, (_, i) => row('existing-' + i, 'note', []))] });
          };
          const root = createRoot(document.querySelector('#root'));
          window.linked = linkedDirectory;
          window.commits = [];
          window.renderStudy = snapshot => root.render(<BrowserRouter><I18nProvider>
            <ExchangePanel snapshot={snapshot} onIntegrate={copy => window.commits.push(copy)}/>
          </I18nProvider></BrowserRouter>);
          window.renderStudy(window.study);
        `;
      },
    }],
    build: { write: false, cssCodeSplit: false, modulePreload: false,
      rollupOptions: { input: entry, output: { format: 'iife' } } },
  });
  return result.output;
}

test('offline panel checks the directory again, restores read handles and integrates only confirmed results', async t => {
  if (PLAYWRIGHT_SPECIFIER.endsWith('/browser-unavailable.mjs') && !process.env.MCS_WEB_REQUIRE_BROWSER) return t.skip('Chromium unavailable');
  const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
  const output = await bundle();
  const browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ offline: true, viewport: { width: 360, height: 760 } });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    if (route.request().isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><div id="root"></div>' });
    requests.push(route.request().url());
    return route.abort();
  });
  async function mount(blank = false) {
    await page.goto('https://exchange.test/' + (blank ? 'en/prompts' : ''));
    await page.evaluate(async ({ snapshot, blank }) => {
      document.documentElement.dataset.theme = blank ? 'light' : 'dark';
      window.study = blank ? { ...snapshot, questionId: '', assets: [] } : snapshot;
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('test-research', { create: true });
      window.showDirectoryPicker = async options => { window.readMode = options.mode; return dir; };
      window.writeFixture = async body => {
        const file = await dir.getFileHandle('draft.md', { create: true });
        const writable = await file.createWritable();
        await writable.write(body);
        await writable.close();
      };
    }, { snapshot, blank });
    await page.addStyleTag({ content: output.filter(f => f.fileName.endsWith('.css')).map(f => f.source).join('\n') });
    await page.addScriptTag({ content: output.find(f => f.isEntry).code });
  }
  const button = name => page.getByRole('button', { name, exact: true });
  const check = page.getByRole('checkbox', { name: /draft.md/ });
  const commit = button('整合到新分支');
  const changed = page.getByText('研究或外部文件已变化。已刷新预览，请重新选择。');
  await mount();
  await page.evaluate(() => window.writeFixture('one'));
  await button('带回与整合').press('Enter');
  await button('关联工作目录').click();
  await check.check();
  assert.equal(await page.evaluate(() => window.readMode), 'read');
  await page.evaluate(() => window.writeFixture('two'));
  await commit.click();
  await changed.waitFor();
  assert.equal(await check.isChecked(), false);
  await check.check();
  await page.evaluate(() => window.renderStudy({ ...window.study, revision: 'r2' }));
  await commit.click();
  await changed.waitFor();
  await button('取消预览').click();
  assert.deepEqual(await page.evaluate(() => window.commits), []);
  await mount();
  await button('带回与整合').click();
  await button('重新扫描').click();
  await button('查看与配对').click();
  await page.getByText('two', { exact: true }).waitFor();
  await page.getByLabel('引用问题或依据').selectOption('q@1');
  await check.check();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await commit.click();
  await page.waitForFunction(() => window.commits.length === 1);
  const next = await page.evaluate(() => window.commits[0]);
  assert.deepEqual(next.assets[0], question);
  assert.deepEqual(next.assets[1].refs, ['q@1']);
  assert.equal(next.assets[1].evidence, 'NOT-CLAIMED');
  await button('解除关联').click();
  await button('关联工作目录').waitFor();
  assert.equal(await page.evaluate(() => window.linked(JSON.stringify(['test', 'q@1']))), undefined);

  await page.evaluate(() => window.seedLibrary());
  await page.getByText('从本机研究或笔记库选取').click();
  await button('列出本机研究').click();
  await page.getByLabel('研究版本', { exact: true }).selectOption({ index: 1 });
  await button('预览研究').click();
  await page.getByRole('checkbox', { name: /本机材料/ }).check();
  await commit.click();
  await page.waitForFunction(() => window.commits.length === 2);
  const fromStudy = await page.evaluate(() => window.commits[1]);
  assert.equal(fromStudy.assets.at(-1).body, 'Chosen study material');
  assert.doesNotMatch(JSON.stringify(fromStudy), /DO_NOT_EXPORT/);
  await button('列出本机笔记库').click();
  await page.getByLabel('本机笔记库', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('笔记或附件', { exact: true }).selectOption({ index: 1 });
  await button('预览资料').click();
  await page.getByRole('checkbox', { name: /Local paper/ }).check();
  await commit.click();
  await page.waitForFunction(() => window.commits.length === 3);
  const fromVault = await page.evaluate(() => window.commits[2].assets.at(-1));
  assert.equal(fromVault.body, '# Local paper');
  assert.match(fromVault.source, /paper\.md/);
  assert.doesNotMatch(fromVault.source, /folder/);

  await page.evaluate(() => window.seedLarge());
  await button('列出本机研究').click();
  const large = page.getByLabel('研究版本', { exact: true }).locator('option').filter({ hasText: '十轮研究' });
  await large.waitFor({ state: 'attached' });
  await page.getByLabel('研究版本', { exact: true }).selectOption(await large.getAttribute('value'));
  const focus = page.getByRole('combobox', { name: '来源问题' });
  const scope = page.getByLabel('选材范围');
  const search = page.getByLabel('筛选来源资产');
  const preview = page.getByRole('group', { name: '变更预览' });
  const source = page.getByRole('group', { name: '本批材料' });
  assert.equal(await focus.inputValue(), 'question-2@1');
  await focus.selectOption('question-9@1');
  await scope.selectOption('premises');
  await button('预览研究').click();
  await preview.waitFor();
  assert.equal(await preview.getByRole('checkbox').count(), 2);
  await preview.getByRole('checkbox', { name: /premise-9/ }).waitFor();
  await button('取消预览').click();

  await scope.selectOption('related');
  await button('逐项选材').click();
  const attachment = source.getByRole('checkbox', { name: /secret-scan/ });
  assert.equal(await attachment.isChecked(), false);
  await attachment.check();
  await button('预览研究').click();
  await preview.getByRole('checkbox', { name: /secret-scan/ }).check();
  await button('逐项选材').click();
  await attachment.uncheck();
  await commit.click();
  await page.getByText('来源选材已变化，请重新预览研究').waitFor();
  assert.equal(await page.evaluate(() => window.commits.length), 3);
  await button('取消预览').click();
  await button('预览研究').click();
  await preview.waitFor();
  assert.equal(await preview.getByRole('checkbox').count(), 37);
  assert.doesNotMatch(await preview.innerText(), /secret-scan|UNSELECTED|question-2/);
  await button('取消预览').click();

  await focus.selectOption('');
  await button('下一批').click();
  await button('逐项选材').click();
  assert.equal(await source.getByRole('checkbox').count(), 11);
  assert.equal(await attachment.isChecked(), false);
  await button('清空本批').click();
  assert.equal(await button('预览研究').isDisabled(), true);
  await source.getByRole('checkbox', { name: 'trial-9-33', exact: true }).check();
  await search.fill('trial-9-3');
  await page.evaluate(() => window.addAnotherStudy());
  await button('列出本机研究').click();
  await page.getByLabel('研究版本', { exact: true }).locator('option').filter({ hasText: '刷新后可见' }).waitFor({ state: 'attached' });
  assert.equal(await source.getByRole('checkbox').count(), 6);
  assert.equal(await source.getByRole('checkbox', { name: 'trial-9-33', exact: true }).isChecked(), true);
  assert.equal(await source.getByRole('checkbox', { name: 'trial-9-34', exact: true }).isChecked(), false);
  assert.equal(await search.inputValue(), 'trial-9-3');
  await button('清空本批').click();
  await source.getByRole('checkbox', { name: 'trial-9-33', exact: true }).check();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await button('预览研究').click();
  await preview.getByRole('checkbox', { name: /trial-9-33/ }).check();
  assert.equal(await preview.getByRole('checkbox').count(), 1);
  await commit.click();
  await page.waitForFunction(() => window.commits.length === 4);
  const imported = await page.evaluate(() => window.commits[3]);
  assert.equal(imported.assets.length, 371);
  assert.equal(imported.assets.at(-1).id, 'trial-9-33');
  assert.doesNotMatch(JSON.stringify(imported), /secret-scan|UNSELECTED/);
  assert.equal(await search.inputValue(), 'trial-9-3');

  await mount(true);
  const zip = await createResearchPackage(snapshot);
  await page.locator('.rx-panel input[type=file]').first().setInputFiles({ name: 'test.zip', mimeType: zip.type, buffer: Buffer.from(await zip.arrayBuffer()) });
  await button('Select eligible items in view').click();
  await button('Integrate into new branch').click();
  await page.waitForFunction(() => window.commits.length === 1);
  assert.equal(await page.evaluate(() => window.commits[0].questionId), 'q@1');
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
});
