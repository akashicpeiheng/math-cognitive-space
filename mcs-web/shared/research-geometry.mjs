// Pointwise, finite-dimensional real linear algebra. Only the input coordinates
// and certificates are rational. No service, registry, AI or mutable run state.
const MAX_DIM = 8;
const DIGITS = 32;
const ZERO = { n: 0n, d: 1n };
const ONE = { n: 1n, d: 1n };
const range = n => Array.from({ length: n }, (_, i) => i);
const unit = (n, j) => range(n).map(i => i === j ? ONE : ZERO);
const abs = a => a < 0n ? -a : a;

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return abs(a);
}

function rational(n, d = 1n) {
  if (!d) throw new RangeError('分母不能为零 / Zero denominator');
  if (!n) return ZERO;
  const g = gcd(n, d) * (d < 0n ? -1n : 1n);
  return { n: n / g, d: d / g };
}

const add = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
const neg = a => ({ n: -a.n, d: a.d });
const mul = (a, b) => rational(a.n * b.n, a.d * b.d);
const div = (a, b) => rational(a.n * b.d, a.d * b.n);
const nonzero = a => a.n !== 0n;

// Clear denominators once per row, especially for long solution coordinates.
function integralRow(row) {
  const scale = row.reduce((s, v) => s / gcd(s, v.d) * v.d, 1n);
  return { scale, entries: row.map(v => v.n * (scale / v.d)) };
}

function pairing(x, y) {
  const n = x.entries.reduce((s, a, i) => s + a * y.entries[i], 0n);
  return rational(n, x.scale * y.scale);
}

const dot = (x, y) => pairing(integralRow(x), integralRow(y));
function apply(A, x) {
  const v = integralRow(x);
  return A.map(row => pairing(integralRow(row), v));
}

const subtract = (x, a, y) => x.map((v, i) => add(v, neg(mul(a, y[i]))));
const show = a => a.d === 1n ? String(a.n) : `${a.n}/${a.d}`;
const vector = x => x.map(show);
const rows = A => A.map(vector);
const fits = a => String(abs(a.n)).length <= DIGITS && String(a.d).length <= DIGITS;

function translation(locale) {
  if (locale !== 'zh' && locale !== 'en') throw new RangeError('语言须为 zh 或 en / Locale must be zh or en');
  return (zh, en) => locale === 'zh' ? zh : en;
}

// Number inputs mean their shortest decimal spelling. Strings preserve digits
// beyond Number precision. Bound the exponent before constructing a power.
function scalar(value, name, t) {
  const invalid = () => { throw new TypeError(name + t(' 须为整数、分数或有限小数', ' must be an integer, fraction or finite decimal')); };
  const tooLarge = () => { throw new RangeError(name + t(
    ` 超出范围，分子和分母各限 ${DIGITS} 位，指数绝对值至多 ${DIGITS}`,
    ` is out of range. Numerator and denominator allow ${DIGITS} digits each and |exponent| ≤ ${DIGITS}`)); };
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) invalid();
    if (Number.isInteger(value) && !Number.isSafeInteger(value)) {
      throw new RangeError(name + t(' 超出安全整数范围，请改用字符串', ' exceeds the safe integer range. Use a string'));
    }
    value = String(value);
  }
  if (typeof value !== 'string') invalid();
  if (value.length > 80) throw new RangeError(name + t(' 最多允许 80 个字符', ' is limited to 80 characters'));
  const s = value.trim().replaceAll('−', '-');
  const fraction = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(s);
  let result;
  if (fraction) {
    const d = BigInt(fraction[2]);
    if (!d) throw new RangeError(name + t(' 的分母不能为零', ' has a zero denominator'));
    result = rational(BigInt(fraction[1]), d);
  } else {
    const decimal = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:[eE]([+-]?\d+))?$/.exec(s);
    if (!decimal) invalid();
    const exponent = Number(decimal[3] ?? 0);
    if (Math.abs(exponent) > DIGITS) tooLarge();
    const [whole, part = ''] = decimal[2].split('.');
    const n = BigInt(decimal[1] + whole + part);
    const shift = exponent - part.length;
    result = shift < 0 ? rational(n, 10n ** BigInt(-shift)) : rational(n * 10n ** BigInt(shift));
  }
  if (!fits(result)) tooLarge();
  return result;
}

export function validateGeometryInput(input, locale = 'zh') {
  parse(input, translation(locale));
}

const sampleKey = (matrix, df) => JSON.stringify([matrix, df]);

// A change of hypothesis can affect admissibility, but it does not produce
// a second numerical example. Use the same exact parser as the solver.
export function geometrySampleKey(input) {
  const { A, b } = parse({ matrix: input?.matrix, df: input?.df, condition: 'symmetric' }, translation('zh'));
  return sampleKey(rows(A), vector(b));
}

