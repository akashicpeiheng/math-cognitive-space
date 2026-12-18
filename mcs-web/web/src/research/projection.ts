/** The only projection from a private notebook to the personal index and
 * exchange panel. Copy the submitted range, never an anchor or a draft. */
import { type ResearchAsset, type ResearchSnapshot, type AssetKind, type Evidence,assetKey,textPrefix } from './assets.ts';
import { fingerprint, comparableGoal, interpretTable } from '../../../shared/research-logic.mjs';
import { analyzeAlgebra } from '../../../shared/research-algebra.mjs';
import { analyzeGeometry } from '../../../shared/research-geometry.mjs';
import type { Seed, Trial, Finding } from '../../../shared/research-run.mjs';
import { claimKey,claimSources,statement,auditLedger,auditVersions,validReceipt } from './evidence.ts';
import { type Run,type Study,currentRun,mergeAssets,runQuestion,selectedText,goalText,stable } from './study.ts';
import type { Lang } from './branch.ts';

const lines=(...s:(string|undefined|false)[])=>s.filter(Boolean).join('\n');
const tr=(lang:Lang)=>(zh:string,en:string)=>lang==='en'?en:zh;
const label=(s:string)=>textPrefix(s.replace(/\s+/g,' ').trim(),400);
export const autoVersion=(id:string,body:Omit<ResearchAsset,'id'|'version'>):ResearchAsset=>
  ({id,version:fingerprint(body).slice(0,24),...body});
export const formatFinding=(f:Finding)=>lines(...f.premises??[],f.detail,...f.witness??[]);
export function findingKind(f:Finding):[AssetKind,Evidence] {
  if(f.kind==='definition') return ['definition','DEF'];
  if(f.kind==='finite') return ['experiment','FINITE'];
  if(f.kind==='proof') return ['proof','NOT-CLAIMED'];
  if(f.kind==='counterexample') return ['counterexample','FINITE'];
  if(f.kind==='conjecture') return ['claim','NOT-CLAIMED'];
  return [f.kind==='gap'?'attempt':'note',f.kind==='analogy'?'ILLUSTRATION':'NOT-CLAIMED'];
}
export function conditions(s:Seed,lang:Lang) {
  const t=tr(lang);
  if (s.kind==='algebra') {
    const a=s.algebra;
    return lines(t('非空有限集 G，|G| = n，⋆ 是 G 上的二元运算。','Nonempty finite G of order n with a binary operation ⋆.'),
      'e = '+a.unit, a.requireUnit?t('右单位律 ∀x, x ⋆ e = x','Right identity ∀x, x ⋆ e = x'):t('不要求右单位律。','No right identity required.'),
      a.requireAssociative?t('结合律 ∀x,y,z, (x ⋆ y) ⋆ z = x ⋆ (y ⋆ z)','Associativity ∀x,y,z, (x ⋆ y) ⋆ z = x ⋆ (y ⋆ z)'):t('不预设结合律。','Associativity not assumed.'),
      a.goal==='quotient' && t('讨论严格缩小时取 n ≥ 2。令 x ∼ y ⇔ ∀t, x ⋆ t = y ⋆ t。每轮先核对代表元无关性，再按相同行取商。','For strict reduction take n ≥ 2. Use x ∼ y iff ∀t, x ⋆ t = y ⋆ t. Check independence of representatives before each quotient.'),
      a.goal==='bound' && t('要求行两两不同。s 是能区分所有行对的最少列数。','Rows must be distinct. s is the least number of columns separating all pairs.'));
  }
  if (s.kind==='geometry') {
    const c=s.geometry.condition;
    return lines(t('有限维实向量空间，B 为对称双线性型。数值输入按有理数精确计算。','Finite-dimensional real vector space, symmetric bilinear B. Numerical examples use exact rationals.'),
      c==='positive'?t('正定','Positive definite'):c==='nondegenerate'?t('非退化','Nondegenerate'):t('允许退化','Degeneracy allowed'));
  }
  return lines(s.problem?.context.signature,s.modelOrder?t('每个非真值基本类型的元素数','Elements per non-Boolean sort')+' · '+s.modelOrder:undefined,...(s.problem?.hypotheses??[]).map(h=>h.id+' · '+h.formula));
}
export function seedText(s:Seed) {
  if(s.kind==='algebra') return '⋆\n'+s.algebra.table.map(row=>row.join('  ')).join('\n');
  if(s.kind==='geometry') return 'B\n'+s.geometry.matrix.map(row=>row.join('  ')).join('\n')+'\ndf = ('+s.geometry.df.join(', ')+')';
  return s.problem?.goal??'';
}

