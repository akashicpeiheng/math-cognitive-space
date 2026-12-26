import { replyTemplate } from './proposals.ts';
import { zipSync,strToU8 } from 'fflate';
import { assetKey,type ResearchAsset,type ResearchSnapshot } from '../research/assets.ts';
import { createResearchPackage,readResearchPackage } from '../research/exchange.ts';
import type { Claim,Design,Intake,Preview,Sheet,Plan } from './types.ts';

export async function encodeBlob(file:Blob) {
  if (!file.size || file.size>80*1024*1024)throw Error('文件应在 80 MiB 以内 · Select a file up to 80 MiB');
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('文件读取失败 · Cannot read file'));
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(file);
  });
}
export function worksheetZip(files:Record<string,string>) {
  if(Object.keys(files).sort().join()!=='01.md,02.md,03.md'||Object.values(files).some(s=>typeof s!=='string'))
    throw Error('发放材料不完整 · Check handouts');
  const zip=zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,strToU8(v)])),{mtime:new Date(2000,0,1)});
  return new Blob([new Uint8Array(zip)],{type:'application/zip'});
}
export function candidateZip(p:Preview) {
  const files:Record<string,Uint8Array>={};
  for (const [path,data] of Object.entries(p.files)){
    if(!/^(?:(?:objects|relations|nodes)\/[a-z0-9-]+\/[a-z0-9-]+\.md|objects\/[a-z0-9-]+\/expr\/e[a-f0-9]{64}\.md|registry\.json|README\.md|evidence\.json|coverage\.json)$/.test(path))
      throw Error('未知的候选文件 · Unknown candidate file');
    files[path]=strToU8(data);
  }
  const zip=zipSync(files,{level:4,mtime:new Date(2000,0,1)});
  return new Blob([new Uint8Array(zip)],{type:'application/zip'});
}
export function selected(input:Intake, keys:string[]) {
  return input.items.filter(r=>keys.includes(r.id)).map(({id,text})=>({id,text}));
}
export async function requestPack(input:Intake,keys:string[]) {
  const parts=selected(input,keys);
  if(!parts.length || parts.length>60)throw Error('请选取 1 至 60 段 · Select 1 to 60 excerpts');
  const id=crypto.randomUUID();
  const q:ResearchAsset={id:'digest-'+id,version:'1',kind:'question',evidence:'NOT-CLAIMED',
    title:'整理所选数学材料', refs:[], source:input.source.edition,
    body:'请核对用词、量词和背景，用所附签名试写闭命题，写一篇独立阅读稿和不提前透露名称的发明练习。仅为草稿。在本机研究资产中打开「答复范本」，选择「按选段写答复」。也可把范本正文修订为同结构的 JSON。保留对原问题的引用，按本问题导出研究包。',
    data:{schema:'mcs-digest-request/2',source:input.source,environmentPin:input.environmentPin,
      catalog:input.catalog,signature:input.environment,segments:parts}};
  const form=replyTemplate(parts[0].id);
  const response:ResearchAsset={id:'response-'+id,version:'1',kind:'attempt',evidence:'NOT-CLAIMED',
    title:'答复范本',refs:[assetKey(q)],body:JSON.stringify(form,null,2)};
  const snapshot:ResearchSnapshot={schema:'mcs-research/1',projectId:'selection-'+id,revision:'1',
    title:'数学材料研读任务',questionId:assetKey(q),assets:[q,response]};
  return createResearchPackage(snapshot,{locale:'zh'});
}
// Exporters may reorder object keys. Compare structure as well as the advertised digest.
function canonical(x:unknown):unknown {
  if(Array.isArray(x))return x.map(canonical);
  if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,canonical(v)]));
  return x;
}
export type ReplyRecord=Pick<ResearchAsset,'id'|'version'|'title'|'body'>;
export interface ReplySet { replies:ReplyRecord[]; keys:string[] }
export async function readReply(file:Blob,input:Intake):Promise<ReplySet> {
  const snapshot=await readResearchPackage(file);
  const q=snapshot.assets.find(a=>assetKey(a)===snapshot.questionId && a.kind==='question');
  const data=q?.data as {schema?:string;source?:Intake['source'];environmentPin?:string;catalog?:string;signature?:unknown;
    segments?:{id:string;text:string}[]};
  if(!q || data?.schema!=='mcs-digest-request/2' || data.source?.pin!==input.source.pin ||
      JSON.stringify(canonical(data.source))!==JSON.stringify(canonical(input.source)) || input.catalog!==data.catalog ||
      JSON.stringify(canonical(data.signature))!==JSON.stringify(canonical(input.environment)) ||
      data.environmentPin!==input.environmentPin || !Array.isArray(data.segments) ||
      !data.segments.length || data.segments.length>60 || new Set(data.segments.map(s=>s.id)).size!==data.segments.length || data.segments.some(s=>!input.items.some(x=>x.id===s.id&&x.text===s.text)))
    throw Error('请核对研究包的资料、选段、基线与签名 · Mismatched sources or context');
  const candidates=snapshot.assets.filter(a=>a.kind==='attempt'&&a.refs.includes(assetKey(q)));
  // The native asset editor appends a new revision. Ignore only the exact
  // untouched response form shipped with this question, never a human draft.
  const keys=data.segments.map(s=>s.id);
  const template=JSON.stringify(replyTemplate(keys[0]),null,2);
  const replies=candidates.filter(a=>!(q.id.startsWith('digest-') && a.id==='response-'+q.id.slice(7) &&
    a.version==='1' && a.refs.length===1 && a.title==='答复范本' && a.body===template &&
    a.data===undefined && a.file===undefined));
  if(!replies.length)throw Error('没有收到已填写的关联答复，请保留原问题并修订答复范本。 · Edit the response and retain its question.');
  return {replies:replies.map(({id,version,title,body})=>({id,version,title,body})),keys};
}
export function intoResearch(sheet:Sheet,preview:Preview):ResearchAsset[] {
  const {plan}=sheet;
  const prefix='digest-'+preview.pin.slice(7,23);
  const src=plan.source.edition+' · '+plan.source.pin;
  const first:ResearchAsset={id:prefix+'-question',version:plan.version,kind:'question',title:plan.title,
    refs:[],body:plan.goals.join('\n'),source:src,evidence:'NOT-CLAIMED'};
  const claims=plan.claims.map((c):ResearchAsset=>({
    id:prefix+'-'+c.id+'-statement',version:plan.version,kind:'claim',title:c.title,
    source:src+' · '+c.items.join(', '),refs:[assetKey(first)],evidence:'NOT-CLAIMED',
    body:c.meaning+'\n\n'+c.expr,data:{schema:'mcs-studio-claim/2',candidate:preview.pin,
      expression:c.expr,environment:plan.environmentPin,items:c.items,reuse:c.reuse},
  }));
  const ref=(k:string)=>assetKey(claims[plan.claims.findIndex(c=>c.id===k)]);
  const relations=plan.relations.map((r):ResearchAsset=>({
    id:prefix+'-'+r.id+'-link',version:plan.version,kind:'attempt',title:r.title,
    source:src,refs:Array.from(new Set([ref(r.to),...r.from.map(ref)])),evidence:'NOT-CLAIMED',
    body:r.context+'\n\n'+r.why,data:{schema:'mcs-studio-relation/2',from:r.from.map(ref),to:ref(r.to),
      projection:preview.ready.connectives.results[r.id]},
  }));
  return [first,...claims,...relations,{id:prefix+'-reading',version:plan.version,kind:'note',
    title:plan.title+' · 研读稿',source:src,evidence:'NOT-CLAIMED',
    refs:claims.map(assetKey),body:plan.reading}];
}
export function designAsset(study:Design,version:string):ResearchAsset {
  return {id:'invention-'+version.slice(7,30),version:'1',title:study.challenge,
    kind:'attempt',refs:[],evidence:'NOT-CLAIMED',body:'教师研究件，含答案。仅在设计与审阅时打开。',
    data:study};
}
