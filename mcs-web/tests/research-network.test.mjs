import test from 'node:test';
import assert from 'node:assert/strict';
import { readContentSources } from '../core/content-library.mjs';
import { compileContentLibrary, formatContentDocument, objectReference } from '../shared/content-documents.mjs';
import { hash, parseAt } from '../shared/research-term.mjs';
import { interpretTable, matchCertificate, proveResearch } from '../shared/research-logic.mjs';
import { chooseObject, materialize, pinContext } from '../web/src/research/branch.ts';
import { addRun, backupFile, createStudy, readBackup, startRun } from '../web/src/research/study.ts';
import {
  addDomainRangeStudy, addMetricDetails, analyzeRightUnit, auditResearchImpact,
  buildResearchNetwork, compactnessCandidates, extendResearchNetwork, researchMatches, rewriteResearch,
} from '../shared/research-network.mjs';

const library = compileContentLibrary(readContentSources());
const live = buildResearchNetwork(library);
const claim = 'obj:group:injective', law = 'obj:group:right-unit', compact = 'obj:tdg:compact';
const metric = 'obj:tdg:metric', gradient = 'obj:tdg:gradient';
const decl = (net, id) => net.declarations.find(d => d.ref.id === id);
const pos = (net, id, path = '$') => {
  const p = net.positions.find(p => p.ref.id === id && p.path === path);
  assert.ok(p, id + ' ' + path);
  return p;
};
function edit(net, position, request) {
  const result = rewriteResearch(net, {positionId:position.id, ...request});
  assert.equal(result.ok, true, JSON.stringify(result.issues));
  return result;
}
function refused(net, position, request, code) {
  const result = rewriteResearch(net, {positionId:position.id, ...request});
  assert.equal(result.ok, false);
  assert.equal(result.network, net);
  assert.deepEqual(result.changes, []);
  if (code) assert.equal(result.issues[0].code, code);
}
const empty = {objects:[], relations:[]};
const local = additions => buildResearchNetwork(empty, {additions});
const context = {signature:'local:relation/1', bases:['o','X'], constants:[
  {name:'P',type:'X -> o',background:'arbitrary predicate'},
  {name:'Q',type:'X -> o',background:'second predicate'},
  {name:'a',type:'X',background:'distinguished point'},
]};
const addition = (id, source, extra = {}) => ({id, title:id, context, source, ...extra});

test('active declarations and every displayed subtree reparse in their own binding context', () => {
  assert.equal(live.declarations.length, library.objects.flatMap(o => o.declarations).length);
  assert.deepEqual(live.gaps,[]);
  assert.equal(live.dependencies.index.covered.length,library.objects.flatMap(o => o.references).length);
  assert.equal(live.edges.filter(e=>e.kind==='reference' && e.precision==='whole').length,
    library.objects.flatMap(o => o.references).filter(r => r.anchor === '$').length);
  assert.ok(!live.gaps.some(g => g.code === 'stale-reference'));
  assert.equal(new Set(live.positions.map(p => p.id)).size, live.positions.length);
  for (const p of live.positions) {
    const d = live.declarations.find(d => d.revision === p.revision);
    const at = p.address.reduce((t, i) => t[i], d.canonical);
    assert.deepEqual(at, p.canonical);
    assert.deepEqual(parseAt(p.source, d.context, p), at, p.ref.id + p.path);
  }
  assert.equal(decl(live,claim).objectHash, objectReference(library,claim).formalHash);
  assert.deepEqual(pos(live,claim).ref, objectReference(library,claim,'claim'));
  assert.equal(pos(live,claim).signature, 'signature:right-unital/1');
  assert.equal(Object.isFrozen(library.objects), false);
  assert.ok(Object.isFrozen(live.positions[0].canonical));
});

test('right identity uses two actual instantiations, removal and restoration are separate immutable branches', () => {
  const original = analyzeRightUnit(live);
  assert.ok(original.matched && original.originalMatched && !original.leanChecked);
  assert.deepEqual(original.premise.canonical, pos(live,law).canonical);
  assert.equal(original.premise.path, '$.left');
  const removed = edit(live, original.premise, {action:'drop'});
  const absent = analyzeRightUnit(removed.network);
  assert.equal(absent.claim.source, original.claim.source.slice(original.claim.source.indexOf(' -> ') + 4));
  assert.equal(absent.evidence, 'NOT-CLAIMED');
  assert.deepEqual(absent.steps.map(s => [s.id,s.state]), [['evaluate','available'],['left','missing'],['right','missing']]);
  assert.equal(absent.steps[0].after, 'mul(g)(e) = mul(h)(e)');
  assert.notEqual(absent.steps[1].positionId, absent.steps[2].positionId);
  assert.deepEqual(absent.steps.slice(1).map(s => s.uses), [original.condition.ref,original.condition.ref]);
  assert.equal(original.claim.source, decl(live,claim).source);
  refused(removed.network, original.premise, {action:'drop'}, 'stale-position');
  const restored = edit(removed.network, pos(removed.network,claim), {action:'restore'});
  const back = analyzeRightUnit(restored.network);
  assert.ok(back.originalMatched && back.hasPremise && !back.leanChecked);
  assert.equal(back.evidence, 'PROOF');
  assert.equal(restored.network.revision, live.revision);
  assert.equal(analyzeRightUnit(removed.network).hasPremise, false);
  const unrelated = edit(live, original.premise, {action:'exists'});
  assert.equal(analyzeRightUnit(unrelated.network).matched, false);
  assert.equal(analyzeRightUnit(unrelated.network).steps.length, 0);
});

