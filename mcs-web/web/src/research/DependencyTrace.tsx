import {useMemo,useRef,useState} from 'react';
import type {DependencyNode, ResearchNetwork, ResearchImpact, ResearchResult} from '../../../shared/research-network.mjs';
import {assetKey,type ResearchAsset} from './assets';
import {clauseText,dependencyReport,traceRows,impactAssets,inspectResult} from './dependency-report';
import {useWords, Icon, saveText} from './controls';
import './dependency-trace.css';

type T=(zh:string,en:string)=>string;
type Focus=(id:string,anchor?:string)=>void;
type Args={network:ResearchNetwork; impact:ResearchImpact};
const kind=(r:DependencyNode,t:T)=>({
  condition:t('条件','Condition'),step:t('步骤 ','Step ')+r.number,
  conclusion:t('结论','Result'),application:t('另用','Application'),
})[r.kind];
const title=(n:ResearchNetwork,r:DependencyNode)=>n.dependencies.index.pins[r.objectId].title;
// Reveal a pinned row inside its own scrollbox without scrolling the page
// or moving keyboard focus away from the input the researcher is using.
export function revealDependency(row:HTMLButtonElement|null) {
  const box=row?.parentElement;
  if(!box||!row)return;
  const frame=box.getBoundingClientRect(),item=row.getBoundingClientRect();
  if(item.top<frame.top)box.scrollTop+=item.top-frame.top;
  else if(item.bottom>frame.bottom)box.scrollTop+=item.bottom-frame.bottom;
}

function Counts({counts,t}:{counts:ReturnType<typeof traceRows>;t:T}) {
  const {conditions,steps,conclusions}=counts;
  return <div className="rd-counts">
    <span><b>{conditions.length}</b>{t('条件','Conditions')}</span>
    <span><b>{steps.length}</b>{t('证明步骤','Steps')}</span>
    <span><b>{conclusions.length}</b>{t('结论','Results')}</span>
  </div>;
}

export function TracePreview({network:n,impact,open}:{open?:()=>void}&Args) {
  const t=useWords();
  const counts=traceRows(n,impact);
  const first=counts.first[0]??counts.steps[0]??counts.conclusions[0];
  if(!counts.touched.length)return null;
  return <div className="rd-preview" data-testid="trace-preview">
    <div className="rr-row rr-apart"><Counts counts={counts} t={t}/>
      {open&&<button className="rr-text-button" onClick={open} data-testid="trace-open">{t('追踪这次改写','Trace this edit')} <Icon name="arrow" size={14}/></button>}
    </div>
    {first?<p><strong>{title(n,first)} · {kind(first,t)}</strong>　{first.text}</p>
      :<p>{t('本次没有触及已登记的证明步骤。','No recorded proof step is involved.')}</p>}
    {!open&&<details className="rr-small-details"><summary>{t('展开受影响的条件、步骤和结论','Show affected conditions, steps and results')}</summary>
      <div className="rd-scroll">{counts.touched.map(r=><p key={r.id} data-trace-id={r.id}>
        <small>{title(n,r)} · {kind(r,t)} · {r.path}</small><br/>{clauseText(n,r)}
      </p>)}</div>
    </details>}
  </div>;
}

