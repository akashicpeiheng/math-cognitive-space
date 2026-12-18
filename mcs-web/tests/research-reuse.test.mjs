import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadContentLibrary } from '../core/content-library.mjs';
import { REPO_ROOT } from '../core/ontology.mjs';
import { verifyResearchProof } from '../server/research-verifier.mjs';
import { makeTable } from '../shared/research-algebra.mjs';
import { startStudy, stepStudy } from '../shared/research-run.mjs';
import { assetKey } from '../web/src/research/assets.ts';
import { emptyForm, materialize, pinInput, seedOf, applyChange, unitChange } from '../web/src/research/branch.ts';
import {
  claimKey, auditVersions, auditLedger, humanCheck, writeArgument, derive, emptyLedger,
} from '../web/src/research/evidence.ts';
import {
  projectSnapshot, runAssets, generalCriterion, ledgerAssets, trialCertificate,
} from '../web/src/research/projection.ts';
import { runQuestion } from '../web/src/research/study.ts';
import { findReuse } from '../web/src/research/reuse.ts';

const context = {
  signature: 'test/reuse/1', bases: ['o', 'G'],
  constants: ['P', 'Q', 'R'].map(name => ({ name, type: 'o', background: 'test proposition ' + name })),
};
const problem = (goal, formulas = []) => ({
  context, environment: 'local-version-A', goal,
  hypotheses: formulas.map((formula, i) => ({ id: 'H' + (i + 1), formula })),
});
const formal = p => ({ kind: 'formal', problem: p });
const algebra = (table = makeTable(3, 'truncated'), patch = {}) => ({
  kind: 'algebra', algebra: { goal: 'quotient', unit: 0, requireUnit: false, requireAssociative: false, table, ...patch },
});
const geometry = (df = ['1', '1/2'], condition = 'symmetric') => ({
  kind: 'geometry', geometry: { matrix: [[2, 1], [1, '1/2']], df, condition },
});
const secret = 'PRIVATE_MARKER';
function run(id, seed, locale = 'zh') {
  return {
    id, status: 'complete', at: '2026-12-16', question: secret, form: emptyForm(),
    networkVersion: 'network-1', studyRevision: 'self@1', links: [],
    state: stepStudy(startStudy(seed, 1, locale)),
    local: { token: secret, status: 'complete' },
    anchor: { original: secret, from: 0, to: secret.length, revision: secret },
  };
}
function snapshot(assets, projectId = 'prior') {
  return { schema: 'mcs-research/1', title: 'Project ' + projectId, projectId, revision: '1', questionId: '', assets };
}
function claim(id, formal, source) {
  return { id, text: secret, title: secret, formal, source };
}
function route(ledger, id, conclusion, premises = []) {
  const argument = writeArgument(ledger, claimKey(conclusion), premises, secret);
  const reviewed = humanCheck({ ...argument, id });
  ledger.routes.push(reviewed);
  return reviewed;
}
const routeKey=(ledger,arg,checker)=>auditVersions(ledger,auditLedger(ledger,checker)).keys.get(arg.id);
const assume = c => ({ target: claimKey(c), assume: true });
const use = (c, via) => ({ target: claimKey(c), assume: false, via });
const evidence = links => links.filter(l => ['exact', 'criterion'].includes(l.kind));
const has = (links, target, kind) => links.some(l => l.target === target && l.kind === kind);
function review(criterion) {
  const c = { ...claim('review', undefined, assetKey(criterion)), text:criterion.body };
  const ledger = { ...emptyLedger(), claims: [c] };
  route(ledger, 'review-argument', c);
  return ledger;
}

