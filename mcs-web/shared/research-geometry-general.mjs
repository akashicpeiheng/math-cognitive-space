import { analyzeGeometry, verifyGeometryCertificate } from './research-geometry.mjs';

// User inputs share the base engine's bounded decimal/fraction parser.
// A sum of two valid inputs may exceed the input digit limit.
// Internally scalars are canonical rational strings, including all outputs.
const pair = s => {
  const [p, q = '1'] = s.split('/');
  return [BigInt(p), BigInt(q)];
};

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
}

function rational(p, q) {
  const g = gcd(p, q) * (q < 0n ? -1n : 1n);
  return q === g ? String(p / g) : `${p / g}/${q / g}`;
}

// Accumulate before reducing, so products with large common denominators
// need only one final cancellation.
function dot(x, y) {
  let top = 0n, bottom = 1n;
  for (let i = 0; i < x.length; i++) {
    if (x[i] === '0' || y[i] === '0') continue;
    const [a, b] = pair(x[i]), [c, d] = pair(y[i]);
    const scale = b * d, g = gcd(bottom, scale);
    top = top * (scale / g) + a * c * (bottom / g);
    bottom *= scale / g;
  }
  return rational(top, bottom);
}

const product = (matrix, x) => matrix.map(row => dot(row, x));
const mix = (a, u, b, v) => u.map((x, i) => dot([a, b], [x, v[i]]));
const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
const nonzero = x => x !== '0';
const tuple = v => '(' + v.join(', ') + ')';
const asMatrix = rows => '[' + rows.map(tuple).join(', ') + ']';

function check(ok, t) {
  if (!ok) throw new Error(t('精确代入与证书不一致，已中止核对。', 'Exact substitution disagrees with the certificate. Check interrupted.'));
}

function solve(input, locale, t) {
  const r = analyzeGeometry(input, locale);
  check(verifyGeometryCertificate(input, r, locale), t);
  return r;
}

function readScalar(s, locale, t) {
  if (typeof s !== 'string') throw new TypeError(t('倍数 c 须用字符串输入。', 'Enter scalar c as a string.'));
  // Use the scalar identity to share the existing input grammar and bounds.
  // This normalization contributes no evidence to the linearity question.
  try {
    return analyzeGeometry({ matrix: [[1]], df: [s], condition: 'positive' }, locale).df[0];
  } catch (error) {
    throw new TypeError(error.message.replace('df[1]', 'c'));
  }
}

// Let P be the quotient projection and G the invertible principal block.
// Lift the columns of G⁻¹ to hᵢ, so B hᵢ = Pᵀeᵢ. For *any* solution w,
// (Pw)ᵢ = B(w,hᵢ) = d(hᵢ). This constructs targets independently of the
// proposed combination of the original solutions. Test d|K first.
function dualDirections(base, locale, t) {
  const { matrix: G, projection: P } = base.quotient;
  const { pivots } = base.certificate;
  return G.map((_, i) => {
    const unit = G.map((_, j) => Number(i === j));
    const column = solve({ matrix: G, df: unit, condition: 'nondegenerate' }, locale, t);
    check(column.solution === 'unique', t);
    const vector = base.df.map(() => '0');
    pivots.forEach((p, j) => { vector[p] = column.particular[j]; });
    const image = product(base.matrix, vector);
    check(same(image, P[i]), t);
    return { vector, image };
  });
}

function substitute(base, df, vector, t) {
  const image = product(base.matrix, vector);
  check(same(image, df), t);
  return { vector, image, coordinates: product(base.quotient.projection, vector) };
}

