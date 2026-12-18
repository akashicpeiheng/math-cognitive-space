import assert from 'node:assert/strict';
import test from 'node:test';
import { assetKey } from '../web/src/research/assets.ts';
import { excerpt, matcher, retrieve } from '../web/src/research/source-search.ts';
import { localEndpoint, previewPublic, publicUrl, suggest } from '../web/src/research/source-requests.ts';
import { describeScope, importPaper, mergeLibrary, parsePublic, searchLibrary, workId } from '../web/src/research/source-library.ts';
import { canCite, citation, initialReview, relatedCitations, searchRecord } from '../web/src/research/source-evidence.ts';
import { readLibrary, savePapers } from '../web/src/research/source-storage.ts';
import { executeSourceRequest } from '../web/src/research/source-request.worker.ts';
import { requestSource } from '../web/src/research/source-transport.ts';

const mockTransport = send => (job, signal) => executeSourceRequest(structuredClone(job), signal, send);

const question = {
  id: 'q', version: '7', kind: 'question', title: '群作用', body: '代数构造能否沿取商判据下降？',
  refs: [], evidence: 'NOT-CLAIMED',
};
const study = {
  schema: 'mcs-research/1', projectId: 'algebra', revision: 'r14', title: 'A',
  questionId: assetKey(question), assets: [question],
};
const geometry = {
  ...study, projectId: 'geometry', revision: 'r9', title: 'G', questionId: '',
  assets: [{ id: 'criterion', version: '4', kind: 'claim', title: '下降',
    body: '坐标变换\n'.repeat(170) + '取商判据仅适用于保持等价关系的映射。GEOMETRY-COMMITTED',
    source: 'outside-context', data: { draft: 'DRAFT' }, refs: [], evidence: 'REF' }],
};
const focus = { snapshot: study, target: study.questionId, english: false };
const opts = { enabled: true, model: 'offline-math', port: '1234', english: false };
const signal = new AbortController().signal;
const empty = { papers: [], receipts: [] };
const local = {
  id: 'https://doi.org/10.1234/Test', version: 'v1', title: '模拟文献', authors: 'Fixture',
  published: '1991', text: '',
};
function assertIsolated(options) {
  assert.equal(options.mode, 'cors');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.cache, 'no-store');
  assert.ok(options.signal);
}

test('AI 关闭仍可按新输入跨研究检索，只读取已提交文字，排除文件和结构化载荷', () => {
  const never = () => { throw Error('Unexpected private read'); };
  const guarded = { ...geometry, get drafts() { return never(); }, assets: [
    { ...geometry.assets[0], get data() { return never(); }, get source() { return never(); } },
    { kind: 'file', get body() { return never(); }, get file() { return never(); } },
    { kind: 'note', file: { name: 'private.txt' }, get title() { return never(); } },
  ] };
  const result = retrieve([study, guarded], 'algebra', 'q@7');
  assert.equal(result.scanned, 2);
  assert.equal(result.projects, 2);
  assert.equal(result.hasTarget, true);
  const [target, match] = result.passages;
  assert.equal(target.key, 'q@7');
  assert.equal(match.key, 'criterion@4');
  assert.equal(match.revision, 'r9');
  assert.equal(match.evidence, 'REF');
  assert.ok(match.start > 0);
  assert.equal(match.text, geometry.assets[0].body.slice(match.start, match.end));
  assert.match(match.text, /GEOMETRY-COMMITTED/);
  assert.doesNotMatch(JSON.stringify(result), /DRAFT|outside-context|private.txt/);
  const changed = { ...geometry, assets: [{ ...geometry.assets[0], title: '尾项', body: 'irrelevant' }] };
  assert.equal(retrieve([study, changed], 'algebra', 'q@7').matched, 1);
  assert.equal(retrieve([study, changed], 'algebra', 'q@7', 'irrelevant').matched, 2);
  assert.equal(retrieve([study], 'algebra', 'q@6').hasTarget, false);
});