test('only prior submitted runs, including earlier uses in this project, can supply a matching pin', () => {
  const base = materialize(loadContentLibrary(), []);
  const a = run('current', algebra());
  const old = run('earlier', algebra());
  old.pin = a.pin = pinInput(a.form, base);
  const project = runs => projectSnapshot({
    id: 'self', title: 'Notebook', active: a.id, runs, ledger: emptyLedger(), additions: [],
  });
  assert.deepEqual(findReuse(a, [project([a])]), []);
  const s = project([a, old]);
  const pin = s.assets.find(asset => asset.kind === 'object');
  const links = findReuse(a, [s]);
  assert.ok(has(links, assetKey(pin), 'premise'));
  assert.ok(links.every(l => l.study === s.projectId && l.source === s.title &&
    s.assets.some(item => assetKey(item) === l.target)));
  assert.ok(links.every(l => !l.target.includes(a.id)));
  const changed = applyChange(base.network, unitChange(base.network, false));
  const revised = { ...a, pin: pinInput(a.form, changed) };
  assert.equal(revised.pin.ref.id, a.pin.ref.id);
  assert.notEqual(revised.pin.revision, a.pin.revision);
  assert.ok(!has(findReuse(revised, [s]), assetKey(pin), 'premise'));
  for (const change of [
    p => { p.ref.version = '2'; }, p => { p.ref.formalHash = 'stale'; },
    p => { p.objectHash = 'stale'; }, p => { p.context.signature = 'elsewhere'; },
    p => { p.source = 'changed'; }, p => { p.originalSource = 'changed'; },
    p => { p.positions[0].bindings.push({ name: 'z', type: 'G', kind: 'forall', path: '$' }); },
  ]) {
    const next = structuredClone(a);
    change(next.pin);
    assert.ok(!has(findReuse(next, [s]), assetKey(pin), 'premise'));
  }
});

test('a geometric quotient proof alone suggests an analogy, and an unreviewed general criterion stays a gap', () => {
  const old = run('geometry', geometry(), 'en');
  const items = runAssets(old);
  const special = items.find(a => a.data?.finding?.key === 'quotient-proof');
  const criterion = items.find(a => a.data?.schema === 'mcs-factorization/1');
  const current = run('algebra', algebra());
  const partial = snapshot(items.filter(a => a !== criterion));
  const links = findReuse(current, [partial]);
  assert.ok(has(links, assetKey(special), 'analogy'));
  assert.ok(has(findReuse(current, [snapshot([special])]), assetKey(special), 'analogy'));
  assert.deepEqual(evidence(links), []);
  const pending = findReuse(current, [snapshot(items)]);
  assert.ok(has(pending, assetKey(criterion), 'gap'));
  assert.deepEqual(evidence(pending), []);
  const reverse = findReuse(old, [snapshot(runAssets(current))]);
  assert.ok(reverse.some(l => l.kind === 'analogy'));
  assert.deepEqual(evidence(reverse), []);
});

test('a locally reviewed set criterion checks the map to product classes on every quotient, across languages', () => {
  const old = run('geometry', geometry());
  const items = runAssets(old);
  const criterion = items.find(a => a.data?.schema === 'mcs-factorization/1');
  const ledger = review(criterion);
  const s = snapshot([...items, ...ledgerAssets({ ledger })]);
  const now = run('now', algebra(), 'en');
  const before = structuredClone([now, s]);
  const links = findReuse(now, [s]);
  assert.deepEqual([now, s], before);
  assert.deepEqual(links, findReuse(now, [s, s]));
  const checked = links.find(l => l.kind === 'criterion');
  assert.equal(checked.target, assetKey(criterion));
  assert.match(checked.description, /F\(x,y\) = \[x ⋆ y\]/);
  assert.match(checked.description, /3 → 2 → 1/);
  assert.doesNotMatch(links.map(l => l.description).join(), /\p{Script=Han}|PRIVATE_MARKER/u);

  // Equal rows 0 and 1 can give different products, still in a single class.
  const right = findReuse(run('now', algebra([[0, 1], [0, 1]])), [s]);
  assert.ok(has(right, assetKey(criterion), 'criterion'));
  const blocked = [[0, 0, 1], [0, 0, 0], [0, 0, 0]];
  const failed = findReuse(run('now', algebra(blocked)), [s]);
  assert.deepEqual(evidence(failed), []);
  assert.match(failed.find(l => l.kind === 'gap').description, /F\(0,1\) = C_0 ≠ C_1 = F\(0,2\)/);
  const later = [[0, 0, 1, 0], [0, 0, 0, 0], [3, 3, 3, 3], [0, 0, 1, 0]];
  const obstruction = findReuse(run('later', algebra(later)), [s]);
  assert.match(obstruction.find(l => l.kind === 'gap').description, /第 2 次/);
  const inadmissible = run('now', algebra(makeTable(3,'truncated'), { requireUnit: true }));
  assert.deepEqual(evidence(findReuse(inadmissible, [s])), []);
});

