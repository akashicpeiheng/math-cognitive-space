/**
 * Horn implications over one arbitrary structure. A trial may refute a
 * universally quantified rule, but never supplies a positive proof step.
 * No calls to a sampler, a mathematical engine, or a formal checker.
 */
import { geometrySampleKey } from './research-geometry.mjs';

const distinct = xs => [...new Set(xs)];
const number = index => '#' + (index + 1);
const signature = (premises, conclusion) => premises.join('-') + '-to-' + conclusion;

function algebra(t) {
  const properties = {
    rightUnit: '∃u ∀x, x ⋆ u = x',
    oneColumn: t('一列区分所有行', 'one column separates all rows'),
    injective: t('行两两不同', 'pairwise distinct rows'),
    twoColumns: 'H (s ≤ 2)', binary: 'K (k = 2)',
    associative: t('结合律', 'associativity'),
    quotientWellDefined: t('首次商乘法良定义', 'multiplication descends to the first quotient'),
    multiple: t('至少两次严格取商', 'at least two strict quotients'),
    fullDepth: t('恰有 n − 1 次严格取商', 'exactly n − 1 strict quotients'),
    nilpotent: t('幂零半群', 'nilpotent semigroup'),
    codingBound: 'n ≤ kˢ', squareBound: 'n ≤ k²', fourBound: 'n ≤ 4',
    refinementBound: 's ≤ n − 1',
  };
  const background = t(
    '任取非空有限集 G 及二元运算 ⋆。n = |G|，k 为全表取值数，s 是区分所有行对的最少列数。相同行使 s = ∞，此时不计算 kˢ。d 是合并相同行且阶数严格减小的取商次数。“幂零半群”要求结合律成立，且存在零元及一个长度，使该长度的所有乘积为零。右单位可为任意 u。H、K 都是对这张任意表的局部假设。',
    'For every nonempty finite G with a binary operation ⋆, n = |G|, k counts table values and s is the minimum number of columns separating all pairs of rows. Repeated rows give s = ∞, with kˢ unevaluated. Let d count the quotients that merge equal rows and decrease the order. A nilpotent semigroup requires associativity, a zero and a length at which all products vanish. A right identity may be any u. H and K are local hypotheses on this arbitrary table.');
  const manual = [
    [['injective'], 'codingBound', t(
      '行互异，故取全部列能区分行。按固定次序读取一个最小区分集，得到 n 个互异的长度 s 的词。每位至多 k 种选择，所以 n ≤ kˢ。s = 0 时仅有一个空词。',
      'All columns separate distinct rows. Read a minimum separating set in a fixed order. The n words are distinct, have length s and at most k choices per position. Hence n ≤ kˢ, including the single empty word for s = 0.')],
    [['twoColumns'], 'injective', t(
      'H 保证存在有限区分集。若两行相同，在该集上仍相同，矛盾。',
      'H supplies a finite separating set. Two equal rows would agree on this set, a contradiction.')],
    [['twoColumns', 'codingBound'], 'squareBound', t(
      '非空表有 k ≥ 1。用 H 比较指数，得到 n ≤ kˢ ≤ k²。',
      'A nonempty table has k ≥ 1. Under H, comparing exponents gives n ≤ kˢ ≤ k².')],
    [['binary', 'squareBound'], 'fourBound', t(
      '用 K 代入已得的上界，n ≤ k² = 2² = 4。',
      'Substitute K into the preceding bound to get n ≤ k² = 2² = 4.')],
    [['injective'], 'refinementBound', t(
      '从一组行开始。若某组还有两行，选一列将二者分开。旧组不会合并，组数至少增加一。至多 n − 1 步即得 n 个单点组。',
      'Begin with one block of rows. In a nonsingleton block select a column distinguishing two of its rows. No blocks merge and at least one splits. At most n − 1 steps suffice.')],
    [['rightUnit'], 'oneColumn', t(
      '把右单位 u 固定为列标，列中每个值 x ⋆ u = x 正好给出行标。',
      'Fix a right identity u as column index. Its entries x ⋆ u = x recover the row labels.')],
    [['oneColumn'], 'twoColumns', t(
      '这一列本身就是区分集，所以 s ≤ 1 ≤ 2。',
      'This column itself is a separating set, so s ≤ 1 ≤ 2.')],
    [['oneColumn', 'associative'], 'rightUnit', t(
      '设区分列为 c。有限集上 x ↦ x ⋆ c 单射因而满射，故有 u ⋆ c = c。于是 (x ⋆ u) ⋆ c = x ⋆ (u ⋆ c) = x ⋆ c。消去 c 得 x ⋆ u = x。',
      'For a separating column c, x ↦ x ⋆ c is injective and hence onto by finiteness. Choose u ⋆ c = c. Then (x ⋆ u) ⋆ c = x ⋆ (u ⋆ c) = x ⋆ c. Cancel c to get x ⋆ u = x.')],
    [['associative'], 'quotientWellDefined', t(
      '同类的 x、x′ 满足 x ⋆ y = x′ ⋆ y。对同类的 y、y′ 和任意 t，有 (x′ ⋆ y) ⋆ t = x′ ⋆ (y ⋆ t) = x′ ⋆ (y′ ⋆ t) = (x′ ⋆ y′) ⋆ t。故乘积类与两个代表均无关。',
      'Equal rows x,x′ give x ⋆ y = x′ ⋆ y. For equal rows y,y′ and every t, (x′ ⋆ y) ⋆ t = x′ ⋆ (y ⋆ t) = x′ ⋆ (y′ ⋆ t) = (x′ ⋆ y′) ⋆ t. The product class is independent of both representatives.')],
    [['injective'], 'quotientWellDefined', t(
      '每个行等价类都只有一个代表，乘积类没有歧义。',
      'Each row class has one representative, so there is no ambiguity in its product.')],
    [['nilpotent'], 'associative', t(
      '这里的幂零指半群中存在零元，某个固定长度的所有乘积均为零。半群的运算满足结合律。',
      'Nilpotence here means a semigroup with a zero in which all products of some fixed length vanish. A semigroup is associative by definition.')],
    [['multiple'], 'quotientWellDefined', t(
      '若首次商乘法不成立，就不能完成第一次严格取商，更无法完成第二次。',
      'A second strict quotient requires a well-defined multiplication already at the first step.')],
  ];
  const questions = [
    [['injective'], 'twoColumns'],
    [['twoColumns'], 'squareBound'],
    [['twoColumns', 'binary'], 'fourBound'],
    [['injective'], 'codingBound'],
    [['injective'], 'squareBound'],
    [['injective', 'binary'], 'fourBound'],
    [['injective'], 'oneColumn'],
    [['rightUnit'], 'injective'],
    [['associative'], 'quotientWellDefined'],
    [['nilpotent'], 'fullDepth'],
  ];
  return {properties, background, manual, questions};
}

