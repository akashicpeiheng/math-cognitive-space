import { fingerprint } from '../../../shared/research-logic.mjs';
import type { ResearchSnapshot } from './assets.ts';
import type { Library } from './branch.ts';
import { verifySavedExploration } from './backup-validation.ts';
import { type Study,detached,readBackup,backupFile,forkStudy,now } from './study.ts';
import { projectSnapshot } from './projection.ts';

export type StudyHeader=Pick<Study,'id'|'title'|'rev'|'updated'|'libraryVersion'> & {runs:number;assets:number};
type PublicIndex={id:string;updated:string; snapshot:ResearchSnapshot};
const dbName='mcs-personal-research';
const tables=['notebooks','index','headers','libraries','settings'];
let opened:Promise<IDBDatabase>|undefined;
function database() {
  if(!opened) {
    opened=new Promise<IDBDatabase>((resolve,reject)=>{
      const r=indexedDB.open(dbName,1);
      r.onupgradeneeded=()=>tables.forEach(t=>r.result.createObjectStore(t));
      r.onblocked=()=>reject(new Error('请先关闭旧版研究页面 · Close the older research tab'));
      r.onerror=()=>reject(r.error);
      r.onsuccess=()=>{
        const db=r.result;
        db.onversionchange=()=>{db.close();opened=undefined;};
        resolve(db);
      };
    }).catch(e=>{opened=undefined; throw e;});
  }
  return opened;
}
const read=<T,>(r:IDBRequest)=>new Promise<T>((resolve,reject)=>{
  r.onsuccess=()=>resolve(r.result as T);
  r.onerror=()=>reject(r.error);
});
function finished(tx:IDBTransaction){
  return new Promise<void>((resolve,reject)=>{
    tx.oncomplete=()=>resolve();
    tx.onabort=tx.onerror=()=>reject(tx.error??new Error('本机保存中断 · Local save aborted'));
  });
}
async function atomic<T>(stores:string[],apply:(tx:IDBTransaction)=>Promise<T>):Promise<T> {
  const tx=(await database()).transaction(stores,'readwrite');
  const complete=finished(tx);
  try {
    const result=await apply(tx);await complete;return result;
  } catch(error){
    try{tx.abort();}catch{/* already aborted */}
    await complete.catch(()=>undefined);
    throw error;
  }
}
const get=async <T,>(store:string,key:string)=>read<T|undefined>((await database()).transaction(store).objectStore(store).get(key));
const all=async <T,>(store:string)=>read<T[]>((await database()).transaction(store).objectStore(store).getAll());
const byDate=(a:{updated:string},b:{updated:string})=>b.updated.localeCompare(a.updated);

/** This is deliberately a different object store from notebooks. Prompt
 * generation, literature search and local AI cannot read a draft through it. */
export async function listResearchSnapshots():Promise<ResearchSnapshot[]> {
  const [records,active]=await Promise.all([all<PublicIndex>('index'),lastStudy()]);
  return records.sort((a,b)=>Number(b.id===active)-Number(a.id===active)||byDate(a,b)).map(r=>r.snapshot);
}
export const listStudies=async()=> (await all<StudyHeader>('headers')).sort(byDate);
export const lastStudy=()=>get<string>('settings','active');
export const libraryByVersion=(key:string)=>get<Library>('libraries',key);
export async function activeLibrary() {
  const version=await get<string>('settings','library');
  return version?libraryByVersion(version):undefined;
}
async function keepLibrary(tx:IDBTransaction,library:Library) {
  const store=tx.objectStore('libraries');
  const previous=await read<Library|undefined>(store.get(library.objectVersion));
  if(previous) {
    if(fingerprint(previous)!==fingerprint(library)) throw new Error('同版本活动库摘要不同 · Conflicting library snapshot');
  } else store.add(library,library.objectVersion);
}
export async function cacheLibrary(library:Library) {
  await atomic(['libraries','settings'],async tx=>{
    await keepLibrary(tx,library);
    tx.objectStore('settings').put(library.objectVersion,'library');
  });
}

