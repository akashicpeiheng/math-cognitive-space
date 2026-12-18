import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyzeGradientLinearity as analyze } from '../shared/research-geometry-general.mjs';
import { analyzeGeometry, verifyGeometryCertificate } from '../shared/research-geometry.mjs';
import { matchCertificate, proveResearch } from '../shared/research-logic.mjs';
import { startStudy, stepStudy } from '../shared/research-run.mjs';
import { gradientAssets, gradientLedger } from '../web/src/research/followups.ts';
import { auditLedger, emptyLedger, statement } from '../web/src/research/evidence.ts';

const input = (matrix, df, condition = 'symmetric') => ({ matrix, df, condition });
const singular = [[1, 0], [0, 0]];
const coupled = [[1, 1], [1, 1]];
const mixed = [[0, 1], [1, 0]];
const fact = (r, key) => r.findings.find(f => f.key === key);
const range = n => Array.from({ length: n }, (_, i) => i);

test('不定型也保持向量解的加法和数乘，区分两个组合顺序', () => {
  const r = analyze(input(mixed, ['1/3', -2], 'nondegenerate'), ['.5', '3/4'], '−1.50');
  assert.equal(r.admissible, true);
  assert.equal(r.space, 'vector');
  assert.equal(r.scalar, '-3/2');
  assert.deepEqual(r.directions.map(h => h.vector), [['0', '1'], ['1', '0']]);
  assert.deepEqual(r.directions.map(h => h.image), r.projection);
  const expected = {
    first: ['-2', '1/3'], second: ['3/4', '1/2'], sum: ['-5/4', '5/6'],
    scaledFirst: ['3', '-1/2'], scaledSecond: ['-9/8', '-3/4'],
    combination: ['-25/8', '-5/12'], swappedCombination: ['15/4', '0'],
  };
  for (const [key, w] of Object.entries(expected)) {
    const e = r.equations[key];
    assert.equal(e.solution, 'unique');
    assert.deepEqual(e.particular, w);
    assert.deepEqual(e.image, [w[1], w[0]]);
    assert.deepEqual(e.image, e.df);
    assert.equal(e.shifted, null);
  }
  for (const [key, check] of Object.entries(r.checks)) {
    assert.equal(check.status, 'vector');
    assert.equal(check.holds, true);
    assert.deepEqual(check.candidate.vector, expected[key]);
    assert.equal(check.candidate.sameVector, true);
    assert.equal(check.shiftedCandidate, null);
  }
  assert.equal(r.coefficientLocus.kind, 'all');
});

test('全 1 型的非坐标核允许改变代表元，不能把解类相等加强为任意向量相等', () => {
  const r = analyze(input(coupled, [1, 1]), ['2', '2'], '-1/3');
  assert.equal(r.space, 'quotient');
  assert.deepEqual(r.kernel, [['-1', '1']]);
  assert.deepEqual(r.projection, [['1', '1']]);
  assert.deepEqual(r.equations.first.shifted.vector, ['0', '1']);
  assert.deepEqual(r.equations.second.shifted.vector, ['0', '2']);
  const e = r.equations.combination, c = r.checks.combination;
  assert.equal(c.status, 'quotient');
  assert.equal(c.holds, true);
  assert.deepEqual(e.particular, ['1/3', '0']);
  assert.deepEqual(c.shiftedCandidate.vector, ['0', '1/3']);
  assert.equal(c.shiftedCandidate.sameVector, false);
  assert.equal(c.shiftedCandidate.sameClass, true);
  assert.deepEqual(c.shiftedCandidate.coordinates, ['1/3']);
  assert.deepEqual(c.shiftedCandidate.image, e.df);
  assert.deepEqual(e.shifted.coordinates, e.coordinates);
  assert.ok(fact(r, 'representatives').witness.length >= 4);
  // A special coefficient can also make both representative changes cancel.
  const cancelled = analyze(input(coupled, [1, 1]), ['2', '2'], '-1/2');
  assert.equal(cancelled.checks.combination.shiftedCandidate.sameVector, true);
  assert.equal(cancelled.checks.combination.status, 'quotient');
});