test('the same criterion checks both B and df using the current exact kernel, including the zero-dimensional quotient', () => {
  const criterion = generalCriterion('en', []);
  const s = snapshot([criterion, ...ledgerAssets({ ledger: review(criterion) })]);
  const checked = findReuse(run('compatible', geometry()), [s]);
  assert.ok(has(checked, assetKey(criterion), 'criterion'));
  assert.match(checked[0].description, /dim K = 1/);
  assert.match(checked[0].description, /df.*良定义/);
  const bad = findReuse(run('obstructed', geometry(['1', '1/3']), 'en'), [s]);
  assert.deepEqual(evidence(bad), []);
  assert.match(bad[0].description, /k = \(-1\/2, 1\).*df\(k\) = -1\/6 ≠ df\(0\)/);
  assert.match(bad[0].description, /B is invariant/);
  const zero = { kind: 'geometry', geometry: { condition: 'symmetric', matrix: [[0]], df: [0] } };
  assert.equal(findReuse(run('zero', zero), [s])[0].kind, 'criterion');
  assert.deepEqual(evidence(findReuse(run('positive', geometry([1, '1/2'], 'positive')), [s])), []);
});

test('bound variables and functional hypotheses are matched by typed formula, including inherited and joint assumptions', () => {
  const alpha = 'forall f:G -> G. forall x:G. f(x) = x';
  const beta = 'forall u:G -> G. forall t:G. u(t) = t';
  const H = claim('H', problem(alpha));
  const K = claim('K', problem('Q'));
  const intermediate = claim('step', problem('P'));
  const target = claim('target', problem('R'));
  const ledger = { ...emptyLedger(), claims: [H, K, intermediate, target] };
  const a = route(ledger, 'upstream', intermediate, [assume(H)]);
  const b = route(ledger, 'final', target, [use(intermediate, a.id), assume(K)]);
  const items = ledgerAssets({ ledger });
  const s = snapshot(items);
  const current = run('joint', formal(problem('R', ['Q', beta])));
  const links = findReuse(current, [s]);
  assert.ok(has(links, routeKey(ledger,b), 'exact'));
  assert.match(links.find(l => l.kind === 'exact').description, /人工/);
  assert.doesNotMatch(JSON.stringify(links), /PRIVATE_MARKER/);
  for (const formulas of [[], [beta], ['Q'], ['Q', 'exists u:G -> G. forall t:G. u(t) = t']]) {
    const next = run('absent', formal(problem('R', formulas)));
    assert.ok(!has(findReuse(next, [s]), routeKey(ledger,b), 'exact'));
  }
  const asPremise = run('premise', formal(problem('Q', [alpha, 'P'])));
  assert.ok(has(findReuse(asPremise, [s]), routeKey(ledger,a), 'premise'));
  const filtered = items.filter(it => assetKey(it) !== routeKey(ledger,a));
  assert.deepEqual(evidence(findReuse(current, [snapshot(filtered)])), []);
  const changed = structuredClone(s);
  changed.assets.find(it => assetKey(it) === routeKey(ledger,a)).evidence = 'NOT-CLAIMED';
  assert.deepEqual(evidence(findReuse(current, [changed])), []);
  const challenged = { ...ledger, objections: [{ target: a.id, text: 'disputed', date: 'today' }] };
  assert.deepEqual(evidence(findReuse(current, [snapshot(ledgerAssets({ ledger: challenged }))])), []);
});

