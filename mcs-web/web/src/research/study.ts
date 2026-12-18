import { fingerprint } from '../../../shared/research-logic.mjs';
import { verifyResearchLibrary } from '../../../shared/research-library.mjs';
import { checkNotebookShape } from './backup-validation.ts';
import { startStudy, type Exploration, type Trial, type Seed } from '../../../shared/research-run.mjs';
import {
  type Form,type Library,type Branch,type InputPin,type Lang,emptyForm,seedOf,pinInput,pinContext,declFor,materialize,
  declarationProblem,chooseObject,metricChanges,unitChange,applyChange,GROUP,GRADIENT,
} from './branch.ts';
import { type ResearchAsset, type ResearchSnapshot,assetKey,textPrefix } from './assets.ts';
import { emptyLedger,freshId,type Ledger } from './evidence.ts';

export type Selection = {from:number;to:number};
export type Anchor = Selection & {revision:string;original:string};
export type Mode='focus'|'selected'|'all';
export type Panel='split'|'draft'|'network';
export type RunStatus='running'|'paused'|'stopped'|'complete'|'interrupted';
export type LocalHandle={token:string;status:'running'|'paused'|'complete'|'interrupted'|'pending'};
export type Link={target:string;study:string;source:string;description:string;kind:'exact'|'analogy'|'criterion'|'premise'|'gap'|'origin';support?:string};
export type Run={
  id:string; question:string; at:string; parent?:string;
  form:Form; pin?:InputPin; anchor?:Anchor;
  context?:ReturnType<typeof pinContext>; pinNamespace?:string;
  networkVersion:string; studyRevision:string;
  state:Exploration; status:RunStatus; local?:LocalHandle;
  links:Link[];
};
export type Study={
  schema:'mcs-private-research/1'; id:string; rev:number; updated:string; title:string;
  libraryVersion:string;
  draft:string;form:Form;
  history:{at:string; form:Form; description:string}[];
  active:string; runs:Run[];
  additions:ResearchAsset[]; ledger:Ledger;
  /** Superseded evidence snapshots, never inserted into the searchable index. */
  previousAssets?:ResearchAsset[];
  mode:Mode; layout:Panel; budget:number; selectedQuestion?:string;
  parent?:{id:string;revision:string};
};
export const now=()=>new Date().toISOString();
export function createStudy(library:Library,title:string,id?:string):Study {
  return {schema:'mcs-private-research/1',id:freshId('project'),rev:0,updated:now(),title,
    libraryVersion:library.objectVersion,draft:'',form:emptyForm(id),history:[],
    active:'',runs:[],additions:[],ledger:emptyLedger(),mode:'selected',layout:'split',budget:12};
}
export function recordChange(study:Study,form:Form,description:string) {
  return {...study,form,history:[...study.history,{at:now(),form:study.form,description}]};
}
export const currentRun=(study:Study)=>study.runs.find(r=>r.id===study.active);
export const runQuestion=(r:Run)=>'q-'+r.id+'@1';
export const selectedText=(a?:Anchor)=>a?.original.slice(a.from,a.to)??'';
export const withRun=(study:Study,next:Run)=>({...study,runs:study.runs.map(r=>r.id===next.id?next:r)});
export const stable=<T,>(value:T):T=>JSON.parse(JSON.stringify(value));

