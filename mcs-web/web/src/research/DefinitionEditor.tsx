import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  addDomainRangeStudy, addMetricDetails, compactnessCandidates, extendResearchNetwork,
  researchMatches, rewriteResearch, clauseRewrite, auditResearchCondition, type ClauseChange,
} from '../../../shared/research-network.mjs';
import type {
  CompactnessCandidate, ResearchConstant, ResearchDeclaration, ResearchGap, ResearchNetwork,
  ResearchOptions, ResearchPosition, ResearchResult, ResearchRewrite, ResearchScope, ResearchUse,
} from '../../../shared/research-network.mjs';
import type { BranchChange } from './branch';
import {TracePreview,revealDependency} from './DependencyTrace';
import {clauseText} from './dependency-report';
import './definition-editor.css';

interface Props {
  network: ResearchNetwork;
  declaration: ResearchDeclaration;
  locale: 'zh' | 'en'; initialNode?:string;
  onApply: (change: BranchChange, focus?: string) => void;
}
type DeclarationSource = Pick<ResearchDeclaration,'ref'|'title'|'context'>;
type Translate = (zh: string, en: string) => string;
type EditorProps = Props & { t: Translate };
type PanelProps = EditorProps & { visible: boolean };
type Mode = 'rewrite' | 'conditions' | 'step' | 'declaration' | 'use' | 'proof' | 'models';
type Operation = NonNullable<ResearchRewrite['action']> | 'conjoin' | 'premise';
const modes: Mode[] = ['rewrite', 'conditions', 'declaration', 'use', 'step', 'proof', 'models'];
const positionsOf = (net: ResearchNetwork, d: ResearchDeclaration) => net.positions.filter(p => p.revision === d.revision);
const toggle = (ids: string[], id: string) => ids.includes(id) ? ids.filter(s => s !== id) : [...ids, id];
const shortName = (d: DeclarationSource, t: Translate) => t(d.title, d.ref.id) + ' · ' + d.ref.anchor + ' @' + d.ref.version;
const isClosed = (d: ResearchDeclaration) => d.type === 'o' && !d.context.bound?.length;
const labelFor = (p: ResearchPosition, t: Translate) => {
  const side = p.path.split('.').at(-1);
  return side === 'left' ? t('左式','Left') : side === 'right' ? t('右式','Right') : side === 'body' ? t('主体','Body')
    : side === 'function' ? t('函数','Function') : side === 'argument' ? t('参数','Argument') : t('整式','Root');
};
function issue(gap: ResearchGap, t: Translate) {
  const en: Record<string, string> = {
    'type-mismatch':'The types do not agree.', type:'Check the type of this position.',
    'undeclared-type':'Add a type annotation or declare the missing symbol.',
    'free-variable':'Bind the variable or declare it in the signature.',
    'signature':'Check the symbol, type, and definition in this signature.',
    'capture':'Check the outer bindings. Allow a new variable explicitly or narrow the scope.',
    'stale-position':'This position has changed. Select it again.',
    'stale-network':'The network has changed. Preview this edit again.',
    'dependency-position':'A source or target moved. Check the current position.',
    'dependency-step':'Include both the inputs and the argument.',
    'dependency-cycle':'This step would depend on its own result.',
    'dependency-clause':'Check the predicate and the change you entered.',
    'dependency-version':'The dependency version changed. Preview the edit again.',
    'roundtrip':'The edited statement cannot be read back with its original type and bindings.',
    'stale-proof':'The registered premises or conclusion have changed version.',
    'ambiguous-position':'Multiple definitions match here. Record the exact use.',
    'whole-reference':'Whole-object reference. Individual proof steps remain unknown.',
    'missing-position':'The exact position is missing.', 'opaque-predicate':'Internal conditions are not recorded.',
    'mismatch':'The expressions, bindings or contexts do not match.',
    'duplicate':'This identifier is already in use.', 'scope':'Select at least one matching position.',
    'construction':'Recheck the construction inputs.', 'invalid-proof':'Check the proof ID and closed statements.',
    'stale-reference':'The version or formal hash is out of date.', 'syntax':'Check the expression syntax.',
    'drop':'Select a premise or a conjunct that can be removed.',
  };
  return t(gap.message, en[gap.code] ?? 'Check the formal input (' + gap.code + ').');
}

function Signature({ declaration:d, t }: EditorProps) {
  return <details className="rde-signature">
    <summary data-testid="definition-signature">{t('签名与版本','Signature and version')} · <code>{d.context.signature}</code></summary>
    <div className="rr-stack">
      <code>{d.ref.id} @{d.ref.version} · {d.ref.anchor} · {d.status}</code>
      <div>{t('基本类型','Types')}　<code>{d.context.bases.join(', ')}</code></div>
      {d.context.constants.map(c => <div key={c.name}><code>{c.name} : {c.type}</code>　{c.background}</div>)}
      {d.assumptions.map((a,i) => <code key={i}>{t('假设','Assumption')}　{a}</code>)}
      <span>{t('原声明','Original')}　<code>{d.originalSource}</code></span>
      <span>{t('对象摘要','Object hash')}　<code>{d.objectHash}</code></span>
      <span>{t('声明摘要','Declaration hash')}　<code>{d.ref.formalHash}</code></span>
      <span>{t('分支摘要','Revision')}　<code>{d.revision}</code></span>
    </div>
  </details>;
}

function ConstantFields({ items, set, t }: {
  items: ResearchConstant[]; set: (items: ResearchConstant[]) => void; t: Translate;
}) {
  const fields: [keyof ResearchConstant, string][] = [
    ['name',t('符号','Symbol')],['type',t('类型','Type')],['background',t('含义与背景','Meaning and context')],
  ];
  return <div className="rde-constants">
    {items.map((item,i) => <div key={i} className="rde-symbol">
      {fields.map(([k, label]) => <label key={k}>{label}
        <input className="rr-field" value={item[k]} data-testid={'definition-constant-'+k+'-'+i}
          onChange={e => set(items.map((c,j) => i === j ? {...c,[k]:e.target.value} : c))} />
      </label>)}
      <button type="button" className="rde-link" onClick={() => set(items.filter((_,j)=>j!==i))}
        aria-label={t('移除常元','Remove symbol')+' '+(i+1)}>{t('移除','Remove')}</button>
    </div>)}
    <button type="button" className="rde-link" data-testid="definition-add-constant"
      onClick={() => set([...items,{name:'',type:'o',background:''}])}>{t('＋ 声明新常元','+ Declare a symbol')}</button>
  </div>;
}