function parse(input, t) {
  const { matrix, df, condition } = input ?? {};
  const n = matrix?.length;
  if (!Array.isArray(matrix) || !n || n > MAX_DIM) {
    throw new RangeError(t('矩阵维数须在 1 到 8 之间', 'Matrix dimension must be between 1 and 8'));
  }
  if (!['positive', 'nondegenerate', 'symmetric'].includes(condition)) {
    throw new TypeError(t('条件须为 positive、nondegenerate 或 symmetric', 'Condition must be positive, nondegenerate or symmetric'));
  }
  if (!Array.isArray(df) || df.length !== n) {
    throw new TypeError(t(`df 须有 ${n} 个分量`, `df must have ${n} components`));
  }
  const indices = range(n);
  const A = indices.map(i => {
    if (!Array.isArray(matrix[i]) || matrix[i].length !== n) {
      throw new TypeError(t('B 须为方阵', 'B must be a square matrix'));
    }
    return indices.map(j => scalar(matrix[i][j], `B[${i + 1},${j + 1}]`, t));
  });
  for (const i of indices) for (let j = 0; j < i; j++) {
    if (show(A[i][j]) !== show(A[j][i])) {
      throw new TypeError(t('B 须对称', 'B must be symmetric') + ` (B[${i + 1},${j + 1}] ≠ B[${j + 1},${i + 1}])`);
    }
  }
  return { A, b: indices.map(i => scalar(df[i], `df[${i + 1}]`, t)), condition };
}

// Bareiss update, with exact division by the preceding pivot minor.
function eliminate(row, pivotRow, j, previous) {
  const pivot = pivotRow[j], factor = row[j];
  return row.map((v, i) => (pivot * v - factor * pivotRow[i]) / previous);
}

// The nonzero reduced rows P give quotient coordinates: P[:, pivots] = I.
// The free coordinates in each kernel vector give an independent identity block.
function reduceSystem(A, b) {
  const n = A.length;
  const augmented = A.map((row, i) => integralRow([...row, b[i]]));
  const R = augmented.map(row => row.entries);
  const pivots = [];
  let divisor = augmented.reduce((d, row) => d * row.scale, 1n);
  let previous = 1n;
  // Fraction-free Gauss–Jordan. Each step leaves all pivot columns scaled
  // by the current minor. Division by the previous minor is exact (Bareiss).
  for (let j = 0; j < n; j++) {
    const r = pivots.length;
    const i = R.findIndex((row, k) => k >= r && row[j] !== 0n);
    if (i < 0) continue;
    if (i !== r) {
      [R[i], R[r]] = [R[r], R[i]];
      divisor = -divisor;
    }
    const pivot = R[r][j];
    for (let k = 0; k < n; k++) {
      if (k !== r) R[k] = eliminate(R[k], R[r], j, previous);
    }
    previous = pivot;
    pivots.push(j);
  }
  const rank = pivots.length;
  const det = rank === n ? rational(previous, divisor) : ZERO;
  const P = R.slice(0, rank).map(row => row.slice(0, n).map(v => rational(v, previous)));
  const free = range(n).filter(j => !pivots.includes(j));
  const kernel = free.map(j => {
    const k = unit(n, j);
    pivots.forEach((p, i) => { k[p] = neg(P[i][j]); });
    return k;
  });
  const values = kernel.map(k => dot(b, k));
  const obstruction = values.findIndex(nonzero);
  const w = obstruction < 0 ? unit(n, -1) : null;
  if (w) pivots.forEach((p, i) => { w[p] = rational(R[i][n], previous); });
  return { pivots, rank, P, kernel, values, obstruction, w, det };
}

// Do not swap rows here. At step j the row has the form [xᵀB | xᵀ],
// with x[j] > 0, later x entries zero and (Bx)[0..j-1] zero. Thus the
// pivot has the sign of B(x,x). A zero row on the left lies in the radical.
function testPositivity(A) {
  const n = A.length;
  const R = A.map((row, i) => integralRow([...row, ...unit(n, i)]));
  const leadingMinors = [];
  let previous = 1n, divisor = 1n;
  for (let j = 0; j < n; j++) {
    const row = R[j].entries;
    const pivot = row[j];
    if (pivot <= 0n) {
      const i = row.slice(0, n).findIndex(v => v !== 0n);
      if (i < 0) continue;
      const x = row.slice(n).map(v => rational(v, row[n + j]));
      if (pivot < 0n) return { negative: x, leadingMinors: null };
      // Isotropic but outside the radical. B(eᵢ − a x, eᵢ − a x) is
      // affine in a, so pick a to make the square exactly -1.
      const a = div(add(A[i][i], ONE), rational(2n * row[i], row[n + j]));
      return { negative: subtract(unit(n, i), a, x), leadingMinors: null };
    }
    divisor *= R[j].scale;
    leadingMinors.push(show(rational(pivot, divisor)));
    for (let i = j + 1; i < n; i++) R[i].entries = eliminate(R[i].entries, row, j, previous);
    previous = pivot;
  }
  return { negative: null, leadingMinors: leadingMinors.length === n ? leadingMinors : null };
}

function ascentWitness(A, b, w, derivative, negative, kernel) {
  // Prefer a witness for the supplied df. At df = 0 an affine family also
  // contains nonzero solutions, although the canonical representative is zero.
  const x = w && derivative.n <= 0n && w.some(nonzero) ? w
    : !b.some(nonzero) && kernel.length ? kernel[0] : negative ?? kernel[0];
  if (!x) return null;
  const d = apply(A, x);
  return {
    vector: vector(x), df: vector(d), directionalDerivative: show(dot(d, x)),
    sameDf: d.every((v, i) => show(v) === show(b[i])),
  };
}