function geometry(t) {
  const properties = {
    positive: t('B 正定', 'B is positive definite'),
    regular: t('B 非退化', 'B is nondegenerate'),
    exists: '∃w, T(w) = df', unique: '∃!w, T(w) = df',
    nonzeroDf: 'df ≠ 0',
    nonzeroSolution: t('有解且每个解非零', 'solutions exist and every solution is nonzero'),
    ascent: t('有解且每个解都严格上升', 'solutions exist and all give strict ascent'),
    descends: t('df 可下降到 V/ker T', 'df descends to V/ker T'),
  };
  const background = t(
    '任取有限维实向量空间 V、对称双线性型 B 与 df ∈ V*。令 T(w) = B(w, ·)，解指满足 T(w) = df 的向量。严格上升指 df(w) > 0，只在有解时检验。无解时“有解且严格上升”为假，方向导数无从计算。每个命题中的 df 保持不变。',
    'For every finite-dimensional real V, symmetric bilinear B and df ∈ V*, let T(w) = B(w, ·). A solution satisfies T(w) = df. Strict ascent means df(w) > 0 and is tested only when solutions exist. Without a solution the conjunction is false and there is no derivative to compare. The same df is used throughout each implication.');
  const manual = [
    [['positive'], 'regular', t(
      '若 u ∈ ker T，则 B(u,u) = 0。正定性迫使 u = 0，故 ker T = {0}。',
      'For u ∈ ker T we have B(u,u) = 0. Positivity forces u = 0, so ker T = {0}.')],
    [['regular'], 'unique', t(
      '双线性使 T 线性，非退化使它单射。由对偶基知 dim V* = dim V，有限维下 T 也满射，故给定的 df 恰有一个原像。',
      'Bilinearity makes T linear and nondegeneracy makes it injective. A dual basis gives dim V* = dim V. In finite dimensions T is also onto, so df has exactly one preimage.')],
    [['unique'], 'exists', t(
      '恰有一个原像包含至少有一个原像。',
      'Exactly one preimage entails at least one preimage.')],
    [['unique'], 'regular', t(
      '取唯一解 w。若 u ∈ ker T，线性给出 T(w+u) = df，唯一性使 w+u = w，故 u = 0。',
      'Take the unique solution w. For u ∈ ker T, linearity gives T(w+u) = df. Uniqueness forces w+u = w, hence u = 0.')],
    [['exists'], 'descends', t(
      '取解 w。对 u ∈ ker T 有 df(u) = B(w,u) = B(u,w) = 0，故 df(v+u) = df(v)。',
      'For a solution w and u ∈ ker T, df(u) = B(w,u) = B(u,w) = 0. Thus df(v+u) = df(v).')],
    [['descends'], 'exists', t(
      '令 N = ker T。下降意味着 df(N) = 0。由对称性 im T 包含于消去 N 的泛函空间。扩充 N 的基可知该空间维数是 dim V − dim N，由秩与零化度定理这正是 dim im T。故两空间相等，df 有原像。',
      'Write N = ker T. Descent means df annihilates N. Symmetry puts im T inside the annihilator of N. Extending a basis of N gives the annihilator dimension dim V − dim N, equal to dim im T by rank-nullity. The spaces coincide, so df has a preimage.')],
    [['exists', 'nonzeroDf'], 'nonzeroSolution', t(
      '已知有解，而 T(0) = 0 ≠ df，故任意解 w 都非零。',
      'Solutions exist and T(0) = 0 ≠ df. Thus every solution w is nonzero.')],
    [['positive', 'nonzeroSolution'], 'ascent', t(
      '任取解 w，已知 w ≠ 0。将方程作用于 w，得 df(w) = B(w,w) > 0，最后一步用正定性。',
      'Take any solution w, known to be nonzero. Evaluating the equation at w gives df(w) = B(w,w) > 0 by positive definiteness.')],
    [['ascent'], 'nonzeroDf', t(
      '严格上升预设有解，取解 w 则 df(w) > 0，故 df 不是零泛函。',
      'Strict ascent presupposes a solution w. Since df(w) > 0, df is not the zero functional.')],
    [['ascent'], 'exists', t(
      '这里严格上升要求至少有一个解，排除了无解时的空真。',
      'Strict ascent here requires at least one solution, excluding vacuous truth.')],
  ];
  const questions = [
    [['positive'], 'unique'],
    [['positive', 'nonzeroDf'], 'ascent'],
    [['positive'], 'ascent'],
    [['regular', 'nonzeroDf'], 'ascent'],
    [['regular'], 'ascent'],
    [['exists'], 'unique'],
    [['regular'], 'exists'],
    [['positive'], 'exists'],
    [['descends'], 'exists'],
    [['exists'], 'descends'],
  ];
  return {properties, background, manual, questions};
}

