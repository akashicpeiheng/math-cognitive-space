import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.mjs';
import { PLAYWRIGHT_SPECIFIER, CHROME_PATH } from './browser-runtime.mjs';

const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
const host = await startTestServer();
test.after(() => host.cleanup());
const browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
test.after(() => browser.close());

const claim = 'Metric(Domain) -> Metric(Codomain)';
const use = '(' + claim + ') ∧ Metric(Domain)';
const hash = /^sha256:[0-9a-f]{64}$/;

// 每个场景有独立的本机研究。加载真实活动库后，所有编辑和追踪都在断网状态进行。
async function visit(t,{lang='zh',viewport={ width: 1440, height: 960 }}={}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  });
  const by = id => page.getByTestId(id);
  const field = id => by('definition-' + id);
  const dialog = page.locator('.rr-dialog');
  const closed = () => dialog.waitFor({ state: 'detached' });
  const close = async () => {
    await page.keyboard.press('Escape');
    await closed();
  };
  const saved = async () => {
    await page.locator('.rr-status[data-save=saved]').waitFor();
  };
  await page.goto(host.origin + (lang==='zh'?'/lab':'/en/lab'), { waitUntil: 'networkidle' });
  await saved();
  await context.setOffline(true);
  page.on('request', request => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });

  async function pick(id) {
    await page.getByRole('button', { name: lang==='zh'?/^全库/:/^Library ·/ }).click();
    await by('object-search').fill(id);
    await dialog.locator('.rr-choice[data-object-id="' + id + '"]').click();
    await closed();
    assert.ok((await page.locator('.rr-network-footer').innerText()).includes(id));
  }
  const source = () => page.locator('.rr-network .rr-trace .rr-expr').innerText();
  const edit = () => by('edit-definition').click();
  async function apply() {
    assert.ok(await field('apply').isEnabled(), await field('preview').innerText());
    await field('apply').click();
    await closed();
  }
  async function model(name) {
    await edit();
    await field('mode-models').click();
    await field('model').selectOption(name);
    await apply();
  }
  async function preview(before, after) {
    const diff = field('preview').locator('.rde-diff').first();
    assert.equal(await diff.locator('.rde-old code').innerText(), before);
    assert.equal(await diff.locator('.rde-new code').innerText(), after);
  }
  async function impact() {
    await by('research-impact').click();
    await dialog.waitFor();
  }
  async function relations() {
    const panel = dialog.locator('details').filter({ has: page.locator('summary', { hasText: '分类关系' }) });
    await panel.locator('summary').click();
    return panel;
  }
  async function revision() {
    await field('signature').click();
    const value = await dialog.locator('.rde-signature code').last().innerText();
    assert.match(value, hash);
    return value;
  }
  return { page, by, field, dialog, close, closed, saved, pick, source, edit, apply, model, preview, impact, relations, revision };
}

test('单次改写分别落在值域和定义域，历史版本和范围外路径可追溯', async t => {
  const { by, field, dialog, close, closed, pick, source, edit, apply, model, preview, impact, revision } = await visit(t);
  await model('domainRange');
  assert.equal(await source(), claim);
  await edit();
  const original = await revision();
  await field('position-right-function').check();
  assert.equal(await field('path').innerText(), '$.right.function');
  assert.equal(await field('scope').inputValue(), 'single');
  const right = 'Metric(Domain) -> WeakMetric(Codomain)';
  await field('input').fill('WeakMetric');
  await preview(claim, right);
  await field('input').fill('Domain');
  assert.match(await field('preview').innerText(), /类型不匹配/);
  assert.ok(await field('apply').isDisabled());
  assert.equal(await field('preview').locator('.rde-diff').count(), 0);
  await field('input').fill('WeakMetric');
  await field('impact').locator('summary').click();
  const audit = await field('impact').innerText();
  assert.ok(audit.includes('范围外 · local:map:claim $.left.function'));
  assert.ok(audit.includes('范围外路径 · local:map:claim → local:map:use → local:map:conclusion'));
  await apply();
  assert.equal(await source(), right);
  await impact();
  assert.deepEqual(await dialog.locator('.rr-diff code').allInnerTexts(), ['$.right.function']);
  assert.equal(await dialog.locator('.rr-path').filter({ hasText: '改写范围外' }).count(), 2);
  await close();
  await pick('local:map:use');
  assert.equal(await source(), use);
  await pick('local:map:claim');
  await edit();
  const rightVersion = await revision();
  assert.notEqual(rightVersion, original);
  await close();

  // 从原版本再开分支。返回旧分支时，必须仍能取回先前只改了值域的版本。
  const versions = dialog.locator('.rr-choice').filter({ hasText: 'local:map:claim' });
  await by('run-history').click();
  await versions.first().click();
  await closed();
  assert.equal(await source(), claim);
  await edit();
  assert.equal(await revision(), original);
  await field('position-left-function').check();
  assert.equal(await field('path').innerText(), '$.left.function');
  await field('input').fill('WeakMetric');
  const left = 'WeakMetric(Domain) -> Metric(Codomain)';
  await preview(claim, left);
  await apply();
  assert.equal(await source(), left);
  await edit();
  const leftVersion = await revision();
  assert.equal(new Set([original, rightVersion, leftVersion]).size, 3);
  await close();
  await by('run-history').click();
  assert.equal(await versions.count(), 3);
  await versions.nth(1).click();
  await closed();
  assert.equal(await source(), right);
  await edit();
  assert.equal(await revision(), rightVersion);
});

