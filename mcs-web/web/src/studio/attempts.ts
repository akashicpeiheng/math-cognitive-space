/** Personal records only. An event belongs to its parent exercise, version and route.
 * Older attempts keep their original events without fabricating exposure times.
 */
export type Prior = 'unreported'|'known'|'new'|'uncertain';
type Stage = 'tasks'|'write'|'transfer'|'compare';
type Entry = 'problem'|'reading'|'seen'|'retry'|'preview';

export interface Attempt {
  schema:'mcs-attempt/2'; version:string; route:number; id:string; practice:boolean;
  exercise?:string; entry?:Entry; prior?:Prior;
  stage:Stage; step:number; hints:number[];
  notes:string[]; draft:string; revision:string; reflection:string;
  history:{
    id?:string; event:string; at:string; step:number; note?:string;
    stage?:Stage; hints?:number[];
  }[];
}

export function start(exercise:string,version:string,route:number,entry:Entry):Attempt {
  return {schema:'mcs-attempt/2',exercise,version,route,entry,prior:'unreported',
    practice:entry!=='problem',id:crypto.randomUUID(),stage:'tasks',step:0,
    hints:[],notes:[],draft:'',revision:'',reflection:'',history:[]};
}

export function reviseAttempt(a:Attempt,next:Partial<Attempt>,event?:string,note?:string):Attempt {
  const updated={...a,...next};
  if(event)updated.history=[...a.history,{id:crypto.randomUUID(),event,step:a.step,stage:a.stage,
    at:new Date().toISOString(),hints:updated.hints.slice(),note}];
  return updated;
}

function decode(raw:string,ref:Attempt):Attempt|undefined {
  try {
    const v=JSON.parse(raw);
    if(v?.schema===ref.schema && v.route===ref.route && v.version===ref.version
      && (v.exercise===undefined || v.exercise===ref.exercise)
      && (v.prior===undefined || ['unreported','known','new','uncertain'].includes(v.prior))
      && ['tasks','write','transfer','compare'].includes(v.stage)
      && Number.isSafeInteger(v.step) && v.step>=0 && v.step<16
      && typeof v.practice==='boolean' && [v.id,v.draft,v.revision,v.reflection].every(x=>typeof x==='string')
      && (!['transfer','compare'].includes(v.stage)||v.draft.trim())
      && (v.stage!=='compare'||v.revision.trim())
      && Array.isArray(v.notes) && v.notes.every((x:unknown)=>x===null||typeof x==='string')
      && Array.isArray(v.hints) && v.hints.every((x:number|null)=>x===null||Number.isInteger(x)&&x>=0)
      && Array.isArray(v.history) && v.history.every((h:Attempt['history'][number])=>
        typeof h?.event==='string' && typeof h.at==='string' && Number.isSafeInteger(h.step)))return v;
  } catch { /* Preserve unreadable originals. */ }
}

export function resume(slot:string,blank:Attempt) {
  try {
    const raw=localStorage.getItem(slot);
    const value=raw===null?blank:decode(raw,blank);
    if(value)return {value,raw};
  } catch { /* No storage. Allow work in memory and personal export. */ }
  return {value:blank,raw:undefined};
}

// Restrict history to one profile, exercise, exact version and route. Never merge into a new attempt.
export function archived(slot:string,ref:Attempt):Attempt[] {
  const found:Attempt[]=[];
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(!key?.startsWith(slot+':'))continue;
    const past=decode(localStorage.getItem(key)??'',ref);
    if(past && past.stage==='compare' && past.id!==ref.id && key===slot+':'+past.id)found.push(past);
  }
  const time=(a:Attempt)=>a.history.at(-1)?.at??'';
  return found.sort((a,b)=>time(b).localeCompare(time(a)));
}
