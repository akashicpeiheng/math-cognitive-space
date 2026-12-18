import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGeometry, exploreGeometryVariants, geometrySampleKey, geometrySolutionText,
  validateGeometryInput, verifyGeometryCertificate,
} from '../shared/research-geometry.mjs';

const dx = [1, 0], dy = [0, 1];
const lorentz = [[1, 0], [0, -1]];
const singular = [[1, 0], [0, 0]];
const ones = [[1, 1], [1, 1]];
const problem = (matrix, df, condition = 'symmetric') => ({ matrix, df, condition });
const finding = (r, key) => r.findings.find(f => f.key === key);
const indices = n => Array.from({ length: n }, (_, i) => i);

function solve(input, locale) {
  const r = analyzeGeometry(input, locale);
  assert.equal(verifyGeometryCertificate(input, JSON.parse(JSON.stringify(r)), locale), true);
  return r;
}

test('同一有理数样本只计一次，条件仍单独校验', () => {
  const first = problem(lorentz, dy, 'nondegenerate');
  const later = problem([['1', '0'], ['0', '-1']], ['0', '1']);
  const equivalent = problem([['−3/-3', '-0e12'], ['0/7', '+2/-2']], ['-0', '10e-1'], 'positive');
  const key = geometrySampleKey(first);
  assert.equal(key, JSON.stringify([later.matrix, later.df]));
  assert.equal(new Set([first, later, equivalent].map(geometrySampleKey)).size, 1);
  assert.equal(geometrySampleKey({ matrix: lorentz, df: dy }), key);
  assert.equal(solve(equivalent).admissible, false);
  assert.notEqual(geometrySampleKey(problem(lorentz, dx)), key);
  assert.notEqual(geometrySampleKey(problem(singular, dy)), key);
  assert.notEqual(geometrySampleKey(problem(lorentz, [0, '1.0000000000000000000000000000001'])), key);
  assert.equal(geometrySampleKey(problem([[1, '.125'], ['1/8', 2]], [0.5, '-1/2'])),
    JSON.stringify([[['1', '1/8'], ['1/8', '2']], ['1/2', '-1/2']]));
  assert.throws(() => geometrySampleKey(problem([[1, '.125'], ['1/9', 2]], dy)), /对称/);
  assert.throws(() => geometrySampleKey(problem(lorentz, ['1/0', 1])), /分母/);
  assert.throws(() => geometrySampleKey(problem(lorentz, [2 ** 53, 1])), /安全整数/);
  assert.throws(() => validateGeometryInput({ matrix: lorentz, df: dy }, 'en'), /Condition/);
  assert.equal(validateGeometryInput(first), undefined);
});

test('紧凑解式区分向量、参数化直线、仿射子集和矛盾见证', () => {
  const plane = problem([[1, 0, 0], [0, 0, 0], [0, 0, 0]], [1, 0, 0]);
  assert.equal(geometrySolutionText(solve(plane)), 'w ∈ (1, 0, 0) + K');
  assert.equal(geometrySolutionText(solve(problem([[0, 0], [0, 0]], [0, 0]))), 'w ∈ (0, 0) + K');
  assert.equal(geometrySolutionText(solve(problem(ones, [1, 1]))), 'w = (1, 0) + t·(-1, 1)');
  assert.equal(geometrySolutionText(solve(problem(lorentz, dy))), 'w = (0, -1)');
  assert.equal(geometrySolutionText(solve(problem(singular, dy))), 'k = (0, 1)');
});

