import test from 'node:test';
import assert from 'node:assert/strict';
import {loadContentLibrary} from '../core/content-library.mjs';
import {fingerprint} from '../shared/research-logic.mjs';
import {
  auditResearchCondition,auditResearchImpact,auditResearchBranch,buildResearchNetwork,clauseRewrite,extendResearchNetwork,
  researchMatches,rewriteResearch,addMetricDetails,
} from '../shared/research-network.mjs';
import {materialize,applyChange,chooseObject} from '../web/src/research/branch.ts';
import {backupFile,createStudy,readBackup} from '../web/src/research/study.ts';
import {dependencyReport,impactAssets,inspectResult} from '../web/src/research/dependency-report.ts';
import {createResearchPackage,readResearchPackage,scopeKeys} from '../web/src/research/exchange.ts';
import {assetKey} from '../web/src/research/assets.ts';
import {buildResearchPrompts} from '../web/src/research/research-prompts.ts';

const {objectVersion,objects,relations}=loadContentLibrary();
const library={objectVersion,objects,relations:relations.filter(r=>r.layer==='M')};
const network=buildResearchNetwork(library);
const {index}=network.dependencies;
const object=k=>k.startsWith('local:')?k:k.startsWith('group:')?'obj:'+k:'obj:tdg:'+k;
function site(k,path='$',n=network){
  const p=n.positions.find(p=>p.ref.id===object(k)&&p.path===path);
  assert.ok(p,k+' '+path);
  return p;
}
const ref=(key,n=network)=>site(key,'$',n).ref;
const roots=(id,n=network)=>auditResearchCondition(n,id);
const affected=r=>r.trace.affected.map(h=>h.id);
const conclusions=r=>affected(r).filter(id=>index.nodes.find(n=>n.id===id)?.kind==='conclusion');
const fact=(id,n=network)=>n.dependencies.index.nodes.find(n=>n.id===id);
function change(request,n=network){
  const r=rewriteResearch(n,request);
  assert.ok(r.ok,JSON.stringify(r.issues));
  return r;
}
const variant=(id,n=network,action='remove',value='')=>change(clauseRewrite(n,{id,action,value}),n);
const drop=(k,path,n=network)=>change({positionId:site(k,path,n).id,action:'drop'},n);
const undo=(k,n)=>change({positionId:site(k,'$',n).id,action:'restore'},n);
const checkRows=(r,yes,no=[])=>{
  for(const id of yes)assert.ok(affected(r).includes(id),'expected '+id);
  for(const id of no)assert.ok(!affected(r).includes(id),'unexpected '+id);
};

test('active M references all have a witnessed use and a verifiable original body location',()=>{
  const raw=network.edges.filter(e=>e.kind==='reference');
  assert.deepEqual(network.gaps,[]);
  assert.equal(raw.length,100);
  assert.deepEqual(new Set(index.covered.map(r=>r.edgeId)),new Set(raw.map(e=>e.id)));
  assert.equal(Object.keys(index.pins).length,network.declarations.length);
  assert.equal(index.positions.length,network.positions.length);
  assert.equal(index.groups.length+index.relations.length,library.relations.length);
  assert.equal(new Set(index.nodes.map(r=>r.id)).size,index.nodes.length);
  for(const edge of raw){
    assert.ok(network.edges.some(x=>x.sourceNode&&x.from.id===edge.from.id&&x.to.id===edge.to.id),edge.id);
  }
  for(const node of index.nodes){
    const o=library.objects.find(x=>x.id===node.objectId);
    const p=index.positions.find(p=>p.id===node.positionId);
    assert.equal(node.path,p.path);
    assert.equal(p.ref.id,o.id);
    assert.equal(index.pins[o.id].documentHash,o.documentHash);
    assert.ok(o.body.split(/\r?\n/)[node.line-1].trim(),node.id);
    assert.ok(node.inputs.every(k=>fact(k)),node.id);
    assert.ok(Object.isFrozen(node));
  }
  for(const g of index.groups){
    const e=library.relations.find(x=>x.id===g.id);
    const proof=network.proofs.find(p=>p.id===g.proofId);
    assert.deepEqual(e.premises,proof.premises);
    for(const id of g.uses)assert.ok(fact(id).inputs.some(x=>fact(x).objectId===e.from.id));
  }
  assert.ok(index.nodes.filter(n=>n.objectId===object('para-hausdorff-normal')&&n.kind==='step')
    .every(n=>n.origin==='supplement'&&n.sourceStatus==='REF'));
  for(const e of network.edges.filter(e=>['member','export'].includes(e.kind))){
    assert.equal(e.propagates,false);
    assert.ok(!index.pins[e.to.id]);
  }
});

