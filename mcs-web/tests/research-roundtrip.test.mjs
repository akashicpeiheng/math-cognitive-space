import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {loadContentLibrary} from '../core/content-library.mjs';
import {clauseRewrite} from '../shared/research-network.mjs';
import {makeTable} from '../shared/research-algebra.mjs';
import {fingerprint} from '../shared/research-logic.mjs';
import {addBudget,prioritize,stepStudy,workRemaining,reviewState,visibleTrial,criticalTrial} from '../shared/research-run.mjs';
import {materialize,applyChange,declFor,chooseObject,unitChange,metricChanges,seedOf,PARTS,GRADIENT,GROUP} from '../web/src/research/branch.ts';
import {createStudy,addRun,startRun,runQuestion,reapplyInput,mergeAssets} from '../web/src/research/study.ts';
import {projectSnapshot,ledgerAssets,replaySeed,runAssets,generalCriterion} from '../web/src/research/projection.ts';
import {transcript,replayTranscript} from '../web/src/research/transcript.ts';
import {reconstructInput} from '../web/src/research/reconstruction.ts';
import {assetKey} from '../web/src/research/assets.ts';
import {findReuse} from '../web/src/research/reuse.ts';
import {emptyLedger,claimKey,writeArgument,auditLedger} from '../web/src/research/evidence.ts';
import {scopeKeys,selectResearchScope,createResearchPackage,readResearchPackage,dependencyGaps} from '../web/src/research/exchange.ts';
import {buildResearchPrompts} from '../web/src/research/research-prompts.ts';
import {startTestServer} from './helpers.mjs';
const {objectVersion,objects,relations}=loadContentLibrary();
const lib={objectVersion,objects,relations:relations.filter(r=>r.layer==='M')};
const root=materialize(lib,[]);
const blank=()=>createStudy(lib,'rev');
const make=(form,n=12)=>startRun({...blank(),form,budget:n},materialize(lib,form.changes),{from:0,to:0},'zh');
const finish=r=>{while(workRemaining(r.state))r.state=stepStudy(r.state);r.status='complete';return r;};
const snap=r=>projectSnapshot(addRun(blank(),r));
const narrowed=(s,q=s.questionId)=>selectResearchScope(s,scopeKeys(s,q),q);
const geo=(condition='symmetric')=>({...blank().form,engine:'geometry',objectId:GRADIENT,
  geometry:{matrix:[[1,0],[0,0]],df:[1,0],condition},changes:metricChanges(root.network,condition)});
const alg=(goal='quotient')=>({...blank().form,engine:'algebra',algebra:{table:makeTable(3,goal==='quotient'?'truncated':'diagonal'),unit:0,
  goal,requireUnit:false,requireAssociative:goal==='quotient'},changes:[unitChange(root.network,false)]});

test('逐一重建活动公式，两个声明共用签名也不串线；私人量词改写从包内原件重建',async()=>{
  let count=0;
  for(const d of root.network.declarations.filter(d=>d.kind==='formula')){
    const form={...chooseObject(blank().form,root.network,d.ref.id,d.ref.anchor),engine:'formal'};
    const seed=seedOf(form,root.network);
    const rebuilt=reapplyInput(blank().form,seed,root.network);
    assert.equal(rebuilt.objectId,d.ref.id);assert.equal(rebuilt.anchor,d.ref.anchor);
    assert.equal(fingerprint(seedOf(rebuilt,root.network)),fingerprint(seed));count++;
  }
  assert.ok(count>=60);
  const d=declFor(root.network,'obj:group:right-unit');
  const pos=root.network.positions.find(p=>p.revision===d.revision&&p.path==='$');
  const change={type:'rewrite',request:{positionId:pos.id,action:'exists',scope:'single'}};
  const result=applyChange(root.network,change);
  const form={...chooseObject(blank().form,result.network,d.ref.id),engine:'formal',changes:[change]};
  const r=finish(make(form,3)),s=snap(r);
  const loaded=await readResearchPackage(await createResearchPackage(s));
  const question=loaded.assets.find(a=>a.kind==='question');
  const restored=reconstructInput(question,loaded,blank().form,replaySeed(question),root);
  const rerun=make(restored,3);
  assert.equal(rerun.pin.ref.id,'obj:group:right-unit');
  assert.equal(rerun.pin.revision,r.pin.revision);
  assert.deepEqual(rerun.state.input,r.state.input);
  const pin=loaded.assets.find(a=>a.kind==='object'&&a.data.ref.id===d.ref.id);
  pin.data.source=d.source;
  assert.throws(()=>reconstructInput(question,loaded,blank().form,replaySeed(question),root));
});

