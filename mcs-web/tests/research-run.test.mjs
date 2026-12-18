import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { loadContentLibrary } from '../core/content-library.mjs';
import { REPO_ROOT } from '../core/ontology.mjs';
import { checkBundle } from '../core/formal/kernel.mjs';
import { buildResearchNetwork, analyzeRightUnit, rewriteResearch } from '../shared/research-network.mjs';
import { makeTable } from '../shared/research-algebra.mjs';
import { proveResearch, interpretTable, propositionalTest, matchCertificate, formalVariations, comparableGoal } from '../shared/research-logic.mjs';
import { startStudy, workRemaining, addBudget, prioritize, reviewState, stepStudy, replayTrial, visibleTrial } from '../shared/research-run.mjs';
import { verifyResearchProof } from '../server/research-verifier.mjs';
import { createResearchRunner, registerResearchLocal } from '../server/research-local.mjs';
import { startTestServer } from './helpers.mjs';

const net=buildResearchNetwork(loadContentLibrary());
const original=analyzeRightUnit(net);
const change=rewriteResearch(net,{positionId:original.premise.id,action:'drop',scope:'single'});
const removed=analyzeRightUnit(change.network);
const problem=d=>({context:d.context,goal:d.source,environment:d.revision});
const group=problem(original.claim);
const weakened=problem(removed.claim);
const logic={signature:'research/test',bases:['o'],constants:['P','Q','R'].map(name=>({name,type:'o'}))};
const algebra={kind:'algebra',algebra:{table:makeTable(3,'diagonal'),unit:0,requireAssociative:false,requireUnit:false,goal:'bound'}};
const geometry={kind:'geometry',geometry:{matrix:[[1,0],[0,0]],df:[1,0],condition:'symmetric'}};
const advance=start=>{let s=start;while (workRemaining(s)) s=stepStudy(s);reviewState(s);return s;};

test('真实声明中的两个 λ 逐点相等，按实际量词返回反例，恢复前件后排除原反例',()=>{
  assert.ok(change.ok && original.hasPremise && !removed.hasPremise);
  const zero=makeTable(2,'zero'), reverse=makeTable(2,'reverse');
  const r=interpretTable(weakened,zero,0);
  assert.equal(r.value,false);
  assert.equal(r.witness.assignment.g,'0');
  assert.equal(r.witness.assignment.h,'1');
  assert.equal(interpretTable(weakened,reverse,0).value,true);
  assert.equal(interpretTable(group,zero,0).value,true);
  assert.equal(interpretTable(group,makeTable(2,'left'),0).value,true);
  assert.equal(interpretTable({...weakened,hypotheses:[{id:'U',formula:original.premise.source}]},zero,0).applicable,false);
  assert.equal(interpretTable(weakened,[[1,2],[0,1]],0),null);
  assert.ok(formalVariations(group).some(p=>p.rule.startsWith('drop')));
});

test('Python 内核重放真实右单位律证明。改变目标、理论、证书均拒绝复用',async()=>{
  const derivation=proveResearch(group);
  assert.equal(derivation.status,'candidate');
  const {bundle}=derivation;
  assert.ok(derivation.steps.length>5);
  assert.equal(matchCertificate(weakened,bundle).ok,false);
  assert.equal(matchCertificate({...group,environment:'different'},bundle).ok,false);
  const check=await verifyResearchProof(group,bundle,REPO_ROOT);
  assert.equal(check.status,'passed');
  assert.equal(check.kernelFormallyVerified,false);
  assert.ok(!JSON.stringify(check).includes(REPO_ROOT));
  assert.equal((await checkBundle(bundle,{python:process.env.MCS_WEB_PYTHON||'python3'})).proofSha256,check.proofSha256);
  const tamper=structuredClone(bundle);
  tamper.proofs.main.steps[0].rule='broken-rule';
  assert.notEqual((await verifyResearchProof(group,tamper,REPO_ROOT)).status,'passed');
});

