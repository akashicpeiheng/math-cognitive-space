import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { build } from 'vite';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';
import { unzipSync } from 'fflate';
import { buildResearchPrompts } from '../web/src/research/research-prompts.ts';
import { createResearchPackage } from '../web/src/research/exchange.ts';

const snapshot = {
  schema: 'mcs-research/1', projectId: 'offline-study', revision: 'r5', title: '局部结构',
  questionId: 'q@2',
  assets: [
    { id: 'q', version: '2', kind: 'question', title: '主问题', body: 'LOCAL_ONLY 对任意 x 的结论？', refs: ['h@1'], evidence: 'NOT-CLAIMED' },
    { id: 'h', version: '1', kind: 'assumption', title: '约定', body: '前提 A。', refs: [], evidence: 'DEF' },
    { id: 'attempt', version: '3', kind: 'attempt', title: '试验', body: '𝑥'.repeat(900) + '末尾条件。', refs: ['q@2'], evidence: 'FINITE' },
    { id: 'next', version: '1', kind: 'question', title: '另一问题', body: 'PRIVATE_QUESTION', refs: ['missing@2'], evidence: 'NOT-CLAIMED' },
  ],
};

// Build only these two mounts in memory, with an isolated local-study list. No app
// server or account, no writes to the user's IndexedDB, and no web/dist changes.
async function mountBundle() {
  const entry = resolve('tmp/research-prompts-mount.jsx');
  const output = await build({
    configFile: false, logLevel: 'error',
    plugins: [{
      name: 'research-prompts-test-host', enforce: 'pre',
      resolveId(id) {
        if (id === entry) return entry;
        if (id === '../research/repository') return '\0study-list';
      },
      load(id) {
        if (id === '\0study-list') return 'export async function listResearchSnapshots() { return [window.study] }';
        if (id === entry) return `
          import React, { useState } from 'react';
          import { createRoot } from 'react-dom/client';
          import { BrowserRouter } from 'react-router-dom';
          import '../web/src/styles.css';
          import { I18nProvider } from '../web/src/i18n';
          import { AuthProvider } from '../web/src/auth';
          import { PromptsPage } from '../web/src/pages/PromptsPage';
          import { ExportResearch } from '../web/src/research/exchange-export';
          import '../web/src/research/exchange-panel.css';
          import { ResearchPrompts } from '../web/src/research/ResearchPrompts';
          function Host() {
            const [study, setStudy] = useState(window.study);
            const [, setFiles] = useState({});
            window.replaceStudy = setStudy;
            return <ResearchPrompts snapshot={{ ...study }} onFilesChange={files => {
              window.events.push(files);
              setFiles(files);
            }} />;
          }
          createRoot(document.getElementById('root')).render(<BrowserRouter><I18nProvider>
            {location.pathname.endsWith('/prompts') ? <AuthProvider><PromptsPage /></AuthProvider>
              : location.pathname === '/export' ? <main className="rx-panel"><ExportResearch snapshot={window.study} /></main> : <Host />}
          </I18nProvider></BrowserRouter>);
        `;
      },
    }],
    build: { write: false, cssCodeSplit: false, modulePreload: false, rollupOptions: { input: entry, output: { format: 'iife' } } },
  });
  return {
    js: output.output.find(file => file.type === 'chunk' && file.isEntry).code,
    css: output.output.filter(file => file.fileName.endsWith('.css')).map(file => file.source).join('\n'),
  };
}

