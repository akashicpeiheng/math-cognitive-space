import { comparableGoal, interpretTable, fingerprint, matchCertificate, proveResearch } from '../../../shared/research-logic.mjs';
import type { Problem, Derivation, KernelReceipt } from '../../../shared/research-logic.mjs';
import type { Trial } from '../../../shared/research-run.mjs';

export type Statement = {
  id:string; title:string; text:string;
  /** All free background parameters are pinned, no implicit hypotheses. */
  formal?:Problem;
  source?:string;
  question?:string;
  supersedes?:string;
};
export type Dependency = {target:string; assume:boolean; via?:string};
export type Argument = {
  id:string; target:string; text:string; date:string;
  premises:Dependency[];
  human?:{at:string;digest:string};
  problem?:Problem; proof?:Derivation; receipt?:KernelReceipt;
};
export type Objection = {target:string; text:string; source?:string; date:string;
  /** A table refutes an implication only when it satisfies every open premise. */
  model?:{table:number[][];unit:number};
};
export type Ledger = {claims:Statement[]; routes:Argument[]; objections:Objection[]};
export type EvidenceGrade = 'kernel'|'manual'|'candidate'|'review'|'circular';
export type Support = {
  grade:EvidenceGrade;
  assumes:string[]; trail:string[]; reasons:string[]; route:string;
};
export const emptyLedger=():Ledger=>({claims:[],routes:[],objections:[]});
export const freshId=(name:string)=>name+'-'+crypto.randomUUID();
export const claimKey=(s:Statement)=>s.id+'@'+fingerprint(s).slice(0,24);
export const statement=(ledger:Ledger,key:string)=>ledger.claims.find(s=>claimKey(s)===key);
export const claimSources=(c:Statement)=>c.source && /^[\w.:-]{1,160}@[\w.:-]{1,160}$/.test(c.source)?[c.source]:[];
export const sameLanguage=(p:Problem,q:Problem)=>fingerprint([p.context,p.environment])===fingerprint([q.context,q.environment]);
const isTrueGrade=(g:EvidenceGrade)=>g==='kernel'||g==='manual';

function binding(ledger:Ledger,target:string,inputs:Dependency[]):Problem | undefined {
  const claim=statement(ledger,target);
  if(!claim?.formal || claim.formal.hypotheses?.length) return;
  const hypotheses=[];
  for(const [i,input] of inputs.entries()) {
    const p=statement(ledger,input.target)?.formal;
    if(!p || p.hypotheses?.length || !sameLanguage(p,claim.formal)) return;
    hypotheses.push({id:'H'+(i+1),formula:p.goal});
  }
  return {...claim.formal,hypotheses};
}
const contentOf=(a:Argument)=>fingerprint([a.target,a.premises,a.text]);
export function humanCheck(a:Argument):Argument {
  if(!a.text.trim()) throw new Error('请保留核对过的原文 · A reviewed argument needs its text');
  return {...a,human:{at:new Date().toISOString(),digest:contentOf(a)}};
}

/** A prose argument has the dependencies the author confirms. The machine
 * route is separate and keeps exactly the premises found in its derivation. */
export function writeArgument(ledger:Ledger,target:string,inputs:Dependency[],text:string,confirmed=false):Argument {
  if(!statement(ledger,target) || inputs.some(p=>!statement(ledger,p.target))) throw new Error('未找到对应版本 · Missing statement');
  const a:Argument={id:freshId('arg'),target,premises:inputs,text,date:new Date().toISOString()};
  return confirmed?humanCheck(a):a;
}
export function derive(ledger:Ledger,target:string,inputs:Dependency[],level=0):Argument|undefined {
  const p=binding(ledger,target,inputs);
  if (!p) return;
  const candidate=proveResearch(p,level);
  // Renumber after pruning. The id-to-statement map stays auditable.
  let premises=inputs;
  let problem=p, proof=candidate;
  while(proof.status==='candidate' && premises.length>proof.used.length) {
    const smaller=premises.filter((_,i)=>proof.used.includes('H'+(i+1)));
    const reduced=binding(ledger,target,smaller)!;
    const again=proveResearch(reduced,level);
    if(again.status!=='candidate') break;
    premises=smaller;problem=reduced;proof=again;
  }
  return {...writeArgument(ledger,target,premises,problem.goal),problem,proof};
}