/** Solve over R and provide exact rational certificates for this input. */
export function analyzeGeometry(input, locale = 'zh') {
  const t = translation(locale);
  const { A, b, condition } = parse(input, t);
  const { rank, det, pivots, P, kernel, values, obstruction, w } = reduceSystem(A, b);
  const { negative, leadingMinors } = testPositivity(A);
  const positiveDefinite = leadingMinors !== null;
  const nondegenerate = rank === A.length;
  const derivative = w && dot(b, w);
  const result = {
    matrix: rows(A), df: vector(b), condition, positiveDefinite, nondegenerate,
    admissible: condition === 'positive' ? positiveDefinite : condition === 'nondegenerate' ? nondegenerate : true,
    rank, determinant: show(det), solution: !w ? 'none' : nondegenerate ? 'unique' : 'affine',
    particular: w && vector(w), kernel: rows(kernel),
    directionalDerivative: derivative && show(derivative), ascent: derivative && derivative.n > 0n,
    contradiction: w ? null : { vector: vector(kernel[obstruction]), value: show(values[obstruction]) },
    ascentCounterexample: ascentWitness(A, b, w, derivative, negative, kernel),
    certificate: { pivots, kernelEvaluations: vector(values), leadingMinors },
    quotient: {
      dimension: rank, formWellDefined: true, dfWellDefined: !!w, uniqueClass: !!w,
      projection: rows(P), matrix: pivots.map(i => pivots.map(j => show(A[i][j]))),
      df: w && pivots.map(i => show(b[i])), coordinates: w && pivots.map(i => show(w[i])),
    },
  };
  result.findings = describe(result, A, b, w, kernel, t);
  result.variants = variants(result, t);
  return result;
}

// Independent determinant via Laplace expansion. A column subset determines
// the remaining rows, so at most 2^8 minors are visited per check.
function determinant(A) {
  const M = A.map(integralRow);
  const memo = new Map([[0, 1n]]);
  function expand(i, mask) {
    if (memo.has(mask)) return memo.get(mask);
    let total = 0n, sign = 1n;
    for (let j = 0; j < M.length; j++) {
      const bit = 1 << j;
      if (!(mask & bit)) continue;
      const a = M[i].entries[j];
      if (a) total += sign * a * expand(i + 1, mask ^ bit);
      sign = -sign;
    }
    memo.set(mask, total);
    return total;
  }
  return rational(expand(0, (1 << M.length) - 1), M.reduce((d, row) => d * row.scale, 1n));
}

const sized = (xs, n) => Array.isArray(xs) && xs.length === n;
const same = (xs, ys) => sized(xs, ys.length) && ys.every((v, i) => xs[i] === v);
const sameRows = (xs, ys) => sized(xs, ys.length) && ys.every((row, i) => same(xs[i], row));

// A determinant ratio can have many more digits than an input coefficient.
// Accept only bounded canonical output here, never feed it back into scalar().
function readVector(xs, n) {
  if (!sized(xs, n)) return null;
  const result = [];
  for (let i = 0; i < n; i++) {
    const s = xs[i];
    if (typeof s !== 'string' || s.length > 12288 || !/^-?\d+(?:\/[1-9]\d*)?$/.test(s)) return null;
    const [p, q = '1'] = s.split('/');
    const x = rational(BigInt(p), BigInt(q));
    if (show(x) !== s) return null;
    result.push(x);
  }
  return result;
}

/**
 * Check the finite certificate against the original input, without calling
 * analyzeGeometry, reducing its augmented matrix, or trusting rendered text.
 * A bad input throws. A missing, malformed or false certificate returns false.
 */
