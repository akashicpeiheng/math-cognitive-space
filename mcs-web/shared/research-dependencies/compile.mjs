import {hash,compatibleContext} from '../research-term.mjs';
import {deepEqual} from '../../core/formal/terms.mjs';
import {address,fullId,shortId} from './records.mjs';
import {records} from './catalog.mjs';
import {relationUses,occurrences} from './relations.mjs';
import {reviewed} from './sources.mjs';

// Do not give old branches new substitution rights merely because a newer
// dependency register is installed. Its digest is independent of M and of
// the existing networkVersion carried by previously exported research.
export const dependencyVersion=hash(['mcs-uses/1',reviewed,records,relationUses,occurrences]);

function isReviewed({structuralStatus,proofStatus,...record}) {
  // Includes the text of the proof, pins, complete signature, original
  // canonical terms and binding hashes. No trust in a supplied digest alone.
  return Object.hasOwn(reviewed,record.id) && hash(record)===reviewed[record.id];
}
const rollup = Object.fromEntries(Object.entries(records).map(([name,rows])=>
  [name,rows.filter(d=>d.kind==='condition'||d.kind==='conclusion').map(d=>name+'.'+d.key)]));
function resolve(owner,inputs) {
  return [...new Set(inputs.flatMap(name=>{
    if(name[0]==='.')return [owner+name];
    if(name.includes('.'))return [name];
    if(!Object.hasOwn(rollup,name))throw new Error('Unknown dependency '+name);
    return rollup[name];
  }))];
}
export const pair = (a,b)=>a+'\0'+b;
export const siteKey = (id,path)=>pair(id,path);
export const useId = (a,b)=>'dependency:'+a+'>'+b;
const chapter=o=>o.id.startsWith('obj:group:')?o.title:
  (o.body.match(/^## (精确内容[^\r\n]*)/m)?.[1]??o.title);
// Lines are relative to the public Markdown body, after the machine payload.
// Group records put the mathematical explanation before their evidence heading.
function passage(o,key){
  const group=o.id.startsWith('obj:group:');
  const jacobian={domain:11,partial:11,entry:13,approx:15,column:19,matrix:15,line:19,vector:17};
  const line=group?3:o.id==='obj:tdg:jacobian'?jacobian[key]:7;
  const text=o.body.split(/\r?\n/)[line-1];
  if(!text?.trim()||text.startsWith('#'))throw new Error('Invalid body position '+o.id+' '+key);
  return {line,sourceStatus:text.startsWith('REF：')?'REF':text.startsWith('DEF：')?'DEF':o.declarations[0].status};
}
const terms=(collection,owner)=>collection.filter(x=>x.objectId===owner);
export function checkAcyclic(rows){
  const found=new Set(),visiting=new Set(),byId=new Map(rows.map(x=>[x.id,x]));
  function visit(id){
    if(found.has(id))return;
    if(visiting.has(id))throw new Error('Circular dependency '+id);
    visiting.add(id);
    for(const p of byId.get(id).inputs)visit(p);
    visiting.delete(id);found.add(id);
  }
  for(const n of rows)visit(n.id);
}

export function compileDependencies(library,positions,proofs,edges=[]) {
  const sources=new Map(), bySite=new Map(positions.map(p=>[siteKey(p.ref.id,p.path),p]));
  const rows=[],issues=[],copies=[],covered=[],relations=[],groups=[];
  const valid=new Set(),pins={};
  function issue(code,objectId,message,extra={}){issues.push({objectId,code,message,...extra});}
  for(const o of library.objects){
    if(!Object.hasOwn(reviewed,o.id))continue;
    if(!isReviewed(o)){
      issue('dependency-version',o.id,'对象或原论证与依赖记录的版本不同，已停用这份对应。');
      continue;
    }
    const name=shortId(o.id);
    if(!Object.hasOwn(records,name))continue;
    const definitions=records[name];
    const nodes=[];
    let step=0;
    for(const d of definitions){
      const pos=bySite.get(siteKey(o.id,d.path));
      if(!pos){
        issue('dependency-position',o.id,'版本固定的表达式位置不存在 '+d.path);
        break;
      }
      const refs=resolve(name,d.inputs);
      const number=d.kind==='step'?++step:undefined;
      nodes.push({id:name+'.'+d.key,objectId:o.id,kind:d.kind,origin:d.origin,text:d.text,number,inputs:refs,...passage(o,d.key),
        positionId:pos.id,path:d.path});
    }
    if(nodes.length!==definitions.length)continue;
    const d=o.declarations[0];
    const root=bySite.get(siteKey(o.id,'$'));
    pins[o.id]={ref:root.ref,objectHash:o.formalHash,documentHash:o.documentHash,
      title:o.title,path:o.path,section:chapter(o),status:d.status,bindingHash:o.bindingHash};
    valid.add(o.id);
    sources.set(o.id,o);
    rows.push(...nodes);
  }
  const found=new Set(rows.map(row=>row.id));
  const declared=new Set(Object.entries(records).flatMap(([k,v])=>v.map(x=>k+'.'+x.key)));
  const nodes=rows.map(row=>{
    const missing=row.inputs.filter(x=>!found.has(x));
    for(const source of missing) {
      if(!declared.has(source))throw new Error('Unknown use '+source);
      issue('dependency-source',row.objectId,'输入的核对版本不可用 '+source,{targetId:fullId(source.split('.')[0]),positionId:row.positionId});
    }
    return missing.length ? {...row,inputs:row.inputs.filter(x=>found.has(x)),missing}:row;
  });
  checkAcyclic(nodes);
  const definitions=Object.fromEntries(nodes.map(n=>[n.id,n]));
  const pairs=new Set();
  for(const n of nodes) for(const input of n.inputs){
    const id=definitions[input].objectId;
    if(id!==n.objectId)pairs.add(pair(id,n.objectId));
  }
  for(const [id,o] of sources){
    for(const [i,ref] of o.references.entries()){
      if(!pairs.has(pair(ref.id,id)))continue;
      const origin=sources.get(ref.id);
      if(origin.version!==ref.version||ref.formalHash!==(ref.anchor==='$'?origin.formalHash:
         origin.declarations.find(d=>d.id===ref.anchor)?.formalHash))continue;
      covered.push({edgeId:'reference:'+id+':'+i,from:ref.id,to:id});
    }
  }
  for(const [name,targets] of Object.entries(occurrences)){
    const from=fullId(name),source=bySite.get(siteKey(from,'$'));
    if(!source||!valid.has(from))continue;
    for(const [other,codes] of Object.entries(targets)){
      const to=fullId(other);
      if(!valid.has(to))continue;
      for(const code of codes.split(' ')){
        const path=address(code),target=bySite.get(siteKey(to,path));
        const context=id=>({context:sources.get(id).normalizedContext,assumptions:sources.get(id).assumptions});
        if(!target||target.type!==source.type||source.formula!==target.formula||source.bindings.length||
          !compatibleContext(context(from),context(to),source.canonical)||!deepEqual(source.canonical,target.canonical)){
          issue('dependency-copy',to,'补充的定义使用与原式、背景或绑定不符 '+path,{targetId:from});
          continue;
        }
        copies.push({from,to,path});
      }
    }
  }
  for(const relation of library.relations){
    if(relation.layer!=='M'||!Object.hasOwn(reviewed,relation.id))continue;
    const {id,from,to,premises,kind,relationHash}=relation;
    const all=[from,to,...premises];
    if(!isReviewed(relation)||!all.every(x=>valid.has(x.id))){
      issue('dependency-relation',to.id,'关系或端点与记录版本不符，保留原始关系待查。',{relationId:id,targetId:from.id});
      continue;
    }
    if(kind==='deduction'){
      const proof=proofs.find(p=>p.relationIds?.includes(id));
      const used=terms(nodes,to.id).filter(n=>n.inputs.some(x=>definitions[x].objectId===from.id));
      if(!proof||!used.length||!premises.every(p=>pairs.has(pair(p.id,to.id)))){
        issue('dependency-premise',to.id,'联合推导缺少实际使用位置。',{relationId:id});continue;
      }
      groups.push({id,from:from.id,to:to.id,proofId:proof.id,uses:used.map(n=>n.id),relationHash});
    }else{
      const item=relationUses[id.slice('rel:tdg:'.length)];
      const inputs=item?resolve('',item[0].split(' ')):[];
      if(!inputs.every(x=>found.has(x))||!all.every(p=>inputs.some(x=>definitions[x].objectId===p.id))){
        issue('dependency-relation',to.id,'关系使用缺少端点或共同条件。',{relationId:id});continue;
      }
      relations.push({id,kind,inputs,from:from.id,to:to.id,relationHash,text:item[1],path:relation.path,context:relation.context,
        premises:premises.map(p=>p.id),status:relation.evidence.status});
    }
  }
  // These original formula witnesses may move when an unrelated sibling
  // is dropped. Never recover a lost identity by scanning the new statement.
  const sourceSites=new Map(positions.map(p=>[p.id,p]));
  const inherited=edges.filter(e=>e.precision==='position'&&e.kind==='use'&&!e.argumentId&&!e.useKind&&
    valid.has(e.from.id)&&valid.has(e.to.id)).map(e=>({from:e.from.id,to:e.to.id,path:sourceSites.get(e.positionId).path}));
  // Open is a shared parameter, not one of the four topology laws. The first
  // occurrence is a display address, not ownership by the empty-set axiom.
  const families={};
  if(definitions['topology.open']){
    const origin=sourceSites.get(definitions['topology.open'].positionId);
    families['topology.open']=positions.filter(p=>p.ref.id===origin.ref.id&&p.kind===origin.kind&&
      p.type===origin.type&&deepEqual(p.canonical,origin.canonical)).map(p=>p.id);
  }
  // Position snapshots are public, shared and immutable. One copy per library
  // suffices for every subsequent branch, including dropped subexpressions.
  return {version:dependencyVersion,nodes,pins,covered,copies,inherited,families,relations,groups,issues,
    positions:positions.filter(p=>valid.has(p.ref.id))};
}
