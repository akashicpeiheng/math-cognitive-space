#!/usr/bin/env node
// Read the actual public M layer. No browser, private data, updates or network.
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {loadContentLibrary} from '../core/content-library.mjs';
import {REPO_ROOT} from '../core/ontology.mjs';
import {verifyResearchProof} from '../server/research-verifier.mjs';
import {verifyResearchLibrary} from '../shared/research-library.mjs';
import {fingerprint} from '../shared/research-logic.mjs';
import {parseAt,outerIndices} from '../shared/research-term.mjs';
import {clauseRewrite,rewriteResearch,auditResearchCondition,researchMatches} from '../shared/research-network.mjs';
import {verifyInterpretation} from '../shared/research-model.mjs';
import {stepStudy} from '../shared/research-run.mjs';
import {chooseObject,materialize} from '../web/src/research/branch.ts';
import {createStudy,startRun,addRun} from '../web/src/research/study.ts';
import {projectSnapshot,replaySeed} from '../web/src/research/projection.ts';
import {assetKey} from '../web/src/research/assets.ts';
import {createResearchPackage,readResearchPackage} from '../web/src/research/exchange.ts';
import {reconstructInput} from '../web/src/research/reconstruction.ts';

// Use fresh, isolated branches for every substitution. Check reachability
// separately by scanning the input lists to a fixed point, without relying on
// the engine's proof walker or its projection to whole objects.
async function testEdits(base){
  const {index}=base.dependencies;
  const counts={positions:0,restored:0,dropped:0,whole:0,facts:0,conditions:0,variants:0,resets:0,moved:0,roundTrips:0};
  const blank=createStudy(library,'核对改写输入');
  // Each archive is built and read in memory. No user study, file handle,
  // proof result or cached edited branch may supply the answer on import.
  async function roundTrip(result) {
    const {network}=result;
    const d=result.changes[0].after;
    const form=chooseObject(blank.form,network,d.ref.id,d.ref.anchor);
    form.engine='formal';
    if(d.kind==='term')form.formal.goal='('+d.source+') = ('+d.source+')';
    const study={...blank,form,budget:1};
    const run=startRun(study,{network},{from:0,to:0},'zh');
    const snapshot=projectSnapshot(addRun(study,run));
    const copy=await readResearchPackage(await createResearchPackage(snapshot));
    const q=copy.assets.find(a=>assetKey(a)===copy.questionId);
    const restored=reconstructInput(q,copy,blank.form,replaySeed(q),{network:base});
    const recovered=materialize(library,restored.changes).network;
    const where=d.ref.id+' '+result.changes[0].positions[0].path;
    assert.equal(recovered.revision,network.revision,where);
    for(const key of ['dirty','current','paths','variants'])
      assert.deepEqual(recovered.dependencies[key],network.dependencies[key],where+' '+key);
    counts.roundTrips++;
  }
  const probe=(position,scope='single')=>({
    positionId:position.id,scope,networkRevision:base.revision,dependencyVersion:index.version,
    replacement:'StudyProbe',constants:[{name:'StudyProbe',type:position.type,background:'本次隔离核验的同型符号'}],
  });
  function edit(n,request){
    const result=rewriteResearch(n,request);
    assert.equal(result.ok,true,request.positionId+' · '+JSON.stringify(result.issues));
    assert.ok(result.changes.length,request.positionId);
    return result;
  }
  for(const p of base.positions){
    const result=edit(base,probe(p));
    assert.ok(result.impact.trace.roots.length,p.id);
    assert.equal(result.changes.length,1);
    assert.equal(result.changes[0].after.status,'NOT-CLAIMED');
    counts.positions++;
    await roundTrip(result);
    const root=result.network.positions.find(q=>q.ref.id===p.ref.id&&q.path==='$'&&q.ref.anchor===p.ref.anchor);
    const undo=edit(result.network,{positionId:root.id,action:'restore'});
    assert.equal(undo.network.revision,base.revision,p.id);
    assert.deepEqual(undo.network.dependencies.dirty,[],p.id);
    assert.deepEqual(undo.network.dependencies.paths,{},p.id);
    assert.deepEqual(undo.network.gaps,base.gaps,p.id);
    assert.deepEqual(undo.impact.review,[],p.id);
    counts.restored++;
    if(p.canDrop){
      const removed=edit(base,{positionId:p.id,action:'drop',dependencyVersion:index.version});
      await roundTrip(removed);
      assert.ok(removed.impact.trace.affected.length);
      assert.equal(removed.network.dependencies.paths[p.id],null);
      const here=removed.network;
      const find=new Map(here.positions.filter(q=>q.ref.id===p.ref.id).map(q=>[q.path,q]));
      const sibling=p.path.slice(0,p.path.lastIndexOf('.'))+(p.path.endsWith('.left')?'.right':'.left');
      const parent=sibling.slice(0,sibling.lastIndexOf('.'));
      // Rebuild the expected addresses from the selected child, without
      // using the dependency walker's rebasing logic as a test oracle.
      const surviving=new Map();
      for(const item of base.positions.filter(q=>q.revision===p.revision)){
        if(item.path===parent||item.path===p.path||item.path.startsWith(p.path+'.'))continue;
        const moved=item.path===sibling||item.path.startsWith(sibling+'.');
        const path=moved?parent+item.path.slice(sibling.length):item.path;
        const at=find.get(path);
        assert.ok(at,item.id);
        if(moved){
          assert.equal(here.dependencies.paths[item.id],path);
          assert.deepEqual(item.canonical,at.canonical);
          counts.moved++;
        }
        surviving.set(item.id,at);
      }
      for(const [id,site] of surviving){
        if(!here.dependencies.paths[id])continue;
        const after=new Set(researchMatches(here,site.id).map(x=>x.id));
        const old=new Set(researchMatches(base,id).map(q=>q.id));
        const origin=base.positions.find(q=>q.id===id);
        const sameBinder=[...outerIndices(site.canonical)];
        for(const [key,current] of surviving){
          if(after.has(current.id))assert.ok(old.has(key),id+' gained '+key);
          if(!old.has(key)||!sameBinder.every(i=>origin.bindings[i]?.path===base.positions.find(q=>q.id===key).bindings[i]?.path))continue;
          // Equal terms under *different* binders may rely on copying an
          // entire matched definition which this deletion no longer preserves.
          if(JSON.stringify(current.canonical)===JSON.stringify(site.canonical))
            assert.ok(after.has(current.id),id+' lost '+key);
        }
      }
      counts.dropped++;
    }
    if(p.path==='$'){
      const matches=researchMatches(base,p.id);
      const global=edit(base,probe(p,'network'));
      assert.deepEqual(new Set(global.changes.flatMap(c=>c.positions.map(s=>s.id))),new Set(matches.map(q=>q.id)));
      assert.equal(global.outside.length,0);
      counts.whole++;
    }
  }
  const nodes=index.nodes;
  for(const node of nodes){
    const expected=new Set([node.id]);
    for(let old=0;old!==expected.size;){
      old=expected.size;
      for(const n of nodes)if(n.inputs.some(k=>expected.has(k)))expected.add(n.id);
    }
    const {trace}=auditResearchCondition(base,node.id);
    assert.deepEqual(new Set(trace.affected.map(a=>a.id)),expected,node.id);
    assert.deepEqual(new Set(trace.relations.map(r=>r.id)),new Set(index.relations
      .filter(r=>r.inputs.some(k=>expected.has(k))).map(r=>r.id)));
    counts.facts++;
    if(node.kind!=='condition')continue;
    counts.conditions++;
    const p=base.positions.find(q=>q.id===node.positionId);
    if(!p.formula||!['constant','application'].includes(p.kind)||node.origin==='expression')continue;
    for(const action of ['add','replace','remove']){
      const request=clauseRewrite(base,{id:node.id,action,value:action==='remove'?'':'研究所用的附加限制'});
      const variant=edit(base,request);
      assert.deepEqual(variant.impact.trace.roots,[node.id]);
      assert.deepEqual(new Set(variant.impact.trace.affected.map(a=>a.id)),expected);
      const at=variant.network.positions.find(q=>q.id===variant.network.dependencies.current[node.id].id);
      assert.deepEqual(at.bindings,p.bindings);
      assert.equal(at.type,p.type);
      counts.variants++;
      await roundTrip(variant);
      const restored=edit(variant.network,clauseRewrite(variant.network,{id:node.id,action:'reset',value:''}));
      assert.equal(restored.network.revision,base.revision,node.id);
      assert.deepEqual(restored.network.dependencies.dirty,[],node.id);
      assert.deepEqual(restored.network.dependencies.variants,{},node.id);
      assert.deepEqual(restored.impact.review,[],node.id);
      counts.resets++;
    }
  }
  return counts;
}