test('非退化保留唯一性，dy 直接反驳非零解必上升，二者证据独立', () => {
  const r = solve(problem(lorentz, dy, 'nondegenerate'));
  assert.equal(r.admissible, true);
  assert.equal(r.positiveDefinite, false);
  assert.equal(r.nondegenerate, true);
  assert.equal(r.solution, 'unique');
  assert.equal(r.determinant, '-1');
  assert.deepEqual(r.particular, ['0', '-1']);
  assert.deepEqual(r.kernel, []);
  assert.equal(r.directionalDerivative, '-1');
  assert.equal(r.ascent, false);
  assert.deepEqual(r.ascentCounterexample, {
    vector: ['0', '-1'], df: ['0', '1'], directionalDerivative: '-1', sameDf: true,
  });
  const refutation = finding(r, 'ascent-counterexample');
  assert.equal(refutation.kind, 'counterexample');
  assert.deepEqual(refutation.uses, ['domain']);
  assert.equal(finding(r, 'dual-map').kind, 'proof');
  assert.match(finding(r, 'solution').witness.join(' '), /Bw₀ = \(0, 1\)/);

  const excluded = solve(problem(lorentz, dy, 'positive'));
  assert.equal(excluded.admissible, false);
  assert.equal(excluded.solution, 'unique');
  const actualAscent = solve(problem(lorentz, dx));
  assert.equal(actualAscent.ascent, true);
  assert.equal(actualAscent.ascentCounterexample.sameDf, false);
  assert.equal(actualAscent.ascentCounterexample.directionalDerivative, '-1');
});

test('只保留对称性时，dy 被核阻断，dx 的解为 (1,t)，取商只消去不唯一性', () => {
  const no = solve(problem(singular, dy));
  assert.equal(no.admissible, true);
  assert.equal(no.solution, 'none');
  assert.equal(no.particular, null);
  assert.equal(no.directionalDerivative, null);
  assert.equal(no.ascent, null);
  assert.deepEqual(no.contradiction, { vector: ['0', '1'], value: '1' });
  assert.deepEqual(no.certificate.kernelEvaluations, ['1']);
  assert.equal(no.quotient.formWellDefined, true);
  assert.equal(no.quotient.dfWellDefined, false);
  assert.equal(no.quotient.uniqueClass, false);
  assert.equal(no.quotient.coordinates, null);
  assert.equal(no.quotient.df, null);
  assert.match(finding(no, 'solution').witness.join(' '), /0 ≠ 1 = df\(k\)/);
  assert.equal(solve(problem(singular, dy, 'nondegenerate')).admissible, false);

  const yes = solve(problem(singular, dx));
  assert.equal(yes.solution, 'affine');
  assert.deepEqual(yes.particular, ['1', '0']);
  assert.deepEqual(yes.kernel, [['0', '1']]);
  assert.equal(yes.contradiction, null);
  assert.equal(yes.directionalDerivative, '1');
  assert.deepEqual(yes.quotient, {
    dimension: 1, formWellDefined: true, dfWellDefined: true, uniqueClass: true,
    projection: [['1', '0']], matrix: [['1']], df: ['1'], coordinates: ['1'],
  });
});

test('全 1 矩阵给出 x + y = 1 或矛盾，核向量不局限于坐标轴', () => {
  const yes = solve(problem(ones, [1, 1]));
  assert.equal(yes.solution, 'affine');
  assert.deepEqual(yes.kernel, [['-1', '1']]);
  assert.deepEqual(yes.quotient.projection, [['1', '1']]);
  assert.deepEqual(yes.quotient.coordinates, ['1']);
  assert.ok(finding(yes, 'solution').witness.includes('x + y = 1'));
  const no = solve(problem(ones, dx));
  assert.equal(no.solution, 'none');
  assert.deepEqual(no.contradiction, { vector: ['-1', '1'], value: '-1' });
  assert.equal(no.quotient.dfWellDefined, false);
});

test('零型的零维商、零解和非零各向同性解分别处理', () => {
  const zero = solve(problem([[0]], [0]));
  assert.equal(zero.solution, 'affine');
  assert.equal(zero.rank, 0);
  assert.deepEqual(zero.kernel, [['1']]);
  assert.deepEqual(zero.quotient.coordinates, []);
  assert.deepEqual(zero.quotient.matrix, []);
  assert.equal(zero.ascentCounterexample.sameDf, true);
  assert.deepEqual(zero.ascentCounterexample.vector, ['1']);
  assert.equal(solve(problem([[0]], [1])).quotient.coordinates, null);
  const origin = solve(problem([[2]], [0], 'positive'));
  assert.equal(origin.ascent, false);
  assert.equal(origin.ascentCounterexample, null);

  const crossed = [[0, 1], [1, 0]];
  const isotropic = solve(problem(crossed, dx, 'nondegenerate'));
  assert.deepEqual(isotropic.particular, ['0', '1']);
  assert.deepEqual(isotropic.kernel, []);
  assert.equal(isotropic.directionalDerivative, '0');
  assert.equal(isotropic.ascentCounterexample.sameDf, true);
  const other = solve(problem(crossed, [1, 1]));
  assert.equal(other.ascent, true);
  assert.equal(other.ascentCounterexample.directionalDerivative, '-1');
  assert.equal(other.ascentCounterexample.sameDf, false);
});