test('单个原式无解时非零倍不能消除障碍，零倍可以使目标有解但不能计算 0S(β)', () => {
  const seed = input(singular, [1, 0]);
  const nonzero = analyze(seed, ['0', '1'], '2');
  assert.equal(nonzero.equations.combination.solution, 'none');
  assert.deepEqual(nonzero.equations.combination.contradiction, { vector: ['0', '1'], value: '2' });
  assert.equal(nonzero.checks.scaledFirst.holds, true);
  assert.equal(nonzero.checks.scaledSecond.holds, null);
  assert.equal(nonzero.coefficientLocus.value, '0');
  const r = analyze(seed, ['0', '1'], '-0.0');
  assert.deepEqual(r.equations.scaledSecond.particular, ['0', '0']);
  assert.deepEqual(r.equations.combination.particular, ['1', '0']);
  assert.equal(r.equations.swappedCombination.solution, 'none');
  assert.deepEqual(r.checks.combination.missing, ['second']);
  for (const key of ['scaledSecond', 'combination', 'sum']) {
    assert.equal(r.checks[key].status, 'outside-domain');
    assert.equal(r.checks[key].candidate, null);
    assert.equal(r.checks[key].shiftedCandidate, null);
    assert.equal(r.checks[key].holds, null);
  }
  assert.equal(fact(r, 'domain-recovery').kind, 'counterexample');
  const reversed = analyze(input(singular, [0, 1]), ['1', '0'], '0');
  assert.equal(reversed.coefficientLocus.kind, 'none');
  assert.equal(reversed.equations.swappedCombination.solution, 'affine');
  assert.equal(reversed.checks.swappedCombination.holds, null);
  assert.equal(reversed.checks.scaledSecond.holds, true);
});

test('两个无解微分的障碍可以抵消，求出尚未选取的唯一可行系数并复核其解', () => {
  const seed = input(singular, [1, 1]);
  const r = analyze(seed, ['3', '-2'], '5');
  assert.equal(r.equations.combination.solution, 'none');
  const locus = r.coefficientLocus;
  assert.equal(locus.kind, 'single');
  assert.equal(locus.value, '1/2');
  assert.deepEqual(locus.atValue.particular, ['5/2', '0']);
  assert.deepEqual(locus.atValue.image, ['5/2', '0']);
  const hit = analyze(seed, ['3', '-2'], locus.value);
  assert.equal(hit.equations.first.solution, 'none');
  assert.equal(hit.equations.second.solution, 'none');
  assert.deepEqual(hit.equations.combination.particular, locus.atValue.particular);
  assert.deepEqual(hit.checks.combination.missing, ['first', 'second']);
  assert.equal(hit.checks.combination.holds, null);
  assert.equal(hit.formal.applicable, false);
  assert.equal(hit.formal.premises.find(p => p.id === 'target').evidence, 'finite');
  assert.equal(hit.formal.premises.filter(p => p.evidence === 'missing').length, 2);
});

test('必须检查所有核方向，第二个障碍可以排除第一个方向给出的系数', () => {
  const A = [[0, 0, 0, 0], [0, 0, 1, 2], [0, 1, 3, 6], [0, 2, 6, 12]];
  const r = analyze(input(A, [1, 1, 2, 5]), ['-1', '0', '0', '-2'], '1');
  assert.deepEqual(r.kernel, [['1', '0', '0', '0'], ['0', '0', '-2', '1']]);
  assert.deepEqual(r.equations.first.kernelEvaluations, ['1', '1']);
  assert.deepEqual(r.equations.combination.kernelEvaluations, ['0', '-1']);
  assert.equal(r.coefficientLocus.kind, 'none');
  assert.deepEqual(r.equations.combination.contradiction.vector, r.kernel[1]);
  const compatible = analyze(input(A, [0, 1, 2, 4]), ['0', '3', '5', '10'], '2');
  assert.deepEqual(compatible.equations.combination.coordinates, ['-9', '7']);
  assert.deepEqual(compatible.checks.combination.shiftedCandidate.vector, ['1', '-9', '3', '2']);
  assert.deepEqual(compatible.checks.combination.shiftedCandidate.image, ['0', '7', '12', '24']);
});