test('every activated fact is reached by real edges and records every touched conjunct, even off the shortest route',()=>{
  const children=new Map();
  for(const n of index.nodes)for(const k of n.inputs){
    if(!children.has(k))children.set(k,[]);
    children.get(k).push(n.id);
  }
  for(const node of index.nodes){
    const r=roots(node.id),dist=new Map([[node.id,0]]);
    for(const [k,d] of dist)for(const target of children.get(k)??[])if(!dist.has(target))dist.set(target,d+1);
    assert.deepEqual(new Set(affected(r)),new Set(dist.keys()),node.id);
    for(const a of r.trace.affected){
      assert.deepEqual(a.via,fact(a.id).inputs.filter(k=>dist.has(k)),a.id);
      assert.equal(a.depth,dist.get(a.id),a.id);
    }
    assert.equal(r.gaps.length,0);
    for(const e of r.edges.filter(e=>e.sourceNode)){
      assert.ok(dist.has(e.sourceNode)&&dist.has(e.targetNode));
      assert.ok(fact(e.targetNode).inputs.includes(e.sourceNode));
    }
    for(const p of r.paths)assert.equal(p.edges.length+1,p.objects.length);
    assert.deepEqual(new Set(r.trace.relations.map(t=>t.id)),new Set(index.relations
      .filter(x=>x.inputs.some(k=>dist.has(k))).map(x=>x.id)));
    assert.ok(r.paths.every(p=>p.edges.every(id=>r.edges.some(e=>e.id===id))));
  }
});

test('one edited clause in an opaque metric does not contaminate the parallel steps of the gradient proof',()=>{
  const before=fingerprint(library);
  const smooth=variant('metric.smooth');
  assert.deepEqual(affected(smooth.impact),['metric.smooth','hodge.smooth']);
  const positive=variant('metric.positive');
  checkRows(positive.impact,['gradient.test','gradient.unique','gradient.exists','gradient.onto','curl-grad.zero'],
    ['gradient.subtract','gradient.euclidean','gradient.coordinates','metric.smooth','metric.symmetric']);
  assert.deepEqual(positive.impact.trace.affected.find(a=>a.id==='gradient.test').via,['metric.positive']);
  assert.deepEqual(fact('gradient.test').inputs,['gradient.subtract','metric.positive']);
  assert.ok(positive.impact.paths.some(p=>p.outsideScope&&p.objects.at(-1)===object('curl-grad')));
  checkRows(roots('metric.symmetric'),['gradient.axis'],['gradient.test','gradient.unique','gradient.exists']);
  assert.equal(positive.changes[0].after.status,'NOT-CLAIMED');
  assert.equal(site('metric').source,'PositiveMetric');
  assert.equal(site('gradient','$',positive.network).source,site('gradient').source);
  assert.equal(fingerprint(library),before);
  assert.ok(!researchMatches(network,site('metric').id).some(p=>p.ref.id===object('gradient')));
});

test('independent coordinate identities, pointwise tests and tagged applications stay separate',()=>{
  assert.deepEqual(new Set(conclusions(roots('hodge.star'))),new Set(['vector-realization.curlEq','vector-realization.divEq']));
  checkRows(roots('hodge.star'),['vector-realization.star21','vector-realization.star12'],['vector-realization.grad','curl-grad.zero']);
  checkRows(roots('derivative.limit'),['frechet.scalar','directional.limit','tangent.curve'],['frechet.linear','frechet.remainder','tangent.linear']);
  checkRows(roots('frechet.remainder'),['jacobian.matrix','jacobian.vector'],['jacobian.entry']);
  const r=roots('curl.first');
  checkRows(r,['curl-grad.first','curl-grad.zero'],['curl-grad.second','curl-grad.third','curl-grad.swap']);
  assert.ok(roots('hodge.star').trace.relations.some(r=>r.id.endsWith('apply-exterior-curl-grad')));
  for(const active of roots('hodge.star').trace.relations){
    const rel=index.relations.find(r=>r.id===active.id);
    assert.ok([...rel.premises,rel.from,rel.to].every(id=>rel.inputs.some(k=>fact(k).objectId===id)));
  }
});