test('分数、十进制与科学计数按精确有理数处理，非主对角元也能触发非正定', () => {
  const result = solve(problem([['.50', ' +1 / 3 '], ['−2/-6', '1.5']], ['1/6', 0.1], 'positive'));
  assert.deepEqual(result.matrix, [['1/2', '1/3'], ['1/3', '3/2']]);
  assert.equal(result.admissible, true);
  assert.deepEqual(result.certificate.leadingMinors, ['1/2', '23/36']);
  assert.deepEqual(result.particular, ['39/115', '-1/115']);
  assert.equal(result.directionalDerivative, '32/575');
  assert.equal(solve(problem([[1e-8]], ['-5E-7'])).particular[0], '-50');
  assert.equal(solve(problem([['9007199254740993']], ['1.'])).particular[0], '1/9007199254740993');
  const tiny = solve(problem([[1, '1'], [1, '1.00000000000000000001']], dy, 'positive'));
  assert.equal(tiny.determinant, '1/100000000000000000000');
  assert.equal(tiny.positiveDefinite, true);
  const negative = solve(problem([[1, 2], [2, 1]], [1, 1]));
  assert.equal(negative.positiveDefinite, false);
  assert.equal(negative.ascent, true);
  assert.equal(negative.ascentCounterexample.directionalDerivative, '-3');
});

test('缺主元、多个自由变量与换行后的商坐标正确，解类保持可加性', () => {
  const A = [[0, 0, 0, 0], [0, 0, 1, 2], [0, 1, 3, 6], [0, 2, 6, 12]];
  const left = solve(problem(A, [0, 1, 2, 4]));
  const right = solve(problem(A, [0, 3, 5, 10]));
  const sum = solve(problem(A, [0, 4, 7, 14]));
  assert.deepEqual(left.certificate.pivots, [1, 2]);
  assert.deepEqual(left.kernel, [['1', '0', '0', '0'], ['0', '0', '-2', '1']]);
  assert.deepEqual(left.quotient.matrix, [['0', '1'], ['1', '3']]);
  assert.deepEqual(left.quotient.projection, [['0', '1', '0', '0'], ['0', '0', '1', '2']]);
  assert.deepEqual(left.quotient.coordinates, ['-1', '1']);
  assert.deepEqual(sum.quotient.coordinates, left.quotient.coordinates.map((x, i) =>
    String(BigInt(x) + BigInt(right.quotient.coordinates[i]))));
  const no = solve(problem(A, [0, 1, 2, 3]));
  assert.deepEqual(no.certificate.kernelEvaluations, ['0', '-1']);
  assert.deepEqual(no.contradiction.vector, left.kernel[1]);
});

test('从 1 到 8 维逐维检查精确 Hilbert 矩阵，并在 8 维独立检查大行列式', () => {
  for (let n = 1; n <= 8; n++) {
    const A = indices(n).map(i => indices(n).map(j => '1/' + (i + j + 1)));
    const r = solve(problem(A, A[n - 1], 'positive'));
    assert.equal(r.rank, n);
    assert.equal(r.admissible, true);
    assert.deepEqual(r.particular, indices(n).map(i => i === n - 1 ? '1' : '0'));
    assert.equal(r.directionalDerivative, n === 1 ? '1' : '1/' + (2 * n - 1));
  }
  const m = 10n ** 30n + 7n;
  const diagonal = indices(8).map(i => indices(8).map(j => i === j ? String(m) : 0));
  assert.equal(solve(problem(diagonal, Array(8).fill(1))).determinant, String(m ** 8n));
});

