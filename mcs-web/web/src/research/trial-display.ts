import type {Seed,Trial,Work} from '../../../shared/research-run.mjs';
import {interpretTable} from '../../../shared/research-logic.mjs';
import {GROUP} from './branch.ts';
import type {Run} from './study.ts';

type Text=(zh:string,en:string)=>string;
const tableFamilies:Record<string,[string,string]>={
  diagonal:['对角表','Diagonal table'],zero:['零乘法','Zero multiplication'],reverse:['倒序行标','Reverse row labels'],
  left:['左投影','Left projection'],right:['右投影','Right projection'],cyclic:['模加法','Modular addition'],
  truncated:['截断乘法','Truncated multiplication'],meet:['不同元素的积为零','Meet with zero for distinct elements'],
  'shifted-cyclic':['平移模加法','Shifted modular addition'],split:['仅右上角为 1','Only the top-right cell is 1'],
  sparse:['仅右下角为 1','Only the bottom-right cell is 1'],
};

/** Preserve the recorded transformation and path in the expandable details. */
export function trialLabel(w:Work,t:Text) {
  const key=w.label.split(' · ').at(-1)!;
  if(w.step==='logic'){
    if(key==='converse')return t('考察逆命题','Test the converse');
    const [op,where]=key.split(' ');
    if(op==='omit'&&where)return t('去掉外加假设','Omit hypothesis')+' '+where;
    const actions:Record<string,[string,string]>={forall:['改成全称量词','Quantify universally'],exists:['改成存在量词','Quantify existentially'],
      drop:['删去此处条件','Remove this condition']};
    if(where?.startsWith('$')&&Object.hasOwn(actions,op)){
      const last=where.split('.').at(-1);
      const site=last==='$'?t('最外层','Root'):last==='left'?t('左侧','Left'):last==='right'?t('右侧','Right'):t('量词内部','Quantifier body');
      return site+' · '+t(...actions[op]);
    }
  }
  if(w.step==='algebra'){
    const at=key.match(/^edit-(\d+)-(\d+)-(\d+)$/);
    if(at)return t('改表项','Change entry')+' · '+at[1]+' ⋆ '+at[2]+' = '+at[3];
    const variant=key.match(/^([a-z-]+)-(\d+)$/);
    if(variant&&variant[1]==='quotient')return t('取商后继续','Continue after quotient')+' × '+variant[2];
    if(variant&&Object.hasOwn(tableFamilies,variant[1]))return t(...tableFamilies[variant[1]])+' · n = '+variant[2];
  }
  return w.label;
}

/** Label only binders from the exact declaration. Anonymous or changed
 * targets keep the quantified order instead of guessing from the title. */
export function explainModel(run:Run,trial:Trial) {
  const {pin}=run,{model,seed}=trial,p=seed.problem;
  if(!pin||!p||seed.kind!=='formal'||model?.status!=='countermodel'||pin.source!==p.goal)return;
  const bindings=[];
  let path='$';
  for(const step of model.trace??[]){
    if(step.rule==='forall'){
      path+='.body';
      const b=pin.positions.find(pos=>pos.path===path)?.bindings[0];
      if(b?.name&&b.type===step.type)bindings.push(b.name+' = '+JSON.stringify(step.value));
    }else if(step.rule==='imp'||step.rule==='right')path+='.right';
    else if(step.rule==='left')path+='.left';
    else break;
  }
  // Use the independent finite evaluator before offering the same example
  // as an operation. Extra assumptions must never be dropped on transfer.
  if(pin.ref.id!==GROUP||p.hypotheses?.length||run.form.algebra.requireUnit)return {bindings};
  const lookup=(name:string)=>model.assignment?.find(a=>a.name===name)?.value;
  const table=lookup('mul') as number[][]|undefined,unit=lookup('e')??0;
  if(!table||typeof unit!=='number'||interpretTable(p,table,unit)?.value!==false)return {bindings};
  const input:Seed={kind:'algebra',algebra:{goal:'injective',table,unit,requireAssociative:false,requireUnit:false},problem:p};
  return {bindings,input};
}
