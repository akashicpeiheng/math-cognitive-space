import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importApproved } from '../scripts/import-contribution.mjs';
import { CONTENT_ROOT } from '../core/content-library.mjs';
import { checkContribution } from '../core/community-content.mjs';
import { formatContentDocument, parseContentDocument } from '../shared/content-documents.mjs';
import { registerContributions, releaseCheck } from '../server/contributions.mjs';
import { AuthoringDatabase } from '../server/authoring-db.mjs';
import { loadOntology } from '../core/ontology.mjs';
import { startTestServer } from './helpers.mjs';

const object=parseContentDocument(readFileSync(join(CONTENT_ROOT,'objects/group-injective.md'),'utf8'));
const node=parseContentDocument(readFileSync(join(CONTENT_ROOT,'nodes/injective-proof.md'),'utf8'));
const newObject={...object.data,id:'obj:test:parameter',lean:[]};
const newNode={...node.data,id:'learn:test:parameter',objects:[{id:newObject.id,version:'1',anchor:'claim',formalHash:''}]};
const reading={schema:'mcs-community-route/1',kind:'reading',id:'route:test:read',version:'1',title:'Reading test',steps:[{node:newNode.id,version:'1',optional:false,note:'Compare the two functions at the identity.'}]};
const planning={schema:'mcs-community-route/1',kind:'planning',id:'route:test:plan',version:'1',title:'Topology test',steps:[{entries:['bg:set:function','bg:linear:vector'],goals:['top:space'],horizon:8,note:'Start with sets and functions.'}]};
const draft={title:'Parameter recovery',credit:'QA',source:'Internal test fixture',consent:true,items:[
  {kind:'node',source:formatContentDocument(newNode,node.body)},
  {kind:'object',source:formatContentDocument(newObject,object.body)},
  {kind:'route',source:JSON.stringify(reading)},
  {kind:'route',source:JSON.stringify(planning)}
]};

