import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {loadContentLibrary} from '../core/content-library.mjs';
import {parseAt,signature} from '../shared/research-term.mjs';
import {finiteInterpretations,verifyInterpretation} from '../shared/research-model.mjs';
import {analyzeRightUnit,rewriteResearch} from '../shared/research-network.mjs';
import {interpretTable} from '../shared/research-logic.mjs';
import {startStudy,stepStudy} from '../shared/research-run.mjs';
import {declarationProblem,materialize,chooseObject} from '../web/src/research/branch.ts';
import {createStudy,addRun,startRun,reapplyInput} from '../web/src/research/study.ts';
import {projectSnapshot,replaySeed} from '../web/src/research/projection.ts';
import {createResearchPackage,readResearchPackage} from '../web/src/research/exchange.ts';
import {transcript,replayTranscript} from '../web/src/research/transcript.ts';
import {verifySavedExploration} from '../web/src/research/backup-validation.ts';

const {objects,relations,objectVersion}=loadContentLibrary();
const library={objects,objectVersion,relations:relations.filter(r=>r.layer==='M')};
const branch=materialize(library,[]),n=branch.network;
const context={signature:'models/1',bases:['o','X','Y'],constants:[
  ['f','X -> X'],['P','X -> o'],['Q','X -> o'],['a','X'],['p','o'],['R','X -> Y -> o'],
].map(([name,type])=>({name,type,background:name}))};
const task=(goal,...conditions)=>({goal,context,hypotheses:conditions.map((formula,i)=>({id:'H'+(i+1),formula}))});

// Deliberately independent evaluator for small witnesses. Values of function
// types are nested arrays throughout, with no ranks or arithmetic encoding.
function evaluate(p,model){
  const sig=signature(p.context);
  const names=Object.fromEntries(model.assignment.map(a=>[a.name,a.value]));
  const range=type=>{
    if(typeof type==='string')return Array.from({length:type==='o'?2:model.order},(_,i)=>i);
    const targets=range(type[2]);
    return range(type[1]).reduce((acc)=>targets.flatMap(y=>acc.map(a=>[...a,y])),[[]]);
  };
  function term(t,env=[]){
    const [op,a,b]=t;
    if(op==='c')return {type:sig.constants[a],value:names[a]};
    if(op==='b')return {type:b,value:env[a]};
    if(op==='lam'){
      const results=range(a).map(v=>term(b,[v,...env]));
      return {type:['->',a,results[0].type],value:results.map(x=>x.value)};
    }
    const truth=value=>({type:'o',value:Number(value)});
    if(op==='logic')return truth(a==='true');
    if(a[0]==='logic'){
      const fn=term(b,env).value;
      return truth(a[1]==='all'?fn.every(Boolean):fn.some(Boolean));
    }
    if(a[0]==='app'&&a[1][0]==='logic'){
      const left=term(a[2],env).value, right=term(b,env).value;
      return truth({eq:isDeepStrictEqual(left,right),imp:!left||right,and:left&&right,or:left||right}[a[1][1]]);
    }
    const arg=term(b,env),fn=term(a,env);
    const index=range(arg.type).findIndex(x=>isDeepStrictEqual(arg.value,x));
    assert.ok(index>=0&&index<fn.value.length);
    return {type:fn.type[2],value:fn.value[index]};
  }
  const read=s=>term(parseAt(s,p.context,{formula:true,type:'o'})).value;
  for(const h of p.hypotheses??[])assert.equal(read(h.formula),1,h.id);
  assert.equal(read(p.goal),0,p.goal);
}

test('原库封闭公式的二元解释逐一用独立的显式函数表求值，无预置拓扑含义',()=>{
  let checked=0;
  for(const d of n.declarations.filter(d=>d.kind==='formula')){
    const p=declarationProblem(d),model=finiteInterpretations(p);
    if(model.status!=='countermodel')continue;
    assert.ok(verifyInterpretation(p,model));
    evaluate(p,model);
    assert.equal(verifyInterpretation({...p,environment:'another'},model),false);
    checked++;
  }
  assert.ok(checked>0);
  const two=finiteInterpretations(declarationProblem(n.declarations.find(d=>d.ref.id==='obj:tdg:t2')));
  assert.deepEqual(two.trace.slice(0,2).map(w=>w.value),[0,1]);
  assert.deepEqual(two.assignment[0].value,[[0,0],[0,0]]);
});