export function verifyGeometryCertificate(input, result, locale = 'zh') {
  const { A, b, condition } = parse(input, translation(locale));
  const n = A.length;
  const c = result?.certificate;
  const q = result?.quotient;
  const r = result?.rank;
  if (!c || !q || !Number.isInteger(r) || r < 0 || r > n || !sized(c.pivots, r)
      || result.condition !== condition || !sameRows(result.matrix, rows(A)) || !same(result.df, vector(b))) return false;
  const p = c.pivots;
  for (let i = 0; i < r; i++) {
    if (!Number.isInteger(p[i]) || p[i] < 0 || p[i] >= n || (i && p[i - 1] >= p[i])) return false;
  }

  // The invertible principal block gives rank ≥ r. Independent radical
  // vectors give rank ≤ r. Together they certify a basis of V/K.
  const G = p.map(i => p.map(j => A[i][j]));
  const minor = determinant(G);
  const free = range(n).filter(i => !p.includes(i));
  if (!nonzero(minor) || !sized(result.kernel, n - r) || result.nondegenerate !== (r === n)
      || result.determinant !== (r === n ? show(minor) : '0')) return false;
  const P = p.map(i => unit(n, i));
  const values = [];
  for (let j = 0; j < free.length; j++) {
    const k = readVector(result.kernel[j], n);
    if (!k || apply(A, k).some(nonzero) || free.some((i, l) => show(k[i]) !== (l === j ? '1' : '0'))) return false;
    p.forEach((i, l) => { P[l][free[j]] = neg(k[i]); });
    values.push(dot(b, k));
  }
  const bad = values.findIndex(nonzero);
  const ok = bad < 0;
  if (!same(c.kernelEvaluations, vector(values)) || q.dimension !== r || q.formWellDefined !== true
      || q.dfWellDefined !== ok || q.uniqueClass !== ok || !sameRows(q.matrix, rows(G))
      || !sameRows(q.projection, rows(P)) || result.solution !== (ok ? r === n ? 'unique' : 'affine' : 'none')) return false;

  if (ok) {
    const w = readVector(result.particular, n);
    if (!w || free.some(i => nonzero(w[i])) || !same(vector(apply(A, w)), vector(b))
        || result.contradiction !== null || !same(q.df, p.map(i => show(b[i])))
        || !same(q.coordinates, vector(apply(P, w)))) return false;
    const derivative = dot(b, w);
    if (result.directionalDerivative !== show(derivative) || result.ascent !== (derivative.n > 0n)) return false;
  } else if (!same(result.contradiction?.vector, result.kernel[bad]) || result.contradiction.value !== show(values[bad])
      || result.particular !== null || result.directionalDerivative !== null || result.ascent !== null
      || q.df !== null || q.coordinates !== null) return false;

  // Sylvester for a positive claim, direct substitution for a nonpositive one.
  const example = result.ascentCounterexample;
  if (result.positiveDefinite === true) {
    if (example !== null || r !== n || !sized(c.leadingMinors, n)) return false;
    for (let i = 1; i <= n; i++) {
      const d = i === n ? minor : determinant(A.slice(0, i).map(row => row.slice(0, i)));
      if (d.n <= 0n || c.leadingMinors[i - 1] !== show(d)) return false;
    }
  } else {
    const x = readVector(example?.vector, n);
    if (result.positiveDefinite !== false || c.leadingMinors !== null || !x?.some(nonzero)) return false;
    const d = apply(A, x);
    const v = dot(d, x);
    if (v.n > 0n || !same(example.df, vector(d)) || example.directionalDerivative !== show(v)
        || example.sameDf !== same(example.df, result.df)) return false;
  }
  return result.admissible === (condition === 'symmetric' || (condition === 'positive' ? result.positiveDefinite : r === n));
}

const tuple = xs => '(' + xs.join(', ') + ')';
const matrixText = A => '[' + A.map(tuple).join(', ') + ']';

/** Compact notation for a solution vector, an affine family or a contradiction witness. */
export function geometrySolutionText({ contradiction, particular, kernel }) {
  if (contradiction) return 'k = ' + tuple(contradiction.vector);
  if (!particular) return '';
  if (kernel.length > 1) return 'w ∈ ' + tuple(particular) + ' + K';
  return 'w = ' + tuple(particular) + (kernel.length ? ' + t·' + tuple(kernel[0]) : '');
}

function equation(row, rhs) {
  let lhs = '';
  row.forEach((v, i) => {
    if (v === '0') return;
    const negative = v.startsWith('-');
    const weight = negative ? v.slice(1) : v;
    lhs += lhs ? (negative ? ' - ' : ' + ') : (negative ? '-' : '');
    if (weight !== '1') lhs += weight + '·';
    lhs += row.length === 2 ? ['x', 'y'][i] : 'x' + (i + 1);
  });
  return lhs + ' = ' + rhs;
}