test('重放按预算、干预、顺序和队列复算，拒绝输入、路径、事实、猜想与前沿伪造',async()=>{
  for(const form of [alg('bound'),geo(),blank().form]){
    const r=make(form,4);finish(r);
    r.state=prioritize(r.state,r.state.queue[1].key);
    r.state=addBudget(prioritize(r.state,r.state.queue.at(-1).key),12);
    finish(r);
    if(r.state.queue.length>1)r.state=prioritize(r.state,r.state.queue[1].key);
    if(r.state.queue.length)r.state=prioritize(r.state,r.state.queue.at(-1).key);
    const original=snap(r);
    const answer=await readResearchPackage(await createResearchPackage(original));
    const data=answer.assets.map(transcript).find(Boolean);
    const fresh=await replayTranscript(data,r.state.input);
    assert.deepEqual(JSON.parse(JSON.stringify(fresh)),JSON.parse(JSON.stringify(r.state)));
    for(const change of [
      d=>{d.trace[1].parent=15;},d=>{d.trace[1].key=d.trace[0].key;},
      d=>{d.trace[0].facts={wrong:true};},d=>{d.trace[0].findings.push({title:'fiction'});},
      d=>{d.queue.reverse();},d=>{d.deferred++;},
    ]){
      const invalid=structuredClone(data);change(invalid);
      await assert.rejects(replayTranscript(invalid,r.state.input));
    }
    const reverted=reconstructInput(answer.assets.find(a=>a.kind==='question'),answer,blank().form,r.state.input,root);
    assert.equal(make(reverted).pin.ref.id,r.pin.ref.id);
    assert.deepEqual(make(reverted).state.input,r.state.input);
  }
});

test('取商与梯度问题按问归集，前提、归纳猜想、反驳、修正与独立核验资料可移交',async()=>{
  const a=finish(make(alg('bound'),24)),b=finish(make(geo(),24)),c=finish(make(geo('positive'),12));
  const s=projectSnapshot([a,b,c].reduce(addRun,blank()));
  for(const r of [a,b,c]){
    const scoped=narrowed(s,runQuestion(r));
    assert.equal(scoped.assets.filter(i=>i.kind==='question').length,1);
    assert.equal(dependencyGaps(scoped.assets).size,0);
    const discovery=r.state.history.flatMap(h=>h.findings).filter(f=>f.rule);
    assert.ok(discovery.length);
    const claims=scoped.assets.filter(a=>a.data?.schema==='mcs-hypothesis/1');
    assert.equal(claims.length,discovery.length);
    assert.ok(scoped.assets.some(a=>a.kind==='theory'));
    const out=buildResearchPrompts(scoped,['initialize','focus','resume'],{locale:'zh',inline:false});
    assert.equal(out.error,'');
    for(const f of discovery)assert.ok(out.files['prompts/resume.md'].includes(f.title));
    for(const item of claims)for(const sample of item.data.samples){
      const original=r.state.history[sample.index];assert.equal(fingerprint(sample.seed),fingerprint(original.seed));
      for(const name of item.data.finding.rule.premises)assert.equal(original.facts[name],true);
    }
    if(r===c) assert.match(out.files['prompts/focus.md'],/不满足所选前提/);
    if(r===b){
      assert.ok(scoped.assets.some(p=>p.data?.ref?.id===PARTS && !p.data.source.includes('PositiveDefinite')));
      assert.ok(scoped.assets.some(p=>p.data?.ref?.id===GRADIENT));
      const bg=scoped.assets.find(p=>p.kind==='assumption');
      assert.ok(bg.data.edges.some(e=>e.useKind==='proof'));
      assert.doesNotMatch(JSON.stringify(scoped),new RegExp(a.id));
    }
    const after=await readResearchPackage(await createResearchPackage(scoped,{promptFiles:out.files}));
    assert.deepEqual(buildResearchPrompts(after,['initialize','focus','resume'],{locale:'zh',inline:false}),out);
  }
});