test('指定局部跨声明勾选两个位置，自定义谓词只进入选定范围', async t => {
  const { field, dialog, close, pick, source, edit, apply, model, impact } = await visit(t);
  await model('domainRange');
  await edit();
  await field('scope').selectOption('local');
  assert.equal(await field('local-position').count(), 7);
  const site = path => dialog.locator('.rde-local label').filter({ hasText: path }).getByRole('checkbox');
  await site(/local:map:claim .*\$\.left\.function$/).uncheck();
  await site(/local:map:use .*\$\.left\.right\.function$/).check();
  await field('input').fill('BoundedMetric');
  assert.ok(await field('apply').isDisabled());
  await field('add-constant').click();
  await field('constant-name-0').fill('BoundedMetric');
  await field('constant-type-0').fill('Space -> o');
  await field('constant-background-0').fill('给定度量的直径不超过 2');
  assert.match(await field('impact').innerText(), /改写位置 2/);
  await apply();
  const next = 'Metric(Domain) -> BoundedMetric(Codomain)';
  assert.equal(await source(), next);
  await impact();
  assert.deepEqual(await dialog.locator('.rr-diff code').allInnerTexts(), ['$.right.function', '$.left.right.function']);
  assert.match(await dialog.innerText(), /改写范围外 .*reference:local:map:conclusion/);
  await close();
  await pick('local:map:use');
  assert.equal(await source(), '(' + next + ') ∧ Metric(Domain)');
  await pick('local:map:conclusion');
  assert.equal(await source(), 'Metric(Codomain)');
  await edit();
  await field('signature').click();
  assert.doesNotMatch(await dialog.locator('.rde-signature').innerText(), /BoundedMetric/);
});

test('全网核对四条声明、七个位置和直接间接路径，再查改写目标的候选推导', async t => {
  const { page, by, field, dialog, close, pick, source, edit, apply, model, impact, saved } = await visit(t);
  await model('domainRange');
  await edit();
  await field('scope').selectOption('network');
  await field('input').fill('WeakMetric');
  assert.match(await field('impact').innerText(), /改写位置 7/);
  await apply();
  const next = 'WeakMetric(Domain) -> WeakMetric(Codomain)';
  const goal = 'WeakMetric(Codomain)';
  assert.equal(await source(), next);
  await impact();
  const diffs = dialog.locator('.rr-diff');
  assert.deepEqual(await diffs.locator('del').allInnerTexts(), [claim, 'Metric', use, 'Metric(Codomain)']);
  assert.deepEqual(await diffs.locator('ins').allInnerTexts(), [next, 'WeakMetric', '(' + next + ') ∧ WeakMetric(Domain)', goal]);
  const paths = await dialog.locator('.rr-path > small:visible').filter({ hasText: 'reference:local:map:' }).allInnerTexts();
  // 手列该子图的四条直接边与三条复合路径，包含尚未细分的引用。
  const a = 'reference:local:map:claim:0:use:0', b = 'reference:local:map:use:0:use:0';
  const c = 'reference:local:map:conclusion:0', d = 'reference:local:map:conclusion:1:use:0';
  assert.deepEqual(paths.map(s => s.replace(/^(已定位|待细分) · /, '')).sort(),
    [a, b, c, d, a + ' → ' + b, b + ' → ' + c, [a, b, c].join(' → ')].sort());
  await close();
  await pick('local:map:conclusion');
  assert.equal(await source(), goal);
  assert.equal(await by('formal-goal').getAttribute('placeholder'), goal);
  await by('formal-premises').fill('WeakMetric(Domain)\n' + next);
  await by('research-budget').fill('4');
  await by('run-input').click();
  await by('research-status').filter({ hasText: /已用完|检查完/ }).waitFor();
  await page.getByRole('button', { name: '完整探索', exact: true }).click();
  await page.locator('.rr-run-nav button').filter({ hasText: '检验当前输入' }).first().click();
  const proof = by('proof-view');
  assert.equal(await proof.locator('.rr-expr').innerText(), goal);
  const report = await proof.innerText();
  assert.match(report, /候选推导/);
  assert.match(report, /开放假设仍须另证/);
  assert.ok(report.includes('H1 · WeakMetric(Domain)') && report.includes('H2 · ' + next));
  await proof.locator('summary').click();
  assert.equal(await proof.locator('.rr-step').count(), 3);
  assert.equal(await by('proof-receipt').count(), 0);
  await edit();
  await field('action').selectOption('restore');
  await apply();
  assert.equal(await source(), 'Metric(Codomain)');
  await by('stale-results').waitFor();
  assert.equal(await proof.locator('.rr-expr').innerText(), goal, '已发起推导仍绑定旧目标');
  await saved();
});

