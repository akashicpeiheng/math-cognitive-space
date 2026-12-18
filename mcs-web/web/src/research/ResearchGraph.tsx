import {useId,useMemo,useState} from 'react';
import { analyzeRightUnit,auditResearchImpact,auditResearchCondition,auditResearchBranch,type ResearchEdge,type ResearchNetwork,type ResearchImpact } from '../../../shared/research-network.mjs';
import { type Branch,type Form,declFor,GROUP } from './branch';
import { useWords,Icon,Formula } from './controls';

import {DependencyTrace,ModuleMembers,TracePreview} from './DependencyTrace';
import {clauseText} from './dependency-report';
import type {ResearchAsset} from './assets';

type Choose=(id:string,anchor?:string)=>void;
const titleOf=(n:ResearchNetwork,id:string)=>n.library.objects.find(o=>o.id===id)?.title??declFor(n,id)?.title??id;
function NodeLabel({title,subtitle,center=false}:{title:string;subtitle:string;center?:boolean}) {
  const chars=Array.from(title);
  const wrap=chars.length>9;
  const softSplit=['下的','中的','上的','与','的'].map(w=>title.indexOf(w)+w.length).find(i=>i>=4 && i<=8);
  const mid=softSplit??Math.min(9,Math.ceil(chars.length/2));
  const first=wrap?chars.slice(0,mid).join(''):title;
  const second=wrap?chars.slice(mid,mid+8).join('')+(chars.length>mid+8?'…':''):'';
  const height=wrap?(center?76:61):(center?56:46);
  return <>
    <rect x="-69" y={-height/2} width="138" height={height} rx={center?8:6}/>
    <text y={wrap?-12:-3}>{first}</text>
    {wrap && <text y={4}>{second}</text>}
    <text y={wrap?21:14} className="rr-map-caption">{subtitle}</text>
  </>;
}
type T=(zh:string,en:string)=>string;
function kindName(kind:ResearchEdge['kind'],t:T){
  return ({reference:t('引用','Reference'),construction:t('构造','Build'),use:t('使用','Use'),
    member:t('成员','Member'),import:t('导入','Import'),export:t('导出','Export'),
    deduction:t('推导','Deduction'),application:t('应用','Application'),scaling:t('尺度','Scale'),
    duality:t('对偶','Duality'),analogy:t('类比','Analogy'),prerequisite:t('先修','Prerequisite'),
    explanation:t('讲解','Explanation'),interface:t('接口','Interface')})[kind]??kind;
}
function linked(n:ResearchNetwork,id:string) {
  const inputs=new Map<string,ResearchEdge>(),outputs=new Map<string,ResearchEdge>();
  const register=(map:Map<string,ResearchEdge>,key:string,e:ResearchEdge)=>{
    if(key===id) return;
    const old=map.get(key);
    if(!old||!old.propagates && e.propagates || old.precision==='whole' && e.precision!=='whole') map.set(key,e);
  };
  for(const e of n.edges) {
    if(e.to.id===id)register(inputs,e.from.id,e);
    if(e.from.id===id)register(outputs,e.to.id,e);
  }
  const sort=(m:Map<string,ResearchEdge>)=>[...m].sort((a,b)=>Number(b[1].propagates)-Number(a[1].propagates));
  return {left:sort(inputs),right:sort(outputs)};
}
export function nearImpact(branch:Branch,form:Form) {
  const n=branch.network,id=form.objectId;
  const d=declFor(n,id,form.anchor);
  const obj=n.library.objects.find(o=>o.id===id);
  const ref=d?.ref??(obj&&{id,version:obj.version,anchor:'$',formalHash:obj.formalHash});
  return auditResearchImpact(n,ref?[ref]:[]);
}
type GraphProps={branch:Branch;form:Form;choose:Choose;openImpact:()=>void};
export function ResearchGraph({branch,form,choose,openImpact}:GraphProps) {
  const t=useWords(),n=branch.network,id=form.objectId,marker=useId().replace(/:/g,'');
  const {left,right}=useMemo(()=>linked(n,id),[n,id]);
  const impact=useMemo(()=>nearImpact(branch,form),[branch,id,form.anchor]);
  const review=new Set(branch.impact?.review.map(r=>r.id));
  const last=branch.last?.changes.some(c=>c.after.ref.id===id)?branch.last:undefined;
  const count=Math.max(left.length,right.length);
  const height= count>3?314:count===3?252:208;
  const span=count>3?4:3;
  const mid=height/2;
  const cols=[left.slice(0,span),right.slice(0,span)];
  const overflow=left.length+right.length-cols[0].length-cols[1].length;
  const title=titleOf(n,id);
  const d=declFor(n,id,form.anchor);
  const version=d?.ref.version??n.library.objects.find(o=>o.id===id)?.version;
  const changed=d && d.source!==d.originalSource;
  const names=[t('依赖','Inputs'),t('当前对象','Current object'),t('后续使用','Uses')];
  return <>
    {last&&<TracePreview network={n} impact={last.impact} open={openImpact}/>}
    <div className="rr-network-paper">
      <svg viewBox={`0 0 520 ${height}`} className="rr-network-map" role="group" aria-label={t('依赖关系，点击节点定位','Select an object to follow a dependency')}>
        <defs>
          <marker id={'arrow'+marker} viewBox="0 0 9 9" refX="8" refY="4.5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 8 4.5 L 0 8" stroke="var(--ink-faint)" fill="none" strokeWidth="1.35"/>
          </marker>
        </defs>
        {names.map((name,i)=><text key={name} x={[79,260,441][i]} y="17" className="rr-map-label">{name}</text>)}
        {cols.map((col,side)=>col.map(([key,edge],i)=>{
          const y=mid+11+(i-(col.length-1)/2)*69;
          const x=side?441:79;
          const desc=titleOf(n,key);
          const uncertain=edge.precision==='whole';
          const path=side?`M 329 ${mid+11} C 352 ${mid+11} 351 ${y} 372 ${y}`:`M 148 ${y} C 167 ${y} 166 ${mid+11} 191 ${mid+11}`;
          return <g key={key+side} className={'rr-map-item'+(review.has(key)?' is-review':'')}>
            <path d={path} className="rr-map-edge" strokeDasharray={!edge.propagates?'2 4':uncertain?'6 3':undefined}
              fill="none" markerEnd={'url(#arrow'+marker+')'}/>
            <g transform={`translate(${x} ${y})`} role="button" aria-label={desc} tabIndex={0} onClick={()=>choose(key)}
              onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(key);}}}>
              <title>{desc+' · '+kindName(edge.kind,t)}</title>
              <NodeLabel title={desc} subtitle={kindName(edge.kind,t)+(uncertain?t(' · 整体',' · whole'):'')}/>
            </g>
          </g>;
        }))}
        <g className="rr-map-center" transform={`translate(260 ${mid+11})`}>
          <title>{title}</title>
          <NodeLabel title={title} subtitle={(changed?t('已修改','Changed'):'v'+version)+' · '+(d?.ref.anchor??'$')} center/>
        </g>
        {cols.map((col,i)=>col.length?null:<text key={i} className="rr-map-caption" x={i?441:79} y={mid+13}>{t('尚无记录','No record')}</text>)}
      </svg>
    </div>
    <div className="rr-map-compact">
      {cols[0].map(([key,e])=><button key={key} onClick={()=>choose(key)}>{titleOf(n,key)}<small>{kindName(e.kind,t)} ↓</small></button>)}
      <strong>{title}</strong>
      {cols[1].map(([key,e])=><button key={key} onClick={()=>choose(key)}>{titleOf(n,key)}<small>↓ {kindName(e.kind,t)}</small></button>)}
    </div>
    <div className="rr-map-summary rr-row">
      <span className="rr-muted">{left.length} {t('项依赖','inputs')} · {right.length} {t('处后续使用','uses')}{overflow>0?' · +'+overflow:''}</span>
      <button className="rr-text-button" onClick={openImpact} data-testid="research-impact">{t('查看影响','Trace impact')} {(last?.impact??impact).paths.length || ''} <Icon name="arrow" size={14}/></button>
    </div>
    {!d&&<ModuleMembers network={n} id={id} choose={choose}/>}
  </>;
}

