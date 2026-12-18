/** 我的学习中的笔记库入口：本机标签、旧链接、Obsidian 阅读、创作台和响应式。 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';

const zhTabs = ['学习概览', '待回看', '批注', '我的笔记库', '高级设置'];
const enTabs = ['Overview', 'To review', 'Annotations', 'My note libraries', 'Advanced'];

async function assertTabs(page, expected, selected) {
  const tabs = page.locator('main [role="tab"]');
  await page.waitForFunction(() => document.querySelectorAll('main [role="tab"]').length === 5);
  await page.waitForFunction(index => document.querySelectorAll('main [role="tab"]')[index]?.getAttribute('aria-selected') === 'true', selected);
  assert.deepEqual((await tabs.allInnerTexts()).map(text => text.trim()), expected);
  assert.deepEqual(await tabs.evaluateAll(items => items.map(item => item.getAttribute('aria-selected'))),
    expected.map((_, index) => String(index === selected)));
}

function assertLibraryUrl(url, pathname, expectedParams = {}, hash = '') {
  const actual = new URL(url);
  assert.equal(actual.pathname, pathname);
  assert.equal(actual.searchParams.get('tab'), 'library');
  for (const [key, value] of Object.entries(expectedParams)) assert.equal(actual.searchParams.get(key), value, key);
  assert.equal(actual.hash, hash);
}

async function chooseVaultFolder(page, buttonName, root) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: buttonName, exact: true }).click(),
  ]);
  await chooser.setFiles(root);
}

async function previewAndImport(page) {
  const preview = page.locator('.library-import');
  await preview.getByRole('button', { name: '预览变更', exact: true }).click();
  await preview.locator('.library-diff').waitFor();
  await preview.getByRole('button', { name: '导入到当前浏览器', exact: true }).click();
  await preview.waitFor({ state: 'hidden' });
}

// 每个场景使用独立、非持久化的浏览器上下文和测试服务器临时目录。
async function exerciseNetworkTabRestore(browser, origin, directory) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const root = join(directory, 'NetworkTabVault');
  mkdirSync(root);
  const note = marker => `# 网络笔记 A\n\n[[A#Evidence|定位证据]]\n\n## Evidence\n\n${marker}\n`;
  writeFileSync(join(root, 'A.md'), note('网络历史版本正文'));
  writeFileSync(join(root, 'B.md'), '# 网络笔记 B\n\n另一篇笔记。\n');

  try {
    await page.goto(origin + '/profile?tab=library', { waitUntil: 'networkidle' });
    await page.evaluate(() => { window.showDirectoryPicker = undefined; });
    await chooseVaultFolder(page, '选择 Obsidian 库', root);
    await previewAndImport(page);
    await page.locator('.library-reader article').waitFor();
    await page.locator('button.library-note-button[title="A.md"]').click();
    const firstUrl = new URL(page.url());
    const vaultId = firstUrl.searchParams.get('vault');
    const noteId = firstUrl.searchParams.get('note');
    assert.ok(vaultId && noteId, 'r1 的笔记有独立的库和文件标识');

    // 改写源文件并真实重扫，确保之后选择的 r1 与当前 r2 的正文不同。
    writeFileSync(join(root, 'A.md'), note('网络当前版本正文'));
    await chooseVaultFolder(page, '重新扫描', root);
    await previewAndImport(page);
    await page.waitForFunction(() => document.querySelector('.library-reader .vault-document')?.textContent.includes('网络当前版本正文'));
    assert.match(await page.locator('.library-reader header').innerText(), /r2\b/);

    // 从包含数学节点和私人笔记节点的网络实际打开 A，留下真实返回快照。
    const noteKey = `note:browser:${encodeURIComponent(vaultId)}:${encodeURIComponent(noteId)}`;
    const mixedNodes = ['top:space', noteKey];
    await page.goto(origin + '/network?nodes=' + encodeURIComponent(mixedNodes.join(',')), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(count => document.querySelectorAll('.network-node').length === count, mixedNodes.length);
    await page.locator('.network-node[data-node-source="vault"] .network-dot').first().click({ force: true });
    const networkNoteLink = page.locator('a[href*="/profile?"][href*="from=network"]').first();
    await networkNoteLink.waitFor();
    await networkNoteLink.click();
    await page.waitForFunction(() => document.querySelector('.library-reader .vault-document')?.textContent.includes('网络当前版本正文'));
    assertLibraryUrl(page.url(), '/profile', { vault: vaultId, storage: 'browser', note: noteId, from: 'network' });
    const backLink = page.getByRole('link', { name: '回到网络视图', exact: true });
    const backHref = await backLink.getAttribute('href');
    assert.ok(backHref, '从网络进入后提供返回入口');

    // 用页面控件切换历史版本，再通过笔记内链接设置锚点。
    await page.getByLabel('历史版本', { exact: true }).selectOption('1');
    await page.waitForFunction(() => document.querySelector('.library-reader .vault-document')?.textContent.includes('网络历史版本正文'));
    await page.locator('.vault-document').getByRole('link', { name: '定位证据', exact: true }).click();
    await page.waitForURL(url => url.hash === '#evidence');
    const expected = { vault: vaultId, storage: 'browser', note: noteId, revision: '1', from: 'network' };
    assertLibraryUrl(page.url(), '/profile', expected, '#evidence');

    await page.getByRole('tab', { name: '批注', exact: true }).click();
    await page.waitForURL(url => url.searchParams.get('tab') === 'notes');
    const notesUrl = new URL(page.url());
    assert.equal(notesUrl.pathname, '/profile');
    for (const key of ['vault', 'storage', 'note', 'revision', 'from']) {
      assert.equal(notesUrl.searchParams.has(key), false, `批注 URL 不应保留 ${key}`);
    }
    assert.equal(notesUrl.hash, '', '批注 URL 不应保留笔记锚点');
    await assertTabs(page, zhTabs, 2);

    await page.getByRole('tab', { name: '我的笔记库', exact: true }).click();
    await page.waitForURL(url => url.searchParams.get('tab') === 'library' && url.hash === '#evidence');
    await page.waitForFunction(() => document.querySelector('.library-reader .vault-document')?.textContent.includes('网络历史版本正文'));
    await assertTabs(page, zhTabs, 3);
    assertLibraryUrl(page.url(), '/profile', expected, '#evidence');
    assert.equal(await page.getByLabel('历史版本', { exact: true }).inputValue(), '1');
    assert.match(await page.locator('.library-reader header').innerText(), /r1\b/);
    assert.equal(await page.locator('button.library-note-button[title="A.md"]').getAttribute('aria-pressed'), 'true');
    assert.ok(await page.locator('.library-reader #evidence').isVisible());
    assert.equal(await backLink.getAttribute('href'), backHref);

    await backLink.click();
    await page.waitForFunction(count => document.querySelectorAll('.network-node').length === count, mixedNodes.length);
    assert.equal(new URL(page.url()).pathname, '/network');
    assert.deepEqual(new Set(await page.locator('.network-node').evaluateAll(nodes => nodes.map(node => node.dataset.node))), new Set(mixedNodes));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function exerciseMissingHistoricalNote(browser, origin, directory) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const root = join(directory, 'MissingRevisionVault');
  mkdirSync(root);
  writeFileSync(join(root, 'A.md'), '# 历史 A\n\n历史 A 的独有正文。\n');
  writeFileSync(join(root, 'B.md'), '# 历史 B\n\n历史 B 的独有正文。\n');

  try {
    await page.goto(origin + '/profile?tab=library', { waitUntil: 'networkidle' });
    await page.evaluate(() => { window.showDirectoryPicker = undefined; });
    await chooseVaultFolder(page, '选择 Obsidian 库', root);
    await previewAndImport(page);
    await page.locator('.library-reader article').waitFor();
    const vaultId = new URL(page.url()).searchParams.get('vault');
    assert.ok(vaultId);
    assert.match(await page.locator('.library-reader header').innerText(), /r1\b/);
    assert.deepEqual(new Set(await page.locator('button.library-note-button').evaluateAll(items => items.map(item => item.title))), new Set(['A.md', 'B.md']));

    writeFileSync(join(root, 'C.md'), '# 新增 C\n\n仅在当前版本出现的 C 正文。\n');
    await chooseVaultFolder(page, '重新扫描', root);
    await page.locator('.library-import').getByRole('button', { name: '预览变更', exact: true }).click();
    await page.locator('.library-diff').waitFor();
    assert.match(await page.locator('.library-diff').innerText(), /变更预览:\s*\+1/);
    await page.locator('.library-import').getByRole('button', { name: '导入到当前浏览器', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.library-reader header')?.textContent.includes('r2'));
    await page.locator('button.library-note-button[title="C.md"]').click();
    await page.waitForFunction(() => document.querySelector('.library-reader .vault-document')?.textContent.includes('仅在当前版本出现的 C 正文'));
    const noteId = new URL(page.url()).searchParams.get('note');
    assert.ok(noteId);
    assertLibraryUrl(page.url(), '/profile', { vault: vaultId, storage: 'browser', note: noteId });

    await page.getByLabel('历史版本', { exact: true }).selectOption('1');
    const reader = page.locator('.library-reader');
    await reader.getByText('此版本中没有这篇笔记', { exact: false }).waitFor();
    assertLibraryUrl(page.url(), '/profile', { vault: vaultId, storage: 'browser', note: noteId, revision: '1' });
    assert.equal(await page.getByLabel('历史版本', { exact: true }).inputValue(), '1');
    assert.match(await reader.locator('header').innerText(), /r1\b/);
    assert.deepEqual(new Set(await page.locator('button.library-note-button').evaluateAll(items => items.map(item => item.title))), new Set(['A.md', 'B.md']));
    assert.equal(await reader.locator('article:visible').count(), 0, '不得退回显示 A 或 B');
    assert.doesNotMatch(await reader.innerText(), /历史 A 的独有正文|历史 B 的独有正文|仅在当前版本出现的 C 正文/);
    assert.equal(await reader.getByRole('button', { name: /复制[为成]创作稿/ }).count(), 0);

    await page.getByLabel('历史版本', { exact: true }).selectOption('');
    await page.waitForFunction(() => document.querySelector('.library-reader .vault-document')?.textContent.includes('仅在当前版本出现的 C 正文'));
    assertLibraryUrl(page.url(), '/profile', { vault: vaultId, storage: 'browser', note: noteId });
    assert.equal(new URL(page.url()).searchParams.has('revision'), false);
    assert.equal(await page.getByLabel('历史版本', { exact: true }).inputValue(), '');
    assert.match(await reader.locator('header').innerText(), /r2\b/);
    assert.equal(await reader.getByText('此版本中没有这篇笔记', { exact: false }).count(), 0);
    assert.ok(await reader.getByRole('button', { name: /复制[为成]创作稿/ }).isVisible());
    assert.equal(await page.locator('button.library-note-button[title="C.md"]').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

const server = await startTestServer({ lean: { enabled: false } });
let browser;
try {
  const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
  browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  // 本机默认仍是概览，标签次序与批注旧深链共同保留。
  await page.goto(server.origin + '/profile', { waitUntil: 'networkidle' });
  await assertTabs(page, zhTabs, 0);
  await page.getByRole('tab', { name: '批注', exact: true }).click();
  await page.waitForURL(url => url.pathname === '/profile' && url.searchParams.get('tab') === 'notes');
  assert.equal(new URL(page.url()).searchParams.get('tab'), 'notes');
  await assertTabs(page, zhTabs, 2);
  assert.equal(await page.locator('.auth-gate').count(), 0, '本机不要求登录');
  await page.getByRole('tab', { name: '我的笔记库', exact: true }).click();
  await page.locator('.library-workspace').waitFor();
  assertLibraryUrl(page.url(), '/profile');
  assert.equal(await page.getByRole('heading', { name: '我的学习', level: 1, exact: true }).count(), 1);
  assert.equal(await page.getByRole('heading', { name: '我的笔记库', level: 2, exact: true }).count(), 1);
  assert.equal(await page.getByRole('heading', { name: '当前浏览器', level: 2, exact: true }).count(), 1);
  await assertTabs(page, zhTabs, 3);

  // 两篇真实 Obsidian 笔记：选库、打开笔记和笔记间链接都应留在笔记库标签。
  const root = join(server.dir, 'EntryVault');
  mkdirSync(root);
  writeFileSync(join(root, 'A.md'), '# A\n\n第一篇正文。\n\n[[B#Proof]]\n');
  writeFileSync(join(root, 'B.md'), '# B\n\n## Proof\n\n第二篇正文。\n');
  const writes = [];
  page.on('request', request => {
    if (/\/api\/v2\/me\/vaults/.test(request.url()) && ['POST', 'PUT'].includes(request.method())) writes.push(request.url());
  });
  await page.evaluate(() => { window.showDirectoryPicker = undefined; });
  await page.locator('input[webkitdirectory]').setInputFiles(root);
  await page.getByRole('button', { name: '预览变更', exact: true }).click();
  await page.getByRole('button', { name: '导入到当前浏览器', exact: true }).click();
  await page.locator('.library-reader article').waitFor();
  await page.locator('button.library-note-button').filter({ hasText: 'A.md' }).click();
  const vaultId = new URL(page.url()).searchParams.get('vault');
  assert.ok(vaultId);
  const vault = await page.evaluate(async id => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('mcs-private-vaults-v1');
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const request = db.transaction('vaults').objectStore('vaults').get(id);
        request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  }, vaultId);
  const sourceId = vault.files.find(file => file.path === 'A.md')?.id;
  const noteId = vault.files.find(file => file.path === 'B.md')?.id;
  assert.ok(sourceId && noteId && sourceId !== noteId);

  // 真实 href 也必须能独立工作：普通点击和 Ctrl/Cmd 在新标签打开各检查一次。
  for (const prefix of ['', '/en']) {
    const sourceParams = new URLSearchParams({ tab: 'library', vault: vaultId, storage: 'browser', note: sourceId, revision: '1', extra: '链接上下文' });
    await page.goto(`${server.origin}${prefix}/profile?${sourceParams}`, { waitUntil: 'networkidle' });
    const link = page.locator('.vault-document').getByRole('link', { name: /B/ });
    const nativeHref = await link.getAttribute('href');
    assert.ok(nativeHref.startsWith(`${prefix}/profile?tab=library`), nativeHref);
    const expected = { vault: vaultId, storage: 'browser', note: noteId, revision: '1', extra: '链接上下文' };
    assertLibraryUrl(new URL(nativeHref, server.origin).href, `${prefix}/profile`, expected, '#proof');
    const [newTab] = await Promise.all([
      context.waitForEvent('page'),
      link.click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] }),
    ]);
    await newTab.locator('.library-reader article').waitFor();
    await newTab.waitForFunction(() => document.querySelector('.library-reader article')?.textContent.includes('第二篇正文'));
    assertLibraryUrl(newTab.url(), `${prefix}/profile`, expected, '#proof');
    assert.equal(new URL(page.url()).searchParams.get('note'), sourceId, '修饰键点击不改变原标签页');
    await newTab.close();
    await link.click();
    await page.waitForFunction(() => document.querySelector('.library-reader article')?.textContent.includes('第二篇正文'));
    assertLibraryUrl(page.url(), `${prefix}/profile`, expected, '#proof');
  }
  assert.deepEqual(writes, [], '导入和阅读不会上传笔记');
  console.log('✓ 中英笔记内链原生 href、普通点击与 Ctrl/Cmd 新标签');

  // 原地址可能来自书签、分享或网络视图；各语种要保留定位参数、额外参数和锚点。
  const parameters = { vault: vaultId, note: noteId, storage: 'browser', revision: '1', from: 'network', extra: '带空格 & 符号' };
  const query = new URLSearchParams({ ...parameters, tab: 'review' }).toString();
  for (const [prefix, pathname] of [['', '/profile'], ['/en', '/en/profile'], ['/zh', '/profile']]) {
    await page.goto(`${server.origin}${prefix}/library?${query}#proof`, { waitUntil: 'networkidle' });
    await page.locator('.library-reader article').waitFor();
    assertLibraryUrl(page.url(), pathname, parameters, '#proof');
    assert.match(await page.locator('.library-reader article').innerText(), /第二篇正文/);
    await assertTabs(page, prefix === '/en' ? enTabs : zhTabs, 3);
  }
  for (const [prefix, pathname] of [['', '/profile'], ['/en', '/en/profile'], ['/zh', '/profile']]) {
    await page.goto(`${server.origin}${prefix}/library`, { waitUntil: 'networkidle' });
    await page.locator('.library-workspace').waitFor();
    assertLibraryUrl(page.url(), pathname);
  }
  console.log('✓ 本机标签、Obsidian 阅读与中英旧链接参数和锚点');

  // /library/write 是创作台，不应被库首页的兼容重定向截走。
  await page.goto(server.origin + '/profile?tab=library', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: '新建笔记', exact: true }).click();
  assert.equal(new URL(page.url()).pathname, '/library/write/new');
  await page.getByLabel('笔记标题', { exact: true }).fill('入口回归草稿');
  await page.getByRole('button', { name: '开始创作', exact: true }).click();
  await page.waitForURL(/\/library\/write\/[a-f0-9-]+$/);
  const draftId = new URL(page.url()).pathname.split('/').at(-1);
  await page.locator('.writing-header').waitFor();
  for (const [prefix, pathname] of [['/en', `/en/library/write/${draftId}`], ['/zh', `/library/write/${draftId}`]]) {
    await page.goto(`${server.origin}${prefix}/library/write/${draftId}`, { waitUntil: 'networkidle' });
    await page.locator('.writing-header').waitFor();
    assert.equal(new URL(page.url()).pathname, pathname);
    assert.match(await page.locator('.writing-header').innerText(), /入口回归草稿/);
  }
  console.log('✓ 创作台的新建与已有草稿路径保持不变');

  // 手机宽度下，两个语种都能切换到笔记库并实际阅读，不横向溢出。
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [prefix, tabs] of [['', zhTabs], ['/en', enTabs]]) {
    await page.goto(`${server.origin}${prefix}/profile?tab=review`, { waitUntil: 'networkidle' });
    await assertTabs(page, tabs, 1);
    await page.locator('.sidebar-menu-button').click();
    const primary = page.locator('#sidebar-drawer[open] .nav-primary');
    await primary.waitFor();
    assert.deepEqual((await primary.locator('.nav-label').allInnerTexts()).map(text => text.trim()),
      prefix ? ['Start learning', 'MCS', 'Learning route', 'My learning'] : ['开始学习', 'MCS', '学习路线', '我的学习']);
    assert.deepEqual(await primary.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
      ['/start', '/mcs', '/plan', '/profile'].map(path => prefix + path));
    await page.keyboard.press('Escape');
    await page.locator('#sidebar-drawer').waitFor({ state: 'hidden' });
    await page.getByRole('tab', { name: tabs[3], exact: true }).click();
    await page.locator('.library-workspace').waitFor();
    await assertTabs(page, tabs, 3);
    await page.locator('.library-index').getByRole('button', { name: /EntryVault/ }).click();
    await page.locator('.library-reader article').waitFor();
    assertLibraryUrl(page.url(), `${prefix}/profile`, { vault: vaultId, storage: 'browser' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${prefix || 'zh'} 窄屏不横向溢出`);
  }
  assert.deepEqual(errors, []);
  console.log('✓ 中英窄屏切换并阅读本机笔记库');

  // 两条场景各自隔离；一条失败时仍运行另一条并报告两者结果。
  const scenarioErrors = [];
  for (const [name, scenario] of [
    ['混合网络来路与历史锚点跨标签恢复', exerciseNetworkTabRestore],
    ['新增笔记切换旧版本时不误读其他笔记', exerciseMissingHistoricalNote],
  ]) {
    try { await scenario(browser, server.origin, server.dir); console.log(`✓ ${name}`); }
    catch (error) { console.error(`✗ ${name}`, error); scenarioErrors.push(error); }
  }
  if (scenarioErrors.length) throw new AggregateError(scenarioErrors, '笔记库浏览器回归失败');
} finally {
  await browser?.close();
  await server.cleanup();
}
