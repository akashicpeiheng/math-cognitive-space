import type {AtlasNode} from '../../../shared/mcs-atlas.mjs'
import {group,type Entry} from './model'
import type {Explorer} from './useExplore'
type Box={x:number,y:number,w:number,h:number}
const center=(b:Box)=>({x:b.x+b.w/2,y:b.y+b.h/2})
function grid(b:Box,count:number,index:number){
  const cols=Math.max(1,Math.ceil(Math.sqrt(count*b.w/b.h*.58)))
  const rows=Math.ceil(count/cols)
  const w=b.w/cols,h=b.h/rows
  const x=b.x+(index%cols+(cols-Math.min(cols,count-Math.floor(index/cols)*cols))/2)*w
  return {x,y:b.y+Math.floor(index/cols)*h,w,h}
}
export function shelves(entries:Entry[],atlas:{byId:Record<string,AtlasNode>}){
  const topics: Array<{box:Box,title:string,branch:string,entries:Entry[]}>=[]
  const positions=new Map<string,Box>()
  for(const [branch,list] of group(entries.filter(n=>!n.scale),n=>n.branch)){
    const b=atlas.byId[branch]
    if(!b)continue
    // A separate reading layer. Formal object geometry never depends on these cells.
    const sets=[...group(list,n=>n.topic)]
    sets.forEach(([title,items],i)=>{
      const box=grid({x:b.x+b.w*.06,y:b.y+b.h*.1,w:b.w*.88,h:b.h*.8},sets.length,i)
      topics.push({box,title,branch,entries:items})
      items.forEach((n,j)=>positions.set(n.id,grid(box,items.length,j)))
    })
  }
  return {topics,positions}
}
export function overviewDots(nodes:Entry[],x:Explorer,cx:number,cy:number,w:number,h:number,color:string){
  if(!nodes.length)return null
  return <g pointerEvents="none" aria-hidden="true">{nodes.map((n,i)=>{
    const a=i*2.39996323,r=.2+.27*Math.sqrt((i+.5)/nodes.length),match=x.result.active&&x.result.ids.has(n.id)
    return <circle key={n.id} cx={cx+Math.cos(a)*w*r} cy={cy+Math.sin(a)*h*r} r={match?3.6:n.scale?1.95:1.35}
      opacity={match?.96:x.result.active?.09:n.body?.48:.23} fill={match?'var(--accent)':color} stroke={match?'var(--surface)':'none'}/>
  })}</g>
}
export function AtlasLayer({layout,x,branch,camera,size,jump,moved}:{layout:ReturnType<typeof shelves>,x:Explorer,branch:string,
  camera:{x:number,y:number,scale:number},size:{width:number,height:number},jump:(box:Box)=>void,moved:()=>boolean}){
  const screen=(b:Box)=>({x:b.x*camera.scale+camera.x,y:b.y*camera.scale+camera.y,w:b.w*camera.scale,h:b.h*camera.scale})
  const visible=(b:Box)=>b.x+b.w>0&&b.x<size.width&&b.y+b.h>0&&b.y<size.height
  const topics=layout.topics.filter(k=>k.branch===branch&&visible(screen(k.box)))
  const cells=new Map<string,Box>()
  const only=x.result.active&&x.s.mode==='only'
  const groups=topics.map(({title,box,entries})=>{
    const b=screen(box),c=center(b),hits=entries.filter(n=>x.result.ids.has(n.id))
    if(only&&!hits.length)return null
    const expanded=b.w>size.width*.68&&b.h>size.height*.48||topics.length===1||b.w>500&&b.h>370
    const cell=screen(layout.positions.get(entries[0].id)!)
    if(expanded)for(const n of entries){
      const place=screen(layout.positions.get(n.id)!)
      if(visible(place)&&(!only||x.result.ids.has(n.id)))cells.set(n.id,place)
    }
    const w=Math.min(b.w-4,220),h=Math.min(b.h-2,82)
    return <g key={title}>
      {!expanded&&overviewDots(entries,x,c.x,c.y,b.w,b.h,'var(--ink-soft)')}
      {!expanded&&w>35&&h>25?<foreignObject x={c.x-w/2} y={c.y-h/2} width={w} height={h}>
        <button className="x-topic" data-hit={hits.length>0} onClick={()=>!moved()&&jump(box)}>{x.label(title)}
          <small>{x.result.active?`${hits.length} / `:''}{entries.length} {x.t('项','items')} · {entries.filter(n=>n.body).length} {x.t('篇有正文','with text')}</small></button>
      </foreignObject>:expanded&&b.y>-40?<text className="x-topic-title" x={c.x} y={Math.max(b.y-8,22)} textAnchor="middle">{x.label(title)} · {x.result.active?`${hits.length} / `:''}{entries.length}</text>:null}
    </g>
  })
  const edges=x.db.relations.filter(r=>cells.has(r.from)&&cells.has(r.to)&&(x.selected.has(r.from)||x.selected.has(r.to)))
  return <g className="x-shelves">
    {groups}
    {edges.map(e=>{const a=center(cells.get(e.from)!),b=center(cells.get(e.to)!)
      return <line key={e.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent)" strokeWidth={1.6} opacity={.7} strokeDasharray={e.kind==='reading'?'4 4':undefined}/>})}
    {[...cells].map(([id,b])=>{
      const n=x.db.byId.get(id)!,hit=x.result.ids.has(id),c=center(b),selected=x.selected.has(id)
      const width=Math.min(182,b.w-3),h=Math.min(82,b.h-3)
      if(width<10||h<10)return null
      return <foreignObject key={id} x={c.x-width/2} y={c.y-h/2} width={width} height={h}>
        <button className="x-point" data-map-entry={id} data-type={n.type} data-body={n.body} data-source={n.ref.source} data-hit={hit&&x.result.active} aria-pressed={selected}
          data-heat={x.s.mode==='heat'&&hit&&x.result.active} style={{opacity:hit||selected?1:.3}} title={x.name(n)}
          {...x.events(id)} onClick={e=>{if((e.detail&&moved())||x.suppress.current>Date.now())return
            if(e.ctrlKey||e.metaKey)x.multi(id);else x.open(id)
          }}><i/>{width>=54&&h>35&&<strong>{x.name(n)}</strong>}{width>=95&&h>65&&<small>{x.label(n.type)}{n.evidence[0]?' · '+n.evidence[0]:''}{!n.body?' · '+x.t('仅摘要','Summary'):''}</small>}
            {width>=150&&h>=80&&n.summary&&<em>{n.summary}</em>}</button>
      </foreignObject>
    })}
  </g>
}