test('PositiveMetric 可从内置条件和本地模型分别定位梯度的证明步骤', async t => {
  const { field, dialog, close, pick, source, edit, apply, model, preview, impact, relations } = await visit(t);
  await pick('obj:tdg:metric');
  assert.equal(await source(), 'PositiveMetric');
  await impact();
  assert.equal(await dialog.locator('[data-testid="trace-focus"] option').count(),5);
  for(const text of ['光滑性','对称性','双线性','正定性'])assert.ok((await dialog.innerText()).includes(text),text);
  await close();
  await model('metric');
  const before = 'SmoothField ∧ Symmetric ∧ Bilinear ∧ PositiveDefinite';
  const after = 'SmoothField ∧ Symmetric ∧ Bilinear';
  assert.equal(await source(), before);
  await impact();
  const records = await (await relations()).innerText();
  assert.match(records, /未自动证明该解释与原谓词等价/);
  assert.match(records, /内积对称性/);
  assert.match(records, /两个表示相减/);
  assert.match(records, /表示的唯一性/);
  await close();
  await edit();
  await field('position-right-right-right').check();
  assert.equal(await field('selected-source').innerText(), 'PositiveDefinite');
  await field('action').selectOption('drop');
  await preview(before, after);
  await field('impact').locator('summary').click();
  const audit = await field('impact').innerText();
  assert.ok(audit.includes('复核 · obj:tdg:gradient#definition'));
  assert.ok(audit.includes('obj:tdg:gradient ∧ obj:tdg:curl → obj:tdg:curl-grad'));
  await apply();
  assert.equal(await source(), after);
  await impact();
  assert.equal(await dialog.locator('.rr-diff code').innerText(), '$.right.right.right');
  assert.match(await dialog.innerText(), /黎曼度量的局部条件 → 梯度 → curl grad f = 0/);
  const affected = await (await relations()).innerText();
  assert.match(affected, /由 g\(v,v\)=0 推得 v=0/);
  assert.doesNotMatch(affected, /内积对称性|两个表示相减/);
  await close();
  await pick('obj:tdg:metric');
  assert.equal(await source(), 'PositiveMetric');
  await pick('obj:tdg:gradient');
  assert.equal(await source(), 'Differentiable ∧ InnerRepresentation');
});

test('紧致性的两种可数性修改各自落地，恢复原定义重新匹配联合证明', async t => {
  const { field, dialog, close, pick, source, edit, apply, preview, impact } = await visit(t);
  await pick('obj:tdg:compact');
  const original = 'forall C:Family. OpenCover(C) -> FiniteSubcover(C)';
  const cover = 'forall C:Family. OpenCover(C) ∧ Countable(C) -> FiniteSubcover(C)';
  const subcover = 'forall C:Family. OpenCover(C) -> CountableSubcover(C)';
  assert.equal(await source(), original);
  await edit();
  assert.equal(await field('discrete-n').count(), 0);
  await field('compact-cover').click();
  assert.equal(await field('path').innerText(), '$.body.left');
  await preview(original, cover);
  assert.match(await field('discrete-n').innerText(), /手工比较 · 不成立[\s\S]*单点集/);
  await apply();
  assert.equal(await source(), cover);
  await impact();
  const proof = dialog.locator('.rr-path:visible').filter({ hasText: 'rel:tdg:deduce-compact-hausdorff-normal-compact · PROOF' });
  assert.match(await proof.innerText(), /紧空间 ∧ Hausdorff／T₂ 空间 ⇒ 紧 Hausdorff ⇒ T₄ · review/);
  await close();
  await edit();
  assert.equal(await field('compact-cover').count(), 0);
  assert.match(await dialog.innerText(), /无法唯一对应原覆盖条件/);
  await field('action').selectOption('restore');
  await preview(cover, original);
  await apply();
  assert.equal(await source(), original);
  await impact();
  assert.match(await proof.innerText(), /· retained/);
  await close();
  await edit();
  await field('compact-subcover').click();
  assert.equal(await field('path').innerText(), '$.body.right');
  await preview(original, subcover);
  assert.match(await field('discrete-n').innerText(), /手工比较 · 成立[\s\S]*至多可数/);
  await field('input').fill('OpenCover(C)');
  assert.equal(await field('discrete-n').count(), 0);
  await preview(original, 'forall C:Family. OpenCover(C) -> OpenCover(C)');
  await field('compact-subcover').click();
  await apply();
  assert.equal(await source(), subcover);
});

