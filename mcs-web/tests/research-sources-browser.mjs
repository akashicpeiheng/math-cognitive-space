import assert from 'node:assert/strict';
import test from 'node:test';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';

const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
const workerPath = /^\/assets\/source-request\.worker-[\w-]{8,}\.js$/;
const crossref = 'https://api.crossref.org/works';
const datacite = 'https://api.datacite.org/dois';
const modelUrl = port => 'http://127.0.0.1:' + port + '/v1/chat/completions';
const secret = 'UNSUBMITTED_MARK_38B2';
const doi = '10.1234/research-fixture';
let host, browser;

test.before(async () => {
  host = await startTestServer();
  // The helper defaults to dev. The real server consults this flag on each
  // response. Do not replace the page, worker script, or any CSP header.
  host.config.dev = false;
  browser = await chromium.launch({
    executablePath: CHROME_PATH ?? undefined, headless: true,
    // A second barrier if a request ever escapes interception, including
    // loopback ports other than the test server's ephemeral port.
    args: ['--proxy-server=http://127.0.0.1:1', '--proxy-bypass-list=<-loopback>;' + host.origin],
  });
});
test.after(async () => {
  try { await browser?.close(); } finally { await host?.cleanup(); }
});

function destinations(policy) {
  const directive = policy?.split(';').map(s => s.trim()).find(s => s.startsWith('connect-src '));
  assert.ok(directive, 'Missing connect-src in ' + policy);
  return directive.split(/\s+/).slice(1).sort();
}

async function visit(t, width = 1360) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width, height: 940 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [], workers = [], outbound = [], traffic = [], pending = [];
  const cors = { 'access-control-allow-origin': host.origin, 'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS' };
  const expect = (method, url, json, status = 200) => pending.push({ method, url, json, status });
  page.on('pageerror', error => errors.push(error.message));
  context.on('response', response => {
    const url = new URL(response.url());
    if (url.origin === host.origin && workerPath.test(url.pathname)) {
      workers.push({ url: url.pathname, status: response.status(), policy: response.headers()['content-security-policy'] });
    }
  });
  await context.route('**/*', async route => {
    const req = route.request(), url = req.url(), method = req.method();
    const body = req.postData() || '';
    traffic.push({ url, body });
    if (new URL(url).origin === host.origin) return route.continue();
    const expected = pending[0];
    if (method === 'OPTIONS' && expected?.url === url) return route.fulfill({ status: 204, headers: cors });
    outbound.push({ method, url, body, headers: await req.allHeaders() });
    if (!expected || expected.method !== method || expected.url !== url) {
      errors.push('Unapproved request: ' + method + ' ' + url);
      return route.abort('blockedbyclient');
    }
    pending.shift();
    return route.fulfill({ status: expected.status, headers: cors, json: await expected.json });
  });
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(pending, [], 'Expected request did not arrive');
    assert.doesNotMatch(JSON.stringify(traffic), new RegExp(secret));
    assert.equal(workers.length, outbound.length, 'Expected one fresh script per source request');
    for (const w of workers) {
      assert.equal(w.status, 200);
      assert.match(w.policy, /default-src 'none'/);
      assert.deepEqual(destinations(w.policy), [crossref, datacite, modelUrl(1234), modelUrl(8080)].sort());
    }
    for (const req of outbound) {
      for (const name of ['cookie', 'authorization', 'referer']) assert.equal(req.headers[name], undefined);
      if (req.method === 'GET') assert.equal(req.body, '');
    }
  });
  const by = id => page.getByTestId(id);
  const root = page.locator('.rr-sources');
  const button = name => root.getByRole('button', { name, exact: true });
  const field = name => root.getByLabel(name, { exact: true });
  const saved = () => page.locator('.rr-status[data-save=saved]').waitFor();
  const open = async () => {
    await by('research-sources').click();
    await root.locator('.rs-counts').waitFor();
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    await page.locator('.rr-dialog').waitFor({ state: 'detached' });
  };
  async function submit(text) {
    const draft = by('research-draft');
    await draft.fill(secret + '\n' + text);
    await draft.press('ArrowRight');
    for (const _ of text) await draft.press('Shift+ArrowLeft');
    await by('selection-info').filter({ hasText: '已选 ' + text.length + ' · ' }).waitFor();
    await by('research-budget').fill('3');
    await by('run-input').click();
    await by('research-status').filter({ hasText: /已用完|检查完/ }).waitFor();
    await saved();
  }
  async function create(kind, title) {
    await by('new-study').click();
    await page.locator('[data-template=' + kind + ']').click();
    await by('project-title').fill(title);
    await by('create-project').click();
    await page.locator('.rr-dialog').waitFor({ state: 'detached' });
    await by('current-study').filter({ hasText: title }).waitFor();
    await saved();
  }
  const noWorker = () => { assert.equal(workers.length, 0); assert.deepEqual(outbound, []); };
  const response = await page.goto(host.origin + '/lab', { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200);
  assert.deepEqual(destinations(response.headers()['content-security-policy']), ["'self'"]);
  await saved();
  return { page, context, by, root, button, field, open, close, submit, create, saved, expect, outbound, noWorker, traffic };
}

