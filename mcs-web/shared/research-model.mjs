/**
 * Small full set-theoretic interpretations of a closed MCS sequent.
 * Only explicit hypotheses constrain constants. Symbol descriptions, labels,
 * existing theorems and the intended applications are not extra axioms.
 *
 * A value is a rank in its finite type. For an arrow A → B, digit i in
 * base |B| is f(i), starting at the least significant digit. Hence equality
 * at a function type is extensional, and quantification ranges over every
 * function, including when a function itself occurs as an argument.
 */
import {typeToString} from '../core/formal/language.mjs';
import {signature,parseAt} from './research-term.mjs';
import {digest} from '../core/formal/portable-codec.mjs';

const MAX_ASSIGNMENTS=4096, MAX_EVALUATIONS=240000, MAX_WIDTH=64, MAX_SIZE=2**46;
const limit=Symbol('limit');
const check=(ok,reason)=>{if(!ok)throw new Error(reason);};

function interpretations(problem,order) {
  const {context,hypotheses=[],goal}=problem;
  check(context?.bound?.length===0||!context?.bound,'open');
  check(hypotheses.length<=48&&context.constants.length<=128&&context.bases.length<=64,'input');
  const sig=signature(context);
  const symbols=new Map(),bases=new Set();
  let fuel=MAX_EVALUATIONS,displayBudget=2048;
  const debit=()=>{if(--fuel<0)throw limit;};
  function cardinal(type) {
    if(type==='o')return 2;
    if(typeof type==='string'){bases.add(type);return order;}
    const m=width(type[1]),n=cardinal(type[2]);
    let size=1;
    for(let i=0;i<m;i++){size*=n;check(size<=MAX_SIZE,'size');}
    return size;
  }
  function width(type){
    const n=cardinal(type);
    check(n<=MAX_WIDTH,'width');
    return n;
  }
  function value(type,rank){
    if(--displayBudget<0)throw limit;
    debit();
    if(typeof type==='string')return rank;
    const base=cardinal(type[2]);
    return Array.from({length:width(type[1])},()=>{
      const x=rank%base;
      rank=Math.floor(rank/base);
      return value(type[2],x);
    });
  }
  // Compile the canonical, binding-aware tree. Unsupported logical operators
  // stop the entire experiment, even if a short circuit would hide them.
  function compile(t) {
    const [op,a,b]=t;
    const expr=(type,read)=>({type,run:(env,trace)=>{debit();return read(env,trace);}});
    const truth=read=>expr('o',read);
    if(op==='c'){
      const type=sig.constants[a];
      if(!symbols.has(a))symbols.set(a,{name:a,type,size:cardinal(type),rank:0});
      const cell=symbols.get(a);
      return expr(type,()=>cell.rank);
    }
    if(op==='b'){cardinal(b);return expr(b,env=>env[a]);}
    if(op==='logic'&&(a==='true'||a==='false'))return truth(()=>Number(a==='true'));
    if(op==='lam'){
      const body=compile(b),m=width(a),base=cardinal(body.type),type=['->',a,body.type];
      cardinal(type);
      return expr(type,env=>{
        let rank=0;
        for(let i=m-1;i>=0;i--)rank=rank*base+body.run([i,...env]);
        return rank;
      });
    }
    check(op==='app','operator');
    if(a[0]==='logic'&&(a[1]==='all'||a[1]==='ex')){
      check(b[0]==='lam','quantifier');
      const universal=a[1]==='all',body=compile(b[2]),m=width(b[1]);
      return truth((env,trace)=>{
        for(let i=0;i<m;i++) {
          if(body.run([i,...env])!==Number(universal)){
            if(trace&&universal){
              trace.push({rule:'forall',type:typeToString(b[1]),value:value(b[1],i)});
              body.run([i,...env],trace);
            }
            return Number(!universal);
          }
        }
        if(trace&&!universal)trace.push({rule:'exists',type:typeToString(b[1]),count:m});
        return Number(universal);
      });
    }
    if(a[0]==='app'&&a[1][0]==='logic'){
      const rule=a[1][1],left=compile(a[2]),right=compile(b);
      if(rule==='eq')return truth((env,trace)=>{
        const u=left.run(env),v=right.run(env);
        if(trace&&u!==v)trace.push({rule,type:typeToString(left.type),left:value(left.type,u),right:value(right.type,v)});
        return Number(u===v);
      });
      if(rule==='imp')return truth((env,trace)=>{
        if(!left.run(env))return 1;
        if(trace)trace.push({rule:'imp'});
        return right.run(env,trace);
      });
      if(rule==='and')return truth((env,trace)=>{
        const yes=left.run(env);
        if(trace)trace.push({rule:yes?'right':'left'});
        return yes?right.run(env,trace):trace?left.run(env,trace):0;
      });
      throw new Error('operator');
    }
    const fn=compile(a),arg=compile(b),base=cardinal(fn.type[2]);
    const powers=[1];
    // Only exact integer products are used in rank coding.
    const size=width(arg.type);
    for(let i=1;i<size;i++)powers.push(powers[i-1]*base);
    return expr(fn.type[2],env=>Math.floor(fn.run(env)/powers[arg.run(env)])%base);
  }
  function parse(source){
    check(typeof source==='string'&&source.length<=8000,'input');
    return compile(parseAt(source,context,{formula:true,type:'o'}));
  }
  const ids=new Set();
  const premises=hypotheses.map(h=>{
    check(typeof h.id==='string'&&h.id&&!ids.has(h.id),'premise');
    ids.add(h.id);
    return parse(h.formula);
  });
  const target=parse(goal);
  const cells=[...symbols.values()];
  const total=cells.reduce((n,s)=>n*s.size,1);
  const info={bases:[...bases].sort(),total:Number.isSafeInteger(total)?total:null};
  let examined=0,admissible=0;
  function result(status,extra={}){
    return {status,...info,examined,admissible,...extra};
  }
  try {
    for(let at=0;at<Math.min(total,MAX_ASSIGNMENTS);at++){
      // For a truncated search alternate between opposite ends of the
      // assignment space so later symbols are not all fixed to zero.
      const reverse=total>MAX_ASSIGNMENTS&&at%2===1;
      let k=total>MAX_ASSIGNMENTS?Math.floor(at/2):at;
      for(const cell of cells){
        const i=k%cell.size;
        cell.rank=reverse?cell.size-1-i:i;
        k=Math.floor(k/cell.size);
      }
      if(!premises.every(p=>p.run([])===1)){examined++;continue;}
      const holds=target.run([]);
      if(!holds){
        const trace=[];
        const assignment=cells.map(c=>({name:c.name,type:typeToString(c.type),value:value(c.type,c.rank)}));
        check(target.run([],trace)===0,'trace');
        examined++;admissible++;
        return result('countermodel',{assignment,trace,premises:[...ids]});
      }
      examined++;admissible++;
    }
    return result(examined<total?'budget':admissible?'complete':'empty');
  }catch(e){
    if(e!==limit)throw e;
    return result('budget');
  }
}