export function trialSummary(h:Trial,locale:Lang) {
  if(h.error) return h.error;
  const t=tr(locale);
  const f=h.facts;
  if(h.step==='algebra' && f) return lines('n = '+f.n+'   k = '+f.k+'   s = '+(f.s??'∞')+'   '+t('严格取商','Strict quotients')+' × '+f.quotientDepth,
    f.admissible===false?t('当前表不满足前提','Premise not met'):f.goalHolds===false?t('当前表给出否定结果','Negative instance'):undefined);
  if(h.step==='geometry' && f) return lines('rank B = '+f.rank+'    dim ker B = '+f.kernel,
    f.admissible===false?t('当前双线性型不满足所选前提，不能用作该命题的反例。','The form fails the selected premise. It cannot refute the conditional claim.'):undefined,
    f.exists? (f.unique?t('唯一解','Unique solution'):t('仿射解集','Affine solutions'))+'    df(w) = '+f.direction:t('无解','No solution'));
  if(h.model?.status==='countermodel')return t('形式反解释，待查实际含义','Countermodel in the formal signature only');
  return h.proof?.status==='candidate'?t('推导候选','Candidate derivation')+' · '+h.proof.steps?.length:h.proof?.reason??'';
}

function witness(s:Seed,locale:Lang) {
  if(s.kind==='algebra') {
    const {columns,s:count,k,associative,quotientTables,quotientSteps,quotientOrders,lowerWitnesses,equalPair}=analyzeAlgebra(s.algebra,locale);
    return {s:count,k,columns,associative,equalPair,lowerWitnesses,quotientOrders,quotientTables,quotientSteps};
  }
  if(s.kind==='geometry') {
    const {certificate,solution,kernel,particular,quotient,directionalDerivative,contradiction}=analyzeGeometry(s.geometry,locale);
    return {certificate,solution,particular,kernel,quotient,directionalDerivative,contradiction};
  }
  return {};
}
export function experimentAsset(run:Run,trial:Trial):ResearchAsset {
  const lang=run.state.locale,t=tr(lang),s=trial.seed;
  const id='trial-'+run.id+'-'+trial.index;
  const record=trial.model?{model:trial.model}:!trial.error?witness(s,lang):{};
  const quotient='quotientOrders' in record && record.quotientOrders;
  return autoVersion(id,{kind:'experiment',title:label('#'+(trial.index+1)+' · '+trial.label),
    body:lines(seedText(s),trialSummary(trial,lang),
      quotient && t('逐层合并相同行，按各类首次出现的顺序编号。','Merge identical rows, ordering classes by first occurrence.')+' '+quotient.join(' → '),
      ...trial.findings.filter(f=>['solution','quotient-chain','table-formal','truth-table','finite-interpretation'].includes(f.key)).map(formatFinding)),
    refs:[runQuestion(run)], evidence:trial.error || trial.step==='logic'?'NOT-CLAIMED':'FINITE',
    source:run.id+' #'+(trial.index+1),
    data:{schema:'mcs-experiment/1',seed:s,step:trial.step,inputKey:trial.key,record,locale:lang,
      ...(trial.facts?.admissible===false?{admissible:false}:{})}});
}
export function trialCertificate(run:Run,trial:Trial,checker?:string):ResearchAsset|undefined {
  const {proof,receipt}=trial;
  if(!proof?.bundle || !trial.seed.problem) return;
  const ok=validReceipt(trial.seed.problem,proof,receipt,checker);
  const t=tr(run.state.locale);
  return autoVersion('proof-'+run.id+'-'+trial.index,{
    kind:'proof',title:t('自然演绎证书','Natural deduction certificate')+' #'+(trial.index+1),
    body:lines(trial.seed.problem.goal, t('实际使用','Used')+' · '+(proof.used.join(', ')||'∅'),
      ok?t('本机 Python 内核已核验此推导。开放假设仍须另证。','Replayed by the local Python kernel. Open hypotheses remain obligations.'):
      t('在本机使用 MCS Python 内核复核。','Replay with the local MCS Python kernel.'),
      ...proof.steps?.map(s=>s.id+' · '+s.rule+' · '+s.conclusion)??[]),
    refs:[runQuestion(run)], evidence:ok?'PROOF':'NOT-CLAIMED',source:run.id+' #'+(trial.index+1),
    data:stable({schema:'mcs-proof/1',problem:trial.seed.problem,proof,receipt})});
}