// Independent two-dimensional oracle using integer minors and Cramer's rule.
test('二维小整数网格用闭式公式复核秩、可解性、符号与解，共 1125 组', () => {
  const values = [-2, -1, 0, 1, 2];
  const equalRatio = (s, p, q) => {
    const [a, b = 1] = s.split('/').map(Number);
    assert.equal(a * q === b * p, true);
  };
  for (const a of values) for (const h of values) for (const c of values) {
    const det = a * c - h * h;
    const rank = det ? 2 : a || h || c ? 1 : 0;
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      const input = problem([[a, h], [h, c]], [x, y]);
      const r = solve(input);
      const u = c * x - h * y, v = a * y - h * x;
      const compatible = rank === 2 || (rank === 1 ? !u && !v : !x && !y);
      assert.equal(r.determinant, String(det));
      assert.equal(r.rank, rank);
      assert.equal(r.positiveDefinite, a > 0 && det > 0);
      assert.equal(r.solution, !compatible ? 'none' : rank === 2 ? 'unique' : 'affine');
      if (det) {
        equalRatio(r.particular[0], u, det);
        equalRatio(r.particular[1], v, det);
        equalRatio(r.directionalDerivative, x * u + y * v, det);
      }
    }
  }
});

test('有限证书复核能拒绝篡改，同时不把叙述或猜想当证据', () => {
  const cases = [
    [problem(ones, [1, 1]), [
      r => { r.rank = 2; },
      r => { r.kernel[0][1] = '0'; },
      r => { r.particular[0] = '0'; },
      r => { r.directionalDerivative = '-1'; },
      r => { r.certificate.pivots[0] = 8; },
      r => { r.certificate.kernelEvaluations[0] = '5'; },
      r => { r.quotient.dfWellDefined = false; },
      r => { r.quotient.coordinates[0] = '2'; },
      r => { r.quotient.projection[0][1] = '0'; },
      r => { r.quotient.matrix[0][0] = '2'; },
      r => { r.ascentCounterexample.vector = ['0', '0']; },
      r => { r.kernel[0][0] = '7'.repeat(50000); },
    ]],
    [problem(ones, dx), [
      r => { r.contradiction.value = '0'; },
      r => { r.contradiction = null; },
      r => { r.quotient.df = ['1']; },
      r => { r.quotient.uniqueClass = true; },
      r => { r.ascent = false; },
    ]],
    [problem(lorentz, dy), [
      r => { r.determinant = '1'; },
      r => { r.ascentCounterexample.sameDf = false; },
      r => { r.ascentCounterexample.df[1] = '0'; },
      r => { r.particular[0] = '0/0'; },
      r => { r.admissible = false; },
      r => { r.positiveDefinite = true; r.ascentCounterexample = null; r.certificate.leadingMinors = ['1', '1']; },
    ]],
    [problem([[2]], [0]), [r => { r.certificate.leadingMinors = ['1']; }]],
  ];
  for (const [input, mutations] of cases) {
    assert.equal(verifyGeometryCertificate(input, null), false);
    const r = analyzeGeometry(input);
    r.findings = [];
    r.variants = [];
    assert.equal(verifyGeometryCertificate(input, r), true);
    for (const mutate of mutations) {
      const copy = structuredClone(r);
      mutate(copy);
      assert.equal(verifyGeometryCertificate(input, copy), false, String(mutate));
    }
  }
  assert.equal(verifyGeometryCertificate(problem(ones, dx), analyzeGeometry(problem(ones, dy))), false);
});

test('预算按新增输入计数，未试目标留下缺口，两次可覆盖主问题和取商', () => {
  const input = problem(singular, dx);
  const zero = exploreGeometryVariants(input, 0);
  assert.equal(zero.base.solution, 'affine');
  assert.ok(zero.attempts.length >= 2);
  assert.ok(zero.attempts.every(a => a.status === 'untried' && !('result' in a)));
  assert.ok(zero.findings.every(f => f.kind === 'gap' && f.detail.includes('预算')));
  const one = exploreGeometryVariants(input, 1);
  assert.equal(one.attempts[0].branch, 'main');
  assert.equal(one.attempts[0].result.solution, 'none');
  assert.equal(one.attempts[1].status, 'untried');
  const two = exploreGeometryVariants(input, 2, 'en');
  assert.deepEqual(two.attempts.filter(a => a.status === 'checked').map(a => a.branch), ['main', 'quotient']);
  assert.equal(two.attempts[1].result.quotient.uniqueClass, true);
  assert.ok(two.findings.some(f => f.kind === 'gap' && f.detail.includes('untested')));
  assert.equal(new Set(two.findings.map(f => f.key)).size, two.attempts.length);
  assert.doesNotMatch(JSON.stringify(two), /\p{Script=Han}/u);
  assert.deepEqual(exploreGeometryVariants(input, 2, 'en'), two);
});