const {values:{json,edits}}=parseArgs({options:{json:{type:'boolean'},edits:{type:'boolean'}}});
const {objectVersion,objects,relations}=loadContentLibrary();
const library={objectVersion,objects,relations:relations.filter(r=>r.layer==='M')};
verifyResearchLibrary(library);
const before=fingerprint(library),branch=materialize(library,[]),n=branch.network;
const {index}=n.dependencies;
const lookup=new Map(n.positions.map(p=>[p.id,p]));
const uses=n.edges.filter(e=>e.kind==='use'&&e.precision==='position');
const count=(list,key)=>Object.fromEntries(Object.entries(Object.groupBy(list,key)).map(([key,a])=>[key,a.length]));
const catalog=[];
for(const o of objects){
  const study=createStudy(library,o.title,o.id);
  study.budget=1;
  const entry=chooseObject(study.form,n,o.id);
  assert.equal(entry.objectId,o.id);
  const trial=form=>{
    const run=startRun({...study,form},branch,{from:0,to:0},'zh');
    const h=stepStudy(run.state).history[0];
    assert.equal(h.error,undefined,o.id+' · '+h.error);
    assert.equal(run.pin.ref.id,o.id);
    return h;
  };
  const specialized=entry.engine!=='formal'?trial(entry):undefined;
  const declarations=[];
  for(const d of n.declarations.filter(d=>d.ref.id===o.id)){
    const positions=n.positions.filter(p=>p.revision===d.revision);
    assert.ok(positions.length>0,o.id);
    for(const p of positions){
      assert.deepEqual(parseAt(p.source,d.context,p),p.address.reduce((t,k)=>t[k],d.canonical),o.id+p.path);
    }
    const item={ref:d.ref,kind:d.kind,status:d.status,revision:d.revision,positions:positions.length};
    if(d.kind==='formula'){
      const h=trial({...chooseObject(entry,n,o.id,d.ref.anchor),engine:'formal'});
      const {status,reason,steps,bundle}=h.proof;
      const receipt=bundle?await verifyResearchProof(h.seed.problem,bundle,REPO_ROOT):undefined;
      if(h.model?.status==='countermodel')assert.ok(verifyInterpretation(h.seed.problem,h.model),o.id);
      item.search={status,reason,steps:steps?.length,receipt,problem:h.seed.problem,bundle,model:h.model,
        truthTable:h.findings.find(f=>f.key==='truth-table')};
    }
    declarations.push(item);
  }
  assert.equal(declarations.length,o.declarations.length);
  const exact=uses.filter(e=>e.to.id===o.id).map(e=>{
    const p=lookup.get(e.positionId);
    assert.equal(p.ref.id,o.id);
    return {from:e.from,to:e.to,path:p.path,position:p.id,source:p.source,bindings:p.bindings,definition:e.definitionId};
  });
  const gaps=n.gaps.filter(g=>g.objectId===o.id);
  const nodes=index.nodes.filter(x=>x.objectId===o.id);
  const references=index.covered.filter(x=>x.to===o.id).map(r=>({...r,
    uses:n.edges.filter(e=>e.sourceNode&&e.to.id===o.id&&e.from.id===r.from).map(e=>[e.sourceNode,e.targetNode])}));
  for(const ref of references)assert.ok(ref.uses.length,ref.edgeId);
  const proofUses=index.groups.filter(g=>g.to===o.id);
  const membership=n.edges.filter(e=>e.to.id===o.id&&['member','export','import'].includes(e.kind)).map(e=>[e.kind,e.from]);
  catalog.push({id:o.id,version:o.version,title:o.title,hash:o.formalHash,declarations,exact,gaps,
    source:index.pins[o.id],nodes,references,proofUses,membership,
    example:specialized?{step:specialized.step,seed:specialized.seed,facts:specialized.facts}:undefined});
}
const editTests=edits?await testEdits(n):undefined;
assert.equal(fingerprint(library),before,'M was modified');
const all=catalog.flatMap(r=>r.declarations);
const results=all.flatMap(d=>d.search?[d.search]:[]);
const summary={objects:objects.length,relations:library.relations.length,proofGroups:n.proofs.length,
  exact:uses.length,additional:index.copies.length,raw:n.edges.filter(e=>e.kind==='reference').length,
  located:index.covered.length,rawOpaque:n.positions.filter(p=>p.path==='$'&&p.formula&&p.kind==='constant').length,
  deductions:index.groups.length,terminal:index.relations.length,records:count(index.nodes,d=>d.kind),
  origins:count(index.nodes.filter(d=>d.kind==='step'),d=>d.origin),
  links:index.nodes.reduce((v,n)=>v+n.inputs.length,0),cross:n.edges.filter(e=>e.sourceNode).length,
  empty:catalog.filter(r=>!r.declarations.length).length,types:count(all,d=>d.kind),positions:n.positions.length,
  gaps:count(n.gaps,g=>g.code),edges:count(n.edges,e=>e.kind),usePairs:new Set(uses.map(e=>JSON.stringify([e.from.id,e.to.id]))).size,
  special:count(catalog.filter(r=>r.example),r=>r.example.step),search:count(results,s=>s.status),
  models:count(results,s=>s.model?.status??'off'),tables:results.filter(s=>s.truthTable).length,receipts:count(results.filter(s=>s.receipt),s=>s.receipt.status)};