test('an old object pin and a different formal declaration cannot be selected by title or symbol', () => {
  for (const patch of [{version:'old'}, {formalHash:'stale'}, {anchor:'missing'}]) {
    const copy = structuredClone(library);
    Object.assign(copy.objects.find(o => o.id === claim).references.find(r => r.id === law), patch);
    const net = buildResearchNetwork(copy);
    assert.equal(analyzeRightUnit(net).matched, false);
    assert.ok(net.gaps.some(g => g.objectId === claim && g.code === 'stale-reference'));
    assert.ok(!researchMatches(net, pos(net,law).id).some(p => p.ref.id === claim));
  }
  const copy = structuredClone(library);
  copy.objects.find(o => o.id === claim).title = 'opaque title';
  assert.equal(analyzeRightUnit(buildResearchNetwork(copy)).matched, true);
  const changedLaw = edit(live, pos(live,law), {action:'exists'});
  assert.equal(analyzeRightUnit(changedLaw.network).matched, false);
  const stale = auditResearchImpact(live, [{...pos(live,claim).ref,version:'old'}]);
  assert.equal(stale.review.length, 0);
  assert.equal(stale.gaps[0].code, 'stale-reference');
});

test('domain, codomain and downstream paths match a hand-enumerated local network', () => {
  const n = addDomainRangeStudy(live);
  const id = 'local:map:claim', use = 'local:map:use', result = 'local:map:conclusion', def = 'local:map:metric';
  const from = pos(n,id,'$.left.function'), to = pos(n,id,'$.right.function');
  const change = {replacement:'WeakMetric'};
  const single = edit(n,to,change);
  assert.equal(single.changes.length, 1);
  assert.equal(decl(single.network,id).source, 'Metric(Domain) -> WeakMetric(Codomain)');
  assert.deepEqual(pos(single.network,id,'$.left').canonical, pos(n,id,'$.left').canonical);
  assert.equal(decl(single.network,use).source, decl(n,use).source);
  assert.deepEqual(single.impact.paths.map(p => p.objects), [[id,use],[id,use,result]]);
  assert.ok(single.impact.paths.every(p => p.outsideScope));
  assert.ok(single.outside.some(p => p.id === from.id));
  const area = edit(n,to,{...change,scope:'local',objectIds:[id]});
  assert.equal(decl(area.network,id).source, 'WeakMetric(Domain) -> WeakMetric(Codomain)');
  assert.equal(decl(area.network,def).source, 'Metric');
  const subset = edit(n,to,{...change,scope:'local',positionIds:[from.id]});
  assert.equal(decl(subset.network,id).source, 'WeakMetric(Domain) -> Metric(Codomain)');
  const all = edit(n,to,{...change,scope:'network'});
  assert.deepEqual(new Set(all.changes.map(c => c.after.ref.id)), new Set([def,id,use,result]));
  assert.equal(all.changes.flatMap(c => c.positions).length, 7);
  assert.equal(all.impact.paths.length,7);
  assert.deepEqual(all.impact.paths.find(p=>p.objects.length===4).edges,[
    'reference:local:map:claim:0:use:0','reference:local:map:use:0:use:0','reference:local:map:conclusion:0',
  ]);
  assert.equal(all.outside.length, 0);
  assert.equal(decl(all.network,use).source, '(WeakMetric(Domain) -> WeakMetric(Codomain)) ∧ WeakMetric(Domain)');
  assert.equal(decl(n,id).source, 'Metric(Domain) -> Metric(Codomain)');
  refused(n,to,{...change,scope:'local',positionIds:['old']},'stale-position');
  refused(n,to,{...change,scope:'local'},'scope');
});

test('alpha renaming, nested shadowing, capture guard and exact quantifier replacement', () => {
  const n = local([addition('n','forall x:X. P(x) -> exists x:X. Q(x) ∧ P(x)')]);
  const outer = pos(n,'n','$.body.left.argument');
  const inner = pos(n,'n','$.body.right.body.right.argument');
  assert.deepEqual(inner.canonical, outer.canonical); // same relative index, different binders
  assert.notEqual(inner.bindings[0].path, outer.bindings[0].path);
  assert.ok(!researchMatches(n,outer.id).some(p => p.id === inner.id));
  const alpha = edit(n,pos(n,'n'),{replacement:'forall u:X. P(u) -> exists v:X. Q(v) ∧ P(v)'});
  assert.equal(alpha.changes.length, 0);
  const changed = edit(n,pos(n,'n','$.body.right'),{action:'forall'});
  assert.equal(pos(changed.network,'n','$.body.right').kind, 'forall');
  assert.deepEqual(pos(changed.network,'n','$.body.right.body').canonical, pos(n,'n','$.body.right.body').canonical);
  assert.deepEqual(pos(changed.network,'n','$.body.left').canonical, pos(n,'n','$.body.left').canonical);
  refused(n,outer,{replacement:'undeclared'});
  refused(n,outer,{replacement:'P(a)'});
  refused(n,outer,{action:'forall'},'quantifier');
  refused(n,outer,{action:'drop'},'drop');
  refused(n,pos(n,'n'),{replacement:'forall y:Y. y = y'});
  refused(n,pos(n,'n'),{replacement:'P(a)',constants:[{name:'P',type:'X -> o',background:'different'}]},'signature');
  const fresh = local([addition('b','forall z:X. P(a) ∧ (exists z:X. Q(a))')]);
  const point = pos(fresh,'b','$.body.left.argument');
  refused(fresh,point,{replacement:'z'},'capture');
  refused(fresh,point,{replacement:'z',allowBindings:['z'],scope:'network'},'capture');
  const bound = edit(fresh,point,{replacement:'z',allowBindings:['z']});
  assert.deepEqual(pos(bound.network,'b',point.path).canonical,['b',0,'X']);
});

