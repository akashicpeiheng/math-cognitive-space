import {deepEqual} from '../../core/formal/terms.mjs';
import {check,hash,compatibleContext} from '../research-term.mjs';
import {includeStatements,splitBranch,addSteps,stepIssues} from './personal.mjs';
import {compileDependencies,dependencyVersion,siteKey,pair,useId} from './compile.mjs';

export const below=(path,root)=>path===root || path.startsWith(root+'.');
const by=(items,field)=>new Map(items.map(v=>[v[field],v]));
const owner=(n,id)=>n.index.nodes.filter(r=>r.objectId===id);
export const originPath=(state,site)=>Object.hasOwn(state.paths,site.id)?state.paths[site.id]:site.path;
const parents={forall:['body'],exists:['body'],lambda:['body'],eq:['left','right'],imp:['left','right'],
  and:['left','right'],or:['left','right'],application:['function','argument']};
function sameHead(a,b) {
  return !!a&&!!b&&a.type===b.type&&a.kind===b.kind&&a.formula===b.formula&&
    a.bindings.length===b.bindings.length&&a.bindings.every((v,i)=>v.type===b.bindings[i].type&&v.kind===b.bindings[i].kind);
}

// An edit carries the explicit origin of surviving positions. Do not bind
// the old left occurrence to a new equal right occurrence by text search.
export function afterDrop(path,targets) {
  if(path===null)return null;
  for(const target of targets) {
    const at=target.path;
    const parent=at.slice(0,at.lastIndexOf('.'));
    if(path===parent||below(path,at))return null;
    if(below(path,parent)){
      const other=parent+(at.endsWith('.left')?'.right':'.left');
      return parent+path.slice(other.length);
    }
  }
  return path;
}

function nextPath(path,targets,action,old,now) {
  if(action==='drop')return afterDrop(path,targets);
  if(path===null)return null;
  for(const target of targets){
    const at=target.path;
    if(at===path||!below(path,at))continue;
    let cursor=path;
    do {
      cursor=cursor.slice(0,cursor.lastIndexOf('.'));
      if(!sameHead(old.get(cursor),now.get(cursor)))return null;
    }while(cursor!==at);
  }
  return now.has(path)?path:null;
}

function changedSites(change,action,old,now) {
  if(action==='drop')return change.positions;
  const result=[];
  function visit(path) {
    const a=old.get(path),b=now.get(path);
    if(!a)return;
    if(!sameHead(a,b)){result.push(a);return;}
    if(deepEqual(a.canonical,b.canonical))return;
    const parts=parents[a.kind];
    if(!parts){result.push(a);return;}
    const length=result.length;
    for(const part of parts)visit(path+'.'+part);
    if(length===result.length)result.push(a);
  }
  for(const p of change.positions)visit(p.path);
  return result.length?result:change.positions;
}

export const metricParts = [
  ['SmoothField','双线性型随基点光滑变化','metric.smooth'],
  ['Symmetric','对每一点的向量 u,v 有 g(u,v)=g(v,u)','metric.symmetric'],
  ['Bilinear','各点的 g 对每一个变量分别线性','metric.bilinear'],
  ['PositiveDefinite','各点的非零向量 v 满足 g(v,v)>0','metric.positive'],
];

// Join the optional laboratory model to the corresponding four clauses only
// at its original registration. Later edits preserve the four site identities
// (including removed ones), independently of the spelling of the new symbol.
function attachMetricModel(index,declarations,edges){
  if(index.model)return index;
  const id='local:metric:parts',metric='obj:tdg:metric',gradient='obj:tdg:gradient';
  const d=declarations.find(d=>d.ref.id===id);
  if(!d?.local||d.context.signature!=='signature:topology-dg/1'||
      d.source!==metricParts.map(([name])=>name).join(' ∧ ')||
      !index.pins[metric]||!index.pins[gradient])return index;
  const detail=edges.find(e=>e.from.id===id&&e.to.id===metric&&e.useKind==='detail'&&e.precision==='manual');
  if(!detail)return index;
  const aggregate=edges.find(e=>e.from.id===metric&&e.to.id===gradient&&e.useKind==='proof'&&
    e.definitionId===detail.positionId&&e.precision==='manual');
  const sites=new Map(index.positions.map(p=>[p.id,p]));
  if(!aggregate||sites.get(detail.definitionId)?.path!=='$'||sites.get(aggregate.positionId)?.path!=='$.right')return index;
  const mapping={},direct={};
  for(const [name,background,clause] of metricParts){
    const entry=index.nodes.find(r=>r.objectId===id&&r.origin==='expression'&&sites.get(r.positionId)?.source===name);
    if(!entry||!d.context.constants.some(c=>c.name===name&&c.type==='o'&&c.background===background))return index;
    mapping[clause]=entry.id;
    if(clause==='metric.smooth')continue;
    const use=edges.find(e=>e.definitionId===entry.positionId&&e.positionId===aggregate.positionId&&e.useKind==='proof');
    if(!use)return index;
    direct[use.id]={input:entry.id,clause};
  }
  const nodes=index.nodes.map(r=>Object.hasOwn(mapping,r.id)?{...r,inputs:[...r.inputs,mapping[r.id]]}:r);
  return {...index,nodes,model:{detail:detail.id,aggregate:aggregate.id,direct}};
}