test('直接引用和跨项目命中在预算内保留，选段不截断代理对', () => {
  const near = Array.from({ length: 14 }, (_,i) => ({ ...question, id: 'similar' + i }));
  const dense = { ...study, assets: [question, ...near] };
  const results = retrieve([dense, geometry], 'algebra', 'q@7');
  assert.equal(results.passages.length, 8);
  assert.equal(results.passages.at(-1).projectId, 'geometry');
  const related = { ...study, assets: [question, { ...question, id: 'edge', body: '', title: 'X', refs: ['q@7'] }] };
  assert.equal(retrieve([related], 'algebra', 'q@7', 'unrelated').matched, 2);
  assert.equal(excerpt('ab🧪cd', 0, 3).text, 'ab');
  assert.equal(matcher('product')('', 'İ prior product').at, 8);
});

test('本机模型只收到展示的版本与选段，回传的“证明”仍为候选', async () => {
  const selection = retrieve([study, geometry], 'algebra', 'q@7', '取商判据 PRIVATE-SEARCH');
  let calls = 0;
  const candidate = await suggest(selection, opts, signal, mockTransport(async (url, init) => {
    calls++;
    assert.equal(url, 'http://127.0.0.1:1234/v1/chat/completions');
    assertIsolated(init);
    assert.equal(init.method, 'POST');
    assert.doesNotMatch(init.body, /DRAFT|outside-context|PRIVATE-SEARCH/);
    const body = JSON.parse(init.body);
    assert.deepEqual(JSON.parse(body.messages[1].content), selection.passages);
    assert.match(init.body, /GEOMETRY-COMMITTED/);
    return Response.json({ model: 'math-1', choices: [{ message: {
      content: '{"kind":"proof","evidence":"PROOF"}', tool_calls: [{ name: 'search' }],
    } }] });
  }));
  assert.equal(calls, 1);
  assert.equal(candidate.kind, 'attempt');
  assert.equal(candidate.evidence, 'NOT-CLAIMED');
  assert.equal(candidate.data.verified, false);
  assert.equal(candidate.data.returnedModel, 'math-1');
  assert.deepEqual(candidate.data.excerpts, selection.passages);
  assert.deepEqual(candidate.refs, ['q@7','criterion@4']);
  assert.match(candidate.body, /geometry \/ r9 · criterion@4/);
});

test('未启用、无目标版本、附件、非法目标及已取消推理全不发送，连接失败无回退', async () => {
  const selection = retrieve([study], 'algebra', 'q@7');
  let calls = 0;
  const fail = mockTransport(async () => { calls++; throw Error('offline'); });
  assert.equal(localEndpoint('8080'), 'http://127.0.0.1:8080/v1/chat/completions');
  for (const unsafe of ['1234@example.org', '8080/../', 'localhost', 'https://example.org', '80']) {
    await assert.rejects(suggest(selection, { ...opts, port: unsafe }, signal, fail));
  }
  await assert.rejects(suggest(selection, { ...opts, enabled: false }, signal, fail));
  await assert.rejects(suggest({ ...selection, hasTarget: false }, opts, signal, fail));
  await assert.rejects(suggest({ ...selection, passages: [{ kind: 'file' }] }, opts, signal, fail));
  await assert.rejects(suggest(selection, opts, AbortSignal.abort(), fail));
  assert.equal(calls, 0);
  await assert.rejects(suggest(selection, opts, signal, fail));
  assert.equal(calls, 1);
  const controller = new AbortController();
  await assert.rejects(suggest(selection, opts, controller.signal, mockTransport(async () => {
    controller.abort();
    return Response.json({ choices: [{ message: { content: 'late reply' } }] });
  })), { name: 'AbortError' });
});

