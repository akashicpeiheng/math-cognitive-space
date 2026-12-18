import type { OntologyRef } from '../../../shared/network-workspace.mjs'
export type Pair = {zh:string,en:string}
export type Entry = {
  id:string,ref:OntologyRef,title:string,zh:string,en?:string,summary:string,summaryEn?:string,aliases?:string[],
  field:string,fieldName:Pair,branch:string,branchName:Pair,topic:string,topicEn:string,msc:string[],
  type:string,scale?:string,members?:string[],body:boolean,explained:boolean,evidence:string[],
  readings:{from:string,to:string,coverage:string}[]
}
export type RecordKind = 'checked'|'demo'|'applicable'|'material'|'lead'
export type Instance = {target:string,kind:RecordKind,line?:number,role?:string,bodyHash?:string,source:string,gap?:string}
export type Method = {id:string,title:string,en:string,study:boolean,records:Instance[]}
export type Edge = {id:string,kind:string,from:string,to:string,scope?:string,status?:string,routeId?:string,premises?:string[],direction?:unknown}
export type Route = {id:string,title:string,kind:string,inputs:string[],outputs:string[],status?:string}
export type Index = {version:string,objectVersion:string,learningVersion:string,entries:Entry[],methods:Method[],relations:Edge[],routes:Route[]}
export type Filters=Record<string,string[]>
export type Snapshot = {
  filters:Filters, mode:'highlight'|'only'|'heat', selected:string[], reader:string, document:string, tab:string,
  scroll:number,width:number, sheet:'half'|'full'|'small',panel:string,study:boolean,anchor:string,query:string
}
export const defaults:Snapshot={filters:{},mode:'highlight',selected:[],reader:'',document:'',tab:'body',scroll:0,width:478,sheet:'half',panel:'',study:false,anchor:'',query:''}
export const kinds:Record<RecordKind,Pair>={
  checked:{zh:'正文已核对',en:'Verified passages'},demo:{zh:'登记示例',en:'Registered examples'},
  applicable:{zh:'适用对象',en:'Applicable to'},material:{zh:'依赖材料',en:'Materials'},lead:{zh:'待核对线索',en:'Pending review'}
}
export const labels:Record<string,Pair>=Object.fromEntries(Object.entries({
  ontology:'公共节点|Public node','math-object':'正式对象|Formal object','learning-node':'公共讲解|Public reading',
  Concept:'概念|Concept',Claim:'命题|Claim',Proof:'证明|Proof',Problem:'问题|Problem',Example:'例子|Example',
  Counterexample:'反例|Counterexample',Method:'方法|Method',Theory:'理论|Theory',Symbol:'符号|Symbol',Reading:'讲解|Reading',
  MisconceptionPattern:'误区|Misconception',Construction:'构造|Construction',definition:'定义|Definition',
  body:'有正文|With text',empty:'仅有摘要|Summary only',explained:'已有公共讲解|Public reading',gap:'缺少讲解|No public reading',
  first:'一阶先修|Immediate',hard:'全部硬先修|All required',soft:'建议先修|Suggested',next:'后续节点|Successors',
  uses:'应用对象|Applications',tools:'使用的工具|Tools',cross:'跨学科应用|Across fields',reading:'讲解对应|Reading links',
  bridge:'桥梁|Bridge',crossDomain:'跨领域|Cross-domain',noteReference:'笔记引用|Note references',route:'引入路线|Introduction',
  source:'来源|Sources',field:'学科|Fields',branch:'分支|Branches',topic:'专题|Topics',msc:'MSC|MSC',type:'节点类型|Types',
  content:'内容覆盖|Coverage',scale:'数学尺度|Scales',prereq:'先修与后续|Prerequisites',app:'应用|Applications',relation:'关系|Relations',evidence:'证据|Evidence',
  PROOF:'已证明 · PROOF|PROOF',REF:'引用 · REF|REF',DEF:'定义 · DEF|DEF',ILLUSTRATION:'示例 · ILLUSTRATION|ILLUSTRATION',
  'NOT-CLAIMED':'未声明 · NOT-CLAIMED|NOT-CLAIMED',pending:'待验证|Pending',methodUse:'方法使用|Method use'
}).map(([k,v])=>{const [zh,en]=v.split('|');return [k,{zh,en}]}))
export function toggle(a:string[],id:string){return a.includes(id)?a.filter(i=>i!==id):[...a,id]}
export const group = <T>(rows:T[],key:(n:T)=>string)=>{
  const map=new Map<string,T[]>()
  for (const n of rows){const k=key(n);if(!map.has(k))map.set(k,[]);map.get(k)!.push(n)}
  return map
}
export function prepare(index?:Index|null){
  const entries=index?.entries??[],methods=index?.methods??[],relations=index?.relations??[],routes=index?.routes??[]
  const byId=new Map(entries.map(n=>[n.id,n]))
  const edges=new Map<string,Edge[]>(),contracts=new Map<string,Route[]>()
  const associations=methods.flatMap(m=>m.records.map(r=>({...r,method:m})))
  const usage=group(associations,x=>x.target)
  const attach=<T>(map:Map<string,T[]>,id:string,value:T)=>{if(!map.has(id))map.set(id,[]);map.get(id)!.push(value)}
  for(const e of relations)for(const id of new Set([e.from,e.to,...e.premises??[]]))attach(edges,id,e)
  for(const r of routes)for(const id of new Set([...r.inputs,...r.outputs]))attach(contracts,id,r)
  function neighbors(id:string){
    return new Set([...(edges.get(id)??[]).flatMap(e=>[e.from,e.to,...e.premises??[]]),...(contracts.get(id)??[]).flatMap(r=>[...r.inputs,...r.outputs])].filter(k=>k!==id))
  }
  const facets=new Map(entries.map(n=>{
    const es=edges.get(n.id)??[],rs=contracts.get(n.id)??[]
    const apps=es.filter(e=>e.kind==='application')
    return [n.id,{
      source:[n.ref.source],field:[n.field],branch:[n.branch],topic:[n.topic],msc:n.msc,type:[n.type,...rs.some(r=>r.outputs.includes(n.id)&&r.kind==='definition')?['definition']:[]],
      content:[n.body?'body':'empty',n.explained?'explained':'gap'],scale:n.scale?[n.scale]:[],
      relation:[...es.map(e=>e.kind),...rs.map(r=>r.kind)],
      app:[...apps.some(e=>e.to===n.id)?['uses']:[],...apps.some(e=>e.from===n.id)?['tools']:[],...apps.some(e=>byId.get(e.from)?.field!==byId.get(e.to)?.field)?['cross']:[]],
      evidence:Array.from(new Set([...n.evidence,...es.map(e=>e.status),...rs.filter(r=>r.outputs.includes(n.id)).map(r=>r.status)].filter(Boolean) as string[]))
    } as Filters]
  }))
  const options:Filters={prereq:['first','hard','soft','next']}
  for(const f of facets.values())for(const [key,values] of Object.entries(f)){
    options[key]??=[]
    for(const v of values)if(!options[key].includes(v))options[key].push(v)
  }
  const names:Record<string,Pair>={}
  for(const n of entries){names[n.field]=n.fieldName;names[n.branch]=n.branchName;names[n.topic]={zh:n.topic,en:n.topicEn}}
  // One route has joint inputs. Only requirements common to all alternatives
  // (including their own ancestors) can be counted as unavoidable.
  function upstream(id:string,seen=new Set<string>()):Set<string>{
    if(seen.has(id))return new Set()
    const next=new Set(seen).add(id)
    const expand=(ids:string[])=>new Set(ids.flatMap(i=>[i,...upstream(i,next)]))
    const fixed=expand((edges.get(id)??[]).filter(e=>!e.routeId&&e.kind==='hardPrereq'&&e.to===id).map(e=>e.from))
    const choices=(contracts.get(id)??[]).filter(r=>r.outputs.includes(id)).map(r=>expand(r.inputs))
    for(const i of choices[0]??[])if(choices.every(c=>c.has(i)))fixed.add(i)
    fixed.delete(id)
    return fixed
  }
  return {entries,byId,methods,edges,contracts,usage,facets,options,names,neighbors,upstream,associations,relations}
}
export function evaluate(db:ReturnType<typeof prepare>,filters:Filters,anchor:string){
  const {contracts,edges}=db,prereq=new Set<string>()
  const tasks=contracts.get(anchor)??[],links=edges.get(anchor)??[]
  for(const op of filters.prereq??[]){
    if(op==='hard'){for(const i of db.upstream(anchor))prereq.add(i); continue}
    for(const r of tasks)if(op==='next'?r.inputs.includes(anchor):op==='first'&&r.outputs.includes(anchor))
      for(const i of op==='next'?r.outputs:r.inputs)prereq.add(i)
    for(const e of links){
      if(op==='next'&&e.from===anchor&&['hardPrereq','softPrereq','application','deduction'].includes(e.kind))prereq.add(e.to)
      if(e.to===anchor&&((op==='soft'&&e.kind==='softPrereq')||(op==='first'&&e.kind==='hardPrereq')))prereq.add(e.from)
    }
  }
  const keys=Object.keys(filters).filter(k=>filters[k]?.length&&!['method','status'].includes(k))
  const base=db.entries.filter(n=>keys.every(k=>k==='prereq'?prereq.has(n.id):filters[k].some(v=>db.facets.get(n.id)?.[k]?.includes(v))))
  const baseIds=new Set(base.map(n=>n.id))
  const status=filters.status??['checked']
  const possible=db.associations.filter(a=>baseIds.has(a.target)&&status.includes(a.kind))
  const instances=possible.filter(a=>!filters.method?.length||filters.method.includes(a.method.id))
  const targets=new Set(instances.map(i=>i.target))
  const hits=filters.method?.length?base.filter(n=>targets.has(n.id)):base
  const ids=new Set(hits.map(n=>n.id))
  return {hits,ids,instances,possible,active:Boolean(keys.length||filters.method?.length),areas:group(hits,n=>n.field),branches:group(hits,n=>n.branch)}
}