function Difference({ before, after, t }: {before:string; after:string; t:Translate}) {
  // Keep the surrounding statement visible, even on a one-character change.
  const a = Array.from(before), b = Array.from(after), length = Math.min(a.length,b.length);
  let start = 0, end = 0;
  while (start < length && a[start] === b[start]) start++;
  while (end < length - start && a[a.length-1-end] === b[b.length-1-end]) end++;
  return <div className="rde-diff">
    {[a,b].map((line,i) => <div key={i} className={i ? 'rde-new' : 'rde-old'}>
      <span>{i ? t('改后','After') : t('改前','Before')}</span>
      <code>{line.slice(0,start).join('')}<mark>{line.slice(start,line.length-end).join('')}</mark>{line.slice(line.length-end).join('')}</code>
    </div>)}
  </div>;
}

function ChangePreview({ result, t }: {result: ResearchResult; t: Translate}) {
  if (!result.ok) return <div className="rr-alert">{issue(result.issues[0],t)}</div>;
  if (!result.changes.length) return <div className="rr-muted">{t('表达式未改变','Expression unchanged')}</div>;
  const {changes, impact, outside} = result;
  const count = changes.reduce((n,c)=>n+c.positions.length,0);
  const kept = impact.proofs.filter(p=>p.state==='retained').length;
  const change = (c: ResearchResult['changes'][number]) => <div key={c.before.revision}>
    <div className="rde-caption">{shortName(c.before,t)}　{c.before.status} → {c.after.status}</div>
    {c.positions.map(p=>p.instance && <code key={p.id} data-testid="definition-instance">
      {p.path} · {t('代入','Apply to')} {p.instance.argument} · {p.type}
    </code>)}
    <Difference before={c.before.source} after={c.after.source} t={t}/>
  </div>;
  return <>
    {change(changes[0])}
    {changes.length > 1 && <details><summary>{t('其余声明','Other declarations')} · {changes.length-1}</summary>
      <div className="rde-scroll">{changes.slice(1).map(change)}</div>
    </details>}
    <TracePreview network={result.network} impact={impact}/>
    <details data-testid="definition-impact">
      <summary>{t('改写位置','Edits')} {count}　{t('需复核','Review')} {impact.review.length}　{t('保留证明','Proofs kept')} {kept}　{t('缺口','Gaps')} {impact.gaps.length}</summary>
      <div className="rde-scroll rde-audit">
        {impact.review.map(r=><div key={r.id+r.anchor}>{t('复核','Review')} · <code>{r.id}#{r.anchor}</code></div>)}
        {impact.proofs.map(p=><div key={p.id}>{p.state === 'retained' ? t('保留','Kept') : p.state === 'review' ? t('复核','Review') : t('未核实','Unverified')}
          {' · '}<code>{p.id}</code>　{p.premises.map(r=>r.id).join(' ∧ ')} → {p.conclusion.id}
          {!!p.versionMismatch.length && <span className="rr-warning"> · {t('登记版本已变','Version changed')} {p.versionMismatch.join(', ')}</span>}</div>)}
        {outside.map(p=><div key={p.id}>{t('范围外','Outside scope')} · <code>{p.ref.id} {p.path}</code></div>)}
        {impact.paths.filter(p=>p.outsideScope).map((p,i)=><div key={i}>{t('范围外路径','Outside path')} · {p.objects.join(' → ')}</div>)}
        {impact.gaps.map((g,i)=><div key={i}>{g.objectId} · {issue(g,t)}</div>)}
      </div>
    </details>
  </>;
}

function PositionList({ positions, selected, choose, t }: {
  positions: ResearchPosition[]; selected: ResearchPosition; choose:(p:ResearchPosition)=>void; t:Translate;
}) {
  const name = useId();
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>('[data-selected=true]');
    if (!box || !row) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
    }
  },[selected.id]);
  return <fieldset className="rde-tree">
    <legend>{t('表达式位置','Expression positions')} <span className="rr-muted">{positions.length}</span></legend>
    <div ref={list} className="rde-scroll" data-testid="definition-positions">
      {positions.map(p=><label className="rde-site" key={p.id} data-selected={p.id===selected.id}
        title={p.path+' · '+p.source} style={{paddingInlineStart:8+Math.min(5,p.path.split('.').length-1)*9}}>
        <input type="radio" name={name} checked={p.id===selected.id} onChange={()=>choose(p)}
          data-path={p.path} data-testid={'definition-position-'+(p.path.slice(2).replaceAll('.','-')||'root')}
          aria-label={labelFor(p,t)+' '+p.path+' '+p.source}/>
        <span>{labelFor(p,t)}</span><code>{p.source}</code>
      </label>)}
    </div>
  </fieldset>;
}

function LocalScope({matches, chosen, set, t}: {
  matches:ResearchPosition[]; chosen:string[]; set:(ids:string[])=>void; t:Translate;
}) {
  return <fieldset className="rde-local">
    <legend>{t('参与改写的位置','Included positions')} · {chosen.length}/{matches.length}</legend>
    <div className="rde-scroll">
      {matches.map(p=><label key={p.id} className="rde-check">
        <input type="checkbox" checked={chosen.includes(p.id)} data-testid="definition-local-position"
          onChange={()=>set(toggle(chosen,p.id))}/>
        <span>{p.ref.id} · {p.ref.anchor} @{p.ref.version}　<code>{p.path}</code>
          {p.instance && <> · {t('代入','Apply to')} <code>{p.instance.argument}</code> · {p.type}</>}</span>
      </label>)}
    </div>
  </fieldset>;
}

