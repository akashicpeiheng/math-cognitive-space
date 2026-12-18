import {
  buildResearchNetwork, extendResearchNetwork, addDomainRangeStudy, addMetricDetails,
  analyzeRightUnit, rewriteResearch, clauseRewrite, auditResearchImpact,
  type ResearchNetwork, type ResearchOptions, type ResearchLibrary, type ResearchDeclaration,
  type ResearchRewrite, type ResearchResult, type ResearchImpact, type ResearchPosition, type ClauseChange,
} from '../../../shared/research-network.mjs';
import type { AlgebraInput, GeometryInput, Seed, Problem } from '../../../shared/research-run.mjs';
import { fingerprint } from '../../../shared/research-logic.mjs';

export type BranchChange = {type:'rewrite'; request:ResearchRewrite} | {type:'extend'; options:ResearchOptions} |
  {type:'metric'|'domainRange'};
export type Library = ResearchLibrary & {objectVersion:string};
export type Lang = 'zh'|'en';
export type Form = {
  objectId:string;
  anchor:string;
  engine:Seed['kind'];
  algebra:AlgebraInput;
  geometry:GeometryInput;
  formal:{goal:string; premises:string; modelOrder?:0|1|2|3};
  /** References explicitly selected for this continuation, never proof status. */
  origin?:{key:string;related:string[]};
  changes:BranchChange[];
};
export interface Branch {
  network:ResearchNetwork;
  previous?:ResearchNetwork;
  last?:ResearchResult;
  impact?:ResearchImpact;
}
export const GROUP = 'obj:group:injective';
export const METRIC = 'obj:tdg:metric';
export const GRADIENT = 'obj:tdg:gradient';
export const PARTS = 'local:metric:parts';
export const isMetric = (id:string) => [METRIC, GRADIENT, PARTS].includes(id);
export const declFor = (n:ResearchNetwork, id:string, anchor='') =>
  n.declarations.find(d=>d.ref.id===id && (!anchor || d.ref.anchor===anchor));
export const rootOf = (n:ResearchNetwork,d:ResearchDeclaration) => n.positions.find(p=>p.revision===d.revision && p.path==='$');
export const sameDeclaration = (a:ResearchDeclaration,b:ResearchDeclaration) =>
  a.ref.id===b.ref.id && a.ref.anchor===b.ref.anchor && a.ref.version===b.ref.version;
export function emptyForm(id=GROUP):Form {
  return {objectId:id, anchor:'', changes:[],
    engine:id===GROUP?'algebra':isMetric(id)?'geometry':'formal',
    algebra:{table:[[0,0],[1,1]],unit:0,requireUnit:true,requireAssociative:false,goal:'injective'},
    geometry:{matrix:[['1','0'],['0','1']],df:['0','1'],condition:'positive'},
    formal:{goal:'',premises:''}};
}

export function applyChange(network:ResearchNetwork, change:BranchChange):Branch {
  let next:ResearchNetwork;
  if (change.type==='rewrite') {
    // Earlier saved changes used a smaller set of witnessed occurrences.
    const last=rewriteResearch(network,change.request,!change.request.dependencyVersion);
    if (!last.ok) throw new Error(last.issues.map(i=>i.message).join(' · '));
    return {network:last.network,previous:network,last,impact:last.impact};
  }
  if (change.type==='metric') next=addMetricDetails(network);
  else if (change.type==='domainRange') next=addDomainRangeStudy(network);
  else if (change.type==='extend') next=extendResearchNetwork(network,change.options);
  else throw new Error('未知分支操作 · Unknown branch operation');
  const additions=next.declarations.filter(d=>!network.declarations.some(before=>sameDeclaration(before,d)));
  return {network:next,previous:network,impact:auditResearchImpact(next,additions.map(d=>d.ref))};
}

