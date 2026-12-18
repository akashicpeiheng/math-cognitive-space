import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';
import { readResearchPackage } from '../web/src/research/exchange.ts';
import { assetKey, assetPath } from '../web/src/research/assets.ts';
import { analyzeAlgebra } from '../shared/research-algebra.mjs';

const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
const root = fileURLToPath(new URL('../tmp/research-build/', import.meta.url));
await mkdir(root, { recursive: true });
const scratch = await mkdtemp(join(root, 'return-'));
const tmpVars = ['TMPDIR', 'TEMP', 'TMP'].map(key => [key, process.env[key]]);
let host, browser;
test.before(async () => {
  for (const [key] of tmpVars) process.env[key] = scratch;
  host = await startTestServer();
  browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true, downloadsPath: scratch });
});
test.after(async () => {
  await browser?.close();
  await host?.cleanup();
  for (const [key, value] of tmpVars) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await rm(scratch, { recursive: true, force: true });
});

const privateDraft = '仅在本机的未选草稿';
const omitted = '不带回的附加手稿';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const click = (page, id) => page.getByTestId(id).click();
const dialogClosed = page => page.locator('.rr-dialog').waitFor({ state: 'detached' });
async function close(page) {
  await button(page.locator('.rr-dialog'), '关闭').click();
  await dialogClosed(page);
}
async function saved(page) {
  const value = await page.locator('.rr-status:is([data-save=saved],[data-save=memory],[data-save=conflict])').getAttribute('data-save');
  assert.equal(value, 'saved');
}
async function run(page) {
  await page.getByTestId('research-budget').fill('4');
  const [old] = await page.locator('#research-results').elementHandles();
  await click(page, 'run-input');
  if (old) await page.waitForFunction(el => !el.isConnected, old);
  await page.waitForFunction(() => /已用完|检查完/.test(document.querySelector('[data-testid=research-status]')?.textContent));
  await saved(page);
}

async function startStudy(t, template, title) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await ctx.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, [], '离线研究不应发出网络请求');
  });
  await page.goto(host.origin + '/lab', { waitUntil: 'networkidle' });
  await saved(page);
  await ctx.setOffline(true);
  ctx.on('request', req => requests.push(req.method() + ' ' + req.url()));
  await click(page, 'research-sources');
  await button(page, '跨研究检索与本机 AI').click();
  assert.equal(await page.getByRole('checkbox', { name: '启用本机 AI 并自动检索' }).isChecked(), false);
  await close(page);
  if (!template) return page;
  await click(page, 'new-study');
  await page.locator(`[data-template=${template}]`).click();
  await page.getByTestId('project-title').fill(title);
  await click(page, 'create-project');
  await dialogClosed(page);
  await page.getByTestId('research-draft').fill(privateDraft);
  await page.getByTestId('research-draft').press('End');
  if (template === 'gradient') await page.getByTestId('geometry-preset').selectOption('degenerate-dx');
  await run(page);
  return page;
}

