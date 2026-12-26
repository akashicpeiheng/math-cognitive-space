import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.mjs';
import { tmpdir } from 'node:os';
import { join,dirname } from 'node:path';
import { selectCandidates } from '../scripts/approved-candidates.mjs';
import { existsSync, mkdirSync,writeFileSync,mkdtempSync,rmSync,readFileSync } from 'node:fs';
import { registerResearchLocal } from '../server/research-local.mjs';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { runStudio } from '../server/research-studio.mjs';

let server;
const policy = new URL('../scripts/candidate-allowlist.json', import.meta.url);
const before = readFileSync(policy, 'utf8');
test.before(async () => {server = await startTestServer();});
test.after(async () => {await server?.cleanup(); assert.equal(readFileSync(policy,'utf8'),before);});
async function send(job, status=200, extra={}) {
  const res=await fetch(server.origin+'/api/v2/research/local',{
    method:'POST',headers:{origin:server.origin, 'x-mcs-studio':'2','content-type':'application/json',...extra},
    body:JSON.stringify({ action:'studio',job }),
  });
  const payload=await res.json();
  assert.equal(res.status,status,payload.error?.message);
  assert.equal(payload.ok,status===200);
  return payload.data ?? payload.error.message;
}
test('本机解析仅从同源进入，其他部署不注册处理入口',async()=>{
  assert.equal((await send({op:'health'})).local,true);
  await send({op:'health'},403,{origin:'https://invalid.invalid'});
  await send({op:'health'},403,{'x-mcs-studio':'1'});
  await send({op:'analyze',material:{suffix:'../source.md',path:'/etc/hosts'}},400);
  await send({op:'exec'},400);
  for(const [host,publicMode,enabled] of [['0.0.0.0',false,true],['127.0.0.1',true,true],['127.0.0.1',false,false]]) {
    const routes=[];
    registerResearchLocal({route:(m,p)=>routes.push([m,p]),config:{host,publicMode},enabled});
    assert.equal(routes.length,1);
    assert.equal(routes[0][0],'GET');
    assert.ok(routes[0][1].test('/api/v2/research/runtime'));
  }
});
test('同一时刻只接受三项请求，临时目录准备期间也占名额，错误后可再用',async()=>{
  const root=fileURLToPath(new URL('../../',import.meta.url));
  const request=op=>runStudio(root,{op},new EventEmitter());
  const batch=await Promise.allSettled(['health','health','invalid','health'].map(request));
  assert.deepEqual(batch.map(r=>r.status==='fulfilled' ? r.value.local : r.reason.status), [true,true,400,429]);
  assert.equal(batch[3].reason.code,'RESOURCE_EXHAUSTED');
  const next=await Promise.all(Array.from({length:3},()=>request('health')));
  assert.ok(next.every(r=>r.local));
});
test('专著和练习册限于本机，按原文件逐字节比对',async()=>{
  const root=new URL('../../mcs-foundations/book/output/',import.meta.url);
  const docs=[['book','MCS.pdf'],['practice','MCS-practice.pdf']];
  const base=server.origin+'/api/v2/research/';
  const res=await fetch(base+'runtime');
  const available=docs.every(([,name])=>existsSync(new URL(name,root)));
  assert.equal((await res.json()).data.book,available);
  for(const [key,name] of docs) {
    const url=base+key+'.pdf';
    assert.equal((await fetch(url,{headers:{origin:'https://else.invalid'}})).status,403);
    const response=await fetch(url+'?test=1');
    const file=new URL(name,root);
    if(!existsSync(file)) {
      assert.equal(response.status,404);
      continue;
    }
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-type'),'application/pdf');
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(readFileSync(file)));
  }
  assert.equal((await fetch(base+'review.pdf')).status,404);
});
test('三组首次作答投影无定义、教师判表或来源，迁移先于对照',async()=>{
  const list=await send({op:'menu'});
  assert.equal(list.length,3);
  for(const entry of list){
    assert.equal(entry.routes.length,2);
    const {key,version}=entry;
    const job={op:'play',key,version,route:0};
    const a=await send({...job,phase:'start'});
    const b=await send({...job,route:1,phase:'start'});
    assert.notDeepEqual(a.tasks.map(t=>t.title).sort(),b.tasks.map(t=>t.title).sort());
    assert.doesNotMatch(JSON.stringify([entry,a,b]),/Fréchet|梯度|全导数|李代数|Jacobi|witness|source|guard|answer|bridge|target|transfer/i);
    await send({...job,phase:'compare'},400);
    await send({...job,phase:'transfer',version:'stale',draft:'x'},400);
    assert.deepEqual(Object.keys(await send({...job,phase:'transfer',draft:'x'})),['transfer']);
    const reply=await send({...job,phase:'compare',draft:'x',revision:'y'});
    assert.equal(reply.report.status,'directed');
    assert.ok(reply.answer.length>100);
  }
});
test('陌生讲义可编译成隔离包，原段改动及越权升证据均拒收',async()=>{
  for(const name of ['survey','readouts','margin']) {
    const pack=await send({op:'demo',name});
    const input=await send({op:'analyze',material:pack.material});
    assert.equal(input.plan.analysisPin,pack.plan.analysisPin);
    if(name==='margin')assert.equal(input.trials.filter(t=>t.wellTyped).length,5);
    else assert.ok(input.trials.every(t=>t.wellTyped));
    const job={op:'stage',...pack,catalog:input.catalog};
    const p=await send(job);
    assert.equal(p.publishable,false);
    assert.equal(p.coverage.rows.length,input.items.length);
    assert.deepEqual(p.coverage.rows.map(x=>[x.page,x.lines]),input.items.map(x=>[x.page,x.lines]));
    assert.equal(p.studies.length,1);
    assert.equal(p.interpretation.kind,'stored-replay');
    assert.equal(p.interpretation.sample,name);
    assert.equal(p.interpretation.candidate,p.pin);
    assert.equal(p.interpretation.links.length,{survey:1,readouts:4,margin:3}[name]);
    for(const l of p.interpretation.links.filter(l=>!l.supplement)) {
      const e=job.plan.relations.find(r=>r.id===l.id);
      assert.equal(l.conclusion,e.to);
      assert.deepEqual(l.premises,e.from);
    }
    assert.doesNotMatch(JSON.stringify(p.files),/MCSBook\.Interpreted|stored-replay/);
    const changed=await send({...job,plan:{...job.plan,reading:job.plan.reading+'\n\n再读一次。'}});
    assert.equal(changed.interpretation.kind,'unmatched');
    assert.equal(changed.publishable,false);
    const root=mkdtempSync(join(tmpdir(),'mcs-gate-'));
    try {
      mkdirSync(join(root,'mcs-web/scripts'),{recursive:true});
      writeFileSync(join(root,'mcs-web/scripts/candidate-allowlist.json'),'{"schema":1,"packages":[]}');
      for(const [path,body] of Object.entries(p.files)){
        const out=join(root,'mcs-content/candidates',p.ready.id,path);
        mkdirSync(dirname(out),{recursive:true});writeFileSync(out,body);
      }
      const {files,report}=selectCandidates(root);
      assert.equal(files.length,0);
      assert.deepEqual(report.skipped,[p.ready.id]);
    } finally {rmSync(root,{recursive:true,force:true});}
    assert.ok(p.files['coverage.json'] && p.files['registry.json']);
    assert.doesNotMatch(JSON.stringify(p.files),/excerptForLocalReview|editorNote|witnesses/);
    assert.equal(p.ready.structure.cases[0].reused,name==='readouts'?1:0);
    if(name==='margin') {
      assert.deepEqual(p.ready.connectives.results,{half:'refuted',later:'refuted',return:'refuted'});
      assert.equal(p.ready.structure.cases[0].bound,59);
      assert.equal((await send({op:'audit',study:p.studies[0]})).routes[0].result.status,'directed');
    }
    if(name==='survey') {
      assert.equal(p.ready.connectives.results.transport,'refuted');
      assert.equal(p.ready.structure.cases[0].bound,44);
    }
    await send({...job,material:{...job.material,text:job.material.text+'!'}},400);
    await send({...job,plan:{...job.plan,publishable:true}},400);
    await send({...job,catalog:'stale'},400);
  }
});
test('新的选段、页码与恢复按原件复核，起草不冒充已经证明的解答',async()=>{
  const material={suffix:'.md',edition:'逻辑讲义修订第二版',text:'非取材范围。\f# 预先选定\n\n只知存在一个选择。\n先对每个问题分别取。\n\n$P$\n\n$P$\n\n$UnknownSymbol$',
    first:2,env:{id:'logic',version:'1',bases:['o'],constants:{P:['o','一个闭前提']}}};
  const {plan,catalog,items,trials}=await send({op:'analyze',material});
  assert.deepEqual(plan.source.range,[2,2]);
  assert.ok(items.every(x=>x.page===2&&!x.text.includes('非取材')));
  assert.ok(trials.some(x=>x.previous?.length));
  assert.ok(trials.some(x=>!x.wellTyped));
  const job={op:'restore',plan,material,catalog};
  const changed={...plan,items:plan.items.map(x=>({...x,summary:'正在复核…'}))};
  const study=await send({op:'starter',plan,at:items[1].id});
  assert.equal(study.tasks.length,3);
  assert.equal((await send({op:'audit',study})).routes[0].result.status,'unknown');
  assert.equal((await send({...job,plan:changed,study})).plan.items[0].summary,'正在复核…');
  for(const bad of [{catalog:'old'},{material:{...material,edition:'旧版'}},
    {material:{...material,first:1}},{plan:{...plan,items:plan.items.slice(1)}},
    {plan:{...plan,items:plan.items.map(x=>({...x,issues:['new']}))}},
    {plan:{...plan,reading:{}}},{proposals:[{ids:['p3.l1'],label:'f',claimIds:[],uncertainties:[],study}]}]){
    await send({...job,...bad},400);
  }
  await send({op:'analyze',material:{...material,text:'b\f'.repeat(151)}},400);
});
test('教师改写题面后撤回旧判定，发放三份材料只取学习者所需字段',async()=>{
  const {revise}=await import('../web/src/studio/revision.ts');
  const v=await send({op:'design',key:'m83'}), s=structuredClone(v);
  s.tasks[1].ask+=' 再试一个例子。';
  const mod=revise(v,s);
  for(const [i,c] of v.choices.entries())for(const [k,row] of Object.entries(c.witnesses)){
    assert.equal(mod.choices[i].witnesses[k],row.slice(0,1)+'?'+row.slice(2));
  }
  const cleared=revise(v,{...v,background:['改变了问题允许的工具。']});
  assert.ok(cleared.choices.every(c=>Object.values(c.witnesses).every(x=>/^\?+$/.test(x))));
  const pack=await send({op:'worksheet',study:{...mod,answer:'不要携带',teacher:'不要携带'},route:0});
  assert.deepEqual(Object.keys(pack).sort(),['01.md','02.md','03.md']);
  assert.doesNotMatch(JSON.stringify(pack),/不要携带|梯度|target|bridge|evidence|book-02|内积表示/);
  assert.ok(pack['03.md'].includes(v.transfer)&&!pack['01.md'].includes(v.transfer));
  await send({op:'worksheet',study:{...v,transfer:v.guard[0]},route:0},400);
  await send({op:'worksheet',study:v,route:-1},400);
});
test('三篇讲义从原文重建，二版、联合前提与二十项解释的其余十二项相符',async()=>{
  for(const [n,name,parts,count,bind,proofs] of [
    ['01','first-order',16,400,376,4],['02','metric',15,90,72,5],['03','bracket',15,147,116,3],
  ]) {
    const demo=await send({op:'demo',name});
    const src=await send({op:'analyze',material:demo.material});
    assert.equal(src.items.length,parts);
    assert.equal(src.plan.analysisPin,demo.plan.analysisPin);
    assert.equal(demo.study.id,'book-'+n);
    assert.equal(demo.plan.version,'2');
    const checked=await send({op:'stage',catalog:src.catalog,...demo});
    const q=checked.ready.structure.cases[0];
    assert.deepEqual([q.rootCount,q.objects,q.bound],[5,count,bind]);
    assert.equal(checked.interpretation.sample,name);
    assert.equal(checked.interpretation.links.length,proofs);
    assert.equal(checked.coverage.status,'candidate');
    assert.deepEqual(checked.studies[0],demo.study);
    assert.equal((await send({op:'audit',study:demo.study})).routes.length,2);
    assert.ok(Object.keys(checked.files).every(n=>!n.includes('study')));
    if(name==='bracket'){
      demo.plan.relations[0].from.reverse();
      const stale=await send({op:'stage',catalog:src.catalog,...demo});
      assert.equal(stale.interpretation.kind,'unmatched');
    }
  }
});
test('本机模型选段与格式受限，保留公式时允许单独退回题面与重合文字',async()=>{
  const {executeSourceRequest}=await import('../web/src/research/source-request.worker.ts');
  const {parseSuggestion,echoes,append}=await import('../web/src/studio/proposals.ts');
  const text='已知甲和乙同时成立，可以推知甲成立。只知道甲时则无法断定乙成立。';
  const job={mode:'digest',segments:[{id:'p1.l3',text}],structured:true,port:'8080',
    signature:JSON.stringify({bases:['o'],constants:{P:['o','甲'],Q:['o','乙']}}),model:'test',english:false};
  const example={title:'命题',claims:[{at:'p1.l3',title:'蕴含',expr:'(P ∧ Q) -> P',meaning:'给定两项可取前者。'}],
    reading:text, uncertainties:[],invention:{challenge:'选择哪一项？',tools:['纸笔'],guard:['合取'],
    transfer:'看到地湿可以推断下雨吗？',answer:'写出要求。',tasks:[{title:'条件',ask:'能否反推？',purpose:'区分',hints:['去掉一项']}]}};
  const signal=new AbortController().signal;
  const result=await executeSourceRequest(job,signal,async(url,req)=>{
    assert.equal(url,'http://127.0.0.1:8080/v1/chat/completions');
    const b=JSON.parse(req.body);
    assert.equal(b.stream,false);
    assert.deepEqual(JSON.parse(b.messages[1].content),{segments:job.segments,signature:JSON.parse(job.signature)});
    assert.deepEqual(b.response_format.json_schema.schema.properties.claims.items.properties.at.enum,['p1.l3']);
    return Response.json({choices:[{message:{content:JSON.stringify(example)}}]});
  });
  const proposal=parseSuggestion(result.content,['p1.l3']);
  assert.deepEqual(echoes(proposal,job.segments),{reading:['p1.l3'],example:['看到地湿可以']});
  const blank={plan:{claims:[],items:[{id:'p1.l3',excerptForLocalReview:text,summary:'先前已写。',explanation:'批注'}],reading:'',title:'待审数学材料'}};
  const kept=append(blank,{...proposal,reading:''},undefined,'试用模型',['p1.l3']);
  assert.equal(kept.plan.items[0].summary,'先前已写。');
  assert.equal(kept.plan.items[0].explanation,'批注');
  assert.equal(kept.plan.claims.length,1);
  assert.equal(kept.study,undefined);
  assert.equal(kept.plan.reading,'');
  for(const invalid of [{...example,title:'...'}, {...example,reading:'…'}, {...example,evidence:'PROOF'}])
    assert.throws(()=>parseSuggestion(JSON.stringify(invalid),['p1.l3']));
  assert.throws(()=>parseSuggestion(result.content,['p1.l2']));
  for(const invalid of [{...job,url:'external'}, {...job,structured:{}}, {...job,segments:[...job.segments,...job.segments]},
    {...job,port:'8787'}, {...job,segments:[{...job.segments[0],extra:'something'}]}]){
    let sends=0;
    await assert.rejects(executeSourceRequest(invalid,signal,async()=>{sends++;}));
    assert.equal(sends,0);
  }
});
test('单独复用旧声明和混合复用保留完全相同的内部出现，不能靠删除记录通过',async()=>{
  const {checkCatalog}=await import('../../mcs-foundations/book/tools/catalog.mjs');
  const demo=await send({op:'demo',name:'readouts'});
  const {catalog}=await send({op:'analyze',material:demo.material});
  const mixed=await send({op:'stage',catalog,...demo});
  assert.equal(mixed.coverage.structure.supplemented,0);
  assert.equal(mixed.coverage.structure.occurrences,44);
  const p=demo.plan;
  p.claims=p.claims.slice(0,1);
  p.relations=[];
  p.reading='只讨论合取情况下的可微条件及内积表示。';
  p.id='again';
  for(const r of p.items)if(!p.claims[0].items.includes(r.id))r.disposition='reading';
  const only=await send({op:'stage',catalog,...demo});
  const full=only.coverage.structure;
  assert.equal(full.scope,'all-roots');
  assert.deepEqual(full.newScales,{atom:5,molecule:6});
  assert.equal(full.occurrences,13);
  assert.equal(full.terms,11);
  assert.equal(full.supplemented,11);
  const registry=files=>JSON.parse(files['registry.json'])[0];
  assert.deepEqual(registry(only.files).borrowed,registry(mixed.files).borrowed);
  assert.equal(checkCatalog({mixed:mixed.files,only:only.files}).samples.only.reusedOccurrences,13);
  const bad=registry(only.files);
  bad.borrowed[0].occurrences.pop();
  assert.throws(()=>checkCatalog({only:{...only.files,'registry.json':JSON.stringify([bad])}}));
  const flat=registry(mixed.files);
  flat.occurrences[0].pos='$.different';
  assert.throws(()=>checkCatalog({mixed:{...mixed.files,'registry.json':JSON.stringify([flat])}}));
});
test('改动先修沿依赖撤回，分支编辑和删除保持列对齐',async()=>{
  const {revise,addExperiment,removeExperiment}=await import('../web/src/studio/revision.ts');
  const s=await send({op:'design',key:'m83'});
  const alter=(k)=>{const v=structuredClone(s);v.tasks[k].ask+=' 请另给理由。';return revise(s,v);};
  const question=alter(5);
  for(const [i,c] of s.choices.entries())for(const [w,v] of Object.entries(c.witnesses)){
    assert.equal(question.choices[i].witnesses[w],v.slice(0,5)+'?????');
    assert.equal(alter(7).choices[i].witnesses[w],v.slice(0,7)+'??'+v.slice(-1));
  }
  assert.equal(removeExperiment(s,'ruler'),s);
  const extra=addExperiment(s,-1);
  assert.equal(extra.routes.length,3);
  assert.ok(extra.choices.every(c=>Object.values(c.witnesses).every(x=>x.endsWith('?'))));
  await send({op:'audit',study:extra},400);
  const restored=removeExperiment(extra,extra.tasks.at(-1).id);
  assert.deepEqual(restored,s);
  await send({op:'audit',study:restored});
  const scrambled=revise(s,{...s,tasks:[...s.tasks].reverse()});
  assert.ok(scrambled.choices.every(c=>Object.values(c.witnesses).every(x=>/^\?+$/.test(x))));
  for(const v of [{routes:[null]},{tasks:{}},{choices:[{id:'fail',witnesses:[]}]},
                 {routes:[{...s.routes[0],order:s.routes[0].order.join('')}]},{background:null}]) {
    await send({op:'audit',study:{...s,...v}},400);
  }
});