test('local approval is specific to one asset revision, project, immutable argument, and its actual conditions', () => {
  const criterion = generalCriterion('zh', []);
  const ledger = review(criterion);
  const records = ledgerAssets({ ledger });
  const now = run('now', algebra());
  const denied = assets => assert.deepEqual(evidence(findReuse(now, [snapshot(assets)])), []);
  denied([criterion, ...ledgerAssets({ ledger: review(generalCriterion('en', [])) })]);
  assert.deepEqual(evidence(findReuse(now, [snapshot([criterion], 'a'), snapshot(records, 'b')])), []);
  denied([criterion, ...records.map(a => ({ ...a, evidence: 'NOT-CLAIMED' }))]);
  denied([criterion, ...records.map(a => ({ ...a, body: 'rewritten after review' }))]);
  denied([criterion, ...records.map(a => ({ ...a, source: 'external [mcs:abc:def]' }))]);
  denied([{ ...criterion, version: 'new' }, ...records]);
  denied([{ ...criterion, body: 'unrelated argument' }, ...records]);
  denied([{ ...criterion, data: { ...criterion.data, scope: 'geometry' } }, ...records]);
  denied([criterion, ...records.filter(a => a.kind !== 'claim')]);
  const tampered = structuredClone(records);
  tampered.find(a => a.kind === 'proof').data.argument.text = 'edited after review';
  denied([criterion, ...tampered]);
  const stale = structuredClone(ledger);
  stale.routes[0].text += ' edited';
  const staleRecords = ledgerAssets({ ledger: stale });
  // A label-only upgrade cannot repair the digest or clear the objection.
  denied([criterion, ...staleRecords.map(a => ({ ...a, evidence: 'PROOF' }))]);
  const unreviewed = structuredClone(ledger);
  delete unreviewed.routes[0].human;
  denied([criterion, ...ledgerAssets({ ledger: unreviewed }).map(a => ({ ...a, evidence: 'PROOF' }))]);
  const extra = claim('extra', problem('Q'));
  const dependent = { ...emptyLedger(), claims: [...ledger.claims, extra] };
  route(dependent, 'requires-Q', ledger.claims[0], [assume(extra)]);
  denied([criterion, ...ledgerAssets({ ledger: dependent })]);
  const currentCriterion = generalCriterion('en', [runQuestion(now)]);
  denied([currentCriterion, ...ledgerAssets({ ledger: review(currentCriterion) })]);
});

test('real local replay is reusable only with a matching checker, target, signature, branch and used premises', async () => {
  const p = problem('Q', ['P', 'P -> Q', 'R']);
  const old = run('seed', formal(p));
  const trial = old.state.history[0];
  assert.deepEqual(trial.proof.used, ['H1', 'H2']);
  trial.receipt = await verifyResearchProof(p, trial.proof.bundle, REPO_ROOT);
  assert.equal(trial.receipt.status, 'passed');
  const checker = trial.receipt.checkerSha256;
  const proof = trialCertificate(old, trial, checker);
  const s = snapshot(runAssets(old, checker), 'mine');
  assert.equal(proof.evidence, 'PROOF');
  const current = run('current', formal(problem('Q', ['P', 'P -> Q'])), 'en');
  const links = findReuse(current, [s], checker);
  assert.ok(has(links, assetKey(proof), 'exact'));
  assert.equal(links[0].source, s.title);
  assert.equal(links[0].study, 'mine');
  assert.doesNotMatch(JSON.stringify(links), /PRIVATE_MARKER|\p{Script=Han}/u);
  assert.deepEqual(evidence(findReuse(old, [s], checker)), []);
  assert.deepEqual(evidence(findReuse(current, [s])), []);
  assert.deepEqual(evidence(findReuse(current, [s], 'wrong-checker')), []);
  for (const other of [
    problem('P', []), problem('Q', ['P']), problem('Q', ['P', 'P -> R']),
    { ...p, environment: 'other-branch' },
    { ...p, context: { ...context, signature: 'other-version' } },
    { ...p, context: { ...context, constants: context.constants.map(c => ({ ...c, background: 'different meaning' })) } },
  ]) {
    assert.deepEqual(evidence(findReuse(run('changed', formal(other)), [s], checker)), []);
  }
  for (const alter of [
    x => { x.evidence = 'NOT-CLAIMED'; }, x => { x.data.receipt.status = 'historical'; },
    x => { x.body = 'replaced'; }, x => { x.version = 'ext-stale'; },
    x => { x.data.receipt.problemDigest = 'different'; },
    x => { x.data.proof.used = []; },
    x => { x.data.proof.bundle.proofs.main.steps[0].rule = 'replaced'; },
  ]) {
    const edited = structuredClone(proof);
    alter(edited);
    assert.deepEqual(evidence(findReuse(current, [snapshot([edited])], checker)), []);
  }
  const premise = run('support', formal(problem('R', ['P', 'P -> Q', 'Q'])));
  assert.ok(has(findReuse(premise, [s], checker), assetKey(proof), 'premise'));
});