// Use the same structure identity as induce. Changing a goal, selected
// condition or e does not pay for an independent witness of these predicates.
function measurements(trial) {
  const f = trial.facts;
  if (trial.step === 'algebra') {
    const {n, k, s} = f;
    if (!Number.isInteger(n) || n < 1 || n > 10 || n !== trial.seed.algebra.table.length ||
        !Number.isInteger(k) || k < 1 || k > n || (s !== null && (!Number.isInteger(s) || s < 0 || s > n))) return;
    return { ...f, nilpotent:f.associative===false?false:f.nilpotent, binary: k === 2, twoColumns: s !== null && s <= 2,
      codingBound: s === null ? null : n <= k ** s, refinementBound: s !== null && s <= n - 1,
      squareBound: n <= k * k, fourBound: n <= 4 };
  }
  // The engine already accepted these exact scalars. Only digits of the
  // numerator or mantissa decide zero, including 0/7 and -0.0e+12.
  const df = trial.seed.geometry.df;
  if (!Array.isArray(df) || !df.length) return;
  const nonzeroDf = df.some(x => /[1-9]/.test(String(x).split(/[eE/]/, 1)[0]));
  return { ...f, nonzeroDf, ascent: f.exists===false ? false : f.ascent,
    nonzeroSolution: typeof f.exists === 'boolean' ? f.exists && nonzeroDf : null };
}