export const goalText=(seed:Seed,locale:Lang)=>{
  const t=(zh:string,en:string)=>locale==='en'?en:zh;
  if(seed.kind==='geometry') return t('B(w, ·) = df 何时有唯一解？解一定指向上升方向吗？','When does B(w, ·) = df have a unique solution, and is it an ascent direction?');
  if(seed.kind==='formal') return seed.problem?.goal??'';
  return {
    injective:t('左乘映射 g ↦ L_g 是单射吗？','Is g ↦ L_g injective?'),
    'one-column':t('存在一列能区分所有行吗？','Does one column distinguish all rows?'),
    separate:t('每两行都有区分列吗？最少需要几列？','Can each pair of rows be distinguished? What is the minimum number of columns?'),
    bound:t('行互异时，是否总有 s ≤ 2？','Is s ≤ 2 for every table with distinct rows?'),
    quotient:t('合并相同行后，乘法是否良定义？对每个 n ≥ 2，是否存在满足所选条件的 n 阶运算，能连续严格缩小 n − 1 次？','Does multiplication descend modulo equal rows? For every n ≥ 2, is there an operation of order n satisfying the chosen conditions that shrinks strictly n − 1 times?'),
  }[seed.algebra.goal];
};
export function startRun(study:Study,branch:Branch,selection:Selection,locale:Lang):Run {
  const seed=seedOf(study.form,branch.network);
  const {from,to}=selection;
  const anchor=from>=0 && to<=study.draft.length && from<to && study.draft.slice(from,to).trim()
    ? {from,to,revision:fingerprint(study.draft),original:study.draft}:undefined;
  const state=startStudy(seed,study.budget,locale);
  const pin=pinInput(study.form,branch);
  const context=pinContext(study.form,branch);
  // A returned pin must keep its original key, provenance and unreviewed
  // state. In a receiving branch give independently reconstructed M records
  // their own stable namespace, shared across subsequent experiments.
  const pinNamespace=study.additions.some(a=>a.kind==='object'&&a.id.startsWith('input-'))?study.id:undefined;
  const question=textPrefix(selectedText(anchor).replace(/\s+/g,' ').trim() || goalText(seed,locale),160);
  return {id:freshId('run'),question,at:now(),parent:study.active||undefined,form:study.form,pin,context,pinNamespace,anchor,
    networkVersion:branch.network.revision,studyRevision:study.id+'@'+study.rev,
    state,status:'running',links:[]};
}
export function addRun(study:Study,run:Run) {
  return {...study,active:run.id,runs:[run,...study.runs],selectedQuestion:undefined};
}
export function reapplyInput(form:Form,seed:Seed,n:Branch['network']):Form {
  const error=()=>new Error('未找到同版本的声明、签名与前提，请先核对原定义。 · The declaration, signature or premises differ. Check the source version.');
  let result:Form;
  if(seed.kind==='geometry') {
    const base=chooseObject(form,n,GRADIENT);
    const ops=metricChanges(n,seed.geometry.condition);
    result={...base,engine:'geometry',geometry:seed.geometry,changes:[...base.changes,...ops]};
    for(const change of ops)n=applyChange(n,change).network;
  }else if(seed.kind==='algebra') {
    // For a privately rewritten statement the right-unit checkbox may no
    // longer be derivable from the syntax. Use the recorded table settings,
    // then check the entire bound problem below before accepting the input.
    const base=chooseObject(seed.problem?{...form,algebra:seed.algebra}:form,n,GROUP);
    const change=base.algebra.requireUnit!==seed.algebra.requireUnit?unitChange(n,seed.algebra.requireUnit):null;
    if(change)n=applyChange(n,change).network;
    result={...base,engine:'algebra',algebra:seed.algebra,changes:change?[...base.changes,change]:base.changes};
  }else{
    const p=seed.problem;
    if(!p)throw error();
    const base=n.declarations.find(d=>declarationProblem(d).environment===p.environment&&fingerprint(d.context)===fingerprint(p.context));
    if(!base)throw error();
    const extra=(p.hypotheses??[]).slice(base.assumptions.length).map(h=>h.formula).join('\n');
    result={...form,objectId:base.ref.id,anchor:base.ref.anchor,engine:'formal',formal:{goal:p.goal,premises:extra,modelOrder:seed.modelOrder??0}};
  }
  if(seed.problem && fingerprint(seedOf(result,n).problem)!==fingerprint(seed.problem)) throw error();
  return {...result,origin:undefined};
}

