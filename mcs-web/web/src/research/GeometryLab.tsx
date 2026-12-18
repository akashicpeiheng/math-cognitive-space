import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import {
  analyzeGeometry, geometrySolutionText, type GeometryAnalysis, type GeometryInput, type GeometryLocale,
} from '../../../shared/research-geometry.mjs';
import './geometry-lab.css';

type Props = { value: GeometryInput; locale: GeometryLocale };
type UseInput = (next: GeometryInput) => void;
type Preset = GeometryInput & { id: string; zh: string; en: string };

const presets: Preset[] = [
  { id: 'euclidean', zh: '标准内积 · dy', en: 'Euclidean · dy',
    condition: 'positive', matrix: [[1, 0], [0, 1]], df: [0, 1] },
  { id: 'indefinite', zh: '异号对角型 · dy', en: 'Mixed signs · dy',
    condition: 'nondegenerate', matrix: [[1, 0], [0, -1]], df: [0, 1] },
  { id: 'degenerate-dy', zh: '退化对角型 · dy', en: 'Singular diagonal · dy',
    condition: 'symmetric', matrix: [[1, 0], [0, 0]], df: [0, 1] },
  { id: 'degenerate-dx', zh: '退化对角型 · dx', en: 'Singular diagonal · dx',
    condition: 'symmetric', matrix: [[1, 0], [0, 0]], df: [1, 0] },
  { id: 'ones-sum', zh: '全 1 型 · dx + dy', en: 'All ones · dx + dy',
    condition: 'symmetric', matrix: [[1, 1], [1, 1]], df: [1, 1] },
  { id: 'ones-dx', zh: '全 1 型 · dx', en: 'All ones · dx',
    condition: 'symmetric', matrix: [[1, 1], [1, 1]], df: [1, 0] },
  { id: 'fractional', zh: '三维 · 有理系数', en: '3D · rational entries',
    condition: 'positive', matrix: [[1, '1/2', 0], ['1/2', 1, 0], [0, 0, 2]], df: ['1/3', '2/3', '0.5'] },
];

const text = (locale: GeometryLocale) => (zh: string, en: string) => locale === 'zh' ? zh : en;
const indices = (n: number) => Array.from({ length: n }, (_, i) => i);
const tuple = (v: string[]) => '(' + v.join(', ') + ')';
const copyInput = ({ matrix, df, condition }: GeometryInput): GeometryInput =>
  ({ matrix: matrix.map(row => row.slice()), df: df.slice(), condition });

function matches(p: Preset, value: GeometryInput) {
  return p.condition === value.condition && p.matrix.length === value.matrix.length
    && p.df.every((x, i) => String(x) === String(value.df[i]))
    && p.matrix.every((row, i) => row.every((x, j) => String(x) === String(value.matrix[i]?.[j])));
}

// Only the matrix scrolls. Keep df visible and indicate the columns currently
// in view even on systems that hide horizontal scrollbars.
function MatrixViewport({ n, children, locale }: { n: number; children: ReactNode; locale: GeometryLocale }) {
  const pane = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<number[]>([]);
  const t = text(locale);
  useEffect(() => {
    const box = pane.current!;
    const measure = () => {
      const all = Array.from(box.querySelectorAll<HTMLInputElement>('[data-geo-cell^="0-"]'));
      const inside = all.map((cell, index) => ({ cell, index })).filter(({ cell }) =>
        cell.offsetLeft >= box.scrollLeft - 1 && cell.offsetLeft + cell.offsetWidth <= box.scrollLeft + box.clientWidth + 1);
      setVisible(box.scrollWidth > box.clientWidth ? inside.map(({ index }) => index + 1) : []);
    };
    box.scrollLeft = 0;
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(box);
    box.addEventListener('scroll', measure);
    return () => { observer?.disconnect(); box.removeEventListener('scroll', measure); };
  }, [n]);

  function move(direction: number) {
    const box = pane.current!;
    const first = box.querySelector<HTMLElement>('[data-geo-cell="0-0"]');
    const second = box.querySelector<HTMLElement>('[data-geo-cell="0-1"]');
    if (!first || !second) return;
    box.scrollLeft += direction * visible.length * (second.offsetLeft - first.offsetLeft);
  }
  const start = visible[0], end = visible[visible.length - 1];
  return <div className="rg-columns">
    <div className="rg-math-label">
      {visible.length ? <>
        <button type="button" disabled={start === 1} aria-label={t('前几列', 'Previous columns')}
          data-testid="geometry-prev-columns" onClick={() => move(-1)}>‹</button>
        <span>B <span className="rg-number">{start}–{end}</span></span>
        <button type="button" disabled={end === n} aria-label={t('后几列', 'Next columns')}
          data-testid="geometry-next-columns" onClick={() => move(1)}>›</button>
      </> : 'B'}
    </div>
    <div ref={pane} className="rg-matrix-scroll" role="group" aria-label={t('对称矩阵 B', 'Symmetric matrix B')}>
      <div className="rg-bracket rg-edit-grid">{children}</div>
    </div>
  </div>;
}