function describe(r, A, b, w, kernel, t) {
  const findings = [];
  const put = (key, kind, title, detail, extra) => findings.push({ key, kind, title, detail, ...extra });
  const q = r.quotient;
  const c = r.certificate;
  const selected = {
    positive: t('正定', 'positive definite'),
    nondegenerate: t('非退化', 'nondegenerate'),
    symmetric: t('仅要求对称', 'symmetry alone'),
  }[r.condition];
  put('domain', 'definition', t('从微分求向量', 'Recover a vector from a differential'), t(
    '固定一点，V 是有限维实向量空间，B 是对称双线性型，df ∈ V*。记 T(w) = B(w, ·)，K = ker T。由于 B 对称，在基上求 T(w) = df 等价于解 Bw = df。',
    'At one point take a finite-dimensional real vector space V, a symmetric bilinear form B and df ∈ V*. Write T(w) = B(w, ·) and K = ker T. Testing on a basis gives Bw = df by symmetry.'),
  { witness: [`B = ${matrixText(r.matrix)}`, `df = ${tuple(r.df)}`] });
  put('source-gap', 'gap', t('来源只登记了整体引用', 'The source reference is at object level'), t(
    '两篇正文给出了正定背景。梯度只引用度量整体，具体条件的形式依赖尚待核对。这里的放宽、算例与推导是新增研究。',
    'The texts assume positive definiteness. The gradient cites the whole metric object. Its formal dependence on this condition remains unchecked. The variations, computations and arguments here are new.'),
  { witness: ['mcs-content/objects/topology-dg/gradient.md · obj:tdg:gradient@1 · InnerRepresentation',
    'mcs-content/objects/topology-dg/metric.md · obj:tdg:metric@1 · PositiveMetric · anchor $'] });

  const yes = t('是', 'yes'), no = t('否', 'no');
  const example = r.ascentCounterexample;
  put('condition', 'finite', t('本例满足所选条件吗？', 'Does this input meet the condition?'), t(
    `所选条件为「${selected}」，${r.admissible ? '本例符合。' : '本例不符合。以下计算只描述实际的 B，不能用来反驳所选条件下的结论。'}正定和非退化均保留对称性。直接删去正定则允许退化。`,
    `Selected condition (${selected}) ${r.admissible ? 'holds.' : 'fails. The computation describes the actual B and cannot refute a claim under this condition.'} Symmetry is retained throughout. Dropping positivity outright permits degeneracy.`),
  { uses: ['domain'], witness: [
    `rank B = ${r.rank}, det B = ${r.determinant}, dim K = ${kernel.length}`,
    t(`正定 = ${r.positiveDefinite ? yes : no}，非退化 = ${r.nondegenerate ? yes : no}`,
      `Positive definite = ${r.positiveDefinite ? yes : no}, nondegenerate = ${r.nondegenerate ? yes : no}`),
    example ? `u = ${tuple(example.vector)}, B(u,u) = ${example.directionalDerivative} ≤ 0`
      : t('顺序主子式均为正 ', 'All leading principal minors are positive ') + tuple(c.leadingMinors),
  ] });

  const basisLines = kernel.map((k, i) =>
    `k${i + 1} = ${tuple(vector(k))}, Bk${i + 1} = ${tuple(vector(apply(A, k)))}, df(k${i + 1}) = ${c.kernelEvaluations[i]}`);
  put('rank', 'finite', t('哪些方向被 B 消去？', 'Which directions does B annihilate?'), t(
    '消元后，主元列给出像的一组基。每次让一个自由坐标取 1、其余自由坐标取 0，得到核的一组基。',
    'Pivot columns of the original matrix form an image basis. Setting one free coordinate to 1 and the others to 0 gives each kernel basis vector.'),
  { uses: ['domain'], witness: [
    t('主元列（从 1 起）', 'Pivot columns (one-based) ') + tuple(c.pivots.map(i => i + 1)),
    `rank B = ${r.rank}, dim K = ${kernel.length}`, ...(kernel.length ? basisLines : ['K = {0}']),
  ] });
  if (w) {
    const Bw = apply(A, w);
    const family = tuple(r.particular) + r.kernel.map((k, i) => ` + t${kernel.length > 1 ? i + 1 : ''}·${tuple(k)}`).join('');
    put('solution', 'finite', kernel.length ? t('有解但不唯一', 'Solutions form an affine space') : t('唯一解', 'Unique solution'),
      kernel.length ? t('每个参数可独立取任意实数，解集是 w₀ + K。', 'Each parameter is real and independent. The solution set is w₀ + K.')
        : t('代入满足方程，且两解之差只能是零。', 'Substitution works and a difference of solutions must vanish.'),
    { uses: ['rank'], witness: [
      `w₀ = ${tuple(r.particular)}, Bw₀ = ${tuple(vector(Bw))} = df`,
      ...q.projection.map((row, i) => equation(row, q.coordinates[i])), `w = ${family}`,
    ] });
    const sign = r.ascent ? t('严格上升', 'Strict first-order ascent')
      : r.directionalDerivative === '0' ? t('一阶变化为零', 'Zero first derivative') : t('严格下降', 'Strict first-order descent');
    put('directional-derivative', 'finite', sign, t(
      '以 df(w) > 0 判断一阶上升。任意两解相差 k ∈ K，而 df(k) = 0，所以所有解的方向导数相同。导数为零不判定高阶变化。',
      'First-order ascent means df(w) > 0. Solutions differ by k ∈ K and df(k) = 0, so they have the same derivative. A zero derivative leaves higher-order behavior open.'),
    { uses: ['solution'], witness: [`df(w₀) = ${tuple(vector(b))} · ${tuple(r.particular)} = ${r.directionalDerivative}`,
      `B(w₀,w₀) = ${show(dot(w, Bw))}`] });
  } else {
    const { vector: k, value } = r.contradiction;
    put('solution', 'counterexample', t('无解，对称性本身不保证存在', 'No solution under symmetry alone'), t(
      '在这个核向量上检验方程，两边取值矛盾。因此没有可供检验上升性的解。',
      'Evaluation on this kernel vector contradicts the equation. There is no solution whose ascent can be tested.'),
    { uses: ['rank'], witness: [`k = ${tuple(k)}, Bk = 0`, `B(w,k) = wᵀBk = 0 ≠ ${value} = df(k)`] });
  }

  if (example) {
    put('ascent-counterexample', 'counterexample',
      r.nondegenerate ? t('非退化不能保证上升', 'Nondegeneracy does not guarantee ascent')
        : t('对称型的非零解可以不升', 'A nonzero solution for a symmetric form need not ascend'),
      t(`${example.sameDf ? '沿用当前 df' : '固定 B，另取下列微分 d'}。取线性函数 f(z) = d(z)，直接代入即得非零解 u，但方向导数不为正。该反例独立于唯一性论证。`,
        `${example.sameDf ? 'Use the given df as d' : 'Keep B and use the different covector d below'}. For the linear function f(z) = d(z), direct substitution gives a nonzero solution u with nonpositive derivative. This test is independent of the uniqueness argument.`),
    { uses: ['domain'], premises: [r.nondegenerate ? `det B = ${r.determinant} ≠ 0` : 'B = Bᵀ'],
      witness: [`u = ${tuple(example.vector)} ≠ 0`, `Bu = ${tuple(example.df)} = d`,
        `d(u) = ${example.directionalDerivative} ≤ 0`] });
  }

  if (kernel.length) {
    put('quotient-question', 'question', t('能否把相差核向量的候选解视为同一个类？', 'Can we identify candidates differing by a kernel vector?'),
      t('把 w 换成 w+k 不改变左端。如果也把检验向量 v 换成 v+k，右端 df(v) 是否仍然不变？',
        'Replacing w by w+k leaves the left side unchanged. If the test vector v is also replaced by v+k, does df(v) stay unchanged?'),
    { uses: ['rank'], premises: ['k ∈ K'] });
  }
  put('quotient', 'finite', w ? t('商空间中有唯一解类', 'A unique solution class in V/K')
    : t('取商仍无解', 'The quotient cannot repair the obstruction'), w ? t(
    '用主元对应的基向量的类作基，P 给出商坐标。B 与 df 都不随代表元改变，所有解有同一组坐标。零维时用空元组表示唯一的类。',
    'Use the classes of pivot basis vectors as a basis and P for quotient coordinates. B and df are independent of representatives. All solutions give the same coordinates, the empty tuple in dimension zero.')
    : t('B 能下降到商空间。零向量和 k 代表同一个类，df 却在二者上取不同值，因而不能定义商空间的右端。',
      'B descends. The vectors 0 and k represent the same class but df takes different values on them. There is no induced right-hand side.'),
  { uses: kernel.length ? ['solution', 'quotient-question'] : ['solution'], witness: [
    `P = ${matrixText(q.projection)}, G = ${matrixText(q.matrix)}, B = PᵀGP`,
    ...(w ? [`d̄ = ${tuple(q.df)}, df = Pᵀd̄`, `[w] = Pw₀ = ${tuple(q.coordinates)}, G[w] = d̄`]
      : [`k = ${tuple(r.contradiction.vector)}, Pk = 0, df(k) = ${r.contradiction.value} ≠ df(0)`]),
  ] });
  generalFindings(put, t);
  return findings;
}

