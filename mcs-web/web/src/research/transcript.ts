import {
  MAX_BUDGET,startStudy,stepStudy,reviewState,prioritize,type Trial,type Exploration,type Seed,
} from '../../../shared/research-run.mjs';
import {fingerprint} from '../../../shared/research-logic.mjs';
import type {ResearchAsset} from './assets.ts';

/** Use an exchange log as a list of requested checks, never as a saved worker,
 * proof or queue. Only the current engine may construct the next input. */
type Step=Pick<Trial,'step'|'index'|'lane'|'key'|'parent'|'seed'|'facts'|'error'|'findings'> & {proof?:string;modelDigest?:string};
type Trace={schema:'mcs-trace/1';locale:'zh'|'en';budget:number;trace:Step[];
  priority?:string;queue:Exploration['queue'];deferred:number};

export function transcript(a:ResearchAsset):Trace|undefined {
  const d=a.data as Trace|undefined;
  if(a.kind!=='attempt'||d?.schema!=='mcs-trace/1'||!Array.isArray(d.trace)||!d.trace[0]?.seed||
     d.trace.length>MAX_BUDGET||d.trace.length>d.budget||!Number.isSafeInteger(d.budget)||d.budget>MAX_BUDGET||
     !['zh','en'].includes(d.locale)||!Array.isArray(d.queue))return;
  return d;
}
export async function replayTranscript(log:Trace,seed:Seed,progress?:(completed:number)=>boolean) {
  let state=startStudy(seed,log.budget,log.locale);
  const fail=(i:number)=>new Error('第 '+(i+1)+' 步的输入、路径或结果不同，已停止。 · Replay mismatch at step '+(i+1));
  let lastYield=0;
  for(let i=0;i<log.trace.length;i++) {
    const entry=log.trace[i];
    if(!entry||entry.index!==i||!state.queue.some(w=>w.key===entry.key))throw fail(i);
    // Recreate explicit user interventions and the last step of a smaller budget.
    state=stepStudy(prioritize(state,entry.key));
    const actual=state.history[i];
    const check=(h:Step)=>fingerprint([h.step,h.lane,h.index,h.key,h.parent,h.seed,h.facts,h.error,h.findings,h.proof,h.modelDigest]);
    if(check(entry)!==check({...actual,findings:actual.findings.filter(f=>f.rule),proof:actual.proof?.digest,modelDigest:actual.model?fingerprint(actual.model):undefined}))throw fail(i);
    if(progress&&(Date.now()-lastYield>40||i+1===log.trace.length)){
      if(!progress(i+1))throw new Error('已取消复算 · Replay cancelled');
      await new Promise(resolve=>setTimeout(resolve,0));
      lastYield=Date.now();
    }
  }
  if(log.priority)state=prioritize(state,log.priority);
  if(fingerprint([state.queue,state.deferred,state.priority])!==fingerprint([log.queue,log.deferred,log.priority]))
    throw new Error('待试方向与重放结果不同 · The recorded frontier does not match');
  reviewState(state);
  return state;
}