/** Controlled draft. Keep incomplete strings such as '-' and '1/' while editing. */
export function GeometryInputPanel({ value, onChange, locale }: Props & { onChange: UseInput }) {
  const t = text(locale);
  const editor = useRef<HTMLDivElement>(null);
  const hint = useId();
  const [focused, setFocused] = useState<[number, number] | null>(null);
  const n = value.matrix.length;
  const validSize = n >= 1 && n <= 8;
  const order = validSize ? indices(n) : [];
  const current = presets.find(p => matches(p, value));

  function resize(next: number) {
    const ids = indices(next);
    onChange({
      condition: value.condition,
      matrix: ids.map(i => ids.map(j => value.matrix[i]?.[j] ?? (i === j ? 1 : 0))),
      df: ids.map(i => value.df[i] ?? 0),
    });
  }

  function update(i: number, j: number, raw: string) {
    const next = copyInput(value);
    if (j === n) next.df[i] = raw;
    else next.matrix[i][j] = next.matrix[j][i] = raw;
    onChange(next);
  }

  function navigate(event: KeyboardEvent<HTMLInputElement>, i: number, j: number) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const field = event.currentTarget;
    if (event.key === 'ArrowUp') i--;
    else if (event.key === 'ArrowDown') i++;
    else if (event.key === 'ArrowLeft' && field.selectionEnd === 0) j--;
    else if (event.key === 'ArrowRight' && field.selectionStart === field.value.length) j++;
    else if (event.key === 'Enter') {
      if (j === n) { i++; j = 0; } else j++;
    } else return;
    event.preventDefault();
    const target = editor.current?.querySelector<HTMLInputElement>(`[data-geo-cell="${i}-${j}"]`);
    target?.focus();
    target?.select();
  }

  function cell(i: number, j: number) {
    const rhs = j === n;
    const name = rhs ? t(`df 第 ${i + 1} 个分量`, `df component ${i + 1}`)
      : t(`B 第 ${i + 1} 行第 ${j + 1} 列`, `B row ${i + 1}, column ${j + 1}`);
    const raw = rhs ? value.df[i] : value.matrix[i][j];
    return <input className="rr-field rg-cell" key={i + '-' + j} type="text" autoComplete="off"
      aria-label={name} title={name + ' · ' + raw} aria-describedby={hint} spellCheck={false}
      value={raw ?? ''} data-geo-cell={i + '-' + j} data-testid={rhs ? `geometry-df-${i}` : `geometry-b-${i}-${j}`}
      data-mirror={!rhs && focused?.[0] === j && focused[1] === i && i !== j || undefined}
      onFocus={() => setFocused([i, j])} onBlur={() => setFocused(null)}
      onKeyDown={event => navigate(event, i, j)} onChange={event => update(i, j, event.target.value)} />;
  }

  return <div className="rr-geometry rr-stack" data-testid="geometry-input" lang={locale}
    role="group" aria-label={t('梯度方程输入', 'Gradient equation input')}>
    <div className="rg-controls">
      <label>{t('预设', 'Preset')}
        <select className="rr-field" data-testid="geometry-preset" value={current?.id ?? ''}
          onChange={event => {
            const preset = presets.find(p => p.id === event.target.value);
            if (preset) onChange(copyInput(preset));
          }}>
          <option value="" disabled>{t('自定义', 'Custom')}</option>
          {presets.map(p => <option key={p.id} value={p.id}>{p[locale]}</option>)}
        </select>
      </label>
      <label>{t('双线性型条件', 'Form condition')}
        <select className="rr-field" data-testid="geometry-condition" value={value.condition}
          onChange={event => onChange({ ...value, condition: event.target.value as GeometryInput['condition'] })}>
          <option value="positive">{t('对称正定', 'Positive definite')}</option>
          <option value="nondegenerate">{t('对称非退化', 'Nondegenerate')}</option>
          <option value="symmetric">{t('仅要求对称', 'Symmetry only')}</option>
        </select>
      </label>
      <label>{t('阶数', 'Order')}
        <select className="rr-field" data-testid="geometry-size" value={validSize ? n : ''}
          onChange={event => resize(Number(event.target.value))}>
          {!validSize && <option value="" disabled>—</option>}
          {indices(8).map(i => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
      </label>
    </div>
    {validSize && value.df.length === n && order.every(i => value.matrix[i]?.length === n)
      ? <div className="rg-edit" ref={editor} style={{ '--rg-order': n } as CSSProperties}>
          <MatrixViewport n={n} locale={locale}>
            {order.flatMap(i => order.map(j => cell(i, j)))}
          </MatrixViewport>
          <span className="rg-equals" aria-hidden="true"><i>w</i> =</span>
          <div className="rg-columns">
            <div className="rg-math-label" aria-hidden="true">df</div>
            <div className="rg-bracket rg-edit-grid rg-df" role="group" aria-label={t('微分 df', 'Differential df')}>
              {order.map(i => cell(i, n))}
            </div>
          </div>
        </div>
      : <div className="rr-alert" role="alert">{t('请重选阶数，核对 B 和 df 的维数。', 'Choose an order to align B and df.')}</div>}
    <div id={hint} className="rr-muted rg-hint">
      <span>{t('对称项同步编辑', 'Mirrored entries stay in sync')}</span>
      <span>{t('精确输入', 'Exact input')} <span className="rg-number">−2 · 3/4 · 0.125</span></span>
    </div>
  </div>;
}

// Only the drawing uses floating point. All decisions and displayed equations
// come from the exact result. The shaded set lives in V, not in its dual.
function coordinate(s: string) {
  const [a, b = '1'] = s.split('/');
  return Number(a) / Number(b);
}

// Display the already certified family w₀ + t k for an integer slider step.
// Do not round a long rational into a different representative.
function shifted(s: string, k: string, t: number) {
  const [a, b = 1n] = s.split('/').map(BigInt);
  const [c, d = 1n] = k.split('/').map(BigInt);
  const top = a * d + BigInt(t) * c * b, bottom = b * d;
  let x = top < 0n ? -top : top, y = bottom;
  while (y) [x, y] = [y, x % y];
  return bottom === x ? String(top / x) : `${top / x}/${bottom / x}`;
}

function SolutionPlane({ r, locale }: { r: GeometryAnalysis; locale: GeometryLocale }) {
  const t = text(locale);
  const id = useId();
  const [parameter, setParameter] = useState(0);
  const [shade, setShade] = useState(true);
  const movable = r.solution === 'affine' && r.kernel.length === 1;
  const point = r.particular ?? r.contradiction?.vector;
  if (!point) return null;
  const representative = movable ? point.map((s, i) => shifted(s, r.kernel[0][i], parameter)) : point;
  const [x, y] = point.map(coordinate);
  const [u, v] = movable ? r.kernel[0].map(coordinate) : [0, 0];
  const [a, b] = r.df.map(coordinate);
  const hasAscent = r.df.some(s => s !== '0');
  // Fit the whole parameter interval. A fixed scale keeps the origin still.
  const scale = Math.min(108 / (Math.abs(x) + 2 * Math.abs(u)), 63 / (Math.abs(y) + 2 * Math.abs(v)));
  if (!Number.isFinite(scale) || scale <= 0) return null;
  const px = coordinate(representative[0]) * scale, py = -coordinate(representative[1]) * scale;
  const power = 10 ** Math.floor(Math.log10(24 / scale));
  const unit = [1, 2, 5, 10].map(v => v * power)
    .reduce((best, x) => Math.abs(x * scale - 24) < Math.abs(best * scale - 24) ? x : best);
  const step = scale * unit;
  const extent = Math.hypot(px, py);
  const angle = (dx: number, dy: number) => -Math.atan2(dy, dx) * 180 / Math.PI;
  const label = r.contradiction ? 'k' : movable ? 'w(t)' : 'w';
  const title = r.contradiction ? t('核向量 k', 'Kernel vector k')
    : movable ? t('解直线与代表元', 'Solution line and representative') : t('解向量 w', 'Solution vector w');
  const description = movable ? `w(${parameter}) = ${tuple(representative)}` : `${label} = ${tuple(point)}`;
  const tone = r.contradiction ? 'var(--red)' : 'var(--accent)';
  return <div className="rg-plane" data-testid="geometry-plane">
    <svg viewBox="0 0 300 188" role="img" aria-labelledby={id + '-title ' + id + '-desc'}
      data-testid="geometry-plot">
      <title id={id + '-title'}>{title}</title>
      <desc id={id + '-desc'}>{description}{hasAscent && shade ? t('。阴影区满足 df(v) > 0。', '. Shading indicates df(v) > 0.') : ''}</desc>
      <defs>
        <pattern id={id + '-grid'} x="150" y="94" width={step} height={step} patternUnits="userSpaceOnUse">
          <path d={`M0 ${step}V0H${step}`} stroke="var(--line)" fill="none" strokeWidth="1.4" />
        </pattern>
      </defs>
      <rect width="300" height="188" fill={`url(#${id}-grid)`} />
      <g transform="translate(150 94)">
        {hasAscent && shade && <g transform={`rotate(${angle(a, b)})`} data-testid="geometry-ascent-region">
          <rect x="0" y="-200" width="200" height="400" fill="var(--teal)" opacity=".11" />
          <path d="M0 -200V200" stroke="var(--teal)" strokeWidth="1.5" strokeDasharray="5 4" />
        </g>}
        <path d="M-150 0H143m-5 -3 5 3 -5 3M0 94V-87m-3 5 3 -5 3 5" fill="none"
          stroke="var(--ink-soft)" opacity=".65" />
        <g className="rg-axis"><text x="132" y="17">x</text><text x="8" y="-76">y</text></g>
        {movable && <path d="M-400 0H400" stroke={tone} strokeWidth="2" opacity=".75"
          transform={`translate(${x * scale} ${-y * scale}) rotate(${angle(u, v)})`} />}
        {extent > 1 && <g transform={`rotate(${angle(px, -py)})`}>
          <path d={`M0 0H${extent}`} stroke={tone} strokeWidth="2.6" strokeLinecap="round" />
          {extent > 16 && <path d={`M${extent} 0l-10 -5v10Z`} fill={tone} />}
        </g>}
        <circle r="3" fill="var(--ink-soft)" />
        <circle cx={px} cy={py} r={movable ? 5.3 : 3.6} fill={tone} stroke="var(--surface)" strokeWidth="1.5" />
        <text className="rg-point" x={px + (px < -5 || px > 60 ? -9 : 9)} y={py < -50 ? py + 19 : py - 9}
          textAnchor={px < -5 || px > 60 ? 'end' : 'start'} fill={tone}>{label}</text>
      </g>
      <g transform="translate(10 175)" className="rg-ruler" aria-hidden="true">
        <path d={`M0 -3v6m0 -3h${step}m0 -3v6`} stroke="var(--ink-soft)" fill="none" />
        <text x={step + 5} y="4">{Number(unit.toPrecision(2))}</text>
      </g>
    </svg>
    <div className="rg-plot-controls">
      {movable && <label className="rg-slider">
        <span className="rg-number">t = {parameter}</span>
        <input type="range" min="-2" max="2" step="1" value={parameter} data-testid="geometry-t"
          aria-label={t('沿核方向移动代表元', 'Move the representative along the kernel')}
          aria-valuetext={description} onChange={event => setParameter(Number(event.target.value))} />
      </label>}
      {movable && <output className="rg-number" data-testid="geometry-representative">{description}</output>}
      {hasAscent && <label className="rg-check">
        <input type="checkbox" data-testid="geometry-shading" checked={shade} onChange={e => setShade(e.target.checked)} />
        {t('上升半平面', 'Ascent region')} <span>df(v) &gt; 0</span>
      </label>}
    </div>
  </div>;
}

function Matrix({ rows }: { rows: string[][] }) {
  return <span className="rg-bracket rg-read-grid" style={{ gridTemplateColumns: `repeat(${rows[0].length}, max-content)` }}>
    {rows.map((row, i) => row.map((entry, j) => <span key={i + '-' + j}>{entry}</span>))}
  </span>;
}

function Substitution({ r, locale }: { r: GeometryAnalysis; locale: GeometryLocale }) {
  const witness = r.particular ?? r.contradiction?.vector;
  if (!witness) return null;
  const product = r.particular ? r.df : r.df.map(() => '0');
  const label = r.contradiction ? 'Bk = 0' : r.solution === 'affine' ? 'Bw₀ = df' : 'Bw = df';
  return <div className="rg-substitution" role="group" data-testid="geometry-equation"
    aria-label={text(locale)('代入验算', 'Substitution') + ' · ' + label}>
    <div className="rg-check-label">{label}</div>
    <div className="rg-product" tabIndex={r.matrix.length > 3 ? 0 : undefined}>
      <Matrix rows={r.matrix} /><span>·</span>
      <Matrix rows={witness.map(s => [s])} /><span>=</span>
      <Matrix rows={product.map(s => [s])} />
    </div>
  </div>;
}

// The single pivot row in two dimensions is either (1,c) or (0,1).
function solutionLine(q: GeometryAnalysis['quotient']) {
  const [first, second] = q.projection[0];
  const coefficient = second.replace('-', '');
  const y = (coefficient === '1' ? '' : coefficient + '·') + 'y';
  const lhs = first === '0' ? 'y' : second === '0' ? 'x' : 'x' + (second.startsWith('-') ? ' - ' : ' + ') + y;
  return lhs + ' = ' + q.coordinates![0];
}

function GeometryReadout({ r, onUse, locale }: { r: GeometryAnalysis; onUse: UseInput; locale: GeometryLocale }) {
  const t = text(locale);
  const [choice, setChoice] = useState(r.variants[0]?.key);
  const next = r.variants.find(v => v.key === choice);
  const labels: Record<string, string> = {
    'change-df': r.admissible ? t('固定 B，换 df', 'Change df, keep B')
      : t('固定 B，放宽条件并换 df', 'Keep B, relax the condition and change df'),
    'change-sign': t('取一个负项的对角型', 'Use a diagonal form with one negative entry'),
    'drop-coordinate': t('消去一个坐标', 'Zero a row and column'),
    'positive-control': t('换成标准内积', 'Euclidean inner product'),
    'descend-df': t('退化型与像中的 df', 'Test a compatible df'),
    'obstruct-df': t('退化型与坐标微分', 'Test a coordinate df'),
    'kernel-test': t('换 df 检验零类', 'Probe the zero class'),
  };
  const q = r.quotient;
  const no = r.contradiction;
  const size = r.matrix.length;
  const plot = size === 2 && (r.rank === 1 || r.df.some(s => s !== '0'));
  const title = no ? t('无解', 'No solution') : r.solution === 'unique'
    ? t('唯一解', 'Unique solution') : t('无穷多解', 'Infinitely many solutions');
  const trend = r.ascent ? t('上升', 'Ascent') : r.directionalDerivative === '0'
    ? t('一阶变化为零', 'Zero derivative') : t('下降', 'Descent');
  const metric = r.positiveDefinite ? t('正定', 'Positive definite')
    : r.nondegenerate ? t('非退化，非正定', 'Nondegenerate, not positive definite') : t('退化', 'Degenerate');
  return <div className="rr-geometry rr-stack" data-testid="geometry-result" lang={locale}
    role="group" aria-label={t('梯度方程结果', 'Gradient equation result')}>
    {!r.admissible && <div className="rr-alert" role="alert" data-testid="geometry-inadmissible">
      {t('B 不满足所选条件。下方仅验算当前矩阵。', 'B fails the chosen condition. These results concern the entered matrix only.')}
    </div>}
    <div className="rg-overview" data-plot={plot}>
      <div className="rg-answer">
        <div className="rr-row rg-head">
          <strong data-testid="geometry-solution" data-solution={r.solution}>{title}</strong>
          <span>{metric}</span>
        </div>
        <div className="rg-formula" data-testid="geometry-vector">
          {no && <span>df = {tuple(r.df)}</span>}
          <span>{geometrySolutionText(r)}</span>
          {size === 2 && q.dimension === 1 && q.coordinates &&
            <span className="rg-line" data-testid="geometry-constraint">{solutionLine(q)}</span>}
        </div>
        <div className="rg-direction" data-testid="geometry-direction"
          data-sign={no ? 'blocked' : r.ascent ? 'up' : r.directionalDerivative === '0' ? 'zero' : 'down'}>
          {no ? <><b>df(k) = {no.value} ≠ 0</b><span>{t('B(w,k) 恒为 0', 'B(w,k) is always 0')}</span></>
            : <><b>df(w) = {r.directionalDerivative}</b><span>{trend}</span></>}
        </div>
        <div className="rg-facts rr-muted">
          <span>rank B = {r.rank}</span><span>dim K = {r.kernel.length}</span><span>det B = {r.determinant}</span>
        </div>
        {r.kernel.length > 0 && <div className="rg-quotient" data-testid="geometry-quotient">
          <b>V/K</b>
          {q.coordinates
            ? <span>{t('唯一解类', 'Unique class')} <span className="rg-number">[w] = {q.dimension ? tuple(q.coordinates) : '[0]'}</span></span>
            : <span>{t('df 在核上非零，不能下降到商空间。', 'df is nonzero on K and cannot descend.')}</span>}
        </div>}
        {size <= 3 && <Substitution r={r} locale={locale} />}
      </div>
      {plot && <SolutionPlane r={r} locale={locale} />}
    </div>
    <details className="rg-details" data-testid="geometry-details">
      <summary>{t('核与代入验算', 'Kernel and substitution')}</summary>
      <div className="rg-evidence">
        {size > 3 && <Substitution r={r} locale={locale} />}
        {r.kernel.length ? r.kernel.map((k, i) =>
          <span key={i}>k{i + 1} = {tuple(k)}, df(k{i + 1}) = {r.certificate.kernelEvaluations[i]}</span>)
          : <span>K = {'{0}'}</span>}
        {r.certificate.leadingMinors && <span>{t('顺序主子式', 'Leading minors')} {tuple(r.certificate.leadingMinors)}</span>}
        {q.dimension > 0 && r.kernel.length > 0 &&
          <span>{t('商投影', 'Quotient projection')} P = {q.projection.map(tuple).join(', ')}</span>}
        {r.ascentCounterexample && !r.ascentCounterexample.sameDf && <span>
          {t('同一 B，另取', 'Same B, change to')} d = {tuple(r.ascentCounterexample.df)},
          {' '}u = {tuple(r.ascentCounterexample.vector)}, d(u) = {r.ascentCounterexample.directionalDerivative}
        </span>}
      </div>
    </details>
    {next && <div className="rr-row rg-next">
      <label>{t('下一轮', 'Next trial')}
        <select className="rr-field" value={choice} data-testid="geometry-next" title={next.title}
          onChange={event => setChoice(event.target.value)}>
          {r.variants.map(v => <option key={v.key} value={v.key} title={v.title}>{labels[v.key] ?? v.title}</option>)}
        </select>
      </label>
      <button className="rr-button is-primary" type="button" data-testid="geometry-use"
        onClick={() => onUse(copyInput(next.input))}>{t('回填输入', 'Use input')}</button>
    </div>}
  </div>;
}

/** Render only the parent's submitted snapshot. Refill never submits a run. */
export function GeometryResult({ value, locale, onUse }: Props & { onUse: UseInput }) {
  const result = useMemo(() => {
    try { return analyzeGeometry(value, locale); }
    catch (error) { return error instanceof Error ? error.message : text(locale)('请核对输入。', 'Check the input.'); }
  }, [value, locale]);
  if (typeof result === 'string') {
    return <div className="rr-geometry rr-alert" role="alert" data-testid="geometry-error" lang={locale}>{result}</div>;
  }
  return <GeometryReadout key={JSON.stringify([result.matrix, result.df, result.condition])}
    r={result} locale={locale} onUse={onUse} />;
}
