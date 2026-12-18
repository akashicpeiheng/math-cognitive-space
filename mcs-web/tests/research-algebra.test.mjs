import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {compileContentLibrary} from '../shared/content-documents.mjs';
import {
  analyzeAlgebra, makeTable, enumerateAlgebraTables, generateAlgebraVariants,
} from '../shared/research-algebra.mjs';

const input = (table, goal = 'injective', opts = {}) => ({
  table, unit: 0, requireUnit: false, requireAssociative: false, goal, ...opts,
});
const finding = (r, key) => {
  const f = r.findings.find(item => item.key === key);
  assert.ok(f, `Missing finding ${key}`);
  return f;
};
const indices = n => Array.from({length: n}, (_, i) => i);

test('pin the object, declaration, type parameters and binders against the current group sources', () => {
  const dir = new URL('../../mcs-content/objects/', import.meta.url);
  const docs = readdirSync(dir).filter(p => /^group-.*\.md$/.test(p)).map(path => ({
    path, markdown: readFileSync(new URL(path, dir), 'utf8'),
  }));
  const {source} = analyzeAlgebra(input([[0]]));
  const obj = compileContentLibrary(docs).objects.find(o => o.id === source.id);
  const claim = obj.declarations.find(d => d.id === source.anchor);
  assert.equal(obj.version, source.version);
  assert.equal(obj.formalHash, source.objectHash);
  assert.equal(obj.language, source.language);
  assert.equal(obj.normalizedContext.signature, source.signature);
  assert.deepEqual(Object.fromEntries(obj.normalizedContext.constants.map(c => [c.name, c.type])), source.constants);
  assert.equal(claim.formalHash, source.formalHash);
  assert.equal(claim.source, source.source);
  assert.equal(claim.status, source.status);
  assert.equal(obj.lean.find(l => l.anchor === source.anchor).review, source.review);
});

test('deleting the right identity loses two rewrites, not evaluation or necessarily injectivity', () => {
  const a = input(makeTable(2, 'zero'), 'injective', {requireAssociative: true});
  const zero = analyzeAlgebra(a);
  assert.equal(zero.admissible, true);
  assert.equal(zero.goalHolds, false);
  assert.deepEqual(zero.proofSteps.map(step => step.valid), [true, false, false]);
  assert.deepEqual(zero.proofSteps.map(step => finding(zero, step.key).kind), ['proof', 'gap', 'gap']);
  assert.deepEqual(zero.equalPair, [0, 1]);
  assert.equal(zero.s, null);
  assert.deepEqual(zero.columns, []);
  assert.equal(finding(zero, 'injective').kind, 'counterexample');
  assert.match(finding(zero, 'injective').witness.join(' '), /0 ≠ 1/);
  assert.match(finding(zero, 'injective').premises.join(' '), /x ⋆ \(y ⋆ z\)/);

  const b = input(makeTable(2, 'reverse'));
  const reverse = analyzeAlgebra(b);
  assert.deepEqual(b.table, [[1, 1], [0, 0]]);
  assert.equal(reverse.injective, true);
  assert.equal(reverse.s, 1);
  assert.deepEqual(reverse.rightUnits, []);
  assert.deepEqual(reverse.separatingColumns, [0, 1]);
  assert.deepEqual(reverse.unitCandidates.map(c => c.u), [1, 0]);
  assert.ok(reverse.unitCandidates.every(c => c.failure !== null));
  assert.equal(finding(reverse, 'unit-not-necessary').kind, 'counterexample');
  assert.equal(finding(reverse, 'injective').kind, 'finite');
  assert.equal(reverse.nilpotent, null);
  assert.equal(analyzeAlgebra({...b, requireAssociative: true}).admissible, false);
  for (const branch of [a, b]) {
    const restored = analyzeAlgebra({...branch, requireUnit: true, requireAssociative: false});
    assert.equal(restored.matchesOriginal, true);
    assert.equal(restored.admissible, false);
    assert.equal(restored.goalHolds, null);
    assert.ok(restored.proofSteps.every(step => step.valid));
    assert.deepEqual(finding(restored, 'unit-proof').uses, ['evaluate', 'rewrite-g', 'rewrite-h']);
    assert.ok(restored.findings.every(f => f.kind !== 'counterexample'));
  }
  assert.deepEqual(analyzeAlgebra(a), zero);
});