test('复核异议改变受损证明的版本，保留独立支路与假设。跨问题的引用不带出同题旁稿',()=>{
  const l=emptyLedger();
  const source=generalCriterion('zh',[]);
  const q=(id,body)=>({id,body,title:body,version:'1',kind:'question',refs:[],evidence:'NOT-CLAIMED'});
  const q1=q('q1','PRIVATE_SELECTED1'),q2=q('q2','PRIVATE_SELECTED2');
  function claim(id,text,question,source){
    const c={id,title:id,text,question:assetKey(question),source};
    l.claims.push(c);return claimKey(c);
  }
  function prove(id,target,premises){
    const a={...writeArgument(l,target,premises,id,true),id}; l.routes.push(a);return a;
  }
  const A=claim('a',source.body,q1,assetKey(source)),B=claim('b','b',q2);
  const given=prove('prior',A,[]),other=prove('independent',A,[]);
  const used=prove('via',B,[{target:A,via:given.id,assume:false}]);
  const conditional=prove('if',B,[{target:A,assume:true}]);
  const old=ledgerAssets({ledger:l});
  l.objections.push({target:given.id,text:'bad premise',date:'v2'});
  const current=ledgerAssets({ledger:l});
  const key=(assets,id)=>assetKey(assets.find(a=>a.id===id));
  for(const id of [given.id,used.id])assert.notEqual(key(old,id),key(current,id));
  for(const id of [other.id,conditional.id])assert.equal(key(old,id),key(current,id));
  assert.doesNotThrow(()=>mergeAssets(old,current));
  const s={schema:'mcs-research/1',projectId:'p',revision:'r',title:'proof',questionId:assetKey(q1),assets:[q1,q2,source,...current]};
  const one=narrowed(s),two=narrowed(s,assetKey(q2));
  assert.doesNotMatch(JSON.stringify(one),/PRIVATE_SELECTED2/);
  assert.doesNotMatch(JSON.stringify(two),/PRIVATE_SELECTED1/);
  assert.ok(two.assets.some(a=>a.id===given.id));
  assert.ok(two.assets.some(a=>a.body==='bad premise'));
  assert.equal(auditLedger(l).all.get(used.id).grade,'review');
  assert.equal(dependencyGaps(two.assets).size,0);
  assert.ok(dependencyGaps(two.assets.filter(a=>assetKey(a)!==assetKey(source))).has(key(current,used.id)));
  const currentRun=make(alg());
  currentRun.links=findReuse(currentRun,[s]);
  const link=currentRun.links.find(x=>x.kind==='criterion');
  assert.equal(link.support,key(current,other.id));
  const alone=runAssets(finish(currentRun));
  const citation=alone.find(a=>a.data?.schema==='mcs-citation/1');
  assert.ok(citation.refs.includes(link.target)&&citation.refs.includes(link.support));
  assert.ok(dependencyGaps(alone).has(assetKey(citation)));
  assert.doesNotMatch(JSON.stringify(alone),/PRIVATE_SELECTED1/);
});

test('长任务保留主问题和新构造，将超 2 MiB 的实际检查点交给本机并按同一预算取回',async t=>{
  const srv=await startTestServer();
  t.after(()=>srv.cleanup());
  const r=finish(make(alg(),1000));
  const {state}=r;
  reviewState(state);
  for(let i=0;i<1000;i+=100){
    const chunk=state.history.slice(i,i+100);
    const main=chunk.filter(h=>h.lane==='main');
    assert.ok(main.length>50&&main.length<100);
    assert.ok(main.filter(h=>h.facts?.admissible).length>40);
  }
  for(const mode of ['focus','selected','all']){
    for(const h of state.history.filter(t=>criticalTrial(t,state.input))) assert.ok(visibleTrial(h,mode,state.input));
  }
  const token=randomBytes(32).toString('hex');
  const endpoint=srv.origin+'/api/v2/research/local';
  const send=async(action,payload={})=>{
    const result=await fetch(endpoint,{method:'POST',headers:{origin:srv.origin,'content-type':'application/json'},
      body:JSON.stringify({action,token,...payload})});
    assert.equal(result.status,200); return (await result.json()).data;
  };
  assert.ok(Buffer.byteLength(JSON.stringify(state))>2*1024*1024);
  const receipt=await send('start',{state});
  assert.equal(receipt.state.history.length,1000);
  let read=await send('read');
  for(let i=0;i<40&&read.status==='running';i++){
    await new Promise(resolve=>setTimeout(resolve,25));read=await send('read');
  }
  assert.equal(read.status,'complete');
  assert.equal(fingerprint(read.state),fingerprint(state));
  await send('remove');
});