// These arguments concern arbitrary finite-dimensional real V. None of the
// finite observations above is a premise of a proof.
function generalFindings(put, t) {
  const scope = t('V 为有限维实向量空间，B 为对称双线性型，df ∈ V*。',
    'V is a finite-dimensional real vector space, B symmetric bilinear and df ∈ V*.');
  put('dual-map', 'proof', t('到对偶空间的映射与非退化条件', 'The map into the dual and nondegeneracy'), t(
    '固定 w，第二个变量的线性保证 T(w) ∈ V*。第一个变量的线性给出 T(au+bv) = aT(u)+bT(v)。非退化即 ker T = {0}，所以 T 单射。对偶基与原基等长，故 dim V* = dim V，有限维单射 T 也满射。于是每个 df 都有唯一解。',
    'Linearity in the second slot puts T(w) in V*. Linearity in the first gives T(au+bv) = aT(u)+bT(v). Nondegeneracy means ker T = {0}, hence injectivity. A dual basis has the same size as a basis of V, so dim V* = dim V. In finite dimensions T is therefore onto as well. Every df has a unique solution.'),
  { uses: ['domain'], premises: [scope, 'K = {0}'] });
  put('positive-ascent', 'proof', t('正定还保证严格上升', 'Positive definiteness also gives ascent'), t(
    '若 u ∈ K，则 B(u,u) = 0，正定迫使 u = 0，故 B 非退化。对任意非零解 w，令检验向量 v = w，得到 df(w) = B(w,w) > 0。这里用到了正定给出的符号。',
    'For u ∈ K we have B(u,u) = 0, so positivity forces u = 0 and gives nondegeneracy. For any nonzero solution w take the test vector v = w. Then df(w) = B(w,w) > 0 by positivity.'),
  { uses: ['domain'], premises: [scope, '∀u ≠ 0, B(u,u) > 0'] });
  put('existence', 'proof', t('可解当且仅当 df 在核上为零', 'Solvability is equivalent to df vanishing on K'), t(
    '令 K⁰ = {d ∈ V* | d(K) = 0}。对 k ∈ K，对称性给出 T(w)(k) = B(k,w) = 0，故 im T ⊆ K⁰。由秩与零化度定理，dim im T = dim V − dim K。把 K 的基扩充为 V 的基，K⁰ 中的泛函恰可在新增基向量上自由赋值，故维数相同，im T = K⁰。若 T(w₀) = df，则 T(w) = df 等价于 w − w₀ ∈ K，解唯一当且仅当 K = {0}。',
    'Let K⁰ = {d ∈ V* | d(K) = 0}. For k ∈ K, symmetry gives T(w)(k) = B(k,w) = 0. Thus im T ⊆ K⁰. By rank-nullity, dim im T = dim V − dim K. Extend a basis of K to one of V. Functionals in K⁰ take arbitrary values exactly on the added basis vectors, giving the same dimension. Hence im T = K⁰. If T(w₀) = df, then T(w) = df iff w − w₀ ∈ K. Uniqueness then holds iff K = {0}.'),
  { uses: ['domain'], premises: [scope] });
  put('quotient-proof', 'proof', t('取商后哪些映射良定义？', 'Which maps descend to the quotient?'), t(
    '因 K 是线性映射的核，换代表元后线性组合只相差 K 中的向量。对 k,l ∈ K，双线性和对称性给出 B(u+k,v+l) = B(u,v)。若 [u] 配对所有类均为零，则 u ∈ K，故诱导型非退化。df(v+k) − df(v) = df(k)，故 df 恰在消去 K 时下降。反过来，商上的泛函与投影复合就还原为 K⁰ 中的泛函，故 (V/K)* ≅ K⁰。映射 [w] ↦ T(w) 良定义，像为 K⁰，核只含零类，所以每个可解右端对应唯一解类。',
    'As the kernel of a linear map, K is a subspace. Changing representatives changes a linear combination only by an element of K. For k,l ∈ K, bilinearity and symmetry give B(u+k,v+l) = B(u,v). If [u] pairs to zero with every class then u ∈ K, so the induced form is nondegenerate. Since df(v+k) − df(v) = df(k), df descends exactly when it kills K. Composing with the projection recovers the original functional, so (V/K)* ≅ K⁰. The map [w] ↦ T(w) is well defined, has image K⁰ and has only the zero class in its kernel. Each compatible right-hand side determines one class.'),
  { uses: ['existence'], premises: [scope] });
  put('additivity', 'proof', t('解类映射的可加性', 'Additivity of the solution-class map'), t(
    '设 d,e 分别有解 u,v。任一解换成同一方程的另一解，差都在 K 中，所以 S(d) = [u]、S(e) = [v] 与选择无关。逐个检验 z，B(au+bv,z) = a d(z)+b e(z)，故 S(ad+be) = [au+bv] = aS(d)+bS(e)。取 a=b=1 即可加性。K = {0} 时这也证明向量解本身的线性。',
    'Choose solutions u,v for d,e. Replacing either by another solution changes it by an element of K, so S(d) = [u] and S(e) = [v] are independent of the choices. For every z, B(au+bv,z) = a d(z)+b e(z), giving S(ad+be) = [au+bv] = aS(d)+bS(e). Take a=b=1 for additivity. For K = {0} this proves linearity of the vector solution itself.'),
  { uses: ['domain'], premises: [scope, 'T(u) = d, T(v) = e, a,b ∈ ℝ'] });
  put('quotient-conjecture', 'conjecture', t('允许退化后，上升性需要什么条件？', 'What could restore ascent with degeneracy?'), t(
    '待单独检验的猜想是，所有可下降的非零 df 都在解类上严格上升，当且仅当 B 半正定。需检验 B(u,u) = 0 的向量与 K 的关系，单个算例无法判定全称命题。',
    'We conjecture that every nonzero df that descends gives strict ascent on its solution class iff B is positive semidefinite. Investigate the relation between B(u,u) = 0 and membership in K. One computation cannot establish the universal claim.'),
  { uses: ['quotient', 'quotient-proof'] });
  put('pseudometric-analogy', 'analogy', t('与合并零距离点类比', 'Comparison with identifying points at zero distance'), t(
    '伪度量空间按零距离合并点，这里按差属于 K 合并向量。两处都要检验换代表元的影响。类比没有给出伪度量，也不能据此用 B(u,u) = 0 代替 u ∈ K。',
    'A pseudometric identifies points at zero distance. Here the difference must lie in K. Both constructions ask what survives a change of representative. The analogy supplies no pseudometric and does not justify replacing u ∈ K by B(u,u) = 0.'),
  { uses: ['quotient-proof'] });
}