test('仅使用实际前提，证明改变的假设不能继承旧证书；真值抽象另列',async()=>{
  const p={context:logic,goal:'Q',hypotheses:[{id:'H',formula:'P'},{id:'K',formula:'P -> Q'},{id:'extra',formula:'R'}]};
  const proof=proveResearch(p);
  assert.deepEqual(proof.used,['H','K']);
  assert.equal((await verifyResearchProof(p,proof.bundle,REPO_ROOT)).status,'passed');
  assert.ok(propositionalTest(p).assignment===null);
  const other={...p,hypotheses:p.hypotheses.slice(1)};
  assert.equal(matchCertificate(other,proof.bundle).ok,false);
  assert.deepEqual(propositionalTest(other).assignment,{P:false,Q:false,R:true});
  assert.equal(comparableGoal({...p,goal:'Unknown'}),null);
  assert.ok(advance(startStudy({kind:'formal',problem:p},6)).history.length>=3);
});

test('有限计算主线与旁支共享预算。新反例、修正及下一步可重放、干预和续算',()=>{
  for(const seed of [algebra,geometry]){
    const one=advance(startStudy(seed,1));
    assert.ok(one.queue.length>0);
    assert.equal(one.history.length,1);
    assert.deepEqual(stepStudy(one),one);
    const second=one.queue.at(-1);
    const chosen=stepStudy(addBudget(prioritize(one,second.key),1));
    assert.equal(chosen.history[1].key,second.key);
    const s=advance(addBudget(JSON.parse(JSON.stringify(one)),10));
    assert.deepEqual(s,advance(startStudy(seed,11)));
    assert.equal(s.history.length,11);
    assert.ok(s.history.filter(h=>h.lane==='main').length>5);
    assert.ok(s.history.some(h=>h.lane==='side'));
    s.history.forEach(h=>{
      assert.ok(!h.error);
      assert.deepEqual(replayTrial(h).facts,h.facts);
      if(h.index) assert.ok(h.parent<h.index);
    });
    const bad=structuredClone(s);
    bad.history[0].key='bad';
    assert.throws(()=>reviewState(bad));
    if(seed===algebra){
      assert.ok(s.history.some(h=>h.facts.n===4 && h.facts.s===3 && visibleTrial(h,'focus')));
      assert.ok(s.history.some(h=>h.findings.some(f=>f.key.startsWith('test-reject'))));
      assert.ok(s.history.some(h=>h.findings.some(f=>f.key.startsWith('test-repair'))));
    }
  }
  assert.throws(()=>startStudy(geometry,0));
  assert.throws(()=>addBudget(startStudy(algebra,2),999));
});

test('本机账本从中断点恢复，确认写入一次，证书在本机重新核对',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mcs-runs-'));
  const config={repoRoot:REPO_ROOT,dbFile:join(dir,'db')};
  let local=createResearchRunner(config);
  t.after(()=>{local.close();rmSync(dir,{recursive:true,force:true});});
  const token=randomBytes(32).toString('hex');
  const send=(action,state)=>local.request({action,token,state});
  const start=advance(startStudy({...algebra,problem:group},3));
  const state=addBudget(start,24);
  send('start',state);
  assert.equal(send('start',state).state.history.length,3);
  assert.throws(()=>send('start',addBudget(state,1)));
  local.close();
  local=createResearchRunner(config);
  assert.equal(send('read').status,'interrupted');
  assert.deepEqual(send('read').state,JSON.parse(JSON.stringify(state)));
  send('resume');
  assert.equal(send('pause').status,'paused');
  send('resume');
  let done;
  for(let i=0;i<200;i++){
    await new Promise(resolve=>setTimeout(resolve,25));
    done=send('read');if(done.status!=='running') break;
  }
  assert.equal(done.status,'complete');
  reviewState(done.state);
  assert.equal(done.state.history.length,27);
  assert.equal(done.state.history.find(h=>h.step==='logic').receipt.status,'passed');
  assert.equal(send('resume').state.history.length,27);
  send('remove');assert.throws(()=>send('read'));
});

