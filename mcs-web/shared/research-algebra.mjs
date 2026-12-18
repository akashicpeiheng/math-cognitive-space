// A table is indexed by the elements themselves. All searches below have finite,
// explicit bounds. No shared result cache or environment-specific imports.
const MAX_N = 10;
const GOALS = ['injective', 'one-column', 'separate', 'quotient', 'bound'];
const TABLES = {
  diagonal: (x, y, n) => Number(n > 1 && x === y),
  zero: () => 0,
  reverse: (x, y, n) => n - 1 - x,
  left: x => x,
  cyclic: (x, y, n) => (x + y) % n,
  // x labels exponent n-x of a generator, with powers >= n identified with 0.
  truncated: (x, y, n) => Math.max(0, x + y - n),
};

const range = n => Array.from({length: n}, (_, i) => i);
const build = (n, f) => range(n).map(x => range(n).map(y => f(x, y, n)));
const tuple = xs => `(${xs.join(', ')})`;
const set = xs => xs.length ? `{${xs.join(', ')}}` : '∅';
const isIndex = (i, n) => Number.isInteger(i) && i >= 0 && i < n;

function translator(locale) {
  if (locale === 'zh') return zh => zh;
  if (locale === 'en') return (_, en) => en;
  throw new RangeError('语言须为 zh 或 en。 Locale must be zh or en.');
}

function checkOrder(n, t, max = MAX_N) {
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new RangeError(t(`阶数 n 须为 1 到 ${max} 的整数。`, `Order n must be an integer from 1 to ${max}.`));
  }
}

export function validateAlgebraInput(input, locale = 'zh') {
  validate(input, translator(locale));
}

function validate(input, t) {
  if (!input || !Array.isArray(input.table)) {
    throw new TypeError(t('请输入二元运算表。', 'Expected a binary operation table.'));
  }
  const {table, unit, requireUnit, requireAssociative, goal} = input;
  const n = table.length;
  checkOrder(n, t);
  // Indexed loops also reject holes in sparse arrays.
  for (let x = 0; x < n; ++x) {
    if (!Array.isArray(table[x]) || table[x].length !== n) {
      throw new TypeError(t(`第 ${x} 行须有 ${n} 项（从 0 编号）。`, `Row ${x} must have ${n} entries (zero-based).`));
    }
    for (let y = 0; y < n; ++y) {
      if (!isIndex(table[x][y], n)) {
        throw new RangeError(t(`表项 [${x},${y}] 须为 0 到 ${n - 1} 的整数。`, `Entry [${x},${y}] must be an integer from 0 to ${n - 1}.`));
      }
    }
  }
  if (!isIndex(unit, n)) {
    throw new RangeError(t(`指定元素 e 须为 0 到 ${n - 1} 的整数。`, `Element e must be an integer from 0 to ${n - 1}.`));
  }
  if (typeof requireUnit !== 'boolean' || typeof requireAssociative !== 'boolean') {
    throw new TypeError(t('右单位与结合律开关须为布尔值。', 'requireUnit and requireAssociative must be booleans.'));
  }
  if (!GOALS.includes(goal)) {
    throw new RangeError(t('未知代数目标，请选', 'Unknown algebra goal. Choose') + ' ' + GOALS.join(', '));
  }
}

export function makeTable(n, kind, locale = 'zh') {
  const t = translator(locale);
  checkOrder(n, t);
  if (typeof kind !== 'string' || !Object.hasOwn(TABLES, kind)) {
    throw new RangeError(t('未知运算表类型，请选', 'Unknown table kind. Choose') + ' ' + Object.keys(TABLES).join(', '));
  }
  return build(n, TABLES[kind]);
}

// This pin is checked against the compiled Markdown in the targeted regression.
// The two x binders in the conclusion have separate scopes.
function originalClaim() {
  return {
    id: 'obj:group:injective', version: '1', anchor: 'claim',
    objectHash: 'sha256:2d24c91e5ddcf4023449e20726f3c3ed115d9b0d2b3228410288df4a754c3f6d',
    formalHash: 'sha256:0aee9ebfbd3f48106938ffe641aac7e4c7bf99d382cdc7d0095cc4d073e38293',
    language: 'mcs-formal/1', signature: 'signature:right-unital/1',
    constants: {mul: 'G -> G -> G', e: 'G'},
    source: '(forall x:G. mul(x)(e) = x) -> forall g:G h:G. (lam x:G. mul(g)(x)) = (lam x:G. mul(h)(x)) -> g = h',
    status: 'PROOF', review: 'pending',
  };
}

function associationFailure(a) {
  for (let x = 0; x < a.length; ++x) {
    for (let y = 0; y < a.length; ++y) {
      for (let z = 0; z < a.length; ++z) {
        const left = a[a[x][y]][z], right = a[x][a[y][z]];
        if (left !== right) return {x, y, z, left, right};
      }
    }
  }
  return null;
}

// A bit denotes a column (at most ten), never a row pair (up to 45).
// Share only the 1024 possible masks, grouped by size and sorted numerically.
const masksBySize = range(MAX_N + 1).map(() => []);
for (let mask = 0; mask < (1 << MAX_N); ++mask) {
  let size = 0;
  for (let bits = mask; bits; bits &= bits - 1) ++size;
  masksBySize[size].push(mask);
}

function separation(a, withEvidence) {
  const indices = range(a.length);
  const columnPairs = indices.map(() => []);
  const pairs = [];
  for (const i of indices) {
    for (let j = i + 1; j < a.length; ++j) {
      let mask = 0;
      const pair = [i, j];
      for (const c of indices) {
        if (a[i][c] === a[j][c]) continue;
        columnPairs[c].push(pair);
        mask |= 1 << c;
      }
      pairs.push({pair, mask});
    }
  }
  const separatingColumns = indices.filter(c => columnPairs[c].length === pairs.length);
  const equalPair = pairs.find(p => !p.mask)?.pair ?? null;
  const base = {columnPairs, separatingColumns, equalPair, injective: !equalPair};
  if (equalPair) return {...base, s: null, columns: [], lowerWitnesses: [], optimalCount: 0, essentialColumns: []};

  const end = 1 << a.length;
  const select = mask => indices.filter(c => mask & (1 << c));
  function miss(mask) {
    for (const pair of pairs) if (!(pair.mask & mask)) return pair;
  }
  for (let s = 0; s <= a.length; ++s) {
    let first = null, optimalCount = 0;
    for (const mask of masksBySize[s]) {
      if (mask >= end) break;
      if (miss(mask)) continue;
      if (!withEvidence) return {...base, s};
      first ??= mask;
      ++optimalCount;
    }
    if (first === null) continue;
    // Only the last unsuccessful layer is needed to certify minimality.
    const lowerWitnesses = [];
    for (const mask of masksBySize[s - 1] ?? []) {
      if (mask >= end) break;
      lowerWitnesses.push({columns: select(mask), pair: miss(mask).pair});
    }
    const essentialColumns = indices.filter(c => pairs.some(p => p.mask === (1 << c)));
    return {...base, s, columns: select(first), lowerWitnesses, optimalCount, essentialColumns};
  }
}

// A separating column gives a permutation. Its inverse image of the column
// label is the only possible u with u ⋆ c = c. Test the needed associators.
function unitCandidates(a, separatingColumns) {
  return separatingColumns.map(column => {
    const u = a.findIndex(row => row[column] === column);
    const x = a.findIndex((row, i) => row[u] !== i);
    return {column, u, failure: x < 0 ? null : {
      x, left: a[a[x][u]][column], right: a[x][a[u][column]],
    }};
  });
}

