import test from 'node:test';
import assert from 'node:assert/strict';
import {loadContentLibrary} from '../core/content-library.mjs';
import {REPO_ROOT} from '../core/ontology.mjs';
import {materialize,metricChanges,declFor,unitChange,GROUP,PARTS,chooseObject} from '../web/src/research/branch.ts';
import {createStudy,addRun,startRun,readBackup,backupFile,selectedText,runQuestion,recordChange,forkStudy,integrate} from '../web/src/research/study.ts';
import {projectSnapshot,replaySeed} from '../web/src/research/projection.ts';
import {emptyLedger,writeArgument,humanCheck,claimKey,derive,discharge,auditLedger,validReceipt} from '../web/src/research/evidence.ts';
import {stepStudy,workRemaining} from '../shared/research-run.mjs';
import {analyzeAlgebra,makeTable} from '../shared/research-algebra.mjs';
import {fingerprint} from '../shared/research-logic.mjs';
import {assetKey} from '../web/src/research/assets.ts';
import {verifyResearchProof} from '../server/research-verifier.mjs';
import {createResearchPackage,readResearchPackage,scopeKeys,selectResearchScope} from '../web/src/research/exchange.ts';
import {buildResearchPrompts} from '../web/src/research/research-prompts.ts';

const {objectVersion,objects,relations}=loadContentLibrary();
const library={objectVersion,objects,relations:relations.filter(r=>r.layer==='M')};
const base=materialize(library,[]);
const context={signature:'claims/test',bases:['o'],constants:['P','Q','R'].map(name=>({name,type:'o',background:'formal test'}))};
function register(l,id,goal) {
  const c={id,title:id,text:goal,formal:{context,goal,environment:'v1'}};
  l.claims.push(c);return claimKey(c);
}
const use=(target,via)=>({target,via,assume:false});
const assume=target=>({target,assume:true});
function submit(s,quote) {
  const start=s.draft.lastIndexOf(quote);
  const r=startRun(s,materialize(library,s.form.changes),{from:start,to:start+quote.length},'zh');
  while(workRemaining(r.state))r.state=stepStudy(r.state);
  r.status='complete';
  return addRun(s,r);
}

test('全活动对象均可建本机分支，零声明模块保留；重建条件改写不改公共 M/L',()=>{
  const before=fingerprint(library);
  for(const o of objects){
    const study=createStudy(library,o.title,o.id);
    const f=chooseObject(study.form,base.network,o.id);
    assert.equal(f.objectId,o.id);
    assert.equal(!!declFor(base.network,o.id),!!o.declarations.length);
  }
  let branch=base;
  const changes=[];
  for(const condition of ['symmetric','nondegenerate','positive']){
    changes.push(...metricChanges(branch.network,condition));
    branch=materialize(library,changes);
    const expr=declFor(branch.network,PARTS).source;
    assert.ok(expr.includes('Symmetric')&&expr.includes('Bilinear'));
    assert.equal(expr.includes('PositiveDefinite'),condition==='positive');
    assert.equal(expr.includes('Nondegenerate'),condition==='nondegenerate');
    assert.equal(materialize(library,structuredClone(changes)).network.revision,branch.network.revision);
  }
  for(const required of [false,true]){
    changes.push(unitChange(branch.network,required));
    branch=materialize(library,changes);
    assert.equal(declFor(branch.network,GROUP).source.startsWith('(forall x:G.'),required);
  }
  assert.equal(fingerprint(library),before);
});

test('同名两处只提交第二处，段落移动不重算，交换、备份和版本副本各守边界',async()=>{
  const secret='private-unsubmitted-test';
  const quote='存在一列区分所有行';
  let s=createStudy(library,'量词');
  s.draft=quote+'\n'+secret+'\n'+quote;
  s.form.algebra={...s.form.algebra,table:makeTable(3,'diagonal'),goal:'one-column',requireUnit:false};
  s.form.changes=[unitChange(base.network,false)];
  s=submit(s,quote);
  const first=s.runs[0],origin=projectSnapshot(s);
  assert.equal(first.anchor.from,s.draft.lastIndexOf(quote));
  assert.equal(first.state.history[0].facts.goalHolds,false);
  const next='每两行都存在一个区分列';
  s={...s,draft:next+'\n'+secret+'\n'+quote};
  assert.deepEqual(projectSnapshot(s),origin);
  assert.equal(selectedText(first.anchor),quote);
  s=recordChange(s,{...s.form,algebra:{...s.form.algebra,goal:'separate'}},'quantifier');
  s=submit(s,next);
  const second=s.runs[0];
  assert.equal(second.state.history[0].facts.goalHolds,true);
  assert.equal(second.anchor.from,0);
  assert.notEqual(first.anchor.revision,second.anchor.revision);
  const portable=projectSnapshot(s);
  assert.ok(!JSON.stringify(portable).includes(secret));
  const selected=selectResearchScope(portable,scopeKeys(portable,runQuestion(second)));
  assert.equal(selected.assets.filter(a=>a.kind==='question').length,1);
  assert.ok(!JSON.stringify(selected).includes(first.id));
  assert.equal(replaySeed(selected.assets.find(a=>a.kind==='question')).algebra.goal,'separate');
  const copy=forkStudy(s,'branch',portable.revision);
  copy.draft+='extra';
  assert.ok(!s.draft.includes('extra'));
  first.local={token:'private-run-handle',status:'running'};
  const backup=backupFile([s,copy],[library]);
  assert.ok(backup.includes(secret)&&!backup.includes('private-run-handle'));
  const restored=readBackup(backup);
  assert.equal(restored.studies.length,2);
  assert.equal(restored.studies[0].runs[1].anchor.from,first.anchor.from);
  assert.throws(()=>readBackup(backup.replace(secret,'modified')));
  const candidate={id:'external',version:'2',title:'New',body:'Proposed',kind:'claim',refs:[portable.questionId],evidence:'PROOF'};
  const merged=integrate(s,portable,{...portable,assets:[...portable.assets,candidate]},'returned');
  assert.notEqual(merged.id,s.id);
  assert.equal(merged.additions[0].evidence,'NOT-CLAIMED');
  assert.ok(!s.additions.length);
});