function collect(state, report, t) {
  const samples = new Map(), seen = new Set(), proposals = [];
  const skipped = [];
  for (const h of state.history) {
    if (h.step !== report.domain || h.seed.kind !== h.step) continue;
    const values = !h.error && h.facts?.admissible === true && measurements(h);
    if (!values) {
      skipped.push(h.index);
      continue;
    }
    const {algebra, geometry} = h.seed;
    const id = algebra ? JSON.stringify(algebra.table) : geometrySampleKey(geometry);
    if (!seen.has(id)) {
      seen.add(id);
      samples.set(h.index, values);
    }
    for (const f of h.findings) if (f.rule) proposals.push({index: h.index, rule: f.rule});
  }
  report.trials = [...samples.keys()];
  if (skipped.length) {
    const ids = skipped.slice(0, 6).map(number).join(', ') + (skipped.length > 6 ? ' …' : '');
    report.gaps.push(t(`跳过未满足试验条件、出错或缺少事实的记录（${ids}）。`,
      `Skipped trials with unmet conditions, errors or missing facts (${ids}).`));
  }
  return {samples, proposals};
}

// A missing value (for example the coding bound for s = ∞) is neither true nor false.
// Do not infer the result of a universal implication from its positive support.
function finiteTests(samples) {
  const cache = new Map();
  return (premises, conclusion) => {
    const key = signature(premises, conclusion);
    if (cache.has(key)) return cache.get(key);
    const basis = [], counterexamples = [];
    for (const [index, facts] of samples) {
      if (!premises.every(p => facts[p] === true) || typeof facts[conclusion] !== 'boolean') continue;
      basis.push(index);
      if (!facts[conclusion]) counterexamples.push(index);
    }
    const result = {basis, counterexamples};
    cache.set(key, result);
    return result;
  };
}

// Forward chaining from local hypotheses only. Freeze one grounded derivation
// per atom. Prefer fewer open rules, then shorter paths. No cycle can supply
// its own missing input and every shared step appears just once in the trace.
function close(premises, rules, test, omit) {
  const reached = new Map(premises.map(p => [p, []]));
  for (;;) {
    let best, cost = Infinity;
    for (const rule of rules) {
      if (rule === omit || reached.has(rule.conclusion) || !rule.premises.every(p => reached.has(p))) continue;
      if (test?.(premises, rule.conclusion).counterexamples.length) continue;
      const path = distinct([...rule.premises.flatMap(p => reached.get(p)), rule]);
      const score = path.filter(r => r.origin !== 'manual').length * (rules.length + 1) + path.length;
      if (score < cost) { best = path; cost = score; }
    }
    if (!best) return reached;
    reached.set(best.at(-1).conclusion, best);
  }
}

function prepare(report, model, proposals, test, t) {
  const keys = Object.keys(model.properties);
  const normalize = p => keys.filter(k => p.includes(k));
  const label = key => model.properties[key];
  const title = (p, c) => (p.map(label).join(' ∧ ') || '⊤') + ' ⇒ ' + label(c);
  const rules = new Map();
  function add(p, c, origin, detail) {
    const premises = normalize(p);
    const id = signature(premises, c);
    if (!rules.has(id)) {
      const observations = test(premises, c);
      rules.set(id, {key: 'rule-' + id, title: title(premises, c), premises, conclusion: c,
        origin, detail, trials: [], respondsTo: [], ...observations,
        status: observations.counterexamples.length ? 'refuted' : origin === 'manual' ? 'candidate' : 'open'});
    }
    return rules.get(id);
  }
  for (const [p, c, reason] of model.manual) add(p, c, 'manual', reason);
  if (report.domain === 'algebra') {
    add(['injective'], 'twoColumns', 'question', t(
      '待检验的全称推广是每张行互异的表都满足 H。局部假设 H 不要求这条推广成立。',
      'The proposed generalization asserts H for every table with distinct rows. Assuming H locally does not require this generalization.'));
  }
  const malformed = new Set();
  for (const {index, rule} of proposals) {
    const {premises: p, conclusion: c, basis = [], respondsTo} = rule;
    const paid = i => Number.isInteger(i) && i >= 0 && i <= index && report.trials.includes(i);
    if (!Array.isArray(p) || !p.length || p.some(k => !keys.includes(k)) || !keys.includes(c) || p.includes(c) ||
        !Array.isArray(basis) || !basis.every(paid) || (respondsTo !== undefined && !paid(respondsTo))) {
      malformed.add(index);
      continue;
    }
    const r = add(p, c, 'induced', t('来自已做试验提出的推广。', 'A generalization proposed in the paid trials.'));
    if (!r.trials.includes(index)) r.trials.push(index);
    if (respondsTo !== undefined && !r.respondsTo.includes(respondsTo)) r.respondsTo.push(respondsTo);
  }
  if (malformed.size) {
    const ids = [...malformed].map(number).join(', ');
    report.gaps.push(t(`忽略含未知属性、自引或无效试验引用的规则（${ids}）。`,
      `Ignored unknown properties, self-reference or invalid trial references (${ids}).`));
  }
  report.rules = [...rules.values()];
  const manual = report.rules.filter(r => r.origin === 'manual' && r.status !== 'refuted');
  for (const r of report.rules) {
    if (r.status === 'refuted') {
      r.detail = t(`${number(r.counterexamples[0])} 满足前件且后件为假，停用该推广。`,
        `${number(r.counterexamples[0])} satisfies the premises and falsifies the conclusion. This rule is withdrawn.`);
    } else if (r.status === 'open' && close(r.premises, manual, test).has(r.conclusion)) {
      r.status = 'candidate';
      r.detail = t('另有只用手工规则的推导，待核对。', 'There is an independent manual derivation pending review.');
    }
  }
  return {rules, normalize, title};
}