function rowPartition(a) {
  const labels = new Map(), classes = [];
  const classOf = a.map((row, i) => {
    const key = row.join(',');
    if (!labels.has(key)) {
      labels.set(key, classes.length);
      classes.push([]);
    }
    const id = labels.get(key);
    classes[id].push(i);
    return id;
  });
  // Replacing the first input preserves the product literally. In the second
  // input it suffices to compare every member with its class representative.
  for (const group of classes) {
    const y = group[0];
    for (const yPrime of group.slice(1)) {
      for (let x = 0; x < a.length; ++x) {
        const product = a[x][y], otherProduct = a[x][yPrime];
        const productClass = classOf[product], otherClass = classOf[otherProduct];
        if (productClass === otherClass) continue;
        const column = a[product].findIndex((v, c) => v !== a[otherProduct][c]);
        const witness = {x, y, yPrime, product, otherProduct, productClass, otherClass, column};
        return {classes, classOf, witness};
      }
    }
  }
  return {classes, classOf, witness: null};
}

function quotientChain(table) {
  const quotientTables = [table.map(row => row.slice())], quotientSteps = [];
  for (;;) {
    const a = quotientTables.at(-1);
    const step = rowPartition(a);
    quotientSteps.push(step);
    if (step.witness || step.classes.length === a.length) break;
    const reps = step.classes.map(group => group[0]);
    quotientTables.push(reps.map(x => reps.map(y => step.classOf[a[x][y]])));
  }
  const quotientWitness = quotientSteps[0].witness;
  return {
    quotientTables, quotientSteps, quotientWitness, quotientWellDefined: !quotientWitness,
    quotientDepth: quotientTables.length - 1, quotientOrders: quotientTables.map(a => a.length),
  };
}

function powers(a, associative) {
  const all = range(a.length);
  const zero = all.find(z => all.every(x => a[x][z] === z && a[z][x] === z)) ?? null;
  if (!associative) return {zero, powerSets: [], nilpotent: null, nilpotencyIndex: null, generators: []};
  const powerSets = [all];
  for (;;) {
    const prev = powerSets.at(-1);
    const next = new Set(prev.flatMap(x => a[x]));
    // S^(m+1) is contained in S^m. Once equal, all further powers agree.
    if (next.size === prev.length) break;
    powerSets.push(all.filter(x => next.has(x)));
  }
  const nilpotent = zero !== null && powerSets.at(-1).length === 1;
  // Test generation independently of the quotient depth and of the power sets.
  const orbits = all.map(x => {
    let p = x;
    const seen = new Set();
    while (!seen.has(p)) {
      seen.add(p);
      p = a[p][x];
    }
    return [...seen];
  });
  const generators = all.filter(x => orbits[x].length === a.length);
  return {zero, powerSets, nilpotent, nilpotencyIndex: nilpotent ? powerSets.length : null, generators, orbits};
}

function inspect(input, withEvidence = true) {
  const {table: a, unit, requireUnit, requireAssociative, goal} = input;
  const rightUnits = range(a.length).filter(c => a.every((row, i) => row[c] === i));
  const unitValid = rightUnits.includes(unit);
  const associativityWitness = associationFailure(a);
  const associative = !associativityWitness;
  const admissible = (!requireUnit || unitValid) && (!requireAssociative || associative);
  const cover = separation(a, withEvidence), chain = quotientChain(a);
  const holds = {
    injective: cover.injective,
    'one-column': cover.separatingColumns.length > 0,
    separate: cover.injective,
    quotient: chain.quotientWellDefined,
    bound: cover.injective ? cover.s <= 2 : null,
  };
  return {
    n: a.length, k: new Set(a.flat()).size, rightUnits, unitValid, associative, associativityWitness,
    admissible, goalKey: goal, goalHolds: admissible ? holds[goal] : null,
    ...cover, ...chain,
  };
}

function tableFindings({input, r, t, add, premises}) {
  const {table: a, unit: e, requireUnit, requireAssociative} = input;
  const {n, rightUnits, unitValid, associative, associativityWitness: w} = r;
  add('rows', 'definition', t('在表中读出左乘映射', 'Read left translations from the table'),
    t(`G = {0,…,${n - 1}}，第 g 行记录 L_g(x) = g ⋆ x。同一列对应同一个输入。`,
      `G = {0,…,${n - 1}}. Row g records L_g(x) = g ⋆ x. A column fixes the same input for all rows.`),
    {witness: a.map((row, g) => `L_${g} = ${tuple(row)}`)});

  add('right-units', 'finite', t(`指定 e = ${e}，再查所有右单位`, `Test e = ${e} and all other right identities`),
    t(`满足 ∀g，g ⋆ u = g 的 u 构成 ${set(rightUnits)}。指定的 e ${unitValid ? '满足' : '不满足'}右单位律。`,
      `The set of u with ∀g, g ⋆ u = g is ${set(rightUnits)}. The specified e ${unitValid ? 'is' : 'is not'} a right identity.`),
    {uses: ['rows'], witness: range(n).map(c => {
      const x = a.findIndex((row, i) => row[c] !== i);
      return x < 0 ? `∀g, g ⋆ ${c} = g` : `${x} ⋆ ${c} = ${a[x][c]} ≠ ${x}`;
    })});

  add('associativity', 'finite', t('换括号会改变乘积吗？', 'Does regrouping change the product?'),
    associative
      ? t(`全部 ${n ** 3} 个有序三元组都满足结合律。`, `All ${n ** 3} ordered triples satisfy associativity.`)
      : t('下列三元组不满足结合律。', 'The following triple violates associativity.'),
    {uses: ['rows'], witness: w ? [
      `(${w.x} ⋆ ${w.y}) ⋆ ${w.z} = ${a[w.x][w.y]} ⋆ ${w.z} = ${w.left}`,
      `${w.x} ⋆ (${w.y} ⋆ ${w.z}) = ${w.x} ⋆ ${a[w.y][w.z]} = ${w.right} ≠ ${w.left}`,
    ] : [`∀x,y,z ∈ G, (x ⋆ y) ⋆ z = x ⋆ (y ⋆ z)`]});

  const required = ['rows'], failed = [];
  if (requireUnit) {
    required.push('right-units');
    if (!unitValid) failed.push(t('指定右单位律', 'the specified right identity law'));
  }
  if (requireAssociative) {
    required.push('associativity');
    if (!associative) failed.push(t('结合律', 'associativity'));
  }
  add('domain', 'finite', t('本表符合本次前提吗？', 'Does this table meet the active premises?'),
    r.admissible
      ? t('全部前提成立，可用本表检验当前问题。', 'All active premises hold for this table.')
      : t(`未满足${failed.join('、')}。下列计算仍描述本表，不能用它反驳当前命题。`,
        `This table fails ${failed.join(' and ')}. Its values are still reported, but it cannot refute the active claim.`),
    {premises, uses: required});
}