export function UnitTrace({network,change}:{network:ResearchNetwork;change:(value:boolean)=>void}){
  const t=useWords(),a=analyzeRightUnit(network);
  if(!a.matched) return <div className="rr-trace" data-testid="changed-injective">
    <div className="rr-alert">{t('当前定义或命题与原证明不再吻合。','The definition or claim no longer matches the original proof.')} {a.reason}</div>
    {a.claim && <div className="rr-expr">{a.claim.source}</div>}
  </div>;
  return <div className="rr-trace" data-testid="right-unit-trace">
    <div className="rr-row rr-apart">
      <div className={'rr-premise'+(!a.hasPremise?' is-dropped':'')}><Formula source="\forall x,\quad x \star e = x"/></div>
      <button data-testid="change-right-unit" className="rr-text-button" onClick={()=>change(!a.hasPremise)}>{a.hasPremise?t('删去前提','Drop premise'):t('恢复前提','Restore premise')}</button>
    </div>
    <div className="rr-proof-line" aria-label={t('当前证明路径','Current proof path')}>
      <Formula source="L_g=L_h"/><Icon name="arrow"/><Formula source="g\star e=h\star e"/><span className={!a.hasPremise?'rr-broken':''}><Icon name="arrow"/></span><Formula source="g=h"/>
    </div>
    <details className="rr-small-details">
      <summary className={a.hasPremise?'':'rr-warning'}>{a.hasPremise?t('在 e 处求值，再用两次右单位律','Evaluate at e, then rewrite twice'):t('求值仍成立，两次改写缺少依据','Evaluation survives. Two rewrites lost support.')}</summary>
      {a.steps.map((s,i)=><div key={s.id} data-state={s.state} className="rr-step">
        <strong>{i+1}</strong><div>{s.before} → {s.after}<br/><span className="rr-muted">{s.uses?.id} · {s.positionId.split('#').at(-1)}</span></div>
        <span>{s.state==='available'?t('可用','Available'):t('缺前提','Missing')}</span>
      </div>)}
      {network.edges.filter(e=>e.argumentId && e.to.id===GROUP).map(e=>
        <div className="rr-muted" key={e.id}>{e.from.id} · {e.positionId?.split('#').at(-1)} · {e.note}</div>)}
      <div className="rr-muted">{a.originalMatched?t('原式对应已匹配。原登记与本次机验分开。','Original expression matched. Registration and replay are separate.')+' '+a.evidence:t('旧证明需要重查。反例另行检验。','The previous proof needs review. Test counterexamples separately.')}</div>
    </details>
  </div>;
}