const report={schema:'mcs-research-coverage/1',objectVersion,network:n.revision,dependencies:index.version,summary,editTests,
  relationUses:index.relations,catalog};
const describe=d=>{
  const s=d.search;
  if(!s)return '项，需指定命题';
  const labels={passed:'内核重放通过',unavailable:'内核不可用',timeout:'搜索超时',undecided:'搜索未决',unsupported:'不支持'};
  const status=s.receipt?.status??s.status;
  const models={countermodel:'有形式反解释',complete:'此规模未见反解释',unsupported:'规模不支持',budget:'枚举未完',empty:'此前提无模型'};
  return [labels[status]??status,s.truthTable?'真值表抽象':'',models[s.model?.status]].filter(Boolean).join('、');
};
const entries=catalog.map(r=>{
  const checks=r.declarations.map(describe);
  const extra=r.example?.step;
  if(extra) checks.push(extra==='geometry'?'梯度方程':'运算表');
  const holes=code=>r.gaps.filter(g=>g.code===code).length;
  return ['| '+r.title.replaceAll('|','\\|')+' · `'+r.id+'@'+r.version+'`',checks.join('、')||'需补声明',
    r.declarations.reduce((v,d)=>v+d.positions,0),r.exact.length,r.references.length,...['condition','step','conclusion'].map(k=>r.nodes.filter(n=>n.kind===k).length),
    holes('whole-reference'),holes('opaque-predicate')+' |'].join(' | ');
});
if(json)console.log(JSON.stringify(report,null,2));
else console.log([
  '# 前沿研究 · 活动库逐项核验','',
  '对象版本 `'+objectVersion+'`  ',
  '研究网络 `'+n.revision+'`','',
  '按 '+objects.length+' 个活动对象分别建立私人研究，检查 '+summary.relations+' 条 M 层关系和 '+summary.proofGroups+' 组推导前提。'+
    all.length+' 个声明中的 '+summary.positions+' 个位置在原绑定语境下逐项重读，与原树相同。另有 '+summary.empty+' 个组织对象可进入成员或添加私人声明。','',
  '依赖版本 `'+index.version+'`','',
  '定位 '+summary.located+' / '+summary.raw+' 条原始引用。'+summary.rawOpaque+' 个原子谓词中有 '+(summary.gaps['opaque-predicate']??0)+' 个仍待拆解。'+
    '其中 '+uses.length+' 处定义使用能沿形式表达式改写，新增 '+summary.additional+' 处。另有使用只在证明中，不能据此替换公式。','',
  '登记 '+summary.records.condition+' 条条件、'+summary.records.step+' 个证明步骤、'+summary.records.conclusion+' 个结论及 '+summary.records.application+
    ' 项另用。'+summary.links+' 个直接输入中 '+summary.cross+' 个跨对象。'+summary.deductions+' 条推导保留联合前提，'+summary.terminal+' 条其他关系单独复核。','',
  '原论证与引用梗概拆出 '+summary.origins.argument+' 步，另有 '+summary.origins.supplement+' 步补充论证。依赖检查只定位复核范围，不认证这些补充或改后的数学命题。','',
  ...editTests?['**分支实验通过**　'+editTests.positions+' 次改写，'+editTests.restored+' 次还原，'+editTests.dropped+' 次删项，'+editTests.whole+
    ' 次全网改写，'+editTests.facts+' 次按输入清单独立重算，'+editTests.variants+' 次私有谓词变体与 '+editTests.resets+' 次逐项恢复。删除时核对了 '+editTests.moved+' 个移动后的位置。另有 '+editTests.roundTrips+' 份隔离研究包在空白分支复原，逐项比对版本、位置、条件解释和累计改动。','']:[],
  '逐条以原有假设和原式作目标，各运行一轮形式搜索。共 '+results.length+' 个命题，'+(summary.receipts.passed??0)+
    ' 份候选推导通过本机 Python 内核重放。'+summary.tables+' 个输入可另作命题真值表检查，后者不保证在具体结构中可实现。下表只报告这次检查，不改变原登记的证据等级。','',
  '另用每个基本类型两个元素的解释，按明写的假设检查结论。'+(summary.models.countermodel??0)+' 项有形式反解释，'+
    (summary.models.complete??0)+' 项在此规模查遍后没有反解释。符号可以自由解释，定义也被当作待查公式。未写入假设的背景没有参与这次计算。反解释不能直接用来否定原数学命题。','',
  '表中的运算表和梯度方程均为入口的有限示例。其余命题可改写及尝试形式推导。搜索未决不代表命题为假。','',
  '| 活动对象 | 一轮检查或待补内容 | 位置 | 同式 | 引用已定位 | 条件 | 步骤 | 结论 | 引用待查 | 未展开 |',
  '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',...entries,'',
  '在 `mcs-web` 下运行 `node --experimental-strip-types scripts/research-coverage.mjs` 复查。加 `--edits` 运行分支实验。加 `--json` 查看逐条输入、证书、精确路径和缺口。',
].join('\n'));