test('axioms, multiple results and repurposed hypotheses of topological arguments are checked separately',()=>{
  checkRows(roots('topology.union'),['two-one.union','two-one.result','compact-hausdorff-normal.one'],['two-one.avoid']);
  checkRows(roots('topology.intersect'),['compact-hausdorff-normal.first','manifold-countability.annuli'],['two-one.union']);
  checkRows(roots('compact.finite'),['compact-hausdorff-normal.closed','compact-hausdorff-normal.first',
    'compact-hausdorff-normal.second','compact-hausdorff-normal.normal'],['compact-hausdorff-normal.one','compact-hausdorff-normal.singleton']);
  checkRows(roots('t4.normal'),['four-three.separate','four-three.regular'],['four-three.keep','four-three.closed']);
  checkRows(roots('c2.count'),['second-first.countable','second-first.result'],['second-first.filter','second-first.inside']);
  checkRows(roots('c1.count'),['second-first.result'],['second-first.countable']);
  const proof=roots('topology.union').proofs.find(p=>p.conclusion.id===object('two-one'));
  assert.equal(proof.state,'review');
  assert.deepEqual(proof.causes,[object('topology')]);
  assert.deepEqual(proof.premises.map(r=>r.id),[object('t2')]);
});


test('removing a premise moves the surviving sites, not the proof obligation attached to the erased occurrence',()=>{
  const r=drop('group:injective','$.left');
  checkRows(r.impact,['group:injective.law','group:injective.left','group:injective.right','group:injective.equal'],['group:injective.evaluate']);
  assert.equal(r.network.dependencies.current['group:injective.law'].state,'removed');
  assert.equal(r.network.dependencies.current['group:injective.evaluate'].path,'$.body.body.left');
  assert.equal(researchMatches(r.network,site('group:left-mul').id).filter(p=>p.instance).length,2);
  const t=drop('topology','$.left');
  assert.deepEqual(affected(t.impact),['topology.empty']);
  assert.ok(t.network.dependencies.current['topology.open'].id);
  const u=drop('topology','$.right.left',t.network);
  assert.deepEqual(u.impact.trace.roots,['topology.intersect']);
  assert.equal(u.network.dependencies.current['topology.union'].path,'$.right');
  const v=undo('topology',u.network);
  assert.equal(v.network.revision,network.revision);
  assert.deepEqual(v.network.dependencies.dirty,[]);
  assert.deepEqual(v.network.dependencies.paths,{});
  const m=drop('top-manifold','$.left');
  const target=site('top-manifold','$.left',m.network);
  assert.ok(researchMatches(m.network,site('c2').id).some(q=>q.id===target.id));
  assert.equal(m.network.dependencies.current['top-manifold.count'].state,'moved');
});

test('an atomic application retains all parameters and earlier variants while restoring an entire declaration clears only its own changes',()=>{
  const first=variant('compact.finite',network,'replace','允许至多可数多个成员');
  const p=site('compact','$.body.right',first.network);
  assert.match(p.source,/^Variant_[a-f0-9]+\(C\)$/);
  assert.deepEqual(p.bindings,site('compact','$.body.right').bindings);
  assert.deepEqual(first.impact.trace.roots,['compact.finite']);
  const next=variant('compact.cover',first.network,'add','覆盖族至多可数');
  assert.deepEqual(next.impact.trace.roots,['compact.cover']);
  assert.deepEqual(new Set(next.network.dependencies.dirty),new Set(['compact.finite','compact.cover']));
  const more=variant('metric.positive',next.network);
  const back=undo('compact',more.network);
  assert.deepEqual(back.network.dependencies.dirty,['metric.positive']);
  assert.deepEqual(Object.keys(back.network.dependencies.variants),['metric.positive']);
  assert.ok(back.impact.proofs.every(r=>r.state==='retained'));
  assert.equal(undo('metric',back.network).network.revision,network.revision);
  const detail=variant('t2.apart',network,'add','闭包也互不相交');
  assert.match(site('t2','$.body.body.right',detail.network).source,/\(x\)\(y\)$/);
  const point=variant('metric.positive',network,'replace','非退化性');
  const again=variant('metric.symmetric',point.network,'remove');
  const name=site('metric','$',again.network).source;
  const meaning=again.changes[0].after.context.constants.find(c=>c.name===name);
  assert.match(meaning.background,/非退化性/);
  assert.match(meaning.background,/撤去「对称性/);
  assert.deepEqual(again.impact.trace.roots,['metric.symmetric']);
  const expanded=addMetricDetails(network);
  const smooth=expanded.positions.find(p=>p.source==='SmoothField');
  const a=auditResearchImpact(expanded,[smooth]);
  const local=expanded.dependencies.index.nodes.find(r=>r.positionId===smooth.id);
  assert.deepEqual(affected(a),[local.id,'metric.smooth','hodge.smooth']);
  assert.deepEqual(affected(roots(local.id,expanded)),affected(a));
  assert.ok(!a.review.some(p=>p.id===object('gradient')));
});