test('a distinguished element is different from the existence of a right identity', () => {
  const left = input(makeTable(4, 'left'), 'injective', {unit: 3});
  const dropped = analyzeAlgebra(left);
  assert.deepEqual(dropped.rightUnits, [0, 1, 2, 3]);
  assert.deepEqual(dropped.separatingColumns, dropped.rightUnits);
  assert.equal(finding(dropped, 'rewrite-g').kind, 'gap');
  const restored = analyzeAlgebra({...left, requireUnit: true});
  assert.ok(restored.admissible && restored.matchesOriginal && restored.injective);
  assert.equal(finding(restored, 'unit-proof').kind, 'proof');
  assert.equal(finding(restored, 'injective').kind, 'finite');

  const cyclic = analyzeAlgebra({...left, table: makeTable(4, 'cyclic'), requireUnit: true});
  assert.deepEqual(cyclic.rightUnits, [0]);
  assert.deepEqual(cyclic.unitCandidates.map(c => c.u), [0, 0, 0, 0]);
  assert.equal(cyclic.unitValid, false);
  assert.equal(cyclic.admissible, false);
  assert.equal(cyclic.associative, true);
  assert.equal(cyclic.injective, true);
});

test('diagonal examples distinguish quantifier order and invalidate only unconditional H', () => {
  const small = analyzeAlgebra(input(makeTable(3, 'diagonal'), 'one-column'));
  assert.equal(small.goalHolds, false);
  assert.equal(small.injective, true);
  assert.deepEqual(small.separatingColumns, []);
  assert.deepEqual(small.columnPairs, [[[0, 1], [0, 2]], [[0, 1], [1, 2]], [[0, 2], [1, 2]]]);
  assert.equal(small.s, 2);
  assert.equal(finding(small, 'one-column').kind, 'counterexample');
  assert.equal(finding(small, 'one-column').witness.length, 4);
  assert.equal(finding(small, 'bound').kind, 'finite');
  for (const n of [4, 5, 10]) {
    const r = analyzeAlgebra(input(makeTable(n, 'diagonal'), 'bound'));
    assert.equal(r.s, n - 1);
    assert.equal(r.optimalCount, n);
    assert.equal(r.lowerWitnesses.length, n * (n - 1) / 2);
    assert.equal(r.k, 2);
    assert.equal(r.goalHolds, false);
    assert.equal(finding(r, 'bound').kind, 'counterexample');
    assert.equal(finding(r, 'review-h').kind, 'gap');
    assert.equal(r.findings.some(f => f.key === 'capacity-converse'), n === 4);
    assert.equal(finding(r, 'review-h').witness[0], `n = ${n} ${n > 4 ? '>' : '≤'} k² = 4`);
    assert.deepEqual(finding(r, 'conditional-hk').uses, ['conditional-h']);
    assert.deepEqual(finding(r, 'conditional-h').uses, ['coding-bound']);
    assert.ok(finding(r, 'conditional-hk').premises.some(p => p.includes('k = 2')));
    assert.ok(finding(r, 'conditional-h').premises.some(p => p.includes('s ≤ 2')));
    assert.ok(finding(r, 'coding-bound').premises.every(p => !p.includes('s ≤ 2')));
    for (const key of ['conditional-hk', 'conditional-h', 'coding-bound', 'refinement-bound', 'diagonal-bound']) {
      assert.equal(finding(r, key).kind, 'proof');
      assert.ok(finding(r, key).uses.every(k => !['bound', 'review-h'].includes(k)));
    }
  }
  const outside = analyzeAlgebra(input(makeTable(5, 'diagonal'), 'bound', {requireAssociative: true}));
  assert.equal(outside.goalHolds, null);
  assert.equal(finding(outside, 'bound').kind, 'finite');
  assert.equal(analyzeAlgebra(input(makeTable(5, 'zero'), 'bound')).goalHolds, null);
});