test('零声明模块可补充本地表达式，量词按位置改写，原模块版本与成员保持一致', async t => {
  const { field, dialog, close, pick, source, edit, apply, preview, impact, relations } = await visit(t);
  const moduleId = 'obj:tdg:topic-compactness';
  const localId = 'local:cover:check';
  await pick(moduleId);
  await impact();
  const members = panel => panel.locator('.rr-path').filter({ hasText: 'member:' }).allInnerTexts();
  const before = await members(await relations());
  assert.ok(before.length > 0 && before.every(line => line.includes('仅关联')));
  await close();
  async function modulePin() {
    await edit();
    assert.match(await field('add-to-module').innerText(), /模块成员保持不变/);
    assert.ok(await field('new-reference').isChecked());
    await field('module-pin').click();
    const pin = await dialog.locator('.rde-signature code').allInnerTexts();
    assert.equal(pin[0], moduleId + '@1#$');
    assert.match(pin[1], hash);
    return pin;
  }
  const pin = await modulePin();
  await field('new-id').fill(localId);
  await field('new-title').fill('开覆盖自蕴涵');
  await field('new-version').fill('7');
  await field('new-anchor').fill('claim');
  await field('add-constant').click();
  await field('constant-name-0').fill('Covers');
  await field('constant-type-0').fill('Family -> o');
  await field('constant-background-0').fill('给定开集族覆盖当前空间');
  await field('new-source').fill('forall U:Family. Covers(V)');
  assert.ok(await field('apply').isDisabled());
  const all = 'forall U:Family. forall V:Family. Covers(U) -> Covers(U)';
  const some = 'forall U:Family. exists V:Family. Covers(U) -> Covers(U)';
  await field('new-source').fill(all);
  assert.match(await field('preview').innerText(), /claim @7\s+NOT-CLAIMED/);
  await apply();
  assert.equal(await source(), all);
  await edit();
  await field('signature').click();
  assert.match(await dialog.locator('.rde-signature').innerText(), /local:cover:check @7 · claim/);
  await field('position-body-body-right').check();
  await field('input').fill('Covers(V)');
  assert.ok(await field('apply').isDisabled(), '新增对内层 V 的引用需要显式允许');
  await dialog.locator('summary').filter({ hasText: '绑定' }).click();
  await dialog.locator('label').filter({ hasText: 'V : Family' }).getByRole('checkbox').check();
  assert.ok(await field('apply').isEnabled());
  await field('position-body').check();
  await field('action').selectOption('exists');
  await preview(all, some);
  await apply();
  assert.equal(await source(), some);
  await pick(moduleId);
  assert.deepEqual(await modulePin(), pin);
  await close();
  await impact();
  await dialog.getByRole('button', { name: '当前对象' }).click();
  const after = await relations();
  assert.deepEqual(await members(after), before);
  assert.match(await after.innerText(), /紧性与覆盖 → 开覆盖自蕴涵 · 引用\s+reference:local:cover:check:0 · whole/);
  await close();
  await pick(localId);
  assert.equal(await source(), some);
});

test('手工补梯度使用位置，拒绝把证明依赖标成可直接替换的相同表达式', async t => {
  const { field, dialog, pick, source, edit, apply, impact, relations } = await visit(t);
  await pick('obj:tdg:metric');
  await edit();
  await field('mode-use').click();
  await field('at-declaration').selectOption({ label: '梯度 · definition @1' });
  await field('at-position').selectOption({ label: '$.right · InnerRepresentation' });
  const note = '由内积表示的唯一性确定该点的梯度向量';
  await field('use-note').fill(note);
  assert.equal(await field('use-kind').inputValue(), 'expression');
  assert.ok(await field('apply').isDisabled());
  assert.match(await field('preview').innerText(), /不相符/);
  await field('use-kind').selectOption('proof');
  await field('use-complete').check();
  assert.equal(await field('preview').locator('code').innerText(), 'obj:tdg:metric $ → obj:tdg:gradient $.right');
  await apply();
  assert.equal(await source(), 'Differentiable ∧ InnerRepresentation');
  await pick('obj:tdg:metric');
  await impact();
  await dialog.getByRole('button', { name: '当前对象' }).click();
  const record = (await relations()).locator('.rr-path').filter({ hasText: note });
  assert.match(await record.innerText(), /欧氏内积与黎曼度量 → 梯度[\s\S]*manual · 追踪使用/);
});

test('登记联合前提与独立证明，区分只使用结论和直接引用受损证明的后续推导', async t => {
  const { field, dialog, pick, edit, apply, model, impact } = await visit(t);
  await model('domainRange');
  async function declare(id, title, statement) {
    await edit();
    await field('mode-declaration').click();
    await field('new-id').fill(id);
    await field('new-title').fill(title);
    await field('new-source').fill(statement);
    assert.equal(await field('new-reference').isChecked(), false);
    await apply();
  }
  const a = 'local:map:claim', b = 'local:map:domain', c = 'local:map:conclusion';
  const d = 'local:map:both', e = 'local:map:later';
  await declare(b, '定义域上的度量', 'Metric(Domain)');
  await declare(d, '两端均有度量', 'Metric(Domain) ∧ Metric(Codomain)');
  await declare(e, '附加弱条件下的值域度量', 'WeakMetric(Domain) -> Metric(Codomain)');

  async function register(id, premises, reasoning, citation) {
    await edit();
    await field('mode-proof').click();
    await field('proof-id').fill(id);
    await field('proof-filter').fill('local:map:');
    for (const premise of premises) await dialog.locator('input[data-object="' + premise + '"]').check();
    if (citation) {
      await dialog.locator('summary').filter({ hasText: '直接引用某份证明' }).click();
      await dialog.locator('label').filter({ hasText: citation }).getByRole('checkbox').check();
    }
    await field('proof-evidence').selectOption('PROOF');
    await field('proof-note').fill(reasoning);
    const preview = await field('preview').innerText();
    assert.match(preview, /未执行机验/);
    assert.ok(preview.includes(premises.map(p => p + '#definition').join(' ∧ ')));
    await apply();
  }
  const joint = 'local:proof:joint', independent = 'local:proof:independent';
  const downstream = 'local:proof:statement', direct = 'local:proof:direct';
  await pick(c);
  await register(joint, [a, b], '将定义域上的度量条件代入已知蕴涵，肯定前件。');
  await register(independent, [d], '对合取式取右项。');
  await pick(e);
  await register(downstream, [c], '已有后件，添加前件后作蕴涵引入。');
  await register(direct, [c], '引用联合推导得到后件，再作蕴涵引入。', joint);
  await pick(a);
  await edit();
  await field('position-left-function').check();
  await field('input').fill('WeakMetric');
  await field('impact').locator('summary').click();
  const audit = await field('impact').innerText();
  assert.ok(audit.includes('复核 · ' + joint));
  assert.ok(audit.includes('保留 · ' + independent));
  await apply();
  await impact();
  const proof = id => dialog.locator('.rr-path:visible').filter({ hasText: id + ' · PROOF' }).innerText();
  assert.match(await proof(joint), /定义域与值域的度量条件（待查） ∧ 定义域上的度量 ⇒ .* · review/);
  assert.match(await proof(independent), /两端均有度量 ⇒ .* · retained/);
  assert.match(await proof(downstream), /附加弱条件下的值域度量 · retained/);
  assert.match(await proof(direct), /附加弱条件下的值域度量 · review[\s\S]*PROOF · local:proof:joint/);
});