// Use the innermost matching registration. When the edit is a parent, all
// of its children matter. A change to one conjunct must not select siblings.
export function atLocation(state,positions,declarations,id,p) {
  const rows=owner(state,id);
  if(!p)return rows.map(n=>n.id);
  const paths=state.current;
  const inside=[],enclosing=[],privateUses=[];
  const added=state.index.branchPositions;
  for(const row of rows){
    const path=paths[row.id]?.path;
    if(!path||state.index.families[row.id]&&p.path!=='$')continue;
    if(added?.some(s=>s.id===row.positionId)){
      if(below(path,p.path)||below(p.path,path))privateUses.push(row.id);
      continue;
    }
    if(below(path,p.path))inside.push(row.id);
    else if(below(p.path,path))enclosing.push([row.id,path.length]);
  }
  if(inside.length)return [...privateUses,...inside];
  if(!enclosing.length)return [...privateUses,...rows.filter(r=>!added?.some(p=>p.id===r.positionId)).map(n=>n.id)];
  const n=Math.max(...enclosing.map(a=>a[1]));
  return [...privateUses,...enclosing.filter(a=>a[1]===n).map(a=>a[0])];
}

function registrations(index,paths,positions) {
  const at=new Map(positions.map(p=>[siteKey(p.ref.id,p.path),p]));
  const originals=by([...index.positions,...index.branchPositions??[]],'id');
  return Object.fromEntries(index.nodes.map(n=>{
    const old=originals.get(n.positionId);
    const family=index.families[n.id]?.map(id=>originPath({paths},originals.get(id))).filter(Boolean);
    const path=family?.find(path=>deepEqual(at.get(siteKey(n.objectId,path))?.canonical,old.canonical))??
      family?.[0]??originPath({paths},old);
    const now=path&&at.get(siteKey(n.objectId,path));
    if(!now)return [n.id,{state:'removed'}];
    const preserved=old.type===now.type&&old.formula===now.formula&&deepEqual(old.canonical,now.canonical)&&
      old.bindings.length===now.bindings.length&&old.bindings.every((b,i)=>b.type===now.bindings[i].type&&b.kind===now.bindings[i].kind);
    return [n.id,{id:now.id,path,state:preserved?(path===n.path?'original':'moved'):'changed'}];
  }));
}