export const generalCriterion=(locale:Lang,refs:string[]):ResearchAsset=>{
  const t=tr(locale);
  return autoVersion('criterion-'+fingerprint(refs).slice(0,16),{kind:'proof',evidence:'NOT-CLAIMED',refs,
    title:t('映射通过商集分解的充要条件','Factorization through a quotient'),
    body:t('设 ∼ 是 X 上的等价关系，π 把元素送到它的等价类。F ∶ X → Y 唯一地写成 F = f ∘ π，当且仅当 x ∼ y 蕴含 F(x) = F(y)。必要性由 π(x) = π(y) 得出。反过来，在每个类上取 F 的共同值定义 f。这个值与代表元无关。π 满射保证唯一。人工论证，待核对。',
      'Let ∼ be an equivalence on X with quotient map π. A function F ∶ X → Y factors uniquely as f ∘ π iff equivalent inputs have equal outputs. Necessity follows from π(x) = π(y). Conversely define f by the common value on each class. This is independent of representatives, and surjectivity gives uniqueness. Human argument pending review.'),
    data:{schema:'mcs-factorization/1',scope:'sets',condition:'constant-on-classes'}});
};
export function runAssets(run:Run,checker?:string):ResearchAsset[] {
  const {pin,state}=run, {input,history,locale}=state;
  const t=tr(locale);
  const assets:ResearchAsset[]=[];
  const pins=[...(pin?[pin]:[]),...run.context?.related??[]].map(d=>{
    const id='input-'+fingerprint(run.pinNamespace?[d.ref,run.pinNamespace]:d.ref).slice(0,28);
    return autoVersion(id,{kind:'object',title:label(d.title),body:lines(d.ref.id+' @ '+d.ref.version+' #'+d.ref.anchor,d.source,
      d.source!==d.originalSource && t('起始版本','Original')+' · '+d.originalSource),
      refs:[],evidence:'REF',source:d.ref.id+' @ '+d.ref.version+' #'+d.ref.anchor,data:stable(d)});
  });
  assets.push(...pins);
  const premises=autoVersion('conditions-'+run.id,{kind:'assumption',title:t('背景与前提','Background and hypotheses'),
    body:lines(conditions(input,locale),...run.context?.steps.map(x=>x.before+' → '+x.after+' · '+x.state)??[],
      ...[...new Set(run.context?.edges.map(e=>e.note).filter(Boolean))]),
    refs:pins.map(assetKey),evidence:'NOT-CLAIMED',
    data:stable({schema:'mcs-background/1',declaration:pins.length?assetKey(pins[0]):undefined,
      edges:run.context?.edges,steps:run.context?.steps})});
  assets.push(premises);
  const q=runQuestion(run);
  const quoted=selectedText(run.anchor);
  assets.push({id:'q-'+run.id,version:'1',kind:'question',title:label(run.question),
    body:lines(quoted,goalText(input,locale),input.problem?.goal!==goalText(input,locale) && input.problem?.goal),
    refs:[assetKey(premises)],evidence:'NOT-CLAIMED',source:run.at,
    data:{schema:'mcs-question/1',networkVersion:run.networkVersion,seed:input}});
  if(run.form?.origin){
    const {key,related}=run.form.origin;
    // Keep the source version findable even after a user edits the new
    // input. A citation does not assert equality or inherit authentication.
    const refs=[...new Set([q,key,...related])];
    assets.push(autoVersion('continuation-'+run.id,{
      kind:'note',title:t('续研来源','Source of this continuation'),refs,
      body:lines(key,t('本次从这个版本继续。核对本轮实际输入与原件的差异。原论证与新算例分开复核。',
        'Compare these inputs with the source revision. Review earlier arguments independently of the new example.'),
        ...related.map(r=>t('相关外部论证，待复核','Related external argument, pending review')+' · '+r)),
      evidence:'NOT-CLAIMED',source:key,data:{schema:'mcs-citation/1',owner:q,target:key}}));
  }
  const trial=history[0];
  if(!trial) return assets;
  const cited=new Set<string>();
  for(const link of run.links??[]) {
    if(!link.support||link.kind==='gap'||link.kind==='analogy'||cited.has(link.support))continue;
    cited.add(link.support);
    const refs=[...new Set([q,link.target,link.support])];
    assets.push(autoVersion('citation-'+fingerprint(refs).slice(0,24),{
      kind:'note',title:t('引用先前研究','Prior work')+' · '+link.target,
      refs,body:lines(link.description,t('按发起时的版本引用。所引材料需单独核对。','Cited at submission time. Recheck the referenced version.')),
      source:link.target,evidence:'REF',data:{schema:'mcs-citation/1',owner:q,target:link.target,support:link.support}}));
  }
  const exp=experimentAsset(run,trial);assets.push(exp);
  const keys=new Map<string,string>();
  const findings=trial.findings;
  for(const f of findings) keys.set(f.key,'result-'+run.id+'-'+f.key+'@1');
  for(const f of findings) {
    const [kind,evidence]=findingKind(f);
    const uses=f.uses?.flatMap(name=>keys.has(name)?[keys.get(name)!]:[])??[];
    const refs=[assetKey(exp),...uses];
    const id=keys.get(f.key)!.split('@')[0];
    assets.push({id,version:'1',kind,title:label(f.title),body:formatFinding(f),refs,evidence,
      source:run.id+' #1 · '+f.key,data:stable({schema:'mcs-finding/1',finding:f})});
  }
  if(input.kind!=='formal' && !trial.error) assets.push(generalCriterion(locale,[q]));
  const discoveries=new Map<string,string>(),suggestions:ResearchAsset[]=[];
  const traceKey='log-'+run.id;
  for(const h of history) {
    const proof=trialCertificate(run,h,checker);
    if(proof) assets.push(proof);
    for(const f of h.findings) if(f.rule){
      const related=f.rule.premises.join('-')+'-'+f.rule.conclusion;
      const last=discoveries.get(related);
      const refs=[q,...last?[last]:[]];
      const [kind,evidence]=findingKind(f);
      const item=autoVersion('hyp-'+fingerprint([run.id,h.index,f.key]).slice(0,28),{
        kind,evidence,refs,title:label(f.title),source:run.id+' #'+(h.index+1),
        body:lines(formatFinding(f),f.kind==='counterexample'&&seedText(h.seed)),
        data:stable({schema:'mcs-hypothesis/1',finding:f,inputKey:h.key,
          samples:f.rule.basis.map(i=>({index:i,seed:history[i].seed,facts:history[i].facts})),
          ...(f.kind==='counterexample'?{seed:h.seed}:{}),index:h.index})});
      discoveries.set(related,assetKey(item));suggestions.push(item);
    }
  }
  assets.push(...suggestions);
  // Keep every input and construction in a compact transcript, excluding
  // private handle state, full draft revisions and unrelated attachments.
  const trace=history.map(h=>({step:h.step,index:h.index,key:h.key,lane:h.lane,parent:h.parent,label:h.label,seed:h.seed,
    facts:h.facts,error:h.error,summary:trialSummary(h,locale),findings:h.findings.filter(f=>f.rule),
    proof:h.proof?.digest,modelDigest:h.model?fingerprint(h.model):undefined}));
  const status=history.length+' / '+state.budget;
  assets.push(autoVersion(traceKey,{
    kind:'attempt',title:t('复算记录与待试方向','Replay log and frontier')+' · '+status,refs:[q,assetKey(exp),...suggestions.map(assetKey)],
    evidence:'NOT-CLAIMED',
    body:lines(t('一轮按一个输入计。使用 MCS 研究引擎逐项重放。','One unit per tested input. Replay the inputs with MCS.'),
      ...trace.map(h=>lines('#'+(h.index+1)+' '+h.label+' · '+h.summary,
        ...h.findings.map(f=>(f.kind==='counterexample'?t('推翻','Refuted'):t('待证','Open'))+' · '+f.title))),
      t('尚待尝试','Not attempted')+' · '+state.queue.length+' / '+t('队列外提议','Further proposals')+' · '+state.deferred,
      ...state.queue.slice(0,6).map(w=>w.label)),
    data:stable({schema:'mcs-trace/1',locale,budget:state.budget,trace,queue:state.queue,deferred:state.deferred,priority:state.priority})}));
  if(suggestions.length){
    const active=suggestions.filter(a=>a.kind==='claim'&&[...discoveries.values()].includes(assetKey(a)));
    const rejected=suggestions.filter(a=>a.kind==='counterexample');
    const basis=assets.filter(a=>a.kind==='definition'||a.kind==='assumption');
    assets.push(autoVersion('outline-'+run.id,{
      kind:'theory',evidence:'NOT-CLAIMED',title:t('从本轮观察形成的理论草案','Theory draft from this run'),
      body:lines(goalText(input,locale),t('构造与条件','Constructions and premises'),...basis.map(a=>'· '+a.title),
        t('待证猜想','Open conjectures'),...active.map(a=>'· '+a.title),
        !!rejected.length && t('已找到反例的推广','Refuted generalizations'),...rejected.map(a=>'· '+a.title),
        t('逐条检查量词、适用范围和构造。样本只用于提出问题或反驳全称断言。','Check all quantifiers, domains and constructions. Samples motivate questions or refute universal assertions.')),
      refs:[q,...basis.map(assetKey),...suggestions.map(assetKey)],
      data:{schema:'mcs-outline/1',open:active.map(assetKey),refuted:rejected.map(assetKey)}}));
  }
  return assets;
}

