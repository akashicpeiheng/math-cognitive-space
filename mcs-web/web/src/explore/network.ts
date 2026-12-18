import type { NetworkGraph, RelationEdge } from '../network'
import type { NodeSummary } from '../types'
import type { OntologyRef } from '../../../shared/network-workspace.mjs'
import type { Index,Snapshot } from './model'
import {prepare} from './model'

// Never feed method annotations, presentation links or alternative L routes
// into the prerequisite graph. They participate only in the display layer.
export function mixedPublicGraph(graph:NetworkGraph,index:Index):NetworkGraph {
  const nodes=[...graph.nodes],known=new Set(nodes.map(n=>n.id))
  const displayEdges:RelationEdge[]=[]
  for(const n of index.entries){
    if(known.has(n.id))continue
    nodes.push({id:n.id,title:n.title,version:n.ref.version,summary:n.summary,contentRefData:n.ref,
      construct:n.type==='Claim'?'Claim':'Concept',roles:[],discipline:n.branchName.zh,case:n.ref.source,
      hasContent:n.body,evidenceStatus:n.evidence[0]??null,actionCount:0,relationCount:0,evidenceCount:0} as NodeSummary)
  }
  for(const e of index.relations){
    if(known.has(e.from)&&known.has(e.to))continue
    const joint=e.premises?.length?' · AND '+e.premises.join(' + '):''
    displayEdges.push({source:'relation',id:e.id,kind:e.kind,from:e.from,to:e.to,witnessStatus:e.status??'NOT-CLAIMED',
      scope:(e.scope??'')+joint+(e.routeId?' · '+e.routeId:''),scaling:e.kind==='scaling'?e.direction as RelationEdge['scaling']:null})
  }
  for(const m of index.methods)if(!m.study)for(const a of m.records)if(a.kind==='checked'&&a.target!==m.id)
    displayEdges.push({source:'relation',id:'method/'+m.id+'/'+a.target+'/'+a.line,kind:'methodUse',from:m.id,to:a.target,
      witnessStatus:'ILLUSTRATION',scope:a.role??'',scaling:null})
  return {...graph,nodes,displayEdges}
}
export function samePin(a:OntologyRef,b?:OntologyRef){
  return !!b&&a.source===b.source&&a.id===b.id&&a.version===b.version&&a.formalHash===b.formalHash&&a.nodeHash===b.nodeHash&&(!a.contentHash||a.contentHash===b.contentHash)
}
export function publicSnapshot(db:ReturnType<typeof prepare>,state:Snapshot){
  const allowed=(id:string)=>db.byId.has(id)
  const filters=Object.fromEntries(Object.entries(state.filters).map(([k,list])=>[k,list.filter(v=>k==='method'?db.methods.some(m=>m.id===v):k==='status'?['checked','lead','material','demo','applicable'].includes(v):db.options[k]?.includes(v))]))
  return {...state,filters,selected:state.selected.filter(allowed),reader:allowed(state.reader)?state.reader:'',
    document:allowed(state.document)?state.document:'',anchor:allowed(state.anchor)?state.anchor:'',panel:'',query:''}
}
type Point={x:number,y:number}
export function shareNetwork(db:ReturnType<typeof prepare>,state:Snapshot,ids:Set<string>,placements:Record<string,Point>,camera:Point&{scale:number}){
  const url=new URL(location.pathname,location.origin)
  const entries=Array.from(ids).flatMap(id=>db.byId.get(id)??[])
  const publicIds=entries.map(n=>n.id)
  const payload={refs:entries.map(n=>n.ref),camera,placements:Object.fromEntries(publicIds.flatMap(id=>placements[id]?[[id,placements[id]]]:[])),
    explore:publicSnapshot(db,state)}
  url.hash=new URLSearchParams({nodes:publicIds.join(','),public:JSON.stringify(payload)}).toString()
  return url.href
}