test('预览、修改、换服务、取消均无请求，一次确认只允许所示 GET，检索词无法注入参数', async () => {
  const input = { mode: 'search', provider: 'Crossref', terms: 'unconfirmed' };
  const current = { ...input, terms: 'Q+R &rows=500 #曲面' };
  const calls = [];
  const send = mockTransport(async (url, init) => {
    calls.push(url);
    assertIsolated(init);
    assert.equal(init.method, 'GET');
    assert.equal(init.body, undefined);
    assert.equal(init.headers, undefined);
    return Response.json({ message: { items: [], 'total-results': 0 } });
  });
  const cancelled = previewPublic(input);
  cancelled.cancel();
  await assert.rejects(cancelled.confirm(input, signal, send));
  await assert.rejects(previewPublic(input).confirm(current, signal, send));
  await assert.rejects(previewPublic(input).confirm({ ...input, provider: 'DataCite' }, signal, send));
  await assert.rejects(previewPublic(input).confirm(input, AbortSignal.abort(), send));
  const preview = previewPublic(current);
  assert.deepEqual(calls, []);
  const parsed = await parsePublic(await preview.confirm(current, signal, send));
  await assert.rejects(preview.confirm(current, signal, send));
  assert.deepEqual(calls, [preview.url]);
  assert.equal(new URL(preview.url).origin, 'https://api.crossref.org');
  assert.deepEqual([...new URL(preview.url).searchParams], [['query.bibliographic', current.terms], ['rows', '20']]);
  assert.equal(parsed.receipt.available, 0);
  assert.equal(describeScope(mergeLibrary(empty, [], parsed.receipt))[1].at, parsed.receipt.at);
});

test('固定索引更新不接收私人词，不跟随服务端链接，识别元数据版本和重复记录', async () => {
  const index = { mode: 'index', subject: 'algebra', get terms() { throw Error('No private search field'); }, extra: study };
  assert.throws(() => publicUrl({ mode: 'index', subject: 'private' }));
  assert.throws(() => publicUrl({ mode: 'search', provider: 'other', terms: 'x' }));
  const received = await previewPublic(index).confirm(index, signal, mockTransport(async (url, init) => {
    assertIsolated(init);
    assert.equal(url, 'https://api.crossref.org/works?query.bibliographic=algebra&sort=updated&order=desc&rows=50');
    return Response.json({ message: { 'total-results': 5000, 'next-cursor': 'skip', items: [
      { DOI: '10.1234/test', title: ['A quotient'], author: [{ given: 'A', family: 'B' }],
        published: { 'date-parts': [[1991,3,2]] }, deposited: { 'date-time': '2025-04-05' },
        abstract: '<jats:p>Abstract clue</jats:p>' },
      { DOI: 'unusable' },
    ] } });
  }));
  const { papers, receipt } = await parsePublic(received);
  assert.equal(receipt.received, 2);
  assert.equal(receipt.available, 5000);
  assert.equal(papers.length, 1);
  const p = papers[0];
  assert.equal(p.published, '1991-03-02');
  assert.equal(p.updated, '2025-04-05');
  assert.equal(p.version, '');
  assert.equal(p.text, 'Abstract clue');
  assert.equal(p.authors, 'A B');
  const repeat = await parsePublic({ ...received, at: '2030-01-02' });
  const prior = mergeLibrary(empty, papers, receipt);
  assert.equal(mergeLibrary(prior, repeat.papers, repeat.receipt).papers.length, 1);
  received.json.message.items[0].deposited['date-time'] = '2026-01-01';
  const edited = await parsePublic(received);
  assert.equal(mergeLibrary(prior, edited.papers).papers.length, 2);
  assert.equal(citation(focus,p).evidence, 'NOT-CLAIMED');
  assert.throws(() => citation(focus,p,initialReview(p)));
});