test('the empty cover is optimal on a singleton, and a mutated input is recomputed', () => {
  const single = analyzeAlgebra(input(makeTable(1, 'diagonal'), 'separate'));
  assert.equal(single.s, 0);
  assert.deepEqual(single.columns, []);
  assert.deepEqual(single.separatingColumns, [0]);
  assert.equal(single.nilpotencyIndex, 1);
  assert.equal(single.quotientDepth, 0);
  const data = input(makeTable(5, 'diagonal'), 'separate');
  const before = analyzeAlgebra(data);
  data.table[0][0] = 0;
  const after = analyzeAlgebra(data);
  assert.deepEqual(after.essentialColumns, [1, 2, 3, 4]);
  assert.equal(after.optimalCount, 1);
  data.table[1][1] = 0;
  const repeated = analyzeAlgebra(data);
  assert.deepEqual(repeated.equalPair, [0, 1]);
  assert.equal(repeated.s, null);
  assert.equal(repeated.goalHolds, false);
  assert.deepEqual(before.quotientTables[0], makeTable(5, 'diagonal'));
  assert.deepEqual(before.essentialColumns, []);
});

test('compute strict quotients and powers, including a relabelled zero and a nonmaximal chain', () => {
  const tiny = [[0, 0, 0], [0, 0, 0], [0, 0, 1]];
  assert.deepEqual(makeTable(3, 'truncated'), tiny);
  const r = analyzeAlgebra(input(tiny, 'quotient', {requireAssociative: true}));
  assert.ok(r.goalHolds && r.associative && r.quotientWellDefined);
  assert.deepEqual(r.quotientTables, [tiny, [[0, 0], [0, 0]], [[0]]]);
  assert.deepEqual(r.quotientSteps[0].classes, [[0, 1], [2]]);
  assert.deepEqual(r.powerSets, [[0, 1, 2], [0, 1], [0]]);
  assert.deepEqual(r.generators, [2]);
  assert.equal(finding(r, 'depth-conjecture').kind, 'conjecture');
  assert.equal(finding(r, 'associative-quotient').kind, 'proof');
  assert.equal(finding(r, 'quotient').kind, 'finite');
  const perm = [5, 1, 9, 4, 0, 7, 6, 2, 8, 3];
  const shifted = perm.map(x => perm.map(y => perm.indexOf(Math.max(0, x + y - 10))));
  const long = analyzeAlgebra(input(shifted, 'quotient'));
  assert.deepEqual(long.quotientOrders, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(long.zero, 4);
  assert.equal(long.nilpotencyIndex, 10);
  assert.deepEqual(long.generators, [2]);

  const sparse = makeTable(5, 'zero');
  sparse[4][4] = 1;
  const short = analyzeAlgebra(input(sparse, 'quotient'));
  assert.deepEqual(short.quotientOrders, [5, 2, 1]);
  assert.equal(short.nilpotencyIndex, 3);
  assert.deepEqual(short.generators, []);
  const right = analyzeAlgebra(input([[0, 1], [0, 1]], 'quotient'));
  assert.equal(right.zero, null);
  assert.equal(right.nilpotent, false);
  assert.equal(right.nilpotencyIndex, null);
  assert.deepEqual(right.quotientOrders, [2, 1]);
  assert.equal(finding(right, 'zero-needed').kind, 'observation');
});

test('distinguish failed descent from stabilization even when only the second quotient fails', () => {
  const bad = [[0, 0, 1], [0, 0, 0], [0, 0, 0]];
  const r = analyzeAlgebra(input(bad, 'quotient'));
  assert.equal(r.goalHolds, false);
  assert.equal(r.associative, false);
  assert.equal(r.quotientWellDefined, false);
  assert.deepEqual(r.quotientTables, [bad]);
  assert.deepEqual(r.quotientWitness, {
    x: 0, y: 1, yPrime: 2, product: 0, otherProduct: 1, productClass: 0, otherClass: 1, column: 2,
  });
  assert.equal(finding(r, 'quotient').kind, 'counterexample');
  const excluded = analyzeAlgebra(input(bad, 'quotient', {requireAssociative: true}));
  assert.equal(excluded.admissible, false);
  assert.equal(excluded.goalHolds, null);
  assert.equal(finding(excluded, 'quotient').kind, 'finite');
  const lifted = [[0, 0, 1, 0], [0, 0, 0, 0], [3, 3, 3, 3], [0, 0, 1, 0]];
  const next = analyzeAlgebra(input(lifted, 'quotient'));
  assert.ok(next.quotientWellDefined && next.goalHolds);
  assert.equal(next.associative, false);
  assert.equal(finding(next, 'weaker-quotient').kind, 'counterexample');
  assert.deepEqual(next.quotientTables, [lifted, bad]);
  assert.deepEqual(next.quotientSteps[1].witness, r.quotientWitness);
});

// Independent oracle: project each row onto every subset of columns and count
// distinct tuples. No row-pair cover masks or branch from the implementation.
function checkCover(a, r) {
  const all = indices(a.length);
  let subsets = [[]];
  for (const c of all) subsets = subsets.concat(subsets.map(cols => [...cols, c]));
  const covers = subsets.filter(cols => new Set(a.map(row => cols.map(c => row[c]).join(','))).size === a.length);
  const min = covers.length ? Math.min(...covers.map(cols => cols.length)) : null;
  const best = covers.filter(cols => cols.length === min);
  assert.equal(r.s, min);
  assert.equal(r.injective, min !== null);
  assert.equal(r.optimalCount, best.length);
  assert.equal(r.k, new Set(a.flat()).size);
  assert.deepEqual(r.columnSizes, all.map(c => new Set(a.map(row => row[c])).size));
  assert.deepEqual(r.separatingColumns, covers.filter(cols => cols.length === 1).flat());
  assert.deepEqual(r.rightUnits, all.filter(c => all.every(x => a[x][c] === x)));
  assert.deepEqual(r.unitCandidates.map(c => c.column), r.separatingColumns);
  for (const {column: c, u, failure} of r.unitCandidates) {
    assert.equal(a[u][c], c);
    assert.equal(failure === null, r.rightUnits.includes(u));
    if (failure) {
      const {x, left, right} = failure;
      assert.equal(left, a[a[x][u]][c]);
      assert.equal(right, a[x][a[u][c]]);
      assert.notEqual(left, right);
    }
  }
  for (const c of all) {
    const expected = [];
    for (const i of all) for (const j of all) {
      if (i < j && a[i][c] !== a[j][c]) expected.push([i, j]);
    }
    assert.deepEqual(r.columnPairs[c], expected);
  }
  if (min === null) {
    const [x, y] = r.equalPair;
    assert.ok(x < y);
    assert.deepEqual(a[x], a[y]);
    return;
  }
  assert.ok(best.some(cols => cols.join() === r.columns.join()));
  assert.deepEqual(r.essentialColumns, all.filter(c => covers.every(cols => cols.includes(c))));
  assert.ok(a.length <= r.k ** min && min <= a.length - 1);
  assert.ok(min <= 1 + a.length - Math.max(...r.columnSizes));
  assert.ok(a.length <= r.columns.reduce((p, c) => p * r.columnSizes[c], 1));
  const lower = new Set(subsets.filter(cols => cols.length === min - 1).map(cols => cols.join()));
  for (const {columns, pair: [i, j]} of r.lowerWitnesses) {
    assert.ok(lower.delete(columns.join()));
    assert.ok(i < j && columns.every(c => a[i][c] === a[j][c]));
  }
  assert.equal(lower.size, 0);
}

// Check every pair of representatives in both arguments, including all later
// levels. Independently compare output rows rather than internal class numbers.
function checkQuotients(a, r) {
  assert.deepEqual(r.quotientTables[0], a);
  assert.equal(r.quotientSteps.length, r.quotientTables.length);
  assert.equal(r.quotientDepth, r.quotientTables.length - 1);
  assert.deepEqual(r.quotientOrders, r.quotientTables.map(table => table.length));
  for (const [level, table] of r.quotientTables.entries()) {
    const {classOf, classes, witness} = r.quotientSteps[level];
    const all = indices(table.length);
    const same = (x, y) => all.every(t => table[x][t] === table[y][t]);
    const next = r.quotientTables[level + 1];
    let valid = true;
    for (const x of all) {
      assert.deepEqual(classes[classOf[x]], all.filter(y => same(x, y)));
      for (const y of all) {
        for (const u of all) for (const v of all) {
          if (same(x, u) && same(y, v) && !same(table[x][y], table[u][v])) valid = false;
        }
        if (next) assert.equal(next[classOf[x]][classOf[y]], classOf[table[x][y]]);
      }
    }
    assert.equal(witness === null, valid);
    assert.equal(!!next, valid && classes.length < table.length);
    if (next) assert.equal(next.length, classes.length);
    if (witness) {
      const {x, y, yPrime, product, otherProduct, productClass, otherClass, column} = witness;
      assert.ok(same(y, yPrime));
      assert.equal(product, table[x][y]);
      assert.equal(otherProduct, table[x][yPrime]);
      assert.equal(classOf[product], productClass);
      assert.equal(classOf[otherProduct], otherClass);
      assert.notEqual(productClass, otherClass);
      assert.notEqual(table[product][column], table[otherProduct][column]);
    }
  }
  assert.equal(r.quotientWellDefined, r.quotientSteps[0].witness === null);
  assert.deepEqual(r.quotientWitness, r.quotientSteps[0].witness);
}

// Generate a subsemigroup by closing under every pairwise product. This
// neither follows successive powers nor consults the quotient partitions.
function checkGeneration(a, r) {
  const n = a.length, all = indices(n);
  const generators = all.filter(x => {
    const closed = new Set([x]);
    let old;
    do {
      old = [...closed];
      for (const y of old) for (const z of old) closed.add(a[y][z]);
    } while (old.length < closed.size);
    return closed.size === n;
  });
  assert.deepEqual(r.generators, generators);
  if (!r.nilpotent) {
    assert.ok(!r.findings.some(f => ['depth-conjecture', 'depth-characterization'].includes(f.key)));
    return;
  }

  const maximal = r.quotientDepth === n - 1;
  assert.equal(maximal, generators.length > 0);
  assert.equal(maximal, r.nilpotencyIndex === n);
  const conjecture = finding(r, 'depth-conjecture');
  assert.equal(conjecture.kind, 'conjecture');
  assert.equal(finding(r, 'depth-characterization').kind, 'proof');
  const square = new Set(a.flat());
  const outside = all.filter(x => !square.has(x));
  assert.ok(conjecture.witness.includes('G ∖ G² = ' + (outside.length ? `{${outside.join(', ')}}` : '∅')));
  for (const x of all) {
    // Evaluate constant words from the right, through the first zero.
    const values = all.map(i => Array(i + 1).fill(x).reduceRight((y, z) => a[z][y]));
    const end = values.indexOf(r.zero);
    assert.ok(end >= 0 && values.slice(end).every(y => y === r.zero));
    const orbit = values.slice(0, end + 1);
    assert.equal(new Set(orbit).size, orbit.length);
    assert.ok(conjecture.witness.some(line => line.startsWith(`a = ${x} ⇒`) && line.endsWith(`(${orbit.join(', ')})`)));
    if (generators.includes(x)) {
      assert.equal(orbit.length, n);
      assert.deepEqual(outside, n === 1 ? [] : [x]);
      assert.deepEqual(r.powerSets.map(s => s.length), all.map(i => n - i));
      for (const i of all) for (const j of all) {
        assert.equal(a[orbit[i]][orbit[j]], orbit[Math.min(n - 1, i + j + 1)]);
      }
    }
  }
}

function checkAssociativity(a, r) {
  // L_(xy) = L_x composed with L_y.
  const all = indices(a.length);
  const assoc = all.every(x => all.every(y =>
    a[y].map(v => a[x][v]).join() === a[a[x][y]].join()));
  assert.equal(r.associative, assoc);
  if (!assoc) {
    const {x, y, z, left, right} = r.associativityWitness;
    assert.equal(left, a[a[x][y]][z]);
    assert.equal(right, a[x][a[y][z]]);
    assert.notEqual(left, right);
    assert.equal(r.nilpotent, null);
    return;
  }
  assert.equal(r.associativityWitness, null);
  assert.equal(r.separatingColumns.length > 0, r.rightUnits.length > 0);
  assert.ok(r.quotientSteps.every(step => !step.witness));
  const zero = all.find(z => all.every(i => a[z][i] === z && a[i][z] === z)) ?? null;
  assert.equal(r.zero, zero);
  // Enumerate all words of each length and evaluate from the right.
  let words = all.map(x => [x]);
  let index = null;
  for (let len = 1; len <= a.length + 1; ++len) {
    const values = new Set(words.map(word => word.reduceRight((y, x) => a[x][y])));
    const recorded = r.powerSets[Math.min(len, r.powerSets.length) - 1];
    assert.deepEqual(new Set(recorded), values);
    if (index === null && values.size === 1 && values.has(zero)) index = len;
    if (len <= a.length) words = words.flatMap(word => all.map(c => [c, ...word]));
  }
  assert.equal(r.nilpotent, index !== null);
  assert.equal(r.nilpotencyIndex, index);
  if (zero !== null) assert.equal(r.quotientOrders.at(-1) === 1, index !== null);
  if (index !== null) assert.equal(r.quotientDepth, index - 1);
  checkGeneration(a, r);
}

test('exhaust all 19,700 tables of orders 1–3 using independent projections, representative tests and products', () => {
  let count = 0;
  for (const n of [1, 2, 3]) {
    const seen = new Set();
    for (const a of enumerateAlgebraTables(n)) {
      const id = a.flat().join();
      assert.ok(!seen.has(id));
      seen.add(id);
      const r = analyzeAlgebra(input(a, 'quotient'));
      checkCover(a, r);
      checkQuotients(a, r);
      checkAssociativity(a, r);
      count++;
    }
    assert.equal(seen.size, n ** (n * n));
  }
  assert.equal(count, 19700);
});

test('all order-four semigroups with a fixed zero, including both sides false', () => {
  // Every nilpotent semigroup admits a relabelling with zero 0. Vary all
  // remaining cells independently, without presuming a generator or a depth.
  const all = indices(4), a = all.map(() => Array(4).fill(0));
  const counts = new Map();
  let associative = 0;
  for (let code = 0; code < 4 ** 9; ++code) {
    let k = code;
    for (let x = 1; x < 4; ++x) for (let y = 1; y < 4; ++y) {
      a[x][y] = k % 4;
      k = Math.floor(k / 4);
    }
    if (!all.every(x => all.every(y => all.every(z => a[x][a[y][z]] === a[a[x][y]][z])))) continue;
    ++associative;
    const r = analyzeAlgebra(input(a, 'quotient', {requireAssociative: true}));
    checkQuotients(a, r);
    checkAssociativity(a, r);
    if (r.nilpotent) counts.set(r.nilpotencyIndex, (counts.get(r.nilpotencyIndex) ?? 0) + 1);
  }
  assert.equal(associative, 442);
  assert.deepEqual(counts, new Map([[2, 1], [3, 45], [4, 6]]));
});

test('capped addition on exponents gives every quotient of the construction, including order one', () => {
  // labels[i−1] represents the i-th positive power. Vary both the generator
  // and the zero, and construct the table without the preset formula.
  const byPowers = labels => {
    const n = labels.length;
    const a = labels.map(() => Array(n));
    labels.forEach((x, i) => labels.forEach((y, j) => {
      a[x][y] = labels[Math.min(n, (i + 1) + (j + 1)) - 1];
    }));
    return a;
  };
  for (let n = 1; n <= 10; ++n) {
    const all = indices(n);
    const table = makeTable(n, 'truncated');
    assert.deepEqual(table, byPowers([...all].reverse()));
    const canonical = analyzeAlgebra(input(table, 'quotient'));
    for (let i = 0; i < n; ++i) {
      assert.deepEqual(canonical.quotientTables[i], byPowers(indices(n - i).reverse()));
      if (i + 1 < n) assert.deepEqual(canonical.quotientSteps[i].classes[0], [0, 1]);
    }
    for (const labels of [all, [...all].reverse(), all.slice(1).concat(0)]) {
      const a = byPowers(labels);
      const r = analyzeAlgebra(input(a, 'quotient', {requireAssociative: true}));
      assert.ok(r.admissible && r.associative && r.nilpotent);
      assert.equal(r.zero, labels.at(-1));
      assert.deepEqual(r.generators, [labels[0]]);
      assert.equal(r.nilpotencyIndex, n);
      assert.deepEqual(r.quotientOrders, all.map(i => n - i));
      assert.deepEqual(r.powerSets, all.map(i => labels.slice(i).sort((x, y) => x - y)));
      checkQuotients(a, r);
      checkGeneration(a, r);
    }
  }
});

test('fresh large tables, scrambled diagonals and changed entries, including pairs above bit 31', () => {
  let seed = 13;
  function draw(max) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * max);
  }
  for (let n = 4; n <= 10; ++n) {
    const a = makeTable(n, 'diagonal');
    const cols = indices(n);
    for (let i = 0; i < n; ++i) {
      const j = draw(n);
      [cols[i], cols[j]] = [cols[j], cols[i]];
    }
    const shuffled = a.reverse().map(row => cols.map(c => row[c]));
    const before = analyzeAlgebra(input(shuffled, 'separate'));
    assert.equal(before.s, n - 1);
    checkCover(shuffled, before);
    for (let i = 0; i < n; ++i) {
      shuffled[draw(n)][draw(n)] = draw(n);
      checkCover(shuffled, analyzeAlgebra(input(shuffled, 'bound')));
      const table = indices(n).map(() => indices(n).map(() => draw(2 + (i % 3))));
      const r = analyzeAlgebra(input(table));
      checkCover(table, r);
      checkQuotients(table, r);
    }
  }
});