export function validReceipt(problem:Problem|undefined,proof:Derivation|undefined,r:KernelReceipt|undefined,checker?:string) {
  if(!problem || !proof?.bundle || !r || r.status!=='passed' || !r.checkerSha256 || !checker || checker!==r.checkerSha256 ||
      r.certificateDigest!==fingerprint(proof.bundle) || r.problemDigest!==fingerprint(problem)) return false;
  const match=matchCertificate(problem,proof.bundle);
  return match.ok && fingerprint(match.used)===fingerprint(r.used) && fingerprint(match.used)===fingerprint(proof.used);
}
export const verifiedTrial=(trial:Trial,checker?:string)=>validReceipt(trial.seed.problem,trial.proof,trial.receipt,checker);

export function discharge(ledger:Ledger,route:Argument,conditions:string[],checker?:string):Statement {
  const conclusion=statement(ledger,route.target);
  const premises=conditions.map(k=>statement(ledger,k));
  if(!conclusion || !premises.length || premises.some(p=>!p)) throw new Error('假设版本缺失 · Missing condition');
  const text=premises.map(p=>'('+p!.text+')').concat('('+conclusion.text+')').join(' → ');
  const next:Statement={id:freshId('claim'),title:premises.map(p=>p!.title).concat(conclusion.title).join(' ⇒ '),
    text,source:auditVersions(ledger,auditLedger(ledger,checker)).keys.get(route.id),question:conclusion.question};
  if(conclusion.formal && premises.every(p=>p!.formal && sameLanguage(p!.formal,conclusion.formal!))) {
    const goal=premises.map(p=>'('+p!.formal!.goal+')').concat('('+conclusion.formal.goal+')').join(' -> ');
    const problem={...conclusion.formal,goal};
    if(comparableGoal(problem)) next.formal=problem;
  }
  return next;
}

/** Least fixed point of acyclic supports. An explicit hypothetical premise
 * remains a condition even if an unconditional proof later becomes available.
 * A counterexample to H does not refute a proof of H → C. */