test('register version, source body, occurrence type and branch context cannot be swapped to gain narrower propagation',()=>{
  const request=clauseRewrite(network,{id:'metric.positive',action:'remove',value:''});
  for(const change of [{dependencyVersion:'old'},{replacement:'PositiveMetric'},
    {detail:{...request.detail,id:'metric.smooth'}},{scope:'network'},{constants:[{...request.constants[0],background:'another meaning'}]}]){
    const r=rewriteResearch(network,{...request,...change});
    assert.equal(r.ok,false);
    assert.equal(r.network,network);
    assert.ok(['dependency-version','dependency-clause'].includes(r.issues[0].code));
  }
  assert.throws(()=>clauseRewrite(network,{id:'gradient.subtract',action:'remove',value:''}));
  assert.throws(()=>clauseRewrite(network,{id:'compact.finite',action:'add',value:' '}));
  const edited=structuredClone(library);
  edited.objects.find(o=>o.id===object('metric')).body+='\n不同解释';
  const stale=buildResearchNetwork(edited);
  assert.ok(stale.gaps.some(g=>g.code==='dependency-version'&&g.objectId===object('metric')));
  assert.ok(stale.gaps.some(g=>g.code==='whole-reference'&&g.objectId===object('gradient')));
  assert.ok(stale.gaps.some(g=>g.code==='opaque-predicate'&&g.objectId===object('metric')));
  assert.ok(!fact('metric.positive',stale));
  assert.ok(!stale.edges.some(e=>e.dependency&&e.from.id===object('metric')));
  const other=structuredClone(library);
  const rel=other.relations.find(r=>r.kind==='scaling');
  rel.witness.statement+='?';
  const invalid=buildResearchNetwork(other);
  assert.ok(invalid.gaps.some(g=>g.code==='dependency-relation'&&g.relationId===rel.id));
  assert.ok(!invalid.dependencies.index.relations.some(g=>g.id===rel.id));
  const newSymbol=change({positionId:site('metric').id,replacement:'OtherMetric',
    constants:[{name:'OtherMetric',type:'o',background:'另一个谓词'}]});
  assert.ok(newSymbol.network.gaps.some(g=>g.code==='opaque-predicate'));
  assert.throws(()=>clauseRewrite(newSymbol.network,{id:'metric.positive',action:'remove',value:''}));
});

test('extra formula substitutions use only checked positions and do not change legacy study replay',()=>{
  assert.equal(index.copies.length,28);
  const edges=network.edges.filter(e=>e.precision==='position'&&e.kind==='use');
  assert.equal(edges.length,59);
  for(const e of edges.filter(e=>e.dependency)){
    const source=network.positions.find(p=>p.id===e.definitionId);
    const target=network.positions.find(p=>p.id===e.positionId);
    assert.deepEqual(source.canonical,target.canonical);
    assert.equal(source.type,target.type);
    assert.ok(researchMatches(network,source.id).some(p=>p.id===target.id));
  }
  const request={positionId:site('c1').id,scope:'network',replacement:'OtherBase',
    constants:[{name:'OtherBase',type:'o',background:'改动第一可数性'}]};
  const prior=applyChange(network,{type:'rewrite',request});
  assert.equal(prior.last.changes.length,1);
  const current=applyChange(network,{type:'rewrite',request:{...request,dependencyVersion:index.version}});
  assert.equal(current.last.changes.length,2);
  assert.equal(site('second-first','$.right',current.network).source,'OtherBase');
  assert.notEqual(site('second-first','$.right',prior.network).source,'OtherBase');
  const renamed=structuredClone(library);
  renamed.objects.find(o=>o.id===object('c1')).documentHash='different';
  const incomplete=buildResearchNetwork(renamed);
  assert.equal(researchMatches(incomplete,site('c1').id).length,1);
});