export function ledgerAssets(study:Study,checker?:string):ResearchAsset[] {
  const {ledger}=study;
  const audit=auditLedger(ledger,checker);
  const versions=auditVersions(ledger,audit);
  const out:ResearchAsset[]=[];
  for(const c of ledger.claims){
    const [id,version]=claimKey(c).split('@');
    out.push({id,version,kind:'claim',title:label(c.title),body:lines(c.text,c.formal?.goal!==c.text&&c.formal?.goal),
      evidence:'NOT-CLAIMED',refs:claimSources(c),source:c.source,data:stable({schema:'mcs-claim/1',claim:c,owner:c.question})});
  }
  const challenges=new Map(ledger.objections.map(c=>{
    const target=ledger.routes.find(r=>r.id===c.target);
    const ref=target?versions.keys.get(target.id)!:c.target;
    const owner=statement(ledger,target?.target??c.target)?.question;
    return [c,autoVersion('challenge-'+fingerprint(c).slice(0,16),{kind:'counterexample',title:'? '+ref,
      body:c.text,source:c.source,evidence:'NOT-CLAIMED',refs:[ref,...c.model&&c.source?[c.source]:[]],data:stable({schema:'mcs-challenge/1',owner,objection:c})})];
  }));
  for(const a of ledger.routes) {
    const state=audit.all.get(a.id)!;
    const objections=versions.disputes.get(a.id)!;
    const refs=[...versions.refs(a),...objections.map(c=>assetKey(challenges.get(c)!))];
    const [id,version]=versions.keys.get(a.id)!.split('@');
    const owner=statement(ledger,a.target)?.question;
    out.push({id,version,kind:'proof',title:label(statement(ledger,a.target)?.title??a.target),
      body:lines(a.text,...a.premises.map(p=>(p.assume?'Assume ':'Use ')+p.target),state.grade,...objections.map(c=>'? '+c.text)),refs,
      evidence:state.grade==='kernel'||state.grade==='manual'?'PROOF':'NOT-CLAIMED',source:a.date,
      data:stable({schema:'mcs-argument/1',argument:a,support:state,owner})});
  }
  return [...out,...challenges.values()];
}

