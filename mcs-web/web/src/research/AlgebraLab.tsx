import { useId, useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import {
  analyzeAlgebra, makeTable, type AlgebraAnalysis, type AlgebraGoal,
  type AlgebraInput, type AlgebraLocale, type RowPair, type TableKind,
} from '../../../shared/research-algebra.mjs';
import './algebra-lab.css';

interface InputProps {
  value: AlgebraInput;
  onChange: (next: AlgebraInput) => void;
  locale: AlgebraLocale;
  lockUnit?: boolean;
}
interface ResultProps {
  value: AlgebraInput;
  onUse: (next: AlgebraInput) => void;
  locale: AlgebraLocale;
}
type ViewProps = ResultProps & { result: AlgebraAnalysis };
type Table = AlgebraInput['table'];
type Preset = TableKind | 'chain' | 'bad-quotient';
const translate = (locale: AlgebraLocale) => (zh: string, en: string) => locale === 'zh' ? zh : en;
const indices = (n: number) => Array.from({ length: n }, (_, i) => i);
const showSet = (xs: number[]) => xs.length ? `{${xs.join(', ')}}` : '∅';
const tuple = (xs: number[]) => `(${xs.join(', ')})`;
const copy = (a: Table) => a.map(row => row.slice());
const tableStyle = (n: number) => ({ '--ra-count': n + 1 } as CSSProperties);

const goals: [AlgebraGoal, string, string][] = [
  ['injective', 'g ↦ L_g 是否单射', 'Is g ↦ L_g injective?'],
  ['one-column', '一列能否区分所有行', 'One common column'],
  ['separate', '最少区分列', 'Minimum columns'],
  ['quotient', '相同行能否取商', 'Quotient by equal rows'],
  ['bound', '检验上界 s ≤ 2', 'Test the bound s ≤ 2'],
];
const presets: [Preset, string, string][] = [
  ['zero', '零运算', 'Zero product'],
  ['reverse', '行标反转', 'Reversed row labels'],
  ['left', '左投影', 'Left projection'],
  ['cyclic', '模 n 加法', 'Addition mod n'],
  ['diagonal', '对角表', 'Diagonal'],
  ['truncated', '截断乘法', 'Truncated product'],
  ['chain', '三阶 · 3 → 2 → 1', 'Order 3 · 3 → 2 → 1'],
  ['bad-quotient', '三阶 · 取商失败', 'Order 3 · Failed quotient'],
];

function presetTable(kind: Preset, n: number) {
  if (kind === 'chain') return makeTable(3, 'truncated');
  if (kind === 'bad-quotient') return [[0, 0, 1], [0, 0, 0], [0, 0, 0]];
  return makeTable(n, kind);
}

function resize(table: Table, n: number, preset?: Preset) {
  if (preset === 'chain') return makeTable(n, 'truncated');
  if (preset && preset !== 'bad-quotient') return makeTable(n, preset);
  return indices(n).map(x => indices(n).map(y => {
    const v = table[x]?.[y];
    return v >= 0 && v < n ? v : 0;
  }));
}

function moveCell(event: KeyboardEvent<HTMLInputElement>, i: number, n: number) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
  const moves: Record<string, number> = {
    ArrowLeft: i % n ? i - 1 : i,
    ArrowRight: i % n === n - 1 ? i : i + 1,
    ArrowUp: i - n, ArrowDown: i + n,
    Home: i - i % n, End: i - i % n + n - 1,
    Enter: i + (event.shiftKey ? -1 : 1),
  };
  const target = moves[event.key];
  if (target === undefined) return;
  event.preventDefault();
  const cells = event.currentTarget.closest('table')?.querySelectorAll('input');
  cells?.[target]?.focus();
}