test('同对象的有限反例触发原证明复核，保留未命中条件、异版和旧审计快照',async()=>{
  const {noteCountermodels,retainRevisions}=await import('../web/src/research/projection.ts');
  const form=alg('injective');
  form.algebra.table=makeTable(2,'zero');form.algebra.requireAssociative=false;
  const r=finish(make(form,1)),p=r.state.input.problem;
  assert.equal(r.state.history[0].facts.goalHolds,false);
  const study={...blank(),form};
  const ledger=study.ledger;
  const register=(id,formal)=>{
    const claim={id,title:id,text:id,formal,question:runQuestion(r)};
    ledger.claims.push(claim);return claimKey(claim);
  };
  const falseClaim=register('C',p);
  const cond=register('H',{...p,goal:'forall x:G. mul(x)(e)=x'});
  const changed=register('other',{...p,environment:'different'});
  const unrelated=register('prose',undefined);
  const direct=writeArgument(ledger,falseClaim,[],'未使用前提的论证',true);
  const good=writeArgument(ledger,falseClaim,[{target:cond,assume:true}],'利用右单位律',true);
  const derived=writeArgument(ledger,unrelated,[{target:falseClaim,assume:false,via:direct.id}],'继续引用第一条',true);
  const other=writeArgument(ledger,changed,[],'另一版本',true);
  ledger.routes.push(direct,good,derived,other);
  const qa=ledgerAssets(study);
  const updated=retainRevisions(study,noteCountermodels(study,addRun(study,r)));
  assert.equal(updated.ledger.objections.length,1);
  const issue=updated.ledger.objections[0];
  assert.equal(issue.target,falseClaim);
  assert.equal(issue.model.unit,0);
  const audit=auditLedger(updated.ledger);
  assert.equal(audit.all.get(direct.id).grade,'review');
  assert.equal(audit.all.get(derived.id).grade,'review');
  assert.equal(audit.all.get(good.id).grade,'manual');
  assert.deepEqual(audit.best.get(falseClaim).assumes,[cond]);
  assert.equal(audit.all.get(other.id).grade,'manual');
  const before=assetKey(qa.find(a=>a.id===direct.id));
  assert.ok(updated.previousAssets.some(a=>assetKey(a)===before));
  assert.ok(!updated.previousAssets.some(a=>a.id===good.id));
  const s=projectSnapshot(updated);
  assert.ok(!s.assets.some(a=>assetKey(a)===before));
  assert.ok(s.assets.some(a=>assetKey(a)===issue.source));
  assert.ok(s.assets.find(a=>a.data?.schema==='mcs-challenge/1').refs.includes(issue.source));
  assert.equal(dependencyGaps(s.assets).size,0);
  const again=noteCountermodels(updated,{...updated,ledger:{...updated.ledger,claims:[...updated.ledger.claims]}});
  assert.equal(again.ledger.objections.length,1);
  const recovered=await readResearchPackage(await createResearchPackage(s));
  assert.ok(!recovered.assets.some(a=>assetKey(a)===before));
  assert.ok(recovered.assets.some(a=>a.kind==='counterexample'&&a.refs.includes(issue.source)));
});