test('personal dependencies preserve joint inputs, versions, nested steps, and refuse cycles',()=>{
  const context={signature:'local:test',bases:['o'],constants:['A','B','C','D'].map(name=>({name,type:'o',background:name}))};
  const b=extendResearchNetwork(network,{additions:[{id:'local:example',title:'自定条件',source:'A ∧ B -> C ∧ D',context}]});
  const list=b.dependencies.index.nodes.filter(r=>r.objectId==='local:example');
  assert.deepEqual(list.map(r=>[r.text,r.kind]),[['A','condition'],['B','condition'],['C','conclusion'],['D','conclusion']]);
  const [a,b2,c,d]=list.map(r=>r.id);
  assert.deepEqual(affected(roots(a,b)),[a]);
  const pin=(n,id)=>({id,positionId:n.dependencies.current[id].id});
  const input=(n,ids,target,text='手工登记')=>({inputs:ids.map(id=>pin(n,id)),target:pin(n,target),text});
  const step=input(b,['metric.positive',a],c);
  const u=extendResearchNetwork(b,{steps:[step]});
  const first=u.dependencies.index.nodes.at(-1);
  assert.equal(first.sourceStatus,'NOT-CLAIMED');
  assert.equal(first.kind,'step');
  const v=extendResearchNetwork(u,{steps:[input(u,[first.id],d)]});
  assert.deepEqual(v.gaps,[]);
  const result=variant('metric.positive',v);
  checkRows(result.impact,[c,d,first.id],[a,b2]);
  assert.deepEqual(affected(roots(b2,v)),[b2]);
  assert.ok(result.network.gaps.some(g=>g.code==='dependency-step-changed'));
  assert.deepEqual(undo('metric',result.network).network.gaps,[]);
  assert.throws(()=>extendResearchNetwork(v,{steps:[input(v,[d],a)]}),e=>e.code==='dependency-cycle');
  assert.throws(()=>extendResearchNetwork(v,{steps:[input(v,[d,d],c)]}),e=>e.code==='duplicate');
  assert.throws(()=>extendResearchNetwork(v,{steps:[step]}),e=>e.code==='duplicate');
  assert.throws(()=>extendResearchNetwork(result.network,{steps:[{...step,text:'旧位置'}]}),e=>e.code==='dependency-position');
  assert.equal(site('local:example','$',result.network).source,site('local:example','$',b).source);
});


test('private replay and portable reports preserve the selected changes without an unrelated question or private draft',async()=>{
  const study=createStudy(library,'度量研究',object('metric'));
  study.draft='不出现在公开研究包的草稿';
  const request=clauseRewrite(network,{id:'metric.positive',action:'replace',value:'仅要求非退化'});
  const operations=[{type:'rewrite',request}];
  const branch=materialize(library,operations);
  study.form=chooseObject({...study.form,changes:operations},branch.network,object('metric'));
  const report=dependencyReport(branch.network,branch.impact,'zh',branch.last);
  assert.match(report.body,/仅要求非退化/);
  assert.ok(report.data.nodes.some(n=>n.id==='gradient.test'&&n.inputs.includes('gradient.subtract')));
  assert.ok(!report.data.sources.some(s=>s.ref.id===object('group:injective')));
  study.additions=impactAssets(report,'new','zh');
  const restored=readBackup(backupFile([study],[library]));
  const read=materialize(restored.libraries[0],restored.studies[0].form.changes);
  assert.deepEqual(read.impact.trace,branch.impact.trace);
  assert.equal(read.network.revision,branch.network.revision);
  const other={kind:'question',id:'unrelated',version:'1',title:'另一问题',body:'与此次无关的输入',refs:[],evidence:'NOT-CLAIMED'};
  const s={schema:'mcs-research/1',projectId:'sample',title:study.title,revision:'1',
    questionId:assetKey(study.additions[1]),assets:[other,...study.additions]};
  assert.deepEqual(scopeKeys(s,s.questionId),new Set(study.additions.map(assetKey)));
  const assets=impactAssets(report,assetKey(other),'zh');
  assert.deepEqual(assets[0].refs,[assetKey(other)]);
  assert.deepEqual(impactAssets(report,'','zh'),[report]);
  for(const locale of ['zh','en']){
    const prompt=buildResearchPrompts(s,['initialize','review','definition'],{locale,inline:false});
    assert.equal(prompt.error,'');
    assert.equal(prompt.count,2);
    for(const text of Object.values(prompt.files)){
      assert.match(text,/mcs-dependency-impact\/1/);
      assert.match(text,/gradient\.test/);
      assert.ok(!text.includes(study.draft)&&!text.includes(other.body));
    }
    const snapshot={...s,assets:study.additions};
    const file=await createResearchPackage(snapshot,{promptFiles:prompt.files});
    assert.deepEqual(await readResearchPackage(file),snapshot);
  }
  const standalone=dependencyReport(network,roots('t2.near'),'zh');
  assert.equal(standalone.data.mode,'preview');
  assert.ok(!standalone.data.edits);
});