test('bundle checks new cross-references, planner stages, pinned revisions and partial deployments',async()=>{
  const ontology=await loadOntology();
  const files=checkContribution(CONTENT_ROOT,draft,ontology);
  const source=parseContentDocument(files[0].source);
  assert.match(source.data.objects[0].formalHash,/^sha256:/);
  const wrong=structuredClone(draft);
  wrong.items[0].source=formatContentDocument({...newNode,objects:[{...newNode.objects[0],formalHash:'old'}]},node.body);
  assert.throws(()=>checkContribution(CONTENT_ROOT,wrong,ontology),/摘要/);
  wrong.items[0]=draft.items[0];
  wrong.items[2].source=JSON.stringify({...reading,steps:[{...reading.steps[0],version:'old'}]});
  assert.throws(()=>checkContribution(CONTENT_ROOT,wrong,ontology),/steps\[0\]/);
  wrong.items[2]=draft.items[2];
  wrong.items[3].source=JSON.stringify({...planning,steps:[...planning.steps,{...planning.steps[0],entries:['top:coordinate-chart']}]});
  assert.throws(()=>checkContribution(CONTENT_ROOT,wrong,ontology),/missing previous goal/);
  const bundle={schema:'mcs-contribution-export/1',id:'17e5f0c3-c81f-4004-ab59-8161969c563a',submittedRevision:2,draft,files};
  const root=mkdtempSync(join(tmpdir(),'mcs-release-candidate-'));
  try {
    for(const folder of ['objects','nodes','relations','routes'])cpSync(join(CONTENT_ROOT,folder),join(root,folder),{recursive:true});
    const paths=importApproved(root,bundle,ontology);
    assert.equal(paths.length,5);
    assert.equal(releaseCheck(root,bundle,true).complete,false);
    assert.deepEqual(importApproved(root,bundle,ontology,true),paths);
    assert.equal(releaseCheck(root,bundle,false).complete,false);
    assert.equal(releaseCheck(root,bundle,true).complete,true);
    rmSync(join(root,files.at(-1).path));
    assert.equal(releaseCheck(root,bundle,true).complete,false);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('review ledger distinguishes a staged deployment, partial release, promotion and rollback',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'mcs-review-release-'));
  const root=join(dir,'mcs-content');
  const store=await new AuthoringDatabase({file:join(dir,'review.sqlite3')}).init();
  try {
    for(const folder of ['objects','nodes','relations','routes'])cpSync(join(CONTENT_ROOT,folder),join(root,folder),{recursive:true});
    const ontology=await loadOntology(),handlers=[];
    registerContributions({config:{repoRoot:dir,publicMode:true,publicOrigin:'https://mathcognitivespace.com'},
      authoring:async()=>store,route:(method,re,handle)=>handlers.push({method,re,handle})});
    const invoke=(method,path,body={},host='mathcognitivespace.com')=>{
      const route=handlers.find(h=>h.method===method&&h.re.test('/api/v2'+path));
      return route.handle({body,params:route.re.exec('/api/v2'+path).slice(1),identity:{user:{id:'review-test'}},ontology,req:{headers:{host}}});
    };
    let row=await invoke('POST','/me/contributions',{draft});
    const mine='/me/contributions/'+row.id,admin='/authoring/contributions/'+row.id;
    row=await invoke('PATCH',mine,{baseRevision:row.revision,action:'submit',draft});
    row=await invoke('PATCH',admin,{baseRevision:row.revision,action:'approve'});
    const bundle=await invoke('GET',admin+'/export');
    await assert.rejects(invoke('PATCH',admin,{baseRevision:row.revision,action:'verify'},'candidate.vercel.app'),e=>e.status===409);
    row=await invoke('PATCH',admin,{baseRevision:row.revision,action:'verify'});
    assert.equal(row.status,'approved');
    assert.equal(row.history.at(-1).report.complete,false);
    importApproved(root,bundle,ontology,true);
    row=await invoke('PATCH',admin,{baseRevision:row.revision,action:'verify'});
    assert.equal(row.status,'published');
    assert.ok(row.release.files.every(f=>f.match));
    const removed=bundle.files.at(-1);
    rmSync(join(root,removed.path));
    row=await invoke('PATCH',admin,{baseRevision:row.revision,action:'verify'});
    assert.equal(row.status,'reverted');
    assert.deepEqual(row.release.files.filter(f=>!f.match).map(f=>f.id),[removed.id]);
    writeFileSync(join(root,removed.path),removed.source);
    row=await invoke('PATCH',admin,{baseRevision:row.revision,action:'verify'});
    assert.equal(row.status,'published');
  } finally {await store.close();rmSync(dir,{recursive:true,force:true});}
});

test('HTTP save, resume, review, resubmit, export and withdraw a bundle',async()=>{
  const server=await startTestServer();
  const call=async(path,method='GET',body,status=200)=>{
    const res=await fetch(server.origin+'/api/v2'+path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});
    const payload=await res.json(); assert.equal(res.status,status,JSON.stringify(payload).slice(0,450));return payload.data;
  };
  try {
    assert.ok((await call('/contribution-resources')).entries.length);
    assert.equal((await call('/community-routes/group-left-multiplication')).kind,'reading');
    let row=await call('/me/contributions','POST',{draft});
    const mine='/me/contributions/'+row.id,admin='/authoring/contributions/'+row.id;
    const act=async(path,action,note='')=>row=await call(path,'PATCH',{action,baseRevision:row.revision,draft,note});
    assert.equal((await call(mine)).draft.title,draft.title);
    await call(admin,'GET',undefined,404);
    await act(mine,'submit');
    await call(mine,'PATCH',{action:'withdraw',baseRevision:1},409);
    await act(admin,'changes','Edit the explanation');
    await act(mine,'save');await act(mine,'submit');await act(admin,'approve');
    assert.equal(row.history.filter(h=>h.snapshot).length,2);
    assert.equal((await call(admin+'/export')).files.length,4);
    await call(admin,'PATCH',{action:'verify',baseRevision:row.revision},409);
    await act(mine,'withdraw');
    await call(admin+'/export','GET',undefined,409);
  }finally{await server.cleanup();}
});