export function ModuleMembers({network:n,id,choose}:{network:ResearchNetwork;id:string;choose:Focus}) {
  const t=useWords();
  const [search,setSearch]=useState('');
  const {items,ports}=useMemo(()=>{
    const objects=new Map(n.library.objects.map(o=>[o.id,o]));
    const seen=new Set([id]),queue=[id],ports=new Set<string>();
    for(const next of queue){
      for(const e of n.edges)if(e.to.id===next&&['member','export','import'].includes(e.kind)){
        if(e.kind==='export')ports.add(e.from.id);
        if(!seen.has(e.from.id)){seen.add(e.from.id);queue.push(e.from.id);}
      }
    }
    return {items:queue.slice(1).flatMap(key=>objects.get(key)??[]),ports};
  },[n,id]);
  if(!items.length)return null;
  return <section className="rd-members rr-stack" data-testid="dependency-members">
    <div className="rr-row rr-apart"><strong>{t('从成员进入具体定义','Open a member definition')} · {items.length}</strong>
      <input className="rr-field" type="search" value={search} aria-label={t('查找成员','Find members')} placeholder={t('筛选成员','Filter members')} onChange={e=>setSearch(e.target.value)}/></div>
    <div className="rd-scroll">{items.filter(o=>(o.title+' '+o.id).toLowerCase().includes(search.trim().toLowerCase()))
      .map(o=><button key={o.id} className="rd-member" onClick={()=>choose(o.id)} data-member={o.id}>
        <span>{o.title}</span><small>{ports.has(o.id)?t('导出 · ','Export · '):''}{o.declarations.length?t('声明','Statement'):t('模块','Module')} →</small>
      </button>)}</div>
    <small>{t('成员和导出关系用于定位。只有在具体声明中登记的使用才传播复核。','Membership and exports locate declarations. Only registered uses propagate review.')}</small>
  </section>;
}

function Locator({network:n,node,t}:{network:ResearchNetwork;node:DependencyNode;t:T}) {
  const {index,current}=n.dependencies;
  const pin=index.pins[node.objectId],location=current[node.id];
  const before=(index.positions.find(p=>p.id===node.positionId)??index.branchPositions?.find(p=>p.id===node.positionId))!;
  const here=n.positions.find(p=>p.id===location.id);
  const source=n.library.objects.find(o=>o.id===node.objectId);
  const paragraph=source?.body.split(/\r?\n/)[node.line-1];
  const d=n.declarations.find(d=>d.ref.id===node.objectId);
  const symbols=new Set(before.source.match(/[A-Za-z][A-Za-z0-9_]*/g));
  const background=(node.branch?d?.context:d?.originalContext)?.constants.filter(c=>symbols.has(c.name));
  return <details className="rd-locator" data-testid="trace-locator">
    <summary>{t('核对原文与绑定','Source and bindings')} · {pin.ref.anchor} {node.path}</summary>
    <dl>
      <dt>{t('原位置','Original')}</dt><dd><code>{before.path}　{before.source}　∶ {before.type}</code></dd>
      <dt>{t('分支位置','Branch')}</dt><dd>{here?<code>{here.path}　{here.source}　∶ {here.type}</code>:t('原位置已撤去或被整体替换','Original site removed or replaced')}</dd>
      <dt>{t('原绑定','Bindings')}</dt><dd>{before.bindings.map(b=>b.kind+' '+b.name+' ∶ '+b.type+' @ '+b.path).join(' · ')||'∅'}</dd>
      <dt>{t('出处','Source')}</dt><dd>{pin.path} · {pin.section}
        {node.line>0&&<> · {t('正文第 ','Body line ')}{node.line}{t(' 行','')}</>} · {node.sourceStatus}</dd>
      <dt>{t('声明','Declaration')}</dt><dd>{pin.ref.id}@{pin.ref.version}#{pin.ref.anchor}<br/>{pin.ref.formalHash}</dd>
      <dt>{t('原文','Document')}</dt><dd>{pin.documentHash}</dd>
      {here&&<><dt>{t('分支','Revision')}</dt><dd>{here.revision}</dd></>}
    </dl>
    {node.registration&&<div>{t('私人登记的固定输入','Pinned manual inputs')} · {node.registration.inputs.map(p=>p.id+' '+p.positionId).join(' ∧ ')}</div>}
    {paragraph&&<div className="rd-passage">{paragraph.trim()}</div>}
    {!!background?.length&&<div className="rd-background"><strong>{t('符号的原始约定','Original symbol meanings')}</strong>
      {background.map(c=><div key={c.name}><code>{c.name} ∶ {c.type}</code>　{c.background}</div>)}
    </div>}
  </details>;
}


