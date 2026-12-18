import { fingerprint, type Problem, type Derivation, type KernelReceipt } from '../../../shared/research-logic.mjs';
import { validateAlgebraInput } from '../../../shared/research-algebra.mjs';
import { startStudy,stepStudy,prioritize,reviewState,type Exploration } from '../../../shared/research-run.mjs';
import { assetKinds,assetKey,type ResearchAsset } from './assets.ts';
import { claimKey,type Ledger } from './evidence.ts';
import type { Study } from './study.ts';

const string=(v:unknown):v is string=>typeof v==='string';
const optional=(v:unknown)=>v===undefined||string(v);
const token=(v:unknown):v is string=>string(v)&&/^[\w.:-]{1,160}$/.test(v);
const key=(v:unknown):v is string=>string(v)&&v.split('@').length===2&&v.split('@').every(token);
const texts=(v:unknown)=>Array.isArray(v)&&v.every(string);
const unique=(ids:string[])=>new Set(ids).size===ids.length;
const valid=(v:unknown,field:string)=>{
  if(!v)throw new Error('私人备份中的记录不完整 · Invalid backup record · '+field);
};

function checkProblem(p:Problem) {
  const c=p.context;
  valid(string(p.goal)&&optional(p.environment)&&string(c?.signature)&&texts(c.bases)&&
    Array.isArray(c.constants)&&c.constants.every(x=>string(x?.name)&&string(x.type)&&optional(x.background))&&
    (c.bound===undefined||texts(c.bound))&&
    (p.hypotheses===undefined||Array.isArray(p.hypotheses)&&p.hypotheses.every(h=>string(h?.id)&&string(h.formula))),'formula');
}
function checkProof(proof?:Derivation,receipt?:KernelReceipt) {
  if(proof!==undefined)valid(texts(proof?.used)&&optional(proof.reason)&&optional(proof.digest)&&
    ['candidate','undecided','unsupported','error','timeout'].includes(proof.status)&&
    (proof.steps===undefined||Array.isArray(proof.steps)&&proof.steps.every(s=>string(s?.id)&&string(s.rule)&&texts(s.premises)&&string(s.conclusion))),'proof');
  if(receipt!==undefined)valid(string(receipt?.status)&&optional(receipt.message)&&optional(receipt.ranAt)&&
    optional(receipt.checker)&&optional(receipt.checkerSha256)&&(receipt.used===undefined||texts(receipt.used)),'receipt');
}

function checkLedger(ledger:Ledger) {
  const claims=new Set<string>();
  for(const c of ledger.claims){
    valid(token(c?.id)&&string(c.title)&&string(c.text)&&optional(c.question)&&optional(c.source)&&optional(c.supersedes),'claim');
    if(c.formal!==undefined)checkProblem(c.formal);
    const id=claimKey(c);
    valid(!claims.has(id),'duplicate claim');
    claims.add(id);
  }
  const routes=new Map(ledger.routes.map(r=>[r.id,r.target]));
  valid(routes.size===ledger.routes.length,'duplicate argument');
  for(const a of ledger.routes){
    valid(token(a.id)&&claims.has(a.target)&&string(a.text)&&string(a.date)&&Array.isArray(a.premises),'argument');
    for(const dep of a.premises)valid(claims.has(dep?.target)&&typeof dep.assume==='boolean'&&
      (dep.via===undefined||(!dep.assume&&routes.get(dep.via)===dep.target)),'argument dependency');
    if(a.human!==undefined)valid(string(a.human?.at)&&a.text.trim()&&a.human.digest===fingerprint([a.target,a.premises,a.text]),'manual review');
    if(a.problem!==undefined)checkProblem(a.problem);
    checkProof(a.proof,a.receipt);
  }
  for(const o of ledger.objections){
    valid((claims.has(o?.target)||routes.has(o.target))&&string(o.text)&&string(o.date)&&optional(o.source),'objection');
    if(o.model!==undefined){
      valid(claims.has(o.target),'countermodel');
      validateAlgebraInput({...o.model,requireUnit:false,requireAssociative:false,goal:'injective'});
    }
  }
}
function checkAsset(a:ResearchAsset) {
  valid(token(a?.id)&&token(a.version)&&assetKinds.includes(a.kind)&&
    ['DEF','REF','PROOF','FINITE','ILLUSTRATION','NOT-CLAIMED'].includes(a.evidence)&&
    string(a.title)&&string(a.body)&&optional(a.source)&&Array.isArray(a.refs)&&a.refs.every(key),'asset');
  if(a.file!==undefined)valid(string(a.file?.name)&&string(a.file.mime)&&string(a.file.base64),'attachment');
}
/** Keep unsubmitted edits editable, including incomplete formulas and rational
 * entries. Strong mathematical input checks apply only to submitted runs. */