function RewritePanel({network, declaration:d, onApply, t, positions, selected, choose, visible}: PanelProps & {
  positions:ResearchPosition[]; selected:ResearchPosition; choose:(p:ResearchPosition)=>void;
}) {
  const [op,setOp] = useState<Operation>('replace');
  const [source,setSource] = useState(selected.source);
  const [scope,setScope] = useState<ResearchScope>('single');
  const matches = useMemo(()=>researchMatches(network,selected.id),[network,selected]);
  const [localIds,setLocal] = useState(()=>matches.filter(p=>p.revision===d.revision).map(p=>p.id));
  const [allowed,setAllowed] = useState<string[]>([]);
  const [constants,setConstants] = useState<ResearchConstant[]>([]);
  const candidates = useMemo(()=>compactnessCandidates(network,d.ref.id)
    .filter(c=>positions.some(p=>p.id===c.request.positionId)),[network,d,positions]);
  const [candidate,setCandidate] = useState<CompactnessCandidate>();
  const editing = op==='replace' || op==='conjoin' || op==='premise';
  const restore = op==='restore';
  const active = restore ? positions[0] : selected;

  function select(p:ResearchPosition, preset?:CompactnessCandidate) {
    choose(p);
    setOp('replace');
    setSource(preset?.request.replacement ?? p.source);
    setConstants(preset?.request.constants ?? []);
    setAllowed([]);
    setScope('single');
    setLocal(researchMatches(network,p.id).filter(q=>q.revision===d.revision).map(q=>q.id));
    setCandidate(preset);
  }
  function operation(next:Operation) {
    setOp(next);
    setSource(next==='replace' ? selected.source : '');
    setAllowed([]);
    setConstants([]);
    setCandidate(undefined);
    if (next==='restore') setScope('single');
  }
  const request = useMemo<ResearchRewrite>(() => {
    const replacement = op === 'conjoin' ? '('+active.source+') ∧ ('+source+')'
      : op === 'premise' ? '('+source+') -> ('+active.source+')' : source;
    return {networkRevision:network.revision,dependencyVersion:network.dependencies.index.version,positionId:active.id,scope, ...(scope==='local' ? {positionIds:localIds} : {}),
      ...(op==='conjoin' || op==='premise' || op==='replace'
        ? {action:'replace',replacement,constants,allowBindings:allowed} : {action:op})};
  },[network.revision,network.dependencies.index.version,active,op,scope,localIds,source,constants,allowed]);
  const result = useMemo(()=> editing && !source.trim() ? null : rewriteResearch(network,request),
    [network,request,editing,source]);
  if (!visible) return null;
  const applicable = !!result?.ok && !!result.changes.length;
  const quantify = selected.kind==='forall' || selected.kind==='exists';
  const symbols = d.context.constants.filter(c=>c.type===active.type && c.name!==active.source);
  const fields = <ConstantFields items={constants} set={items=>{setConstants(items);setCandidate(undefined);}} t={t}/>;
  const guidance = candidate?.kind === 'cover'
    ? 'The countable cover by singletons of discrete ℕ has no finite subcover.'
    : 'In ZFC, pick one covering set for each natural number. These sets form an at most countable subcover.';

  return <>
    {d.ref.id==='obj:tdg:compact' && !candidates.length && <div className="rr-muted">
      {t('当前表达式无法唯一对应原覆盖条件，请手工核对所选位置。','The original cover conditions cannot be matched here. Check the selected position manually.')}
    </div>}
    {candidates.length > 0 && <div className="rr-row rde-shortcuts">
      <span>{t('可数性改在哪里？','Which family becomes countable?')}</span>
      {candidates.map(c=><button className="rr-button" key={c.kind} type="button" data-testid={'definition-compact-'+c.kind}
        aria-pressed={candidate?.kind===c.kind}
        onClick={()=>select(positions.find(p=>p.id===c.request.positionId)!,c)}>
        {c.kind==='cover'?t('限制原开覆盖','Restrict open covers'):t('放宽子覆盖','Relax subcovers')}</button>)}
    </div>}
    <div className="rde-split">
      <PositionList positions={positions} selected={active} choose={select} t={t}/>
      <div className="rr-stack rde-edit">
        <div className="rde-selection">
          <div className="rr-row"><code data-testid="definition-path">{active.path}</code>
            <span className="rr-muted">{t('类型','Type')}　<code>{active.type}</code></span>
          </div>
          <code data-testid="definition-selected-source">{active.source}</code>
          {active.bindings.length > 0 && <details>
            <summary>{t('绑定','Bindings')} · {active.bindings.map(b=>b.name+':'+b.type).join('  ')}</summary>
            {editing && <span className="rr-muted">{t('勾选以允许新增对该变量的引用。','Check to allow a new reference to a variable.')}</span>}
            {active.bindings.map(b=><label className="rde-check" key={b.path}>
              {editing && <input type="checkbox" checked={allowed.includes(b.name)} data-testid="definition-allow-binding"
                onChange={()=>setAllowed(toggle(allowed,b.name))}/>}
              <code>{b.name} : {b.type} · {b.kind} · {b.path}</code>
            </label>)}
          </details>}
        </div>
        <div className="rde-pair">
          <label>{t('操作','Operation')}
            <select className="rr-field" data-testid="definition-action" value={op} onChange={e=>operation(e.target.value as Operation)}>
              <option value="replace">{t('替换表达式','Replace expression')}</option>
              {selected.canDrop && <option value="drop">{t('删除此条件','Remove condition')}</option>}
              {selected.formula && <option value="conjoin">{t('添加合取项 ∧','Add conjunct ∧')}</option>}
              {selected.formula && <option value="premise">{t('添加前提 →','Add premise →')}</option>}
              {quantify && <option value={selected.kind==='exists'?'forall':'exists'}>
                {selected.kind==='exists'?t('改为全称 ∀','Change to ∀'):t('改为存在 ∃','Change to ∃')}</option>}
              <option value="restore">{t('恢复整条声明','Restore declaration')}</option>
            </select>
          </label>
          {!restore && <label>{t('范围','Scope')}
            <select className="rr-field" data-testid="definition-scope" value={scope} onChange={e=>setScope(e.target.value as ResearchScope)}>
              <option value="single">{t('仅此处','This position')}</option>
              <option value="local">{t('指定局部','Select positions')}</option>
              <option value="network">{t('全网匹配','All matches')} · {matches.length}</option>
            </select>
          </label>}
        </div>
        {scope==='local' && <LocalScope matches={matches} chosen={localIds} set={setLocal} t={t}/>}
        {editing && <div>
          <label>{op==='replace' ? t('替换为','Replace with') : op==='conjoin' ? t('新合取项','New conjunct') : t('新前提','New premise')}
            <textarea className="rr-field" spellCheck={false} rows={3} data-testid="definition-input"
              value={source} onChange={e=>{setSource(e.target.value);setCandidate(undefined);}}/>
          </label>
          {symbols.length>0 && <div className="rr-row rde-symbols">
            <span className="rr-muted">{t('同类型','Same type')}</span>
            {symbols.map(c=><button key={c.name} type="button" className="rde-link" title={c.background}
              onClick={()=>{setSource(c.name);setCandidate(undefined);}}>{c.name}</button>)}
          </div>}
          {candidate ? <details><summary>{t('新增常元','New symbol')} · {constants[0].name} : {constants[0].type}</summary>
            {fields}
          </details> : fields}
        </div>}
        {candidate && result?.ok && <div className="rde-note" data-testid="definition-discrete-n">
          <strong>{t('离散 ℕ 的手工比较','Discrete ℕ, hand argument')} · {candidate.discreteN.holds?t('成立','Holds'):t('不成立','Fails')}</strong>
          <div>{t(candidate.discreteN.argument,guidance)}</div>
        </div>}
        <div className="rde-preview rr-stack" data-testid="definition-preview">
          <div className="rr-row rde-confirm">
            <strong>{t('改写预览','Rewrite preview')}</strong>
            <button className="rr-button is-primary" type="button" data-testid="definition-apply" disabled={!applicable}
              onClick={()=>{if (applicable) onApply({type:'rewrite',request},result.changes[0].after.ref.id);}}>
              {restore?t('确认恢复','Confirm restore'):t('确认改写','Apply rewrite')}</button>
          </div>
          <div className="rr-stack" aria-live="polite">
            {result ? <ChangePreview result={result} t={t}/> : <span className="rr-muted">{t('请填写表达式','Enter an expression')}</span>}
          </div>
        </div>
      </div>
    </div>
  </>;
}