test('variant pages are replayable and prioritize useful goal-specific witnesses without relaxing premises', () => {
  for (const goal of ['injective', 'one-column', 'separate', 'quotient', 'bound']) {
    const initial = input(makeTable(3, 'cyclic'), goal);
    const variants = generateAlgebraVariants(initial, {limit: 16});
    assert.deepEqual(variants, [
      ...generateAlgebraVariants(initial),
      ...generateAlgebraVariants(initial, {offset: 8}, 'en'),
    ]);
    assert.equal(variants[0].priority, 0);
    assert.equal(variants[0].goalHolds, false);
    assert.equal(new Set(variants.map(v => v.key)).size, variants.length);
    assert.equal(new Set(variants.map(v => JSON.stringify(v.input.table))).size, variants.length);
    for (const v of variants) {
      assert.notDeepEqual(v.input.table, initial.table);
      const r = analyzeAlgebra(v.input);
      assert.equal(r.admissible, true);
      assert.equal(r.goalKey, goal);
      assert.equal(r.goalHolds, v.goalHolds);
      assert.equal(r.quotientDepth, v.quotientDepth);
      assert.equal(r.s, v.s);
      if (v.priority === 0) {
        assert.equal(finding(r, goal).kind, 'counterexample');
        if (goal === 'one-column') assert.equal(r.injective, true);
      }
    }
    const restricted = {...initial, requireAssociative: true};
    const first = generateAlgebraVariants(restricted)[0];
    const check = analyzeAlgebra(first.input);
    assert.ok(check.admissible && check.associative);
    if (goal === 'quotient') assert.ok(check.goalHolds && check.quotientDepth > 1);
    else assert.equal(check.goalHolds, false);
    const strict = {...restricted, unit: 2, requireUnit: true};
    const allowed = generateAlgebraVariants(strict);
    assert.ok(allowed.length > 0);
    for (const {input: v, goalHolds} of allowed) {
      assert.deepEqual({...v, table: strict.table}, strict);
      assert.ok(analyzeAlgebra(v).admissible && goalHolds);
    }
    assert.deepEqual(generateAlgebraVariants(strict, {offset: 10000}), []);
  }
});

