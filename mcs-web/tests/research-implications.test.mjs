import assert from 'node:assert/strict';
import test from 'node:test';
import { enumerateAlgebraTables, makeTable } from '../shared/research-algebra.mjs';
import { startStudy, stepStudy, workRemaining, addBudget, prioritize } from '../shared/research-run.mjs';
import { explainImplications } from '../shared/research-implications.mjs';

const algebra = (table, options = {}) => ({kind: 'algebra', algebra: {
  table, unit: 0, goal: 'bound', requireUnit: false, requireAssociative: false, ...options,
}});
const diagonal = n => algebra(makeTable(n, 'diagonal'));
const geometry = (matrix, df, condition = 'symmetric') => ({kind: 'geometry', geometry: {matrix, df, condition}});
const run = (seed, n, locale = 'zh') => {
  let state = startStudy(seed, n, locale);
  while (workRemaining(state)) state = stepStudy(state);
  return state;
};
// Each fixture row costs one actual trial. No invented measurements.
function paid(inputs, locale = 'zh') {
  const state = startStudy(inputs[0], inputs.length, locale);
  state.history = inputs.map((seed, index) => ({
    ...run(seed, 1, locale).history[0], index, parent: index ? 0 : null,
  }));
  return state;
}
const sameSet = (a, b) => a.length === b.length && a.every(k => b.includes(k));
function get(report, premises, conclusion) {
  const item = report.implications.find(r => sameSet(r.premises, premises) && conclusion === r.conclusion);
  assert.ok(item, premises.join(' + ') + ' ⇒ ' + conclusion);
  return item;
}
const H = 'twoColumns', K = 'binary', D = 'injective';

function audit(report) {
  const rules = new Map(report.rules.map(r => [r.key, r]));
  const findings = new Map(report.findings.map(f => [f.key, f]));
  assert.equal(rules.size, report.rules.length);
  assert.equal(findings.size, report.implications.length);
  const closed = new Set();
  function check(key, stack = []) {
    if (closed.has(key)) return;
    assert.ok(!stack.includes(key), 'cyclic finding ' + key);
    const f = findings.get(key);
    assert.ok(f, 'missing finding ' + key);
    for (const use of f.uses) check(use, [...stack, key]);
    closed.add(key);
  }
  for (const item of report.implications) {
    check(item.key);
    const f = findings.get(item.key);
    assert.equal(f.kind === 'proof', item.status === 'candidate');
    assert.equal(f.kind === 'counterexample', item.status === 'refuted');
    assert.equal(item.counterexamples.length > 0, item.status === 'refuted');
    assert.ok(item.basis.every(i => report.trials.includes(i)));
    assert.ok(item.counterexamples.every(i => item.basis.includes(i)));
    assert.ok(item.invalidated.every(k => rules.get(k)?.status === 'refuted' && !item.uses.includes(k)));
    assert.equal(item.status === 'conditional', item.assumes.length > 0);
    assert.deepEqual(item.uses, item.steps.map(s => s.rule));
    assert.deepEqual(item.assumes, item.steps.filter(s => s.temporary).map(s => s.rule));
    const known = new Set(item.premises);
    assert.ok(!known.has(item.conclusion));
    for (const step of item.steps) {
      const r = rules.get(step.rule);
      assert.ok(r && r.status !== 'refuted');
      assert.deepEqual(r.premises, step.premises);
      assert.equal(r.conclusion, step.conclusion);
      assert.ok(step.premises.every(p => known.has(p)));
      assert.ok(!known.has(step.conclusion));
      assert.equal(step.temporary, r.status === 'open');
      if (step.temporary) {
        assert.ok(!sameSet(item.premises, step.premises) || item.conclusion !== step.conclusion);
      }
      known.add(step.conclusion);
    }
    assert.equal(known.has(item.conclusion), ['candidate', 'conditional'].includes(item.status));
  }
}