function ConfirmExtension({ network, onApply, t, change, focus, children }: Pick<EditorProps,'network'|'onApply'|'t'> & {
  change?:BranchChange; focus?:string; children: ReactNode;
}) {
  const preview = useMemo(() => {
    if (!change) return null;
    try {
      const next = change.type === 'metric' ? addMetricDetails(network) : change.type === 'domainRange'
        ? addDomainRangeStudy(network) : change.type === 'extend' ? extendResearchNetwork(network,change.options) : network;
      const existing = new Set(network.gaps.map(g=>JSON.stringify(g)));
      const problem = next.gaps.find(g=>!existing.has(JSON.stringify(g)) &&
        !['opaque-predicate','whole-reference','missing-position'].includes(g.code));
      const added = next.declarations.filter(d=>!network.declarations.some(old=>old.revision===d.revision));
      return {problem, added, links:next.edges.filter(e=>e.precision==='manual').length -
        network.edges.filter(e=>e.precision==='manual').length, unchanged:network.revision===next.revision};
    } catch (error) {
      const e = error as {code?:string;message?:string};
      return {problem:{code:e.code??'invalid',message:e.message??String(error),objectId:''},added:[],links:0,unchanged:false};
    }
  },[network,change]);
  const ready = change && preview && !preview.problem && !preview.unchanged;
  return <div className="rde-preview rr-stack" data-testid="definition-preview">
    <div className="rr-row rde-confirm">
      <strong>{t('补充预览','Preview addition')}</strong>
      <button type="button" data-testid="definition-apply" className="rr-button is-primary" disabled={!ready}
        onClick={()=>{if (change && ready) onApply(change,focus);}}>{t('确认补充','Apply addition')}</button>
    </div>
    <div className="rr-stack" aria-live="polite">
      {!preview ? <span className="rr-muted">{t('补全所需内容后可预览。','Complete the required fields to preview.')}</span>
        : preview.problem ? <div className="rr-alert">{issue(preview.problem,t)}</div>
        : preview.unchanged ? <span className="rr-muted">{t('当前分支已包含此补充。','Already in this branch.')}</span>
        : <>
          {children}
          {preview.added.map(d=><div key={d.revision} className="rde-added">
            <div className="rde-caption">{shortName(d,t)}　{d.status}</div><code>{d.source}</code>
          </div>)}
          {preview.links>0 && <span>{t('人工使用记录','Manual use records')} · {preview.links}</span>}
        </>}
    </div>
  </div>;
}

function NewDeclaration(props:Omit<PanelProps,'declaration'> & {declaration:DeclarationSource}) {
  const {declaration:d, t} = props;
  const module = d.ref.anchor==='$';
  const [id,setId] = useState('');
  const [title,setTitle] = useState('');
  const [version,setVersion] = useState('1');
  const [anchor,setAnchor] = useState('definition');
  const [kind,setKind] = useState<'term'|'formula'>('formula');
  const [type,setType] = useState('');
  const [source,setSource] = useState('');
  const [signature,setSignature] = useState(d.context.signature);
  const [bases,setBases] = useState(d.context.bases.join(', '));
  const [inherit,setInherit] = useState(true);
  const [constants,setConstants] = useState<ResearchConstant[]>([]);
  const [reference,setReference] = useState(module);
  if (!props.visible) return null;
  const context = {signature:signature.trim(),bases:bases.split(/[,，\s]+/).filter(Boolean),
    constants:[...(inherit ? d.context.constants : []), ...constants]};
  const valid = id.trim() && title.trim() && version.trim() && anchor.trim() && signature.trim() &&
    source.trim() && (kind==='formula' || type.trim());
  const options:ResearchOptions = {additions:[{id:id.trim(),title:title.trim(),anchor:anchor.trim(),version:version.trim(),
    context,kind,source:source.trim(),type:kind==='formula'?'o':type.trim(),references:reference?[d.ref]:[]}]};
  return <>
    <div className="rde-pair">
      <label>{t('对象 ID','Object ID')}<input className="rr-field" value={id} placeholder="local:…" data-testid="definition-new-id" onChange={e=>setId(e.target.value)}/></label>
      <label>{t('数学名称','Name')}<input className="rr-field" value={title} data-testid="definition-new-title" onChange={e=>setTitle(e.target.value)}/></label>
      <label>{t('声明锚点','Anchor')}<input className="rr-field" value={anchor} data-testid="definition-new-anchor" onChange={e=>setAnchor(e.target.value)}/></label>
      <label>{t('版本','Version')}<input className="rr-field" value={version} data-testid="definition-new-version" onChange={e=>setVersion(e.target.value)}/></label>
      <label>{t('声明种类','Kind')}<select className="rr-field" data-testid="definition-new-kind" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>
        <option value="formula">{t('命题','Formula')}</option><option value="term">{t('项','Term')}</option></select></label>
      <label>{t('类型','Type')}<input className="rr-field" disabled={kind==='formula'} value={kind==='formula'?'o':type}
        data-testid="definition-new-type" onChange={e=>setType(e.target.value)}/></label>
    </div>
    <label>{t('形式表达式','Formal expression')}<textarea rows={3} className="rr-field" value={source} spellCheck={false}
      data-testid="definition-new-source" onChange={e=>setSource(e.target.value)}/></label>
    <details>
      <summary>{t('签名与基本类型','Signature and types')} · {signature}</summary>
      <div className="rde-pair">
        <label>{t('签名','Signature')}<input className="rr-field" value={signature} data-testid="definition-new-signature" onChange={e=>setSignature(e.target.value)}/></label>
        <label>{t('基本类型，逗号分隔','Base types, comma separated')}<input className="rr-field" value={bases} data-testid="definition-new-bases" onChange={e=>setBases(e.target.value)}/></label>
      </div>
      <label className="rde-check"><input type="checkbox" checked={inherit} onChange={e=>setInherit(e.target.checked)}/>
        {module?t('沿用模块常元','Use module constants'):t('沿用当前声明的常元','Use current constants')} · {d.context.constants.length}</label>
      {inherit && d.context.constants.map(c=><div key={c.name}><code>{c.name} : {c.type}</code>　{c.background}</div>)}
    </details>
    <ConstantFields items={constants} set={setConstants} t={t}/>
    <label className="rde-check"><input type="checkbox" checked={reference} data-testid="definition-new-reference"
      onChange={e=>setReference(e.target.checked)}/>
      {module?t('引用整个模块','Reference the whole module'):t('引用当前声明','Reference this declaration')} · {shortName(d,t)}</label>
    {module && <details className="rde-signature">
      <summary data-testid="definition-module-pin">{t('模块原版本','Module version')} · <code>{d.ref.id}@{d.ref.version}#$</code></summary>
      <code>{d.ref.formalHash}</code>
    </details>}
    <ConfirmExtension {...props} change={valid ? {type:'extend',options} : undefined} focus={id.trim()}>
      <span className="rr-muted">{t('私有声明，未登记证明。','Private declaration, no proof registered.')}</span>
    </ConfirmExtension>
  </>;
}