// Both the starting point and the observations after integration come from UI downloads.
async function download(page, mode = 'current') {
  await click(page, 'research-exchange');
  if (mode === 'all') await page.getByLabel('导出范围').selectOption('');
  let prompt;
  if (mode === 'resume') {
    await page.locator('.rx-prompts > summary').click();
    await page.getByRole('checkbox', { name: '从断点续研' }).check();
    await page.getByLabel('预览任务文件').selectOption('resume');
    await page.locator('.rp-format select').selectOption('inline');
    prompt = await page.getByLabel('编辑研究提示词').inputValue();
    assert.match(prompt, /^# 从断点续研/);
  }
  const [entry] = await Promise.all([page.waitForEvent('download'), button(page, '下载研究包 ZIP').click()]);
  const zip = await readFile(await entry.path());
  const files = unzipSync(zip);
  const snapshot = await readResearchPackage(new Blob([zip]));
  if (prompt) assert.equal(strFromU8(files['prompts/resume.md']), prompt);
  for (const [path, bytes] of Object.entries(files)) {
    assert.ok(!strFromU8(bytes).includes(privateDraft) && !strFromU8(bytes).includes(omitted), path);
  }
  await close(page);
  return { snapshot, files, prompt };
}

function returnedFiles({ snapshot, files }, additions) {
  const { projectId, title, revision, questionId } = snapshot;
  assert.ok(questionId);
  const result = { ...files, 'results/aside.md': strToU8('# ' + omitted) };
  const changes = additions.map(({ body, ...asset }) => {
    const path = 'results/' + asset.id + '.md';
    result[path] = strToU8(body);
    const sha256 = createHash('sha256').update(result[path]).digest('hex');
    return { ...asset, version: '1', source: '外部工作记录', path, sha256 };
  });
  result['changes.json'] = strToU8(JSON.stringify({
    schema: 'mcs-research-changes/1', projectId, title, revision, questionId, changes,
  }));
  return result;
}

// Only the picker is substituted. Chrome stores the external files in the isolated
// context's private filesystem. The app enumerates native handles and reads real Files.
async function putFiles(page, files) {
  const contents = Object.entries(files).map(([path, bytes]) => [path, Buffer.from(bytes).toString('base64')]);
  await page.evaluate(async entries => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle('results-workspace', { create: true });
    for (const [path, base64] of entries) {
      const names = path.split('/');
      const name = names.pop();
      let dir = folder;
      for (const part of names) dir = await dir.getDirectoryHandle(part, { create: true });
      const file = await dir.getFileHandle(name, { create: true });
      const writer = await file.createWritable();
      await writer.write(Uint8Array.from(atob(base64), c => c.charCodeAt(0)));
      await writer.close();
    }
    window.showDirectoryPicker = async options => {
      if (options.mode !== 'read') throw new Error('Only read access allowed');
      return folder;
    };
  }, contents);
}

async function verifyOriginals(page, snapshot, files, scope = 'current') {
  // Open the actual parent study again, including revisions outside the active question.
  await click(page, 'current-study');
  await page.locator('.rr-dialog .rr-choice').filter({ has: page.getByText(snapshot.title, { exact: true }) }).click();
  await dialogClosed(page);
  await saved(page);
  assert.equal(await page.getByTestId('research-draft').inputValue(), privateDraft);
  assert.deepEqual((await download(page, scope)).snapshot, snapshot);

  const hashes = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const result = {};
    async function walk(dir, prefix) {
      for await (const entry of dir.values()) {
        const path = prefix + entry.name;
        if (entry.kind === 'directory') await walk(entry, path + '/');
        else {
          const file = await entry.getFile();
          const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
          result[path] = new Uint8Array(hash).toHex();
        }
      }
    }
    await walk(await root.getDirectoryHandle('results-workspace'), '');
    return result;
  });
  assert.deepEqual(hashes, Object.fromEntries(Object.entries(files).map(([path, bytes]) =>
    [path, createHash('sha256').update(bytes).digest('hex')])));
}

const row = (page, title) => page.getByRole('group', { name: '变更预览' })
  .locator('.rx-entry').filter({ has: page.getByText(title, { exact: true }) });
const integrate = page => button(page, '整合到新分支');

async function preview(page, original, files, via) {
  await click(page, 'research-exchange');
  await button(page, '带回与整合').click();
  if (via === 'ZIP') {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button(page, '打开研究包或成果 ZIP').click()]);
    await chooser.setFiles({ name: 'return.zip', mimeType: 'application/zip', buffer: Buffer.from(zipSync(files)) });
  } else if (via === '目录') {
    await button(page, '关联工作目录').click();
  } else {
    await button(page, '重新扫描').click();
  }
  const head = page.locator('.rx-head');
  await head.or(page.locator('.rx-panel [role=alert]:visible')).first().waitFor();
  assert.ok(await head.isVisible(), (await page.locator('.rx-panel [role=alert]').allTextContents()).join(' '));
  const header = await head.innerText();
  for (const value of [original.projectId, original.revision, original.questionId, via === 'ZIP' ? 'return.zip' : 'results-workspace']) {
    assert.ok(header.includes(value), value);
  }
  assert.equal(await integrate(page).isDisabled(), true);
  const aside = row(page, omitted);
  assert.equal(await aside.getAttribute('data-status'), 'added');
  assert.equal(await aside.getByRole('checkbox').isChecked(), false);
}

async function inspect(page, asset, status) {
  const item = row(page, asset.title);
  assert.equal(await item.getAttribute('data-status'), status, asset.title);
  const check = item.getByRole('checkbox');
  assert.equal(await check.isChecked(), false);
  assert.equal(await check.isDisabled(), status === 'same');
  assert.ok((await item.locator('.rx-meta').innerText()).includes(asset.evidence));
  await item.getByRole('button', { name: '比较' }).click();
  const comparison = await item.locator('.rx-inspect').textContent();
  assert.ok(comparison.includes(asset.body), asset.title);
  if (status === 'added') assert.match(comparison, /将另存为 .*NOT-CLAIMED/);
  await item.getByRole('button', { name: '收起' }).click();
}

