import {useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {defaults,group,kinds,type Entry,type Snapshot} from './model'
import {readJSON,type Explorer} from './useExplore'
import {Icon} from './Icon'
import {Reader} from './Reader'
import {matchesQuery,scoreNode} from '../search-rank'

type Props={x:Explorer,locate:(id:string)=>void,navigateArea?:(id:string)=>void,searchResults?:ReactNode,
  capture?:()=>unknown,restore?:(state:any)=>void,share?:()=>void,extra?:ReactNode,readerExtra?:ReactNode,
  added?:Set<string>,add?:(ids:string[])=>void,views?:()=>void,closePanel?:()=>void}
const storeKey='mcs-explore-views/1'
type Saved={title:string,mode:string,state:Snapshot,camera?:unknown}
export function EntryRow({x,n,choose,readingOnly=false}:{x:Explorer,n:Entry,choose:()=>void,readingOnly?:boolean}){
  return <button type="button" className="x-row" data-entry={n.id} data-source={n.ref.source} aria-pressed={x.selected.has(n.id)}
    {...(readingOnly?{}:x.events(n.id))} onClick={e=>{if(!readingOnly&&x.suppress.current>Date.now())return;e.ctrlKey||e.metaKey?x.multi(n.id):choose()}}>
    <i/><span>{x.name(n)}<small>{x.label(n.ref.source)} · {x.pick(n.branchName)}{!n.body?' · '+x.t('暂无正文','No text'):''}</small></span>
    <span className="x-count">{x.result.active?x.result.instances.filter(i=>i.target===n.id&&i.kind==='checked'&&x.s.filters.method?.length).length||'':''}</span>
  </button>
}
function Filters({x}:{x:Explorer}){
  const {t,s,patch,db,result,label,filter,pick}=x
  const [q,query]=useState('')
  return <>
    <div className="x-tabs">{[false,true].map(study=><button key={String(study)} aria-pressed={s.study===study} onClick={()=>{patch({study});query('')}}>{study?t('学习与思维方法','Learning'):t('数学方法','Mathematics')}</button>)}</div>
    <input type="search" aria-label={t('搜索方法','Search methods')} placeholder={t('搜索方法…','Search methods…')} value={q} onChange={e=>query(e.target.value)}/>
    <div className="x-methods">{db.methods.filter(m=>m.study===s.study&&[m.title,m.en,m.id].join(' ').toLowerCase().includes(q.toLowerCase())).map(m=>{
      const rows=result.possible.filter(a=>a.method===m)
      return <label key={m.id} data-method={m.id}><input type="checkbox" checked={s.filters.method?.includes(m.id)??false} onChange={()=>filter('method',m.id)}/><span>{x.locale==='zh'?m.title:m.en}</span><small>{new Set(rows.map(r=>r.target)).size} / {rows.length}</small></label>
    })}</div>
    <small>{t('可多选比较 · 节点数 / 记录数','Compare methods · nodes / records')}</small>
    {s.filters.method?.map(id=>{
      const m=db.methods.find(k=>k.id===id),a=result.possible.filter(k=>k.method.id===id)
      return m&&<button className="x-chip" key={id} onClick={()=>filter('method',id)}>{x.locale==='zh'?m.title:m.en} · {new Set(a.map(r=>r.target)).size} / {a.length} ×</button>
    })}
    <div className="x-modes">{(['highlight','only','heat'] as const).map((v,i)=><button key={v} aria-pressed={v===s.mode} onClick={()=>patch({mode:v})}>{[t('突出匹配','Highlight'),t('仅看匹配','Only'),t('分布热度','Heat')][i]}</button>)}</div>
    <details><summary>{t('方法证据与覆盖','Evidence and coverage')}</summary>
      {Object.entries(kinds).map(([v,title])=><label key={v}><input type="checkbox" checked={(s.filters.status?.length?s.filters.status:['checked']).includes(v)}
        onChange={()=>{const a=s.filters.status??['checked'];patch({filters:{...s.filters,status:a.includes(v)?a.filter(i=>i!==v):[...a,v]}})}}/>{pick(title)}</label>)}
      <button onClick={()=>patch({panel:'report'})}>{t('查看覆盖报告','View coverage')}</button>
    </details>
    {['source','field','branch','topic','msc','type','content','scale','prereq','app','relation','evidence'].map(k=><details key={k}>
      <summary>{label(k)} {s.filters[k]?.length||''}</summary>
      {k==='prereq'&&<small>{db.byId.get(s.anchor||x.active)?.title??t('先选一个节点','Select a node first')}</small>}
      {db.options[k]?.map(v=><label key={v}><input type="checkbox" disabled={k==='prereq'&&!x.active&&!s.anchor} checked={s.filters[k]?.includes(v)??false} onChange={()=>filter(k,v)}/>{label(v)}</label>)}
    </details>)}
  </>
}
export function Controls(props:Props){
  const {x,locate,navigateArea,added}=props
  const {s,db,t,patch,result,mode,reader,response}=x
  const [title,setTitle]=useState('')
  const [saved,refresh]=useState<Saved[]>(()=>{const v=readJSON(storeKey);return Array.isArray(v)?v:[]})
  function save(filterOnly=false){
    if(!title.trim())return
    const next=[{title:title.trim(),mode:filterOnly?'filter':mode,state:filterOnly?{...defaults,filters:s.filters,anchor:s.anchor,study:s.study,mode:s.mode}:x.snapshot(),camera:filterOnly?undefined:props.capture?.()},...saved]
    try{localStorage.setItem(storeKey,JSON.stringify(next));refresh(next);setTitle('')}catch{x.notify(t('无法写入本机存储','Local storage unavailable'))}
  }
  const panels:Record<string,string>={tree:t('学科目录','Fields'),filters:t('组合滤镜','Filters'),views:t('视图管理','Views'),results:t('筛选结果','Filter results'),search:t('搜索公共内容','Search public content'),selection:t('已选节点','Selection'),report:t('方法覆盖','Coverage')}
  const panel=(k:string)=>{props.closePanel?.();patch({panel:s.panel===k?'':k,query:''})}
  const q=s.query.trim().toLowerCase()
  const rows=result.hits
  const searchRows=q?db.entries.map(n=>{
    const searchable={id:n.id,title:n.title,summary:[n.summary,n.summaryEn].filter(Boolean).join(' '),alsoKnownAs:[...(n.aliases??[]),n.zh,n.en].filter((v):v is string=>Boolean(v))}
    return {n,searchable,score:scoreNode(searchable,q).score}
  }).filter(v=>matchesQuery(v.searchable,q)).sort((a,b)=>b.score-a.score||a.n.id.localeCompare(b.n.id)).map(v=>v.n):[]
  const choose=(n:Entry)=>{locate(n.id);x.open(n.id)}
  const readSearch=(n:Entry)=>x.open(n.id,n.ref.source==='math-object'?'formal':'body',0,{preserveSelection:true})
  const row=(n:Entry)=><EntryRow x={x} key={n.id} n={n} choose={()=>choose(n)}/>
  const host=document.getElementById('explore-bar')
  const searchTitle=mode==='atlas'?t('搜索数学地图','Search the math map'):t('搜索全部公共内容','Search public content')
  const search=<label className="x-search"><Icon id="search"/><input type="search" aria-label={searchTitle} placeholder={t('搜索节点、对象与讲解','Nodes, objects, readings')} value={s.query}
    onFocus={()=>{props.closePanel?.();patch({panel:'search'})}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229&&searchRows[0])readSearch(searchRows[0])}}
    onChange={e=>patch({query:e.target.value,panel:'search'})}/><kbd>/</kbd></label>
  const menu=x.menu&&db.byId.get(x.menu.id),hover=x.hover&&db.byId.get(x.hover.id)
  const old=new Set<string>(added??x.currentBuild()?.added??[])
  const newIds=x.preview.filter(id=>!old.has(id))
  const common=s.selected.map(id=>db.neighbors(id))
  const selected=s.selected.flatMap(id=>db.byId.get(id)??[])
  const targets=s.panel==='selection'?selected:rows
  const displayCount=t(' 条',' items')
  const goToMap=(id:string)=>{window.dispatchEvent(new CustomEvent('mcs-transfer',{detail:{focus:id}}))}
  function add(ids:string[]){
    x.stage([]);patch({panel:'',query:''})
    if(props.add)props.add(ids)
    else window.dispatchEvent(new CustomEvent('mcs-transfer',{detail:{ids}}))
  }
  const stage=(ids:string[])=>{x.popup(null);x.stage(Array.from(new Set(ids)))}
  const matchCount=result.instances.filter(a=>a.kind==='checked').length
  return <>
    {host&&createPortal(<>
      <button title={panels.tree} aria-label={panels.tree} onClick={()=>panel('tree')} aria-pressed={s.panel==='tree'}><Icon id="tree"/></button>
      {search}
      <button className="x-compact-search" aria-label={searchTitle} onClick={()=>panel('search')}><Icon id="search"/></button>
      <button aria-label={t('组合滤镜','Combined filters')} title={panels.filters} aria-pressed={s.panel==='filters'||result.active} onClick={()=>panel('filters')}><Icon id="filter"/><span>{t('滤镜','Filters')}{result.active?' · '+result.hits.length:''}</span></button>
      <button title={panels.views} aria-label={panels.views} aria-pressed={s.panel==='views'} onClick={()=>panel('views')}><Icon id="views"/><span>{t('视图','Views')}</span></button>
      {props.share&&<button aria-label={mode==='atlas'?t('分享地图','Share map'):t('分享公共视图','Share public view')} title={t('分享','Share')} onClick={props.share}><Icon id="share"/><span>{t('分享','Share')}</span></button>}
      <button aria-label={t('沉浸模式','Immersive mode')} title={t('沉浸模式','Immersive mode')} onClick={()=>{x.setImmersive(true);patch({panel:''})}}><Icon id="expand"/></button>
    </>,host)}
    {x.immersive&&<button className="x-exit" onClick={()=>x.setImmersive(false)}>{t('退出沉浸','Exit focus')}</button>}
    {response.error&&<div className="x-notify" role="alert">{t('探索索引读取失败','Exploration unavailable')} <button onClick={response.reload}>{t('重试','Retry')}</button></div>}
    {s.panel&&<aside className="x-panel x-ui" data-panel={s.panel}>
      <header><strong>{panels[s.panel]}</strong><button aria-label={t('关闭面板','Close panel')} onClick={()=>patch({panel:'',query:''})}><Icon id="close"/></button></header>
      <div className={'x-flow '+(s.panel==='search'&&mode==='atlas'?'mcs-atlas-results':'')} key={s.panel}>
        {s.panel==='search'&&<><div className="x-phone-search"><input type="search" aria-label={t('搜索关键词','Keywords')} value={s.query} onChange={e=>patch({query:e.target.value})} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229&&searchRows[0])readSearch(searchRows[0])}} placeholder={searchTitle}/></div>
          {!q?<p><a href={x.hrefFor('/nodes')} target="_blank" rel="noopener noreferrer">{t('浏览公共节点','Browse public nodes')}</a> · <a href={x.hrefFor('/objects')} target="_blank" rel="noopener noreferrer">{t('浏览形式对象','Browse formal objects')}</a></p>:<>{props.searchResults}<h4>{searchRows.length}{displayCount}</h4>{searchRows.length?searchRows.map(n=><EntryRow x={x} key={n.id} n={n} readingOnly choose={()=>readSearch(n)}/>):<p>{t('没有匹配的公共条目。','No matching public entries.')}</p>}</>}</>}
        {s.panel==='results'&&<><h4>{rows.length}{displayCount}</h4>
          {rows.length?rows.map(row):<p>{t('没有匹配项。可重置滤镜。','No results. Reset filters.')}</p>}</>}
        {s.panel==='filters'&&<Filters x={x}/>}
        {s.panel==='selection'&&<>{selected.map(row)}<h4>{t('共同关联','Common connections')}</h4>{db.entries.filter(n=>common.length&&common.every(c=>c.has(n.id))).map(row)}</>}
        {s.panel==='tree'&&<>
          <p>{['ontology','math-object','learning-node'].map(k=>db.entries.filter(n=>n.ref.source===k).length+' '+x.label(k)).join(' · ')}</p>
          {[...group(db.entries,n=>n.field)].map(([f,fields])=><details key={f}><summary>{x.label(f)} · {result.areas.get(f)?.length??0} / {fields.length}</summary>
            {navigateArea&&<button onClick={()=>{navigateArea(f);panel('tree')}}>{t('定位学科','Locate field')}</button>}
            {[...group(fields,n=>n.branch)].map(([b,branch])=><details key={b}><summary>{x.label(b)} · {result.branches.get(b)?.length??0} / {branch.length}</summary>
              {navigateArea&&<button onClick={()=>{navigateArea(b);panel('tree')}}>{t('定位分支','Locate branch')}</button>}
              {[...group(branch,n=>n.topic)].map(([k,topic])=><details key={k}><summary>{x.label(k)} · {topic.filter(n=>result.ids.has(n.id)).length} / {topic.filter(n=>n.body).length} {t('可读','readable')}</summary>{topic.filter(n=>result.ids.has(n.id)).map(row)}</details>)}
            </details>)}
          </details>)}
        </>}
        {s.panel==='views'&&<>
          {props.extra}
          {props.views&&<button className="x-primary" onClick={()=>{panel('views');props.views?.()}}>{t('保存与管理构建图','Manage network views')}</button>}
          <h4>{t('保存在此浏览器','Save in this browser')}</h4>
          <input placeholder={t('输入名称','Name')} value={title} onChange={e=>setTitle(e.target.value)}/>
          <div className="x-actions">{mode!=='build'&&<button disabled={!title.trim()} onClick={()=>save()}>{t('保存视图','Save view')}</button>}
          <button disabled={!title.trim()} onClick={()=>save(true)}>{t('保存滤镜','Save filters')}</button></div>
          {saved.map((v,i)=>v&&(v.mode===mode||v.mode==='filter')&&<div className="x-actions" key={i}>
            <button onClick={()=>{if(v.mode==='filter')patch({filters:v.state.filters,study:v.state.study,anchor:v.state.anchor,mode:v.state.mode,panel:'filters'});else{x.restore(v.state);props.restore?.(v.camera)}}}>{v.title} · {v.mode==='filter'?t('滤镜','Filter'):t('视图','View')}</button>
            <button aria-label={t('删除','Delete')} onClick={()=>{const next=saved.filter((_,j)=>j!==i);try{localStorage.setItem(storeKey,JSON.stringify(next));refresh(next)}catch{x.notify(t('删除失败','Cannot delete'))}}}>×</button></div>)}
          <h4>{t('阅读历史','Reading history')}</h4>{x.past.slice().reverse().map((v,i)=><button key={i} onClick={()=>x.restore({...v,panel:''})}>{db.byId.get(v.reader)?.title}</button>)}
        </>}
        {s.panel==='report'&&db.methods.map(m=><details key={m.id}><summary>{x.locale==='zh'?m.title:m.en} · {m.records.filter(r=>r.kind==='checked').length}</summary>
          {!m.records.some(r=>r.kind==='checked')&&<small>{t('缺少核对段落','No verified passage')}</small>}
          {m.records.map((r,i)=><button key={i} className="x-report" disabled={!db.byId.has(r.target)} onClick={()=>x.open(r.target,'body',r.line)}>{x.pick(kinds[r.kind])} · {db.byId.get(r.target)?.title??r.target}<small>{r.source} {r.line?'L'+r.line:''} {r.gap}</small>{r.role}</button>)}</details>)}
      </div>
      {['filters','selection','results'].includes(s.panel)&&<footer>
        {s.panel==='filters'&&<button onClick={()=>patch({panel:'results'})}>{result.hits.length}{t(' 个节点',' nodes')}{s.filters.method?.length?' · '+matchCount+t(' 个实例',' instances'):''} →</button>}
        <button disabled={!targets.length} className="x-primary" onClick={()=>stage(targets.map(n=>n.id))}>{t('加入构建','Add to build')} · {targets.length}</button>
        {s.panel!=='selection'&&<button onClick={()=>patch({filters:{},query:'',anchor:'',mode:'highlight'})}>{t('全部重置','Reset')}</button>}
      </footer>}
    </aside>}
    {result.active&&!s.panel&&!reader&&<button className="x-summary x-ui" onClick={()=>panel('results')}>{result.hits.length}{t(' 个匹配',' matches')}{s.filters.method?.length?' · '+matchCount+t(' 个实例',' instances'):''} →</button>}
    {reader&&<Reader x={x} entry={reader} locate={locate} add={()=>stage([reader.id])} map={()=>mode==='atlas'?locate(reader.id):goToMap(reader.id)}>{props.readerExtra}</Reader>}
    {hover&&x.hover&&!menu&&<div className="x-hover x-ui" style={{left:Math.max(4,Math.min(innerWidth-274,x.hover.x+16)),top:Math.max(6,Math.min(innerHeight-175,x.hover.y+16))}}>
      <strong>{x.name(hover)}</strong><small>{x.label(hover.type)} · {x.label(hover.ref.source)} · {x.label(hover.body?'body':'empty')}</small><p>{hover.summary}</p></div>}
    {menu&&x.menu&&<div className="x-shade" onClick={()=>x.popup(null)}><div className="x-context x-ui" role="menu" style={{left:Math.max(4,Math.min(innerWidth-224,x.menu.x)),top:Math.max(4,Math.min(innerHeight-355,x.menu.y))}}>
      <strong>{x.name(menu)}</strong>
      {['first','next'].map(k=><button key={k} onClick={()=>patch({anchor:menu.id,filters:{prereq:[k]},panel:'results',reader:'',query:''})}>{x.label(k)}</button>)}
      <button onClick={()=>x.open(menu.id,'methods')}>{t('相关方法','Methods')}</button>
      <button onClick={()=>{patch({panel:''});locate(menu.id)}}>{t('定位所属专题','Locate topic')}</button>
      <button onClick={()=>stage([menu.id])}>{t('加入构建','Add to build')}</button>
      <button onClick={()=>{const url=location.origin+x.hrefFor('/mcs')+'?read='+encodeURIComponent(menu.id);x.setLink(url);navigator.clipboard?.writeText(url).catch(()=>{})}}>{t('复制链接','Copy link')}</button>
    </div></div>}
    {x.preview.length>0&&<div className="x-shade"><section className="x-dialog x-ui" role="dialog" aria-modal="true">
      <h3>{t('加入构建','Add to build')}</h3><p>{t('新增','New')} {newIds.length} · {t('重复','Already in view')} {x.preview.length-newIds.length}</p>
      <div className="x-flow">{x.preview.map(id=><div key={id}>{old.has(id)?'✓':'+'} {db.byId.get(id)?.title} · {x.label(db.byId.get(id)!.ref.source)}</div>)}</div>
      <footer><button autoFocus onClick={()=>x.stage([])}>{t('取消','Cancel')}</button><button className="x-primary" disabled={!newIds.length||old.size+newIds.length>2000} onClick={()=>add(newIds)}>{t('确认加入','Confirm')} · {newIds.length}</button></footer>
      {old.size+newIds.length>2000&&<p>{t('超过 2000 个节点上限','Exceeds 2,000 nodes')}</p>}</section></div>}
    {x.note&&<div className="x-notify" role="status">{x.note}</div>}
    {x.link&&<div className="x-notify"><input aria-label={t('公共链接','Public link')} value={x.link} readOnly onFocus={e=>e.target.select()}/><button onClick={()=>x.setLink('')}>×</button></div>}
  </>
}