test('DataCite 按确认参数返回 DOI 线索，无摘要、格式错误和服务中断分别处理', async () => {
  const input = { mode: 'search', provider: 'DataCite', terms: 'group action' };
  const value = await previewPublic(input).confirm(input, signal, mockTransport(async url => {
    assert.equal(url, 'https://api.datacite.org/dois?query=group+action&page%5Bsize%5D=20');
    return Response.json({ meta: { total: 180 }, data: [{ attributes: {
      doi: '10.1234/TEST', publicationYear: 2022, titles: [{ title: 'Example' }],
      updated: '2023-01-01', version: 'v2', creators: [{ name: 'A' }],
    } }] });
  }));
  const data = await parsePublic(value);
  assert.equal(data.papers[0].id, '10.1234/test');
  assert.equal(data.papers[0].text, '');
  assert.equal(data.papers[0].version, 'v2');
  await assert.rejects(parsePublic({ ...value, json: { meta: {} } }));
  await assert.rejects(previewPublic(input).confirm(input, signal, mockTransport(async () => new Response('', { status: 503 }))));
});
test('本机正文能从长文命中定位，改稿保留旧版，PDF 只搜手录摘文，原件不进入研究引用', async () => {
  assert.equal(workId('arXiv:2309.12345v3'), workId('https://arxiv.org/abs/2309.12345v1'));
  const text = 'α\n'.repeat(1500) + '原文命题 31.7：局部截面';
  const md = new File([text.replace(/\n/g, '\r\n')], 'private-paper.md');
  const old = await importPaper(local, md);
  assert.equal(old.text, text);
  assert.equal(old.id, '10.1234/test');
  const same = await importPaper(local, md);
  const updated = await importPaper({ ...local, text: '另一个版本的局部截面' });
  assert.notEqual(old.key, updated.key);
  const pdf = await importPaper({ ...local, version: 'v2', text: '人工摘要' }, new File(['%PDF-1.6\nsecret-bytes'], 'secret.pdf'));
  assert.equal(pdf.pdfHash.length, 64);
  assert.equal(pdf.pdf.type, 'application/pdf');
  const library = mergeLibrary(empty, [old, same, updated, pdf]);
  assert.equal(library.papers.length, 3);
  const hits = searchLibrary(library, '局部截面');
  assert.equal(hits.length, 2);
  const hit = hits.find(h => h.paper.key === old.key);
  assert.ok(hit.line > 1400);
  assert.match(hit.text, /31\.7/);
  assert.equal(hit.text, text.slice(hit.start, hit.end));
  assert.equal(searchLibrary(library, '人工摘要')[0].paper.key, pdf.key);
  assert.equal(searchLibrary(library, 'secret-bytes').length, 0);
  const lead = citation(focus, pdf);
  assert.ok(!('pdf' in lead.data.record));
  assert.doesNotMatch(JSON.stringify(lead), /secret|人工摘要/);
  assert.equal(lead.data.record.pdfHash, pdf.pdfHash);
  await assert.rejects(importPaper(local, new File(['not pdf'], 'bad.pdf')));
  await assert.rejects(importPaper({ ...local, version: '' }));
  await assert.rejects(importPaper(local, new File([new Uint8Array([255])], 'bad.txt')));
});