test('活动库只投影 M，本机任务拒绝跨源，公开模式不挂载写入口',async t=>{
  const routes=[];
  registerResearchLocal({route:(method)=>routes.push(method),config:{publicMode:true},enabled:true});
  assert.deepEqual(routes,['GET']);
  const server=await startTestServer();t.after(()=>server.cleanup());
  const root='http://127.0.0.1:'+server.server.address().port+'/api/v2/research/';
  const lib=(await (await fetch(root+'library')).json()).data;
  assert.ok(lib.objects.some(o=>o.id==='obj:group:injective'));
  assert.ok(lib.relations.every(r=>r.layer==='M'));
  assert.deepEqual(Object.keys(lib).sort(),['objectVersion','objects','relations']);
  assert.equal((await (await fetch(root+'runtime')).json()).data.local,true);
  const request=origin=>fetch(root+'local',{method:'POST',headers:{origin},body:JSON.stringify({action:'verify',problem:group,bundle:proveResearch(group).bundle})});
  assert.equal((await request('http://127.0.0.1:1')).status,403);
  assert.equal((await (await request(new URL(root).origin)).json()).data.status,'passed');
});

test('内部量词名不捕获原文后续自由变量，缺失类型、表项、模型解释都拒绝',()=>{
  const problem=goal=>({context:group.context,goal});
  const reflexive=problem('forall x:G. x=x'),proof=proveResearch(reflexive);
  assert.ok(proof.bundle);
  const alpha=problem('forall e:G. e=e');
  assert.equal(comparableGoal(alpha),comparableGoal(reflexive));
  for(const p of [
    problem('forall e:G. e=e_1'),problem('forall x:G. forall x:G. x=x_1'),
    problem('forall e:G. forall e_1:G. e=e_2'),
    problem('forall x:G. x=y'),problem('free=e -> free=e'),
    {...reflexive,context:{...group.context,bases:['G','o','G']}},
    {...reflexive,context:{...group.context,constants:[...group.context.constants,{name:'X',type:'U -> G'}]}},
  ]) {
    assert.equal(comparableGoal(p),null);
    assert.equal(!!proveResearch(p).bundle,false);
    assert.equal(matchCertificate(p,proof.bundle).ok,false);
    assert.equal(interpretTable(p,[[0,0],[1,1]],0),null);
  }
  const distinct=problem('forall e:G. forall e_1:G. e=e_1');
  assert.equal(interpretTable(distinct,[[0,0],[1,1]],0).value,false);
  for(const table of [[Array(1)],[[0,1],[1,'1']],[[true]],[[null]],[undefined]]){
    assert.equal(interpretTable(weakened,table,0),null);
  }
});

test('失败的实际前提不产生原题反例，表统计和形式检验分列',()=>{
  const a={...algebra,algebra:{...algebra.algebra,table:makeTable(2,'zero'),goal:'injective'},
    problem:{...weakened,hypotheses:[{id:'U',formula:original.premise.source}]}};
  const h=advance(startStudy(a,1)).history[0];
  assert.equal(h.facts.admissible,false);
  assert.equal(h.facts.formalApplicable,false);
  assert.equal(h.facts.tableAdmissible,true);
  assert.equal(h.facts.goalHolds,null);
  assert.equal(visibleTrial({...h,index:1},'focus',a),false);
  assert.ok(h.findings.find(f=>f.key==='table-formal'&&f.detail==='U'));
  assert.ok(h.findings.find(f=>f.key==='domain'&&f.kind==='gap'));
  assert.ok(h.findings.find(f=>f.key==='separation-test').witness[0].includes('⇔'));
  const actual={...a,problem:weakened};
  const refutation=advance(startStudy(actual,1)).history[0];
  assert.equal(refutation.facts.goalHolds,false);
  assert.equal(visibleTrial({...refutation,index:1},'focus',actual),true);
  assert.equal(visibleTrial({...refutation,index:1},'focus',a),false);
});