test('取商记录从真实研究包复算，两个入口生成相同工作目标与资产引用',async()=>{
  let s=createStudy(library,'取商检验');
  s.draft='私密草稿\n严格缩小';
  s.form.algebra={table:makeTable(3,'truncated'),unit:0,goal:'quotient',requireUnit:false,requireAssociative:true};
  s.form.changes=[unitChange(base.network,false)];
  s=submit(s,'严格缩小');
  const snap=projectSnapshot(s);
  const prompts=x=>buildResearchPrompts(x,['initialize','focus','resume'],{locale:'zh',inline:false});
  const r=prompts(snap);
  assert.equal(r.error,'');assert.deepEqual(r.gaps,[]);
  for(const word of ['n ≥ 2','结合律','n − 1','x ∼ y'])assert.ok(r.files['prompts/focus.md'].includes(word),word);
  assert.ok(r.files['prompts/initialize.md'].includes('3 → 2 → 1'));
  assert.ok(!JSON.stringify(r).includes('私密草稿'));
  const zip=await createResearchPackage(snap,{promptFiles:r.files});
  const reopened=await readResearchPackage(zip);
  assert.deepEqual(prompts(reopened).files,r.files);
  const input=replaySeed(reopened.assets.find(a=>assetKey(a)===snap.questionId));
  assert.deepEqual(analyzeAlgebra(input.algebra).quotientOrders,[3,2,1]);
});

test('人工前提与机器后半段独立核对。换背景、损坏或陈旧证书不能提升完整状态',async()=>{
  const l=emptyLedger();
  const h=register(l,'H','P -> P'),k=register(l,'K','Q'),c=register(l,'C','(P -> P) ∧ (Q -> Q)');
  const arg=writeArgument(l,h,[],'假设 P 即得 P，再解除假设。',true);
  l.routes.push(arg);
  const conditional=derive(l,k,[assume(h)]);
  assert.ok(!conditional.proof.bundle);
  // Force a genuine dependency in an atomic case.
  const p=register(l,'P','P'),delta=register(l,'D','P -> Q');
  l.routes.push(writeArgument(l,p,[],'人工给定 P',true),writeArgument(l,delta,[],'人工给定 P → Q',true));
  const machine=derive(l,k,[use(p),use(delta),use(h)]);
  assert.equal(machine.premises.length,2);
  machine.receipt=await verifyResearchProof(machine.problem,machine.proof.bundle,REPO_ROOT);
  const checker=machine.receipt.checkerSha256;
  l.routes.push(machine);
  assert.equal(auditLedger(l,checker).best.get(k).grade,'manual');
  assert.equal(auditLedger(l,'new-kernel').best.has(k),false);
  assert.ok(!validReceipt({...machine.problem,environment:'v2'},machine.proof,machine.receipt,checker));
  const complete=derive(l,c,[]);complete.receipt=await verifyResearchProof(complete.problem,complete.proof.bundle,REPO_ROOT);
  l.routes.push(complete);
  assert.equal(auditLedger(l,checker).best.get(c).grade,'kernel');
  const broken=structuredClone(complete);
  broken.proof.bundle.proofs.main.steps[0].rule='invalid';
  assert.equal(validReceipt(broken.problem,broken.proof,broken.receipt,checker),false);
  const replace=structuredClone(l);
  replace.routes.find(a=>a.id===machine.id).premises[0].target=h;
  assert.equal(auditLedger(replace,checker).all.get(machine.id).grade,'review');
});