function injectionFindings({input, r, t, add, premises}) {
  const {unit: e, table: a, requireUnit} = input;
  const {source, equalPair, admissible, injective, rightUnits} = r;
  add('original', 'definition', t('原命题与变量绑定', 'Original claim and variable binding'),
    t('原命题只假设指定右单位律。两个 λ 的 x 各自绑定，g、h 由外层全称量词绑定。原标记 PROOF，形式对应待审阅。',
      'The source assumes only a specified right identity. Each λ binds its own x under ∀g,h. Source status PROOF, correspondence review pending.'),
    {premises: ['⋆ ∶ G × G → G', 'e ∈ G', '∀x ∈ G, x ⋆ e = x'], witness: [
      `${source.id}@${source.version}#${source.anchor} · ${source.signature}`,
      source.source, `$ · ${source.objectHash}`, `claim · ${source.formalHash}`,
    ]});
  add('evaluate', 'proof', t('在同一个 e 处取值', 'Evaluate both functions at e'),
    t('函数相等给出每个输入处的值相等。代入 e 并展开左乘定义，得到 g ⋆ e = h ⋆ e。这里只需要 e 是元素。',
      'Equal functions agree on every input. Substitute e and expand left translation to obtain g ⋆ e = h ⋆ e. Any element e works.'),
    {premises: ['⋆ ∶ G × G → G', 'e,g,h ∈ G', 'L_g = L_h'], witness: ['g ⋆ e = L_g(e) = L_h(e) = h ⋆ e']});

  for (const v of ['g', 'h']) {
    const rewrite = `${v} ⋆ e = ${v}`;
    add(`rewrite-${v}`, requireUnit ? 'proof' : 'gap', t(`改写 ${v} ⋆ e`, `Rewrite ${v} ⋆ e`),
      requireUnit
        ? t(`在右单位律中取 x = ${v}，得到 ${rewrite}。`, `Instantiate the right identity law at x = ${v} to get ${rewrite}.`)
        : t(`删去右单位律后，原证明缺少 ${rewrite} 的依据。本表碰巧满足该式也不能恢复一般推理。`,
          `Without the right identity law the original argument lacks a reason for ${rewrite}. A successful table check cannot restore the general inference.`),
      {uses: ['original'], premises: requireUnit ? ['∀x ∈ G, x ⋆ e = x'] : premises,
        witness: requireUnit ? [`(∀x ∈ G, x ⋆ e = x) ⇒ ${rewrite}`]
          : a.map((row, x) => `${v} = ${x} ⇒ ${x} ⋆ ${e} = ${row[e]} ${row[e] === x ? '=' : '≠'} ${x}`)});
  }
  if (requireUnit) {
    add('unit-proof', 'proof', t('从函数相等还原行标', 'Recover the row labels from equal functions'),
      t('任取 g、h 使 L_g = L_h。在 e 处取值，再分别用右单位律消去两端的 e，故 g = h。结合律没有参与。',
        'Take any g,h with L_g = L_h. Evaluate at e and apply the right identity law to each side to get g = h. Associativity is unused.'),
      {premises: ['⋆ ∶ G × G → G', 'e ∈ G', '∀x ∈ G, x ⋆ e = x'],
        uses: ['evaluate', 'rewrite-g', 'rewrite-h'], witness: ['g = g ⋆ e = h ⋆ e = h']});
  }

  const rows = a.map((row, i) => `L_${i} = ${tuple(row)}`);
  if (equalPair) {
    const [g, h] = equalPair;
    rows.push(`${g} ≠ ${h}, L_${g} = L_${h}`);
  }
  add('injective', admissible && !injective ? 'counterexample' : 'finite',
    injective ? t('左乘映射两两不同', 'Left translations are distinct') : t('两个不同元素给出同一行', 'Two elements have the same row'),
    injective
      ? t(`比较全部 ${a.length * (a.length - 1) / 2} 对行，本表的 g ↦ L_g 单射。`,
        `All ${a.length * (a.length - 1) / 2} pairs of rows differ. The map g ↦ L_g is injective here.`)
      : t(`第 ${equalPair[0]} 与第 ${equalPair[1]} 行逐列相等。${admissible ? '这反驳了当前前提下必为单射的全称命题。' : '本表不符合当前前提。'}`,
        `Rows ${equalPair[0]} and ${equalPair[1]} agree in every column. ${admissible ? 'This refutes universal injectivity under the active premises.' : 'The active premises fail here.'}`),
    {premises, uses: ['domain', 'rows'], witness: rows});
  if (admissible && injective && !rightUnits.length) {
    add('unit-not-necessary', 'counterexample', t('单射不强迫存在右单位', 'Injectivity does not force a right identity'),
      t('每个候选右单位都有失败行，但任意两行都不同。这张表反驳了逆命题。',
        'Every proposed right identity fails on some row, yet all rows differ. This refutes the converse.'),
      {premises: [...premises, 'g ↦ L_g ' + t('单射', 'is injective')], uses: ['right-units', 'injective'], witness: rows});
  }
}