test('旧文开放与新版特例各自回接，强制原文定位、版本、假设对照及余项，不升级为证明', async () => {
  const old = await importPaper({ ...local, text: 'Question 2 open' });
  const newer = await importPaper({ ...local, version: 'v2', published: '2007', text: 'Theorem 4. finite case' });
  const a = { ...initialReview(old), quote: old.text, locator: '§3 p.8 / PDF 10', statement: 'open', relation: 'same',
    checked: '2000-03-15', background: 'group actions', conditions: 'same', quantifiers: 'for all groups',
    conclusion: 'same', personal: 'stuck at step 5', catalog: 'not listed', catalogVersion: 'MCS subset V3',
    readOriginal: true, remaining: 'entire question at this date' };
  const b = { ...a, version: 'v2', checked: '2008-04-05', statement: 'proved', relation: 'special',
    quote: newer.text, locator: 'p.17 Thm 4', conditions: 'finite groups only',
    quantifiers: 'all finite groups', remaining: 'infinite groups' };
  for (const key of ['locator','quote','checked','version','conditions','background','quantifiers','conclusion','remaining','catalogVersion'])
    assert.equal(canCite({ ...b, [key]: '' }), false, key);
  assert.equal(canCite({ ...b, readOriginal: false }), false);
  assert.equal(canCite({ ...b, checked: '2008-02-31' }), false);
  assert.equal(canCite({ ...b, checked: '9999-01-01' }), false);
  assert.throws(() => citation(focus,old,b));
  assert.throws(() => citation({ ...focus, target: 'q@8' },newer,b));
  assert.throws(() => citation({ ...focus, target: '' },newer,b));
  const historical = citation(focus,old,a);
  const record = citation(focus,newer,b);
  assert.equal(historical.data.review.statement,'open');
  assert.equal(historical.data.record.version,'v1');
  assert.equal(historical.data.record.key,old.key);
  assert.equal(record.evidence,'REF');
  assert.equal(record.data.review.relation,'special');
  assert.equal(record.data.review.personal,'stuck at step 5');
  assert.equal(record.data.review.catalogVersion,'MCS subset V3');
  assert.match(record.body,/infinite groups/);
  assert.deepEqual(record.refs,['q@7']);
  assert.equal(question.evidence, 'NOT-CLAIMED');
  const withRecords = { ...study, assets: [question,historical,record] };
  assert.deepEqual(relatedCitations(withRecords, newer),[historical,record]);
});

test('本机检索空结果留下来源、范围、时间和版本，既不推断开放也不判首创', async () => {
  const p = await importPaper(local);
  const library = mergeLibrary(empty,[p]);
  const record = searchRecord(focus,library,'totally absent');
  assert.deepEqual(record.data.scope[0], { origin: 'local', at: p.at, records: 1 });
  assert.equal(record.data.scope[1].records,0);
  assert.deepEqual(record.data.matches,[]);
  assert.deepEqual(record.data.versions,[p.key]);
  assert.equal(record.evidence,'NOT-CLAIMED');
  assert.match(record.body,/无法据此判定/);
});
test('公开检索途中取消，即使接收端迟到或拟重定向也不接收', async () => {
  const input = { mode: 'search', provider: 'DataCite', terms: 'term' };
  const controller = new AbortController();
  await assert.rejects(previewPublic(input).confirm(input, controller.signal, mockTransport(async () => ({
    ok: true, json: async () => {
      controller.abort();
      return { data: [] };
    },
  }))), { name: 'AbortError' });
  await assert.rejects(previewPublic(input).confirm(input, signal, mockTransport(async () => ({ redirected: true, ok: true }))));
  assert.throws(() => previewPublic({ ...input, terms: 'field\tone' }));
});