function SitePicker({network, position, set, label, test, t}: {
  network:ResearchNetwork; position:ResearchPosition; set:(p:ResearchPosition)=>void; label:string; test:string; t:Translate;
}) {
  const d = network.declarations.find(d=>d.revision===position.revision)!;
  const list = positionsOf(network,d);
  return <fieldset className="rr-stack">
    <legend>{label}</legend>
    <label>{t('声明','Declaration')}
      <select className="rr-field" data-testid={'definition-'+test+'-declaration'} value={d.revision}
        onChange={e=>set(network.positions.find(p=>p.revision===e.target.value && p.path==='$')!)}>
        {network.declarations.map(item=><option key={item.revision} value={item.revision}>{shortName(item,t)}</option>)}
      </select>
    </label>
    <label>{t('位置','Position')}
      <select className="rr-field" data-testid={'definition-'+test+'-position'} value={position.id}
        onChange={e=>set(list.find(p=>p.id===e.target.value)!)}>
        {list.map(p=><option key={p.id} value={p.id}>{p.path} · {p.source}</option>)}
      </select>
    </label>
    <div className="rde-selection">
      <code>{position.source} : {position.type}</code>
      <span className="rr-muted">{position.signature}　{position.bindings.map(b=>b.name+':'+b.type).join(' ')}</span>
    </div>
  </fieldset>;
}

function RecordUse(props:PanelProps & { selected:ResearchPosition }) {
  const {network, selected, t} = props;
  const [from,setFrom] = useState(selected);
  const [at,setAt] = useState(()=>{
    const consumer = network.edges.find(e=>e.kind==='reference' && e.from.id===selected.ref.id);
    return network.positions.find(p=>p.ref.id===consumer?.to.id) ??
      network.positions.find(p=>p.ref.id!==selected.ref.id) ?? selected;
  });
  const [kind,setKind] = useState<ResearchUse['kind']>('expression');
  const [note,setNote] = useState('');
  const [complete,setComplete] = useState(false);
  if (!props.visible) return null;
  const valid = note.trim() && from.id!==at.id;
  const options:ResearchOptions = {uses:[{definitionId:from.id,positionId:at.id,kind,note:note.trim(),complete}]};
  return <>
    <div className="rde-pair">
      <SitePicker network={network} label={t('使用的条件','Source condition')} position={from} set={p=>{setFrom(p);setComplete(false);}} test="from" t={t}/>
      <SitePicker network={network} label={t('使用处','Use site')} position={at} set={p=>{setAt(p);setComplete(false);}} test="at" t={t}/>
    </div>
    <label>{t('对应方式','Use type')}
      <select className="rr-field" value={kind} data-testid="definition-use-kind"
        onChange={e=>{setKind(e.target.value as ResearchUse['kind']);setComplete(false);}}>
        <option value="expression">{t('同一表达式 · 可参与改写','Exact expression · eligible for rewrite')}</option>
        <option value="proof">{t('证明中使用 · 仅复核','Proof dependency · review only')}</option>
        <option value="detail">{t('内部条件拆解 · 仅复核','Condition detail · review only')}</option>
      </select>
    </label>
    <label>{t('使用步骤与依据','Step and justification')}<textarea className="rr-field" value={note} rows={3}
      data-testid="definition-use-note" onChange={e=>setNote(e.target.value)}/></label>
    <label className="rde-check"><input type="checkbox" checked={complete} data-testid="definition-use-complete"
      onChange={e=>setComplete(e.target.checked)}/>{t('已核对这条引用的所有使用位置','All uses of this reference have been reviewed')}</label>
    <ConfirmExtension {...props} change={valid?{type:'extend',options}:undefined} focus={at.ref.id}>
      <code>{from.ref.id} {from.path} → {at.ref.id} {at.path}</code>
    </ConfirmExtension>
  </>;
}