test('跨题复用一般判据，打包默认停在旧题选段之外，完整恢复后来源链接指向副本',async()=>{
  const {restoreCopies}=await import('../web/src/research/repository.ts');
  const {backupFile,readBackup}=await import('../web/src/research/study.ts');
  const r=finish(make(geo(),3));
  const secret='EARLIER_SELECTED_QUESTION';
  r.anchor={from:0,to:secret.length,original:secret,revision:fingerprint(secret)};
  const source=generalCriterion('zh',[runQuestion(r)]);
  const base=addRun(blank(),r);
  const claim={id:'criterionTest',title:'因子化',text:source.body,source:assetKey(source),question:runQuestion(r)};
  base.ledger.claims.push(claim);
  base.ledger.routes.push(writeArgument(base.ledger,claimKey(claim),[],source.body,true));
  const later=finish(make(alg(),3)),s=projectSnapshot(base);
  later.links=findReuse(later,[s]);
  assert.ok(later.links.some(link=>link.kind==='criterion'));
  const scoped=narrowed(projectSnapshot(addRun(base,later)));
  assert.ok(scoped.assets.some(a=>assetKey(a)===assetKey(source)));
  assert.ok(!JSON.stringify(scoped).includes(secret));
  assert.ok(dependencyGaps(scoped.assets).get(assetKey(source)).includes(runQuestion(r)));
  const prompt=buildResearchPrompts(scoped,['resume'],{locale:'zh',inline:true});
  assert.ok(!JSON.stringify(prompt).includes(secret));
  assert.equal(prompt.error,'');
  const second=addRun(blank(),later);
  second.parent={id:base.id,revision:s.revision};
  const restored=restoreCopies(readBackup(backupFile([base,second],[lib])).studies);
  assert.notEqual(restored[0].id,base.id);
  assert.equal(restored[1].parent.id,restored[0].id);
  assert.ok(restored[1].runs[0].links.every(link=>link.study===restored[0].id));
  assert.deepEqual(restored[1].runs[0].links.map(l=>l.target),later.links.map(l=>l.target));
});

test('数学字母跨标题截取边界，选区偏移和提示词逐字往返',async()=>{
  const draft='甲'.repeat(159)+'𝑥→𝑦';
  const run=finish(startRun({...blank(),draft,budget:2},root,{from:0,to:draft.length},'zh'));
  assert.equal(run.question,'甲'.repeat(159)+'𝑥');
  assert.equal(run.anchor.to,draft.length);
  const initial=snap(run);
  const out=buildResearchPrompts(initial,['focus'],{locale:'zh',inline:true});
  assert.equal(out.error,'');
  const restored=await readResearchPackage(await createResearchPackage(initial,{promptFiles:out.files}));
  const again=buildResearchPrompts(restored,['focus'],{locale:'zh',inline:true});
  assert.ok(out.files['prompts/focus.md'].includes(draft));
  assert.deepEqual(out.files,again.files);
  assert.ok(!JSON.stringify(restored).includes('�'));
});

test('样本对照按已验证的背景筛选、去重、回指实验并打包，不花费新预算',async()=>{
  const {compareSamples,comparisonAsset}=await import('../web/src/research/comparison.ts');
  for(const axis of ['depth','columns','gradient']){
    const r=finish(make(axis==='gradient'?geo():alg(),35));
    const initial=fingerprint(r.state);
    const m=compareSamples(r.state,axis);
    const expanded=compareSamples(r.state,axis,true);
    assert.ok(m.samples.length>=1&&m.samples.length<=expanded.samples.length);
    assert.equal(m.samples.every(s=>s.same),true);
    assert.equal(m.samples.length+m.excluded+m.duplicates+m.other,r.state.history.filter(h=>h.step!=='logic').length);
    for(const grid of [m,expanded]) {
      assert.deepEqual(grid.cells.flat(2).sort((a,b)=>a-b),grid.samples.map(s=>s.index));
      assert.ok(grid.samples.every(s=>r.state.history[s.index].key===s.key&&r.state.history[s.index].facts.admissible));
      const first=grid.samples[0];
      assert.equal(first.row,axis==='gradient'?1:3);
      assert.equal(first.column,axis==='gradient'?'many+':axis==='depth'?'2':'∞');
    }
    const duplicate=structuredClone(r.state.history[0]);
    duplicate.index=r.state.history.length;
    if(axis==='gradient')duplicate.seed.geometry.matrix[0][0]='2/2';
    else duplicate.seed.algebra.unit=1;
    const extra=compareSamples({...r.state,history:[...r.state.history,duplicate]},axis);
    assert.equal(extra.duplicates,m.duplicates+1);
    assert.deepEqual(extra.samples,m.samples);
    const asset=comparisonAsset(r,expanded);
    const saved=projectSnapshot({...addRun(blank(),r),additions:[asset]});
    const restored=await readResearchPackage(await createResearchPackage(narrowed(saved)));
    assert.deepEqual(restored.assets.find(a=>a.id===asset.id).data,asset.data);
    assert.equal(fingerprint(r.state),initial);
  }
});