test('compactness candidates change distinct predicates and keep the manual evidence boundary', () => {
  const [cover, sub] = compactnessCandidates(live);
  assert.match(cover.source,/OpenCover\(C\) ∧ Countable\(C\) -> FiniteSubcover\(C\)/);
  assert.match(sub.source,/OpenCover\(C\) -> CountableSubcover\(C\)/);
  assert.deepEqual([cover.discreteN.holds,sub.discreteN.holds],[false,true]);
  for (const candidate of [cover,sub]) {
    const branch = rewriteResearch(live, candidate.request);
    assert.ok(branch.ok);
    assert.equal(decl(branch.network,compact).source,candidate.source);
    assert.equal(candidate.discreteN.evidence,'ILLUSTRATION');
    assert.equal(decl(branch.network,compact).status,'NOT-CLAIMED');
    assert.deepEqual(compactnessCandidates(branch.network),[]);
    const network = rewriteResearch(live, {...candidate.request,scope:'network'});
    assert.deepEqual(new Set(network.changes.map(c=>c.after.ref.id)), new Set([
      compact, 'obj:tdg:compact-hausdorff-normal', 'obj:tdg:compact-para', 'obj:tdg:compact-sigma',
    ]));
  }
  assert.deepEqual(compactnessCandidates(live,gradient),[]);
});

test('metric detail is explicitly local, scoped to recorded uses and does not rewrite a different predicate', () => {
  const unresolved = (n, source, target) => n.gaps.some(g => g.code === 'whole-reference' && g.objectId === target && g.targetId === source);
  assert.equal(unresolved(live,metric,gradient),false);
  assert.deepEqual(live.dependencies.index.nodes.filter(n=>n.objectId===metric).map(n=>n.id),
    ['metric.smooth','metric.symmetric','metric.bilinear','metric.positive']);
  assert.ok(!live.gaps.some(g => g.objectId === metric && g.code === 'opaque-predicate'));
  assert.ok(!researchMatches(live,pos(live,metric).id).some(p => p.ref.id === gradient));
  const n = addMetricDetails(live);
  assert.equal(unresolved(n,metric,gradient),false);
  assert.equal(unresolved(n,metric,'obj:tdg:hodge'),false);
  assert.ok(!n.gaps.some(g => g.objectId === metric && g.code === 'opaque-predicate'));
  const steps = n.edges.filter(e => e.from.id === 'local:metric:parts' && e.to.id === gradient);
  assert.equal(steps.length,3);
  assert.ok(steps.every(e => e.positionId === pos(n,gradient,'$.right').id && e.note && e.precision === 'manual'));
  const positive = n.positions.find(p => p.source === 'PositiveDefinite');
  const impact = auditResearchImpact(n,[positive]);
  assert.ok(impact.paths.some(p => p.objects.join('/') === 'local:metric:parts/' + gradient && p.uncertain));
  assert.ok(impact.review.some(r => r.id === 'obj:tdg:curl-grad'));
  const drop = edit(n,positive,{action:'drop',scope:'network'});
  assert.equal(drop.changes.length,1);
  assert.equal(decl(drop.network,gradient).source,decl(live,gradient).source);
  assert.equal(unresolved(drop.network,metric,gradient),false);
  assert.ok(drop.network.gaps.some(g => g.code === 'stale-position'));
  const mismatch = extendResearchNetwork(live,{uses:[{definitionId:pos(live,metric).id,
    positionId:pos(live,gradient,'$.right').id,kind:'expression',note:'wrong expression',complete:true}]});
  assert.equal(unresolved(mismatch,metric,gradient),false); // A rejected expression link cannot erase the reviewed proof use.
  assert.ok(mismatch.gaps.some(g => g.code === 'mismatch'));
});

test('coalesced active deductions keep original source rows and all AND premises', () => {
  const impact = auditResearchImpact(live,[pos(live,compact)]);
  const theorem = impact.proofs.find(p => p.conclusion.id === 'obj:tdg:compact-hausdorff-normal');
  assert.equal(theorem.state,'review');
  assert.deepEqual(theorem.premises.map(p => p.id),[compact,'obj:tdg:t2']);
  assert.equal(theorem.relationIds.length,2);
  assert.equal(impact.proofs.filter(p => p.conclusion.id === theorem.conclusion.id).length,1);
  const group = auditResearchImpact(live,[pos(live,claim)]);
  assert.ok(group.edges.some(e => e.kind === 'member' && !e.propagates));
  assert.ok(!group.review.some(p => p.id === 'obj:group:unit'));
  assert.ok(live.edges.some(e => e.kind === 'prerequisite' && !e.propagates));
  assert.ok(!impact.review.some(r => r.id.startsWith('learn:')));
});

function proofFixture() {
  const data = ['A','B','C','D','E','F','G','H'].map((id,i) => addition(id, i % 2 ? 'P(a)' : 'Q(a)'));
  const n = local(data);
  const ref = id => decl(n,id).ref;
  function proof(id, premises, conclusion, usesProofs = [], evidence = 'PROOF') {
    return {id,premises:[...premises].map(ref),conclusion:ref(conclusion),usesProofs,evidence};
  }
  return {data,n,ref,proof};
}