function separationFindings({input, r, t, add, premises}) {
  const {table: a} = input;
  const {s, columns, columnPairs, separatingColumns, lowerWitnesses, essentialColumns, equalPair, admissible} = r;
  const allPairs = a.length * (a.length - 1) / 2;
  const common = '∃c ∈ G, ∀g ≠ h, g ⋆ c ≠ h ⋆ c';
  const local = '∀g ≠ h, ∃c ∈ G, g ⋆ c ≠ h ⋆ c';
  add('column-test', 'proof', t('把右单位放宽到一列能区分所有行', 'Weaken the identity law to one separating column'),
    t('右单位列逐行返回行标，故能区分所有行。更一般地，若列 c 上的取值两两不同，由 L_g = L_h 在 c 处取值得 g ⋆ c = h ⋆ c，故 g = h。',
      'A right identity column returns each row label, so it separates all rows. More generally, if column c has distinct values, evaluating L_g = L_h at c gives g ⋆ c = h ⋆ c and hence g = h.'),
    {premises: ['⋆ ∶ G × G → G', common], witness: ['(∃u, ∀g, g ⋆ u = g) ⇒ (' + common + ') ⇒ (' + local + ')']});
  add('coverage', 'definition', t('每列能区分哪些行对？', 'Which row pairs does each column separate?'),
    t(`令 P_c = {{g,h} ∣ g < h，g ⋆ c ≠ h ⋆ c}。能否用尽量少的列覆盖全部 ${allPairs} 对行？所需最少列数记作 s，无解记 ∞。`,
      `Let P_c = {{g,h} ∣ g < h, g ⋆ c ≠ h ⋆ c}. How few columns cover all ${allPairs} pairs? Call that minimum s, with ∞ for no cover.`),
    {uses: ['rows'], witness: columnPairs.map((pairs, c) => `P_${c} = ${set(pairs.map(tuple))}`)});
  add('separation-test', 'proof', t('允许每对行选不同的列', 'Allow the column to depend on the pair'),
    t('两左乘函数不同恰好表示某个输入给出不同的值。因此单射等价于每对不同行标都能被某列区分，也等价于所有列合起来覆盖全部行对。',
      'Two left translations differ exactly when they disagree at some input. Thus injectivity means that each pair of labels has a separating column, equivalently that the union of all P_c covers every pair.'),
    {premises: [t('非空有限运算表', 'A nonempty finite operation table')], uses: ['coverage'], witness: [t('g ↦ L_g 单射','g ↦ L_g is injective') + ' ⇔ (' + local + ')']});

  const columnFailures = [];
  for (let c = 0; c < a.length; ++c) {
    const values = a.map(row => row[c]);
    const j = values.findIndex((v, i) => values.indexOf(v) < i);
    if (j >= 0) columnFailures.push(`${values.indexOf(values[j])} ⋆ ${c} = ${j} ⋆ ${c} = ${values[j]}`);
    else columnFailures.push(`c = ${c} ⇒ ${tuple(values)}`);
  }
  const one = separatingColumns.length > 0;
  add('one-column', admissible && !one ? 'counterexample' : 'finite',
    t('能否先选定同一列？', 'Can we fix one column first?'),
    one ? t(`可统一使用的列为 ${set(separatingColumns)}。`, `The common separating columns are ${set(separatingColumns)}.`)
      : !equalPair
        ? t('每对行都能分开，但每列都有碰撞。把 ∀ 行对 ∃ 列换成 ∃ 列 ∀ 行对会失败。',
          'Every pair can be separated, but every column has a collision. Swapping ∀ pairs ∃ column to ∃ column ∀ pairs fails.')
        : t('相同行连全部列也无法区分，因此没有这样的列。', 'Equal rows agree everywhere, so no such column exists.'),
    {premises, uses: ['domain', 'coverage', 'injective'], witness: [one ? common : `¬(${common})`, ...columnFailures]});

  add('recover-unit', 'proof', t('有限结合表中，一列足够就能找回某个右单位', 'One separating column gives a right identity under finite associativity'),
    t('若列 c 能区分所有行，则 x ↦ x ⋆ c 在有限集上单射，因而满射。取唯一的 u 使 u ⋆ c = c。对任意 x，结合律给出 (x ⋆ u) ⋆ c = x ⋆ (u ⋆ c) = x ⋆ c。消去共同的 c 得 x ⋆ u = x。只需对这些三元组换括号。所得 u 未必是指定的 e。',
      'If column c separates every pair, x ↦ x ⋆ c is injective on a finite set and hence onto. Take the unique u with u ⋆ c = c. For every x, associativity gives (x ⋆ u) ⋆ c = x ⋆ (u ⋆ c) = x ⋆ c. Cancel c to obtain x ⋆ u = x. Only those triples need reassociation. This u need not be the specified e.'),
    {premises: [t('有限结合表', 'A finite associative table'), common]});
  if (one) {
    const checks = r.unitCandidates.map(({column: c, u, failure}) => {
      const equation = `c = ${c}, u = ${u}, ${u} ⋆ ${c} = ${c}`;
      if (!failure) return `${equation}, ∀x, x ⋆ ${u} = x`;
      const {x, left, right} = failure;
      return `${equation}, (${x} ⋆ ${u}) ⋆ ${c} = ${left} ≠ ${right} = ${x} ⋆ (${u} ⋆ ${c})`;
    });
    add('candidate-check', 'finite', t('在每个可用列中反查列标', 'Look up the column label in each separating column'),
      t('对每个 c 找到 u ⋆ c = c，再逐行检验 x ⋆ u = x。若失败，见证给出这次消去所缺的结合等式。',
        'Find u with u ⋆ c = c, then check x ⋆ u = x on every row. A failure exhibits exactly where the regrouping needed for cancellation breaks.'),
      {uses: ['one-column', 'right-units', 'recover-unit'], witness: checks});
  }

  const witness = [equalPair ? `¬(${local})` : local];
  let detail;
  if (equalPair) {
    const [g, h] = equalPair;
    detail = t(`行对 ${tuple(equalPair)} 不属于任何 P_c，故 s = ∞。`, `The pair ${tuple(equalPair)} lies in no P_c, so s = ∞.`);
    witness.push(`L_${g} = L_${h} = ${tuple(a[g])}`);
  } else {
    detail = s === 0 ? t('只有一行，没有待区分的行对。空集达到最小值 s = 0。', 'One row gives no pairs. The empty set suffices, so s = 0.')
      : t(`取列 ${set(columns)}，得到 s = ${s}。全部 ${lowerWitnesses.length} 种 ${s - 1} 列选择各漏掉至少一对行。更少的列也不行，否则补到 ${s - 1} 列仍能覆盖。`,
        `Columns ${set(columns)} attain s = ${s}. Each of the ${lowerWitnesses.length} choices of ${s - 1} columns misses a pair. A smaller cover could be extended to that size, so none exists.`);
    witness.push(...a.map((row, i) => `${i} ↦ ${tuple(columns.map(c => row[c]))}`));
    if (essentialColumns.length) witness.push(t(`必选列为 ${set(essentialColumns)}。其中每列都能分开某对其余列无法区分的行。`,
      `The required columns are ${set(essentialColumns)}. Each separates a pair that all other columns miss.`));
    for (const miss of lowerWitnesses) {
      const [g, h] = miss.pair;
      witness.push(`C = ${set(miss.columns)} ⇒ L_${g}|C = L_${h}|C = ${tuple(miss.columns.map(c => a[g][c]))}`);
    }
  }
  add('separate', admissible && equalPair ? 'counterexample' : 'finite',
    t(`最少区分列数 s = ${s ?? '∞'}`, `Minimum number of separating columns s = ${s ?? '∞'}`),
    detail, {premises, uses: ['domain', 'separation-test', 'coverage'], witness});
}