test('二阶右单位律枚举全部 32 组。删去前提后与运算表解释交叉核对，补回后排除该解释',()=>{
  const a=analyzeRightUnit(n);
  const p=declarationProblem(a.claim);
  const model=finiteInterpretations(p);
  assert.deepEqual([model.status,model.total,model.examined],['complete',32,32]);
  const removed=rewriteResearch(n,{positionId:a.premise.id,action:'drop'});
  const changed=declarationProblem(analyzeRightUnit(removed.network).claim);
  const m=finiteInterpretations(changed,2);
  assert.equal(m.status,'countermodel');
  evaluate(changed,m);
  const table=m.assignment.find(s=>s.name==='mul').value;
  assert.equal(interpretTable(changed,table,0).value,false);
  assert.deepEqual(m.trace.slice(0,2).map(s=>s.value),[0,1]);
  const fixed=finiteInterpretations({...changed,hypotheses:[{id:'unit',formula:a.premise.source}]});
  assert.deepEqual([fixed.status,fixed.admissible],['complete',8]);
  assert.notEqual(finiteInterpretations(p,3).status,'complete');
  assert.equal(finiteInterpretations(changed,1).status,'complete');
});

test('多类型、函数量词、合取与嵌套存在式，严格区分无模型、截断和未支持',()=>{
  for(const p of [
    task('forall x:X. P(x) -> Q(x)','P(a)','forall x:X. Q(x) -> P(x)'),
    task('exists x:X. P(x) ∧ Q(x)'),
    task('forall x:X. exists y:Y. R(x)(y)'),
    task('forall g:(X -> X). forall x:X. g(x) = x'),
    task('P(a) ∧ Q(a)','P(a)'),
    task('forall h:((X -> o) -> o). h(P) = h(Q)'),
  ]){
    const m=finiteInterpretations(p);
    assert.equal(m.status,'countermodel',p.goal+' '+m.reason);
    evaluate(p,m);
    const bogus=structuredClone(m);bogus.examined++;
    assert.ok(!verifyInterpretation(p,bogus));
  }
  for(const g of ['forall x:X. P(x) -> P(x)','forall x:X. exists y:X. y = f(x)',
      'forall g:(X -> X). forall h:(X -> X). (forall x:X. g(x) = h(x)) -> g = h',
      'forall x:X. forall x:X. x = x']){
    assert.equal(finiteInterpretations(task(g)).status,'complete',g);
  }
  const none=finiteInterpretations(task('Q(a)','p','p -> false'));
  assert.deepEqual([none.status,none.admissible],['empty',0]);
  assert.equal(finiteInterpretations(task('P(z)')).status,'unsupported');
  assert.equal(finiteInterpretations(task('exists x:X. P(x) ∨ Q(x)')).status,'unsupported');
  assert.equal(finiteInterpretations(task('forall g:((X -> X) -> X). g(f) = a'),3).status,'unsupported');
  assert.throws(()=>finiteInterpretations(task('p'),0));
  assert.throws(()=>startStudy({kind:'formal',problem:task('p'),modelOrder:8},1));
});

test('在研究包重放里校验反解释。改动模型或摘要均不能还原到已核对的结果',async()=>{
  const study=createStudy(library,'scope');
  study.form={...chooseObject(study.form,n,'obj:tdg:t2'),formal:{goal:'',premises:'',modelOrder:3}};
  const run=startRun(study,branch,{from:0,to:0},'zh');
  run.state=stepStudy(run.state);
  const trial=run.state.history[0];
  assert.equal(trial.model.status,'countermodel');
  assert.equal(trial.model.order,3);
  assert.ok(run.state.queue.every(w=>w.seed.modelOrder===3));
  const data=await readResearchPackage(await createResearchPackage(projectSnapshot(addRun(study,run))));
  const exp=data.assets.find(a=>a.kind==='experiment'&&replaySeed(a));
  assert.ok(verifyInterpretation(trial.seed.problem,exp.data.record.model));
  assert.equal(reapplyInput(study.form,replaySeed(exp),n).formal.modelOrder,3);
  const log=data.assets.map(transcript).find(Boolean);
  assert.deepEqual((await replayTranscript(log,trial.seed)).history[0].model,trial.model);
  log.trace[0].modelDigest='wrong';
  await assert.rejects(replayTranscript(log,trial.seed));
  trial.model.trace[0].value=99;
  await assert.rejects(verifySavedExploration(run.state));
});