/** Local control handles cannot cross a branch boundary or leave the browser. */
export function detached(study:Study):Study {
  return {...study,runs:study.runs.map(({local,...r})=>({...r,status:r.status==='running'?'paused':r.status}))};
}
export function forkStudy(study:Study,title:string,revision:string):Study {
  return {...detached(study),id:freshId('project'),rev:0,updated:now(),title,parent:{id:study.id,revision}};
}
export function mergeAssets(original:ResearchAsset[],extra:ResearchAsset[]) {
  const all=new Map<string,ResearchAsset>();
  for(const item of [...original,...extra]){
    const key=assetKey(item),previous=all.get(key);
    if(previous && fingerprint(previous)!==fingerprint(item)) throw new Error('同一版本含不同内容 · Version conflict '+key);
    all.set(key,item);
  }
  return [...all.values()];
}
export function integrate(study:Study,before:ResearchSnapshot,after:ResearchSnapshot,title:string):Study {
  const keys=new Set(before.assets.map(assetKey));
  const items=after.assets.filter(a=>!keys.has(assetKey(a)));
  if(!items.length) throw new Error('没有新版本 · No new revisions');
  const next=forkStudy(study,title,before.revision);
  return {...next,additions:mergeAssets(next.additions,items.map(a=>({...a,evidence:'NOT-CLAIMED'}))),
    selectedQuestion:after.questionId||undefined};
}
function assertStudy(s:Study,library:Library) {
  const ok=(condition:unknown)=>{if(!condition) throw new Error('私人备份格式或版本不完整 · Incomplete private archive');};
  ok(s?.schema==='mcs-private-research/1' && typeof s.title==='string' && s.title.trim() && typeof s.draft==='string' &&
    typeof s.id==='string' && s.libraryVersion===library.objectVersion && Array.isArray(s.runs) && Array.isArray(s.history) &&
    Array.isArray(s.ledger?.claims) && Array.isArray(s.ledger.routes) && Array.isArray(s.ledger.objections) &&
    s.budget>=1 && s.budget<=1000 && Number.isInteger(s.budget) && (!s.active||currentRun(s)));
  checkNotebookShape(s);
  for(const f of [s.form,...s.history.map(h=>h.form)]) materialize(library,f.changes);
  for(const r of s.runs) {
    const b=materialize(library,r.form.changes);
    ok(b.network.revision===r.networkVersion && fingerprint([pinInput(r.form,b)])===fingerprint([r.pin]));
    ok(!r.context||fingerprint(r.context)===fingerprint(pinContext(r.form,b)));
    ok(fingerprint(seedOf(r.form,b.network))===fingerprint(r.state.input));
    if(r.anchor) ok(r.anchor.from>=0 && r.anchor.to<=r.anchor.original.length && r.anchor.to>r.anchor.from &&
      r.anchor.revision===fingerprint(r.anchor.original));
  }
  mergeAssets(s.previousAssets??[],s.additions);
}
export function backupFile(studies:Study[],libraries:Library[]) {
  const body=stable({schema:'mcs-private-backup/1',studies:studies.map(detached),libraries});
  return JSON.stringify({body,sha256:fingerprint(body)});
}
export function readBackup(text:string):{studies:Study[];libraries:Library[]} {
  const {body,sha256}=JSON.parse(text);
  if(!body || body.schema!=='mcs-private-backup/1' || !Array.isArray(body.libraries) || !Array.isArray(body.studies) ||
    !body.studies.length || fingerprint(body)!==sha256) throw new Error('备份摘要或格式不符 · Invalid backup digest or format');
  const libraries:Library[]=body.libraries;
  if(new Set(libraries.map(l=>l.objectVersion)).size!==libraries.length ||
    new Set(body.studies.map((s:Study)=>s.id)).size!==body.studies.length)
    throw new Error('备份中的研究或数学库版本重复 · Duplicate study or library');
  libraries.forEach(verifyResearchLibrary);
  const studies=body.studies.map((s:Study)=>{
    const library=libraries.find(l=>l.objectVersion===s.libraryVersion);
    if(!library) throw new Error('备份缺少活动库版本 · Missing library snapshot');
    assertStudy(s,library);
    // An imported receipt is historical. Restore the argument and require
    // fresh local validation before reporting an end-to-end machine proof.
    const study=detached(s);
    const historical=(receipt?:Trial['receipt'])=>receipt?{...receipt,status:'historical'}:undefined;
    study.ledger={...study.ledger,routes:study.ledger.routes.map(a=>({...a,receipt:historical(a.receipt)}))};
    study.runs=study.runs.map(r=>({...r,state:{...r.state,history:r.state.history.map(t=>({...t,receipt:historical(t.receipt)}))}}));
    return study;
  });
  return {studies,libraries};
}