// Keep a second, non-evidential reachability trace to show which shortcuts
// were lost. A withdrawn edge never enters the live search or its witnesses.
function search(report, model, catalog, test, query) {
  const {rules, normalize, title} = catalog;
  const live = report.rules.filter(r => r.origin === 'manual' ? r.status === 'candidate'
    : r.status === 'open' && r.basis.length);
  const withdrawn = report.rules.filter(r => r.status === 'refuted' &&
    (r.origin === 'question' || r.trials.some(i => i < r.counterexamples[0])));
  const trace = [...live, ...withdrawn];
  // A newer proposal cannot have relied on a previously withdrawn one.
  function contemporaneous(path) {
    const stop = Math.min(...path.map(r => r.counterexamples[0] ?? Infinity));
    return path.every(r => r.origin !== 'induced' || r.trials[0] < stop);
  }
  const targets = new Map(), contexts = new Map();
  function context(p) {
    const premises = normalize(p);
    const key = premises.join('-');
    if (!contexts.has(key)) contexts.set(key, {
      premises, paths: close(premises, live, test), trace: withdrawn.length ? close(premises, trace) : new Map(),
    });
    return contexts.get(key);
  }
  function ask(p, c) {
    const {premises, paths, trace: previous} = context(p);
    const id = signature(premises, c);
    if (premises.includes(c) || targets.has(id)) return;
    const raw = rules.get(id);
    let path = paths.get(c) ?? [];
    // An open A ⇒ B can be explored as a premise of something else.
    // To explain A ⇒ B itself, search again without that assumption.
    if (raw?.status === 'open' && path.includes(raw)) path = close(premises, live, test, raw).get(c) ?? [];
    const {basis, counterexamples} = test(premises, c);
    const oldPath = previous.get(c) ?? [];
    const invalidated = contemporaneous(oldPath)
      ? oldPath.filter(r => r.status === 'refuted').map(r => r.key) : [];
    if (raw?.status === 'refuted' && !invalidated.includes(raw.key)) invalidated.push(raw.key);
    const assumes = path.filter(r => r.origin !== 'manual').map(r => r.key);
    const status = counterexamples.length ? 'refuted' : !path.length ? 'open' : assumes.length ? 'conditional' : 'candidate';
    targets.set(id, {key: 'imp-' + id, premises, conclusion: c, title: title(premises, c),
      status, basis, counterexamples, invalidated, assumes, uses: path.map(r => r.key), path, raw});
  }
  for (const [p, c] of model.questions) ask(p, c);
  for (const r of report.rules) ask(r.premises, r.conclusion);

  // Extend a grounded path with missing local inputs, e.g. A ⇒ H followed
  // by H ∧ K ⇒ C. Map iteration visits new contexts too. Each is a distinct
  // subset of the finite vocabulary, so further layers terminate.
  for (const {premises, paths, trace: previous} of contexts.values()) {
    for (const reached of [paths, previous]) {
      for (const [c, path] of reached) {
        if (!path.length || !contemporaneous(path)) continue;
        const used = premises.filter(k => path.some(r => r.premises.includes(k)));
        const tentative = path.some(r => r.origin !== 'manual');
        if (tentative && path.length >= 2) ask(used, c);
        for (const rule of reached === paths ? live : trace) {
          if (!tentative && rule.origin === 'manual') continue;
          if (!rule.premises.includes(c) || reached.has(rule.conclusion)) continue;
          const extra = rule.premises.filter(k => !reached.has(k));
          if (extra.length) context([...premises, ...extra]);
        }
      }
    }
  }
  if (query) {
    // Read-only, over paid observations. The requested rule is never
    // installed as an axiom. Omit an existing version when deriving itself.
    const {premises,conclusion}=query;
    const inspect=conditions=>{
      ask(conditions,conclusion);
      return targets.get(signature(normalize(conditions),conclusion));
    };
    const target=inspect(premises);
    const changes=[];
    for(const property of Object.keys(model.properties)){
      if(property===conclusion)continue;
      const remove=premises.includes(property);
      const candidate=inspect(remove?premises.filter(p=>p!==property):[...premises,property]);
      const gained=remove?candidate.counterexamples.filter(i=>!target.counterexamples.includes(i)):[];
      const excluded=remove?[]:target.counterexamples.filter(i=>!candidate.counterexamples.includes(i));
      changes.push({property,remove,key:candidate.key,gained,excluded,
        basis:candidate.basis.length,counterexamples:candidate.counterexamples.length,status:candidate.status});
    }
    report.inquiry={key:target.key,changes};
  }
  return [...targets.values()];
}