function ProofPanel(props:PanelProps & { statements:ResearchDeclaration[] }) {
  const {network, declaration:d, statements, t} = props;
  const [goal,setGoal] = useState(isClosed(d) ? d : statements[0]);
  const [id,setId] = useState('');
  const [filter,setFilter] = useState('');
  const [premises,setPremises] = useState<string[]>([]);
  const [citations,setCitations] = useState<string[]>([]);
  const [evidence,setEvidence] = useState('NOT-CLAIMED');
  const [note,setNote] = useState('');
  if (!props.visible) return null;
  const available = statements.filter(item=>item.revision!==goal.revision);
  const inputs = available.filter(item=>premises.includes(item.revision));
  const results = available.filter(item=>[item.ref.id,item.title,item.source].join(' ').toLowerCase().includes(filter.toLowerCase().trim()));
  const proof = {id:id.trim(),conclusion:goal.ref,premises:inputs.map(item=>item.ref),usesProofs:citations,evidence,note:note.trim(),
    revisions:{premises:inputs.map(item=>item.revision),conclusion:goal.revision}};
  const valid = id.trim() && note.trim() && inputs.length>0;
  return <>
    <div className="rde-pair">
      <label>{t('证明 ID','Proof ID')}<input className="rr-field" value={id} placeholder="local:proof:…" data-testid="definition-proof-id"
        onChange={e=>setId(e.target.value)}/></label>
      <label>{t('结论','Conclusion')}<select className="rr-field" value={goal.revision} data-testid="definition-proof-conclusion"
        onChange={e=>{setGoal(statements.find(item=>item.revision===e.target.value)!);setPremises([]);setCitations([]);}}>
        {statements.map(item=><option key={item.revision} value={item.revision}>{shortName(item,t)}</option>)}
      </select></label>
    </div>
    <code className="rde-selection">{goal.source}</code>
    <fieldset className="rr-stack">
      <legend>{t('联合前提','Joint premises')} · AND　{inputs.length}</legend>
      <input type="search" className="rr-field" data-testid="definition-proof-filter" aria-label={t('检索前提','Find a premise')}
        placeholder={t('按名称、ID 或表达式检索','Search by name, ID or formula')} value={filter} onChange={e=>setFilter(e.target.value)}/>
      <div className="rde-scroll">
        {results.map(item=><label key={item.revision} className="rde-check rde-premise">
          <input type="checkbox" data-testid="definition-proof-premise" data-object={item.ref.id} checked={premises.includes(item.revision)}
            onChange={()=>setPremises(toggle(premises,item.revision))}/>
          <span>{shortName(item,t)}<code>{item.source}</code></span>
        </label>)}
        {!results.length && <span className="rr-muted">{t('无匹配的闭命题','No matching closed statements')}</span>}
      </div>
      {inputs.length>0 && <div className="rr-row rde-picked">
        {inputs.map(item=><button key={item.revision} className="rr-button" type="button"
          aria-label={t('移除前提','Remove premise')+' '+shortName(item,t)}
          onClick={()=>setPremises(toggle(premises,item.revision))}>{shortName(item,t)} ×</button>)}
      </div>}
    </fieldset>
    {!!network.proofs.length && <details>
      <summary>{t('直接引用某份证明','Cite a specific proof')} · {citations.length}</summary>
      <div className="rde-scroll">
        {network.proofs.map(p=><label key={p.id} className="rde-check">
          <input type="checkbox" data-testid="definition-proof-citation" checked={citations.includes(p.id)}
            onChange={()=>setCitations(toggle(citations,p.id))}/>
          <code>{p.id} → {p.conclusion.id}#{p.conclusion.anchor}　{p.evidence}</code>
        </label>)}
      </div>
    </details>}
    <label>{t('证据等级','Evidence')}<select className="rr-field" value={evidence} data-testid="definition-proof-evidence" onChange={e=>setEvidence(e.target.value)}>
      <option value="NOT-CLAIMED">{t('待证','Pending')}</option>
      <option value="PROOF">{t('已有证明 · 人工登记','Existing proof · manually recorded')}</option>
      <option value="REF">{t('文献引用','Reference')}</option>
      <option value="FINITE">{t('有限检验','Finite check')}</option>
    </select></label>
    <label>{t('证明依据与条件','Reasoning and conditions')}<textarea className="rr-field" rows={3} data-testid="definition-proof-note"
      value={note} onChange={e=>setNote(e.target.value)}/></label>
    <ConfirmExtension {...props} change={valid?{type:'extend',options:{proofs:[proof]}}:undefined} focus={goal.ref.id}>
      <code>{inputs.map(item=>item.ref.id+'#'+item.ref.anchor).join(' ∧ ')} → {goal.ref.id}#{goal.ref.anchor}</code>
      <details data-testid="definition-proof-pins">
        <summary>{t('固定前提与结论版本','Pinned premises and conclusion')}</summary>
        {[...inputs,goal].map(item=><div key={item.revision}>{shortName(item,t)} · <code>{item.revision}</code></div>)}
      </details>
      <span className="rr-muted">{t('仅登记这条证明路径，未执行机验。','Records this proof route without machine verification.')}</span>
    </ConfirmExtension>
  </>;
}

function Models(props:PanelProps) {
  const {network,declaration:d,t} = props;
  const available = network.declarations.some(item=>item.ref.id==='obj:tdg:metric') &&
    network.declarations.some(item=>item.ref.id==='obj:tdg:gradient');
  const [model,setModel] = useState<'domainRange'|'metric'>(available && ['obj:tdg:metric','obj:tdg:gradient'].includes(d.ref.id)?'metric':'domainRange');
  if (!props.visible) return null;
  const parts = model==='metric';
  return <>
    <label>{t('本地补充','Local study')}
      <select className="rr-field" data-testid="definition-model" value={model} onChange={e=>setModel(e.target.value as typeof model)}>
        <option value="domainRange">{t('同一度量条件用于定义域和值域','Metric condition on domain and codomain')}</option>
        {available && <option value="metric">{t('拆开 PositiveMetric 与梯度使用处','Expand PositiveMetric and its uses in the gradient')}</option>}
      </select>
    </label>
    <ConfirmExtension {...props} change={{type:model}} focus={parts?'local:metric:parts':'local:map:claim'}>
      {parts?<div>
        {t('按度量背景拆成光滑性、对称性、双线性与正定性。单点梯度的使用处为人工标注，等价性待核对。',
          'Separate smoothness, symmetry, bilinearity and positive definiteness. The gradient uses are manual annotations. Equivalence remains open.')}
      </div>:<div>
        {t('用私有谓词 Metric 和 WeakMetric 区分两端的条件。保留公共库的 PositiveMetric 原义。',
          'Use private predicates Metric and WeakMetric for the two spaces. The public PositiveMetric remains unchanged.')}
      </div>}
    </ConfirmExtension>
  </>;
}