function boundFindings({r, t, add, premises}) {
  const {n, k, s, injective, admissible, columns, columnSizes} = r;
  const distinct = t('有限非空表的行两两不同', 'The nonempty finite table has distinct rows');
  const H = 'H ∶ s ≤ 2', K = 'K ∶ k = 2';
  add('refinement-bound', 'proof', t('每选一列，至少多分出一组', 'Each new column separates at least one more block'),
    t('先不选列，所有行在一组。若某组仍有两行，完整行互异保证有一列区分它们，这列尚未选。添入后旧组只会分裂，组数至少加一。到 n 组就已分开全部行，故 s ≤ n − 1。',
      'Start with one block and no columns. Two rows in a nonsingleton block must differ in some unused column. Adding it splits that block and never joins old blocks. After at most n − 1 additions all n blocks are singletons, so s ≤ n − 1.'),
    {premises: [distinct], uses: ['separation-test']});
  add('diagonal-bound', 'proof', t('对角表达到 n − 1', 'Diagonal tables attain n − 1'),
    t('对任意 n ≥ 2，取对角为 1、其余为 0 的表。选 n − 1 列时，保留的行各有唯一的 1，遗漏的行全零。若少选一列，至少两行在所选位置全零。因此 s = n − 1，n ≥ 4 时已超过 2。',
      'For any n ≥ 2 put 1 on the diagonal and 0 elsewhere. Keeping n − 1 columns gives one distinct unit vector per kept index and one zero row. With fewer columns at least two rows are zero on the selection. Thus s = n − 1, exceeding 2 for n ≥ 4.'),
    {premises: ['n ≥ 2', 'g ⋆ c = 1[g = c]'], uses: ['coverage']});

  add('coding-bound', 'proof', t('用 s 列编码行标，得到 n ≤ kˢ', 'Encode row labels in s columns to get n ≤ kˢ'),
    t('令 k 为全表不同取值的个数，k_c 为列 c 的取值数。依次读取最小区分列集 C，得到 n 个互异的长度 s 的词。每位仅有 k_c 种选择，故 n ≤ ∏(c ∈ C) k_c ≤ kˢ。空词只有一个，s = 0 也成立。',
      'Let k count values in the whole table and k_c in column c. Reading a minimum cover C in fixed order gives n distinct words of length s. Each position has k_c choices, so n ≤ ∏(c ∈ C) k_c ≤ kˢ. There is one empty word, so s = 0 is included.'),
    {premises: [distinct], uses: ['separation-test']});
  add('column-bound', 'proof', t('先选取值最多的列，改进上界', 'Start with a column of maximum diversity'),
    t('若一列有 r 种取值，先选它就得到 r 组。此后每次至少多分出一组，至多再选 n − r 列。因此 s ≤ 1 + n − r。取 r = max k_c，和 n − 1 取较小值。',
      'A column with r distinct values immediately gives r blocks. Each further split adds at least one block, requiring at most n − r more columns. Thus s ≤ 1 + n − r. Take r = max k_c and combine with n − 1.'),
    {premises: [distinct], uses: ['refinement-bound']});
  add('conditional-h', 'proof', t('保留 H ⇒ n ≤ k²', 'Keep H ⇒ n ≤ k²'),
    t('把 H 作为额外假设。由于 k ≥ 1 且 s ≤ 2，有 n ≤ kˢ ≤ k²。', 'Assume H locally. Since k ≥ 1 and s ≤ 2, n ≤ kˢ ≤ k².'),
    {premises: [distinct, H], uses: ['coding-bound']});
  add('conditional-hk', 'proof', t('保留 H 与 K ⇒ n ≤ 4', 'Keep H and K ⇒ n ≤ 4'),
    t('在 H 下得到 n ≤ k²，再用 K 代入 k = 2，得 n ≤ 4。', 'Under H we have n ≤ k². Under K substitute k = 2 to obtain n ≤ 4.'),
    {premises: [distinct, H, K], uses: ['conditional-h']});

  const refutes = admissible && injective && s > 2;
  const facts = [`n = ${n}, k = ${k}, s = ${s ?? '∞'}`];
  if (injective) {
    const capacity = columns.reduce((p, c) => p * columnSizes[c], 1);
    const max = Math.max(...columnSizes);
    facts.push(
      `(k_c) = ${tuple(columnSizes)}, C = ${set(columns)}`,
      `${n} ≤ ∏(c ∈ C) k_c = ${capacity} ≤ ${k}^${s} = ${k ** s}`,
      `${s} ≤ min(${n} − 1, 1 + ${n} − ${max}) = ${Math.min(n - 1, 1 + n - max)}`,
    );
  }
  add('bound', refutes ? 'counterexample' : 'finite', t('本表能否推翻行互异就有 s ≤ 2？', 'Does this table refute s ≤ 2 for distinct rows?'),
    !admissible || !injective
      ? t('本表不满足全部前提，不能作为这个断言的反例。', 'This table misses a premise and cannot refute this claim.')
      : refutes
        ? t(`本表行互异，s = ${s} > 2，推翻当前前提下的全称断言。`, `This table has distinct rows and s = ${s} > 2, refuting the universal claim under the active premises.`)
        : t('本表满足 H。一次检验无法推出全称断言。', 'This table satisfies H. A single check cannot establish a universal claim.'),
    {premises: [...premises, distinct], uses: ['domain', 'separate', 'coding-bound', 'column-bound'], witness: facts});
  if (refutes) {
    add('review-h', 'gap', t('撤回无条件套用 H 的步骤', 'Revisit unconditional uses of H'),
      t('不能再仅凭行互异套用 H。要用 H 推出 n ≤ k² 或合用 K 推出 n ≤ 4，须在新范围中另证 H。结论本身是否被本表推翻可逐项核对。',
        'Distinct rows alone cannot supply H. To infer n ≤ k² via H or n ≤ 4 via H and K, establish H in the new domain. Check the numerical conclusions separately below.'),
      {premises: [...premises, distinct], uses: ['bound'], witness: [
        `n = ${n} ${n > k ** 2 ? '>' : '≤'} k² = ${k ** 2}`,
        k === 2 ? `K, n = ${n} ${n > 4 ? '>' : '≤'} 4` : `k = ${k} ≠ 2`,
      ]});
    if (n <= k ** 2) {
      add('capacity-converse', 'counterexample', t('编码容量够，仍找不到两列', 'Enough codewords need not give two separating columns'),
        t('本表满足 n ≤ k²，却没有任何两列能分开所有行。可用的编码由表项固定，不能任意分配给行标。',
          'This table satisfies n ≤ k², yet no two columns separate all rows. The entries fix the available codes, so they cannot be assigned freely.'),
        {premises: [...premises, distinct, 'n ≤ k²'], uses: ['bound', 'separate'], witness: facts});
    }
  }
}

function quotientEvidence(a, step) {
  const lines = step.classes.map((group, id) => `C_${id} = ${set(group)}`);
  const w = step.witness;
  if (w) {
    const {x, y, yPrime, product: p, otherProduct: q, productClass, otherClass, column: c} = w;
    lines.push(
      `L_${y} = L_${yPrime} = ${tuple(a[y])}`,
      `${x} ⋆ ${y} = ${p} ∈ C_${productClass}`,
      `${x} ⋆ ${yPrime} = ${q} ∈ C_${otherClass}`,
      `${p} ⋆ ${c} = ${a[p][c]} ≠ ${a[q][c]} = ${q} ⋆ ${c}`,
    );
  } else {
    for (const group of step.classes) {
      if (group.length < 2) continue;
      // For each nontrivial class, give its entire vector of product classes.
      const labels = a.map(row => step.classOf[row[group[0]]]);
      lines.push(`∀y ∈ ${set(group)}, ([x ⋆ y])_{x ∈ G} = ${tuple(labels)}`);
    }
  }
  return lines;
}

function depthAgrees(r) {
  return (r.quotientDepth === r.n - 1) === (r.generators.length > 0);
}