test('同一浏览器新研究看不到旧研究的私有对象，切回可恢复全网改写', async t => {
  const { page, by, field, dialog, close, closed, saved, source, model, edit, revision, apply } = await visit(t);
  const first = await by('current-study').getAttribute('title');
  await model('domainRange');
  await edit();
  await field('scope').selectOption('network');
  await field('input').fill('WeakMetric');
  await apply();
  await edit();
  const version = await revision();
  await close();
  await saved();
  await by('new-study').click();
  await by('project-title').fill('隔离的度量研究');
  await by('create-project').click();
  await closed();
  await page.getByRole('button', { name: /^全库/ }).click();
  await by('object-search').fill('local:map:');
  assert.equal(await dialog.locator('[data-object-id]').count(), 0);
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await closed();
  await model('domainRange');
  assert.equal(await source(), claim);
  await saved();
  await by('current-study').click();
  await dialog.locator('.rr-choice').filter({ hasText: first }).click();
  await closed();
  assert.equal(await source(), 'WeakMetric(Domain) -> WeakMetric(Codomain)');
  await edit();
  assert.equal(await revision(), version);
});

test('真实连续性定义连续全网改写，保留同胚和坐标图原有的双射条件', async t => {
  const { field, pick, source, edit, apply } = await visit(t);
  await pick('obj:tdg:continuous');
  async function replace(name, background) {
    await edit();
    await field('scope').selectOption('network');
    await field('input').fill(name);
    await field('add-constant').click();
    await field('constant-name-0').fill(name);
    await field('constant-background-0').fill(background);
    assert.match(await field('impact').innerText(), /改写位置 4/);
    await apply();
  }
  await replace('Bijective', '指定映射 f 为双射');
  assert.equal(await source(), 'Bijective');
  await replace('OpenMap', '指定映射把开集映为开集');
  await pick('obj:tdg:homeomorphism');
  assert.equal(await source(), 'OpenMap ∧ Bijective ∧ InverseContinuous');
  await pick('obj:tdg:chart');
  assert.equal(await source(), 'ChartDomain ∧ OpenMap ∧ Bijective ∧ InverseContinuous');
});

test('真值等式两端可单独改写，右端变为 true 后收回为原命题', async t => {
  const { by, field, pick, source, edit, apply } = await visit(t);
  await pick('obj:tdg:continuous');
  async function replace(position, text) {
    await edit();
    await field('position-' + position).check();
    await field('input').fill(text);
    await apply();
  }
  await replace('root', 'Continuous = false');
  await replace('left', 'true');
  const statement = await source();
  assert.equal(await by('formal-goal').getAttribute('placeholder'), statement);
  assert.match(statement, /true.*= false/);
  await replace('left', 'Continuous');
  await replace('right', 'true');
  assert.equal(await source(), 'Continuous');
});

test('改写后登记的证明绑定当时的前提与结论，恢复旧前提后显示版本不符', async t => {
  const { field, dialog, close, pick, source, edit, apply, model, revision, impact } = await visit(t);
  await model('domainRange');
  await edit();
  await field('position-root').check();
  await field('input').fill('Metric(Codomain)');
  await apply();
  await edit();
  const premise = await revision();
  await close();
  await pick('local:map:conclusion');
  await edit();
  const conclusion = await revision();
  await field('mode-proof').click();
  await field('proof-id').fill('local:proof:identity');
  await field('proof-filter').fill('local:map:claim');
  await field('proof-premise').check();
  await field('proof-evidence').selectOption('PROOF');
  await field('proof-note').fill('两式均为 Metric(Codomain)，直接引用前提。');
  const pins = field('proof-pins');
  await pins.locator('summary').click();
  assert.deepEqual(await pins.locator('code').allInnerTexts(), [premise, conclusion]);
  await apply();
  await pick('local:map:claim');
  await edit();
  await field('action').selectOption('restore');
  await field('impact').locator('summary').click();
  assert.match(await field('impact').innerText(), /登记版本已变 local:map:claim/);
  await apply();
  assert.equal(await source(), claim);
  await impact();
  const proof = dialog.locator('.rr-path:visible').filter({ hasText: 'local:proof:identity · PROOF' });
  assert.match(await proof.innerText(), /· review/);
  assert.match(await proof.getByTestId('proof-version-mismatch').innerText(), /定义域与值域的度量条件/);
});

