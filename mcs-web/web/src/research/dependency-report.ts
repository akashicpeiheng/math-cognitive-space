import type {DependencyNode,ResearchImpact,ResearchNetwork,ResearchResult} from '../../../shared/research-network.mjs';
import {fingerprint} from '../../../shared/research-logic.mjs';
import {stable} from './study.ts';
import {autoVersion} from './projection.ts';
import {textPrefix,assetKey,type ResearchAsset} from './assets.ts';
import type {Lang} from './branch.ts';

export function traceRows(network:ResearchNetwork,impact:ResearchImpact) {
  const {index}=network.dependencies;
  const rows=new Map(index.nodes.map(n=>[n.id,n]));
  const hits=new Map(impact.trace?.affected.map(e=>[e.id,e]));
  const touched=[...hits.keys()].flatMap(id=>rows.get(id)??[]);
  const owners=[...new Set(touched.map(n=>n.objectId))];
  const steps=touched.filter(n=>n.kind==='step');
  const conclusions=touched.filter(n=>n.kind==='conclusion');
  const conditions=touched.filter(n=>n.kind==='condition');
  // Stop at the first proof step on each independent route. The remaining
  // hits are still available, even when another route reaches them later.
  const next=new Map<string,string[]>();
  for(const hit of hits.values())for(const id of hit.via){
    if(!next.has(id))next.set(id,[]);
    next.get(id)!.push(hit.id);
  }
  const boundary=new Set(impact.trace?.roots);
  for(const id of boundary)if(rows.get(id)?.kind!=='step')
    for(const child of next.get(id)??[])boundary.add(child);
  const first=steps.filter(r=>boundary.has(r.id));
  return {hits,rows,touched,owners,steps,conclusions,conditions,first};
}

/** Traverse inputs backwards. A shared object is not a shared hypothesis.
 * Report only conditions actually read by the selected conclusion's cone. */
export function inspectResult(n:ResearchNetwork,impact:ResearchImpact,id:string) {
  const {rows,hits,first}=traceRows(n,impact);
  const trace=impact.trace;
  const record=rows.get(id);
  if(!trace||!record)return;
  const sources=new Set(trace.roots.map(k=>rows.get(k)?.objectId));
  const inputs=new Set([id]),common=new Set<string>();
  for(const key of inputs){
    const node=rows.get(key);
    if(!node)continue;
    for(const arg of new Set([...node.inputs,...hits.get(key)?.via??[]])){
      const p=rows.get(arg);
      if(!p)continue;
      inputs.add(arg);
      if(sources.has(p.objectId)&&p.kind==='condition')common.add(arg);
    }
  }
  const related=trace.roots.filter(key=>inputs.has(key));
  const affected=hits.has(id);
  return {id,affected,related,inputs:[...inputs],common:[...common],via:hits.get(id)?.via??[],
    first:first.filter(r=>inputs.has(r.id)).map(r=>r.id)};
}

export function clauseText(n:ResearchNetwork,node:DependencyNode) {
  const change=n.dependencies.variants[node.id];
  const status=n.dependencies.current[node.id];
  if(status?.id&&(node.branch||node.origin==='expression'&&status.state==='changed')){
    const p=n.positions.find(p=>p.id===status.id);
    const bindings=p?[...p.bindings].reverse().map(b=>
      (b.kind==='forall'?'∀':b.kind==='exists'?'∃':'')+b.name+' ∶ '+b.type+'　').join(''):'';
    return (node.branch?status.path+' · ':'')+bindings+(p?.source??node.text);
  }
  if(!change)return status?.state==='removed'?'原位置已移除 · '+node.text:node.text;
  if(change.action==='remove')return '撤去「'+node.text+'」';
  return change.action==='add'?node.text+' 另加「'+change.value+'」':'将「'+node.text+'」改为「'+change.value+'」';
}

/** Export the selected cone and its joint inputs. No unrelated forms, drafts,
 * local paths, branch history or personal learning data belong in this asset. */