async function acceptOnly(page, asset) {
  const current = page.getByTestId('current-study');
  const title = await current.getAttribute('title');
  await row(page, asset.title).getByRole('checkbox').check();
  assert.match(await page.locator('.rx-actions:visible').innerText(), /已选 1 项/);
  await integrate(page).click();
  await dialogClosed(page);
  await saved(page);
  assert.equal(await current.getAttribute('title'), title + ' · 带回');
}

async function openAsset(page, asset) {
  await page.getByLabel('筛选类型').selectOption(asset.kind);
  await page.getByLabel('搜索资产').fill(asset.id);
  const choice = page.locator(`.rr-choice[data-kind=${asset.kind}]`).filter({ hasText: asset.title });
  assert.equal(await choice.count(), 1, asset.title);
  await choice.click();
  const card = page.locator('.rr-asset-card');
  assert.equal(await card.locator('.rr-expr').first().textContent(), asset.body);
  return card;
}

async function verifyCopy(page, initial, additions) {
  await click(page, 'research-assets');
  assert.equal(await page.getByLabel('按问题归集').inputValue(), initial.questionId);
  for (const asset of additions) {
    const card = await openAsset(page, asset);
    assert.match(await card.locator('small').first().innerText(), /NOT-CLAIMED/);
    assert.match(await card.innerText(), /外部未复核/);
    const source = card.getByTestId('asset-provenance');
    await source.locator('summary').click();
    assert.match(await source.innerText(), /\[mcs:[0-9a-f]{64}:[0-9a-f]{64}\]/);
    assert.equal(await card.getByTestId('use-asset').count(), asset.kind === 'experiment' ? 1 : 0);
  }
  await page.getByLabel('按问题归集').selectOption('');
  await page.getByLabel('筛选类型').selectOption('');
  await page.getByLabel('搜索资产').fill(omitted);
  assert.equal(await page.locator('.rr-choice').count(), 0);
  await page.getByLabel('按问题归集').selectOption(initial.questionId);
  await close(page);
  await saved(page);

  const { snapshot, prompt } = await download(page, 'resume');
  assert.notEqual(snapshot.projectId, initial.projectId);
  assert.equal(snapshot.questionId, initial.questionId);
  assert.ok(prompt.includes(snapshot.questionId));
  assert.equal(snapshot.assets.length, initial.assets.length + additions.length);
  for (const original of initial.assets) {
    assert.deepEqual(snapshot.assets.find(a => assetKey(a) === assetKey(original)), original, assetKey(original));
  }
  for (const asset of additions) {
    const stored = snapshot.assets.find(a => a.id === asset.id);
    assert.ok(stored, asset.id);
    assert.equal(stored.version, '1');
    assert.equal(stored.evidence, 'NOT-CLAIMED');
    assert.equal(stored.kind, asset.kind);
    assert.equal(stored.body, asset.body);
    assert.deepEqual(stored.data, asset.data);
    assert.deepEqual(stored.refs, asset.refs);
    for (const value of [initial.projectId, initial.revision, initial.questionId, asset.evidence, 'results/' + asset.id + '.md']) {
      assert.ok(stored.source.includes(value), value);
    }
    const heading = asset.kind === 'proof' ? '证明' : '实验';
    const section = prompt.split('\n### ').filter(text => text.includes(assetKey(stored) + ' · ' + asset.title));
    assert.equal(section.length, 1);
    assert.ok(section[0].startsWith(heading + ' · NOT-CLAIMED'));
    assert.ok(section[0].includes(asset.body) && section[0].includes(stored.source));
  }
}

async function replay(page, experiment) {
  await click(page, 'research-assets');
  await openAsset(page, experiment);
  await click(page, 'use-asset');
  await dialogClosed(page);
  await run(page);
}