function equation(base, directions, df, expression, shift, t) {
  const kernelEvaluations = product(base.kernel, df);
  const j = kernelEvaluations.findIndex(nonzero);
  const common = { expression, df, kernelEvaluations };
  if (j >= 0) {
    const k = base.kernel[j];
    check(!product(base.matrix, k).some(nonzero), t);
    return { ...common, solution: 'none', particular: null, image: null, coordinates: null, shifted: null,
      contradiction: { vector: k.slice(), value: kernelEvaluations[j] } };
  }
  const particular = df.map(() => '0');
  base.certificate.pivots.forEach((p, i) => { particular[p] = dot(df, directions[i].vector); });
  const { image, coordinates } = substitute(base, df, particular, t);
  let shifted = null;
  if (shift) {
    shifted = substitute(base, df, mix('1', particular, '1', shift), t);
    check(!same(shifted.vector, particular) && same(shifted.coordinates, coordinates), t);
  }
  return { ...common, solution: shift ? 'affine' : 'unique', particular, image, coordinates, shifted, contradiction: null };
}

// "0 S(d)" still requires S(d) to exist. In contrast, S(0 d) is defined
// even for obstructed d. Track the operands in the expression explicitly.
function compare(base, equations, key, weights, operands, t) {
  const missing = operands.filter(k => equations[k].solution === 'none');
  const target = equations[key];
  const common = { weights, operands, missing };
  if (missing.length) {
    return { ...common, status: 'outside-domain', holds: null, candidate: null, shiftedCandidate: null };
  }
  const zeros = base.df.map(() => '0');
  const combine = shifted => {
    const pick = name => !operands.includes(name) ? zeros
      : shifted ? equations[name].shifted.vector : equations[name].particular;
    const vector = mix(weights[0], pick('first'), weights[1], pick('second'));
    const sample = substitute(base, target.df, vector, t);
    const sameVector = same(vector, target.particular);
    const sameClass = same(sample.coordinates, target.coordinates);
    // The zero-free-coordinate choice is itself linear, even if K ≠ 0.
    check(sameClass && (shifted || sameVector), t);
    return { ...sample, sameVector, sameClass };
  };
  check(target.solution !== 'none', t);
  return { ...common, status: base.kernel.length ? 'quotient' : 'vector', holds: true,
    candidate: combine(false), shiftedCandidate: base.kernel.length ? combine(true) : null };
}

// A single consistent choice rule can fail additivity. Demonstrate it at
// zero rather than comparing two unrelated choices for the same input.
function sectionCounterexample(base, t) {
  if (!base.kernel.length) return null;
  const zero = base.df.map(() => '0');
  const k = base.kernel[0];
  const atZero = substitute(base, zero, k.slice(), t);
  const sum = substitute(base, zero, mix('1', k, '1', k), t);
  check(!same(atZero.vector, sum.vector) && same(atZero.coordinates, sum.coordinates), t);
  return { atZero, sum };
}

// Solve every scalar constraint α(kᵢ) + λ β(kᵢ) = 0, not just the first.
function coefficientLocus(first, second) {
  const a = first.kernelEvaluations, b = second.kernelEvaluations;
  const i = b.findIndex(nonzero);
  if (i < 0) {
    const j = a.findIndex(nonzero);
    return j < 0
      ? { kind: 'all', value: null, witness: ['α|K = β|K = 0'] }
      : { kind: 'none', value: null, witness: [`α(k${j + 1}) = ${a[j]} ≠ 0, β(k${j + 1}) = 0`] };
  }
  const [p, q] = pair(a[i]), [r, s] = pair(b[i]);
  const value = rational(-p * s, q * r);
  const residual = mix('1', a, value, b);
  const witness = [`λ = −α(k${i + 1}) / β(k${i + 1}) = ${value}`, `(α + λβ)|K = ${tuple(residual)}`];
  return residual.some(nonzero) ? { kind: 'none', value: null, witness } : { kind: 'single', value, witness };
}