function describe(target, report, samples, index, t) {
  const {path, raw, ...item} = target;
  const {premises, conclusion, basis, counterexamples, status, invalidated, assumes} = item;
  const borrowed = r => r.origin !== 'manual';
  const names = keys => keys.map(k => index.get(k).title).join(' · ');
  const steps = path.map(r => ({
    rule: r.key, premises: r.premises, conclusion: r.conclusion, title: r.title,
    temporary: borrowed(r), detail: borrowed(r)
      ? t('暂时假定此推广对整个背景成立，仍须另证。', 'Temporarily assume this rule for every structure in scope. It still needs a proof.')
      : r.detail,
  }));
  const witness = [], gaps = [];
  const detail = {
    candidate: t('对任意满足前件的对象，以下手工推导给出结论，待独立核对。',
      'For every object satisfying the premises, the following manual derivation gives the conclusion. Independent review is pending.'),
    conditional: t('只有另行接受下列未决推广才能沿此路径推出结论。',
      'This derivation depends on the unresolved generalizations listed below.'),
    open: t('尚未找到独立推导或反例。通过有限检验不能推出全称结论。',
      'No independent derivation or counterexample was found. Finite agreement cannot establish a universal statement.'),
    refuted: t('同一试验满足全部前件且后件为假，故全称蕴涵不成立。只停用被反驳的推广。',
      'One trial satisfies all premises and falsifies the conclusion. This refutes the universal implication in that scope.'),
  }[status];
  if (raw?.trials.length) witness.push(t('提出或复查', 'Proposed or revisited') + ' · ' + raw.trials.map(number).join(', '));
  if (raw?.respondsTo.length) witness.push(t('回应', 'Responds to') + ' · ' + raw.respondsTo.map(number).join(', '));
  if (assumes.length) gaps.push(t('暂借的推广仍待证明', 'Open rules requiring proof') + ' · ' + names(assumes));
  if (invalidated.length) gaps.push(t('不能再调用的推广', 'Withdrawn rules') + ' · ' + names(invalidated));
  if (status === 'open') gaps.push(t('需补充推导，或找出同时满足前件并否定后件的对象。',
    'Supply a derivation or find an object satisfying the premises and falsifying the conclusion.'));
  for (const [i, s] of steps.entries()) {
    const source = index.get(s.rule).trials;
    const tag = s.temporary ? t('临时假设', 'Assumption') + (source.length ? ' ' + number(source[0]) : '') : t('手工', 'Manual');
    witness.push(`${i + 1}. [${tag}] ${s.title} · ${s.detail}`);
  }
  if (basis.length) {
    witness.push(t(`前件全真且后件有定义的不同对象共 ${basis.length} 个，反例 ${counterexamples.length} 个。`,
      `${basis.length} distinct instances with true premises and a defined conclusion, including ${counterexamples.length} counterexamples.`));
    const examples = counterexamples.length ? counterexamples.slice(0, 3) : basis.slice(0, 1);
    for (const i of examples) {
      const f = samples.get(i);
      const facts = report.domain === 'algebra'
        ? `n = ${f.n}, k = ${f.k}, s = ${f.s ?? '∞'}, d = ${f.quotientDepth}`
        : `dim V = ${f.dimension}, rank B = ${f.rank}, df ${f.nonzeroDf ? '≠' : '='} 0` +
          (f.direction == null ? '' : `, df(w) = ${f.direction}`);
      const truth = key => report.properties[key] + (f[key] ? ' ✓' : ' ✗');
      witness.push(number(i) + ' · ' + facts + ' · ' + [...premises, conclusion].map(truth).join(' · '));
    }
  } else {
    gaps.push(t('尚无前件全真且后件可判定的已做试验。',
      'No paid trial has all premises true and a defined conclusion.'));
  }
  return {...item, detail, steps, witness, gaps};
}