function algebraResults(snapshot) {
  const question = snapshot.assets.find(a => assetKey(a) === snapshot.questionId);
  assert.match(question.body, /n ≥ 2/);
  const origin = snapshot.assets.find(a => a.kind === 'experiment' && a.data?.seed?.kind === 'algebra');
  assert.deepEqual(analyzeAlgebra(origin.data.seed.algebra).quotientOrders, [3, 2, 1]);
  const algebra = { ...origin.data.seed.algebra, table: [[0,0,0,0], [0,0,0,0], [0,0,0,1], [0,0,1,2]] };
  const { associative, quotientOrders } = analyzeAlgebra(algebra);
  assert.equal(associative, true);
  assert.deepEqual(quotientOrders, [4, 3, 2, 1]);
  return [{
    id: 'return-four', kind: 'experiment', title: '四元素逐轮取商记录', evidence: 'FINITE',
    body: '仅检验这张四元素结合表，逐轮合并相同行得到 4 → 3 → 2 → 1。\n' + algebra.table.map(r => r.join(' ')).join('\n'),
    refs: [snapshot.questionId, assetKey(origin)],
    data: { schema: 'mcs-experiment/1', seed: { kind: 'algebra', algebra }, record: { associative, quotientOrders } },
  }, {
    id: 'return-general', kind: 'proof', title: '任意阶取商上界取等的构造论证', evidence: 'PROOF',
    body: [
      '对每个 n ≥ 2，在 {0,…,n−1} 定义 x ⋆ₙ y = max(0,x+y−n)。',
      '因 x,z < n，两种括号次序都给出 max(0,x+y+z−2n)，故满足结合律。',
      '第 0、1 行全零，末列 max(0,x−1) 区分其余各行。令 π(x)=max(0,x−1)，其纤维恰为相同行类。',
      'π(x ⋆ₙ y)=max(0,x+y−n−1)=π(x) ⋆ₙ₋₁ π(y)，其中任一输入为零时两端均为零。',
      'π 满射，取商得到同一构造的 n−1 元运算，归纳至单元素恰严格缩小 n−1 次。此为外部论证，待独立复核。',
    ].join('\n'),
    refs: [snapshot.questionId, ...question.refs],
  }];
}

for (const [first, second] of [['ZIP', '目录'], ['目录', 'ZIP']]) {
  test(`/lab 离线取商研究 · ${first} → ${second} · 两次选材、跨入口去重、续研与复算`, async t => {
    const page = await startStudy(t, 'quotient', '相同行迭代取商 · ' + first);
    const chain = page.getByTestId('algebra-quotient-chain');
    assert.match(await chain.innerText(), /3\s*→\s*2\s*→\s*1/);
    const base = await download(page);
    const [four, proof] = algebraResults(base.snapshot);
    const files = returnedFiles(base, [four, proof]);
    await putFiles(page, files);

    await preview(page, base.snapshot, files, first);
    await inspect(page, four, 'added');
    await inspect(page, proof, 'added');
    await acceptOnly(page, four);
    await preview(page, base.snapshot, files, second);
    await inspect(page, four, 'same');
    await inspect(page, proof, 'added');
    await acceptOnly(page, proof);
    await preview(page, base.snapshot, files, first);
    await inspect(page, four, 'same');
    await inspect(page, proof, 'same');
    await button(page, '取消预览').click();
    await close(page);
    await verifyCopy(page, base.snapshot, [four, proof]);
    await replay(page, four);
    assert.match(await chain.innerText(), /4\s*→\s*3\s*→\s*2\s*→\s*1/);
    const continued = await download(page, 'resume');
    assert.notEqual(continued.snapshot.questionId,base.snapshot.questionId);
    assert.ok(continued.snapshot.assets.some(a=>a.kind==='note'&&a.data?.schema==='mcs-citation/1'&&a.refs.includes('return-four@1')));
    for (const a of [four,proof]) {
      const prior=continued.snapshot.assets.find(x=>x.id===a.id);
      assert.equal(prior?.evidence,'NOT-CLAIMED');
      assert.ok(continued.prompt.includes(a.body));
    }
    assert.ok(continued.prompt.includes('return-general@1'));
    assert.ok(!continued.snapshot.assets.some(a=>assetKey(a)===base.snapshot.questionId));
    await verifyOriginals(page, base.snapshot, files);
  });
}