test('findings are localized, topologically linked, serializable and stable under replay', () => {
  const bad = [[0, 0, 1], [0, 0, 0], [0, 0, 0]];
  const cases = [
    input(bad, 'quotient'), input(bad, 'quotient', {requireAssociative: true}),
    input(makeTable(4, 'diagonal'), 'bound'), input(makeTable(2, 'reverse')),
    input(makeTable(4, 'left'), 'injective', {requireUnit: true}),
    input(makeTable(4, 'truncated'), 'quotient'), input([[0]], 'one-column'),
    input([[0, 1], [0, 1]], 'separate'),
  ];
  const kinds = ['definition', 'finite', 'counterexample', 'proof', 'question', 'conjecture', 'gap', 'analogy', 'observation'];
  for (const data of cases) {
    data.table.forEach(Object.freeze);
    Object.freeze(data.table);
    Object.freeze(data);
    const zh = analyzeAlgebra(data), en = analyzeAlgebra(data, 'en');
    assert.deepEqual(JSON.parse(JSON.stringify(zh)), analyzeAlgebra(data, 'zh'));
    assert.doesNotMatch(JSON.stringify(en.findings), /\p{Script=Han}/u);
    assert.match(JSON.stringify(zh.findings), /\p{Script=Han}/u);
    assert.deepEqual({...zh, findings: []}, {...en, findings: []});
    for (const r of [zh, en]) {
      const seen = new Set();
      for (const f of r.findings) {
        assert.match(f.key, /^[a-z][a-z0-9-]*$/);
        assert.ok(!seen.has(f.key) && kinds.includes(f.kind));
        assert.ok(f.title.trim() && f.detail.trim());
        for (const dep of f.uses ?? []) assert.ok(seen.has(dep), `${f.key} depends on ${dep}`);
        for (const value of [...f.premises ?? [], ...f.witness ?? []]) assert.equal(typeof value, 'string');
        seen.add(f.key);
        assert.equal(f.kind, finding(zh, f.key).kind);
      }
      assert.ok(seen.has(data.goal));
    }
  }
});