test('H as a local atom survives rejection of its universal generalization, including after resume', () => {
  const state = run(diagonal(3), 1);
  const h = explainImplications(state);
  const pending = get(h, [D], H);
  assert.equal(pending.status, 'open');
  assert.deepEqual(pending.uses, []);
  const conditional = get(h, [D, K], 'fourBound');
  assert.equal(conditional.status, 'conditional');
  assert.equal(conditional.assumes.length, 1);
  assert.equal(conditional.steps[0].temporary, true);
  const pickDiagonal = (s, n) => s.queue.find(w => JSON.stringify(w.seed) === JSON.stringify(diagonal(n)));
  const four = stepStudy(prioritize(addBudget(state, 1), pickDiagonal(state, 4).key));
  assert.equal(four.history[1].facts.n, 4);
  const after = explainImplications(four);
  assert.deepEqual(get(after, [D], H).counterexamples, [1]);
  for (const x of [get(after, [D], 'squareBound'), get(after, [D, K], 'fourBound')]) {
    assert.equal(x.status, 'open');
    assert.deepEqual(x.invalidated, conditional.assumes);
    assert.deepEqual(x.uses, []);
  }
  const five = pickDiagonal(four, 5);
  const resumed = stepStudy(prioritize(addBudget(four, 1), five.key));
  assert.equal(resumed.history[2].facts.s, 4);
  const end = explainImplications(resumed);
  assert.deepEqual(end, explainImplications(JSON.parse(JSON.stringify(resumed))));
  assert.deepEqual(get(end, [D], H).counterexamples, [1, 2]);
  assert.deepEqual(get(end, [D], 'squareBound').counterexamples, [2]);
  assert.deepEqual(get(end, [D, K], 'fourBound').counterexamples, [2]);
  assert.match(get(end, [D], H).witness.join(' '), /#3 .*n = 5, k = 2, s = 4/);
  for (const r of [h, after, end]) {
    audit(r);
    for (const item of [get(r, [H], 'squareBound'), get(r, [H, K], 'fourBound'), get(r, [D], 'codingBound')]) {
      assert.equal(item.status, 'candidate');
      assert.deepEqual(item.invalidated, []);
      assert.deepEqual(item.assumes, []);
      assert.deepEqual(item.basis, item.conclusion === 'codingBound' ? r.trials : [0]);
    }
    assert.deepEqual(get(r, [H, K], 'fourBound').steps.map(s => s.conclusion), [D, 'codingBound', 'squareBound', 'fourBound']);
  }
});

test('positive definiteness and nonzero df are independent local premises, with exact zero spellings', () => {
  const state = paid([
    geometry([[2, 1], [1, 3]], ['1/3', '0.002']),
    geometry([[1, 0], [0, 1]], ['0/7', '−0.00e+12']),
    geometry([[1, 0], [0, -1]], [0, '1e-23']),
    geometry([[1, 0], [0, 0]], [0, 1]),
    geometry([[1, 0], [0, 0]], [1, 0]),
  ], 'en');
  const r = explainImplications(state);
  audit(r);
  assert.deepEqual(get(r, ['positive'], 'unique').steps.map(s => s.conclusion), ['regular', 'unique']);
  const ascent = get(r, ['positive', 'nonzeroDf'], 'ascent');
  assert.deepEqual(ascent.steps.map(s => s.conclusion), ['regular', 'unique', 'exists', 'nonzeroSolution', 'ascent']);
  assert.equal(ascent.status, 'candidate');
  assert.deepEqual(ascent.basis, [0]);
  assert.deepEqual(get(r, ['positive'], 'ascent').counterexamples, [1]);
  assert.deepEqual(get(r, ['regular', 'nonzeroDf'], 'ascent').counterexamples, [2]);
  assert.deepEqual(get(r, ['exists'], 'unique').counterexamples, [4]);
  assert.equal(get(r, ['descends'], 'exists').status, 'candidate');
  assert.ok(r.implications.every(i => i.conclusion !== 'ascent' || !i.basis.includes(3)||i.counterexamples.includes(3)));
  assert.doesNotMatch(JSON.stringify(r), /\p{Script=Han}/u);
});

// Inject only tentative Horn questions in the same format as induce. Their
// observations are measured afresh from the paid history, even for short basis lists.
function proposal(state, at, premises, conclusion, basis = [at], respondsTo) {
  state.history[at].findings.push({
    key: 'test-propose-' + [...premises, conclusion].join('-'),
    title: 'NON_PUBLIC_TITLE', detail: 'NON_PUBLIC_TEXT', kind: 'conjecture',
    rule: {premises, conclusion, basis, respondsTo},
  });
}

test('two unresolved Horn rules can combine with an independent manual step, then be withdrawn independently', () => {
  const left = algebra(makeTable(2, 'left'));
  const group = algebra(makeTable(2, 'cyclic'));
  const state = paid([left, group]);
  proposal(state, 1, [K], 'associative', [0, 1]);
  proposal(state, 1, ['associative', H], 'oneColumn', [0, 1]);
  const first = explainImplications(state);
  audit(first);
  const borrowed = get(first, [K, H], 'rightUnit');
  assert.equal(borrowed.status, 'conditional');
  assert.deepEqual(borrowed.basis, [0, 1]);
  assert.equal(borrowed.assumes.length, 2);
  assert.deepEqual(borrowed.steps.map(s => s.temporary), [true, true, false]);
  assert.equal(get(first, [K], 'associative').status, 'open');
  assert.equal(get(first, ['associative', H], 'oneColumn').status, 'open');
  assert.doesNotMatch(JSON.stringify(first), /NON_PUBLIC/);

  const interrupted = paid([left, group, algebra(makeTable(2, 'reverse'))]);
  interrupted.history[1] = state.history[1];
  const next = explainImplications(interrupted);
  audit(next);
  const blocked = get(next, [H, K], 'rightUnit');
  assert.equal(blocked.status, 'refuted');
  assert.deepEqual(blocked.invalidated, [borrowed.assumes[0]]);
  assert.deepEqual(blocked.counterexamples, [2]);
  assert.deepEqual(get(next, [K], 'associative').counterexamples, [2]);
  assert.equal(get(next, ['associative', H], 'oneColumn').status, 'open');
  assert.ok(next.implications.every(x => !x.uses.includes(borrowed.assumes[0])));
  assert.equal(get(next, ['associative', 'oneColumn'], 'rightUnit').status, 'candidate');
});

test('a joint premise is never split across trials, and adding premises can repair a rejected claim', () => {
  const input = paid([
    geometry([[1]], [1]),
    geometry([[-2]], [1]),
    geometry([[1]], [0]),
    geometry([[0]], [1]),
  ]);
  proposal(input, 0, ['regular'], 'ascent');
  proposal(input, 1, ['regular', 'positive'], 'ascent', [0], 0);
  proposal(input, 2, ['positive', 'regular', 'nonzeroDf'], 'ascent', [0], 1);
  proposal(input, 3, ['regular', 'positive', 'nonzeroDf'], 'ascent', [0], 2);
  proposal(input, 3, ['nonzeroDf'], 'ascent', [3]);
  const r = explainImplications(input);
  audit(r);
  assert.deepEqual(get(r, ['regular'], 'ascent').counterexamples, [1, 2]);
  assert.deepEqual(get(r, ['positive','regular'], 'ascent').counterexamples, [2]);
  const fixed = get(r, ['positive', 'regular', 'nonzeroDf'], 'ascent');
  assert.equal(fixed.status, 'candidate');
  assert.deepEqual(fixed.assumes, []);
  assert.deepEqual(fixed.basis, [0]);
  const origins = r.rules.find(rule => sameSet(rule.premises, fixed.premises) && rule.conclusion === 'ascent');
  assert.deepEqual(origins.trials, [2, 3]);
  assert.deepEqual(origins.respondsTo, [1, 2]);
  const unguarded = get(r, ['nonzeroDf'], 'ascent');
  assert.deepEqual(unguarded.basis, [0, 1, 3]);
  assert.deepEqual(unguarded.counterexamples, [1, 3]);
  const neverTogether = explainImplications(paid([geometry([[1]], [0]), geometry([[-2]], [1])]));
  const theorem = get(neverTogether, ['positive', 'nonzeroDf'], 'ascent');
  assert.deepEqual(theorem.basis, []);
  assert.equal(theorem.status, 'candidate');
  assert.ok(theorem.gaps.length);
});

test('cycles, future references, unknown predicates and tautological rules supply no proof', () => {
  const state = paid([algebra(makeTable(2, 'left')), algebra(makeTable(2, 'cyclic'))], 'en');
  proposal(state, 1, ['associative'], K, [0, 1]);
  proposal(state, 1, [K], 'associative', [0, 1]);
  proposal(state, 1, [H, K], K);
  proposal(state, 0, [D], 'oneColumn', [1]);
  proposal(state, 1, ['unknown'], 'associative');
  proposal(state, 1, [K], 'constructor');
  proposal(state, 1, [], H);
  const r = explainImplications(state);
  audit(r);
  assert.equal(get(r, [K], 'associative').status, 'open');
  assert.equal(get(r, ['associative'], K).status, 'open');
  assert.ok(!r.rules.some(rule => rule.conclusion === 'constructor' || rule.premises.includes('unknown')));
  assert.ok(!r.rules.some(rule => rule.premises.includes(rule.conclusion)));
  assert.equal(get(r, [D], 'oneColumn').status, 'open');
  assert.match(r.gaps.join(' '), /self-reference/);
  assert.doesNotMatch(JSON.stringify(r), /\p{Script=Han}/u);
});

test('history alone supplies the evidence, with no queue reads, new examples or changes to the state', () => {
  const state = run(diagonal(3), 1);
  const before = structuredClone(state);
  Object.defineProperty(state, 'queue', {get() { throw Error('frontier inspected'); }});
  const frozen = value => {
    if (!value || typeof value !== 'object') return;
    Object.freeze(value);
    Object.values(value).forEach(frozen);
  };
  frozen(state.history);
  const r = explainImplications(state);
  assert.deepEqual(r.trials, [0]);
  assert.deepEqual(state.history, before.history);
  assert.deepEqual(r, explainImplications(before));
  assert.deepEqual(get(r, [D], H).counterexamples, []);
  assert.deepEqual(get(r, [D], 'oneColumn').counterexamples, [0]);
  assert.ok(r.implications.every(item => item.counterexamples.every(i => i === 0)));
  assert.doesNotMatch(JSON.stringify(r), /"(receipt|certificate|bundle|verified|PROOF)"/);
  assert.equal(state.budget, 1);
  const empty = explainImplications(startStudy(diagonal(5), 2));
  assert.deepEqual(empty.implications, []);
  assert.deepEqual(empty.trials, []);
  assert.ok(empty.gaps.length);
  const formal = {kind: 'formal', problem: {context: {signature: 'test/1', bases: ['o'], constants: [{name:'P', type:'o'}]}, goal: 'P -> P'}};
  const proof = run(formal, 1);
  assert.ok(proof.history[0].proof.bundle);
  assert.equal(explainImplications(proof).findings.length, 0);
  const mixed = {...before, budget: 2, history: [...before.history, {...proof.history[0], index: 1, parent: 0}]};
  assert.deepEqual(explainImplications(mixed), r);
  assert.throws(() => explainImplications({...before, budget: 0}), /试验/);
  assert.throws(() => explainImplications({...before, locale: 'en', history: [null]}), /Invalid trial/);
});

test('distinct admissible structures only, with nonsemigroups, infinite separation and zero-column cases', () => {
  const a = makeTable(3, 'diagonal');
  const z = makeTable(3, 'zero');
  const state = paid([
    algebra(a), algebra(a, {unit: 1, goal: 'injective'}), algebra(z, {requireUnit: true}),
    algebra(z, {goal: 'quotient'}), algebra([[0]]), diagonal(4),
  ]);
  proposal(state, 5, [K], 'nilpotent', [0, 5]);
  const r = explainImplications(state);
  audit(r);
  assert.deepEqual(r.trials, [0, 3, 4, 5]);
  assert.deepEqual(get(r, [D], 'codingBound').basis, [0, 4, 5]);
  assert.deepEqual(get(r, [H], 'squareBound').basis, [0, 4]);
  assert.deepEqual(get(r, [H, K], 'fourBound').basis, [0]);
  assert.deepEqual(get(r, ['nilpotent'], 'fullDepth').counterexamples, [3]);
  assert.equal(get(r, [K], 'nilpotent').status, 'refuted');
  assert.deepEqual(get(r, [K], 'nilpotent').basis, [0,5]);
  assert.deepEqual(get(r, [K], 'nilpotent').counterexamples, [0,5]);
  const negative = [[-1]];
  const only = explainImplications(paid([geometry(negative, [1], 'positive')]));
  assert.deepEqual(only.trials, []);
  assert.deepEqual(only.implications, []);
  const switched = explainImplications(paid([
    geometry(negative, [1], 'positive'), geometry(negative, [1]), geometry(negative, [1], 'nondegenerate'),
  ]));
  assert.deepEqual(switched.trials, [1]);
  assert.deepEqual(get(switched, ['regular'], 'ascent').counterexamples, [1]);
});

test('actual induced findings across repeated updates retain their origin and exact measured counterexamples', () => {
  for (const seed of [diagonal(3), geometry([[1,0],[0,0]], [1,0])]) {
    let state = startStudy(seed, 64);
    let proposals = 0;
    const rejected = new Set();
    while (workRemaining(state)) {
      state = stepStudy(state);
      const trial = state.history.at(-1);
      const r = explainImplications(state);
      audit(r);
      for (const f of trial.findings.filter(f => f.rule)) {
        proposals++;
        const rule = r.rules.find(x => x.conclusion === f.rule.conclusion && sameSet(x.premises, f.rule.premises));
        assert.ok(rule?.trials.includes(trial.index), f.key);
        if (f.rule.respondsTo !== undefined) assert.ok(rule.respondsTo.includes(f.rule.respondsTo));
        const measured = r.trials.filter(i => f.rule.premises.every(p => state.history[i].facts[p] === true) &&
          state.history[i].facts[f.rule.conclusion] === false);
        assert.deepEqual(rule.counterexamples, measured);
        if (f.kind === 'counterexample') assert.equal(rule.status, 'refuted');
      }
      for (const rule of r.rules) if (rule.status === 'refuted') rejected.add(rule.key);
      assert.ok(r.implications.every(i => i.uses.every(key => !rejected.has(key))));
    }
    assert.ok(proposals > 4);
  }
});

test('manual algebra rules on every table of orders one and two, plus non-preset tables through order ten', () => {
  const tables = [...enumerateAlgebraTables(1), ...enumerateAlgebraTables(2)];
  let random = 2819;
  for (let n = 3; n <= 10; ++n) {
    for (let trial = 0; trial < 3; ++trial) {
      const k = trial === 0 ? 2 : n;
      tables.push(Array.from({length: n}, () => Array.from({length: n}, () => {
        random = random * 16807 % 2147483647;
        return random % k;
      })));
    }
  }
  const state = paid(tables.map(table => algebra(table)));
  const r = explainImplications(state);
  audit(r);
  assert.equal(r.trials.length, 17 + 8 * 3);
  for (const raw of r.rules.filter(r => r.origin === 'manual')) assert.equal(raw.status, 'candidate', raw.title);
  // Independent exhaustive subset search for each witness used by a numerical claim.
  for (const [i, table] of tables.entries()) {
    const n = table.length, k = new Set(table.flat()).size;
    let s = Infinity;
    for (let mask = 0; mask < 2 ** n; mask++) {
      const cols = table[0].map((_, j) => j).filter(j => mask & (1 << j));
      if (cols.length >= s) continue;
      const words = table.map(row => cols.map(j => row[j]).join(','));
      if (new Set(words).size === n) s = cols.length;
    }
    assert.equal(get(r, [D], H).counterexamples.includes(i), s !== Infinity && s > 2);
    assert.equal(get(r, [D], 'codingBound').basis.includes(i), s !== Infinity);
    assert.equal(get(r, [D], 'squareBound').counterexamples.includes(i), s !== Infinity && n > k ** 2);
    assert.equal(get(r, [H, K], 'fourBound').basis.includes(i), s <= 2 && k === 2);
  }
});

test('small symmetric matrices and covectors agree with independent determinant and quadratic-form checks', () => {
  const inputs = [];
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) {
    for (const df of [[0,0], [1,0], [0,1], [-1,2]]) inputs.push(geometry([[a,b],[b,c]], df));
  }
  const r = explainImplications(paid(inputs, 'en'));
  audit(r);
  assert.equal(r.trials.length, 108);
  assert.ok(r.rules.filter(x => x.origin === 'manual').every(x => x.status === 'candidate'));
  const negative = get(r, ['regular', 'nonzeroDf'], 'ascent');
  const positive = get(r, ['positive', 'nonzeroDf'], 'ascent');
  for (const [i, {geometry: {matrix: [[a,b],[,c]], df: [x,y]}}] of inputs.entries()) {
    const det = a*c - b*b, nonzero = x !== 0 || y !== 0;
    assert.equal(positive.basis.includes(i), nonzero && a > 0 && det > 0);
    assert.equal(negative.basis.includes(i), nonzero && det !== 0);
    assert.equal(negative.counterexamples.includes(i),
      nonzero && det !== 0 && (c*x*x - 2*b*x*y + a*y*y) * det <= 0);
  }
});

