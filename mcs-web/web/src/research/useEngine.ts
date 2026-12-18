import {useEffect,useRef,useState} from 'react';
import EngineWorker from './explore.worker.ts?worker';
import {reviewState,stepStudy,workRemaining,type Trial,type Exploration,type KernelReceipt,type Problem} from '../../../shared/research-run.mjs';
import { fingerprint } from '../../../shared/research-logic.mjs';
import { type Run, type LocalHandle, currentRun,withRun } from './study';
import type { useNotebook,Runtime } from './useNotebook';

type Book=ReturnType<typeof useNotebook>;
type Job={state:Exploration;status:LocalHandle['status']};
async function localRequest<T>(runtime:Runtime,body:unknown):Promise<T> {
  if(!runtime.local || !['127.0.0.1','localhost','[::1]'].includes(location.hostname)) throw new Error('仅本机支持 · Requires local MCS');
  const json=JSON.stringify(body);
  if(new Blob([json]).size>16*1024*1024) throw new Error('检查点超过本机请求上限 16 MiB，可继续在浏览器中计算 · Checkpoint larger than 16 MiB. Continue in the browser.');
  const response=await fetch('/api/v2/research/local',{method:'POST',headers:{'Content-Type':'application/json'},body:json,
    mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store'});
  const payload=await response.json();
  if(!response.ok||!payload.ok) throw new Error(payload.error?.message??'Local computation failed');
  return payload.data;
}
export const verifyProof=(runtime:Runtime,problem:Problem,bundle:unknown)=>
  localRequest<KernelReceipt>(runtime,{action:'verify',problem,bundle});

export function useEngine(book:Book){
  const {current,place,edit,runtime,report}=book;
  const id=place?.study.id;
  const run=place && currentRun(place.study);
  const worker=useRef<Worker|undefined>(undefined);
  const running=useRef<{state:Exploration;key:string}|undefined>(undefined);
  const requests=useRef(0);
  const [syncing,setSyncing]=useState(false);
  const [lost,setLost]=useState(false);
  const latest=()=>current.current && currentRun(current.current.study);
  const patch=(r:Run,update:Partial<Run>)=>{
    if(current.current?.study.id===id && latest()?.id===r.id) edit(s=>withRun(s,{...latest()!,...update}));
  };
  useEffect(()=>{
    // Preload a same-origin worker with the page. Subsequent edits and
    // computations require no server, even after disconnecting.
    try {
      worker.current=new EngineWorker();
      worker.current.onerror=()=>{worker.current?.terminate();worker.current=undefined;running.current=undefined;};
    } catch {worker.current=undefined;}
    return ()=>{worker.current?.terminate();worker.current=undefined;};
  },[]);
  useEffect(()=>{
    if(!run || run.status!=='running' || run.local) return;
    const s=run.state;
    if(!workRemaining(s)) {patch(run,{status:'complete'});return;}
    let live=true;
    const finish=(state:Exploration)=>{
      if(live&&latest()?.state===s&&latest()?.status==='running') patch(run,{state,status:workRemaining(state)?'running':'complete'});
    };
    const stop=(e:unknown)=>{
      if(!live) return;
      patch(run,{status:'interrupted'});report(e);
    };
    const browser=()=>{
      try{finish(stepStudy(s));}catch(e){stop(e);}
    };
    const send=()=>{
      if(!live) return;
      const w=worker.current;
      if(!w) {browser();return;}
      const key=running.current?.state===s?running.current.key:crypto.randomUUID();
      w.onmessage=(evt:MessageEvent<{key:string;error?:string;head:Omit<Exploration,'history'>;trials:Trial[]}>)=>{
        const response=evt.data;
        if(key!==response.key||!live)return;
        if(response.error) {stop(response.error);return;}
        if(response.trials[0]?.index!==s.history.length) {running.current=undefined;browser();return;}
        const next={...response.head,history:[...s.history,...response.trials]};
        running.current={state:next,key};
        finish(next);
      };
      w.onerror=()=>{w.terminate();worker.current=undefined;running.current=undefined;browser();};
      w.postMessage(running.current?.state===s?{key}:{key,state:s});
    };
    // Keep the worker at most one checkpoint ahead of durable storage.
    const handle=window.setTimeout(()=>void book.flush().then(send,stop),0);
    return ()=>{live=false;window.clearTimeout(handle);};
  },[id,run?.id,run?.state,run?.status,run?.local]);

  async function sync(action:'start'|'read'|'pause'|'resume'|'return') {
    const job=latest();
    if(!job) return;
    const ticket=++requests.current;
    setSyncing(true);
    const token=job.local?.token??Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    const apply=(change:Partial<Run>)=>{if(ticket===requests.current)patch(job,change);};
    try {
      if(action==='start'){
        apply({local:{token,status:'pending'},status:'paused'});
        await book.confirmSaved();
        if(ticket!==requests.current||latest()?.id!==job.id)return;
      }
      const result=await localRequest<Job>(runtime,{token,action:action==='return'?'pause':action,...(action==='start'?{state:job.state}:{})});
      if(ticket!==requests.current)return;
      reviewState(result.state);
      if(fingerprint(result.state.input)!==fingerprint(job.state.input) || job.state.history.some((h,i)=>h.key!==result.state.history[i]?.key)) {
        throw new Error('本机记录和当前版本不匹配 · Checkpoint differs from this run');
      }
      const local:LocalHandle={token,status:result.status};
      const status=result.status==='complete'?'complete':result.status==='interrupted'?'interrupted':'paused';
      apply({state:result.state,local,status});
      if(action==='return') {
        await book.confirmSaved();
        if(ticket!==requests.current||latest()?.id!==job.id)return;
        apply({local:undefined});
        await book.confirmSaved();
        // Temporary server state is no longer needed once the detached
        // copy has committed. A paused or failed transfer remains intact.
        await localRequest(runtime,{action:'remove',token});
      }
      setLost(false);
    } catch(e){
      if(ticket!==requests.current)return;
      setLost(true);report(e);
    } finally {if(ticket===requests.current)setSyncing(false);}
  }
  useEffect(()=>{setLost(false);requests.current++;setSyncing(false);running.current=undefined;},[id,run?.id]);
  useEffect(()=>{
    const job=run?.local;
    if(!job||!runtime.local||lost||syncing||job.status!=='running'&&job.status!=='pending') return;
    const timer=setTimeout(()=>{void sync('read');},550);
    return ()=>clearTimeout(timer);
  },[id,run?.local,runtime.local,lost,syncing]);
  const keepReceipt=(origin:Run,trial:Trial,receipt:KernelReceipt)=>{
    const saved=latest();
    if(!saved||saved.id!==origin.id||saved.local)return;
    const row=saved.state.history[trial.index];
    if(!row||row.key!==trial.key||row.proof?.digest!==trial.proof?.digest)return;
    const history=saved.state.history.map(h=>h===row?{...h,receipt}:h);
    patch(saved,{state:{...saved.state,history}});
  };
  return {sync,lost,syncing,patch,keepReceipt};
}