export function ObjectPicker({network:n,choose,selected}:{network:ResearchNetwork;choose:Choose;selected:string}){
  const t=useWords();
  const [query,setQuery]=useState('');
  const objects=[...n.library.objects.map(o=>({id:o.id,title:o.title,version:o.version,scale:o.scale as string})),
    ...n.declarations.filter(d=>d.local).map(d=>({id:d.ref.id,title:d.title,version:d.ref.version,scale:t('个人','Local')}))];
  const pick=objects.filter(o=>[o.id,o.title,o.scale,...n.declarations.filter(d=>d.ref.id===o.id).map(d=>d.source)]
    .join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  return <div className="rr-stack">
    <div className="rr-row"><input className="rr-field rr-grow" type="search" autoFocus placeholder={t('搜索数学名称、符号或对象 ID','Search title, symbol or ID')}
      aria-label={t('搜索对象','Find object')} value={query} onChange={e=>setQuery(e.target.value)} data-testid="object-search"/>
      <span className="rr-muted">{pick.length} / {objects.length}</span></div>
    <div className="rr-choice-list">{pick.map(o=>{
      const declarations=n.declarations.filter(d=>d.ref.id===o.id);
      const gaps=n.gaps.filter(g=>g.objectId===o.id);
      return <button className="rr-choice" key={o.id} aria-current={selected===o.id} data-object-id={o.id} onClick={()=>choose(o.id)}>
        <span><strong>{o.title}</strong> <span className="rr-muted">v{o.version} · {o.scale}</span><small>{o.id}</small></span>
        <span>{declarations.length?t('声明','Declarations')+' '+declarations.length:t('查看成员','View members')}
          <small>{gaps.length?t('待核对','Gaps')+' '+gaps.length:t('可定位','Located')}</small></span>
      </button>;
    })}</div>
    {!pick.length && <p>{t('当前库中未找到匹配项。','No match in this library.')}</p>}
  </div>;
}

export function ImpactView({branch,form,choose,add,edit,questions}:{branch:Branch;form:Form;choose:Choose;
  add:(items:ResearchAsset[])=>void;edit:(id:string,node:string)=>void;questions:ResearchAsset[];
}) {
  const t=useWords(),n=branch.network;
  const {index}=n.dependencies;
  const same=branch.last?.changes.some(c=>c.after.ref.id===form.objectId);
  const [node,selectNode]=useState('');
  const [owner,setOwner]=useState(form.objectId);
  const records=index.nodes.filter(r=>r.objectId===owner);
  const [show,setShow]=useState<'last'|'focus'|'library'|'branch'>(branch.impact&&(!records.length||same)?'last':'focus');
  const current=useMemo(()=>node?auditResearchCondition(n,node):nearImpact(branch,
    owner===form.objectId?form:{...form,objectId:owner,anchor:''}),[branch,form,n,node,owner]);
  const cumulative=useMemo(()=>show==='branch'?auditResearchBranch(n):null,[show,n]);
  const r:ResearchImpact=cumulative??(show==='last'&&branch.impact?branch.impact:current);
  const gaps=show==='library'?n.gaps:r.gaps;
  const change=r.trace?.roots.length===1?index.nodes.find(v=>v.id===r.trace?.roots[0]):undefined;
  const split=index.nodes.filter(row=>row.branch&&n.dependencies.current[row.id].id&&
    (show==='last'?branch.last?.changes.some(c=>c.after.ref.id===row.objectId):row.objectId===owner));
  const detail=change&&branch.previous&&(n.dependencies.variants[change.id]||branch.previous.dependencies.variants[change.id])?change:undefined;
  const edges=show==='library'?n.edges:r.edges;
  const name=(id:string)=>titleOf(n,id);
  const link=(id:string)=><button className="rr-text-button" onClick={()=>choose(id)}>{name(id)}</button>;
  return <div className="rr-stack">
    <div className="rr-row">
      {branch.impact && <button className="rr-button" aria-pressed={show==='last'} onClick={()=>setShow('last')}>{t('最近改写','Last change')}</button>}
      {n.dependencies.dirty.length>0&&<button className="rr-button" aria-pressed={show==='branch'} data-testid="trace-branch"
        onClick={()=>setShow('branch')}>{t('分支累计','All branch edits')} · {n.dependencies.dirty.length}</button>}
      <button className="rr-button" aria-pressed={show==='focus'} onClick={()=>{setShow('focus');setOwner(form.objectId);selectNode('');}}>{t('当前对象','Current object')}</button>
      <button className="rr-button" aria-pressed={show==='library'} onClick={()=>setShow('library')}>{t('全部登记','All records')}</button>
    </div>
    {show==='last' && branch.last?.changes.map(c=><div key={c.after.revision} className="rr-diff">
      {link(c.after.ref.id)} <code>{c.positions.map(p=>p.path).join(' · ')}</code>
      {detail&&detail.objectId===c.before.ref.id?<div className="rd-change" data-testid="trace-coherent-diff">
        <strong>{n.dependencies.variants[detail.id]?clauseText(n,detail):t('恢复原条件','Restored')+' · '+detail.text}</strong>
        <details><summary>{t('改写前后的形式表达','Expressions before and after')}</summary>
          <del>{c.before.source}</del><ins>{c.after.source}</ins>
        </details>
      </div>:<><del>{c.before.source}</del><ins>{c.after.source}</ins></>}
    </div>)}
    {!!split.length&&show!=='library'&&<div className="rd-new" data-testid="trace-split">
      <strong>{t('分支新增位置','New sites in this branch')}</strong>
      <div>{t('点一项只看它已登记的用法。旧证明仍按原声明复核。可在「修改定义」中为新位置登记步骤。',
        'Select one site to inspect its recorded uses. Review the original argument separately. Use Edit definition to record a new step.')}</div>
      <div className="rr-row">{split.map(item=><button key={item.id} className="rr-button" data-site={item.id}
        aria-pressed={show==='focus'&&node===item.id} onClick={()=>{setOwner(item.objectId);selectNode(item.id);setShow('focus');}}>
        {name(item.objectId)} · {clauseText(n,item)}</button>)}</div>
    </div>}
    {show==='branch'&&<div className="rr-muted">{t('合并本分支所有尚未恢复的改动。','All active changes relative to the original library.')} {Object.keys(n.dependencies.dirtyByOwner).map(name).join(' · ')}</div>}
    {show==='focus'&&(records.length?<label className="rr-row">{t('改变哪一项','What changes')}
      <select className="rr-field rr-grow" data-testid="trace-focus" value={node} onChange={e=>selectNode(e.target.value)}>
        <option value="">{t('整个声明','Entire declaration')} · {name(owner)}</option>
        {records.map(r=><option key={r.id} value={r.id}>
          {r.kind==='step'?t('步骤 ','Step ')+r.number:r.kind==='condition'?t('条件','Condition'):r.kind==='conclusion'?t('结论','Result'):t('应用','Application')} · {clauseText(n,r)}
        </option>)}
      </select>
    </label>:<ModuleMembers network={n} id={form.objectId} choose={choose}/>)}
    {show!=='library'&&<DependencyTrace key={show+node} network={n} impact={r} choose={choose} add={add} edit={edit} questions={questions} last={show==='last'?branch.last:undefined}/>}
    {show==='library'&&<div className="rr-stack">
      <strong>{Object.keys(index.pins).length} {t('份声明','declarations')} · {index.covered.length} {t('条已定位引用','references located')} · {index.nodes.length} {t('条细分记录','detailed entries')}</strong>
      <small>{index.version}</small>
      <details className="rr-small-details"><summary>{t('从任一条登记出发','Start with any entry')}</summary>
        <div className="rd-scroll">{index.nodes.map(r=><button className="rd-clause" key={r.id}
          onClick={()=>{setOwner(r.objectId);selectNode(r.id);setShow('focus');}}><small>{name(r.objectId)} · {r.id} · {r.path}</small>{r.text}</button>)}</div>
      </details>
    </div>}
    <p className="rr-muted">{t('触及表示需要复核。类比、成员与学习关系仅用于定位。','An impact calls for review. Analogies, memberships and learning links are for navigation.')}</p>
    {show!=='library' && <>
      <h3>{t('直接与间接路径','Direct and indirect paths')} · {r.paths.length}</h3>
      {r.paths.map((p,i)=><div key={i} className="rr-path">
        {p.objects.map((obj,j)=><span key={j}>{j>0?' → ':''}{link(obj)}</span>)}
        <small>{p.uncertain?t('待细分','Coarse'):t('已定位','Located')} {p.outsideScope?t(' · 改写范围外',' · Outside scope'):''} · {p.edges.join(' → ')}</small>
      </div>)}
      {!r.paths.length && <p>{t('未找到向下游传播的登记路径。','No recorded downstream propagation.')}</p>}
      <h3>{t('按证明复核','Review by proof')} · {r.proofs.length}</h3>
      <div className="rr-muted">{t('待复核','Review')} {r.review.map(x=>name(x.id)).join('、')||'∅'} · {t('仍有依据','Retained')} {r.retained.map(x=>name(x.id)).join('、')||'∅'}</div>
      {r.proofs.map(p=><div key={p.id} className="rr-path">
        {p.premises.map(x=>name(x.id)).join(' ∧ ')} ⇒ {link(p.conclusion.id)} · {p.state}
        <small>{p.id} · {p.evidence} · {p.causes.join(' + ')||p.note}</small>
        {!!p.versionMismatch.length && <small className="rr-warning" data-testid="proof-version-mismatch">
          {t('登记版本已变','Version changed')} · {p.versionMismatch.map(name).join('、')}
        </small>}
      </div>)}
    </>}
    <details open={show==='library'} className="rr-small-details"><summary>{t('分类关系','Typed relationships')} · {edges.length}</summary>
      {edges.map(e=><div key={e.id} className="rr-path">{link(e.from.id)} → {link(e.to.id)} · {kindName(e.kind,t)}
        <small>{e.id} · {e.precision} · {e.propagates?t('追踪使用','Track use'):t('仅关联','Related only')}
          {e.argumentId && ' · '+e.positionId?.split('#').at(-1)} {e.note}</small></div>)}
    </details>
    <details open={show!=='library'} className="rr-small-details"><summary>{t('待补记录','Missing detail')} · {gaps.length}</summary>
      {gaps.map((g,i)=><div className="rr-path" key={i}>{link(g.objectId)} {g.targetId && <> → {link(g.targetId)}</>} <small>{g.code} · {g.message}</small></div>)}
    </details>
    <small className="rr-muted">{n.revision}</small>
  </div>;
}