/** Recheck a finite countermodel before it can affect a formal statement.
 * Natural-language claims and statements from another branch are untouched.
 * Keep the first exact witness with the affected proof, including its input. */
export function noteCountermodels(before:Study,after:Study):Study {
  const l=after.ledger;
  const all=l.claims!==before.ledger.claims;
  if(!l.claims.some(c=>c.formal)||(!all&&before.runs===after.runs))return after;
  const objects=new Map(l.claims.filter(c=>c.formal&&!c.formal.hypotheses?.length)
    .map(c=>[claimKey(c),c] as const));
  for(const objection of l.objections)if(objection.model)objects.delete(objection.target);
  if(!objects.size)return after;
  const additions:ResearchAsset[]=[],objections=[...l.objections];
  for(const run of after.runs){
    const start=all?0:before.runs.find(r=>r.id===run.id)?.state.history.length??0;
    for(const trial of run.state.history.slice(start)){
      if(!objects.size)break;
      const s=trial.seed;
      if(s.kind!=='algebra'||!s.problem||trial.facts?.admissible!==true||
         !trial.findings.some(f=>f.key==='table-formal'&&f.kind==='counterexample'))continue;
      const key=comparableGoal(s.problem);
      if(!key)continue;
      const {table,unit}=s.algebra;
      for(const [target,c] of objects){
        if(comparableGoal(c.formal!)!==key)continue;
        const actual=interpretTable(c.formal!,table,unit);
        if(!actual?.applicable||actual.value!==false)continue;
        const experiment=experimentAsset(run,trial);
        if(trial.index!==0)additions.push(experiment);
        const t=tr(run.state.locale);
        objections.push({target,date:run.at,source:assetKey(experiment),model:{table,unit},
          text:lines(t('同版本公式的有限反例','Finite countermodel of this exact statement')+' #'+(trial.index+1),
            c.formal!.goal,'e = '+unit,seedText(s),...actual.witness?.path??[])});
        objects.delete(target);
      }
    }
  }
  return objections.length===l.objections.length?after:{...after,ledger:{...l,objections},
    additions:mergeAssets(after.additions,additions)};
}