// Only inspect the fresh test profile. Seed all source material through /lab.
function records(page, table, name = 'mcs-personal-research') {
  return page.evaluate(([database, store]) => new Promise((resolve, reject) => {
    const open = indexedDB.open(database);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const rows = db.transaction(store).objectStore(store).getAll();
      rows.onsuccess = () => resolve(rows.result);
      rows.onerror = () => reject(rows.error);
      db.close();
    };
  }), [name, table]);
}

test('真实 CSP 下，拟词、取消及修改不发送，重新确认才按所示目标和参数取回题录', async t => {
  const { page, root, button, field, open, submit, saved, expect, outbound, noWorker } = await visit(t);
  const title = '商映射何时可逆？';
  await submit(title);
  await open();
  await button('公开题录').click();
  const terms = field('将发送的完整检索词');
  await button('用目标题名拟词').click();
  assert.equal(await terms.inputValue(), title);
  noWorker();
  await terms.fill('private-before-cancel');
  await button('预览完整请求').click();
  assert.match(await root.locator('code').innerText(), /api\.crossref\.org/);
  await button('取消发送').click();
  await button('预览完整请求').click();
  await terms.fill('second-uncleared-word');
  assert.equal(await button('确认并发送一次').count(), 0);
  await button('预览完整请求').click();
  await root.getByLabel('接收服务').selectOption('DataCite');
  assert.equal(await button('确认并发送一次').count(), 0);
  const phrase = 'Q + R &rows=199 #商映射';
  await terms.fill(phrase);
  await button('预览完整请求').click();
  const url = datacite + '?' + new URLSearchParams([['query', phrase], ['page[size]', '20']]);
  assert.equal(await root.locator('code').innerText(), 'GET ' + url);
  noWorker();
  expect('GET', url, { meta: { total: 7 }, data: [{ attributes: {
    doi, titles: [{ title: 'Quotient criteria' }], version: 'v1', publicationYear: 1997, updated: '2010-06-01',
  } }] });
  await button('确认并发送一次').click();
  await root.locator('h3').filter({ hasText: 'Quotient criteria' }).waitFor();
  assert.equal(outbound.length, 1);
  assert.match(await root.locator('.rs-paper').innerText(), /1997.*2010-06-01/);
  await button('仅加入题录线索').click();
  await root.getByRole('status').filter({ hasText: 'NOT-CLAIMED' }).waitFor();
  await saved();

  await button('公开题录').click();
  await terms.fill('private-never-in-index');
  await button('更新公开索引').click();
  await root.getByLabel('Crossref 公开主题').selectOption('geometry');
  await button('预览完整请求').click();
  const indexUrl = crossref + '?query.bibliographic=geometry&sort=updated&order=desc&rows=50';
  assert.equal(await root.locator('code').innerText(), 'GET ' + indexUrl);
  expect('GET', indexUrl, { message: { 'total-results': 300, items: [
    { DOI: doi.toUpperCase(), title: ['New criteria'], version: 'v2',
      published: { 'date-parts': [[2020]] }, deposited: { 'date-time': '2025-02-02' } },
  ] } });
  await button('确认并发送一次').click();
  await root.locator('h3').filter({ hasText: 'New criteria' }).waitFor();
  assert.match(await root.locator('.rs-paper').innerText(), /需重核条件和结论/);
  assert.deepEqual(outbound.map(r => r.url), [url, indexUrl]);
  const receipts = await records(page, 'receipts', 'mcs-research-sources');
  assert.deepEqual(receipts.map(r => r.url), [url, indexUrl]);
  assert.doesNotMatch(JSON.stringify(receipts), /private-|uncleared/);
  const papers = await records(page, 'papers', 'mcs-research-sources');
  assert.deepEqual(papers.map(p => p.version).sort(), ['v1', 'v2']);
  const [{ snapshot }] = await records(page, 'index');
  const lead = snapshot.assets.find(a => a.kind === 'literature');
  assert.equal(lead.evidence, 'NOT-CLAIMED');
  assert.equal(lead.data.record.key, papers.find(p => p.version === 'v1').key);
  assert.equal(lead.data.review, null);
  assert.deepEqual(lead.refs, [snapshot.questionId]);
});
test('真实提交两项研究，模型只收到已提交的选段。不可用时无回退，成功后只能回接候选', async t => {
  const { page, root, button, field, open, close, saved, submit, create, expect, outbound, noWorker, traffic } = await visit(t);
  const shared = '商映射的取商判据';
  const geo = shared + ' 几何中保持等价类 GeoOnly91';
  const algebra = shared + ' 代数中的代表元是否无关';
  await create('gradient', '几何研究');
  await submit(geo);
  await create('quotient', '代数研究');
  await submit(algebra);
  const snapshots = (await records(page, 'index')).map(row => row.snapshot);
  const geometry = snapshots.find(s => s.title === '几何研究');
  const current = snapshots.find(s => s.title === '代数研究');
  assert.ok(geometry && current);
  assert.ok(geometry.assets.some(a => a.body.includes(geo)));
  assert.ok(current.assets.some(a => a.body.includes(algebra)));
  assert.doesNotMatch(JSON.stringify(snapshots), new RegExp(secret));
  const notebooks = await records(page, 'notebooks');
  assert.equal(notebooks.filter(row => row.draft.includes(secret)).length, 2);

  await open();
  await button('跨研究检索与本机 AI').click();
  const enable = root.getByRole('checkbox', { name: '启用本机 AI 并自动检索' });
  assert.equal(await enable.isChecked(), false);
  const terms = field('本机检索词，可留空用当前问题');
  await terms.fill('GeoOnly91');
  await button('检索已提交材料').click();
  const matches = root.locator('.rs-panel details');
  await matches.filter({ hasText: geo }).first().waitFor();
  assert.doesNotMatch(await root.textContent(), new RegExp(secret));
  await terms.fill('');
  await enable.check();
  // The automatically retrieved passages include the other study even
  // though the explicit local search field is now empty.
  await matches.first().waitFor();
  const visible = await matches.locator('.rs-text').allTextContents();
  assert.ok(visible[0].includes(algebra));
  assert.ok(visible.some(text => text.includes(geo)), (await matches.locator('summary').allTextContents()).join('\n'));
  assert.doesNotMatch(visible.join(''), new RegExp(secret));
  const model = field('本机已加载的模型 ID');
  await model.fill('isolated-model');
  noWorker();
  const generate = button('用这些选段生成建议');
  expect('POST', modelUrl(1234), { error: 'offline' }, 503);
  await generate.click();
  await root.getByRole('alert').filter({ hasText: '没有改用远程服务' }).waitFor();
  assert.equal(outbound.length, 1);
  assert.equal(await button('将候选和输入选段加入研究').count(), 0);
  await root.getByLabel('本机接收端').selectOption('8080');
  const claim = 'MockClaim-942 claimed PROOF';
  expect('POST', modelUrl(8080), { model: 'local-version-9', choices: [{ message: {
    content: claim, tool_calls: [{ name: 'do_not_follow' }],
  } }] });
  await generate.click();
  const attach = button('将候选和输入选段加入研究');
  await attach.waitFor();
  assert.deepEqual(outbound.map(r => r.url), [modelUrl(1234), modelUrl(8080)]);
  const payload = JSON.parse(outbound[1].body);
  assert.deepEqual(JSON.parse(outbound[0].body), payload);
  assert.equal(payload.model, 'isolated-model');
  assert.deepEqual(payload.messages.map(m => m.role), ['system','user']);
  const passages = JSON.parse(payload.messages[1].content);
  assert.deepEqual(passages.map(p => p.text), visible);
  assert.ok(passages.some(p => p.projectId === geometry.projectId && p.text.includes(geo)));
  assert.equal(passages[0].key, current.questionId);
  for (const p of passages) {
    const snapshot = snapshots.find(s => s.projectId === p.projectId);
    assert.equal(snapshot.revision, p.revision);
    const asset = snapshot.assets.find(a => a.id + '@' + a.version === p.key);
    assert.ok(asset && asset.kind !== 'file' && !asset.file);
    assert.equal(asset.evidence, p.evidence);
    assert.equal(asset.body.slice(p.start, p.end), p.text);
    assert.deepEqual(Object.keys(p).sort(), ['end','evidence','key','kind','line','projectId','revision','start','text','title']);
  }
  await attach.click();
  await root.getByRole('status').filter({ hasText: 'NOT-CLAIMED' }).waitFor();
  await saved();
  const after = (await records(page, 'index')).find(row => row.id === current.projectId).snapshot;
  const suggestion = after.assets.find(a => a.body.includes(claim));
  assert.equal(suggestion.kind, 'attempt');
  assert.equal(suggestion.evidence, 'NOT-CLAIMED');
  assert.equal(suggestion.data.verified, false);
  assert.deepEqual(suggestion.data.excerpts, passages);
  assert.equal(suggestion.data.returnedModel, 'local-version-9');
  await close();
  await open();
  await button('跨研究检索与本机 AI').click();
  assert.equal(await enable.isChecked(), false);
  assert.equal(outbound.length, 2);
  for (const r of traffic.filter(r => new URL(r.url).origin === host.origin)) {
    assert.doesNotMatch(r.url + r.body, /GeoOnly91|商映射的取商判据|isolated-model|MockClaim-942/);
  }
});
test('断网导入同一论文两版，原文选段和人工引用可追溯，旧文开放与新版特例分别保留', async t => {
  const { page, context, root, button, field, open, close, submit, saved, noWorker, traffic } = await visit(t);
  await submit('商映射能否下降到任意等价关系？');
  await open();
  await context.setOffline(true);
  const count = traffic.length;
  const versions = [
    { version: 'v1', year: '1993', statement: 'open', relation: 'same', text: '问题7：下降判据在一般情形尚未解决。',
      condition: '原文与目标同为任意等价关系', remaining: '当时一般情形未决，今天的状态另查' },
    { version: 'v2', year: '2012', statement: 'proved', relation: 'special', text: '定理9：下降判据在有限情形成立。',
      condition: '原文限于有限集合', remaining: '无限集合不在适用范围内' },
  ];
  for (const paper of versions) {
    await button('导入文献').click();
    await field('文献标识 *').fill('https://doi.org/' + doi);
    await field('原文版本 *').fill(paper.version);
    await field('题名 *').fill('研究通信 ' + paper.year);
    await field('发表日期或年份').fill(paper.year);
    const content = ['LOCAL_ORIGINAL_ONLY', '引言'.repeat(220), paper.text, '附录'.repeat(220), 'LOCAL_ORIGINAL_ONLY'].join('\r\n');
    await root.locator('input[type=file]').setInputFiles({
      name: 'private-name.md', mimeType: 'text/markdown', buffer: Buffer.from(content),
    });
    await button('存入个人文献库').click();
    await root.locator('h3').filter({ hasText: paper.year }).waitFor();
    await field('在本机查题名、标识、作者或原文').fill(paper.text);
    await button('将命中段填入核对表').click();
    const quote = await root.getByLabel(/原文关键选段/).inputValue();
    const locator = await field('原文位置 *').inputValue();
    const offsets = /UTF-16 \[(\d+),(\d+)\)/.exec(locator);
    assert.ok(offsets);
    assert.equal(content.replaceAll('\r\n','\n').slice(+offsets[1], +offsets[2]), quote);
    assert.ok(quote.includes(paper.text));
    assert.ok(!quote.includes('LOCAL_ORIGINAL_ONLY'));
    if (paper.version === 'v2') {
      assert.match(await root.locator('.rs-paper').innerText(), /需重核条件和结论/);
      await root.locator('summary').filter({ hasText: '已有记录' }).first().click();
      assert.match(await root.locator('.rs-paper').innerText(), /当时列为开放问题/);
    }
    await field('核对日期 *').fill('2025-02-01');
    await root.getByLabel('该版原文所述').selectOption(paper.statement);
    await root.getByLabel('与目标命题的关系').selectOption(paper.relation);
    await field('背景对照 *').fill('集合与等价关系');
    await field('条件对照 *').fill(paper.condition);
    await field('量词对照 *').fill(paper.version === 'v1' ? '所有集合' : '所有有限集合');
    await field('结论对照 *').fill('下降判据');
    const checked = root.getByRole('checkbox', { name: /我已对照该版原文/ });
    const cite = root.getByRole('button', { name: /将核对记录和选段加入研究/ });
    await checked.check();
    assert.equal(await cite.isDisabled(), true);
    await field('目标尚未覆盖的部分 *').fill(paper.remaining);
    assert.equal(await checked.isChecked(), false);
    await checked.check();
    await cite.click();
    await root.getByRole('status').filter({ hasText: 'REF' }).waitFor();
    await saved();
  }
  await field('在本机查题名、标识、作者或原文').fill('absentword392');
  await root.getByText(/所查范围内没有匹配/).waitFor();
  await button('记录本次检索范围和结果').click();
  await root.getByRole('status').filter({ hasText: 'NOT-CLAIMED' }).waitFor();
  await saved();
  assert.equal(traffic.length, count);
  noWorker();
  const [{ snapshot }] = await records(page, 'index');
  const citations = snapshot.assets.filter(a => a.data?.schema === 'mcs-citation/1');
  assert.equal(citations.length, 2);
  for (const paper of versions) {
    const asset = citations.find(a => a.data.record.version === paper.version);
    assert.equal(asset.evidence, 'REF');
    assert.deepEqual(asset.refs, [snapshot.questionId]);
    assert.equal(asset.data.record.id, doi);
    assert.equal(asset.data.record.published, paper.year);
    assert.equal(asset.data.review.checked, '2025-02-01');
    for (const field of ['statement', 'relation', 'remaining'])
      assert.equal(asset.data.review[field], paper[field]);
    assert.equal(asset.data.review.conditions, paper.condition);
    assert.ok(asset.data.review.quote.includes(paper.text));
  }
  assert.doesNotMatch(JSON.stringify(snapshot), /LOCAL_ORIGINAL_ONLY|private-name\.md/);
  const search = snapshot.assets.find(a => a.data?.schema === 'mcs-library-search/1');
  assert.equal(search.evidence, 'NOT-CLAIMED');
  assert.deepEqual(search.data.matches, []);
  assert.deepEqual(search.data.versions.sort(), citations.map(a => a.data.record.key).sort());
  await close();
  await context.setOffline(false);
  await page.reload({ waitUntil: 'networkidle' });
  await saved();
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  await field('在本机查题名、标识、作者或原文').fill('下降判据');
  await root.locator('.rs-paper h3').waitFor();
  assert.equal(await root.locator('.rs-split .rs-scroll .rs-item').count(), 2);
  assert.equal(await root.locator('summary').filter({ hasText: '已有记录' }).count(), 2);
  assert.ok(await root.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Source panel overflow at 390px');
  noWorker();
});
test('确认后停止接收会终止 Worker，迟到结果和服务故障不写入库，空结果保留范围', async t => {
  const { page, context, root, button, field, open, expect, outbound } = await visit(t);
  await open();
  await button('公开题录').click();
  const query = field('将发送的完整检索词');
  const urlFor = terms => crossref + '?query.bibliographic=' + terms + '&rows=20';
  const preview = async terms => {
    await query.fill(terms);
    await button('预览完整请求').click();
    assert.equal(await root.locator('code').innerText(), 'GET ' + urlFor(terms));
  };
  const send = () => button('确认并发送一次').click();
  await preview('slow');
  const late = Promise.withResolvers();
  expect('GET', urlFor('slow'), late.promise);
  try {
    const [worker] = await Promise.all([
      page.waitForEvent('worker', w => workerPath.test(new URL(w.url()).pathname)),
      context.waitForEvent('request', r => r.url() === urlFor('slow')),
      send(),
    ]);
    const closed = worker.waitForEvent('close', { timeout: 5000 });
    await button('停止接收').click();
    await closed;
    assert.equal(await button('确认并发送一次').count(), 0);
  } finally {
    late.resolve({ message: { items: [{ DOI: doi, title: ['Late result'] }] } });
  }

  await preview('unavailable');
  expect('GET', urlFor('unavailable'), { error: 'temporary' }, 503);
  await send();
  await root.getByRole('alert').filter({ hasText: '未取得可核对的结果' }).waitFor();
  await preview('empty');
  expect('GET', urlFor('empty'), { message: { 'total-results': 0, items: [] } });
  await send();
  await root.getByText(/所查范围内没有匹配/).waitFor();
  assert.deepEqual(outbound.map(r => r.url), ['slow','unavailable','empty'].map(urlFor));
  assert.deepEqual(await records(page, 'papers', 'mcs-research-sources'), []);
  const receipts = await records(page, 'receipts', 'mcs-research-sources');
  assert.deepEqual(receipts.map(r => [r.url, r.available]), [[urlFor('empty'), 0]]);
});
