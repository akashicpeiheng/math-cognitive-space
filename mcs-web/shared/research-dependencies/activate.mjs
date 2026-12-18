import {pair,useId} from './compile.mjs';
import {atLocation,below} from './state.mjs';

function bucket(map,key,value) {
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(value);
}

/** Traverse the actual proof DAG. Joining two paths merely because they visit
 * the same object would turn a use of the first conjunct into a dependency on
 * the second. Only a genuinely unlocated edge widens to the whole endpoint. */
export function dependencyWalker(network,{key,overlaps,expand}) {
  const {dependencies:state,edges,positions,declarations}=network;
  const {index}=state;
  const sites=new Map(positions.map(p=>[p.id,p]));
  const nodes=new Map(index.nodes.map(n=>[n.id,n]));
  const typed=new Map(),forward=new Map(),loose=new Map(),positioned=new Map();
  const paired=new Set(index.covered.map(r=>pair(r.from,r.to)));
  const terminals=new Set(index.relations.map(r=>r.id));
  const proofs=new Set(index.groups.map(g=>g.proofId));
  const model=index.model;
  for(const n of index.nodes)for(const input of n.inputs)bucket(forward,input,n);
  for(const e of edges){
    if(e.sourceNode)typed.set(e.id,e);
    if(e.dependency||!e.propagates||terminals.has(e.id))continue;
    if(e.kind==='deduction'&&proofs.has(e.proofId))continue;
    if(!e.useKind&&(e.kind==='reference'||e.kind==='use')&&paired.has(pair(e.from.id,e.to.id)))continue;
    // The older optional metric expansion records an aggregate manual link
    // along with the three actual uses. The aggregate cannot carry smoothness.
    if(model?.aggregate===e.id)continue;
    bucket(sites.has(e.definitionId)?positioned:loose,e.from.id,e);
  }
  const at=(ref,p)=>atLocation(state,positions,declarations,ref.id,p);

  return function traverse(starts,locations,selected,scopeIds,record=true) {
    const roots=new Set(),events=new Map(),entered=new Map(),queue=[];
    const reached=new Map(),adjacency=new Map(),used=new Set(),indirect=new Set();
    const scope=scopeIds&&new Set(scopeIds);
    const witnesses=new Map(),cursors=new Set(),incoming=new Map(),startSites=new Map();
    const bySource=new Map();
    for(const id of selected??[]){
      const node=nodes.get(id);
      if(node)bucket(bySource,node.objectId,id);
    }
    function scan(ref,path,depth,focus,sources) {
      if(!positioned.has(ref.id))return;
      if(record&&!depth)bucket(startSites,key(ref),focus?.id);
      const k=focus?.id??key(ref);
      if(cursors.has(k))return;
      cursors.add(k);
      queue.push({ref,path,depth,cursor:{focus,sources}});
    }
    const here=id=>sites.get(state.current[id]?.id);
    function enter(ref,path,ids,link,depth,focus,sources) {
      const k=key(ref);
      if(link)indirect.add(k);
      if(!reached.has(k)){
        reached.set(k,ref);
        adjacency.set(k,new Map());
        queue.push({ref,path,depth});
      }
      if(link&&!link.sourceNode)scan(ref,path,depth,focus,ids);
      for(const id of ids){
        if(!nodes.has(id))continue;
        if(record&&sources)for(const source of sources)if(id!==source)bucket(incoming,id,source);
        if(!link)roots.add(id);
        else if(!link.sourceNode)bucket(entered,id,link.id);
        if(events.has(id))continue;
        events.set(id,depth);
        queue.push({ref,id,path,depth});
      }
    }
    for(const ref of starts){
      const edits=locations.get(key(ref));
      const ids=selected===undefined?(edits?.flatMap(p=>at(ref,p))??at(ref)):bySource.get(ref.id)??[];
      const path={objects:[ref.id],edges:[],outsideScope:false,uncertain:false};
      enter(ref,path,ids,undefined,0);
      if(!positioned.has(ref.id))continue;
      // Project the edited occurrence, including a subterm inside a leaf.
      // A clause preview or a cumulative branch may have no cursor of its own.
      if(ids.length&&selected!==undefined){
        for(const id of ids){
          const site=here(id);
          const paths=edits?.filter(p=>p&&site&&below(p.path,site.path));
          if(paths?.length)for(const p of paths)scan(ref,path,0,p,ids);
          else scan(ref,path,0,site,[id]);
        }
      }else for(const p of edits??[null])scan(ref,path,0,p,p?at(ref,p):ids);
    }
    function follow({ref,path,depth,cursor},edge,target,ids,focus,sources){
      used.add(edge);
      if(record)bucket(adjacency.get(key(ref)),key(target),{
        target,edge,located:!!cursor,from:cursor?.focus?.id,to:focus?.id,
      });
      const next={objects:[...path.objects,target.id],edges:[...path.edges,edge.id],
        outsideScope:path.outsideScope||!!(scope&&!scope.has(target.id)),
        uncertain:path.uncertain||['whole','manual'].includes(edge.precision)||edge.kind==='application'};
      const k=pair(ref.id,target.id);
      if(record&&!path.objects.includes(target.id)&&(!witnesses.has(k)||witnesses.get(k).edges.length>next.edges.length))
        witnesses.set(k,next);
      enter(target,next,ids,edge,depth+1,focus,sources);
    }
    // One event per declaration, per registered use and per exact address.
    // Keep every activated input, including those reached by a longer route.
    for(let i=0;i<queue.length;i++){
      const task=queue[i],{ref,id,path,depth,cursor}=task;
      if(id){
        if(depth&&!entered.has(id))scan(ref,path,depth,here(id),[id]);
        for(const n of forward.get(id)??[]){
          if(n.objectId===ref.id){
            if(!events.has(n.id)){
              events.set(n.id,depth+1);
              queue.push({ref,id:n.id,path,depth:depth+1});
            }
          }else{
            const e=typed.get(useId(id,n.id));
            if(e)follow(task,e,e.to,[n.id]);
          }
        }
        continue;
      }
      for(const edge of (cursor?positioned:loose).get(ref.id)??[]){
        if(!overlaps(ref,edge.from))continue;
        const def=sites.get(edge.definitionId),p=cursor?.focus;
        if(def&&p&&!below(p.path,def.path)&&!below(def.path,p.path))continue;
        const sources=cursor?.sources.filter(id=>{
          const a=here(id);
          return !a||!def||below(a.path,def.path)||below(def.path,a.path);
        });
        for(const target of expand(edge.to)){
          let focus=sites.get(edge.positionId);
          // When F ∧ G is copied as one term, a use of F travels to the
          // corresponding left child, never to every other part of the copy.
          if(focus&&def&&p&&edge.precision==='position'&&!edge.argumentId&&below(p.path,def.path)){
            focus=sites.get(focus.revision+'#'+focus.path+p.path.slice(def.path.length))??focus;
          }
          let ids=at(target,focus);
          if(edge.id===model?.detail){
            // The typed subuses below replace this aggregate. Retain the
            // original evidence in the relationship inspector.
            used.add(edge);
            continue;
          }
          const link=model?.direct[edge.id];
          if(link){
            if(!events.has(link.input))continue;
            ids=(forward.get(link.clause)??[]).filter(n=>n.objectId===target.id).map(n=>n.id);
          }
          follow(task,edge,target,ids,focus,sources);
        }
      }
    }
    const affected=record?[...events].map(([id,depth])=>({id,depth,
      via:[...new Set([...nodes.get(id).inputs,...incoming.get(id)??[]].filter(k=>events.has(k)))],
      entered:[...new Set(entered.get(id))]})):[];
    const relations=record?index.relations.flatMap(r=>{
      const via=r.inputs.filter(x=>events.has(x));
      return via.length?[{id:r.id,via}]:[];
    }):[];
    const trace={version:index.version,roots:[...roots],affected,relations};
    return {reached,adjacency,startSites,used,indirect,trace,events,witnesses:[...witnesses.values()]};
  };
}