// Solves(x,d) denotes T(x)=d or T̄(x)=d in V*. Keeping Covector = V*
// makes an obstructed right-hand side meaningful even in the class version.
// The symbols describe a proposed interpretation, not axioms of real algebra.
function formalProblem(base, beta, scalar) {
  const W = base.nondegenerate ? 'Vector' : 'Class';
  const context = {
    signature: 'local:gradient-linearity/1', bases: ['o', W, 'Covector', 'Scalar'],
    constants: [
      { name: 'Solves', type: W + ' -> Covector -> o',
        background: W === 'Vector' ? 'T(x) = d' : 'T̄([x]) = d' },
      { name: 'a', type: 'Covector', background: 'α ∈ V*' },
      { name: 'b', type: 'Covector', background: 'β ∈ V*' },
      { name: 'c', type: 'Scalar', background: 'c ∈ ℝ' },
      { name: 'u', type: W, background: 'S(α)' },
      { name: 'v', type: W, background: 'S(β)' },
      { name: 'z', type: W, background: 'S(α + cβ)' },
      { name: 'Mix', type: `Scalar -> ${W} -> ${W} -> ${W}`, background: `(c,u,v) ↦ u + cv ∈ ${W === 'Vector' ? 'V' : 'V/K'}` },
      { name: 'Combine', type: 'Scalar -> Covector -> Covector -> Covector', background: '(c,α,β) ↦ α + cβ ∈ V*' },
    ],
  };
  // Bind replay to the actual normalized data, without a locale-dependent
  // label or a lossy numeric hash. This is provenance, not a semantic check.
  const environment = JSON.stringify([context.signature, W, base.condition, base.matrix, base.df, beta, scalar]);
  return {
    context, environment, goal: 'Mix(c,u,v) = z',
    hypotheses: [
      { id: 'first', formula: 'Solves(u,a)' },
      { id: 'second', formula: 'Solves(v,b)' },
      { id: 'combine', formula: 'Solves(u,a) -> Solves(v,b) -> Solves(Mix(c,u,v),Combine(c,a,b))' },
      { id: 'target', formula: 'Solves(z,Combine(c,a,b))' },
      { id: 'unique', formula: `forall x:${W}. forall y:${W}. Solves(x,Combine(c,a,b)) -> Solves(y,Combine(c,a,b)) -> x = y` },
    ],
  };
}

function formalBoundary(base, equations, t) {
  const support = (id, key) => ({
    id, evidence: equations[key].solution === 'none' ? 'missing' : 'finite', uses: [key],
  });
  return {
    status: 'not-run',
    applicable: base.admissible && equations.first.solution !== 'none' && equations.second.solution !== 'none',
    premises: [
      support('first', 'first'), support('second', 'second'),
      { id: 'combine', evidence: 'manual', uses: ['linear-law'] },
      support('target', 'combination'),
      { id: 'unique', evidence: 'manual', uses: [base.nondegenerate ? 'vector-law' : 'class-law'] },
    ],
    scope: t('形式目标只从两条原方程、组合规则、目标方程与至多一解推出相等。即使搜索产生推导候选，实际几何含义仍需另查。',
      'The formal goal derives equality from two input equations, a combination rule, a target equation and at-most-one uniqueness. A search candidate still needs a separate geometric interpretation.'),
    gaps: [
      t('尚未把实向量空间、对偶、双线性和取商构造编码进签名。Mix 与 Combine 的线性法则仍靠解释。',
        'Real vector spaces, duality, bilinearity and quotient formation are not encoded. The intended operations Mix and Combine still require interpretation.'),
      t('Solves 与实际方程的对应、u,v,z 的指派、组合规则及唯一性均未由形式系统从 B 导出。若有缺失的解，相关常元无法按本例指派。',
        'The link from Solves to the equation, the assignments of u,v,z, the combination rule and uniqueness have not been derived formally from B. Missing solutions prevent those assignments.'),
      t('坐标证书与抽象对象的对应尚未形式化。本函数未运行证明搜索或独立内核重放。库中对象的整体引用没有给出这些桥梁。',
        'The coordinate certificates have no formal bridge to the abstract objects. Neither search nor independent kernel replay has run here. Whole-object library references do not supply those bridges.'),
    ],
  };
}