test('手工定位的前件随内部参数联动，下一次全网改写仍能使用该位置', async t => {
  const { field, dialog, pick, source, edit, apply, model } = await visit(t);
  const target = 'local:map:manual';
  await model('domainRange');
  await edit();
  await field('mode-declaration').click();
  await field('new-id').fill(target);
  await field('new-title').fill('手工登记的值域命题');
  await field('new-source').fill('Metric(Codomain) -> WeakMetric(Domain)');
  await apply();
  await pick('local:map:conclusion');
  await edit();
  await field('mode-use').click();
  await field('at-declaration').selectOption({ label: '手工登记的值域命题 · definition @1' });
  await field('at-position').selectOption({ label: '$.left · Metric(Codomain)' });
  await field('use-note').fill('前件使用值域上的度量条件');
  await apply();
  await pick('local:map:conclusion');
  await edit();
  await field('position-argument').check();
  await field('input').fill('Domain');
  await field('scope').selectOption('network');
  assert.match(await field('impact').innerText(), /改写位置 2/);
  await apply();
  assert.equal(await source(), 'Metric(Domain)');
  await edit();
  await field('scope').selectOption('local');
  const use = dialog.locator('.rde-local label').filter({ hasText: target });
  assert.match(await use.innerText(), /\$\.left$/);
  await use.getByRole('checkbox').check();
  await field('input').fill('WeakMetric(Domain)');
  await apply();
  await pick(target);
  assert.equal(await source(), 'WeakMetric(Domain) -> WeakMetric(Domain)');
});

test('左乘定义分别代入 g、h，改为恒等映射后用真实单射命题在二元表上查反例', async t => {
  const { by, field, dialog, pick, source, edit, apply, impact } = await visit(t);
  await pick('obj:group:left-mul');
  await edit();
  await field('scope').selectOption('local');
  const uses = dialog.locator('.rde-local label').filter({ hasText: 'obj:group:injective' });
  assert.equal(await uses.count(), 2);
  assert.match(await uses.first().innerText(), /\$\.right\.body\.body\.left\.left · 代入 g/);
  assert.match(await uses.last().innerText(), /\$\.right\.body\.body\.left\.right · 代入 h/);
  await field('scope').selectOption('network');
  await field('input').fill('lam g:G. lam x:G. x');
  assert.match(await field('impact').innerText(), /改写位置 3/);
  await field('preview').locator('summary').filter({ hasText: '其余声明' }).click();
  assert.equal(await field('instance').count(), 2);
  await apply();
  await pick('obj:group:injective');
  const statement = await source();
  assert.match(statement, /\(forall x:G\. mul\(x\)\(e\) = x\).*\(lam x:G\. x\) = \(lam x:G\. x\) -> g = h/);
  assert.equal(await by('right-unit-trace').count(), 0);
  await impact();
  assert.equal(await dialog.locator('.rr-diff ins').last().innerText(), statement);
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await by('algebra-preset').selectOption('left');
  await by('research-budget').fill('3');
  await by('run-input').click();
  await by('research-status').filter({ hasText: /已用完|检查完/ }).waitFor();
  const check = by('trial-detail').locator('details').filter({ hasText: '形式检验' }).first();
  await check.locator('summary').first().click();
  assert.match(await check.innerText(), /形式式的反例/);
  assert.equal(await check.locator('.rr-expr').innerText(), statement);
  assert.match(await check.innerText(), /g = 0.*h = 1/);
});

test('从正定性追到首次断点和下游结论，保存独立问题并下载同一份依赖输入',async t=>{
  const {by,page,dialog,close,pick,source,edit,closed,impact,saved}=await visit(t);
  await pick('obj:tdg:metric');await edit();
  await by('definition-mode-conditions').click();
  const clause=k=>dialog.locator('[data-clause="'+k+'"]');
  await clause('metric.smooth').click();
  const preview=dialog.getByTestId('trace-preview');
  assert.match(await preview.innerText(),/没有触及已登记的证明步骤/);
  await clause('metric.positive').click();
  assert.match(await preview.innerText(),/梯度 · 步骤 2/);
  await by('condition-apply').click();await closed();
  assert.match(await source(),/^Variant_[a-f0-9]+$/);
  assert.match(await page.locator('[data-variant="metric.positive"]').innerText(),/撤去「正定性/);
  await saved();await impact();
  const inspector=by('trace-inspector');
  assert.match(await by('trace-coherent-diff').innerText(),/撤去「正定性/);
  assert.equal(await inspector.getAttribute('data-current'),'gradient.test');
  await by('trace-first').click();
  assert.equal(await dialog.locator('[data-node="gradient.test"]').count(),1);
  assert.equal(await dialog.locator('[data-node="curl-grad.zero"]').count(),0);
  const input=id=>inspector.locator('[data-input="'+id+'"]');
  assert.equal(await input('gradient.subtract').getAttribute('data-triggered'),'false');
  assert.equal(await input('metric.positive').getAttribute('data-triggered'),'true');
  await by('trace-results').click();
  await dialog.locator('[data-node="curl-grad.zero"]').click();
  const chain=by('trace-chain');
  assert.match(await chain.innerText(),/梯度 · 步骤 2/);
  assert.match(await chain.innerText(),/撤去「正定性/);
  await by('trace-locator').locator('summary').click();
  assert.match(await by('trace-locator').innerText(),/curl-grad\.md.*正文第 7 行/);
  await by('trace-untouched').click();
  assert.equal(await dialog.locator('[data-node="gradient.subtract"]').count(),1);
  assert.equal(await dialog.locator('[data-node="gradient.test"]').count(),0);
  const file=page.waitForEvent('download');
  await by('trace-download').click();
  const handle=await file;
  const data=JSON.parse(await (await import('node:fs/promises')).readFile(await handle.path(),'utf8'));
  assert.equal(data.schema,'mcs-dependency-impact/1');
  assert.deepEqual(data.trace.roots,['metric.positive']);
  assert.ok(data.trace.affected.some(a=>a.id==='gradient.unique'));
  await by('trace-save').click();await saved();
  assert.match(await by('trace-save').innerText(),/已存入/);
  await close();await by('research-assets').click();
  assert.match(await dialog.innerText(),/哪些结论仍成立/);
});