test('零型保留空坐标解类，不能把 [] 当成无解', () => {
  const r = analyze(input([[0]], [0]), ['0'], '0');
  assert.equal(r.rank, 0);
  assert.deepEqual(r.directions, []);
  assert.equal(r.coefficientLocus.kind, 'all');
  for (const e of Object.values(r.equations)) {
    assert.deepEqual(e.particular, ['0']);
    assert.deepEqual(e.coordinates, []);
    assert.deepEqual(e.shifted.coordinates, []);
  }
  const blocked = analyze(input([[0]], [2]), ['-1'], '2');
  assert.equal(blocked.equations.first.coordinates, null);
  assert.deepEqual(blocked.equations.combination.coordinates, []);
  assert.equal(blocked.checks.combination.holds, null);
});

test('输入的 32 位上限不会截断中间结果，分母超过输入范围时仍保留精确值', () => {
  const p = 10n ** 31n + 1n, q = p + 1n;
  const r = analyze(input([['1/3']], [String(p)]), [String(q)], String(p));
  const n = p + p * q;
  assert.equal(r.equations.combination.df[0], String(n));
  assert.equal(r.checks.combination.candidate.vector[0], String(n * 3n));
  const small = analyze(input([[1]], ['1/' + p]), ['1/' + q], '1');
  assert.equal(small.equations.sum.particular[0], (p + q) + '/' + (p * q));
  const huge = analyze(input([[0]], [String(p)]), ['1/' + q], '0');
  assert.equal(huge.coefficientLocus.value, String(-p * q));
  assert.deepEqual(huge.coefficientLocus.atValue.df, ['0']);
});

test('1 至 8 维的七条方程均与直接消元及独立证书复核一致', () => {
  let count = 0;
  for (let n = 1; n <= 8; n++) {
    const indices = range(n);
    const matrices = [
      indices.map(i => indices.map(j => i + j === n - 1 ? 1 : 0)),
      indices.map(i => indices.map(j => (i + 1) * (j + 1))),
      indices.map(i => indices.map(j => '1/' + (i + j + 1))),
    ];
    for (const matrix of matrices) {
      const a = matrix[n - 1];
      for (const b of [matrix[0].map(String), indices.map(i => String(i - 3))]) {
        const r = analyze(input(matrix, a), b, '-2/7');
        for (const eq of Object.values(r.equations)) {
          const seed = input(matrix, eq.df);
          const direct = analyzeGeometry(seed);
          assert.equal(verifyGeometryCertificate(seed, direct), true);
          assert.equal(eq.solution, direct.solution);
          assert.deepEqual(eq.particular, direct.particular);
          assert.deepEqual(eq.coordinates, direct.quotient.coordinates);
          assert.deepEqual(eq.kernelEvaluations, direct.certificate.kernelEvaluations);
          assert.deepEqual(eq.contradiction, direct.contradiction);
          count++;
        }
      }
    }
  }
  assert.equal(count, 336);
});

test('目标可直接提交给 proveResearch，所有五条假设实际参与，去掉任一条后旧证书失配', () => {
  for (const [matrix, W] of [[mixed, 'Vector'], [coupled, 'Class']]) {
    const r = analyze(input(matrix, [1, 1]), ['2', '2'], '-1/3');
    const { problem, formal } = r;
    assert.equal(formal.applicable, true);
    assert.equal(formal.status, 'not-run');
    assert.ok(problem.context.bases.includes(W));
    assert.equal(problem.context.constants.find(c => c.name === 'z').type, W);
    assert.deepEqual(formal.premises.map(h => h.id), problem.hypotheses.map(h => h.id));
    assert.equal(problem.hypotheses.some(h => h.formula === problem.goal), false);
    const proof = proveResearch(problem);
    assert.equal(proof.status, 'candidate', proof.reason);
    assert.deepEqual(proof.used, ['combine', 'first', 'second', 'target', 'unique']);
    assert.ok(proof.steps.some(s => s.rule === 'all_e'));
    assert.ok(proof.steps.some(s => s.rule === 'imp_e'));
    // Structural match only. No kernel replay and no inferred geometry axioms.
    assert.equal(matchCertificate(problem, proof.bundle).ok, true);
    for (const h of problem.hypotheses) {
      const weakened = { ...problem, hypotheses: problem.hypotheses.filter(x => x !== h) };
      assert.equal(matchCertificate(weakened, proof.bundle).ok, false);
      assert.notEqual(proveResearch(weakened).status, 'candidate');
    }
    const other = analyze(input(matrix, [1, 1]), ['2', '2'], '2');
    assert.equal(matchCertificate(other.problem, proof.bundle).ok, false);
    assert.equal(matchCertificate({ ...problem, goal: 'u = z' }, proof.bundle).ok, false);
    assert.equal(r.manualProof.status, 'manual-candidate');
    assert.equal(r.formal.status, 'not-run');
    assert.ok(r.formal.gaps.length > 0);
  }
});