test('/lab 离线梯度研究 · 从退化型带回异号型，续研并复算下降方向', async t => {
  const page = await startStudy(t, 'gradient', '对称型下的梯度方程');
  const solution = page.getByTestId('geometry-solution');
  assert.equal(await solution.getAttribute('data-solution'), 'affine');
  await page.getByTestId('geometry-quotient').waitFor();
  const base = await download(page);
  const geometry = { matrix: [[2, 1], [1, 0]], df: [1, 3], condition: 'symmetric' };
  const example = {
    id: 'return-indefinite', kind: 'experiment', title: '唯一梯度沿下降方向的算例', evidence: 'FINITE',
    body: '对称型 B=[[2,1],[1,0]]，df=(1,3)。det B=−1，Bw=df 的唯一解 w=(3,−5)，df(w)=−12。仅限此输入。',
    refs: [base.snapshot.questionId],
    data: { schema: 'mcs-experiment/1', seed: { kind: 'geometry', geometry } },
  };
  const files = returnedFiles(base, [example]);
  await putFiles(page, files);
  await preview(page, base.snapshot, files, '目录');
  await inspect(page, example, 'added');
  await acceptOnly(page, example);
  await preview(page, base.snapshot, files, 'ZIP');
  await inspect(page, example, 'same');
  await close(page);
  await verifyCopy(page, base.snapshot, [example]);
  await replay(page, example);
  assert.equal(await solution.getAttribute('data-solution'), 'unique');
  assert.match(await page.getByTestId('geometry-vector').innerText(), /3,\s*[-−]5/);
  const direction = page.getByTestId('geometry-direction');
  assert.equal(await direction.getAttribute('data-sign'), 'down');
  assert.match(await direction.innerText(), /[-−]12/);
  await verifyOriginals(page, base.snapshot, files);
});

test('/lab 本机与目录分别修订同一前提 · 过期选择失效，复查后并存三个版本', async t => {
  const page = await startStudy(t, 'quotient', '迭代商的前提边界');
  const base = await download(page);
  const { snapshot } = base;
  const question = snapshot.assets.find(a => assetKey(a) === snapshot.questionId);
  const premise = snapshot.assets.find(a => a.kind === 'assumption' && question.refs.includes(assetKey(a)));
  const path = assetPath(premise);
  const local = '本机修订，另加交换律。';
  const outdated = '目录初稿，另要求存在右单位元。';
  const fresh = '目录修订，另要求存在吸收元。';

  await click(page, 'research-assets');
  await openAsset(page, premise);
  await button(page, '修订文本').click();
  await page.getByLabel('资产内容').fill(premise.body + '\n' + local);
  await button(page, '保存资产').click();
  await page.getByLabel('比较版本').selectOption(assetKey(premise));
  assert.equal(await page.locator('.rr-asset-card').count(), 2);
  await close(page);
  await saved(page);
  const before = (await download(page, 'all')).snapshot;
  const versions = s => s.assets.filter(a => a.id === premise.id);
  assert.equal(versions(before).length, 2);
  assert.ok(versions(before).some(a => a.body.endsWith(local)));

  const revision = note => strToU8(strFromU8(base.files[path]) + '\n' + note);
  const files = returnedFiles(base, []);
  files[path] = revision(outdated);
  await putFiles(page, files);
  await preview(page, snapshot, files, '目录');
  const conflict = row(page, premise.title);
  assert.equal(await conflict.getAttribute('data-status'), 'conflict');
  await conflict.getByRole('button', { name: '比较' }).click();
  const comparison = conflict.locator('.rx-inspect');
  const text = await comparison.innerText();
  for (const value of ['导出基线 ' + assetKey(premise), '起始版本', '本机保留', local, outdated, '沿引用受影响', snapshot.questionId]) {
    assert.ok(text.includes(value), value);
  }
  await conflict.getByRole('button', { name: '收起' }).click();
  const check = conflict.getByRole('checkbox');
  await check.check();
  files[path] = revision(fresh);
  await putFiles(page, { [path]: files[path] });
  await integrate(page).click();
  await page.getByText('研究或外部文件已变化。已刷新预览，请重新选择。', { exact: true }).waitFor();
  assert.equal(await check.isChecked(), false);
  assert.equal(await integrate(page).isDisabled(), true);
  await conflict.getByRole('button', { name: '比较' }).click();
  assert.ok((await comparison.innerText()).includes(fresh));
  assert.ok(!(await comparison.innerText()).includes(outdated));
  await button(page, '取消预览').click();
  await close(page);
  await saved(page);
  assert.deepEqual((await download(page, 'all')).snapshot, before);

  // Reopen the stored directory through the UI and explicitly select the refreshed version.
  await preview(page, snapshot, files, '重扫');
  assert.equal(await conflict.getAttribute('data-status'), 'conflict');
  await acceptOnly(page, premise);
  const after = (await download(page, 'all')).snapshot;
  assert.notEqual(after.projectId, before.projectId);
  assert.equal(versions(after).length, 3);
  for (const existing of before.assets) {
    assert.deepEqual(after.assets.find(a => assetKey(a) === assetKey(existing)), existing, assetKey(existing));
  }
  const imported = versions(after).find(a => a.body.endsWith(fresh));
  assert.equal(imported.evidence, 'NOT-CLAIMED');
  assert.match(imported.source, /外部未复核/);
  assert.ok(!JSON.stringify(after).includes(outdated));
  await verifyOriginals(page, before, files, 'all');
});