function asFinding(item, report, index, t) {
  const kind = {candidate: 'proof', conditional: 'conjecture', open: 'question', refuted: 'counterexample'}[item.status];
  // Dependencies in Finding use the local finding namespace. Unsettled
  // universal rules are explicit assumptions, never supporting proof edges.
  const uses = item.steps.filter(s => !s.temporary)
    .map(s => 'imp-' + signature(s.premises, s.conclusion)).filter(key => key !== item.key);
  return {key: item.key, kind, title: item.title, detail: item.detail,
    premises: [report.background, ...item.premises.map(k => report.properties[k]),
      ...item.assumes.map(k => t('暂设对所有对象成立', 'Assume universally') + ' · ' + index.get(k).title)],
    uses, witness: [...item.witness, ...item.gaps]};
}

/** @param {import('./research-run.mjs').Exploration} state */
export function explainImplications(state,query) {
  const t = (zh, en) => state?.locale === 'en' ? en : zh;
  const domain = state?.input?.kind;
  if (!['algebra', 'geometry', 'formal'].includes(domain) || !['zh', 'en'].includes(state.locale) ||
      !Number.isInteger(state.budget) || state.budget < 1 || state.budget > 1000 ||
      !Array.isArray(state.history) || state.history.length > state.budget ||
      state.history.some((h, i) => h?.index !== i || !h.seed || !Array.isArray(h.findings))) {
    throw new TypeError(t('试验历史、编号或预算无效。', 'Invalid trial history, indices or budget.'));
  }
  const model = domain === 'algebra' ? algebra(t) : domain === 'geometry' ? geometry(t) : {
    properties: {}, background: t('形式任务使用原签名和假设。', 'Formal tasks retain their own signatures and hypotheses.'),
  };
  const report = {domain, background: model.background, properties: model.properties,
    trials: [], rules: [], implications: [], gaps: [], findings: []};
  if (domain === 'formal') {
    report.gaps.push(t('形式证书与命题抽象不作为表或双线性型的样本。',
      'Formal certificates and propositional abstractions are not table or bilinear-form samples.'));
    return report;
  }
  if(query!==undefined && (!query || !Array.isArray(query.premises) ||
    ![...query.premises,query.conclusion].every(k=>typeof k==='string'&&Object.hasOwn(model.properties,k)) ||
    new Set([...query.premises,query.conclusion]).size!==query.premises.length+1)){
    throw new Error(t('前提和结论须为不同的已登记性质。','Choose distinct declared properties for premises and conclusion.'));
  }
  const {samples, proposals} = collect(state, report, t);
  if (!samples.size) {
    report.gaps.push(t('没有可用的已做试验，未读取待试队列。',
      'No eligible paid trial is available. The frontier was not examined.'));
    return report;
  }
  const test = finiteTests(samples);
  const catalog = prepare(report, model, proposals, test, t);
  const index = new Map(report.rules.map(r => [r.key, r]));
  report.implications = search(report, model, catalog, test, query)
    .map(target => describe(target, report, samples, index, t));
  report.findings = report.implications.map(item => asFinding(item, report, index, t));
  return report;
}