test('从单个条件进入编辑器，带参数的连续改写不丢掉绑定，能从历史改写回看原式',async t=>{
  const {dialog,by,pick,impact,close,source,closed,edit,apply,field}=await visit(t);
  await pick('obj:tdg:compact');await impact();
  await by('trace-focus').selectOption('compact.finite');
  await dialog.locator('[data-node="compact.finite"]').click();await by('trace-edit').click();
  assert.equal(await dialog.locator('[data-clause="compact.finite"]').getAttribute('aria-current'),'true');
  await by('condition-replace').click();assert.ok(await by('condition-apply').isDisabled());
  await by('condition-value').fill('允许抽取至多可数个成员');
  await by('condition-apply').click();await closed();
  assert.match(await source(),/OpenCover\(C\) -> Variant_[a-f0-9]+\(C\)/);
  await edit();await field('mode-conditions').click();
  await dialog.locator('[data-clause="compact.cover"]').click();
  await by('condition-add').click();await by('condition-value').fill('原覆盖族至多可数');
  await by('condition-apply').click();await closed();
  assert.match(await source(),/Variant_[a-f0-9]+\(C\) -> Variant_[a-f0-9]+\(C\)/);
  await impact();await dialog.locator('[data-node="compact.cover"]').click();
  await by('trace-locator').locator('summary').click();
  assert.match(await by('trace-locator').innerText(),/forall C ∶ Family/);
  await close();await edit();await field('action').selectOption('restore');await apply();
  assert.equal(await source(),'forall C:Family. OpenCover(C) -> FiniteSubcover(C)');
});

test('私人研究步骤能定位到新声明之内，拒绝循环，区分没有使用的输入',async t=>{
  const {dialog,page,by,pick,impact,close,edit,apply,field}=await visit(t);
  await pick('obj:tdg:metric');await edit();await field('mode-declaration').click();
  await field('new-id').fill('local:metric:statement');await field('new-title').fill('所选条件的例子');
  await field('new-source').fill('PositiveMetric -> PositiveMetric');await apply();
  await edit();await field('mode-step').click();await by('step-query').fill('metric.positive');
  await dialog.locator('[data-step-input="metric.positive"]').check();
  const note='只用正定性检查此处的表示唯一性，仍需核对其余前提。';
  await by('step-text').fill(note);await apply();
  await pick('obj:tdg:metric');await impact();
  await by('trace-focus').selectOption('metric.smooth');assert.ok(!(await dialog.innerText()).includes(note));
  await by('trace-focus').selectOption('metric.positive');await by('trace-steps').click();
  await dialog.locator('[data-node^="manual-"]').click();
  assert.match(await by('trace-inspector').innerText(),/私人登记/);
  assert.ok((await by('trace-inspector').innerText()).includes(note));
  await close();await edit();await field('mode-step').click();
  await by('step-target').selectOption('metric.positive');await by('step-query').fill('local:metric:statement');
  await page.locator('[data-step-input^="manual-"]').check();await by('step-text').fill('用新步骤反过来支持同一输入');
  assert.ok(await field('apply').isDisabled());
  assert.match(await dialog.innerText(),/依赖自身/);
});

