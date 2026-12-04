import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readContentSources } from '../../../mcs-web/core/content-library.mjs';
import { compileContentLibrary, parseContentDocument, formatContentDocument, objectReference, constructionCount } from '../../../mcs-web/shared/content-documents.mjs';
import { inferTerm } from '../../../mcs-web/core/formal/terms.mjs';
import { parseType, typeToString } from '../../../mcs-web/core/formal/language.mjs';

const ROOT=dirname(fileURLToPath(import.meta.url));
const req=createRequire(new URL('../../../mcs-web/package.json',import.meta.url));
const {fromMarkdown}=req('mdast-util-from-markdown');
const {math}=req('micromark-extension-math');
const {mathFromMarkdown}=req('mdast-util-math');
const katex=req('katex');
const hash=x=>'sha256:'+createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const save=(name,data)=>writeFileSync(resolve(ROOT,name),JSON.stringify(data,null,2)+'\n','utf8');
const seal=process.argv.includes('--seal');
const report=process.argv.includes('--write-report');
let sources=readContentSources(ROOT);
if(seal){
 const draft=compileContentLibrary(sources,{checkPins:false});
 const pin=v=>{
  if(Array.isArray(v))return v.map(pin);
  if(!v||typeof v!=='object')return v;
  if(Object.hasOwn(v,'formalHash')&&Object.hasOwn(v,'anchor')){
   const n=draft.nodes.find(n=>n.id===v.id);
   return n?{id:n.id,version:n.version,anchor:'$',formalHash:n.nodeHash}:objectReference(draft,v.id,v.anchor);
  }
  return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,pin(x)]));
 };
 for(const s of sources){const d=parseContentDocument(s.markdown,s.path);writeFileSync(resolve(ROOT,s.path),formatContentDocument(pin(d.data),d.body),'utf8');}
 sources=readContentSources(ROOT);
}
const library=compileContentLibrary(sources);
const documents=sources.map(s=>parseContentDocument(s.markdown,s.path));
const environment=JSON.parse(readFileSync(resolve(ROOT,'environment.json'),'utf8'));
const sourceItems=JSON.parse(readFileSync(resolve(ROOT,'source-items.json'),'utf8'));
let mathCount=0;
for(const doc of documents){
 assert.equal(doc.body.match(/^# (.+)$/m)?.[1],doc.data.title,`${doc.path}: title`);
 if(doc.kind==='object'){
  const {bound,...baseContext}=doc.data.context;
  assert.deepEqual(baseContext,environment.context,`${doc.path}: environment drift`);
  assert.deepEqual(doc.data.definitions,doc.data.scale==='unit'?[]:environment.definitions,`${doc.path}: definition drift`);
 }
 if(doc.kind==='node'){
  for(const id of ['identity','context','formal','evidence'])assert.ok(doc.body.includes(`<!-- mcs-section:${id} -->`),`${doc.path}: ${id}`);
 }
 const ast=fromMarkdown(doc.body,{extensions:[math()],mdastExtensions:[mathFromMarkdown()]});
 const walk=n=>{if(n.type==='math'||n.type==='inlineMath'){katex.renderToString(n.value,{displayMode:n.type==='math',throwOnError:true,strict:'error'});mathCount++;}for(const c of n.children??[])walk(c);};
 walk(ast);
}

// The active library is read only; this candidate never writes it.
const active=compileContentLibrary(readContentSources());
const activeBaseline={schema:'hlp-active-baseline/1',objectVersion:active.objectVersion,learningVersion:active.learningVersion,objects:active.objects.map(o=>({id:o.id,version:o.version,formalHash:o.formalHash})),nodes:active.nodes.map(n=>({id:n.id,version:n.version,nodeHash:n.nodeHash})),reuseDecision:'No exact formal reuse: existing objects have different signatures/backgrounds and targets. Existing prose on inner products/ordered fields is discovery material, not an identity match.'};
if(existsSync(resolve(ROOT,'baseline.json'))){
 const baseline=JSON.parse(readFileSync(resolve(ROOT,'baseline.json'),'utf8'));
 assert.equal(active.objectVersion,baseline.objectVersion,'Active M changed since baseline; inspect before refreshing');
 assert.equal(active.learningVersion,baseline.learningVersion,'Active L changed since baseline; inspect before refreshing');
}

// Preserve every occurrence and its inherited binder stack. Contextual terms
// are admitted as mcs-object/2 and never passed off as closed v1 declarations.
const envHash=hash(environment), records=new Map(), occurrences=[], roots=[];
function visit(t,gamma,binders,origin,path,sig){
 const ty=typeToString(inferTerm(t,sig,gamma));
 const key=hash({environment:envHash,assumptions:origin.assumptions??[],gamma,term:t,type:ty});
 const children=[];
 if(t[0]==='app'){
  children.push({position:'function',ref:visit(t[1],gamma,binders,origin,path+'.function',sig)});
  children.push({position:'argument',ref:visit(t[2],gamma,binders,origin,path+'.argument',sig)});
 } else if(t[0]==='lam'){
  children.push({position:'body',ref:visit(t[2],[t[1],...gamma],[{path,type:t[1]},...binders],origin,path+'.body',sig)});
 }
 const payload=t[0]==='app'?[]:t[0]==='lam'?[t[1]]:t.slice(1);
 if(!records.has(key))records.set(key,{id:key,environment:envHash,assumptions:origin.assumptions??[],gamma,type:ty,constructor:t[0],payload,children,canonical:t,constructionCount:constructionCount(t),admission:'awaiting-library-check'});
 occurrences.push({root:origin.id,anchor:origin.anchor,path,binders,ref:key,source:origin.source});
 return key;
}
for(const o of library.objects.filter(o=>!o.id.startsWith('obj:hlp1:expr:'))){
 const sig={bases:o.normalizedContext.bases,constants:Object.fromEntries(o.normalizedContext.constants.map(c=>[c.name,parseType(c.type)]))};
 for(const d of o.declarations){
  const short=o.id.replace('obj:hlp1:','');
  const origin={id:o.id,anchor:d.id,source:sourceItems.find(s=>s.id===short)?.sourceLocation??o.path,assumptions:o.assumptions};
  const ref=visit(d.canonical,[],[],origin,'$',sig);
  roots.push({...origin,ref,formalHash:d.formalHash,path:o.path});
 }
}
function reconstruct(id,seen=new Set()){
 assert.ok(!seen.has(id),'cyclic construction');
 const r=records.get(id);assert.ok(r,'missing child');
 const next=new Set([...seen,id]);
 if(r.constructor==='app'){
  assert.deepEqual(r.children.map(c=>c.position),['function','argument']);
  return ['app',...r.children.map(c=>reconstruct(c.ref,next))];
 }
 if(r.constructor==='lam'){
  assert.deepEqual(r.children.map(c=>c.position),['body']);
  return ['lam',r.payload[0],reconstruct(r.children[0].ref,next)];
 }
 assert.equal(r.children.length,0);
 return [r.constructor,...r.payload];
}
for(const r of records.values())assert.deepEqual(reconstruct(r.id),r.canonical,`reconstruction ${r.id}`);
for(const r of roots){const d=library.objects.find(o=>o.id===r.id).declarations.find(d=>d.id===r.anchor);assert.deepEqual(reconstruct(r.ref),d.canonical);}

// Failure witnesses: swapping application arguments and losing a binder cannot
// be treated as harmless normalization. The real kernel rejects the latter.
const sig={bases:environment.context.bases,constants:Object.fromEntries(environment.context.constants.map(c=>[c.name,parseType(c.type)]))};
const bound=[...records.values()].find(r=>r.constructor==='b');
assert.ok(bound);assert.throws(()=>inferTerm(bound.canonical,sig,[]),/dangling bound variable/);
const app=[...records.values()].find(r=>r.constructor==='app'&&JSON.stringify(r.canonical[1])!==JSON.stringify(r.canonical[2]));
assert.ok(app);assert.notDeepEqual(['app',app.canonical[2],app.canonical[1]],app.canonical);
// Confirm the admission boundary instead of merely assuming the parser lacks it.
const sample=documents.find(d=>d.kind==='object'&&d.data.scale==='atom');
const bad=structuredClone(sample.data);bad.context.bound=[{type:'R'}];
assert.throws(()=>compileContentLibrary([{path:'negative-context.md',markdown:formatContentDocument(bad,sample.body)}]),/未定义/);

const manifestFile=resolve(ROOT,'coverage.json');
let coverageStats=null;
let coverageComplete=false;
if(existsSync(manifestFile)){
 const coverage=JSON.parse(readFileSync(manifestFile,'utf8'));
 const ids=new Set();
 for(const c of coverage.items){
  assert.ok(!ids.has(c.id));ids.add(c.id);
  assert.ok(c.section&&c.printPages.length&&c.destination&&c.status);
  for(const p of c.files??[])assert.ok(existsSync(resolve(ROOT,p)),`${c.id}: missing ${p}`);
  for(const id of c.objects??[])assert.ok(library.objects.some(o=>o.id===id),`${c.id}: missing ${id}`);
 }
 for(const s of coverage.supplements){assert.ok(existsSync(resolve(ROOT,s.file)));assert.ok(s.objects.length);for(const id of s.objects)assert.ok(library.objects.some(o=>o.id===id),`${s.id}: missing ${id}`);}
 coverageComplete=coverage.status==='complete'&&coverage.items.every(c=>['formalized','reading-covered','background-reference'].includes(c.status))&&coverage.supplements.every(s=>s.status==='formalized-or-exact-background');
 coverageStats={items:coverage.items.length,sections:[...new Set(coverage.items.map(c=>c.section))],statuses:coverage.items.reduce((a,c)=>(a[c.status]=(a[c.status]??0)+1,a),{})};
 assert.equal(coverageStats.sections.length,8);
}
let admitted=0;
for(const r of records.values()){
 const object=library.objects.find(o=>o.id==='obj:hlp1:expr:'+r.id.slice(7));
 if(object){
  assert.deepEqual(object.normalizedContext.bound,r.gamma.map(typeToString));
  assert.deepEqual(object.declarations[0].canonical,r.canonical);
  assert.deepEqual(object.assumptions,r.assumptions);
  assert.ok(object.construction);
  assert.deepEqual(object.construction.inputs.map(i=>({position:i.position,id:i.ref.id,anchor:i.ref.anchor})),r.children.map(c=>({position:c.position,id:'obj:hlp1:expr:'+c.ref.slice(7),anchor:'expression'})));
  r.admission=objectReference(library,object.id,'expression');admitted++;
 }
}
const summary={schema:'hlp-candidate-validation/1',date:'2026-11-03',structuralChecks:'passed',mcsCompletion:coverageComplete&&admitted===records.size?'complete-in-declared-scope':'in-progress',objects:library.objects.length,nodes:library.nodes.length,relations:library.relations.length,scales:library.objects.reduce((a,o)=>(a[o.scale]=(a[o.scale]??0)+1,a),{}),objectVersion:library.objectVersion,learningVersion:library.learningVersion,mathExpressionsRendered:mathCount,roots:roots.length,contextualRecords:records.size,admittedContextualRecords:admitted,occurrences:occurrences.length,recordsWithInheritedContext:[...records.values()].filter(r=>r.gamma.length).length,reconstruction:'exact de Bruijn syntax equality; no beta/eta reduction',coverage:coverageStats,activeLibraryUnchanged:true,sourceCorrespondence:'Checked by Codex against chapter images/text with conditions, quantifiers, types and scope recorded in coverage.json; independent human review pending separately.',proofs:'Paper arguments and references only; no new Lean or ND certificates; independent human correspondence pending.',boundaryChecks:['missing binder rejected by existing type checker','context.bound rejected by v1 (supported explicitly by v2)','argument reversal changes reconstructed syntax']};
if(report){
 if(!existsSync(resolve(ROOT,'baseline.json')))save('baseline.json',activeBaseline);
 save('construction-registry.json',{schema:'hlp-contextual-registry/2',environment:envHash,status:admitted===records.size?'admitted-mcs-object-2':'in-progress',roots,records:[...records.values()],occurrences});
 save('validation.json',summary);
}
console.log(JSON.stringify(summary,null,2));