function quotientFindings({r, t, add, premises, orbits}) {
  const {quotientSteps: steps, quotientTables: tables, quotientWellDefined: valid, quotientDepth: d} = r;
  const law = '∀x,y,y′, y ∼ y′ ⇒ x ⋆ y ∼ x ⋆ y′';
  const assoc = '∀x,y,z, (x ⋆ y) ⋆ z = x ⋆ (y ⋆ z)';
  add('row-equivalence', 'definition', t('合并相同行后，乘积有歧义吗？', 'Is multiplication ambiguous after merging equal rows?'),
    t('定义 x ∼ y 当且仅当 L_x = L_y。函数相等给出等价关系。给等价类相乘，要让先算乘积再取类的映射 F(x,y) = [x ⋆ y] 只依赖于 ([x],[y])。',
      'Define x ∼ y by L_x = L_y. Equality of functions is an equivalence relation. To multiply classes, the map F(x,y) = [x ⋆ y] must depend only on ([x],[y]).'),
    {uses: ['rows']});
  add('quotient-map', 'analogy', t('与商映射的联系', 'Connection to quotient maps'),
    t('把 (x,y) 投到 ([x],[y])，检查 F 在同一纤维上是否恒定。几何商空间的专用结论只能提示这个问题。下文直接在集合上证明判据。',
      'Project (x,y) to ([x],[y]) and ask whether F is constant on each fiber. Geometric quotient results motivate the question. The criterion below has its own proof for sets.'),
    {uses: ['row-equivalence']});
  add('quotient-criterion', 'proof', t('只需检验更换第二个输入', 'It suffices to change the second input'),
    t('若商乘法存在，固定 x 并换同类的 y，输出类必相等。反过来，设这个条件成立。若 x ∼ x′、y ∼ y′，则 x ⋆ y = x′ ⋆ y，再由条件得 [x′ ⋆ y] = [x′ ⋆ y′]。于是 F 在每个类对的所有代表上恒定。将此值赋给该类对就定义了商乘法，且每个类对都有代表，故唯一。',
      'If multiplication descends, replacing y by an equivalent element at fixed x preserves the output class. Conversely, assume this condition. For x ∼ x′ and y ∼ y′ we get x ⋆ y = x′ ⋆ y and then [x′ ⋆ y] = [x′ ⋆ y′]. Thus F is constant on all representatives of each pair of classes. Assign this value to the pair. Every pair has representatives, so the resulting operation is unique.'),
    {premises: ['⋆ ∶ G × G → G', 'x ∼ y ⇔ L_x = L_y'], uses: ['row-equivalence'],
      witness: ['(∃! μ, ∀x,y, μ([x],[y]) = [x ⋆ y]) ⇔ (' + law + ')']});
  add('associative-quotient', 'proof', t('结合律足以保证每一步都能取商', 'Associativity suffices at every stage'),
    t('若 y ∼ y′，任取 x 和 t。下式两端的换括号用结合律，中间用 y 与 y′ 的行相同。对所有 t 都成立，故乘积同类。更换第一项只需行相同。商中两种括号分别给出原来两种乘积的类，仍相等，可以继续取商。',
      'Assume y ∼ y′ and fix x,t. Reassociate at both ends of the chain below and use equal rows in the middle. Agreement for every t puts the products in the same class. Changing the first argument needs only row equality. Both groupings in the quotient give classes of the corresponding original products, so associativity passes to the quotient.'),
    {premises: [assoc], uses: ['quotient-criterion'],
      witness: ['(x ⋆ y) ⋆ t = x ⋆ (y ⋆ t) = x ⋆ (y′ ⋆ t) = (x ⋆ y′) ⋆ t']});

  const evidence = quotientEvidence(tables[0], steps[0]);
  const discrete = steps[0].classes.length === r.n;
  add('quotient', r.admissible && !valid ? 'counterexample' : 'finite',
    valid ? t('本表的商乘法良定义', 'The first quotient is well-defined') : t('换代表元改变了乘积所属的类', 'A change of representative changes the product class'),
    !valid
      ? t('第二个输入换成同类元素，两个乘积却能在某列分开。不能任选代表元生成商表。', 'Equivalent second inputs yield products separated by a column. No quotient table can be formed by choosing representatives.')
      : discrete
        ? t('每类只有一个元素，乘法自动良定义。没有严格缩小。', 'Each class is a singleton, so multiplication is well-defined and the order does not decrease.')
        : t('已逐类比较每个代表元在所有左因子下的乘积所属类。它们都与本类首个代表元的结果一致。', 'For each class and every left factor, every representative yields the same product class as the first representative.'),
    {premises, uses: ['domain', 'quotient-criterion'], witness: [valid ? law : `¬(${law})`, ...evidence]});
  if (valid && !r.associative && !discrete && r.admissible) {
    add('weaker-quotient', 'counterexample', t('非结合表也能有非平凡的商', 'A nonassociative table can have a nontrivial identification'),
      t('本表满足更换第二个输入的判据，确实合并了行，同时存在结合律失败的三元组。结合律并非必要条件。',
        'The second-input criterion holds and rows actually merge, although a triple violates associativity. Associativity is not necessary.'),
      {premises, uses: ['quotient', 'associativity']});
  }

  const trace = [];
  for (let i = 1; i < tables.length; ++i) {
    trace.push(`G_${i} = ${tuple(tables[i].map(tuple))}`, ...quotientEvidence(tables[i], steps[i]));
  }
  const failed = !!steps[d].witness;
  add('quotient-chain', 'finite', t(`取商序列 ${r.quotientOrders.join(' → ')}`, `Quotient sequence ${r.quotientOrders.join(' → ')}`),
    t(`完成 ${d} 次严格缩小。${failed ? '当前层更换代表元失败，停止，不能称为稳定。' : '末层行互异，继续取商不会再缩小。'}`,
      `Completed ${d} strict reductions. ${failed ? 'Changing representatives failed at this stage. This is an obstruction, not stabilization.' : 'The last rows are all distinct, so no further reduction is possible.'}`),
    {uses: ['quotient'], witness: [`|G_i| ∶ ${r.quotientOrders.join(' → ')}`, ...trace]});
  add('quotient-limit', 'proof', t('严格取商至多 n − 1 次', 'At most n − 1 strict quotients'),
    t('每次合并至少一对不同元素，阶数至少减少 1。非空集合取商仍非空，故从 n 阶出发至多严格缩小 n − 1 次。',
      'Each strict quotient merges at least two elements and reduces the order by at least one. A quotient of a nonempty set stays nonempty. Starting at n leaves at most n − 1 strict steps.'),
    {premises: [t('有限非空表，每步商良定义', 'A nonempty finite table with each step well-defined')], uses: ['row-equivalence']});

  if (!r.associative) {
    add('power-question', 'question', t('还可以怎样研究乘积长度？', 'How could product length be studied here?'),
      t('结合律失败，不能用本表检验幂零半群的达界判据。若固定左括号，哪些行在继续右乘相同的一串元素后总会重合？',
        'Associativity fails, so this table cannot test the maximal-depth criterion for nilpotent semigroups. With left grouping, which rows always coalesce after multiplying by the same suffix?'),
      {uses: ['associativity', 'quotient-chain']});
    return;
  }

  const {zero, powerSets, nilpotencyIndex: m, nilpotent, generators} = r;
  const powersWitness = powerSets.map((xs, i) => `G^${i + 1} = ${set(xs)}`);
  powersWitness.push(`G^${powerSets.length + 1} = G^${powerSets.length}`);
  if (zero !== null) powersWitness.push(`∀x, ${zero} ⋆ x = x ⋆ ${zero} = ${zero}`);
  add('nilpotence', 'finite', t('多长的乘积一定为零？', 'When do all products vanish?'),
    nilpotent
      ? t(`双侧零元 z = ${zero}。从 G¹ = G 逐次右乘 G，首次只剩 z 的长度为 ${m}，即幂零指数。`,
        `The two-sided zero is z = ${zero}. Starting with G¹ = G and multiplying by G on the right, the first length giving only z is ${m}, the nilpotency index.`)
      : t('按 G^(i+1) = G^i ⋆ G 计算乘积集合。相邻两层相等后重复同一步，集合不再变化。稳定后仍有多个值，故不幂零，不能用来检验幂零半群的达界判据。',
        'Multiply each set by G on the right. Once two consecutive sets agree, the sets stabilize. Several values remain, so this semigroup is not nilpotent and cannot test the maximal-depth criterion for nilpotent semigroups.'),
    {premises: [assoc], uses: ['associativity'], witness: powersWitness});

  add('depth-index', 'proof', t('有零元时，缩到单点等价于幂零', 'With a zero, collapse to one point is equivalent to nilpotence'),
    t('第 0 层相等就是原来相等。每多取一层商，原元素 x、y 的像相等恰好要求对每个 t，x ⋆ t、y ⋆ t 在上一层同像，因为每个商元素都有代表。归纳得第 d 层同像等价于右乘任意相同的 d 项后相等。取 y 为双侧零元 z，第 d 层只有一点恰好等价于所有 d + 1 项乘积都为 z。首次到达单点时 d = 幂零指数 − 1。',
      'Level 0 means equality. At the next quotient, x and y have the same image exactly when x ⋆ t and y ⋆ t have equal images one level earlier for every t, since each quotient element has a representative. By induction this means equality after appending any common suffix of d factors at level d. Compare every x with the two-sided zero z. Level d is a singleton exactly when every product of d + 1 factors equals z. The first such d is the nilpotency index minus one.'),
    {premises: [assoc, '∃z, ∀x, z ⋆ x = x ⋆ z = z'], uses: ['associative-quotient'],
      witness: [t('若某一步没有缩小，每类都是单点，商与原层同构，往后也不会再缩小。因此首次到达单点之前的每步都严格缩小。',
        'A step with no decrease has only singleton classes. The quotient is isomorphic to that level, so no later decrease is possible. Thus every step up to the first singleton is strict.')]});

  if (nilpotent) {
    const kind = !r.admissible ? 'gap' : depthAgrees(r) ? 'conjecture' : 'counterexample';
    const square = powerSets[1] ?? powerSets[0];
    add('depth-conjecture', kind, t('取商次数达到上界，恰好对应单个生成元？', 'Does maximal depth characterize one generator?'),
      t('分别检验 d = n − 1 和是否有元素的正幂遍历 G。逐个起点列出首次重复前的正幂，两个判断不一致就得到反例。',
        'Test d = n − 1 separately from generation by positive powers. For each starting element list the powers before the first repetition. Disagreement gives a counterexample.') +
      (r.admissible ? '' : t('本表不满足本次研究前提，只列计算，不作为本次研究的例证或反例。',
        ' The active premises fail. These computations supply neither an instance nor a counterexample for this study.')),
      {premises: [assoc, t('有限、幂零', 'Finite and nilpotent')], uses: ['domain', 'quotient-chain', 'quotient-limit', 'nilpotence', 'depth-index'],
        witness: [`d = ${d}, m = ${m}, n − 1 = ${r.n - 1}`, `{x ∣ ⟨x⟩ = G} = ${set(generators)}`,
          `G ∖ G² = ${set(powerSets[0].filter(x => !square.includes(x)))}`,
          ...orbits.map((xs, x) => `a = ${x} ⇒ (a^i)_{1 ≤ i ≤ ${xs.length}} = ${tuple(xs)}`)]});
  } else if (zero === null && tables[d].length === 1) {
    add('zero-needed', 'observation', t('缩到单点，但原表没有零元', 'Collapse without a zero'),
      t('逐个检验，没有元素能从左右吸收全表。即使最终只有一个类，也不能省去双侧零元这个条件。',
        'No element absorbs the table on both sides. A singleton quotient alone does not allow the zero hypothesis to be dropped.'),
      {uses: ['nilpotence', 'quotient-chain']});
  }
}