test('AND, independent OR and proof-specific use differ even though both refer to C', () => {
  const {data,ref,proof} = proofFixture();
  const relations = [
    {id:'resemblance', layer:'L', kind:'analogy', from:ref('A'), to:ref('G'), premises:[]},
    {id:'explain', layer:'L', kind:'application', from:ref('A'), to:{id:'reading',anchor:'$',version:'1'}, premises:[]},
  ];
  const proofs = [proof('AB-C','AB','C'),proof('D-C','D','C'),proof('C-E','C','E'),
    proof('AB-C-F','C','F',['AB-C']),proof('F-H','F','H')];
  const n = buildResearchNetwork({objects:[],relations},{additions:data,proofs});
  const impact = edit(n,pos(n,'A'),{replacement:'P(a)'}).impact;
  assert.deepEqual(new Set(impact.review.map(r => r.id)),new Set(['A','F','H']));
  assert.deepEqual(new Set(impact.retained.map(r => r.id)),new Set(['C','E']));
  assert.deepEqual(impact.proofs.map(p => [p.id,p.state]),[
    ['AB-C','review'],['D-C','retained'],['C-E','retained'],['AB-C-F','review'],['F-H','review'],
  ]);
  assert.deepEqual(impact.proofs[0].premises,[ref('A'),ref('B')]);
  assert.deepEqual(impact.proofs[3].causes,['AB-C']);
  assert.deepEqual(impact.paths.map(p => p.objects.join('')),['AC','ACE','ACF','ACFH']);
  assert.ok(impact.edges.some(e => e.kind === 'analogy' && !e.propagates));
  assert.ok(impact.edges.some(e => e.kind === 'explanation' && !e.propagates));
  assert.ok(impact.edges.some(e => e.usesProofId === 'AB-C'));
  const both = auditResearchImpact(n,[ref('A'),ref('D')]);
  assert.deepEqual(both.retained,[]);
  assert.ok(both.review.some(r => r.id === 'E'));
  const changedC = auditResearchImpact(n,[ref('C')]);
  assert.ok(!changedC.retained.some(r => r.id === 'C'));
  assert.equal(auditResearchImpact(n,[ref('B')]).proofs[0].state,'review');
});

test('cycles, stale alternatives, finite evidence, and missing proof targets cannot recover a lost proof', () => {
  const {n,ref,proof} = proofFixture();
  const bad = {...proof('wrong-C','D','C'),conclusion:{...ref('C'),version:'0'}};
  const graph = extendResearchNetwork(n,{proofs:[proof('AB-C','AB','C'),proof('C-E','C','E'),proof('E-C','E','C'),
    proof('other-C','D','C',[],'FINITE'),bad,proof('specific-C','D','C',['gone'])]});
  const impact = auditResearchImpact(graph,[ref('A')]);
  assert.deepEqual(impact.retained,[]);
  assert.deepEqual(new Set(impact.review.map(r=>r.id)),new Set(['A','C','E']));
  assert.ok(impact.gaps.some(g=>g.code==='missing-proof'));
  assert.ok(impact.gaps.some(g=>g.code==='stale-reference'));
  assert.equal(impact.proofs.find(p=>p.id==='other-C').state,'unverified');
  assert.deepEqual(impact.paths.map(p=>p.objects.join('')),['AC','ACE']);
});

test('explicit links require the same background and exact open context, and never follow raw text alone', () => {
  const n = local([addition('def','P(a)'),addition('use','P(a) -> Q(a)'),addition('sameText','P(a)'),addition('changed','P(a)',
    {context:{...context,constants:context.constants.map(c=>c.name==='P'?{...c,background:'unrelated'}:c)}})]);
  const def = pos(n,'def');
  assert.equal(researchMatches(n,def.id).length,1);
  const use = (id,path) => ({definitionId:def.id,positionId:pos(n,id,path).id,kind:'expression',note:'checked body'});
  const augmented = extendResearchNetwork(n,{uses:[use('use','$.left'),use('changed','$')]});
  assert.deepEqual(researchMatches(augmented,def.id).map(p=>p.ref.id),['def','use']);
  assert.ok(augmented.gaps.some(g=>g.code==='mismatch' && g.objectId==='changed'));
  const change = edit(augmented,def,{scope:'network',replacement:'Q(a)'});
  assert.equal(decl(change.network,'use').source,'Q(a) -> Q(a)');
  assert.equal(decl(change.network,'sameText').source,'P(a)');
  assert.equal(decl(change.network,'changed').source,'P(a)');
});

test('mcs-object/2 keeps inherited binders and exact construction input positions', () => {
  const o = (id,bound,expression,type,inputs=[]) => ({
    path:'objects/'+id+'.md', markdown:formatContentDocument({
      id, title:id, version:'1', schema:'mcs-object/2', language:'mcs-formal/1', grammar:'mcs-object-grammar/2',
      scale:inputs.length?'molecule':'atom', context:{...context,bound}, definitions:[], assumptions:[],
      declarations:[{kind:'term',type,expression,id:'term',status:'DEF'}],
      references:[], members:[], imports:[], exports:[], links:[], lean:[],
      construction:{kind:expression[0],inputs},
    },'# '+id)
  });
  const arg = ['b',0,'X'], fn = ['c','P'], app = ['app',fn,arg];
  const input = (position,id) => ({position,ref:{id,version:'1',anchor:'term',formalHash:''}});
  const fixture = compileContentLibrary([
    o('arg',['X'],arg,'X'),o('fn',['X'],fn,'X -> o'),
    o('app',['X'],app,'o',[input('function','fn'),input('argument','arg')]),
    o('lam',[],['lam','X',app],'X -> o',[input('body','app')]),
  ],{checkPins:false});
  const net = buildResearchNetwork(fixture);
  assert.equal(net.gaps.length,0);
  assert.equal(pos(net,'arg').bindings[0].kind,'inherited');
  assert.deepEqual(new Set(researchMatches(net,pos(net,'fn').id).map(p=>p.ref.id)),new Set(['fn','app','lam']));
  const rewritten = edit(net,pos(net,'fn'),{replacement:'Q',scope:'network'});
  assert.equal(rewritten.network.gaps.length,0);
  assert.deepEqual(decl(rewritten.network,'lam').canonical,['lam','X',['app',['c','Q'],arg]]);
  const changed = edit(net,pos(net,'arg'),{replacement:'a'});
  assert.ok(changed.network.gaps.some(g=>g.code==='construction'));
  assert.ok(changed.impact.edges.every(e=>e.kind==='construction'));
  assert.deepEqual(changed.impact.paths.map(p=>p.objects),[['arg','app'],['arg','app','lam']]);
});