test('后续试验保留推导引用闭包。已测的非结合表反驳幂零半群推广',()=>{
  const seed={...algebra,algebra:{...algebra.algebra,goal:'quotient',table:makeTable(3,'truncated')}};
  const state=advance(startStudy(seed,160));
  assert.ok(state.history.some(h=>h.facts.binary&&!h.facts.associative));
  for(const h of state.history) {
    if(!h.facts.associative)assert.equal(h.facts.nilpotent,false);
    for(const f of h.findings){
      for(const ref of f.uses??[])assert.ok(h.findings.some(r=>r.key===ref),h.index+' '+ref);
      if(f.kind==='conjecture'&&f.rule?.conclusion==='nilpotent'&&f.rule.premises.join(',')==='binary'){
        assert.ok(!state.history.slice(0,h.index+1).some(row=>row.facts.binary&&!row.facts.associative));
      }
    }
  }
});

test('研究输入在消费预算前校验，检查点拒绝伪优先级、回指、队列结果和假设样本',()=>{
  assert.throws(()=>startStudy({...geometry,geometry:{...geometry.geometry,df:[1,'1/0']}},1));
  assert.throws(()=>startStudy({...algebra,algebra:{...algebra.algebra,unit:99}},1));
  const state=advance(startStudy(algebra,30));
  for(const change of [
    s=>{s.history[0].parent=1;},s=>{s.deferred=-1;},s=>{s.priority='wrong';},
    s=>{s.queue[0].proof={used:[]};},s=>{s.queue[0].parent=s.history.length;},
    s=>{s.history.flatMap(h=>h.findings).find(f=>f.rule).rule.basis=[s.history.length];},
    s=>{s.history.flatMap(h=>h.findings).find(f=>f.rule).rule.conclusion='alien';}
  ]){
    const broken=structuredClone(state);
    change(broken);
    assert.throws(()=>reviewState(broken));
  }
});

test('定向反驳逐次消费预算，构造出的表与微分实际满足所质疑的每个前提',()=>{
  const inputs=[
    ...['truncated','diagonal','left','zero','cyclic','reverse'].map(k=>({kind:'algebra',
      algebra:{table:makeTable(3,k),unit:0,requireUnit:false,requireAssociative:k==='truncated',goal:k==='truncated'?'quotient':'bound'}})),
    ...[[1,0],[1,1],[1,-1]].map(([x,y])=>({kind:'geometry',geometry:{matrix:[[x,0],[0,y]],condition:'symmetric',df:[1,0]}}))
  ];
  for(const seed of inputs){
    const s=advance(startStudy(seed,100,'zh'));
    const main=s.history.filter(h=>h.lane==='main').length;
    assert.equal(s.history.length,100);
    assert.ok(main>50&&main<100);
    let refuted=0,attempts=0;
    for(const h of s.history)if(h.label.startsWith('尝试推翻')){
      const origin=s.history[h.parent];
      const proposal=origin.findings.find(f=>f.kind==='conjecture'&&f.rule&&h.label.startsWith('尝试推翻 #'+(origin.index+1)+' · '+f.title+' · '));
      assert.ok(proposal,h.label);
      assert.equal(h.lane,'side');
      const facts=replayTrial(h).facts;
      assert.ok(facts.admissible);
      const {premises,conclusion}=proposal.rule;
      for(const premise of premises)assert.equal(facts[premise],true,h.label);
      attempts++;
      if(facts[conclusion]===false)refuted++;
    }
    assert.ok(attempts>0&&refuted>0);
  }
});

test('有理数的其他写法、改换面板中的条件，不能产生新的几何样本',async()=>{
  const {geometrySampleKey}=await import('../shared/research-geometry.mjs');
  const a={matrix:[['1/2','0'],[0,'-0']],df:['2/4',0],condition:'symmetric'};
  const b={matrix:[['0.500',0],[0,0]],df:['1/2','0/7'],condition:'positive'};
  assert.equal(geometrySampleKey(a),geometrySampleKey(b));
  const s=advance(startStudy({kind:'geometry',geometry:a},80));
  for(const h of s.history)for(const f of h.findings)if(f.rule){
    const keys=f.rule.basis.map(i=>geometrySampleKey(s.history[i].seed.geometry));
    assert.equal(keys.length,new Set(keys).size);
  }
});