test('变体可复用为下一轮输入，去重仍保留取商分支和完整维数', () => {
  const cases = [
    problem(ones, dx), problem(ones, [1, 1]), problem([[0]], [0]), problem([[0]], [1]),
    problem([[0, 0], [0, 0]], dx), problem(lorentz, dx, 'nondegenerate'),
    problem([[0, 2, 1], [2, 4, -5], [1, -5, 8]], ['2/7', '1/5', 0]),
    problem([[1, 0], [0, 1]], [0, 1], 'positive'),
  ];
  for (const input of cases) {
    const run = exploreGeometryVariants(input, Number.MAX_SAFE_INTEGER);
    const { base, attempts } = run;
    assert.deepEqual(attempts.slice(0, 2).map(a => a.branch), ['main', 'quotient']);
    const distinct = new Set([geometrySampleKey(input)]);
    for (const a of attempts) {
      assert.equal(a.status, 'checked', a.reason);
      assert.equal(a.result.admissible, true);
      assert.equal(a.input.df.length, input.df.length);
      assert.equal(a.input.matrix.length, input.matrix.length);
      assert.deepEqual(analyzeGeometry(a.input), a.result);
      distinct.add(geometrySampleKey(a.input));
      for (const next of a.result.variants) {
        assert.equal(solve(next.input).admissible, true);
      }
    }
    assert.equal(distinct.size, attempts.length + 1);
  }
});

test('从退化或非对角输入改用新型时，标题与算例见证标明真实目标', () => {
  for (const input of [problem(singular, dx), problem([[2, 1], [1, 3]], dx, 'positive')]) {
    for (const locale of ['zh', 'en']) {
      const run = exploreGeometryVariants(input, 10, locale);
      const sign = run.attempts.find(a => a.key === 'change-sign');
      const obstruction = run.attempts.find(a => a.key === 'obstruct-df');
      assert.deepEqual(sign.input.matrix, [['-1', '0'], ['0', '1']]);
      assert.deepEqual(sign.input.df, run.base.df);
      assert.match(sign.title, /B = diag\(-1, 1\)/);
      assert.deepEqual(obstruction.input.matrix, [['1', '1'], ['1', '1']]);
      assert.match(obstruction.title, /B = uuᵀ, u = \(1, 1\)/);
      assert.doesNotMatch(sign.title + obstruction.title, /保留非退化|保持退化型|keep nondegeneracy/i);
      assert.equal(finding(run, 'variant-change-sign').witness[0], 'B = [(-1, 0), (0, 1)], df = (1, 0)');
      assert.equal(finding(run, 'variant-obstruct-df').witness[0], 'B = [(1, 1), (1, 1)], df = (1, 0)');
    }
  }
  const relaxed = solve(problem(singular, dx, 'positive')).variants.find(v => v.key === 'change-df');
  assert.equal(relaxed.input.condition, 'symmetric');
  assert.match(relaxed.title, /放宽条件/);
});

test('发现标识固定，依赖可追溯，一般证明不依赖算例，英文无中文残留', () => {
  for (const input of [problem(lorentz, dy), problem(ones, dx), problem(singular, dx), problem([[1]], [0], 'positive')]) {
    const zh = solve(input);
    const en = solve(input, 'en');
    assert.deepEqual(zh.findings.map(f => f.key), en.findings.map(f => f.key));
    assert.doesNotMatch(JSON.stringify(en), /\p{Script=Han}/u);
    const seen = new Map();
    for (const f of zh.findings) {
      assert.match(f.key, /^[a-z][a-z0-9-]*$/);
      assert.ok(!seen.has(f.key));
      assert.ok(f.title && f.detail);
      for (const dep of f.uses ?? []) {
        assert.ok(seen.has(dep), dep);
        if (f.kind === 'proof') assert.ok(['definition', 'proof'].includes(seen.get(dep)));
      }
      seen.set(f.key, f.kind);
    }
    assert.equal(seen.get('source-gap'), 'gap');
    assert.equal(seen.get('quotient-proof'), 'proof');
    assert.equal(seen.get('additivity'), 'proof');
    assert.equal(seen.get('quotient-conjecture'), 'conjecture');
    assert.equal(seen.get('pseudometric-analogy'), 'analogy');
    assert.match(finding(zh, 'source-gap').witness.join(' '), /gradient\.md.*metric\.md/);
    assert.equal(seen.has('ascent-counterexample'), !zh.positiveDefinite);
    assert.equal(seen.has('directional-derivative'), zh.solution !== 'none');
  }
});