test('restoring the premise version enables exact proof reuse, including a downstream citation', () => {
  const {n,proof} = proofFixture();
  const graph = extendResearchNetwork(n,{proofs:[proof('a-c','A','C'),proof('c-e','C','E',['a-c'])]});
  const edited = edit(graph,pos(graph,'A'),{replacement:'P(a)'});
  assert.ok(edited.impact.proofs.every(p=>p.state==='review'));
  const restored = edit(edited.network,pos(edited.network,'A'),{action:'restore'});
  assert.deepEqual(restored.impact.proofs.map(p=>p.state),['retained','retained']);
  assert.equal(restored.network.revision, graph.revision);
});

test('v2 truth-valued inputs use the literal HOL tree without adding a formula wrapper', () => {
  const source = {path:'objects/filter.md',markdown:formatContentDocument({
    schema:'mcs-object/2',grammar:'mcs-object-grammar/2',language:'mcs-formal/1',id:'filter',title:'Filter',version:'2',
    scale:'atom',context:{signature:'filter/1',bases:['o'],bound:[],constants:['A','B'].map(name=>({name,type:'o',background:name}))},
    declarations:[{id:'value',kind:'formula',expression:['c','A'],status:'DEF'}],assumptions:[],definitions:[],
    references:[],members:[],imports:[],exports:[],links:[],lean:[],
  },'# Filter')};
  const net = buildResearchNetwork(compileContentLibrary([source]));
  assert.deepEqual(edit(net,pos(net,'filter'),{replacement:'B'}).changes[0].after.canonical,['c','B']);
});

test('earlier edits invalidate indirect support without adding unrelated paths to this edit', () => {
  const {n,proof} = proofFixture();
  const graph = extendResearchNetwork(n,{proofs:[proof('A-C','A','C'),proof('D-G','D','G'),
    proof('G-C','G','C'),proof('C-E','C','E')]});
  const first = edit(graph,pos(graph,'D'),{replacement:'Q(a)'});
  assert.ok(first.impact.retained.some(r=>r.id==='C'));
  const second = edit(first.network,pos(first.network,'A'),{replacement:'P(a)'});
  assert.deepEqual(second.impact.retained,[]);
  assert.deepEqual(second.impact.paths.map(p=>p.objects.join('')),['AC','ACE']);
  assert.deepEqual(second.impact.proofs.find(p=>p.id==='G-C').causes,['G']);
  const third = edit(second.network,pos(second.network,'D'),{action:'restore'});
  assert.equal(third.impact.proofs.find(p=>p.id==='A-C').state,'review');
  assert.equal(third.impact.proofs.find(p=>p.id==='G-C').state,'retained');
});

test('a preview pin protects even unchanged positions from silent scope expansion', () => {
  const n = addDomainRangeStudy(live);
  const p = pos(n,'local:map:claim','$.right.function');
  const request = {networkRevision:n.revision,scope:'network',replacement:'WeakMetric'};
  const other = extendResearchNetwork(n,{additions:[addition('extra','P(a)')]});
  assert.equal(pos(other,p.ref.id,p.path).id,p.id);
  refused(other,p,request,'stale-network');
  assert.equal(edit(n,p,request).changes.length,4);
});

test('a manual link must not identify variables of unrelated, same-typed binders', () => {
  const n = local([addition('both','(forall z:X. P(z)) ∧ (exists z:X. P(z))')]);
  const left = pos(n,'both','$.left.body'), right=pos(n,'both','$.right.body');
  assert.deepEqual(left.canonical,right.canonical);
  const added = extendResearchNetwork(n,{uses:[{
    definitionId:left.id,positionId:right.id,kind:'expression',note:'same type, different quantifier',
  }]});
  assert.ok(added.gaps.some(g=>g.code==='capture'));
  assert.deepEqual(researchMatches(added,left.id).map(p=>p.id),[left.id]);
});

test('same predicate spelling with a different background does not trigger the countability comparison', () => {
  const d=decl(live,compact);
  const changed={...d.context,constants:d.context.constants.map(c=>({...c,background:'changed interpretation'}))};
  const n=extendResearchNetwork(live,{additions:[addition('different',d.source,{context:changed})]});
  assert.deepEqual(compactnessCandidates(n,'different'),[]);
});

test('manual use survives a coordinated rewrite but degrades to a named gap after a partial edit', () => {
  const n = local([addition('def','P(a)'),addition('use','P(a) -> Q(a)')]);
  const marked = extendResearchNetwork(n,{uses:[{
    definitionId:pos(n,'def').id,positionId:pos(n,'use','$.left').id,kind:'expression',note:'exact premise',
  }]});
  const changed = edit(marked,pos(marked,'def'),{scope:'network',replacement:'Q(a)'}).network;
  assert.ok(researchMatches(changed,pos(changed,'def').id).some(p=>p.ref.id==='use'&&p.path==='$.left'));
  const partial = edit(marked,pos(marked,'def'),{replacement:'Q(a)'}).network;
  const stale = partial.gaps.find(g=>g.code==='stale-position');
  assert.equal(stale.objectId,'use');
  assert.equal(stale.targetId,'def');
  assert.equal(researchMatches(partial,pos(partial,'def').id).length,1);
  const audit = auditResearchImpact(partial,[pos(partial,'def')]);
  assert.ok(audit.paths.some(p=>p.uncertain && p.objects.join('/')==='def/use'));
  const back = edit(partial,pos(partial,'def'),{action:'restore'}).network;
  assert.equal(back.revision,marked.revision);
});

