import {hash,check} from '../research-term.mjs';
import {reviewed} from './sources.mjs';

// Syntactic decomposition is only a set of addresses. In particular an
// implication in a signature does not supply a proof of its consequent.
function leafSites(d,sites,visit) {
  const walk=(path,role)=>{
    const p=sites.get(path);
    if(!p)return;
    if(p.kind==='and'||p.kind==='imp'){
      walk(path+'.left',p.kind==='imp'?'condition':role);
      walk(path+'.right',p.kind==='imp'?'conclusion':role);
    }else if(p.kind==='forall'||p.kind==='exists')walk(path+'.body',role);
    else visit(p,role);
  };
  walk('$',d.ref.anchor==='claim'?'conclusion':'condition');
}

function leafRecord(d,p,role,id) {
  const text=[...p.bindings].reverse().map(b=>(b.kind==='exists'?'∃':b.kind==='forall'?'∀':'')+b.name+' ∶ '+b.type+'　').join('')+p.source;
  return {id,objectId:d.ref.id,kind:role,origin:'expression',text,
    inputs:[],positionId:p.id,path:p.path,line:0,sourceStatus:d.status};
}

export function includeStatements(index,library,declarations,positions) {
  const items=declarations.filter(d=>!Object.hasOwn(index.pins,d.ref.id)&&!Object.hasOwn(reviewed,d.ref.id));
  if(!items.length)return index;
  const next={...index,pins:{...index.pins},nodes:[...index.nodes],positions:[...index.positions]};
  for(const d of items) {
    const owner=d.ref.id;
    // Multi-declaration sources are still handled by exact ObjectRefs in the
    // expression editor. Do not conflate a pair of anchors under one identity.
    if(items.some(a=>a!==d&&a.ref.id===owner))continue;
    const original=library.objects.find(o=>o.id===owner);
    const list=positions.filter(p=>p.revision===d.revision);
    const byPath=new Map(list.map(p=>[p.path,p]));
    const tag='statement-'+hash(d.ref).slice(7,31);
    const rows=[];
    leafSites(d,byPath,(p,role)=>rows.push(leafRecord(d,p,role,tag+p.path)));
    if(!rows.length)continue;
    const pin={ref:d.ref,objectHash:d.objectHash,documentHash:original?.documentHash??d.revision,
      title:d.title,path:original?.path??'本地声明',section:d.ref.anchor,status:d.status,
      bindingHash:original?.bindingHash??hash(d.context.bound??[]),syntaxOnly:true};
    Object.defineProperty(next.pins,owner,{value:pin,enumerable:true});
    next.nodes.push(...rows);
    next.positions.push(...list);
  }
  return next;
}

// New conjuncts are addresses in a private branch. They can support new
// manual steps but never acquire the original argument by syntactic similarity.
export function splitBranch(index,d,now,paths,restored) {
  const id=d.ref.id,prior=index.branchPositions??[];
  const pathOf=p=>Object.hasOwn(paths,p.id)?paths[p.id]:p.path;
  const here=new Set(index.positions.filter(p=>p.ref.id===id).map(pathOf));
  if(!here.size||d.kind!=='formula')return index;
  const added=[],rows=[];
  const old=prior.filter(p=>p.ref.id===id);
  for(const p of old)here.add(pathOf(p));
  if(!restored)leafSites(d,now,(p,role)=>{
    if(here.has(p.path))return;
    const key='branch-'+hash(p.id).slice(7,31);
    // A manual step with a retained pin can become usable again if its
    // exact registration version returns.
    if(old.some(a=>a.id===p.id))delete paths[p.id];
    else{
      added.push(p);
      rows.push({...leafRecord(d,p,role,key),branch:true});
    }
  });
  if(!old.length&&!added.length)return index;
  const pinned=new Set(index.nodes.flatMap(n=>n.registration?[n.registration.target.id,...n.registration.inputs.map(p=>p.id)]:[]));
  const removed=new Set(index.nodes.filter(n=>n.branch&&n.objectId===id&&paths[n.positionId]===null&&!pinned.has(n.id)));
  const forgotten=new Set([...removed].map(n=>n.positionId));
  for(const k of forgotten)delete paths[k];
  return {...index,nodes:[...index.nodes.filter(r=>!removed.has(r)),...rows],
    branchPositions:[...prior.filter(p=>!forgotten.has(p.id)),...added]};
}

export function personalStepId(step) {
  return 'manual-'+hash(step).slice(7,39);
}

// Append a review obligation. A manual step is neither a proof certificate
// nor a permission to substitute any of its inputs into another statement.
export function addSteps(state,steps) {
  if(!steps?.length)return state;
  const index={...state.index,nodes:[...state.index.nodes]};
  const current={...state.current};
  const dictionary=new Map(index.nodes.map(r=>[r.id,r]));
  const locate=pin=>{
    const node=dictionary.get(pin?.id);
    check(node&&current[node.id]?.id&&pin.positionId===current[node.id].id,
      'dependency-position','步骤中的一个位置已改变，请重新核对');
    return node;
  };
  for(const record of steps) {
    check(record&&typeof record.text==='string'&&record.text.trim()&&record.text.length<=3000&&
      Array.isArray(record.inputs)&&record.inputs.length&&record.inputs.length<=128,
      'dependency-step','请写明推理和实际用到的条件');
    const id=personalStepId(record);
    check(!dictionary.has(id),'duplicate','这个步骤已登记');
    const target=locate(record.target);
    const inputs=record.inputs.map(p=>locate(p).id);
    check(new Set(inputs).size===inputs.length,'duplicate','这一步的输入重复');
    const queue=new Set(inputs);
    for(const k of queue){
      check(k!==target.id,'dependency-cycle','这一步会使结论依赖自身，请重新选择输入');
      for(const input of dictionary.get(k).inputs)queue.add(input);
    }
    const number=index.nodes.filter(n=>n.objectId===target.objectId&&n.kind==='step').length+1;
    const step={id,number,objectId:target.objectId,origin:'manual',kind:'step',text:record.text.trim(),line:0,
      sourceStatus:'NOT-CLAIMED',inputs,positionId:target.positionId,path:target.path,registration:record};
    const updated={...target,inputs:[...target.inputs,id]};
    index.nodes[index.nodes.indexOf(target)]=updated;
    index.nodes.push(step);
    dictionary.set(id,step);
    dictionary.set(updated.id,updated);
    current[id]=current[target.id];
  }
  return {...state,index,current};
}

export function stepIssues(state) {
  return state.index.nodes.flatMap(n=>{
    const row=n.registration;
    if(!row)return [];
    const missing=[row.target,...row.inputs].filter(p=>p.positionId!==state.current[p.id]?.id);
    return missing.length?[{code:'dependency-step-changed',objectId:n.objectId,relationId:n.id,
      message:'私人步骤的登记版本发生变化，需重查 '+missing.map(p=>p.id).join('、')}]:[];
  });
}