function RecordStep(props:EditorProps) {
  const {network:n,declaration:d,t}=props;
  const {index,current}=n.dependencies;
  const items=index.nodes.filter(r=>current[r.id].id);
  const goals=items.filter(r=>r.objectId===d.ref.id);
  const [target,setTarget]=useState(goals.find(r=>r.kind==='conclusion')?.id??goals[0]?.id);
  const [inputs,select]=useState<string[]>([]);
  const [query,search]=useState('');
  const [text,write]=useState('');
  if(!target)return <span className="rr-muted">{t('当前声明缺少可定位的条目，请先登记使用位置。','Locate the expression use site first.')}</span>;
  const pin=(id:string)=>({id,positionId:current[id].id!});
  const step={inputs:inputs.map(pin),target:pin(target),text:text.trim()};
  const change:BranchChange|undefined=inputs.length&&step.text?{type:'extend',options:{steps:[step]}}:undefined;
  const candidates=items.filter(r=>r.id!==target&&[index.pins[r.objectId].title,r.id,r.objectId,clauseText(n,r)]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <p className="rr-muted">{t('把这一步登记在当前对象中。勾选实际用到的条件、先前步骤或结论。可以在下一步继续引用它。',
      'Record a step in this object. Select all the conditions, earlier steps or results actually used. You can cite this step later.')}</p>
    <div className="rde-pair">
      <fieldset className="rr-stack">
        <legend>{t('共同输入','Joint inputs')} · {inputs.length}</legend>
        <input className="rr-field" aria-label={t('筛选步骤输入','Find inputs')} type="search" value={query}
          data-testid="step-query" placeholder={t('对象、条件或步骤','Object, condition or step')} onChange={e=>search(e.target.value)}/>
        <div className="rde-scroll rde-audit">{candidates.map(r=><label key={r.id} className="rde-check">
          <input type="checkbox" data-step-input={r.id} checked={inputs.includes(r.id)}
            onChange={()=>select(toggle(inputs,r.id))}/>
          <span><small>{index.pins[r.objectId].title} · {r.id}</small><br/>{clauseText(n,r)}</span>
        </label>)}</div>
        {!candidates.length&&<span className="rr-muted">{t('没有相符的输入。','No matching inputs.')}</span>}
      </fieldset>
      <div className="rr-stack">
        <label>{t('用在这里','Used here')} · {d.title}
          <select className="rr-field" value={target} data-testid="step-target"
            onChange={e=>{setTarget(e.target.value);select(inputs.filter(id=>id!==e.target.value));}}>
            {goals.map(r=><option key={r.id} value={r.id}>{current[r.id].path} · {clauseText(n,r)}</option>)}
          </select>
        </label>
        <div className="rde-selection">{clauseText(n,goals.find(r=>r.id===target)!)}</div>
        <label>{t('如何使用这些输入','How these inputs are used')}
          <textarea className="rr-field" data-testid="step-text" value={text} rows={4} maxLength={3000}
            onChange={e=>write(e.target.value)} placeholder={t('写出代入、推理和需要保留的假设。','Describe the substitution, reasoning and assumptions.')}/>
        </label>
        <div className="rr-row">{inputs.map(id=><button key={id} className="rr-button" onClick={()=>select(toggle(inputs,id))}>{id} ×</button>)}</div>
      </div>
    </div>
    <ConfirmExtension {...props} change={change} focus={d.ref.id}>
      <span>{t('仅登记这条复核路径，同时固定输入和使用处版本。这里不会授予全网替换权或认证数学结论。',
        'Records a review path with pinned inputs and use site. It does not grant substitution rights or certify a result.')}</span>
    </ConfirmExtension>
  </>;
}

function Conditions({network:n,declaration:d,initialNode,onApply,t,jump}: EditorProps & {jump:(p:ResearchPosition)=>void}) {
  const {index,current,variants}=n.dependencies;
  const items=index.nodes.filter(r=>r.objectId===d.ref.id&&r.kind==='condition');
  const [selected,select]=useState(initialNode??items[0]?.id);
  const [action,change]=useState<ClauseChange['action']>(()=>n.dependencies.variants[selected]?'reset':'remove');
  const needsText=action==='add'||action==='replace';
  const [value,setValue]=useState('');
  const node=items.find(x=>x.id===selected)??items[0];
  const p=n.positions.find(p=>p.id===current[node?.id]?.id);
  const editable=p?.formula&&['constant','application'].includes(p.kind)&&node?.origin!=='expression';
  const request=useMemo(()=>{
    if(!editable||!node||(needsText&&!value.trim()))return;
    try{return clauseRewrite(n,{id:node.id,action,value:needsText?value.trim():''});}
    catch{return;}
  },[editable,n,node,action,value,needsText]);
  const trial=useMemo(()=>request?rewriteResearch(n,request):undefined,[n,request]);
  const preview=useMemo(()=>!trial&&node?auditResearchCondition(n,node.id):undefined,[trial,n,node]);
  if(!node)return null;
  return <div className="rde-split" data-testid="condition-editor">
    <div className="rr-stack">
      <div className="rr-row rr-apart"><strong>{t('逐条考察','Inspect a condition')}</strong>
        <small>{t('条件','Conditions')} · {items.length}</small></div>
      <div className="rd-clauses">{items.map((r,i)=>
        <button className="rd-clause" key={r.id} data-clause={r.id} aria-current={node===r}
          ref={node===r?revealDependency:undefined}
          onClick={()=>{select(r.id);setValue('');change(variants[r.id]?'reset':'remove');}}>
          <small>{String(i+1).padStart(2,'0')}　{current[r.id].path??'∅'} {variants[r.id]&&t(' · 已修改',' · Changed')}</small>
          <span>{clauseText(n,r)}</span>
        </button>)}</div>
      <span className="rr-muted">{t('依赖取自指定版本。改写后，旧论证只供逐步检查。','Uses are versioned. After edits, review the original argument step by step.')}</span>
    </div>
    <div className="rr-stack">
      <div className="rde-selection">
        <div className="rr-row rr-apart"><code>{p?.path??node.path}　{p?.source}</code>
          {p&&<button className="rde-link" onClick={()=>jump(p)} data-testid="condition-position">{t('转到表达式','Go to expression')} →</button>}
        </div>
        <strong>{clauseText(n,node)}</strong>
      </div>
      {editable?<div className="rr-stack">
        <div className="rd-condition-verb">
          {(['remove','replace','add','reset'] as const).filter(k=>k!=='reset'||variants[node.id]).map(k=><button className="rr-button" key={k}
            data-testid={'condition-'+k} aria-pressed={k===action} onClick={()=>change(k)}>
            {{remove:t('撤去条件','Remove'),replace:t('改写条件','Replace'),add:t('追加要求','Add a requirement'),reset:t('只恢复此项','Restore this one')}[k]}
          </button>)}
        </div>
        {needsText&&<label>{action==='add'?t('补充要求','Additional requirement'):t('用什么条件替换','New condition')}
          <textarea className="rr-field" data-testid="condition-value" maxLength={600} value={value} onChange={e=>setValue(e.target.value)}/>
        </label>}
        <small>{t('本分支使用同类型的私有谓词记录条件假设，保留原参数。新假设与原式的关系尚未证明。',
          'A private predicate records the hypothesis with the same type and arguments. Its relation to the original has not been proved.')}</small>
        {request?.constants?.[0]&&<details><summary>{t('核对新谓词的含义','Inspect the new predicate')}</summary>
          <div>{request.constants[0].background}</div></details>}
        {!request&&(!needsText||value.trim())&&<div className="rr-warning">
          {t('此处的原谓词已经变化，请在表达式中核对或恢复。','This predicate changed. Review or restore it in the expression editor.')}
        </div>}
        {trial&&<ChangePreview result={trial} t={t}/>}
        <button className="rr-button is-primary" data-testid="condition-apply" disabled={!trial?.ok||!trial.changes.length}
          onClick={()=>{if(request&&trial?.changes.length)onApply({type:'rewrite',request},d.ref.id);}}>
          {t('在分支上采用','Apply on branch')}</button>
      </div>:<div className="rr-muted">{p?t('这个条件涉及原式的结构。可在表达式中改写量词、参数、等式或可删除的前提。',
        'Use the expression editor for binders, arguments, equalities or removable premises.'):t('原位置已撤去，保留它的历史依赖供核查。','The original position was removed. Its recorded dependencies remain available.')}</div>}
      {preview&&<><small>{t('若单独改变这项条件','If just this condition changed')}</small><TracePreview network={n} impact={preview}/></>}
    </div>
  </div>;
}

function Editor(props:EditorProps & {positions:ResearchPosition[]}) {
  const {network, declaration:d, t, positions} = props;
  const items=network.dependencies.index.nodes.filter(n=>n.objectId===d.ref.id&&n.kind==='condition');
  const [mode,setMode] = useState<Mode>(props.initialNode&&items.length?'conditions':'rewrite');
  const [jumped,reset]=useState(0);
  const [selected,choose] = useState(()=>positions.find(p=>d.ref.id==='local:map:claim' && p.path==='$.right.function') ?? positions[0]);
  const labels:Record<Mode,string> = {
    rewrite:t('表达式改写','Rewrite'),conditions:t('逐条改条件','Conditions')+' '+items.length,declaration:t('本地声明','Declaration'),use:t('使用位置','Use site'),
    step:t('登记步骤','Add step'),proof:t('联合证明','Proof'),models:t('条件补全','Study models'),
  };
  const statements = network.declarations.filter(isClosed);
  return <section className="rde rr-stack" data-testid="definition-editor" lang={props.locale}
    aria-label={t('声明与表达式编辑器','Declaration and expression editor')}>
    <div className="rde-nav" role="group" aria-label={t('编辑方式','Editor mode')}>
      {modes.filter(m=>m!=='conditions'||items.length).map(m=><button key={m} type="button" className="rr-button" aria-pressed={mode===m}
        data-testid={'definition-mode-'+m} onClick={()=>setMode(m)}>{labels[m]}</button>)}
    </div>
    <Signature {...props}/>
    <div hidden={mode!=='rewrite'}>
      <div className="rr-stack"><RewritePanel key={jumped} {...props} selected={selected} choose={choose} visible={mode==='rewrite'}/></div>
    </div>
    {mode==='conditions'&&<Conditions {...props} jump={p=>{choose(p);reset(x=>x+1);setMode('rewrite');}}/>}
    {mode==='step'&&<RecordStep {...props}/>}
    <NewDeclaration {...props} visible={mode==='declaration'}/>
    <RecordUse {...props} key={selected.id} selected={selected} visible={mode==='use'}/>
    {statements.length>1 ? <ProofPanel {...props} statements={statements} visible={mode==='proof'}/> :
      mode==='proof' && <div className="rr-muted">{t('请先补充前提与结论的闭命题。','Add closed statements for the premises and conclusion first.')}</div>}
    <Models {...props} visible={mode==='models'}/>
  </section>;
}

export function DefinitionEditor(props:Props) {
  const {network, declaration, locale} = props;
  const t:Translate = (zh,en)=>locale==='zh'?zh:en;
  const positions = useMemo(()=>positionsOf(network,declaration),[network,declaration]);
  if (!positions.length) return <div className="rr-alert" role="alert">{t('当前声明已变动，请重新选择。','The declaration changed. Select it again.')}</div>;
  return <Editor key={network.revision+declaration.revision} {...props} positions={positions} t={t}/>;
}


/** A module is a reference source, not a fabricated mathematical declaration. */
export function AddToModule({network,objectId,locale,onApply}:Omit<Props,'declaration'> & {objectId:string}) {
  const t:Translate = (zh,en)=>locale==='zh'?zh:en;
  const o = network.library.objects.find(item=>item.id===objectId);
  if (!o?.formalHash || !o.version || !['unit','topic','subdiscipline'].includes(o.scale)) {
    return <div role="alert" className="rr-alert">{t('模块版本不可用，请重新选择。','Module version unavailable. Select a module again.')}</div>;
  }
  const source = {title:o.title, context:o.normalizedContext,
    ref:{id:o.id,version:o.version,anchor:'$',formalHash:o.formalHash}};
  return <section className="rde rr-stack" lang={locale} data-testid="definition-add-to-module"
    aria-label={t('为模块补充本地声明','Add a local declaration for a module')}>
    <div className="rde-selection">
      <strong>{t(o.title,o.id)}</strong>
      <span className="rr-muted">{t('本地声明可关联此模块，模块成员保持不变。','Link a local declaration without changing module membership.')}</span>
    </div>
    <NewDeclaration key={network.revision+o.id} declaration={source} network={network} onApply={onApply}
      t={t} locale={locale} visible/>
  </section>;
}