test('local statements may reference a whole module while preserving public membership', () => {
  for (const o of library.objects.filter(o=>!o.declarations.length)) {
    const ref = objectReference(library,o.id);
    const source = o.normalizedContext.bases.includes('G') ? 'forall x:G. x = x' : 'forall x:X. x = x';
    const n = extendResearchNetwork(live,{additions:[addition('local:linked',source,
      {context:o.normalizedContext,references:[ref]})]});
    assert.deepEqual(n.edges.find(e=>e.to.id==='local:linked' && e.kind==='reference').from,ref);
    assert.ok(!n.edges.some(e=>e.kind==='member' && e.from.id==='local:linked'));
    assert.deepEqual(n.library.objects.find(x=>x.id===o.id).members,o.members);
  }
});

test('a versioned declaration reference cannot jump to a pre-existing identical expression', () => {
  const n = local([addition('def','P(a)')]);
  const graph = extendResearchNetwork(n,{additions:[addition('use','P(a) -> Q(a)',{references:[pos(n,'def').ref]})]});
  const p = pos(graph,'def');
  assert.deepEqual(researchMatches(graph,p.id).map(site=>site.path),['$','$.left']);
  const branch = edit(graph,p,{replacement:'Q(a)'}).network;
  assert.equal(decl(branch,'use').source,'P(a) -> Q(a)');
  assert.equal(researchMatches(branch,pos(branch,'def').id).length,1);
  assert.ok(branch.gaps.some(g=>g.code==='missing-position' && g.objectId==='use'));
  const synced = edit(graph,p,{scope:'network',replacement:'Q(a)'}).network;
  const links = synced.edges.filter(e=>e.kind==='use' && e.from.id==='def');
  assert.deepEqual(links.map(e=>e.positionId),[pos(synced,'use','$.left').id]);
});

test('manual proof premises and conclusions stay bound to their registration revisions', () => {
  const n = local([addition('A','P(a)'), addition('C','Q(a)'), addition('E','Q(a)')]);
  const changed = edit(n,pos(n,'A'),{replacement:'Q(a)'}).network;
  const ref = id => decl(changed,id).ref;
  const registered = extendResearchNetwork(changed,{proofs:[
    {id:'branch',premises:[ref('A')],conclusion:ref('C'),evidence:'PROOF',note:'identity'},
    {id:'cited',premises:[ref('C')],conclusion:ref('E'),usesProofs:['branch'],evidence:'PROOF'},
  ]});
  const restored = edit(registered,pos(registered,'A'),{action:'restore'});
  assert.deepEqual(restored.impact.proofs.map(p=>[p.id,p.state]),[['branch','review'],['cited','review']]);
  assert.deepEqual(restored.impact.proofs[0].versionMismatch,['A']);
  assert.ok(restored.impact.review.some(x=>x.id==='C'));
  assert.ok(!restored.impact.retained.some(x=>x.id==='E'));
  const reapply = edit(restored.network,pos(restored.network,'A'),{replacement:'Q(a)'});
  assert.deepEqual(reapply.impact.proofs.map(p=>p.state),['retained','retained']);
  const reverse = extendResearchNetwork(changed,{proofs:[
    {id:'other',premises:[ref('C')],conclusion:ref('A'),evidence:'PROOF'},
  ]});
  const back = edit(reverse,pos(reverse,'A'),{action:'restore'});
  assert.equal(back.impact.proofs[0].state,'review');
  assert.deepEqual(back.impact.proofs[0].versionMismatch,['A']);
  const pinned = registered.proofs[0].revisions;
  assert.deepEqual(pinned,{premises:[decl(changed,'A').revision],conclusion:decl(changed,'C').revision});
  const stale = extendResearchNetwork(n,{proofs:[registered.proofs[0]]});
  assert.ok(stale.gaps.some(g=>g.code==='stale-proof' && g.relationId==='branch'));
});

test('a second global rewrite cannot absorb the pre-existing bijectivity condition', () => {
  const id = 'obj:tdg:continuous', home = 'obj:tdg:homeomorphism', chart = 'obj:tdg:chart';
  const bijective = decl(live,home).context.constants.find(c=>c.name==='Bijective');
  const first = edit(live,pos(live,id),{scope:'network',replacement:'Bijective',constants:[bijective]}).network;
  assert.equal(decl(first,home).source,'Bijective ∧ Bijective ∧ InverseContinuous');
  const next = researchMatches(first,pos(first,id).id);
  assert.deepEqual(next.filter(p=>p.ref.id===home).map(p=>p.path),['$.left']);
  assert.ok(!researchMatches(first,pos(first,home,'$.right.left').id).some(p=>p.ref.id===id));
  const fresh = {name:'OpenMap',type:'o',background:'images of open sets are open'};
  const second = edit(first,pos(first,id),{scope:'network',replacement:fresh.name,constants:[fresh]});
  assert.equal(decl(second.network,home).source,'OpenMap ∧ Bijective ∧ InverseContinuous');
  assert.equal(decl(second.network,chart).source,'ChartDomain ∧ OpenMap ∧ Bijective ∧ InverseContinuous');
  refused(first,pos(first,id),{scope:'local',positionIds:[pos(first,home,'$.right.left').id],
    replacement:fresh.name,constants:[fresh]},'stale-position');
});

test('editing truth-valued equality keeps parseable text even when B(t) contracts the right side', () => {
  const id = 'obj:tdg:continuous';
  const n = edit(live,pos(live,id),{replacement:'Continuous = false'}).network;
  for (const [path,replacement] of [['$.left','true'],['$.left','false'],['$.left','not(Continuous)'],['$.right','true']]) {
    const net = edit(n,pos(n,id,path),{replacement}).network;
    const d = decl(net,id);
    assert.deepEqual(parseAt(d.source,d.context,pos(net,id)),d.canonical);
    assert.deepEqual(d.canonical[1][2],parseAt(path==='$.left'?replacement:'Continuous',d.context,{type:'o',formula:false}));
    assert.deepEqual(d.canonical[2],['logic',path==='$.right'?'true':'false']);
  }
  const nested = local([addition('H','forall x:X. P(x) = false -> Q(x)')]);
  const r = edit(nested,pos(nested,'H','$.body.left.left'),{replacement:'true'}).network;
  assert.deepEqual(parseAt(decl(r,'H').source,context,pos(r,'H')),decl(r,'H').canonical);
});