test('a branch audit joins all outstanding uses while restoring one clause preserves siblings and releases unrelated proofs',()=>{
  const a=variant('metric.positive');
  const b=variant('metric.smooth',a.network);
  const c=variant('compact.finite',b.network);
  const full=auditResearchBranch(c.network);
  assert.equal(full.trace.mode,'branch');
  assert.deepEqual(new Set(full.trace.roots),new Set(['metric.positive','metric.smooth','compact.finite']));
  assert.deepEqual(c.impact.trace.roots,['compact.finite']);
  checkRows(full,['hodge.smooth','gradient.test','compact-para.result']);
  const d=variant('metric.positive',c.network,'reset');
  assert.deepEqual(d.impact.trace.roots,['metric.positive']);
  assert.deepEqual(d.network.dependencies.dirty,['metric.smooth','compact.finite']);
  checkRows(auditResearchBranch(d.network),['hodge.smooth','compact-para.result'],['gradient.test','curl-grad.zero']);
  assert.ok(d.impact.proofs.every(p=>p.state==='retained'));
  assert.equal(site('metric','$',d.network).revision,site('metric','$',variant('metric.smooth').network).revision);
  const clean=variant('metric.smooth',undo('compact',d.network).network,'reset');
  assert.equal(clean.network.revision,network.revision);
  assert.deepEqual(auditResearchBranch(clean.network).trace.affected,[]);
});


test('target inspection distinguishes unused clauses of a shared source and includes the checked result in a portable note',()=>{
  const a=variant('metric.smooth');
  const q=inspectResult(a.network,a.impact,'gradient.unique');
  assert.equal(q.affected,false);
  assert.deepEqual(q.related,[]);
  assert.deepEqual(new Set(q.common),new Set(['metric.bilinear','metric.positive']));
  assert.ok(q.inputs.includes('gradient.test'));
  const art=dependencyReport(a.network,a.impact,'zh',a,'gradient.unique');
  assert.deepEqual(art.data.target,q);
  assert.ok(art.data.nodes.some(r=>r.id==='gradient.unique'));
  assert.match(art.body,/未触及此结论/);
  assert.match(impactAssets(art,'new','zh')[1].body,/gradient\.unique/);
  const b=variant('metric.positive');
  const r=inspectResult(b.network,b.impact,'gradient.unique');
  assert.equal(r.affected,true);
  assert.deepEqual(r.related,['metric.positive']);
  assert.deepEqual(r.via,['gradient.test']);
});


test('typing the original conjunct back does not keep it in a cumulative branch review',()=>{
  const edit=(n,path,replacement)=>change({positionId:site('homeomorphism',path,n).id,replacement,scope:'single'},n);
  const a=edit(network,'$.left','Bijective');
  const b=edit(a.network,'$.right.right','Bijective');
  const c=edit(b.network,'$.left','Continuous');
  assert.deepEqual(c.impact.trace.roots,['homeomorphism.forward']);
  assert.deepEqual(auditResearchBranch(c.network).trace.roots,['homeomorphism.inverse']);
  const d=edit(c.network,'$.right.right','InverseContinuous');
  assert.deepEqual(d.network.dependencies.dirty,[]);
  assert.equal(d.network.revision,network.revision);
});