function references(t) {
  return [
    ['gradient', 'InnerRepresentation', t('梯度的表示方程', 'Gradient representation equation')],
    ['metric', 'PositiveMetric', t('原定义的对称正定背景', 'Symmetric positive definite background of the original definition')],
    ['frechet', 'FrechetRemainder', t('固定点的微分是线性映射', 'The differential at a fixed point is a linear map')],
  ].map(([name, symbol, role]) => ({
    id: 'obj:tdg:' + name, version: '1', anchor: 'definition', status: 'DEF',
    path: 'mcs-content/objects/topology-dg/' + name + '.md', symbol, role,
  }));
}

function manualArgument(t) {
  const scope = t('固定有限维实向量空间 V 和对称双线性型 B。令 T(w) = B(w, ·)，K = ker T，K⁰ = {d ∈ V* | d|K = 0}。',
    'Fix a finite-dimensional real vector space V and a symmetric bilinear form B. Put T(w) = B(w, ·), K = ker T and K⁰ = {d ∈ V* | d|K = 0}.');
  const steps = [
    {
      key: 'domain-law', title: t('先确定能取梯度的微分', 'Identify the domain'),
      premises: [scope], uses: ['setting'],
      detail: t(
        '双线性使 T 成为到 V* 的线性映射。对每个 k ∈ K，对称性给出 T(w)(k) = B(k,w) = 0。故 im T ⊆ K⁰。把 K 的基扩充为 V 的基。新增基向量的像生成 im T，且线性无关，因为这些向量的组合落在 K 中时各系数必为零。消去 K 的泛函恰能在新增基向量上自由赋值。两空间维数均为 dim V − dim K，故 im T = K⁰。',
        'Bilinearity makes T linear into V*. For k ∈ K, symmetry gives T(w)(k) = B(k,w) = 0, so im T ⊆ K⁰. Extend a basis of K to V. The images of the added vectors span im T and are independent since a combination of the added vectors in K must have all coefficients zero. A functional annihilating K is freely specified on those same vectors. Both dimensions are dim V − dim K, giving im T = K⁰.'),
    },
    {
      key: 'vector-law', title: t('何时得到唯一向量？', 'When is the vector unique?'),
      premises: ['d ∈ K⁰'], uses: ['domain-law'],
      detail: t(
        '取 T(u) = d。由线性，T(x) = d 当且仅当 x − u ∈ K，故全体解为 u + K。非退化即 K = {0}，这时 K⁰ = V*，每个 d 都有唯一向量解 S(d)。正定足以推出非退化，因为 k ∈ K 蕴含 B(k,k) = 0。这里不需要正定给出的符号。',
        'Take T(u) = d. By linearity T(x) = d iff x − u ∈ K, giving u + K as the solution set. Nondegeneracy means K = {0}. Then K⁰ = V* and every d has a unique vector solution S(d). Positive definiteness suffices since k ∈ K implies B(k,k) = 0. The sign condition is unnecessary here.'),
    },
    {
      key: 'class-law', title: t('非唯一时把值改成解类', 'Use solution classes when representatives vary'),
      premises: ['d ∈ K⁰'], uses: ['vector-law'],
      detail: t(
        '对 k ∈ K，T(u+k) = T(u)，故 T̄([u]) = T(u) 良定义。若两类的像相同，代表元之差在 K 中，因而两类相等。由 im T = K⁰，每个 d ∈ K⁰ 恰对应一个解类 S(d) ∈ V/K。并且 d(v+k) = d(v)，故 d 也能作用在商类上。若 d 不消去 K，零类的两个代表元就可能取不同值。',
        'For k ∈ K, T(u+k) = T(u), so T̄([u]) = T(u) is well defined. Equal images make representatives differ by an element of K, hence the classes agree. Since im T = K⁰, each d ∈ K⁰ has exactly one solution class S(d) ∈ V/K. Also d(v+k) = d(v), so d acts on classes. If d fails to kill K, two representatives of zero can give different values.'),
    },
    {
      key: 'linear-law', title: t('逐方向验证加法和数乘', 'Check addition and scaling on every direction'),
      premises: ['α, β ∈ K⁰', 'a,b ∈ ℝ', 'T(u) = α, T(v) = β'], uses: ['vector-law', 'class-law'],
      detail: t(
        '对任意方向 h，B(au+bv,h) = aB(u,h)+bB(v,h) = aα(h)+bβ(h)。所以 au+bv 解右端 aα+bβ。若改取 u+k、v+l，组合只变动 ak+bl ∈ K。由向量或解类的唯一性，S(aα+bβ) = aS(α)+bS(β)。取 (a,b) = (1,1) 得可加性，取 (c,0) 得齐次性。任意挑选的代表元无需满足向量等式。',
        'For every direction h, B(au+bv,h) = aB(u,h)+bB(v,h) = aα(h)+bβ(h). Thus au+bv solves the equation for aα+bβ. Replacing u,v by u+k,v+l changes the combination by ak+bl ∈ K. Uniqueness of vectors or classes gives S(aα+bβ) = aS(α)+bS(β). Set (a,b) = (1,1) for addition and (c,0) for homogeneity. Arbitrary representatives need not agree as vectors.'),
    },
    {
      key: 'section-law', title: t('选代表元后仍能保持线性吗？', 'Can a choice of representatives preserve linearity?'),
      premises: ['V = H ⊕ K'], uses: ['domain-law', 'linear-law'],
      detail: t(
        '把 K 的基扩充为 V 的基，取新增向量张成的补空间 H。每个解类与 H 恰交于一点，因为 V = H ⊕ K。这个代表元选择 R₀ 线性，因为代表元的线性组合仍在 H 中且解对应方程。若有非零 k ∈ K，另一选择 R(d) = R₀(d)+k 仍逐个解方程，却有 R(0+0) = k ≠ 2k = R(0)+R(0)。',
        'Extend a basis of K to V and let the added vectors span a complement H. Each solution class meets H once since V = H ⊕ K. The resulting choice R₀ is linear because a linear combination stays in H and solves the corresponding equation. For nonzero k ∈ K the choice R(d) = R₀(d)+k still solves each equation, yet R(0+0) = k ≠ 2k = R(0)+R(0).'),
    },
    {
      key: 'obstruction-law', title: t('组合可解能否反推原式？', 'Can solvability be read backwards?'),
      premises: ['α, β ∈ V*', 'c ∈ ℝ'], uses: ['domain-law'],
      detail: t(
        '限制映射 d ↦ d|K 线性，故 α+cβ 可解当且仅当 α|K+cβ|K = 0。若仅一项在 K 上非零，非零系数不能消除它。若两项都不消去 K，限制却可能相消。即使 c = 0 时 cβ 有解，若 β 无解，表达式 cS(β) 仍无定义。',
        'Restriction d ↦ d|K is linear. Thus α+cβ is solvable exactly when α|K+cβ|K = 0. A single nonzero restriction cannot disappear with a nonzero coefficient. Two nonzero restrictions can cancel. Even though cβ is solvable at c = 0, the expression cS(β) is undefined if β is outside the domain.'),
    },
  ];
  return { status: 'manual-candidate', scope, steps };
}