test('coordinated descendant edits preserve manual use pins without joining an unrelated occurrence', () => {
  const n = local([addition('A','P(a)'),addition('B','P(a) -> Q(a)')]);
  const link = {definitionId:pos(n,'A').id,positionId:pos(n,'B','$.left').id,kind:'expression',note:'checked premise'};
  const graph = extendResearchNetwork(n,{uses:[link]});
  const first = edit(graph,pos(graph,'A','$.function'),{scope:'network',replacement:'Q'}).network;
  assert.ok(!first.gaps.some(g=>g.code==='stale-position'));
  assert.deepEqual(researchMatches(first,pos(first,'A').id).map(p=>p.path),['$','$.left']);
  const second = edit(first,pos(first,'A'),{scope:'network',replacement:'P(a)'}).network;
  assert.equal(decl(second,'B').source,'P(a) -> Q(a)');
  assert.equal(second.revision,graph.revision);
  const partial = edit(graph,pos(graph,'A','$.function'),{replacement:'Q'}).network;
  assert.ok(partial.gaps.some(g=>g.code==='stale-position' && g.targetId==='A'));
});

test('left multiplication expands at the two bound arguments only, including after dropping the premise', () => {
  const left = 'obj:group:left-mul';
  const positions = (net,path='$') => researchMatches(net,pos(net,left,path).id);
  const replacement = 'lam u:G. lam v:G. mul(v)(u)';
  const pair = positions(live).filter(p=>p.ref.id===claim);
  assert.deepEqual(pair.map(p=>[p.path,p.instance?.argument]),[
    ['$.right.body.body.left.left','g'],['$.right.body.body.left.right','h'],
  ]);
  const one = edit(live,pos(live,left),{scope:'local',positionIds:[pair[1].id],replacement});
  assert.equal(decl(one.network,left).source,decl(live,left).source);
  assert.equal(pos(one.network,claim,pair[0].path).source,'lam x:G. mul(g)(x)');
  assert.equal(pos(one.network,claim,pair[1].path).source,'lam x:G. mul(x)(h)');
  assert.equal(positions(one.network).length,2);
  assert.ok(!analyzeRightUnit(one.network).matched);
  const all = edit(live,pos(live,left),{scope:'network',replacement});
  assert.deepEqual(all.changes.map(c=>c.positions.length),[1,2]);
  assert.equal(pos(all.network,claim,pair[0].path).source,'lam x:G. mul(x)(g)');
  assert.equal(pos(all.network,claim,pair[1].path).source,'lam x:G. mul(x)(h)');
  assert.deepEqual(pos(all.network,claim,'$.left').canonical,pos(live,claim,'$.left').canonical);
  assert.equal(decl(all.network,claim).status,'NOT-CLAIMED');
  assert.equal(positions(all.network).length,3);
  const next = edit(all.network,pos(all.network,left),{scope:'network',replacement:'lam a:G. lam a:G. a'});
  assert.equal(pos(next.network,claim,pair[0].path).source,'lam x:G. x');
  assert.equal(pos(next.network,claim,pair[1].path).source,'lam x:G. x');
  const noUnit = edit(live,pos(live,claim,'$.left'),{action:'drop'}).network;
  const sub = edit(noUnit,pos(noUnit,left,'$.body.body'),{scope:'network',replacement:'x'});
  assert.equal(pos(sub.network,claim,'$.body.body.left.left').source,'lam x:G. g');
  assert.equal(pos(sub.network,claim,'$.body.body.left.right').source,'lam x:G. h');
  const single = edit(live,pos(live,left),{replacement});
  assert.equal(decl(single.network,claim).source,decl(live,claim).source);
  assert.ok(!analyzeRightUnit(single.network).originalMatched);
  const stale = structuredClone(library);
  stale.objects.find(o=>o.id===claim).references.find(r=>r.id===left).version='0';
  const old = buildResearchNetwork(stale);
  assert.equal(positions(old).length,1);
  assert.ok(!analyzeRightUnit(old).originalMatched);
  const mismatch = structuredClone(library);
  mismatch.objects.find(o=>o.id===left).normalizedContext.constants.find(c=>c.name==='mul').background='other';
  assert.equal(positions(buildResearchNetwork(mismatch)).length,1);
});

test('ambiguous definition identity needs a witness and complete manual usage limits automatic matching', () => {
  const source = local([addition('A','P(a)'),addition('B','P(a)')]);
  const refs = source.declarations.map(d=>d.ref);
  for (const references of [refs,refs.slice(0,1)]) {
    const n = extendResearchNetwork(source,{additions:[addition('H','P(a) -> P(a)',{references})]});
    const a = pos(n,'A'), left = pos(n,'H','$.left');
    if (references.length===2) {
      assert.ok(n.gaps.some(g=>g.code==='ambiguous-position' && g.positionId===left.id));
      assert.deepEqual(researchMatches(n,a.id),[a]);
    }
    const marked = extendResearchNetwork(n,{uses:[{definitionId:a.id,positionId:left.id,
      kind:'expression',note:'only the premise uses A',complete:true}]});
    assert.deepEqual(researchMatches(marked,a.id).map(p=>p.id),[a.id,left.id]);
    const partial = edit(marked,left,{replacement:'Q(a)'}).network;
    assert.deepEqual(researchMatches(partial,a.id).map(p=>p.id),[a.id]);
    assert.ok(partial.gaps.some(g=>g.code==='stale-position'));
    const change = edit(marked,a,{scope:'network',replacement:'Q(a)'});
    assert.equal(decl(change.network,'H').source,'Q(a) -> P(a)');
    assert.equal(decl(change.network,'B').source,'P(a)');
  }
});

