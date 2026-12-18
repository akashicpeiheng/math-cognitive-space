import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {methodCoverage} from '../core/mcs-explore.mjs';
import {startTestServer,jsonCall} from './helpers.mjs';

test('public exploration preserves distinct source identities and checked passages',async()=>{
 const app=await startTestServer({lean:{enabled:false}});
 try {
  const response=await jsonCall(app.origin,'/api/v2/ontology/mcs-explore');
  const {status}=response, payload=response.payload.data;
  assert.equal(status,200); assert.equal(payload.schema,'mcs-explore/1');
  assert.equal(new Set(payload.entries.map(e=>e.id)).size,payload.entries.length);
  for(const source of ['ontology','math-object','learning-node']) assert(payload.entries.some(e=>e.ref.source===source));
  assert(payload.entries.every(e=>Array.isArray(e.aliases)));
  const oldName=payload.entries.find(e=>e.ref.source==='ontology'&&e.aliases.includes('坐标图'));
  assert.ok(oldName,'合并后的本体节点应保留旧名');
  assert.deepEqual(payload.entries.find(e=>e.id==='obj:tdg:jacobian').aliases,['Jacobi矩阵','雅可比矩阵','Jacobian']);
  assert.deepEqual(payload.entries.find(e=>e.ref.source==='learning-node').aliases,[]);
  const english=(await jsonCall(app.origin,'/api/v2/ontology/mcs-explore?locale=en')).payload.data;
  assert.deepEqual(english.entries.find(e=>e.id===oldName.id).aliases,oldName.aliases);
  assert.deepEqual(english.entries.find(e=>e.id==='obj:tdg:jacobian').aliases,payload.entries.find(e=>e.id==='obj:tdg:jacobian').aliases);
  for(const id of ['jiang:matrix-rank','tensor:non-tensor-gamma','obj:tdg:jacobian']) assert(payload.entries.some(e=>e.id===id));
  for(const [method,target] of [['jiang:method-elimination','jiang:matrix-rank'],['study:counterexample','tensor:non-tensor-gamma']]) assert(payload.methods.find(m=>m.id===method)?.records.some(r=>r.target===target&&r.kind==='checked'&&r.line));
  const prefixes={ontology:'/api/v2/ontology/nodes/','math-object':'/api/v2/ontology/objects/','learning-node':'/api/v2/learning/nodes/'};
  for(let i=0;i<payload.entries.length;i+=24) await Promise.all(payload.entries.slice(i,i+24).map(async e=>{
    const detail=await jsonCall(app.origin,prefixes[e.ref.source]+encodeURIComponent(e.id));
    assert.equal(detail.status,200,e.id);
    assert.equal((detail.payload.data?.node??detail.payload.data?.object)?.id,e.id);
  }));
 } finally {await app.cleanup();}
});

test('edited or missing source invalidates the reviewed passage',()=>{
 const body='第一行\n保留原文';
 const pin={methods:['study:counterexample'],target:'example:test',version:'1',bodyHash:createHash('sha256').update(body).digest('hex'),line:2,needle:'保留原文',role:'验证'};
 const source={id:'example:test',version:'1',contentMarkdown:body};
 const check=nodes=>methodCoverage(nodes,null,[pin]).find(m=>m.id==='study:counterexample').records.find(r=>r.source==='mcs-method-review');
 assert.equal(check([source]).kind,'checked');
 assert.equal(check([{...source,contentMarkdown:body+'变化'}]).kind,'lead');
 assert.equal(check([]).kind,'lead');
});