// Generate inputs only. In particular an untried variant has no cached answer.
// Use a pivot and a free coordinate when possible to couple two directions.
function variants(r, t) {
  const n = r.df.length;
  const indices = range(n);
  const basis = i => vector(unit(n, i));
  const pivot = r.certificate.pivots[0] ?? 0;
  const free = indices.find(i => !r.certificate.pivots.includes(i));
  const other = free !== undefined && free !== pivot ? free : (pivot + 1) % n;
  const seen = new Set([sampleKey(r.matrix, r.df)]);
  const main = [], quotient = [];
  function propose(branch, key, title, matrix, df, condition) {
    const id = sampleKey(matrix, df);
    if (seen.has(id)) return;
    seen.add(id);
    const input = { matrix: matrix.map(row => row.slice()), df: df.slice(), condition };
    (branch === 'main' ? main : quotient).push({ branch, key, title, input });
  }

  // If the input is singular, cross the compatibility boundary by changing
  // only df. A pivot column is in the image, a free coordinate detects K.
  let d = free !== undefined && r.solution !== 'none' ? basis(free) : r.matrix[pivot];
  const example = r.ascentCounterexample;
  if (r.nondegenerate && example && !example.sameDf && example.df.every(s =>
    s.replace('-', '').split('/').every(part => part.length <= DIGITS))) d = example.df;
  if (same(d, r.df)) d = d.map(s => s === '0' ? s : s.startsWith('-') ? s.slice(1) : '-' + s);
  propose('main', 'change-df', r.admissible
    ? t('固定 B，换一个微分检验可解性与上升性', 'Keep B and test solvability and ascent for another differential')
    : t('固定 B，放宽条件并换一个微分', 'Keep B, relax the condition and change the differential'),
    r.matrix, d, r.admissible ? r.condition : r.nondegenerate ? 'nondegenerate' : 'symmetric');

  const axis = indices.find(i => r.df[i] !== '0') ?? pivot;
  const identity = indices.map(basis);
  const signature = identity.map(row => row.slice());
  signature[axis][axis] = '-1';
  const diagonal = 'diag' + tuple(signature.map((row, i) => row[i]));
  propose('main', 'change-sign', t(`保持 df，取 B = ${diagonal}`, `Keep df and set B = ${diagonal}`),
    signature, r.df, 'nondegenerate');
  // Keep the submitted covector and the complementary block of the
  // submitted form fixed. Kill one coordinate in both slots to keep symmetry.
  const j = indices.find(i => r.df[i] !== '0' && r.matrix[i].some(s => s !== '0')) ?? pivot;
  const dropped = r.matrix.map((row, i) => row.map((s, k) => i === j || k === j ? '0' : s));
  propose('main', 'drop-coordinate', t(`保持 df，让第 ${j + 1} 个基向量落入核`,
    `Keep df and put basis vector ${j + 1} in the kernel`), dropped, r.df, 'symmetric');
  propose('main', 'positive-control', t('改用标准内积复查同一微分', 'Check the same differential with the standard inner product'),
    identity, r.df, 'positive');

  // A rank-one form uuᵀ, or the zero form in dimension one. Compare a
  // covector in its image with a coordinate covector outside its image.
  const u = indices.map(i => n > 1 && (i === pivot || i === other) ? '1' : '0');
  const coupled = u.map(s => s === '1' ? u : basis(-1));
  const form = `B = uuᵀ, u = ${tuple(u)}`;
  propose('quotient', 'descend-df', t(`取 ${form}，用像中的微分检验解类`, `Use ${form} and test a covector in its image`),
    coupled, u, 'symmetric');
  propose('quotient', 'obstruct-df', t(`取 ${form}，检验第 ${pivot + 1} 个坐标微分能否下降`,
    `Use ${form} and test descent of coordinate covector ${pivot + 1}`),
    coupled, basis(pivot), 'symmetric');
  // Both tests may coincide with the base and change-df. Keep the full
  // dimension when probing the same obstruction with another covector.
  if (!quotient.length) {
    const probe = basis(pivot);
    probe[pivot] = r.df[pivot] === '-1' ? '2' : '-1';
    propose('quotient', 'kernel-test', t('用另一微分检验零类', 'Test the zero class with a different differential'),
      coupled, probe, 'symmetric');
  }

  const ordered = [];
  for (let i = 0; i < Math.max(main.length, quotient.length); i++) {
    if (main[i]) ordered.push(main[i]);
    if (quotient[i]) ordered.push(quotient[i]);
  }
  return ordered;
}