test('断网浏览器中的打包回调、任务搜索、本机与 ZIP 入口、编辑分段及剪贴板', async t => {
  if (PLAYWRIGHT_SPECIFIER.endsWith('/browser-unavailable.mjs') && !process.env.MCS_WEB_REQUIRE_BROWSER) {
    return t.skip('No local Chromium runtime');
  }
  const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
  const bundle = await mountBundle();
  const browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  t.after(() => browser.close());
  const errors = [], requests = [];
  async function open(path, width) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => errors.push(err.message));
    const url = 'https://research.test' + path;
    await page.route('**/*', route => {
      if (route.request().url() === url) return route.fulfill({ contentType: 'text/html',
        body: '<!doctype html><meta charset="utf-8"><div id="root"></div>' });
      if (!route.request().url().includes('/api/v2/auth/session')) requests.push(route.request().url());
      return route.abort();
    });
    await page.goto(url);
    await page.context().setOffline(true);
    await page.evaluate(study => {
      window.study = study;
      if (location.pathname.endsWith('/prompts')) {
        study.assets.push({ id: 'private', version: '1', kind: 'file', title: '手稿附件', body: 'PRIVATE_ATTACHMENT',
          refs: ['q@2'], evidence: 'NOT-CLAIMED', file: { name: 'note.txt', mime: 'text/plain', base64: btoa('LOCAL_BYTES') } });
      }
      window.events = [];
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text; } } });
    }, snapshot);
    await page.addStyleTag({ content: bundle.css });
    await page.addScriptTag({ content: bundle.js });
    return page;
  }
  const widthCheck = async page => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  };
  const expected = buildResearchPrompts(snapshot, ['initialize', 'focus'], { locale: 'zh', inline: false }).files;
  const page = await open('/pack', 1150);
  const byButton = name => page.getByRole('button', { name, exact: true });
  const events = () => page.evaluate(() => window.events);
  const editor = page.getByLabel('编辑研究提示词');
  await page.getByRole('checkbox', { name: '初始化工作区' }).check();
  await page.getByRole('checkbox', { name: '聚焦关键问题' }).check();
  assert.equal((await events()).length, 2);
  assert.deepEqual((await events()).at(-1), expected);
  const edited = (await editor.inputValue()) + '\n本次补充 𝑥\n';
  await editor.fill(edited);
  await page.getByLabel('预览任务文件').selectOption('initialize');
  assert.equal(await editor.inputValue(), expected['prompts/initialize.md']);
  await page.getByLabel('预览任务文件').selectOption('focus');
  assert.equal(await editor.inputValue(), edited);
  await byButton('复制提示词').click();
  assert.equal(await page.evaluate(() => window.copied), edited);
  const [download] = await Promise.all([page.waitForEvent('download'), byButton('下载全文').click()]);
  assert.equal(download.suggestedFilename(), 'focus.md');
  assert.equal(await readFile(await download.path(), 'utf8'), edited);
  await page.getByLabel('每段字符上限').selectOption('500');
  await byButton('分段预览').click();
  await byButton('下一段').click();
  await byButton('复制第 2 段').click();
  const part = await page.getByLabel('分段提示词').inputValue();
  assert.equal(await page.evaluate(() => window.copied), part);
  assert.ok(part.startsWith('[2/') && Array.from(part).length <= 500);
  assert.equal((await events()).length, 3, 'preview, copying and switching parts never update package files');
  await byButton('编辑全文').click();
  await editor.fill(' ');
  assert.deepEqual((await events()).at(-1), { 'prompts/initialize.md': expected['prompts/initialize.md'] });
  assert.ok(await byButton('复制提示词').isDisabled());
  assert.match(await page.getByRole('alert').textContent(), /prompts\/focus.md.*填写提示词正文/);
  await editor.fill('\\\\office\\group\\PRIVATE.md');
  assert.ok(await byButton('下载全文').isDisabled());
  assert.deepEqual((await events()).at(-1), { 'prompts/initialize.md': expected['prompts/initialize.md'] });
  const formula = 'f:\\Omega \\to X，g:\\{0,1\\}\\to X';
  await editor.fill(formula);
  assert.equal(await page.getByRole('alert').count(), 0);
  assert.equal((await events()).at(-1)['prompts/focus.md'], formula);
  await byButton('复制提示词').click();
  assert.equal(await page.evaluate(() => window.copied), formula);
  await byButton('恢复原稿').click();
  assert.deepEqual((await events()).at(-1), expected);
  await page.getByLabel('预览任务文件').selectOption('initialize');
  assert.equal(await page.getByLabel('每段字符上限').inputValue(), '500');
  await page.getByLabel('每段字符上限').selectOption('4000');
  await editor.fill('𝑥'.repeat(4500));
  await byButton('分段预览').click();
  await byButton('下一段').click();
  await byButton('恢复原稿').click();
  assert.ok(await editor.isEditable(), 'reset from an extra part must go back to the editable full text');
  assert.equal(await editor.inputValue(), expected['prompts/initialize.md']);
  await page.evaluate(() => window.replaceStudy({ ...window.study, questionId: '' }));
  await page.getByText('请先选择源问题。').waitFor();
  assert.deepEqual((await events()).at(-1), {});
  await page.evaluate(() => window.replaceStudy({ ...window.study, questionId: 'next@1' }));
  assert.match(await editor.inputValue(), /PRIVATE_QUESTION[\s\S]+missing@2/);
  assert.doesNotMatch(await editor.inputValue(), /LOCAL_ONLY/);
  await page.getByRole('checkbox', { name: '初始化工作区' }).uncheck();
  await page.getByRole('checkbox', { name: '聚焦关键问题' }).uncheck();
  assert.deepEqual((await events()).at(-1), {});
  assert.equal(await editor.count(), 0);
  await page.evaluate(() => {
    const study = structuredClone(window.study);
    study.assets[0].data = { metadata: [{ location: '\\\\office\\group\\PRIVATE.md' }] };
    window.replaceStudy(study);
  });
  await page.getByRole('checkbox', { name: '聚焦关键问题' }).check();
  await page.locator('.rp-message').waitFor();
  assert.equal(await editor.count(), 0);
  assert.deepEqual((await events()).at(-1), {});
  assert.doesNotMatch(await page.locator('.rp-output').textContent(), /PRIVATE.md/);
  // Four million CJK characters plus the template exceed 12 MiB in UTF-8.
  await page.evaluate(() => {
    const study = structuredClone(window.study);
    study.assets[0].body = '数'.repeat(4 * 1024 * 1024);
    window.replaceStudy(study);
  });
  assert.match(await page.getByRole('alert').textContent(), /focus.md.*12 MiB.*单独下载/);
  assert.deepEqual((await events()).at(-1), {});
  assert.ok(await byButton('下载全文').isEnabled());
  await page.close();

  const pack = await open('/export', 1080);
  await pack.locator('.rx-prompts > summary').click();
  await pack.getByRole('checkbox', { name: '初始化工作区' }).check();
  await pack.getByRole('checkbox', { name: '聚焦关键问题' }).check();
  const premise = pack.getByRole('checkbox', { name: '约定' });
  await premise.uncheck();
  const packedPreview = pack.getByLabel('编辑研究提示词');
  assert.match(await packedPreview.inputValue(), /尚不能独立复核，缺少依赖 · h@1/);
  assert.doesNotMatch(await packedPreview.inputValue(), /前提 A/);
  await premise.check();
  assert.equal(await packedPreview.inputValue(), expected['prompts/focus.md']);
  await pack.setViewportSize({ width: 320, height: 720 });
  await packedPreview.fill('请参考 /Users/example/PRIVATE.md');
  await pack.getByLabel('预览任务文件').selectOption('initialize');
  const warning = pack.locator('.rp-prompts [role=alert]');
  assert.match(await warning.textContent(), /不会加入研究包.*prompts\/focus.md.*本机路径/);
  assert.doesNotMatch(await warning.textContent(), /PRIVATE.md|initialize.md/);
  await widthCheck(pack);
  const [partial] = await Promise.all([pack.waitForEvent('download'), pack.getByRole('button', { name: '下载研究包 ZIP' }).click()]);
  const partialFiles = unzipSync(await readFile(await partial.path()));
  assert.equal(partialFiles['prompts/focus.md'], undefined);
  assert.equal(new TextDecoder().decode(partialFiles['prompts/initialize.md']), expected['prompts/initialize.md']);
  await pack.getByLabel('预览任务文件').selectOption('focus');
  await pack.getByRole('button', { name: '恢复原稿' }).click();
  assert.equal(await warning.count(), 0);
  await widthCheck(pack);
  const [archive] = await Promise.all([pack.waitForEvent('download'), pack.getByRole('button', { name: '下载研究包 ZIP' }).click()]);
  const zip = await readFile(await archive.path());
  const contents = unzipSync(zip);
  for (const [path, text] of Object.entries(expected)) assert.equal(new TextDecoder().decode(contents[path]), text);
  for (const bytes of Object.values(contents)) assert.doesNotMatch(new TextDecoder().decode(bytes), /PRIVATE_QUESTION/);
  await pack.close();

  const app = await open('/prompts', 1170);
  await app.locator('#pw-field-title').fill('保存写作任务');
  await app.locator('#pw-field-title').blur();
  await app.keyboard.press('/');
  const search = app.getByRole('combobox', { name: '搜索任务、节点类型或章节' });
  await search.waitFor();
  assert.equal(await app.getByRole('listbox').getByRole('option').count(), 18);
  await search.fill('研究任务');
  assert.equal(await app.getByRole('listbox').getByRole('option').count(), 9);
  await search.press('ArrowDown');
  await search.press('Enter');
  await app.getByLabel('本机研究').selectOption('0');
  const preview = app.getByLabel('编辑研究提示词');
  assert.equal(await preview.inputValue(), expected['prompts/focus.md']);
  await app.getByLabel('材料形式').selectOption('inline');
  assert.match(await preview.inputValue(), /末尾条件/);
  assert.doesNotMatch(await preview.inputValue(), /PRIVATE_ATTACHMENT|note.txt/);
  await app.getByText(/本机附件，按需勾选/).click();
  const attachment = app.getByRole('checkbox', { name: /手稿附件/ });
  await attachment.check();
  assert.match(await preview.inputValue(), /PRIVATE_ATTACHMENT/);
  assert.ok(!(await preview.inputValue()).includes(btoa('LOCAL_BYTES')));
  await attachment.uncheck();
  assert.doesNotMatch(await preview.inputValue(), /PRIVATE_ATTACHMENT|note.txt/);
  await app.getByLabel('材料形式').selectOption('paths');
  await app.getByLabel('源问题').selectOption('');
  assert.equal(await preview.count(), 0);
  const upload = app.locator('input[type=file]');
  await upload.setInputFiles({ name: 'valid.zip', mimeType: 'application/zip', buffer: zip });
  assert.equal(await preview.inputValue(), expected['prompts/focus.md']);
  await app.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error('denied'); }; });
  await app.getByRole('button', { name: '复制提示词' }).click();
  await app.getByText('已选中文本，请手动复制。').waitFor();
  assert.ok(await preview.evaluate(el => document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length));
  for (const width of [320, 390, 768, 1280]) {
    await app.setViewportSize({ width, height: 790 });
    await widthCheck(app);
  }
  assert.doesNotMatch(await app.evaluate(() => JSON.stringify(sessionStorage) + JSON.stringify(localStorage) + location.href), /LOCAL_ONLY|PRIVATE_QUESTION/);
  const incomplete = structuredClone(snapshot);
  incomplete.assets[2].data = { schema: 'mcs-trace/1', budget: 25, queue: [],
    trace: [...Array.from({ length: 24 }, (_, index) => ({ index, label: 'step', summary: 'ok' })), null] };
  const withLog = await createResearchPackage(incomplete);
  await upload.setInputFiles({ name: 'log.zip', mimeType: 'application/zip', buffer: Buffer.from(await withLog.arrayBuffer()) });
  await app.getByRole('checkbox', { name: '从断点续研' }).check();
  assert.match(await preview.inputValue(), /data\/attempt@3.json[\s\S]*探索记录不完整[\s\S]*末尾条件/);
  await upload.setInputFiles({ name: 'bad.zip', mimeType: 'application/zip', buffer: Buffer.from('invalid') });
  await app.getByRole('alert').waitFor();
  assert.equal(await preview.count(), 0);
  await app.locator('.pw-search').click();
  await app.getByRole('option', { name: '按节点类型起草' }).click();
  assert.equal(await app.locator('#pw-field-title').inputValue(), '保存写作任务');
  await app.close();

  const en = await open('/en/prompts', 320);
  await en.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await en.getByRole('button', { name: 'Research tasks' }).click();
  await en.getByRole('option', { name: 'Resume from a checkpoint' }).click();
  await en.getByLabel('Local study').selectOption('0');
  assert.match(await en.getByLabel('Edit research prompt').inputValue(), /Resume from a checkpoint[\s\S]+末尾条件/);
  await en.getByLabel('Edit research prompt').fill('/home/example/PRIVATE.md');
  assert.match(await en.getByRole('alert').textContent(), /Excluded from the research package.*prompts\/resume.md.*local paths/);
  await widthCheck(en);
  await en.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
});