function EditableTable({ value, onChange, locale }: InputProps) {
  const { table, unit } = value;
  const n = table.length;
  const t = translate(locale);
  const [active, setActive] = useState(0);
  const [invalid, setInvalid] = useState<number | null>(null);
  const hint = useId();
  const edit = (x: number, y: number, raw: string) => {
    if (!/^[0-9]$/.test(raw) || Number(raw) >= n) {
      setInvalid(x * n + y);
      return;
    }
    setInvalid(null);
    const next = copy(table);
    next[x][y] = Number(raw);
    onChange({ ...value, table: next });
  };
  return <div className="ra-matrix-block">
    <div className="rr-row ra-matrix-label">
      <strong>{t('运算表', 'Operation table')}</strong>
      <span className="rr-muted" id={hint}>{n === 1 ? '0' : t('方向键移格', 'Arrow keys to move') + ` · 0–${n - 1}`}</span>
    </div>
    <div className="ra-scroll">
      <table className="ra-matrix ra-edit" style={tableStyle(n)} data-testid="algebra-input-table"
        aria-label={t('编辑运算表', 'Edit operation table')} aria-describedby={hint}>
        <thead><tr><th scope="col">⋆</th>{indices(n).map(c =>
          <th key={c} scope="col" className={c === unit ? 'ra-unit' : ''}>{c}</th>)}</tr></thead>
        <tbody>{table.map((row, x) => <tr key={x}>
          <th scope="row">{x}</th>
          {row.map((v, y) => {
            const i = x * n + y;
            return <td key={y} className={y === unit ? 'ra-unit' : ''}>
              <input type="text" inputMode="numeric" autoComplete="off" value={v}
                aria-label={t(`第 ${x} 行第 ${y} 列`, `Row ${x}, column ${y}`)}
                aria-invalid={invalid === i} tabIndex={active === i ? 0 : -1}
                data-testid={`algebra-cell-${x}-${y}`}
                onFocus={e => { setActive(i); e.currentTarget.select(); }}
                onClick={e => e.currentTarget.select()}
                onBlur={() => setInvalid(null)}
                onKeyDown={e => moveCell(e, i, n)}
                onChange={e => {
                  const cell = e.currentTarget;
                  edit(x, y, cell.value);
                  // React restores the last valid digit after a rejected edit.
                  queueMicrotask(() => { if (cell.matches(':focus')) cell.select(); });
                }} />
            </td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
    {invalid !== null && <div className="rr-alert" role="alert">
      {t(`请输入 0 到 ${n - 1} 的整数。`, `Enter an integer from 0 to ${n - 1}.`)}
    </div>}
  </div>;
}

export function AlgebraInputPanel({ value, onChange, locale, lockUnit = false }: InputProps) {
  const t = translate(locale);
  const { table, unit } = value;
  const n = table.length;
  // Several families coincide at small orders. Remember the last explicit
  // selection, but only display it while it still matches the controlled table.
  const [preferred, setPreferred] = useState<Preset>();
  if (n < 1 || n > 10 || indices(n).some(i => !Array.isArray(table[i]) || table[i].length !== n)) {
    return <div className="ra-lab rr-alert" role="alert" data-testid="algebra-input-error">
      {t('需要 1 至 10 阶方表。', 'Expected a square table of order 1 to 10.')}
    </div>;
  }
  const matches = (kind: Preset) => {
    const sample = presetTable(kind, n);
    return sample.length === n && table.every((row, x) => row.every((v, y) => v === sample[x][y]));
  };
  const preset = preferred && matches(preferred) ? preferred : presets.find(([kind]) => matches(kind))?.[0];
  const replace = (next: Table) => onChange({ ...value, table: next, unit: Math.min(unit, next.length - 1) });
  return <section className="ra-lab rr-stack" data-testid="algebra-input" aria-label={t('有限运算表', 'Finite operation')}>
    <div className="ra-input-layout">
      <div className="ra-fields">
        <label className="ra-wide">{t('研究目标', 'Goal')}
          <select className="rr-field" data-testid="algebra-goal" value={value.goal}
            onChange={e => onChange({ ...value, goal: e.target.value as AlgebraGoal })}>
            {goals.map(([id, zh, en]) => <option key={id} value={id}>{t(zh, en)}</option>)}
          </select>
        </label>
        <label className="ra-wide">{t('运算预设', 'Table preset')}
          <select className="rr-field" data-testid="algebra-preset" value={preset ?? ''}
            onChange={e => {
              const kind = e.target.value as Preset;
              setPreferred(kind);
              replace(presetTable(kind, n));
            }}>
            <option value="" disabled>{t('自定义', 'Custom')}</option>
            {presets.map(([id, zh, en]) => <option key={id} value={id}>{t(zh, en)}</option>)}
          </select>
        </label>
        <label>{t('阶数 n', 'Order n')}
          <select className="rr-field" data-testid="algebra-order" value={n}
            onChange={e => {
              setPreferred(preset === 'chain' ? 'truncated' : preset);
              replace(resize(table, Number(e.target.value), preset));
            }}>
            {indices(10).map(i => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label>{t('指定元素 e', 'Element e')}
          <select className="rr-field" data-testid="algebra-unit" value={unit}
            onChange={e => onChange({ ...value, unit: Number(e.target.value) })}>
            {indices(n).map(i => <option key={i} value={i}>{i}</option>)}
          </select>
        </label>
        {(!preset || preset === 'bad-quotient') && <span className="ra-wide rr-muted">
          {t('换阶时新增或越界格填 0。', 'New or invalid entries become 0.')}
        </span>}
        <div className="ra-wide rr-row ra-flags">
          <label><input type="checkbox" data-testid="algebra-require-unit" checked={value.requireUnit} disabled={lockUnit}
            onChange={e => onChange({ ...value, requireUnit: e.target.checked })} />
            {t('右单位律', 'Right identity')}</label>
          <label><input type="checkbox" data-testid="algebra-require-associative" checked={value.requireAssociative}
            onChange={e => onChange({ ...value, requireAssociative: e.target.checked })} />
            {t('结合律', 'Associativity')}</label>
        </div>
      </div>
      <EditableTable key={n} value={value} onChange={onChange} locale={locale} />
    </div>
  </section>;
}

function ReadTable({ table, label, testId, columns = [], rows = [], marks = [], toggle, locale }: {
  table: Table; label: string; testId: string; locale: AlgebraLocale;
  columns?: number[]; rows?: number[]; marks?: RowPair[]; toggle?: (c: number) => void;
}) {
  const t = translate(locale);
  return <div className="ra-scroll">
    <table className="ra-matrix" aria-label={label} data-testid={testId} style={tableStyle(table.length)}>
      <thead><tr><th scope="col">⋆</th>{indices(table.length).map(c =>
        <th scope="col" key={c} className={columns.includes(c) ? 'ra-selected' : ''}>
          {toggle ? <button type="button" aria-pressed={columns.includes(c)} onClick={() => toggle(c)}
            aria-label={t(`列 ${c}`, `Column ${c}`)} data-testid={`algebra-column-${c}`}>{c}</button> : c}
        </th>)}</tr></thead>
      <tbody>{table.map((row, x) => <tr key={x} className={rows.includes(x) ? 'ra-witness-row' : ''}>
        <th scope="row">{x}</th>
        {row.map((v, y) => <td key={y} className={columns.includes(y) ? 'ra-selected' : ''}
          data-mark={marks.some(([i, j]) => i === x && j === y) || undefined}>{v}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function conclusion({ value, result: r, locale }: ViewProps) {
  const t = translate(locale);
  switch (value.goal) {
    case 'injective':
      return <>g ↦ L<sub>g</sub>{r.injective ? t(' 单射，各行互异', ' is injective · distinct rows')
        : t(' 不单射，存在相同行', ' is not injective · equal rows')}</>;
    case 'one-column':
      return r.separatingColumns.length ? t('一列足以区分所有行', 'A single column suffices')
        : t('没有一列能区分所有行', 'No single column separates all rows');
    case 'bound':
      if (r.s === null) return t('行有重复，上界不适用', 'Repeated rows · bound inapplicable');
      return r.s > 2 ? t(`本表超出上界 · s = ${r.s} > 2`, `Bound exceeded · s = ${r.s} > 2`)
        : t(`本表满足上界 · s = ${r.s} ≤ 2`, `Bound met here · s = ${r.s} ≤ 2`);
    case 'separate':
      return t(`最少区分列数 s = ${r.s ?? '∞'}`, `Minimum columns s = ${r.s ?? '∞'}`);
    case 'quotient':
      if (!r.quotientWellDefined) return t('乘积所属类依赖代表元', 'Multiplication does not descend');
      if (r.quotientSteps.at(-1)?.witness) return t(`第 ${r.quotientDepth + 1} 次取商失败`, `Quotient ${r.quotientDepth + 1} fails`);
      return r.quotientDepth === 0 ? t('行互异，商集不再缩小', 'Distinct rows · no reduction')
        : t(`商乘法良定义 · 严格取商 ${r.quotientDepth} 次`,
          `Well-defined · ${r.quotientDepth} strict quotient${r.quotientDepth > 1 ? 's' : ''}`);
  }
}

function PremiseWarning({ value, result: r, locale }: ViewProps) {
  const t = translate(locale);
  if (r.admissible) return null;
  const { unit: e, table } = value;
  const x = table.findIndex((row, i) => row[e] !== i);
  const w = r.associativityWitness;
  return <div className="rr-alert" role="status" data-testid="algebra-inadmissible">
    <strong>{t('前提不成立，本表不能反驳当前命题。', 'Premises fail. This table cannot refute the active claim.')}</strong>
    {value.requireUnit && x >= 0 && <div>{x} ⋆ {e} = {table[x][e]} ≠ {x}</div>}
    {value.requireAssociative && w && <div>
      ({w.x} ⋆ {w.y}) ⋆ {w.z} = {w.left} ≠ {w.right} = {w.x} ⋆ ({w.y} ⋆ {w.z})
    </div>}
  </div>;
}

function ColumnView({ value, result: r, locale, onUse }: ViewProps) {
  const t = translate(locale);
  const { goal, unit, table } = value;
  const one = goal === 'one-column';
  const initial = one ? [r.separatingColumns[0] ?? unit]
    : goal === 'injective' && r.unitValid ? [unit]
    : r.s === null ? indices(r.n) : r.columns;
  const [chosen, setChosen] = useState(initial);
  const [missIndex, setMissIndex] = useState(0);
  const toggle = (c: number) => setChosen(prev => one ? [c]
    : prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c].sort((x, y) => x - y));

  const pairs: RowPair[] = [];
  for (let x = 0; x < r.n; ++x) for (let y = x + 1; y < r.n; ++y) pairs.push([x, y]);
  const covered = new Set(chosen.flatMap(c => r.columnPairs[c].map(pair => pair.join())));
  const missed = pairs.find(pair => !covered.has(pair.join()));
  const highlighted = missed ?? r.equalPair;
  const fillUnit = chosen.length === 1 ? chosen[0] : unit;
  const smaller = r.lowerWitnesses[0]?.columns.length;
  const inspectSmaller = () => {
    setChosen(r.lowerWitnesses[missIndex].columns);
    setMissIndex((missIndex + 1) % r.lowerWitnesses.length);
  };
  return <div className="ra-view" data-testid="algebra-coverage">
    <div className="ra-matrix-block">
      <div className="rr-row ra-matrix-label">
        <strong>{t('区分列', 'Separating columns')}</strong>
        <span className="rr-muted">{one ? t('点列标换列', 'Pick a column') : t('点列标增减', 'Toggle columns')}</span>
      </div>
      <ReadTable table={table} label={t('查看各列区分的行对', 'Inspect pairs separated by columns')}
        testId="algebra-column-table" columns={chosen} rows={highlighted ?? []} toggle={toggle} locale={locale} />
    </div>
    <div className="rr-stack ra-reading">
      <div aria-live="polite" aria-atomic="true" data-testid="algebra-pair-count">
        <div className="rr-row ra-matrix-label">
          <span>{t('已区分行对', 'Pairs separated')}</span>
          <strong className="ra-number">{covered.size} / {pairs.length}</strong>
        </div>
        {pairs.length > 0 && <div className="ra-pairs" aria-hidden="true">{pairs.map(pair =>
          <i key={pair.join()} data-covered={covered.has(pair.join())} title={tuple(pair)} />)}</div>}
        <div className="ra-formula">C = {showSet(chosen)}</div>
        {missed ? <div className="ra-collision">
          {t(`行 ${missed[0]} 和 ${missed[1]} 在 C 上相同`, `Rows ${missed[0]} and ${missed[1]} agree on C`)}
          <div className="ra-formula">{tuple(chosen.map(c => table[missed[0]][c]))}</div>
        </div> : <span className="ra-success">{r.n === 1
          ? t('只有一行，空集已足够。', 'One row needs no columns.')
          : t('已覆盖全部行对。', 'All pairs covered.')}</span>}
      </div>
      {goal === 'injective' && <div>
        <div>{t('右单位', 'Right identities')} {showSet(r.rightUnits)}</div>
        <span className="rr-muted">{value.requireUnit
          ? (r.unitValid ? t(`在 e = ${unit} 处读回行标。`, `Column e = ${unit} recovers the row labels.`)
            : t(`e = ${unit} 不是右单位。`, `e = ${unit} is not a right identity.`))
          : t('仍可在 e 处取值，两处改写缺少依据。', 'Evaluation at e remains valid. Both rewrites lack a premise.')}</span>
      </div>}
      {one && <div>
        <div>{t('可用单列', 'Common columns')} {showSet(r.separatingColumns)}</div>
        <div>{t('右单位', 'Right identities')} {showSet(r.rightUnits)}</div>
        <span className="rr-muted">{r.injective
          ? t(`逐对均可区分 · s = ${r.s}`, `Each pair is separable · s = ${r.s}`)
          : t('存在完全相同的行。', 'Some rows coincide everywhere.')}</span>
      </div>}
      {goal === 'bound' && r.s !== null && <div className="ra-formula">
        n = {r.n} ≤ k<sup>s</sup> = {r.k ** r.s}<br />
        n = {r.n} {r.n > r.k ** 2 ? '>' : '≤'} k² = {r.k ** 2}
      </div>}
      {!one && smaller !== undefined && <div className="ra-minimum">
        <span className="rr-muted">{smaller === 0
          ? t('不选列时，所有行都相同。', 'Without columns all rows coincide.')
          : t(`${r.lowerWitnesses.length} 种 ${smaller} 列选法均有遗漏。`,
            `All ${r.lowerWitnesses.length} selections of ${smaller} column${smaller === 1 ? '' : 's'} miss a pair.`)}</span>
        <div className="rr-row">
          <button type="button" className="rr-button" onClick={inspectSmaller} data-testid="algebra-smaller">
            {t(`试选 ${smaller} 列`, `Try ${smaller} column${smaller === 1 ? '' : 's'}`)}
          </button>
          <button type="button" className="rr-button" onClick={() => setChosen(r.columns)}
            disabled={chosen.join() === r.columns.join()} data-testid="algebra-restore-columns">
            {t('最小列集', 'Minimum set')}
          </button>
        </div>
      </div>}
      <div className="rr-row ra-use">
        <button type="button" className="rr-button is-primary" data-testid="algebra-use-table"
          onClick={() => onUse({ ...value, table: copy(table), unit: fillUnit })}>
          {fillUnit === unit ? t('回填原表', 'Use this table') : t(`回填并设 e = ${fillUnit}`, `Use with e = ${fillUnit}`)}
        </button>
      </div>
    </div>
  </div>;
}

function QuotientView({ value, result: r, locale, onUse }: ViewProps) {
  const t = translate(locale);
  const [level, setLevel] = useState(r.quotientSteps.at(-1)?.witness ? r.quotientDepth : 0);
  const table = r.quotientTables[level];
  const step = r.quotientSteps[level], w = step.witness;
  const merged = step.classes.filter(group => group.length > 1);
  const e = r.quotientSteps.slice(0, level).reduce((u, s) => s.classOf[u], value.unit);
  const levelName = level === 0 ? t('原表', 'Original') : t(`第 ${level} 轮商表`, `Quotient ${level}`);
  return <div className="rr-stack ra-chain" data-testid="algebra-quotient">
    {r.quotientDepth > 0 && <div className="rr-row ra-levels" role="group" aria-label={t('按阶数查看各轮商表', 'Inspect successive quotients by order')}
      data-testid="algebra-quotient-chain">
      {r.quotientOrders.map((order, i) => <span key={i}>
        {i > 0 && <span className="rr-muted" aria-hidden="true">→</span>}
        <button type="button" aria-pressed={level === i} data-testid={`algebra-quotient-level-${i}`}
          aria-label={t(`第 ${i} 轮，${order} 阶`, `Level ${i}, order ${order}`)} onClick={() => setLevel(i)}>{order}</button>
      </span>)}
    </div>}
    <div className="ra-view" aria-live="polite">
      <div className="ra-matrix-block">
        <div className="rr-row ra-matrix-label"><strong>{levelName}</strong><span className="rr-muted">e = {e}</span></div>
        <ReadTable table={table} label={levelName} testId={`algebra-quotient-table-${level}`} locale={locale}
          rows={w ? [w.y, w.yPrime] : merged.flat()} marks={w ? [[w.x, w.y], [w.x, w.yPrime]] : []} />
      </div>
      <div className="rr-stack ra-reading">
        <div>
          <strong>{t('按相同行分组', 'Classes of equal rows')}</strong>
          <div className="ra-classes" data-testid="algebra-classes">
            {step.classes.map((group, i) => <span key={i} data-merged={group.length > 1}>
              C<sub>{i}</sub> = {showSet(group)}
            </span>)}
          </div>
        </div>
        {w ? <div className="ra-collision" data-testid="algebra-quotient-witness">
          <strong>{t('更换代表元，乘积不同类', 'Different product classes')}</strong>
          <div className="ra-formula">
            {w.y} ∼ {w.yPrime}<br />
            {w.x} ⋆ {w.y} = {w.product} ∈ C<sub>{w.productClass}</sub><br />
            {w.x} ⋆ {w.yPrime} = {w.otherProduct} ∈ C<sub>{w.otherClass}</sub><br />
            {w.product} ⋆ {w.column} = {table[w.product][w.column]} ≠ {table[w.otherProduct][w.column]} = {w.otherProduct} ⋆ {w.column}
          </div>
        </div> : <span className="ra-success">{merged.length
          ? t(`代表元可替换，得到 ${step.classes.length} 阶商表。`, `Well-defined quotient of order ${step.classes.length}.`)
          : t('各行互异，到达稳定层。', 'Distinct rows. This level is stable.')}</span>}
        {level === 0 && <div className="rr-muted">
          {r.associative ? t('满足结合律', 'Associative') : t('不满足结合律', 'Nonassociative')}
          {r.nilpotencyIndex !== null && t(` · 幂零指数 ${r.nilpotencyIndex}`, ` · Nilpotency index ${r.nilpotencyIndex}`)}
        </div>}
        <div className="rr-row ra-use">
          {level < r.quotientDepth && <button type="button" className="rr-button"
            data-testid="algebra-next-quotient" onClick={() => setLevel(level + 1)}>
            {t('查看下轮', 'Next level')}
          </button>}
          <button type="button" className="rr-button is-primary" data-testid="algebra-use-quotient"
            onClick={() => onUse({ ...value, table: copy(table), unit: e })}>
            {level === 0 ? t('回填原表', 'Use original') : t(`回填 ${table.length} 阶商表`, `Use order ${table.length} quotient`)}
          </button>
        </div>
      </div>
    </div>
  </div>;
}

export function AlgebraResult({ value, locale, onUse }: ResultProps) {
  const t = translate(locale);
  // Submitted inputs own their view state. Edits in the parent form cannot
  // leak into a previous projection, a selected quotient, or its unit.
  const revision = JSON.stringify([value.goal, value.unit, value.requireUnit, value.requireAssociative, value.table]);
  const result = useMemo(() => {
    try { return analyzeAlgebra(value, locale); }
    catch (error) { return error instanceof Error ? error.message : t('请核对运算表。', 'Check the operation table.'); }
  }, [revision, locale]);
  if (typeof result === 'string') {
    return <div className="ra-lab rr-alert" role="alert" data-testid="algebra-result-error">{result}</div>;
  }
  const props = { value, locale, onUse, result };
  const quotient = value.goal === 'quotient';
  return <section key={revision} className="ra-lab rr-stack" data-testid="algebra-result"
    aria-label={t('运算表结果', 'Operation table results')}>
    <PremiseWarning {...props} />
    <div className="rr-row ra-head">
      <strong data-testid="algebra-verdict">{conclusion(props)}</strong>
      <span className="rr-muted">n = {result.n} · k = {result.k}{value.goal === 'injective' && ` · s = ${result.s ?? '∞'}`}</span>
    </div>
    {quotient ? <QuotientView {...props} /> : <ColumnView {...props} />}
    <details className="ra-secondary" data-testid="algebra-secondary">
      <summary>{quotient
        ? t(`区分列 · s = ${result.s ?? '∞'}`, `Separating columns · s = ${result.s ?? '∞'}`)
        : t(`取商 · ${result.quotientOrders.join(' → ')}`, `Quotients · ${result.quotientOrders.join(' → ')}`)}
      </summary>
      {quotient ? <ColumnView {...props} /> : <QuotientView {...props} />}
    </details>
  </section>;
}