test('模拟本机存储，题录和回执共用一笔事务，空间不足向上报告且关闭连接', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  const paper = await importPaper(local);
  const receipt = { url: 'mock', keys: [paper.key] };
  const stored = { papers: [], receipts: [] };
  let closed = 0;
  let quota = false;
  const db = {
    close() { closed++; },
    transaction(names, mode) {
      assert.deepEqual(names, ['papers', 'receipts']);
      const tx = {
        objectStore(name) {
          return {
            put(row) { assert.equal(mode, 'readwrite'); stored[name].push(row); },
            add(row) { assert.equal(mode, 'readwrite'); stored[name].push(row); },
            getAll() { assert.equal(mode, 'readonly'); return { result: [...stored[name]] }; },
          };
        },
        error: new DOMException('Quota', 'QuotaExceededError'),
      };
      queueMicrotask(() => quota ? tx.onabort() : tx.oncomplete());
      return tx;
    },
  };
  const fake = { open() {
    const request = { result: db };
    queueMicrotask(() => request.onsuccess());
    return request;
  } };
  try {
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: fake });
    await savePapers([paper], receipt);
    assert.deepEqual(await readLibrary(), { papers: [paper], receipts: [receipt] });
    quota = true;
    await assert.rejects(savePapers([paper]), { name: 'QuotaExceededError' });
    assert.equal(closed, 3);
  } finally {
    if (original) Object.defineProperty(globalThis, 'indexedDB', original);
    else delete globalThis.indexedDB;
  }
});
test('Worker 拒绝通用 HTTP 消息、越界端口、额外字段和文件，不接收自定义提示', async () => {
  let calls = 0;
  const send = async () => { calls++; throw Error('unexpected fetch'); };
  const search = { mode: 'search', provider: 'Crossref', terms: 'allowed' };
  const excerpts = retrieve([study], 'algebra', 'q@7').passages;
  const localJob = { mode: 'model', english: true, port: '8080', model: 'offline', excerpts };
  for (const invalid of [
    null, {}, { url: 'https://api.crossref.org/works', method: 'GET' },
    { ...search, url: 'https://other.example/' }, { ...search, method: 'POST' },
    { ...search, headers: { Cookie: 'private' } }, { ...search, body: 'private' },
    { ...search, terms: {} }, { ...search, provider: 'https://api.datacite.org' },
    { mode: 'index', subject: 'not-on-list' }, { mode: 'index', subject: 'geometry', terms: 'private' },
    { ...localJob, port: '1234@other.example' }, { ...localJob, port: 8080 },
    { ...localJob, method: 'GET' }, { ...localJob, path: '/v1/models' },
    { ...localJob, model: 'a\nb' }, { ...localJob, messages: [] }, { ...localJob, excerpts: [] },
    { ...localJob, excerpts: new Array(9).fill(excerpts[0]) },
    { ...localJob, excerpts: [{ ...excerpts[0], kind: 'file' }] },
    { ...localJob, excerpts: [{ ...excerpts[0], data: { draft: 'private' } }] },
    { ...localJob, excerpts: [{ ...excerpts[0], end: 9000 }] },
  ]) {
    await assert.rejects(executeSourceRequest(invalid, signal, send));
  }
  assert.equal(calls, 0);
  const response = await executeSourceRequest(localJob, signal, async (url, init) => {
    assert.equal(url, 'http://127.0.0.1:8080/v1/chat/completions');
    assert.equal(init.method, 'POST');
    assert.deepEqual(init.headers, { 'Content-Type': 'application/json' });
    assertIsolated(init);
    return Response.json({ choices: [{ message: { content: 'idea', tool_calls: ['ignored'] } }], model: 'local', debug: 'ignore' });
  });
  assert.deepEqual(response, { content: 'idea', model: 'local' });
});