test('pinning a modified intermediate statement does not bypass damage to its upstream proof', () => {
  const base = local([addition('A','P(a)'),addition('C','Q(a)'),addition('E','P(a)')]);
  const n = edit(base,pos(base,'C'),{replacement:'P(a)'}).network;
  const ref = id=>decl(n,id).ref;
  const registered = extendResearchNetwork(n,{proofs:[
    {id:'a-c',premises:[ref('A')],conclusion:ref('C'),evidence:'PROOF'},
    {id:'c-e',premises:[ref('C')],conclusion:ref('E'),evidence:'PROOF'},
  ]});
  const result = edit(registered,pos(registered,'A'),{replacement:'Q(a)'});
  assert.deepEqual(result.impact.proofs.map(p=>p.state),['review','review']);
  assert.deepEqual(result.impact.proofs[1].causes,['C']);
  const back = edit(result.network,pos(result.network,'A'),{action:'restore'});
  assert.deepEqual(back.impact.proofs.map(p=>p.state),['retained','retained']);
});

test('unchanged version-1 pins reopen, edited left translations save both instances and reject the old proof', () => {
  const snapshot = {objects:library.objects,relations:library.relations.filter(r=>r.layer==='M'),objectVersion:library.objectVersion};
  const base = materialize(snapshot,[]);
  const study = createStudy(snapshot,'left translations',claim);
  const run = s=>startRun(s,materialize(snapshot,s.form.changes),{from:0,to:0},'zh');
  const reopen = (s,r)=>readBackup(backupFile([addRun(s,r)],[snapshot])).studies[0].runs[0];
  for (const form of [study.form,chooseObject(study.form,base.network,claim)]) {
    const s = {...study,form}, original = run(s);
    const oldGraph = {...base.network,edges:base.network.edges.filter(e=>!e.argumentId)};
    const legacy = {...pinContext(form,{network:oldGraph}),steps:original.context.steps};
    assert.deepEqual(original.context,legacy);
    assert.equal(reopen(s,{...original,context:legacy}).networkVersion,base.network.revision);
  }
  const before = run(study).state.input.problem;
  const request = {positionId:pos(base.network,'obj:group:left-mul').id,scope:'network',
    replacement:'lam g:G. lam x:G. x',networkRevision:base.network.revision};
  const next = {...study,form:{...study.form,changes:[{type:'rewrite',request}]}};
  const submitted = run(next), recorded = reopen(next,submitted);
  assert.equal(recorded.context.edges.filter(e=>e.argumentId).length,2);
  const problem = recorded.state.input.problem;
  assert.notEqual(problem.environment,before.environment);
  const proof = proveResearch(before);
  assert.ok(proof.bundle);
  assert.equal(matchCertificate(problem,proof.bundle).ok,false);
  const left = [[0,0],[1,1]];
  assert.equal(interpretTable(before,left,0).value,true);
  const counterexample = interpretTable(problem,left,0);
  assert.equal(counterexample.value,false);
  assert.deepEqual(counterexample.witness.assignment,{g:'0',h:'1'});
});

test('legacy original-version proof hashes replay while different manual registrations stay isolated', () => {
  const {n,proof} = proofFixture();
  const options = {...n.options,proofs:[proof('a-c','A','C')]};
  const base = buildResearchNetwork(empty,options);
  assert.equal(base.revision,hash([[],[],options,base.declarations.map(d=>d.revision)]));
  const earlier = edit(base,pos(base,'A'),{replacement:'P(a)'}).network;
  const modified = edit(n,pos(n,'A'),{replacement:'P(a)'}).network;
  const later = extendResearchNetwork(modified,{proofs:options.proofs});
  assert.notEqual(earlier.revision,later.revision);
  refused(later,pos(earlier,'C'),{networkRevision:earlier.revision,replacement:'P(a)'},'stale-network');
});

test('an exact use in an intermediate object only activates the registered occurrence and its descendants', () => {
  const n=local([addition('A','P(a)'),addition('B','P(a) ∧ Q(a)'),addition('C','Q(a)'),
    addition('Pair','P(a) ∧ Q(a)'),addition('D','P(a)')]);
  const use=(from,source,to,target)=>({kind:'expression',note:'已核对位置',
    definitionId:pos(n,from,source).id,positionId:pos(n,to,target).id});
  const marked=extendResearchNetwork(n,{uses:[use('A','$','B','$.left'),use('B','$','Pair','$'),
    use('Pair','$.right','C','$'),use('Pair','$.left','D','$')]});
  const inspect=(id,p='$')=>auditResearchImpact(marked,[pos(marked,id,p)]);
  const ids=report=>report.review.map(r=>r.id);
  const a=inspect('A');
  assert.deepEqual(ids(a),['A','B','Pair','D']);
  assert.deepEqual(ids(inspect('B','$.right.function')),['B','Pair','C']);
  assert.deepEqual(ids(inspect('B')),['B','Pair','C','D']);
  const sources=a.trace.affected.map(x=>marked.dependencies.index.nodes.find(y=>y.id===x.id));
  assert.ok(!sources.some(r=>r.text==='Q(a)'));
  assert.ok(a.trace.affected.at(-1).via.includes(sources.at(-2).id));
  const split=auditResearchImpact(marked,[pos(marked,'A'),pos(marked,'Pair','$.right')]);
  assert.ok(!split.paths.some(p=>p.objects[0]==='A'&&p.objects.at(-1)==='C'));
  const change=edit(marked,pos(marked,'A'),{scope:'single',replacement:'Q(a)'});
  assert.deepEqual(ids(change.impact),['A','B','Pair','D']);
});