test('抽象推导候选不能为无解常元提供解释，也不会使失败的条件成立', () => {
  const r = analyze(input(singular, [1, 1]), ['3', '-2'], '1/2');
  assert.equal(r.equations.combination.solution, 'affine');
  assert.equal(proveResearch(r.problem).status, 'candidate');
  assert.equal(r.formal.applicable, false);
  assert.deepEqual(r.formal.premises.filter(h => h.evidence === 'missing').map(h => h.id), ['first', 'second']);
  const excluded = analyze(input(mixed, [1, 0], 'positive'), ['0', '1'], '1');
  assert.equal(excluded.admissible, false);
  assert.equal(excluded.checks.sum.status, 'vector');
  assert.equal(excluded.formal.applicable, false);
  assert.match(fact(excluded, 'condition').detail, /不成立/);
  assert.equal(fact(excluded, 'bridges').kind, 'gap');
});

test('证据依赖闭合，人工证明不把有限结果当前提，定义引用能定位版本与声明', () => {
  const r = analyze(input(coupled, [1, 1]), ['1', '1'], '3/8');
  const seen = new Map();
  for (const f of r.findings) {
    assert.match(f.key, /^[A-Za-z][A-Za-z0-9-]*$/);
    assert(!seen.has(f.key));
    assert(f.title && f.detail);
    for (const key of f.uses ?? []) {
      assert(seen.has(key), key);
      if (f.kind === 'proof') assert(['definition', 'proof'].includes(seen.get(key)));
    }
    seen.set(f.key, f.kind);
  }
  for (const premise of r.formal.premises) for (const key of premise.uses) assert(seen.has(key));
  assert.deepEqual(r.manualProof.steps.map(s => s.key), r.findings.filter(f => f.kind === 'proof').map(f => f.key));
  assert.match(fact(r, 'linear-law').detail, /任意方向/);
  assert.equal(r.references.length, 3);
  for (const ref of r.references) {
    const markdown = readFileSync(new URL('../../' + ref.path, import.meta.url), 'utf8');
    const doc = JSON.parse(markdown.match(/^`{4}mcs-object\s*([\s\S]*?)\s*`{4}/u)[1]);
    assert.equal(doc.id, ref.id);
    assert.equal(doc.version, ref.version);
    const anchor = doc.declarations.find(d => d.id === ref.anchor);
    assert.equal(anchor.status, ref.status);
    assert.ok(anchor.source.includes(ref.symbol));
  }
});

test('输出可重放且可序列化，语言只改变说明，输入保持不变', () => {
  const seed = Object.freeze(input(Object.freeze([Object.freeze([1, 0]), Object.freeze([0, 0])]),
    Object.freeze([1, '1/2'])));
  const beta = Object.freeze(['0', '1/3']);
  const zh = analyze(seed, beta, '−1.50');
  const en = analyze(seed, beta, '-3/2', 'en');
  assert.deepEqual(zh.problem, en.problem);
  assert.deepEqual(zh.equations, en.equations);
  assert.deepEqual(zh.checks, en.checks);
  assert.deepEqual(zh.findings.map(f => f.key), en.findings.map(f => f.key));
  assert.doesNotMatch(JSON.stringify(en), /\p{Script=Han}/u);
  assert.deepEqual(JSON.parse(JSON.stringify(zh)), analyze(seed, beta, '-1.5', 'zh'));
  zh.problem.context.constants[0].background = 'changed';
  zh.equations.first.df[0] = '0';
  assert.deepEqual(en.problem, analyze(seed, beta, '-1.5').problem);
  assert.deepEqual(seed.df, [1, '1/2']);
});