test('每次确认或推理独占一个 Worker，只传白名单字段。取消、加载失败、消息错误均无页面回退', async t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'Worker', descriptor);
    else delete globalThis.Worker;
  });
  const direct = t.mock.method(globalThis, 'fetch', async () => { throw Error('page fetch forbidden'); });
  const workers = [];
  class FakeWorker {
    constructor(url, options) {
      assert.ok(url.pathname.endsWith('/source-request.worker.ts'));
      assert.deepEqual(options, { type:'module', credentials:'omit' });
      workers.push(this);
    }
    postMessage(job) { this.job = structuredClone(job); }
    terminate() { this.terminated = true; }
  }
  Object.defineProperty(globalThis, 'Worker', { value: FakeWorker, configurable: true });
  const input = { mode: 'index', subject: 'geometry', draft: 'private' };
  const cancelled = previewPublic(input);
  cancelled.cancel();
  await assert.rejects(cancelled.confirm(input, signal, requestSource));
  await assert.rejects(requestSource(input, AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(workers.length, 0);
  const pending = previewPublic(input).confirm(input, signal, requestSource);
  assert.deepEqual(workers[0].job, { mode: 'index', subject: 'geometry' });
  const result = { message: { items: [] } };
  workers[0].onmessage({ data: { ok: true, value: result } });
  assert.deepEqual((await pending).json, result);
  assert.equal(workers[0].terminated, true);

  const stop = new AbortController();
  const found = retrieve([study,geometry], 'algebra', 'q@7');
  const inference = suggest(found, opts, stop.signal, requestSource);
  assert.deepEqual(workers[1].job, {
    mode: 'model', excerpts: found.passages, model: opts.model, english: false, port: '1234',
  });
  stop.abort();
  await assert.rejects(inference, { name: 'AbortError' });
  assert.equal(workers[1].terminated, true);
  assert.equal(workers[1].onmessage, null);
  const search = { mode: 'search', provider: 'DataCite', terms: 'chosen', draft: 'unrelated' };
  for (const failure of ['onerror', 'onmessageerror', 'onmessage']) {
    const task = previewPublic(search).confirm(search, signal, requestSource);
    const worker = workers.at(-1);
    assert.deepEqual(worker.job, { mode: 'search', provider: 'DataCite', terms: 'chosen' });
    worker[failure]({ data: { ok: false, detail: 'private' } });
    await assert.rejects(task, /Source worker unavailable/);
    assert.equal(worker.terminated, true);
  }
  Object.defineProperty(globalThis, 'Worker', { value: class { constructor() { throw Error('CSP blocked'); } } });
  await assert.rejects(previewPublic(search).confirm(search, signal, requestSource), /CSP blocked/);
  assert.equal(direct.mock.callCount(), 0);
});

test('Vite 隔离打包只生成一个同源 source-request.worker 资源，实际入口只处理一条任务', async () => {
  const { build } = await import('vite');
  const { resolve } = await import('node:path');
  const { runInNewContext } = await import('node:vm');
  const root = resolve(import.meta.dirname, '../web');
  const { output } = await build({
    configFile: false, envFile: false, root, publicDir: false, logLevel: 'error',
    cacheDir: resolve(root, '../tmp/source-worker-test-cache'),
    build: { write: false, emptyOutDir: false, outDir: resolve(root, '../tmp/source-worker-test'),
      rolldownOptions: { input: resolve(root, 'src/research/source-transport.ts'), preserveEntrySignatures: 'strict' } },
  });
  const assets = output.filter(item => item.type === 'asset');
  assert.equal(assets.length, 1);
  assert.match(assets[0].fileName, /^assets\/source-request\.worker-[\w-]+\.js$/);
  const page = output.find(item => item.isEntry).code;
  assert.ok(page.includes('/' + assets[0].fileName));
  assert.doesNotMatch(page, /fetch\s*\(|createObjectURL|api\.crossref\.org|127\.0\.0\.1/);
  const worker = typeof assets[0].source === 'string' ? assets[0].source : new TextDecoder().decode(assets[0].source);
  const calls = [];
  async function dispatch(input) {
    const posted = [];
    const self = { postMessage(data) { posted.push(structuredClone(data)); } };
    const fetch = async (url, init) => {
      calls.push([url,init.method]);
      return Response.json({ data: [] });
    };
    const source = worker + '\n;self.onmessage({data:JSON.parse(wire)})';
    await runInNewContext(source, { self, fetch, URLSearchParams, AbortSignal, wire: JSON.stringify(input) });
    assert.equal(self.onmessage, null);
    return posted;
  }
  const input = { mode: 'search', provider: 'DataCite', terms: 'confirmed' };
  assert.deepEqual(await dispatch({ ...input, url: 'https://invalid.example' }), [{ ok: false }]);
  assert.deepEqual(await dispatch(input), [{ ok: true, value: { data: [] } }]);
  assert.deepEqual(calls, [[publicUrl(input), 'GET']]);
});