test('invalid input is rejected locally before any search or lazy enumeration', () => {
  const good = input([[0]]);
  const cases = [
    null, {}, input([]), input(Array(11)), input([[0, 0]]), input([null]), input([[1]]),
    input([new Array(1)]), input(Array(2)), input([[0, 0], [0, -1]]), input([['0']]),
    input([[0.1]]), input([[NaN]]), input([[Infinity]]), input([[true]]), input([[0n]]),
    {...good, unit: 1}, {...good, unit: -1}, {...good, unit: 0.1}, {...good, unit: '0'},
    {...good, requireUnit: 1}, {...good, requireAssociative: null}, {...good, goal: 'missing'},
  ];
  const localized = fn => {
    assert.throws(() => fn('zh'), e => /\p{Script=Han}/u.test(e.message));
    assert.throws(() => fn('en'), e => /[a-z]/i.test(e.message) && !/\p{Script=Han}/u.test(e.message));
  };
  for (const bad of cases) {
    localized(locale => analyzeAlgebra(bad, locale));
    localized(locale => generateAlgebraVariants(bad, {}, locale));
  }
  for (const n of [0, 11, 1.2, Infinity, '3']) localized(locale => makeTable(n, 'zero', locale));
  for (const kind of ['toString', 'unknown', '__proto__', null]) localized(locale => makeTable(3, kind, locale));
  for (const n of [-1, 0, 4, 10, Infinity, '2']) localized(locale => enumerateAlgebraTables(n, locale));
  for (const opts of [null, [], {offset: -1}, {offset: Infinity}, {limit: 65}, {limit: 0}, {limit: 1.1}]) {
    localized(locale => generateAlgebraVariants(good, opts, locale));
  }
  assert.throws(() => analyzeAlgebra(good, 'fr'), /zh.*en/);
  assert.throws(() => makeTable(1, 'zero', 'fr'), /zh.*en/);
});