export function compileDependencyState(library,positions,declarations,proofs,edges,edit) {
  const prev=edit?.network.dependencies;
  const base=prev?.index??compileDependencies(library,positions,proofs,edges);
  let index=attachMetricModel(includeStatements(base,library,declarations,positions),declarations,edges);
  const paths={...prev?.paths},variants={...prev?.variants};
  const dirtyByOwner=new Map(Object.entries(prev?.dirtyByOwner??{}));
  const roots=new Set();
  // Carry only deletion addresses, never superseded free-form hypotheses.
  // null means this declaration also has an edit outside this small format.
  const cuts=new Map(Object.entries(prev?.cuts??{}));
  for(const change of edit?.changes??[]){
    const {before,after}=change;
    const id=before.ref.id;
    const dirty=new Set(dirtyByOwner.get(id));
    const original=index.positions.filter(p=>p.ref.id===id);
    const old=by(edit.network.positions.filter(p=>p.revision===before.revision),'path');
    const now=by(positions.filter(p=>p.revision===after.revision),'path');
    const detail=edit.request.detail;
    const sites=changedSites(change,edit.request.action,old,now);
    const undo=edit.request.action==='restore';
    const priorKeys=[...dirty];
    const hits=detail?[detail.id]:undo&&priorKeys.length?priorKeys:
      sites.flatMap(p=>atLocation(prev,edit.network.positions,edit.network.declarations,id,p));
    // One occurrence of a shared symbol can change inside one law. Only a
    // change to all remaining occurrences replaces the shared parameter.
    if(!detail&&!undo)for(const [key,family] of Object.entries(index.families)){
      const available=original.filter(p=>family.includes(p.id)).map(p=>originPath(prev,p)).filter(Boolean);
      if(available.length&&available.every(path=>sites.some(p=>below(path,p.path))))hits.push(key);
    }
    for(const hit of hits){roots.add(hit);dirty.add(hit);}
    const restored=original[0]?.revision===after.revision;
    if(restored)cuts.delete(id);
    else if(cuts.get(id)!==null){
      if(detail)cuts.set(id,cuts.get(id)??[]);
      else if(edit.request.dependencyVersion&&edit.request.action==='drop')
        cuts.set(id,[...cuts.get(id)??[],...change.positions.map(p=>p.path)]);
      else cuts.set(id,null);
    }
    if(detail?.action==='reset')dirty.delete(detail.id);
    if(restored||!dirty.size)dirtyByOwner.delete(id);
    else dirtyByOwner.set(id,[...dirty]);
    if(!original.length)continue;
    for(const site of original){
      const path=restored?site.path:nextPath(originPath(prev,site),change.positions,edit.request.action,old,now);
      if(path===site.path)delete paths[site.id];else paths[site.id]=path;
    }
    for(const site of index.branchPositions??[]){
      if(site.ref.id!==id)continue;
      const path=restored?null:nextPath(originPath(prev,site),change.positions,edit.request.action,old,now);
      if(path===site.path)delete paths[site.id];else paths[site.id]=path;
    }
    if(!detail)index=splitBranch(index,after,now,paths,restored);
    for(const node of owner(prev,id)){
      if(restored){delete variants[node.id];continue;}
      const path=prev.current[node.id]?.path;
      if(!detail&&path&&sites.some(p=>below(path,p.path)||below(p.path,path)))delete variants[node.id];
    }
    if(detail?.action==='reset')delete variants[detail.id];
    else if(detail&&!restored)variants[detail.id]={action:detail.action,value:detail.value};
  }
  const metricLink=!!index.model;
  const current=registrations(index,paths,positions);
  // Editing a subterm back to the original is also a restoration, even
  // while the declaration still contains an independent change elsewhere.
  // A shared-parameter record may show just one of its many occurrences.
  for(const [id,keys] of dirtyByOwner){
    const pending=keys.filter(key=>current[key]&&(index.families[key]||!['original','moved'].includes(current[key].state)));
    if(pending.length)dirtyByOwner.set(id,pending);
    else dirtyByOwner.delete(id);
  }
  for(const row of index.nodes)if(row.branch&&current[row.id]?.id){
    const group=dirtyByOwner.get(row.objectId)??[];
    if(!group.includes(row.id))dirtyByOwner.set(row.objectId,[...group,row.id]);
  }
  const dirty=new Set([...dirtyByOwner.values()].flat());
  return {index,current,paths,variants,metricLink,roots:[...roots].filter(id=>current[id]),dirty:[...dirty],
    dirtyByOwner:Object.fromEntries(dirtyByOwner),cuts:Object.fromEntries(cuts)};
}

// Clause text is a hypothesis about the meaning of a symbol. Create a typed,
// private symbol, never an assertion that the replacement is equivalent.
export function clauseRewrite(network,detail) {
  const state=network.dependencies;
  const node=state.index.nodes.find(n=>n.id===detail?.id);
  const site=node&&network.positions.find(p=>p.id===state.current[node.id]?.id);
  check(node&&node.kind==='condition'&&node.origin!=='expression'&&site?.type==='o'&&site.formula,
    'dependency-clause','该条件对应的位置已变化，请先核对当前表达式');
  let head=site;
  while(head?.kind==='application')
    head=network.positions.find(p=>p.revision===site.revision&&p.path===head.path+'.function');
  check(head?.kind==='constant'&&site.source.startsWith(head.source),'dependency-clause','请在表达式中直接改写这个条件');
  const args=site.source.slice(head.source.length);
  const reset=detail.action==='reset';
  check((reset?!!state.variants[node.id]:['replace','remove','add'].includes(detail.action))&&
    typeof detail.value==='string'&&detail.value.length<=600&&!/[\u0000\ud800-\udfff]/u.test(detail.value)&&
    (reset||detail.action==='remove'?!detail.value:detail.value.trim()),'dependency-clause','请输入本次修改的条件，限 600 字');
  const variants={...state.variants,[node.id]:{action:detail.action,value:detail.value}};
  const related=owner(state,node.objectId).filter(v=>v.kind==='condition'&&v.positionId===node.positionId);
  const before=state.index.positions.find(p=>p.id===node.positionId);
  const describe=(key,changes)=> {
    const v=changes[key];
    const label=related.find(a=>a.id===key).text;
    if(!v)return label;
    if(v.action==='remove')return '撤去「'+label+'」';
    return v.action==='add'?label+' 另加「'+v.value+'」':'将「'+label+'」改为「'+v.value+'」';
  };
  const make=changes=>{
    const background='研究变体 · '+before.source+' · '+related.map(x=>describe(x.id,changes)).join(' / ');
    return {name:'Variant_'+hash([before.id,background]).slice(7,27),type:head.type,background};
  };
  if(related.some(n=>state.variants[n.id])){
    const expected=make(state.variants);
    const d=network.declarations.find(d=>d.revision===site.revision);
    check(head.source===expected.name&&d?.context.constants.some(c=>c.name===expected.name&&c.type===head.type&&c.background===expected.background),
      'dependency-clause','已登记的变体与当前声明不符');
  }else check(['original','moved'].includes(state.current[node.id].state),'dependency-clause','请先核对当前分支的条件');
  if(reset)delete variants[node.id];
  const change={networkRevision:network.revision,dependencyVersion,scope:'single',
    positionId:site.id,detail:{id:node.id,action:detail.action,value:detail.value}};
  if(reset&&!related.some(n=>variants[n.id])){
    const originalName=before.source.split('(')[0];
    return {...change,action:'replace',replacement:originalName+args};
  }
  const constant=make(variants);
  return {...change,action:'replace',replacement:constant.name+args,constants:[constant]};
}

