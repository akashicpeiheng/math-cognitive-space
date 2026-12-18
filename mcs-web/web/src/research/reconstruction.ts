import {fingerprint} from '../../../shared/research-logic.mjs';
import {clauseRewrite} from '../../../shared/research-network.mjs';
import {type Seed} from '../../../shared/research-run.mjs';
import {type BranchChange,type Form,type Branch,type InputPin,declFor,applyChange,rootOf,isMetric,METRIC,relaxedMetric,definitionEdits} from './branch.ts';
import {type ResearchSnapshot,assetKey,type ResearchAsset} from './assets.ts';
import {reapplyInput} from './study.ts';

function inputPin(a:ResearchAsset,snapshot:ResearchSnapshot) {
  const index=new Map(snapshot.assets.map(item=>[assetKey(item),item]));
  const question=a.kind==='question'?a:a.refs.map(r=>index.get(r)).find(item=>item?.kind==='question');
  const background=question?.refs.map(r=>index.get(r)).find(item=>item?.kind==='assumption');
  const data=background?.data as {schema:string;declaration?:string}|undefined;
  if(data?.schema!=='mcs-background/1'||!data.declaration||!background?.refs.includes(data.declaration)) return;
  const object=index.get(data.declaration);
  if(object?.kind==='object')return object.data as InputPin;
}

// Imported general arguments are separate from finite checks. Offer only
// arguments submitted against this same question, never another question's
// attachments, claims, selected prose or retired versions.
export function relatedArguments(key:string,items:ResearchAsset[]) {
  const source=items.find(item=>assetKey(item)===key);
  if(!source)return [];
  const questions=new Set(source.kind==='question'?[key]:items
    .filter(a=>a.kind==='question'&&source.refs.includes(assetKey(a))).map(assetKey));
  return items.filter(a=>a.kind==='proof' && a.evidence==='NOT-CLAIMED' && !a.file &&
    a.source?.includes('[mcs:') && !a.data && a.refs.some(k=>questions.has(k)) &&
    !items.some(b=>b.kind==='question' && !questions.has(assetKey(b)) && a.refs.includes(assetKey(b))));
}

/** Rebuild a pinned expression by parsing it again in its original version.
 * No foreign proof labels, queues or opaque precompiled term trees are used. */
export function reconstructInput(a:ResearchAsset,snapshot:ResearchSnapshot,form:Form,seed:Seed,branch:Branch) {
  const pin=inputPin(a,snapshot);
  let n=branch.network;
  const changes=[...form.changes];
  const append=(change:BranchChange)=>{
    n=applyChange(n,change).network;
    changes.push(change);
  };
  const mismatch=()=>new Error('原声明与当前版本不符，无法按原样复算。请比较背景、版本与绑定位置。 · The source declaration does not match. Check version, context and bindings.');
  if(pin?.metricEdit&&seed.kind==='geometry'){
    const original=declFor(n,METRIC),expected=pin.metricEdit;
    if(!original||seed.geometry.condition!=='symmetric'||expected.version!==n.dependencies.index.version||
      fingerprint(original.ref)!==fingerprint(expected.ref))throw mismatch();
    if(!relaxedMetric(n)){
      if(original.source!==original.originalSource)throw mismatch();
      append({type:'rewrite',request:clauseRewrite(n,{id:'metric.positive',action:'remove',value:''})});
    }
    if(!relaxedMetric(n)||declFor(n,METRIC)?.revision!==expected.revision)throw mismatch();
  }
  if(pin&&seed.problem) {
    const selected=()=>declFor(n,pin.ref.id,pin.ref.anchor);
    if(!selected()&&pin.addition?.id===pin.ref.id) append({type:'extend',options:{additions:[pin.addition]}});
    const d=selected();
    if(!d||d.objectHash!==pin.objectHash||fingerprint(d.ref)!==fingerprint(pin.ref))throw mismatch();
    const rewrite=(restore:boolean)=>{
      const current=selected()!,root=rootOf(n,current);
      if(!root)throw mismatch();
      const constants=pin.context.constants.filter(c=>!current.context.constants.some(k=>k.name===c.name));
      append({type:'rewrite',request:{positionId:root.id,scope:'single',
        ...(restore?{action:'restore'}:{action:'replace',replacement:pin.source,constants,retainSpelling:true})}});
    };
    const edits=pin.edits;
    const matches=()=>selected()?.revision===pin.revision&&selected()?.source===pin.source&&
      (!edits||fingerprint([definitionEdits(n,selected()!)])===fingerprint([edits]));
    if(!matches()&&(d.originalSource!==d.source||fingerprint(d.context)!==fingerprint(d.originalContext)))rewrite(true);
    if(!matches()&&edits){
      // Recreate a minimal set of still-active edits only. Package input
      // cannot supply an executable operation, a network scope or a target.
      const {index}=n.dependencies;
      const count=index.positions.filter(p=>p.ref.id===d.ref.id).length;
      const conditions=index.nodes.filter(x=>x.objectId===d.ref.id&&x.kind==='condition');
      if(edits.version!==index.version||!Array.isArray(edits.cuts)||edits.cuts.length>count||
        !Array.isArray(edits.conditions)||edits.conditions.length>conditions.length)throw mismatch();
      for(const path of edits.cuts){
        const p=n.positions.find(p=>p.revision===selected()!.revision&&p.path===path);
        if(!p?.canDrop)throw mismatch();
        append({type:'rewrite',request:{positionId:p.id,dependencyVersion:index.version,scope:'single',action:'drop'}});
      }
      const seen=new Set<string>();
      for(const c of edits.conditions){
        if(!c||seen.has(c.id)||!conditions.some(r=>r.id===c.id)||c.action==='reset')throw mismatch();
        seen.add(c.id);
        append({type:'rewrite',request:clauseRewrite(n,{id:c.id,action:c.action,value:c.value})});
      }
    }
    if(!matches()&&!edits)rewrite(false);
    if(!matches())throw mismatch();
  }
  const key=assetKey(a);
  const related=relatedArguments(key,snapshot.assets).map(assetKey);
  const result:Form={...reapplyInput({...form,changes},seed,n),origin:{key,related}};
  if(seed.kind==='geometry'&&pin&&isMetric(pin.ref.id)) {
    for(const change of result.changes.slice(changes.length))n=applyChange(n,change).network;
    const d=declFor(n,pin.ref.id,pin.ref.anchor);
    if(!d||d.revision!==pin.revision)throw mismatch();
    return {...result,objectId:pin.ref.id,anchor:pin.ref.anchor};
  }
  return result;
}