function describe(r, t) {
  const findings = [];
  const add = (key, kind, title, detail, extra) => findings.push({ key, kind, title, detail, ...extra });
  const quotient = r.space === 'quotient';
  const { first, second } = r.equations;
  add('setting', 'definition', t('固定 B，只改变微分', 'Fix B and vary the differential'),
    r.manualProof.scope + t('α = df，β 为第二个微分。数值计算使用精确有理数。', ' Let α = df and β be the second differential. The computations use exact rationals.'),
    { witness: [`B = ${asMatrix(r.matrix)}, c = ${r.scalar}`, `α = ${tuple(first.df)}, β = ${tuple(second.df)}`] });
  add('sources', 'observation', t('定义依据', 'Source definitions'),
    t('原梯度引用整个度量对象。放宽条件、线性论证和商空间实验均为本地补充。',
      'The gradient references the whole metric object. The weaker conditions, linearity argument and quotient experiments are local additions.'),
    { witness: r.references.map(ref => `${ref.id}@${ref.version}#${ref.anchor} · ${ref.symbol} · ${ref.role}`) });
  add('condition', 'finite', t('本例的适用范围', 'Applicability to this input'),
    r.admissible ? t('所选条件成立。', 'The selected condition holds.')
      : t('所选条件不成立。计算仍描述实际的 B，不能用作该条件下的证据。',
        'The selected condition fails. Computations describe the actual B and do not witness the selected premise.'),
    { uses: ['setting'], witness: [`rank B = ${r.rank}, dim K = ${r.kernel.length}, det B = ${r.determinant}`,
      ...r.kernel.map((k, i) => `k${i + 1} = ${tuple(k)}, Bk${i + 1} = 0`)] });
  add('directions', 'finite', t('从方向取值独立重建解', 'Reconstruct solutions from directional values'),
    r.rank ? t('P 给出商坐标。逐项检查 Bhᵢ = Pᵀeᵢ。若 Bw = d，则 (Pw)ᵢ = B(w,hᵢ) = d(hᵢ)。用这些数重建自由坐标为零的代表元，再代回全部方程。',
      'P gives quotient coordinates. Check Bhᵢ = Pᵀeᵢ. If Bw = d, then (Pw)ᵢ = B(w,hᵢ) = d(hᵢ). Reconstruct the representative with zero free coordinates and substitute in every equation.')
      : t('K = V，商空间为零维。仅零微分有解，零向量是它的一个代表元。',
        'K = V and the quotient has dimension zero. Only the zero differential is solvable, with zero as one representative.'),
    { uses: ['condition'], witness: [`P = ${asMatrix(r.projection)}`,
      ...r.directions.flatMap((h, i) => [
        `h${i + 1} = ${tuple(h.vector)}, Bh${i + 1} = ${tuple(h.image)}`,
        `α(h${i + 1}) = ${h.firstValue}, β(h${i + 1}) = ${h.secondValue}, (α+cβ)(h${i + 1}) = ${h.combinationValue}`,
      ])] });

  for (const [key, eq] of Object.entries(r.equations)) {
    const comparison = r.checks[key];
    const d = eq.expression;
    const witness = [`${d} = ${tuple(eq.df)}`];
    if (quotient) witness.push(`(${d})|K = ${tuple(eq.kernelEvaluations)}`);
    if (eq.contradiction) {
      const { vector, value } = eq.contradiction;
      witness.push(`k = ${tuple(vector)}, B(w,k) = 0 ≠ ${value} = (${d})(k)`);
    } else {
      witness.push(`w₀ = ${tuple(eq.particular)}, Bw₀ = ${tuple(eq.image)}`);
      if (quotient) witness.push(`Pw₀ = ${tuple(eq.coordinates)}, w ∈ w₀ + K`);
    }
    let detail = eq.contradiction ? t('右端不消去核，无解。', 'The differential does not kill K. No solution.')
      : quotient ? t('解类唯一。', 'The class is unique.') : t('向量解唯一。', 'The vector solution is unique.');
    if (comparison?.candidate) {
      const { candidate, shiftedCandidate } = comparison;
      const expression = { sum: 'u+v', scaledFirst: 'cu', scaledSecond: 'cv', combination: 'u+cv', swappedCombination: 'cu+v' }[key];
      witness.push(`w* = ${expression} = ${tuple(candidate.vector)}, Bw* = ${tuple(candidate.image)}`);
      if (shiftedCandidate) {
        witness.push(`w*′ = ${tuple(shiftedCandidate.vector)}, Bw*′ = ${tuple(shiftedCandidate.image)}`,
          `Pw*′ = Pw* = Pw₀ = ${tuple(candidate.coordinates)}`);
      }
      detail += quotient ? t('改变原解代表元后，两种组合仍给出这个类。', ' Changing the source representatives preserves this class.')
        : t('原解的对应组合与独立求得的向量相等。', ' Combining the source solutions gives the independently reconstructed vector.');
    } else if (comparison) {
      const missing = comparison.missing.map(name => r.equations[name].expression).join(', ');
      detail += t(`因 ${missing} 无解，右侧的解运算无定义。即使系数为零也不能乘一个未定义的解。`,
        ` No solution exists for ${missing}, so the expression in the original solutions is undefined, even with a zero coefficient.`);
    }
    add(key, 'finite', t(`检验 ${d}`, `Check ${d}`), detail,
      { uses: ['directions', ...(comparison?.operands ?? [])], witness });
  }

  if (quotient && (first.shifted || second.shifted)) {
    add('representatives', 'finite', t('改换代表元', 'Change representatives'),
      t('同一方程有不同的向量解。检查改变前后的像和商坐标，线性结论针对解类。',
        'Different vectors solve the same equation. Compare their images and quotient coordinates. Linearity is asserted for classes.'),
      { uses: ['first', 'second'], witness: [first, second].flatMap((e, i) => {
        if (!e.shifted) return [];
        const name = i === 0 ? 'u' : 'v';
        return [`${name} = ${tuple(e.particular)}, ${name}′ = ${tuple(e.shifted.vector)}`,
          `B${name}′ = B${name} = ${tuple(e.shifted.image)}, P${name}′ = P${name} = ${tuple(e.shifted.coordinates)}`];
      }) });
  }
  if (r.sectionCounterexample) {
    const { atZero, sum } = r.sectionCounterexample;
    add('section-counterexample', 'counterexample', t('逐个选出解，仍可能破坏加法', 'Choosing a solution need not preserve addition'),
      t('将每个自由坐标为零的代表元都平移同一个非零核向量 k。零微分就能检验这个选择 R。商坐标相同，向量却不相等。',
        'Shift every representative with zero free coordinates by the same nonzero kernel vector k. Test this choice R at zero. The quotient coordinates agree while the vectors differ.'),
      { uses: ['directions'], witness: [
        `R(0+0) = ${tuple(atZero.vector)} ≠ ${tuple(sum.vector)} = R(0)+R(0)`,
        `Bk = B(2k) = ${tuple(atZero.image)}, Pk = P(2k) = ${tuple(atZero.coordinates)}`,
      ] });
  }
  const locus = r.coefficientLocus;
  add('coefficient-locus', 'finite', t('哪些 λ 让 α + λβ 可解？', 'Which λ make α + λβ solvable?'),
    locus.kind === 'all' ? t('任意实数 λ。', 'Every real λ.') : locus.kind === 'none'
      ? t('没有实数 λ 能同时消去全部障碍。', 'No real λ cancels every obstruction.')
      : t(`唯一可行系数为 λ = ${locus.value}。`, `The only feasible coefficient is λ = ${locus.value}.`),
    { uses: ['first', 'second'], witness: locus.witness });
  if (!r.checks.combination.candidate && r.equations.combination.particular) {
    add('domain-recovery', 'counterexample', t('组合有解不能反推两个原解都存在', 'A solvable combination need not have solvable inputs'),
      r.scalar === '0' ? t('系数为零，右端只剩 α。不能由此给 β 指派解。',
        'The zero coefficient leaves only α on the right. This does not assign a solution to β.')
        : t('两个非零核限制恰好抵消。组合有解，两个原解仍不存在。', 'Two nonzero restrictions cancel. Neither input has a solution.'),
      { uses: ['first', 'second', 'combination', 'coefficient-locus'] });
  }
  for (const step of r.manualProof.steps) findings.push({ ...step, kind: 'proof' });
  add('formal-target', 'observation', t('可提交的条件推导', 'Conditional derivation ready to submit'), r.formal.scope,
    { uses: ['linear-law'], premises: r.problem.hypotheses.map(h => h.formula), witness: [r.problem.goal] });
  add('bridges', 'gap', t('尚待核对的对应关系', 'Unverified bridges'),
    t('一般论证均为待核对的人工推导。', 'The general arguments are manual candidates awaiting review.'),
    { uses: ['sources', 'formal-target'], witness: r.formal.gaps });
  return findings;
}