// Append general arguments after the existing findings. Finite checks can
// flag a conflict, but supply no premise of the proposed proofs.
function depthFindings({input, r, t, add}) {
  if (input.goal !== 'quotient' && !r.nilpotent) return;
  const review = t('手工推导，待人工复核。', 'Manual argument pending human review. ');
  if (r.nilpotent && r.admissible && depthAgrees(r) && r.quotientDepth === r.nilpotencyIndex - 1) {
    add('depth-characterization', 'proof', t('达界当且仅当一个元素的正幂遍历全体', 'Maximal depth is equivalent to generation by positive powers'),
      review + t('任取 n 阶幂零半群 G。反复合并相同行的严格取商次数 d 满足 d = n − 1 ⇔ ∃a ∈ G，G = {a^i ∣ i ≥ 1}。',
        'For every nilpotent semigroup G of order n, let d count strict quotients by equality of rows. Then d = n − 1 ⇔ ∃a ∈ G, G = {a^i ∣ i ≥ 1}.'),
      {premises: [t('G 为有限非空半群，z 为双侧零元', 'G is a nonempty finite semigroup with two-sided zero z'),
        'n = |G|, G¹ = G, G^(i+1) = G^i ⋆ G, ∃m ≥ 1, G^m = {z}'],
      uses: ['quotient-limit', 'depth-index'], witness: [
        t('取最小的 m 使 G^m = {z}。由取商与幂零指数的关系，d = m − 1。若 n = 1，则 G = {z}，取 a = z，m = 1，d = 0。以下设 n ≥ 2。',
          'Take the least m with G^m = {z}. The depth-index relation gives d = m − 1. For n = 1, G = {z}, a = z generates G, m = 1 and d = 0. Now take n ≥ 2.'),
        t('把相邻两项合成一项，得 G^(i+1) ⊆ G^i。若相邻两层相等，继续右乘 G 就永远相等。故 G = G¹ ⊋ G² ⊋ … ⊋ G^m = {z}，从而 m ≤ n。',
          'Combining two adjacent factors gives G^(i+1) ⊆ G^i. Equality would persist under right multiplication by G. Thus G = G¹ ⊋ G² ⊋ … ⊋ G^m = {z}, so m ≤ n.'),
        t('⇒ 若 d = n − 1，则 m = n。从 n 个元素降到 1 个共 n − 1 步，每步恰少一个，故 G ∖ G² = {a}。',
          '⇒ If d = n − 1 then m = n. The n − 1 strict drops from n elements to one each remove exactly one element. Hence G ∖ G² = {a}.'),
        t('任取 x ≠ z，从单因子 x 开始。只要某个因子属于 G²，就把它拆成两个因子。结合律保持乘积为 x，长度每次加一，达到 n 项必为 z，故此前必停。剩下的因子全是 a，且 z = a^n。',
          'For x ≠ z start with the single factor x. Split any factor in G² into two factors. Associativity preserves x and each split increases the length by one. Every product of length n is z, so splitting must stop earlier. Every remaining factor is a, and z = a^n.'),
        t('⇐ 若 a 的正幂遍历 G，令 r 为首次出现 a^r = z 的指数。因 a^m = z，故 r ≤ m。若 a^i = a^j 且 1 ≤ i < j ≤ r，再接 r − j 个 a，便有 a^(i+r−j) = z，与最小性矛盾。',
          '⇐ Suppose the positive powers of a exhaust G. Let r be the first exponent with a^r = z. Since a^m = z, r ≤ m. If a^i = a^j for 1 ≤ i < j ≤ r, appending r − j copies of a gives a^(i+r−j) = z, contradicting minimality.'),
        t('因此 a¹ 到 a^r 两两不同，此后恒为 z。它们恰好给出全部 n 个元素，故 n = r ≤ m ≤ n，得到 d = n − 1。按幂次重标后，乘法也被唯一确定为 a^i ⋆ a^j = a^min(n,i+j)。',
          'Thus a¹ through a^r are distinct and all later powers equal z. They account for the n elements, so n = r ≤ m ≤ n and d = n − 1. Labelling by exponents forces the multiplication a^i ⋆ a^j = a^min(n,i+j).'),
      ]});
  }

  if (input.requireUnit) {
    add('depth-unit-obstruction', 'proof', t('右单位律使严格取商停在第 0 层', 'A right identity prevents any strict quotient'),
      review + t('对满足指定右单位律的任意表，在 e 列就能读出行标，故没有两行相同。首次取商全为单点类，d = 0。于是 n ≥ 2 时不可能达到 n − 1，即使不要求结合律。n = 1 时唯一的表满足两律，d = 0 恰好达界。',
        'In any table with the specified right identity, column e recovers every row label. All row classes are singletons, so d = 0. For n ≥ 2 this rules out depth n − 1 even without associativity. At n = 1 the unique table satisfies both laws and attains the bound 0.'),
      {premises: ['n = |G| ≥ 1', 'e ∈ G', '∀x ∈ G, x ⋆ e = x'], uses: ['unit-proof', 'row-equivalence']});
    return;
  }

  add('depth-construction', 'proof', t('每一阶都有达界的截断乘法', 'A truncated product attains the bound at every order'),
    review + t('对每个整数 n ≥ 1，另取 Gₙ = {0,…,n−1}，定义 x ⋆ y = max(0, x + y − n)。这给出严格取商 n − 1 次的结合表。构造不要求右单位。',
      'For each integer n ≥ 1 take Gₙ = {0,…,n−1} with x ⋆ y = max(0, x + y − n). This family is associative and admits n − 1 strict quotients. No right identity is required.'),
    {premises: ['n ∈ ℤ, n ≥ 1'], uses: ['associative-quotient', 'quotient-limit'], witness: [
      t('用 u_i = n − i 标记元素，1 ≤ i ≤ n。代入得 u_i ⋆ u_j = u_min(n,i+j)。指数相加到 n 就停止，三项相乘的两种括号都给出 u_min(n,i+j+k)。',
        'Label the elements u_i = n − i for 1 ≤ i ≤ n. Substitution gives u_i ⋆ u_j = u_min(n,i+j). Addition capped at n gives u_min(n,i+j+k) for both groupings of three factors.'),
      t('u_n = 0 从两边吸收所有元素。任意 n 项乘积都为 0，且 u_1^i = u_i（1 ≤ i ≤ n）。因此这是幂零指数为 n 的单生成半群。n = 1 时只有 0，生成元就是 0，严格取商 0 次。',
        'The element u_n = 0 absorbs on both sides. Every product of n factors is 0 and u_1^i = u_i for 1 ≤ i ≤ n. Thus one element generates the semigroup and its nilpotency index is n. At n = 1 the generator is 0 and there are no strict steps.'),
      t('n ≥ 2 时，u_(n−1) 和 u_n 的行都全为 0。在 u_1 列，其余各行的值 u_(i+1) 非零且互异，所以恰好合并这一对。',
        'For n ≥ 2 the rows of u_(n−1) and u_n are zero. In column u_1 the other rows have distinct nonzero entries u_(i+1), so exactly this pair merges.'),
      t('记下一阶的元素为 v_j = n − 1 − j。满射 π(u_i) = v_min(n−1,i) 的纤维恰好是行类。π(u_i ⋆ u_j) 与 π(u_i) ⋆ π(u_j) 都等于 v_min(n−1,i+j)，所以商就是同一构造的 n − 1 阶表。迭代至 1，恰有 n − 1 次严格取商。',
        'Write v_j = n − 1 − j for the elements at order n − 1. The surjection π(u_i) = v_min(n−1,i) has exactly the row classes as fibers. Both π(u_i ⋆ u_j) and π(u_i) ⋆ π(u_j) equal v_min(n−1,i+j), so the quotient is the same construction at order n − 1. Iterating to order 1 takes exactly n − 1 strict steps.'),
    ]});
}