export class RevisionConflict extends Error {}
const putStudy=(tx:IDBTransaction,study:Study,snapshot?:ResearchSnapshot,oldCount=0)=>{
  const {id,title,rev,updated,libraryVersion}=study;
  tx.objectStore('notebooks').put(study,id);
  if(snapshot){
    if(snapshot.assets.length) tx.objectStore('index').put({id,updated,snapshot},id);
    else tx.objectStore('index').delete(id);
  }
  const header:StudyHeader={id,title,rev,updated,libraryVersion,runs:study.runs.length,assets:snapshot?.assets.length??oldCount};
  tx.objectStore('headers').put(header,id);
  return header;
};
export async function saveStudy(study:Study,previousRev:number,refreshIndex:boolean,checker?:string) {
  const snapshot=refreshIndex?projectSnapshot(study,checker):undefined;
  return atomic(['notebooks','index','headers','settings'],async tx=>{
    const previous=await read<StudyHeader|undefined>(tx.objectStore('headers').get(study.id));
    if((previous?.rev??0)!==previousRev || study.rev<=previousRev) throw new RevisionConflict('另一个标签页已修改这项研究 · Another tab changed the study');
    const header=putStudy(tx,study,snapshot,previous?.assets);
    tx.objectStore('settings').put(study.id,'active');
    return header;
  });
}
export async function openStudy(id:string) {
  const study=await get<Study>('notebooks',id);
  if(!study) throw new Error('找不到研究 · Study not found');
  const library=await libraryByVersion(study.libraryVersion);
  if(!library) throw new Error('缺少固定版本的形式库 · Missing pinned library');
  await atomic(['settings'],async tx=>{tx.objectStore('settings').put(id,'active');});
  return {library,study:{...study,runs:study.runs.map(r=>r.status==='running'&&!r.local?{...r,status:'paused' as const}:r)}};
}
export async function exportNotebooks(active:Study,library:Library) {
  let studies:Study[]=[active],versions:Library[]=[library];
  try{
    const db=await database();
    const tx=db.transaction(['notebooks','libraries']);
    const [others,available]=await Promise.all([read<Study[]>(tx.objectStore('notebooks').getAll()),read<Library[]>(tx.objectStore('libraries').getAll())]);
    studies=studies.concat(others.filter(s=>s.id!==active.id));
    const wanted=new Set(studies.map(s=>s.libraryVersion));
    versions=versions.concat(available.filter(l=>wanted.has(l.objectVersion) && l.objectVersion!==library.objectVersion));
  }catch(e){
    if(typeof indexedDB!=='undefined') throw e;
  }
  return backupFile(studies,versions);
}
/** A restore creates independent notebooks. Remap internal navigation only.
 * Historical citations, statement versions and source revisions stay exact. */
export function restoreCopies(studies:Study[]):Study[] {
  const copies=studies.map(s=>({...forkStudy(detached(s),s.title,projectSnapshot(s).revision),updated:now(),rev:1}));
  const ids=new Map(studies.map((s,i)=>[s.id,copies[i].id]));
  if (ids.size!==studies.length) throw new Error('研究标识重复 · Duplicate notebook IDs');
  return copies.map((s,i)=>{
    const parent=studies[i].parent;
    return {...s,parent:parent?{...parent,id:ids.get(parent.id)??parent.id}:s.parent,
      runs:s.runs.map(run=>({...run,links:run.links.map(link=>({...link,study:ids.get(link.study)??link.study}))}))};
  });
}
export async function restoreNotebooks(raw:string,progress?:(done:number,total:number)=>void) {
  const {studies,libraries}=readBackup(raw);
  const runs=studies.flatMap(s=>s.runs);
  const total=runs.reduce((n,r)=>n+r.state.history.length,0);
  let done=0;
  progress?.(done,total);
  for(const r of runs){
    await verifySavedExploration(r.state,n=>progress?.(done+n,total));
    done+=r.state.history.length;
  }
  const restored=restoreCopies(studies);
  await atomic(tables,async tx=>{
    for (const library of libraries) await keepLibrary(tx,library);
    for (const study of restored) {
      const h=await read<StudyHeader|undefined>(tx.objectStore('headers').get(study.id));
      if(h) throw new RevisionConflict('本机版本已存在 · Existing revision');
      putStudy(tx,study,projectSnapshot(study));
    }
    tx.objectStore('settings').put(restored[0].id,'active');
  });
  return restored[0].id;
}