export function dependencyReport(n:ResearchNetwork,impact:ResearchImpact,lang:Lang,last?:ResearchResult,focus?:string) {
  const t=(zh:string,en:string)=>lang==='zh'?zh:en;
  const {index,current}=n.dependencies;
  const {hits,rows,owners,touched,conditions,steps,conclusions,first}=traceRows(n,impact);
  const starts=impact.trace?.roots??[];
  const target=focus?inspectResult(n,impact,focus):undefined;
  const mode=impact.trace?.mode??(last?'edit':'preview');
  const title=textPrefix(t(mode==='branch'?'分支累计影响':last?'定义改写的影响':'定义变动预演',
    mode==='branch'?'Branch changes':last?'Definition change':'What if')+
    ' · '+(target?index.pins[rows.get(target.id)!.objectId].title+' · '+rows.get(target.id)!.text:
      owners.slice(0,3).map(id=>index.pins[id].title).join('、')+(owners.length>3?'…':'')),200);
  const uses=index.relations.filter(r=>impact.trace?.relations.some(item=>item.id===r.id));
  const neighbours=index.nodes.filter(r=>owners.includes(r.objectId));
  // Include all transitive joint inputs. A reviewer outside MCS must not
  // need a second, unrelated export to resolve a nested argument.
  const required=new Set([...neighbours.map(n=>n.id),...uses.flatMap(r=>r.inputs),...target?.inputs??[]]);
  for(const id of required)for(const input of rows.get(id)?.inputs??[])required.add(input);
  const entries=index.nodes.filter(n=>required.has(n.id));
  const ids=new Set(entries.map(r=>r.objectId));
  const sources=[...ids].map(objectId=>{
    const d=n.declarations.find(x=>x.ref.id===objectId)!;
    const ids=new Set((d.originalSource+' '+d.source).match(/[A-Za-z][A-Za-z0-9_]*/g));
    const symbols=d.context.constants.filter(c=>ids.has(c.name));
    const body=n.library.objects.find(o=>o.id===objectId)?.body?.split(/\r?\n/);
    const lines=new Set(entries.filter(e=>e.objectId===objectId&&e.line>0).map(e=>e.line));
    const passages=body?[...lines].map(line=>({line,text:body[line-1]})):[];
    return {...index.pins[objectId],revision:d.revision,original:d.originalSource,expression:d.source,branchStatus:d.status,
      assumptions:d.assumptions,signature:d.context.signature,symbols,type:d.type,kind:d.kind,passages};
  });
  const sites=new Set(entries.map(e=>e.positionId));
  const currentSites=new Set(entries.map(e=>current[e.id]?.id));
  const edits=last?.changes.map(c=>({ref:c.before.ref,before:c.before.source,after:c.after.source,
    fromRevision:c.before.revision,toRevision:c.after.revision,paths:c.positions.map(p=>p.path)}));
  const data=stable({schema:'mcs-dependency-impact/1',network:n.revision,version:index.version,mode,
    evidence:'NOT-CLAIMED',edits,trace:impact.trace,target,sources,uses,first:first.map(r=>r.id),
    branchPositions:n.positions.filter(p=>currentSites.has(p.id)&&!sites.has(p.id))
      .map(({id,source,path,type,bindings,ref})=>({id,source,path,type,bindings,ref})),
    positions:[...index.positions,...index.branchPositions??[]].filter(p=>sites.has(p.id)).map(({id,source,path,type,bindings,ref})=>({id,source,path,type,bindings,ref})),
    nodes:entries.map(e=>({...e,location:current[e.id],variant:n.dependencies.variants[e.id]})),
    relationRows:index.groups.filter(g=>owners.includes(g.to)),
    reviewOnly:impact.edges.filter(e=>e.useKind||!e.sourceNode&&e.propagates).map(e=>({id:e.id,precision:e.precision,
      from:e.from,to:e.to,definitionId:e.definitionId,positionId:e.positionId,kind:e.useKind??e.kind,note:e.note})),
    paths:impact.paths,proofs:impact.proofs,gaps:impact.gaps,review:impact.review,retained:impact.retained});
  const line=(r:DependencyNode)=>{
    const via=hits.get(r.id)?.via??[];
    return '- '+r.id+' · '+clauseText(n,r)+(via.length?'  ←  '+via.join(' ∧ '):'');
  };
  const body=[
    t('沿登记的依赖追踪复核范围。未触及的步骤仍需原有假设，以下记录不认证改写后的命题。',
      'Review according to registered dependencies. Untouched steps rely on the original assumptions. No new theorem is certified.'),
    t('依赖版本','Dependency version')+' '+index.version,
    ...edits?.map(e=>e.ref.id+' · '+e.paths.join(', ')+'\n'+e.before+'\n→ '+e.after)??[],
    ...mode==='branch'?sources.filter(s=>s.original!==s.expression).map(s=>s.title+' · '+s.original+' → '+s.expression):[],
    t('起点','Start')+' · '+starts.join(', '),
    ...target?[t('核对结论','Check result')+' · '+target.id+' · '+rows.get(target.id)!.text,
      target.affected?t('登记路径触及此结论。','The registered paths reach this result.'):
        t('登记路径未触及此结论，仍需核查遗漏。','No registered path reaches this result. Check for missing inputs.'),
      ...target.common.map(k=>line(rows.get(k)!))]:[],
    ...(target?target.first.length:first.length)?[t('先复核这些步骤','Check these steps first'),
      ...(target?.first??first.map(r=>r.id)).map(id=>line(rows.get(id)!))]:[],
    t('条件','Conditions')+' '+conditions.length+' · '+t('步骤','Steps')+' '+steps.length+' · '+t('结论','Conclusions')+' '+conclusions.length,
    ...owners.flatMap(id=>['','## '+index.pins[id].title+' · '+id,...touched.filter(r=>r.objectId===id).map(line),
      ...neighbours.filter(r=>r.objectId===id&&!hits.has(r.id)&&['conclusion','step'].includes(r.kind))
        .map(r=>'- '+t('本次未触及','Untouched')+' · '+r.id+' · '+r.text)]),
    ...uses.length?['','## '+t('另需核查的关系','Related checks'),...uses.map(u=>'- '+u.id+' · '+u.text)]:[],
    ...impact.gaps.map(g=>'- '+g.objectId+' · '+g.message),
  ].join('\n');
  return autoVersion('impact-'+fingerprint([starts,edits?.map(e=>e.ref)??[]]).slice(0,20),{
    kind:'note',title,body,source:'MCS · '+index.version,refs:[],evidence:'NOT-CLAIMED',data,
  });
}