export function checkNotebookShape(s:Study) {
  valid(token(s.id)&&string(s.updated)&&Number.isSafeInteger(s.rev)&&s.rev>=0&&
    ['focus','selected','all'].includes(s.mode)&&['split','draft','network'].includes(s.layout)&&string(s.active)&&
    optional(s.selectedQuestion)&&(s.parent===undefined||token(s.parent?.id)&&string(s.parent.revision)),'notebook');
  checkLedger(s.ledger);
  valid(unique(s.runs.map(r=>r.id)),'duplicate run');
  for(const r of s.runs) {
    valid(token(r?.id)&&string(r.question)&&string(r.at)&&optional(r.parent)&&string(r.studyRevision)&&
      optional(r.pinNamespace)&&r.local===undefined&&['paused','complete','stopped','interrupted'].includes(r.status)&&
      Array.isArray(r.links)&&r.links.every(l=>token(l?.study)&&key(l.target)&&string(l.description)&&
        string(l.source)&&optional(l.support)&&['exact','analogy','criterion','premise','gap','origin'].includes(l.kind)), 'run');
    if(r.anchor!==undefined)valid(string(r.anchor?.original)&&Number.isSafeInteger(r.anchor.from)&&Number.isSafeInteger(r.anchor.to),'selection');
    reviewState(r.state);
    for(const entry of r.state.history)checkProof(entry.proof,entry.receipt);
  }
  for(const h of s.history)valid(string(h?.at)&&string(h.description),'revision');
  for(const f of [s.form,...s.history.map(h=>h.form),...s.runs.map(r=>r.form)]) {
    const g=f?.geometry;
    const scalar=(x:unknown)=>string(x)||Number.isFinite(x);
    valid(string(f?.anchor)&&string(f.objectId)&&Array.isArray(f.changes)&&['algebra','geometry','formal'].includes(f.engine)&&
      string(f.formal?.goal)&&string(f.formal.premises)&&
      (f.formal.modelOrder===undefined||[0,1,2,3].includes(f.formal.modelOrder))&&['positive','symmetric','nondegenerate'].includes(g?.condition)&&
      Array.isArray(g.df)&&g.df.length>=1&&g.df.length<=8&&g.df.every(scalar)&&Array.isArray(g.matrix)&&g.matrix.length===g.df.length&&
      g.matrix.every(row=>Array.isArray(row)&&row.length===g.df.length&&row.every(scalar)),'input');
    if(f.origin!==undefined)valid(key(f.origin?.key)&&Array.isArray(f.origin.related)&&f.origin.related.every(key),'continuation');
    validateAlgebraInput(f.algebra);
  }
  valid(Array.isArray(s.additions)&&(s.previousAssets===undefined||Array.isArray(s.previousAssets)),'assets');
  for(const list of [s.additions,s.previousAssets??[]]){
    list.forEach(checkAsset);
    valid(unique(list.map(assetKey)),'duplicate assets');
  }
}

/** A checksum cannot establish the truth of a finding. Recompute every
 * completed test before importing it into a notebook's active evidence.
 * The checking kernel and its historical receipts are separate. */
export async function verifySavedExploration(saved:Exploration,progress?:(n:number)=>void) {
  let checked=startStudy(saved.input,saved.budget,saved.locale);
  let lastYield=performance.now();
  for(const row of saved.history){
    valid(checked.queue.some(w=>w.key===row.key),'frontier '+(row.index+1));
    checked=stepStudy(prioritize(checked,row.key));
    const {receipt,...result}=row;
    valid(fingerprint(checked.history[row.index])===fingerprint(result),'trial '+(row.index+1));
    if(performance.now()-lastYield>40){
      progress?.(row.index+1);
      await new Promise(resolve=>setTimeout(resolve,0));
      lastYield=performance.now();
    }
  }
  if(saved.priority)checked=prioritize(checked,saved.priority);
  valid(fingerprint([checked.queue,checked.priority,checked.deferred])===fingerprint([saved.queue,saved.priority,saved.deferred]),'frontier');
  progress?.(saved.history.length);
}