const initial = new WeakMap<Library,ResearchNetwork>();
const cached = new WeakMap<BranchChange,{before:ResearchNetwork;branch:Branch}>();
export function materialize(library:Library,changes:BranchChange[]):Branch {
  let base=initial.get(library);
  if (!base) {
    base=buildResearchNetwork(library);
    initial.set(library,base);
  }
  let branch:Branch={network:base};
  for(const change of changes) {
    const before:ResearchNetwork=branch.network;
    const found=cached.get(change);
    branch=found?.before===before?found.branch:applyChange(before,change);
    cached.set(change,{before,branch});
  }
  return branch;
}

export function chooseObject(form:Form,network:ResearchNetwork,id:string,anchor=''):Form {
  const d=declFor(network,id,anchor);
  const algebra={...form.algebra};
  if (id===GROUP) {
    const a=analyzeRightUnit(network);
    if(a.matched) algebra.requireUnit=a.hasPremise;
  }
  const condition=isMetric(id)?metricCondition(network):undefined;
  const engine=id===GROUP?'algebra':isMetric(id)&&condition?'geometry':'formal';
  const geometry=condition?{...form.geometry,condition}:form.geometry;
  return {...form,origin:id===form.objectId?form.origin:undefined,objectId:id,anchor:d?.ref.anchor??'',algebra,geometry,engine,formal:{goal:'',premises:''}};
}

export function unitChange(n:ResearchNetwork,required:boolean):BranchChange | null {
  const unit=analyzeRightUnit(n);
  if (!unit.matched || !unit.claim) throw new Error('原命题已发生其他变化，请逐处改写 · Inspect the changed formula first');
  if (required===unit.hasPremise) return null;
  const p=required ? rootOf(n,unit.claim) : unit.premise;
  if(!p) throw new Error('待核对前提位置 · Unknown premise position');
  return {type:'rewrite',request:{dependencyVersion:n.dependencies.index.version,scope:'single',positionId:p.id,action:required?'restore':'drop'}};
}

/** Only one authenticated clause removal has an exact built-in matrix
 * interpretation. Never infer that interpretation from free-form prose. */
export function relaxedMetric(n:ResearchNetwork) {
  const {index,variants,dirtyByOwner}=n.dependencies;
  const metric=declFor(n,METRIC),gradient=declFor(n,GRADIENT),details=declFor(n,PARTS);
  const id='metric.positive';
  return !!(metric&&gradient&&index.pins[METRIC]&&!index.pins[METRIC].syntaxOnly&&index.pins[GRADIENT]&&
    gradient.source===gradient.originalSource&&(!details||details.source===details.originalSource)&&
    variants[id]?.action==='remove'&&dirtyByOwner[METRIC]?.length===1&&dirtyByOwner[METRIC][0]===id);
}

/** Only a conjunction with the registered meanings can drive the matrix
 * solver. In particular a disjunction with the same symbols is different. */
export function metricCondition(n:ResearchNetwork):GeometryInput['condition']|undefined {
  const metric=declFor(n,METRIC),gradient=declFor(n,GRADIENT);
  if(relaxedMetric(n))return 'symmetric';
  if(!metric||!gradient||[metric,gradient].some(d=>d.source!==d.originalSource)) return;
  const details=declFor(n,PARTS);
  if(!details||details.source===details.originalSource) return 'positive';
  const normalized=details.source.replace(/[()\s]/g,'');
  if(normalized==='SmoothField∧Symmetric∧Bilinear') return 'symmetric';
  if(normalized==='SmoothField∧Symmetric∧Bilinear∧Nondegenerate' &&
    details.context.constants.some(c=>c.name==='Nondegenerate'&&c.type==='o'&&c.background==='B(w, ·) = 0 ⇒ w = 0'))return 'nondegenerate';
}