/** Evaluate only this input. Recommendations are separate, independently replayable inputs. */
export function analyzeAlgebra(input, locale = 'zh') {
  const t = translator(locale);
  validate(input, t);
  const facts = inspect(input);
  const {requireUnit, requireAssociative, unit, goal} = input;
  const premises = ['⋆ ∶ G × G → G', `e = ${unit} ∈ G`];
  if (requireUnit) premises.push('∀x ∈ G, x ⋆ e = x');
  if (requireAssociative) premises.push('∀x,y,z ∈ G, (x ⋆ y) ⋆ z = x ⋆ (y ⋆ z)');
  const {orbits, ...powerData} = powers(input.table, facts.associative);
  const r = {
    ...facts, ...powerData,
    columnSizes: range(facts.n).map(c => new Set(input.table.map(row => row[c])).size),
    unitCandidates: unitCandidates(input.table, facts.separatingColumns),
    source: originalClaim(), matchesOriginal: goal === 'injective' && requireUnit && !requireAssociative,
    proofSteps: [
      {id: 'evaluate', key: 'evaluate', valid: true},
      {id: 'left', key: 'rewrite-g', valid: requireUnit},
      {id: 'right', key: 'rewrite-h', valid: requireUnit},
    ],
    findings: [],
  };
  const add = (key, kind, title, detail, extra) => r.findings.push({key, kind, title, detail, ...extra});
  const ctx = {input, r, t, add, premises, orbits};
  tableFindings(ctx);
  if (goal === 'quotient') quotientFindings(ctx);
  injectionFindings(ctx);
  separationFindings(ctx);
  boundFindings(ctx);
  if (goal !== 'quotient') quotientFindings(ctx);
  depthFindings(ctx);
  return r;
}

/** Exhaustive, in row-major base-n order. At most 3^9 = 19683 tables. */
export function enumerateAlgebraTables(n, locale = 'zh') {
  checkOrder(n, translator(locale), 3);
  return (function* () {
    const total = n ** (n * n);
    for (let code = 0; code < total; ++code) {
      let value = code;
      const table = build(n, () => 0);
      for (let p = n * n - 1; p >= 0; --p) {
        table[Math.floor(p / n)][p % n] = value % n;
        value = Math.floor(value / n);
      }
      yield table;
    }
  })();
}

// Include a flat meet semilattice, a right projection, and a column that
// distinguishes equal rows after multiplication. Every proposal is rechecked.
function* proposals(input) {
  const {table, unit} = input, n = table.length;
  const chain = quotientChain(table);
  for (let i = 1; i < chain.quotientTables.length; ++i) {
    yield [`quotient-${i}`, chain.quotientTables[i]];
  }
  for (const m of new Set([n, n + 1, n - 1, 2, 3, 4, 5, Math.max(4, unit + 1)])) {
    if (m < 1 || m > MAX_N || unit >= m) continue;
    for (const [kind, op] of Object.entries(TABLES)) {
      yield [`${kind}-${m}`, build(m, op)];
    }
    yield [`meet-${m}`, build(m, (x, y) => x === y ? x : 0)];
    yield [`right-${m}`, build(m, (x, y) => y)];
    if (unit !== 0) yield [`shifted-cyclic-${m}`, build(m, (x, y) => (x + y + m - unit) % m)];
    if (m >= 3) {
      yield [`split-${m}`, build(m, (x, y) => Number(x === 0 && y === m - 1))];
      yield [`sparse-${m}`, build(m, (x, y) => Number(x === m - 1 && y === m - 1))];
    }
  }
  for (let x = 0; x < n; ++x) {
    for (let y = 0; y < n; ++y) {
      if (input.requireUnit && y === unit && table[x][y] === x) continue;
      for (let v = 0; v < n; ++v) {
        if (table[x][y] === v) continue;
        const changed = table.map(row => row.slice());
        changed[x][y] = v;
        yield [`edit-${x}-${y}-${v}`, changed];
      }
    }
  }
}

function priority(r, goal) {
  // A counterexample to exchanging quantifiers must still have distinct rows.
  if (goal === 'one-column' && !r.injective) return 4;
  if (r.goalHolds === false) return 0;
  if (goal === 'quotient') {
    if (r.quotientSteps.at(-1).witness) return 1;
    if (r.quotientDepth > 1) return 2;
    return r.quotientDepth ? 3 : 4;
  }
  if (goal === 'injective') return !r.rightUnits.length ? 1 : 2;
  if (r.s === null) return 4;
  return r.s > 1 ? 1 : 2;
}

/** A bounded, deterministic queue, not a claim of exhaustive coverage. */
export function generateAlgebraVariants(input, options = {}, locale = 'zh') {
  const t = translator(locale);
  validate(input, t);
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError(t('变体选项须为对象。', 'Variant options must be an object.'));
  }
  const {offset = 0, limit = 8} = options;
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 64) {
    throw new RangeError(t('offset 须为非负安全整数，limit 须为 1 到 64 的整数。', 'offset must be a nonnegative safe integer and limit an integer from 1 to 64.'));
  }
  const {unit, requireUnit, requireAssociative, goal} = input;
  const seen = new Set([JSON.stringify(input.table)]);
  const variants = [];
  for (const [key, table] of proposals(input)) {
    if (unit >= table.length || (requireUnit && table.some((row, i) => row[unit] !== i))) continue;
    if (requireAssociative && associationFailure(table)) continue;
    const id = JSON.stringify(table);
    if (seen.has(id)) continue;
    seen.add(id);
    const next = {table, unit, requireUnit, requireAssociative, goal};
    const r = inspect(next, false);
    variants.push({key, input: next, priority: priority(r, goal), goalHolds: r.goalHolds, s: r.s, quotientDepth: r.quotientDepth});
  }
  // Round-robin families at a given priority before trying another order or edit.
  const counts = new Map();
  const ranks = variants.map(v => {
    const family = v.priority + '-' + v.key.split('-')[0];
    const round = counts.get(family) ?? 0;
    counts.set(family, round + 1);
    return {v, round};
  });
  ranks.sort((a, b) => a.v.priority - b.v.priority || a.round - b.round);
  return ranks.slice(offset, offset + limit).map(({v}) => v);
}