export function auditLedger(ledger:Ledger,checker?:string) {
  const all=new Map<string,Support>(),best=new Map<string,Support>();
  const statements=new Map(ledger.claims.map(s=>[claimKey(s),s]));
  const disputed=new Set(ledger.objections.filter(o=>!o.model).map(o=>o.target));
  const models=ledger.objections.filter(o=>o.model);
  const checked=new Map<string,boolean>();
  function conflicts(route:Argument,assumes:Set<string>) {
    if(!models.length)return false;
    const matching=models.filter(o=>o.target===route.target);
    if(!matching.length)return false;
    const key=JSON.stringify([route.target,...assumes]);
    if(!checked.has(key)){
      const actual=binding(ledger,route.target,[...assumes].map(target=>({target,assume:true})));
      checked.set(key,!!actual&&matching.some(o=>{
        const r=interpretTable(actual,o.model!.table,o.model!.unit);
        return r?.applicable===true&&r.value===false;
      }));
    }
    return checked.get(key)!;
  }
  const rank=(r:Support)=>!isTrueGrade(r.grade)?Infinity:r.assumes.length*100000+(r.grade==='kernel'?0:10000)+r.trail.length;
  const base=ledger.routes.map(route=>{
    const objections:string[]=[];
    const p=binding(ledger,route.target,route.premises);
    if(!statements.has(route.target) || disputed.has(route.target)) objections.push(route.target);
    if(disputed.has(route.id)) objections.push(route.id);
    if(route.human && route.human.digest!==contentOf(route)) objections.push('digest');
    for(const input of route.premises) if(!statements.has(input.target)) objections.push(input.target);
    if(route.proof?.bundle) {
      if(!p || !route.problem || fingerprint(p)!==fingerprint(route.problem) || !matchCertificate(p,route.proof.bundle).ok ||
         route.proof.used.length!==route.premises.length) objections.push('certificate');
      else if(route.receipt && !['passed','unavailable','resource_exhausted'].includes(route.receipt.status)) objections.push('replay');
    }
    const grade:EvidenceGrade=objections.length?'review':validReceipt(p,route.proof,route.receipt,checker)?'kernel':route.human?'manual':'candidate';
    return {route,objections,grade};
  });
  // Wait for grounded routes first. Never seed a proof with its conclusion.
  for(let round=0;round<=ledger.routes.length;round++) {
    let changed=false;
    for(const {route,objections,grade} of base) {
      const reasons=[...objections];
      const trail=new Set<string>(), assumes=new Set<string>();
      let verdict=grade;
      for(const dep of route.premises) {
        if(dep.assume) {assumes.add(dep.target); continue;}
        const fixed=dep.via && ledger.routes.find(a=>a.id===dep.via && a.target===dep.target);
        const r=dep.via?(fixed?all.get(fixed.id):undefined):best.get(dep.target);
        if(!r || !isTrueGrade(r.grade) || r.trail.includes(route.id)) {
          reasons.push(dep.target);
          if(disputed.has(dep.target) || r?.grade==='review' || dep.via && !fixed) verdict='review';
          else if(isTrueGrade(verdict)) verdict='candidate';
          continue;
        }
        if(r.grade==='manual' && verdict==='kernel') verdict='manual';
        r.assumes.forEach(a=>assumes.add(a));
        r.trail.forEach(id=>trail.add(id));
      }
      if(!reasons.length && conflicts(route,assumes)){
        verdict='review';reasons.push(route.target);
      }
      const row:Support={grade:verdict,assumes:[...assumes],reasons,trail:[...trail,route.id],route:route.id};
      const old=all.get(route.id);
      if(old && rank(old)<rank(row)) continue;
      all.set(route.id,row);
      // A newly grounded pinned route can unlock other proofs even when an
      // independent route to the same statement was already cheaper.
      if(isTrueGrade(row.grade)&&(!old||rank(old)>rank(row)))changed=true;
      const prior=best.get(route.target);
      if(isTrueGrade(row.grade) && (!prior || rank(row)<rank(prior))) {
        best.set(route.target,row);changed=true;
      }
    }
    if(!changed) break;
  }
  // Propagate objections only to uses with no independent surviving route.
  for(let step=0;step<base.length;step++) {
    let changed=false;
    for(const {route} of base) {
      const result=all.get(route.id)!;
      if(result.grade!=='candidate') continue;
      for(const dep of route.premises) {
        if(dep.assume || !dep.via && best.has(dep.target)) continue;
        if(base.some(a=>a.route.target===dep.target && (!dep.via || dep.via===a.route.id) && all.get(a.route.id)?.grade==='review')) {
          result.grade='review';changed=true;break;
        }
      }
    }
    if(!changed) break;
  }
  for(const {route} of base) {
    const r=all.get(route.id)!;
    if(r.grade!=='candidate' || !r.reasons.length) continue;
    const frontier=[...r.reasons];
    const visited=new Set<string>();
    while(frontier.length) {
      const name=frontier.pop()!;
      if(name===route.target){r.grade='circular';break;}
      if(visited.has(name)) continue;
      visited.add(name);
      for(const arg of ledger.routes) if(arg.target===name) frontier.push(...(all.get(arg.id)?.reasons??[]));
    }
  }
  return {all,best};
}

/** Version the actual chain and audit result, including objections to used
 * arguments. Hash the finite reachable subgraph once, so cycles remain
 * representable. An independent proof or an assumed premise is not a use. */
export function auditVersions(ledger:Ledger,audit:ReturnType<typeof auditLedger>) {
  const byId=new Map(ledger.routes.map(a=>[a.id,a]));
  const keys=new Map<string,string>(),uses=new Map<string,string[]>(),disputes=new Map<string,Objection[]>();
  for(const a of ledger.routes) {
    const dependencies=new Set([a.id]),relevant=new Set<string>();
    for(const id of dependencies){
      const arg=byId.get(id)!,s=audit.all.get(id)!;
      relevant.add(arg.id);
      if(s.reasons.includes(arg.target))relevant.add(arg.target);
      for(const other of s.trail) dependencies.add(other);
      for(const p of arg.premises) if(!p.assume&&s.reasons.includes(p.target)) {
        relevant.add(p.target);
        for(const failed of ledger.routes) if(failed.target===p.target&&(!p.via||failed.id===p.via)) dependencies.add(failed.id);
      }
    }
    const objections=ledger.objections.filter(o=>relevant.has(o.target));
    const chain=[...dependencies].map(id=>[byId.get(id),audit.all.get(id)]);
    keys.set(a.id,a.id+'@'+fingerprint([chain,objections]).slice(0,24));
    uses.set(a.id,[...dependencies].slice(1));
    disputes.set(a.id,objections);
  }
  const refs=(a:Argument)=>{
    const set=new Set([a.target,...a.premises.map(p=>p.target)]);
    for(const id of uses.get(a.id)??[]) set.add(keys.get(id)!);
    return [...set];
  };
  return {keys,refs,disputes};
}