test('窄屏英文版可分开查看 Hodge 星的两个结论和未波及的梯度等式',async t=>{
  const {page,by,pick,impact,dialog}=await visit(t,{lang:'en',viewport:{width:375,height:810}});
  await pick('obj:tdg:hodge');await impact();
  await by('trace-focus').selectOption('hodge.star');await by('trace-results').click();
  assert.equal(await dialog.locator('.rd-choice').count(),2);
  await by('trace-untouched').click();
  await dialog.locator('[data-node="vector-realization.grad"]').click();
  assert.match(await by('trace-inspector').innerText(),/Untouched/);
  await by('trace-locator').locator('summary').click();
  assert.match(await by('trace-locator').innerText(),/Body line 7/);
  assert.ok(await page.locator('.rr-dialog-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.ok(await by('dependency-trace').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
});


test('从指定结论反查共同条件，累计改动和单项恢复各保留正确路径',async t=>{
  const {dialog,page,by,pick,edit,closed,impact,close,saved,source}=await visit(t);
  await pick('obj:tdg:metric');
  async function modify(key,action){
    await edit();await by('definition-mode-conditions').click();
    await dialog.locator('[data-clause="'+key+'"]').click();
    await by('condition-'+action).click();
    await by('condition-apply').click();await closed();await saved();
  }
  async function check(affected){
    await by('trace-target').selectOption('gradient.unique');
    assert.equal(await by('trace-inspector').getAttribute('data-current'),'gradient.unique');
    assert.match(await by('trace-verdict').innerText(),affected?/有路径触及/:/未找到触及路径/);
    assert.equal(await by('trace-target-inputs').getAttribute('aria-pressed'),'true');
    assert.equal(await dialog.locator('[data-node="gradient.subtract"]').count(),1);
    assert.equal(await dialog.locator('[data-node="metric.smooth"]').count(),0);
    assert.equal(await dialog.locator('[data-first="gradient.test"]').count(),affected?1:0);
    const inputs=by('trace-verdict').locator('[data-input]');
    assert.deepEqual(await inputs.evaluateAll(items=>items.map(e=>e.dataset.input).sort()),['metric.bilinear','metric.positive']);
  }
  await modify('metric.smooth','remove');
  const before=await source();
  await impact();await check(false);await close();
  await modify('metric.positive','remove');
  await impact();await check(true);await by('trace-branch').click();await check(true);
  assert.match(await by('trace-branch').innerText(),/2$/);
  const file=page.waitForEvent('download');
  await by('trace-download').click();
  const data=JSON.parse(await (await import('node:fs/promises')).readFile(await (await file).path(),'utf8'));
  assert.equal(data.mode,'branch');
  assert.deepEqual(data.trace.roots,['metric.smooth','metric.positive']);
  assert.equal(data.target.affected,true);
  assert.deepEqual(data.target.related,['metric.positive']);
  await close();await modify('metric.positive','reset');
  assert.equal(await source(),before);
  await impact();await by('trace-branch').click();
  assert.match(await by('trace-branch').innerText(),/1$/);await check(false);await close();
  await modify('metric.smooth','reset');
  assert.equal(await source(),'PositiveMetric');
  await impact();assert.equal(await by('trace-branch').count(),0);
});


test('只撤去正定性后，退化矩阵在原分支给出多解，仍可沿条件回看唯一性',async t=>{
  const {by,dialog,pick,edit,closed,impact,close,source}=await visit(t);
  await pick('obj:tdg:metric');await edit();await by('definition-mode-conditions').click();
  await dialog.locator('[data-clause="metric.positive"]').click();
  await by('condition-apply').click();await closed();
  const expression=await source();
  assert.match(await by('relaxed-condition').innerText(),/只检验单点/);
  assert.equal(await by('geometry-condition').inputValue(),'symmetric');
  await by('geometry-preset').selectOption('degenerate-dx');
  await by('research-budget').fill('2');await by('run-input').click();
  await by('research-status').filter({hasText:/已用完|检查完/}).waitFor();
  assert.equal(await by('geometry-solution').getAttribute('data-solution'),'affine');
  assert.equal(await source(),expression);
  await impact();await by('trace-target').selectOption('gradient.unique');
  await dialog.locator('[data-first="gradient.test"]').click();
  assert.equal(await by('trace-inspector').getAttribute('data-current'),'gradient.test');
  await close();await by('geometry-condition').selectOption('positive');
  assert.equal(await source(),'PositiveMetric');
});


test('在原声明中添加合取项，可分别追踪新条件和原论证，沿各自使用处复核',async t=>{
  const {dialog,by,pick,impact,close,edit,apply,field}=await visit(t);
  await pick('obj:tdg:metric');await edit();
  await field('input').fill('PositiveMetric ∧ NewBound');
  await field('add-constant').click();
  await field('constant-name-0').fill('NewBound');
  await field('constant-type-0').fill('o');
  await field('constant-background-0').fill('测试附加条件');
  await apply();await impact();
  const split=by('trace-split').locator('[data-site]');
  assert.equal(await split.count(),2);
  assert.match(await split.first().innerText(),/\$\.left · PositiveMetric/);
  assert.match(await split.last().innerText(),/\$\.right · NewBound/);
  const en=await split.last().getAttribute('data-site');
  await split.last().click();
  assert.match(await by('trace-inspector').innerText(),/分支新增位置/);
  assert.equal(await dialog.locator('[data-node="gradient.test"]').count(),0);
  await by('trace-locator').locator('summary').click();
  assert.match(await by('trace-locator').innerText(),/测试附加条件/);
  await close();await pick('obj:tdg:gradient');await edit();await field('mode-step').click();
  await by('step-target').selectOption('gradient.exists');
  await by('step-query').fill('NewBound');
  await dialog.locator('[data-step-input="'+en+'"]').check();
  await by('step-text').fill('考察附加条件对这个证明的影响，留待核验。');await apply();
  await pick('obj:tdg:metric');await impact();
  await split.last().click();
  assert.equal(await dialog.locator('[data-node="gradient.exists"]').count(),1);
  await split.first().click();
  assert.equal(await dialog.locator('[data-node="gradient.exists"]').count(),0);
});