test('a checked ledger derivation is still tied to its premises and the verification runtime', async () => {
  const h = claim('a', problem('P'));
  const k = claim('b', problem('P -> Q'));
  const c = claim('c', problem('Q'));
  const ledger = { ...emptyLedger(), claims: [h, k, c] };
  const argument = derive(ledger, claimKey(c), [assume(h), assume(k)]);
  assert.ok(argument.proof.bundle);
  argument.receipt = await verifyResearchProof(argument.problem, argument.proof.bundle, REPO_ROOT);
  assert.equal(argument.receipt.status, 'passed');
  ledger.routes.push(argument);
  const checker = argument.receipt.checkerSha256;
  const s = snapshot(ledgerAssets({ ledger }, checker));
  const current = run('current', formal(problem('Q', ['P', 'P -> Q'])));
  assert.ok(has(findReuse(current, [s], checker), routeKey(ledger,argument,checker), 'exact'));
  assert.deepEqual(evidence(findReuse(current, [s], 'other-runtime')), []);
  assert.deepEqual(evidence(findReuse(run('changed', formal(problem('Q', ['P']))), [s], checker)), []);
});

test('at launch the live table controls descent, independent of absent or stale history and unrelated projects', () => {
  const criterion = generalCriterion('zh', ['q-archived@1']);
  const ledger = review(criterion);
  const records = [criterion, ...ledgerAssets({ ledger })];
  const current = run('fresh', algebra());
  current.state = startStudy(algebra(), 1, 'zh');
  assert.equal(current.state.history.length, 0);
  const local = snapshot(records, 'previous');
  const imported = snapshot(records.map(a => ({ ...a, source: 'external [mcs:x:y]' })), 'external');
  const unrelated = snapshot([{ ...criterion, data: { schema: 'mcs-factorization/1', scope: 'special' } }]);
  const approved = findReuse(current, [unrelated, imported, local]);
  assert.deepEqual(approved.map(l => [l.study, l.kind]), [['previous', 'criterion']]);
  const changed = run('edited', algebra());
  changed.state.input = algebra([[0, 0, 1], [0, 0, 0], [0, 0, 0]]);
  assert.deepEqual(evidence(findReuse(changed, [local])), []);
  const ambiguous = snapshot([...records, { ...criterion, body: secret }]);
  assert.deepEqual(evidence(findReuse(current, [ambiguous])), []);
  const malformed = structuredClone(records);
  const a = malformed.find(x => x.data?.argument);
  a.data.argument.text = { note: secret };
  assert.deepEqual(evidence(findReuse(current, [snapshot(malformed)])), []);
});

test('a kernel step can use a reviewed lemma, retaining exactly the open conditions of the full chain', async () => {
  const h = claim('h', problem('P'));
  const k = claim('k', problem('P -> Q'));
  const q = claim('q', problem('Q'));
  const r = claim('r', problem('R'));
  const ledger = { ...emptyLedger(), claims: [h, k, q, r] };
  const earlier = route(ledger, 'lemma', h, [assume(r)]);
  const argument = derive(ledger, claimKey(q), [use(h, earlier.id), assume(k)]);
  argument.receipt = await verifyResearchProof(argument.problem, argument.proof.bundle, REPO_ROOT);
  assert.equal(argument.receipt.status, 'passed');
  ledger.routes.push(argument);
  const checker = argument.receipt.checkerSha256;
  const s = snapshot(ledgerAssets({ ledger }, checker));
  const current = run('now', formal(problem('Q', ['R', 'P -> Q'])));
  const links = findReuse(current, [s], checker);
  assert.ok(has(links, routeKey(ledger,argument,checker), 'exact'));
  assert.match(links[0].description, /人工/);
  for (const formulas of [['P -> Q'], ['R'], ['P', 'P -> Q']]) {
    const next = run('new', formal(problem('Q', formulas)));
    assert.deepEqual(evidence(findReuse(next, [s], checker)), []);
  }
  assert.deepEqual(evidence(findReuse(current, [s], 'changed-checker')), []);
});