test('空白研究中接收几何包，载入原输入但不启动，发起后仍能定位原版本',async t=>{
  const initial=await startStudy(t,'gradient','新工作区梯度核对');
  const base=await download(initial);
  const page=await startStudy(t,null);
  await click(page,'research-exchange');
  await page.locator('.rx-panel input[type=file]').first().setInputFiles({name:'gradient.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync(base.files))});
  await button(page,'选中本组可整合项').click();
  await button(page,'整合到新分支').click();
  await dialogClosed(page);
  await page.getByTestId('continuation-source').waitFor();
  assert.ok((await page.getByTestId('continuation-source').textContent()).includes(base.snapshot.questionId));
  assert.equal(await page.locator('#research-results').count(),0);
  await run(page);
  assert.equal(await page.getByTestId('geometry-solution').getAttribute('data-solution'),'affine');
  const current=await download(page,'resume');
  assert.ok(current.prompt.includes(base.snapshot.questionId));
  assert.ok(current.snapshot.assets.some(a=>a.kind==='question'&&a.data?.seed.kind==='geometry'));
  await button(page,'解除引用，保留输入').click();
  assert.equal(await page.getByTestId('continuation-source').count(),0);
  assert.equal(await page.getByTestId('geometry-solution').getAttribute('data-solution'),'affine');
});

test('没有持久目录授权时，重新选择真实文件夹核对外部变化并离线整合',async t=>{
  const page=await startStudy(t,'quotient','仅此一次 · 相同行');
  const base=await download(page);
  const [four]=algebraResults(base.snapshot);
  const folder=await mkdtemp(join(scratch,'unpacked-'));
  async function prepare(asset){
    const files=returnedFiles(base,[asset]);
    files['.hidden/private.md']=strToU8(privateDraft);
    files['node_modules/sample.md']=strToU8(privateDraft);
    files['archive.dat']=strToU8(privateDraft);
    for(const [path,body] of Object.entries(files)){
      const dest=join(folder,path);
      await mkdir(dirname(dest),{recursive:true});
      await writeFile(dest,body);
    }
  }
  const select=async name=>{
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),button(page,name).click()]);
    await chooser.setFiles(folder);
  };
  await prepare(four);
  await page.evaluate(()=>{Object.defineProperty(window,'showDirectoryPicker',{value:undefined});});
  await click(page,'research-exchange');
  await button(page,'带回与整合').click();
  assert.equal(await button(page,'关联工作目录').count(),0);
  await select('一次性读取目录');
  await row(page,four.title).waitFor();
  await inspect(page,four,'added');
  assert.ok(!(await page.locator('.rx-panel').innerText()).includes(privateDraft));
  const confirm='重选目录并整合到新分支';
  await row(page,four.title).getByRole('checkbox').check();
  const changed={...four,body:four.body+'\n已验四阶版本'};
  await prepare(changed);
  await select(confirm);
  await page.getByText(/研究或外部文件已变化/).waitFor();
  assert.ok(await button(page,confirm).isDisabled());
  await inspect(page,changed,'added');
  await row(page,changed.title).getByRole('checkbox').check();
  await select(confirm);
  await dialogClosed(page);
  await saved(page);
  const out=await download(page);
  assert.ok(out.snapshot.assets.some(a=>a.body.includes('已验四阶版本')&&a.evidence==='NOT-CLAIMED'));
  assert.ok(!JSON.stringify(out.snapshot).includes('unpacked-'));
  assert.equal((await readFile(join(folder,'results/return-four.md'),'utf8')),changed.body);
});