test('反例触发真正依赖的证明，独立证明、显式假设、双重解除与单纯类比保留边界',()=>{
  const l=emptyLedger();
  const [h,k,c,d,e]=['H','K','C','D','E'].map(x=>register(l,x,'P'));
  const a=(to,from)=>{const a=writeArgument(l,to,from,'演示推导',true);l.routes.push(a);return a;};
  const hc=a(c,[use(h),use(k)]),alt=a(c,[use(d)]),ce=a(e,[use(c)]),pinned=a(e,[use(c,hc.id)]);
  a(h,[]);a(k,[]);a(d,[]);
  const branch=a(c,[assume(h)]),deeper=a(e,[use(c,branch.id),assume(k)]);
  const old=auditLedger(l);
  assert.equal(old.all.get(hc.id).grade,'manual');
  l.objections.push({target:h,text:'反例',date:'now'});
  const now=auditLedger(l);
  assert.equal(now.all.get(hc.id).grade,'review');
  for(const x of [alt,ce,branch,deeper])assert.equal(now.all.get(x.id).grade,'manual');
  assert.equal(now.all.get(pinned.id).grade,'review');
  assert.deepEqual(now.all.get(deeper.id).assumes,[h,k]);
  assert.equal(discharge(l,deeper,[h,k]).formal.goal,'(P) -> (P) -> (P)');
  const x=register(l,'X','P'),y=register(l,'Y','Q');
  const xy=a(x,[use(y)]),yx=a(y,[use(x)]);
  for(const r of [xy,yx])assert.equal(auditLedger(l).all.get(r.id).grade,'circular');
  assert.ok(!auditLedger(l).best.has(x));
  assert.throws(()=>humanCheck(writeArgument(l,x,[],'')));
});

test('备份重新计算摘要后仍核对活动声明、依赖、原稿范围和探索事实',async()=>{
  const {verifySavedExploration}=await import('../web/src/research/backup-validation.ts');
  const {prioritize}=await import('../shared/research-run.mjs');
  const s=createStudy(library,'restore');
  s.draft='先看相同行';
  const h=register(s.ledger,'prior','P'), q=register(s.ledger,'next','Q');
  const argument=writeArgument(s.ledger,q,[assume(h)],'conditional',true);
  s.ledger.routes.push(argument);
  const run=startRun(s,base,{from:0,to:s.draft.length},'zh');
  run.state=stepStudy(run.state);
  assert.ok(run.state.queue.length>1);
  const order=run.state.queue;
  run.state=prioritize(run.state,order.at(-1).key);
  run.state=prioritize(run.state,order[0].key);
  assert.deepEqual(run.state.queue,order);
  run.state=stepStudy(run.state);
  assert.equal(run.state.history[1].key,order[0].key);
  assert.ok(run.state.queue.length>1);
  run.state=prioritize(run.state,run.state.queue[1].key);
  run.state=prioritize(run.state,run.state.queue.at(-1).key);
  const submitted=addRun(s,run);
  submitted.form={...submitted.form,geometry:{condition:'symmetric',matrix:[['1/']],df:['-']}};
  const pack=JSON.parse(backupFile([submitted],[library]));
  const decode=change=>{
    const b=structuredClone(pack.body);
    change(b.studies[0],b.libraries[0],b);
    return readBackup(JSON.stringify({body:b,sha256:fingerprint(b)})).studies[0];
  };
  const restored=decode(()=>{});
  assert.equal(restored.runs[0].status,'paused');
  assert.equal(restored.form.geometry.matrix[0][0],'1/');
  await verifySavedExploration(restored.runs[0].state);
  for(const f of [
    s=>s.ledger.routes[0].text='new text',
    s=>s.ledger.routes[0].premises[0].target='missing',
    s=>s.ledger.routes.push(s.ledger.routes[0]),
    s=>s.runs[0].anchor.to=.5,
    s=>s.runs[0].links=[{target:{}}],
    s=>s.runs[0].local={token:'never-share'},
    s=>s.mode='unknown',
    s=>s.form.geometry.matrix=[[]],
    s=>s.additions=[{id:'fake',version:'1',title:'x',kind:'proof',body:'x',refs:[{}],evidence:'PROOF'}],
    (_,l)=>l.objects[0].declarations[0].source='false',
    (_,l)=>l.relations[0].version='fake',
    (_,l,b)=>b.libraries.push(l),
  ])assert.throws(()=>decode(f));
  const forged=decode(s=>{s.runs[0].state.history[0].facts.goalHolds=false;});
  await assert.rejects(()=>verifySavedExploration(forged.runs[0].state),/trial 1/);
  const pending=decode(s=>{s.runs[0].state.queue[0].label='changed';});
  await assert.rejects(()=>verifySavedExploration(pending.runs[0].state),/frontier/);
});

test('只识别无歧义的选段提问，不从否定或复合语句猜出目标',async()=>{
  const {selectedGoal}=await import('../web/src/research/draft-target.ts');
  for(const x of ['存在一列能区分所有行','∃x ∀g,h g≠h ⇒ g⋆x≠h⋆x','Can one column distinguish all rows?'])
    assert.equal(selectedGoal(x),'one-column');
  for(const x of ['每两行都存在一列可以区分它们。','∀g,h g≠h ⇒ ∃x g⋆x≠h⋆x','Every pair of rows has a distinguishing column'])
    assert.equal(selectedGoal(x),'separate');
  for(const x of ['不存在一列能区分所有行','存在一列能区分所有行，但每两行都存在一列可以区分它们','s ≤ 2','∃x∀g,h g=h⇒g⋆x=h⋆x'])
    assert.equal(selectedGoal(x),undefined);
});