/** Do not silently interpret a researcher's custom geometry as our fixed model. */
export function metricChanges(n:ResearchNetwork, condition:GeometryInput['condition']):BranchChange[] {
  const ops:BranchChange[]=[];
  const append=(change:BranchChange)=>{
    n=applyChange(n,change).network;
    ops.push(change);
  };
  if(relaxedMetric(n)){
    if(condition==='symmetric')return ops;
    append({type:'rewrite',request:clauseRewrite(n,{id:'metric.positive',action:'reset',value:''})});
    if(condition==='positive')return ops;
  }
  if(!declFor(n,PARTS)) append({type:'metric'});
  const details=()=>declFor(n,PARTS)!;
  const root=()=>rootOf(n,details())!;
  const current=metricCondition(n);
  if(!current) throw new Error('当前分支含自定义条件，请在定义编辑器中核对 · Review the custom conditions in the editor');
  if(current===condition)return ops;
  if(details().source!==details().originalSource) {
    append({type:'rewrite',request:{scope:'single',positionId:root().id,action:'restore'}});
  }
  if(condition!=='positive') {
    const p=n.positions.find(p=>p.revision===details().revision && p.source==='PositiveDefinite');
    if(!p) throw new Error('缺少正定性使用位置 · Positive definiteness not located');
    const request:ResearchRewrite=condition==='symmetric'
      ? {scope:'single',positionId:p.id,action:'drop'}
      : {scope:'single',positionId:p.id,action:'replace',replacement:'Nondegenerate',
        constants:[{name:'Nondegenerate',type:'o',background:'B(w, ·) = 0 ⇒ w = 0'}]};
    append({type:'rewrite',request});
  }
  return ops;
}

export function declarationProblem(d:ResearchDeclaration,extra?:Form['formal']):Problem {
  const lines=extra?.premises.split('\n').filter(f=>f.trim())??[];
  const hypotheses=[...d.assumptions,...lines].map((formula,i)=>({id:'H'+(i+1),formula:formula.trim()}));
  return {goal:extra?.goal.trim() || (d.kind==='formula'?d.source:''),context:d.context,
    environment:fingerprint([d.ref,d.objectHash,d.revision,d.assumptions]),hypotheses};
}
export function seedOf(form:Form,n:ResearchNetwork):Seed {
  const d=declFor(n,form.objectId,form.anchor);
  if(form.engine==='geometry') {
    if(!isMetric(form.objectId)||form.geometry.condition!==metricCondition(n)) throw new Error('输入条件与当前度量定义不符。请核对定义或使用形式推导。 · Review the changed metric or use formal reasoning.');
    return {kind:'geometry',geometry:form.geometry};
  }
  if(form.engine==='algebra') {
    const a=analyzeRightUnit(n);
    const bind=d?.kind==='formula' && d.ref.id===GROUP && form.algebra.goal==='injective' &&
      (!a.matched || form.algebra.requireUnit===a.hasPremise);
    return {kind:'algebra',algebra:form.algebra,...(bind?{problem:declarationProblem(d!)}:{})};
  }
  if(!d) throw new Error('此对象尚无表达式，请补充声明或选择其他对象 · Add a declaration or choose another object');
  const problem=declarationProblem(d,form.formal);
  if(!problem.goal.trim()) throw new Error('请给出可检验的命题 · Enter a proposition');
  const order=form.formal.modelOrder??2;
  return {kind:'formal',problem,...(order?{modelOrder:order}:{})};
}

