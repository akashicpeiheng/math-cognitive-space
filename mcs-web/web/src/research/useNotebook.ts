import { useEffect,useRef,useState } from 'react';
import { api } from '../api';
import {noteCountermodels,retainRevisions} from './projection';
import type { Library,Lang } from './branch';
import { type Study,createStudy,now,forkStudy } from './study';
import { activeLibrary,cacheLibrary,lastStudy,listStudies,openStudy,saveStudy,restoreNotebooks,RevisionConflict,type StudyHeader } from './repository';

export type Edit=(fn:(current:Study)=>Study)=>Study;
export type Place={study:Study;library:Library};
export interface Runtime {local:boolean;studio?:boolean;book?:boolean;checkerSha256?:string}
const loopback=()=>['127.0.0.1','localhost','[::1]'].includes(location.hostname);
const hadChange=(w:Study,s:Study)=>w.id!==s.id||w.title!==s.title||w.runs!==s.runs||w.ledger!==s.ledger||
  w.additions!==s.additions||w.selectedQuestion!==s.selectedQuestion||w.active!==s.active;

export function useNotebook(locale:Lang) {
  const txt=(zh:string,en:string)=>locale==='en'?en:zh;
  const [place,setPlace]=useState<Place>();
  const [latest,setLatest]=useState<Library>();
  const [runtime,setRuntime]=useState<Runtime>({local:false});
  const [list,setList]=useState<StudyHeader[]>([]);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState<'saved'|'saving'|'memory'|'conflict'>('saved');
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const current=useRef<Place|undefined>(undefined);
  const store=useRef({available:true,pending:Promise.resolve(),last:new Map<string,number>()});
  const report=(e:unknown)=>setNotice(e instanceof Error?e.message:String(e));

  function update(p:Place) {
    current.current=p;setPlace(p);
  }
  function queue(study:Study,index:boolean) {
    const {id,rev}=study;
    const s=store.current;
    if(!s.available) return;
    setBusy('saving');
    s.pending=s.pending.then(async()=>{
      if(!s.available) return;
      const previous=s.last.get(id)??0;
      try {
        const header=await saveStudy(study,previous,index,runtime.checkerSha256);
        s.last.set(id,rev);
        setList(old=>[header,...old.filter(h=>h.id!==id)]);
        if(current.current?.study.rev===rev && current.current?.study.id===id) setBusy('saved');
      }catch(e){
        if(e instanceof RevisionConflict && current.current?.study.id===id) {
          s.available=false;setBusy('conflict');
          setNotice(txt('其他标签页已保存新版本。当前修改保留在内存中，请另存为分支。','Another tab saved a newer version. Save this in-memory copy as a branch.'));
        } else {
          s.available=false;setBusy('memory');report(e);
        }
      }
    });
  }
  const edit:Edit=fn=>{
    const p=current.current!;
    const next=fn(p.study);
    if(next===p.study) return next;
    const changed={...retainRevisions(p.study,noteCountermodels(p.study,next),runtime.checkerSha256),rev:p.study.rev+1,updated:now()};
    update({...p,study:changed});
    queue(changed,hadChange(p.study,changed));
    return changed;
  };
  const select=async(id:string)=>{
    if(!store.current.available) throw new Error(txt('请先备份当前研究。','Back up the current notebook first.'));
    await store.current.pending;
    if(!store.current.available) return;
    const p=await openStudy(id);
    store.current.last.set(id,p.study.rev);update(p);
    setNotice('');setBusy('saved');
  };
  const insert=async(study:Study,library:Library)=>{
    await store.current.pending;
    const fresh={...study,updated:now(),rev:1};
    if(!store.current.available) {
      await cacheLibrary(library);
      store.current.available=true;
    }
    update({library,study:fresh});queue(fresh,true);
    await store.current.pending;
    if(!store.current.available) throw new Error(txt('未写入本机存储，仍可导出。','Local save failed. Export a backup.'));
  };
  const restore=async(file:File,progress?:(done:number,total:number)=>void)=>{
    if(file.size>256*1024*1024)throw new Error(txt('单个备份最多 256 MiB。','Backup limit is 256 MiB.'));
    await store.current.pending;
    const id=await restoreNotebooks(await file.text(),progress);
    store.current.available=true;setList(await listStudies());await select(id);
  };
  useEffect(()=>{
    let live=true;
    const abort=new AbortController();
    if(loopback()) api<Runtime>('/research/runtime',{signal:abort.signal}).then(r=>{if(live)setRuntime(r);}).catch(()=>{});
    async function load() {
      let lib:Library|undefined;
      const s=store.current;
      s.available=true;
      // No project name, selection, query or other user data on this request.
      const response=api<Library>('/research/library',{signal:abort.signal}).catch(()=>undefined);
      let prior:Place|undefined;
      try {
        const [active,headers,cached]=await Promise.all([lastStudy(),listStudies(),activeLibrary()]);
        lib=cached;
        if(!live) return;
        setList(headers);
        if(active||headers.length) prior=await openStudy(active||headers[0].id);
      } catch (e) {
        if(!live) return;
        setBusy('memory');s.available=false;report(e);
      }
      if(prior&&live){
        update(prior);s.last.set(prior.study.id,prior.study.rev);
      }
      const online=await response;
      if(!live) return;
      const available=online??lib??prior?.library;
      if(!available?.objects?.length) throw new Error(txt('尚未载入活动对象。请连接站点一次以缓存形式库。','Connect once to cache the active formal library.'));
      if (online && s.available) {
        try {await cacheLibrary(online);}
        catch(e){if(!live)return;s.available=false;setBusy('memory');report(e);}
      }
      if(!live) return;
      setLatest(available);
      if(!prior){
        const study={...createStudy(available,txt('左乘映射与右单位律','Left translations and the right identity')),rev:1};
        update({study,library:available});queue(study,true);
      }
    }
    load().catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;abort.abort();};
  },[retry]);
  const confirmSaved=async()=>{
    const needed=current.current!.study;
    await store.current.pending;
    if(!store.current.available||(store.current.last.get(needed.id)??-1)<needed.rev)
      throw new Error(txt('浏览器尚未持久保存，请先保存当前副本。','Save the browser copy before transferring.'));
  };
  return {place,current,latest,runtime,list,busy,error,notice,report,setNotice,edit,select,insert,restore,confirmSaved,
    retry:()=>{setError('');setRetry(n=>n+1);},flush:()=>store.current.pending,
    saveCopy:(title:string)=>insert(forkStudy(current.current!.study,title,String(current.current!.study.rev)),current.current!.library)};
}