test('a third Horn step may introduce another local condition beyond the first pair', () => {
  const state = paid([algebra(makeTable(3, 'truncated'), {goal: 'quotient'})]);
  proposal(state, 0, [K], 'multiple');
  proposal(state, 0, ['multiple', 'fullDepth'], 'associative');
  proposal(state, 0, ['associative', 'fourBound'], 'nilpotent');
  const r = explainImplications(state);
  audit(r);
  const result = get(r, [K, 'fullDepth', 'fourBound'], 'nilpotent');
  assert.equal(result.status, 'conditional');
  assert.equal(result.assumes.length, 3);
  assert.deepEqual(result.steps.map(s => s.conclusion), ['multiple', 'associative', 'nilpotent']);
  assert.deepEqual(result.basis, [0]);
});

test('自拟猜想可撤去最后一项，逐项标出新反例、排除的见证和零样本',()=>{
  const table=paid([diagonal(3),diagonal(5),algebra(makeTable(3,'left')),algebra(makeTable(3,'zero'))]);
  const initial=structuredClone(table);
  const report=explainImplications(table,{premises:['injective','binary'],conclusion:H});
  const original=get(report,['injective','binary'],H);
  assert.equal(report.inquiry.key,original.key);
  assert.deepEqual(original.counterexamples,[1]);
  const repair=report.inquiry.changes.find(c=>c.property==='rightUnit');
  assert.deepEqual(repair.excluded,[1]);
  assert.equal(repair.basis,0);
  assert.equal(repair.remove,false);
  const plain=explainImplications(table,{premises:[],conclusion:'injective'});
  assert.match(get(plain,[],'injective').title,/^⊤/);
  assert.deepEqual(get(plain,[],'injective').counterexamples,[3]);
  const columns=explainImplications(table,{premises:['injective'],conclusion:H});
  const unit=columns.inquiry.changes.find(c=>c.property==='rightUnit');
  assert.equal(unit.basis,1);
  assert.deepEqual(unit.excluded,[1]);
  assert.deepEqual(columns.inquiry.changes.find(c=>c.property==='injective').gained,[3]);
  for(const query of [null,{premises:['injective'],conclusion:'injective'},{premises:[H,H],conclusion:K},
    {premises:['abc'],conclusion:'injective'},{premises:[],conclusion:'constructor'}])assert.throws(()=>explainImplications(table,query));
  assert.deepEqual(table,initial);
});

test('几何自拟猜想比较撤去正定与撤去非零微分的不同损失，有限样本不自动成证',()=>{
  const state=paid([geometry([[1]],[1]),geometry([[-1]],[1]),geometry([[1]],[0]),geometry([[0]],[1])]);
  const report=explainImplications(state,{premises:['positive','nonzeroDf'],conclusion:'ascent'});
  const {changes}=report.inquiry;
  assert.deepEqual(changes.find(c=>c.property==='positive').gained,[1,3]);
  assert.deepEqual(changes.find(c=>c.property==='nonzeroDf').gained,[2]);
  const target=get(report,['positive','nonzeroDf'],'ascent');
  assert.equal(target.status,'candidate');
  assert.deepEqual(target.basis,[0]);
  assert.equal(get(report,['positive'],'ascent').status,'refuted');
  assert.deepEqual(get(report,['positive'],'ascent').counterexamples,[2]);
  assert.ok(!target.assumes.length);
});