test('dropping a sibling preserves exact manual pins but never redirects a removed occurrence',()=>{
  const context={signature:'local:move',bases:['o'],constants:['P','Q'].map(name=>({name,type:'o',background:name}))};
  const n=extendResearchNetwork(network,{additions:[{id:'local:p',title:'P',source:'P',context},
    {id:'local:left',title:'两份 P',source:'(P ∧ Q) ∧ P',context}]});
  const record=path=>({definitionId:site('local:p','$',n).id,positionId:site('local:left',path,n).id,
    kind:'expression',complete:true,note:'选择其中一处'});
  const moved=extendResearchNetwork(n,{uses:[record('$.left.left')]});
  const a=drop('local:left','$.left.right',moved).network;
  assert.equal(site('local:left','$',a).source,'P ∧ P');
  assert.deepEqual(researchMatches(a,site('local:p','$',a).id).map(q=>q.path),['$','$.left']);
  assert.ok(!a.gaps.some(g=>g.code==='stale-position'));
  const b=drop('local:left','$.left',moved).network;
  assert.equal(site('local:left','$',b).source,'P');
  assert.equal(researchMatches(b,site('local:p','$',b).id).length,1);
  assert.ok(b.gaps.some(g=>g.code==='stale-position'));
});


test('private conjuncts added to an existing declaration acquire separate addresses and explicit uses only',()=>{
  const metric=network.declarations.find(d=>d.ref.id===object('metric'));
  const context={...metric.context,constants:[...metric.context.constants,...['Alpha','Beta','Gamma'].map(name=>({name,type:'o',background:name}))]};
  const base=extendResearchNetwork(network,{additions:[{id:'local:claim',title:'检验新条件',anchor:'claim',
    context,source:'Alpha ∧ Beta'}]});
  const a=change({positionId:site('metric','$',base).id,scope:'single',action:'replace',
    replacement:'Alpha ∧ Beta',constants:context.constants.slice(-3)},base);
  const [left,right]=a.network.dependencies.index.nodes.filter(n=>n.branch);
  assert.deepEqual([left.path,right.path],['$.left','$.right']);
  assert.equal(a.network.gaps.filter(g=>g.code==='branch-clause').length,2);
  assert.ok(!a.network.edges.some(e=>e.from.id===object('metric')&&e.to.id==='local:claim'));
  assert.ok(affected(a.impact).includes('gradient.test'),'the original argument still needs review');
  assert.deepEqual(affected(roots(left.id,a.network)),[left.id]);
  const [out1,out2]=a.network.dependencies.index.nodes.filter(n=>n.objectId==='local:claim');
  const pin=r=>({id:r.id,positionId:r.positionId});
  const step=(a,b)=>({inputs:[pin(a)],target:pin(b),text:'核对 '+a.text});
  const b=extendResearchNetwork(a.network,{steps:[step(left,out1),step(right,out2)]});
  assert.ok(!b.gaps.some(g=>g.code==='branch-clause'));
  checkRows(roots(left.id,b),[out1.id],[out2.id,'gradient.test']);
  const c=change({positionId:site('metric','$.left',b).id,scope:'single',replacement:'Gamma'},b);
  checkRows(c.impact,[left.id,out1.id,'gradient.test'],[right.id,out2.id]);
  const report=dependencyReport(c.network,c.impact,'zh',c,out1.id);
  assert.ok(report.data.positions.some(p=>p.id===left.positionId&&p.source==='Alpha'));
  assert.ok(report.data.branchPositions.some(p=>p.path==='$.left'&&p.source==='Gamma'));
  const d=drop('metric','$.left',b);
  assert.equal(d.network.dependencies.current[right.id].path,'$');
  assert.equal(d.network.dependencies.current[left.id].state,'removed');
  checkRows(roots(right.id,d.network),[out2.id],[out1.id]);
  const restored=undo('metric',a.network).network;
  assert.deepEqual(restored.dependencies.paths,{});
  assert.deepEqual(restored.dependencies.dirty,[]);
  assert.ok(!restored.dependencies.index.nodes.some(n=>n.branch));
  assert.ok(!restored.gaps.some(g=>g.code==='branch-clause'));
});