// The user chooses the destination explicitly. A new problem points to this
// report only, so exporting it cannot pull an unrelated active question in.
export function impactAssets(report:ResearchAsset,destination:string,lang:Lang):ResearchAsset[] {
  if(!destination)return [report];
  if(destination!=='new')return [autoVersion(report.id,{kind:'note',body:report.body,title:report.title,
    source:report.source,evidence:'NOT-CLAIMED',data:report.data,refs:[destination]})];
  const t=(zh:string,en:string)=>lang==='zh'?zh:en;
  const data=report.data as {trace:{roots:string[]};nodes:(DependencyNode&{variant?:{action:string;value:string}})[];target?:{id:string}};
  const roots=data.trace.roots.map(id=>{
    const n=data.nodes.find(r=>r.id===id);
    return n?.variant?[id,n.text,n.variant.action,n.variant.value].filter(Boolean).join(' · '):n?.text??id;
  });
  const q=autoVersion('question-'+report.id,{
    title:textPrefix(report.title+t(' · 哪些结论仍成立？',' · Which results survive?'),240),
    body:[...data.target?[t('优先核对','Check first')+' · '+data.target.id]:[],
      t('从以下位置起，逐步核对改动后的论证。','Check the argument from these starting points.'),
      ...roots,t('哪些步骤仍有依据？第一处需要补充的条件是什么？对受影响的结论，给出新证明、反例或尚待解决的具体缺口。',
        'Which steps are justified? Locate the first missing assumption. For each affected result give a new proof, a counterexample or a specific open gap.')].join('\n'),
    kind:'question',refs:[assetKey(report)],evidence:'NOT-CLAIMED',
  });
  return [report,q];
}