test('错误维度、稀疏数组、非法数值和超限输入均在本地拒绝', () => {
  const seed = input(singular, [1, 0]);
  for (const [beta, c] of [
    [[], '1'], [null, '1'], [Array(2), '1'], [['1', '1/0'], '2'], [[0, '1'], '2'],
    ...[null, 1, '', '1/0', '1.5/2', '1e99999999', '1'.repeat(81), '1/'.repeat(2), 'NaN'].map(v => [['0', '0'], v]),
  ]) {
    assert.throws(() => analyze(seed, beta, c), /\p{Script=Han}/u);
    assert.throws(() => analyze(seed, beta, c, 'en'), e => !/\p{Script=Han}/u.test(e.message) && /[a-z]/.test(e.message));
  }
  assert.throws(() => analyze(seed, ['0', '0'], '1', 'fr'), /zh.*en/);
  assert.throws(() => analyze(input([[1, 1], [0, 0]], [0, 1]), ['1', '1'], '1', 'en'), /symmetric/);
  assert.throws(() => analyze(seed, ['1', '2'], '1/0', 'en'), /c has a zero denominator/);
});

test('一致的代表元选择也可能不可加，失败见证与最初两个微分的可解性无关', () => {
  const r = analyze(input(coupled, [1, 0]), ['0', '1'], '1');
  assert.equal(r.equations.first.solution, 'none');
  assert.equal(r.equations.second.solution, 'none');
  const { atZero, sum } = r.sectionCounterexample;
  assert.deepEqual(atZero.vector, ['-1', '1']);
  assert.deepEqual(sum.vector, ['-2', '2']);
  assert.deepEqual(atZero.coordinates, ['0']);
  assert.deepEqual(sum.coordinates, ['0']);
  assert.deepEqual(atZero.image, ['0', '0']);
  assert.deepEqual(sum.image, ['0', '0']);
  assert.equal(fact(r, 'section-counterexample').kind, 'counterexample');
  assert.equal(fact(r, 'section-law').kind, 'proof');
  assert.equal(analyze(input(mixed, [1, 0]), ['0', '1'], '1').sectionCounterexample, null);
});

test('方向取值可逐项核对，不能仅靠补空间上的取值假定原式可解', () => {
  const r = analyze(input([[2, 0], [0, 0]], ['1/3', 1]), ['4', '-2'], '1/2');
  assert.deepEqual(r.directions, [{
    vector: ['1/2', '0'], image: ['1', '0'], firstValue: '1/6', secondValue: '2', combinationValue: '7/6',
  }]);
  assert.equal(r.equations.first.coordinates, null);
  assert.equal(r.equations.second.coordinates, null);
  assert.deepEqual(r.equations.combination.coordinates, ['7/6']);
});

function recorded(geometry, locale = 'zh') {
  const state = stepStudy(startStudy({ kind: 'geometry', geometry }, 1, locale));
  return { run: { id: 'geometry-test', state }, trial: state.history[0] };
}

function rejectReport(run, trial, report) {
  const error = run.state.locale === 'zh' ? /报告与本次试验不一致/ : /report does not match/;
  const ledger = emptyLedger();
  assert.throws(() => gradientAssets(run, trial, report), error);
  for (const reviewed of [false, true]) {
    assert.throws(() => gradientLedger(ledger, run, trial, report, reviewed), error);
  }
  assert.deepEqual(ledger, emptyLedger());
}

test('保存或建账不能把另一个 B、df、条件或试验的结论挂到当前输入', () => {
  const regular = [[1, 0], [0, -1]];
  const given = input(regular, [0, 1]);
  const report = analyze(given, ['0', '1'], '1');
  assert.deepEqual(report.equations.first.particular, ['0', '-1']);
  for (const geometry of [input(singular, [0, 1]), input(regular, [1, 0]), input(regular, [0, 1], 'nondegenerate')]) {
    const { run, trial } = recorded(geometry);
    rejectReport(run, trial, report);
  }
  const { run, trial } = recorded(given);
  rejectReport(run, { ...trial, key: 'wrong-trial' }, report);
  rejectReport(run, { ...trial, index: 2 }, report);
  rejectReport(run, { ...trial, seed: { kind: 'geometry', geometry: input(singular, [0, 1]) } }, report);
  rejectReport(run, { ...trial, error: 'interrupted' }, report);
});