/**
 * One fixed B, two covectors α and β. The primary combination is α+cβ.
 * The other orientation is kept separately. No proof search, IO or AI here.
 */
export function analyzeGradientLinearity(input, secondDf, scalar, locale = 'zh') {
  const t = (zh, en) => locale === 'en' ? en : zh;
  const base = solve(input, locale, t);
  if (!Array.isArray(secondDf) || secondDf.length !== base.df.length ||
      base.df.some((_, i) => typeof secondDf[i] !== 'string')) {
    throw new TypeError(t(`第二个微分须含 ${base.df.length} 个字符串分量。`,
      `The second differential must have ${base.df.length} string components.`));
  }
  let second;
  try {
    second = solve({ matrix: base.matrix, condition: base.condition, df: secondDf }, locale, t);
  } catch (error) {
    throw new TypeError(t('第二个微分 ', 'Second differential ') + error.message);
  }
  const c = readScalar(scalar, locale, t);
  const directions = dualDirections(base, locale, t);
  const alpha = base.df, beta = second.df;
  const k = base.kernel[0], l = base.kernel[1] ?? (k && mix('1', k, '1', k));
  const firstEq = equation(base, directions, alpha, 'α', k, t);
  const secondEq = equation(base, directions, beta, 'β', l, t);
  for (const [eq, source] of [[firstEq, base], [secondEq, second]]) {
    check(same(eq.kernelEvaluations, source.certificate.kernelEvaluations), t);
    check(eq.solution === source.solution && (!eq.particular || same(eq.particular, source.particular)), t);
  }
  const equations = { first: firstEq, second: secondEq };
  const checks = {};
  const operations = [
    ['sum', 'α + β', ['1', '1'], ['first', 'second']],
    ['scaledFirst', 'cα', [c, '0'], ['first']],
    ['scaledSecond', 'cβ', ['0', c], ['second']],
    ['combination', 'α + cβ', ['1', c], ['first', 'second']],
    ['swappedCombination', 'cα + β', [c, '1'], ['first', 'second']],
  ];
  for (const [key, expression, weights, operands] of operations) {
    const df = mix(weights[0], alpha, weights[1], beta);
    equations[key] = equation(base, directions, df, expression, k, t);
    checks[key] = compare(base, equations, key, weights, operands, t);
  }
  for (const [i, h] of directions.entries()) {
    // Obstructed d still has values d(hᵢ) but these are not solution coordinates.
    const value = eq => eq.coordinates?.[i] ?? dot(eq.df, h.vector);
    h.firstValue = value(firstEq);
    h.secondValue = value(secondEq);
    h.combinationValue = value(equations.combination);
    check(dot(['1', c], [h.firstValue, h.secondValue]) === h.combinationValue, t);
  }
  const coefficient = coefficientLocus(firstEq, secondEq);
  check((coefficient.kind === 'all' || coefficient.value === c) === !!equations.combination.particular, t);
  if (coefficient.kind === 'single') {
    const df = mix('1', alpha, coefficient.value, beta);
    const atValue = equation(base, directions, df, 'α + λβ', k, t);
    check(atValue.solution === 'affine', t);
    coefficient.atValue = atValue;
    coefficient.witness.push(`w₀ = ${tuple(atValue.particular)}, Bw₀ = ${tuple(atValue.image)} = α + λβ`);
  }
  const result = {
    matrix: base.matrix, condition: base.condition, admissible: base.admissible, scalar: c,
    rank: base.rank, determinant: base.determinant, kernel: base.kernel, projection: base.quotient.projection,
    space: base.nondegenerate ? 'vector' : 'quotient', directions, equations, checks, coefficientLocus: coefficient,
    sectionCounterexample: sectionCounterexample(base, t),
    references: references(t), manualProof: manualArgument(t), problem: formalProblem(base, beta, c),
    formal: formalBoundary(base, equations, t),
  };
  return { ...result, findings: describe(result, t) };
}