test('千轮任务携带全部九份任务文件，异地重放保留已试输入和待试顺序',async()=>{
  const modes=['initialize','focus','resume','review','counterexample','definition','transfer','literature','handoff'];
  for(const form of [alg(),geo(),alg('injective')]){
    const run=finish(make(form,1000));
    const {history,input,queue}=run.state;
    assert.equal(history.length,1000);
    const main=history.filter(item=>item.lane==='main').length;
    assert.ok(main>history.length/2 && main<history.length);
    const original=narrowed(snap(run));
    const prompts=buildResearchPrompts(original,modes,{locale:'zh',inline:false});
    assert.equal(prompts.error,'');
    assert.deepEqual(prompts.gaps,[]);
    assert.equal(Object.keys(prompts.files).length,modes.length);
    const zip=await createResearchPackage(original,{locale:'zh',promptFiles:prompts.files});
    const received=await readResearchPackage(zip);
    assert.equal(received.assets.length,original.assets.length);
    assert.deepEqual(buildResearchPrompts(received,modes,{locale:'zh',inline:false}).files,prompts.files);
    const record=received.assets.find(transcript);
    const log=transcript(record);
    const formInFreshStudy=reconstructInput(record,received,blank().form,log.trace[0].seed,root);
    const rebuilt=make(formInFreshStudy,log.budget);
    assert.deepEqual(rebuilt.state.input,input);
    const replay=await replayTranscript(log,rebuilt.state.input);
    assert.deepEqual(replay.history.map(item=>item.key),history.map(item=>item.key));
    assert.deepEqual(replay.queue,queue);
    assert.equal(replay.budget,run.state.budget);
  }
});

test('重建相同规范树、不同量词拼写的两个版本。题文和数据分歧时不把它们视为同一次提交',async()=>{
  const original=declFor(root.network,GROUP);
  const drop=alg('injective'), d=declFor(materialize(lib,drop.changes).network,GROUP);
  const positionId=root.network.positions.find(p=>p.revision===original.revision&&p.path==='$').id;
  const rewritten={...drop,changes:[{type:'rewrite',request:{positionId,scope:'single',action:'replace',replacement:d.source}}]};
  const other=declFor(materialize(lib,rewritten.changes).network,GROUP);
  assert.equal(d.revision,other.revision);
  assert.notEqual(d.source,other.source);
  for(const [from,to] of [[drop,rewritten],[rewritten,drop]]){
    const originalRun=finish(make(from,5));
    const snapshot=await readResearchPackage(await createResearchPackage(narrowed(snap(originalRun))));
    const question=snapshot.assets.find(a=>a.kind==='question');
    const before=materialize(lib,to.changes);
    const input=replaySeed(question);
    const rebuilt=reconstructInput(question,snapshot,to,input,before);
    const rerun=make(rebuilt,5);
    assert.equal(rerun.pin.source,originalRun.pin.source);
    assert.deepEqual(rerun.state.input,input);
    const mismatch={...input,problem:{...input.problem,goal:declFor(before.network,GROUP).source}};
    assert.throws(()=>reconstructInput(question,snapshot,to,mismatch,before));
    const stored=snapshot.assets.find(a=>a.kind==='object'&&a.data.ref.id===GROUP);
    stored.data.source='forall x:G. x = x';
    assert.throws(()=>reconstructInput(question,snapshot,to,input,before));
  }
});

test('自定义左乘目标保留提交时运算表的右单位选项，接收方默认值不改写命题',async()=>{
  const f=alg('injective');
  const group=declFor(root.network,GROUP);
  const positionId=root.network.positions.find(p=>p.revision===group.revision&&p.path==='$').id;
  f.changes=[{type:'rewrite',request:{positionId,scope:'single',action:'replace',
    replacement:'forall g:G h:G. mul(g)(h) = mul(h)(g) -> g = h'}}];
  const source=finish(make(f,4));
  const snapshot=await readResearchPackage(await createResearchPackage(narrowed(snap(source))));
  const question=snapshot.assets.find(a=>a.kind==='question');
  const fresh=reconstructInput(question,snapshot,blank().form,replaySeed(question),root);
  const run=make(fresh,4);
  assert.equal(run.form.algebra.requireUnit,false);
  assert.equal(run.pin.source,source.pin.source);
  assert.deepEqual(run.state.input,source.state.input);
});