/** Preserve exact proof and review records when a new audit changes them.
 * Do not feed superseded proofs into proof search, suggestions or prompt scope.
 * An evolving trace is captured only at a real version boundary or if cited,
 * never once per worker tick. */
export function retainRevisions(before:Study,after:Study,checker?:string):Study {
  const previous=before.previousAssets??[],old:ResearchAsset[]=[],live:ResearchAsset[]=[];
  if(before.ledger!==after.ledger) {
    old.push(...ledgerAssets(before,checker));
    live.push(...ledgerAssets(after,checker));
  }
  if(before.runs!==after.runs){
    for(const run of before.runs) {
      const next=after.runs.find(r=>r.id===run.id);
      if(!next||next.state===run.state||!run.state.history.length)continue;
      if(run.status==='complete'||run.status==='stopped'||run.status==='paused'&&!run.local||
         run.state.budget!==next.state.budget) {
        old.push(...runAssets(run,checker));
        live.push(...runAssets(next,checker));
      } else {
        for(const prior of run.state.history) {
          const updated=next.state.history[prior.index];
          if(!updated||prior.receipt===updated.receipt||!prior.proof?.bundle)continue;
          const a=trialCertificate(run,prior,checker),b=trialCertificate(next,updated,checker);
          if(a)old.push(a);
          if(b)live.push(b);
        }
      }
    }
  }
  if(!old.length)return after;
  const current=new Set(live.map(assetKey));
  const archived=old.filter(a=>!current.has(assetKey(a)));
  if(!archived.length)return after;
  return {...after,previousAssets:mergeAssets(previous,archived)};
}

const resultCache=new WeakMap<Run,{checker?:string;assets:ResearchAsset[]}>();
export function projectSnapshot(study:Study,checker?:string):ResearchSnapshot {
  const outputs=study.runs.flatMap(r=>{
    let value=resultCache.get(r);
    if(!value||value.checker!==checker){value={checker,assets:runAssets(r,checker)};resultCache.set(r,value);}
    return value.assets;
  });
  const assets=mergeAssets(outputs,[...ledgerAssets(study,checker),...study.additions]);
  const run=currentRun(study);
  const questionId=study.selectedQuestion??(run?runQuestion(run):assets.find(a=>a.kind==='question')?assetKey(assets.find(a=>a.kind==='question')!):'');
  const revision=fingerprint([study.title,questionId,assets]).slice(0,24);
  return {schema:'mcs-research/1',projectId:study.id,title:study.title,revision,assets,questionId};
}

export function replaySeed(asset:ResearchAsset):Seed|undefined {
  const data=asset.data as {schema?:string;seed?:Seed}|undefined;
  if(!['mcs-question/1','mcs-experiment/1','mcs-hypothesis/1'].includes(data?.schema??'') || !data?.seed) return;
  const s=data.seed;
  try {
    if(s.kind==='geometry') analyzeGeometry(s.geometry);
    else if(s.kind==='algebra') analyzeAlgebra(s.algebra);
    else if(s.kind!=='formal' || !s.problem || !comparableGoal(s.problem)) return;
    return s;
  } catch {return;}
}