test('复算拒绝被改写的组合、适用性、人工论证和形式后半段', () => {
  const g = input(coupled, [1, 1]);
  const { run, trial } = recorded(g, 'en');
  const original = analyze(g, ['2', '2'], '-1/3', 'en');
  for (const alter of [
    r => { r.scalar = '0'; },
    r => { r.equations.second.df[1] = '3'; },
    r => { r.equations.combination.particular[0] = '1'; },
    r => { r.checks.combination.shiftedCandidate.coordinates[0] = '0'; },
    r => { r.formal.applicable = false; },
    r => { r.manualProof.steps.find(s => s.key === 'class-law').detail = 'unrelated'; },
    r => { r.problem.environment = 'another form'; },
    r => { r.problem.context.constants[0].background = 'different interpretation'; },
    r => { r.problem.hypotheses.pop(); },
    r => { r.problem.goal = 'z = z'; },
  ]) {
    const report = structuredClone(original);
    alter(report);
    rejectReport(run, trial, report);
  }
});

test('试验键须对应历史种子，基础证据从种子重算，不沿用过期摘要', () => {
  const g = input(singular, [0, 1]);
  const { run, trial } = recorded(g);
  trial.facts = { ...trial.facts, rank: 2, exists: true, unique: true };
  trial.findings.find(f => f.key === 'solution').detail = 'stale solution';
  const report = analyze(g, ['0', '1'], '1');
  const [base] = gradientAssets(run, trial, report).assets;
  assert.match(base.body, /rank B = 1/);
  assert.match(base.body, /无解/);
  assert.doesNotMatch(base.body, /stale solution|唯一解/);
  assert.equal(trial.facts.rank, 2);
  const changed = input([[1, 0], [0, -1]], [0, 1]);
  trial.seed = { kind: 'geometry', geometry: changed };
  rejectReport(run, trial, analyze(changed, ['0', '1'], '1'));
});

test('等值有理数可绑定原始输入，保留五前提与人工唯一性边界', () => {
  const g = input(coupled, ['1.0', '2/2']);
  const { run, trial } = recorded(g);
  const equivalent = input([['2/2', 1], ['1e0', 1]], [1, 1]);
  const report = analyze(equivalent, ['2', '2'], '−1/3');
  const { experiment, argument } = gradientAssets(run, trial, report);
  assert.deepEqual(experiment.data.seed.geometry, g);
  assert.deepEqual(experiment.data.equations, report.equations);
  assert.equal(experiment.evidence, 'FINITE');
  assert.equal(argument.evidence, 'NOT-CLAIMED');
  assert.deepEqual(argument.data.problem, report.problem);
  for (const reviewed of [false, true]) {
    const { ledger, active } = gradientLedger(emptyLedger(), run, trial, report, reviewed);
    const route = ledger.routes.at(-1);
    assert.equal(route.target, active);
    assert.deepEqual(route.premises.map(d => statement(ledger, d.target).text),
      report.problem.hypotheses.map(h => h.formula));
    assert.equal(route.proof.used.length, 5);
    assert.equal(matchCertificate(route.problem, route.proof.bundle).ok, true);
    const audit = auditLedger(ledger);
    assert.equal(audit.all.get(route.id).grade, 'candidate');
    assert.equal(audit.all.get(route.id).assumes.length, reviewed ? 4 : 5);
    if (reviewed) assert.equal(audit.all.get(route.premises[4].via).grade, 'manual');
  }
});

test('原式无解而组合可解时仍能保存实际计算，不能建账或伪造适用性', () => {
  const g = input(singular, [1, 1]);
  const { run, trial } = recorded(g);
  const report = analyze(g, ['3', '-2'], '1/2');
  const { experiment, argument } = gradientAssets(run, trial, report);
  assert.equal(experiment.data.equations.first.solution, 'none');
  assert.deepEqual(experiment.data.equations.combination.particular, ['5/2', '0']);
  assert.equal(argument.data.formal.applicable, false);
  assert.throws(() => gradientLedger(emptyLedger(), run, trial, report, true), /原方程无解/);
  report.formal.applicable = true;
  rejectReport(run, trial, report);
});