export interface InputPin {
  ref:ResearchDeclaration['ref']; revision:string; title:string; objectHash:string;
  source:string; originalSource:string; context:ResearchDeclaration['context']; assumptions:string[];
  addition?:NonNullable<ResearchOptions['additions']>[number];
  metricEdit?:{version:string;ref:ResearchDeclaration['ref'];revision:string};
  edits?:{version:string;cuts:string[];conditions:(ClauseChange&{id:string})[];roots:string[]};
  type:string; kind:'term'|'formula';
  positions:Pick<ResearchPosition,'path'|'source'|'bindings'|'type'>[];
}
// Rebuild a deletion from its original address, not from a final formula
// which may look identical after deleting either of two equal children.
export function definitionEdits(n:ResearchNetwork,d:ResearchDeclaration):InputPin['edits'] {
  const {index,current,cuts,variants,dirtyByOwner}=n.dependencies;
  const id=d.ref.id;
  const paths=cuts[id];
  if(!Array.isArray(paths)||!Object.hasOwn(index.pins,id))return;
  const symbols=d.context.constants.map(c=>c.name);
  const head=(id:string)=>n.positions.find(p=>p.id===current[id]?.id)?.source.split('(')[0]??'';
  const conditions=index.nodes.filter(r=>r.objectId===id&&variants[r.id]&&current[r.id].id)
    .map(r=>({id:r.id,...variants[r.id]})).sort((a,b)=>symbols.indexOf(head(a.id))-symbols.indexOf(head(b.id)));
  if(!paths.length&&!conditions.length)return;
  return {version:index.version,cuts:paths,conditions,roots:[...dirtyByOwner[id]??[]].sort()};
}

export function pinInput(form:Form,branch:Branch):InputPin | undefined {
  const {network:n}=branch;
  const d=declFor(n,form.objectId,form.anchor);
  if(!d) return;
  const {ref,revision,title,objectHash,source,originalSource,context,assumptions,type,kind}=d;
  const positions=n.positions.filter(p=>p.revision===revision && (p.canDrop || p.path==='$' || p.bindings.length))
    .map(({path,source,bindings,type})=>({path,source,bindings,type}));
  const addition=d.local?n.options.additions?.find(a=>a.id===ref.id):undefined;
  const edits=form.engine==='geometry'?undefined:definitionEdits(n,d);
  const metric=form.engine==='geometry'&&isMetric(ref.id)&&relaxedMetric(n)?declFor(n,METRIC):undefined;
  const metricEdit=metric?{version:n.dependencies.index.version,ref:metric.ref,revision:metric.revision}:undefined;
  return {ref,revision,title,objectHash,source,originalSource,context,assumptions,type,kind,positions,
    ...(addition?{addition}:{}),...(metricEdit?{metricEdit}:{}),...(edits?{edits}:{})};
}

/** Capture only the mathematical neighbourhood used by this submission.
 * Do not serialize a whole notebook's edit history into a shared question. */
export function pinContext(form:Form,branch:Branch) {
  const n=branch.network;
  const ids=new Set([form.objectId]);
  if(form.engine==='geometry') [METRIC,GRADIENT,PARTS].forEach(id=>ids.add(id));
  if(form.objectId===GROUP) ids.add('obj:group:right-unit');
  // Derived instance edges did not exist in earlier /1 archives. Preserve
  // their exact input pins for untouched definitions. An edited definition
  // must travel with the specialized sites that justify its new meaning.
  const inputs=n.edges.filter(edge=>{
    if(edge.dependency)return false;
    if(!edge.argumentId)return true;
    const source=declFor(n,edge.from.id,edge.from.anchor);
    return source?.source!==source?.originalSource;
  });
  for(const edge of inputs) {
    if(edge.to.id===form.objectId && ['use','reference','construction'].includes(edge.kind) &&
       (!form.anchor||!edge.to.anchor||edge.to.anchor===form.anchor)) ids.add(edge.from.id);
  }
  const related=n.declarations.filter(d=>d.ref.id!==form.objectId&&ids.has(d.ref.id))
    .map(d=>pinInput({...form,objectId:d.ref.id,anchor:d.ref.anchor},branch)!);
  const edges=inputs.filter(e=>ids.has(e.from.id)&&ids.has(e.to.id)&&
    ['use','reference','construction','deduction'].includes(e.kind));
  const steps=form.objectId===GROUP?analyzeRightUnit(n).steps:[];
  return {related,edges,steps};
}