export function positionCopies(state,positions,declarations,edges) {
  const original=new Map(state.index.positions.map(p=>[siteKey(p.ref.id,p.path),p]));
  const now=new Map(positions.map(p=>[siteKey(p.ref.id,p.path),p]));
  const docs=new Map(declarations.map(d=>[d.ref.id,d]));
  const blocked=new Set(edges.filter(e=>e.useKind==='expression').map(e=>pair(e.from.id,e.to.id)));
  const copies=[];
  const known=new Set(edges.filter(e=>e.precision==='position').map(e=>pair(e.definitionId,e.positionId)));
  for(const {from,to,path} of [...state.index.copies,...state.index.inherited]){
    if(blocked.has(pair(from,to)))continue;
    const a=original.get(siteKey(from,'$')),b=original.get(siteKey(to,path));
    const source=now.get(siteKey(from,originPath(state,a))),target=now.get(siteKey(to,originPath(state,b)));
    if(!source||source.path!=='$'||!target||known.has(pair(source.id,target.id))||source.type!==target.type||source.formula!==target.formula||
      !deepEqual(source.canonical,target.canonical)||!compatibleContext(docs.get(from),docs.get(to),source.canonical))continue;
    copies.push({id:'occurrence:'+a.id+'>'+b.id,kind:'use',from:source.ref,to:target.ref,propagates:true,
      definitionId:source.id,positionId:target.id,precision:'position',dependency:true});
  }
  return copies;
}

export function dependencyLinks(state) {
  const {index,current}=state;
  const nodes=by(index.nodes,'id'),links=[];
  for(const n of index.nodes)for(const input of n.inputs){
    const from=nodes.get(input);
    if(from.objectId===n.objectId)continue;
    const a=current[input],b=current[n.id];
    const proof=index.groups.find(g=>g.from===from.objectId&&g.to===n.objectId);
    links.push({id:useId(input,n.id),kind:'use',from:index.pins[from.objectId].ref,to:index.pins[n.objectId].ref,
      propagates:true,precision:n.origin==='manual'||from.origin==='expression'?'manual':n.kind==='step'?'step':'condition',definitionId:a.id,positionId:b.id,
      note:n.text,dependency:true,sourceNode:input,targetNode:n.id,proofId:proof?.proofId});
  }
  return links;
}

// An unexpanded atom is accounted for only when the current position still
// carries the reviewed predicate or a branch variant with explicit clauses.
export function registerDependencies(library,positions,declarations,proofs,edges,gaps,edit,options){
  const compiled=compileDependencyState(library,positions,declarations,proofs,edges,edit);
  const state=addSteps(compiled,options.steps?.slice(edit?.network.options.steps?.length??0));
  const {index,current,variants}=state;
  const supported=new Set(index.covered.map(c=>pair(c.from,c.to)));
  const opaque=new Set();
  for(const n of index.nodes){
    const site=current[n.id];
    if(n.kind==='condition'&&n.origin!=='expression'&&(site.state==='original'||site.state==='moved'||variants[n.id]))opaque.add(site.id);
  }
  const uncovered=gaps.filter(g=>{
    if(['whole-reference','missing-position'].includes(g.code)&&supported.has(pair(g.targetId,g.objectId)))return false;
    return g.code!=='opaque-predicate'||!opaque.has(g.positionId);
  });
  uncovered.push(...index.issues,...stepIssues(state));
  for(const row of index.nodes)if(row.branch&&current[row.id]?.id){
    const uses=index.nodes.some(n=>n.registration&&n.inputs.includes(row.id));
    if(!uses)uncovered.push({objectId:row.objectId,positionId:current[row.id].id,code:'branch-clause',
      message:'分支新增位置 '+current[row.id].path+' 尚未登记专门用法。原声明的证明仍须核查。'});
  }
  edges.push(...positionCopies(state,positions,declarations,edges),...dependencyLinks(state));
  return {dependencies:state,gaps:uncovered};
}
