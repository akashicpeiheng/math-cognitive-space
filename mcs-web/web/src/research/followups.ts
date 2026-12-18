import {fingerprint} from '../../../shared/research-logic.mjs';
import {geometrySampleKey} from '../../../shared/research-geometry.mjs';
import {analyzeGradientLinearity,type GradientLinearityAnalysis} from '../../../shared/research-geometry-general.mjs';
import {type ImplicationReport,type Implication} from '../../../shared/research-implications.mjs';
import {replayTrial,type Trial} from '../../../shared/research-run.mjs';
import {type ResearchAsset,assetKey} from './assets.ts';
import {claimKey,writeArgument,derive,type Statement,type Ledger,type Argument} from './evidence.ts';
import {type Run,runQuestion,stable} from './study.ts';
import {autoVersion,experimentAsset} from './projection.ts';

const identity=(name:string,...values:unknown[])=>name+'-'+fingerprint(values).slice(0,28);

/** Pin the scope and the exact failed or successful inputs. Only a refutation
 * has finite evidence. A chain of known rules remains a proposed argument. */
export function implicationAsset(run:Run,report:ImplicationReport,item:Implication) {
  const t=(zh:string,en:string)=>run.state.locale==='zh'?zh:en;
  const q=runQuestion(run);
  const uses=report.rules.filter(r=>item.uses.includes(r.key)||item.invalidated.includes(r.key));
  const examples=[...new Set([...item.counterexamples,...uses.flatMap(x=>x.counterexamples),...item.basis])];
  const sampleIds=examples.slice(0,8);
  const experiments=sampleIds.map(i=>experimentAsset(run,run.state.history[i]));
  const primary=autoVersion(identity('inference',q,item.key),{
    title:item.title,kind:item.status==='refuted'?'counterexample':item.status==='candidate'?'proof':'claim',
    evidence:item.status==='refuted'?'FINITE':'NOT-CLAIMED',
    body:[report.background,item.title,item.detail,...item.steps.map((s,i)=>
      (i+1)+'. '+(s.temporary?t('临时假设','Assume')+' · ':'')+s.title+'\n'+s.detail),
      ...item.witness,...item.gaps,
      ...(examples.length>8?[t('本条只附前八个样本，其余见探索记录。','Eight samples attached. See the log for the rest.')]:[])].join('\n'),
    refs:[q,...experiments.map(assetKey)],data:stable({schema:'mcs-implication/1',item,uses,examples:sampleIds})});
  return {primary,assets:[...experiments,primary]};
}

// Use the recorded trial for provenance. A numerical sample can be shared by
// different hypotheses, but the reviewed argument belongs to just one of them.
function checkedGradient(run:Run,selected:Trial,submitted:GradientLinearityAnalysis) {
  const recorded=run.state.history[selected.index];
  const mismatch=()=>new Error(run.state.locale==='zh'
    ?'组合报告与本次试验不一致，请重新检验。'
    :'The combination report does not match this trial. Check the combination again.');
  if(!recorded || recorded.index!==selected.index || recorded.key!==selected.key || recorded.error || selected.error ||
      recorded.step!=='geometry' || selected.step!=='geometry' ||
      recorded.seed.kind!=='geometry' || selected.seed.kind!=='geometry')throw mismatch();
  const input=recorded.seed.geometry;
  if(input.condition!==selected.seed.geometry.condition || input.condition!==submitted.condition ||
      geometrySampleKey(input)!==geometrySampleKey(selected.seed.geometry))throw mismatch();

  // Recreate the trial key and the base asset's facts and witnesses from its seed.
  const trial=replayTrial(recorded,run.state.locale);
  if(trial.key!==recorded.key || trial.error)throw mismatch();

  // Only β and c are new inputs. Replay before saving or accepting a human
  // premise so the equations, interpretation and five hypotheses stay together.
  const analysis=analyzeGradientLinearity(input,submitted.equations.second.df,submitted.scalar,run.state.locale);
  if(fingerprint(analysis)!==fingerprint(submitted))throw mismatch();
  return {trial,analysis};
}