test('单独撤去正定性接通逐点矩阵实验，外部包能精确恢复改过的同一谓词',async()=>{
  const id='metric.positive',n=root.network;
  const changed={type:'rewrite',request:clauseRewrite(n,{id,action:'remove',value:''})};
  const branch=applyChange(n,changed);
  for(const object of ['obj:tdg:metric',GRADIENT]){
    const f=chooseObject({...blank().form,changes:[changed]},branch.network,object);
    assert.equal(f.engine,'geometry');
    assert.equal(f.geometry.condition,'symmetric');
    const run=finish(make({...f,geometry:geo().geometry},2)),s=snap(run);
    const copy=await readResearchPackage(await createResearchPackage(s));
    const question=copy.assets.find(a=>a.kind==='question');
    const restored=reconstructInput(question,copy,blank().form,replaySeed(question),root);
    const rerun=make(restored,2);
    assert.equal(rerun.pin.revision,run.pin.revision);
    assert.deepEqual(rerun.state.input,run.state.input);
    assert.equal(rerun.networkVersion,branch.network.revision);
    assert.deepEqual(materialize(lib,restored.changes).network.dependencies.dirty,[id]);
    const pin=copy.assets.find(a=>a.kind==='object'&&a.data.ref.id===object);
    pin.data.metricEdit.version='stale';
    assert.throws(()=>reconstructInput(question,copy,blank().form,replaySeed(question),root));
  }
  const reset=metricChanges(branch.network,'positive');
  assert.equal(materialize(lib,[changed,...reset]).network.revision,n.revision);
  for(const detail of [{id,action:'replace',value:'看似对称'},{id:'metric.bilinear',action:'remove',value:''}]){
    const custom=applyChange(n,{type:'rewrite',request:clauseRewrite(n,detail)});
    assert.equal(chooseObject(blank().form,custom.network,'obj:tdg:metric').engine,'formal');
  }
});


test('按原位置带回删项和改写。同名条件不串线，不携带已撤回的私有条件',async()=>{
  const secret='已撤回的临时解释';
  const cover={id:'compact.cover',action:'add',value:secret};
  const finite={id:'compact.finite',action:'replace',value:'至多可数'};
  for(const [object,steps] of [[GROUP,['$.left']],['obj:tdg:compact',[finite]],
    ['obj:tdg:compact',[cover,finite,'$.body.left']],
    ['obj:tdg:homeomorphism',['$.left','$.left']]]){
    const changes=[];
    let b=root;
    for(const step of steps){
      const n=b.network;
      const request=typeof step==='string'?{positionId:n.positions.find(p=>p.ref.id===object&&p.path===step).id,
        action:'drop',scope:'single',dependencyVersion:n.dependencies.index.version}:clauseRewrite(n,step);
      const edit={type:'rewrite',request};
      changes.push(edit);b=applyChange(n,edit);
    }
    const form=chooseObject({...blank().form,changes},b.network,object);
    const run=finish(make(form,2)),snapshot=snap(run);
    assert.ok(!JSON.stringify(snapshot).includes(secret));
    const loaded=await readResearchPackage(await createResearchPackage(snapshot));
    const question=loaded.assets.find(a=>a.kind==='question');
    const recovered=reconstructInput(question,loaded,blank().form,replaySeed(question),root);
    const restored=materialize(lib,recovered.changes).network;
    assert.deepEqual(restored.dependencies.paths,b.network.dependencies.paths);
    assert.deepEqual(restored.dependencies.current,b.network.dependencies.current);
    assert.deepEqual(restored.dependencies.variants,b.network.dependencies.variants);
    assert.deepEqual(new Set(restored.dependencies.dirty),new Set(b.network.dependencies.dirty));
    assert.equal(restored.revision,b.network.revision);
    const pin=loaded.assets.find(a=>a.kind==='object'&&a.data.ref.id===object);
    assert.ok(pin.data.edits);
    pin.data.edits.conditions.push({id:'metric.positive',action:'remove',value:''});
    assert.throws(()=>reconstructInput(question,loaded,blank().form,replaySeed(question),root));
  }
});