/** One bounded round. The budget counts additional solves, not the base input.
 * Each checked result supplies new variants for an explicit subsequent round. */
export function exploreGeometryVariants(input, budget, locale = 'zh') {
  const t = translation(locale);
  if (!Number.isSafeInteger(budget) || budget < 0) {
    throw new RangeError(t('试算预算须为非负安全整数', 'The trial budget must be a nonnegative safe integer'));
  }
  const base = analyzeGeometry(input, locale);
  const findings = [];
  const attempts = base.variants.map((variant, index) => {
    const { key, title, input: target } = variant;
    let status, reason, result;
    if (index >= budget) {
      status = 'untried';
      reason = t('预算不足，目标尚未检验。', 'Budget exhausted. This target is untested.');
    } else {
      try {
        result = analyzeGeometry(target, locale);
        if (!verifyGeometryCertificate(target, result, locale)) {
          throw new Error(t('精确证书未通过复核', 'The exact certificate failed its cross-check'));
        }
        status = 'checked';
        const label = { unique: t('唯一解', 'unique solution'), affine: t('多解', 'affine family'), none: t('无解', 'no solution') };
        reason = t(`本例证书通过复核，${label[result.solution]}。仅限本组输入。`,
          `Certificate checked for this input only, with ${label[result.solution]}.`);
      } catch (error) {
        status = 'interrupted';
        reason = t('核验中断，未作结论。', 'Check interrupted. No conclusion. ') + error.message;
      }
    }
    const finding = { key: 'variant-' + key, kind: status === 'checked' ? 'finite' : 'gap', title, detail: reason };
    if (status === 'checked') finding.witness = [`B = ${matrixText(result.matrix)}, df = ${tuple(result.df)}`,
      `rank B = ${result.rank}, det B = ${result.determinant}`,
      ...result.findings.find(f => f.key === 'solution').witness];
    findings.push(finding);
    return status === 'checked' ? { ...variant, status, reason, result } : { ...variant, status, reason };
  });
  return { base, budget, attempts, findings };
}