type Filter='affected'|'steps'|'results'|'untouched'|'first'|'target';
export function DependencyTrace({network:n,impact,choose,add,last,edit,questions}:Args & {
  choose:Focus; add:(items:ResearchAsset[])=>void; last?:ResearchResult;
  edit?:(id:string,node:string)=>void; questions:ResearchAsset[];
}) {
  const t=useWords();
  const {index}=n.dependencies;
  const counts=useMemo(()=>traceRows(n,impact),[n,impact]);
  const {hits,rows,touched,owners,steps,conclusions,first}=counts;
  const [query,search]=useState('');
  const [filter,setFilter]=useState<Filter>('affected');
  const [selected,pick]=useState('');
  const [saved,save]=useState(false);
  const [destination,setDestination]=useState('new');
  const [target,track]=useState('');
  const finding=useMemo(()=>target?inspectResult(n,impact,target):undefined,[n,impact,target]);
  const pane=useRef<HTMLDivElement>(null);
  if(!touched.length)return null;
  const roots=new Set(impact.trace?.roots);
  const relations=index.relations.filter(r=>impact.trace!.relations.some(hit=>hit.id===r.id));
  const others=index.nodes.filter(r=>!hits.has(r.id)&&owners.includes(r.objectId));
  const views:[Filter,string,DependencyNode[]][]=[
    ['affected',t('本次触及','Affected'),touched],['steps',t('证明步骤','Steps'),steps],
    ['results',t('结论','Results'),conclusions],['untouched',t('同对象未触及','Untouched'),others],
  ];
  const checked=finding?.inputs.map(id=>rows.get(id)!).filter(Boolean)??[];
  const visible=filter==='first'?first:filter==='target'?checked:views.find(v=>v[0]===filter)![2];
  const list=visible.filter(r=>
    [r.id,r.path,title(n,r),r.text,clauseText(n,r)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const item=rows.get(selected)??(!query&&filter==='affected'?(first[0]??steps[0]):undefined)??list[0];
  const affected=item&&hits.get(item.id);
  const downstream=item&&index.nodes.filter(r=>r.inputs.includes(item.id));
  const jump=(id:string)=>{
    pick(id);
    if(pane.current){
      pane.current.scrollTop=0;
      pane.current.focus({preventScroll:true});
      if(pane.current.getBoundingClientRect().width>window.innerWidth*.7)
        pane.current.scrollIntoView({block:'nearest'});
    }
  };
  const why:DependencyNode[]=[];
  for(let visit=item;visit;){
    why.unshift(visit);
    const a=hits.get(visit.id);
    const input=a&&!roots.has(visit.id)?a.via.reduce<string|undefined>((best,k)=>
      !best||hits.get(k)!.depth<hits.get(best)!.depth?k:best,undefined):undefined;
    if(!input)break;
    const from=rows.get(input);
    if(!from||why.includes(from))break;
    visit=from;
  }
  const link=(r:DependencyNode,arrow='')=><button className="rd-linked" key={r.id} onClick={()=>jump(r.id)}
    data-triggered={hits.has(r.id)} data-input={r.id}>
    <small>{arrow}{title(n,r)} · {kind(r,t)} · {hits.has(r.id)?t('触及','Affected'):t('未触及','Untouched')}</small>
    <span>{clauseText(n,r)}</span>
  </button>;
  const asset=()=>dependencyReport(n,impact,t('zh','en') as 'zh'|'en',last,target);
  const results=index.nodes.filter(n=>n.kind==='conclusion');
  function inspect(id:string) {
    track(id);pick(id);save(false);search('');setFilter(id?'target':'affected');
    if(pane.current)pane.current.scrollTop=0;
  }
  return <section className="rd-trace rr-stack" data-testid="dependency-trace">
    <div className="rr-row rr-apart">
      <Counts counts={counts} t={t}/>
      <div className="rr-row">
        <select aria-label={t('保存到','Save to')} className="rr-field rd-destination" value={destination} data-testid="trace-destination"
          onChange={e=>{setDestination(e.target.value);save(false);}}>
          <option value="new">{t('另存为独立问题','New question')}</option>
          <option value="">{t('仅存追踪记录','Report only')}</option>
          {questions.map(q=><option key={assetKey(q)} value={assetKey(q)}>{q.title} · {assetKey(q)}</option>)}
        </select>
        <button className="rr-button" onClick={()=>{add(impactAssets(asset(),destination,t('zh','en') as 'zh'|'en'));save(true);}} disabled={saved} data-testid="trace-save">
          <Icon name="folder" size={15}/>{saved?t('已存入研究资产','Saved to assets'):t('存入研究资产','Save to assets')}</button>
        <button className="rr-text-button" data-testid="trace-download" onClick={()=>{
          const a=asset();saveText('MCS-'+a.id+'.json',JSON.stringify(a.data,null,2));
        }}><Icon name="download" size={15}/> JSON</button>
      </div>
    </div>
    {!!first.length&&<div className="rr-row rd-start">
      <button className="rr-text-button" data-testid="trace-first" aria-pressed={filter==='first'}
        onClick={()=>{setFilter('first');search('');pick(first[0].id);if(pane.current)pane.current.scrollTop=0;}}>
        {t('先复核','Check first')} · {first.length} {t('步','steps')} →</button>
      <span>{first.slice(0,3).map(r=>title(n,r)+' · '+kind(r,t)).join('　')}{first.length>3?' …':''}</span>
    </div>}
    <div className="rr-row rd-tools">
      <div className="rr-row">{views.map(([k,label,v])=>
        <button className="rr-button" key={k} aria-pressed={filter===k} data-testid={'trace-'+k}
          onClick={()=>{setFilter(k);pick('');search('');}}>{label} {v.length}</button>)}</div>
      <input className="rr-field rr-grow" type="search" placeholder={t('找对象、条件或公式','Find a condition or formula')}
        aria-label={t('筛选依赖','Filter dependencies')} value={query} onChange={e=>{search(e.target.value);pick('');}}/>
    </div>
    {!!results.length&&<div className="rd-check">
      <label className="rr-row">
        <strong>{t('核对指定结论','Check a result')}</strong>
        <select className="rr-field rr-grow" data-testid="trace-target" value={target} onChange={e=>inspect(e.target.value)}>
          <option value="">{t('从全部结论中选择…','Choose from all results…')}</option>
          {results.map(r=><option key={r.id} value={r.id}>{title(n,r)} · {r.text}</option>)}
        </select>
      </label>
      {finding&&<div className="rd-verdict" data-testid="trace-verdict" role="status">
        <button className="rr-text-button" onClick={()=>jump(finding.id)}>{finding.affected?
          t('有路径触及，查看依据','Affected. See why'):t('未找到触及路径，核对输入','No path found. Inspect inputs')} →</button>
        <button className="rr-text-button" data-testid="trace-target-inputs" aria-pressed={filter==='target'}
          onClick={()=>inspect(finding.id)}>{t('查看这条结论的全部依赖','Inspect all dependencies')} · {checked.length-1}</button>
        {!!finding.first.length&&<div className="rd-start">{t('这条结论先查','For this result, start with')}　{finding.first.map(id=>
          <button key={id} data-first={id} className="rr-text-button" onClick={()=>jump(id)}>{title(n,rows.get(id)!)} · {kind(rows.get(id)!,t)}</button>)}</div>}
        {!!finding.common.length&&<div className="rd-same">
          <small>{t('该结论从改动所在对象中用到以下条件','Conditions used from the edited objects')}</small>
          {finding.common.map(k=>link(rows.get(k)!))}
        </div>}
        {!finding.affected&&<small>{t('这只反映当前登记范围。请核查是否漏记了其他依赖。','This only covers recorded uses. Check for missing dependencies.')}</small>}
      </div>}
    </div>}
    <div className="rd-split">
      <div className="rd-nodes" aria-label={t('登记项','Entries')}>
        {filter==='target'&&<div className="rd-header">{t('指定结论与全部输入','Selected result and inputs')} · {checked.length}</div>}
        {filter==='first'&&<div className="rd-header">{t('各路径先复核的步骤','First steps on each path')} · {first.length}</div>}
        {list.map(r=><button className="rd-choice" key={r.id} aria-current={r.id===item?.id} data-node={r.id} onClick={()=>jump(r.id)}
          ref={r.id===item?.id?revealDependency:undefined}>
          <small>{roots.has(r.id)&&<b>{t('起点','Start')} · </b>}{title(n,r)}　{kind(r,t)}
            {filter==='target'&&<b>{hits.has(r.id)?t(' · 触及',' · Affected'):t(' · 未触及',' · Untouched')}</b>}</small>
          <span>{clauseText(n,r)}</span>
        </button>)}
        {!list.length&&<p className="rr-muted">{t('没有相符的记录。','No matching entries.')}</p>}
      </div>
      {item&&<div className="rd-inspector" ref={pane} tabIndex={-1} data-testid="trace-inspector" data-current={item.id}>
        <div className="rr-row rr-apart">
          <button className="rr-text-button" onClick={()=>choose(item.objectId)}>{title(n,item)} <Icon name="arrow" size={14}/></button>
          {item.kind==='condition'&&edit&&<button className="rr-text-button" onClick={()=>edit(item.objectId,item.id)}
            data-testid="trace-edit"><Icon name="pen" size={13}/>{t('改这个条件','Edit condition')}</button>}
        </div>
        <div className="rd-status">
          {kind(item,t)} · {item.branch?t('分支新增位置','New branch site'):item.origin==='manual'?t('私人登记','Manual record'):item.origin==='expression'?t('语法位置','Expression only'):item.origin==='supplement'?t('补充论证','Supplement'):item.origin==='argument'?item.sourceStatus==='REF'?t('引用梗概','Cited outline'):t('原论证拆解','Argument'):t('声明拆解','Statement')}
          {' · '}{roots.has(item.id)?t('起点','Start'):affected?t('本次触及','Affected'):t('本次未触及','Untouched')}
        </div>
        <p className="rd-statement">{clauseText(n,item)}</p>
        {item.branch&&<p className="rr-warning">{t('这里仅追踪为此位置明确登记的使用。原声明的论证另需核对。',
          'Only explicit uses of this new site are followed here. Review the original argument separately.')}</p>}
        {why.length>1&&<div className="rd-chain" data-testid="trace-chain">
          <strong>{t('沿一条路径回看','One path')}</strong>
          {why.map((r,i)=><button key={r.id} onClick={()=>jump(r.id)} data-via={r.id}>
            <small>{i?'↓ ':''}{title(n,r)} · {kind(r,t)}</small>
            <span>{clauseText(n,r)}</span>
          </button>)}
        </div>}
        {!!affected?.entered.length&&<p className="rr-warning">{t('经人工或整项记录进入，需核对','Check incoming external record')} · {affected.entered.join('、')}</p>}
        {!!item.missing?.length&&<p className="rr-warning">{t('输入版本待核对','Unverified inputs')} · {item.missing.join('、')}</p>}
        {item.inputs.length>0&&<div className="rd-inputs">
          <strong>{t('这一步用到的全部输入','All inputs used here')} · {item.inputs.length}</strong>
          {item.inputs.map(k=>link(rows.get(k)!))}
        </div>}
        {!!downstream?.length&&<details className="rd-next"><summary>{t('哪些步骤继续用它','Where this is used')} · {downstream.length}</summary>
          {downstream.map(r=>link(r,'→ '))}</details>}
        <Locator key={item.id} network={n} node={item} t={t}/>
      </div>}
    </div>
    <small>{t('未触及仅指本次改动在登记路径上的影响。补充论证尚需独立核查。','Untouched refers to this edit through recorded paths. Supplementary arguments require separate checks.')}</small>
    {!!relations.length&&<details className="rr-small-details">
      <summary>{t('另需核查的应用、尺度与对偶关系','Related applications, scale changes and dualities')} · {relations.length}</summary>
      <div className="rd-scroll">{relations.map(r=><div key={r.id} className="rr-path">
        <strong>{index.pins[r.from].title} → {index.pins[r.to].title}</strong> · {r.kind} · {r.status}
        <p>{r.text}</p>
        <small>{r.context}　{r.path}</small>
        <details><summary>{t('查看共同条件','Joint conditions')}</summary>{r.inputs.map(k=>link(rows.get(k)!))}</details>
      </div>)}</div>
    </details>}
  </section>;
}