test('a definition needs its exact network, definition content and experiment, without inheriting the example', () => {
  for (const [key, oldSeed, nextSeed] of [
    ['row-equivalence', algebra(), algebra(makeTable(5, 'left'))],
    ['domain', geometry(), geometry([0, 0])],
    ['coverage', algebra(makeTable(3, 'left'), { goal: 'bound' }), algebra(makeTable(3, 'diagonal'), { goal: 'separate' })],
  ]) {
    const current = run('new', nextSeed);
    const assets = runAssets(run('earlier', oldSeed, 'en'));
    const asset = assets.find(a => a.data?.finding?.key === key);
    const isMatch = (r, entries) => has(findReuse(r, [snapshot(entries)]), assetKey(asset), 'premise');
    assert.ok(isMatch(current, assets));
    assert.equal(isMatch({ ...current, networkVersion: 'new-network' }, assets), false);
    assert.equal(isMatch(current, assets.filter(a => assetKey(a) !== asset.refs[0])), false);
    const edited = structuredClone(assets);
    edited.find(a => assetKey(a) === assetKey(asset)).data.finding.detail = secret;
    assert.equal(isMatch(current, edited), false);
    assert.equal(isMatch(current, assets.map(a => ({ ...a, evidence: 'NOT-CLAIMED' }))), false);
    assert.deepEqual(evidence(findReuse(current, [snapshot(assets)])), []);
  }
});

test('a countermodel on the edited branch overrides a conflicting human review', () => {
  const original = materialize(loadContentLibrary(), []);
  const branch = applyChange(original.network, unitChange(original.network, false));
  const form = emptyForm();
  form.algebra.requireUnit = false;
  form.algebra.table = makeTable(2, 'zero');
  const seed = seedOf(form, branch.network);
  assert.ok(seed.problem);
  const proposition = claim('altered', seed.problem);
  const ledger = { ...emptyLedger(), claims: [proposition] };
  const reviewed = route(ledger, 'mistaken', proposition);
  const s = snapshot(ledgerAssets({ ledger }));
  const links = findReuse(run('counterexample', seed), [s]);
  assert.ok(has(links, routeKey(ledger,reviewed), 'gap'));
  assert.match(links[0].description, /反驳/);
  const failsHypothesis = { ...seed, problem: { ...seed.problem, hypotheses: [{id: 'U', formula: 'forall x:G. mul(x)(e) = x'}] } };
  const declined = findReuse(run('different', failsHypothesis, 'en'), [s]);
  assert.deepEqual(evidence(declined), []);
  assert.match(declined[0].description, /fails the selected conditions/);
});

test('外部判据在接收者重新核对后可用，原机人工核对和导入稿自己的证据不随包迁移',async()=>{
  const {openResearchSnapshot,prepareResearchCopy,previewResearchChanges}=await import('../web/src/research/exchange.ts');
  const criterion=generalCriterion('zh',['origin@1']);
  const question={id:'origin',version:'1',kind:'question',refs:[],body:'quotient',title:'Q',evidence:'NOT-CLAIMED'};
  const empty=snapshot([],'new');
  empty.questionId='';
  const source=snapshot([question,criterion,...ledgerAssets({ledger:review(criterion)})],'origin');
  source.questionId='origin@1';
  const incoming=await openResearchSnapshot(source);
  const preview=await previewResearchChanges(empty,incoming);
  const copy=await prepareResearchCopy(empty,preview,preview.items.map(i=>i.key),incoming);
  const now=run('later',algebra());
  assert.deepEqual(evidence(findReuse(now,[copy])),[]);
  const localClaim={...claim('receiving',undefined,assetKey(criterion)),question:'origin@1',text:criterion.body};
  const local={...emptyLedger(),claims:[localClaim]};
  route(local,'receiving-route',localClaim);
  const checked=snapshot([...copy.assets,...ledgerAssets({ledger:local})]);
  assert.ok(has(findReuse(now,[checked]),assetKey(criterion),'criterion'));
  checked.assets.find(a=>a.id===criterion.id).body+='*';
  assert.deepEqual(evidence(findReuse(now,[checked])),[]);
});
