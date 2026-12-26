import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {useApi,formatError} from '../api'
import {Markdown} from '../components/Markdown'
import {MasterContent} from '../components/MasterView'
import {useMasterMode} from '../master-mode'
import type {MasterView} from '../../../shared/master-view.mjs'
import type {Explorer} from './useExplore'
import {kinds,type Entry} from './model'
import {Icon} from './Icon'

type DocumentData={id:string,version:string,contentMarkdown?:string,body?:string,master?:MasterView,formal?:unknown,formalHash?:string,nodeHash?:string,formalStatement?:{tex?:string}}
type Detail={node?:DocumentData,object?:DocumentData,master?:MasterView}
const path=(n:Entry)=>({ontology:'/ontology/nodes/', 'math-object':'/ontology/objects/', 'learning-node':'/learning/nodes/'})[n.ref.source]+encodeURIComponent(n.id)

export function Reader({x,entry:n,locate,add,map,children}:{x:Explorer,entry:Entry,locate:(id:string)=>void,add:()=>void,map:()=>void,children?:ReactNode}){
  const {s,t,db,patch,scroll}=x
  const pane=useRef<HTMLDivElement>(null)
  const drag=useRef({x:0,y:0,width:0})
  const {isMaster,setMode}=useMasterMode()
  const choices=useMemo(()=>{
    const owners=n.scale?[n.id]:n.readings.map(r=>r.from)
    const options=new Map<string,string>()
    if(!n.scale)options.set(n.id,n.readings[0]?.coverage??'object')
    for(const owner of owners)for(const k of db.byId.get(owner)?.readings??[])options.set(k.to,k.coverage)
    return [...options].flatMap(([id,coverage])=>{const item=db.byId.get(id);return item?[{item,coverage}]:[]})
  },[db,n])
  const doc=choices.find(c=>c.item.id===s.document)?.item??choices[0]?.item??n
  const usage=db.usage.get(doc.id)??[]
  const checked=usage.filter(u=>u.kind==='checked')
  const filtered=checked.filter(u=>s.filters.method?.includes(u.method.id))
  const target=x.line||filtered[0]?.line
  const canonical=!!(target||s.tab==='methods')
  const formal=s.tab==='formal'||isMaster&&s.tab==='body'&&n.scale
  const source=formal?n:doc
  const detail=useApi<Detail>(s.tab==='body'||s.tab==='formal'?path(source)+(canonical?'?locale=zh':''):null)
  const record=detail.data?.node??detail.data?.object
  const loaded=record?.id===source.id&&!detail.error&&!detail.loading
  const stale=loaded&&(record.version!==source.ref.version||record.nodeHash!==source.ref.nodeHash||record.formalHash!==source.ref.formalHash)
  const master=record?.master??detail.data?.master
  const body=loaded?(record.contentMarkdown??record.body??'').trim().replaceAll('\r',''):''
  const [hash,setHash]=useState('')
  const lines=useMemo(()=>checked.filter(a=>a.bodyHash===hash&&(x.line===a.line||filtered.includes(a))).map(a=>a.line!),[body,hash,x.line,s.filters.method,doc])
  useEffect(()=>{
    let current=true
    setHash('')
    if(body&&target&&crypto.subtle)crypto.subtle.digest('SHA-256',new TextEncoder().encode(body)).then(buf=>{
      if(current)setHash(Array.from(new Uint8Array(buf),i=>i.toString(16).padStart(2,'0')).join(''))
    })
    return ()=>{current=false}
  },[body,target])
  const [toc,setToc]=useState<string[]>([])
  const go=(el?:Element|null)=>{
    const container=pane.current
    if(el&&container)container.scrollTop+=el.getBoundingClientRect().top-container.getBoundingClientRect().top-26
  }
  useLayoutEffect(()=>{
    const area=pane.current
    if(!area)return
    setToc(Array.from(area.querySelectorAll('.markdown :is(h1,h2,h3,h4)')).map(h=>h.textContent??''))
    if(s.tab==='relations'&&x.relationFocus)go(area.querySelector('[data-focused-relation]'))
    else if(target&&lines.includes(target)&&!isMaster)go(area.querySelector('[data-passage="'+target+'"]'))
    else if(loaded||!['body','formal'].includes(s.tab))area.scrollTop=scroll.current
  },[loaded,doc.id,s.tab,isMaster,hash,target,x.relationFocus])
  function switchTab(tab:string){scroll.current=0;patch({tab})}
  function follow(id:string){if(db.byId.has(id))x.open(id);else x.notify(t('引用失效','Unresolved link'))}
  const entryLink=(id:string)=><button className="x-link" key={id} onClick={()=>follow(id)}>{db.byId.get(id)?.title??id}</button>
  const edges=db.edges.get(n.id)??[],contracts=db.contracts.get(n.id)??[]
  const isFull=s.sheet==='full'
  const title=(a:{title:string,en:string})=>x.locale==='zh'?a.title:a.en
  const badges=usage.filter((u,i)=>usage.findIndex(a=>a.method.id===u.method.id)===i)
  return <aside className="x-reader x-ui" data-atlas-detail={x.mode==='atlas'||undefined} data-sheet={s.sheet} data-reader={n.id}
    style={{'--read-width':s.width+'px'} as React.CSSProperties} aria-label={t('节点阅读','Reader')}>
    <div className="x-handle" role="separator" aria-label={t('调节阅读栏','Resize reader')} tabIndex={0}
      onKeyDown={e=>{if(e.key.startsWith('Arrow'))patch({width:Math.max(310,Math.min(innerWidth*.8,s.width+(e.key==='ArrowLeft'?32:-32)))})}}
      onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,width:s.width};e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&innerWidth>860)patch({width:Math.max(310,Math.min(innerWidth*.8,drag.current.width+drag.current.x-e.clientX))})}}
      onPointerUp={e=>{if(innerWidth<=860){const d=e.clientY-drag.current.y;patch({sheet:d< -25?s.sheet==='small'?'half':'full':d>25?isFull?'half':'small':'half'})}}}/>
    <header>
      <button disabled={!x.past.length} aria-label={t('返回上一篇','Previous reading')} onClick={x.back}><Icon id="back"/></button>
      <button onClick={map} title={t('定位到地图','Locate on map')} aria-label={t('定位到地图','Locate on map')}><Icon id="locate"/></button>
      <button onClick={()=>setMode(isMaster?'normal':'master')} aria-pressed={isMaster}>Master</button>
      <button className="x-primary" onClick={add} title={t('加入构建','Add to build')} aria-label={t('加入构建','Add to build')}><Icon id="plus"/><span>{t('构建','Build')}</span></button>
      <button aria-label={t('放大正文','Expand reading')} onClick={()=>patch({sheet:isFull?'half':'full'})}><Icon id="expand"/></button>
      <button aria-label={t('关闭阅读','Close reader')} onClick={x.close}><Icon id="close"/></button>
    </header>
    <div className="x-heading"><small>{x.pick(n.branchName)}　/　{x.label(n.ref.source)} · {x.label(n.type)}</small>
      <h2>{x.name(n)}</h2><a href={x.hrefFor('/'+({ontology:'nodes','math-object':'objects','learning-node':'learning-nodes'})[n.ref.source]+'/'+encodeURIComponent(n.id))} target="_blank" rel="noopener noreferrer">{t('打开完整详情','Open full details')} ↗</a></div>
    <nav className="x-tabs" aria-label={t('阅读页签','Reader sections')}>{['body','relations','methods','formal'].map((k,i)=><button key={k} aria-pressed={s.tab===k} onClick={()=>switchTab(k)}>{[t('正文','Text'),t('关系','Relations'),t('方法','Methods'),t('形式','Formal')][i]}</button>)}</nav>
    {s.tab==='body'&&<div className="x-chapter">
      {choices.length>1&&<select aria-label={t('切换讲解','Choose reading')} value={doc.id} onChange={e=>{x.mark(0);scroll.current=0;patch({document:e.target.value})}}>
        {choices.map(({item,coverage})=><option key={item.id} value={item.id}>{x.label(item.ref.source)} · {coverage==='chapter'?t('章节','Chapter'):coverage==='related'?t('相关','Related'):t('本对象','Object')} · {x.name(item)}</option>)}</select>}
      {!!toc.length&&<select aria-label={t('目录','Contents')} value="" onChange={e=>go(pane.current?.querySelectorAll('.markdown :is(h1,h2,h3,h4)')[Number(e.target.value)])}><option value="">{t('目录','Contents')}</option>{toc.map((h,i)=><option key={i} value={i}>{h}</option>)}</select>}
    </div>}
    {s.tab==='body'&&!isMaster&&target&&lines.includes(target)&&<div className="x-role">{checked.filter(a=>a.line===target&&(x.line||filtered.includes(a))).map(a=><div key={a.method.id}><b>{title(a.method)}</b> · {a.role}</div>)}</div>}
    <div className="x-flow x-prose" ref={pane} onScroll={e=>{scroll.current=e.currentTarget.scrollTop}}
      onClick={e=>{const a=(e.target as Element).closest('a');if(!a||!a.closest('.markdown')||a.origin!==location.origin)return
        const m=a.pathname.match(/^\/(?:en\/)?(?:nodes|objects|learning-nodes)\/([^/]+)$/)
        if(m){e.preventDefault();try{follow(decodeURIComponent(m[1]))}catch{x.notify(t('无效链接','Invalid link'))}}}}>
      {['body','formal'].includes(s.tab)&&<>
        {detail.error?<p role="alert">{formatError(detail.error)}<button onClick={detail.reload}>{t('重试','Retry')}</button></p>:!loaded?<p role="status">{t('读取中…','Loading…')}</p>:stale?<p role="alert">{t('版本已变化，请刷新索引。','Version changed. Refresh the index.')}<button onClick={x.response.reload}>{t('刷新','Refresh')}</button></p>:
        s.tab==='formal'?<>
          <small>{n.id} · v{n.ref.version}</small>
          {master&&<MasterContent view={master}/>}
          {record.formalStatement?.tex&&<Markdown>{'$$\n'+record.formalStatement.tex+'\n$$'}</Markdown>}
          <details><summary>{t('精确记录','Exact record')}</summary><pre>{JSON.stringify(record.formal??{...record,body:undefined,master:undefined},null,2)}</pre></details>
        </>:isMaster&&master?<MasterContent view={master}/>:<>
          {!n.body?<><p className="x-gap">{n.scale?t('尚无直接讲解。可从成员继续阅读。','No direct reading. Explore members below.'):t('暂无正文，以下为已有摘要。','Summary only. No article yet.')}</p>
            <Markdown>{n.summary}</Markdown>
            <button onClick={()=>switchTab('formal')}>{t('查看形式信息','Inspect formal record')}</button>
            {n.members?.map(id=><div key={id}>{entryLink(id)} · {db.byId.get(id)?.body?t('可读','Readable'):t('查看成员','Members')}</div>)}
          </>:<>
            {target&&hash&&!lines.includes(target)&&<p role="alert">{t('正文定位已失效，待核对。','Passage changed. Review required.')}</p>}

            <Markdown lines={lines}>{body||doc.summary}</Markdown>
          </>}
        </>}
      </>}
      {s.tab==='relations'&&<>
        {n.readings.map(k=>entryLink(k.from===n.id?k.to:k.from))}
        {contracts.filter(r=>r.outputs.includes(n.id)).length>1&&<p>{t('各引入路线可替代，同一路线内前提共同成立。','Choose one route. All inputs within it are joint.')}</p>}
        {contracts.map(r=><section key={r.id}><small>{r.title} · {r.status}</small><div>{r.inputs.map((id,i)=><span key={id}>{i?' + ':''}{entryLink(id)}</span>)} → {r.outputs.map(entryLink)}</div></section>)}
        {edges.filter(r=>r.kind!=='reading').map(r=><section key={r.id} data-focused-relation={r.id===x.relationFocus?r.id:undefined}><small>{x.label(r.kind)} · {r.status} {r.routeId}</small>
          <div>{[...new Set([r.from,...r.premises??[]])].map((id,i)=><span key={id}>{i?' + ':''}{entryLink(id)}</span>)} → {entryLink(r.to)}</div>
          {r.scope&&<p>{r.scope}</p>}{r.direction!=null&&<small>{JSON.stringify(r.direction)}</small>}</section>)}
        {!edges.length&&!contracts.length&&t('暂无登记关系','No registered relations')}
      </>}
      {s.tab==='methods'&&<>
        {n.type==='Method'&&<button onClick={()=>x.distribute(n.id)}>{t('查看方法分布','Explore distribution')}</button>}
        {!badges.length&&<p>{t('本文暂无方法标注。','No method annotations yet.')}</p>}
        {badges.map(({method:m})=><section key={m.id}><h3>{title(m)}</h3>
          {usage.filter(u=>u.method===m).map((u,i)=><div key={i}><small>{x.pick(kinds[u.kind])} · {u.source}</small>
            {u.role&&<button className="x-report" onClick={()=>{setMode('normal');x.mark(u.line!);switchTab('body')}}>{u.role} ↗ L{u.line}</button>}</div>)}
          <button className="x-link" onClick={()=>x.distribute(m.id)}>{t('查看其他学科用法','Across fields')} →</button></section>)}
      </>}
      {s.tab==='body'&&children}
    </div>
  </aside>
}