export function finiteInterpretations(problem,order=2) {
  check([1,2,3].includes(order),'order');
  const base={schema:'mcs-interpretation/1',problemDigest:digest(problem),order};
  try {return {...base,...interpretations(problem,order)};}
  catch(error){
    const reason=['size','width','open','input','operator','quantifier','premise'].includes(error.message)?error.message:'syntax';
    return {...base,status:'unsupported',reason,examined:0,admissible:0};
  }
}

export function verifyInterpretation(problem,result) {
  try{
    return result?.schema==='mcs-interpretation/1'&&result.status==='countermodel'&&
      digest(finiteInterpretations(problem,result.order))===digest(result);
  }catch{return false;}
}

export function interpretationFinding(m,t) {
  const counter=m.status==='countermodel';
  const titles={
    countermodel:t('找到使形式结论为假的解释','An interpretation falsifies the formal goal'),
    complete:t('这个规模内未见反解释','No countermodel at this size'),
    empty:t('此规模内没有解释满足全部前提','No interpretation satisfies all premises at this size'),
    budget:t('达到枚举上限，仍未决','Enumeration limit reached, inconclusive'),
    unsupported:t('此表达式超出有限解释范围','Outside the supported finite fragment'),
  };
  const witness=[];
  if(m.bases?.length)witness.push(m.bases.map(b=>'|'+b+'| = '+m.order).join(' · '));
  witness.push(t('已查','Examined')+' '+m.examined+(m.total?' / '+m.total:'')+' · '+t('满足外加前提','Meet separate hypotheses')+' '+m.admissible);
  if(counter){
    witness.push(...m.assignment.map(a=>a.name+' ∶ '+a.type+' = '+JSON.stringify(a.value)));
    if(m.premises.length)witness.push(m.premises.join(' ∧ ')+' = 1');
    witness.push(t('目标值为 0','Goal evaluates to 0'));
    const text=x=>JSON.stringify(x);
    let depth=0;
    for(const step of m.trace){
      if(step.rule==='forall')witness.push('∀ #'+(++depth)+' ∶ '+step.type+' ↦ '+text(step.value));
      if(step.rule==='exists')witness.push('∃ ∶ '+step.type+' · '+t('全部失败','all failed')+' × '+step.count);
      if(step.rule==='imp')witness.push('1 ⇒ 0');
      if(step.rule==='left')witness.push(t('合取左侧为假','Left conjunct false'));
      if(step.rule==='right')witness.push(t('合取右侧为假','Right conjunct false'));
      if(step.rule==='eq')witness.push(text(step.left)+' ≠ '+text(step.right)+' ∶ '+step.type);
    }
  }
  if(m.reason)witness.push(['size','width'].includes(m.reason)?t('函数空间过大，可以减小规模。','Function space too large. Try a smaller order.'):
    t('请核对完整签名、封闭变量和表达式。','Check the signature, variable bindings and formula.'));
  const detail=t('只施加明写的前提。背景名称和符号说明没有作为公理，原数学结构中能否实现仍待核对。真值 0、1 表示假、真。函数表从 0 开始按参数顺序嵌套。',
    'Only the written premises constrain symbols. The interpretation may not realize their intended meaning. Truth values are 0 and 1. Nested tables follow argument order, starting at 0.');
  return {key:'finite-interpretation',kind:counter||m.status==='complete'||m.status==='empty'?'finite':'gap',
    title:titles[m.status],detail,witness};
}