function combinationAssets(run:Run,{trial,analysis}:ReturnType<typeof checkedGradient>) {
  const t=(zh:string,en:string)=>run.state.locale==='zh'?zh:en;
  const base=experimentAsset(run,trial);
  const {equations:e,checks,coefficientLocus:where,problem,manualProof,formal}=analysis;
  const identityKey=identity('linear',run.id,trial.key,e.second.df,analysis.scalar);
  const experiment=autoVersion(identityKey,{
    title:t('梯度方程的线性组合','Linear combinations of gradient equations')+' · α + '+analysis.scalar+'β',
    kind:'experiment',evidence:'FINITE',refs:[assetKey(base)],
    body:[!analysis.admissible?t('所选前提不满足，只检验当前方程。','The premise fails. Results cover only these equations.'):undefined,
      ...Object.values(e).map(row=>row.expression+' = ('+row.df.join(', ')+') · '+row.solution+
        (row.particular?' · w₀ = ('+row.particular.join(', ')+')':'')),...where.witness].filter(Boolean).join('\n'),
    data:stable({schema:'mcs-gradient-linearity/1',seed:trial.seed,second:e.second.df,scalar:analysis.scalar,
      equations:e,checks,coefficientLocus:where,kernel:analysis.kernel,projection:analysis.projection})});
  const argument=autoVersion(identityKey+'-argument',{
    kind:'proof',title:t('线性与唯一性 · 待核对','Linearity and uniqueness · pending'),evidence:'NOT-CLAIMED',
    refs:[assetKey(experiment)],body:[manualProof.scope,...manualProof.steps.flatMap(s=>[s.title,s.detail]),formal.scope,...formal.gaps].join('\n'),
    data:stable({schema:'mcs-gradient-argument/1',problem,manualProof,formal})});
  return {experiment,argument,assets:[base,experiment,argument]};
}

export function gradientAssets(run:Run,trial:Trial,analysis:GradientLinearityAnalysis) {
  return combinationAssets(run,checkedGradient(run,trial,analysis));
}

export function gradientLedger(ledger:Ledger,run:Run,trial:Trial,submitted:GradientLinearityAnalysis,reviewed:boolean) {
  const t=(zh:string,en:string)=>run.state.locale==='zh'?zh:en;
  const checked=checkedGradient(run,trial,submitted);
  const {analysis}=checked;
  if(!analysis.formal.applicable)throw new Error(t('原方程无解或前提不满足','A source equation or premise failed'));
  const {argument,assets}=combinationAssets(run,checked);
  const titles:Record<string,string>={
    first:t('u 解第一条方程','u solves the first equation'),second:t('v 解第二条方程','v solves the second equation'),
    combine:t('线性组合仍解对应的方程','Combining solutions produces a solution'),
    target:t('z 解组合方程','z solves the combined equation'),
    unique:analysis.space==='vector'?t('向量解的唯一性','Uniqueness of the solution vector'):t('解类的唯一性','Uniqueness of the solution class'),
    conclusion:analysis.space==='vector'?t('梯度向量的线性组合','Linearity of gradient vectors'):t('解类的线性组合','Linearity of solution classes'),
  };
  const source=assetKey(argument),q=runQuestion(run);
  const claim=(id:string,formula:string):Statement=>({id:identity('lin',source,id),title:titles[id],
    text:formula,formal:{...analysis.problem,goal:formula,hypotheses:[]},question:q,source});
  const inputs=analysis.problem.hypotheses!.map(h=>({...h,statement:claim(h.id,h.formula)}));
  const goal=claim('conclusion',analysis.problem.goal);
  const entries=new Map(ledger.claims.map(c=>[claimKey(c),c]));
  for(const c of [...inputs.map(i=>i.statement),goal])entries.set(claimKey(c),c);
  const l={...ledger,claims:[...entries.values()]};
  const proofText=analysis.manualProof.steps.filter(s=>s.key==='domain-law'||s.key==='vector-law'||
    (analysis.space==='quotient'&&s.key==='class-law')).map(s=>s.detail).join('\n');
  const routes:Argument[]=[];
  const deps=inputs.map(h=>{
    const target=claimKey(h.statement);
    if(h.id==='unique'&&reviewed){
      const a=writeArgument(l,target,[],proofText,true);
      routes.push(a);return {target,assume:false,via:a.id};
    }
    return {target,assume:true};
  });
  const result=derive(l,claimKey(goal),deps);
  if(!result)throw new Error(t('形式目标不在当前签名内。','The target is outside the signature.'));
  routes.push(result);
  return {assets,active:claimKey(goal),ledger:{...l,routes:[...ledger.routes,...routes]}};
}
