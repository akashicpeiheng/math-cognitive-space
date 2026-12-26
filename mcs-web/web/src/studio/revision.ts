import type { Design } from './types.ts';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

/** Return every task whose decision must be checked again. Dependencies are
 * explicit. A topic, shared notation or display order does not add dependencies. */
export function staleTasks(prior:Design,next:Design) {
  const touched=new Set<string>();
  function diff<T extends {id:string}>(a:T[],b:T[],mark:(x:T)=>void) {
    for(const x of a)if(!same(x,b.find(y=>y.id===x.id)))mark(x);
  }
  for(const [a,b] of [[prior,next],[next,prior]]){
    diff(a.tasks,b.tasks,q=>touched.add(q.id));
    diff(a.routes,b.routes,r=>r.order.forEach(id=>touched.add(id)));
  }
  const all=[...next.tasks,...prior.tasks];
  for(let n=-1;n!==touched.size;){
    n=touched.size;
    for(const q of all)if(q.needs?.some(id=>touched.has(id)))touched.add(q.id);
  }
  return touched;
}

export function revise(prior:Design,next:Design):Design {
  const reset=['challenge','target','background','answer'].some(k=>!same(prior[k],next[k]));
  const dirty=staleTasks(prior,next);
  // Raw imports can reorder tasks without permuting the columns in each witness.
  // Never apply an old decision to a different task by its numeric position.
  const keep=prior.tasks.filter(t=>next.tasks.some(q=>q.id===t.id));
  if(keep.some((q,i)=>q.id!==next.tasks[i]?.id))next.tasks.forEach(q=>dirty.add(q.id));
  if(!reset&&!dirty.size)return next;
  return {...next,choices:next.choices.map(c=>({...c,
    bridge:reset&&c.id!==next.target?'unknown':c.bridge,
    witnesses:Object.fromEntries(Object.entries(c.witnesses).map(([k,v])=>[
      k,next.tasks.map((q,i)=>reset||dirty.has(q.id)?'?':v[i]??'?').join(''),
    ]))}))};
}

// Structural edits always supply complete, position-correct rows even while the
// author has not yet given semantics to the new task.
function fresh(rows:{id:string}[],prefix:string) {
  let i=1;
  while(rows.some(r=>r.id===prefix+i))i++;
  return prefix+i;
}
export function addExperiment(study:Design,route:number) {
  const id=fresh(study.tasks,'task');
  const tasks=[...study.tasks,{id,title:'',ask:'',purpose:'',hints:[''],needs:[]}];
  const routes=route<0?[...study.routes,{id:fresh(study.routes,'route'),entry:'',order:[id]}]:
    study.routes.map((r,i)=>i===route?{...r,order:[...r.order,id]}:r);
  return revise(study,{...study,tasks,routes});
}

export function removeExperiment(study:Design,task:string) {
  const i=study.tasks.findIndex(q=>q.id===task);
  if(i<0||study.tasks.length===1||study.tasks.some(q=>q.needs?.includes(task)))return study;
  const tasks=study.tasks.filter(q=>q.id!==task);
  const routes=study.routes.map(r=>({...r,order:r.order.filter(k=>k!==task)})).filter(r=>r.order.length);
  const choices=study.choices.map(c=>({...c,
    witnesses:Object.fromEntries(Object.entries(c.witnesses).map(([k,v])=>[k,v.slice(0,i)+v.slice(i+1)]))}));
  return revise(study,{...study,tasks,routes,choices});
}