test('冻结输入可重复求解，返回结果及变体之间不泄露可变状态', () => {
  const input = Object.freeze(problem(Object.freeze([Object.freeze([2, 1]), Object.freeze([1, 2])]),
    Object.freeze([1, 1]), 'positive'));
  const a = analyzeGeometry(input);
  const b = analyzeGeometry(input);
  a.variants[0].input.matrix[0][0] = '99';
  assert.deepEqual(a.matrix, b.matrix);
  a.matrix[0][0] = '42';
  a.findings[0].witness.length = 0;
  assert.deepEqual(analyzeGeometry(input), b);
});

test('非法、稀疏或超范围输入抛本地化错误，预算不能隐式转换', () => {
  const invalid = [
    null, {}, problem([], []), problem(Array(9), Array(9)), problem([[1], [0]], dx),
    problem([[0, 1], [0, 0]], dx), problem([[0]], dx), problem([[1]], [0], 'arbitrary'),
    problem(Array(1), [0]), problem([Array(1)], [0]), problem([[1]], Array(1)),
    ...['', ' ', '2//3', '1/0', '0/-0', '.', '0x10', '--1', '1/2/3', 'NaN', '1e999999',
      '2'.repeat(33), '0'.repeat(81), '1/1.2', Infinity, NaN, 2 ** 53, true, 0n, null, {}].map(x => problem([[x]], [0])),
  ];
  for (const input of invalid) {
    assert.throws(() => analyzeGeometry(input), /\p{Script=Han}/u);
    assert.throws(() => analyzeGeometry(input, 'en'), error =>
      !/\p{Script=Han}/u.test(error.message) && /[a-z]/.test(error.message));
  }
  const valid = problem([[1]], [0]);
  assert.throws(() => analyzeGeometry(valid, 'fr'), /zh.*en/);
  assert.throws(() => verifyGeometryCertificate(problem([[1]], ['1/0']), {}, 'en'), /zero denominator/);
  for (const budget of [-1, NaN, null, '2', Infinity, 2.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => exploreGeometryVariants(valid, budget, 'en'), /budget/);
  }
});

test('从正定形式自动生成两种条件修改，并在新一轮单独改变 df', () => {
  const seed = problem([[1, 0], [0, 1]], dy, 'positive');
  const base = solve(seed);
  const relaxed = base.variants.find(v => v.key === 'change-sign');
  const dropped = base.variants.find(v => v.key === 'drop-coordinate');
  assert.deepEqual(relaxed.input, problem([['1', '0'], ['0', '-1']], ['0', '1'], 'nondegenerate'));
  assert.deepEqual(dropped.input, problem([['1', '0'], ['0', '0']], ['0', '1']));
  assert.equal(solve(relaxed.input).directionalDerivative, '-1');
  const no = solve(dropped.input);
  assert.equal(no.solution, 'none');
  assert.equal(finding(no, 'quotient-question').kind, 'question');
  const repaired = solve(no.variants.find(v => v.key === 'change-df').input);
  assert.deepEqual(repaired.matrix, no.matrix);
  assert.deepEqual(repaired.df, ['1', '0']);
  assert.equal(repaired.solution, 'affine');
  assert.equal(repaired.quotient.uniqueClass, true);

  const input = problem([[3, 1, -1], [1, 4, 2], [-1, 2, 8]], [0, '1/7', 0], 'positive');
  const next = solve(input).variants.find(v => v.key === 'drop-coordinate');
  assert.deepEqual(next.input.matrix, [['3', '0', '-1'], ['0', '0', '0'], ['-1', '0', '8']]);
  assert.equal(solve(next.input).contradiction.value, '1/7');
});
