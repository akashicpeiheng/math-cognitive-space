import { useState } from 'react';
import { useWords } from '../research/controls';
import type { Suggestion } from './proposals';

type Exercise=Suggestion['invention'];
const replace=<T,>(rows:T[],i:number,row:T)=>rows.map((x,k)=>k===i?row:x);
const omit=<T,>(rows:T[],i:number)=>rows.filter((_,k)=>k!==i);

function Lines({label,items,update}:{label:string;items:string[];update:(v:string[])=>void}){
  const t=useWords();
  return <div className="ms-lines">
    <div className="ms-bar"><strong>{label}</strong>
      <button type="button" className="ms-link" onClick={()=>update([...items,''])}>
        {t('添加一项','Add item')}</button></div>
    {items.map((v,i)=><div key={i} className="ms-line-row">
      <textarea aria-label={label+' '+(i+1)} rows={2} value={v} onChange={e=>update(replace(items,i,e.target.value))}/>
      <button type="button" className="ms-link" aria-label={t('移除','Remove')+' '+label+' '+(i+1)}
        onClick={()=>update(omit(items,i))}>{t('移除','Remove')}</button>
    </div>)}
  </div>;
}

interface Props {
  initial:Suggestion; busy:boolean; error:string; reply?:boolean;
  excerpts:{id:string;text:string}[];
  cancel:()=>void; submit:(s:Suggestion)=>void;
}
export function ProposalEditor({initial,excerpts,busy,error,cancel,submit,reply}:Props){
  const t=useWords();
  const [draft,set]=useState(initial);
  const {claims,invention}=draft;
  const {tasks}=invention;
  const change=(v:Partial<Exercise>)=>set({...draft,invention:{...invention,...v}});
  const claim=(i:number,v:Partial<Suggestion['claims'][number]>)=>
    set({...draft,claims:replace(claims,i,{...claims[i],...v})});
  const task=(i:number,v:Partial<Exercise['tasks'][number]>)=>change({tasks:replace(tasks,i,{...tasks[i],...v})});
  return <fieldset className="ms-proposal" data-testid="draft-fields" disabled={busy}>
    <legend>{t('逐项校订','Review fields')}</legend>
    <p className="ms-faint">{reply?t('在当前研究里另存一份待审答复。对方带回后才会试编译。','Save an unverified revision here. The sender will compile it on return.'):t('校订时不调用模型。重新检查通过后，仍由你选择要追加的部分。',
      'Changes stay local. After rechecking, choose which parts to append.')}</p>
    <label>{t('题名','Title')}<input value={draft.title} onChange={e=>set({...draft,title:e.target.value})}/></label>
    {claims.map((c,i)=><section key={i}>
      <div className="ms-bar"><h4>{t('陈述','Claim')} {i+1}</h4>
        <button type="button" className="ms-link" onClick={()=>set({...draft,claims:omit(claims,i)})}>
          {t('移除陈述','Remove claim')}</button></div>
      <label>{t('对应原段','Source excerpt')}<select value={c.at} onChange={e=>claim(i,{at:e.target.value})}>
        {!excerpts.some(x=>x.id===c.at)&&<option value={c.at} disabled>{t('请选择一处原段','Choose an excerpt')}</option>}
        {excerpts.map(x=><option value={x.id} key={x.id}>{x.id}</option>)}
      </select></label>
      <blockquote>{excerpts.find(x=>x.id===c.at)?.text}</blockquote>
      <label>{t('陈述名','Claim title')}<input value={c.title} onChange={e=>claim(i,{title:e.target.value})}/></label>
      <label>{t('形式表达','Formula')}<textarea data-testid={'draft-expr-'+i} rows={2} value={c.expr}
        spellCheck={false} onChange={e=>claim(i,{expr:e.target.value})}/></label>
      <label>{t('数学含义','Meaning')}<textarea rows={2} value={c.meaning} onChange={e=>claim(i,{meaning:e.target.value})}/></label>
    </section>)}
    <button type="button" className="ms-link" disabled={claims.length>=20} onClick={()=>set({...draft,claims:[
      ...claims,{title:'',at:excerpts[0].id,expr:'',meaning:''}]})}>{t('再拟一条陈述','Add a claim')}</button>
    <label>{t('阅读稿','Reading')}<textarea data-testid="draft-reading" value={draft.reading} rows={5}
      onChange={e=>set({...draft,reading:e.target.value})}/></label>
    <Lines items={draft.uncertainties} label={t('未决项','Open questions')} update={v=>set({...draft,uncertainties:v})}/>
    <details className="ms-fold" open>
      <summary>{t('发明题和对照稿','Exercises and reference answer')}</summary>
      <label>{t('起始问题','Challenge')}<textarea value={invention.challenge} rows={2}
        onChange={e=>change({challenge:e.target.value})}/></label>
      <Lines items={invention.tools} label={t('可用工具','Available tools')} update={tools=>change({tools})}/>
      <Lines items={invention.guard} label={t('答题前不出现的词或公式','Keep hidden until comparison')} update={guard=>change({guard})}/>
      {tasks.map((q,i)=><section key={i}>
        <div className="ms-bar"><h4>{t('试验','Task')} {i+1}</h4>
          <button type="button" className="ms-link" disabled={tasks.length===1}
            onClick={()=>change({tasks:omit(tasks,i)})}>{t('移除试验','Remove task')}</button></div>
        <label>{t('小标题','Heading')}<input value={q.title} onChange={e=>task(i,{title:e.target.value})}/></label>
        <label>{t('题面','Prompt')}<textarea rows={3} value={q.ask} onChange={e=>task(i,{ask:e.target.value})}/></label>
        <label>{t('希望区分什么','What does this distinguish?')}<textarea rows={2}
          value={q.purpose} onChange={e=>task(i,{purpose:e.target.value})}/></label>
        <Lines items={q.hints} label={t('提示','Hints')} update={hints=>task(i,{hints})}/>
      </section>)}
      <button type="button" className="ms-link" disabled={tasks.length>=16} onClick={()=>change({
        tasks:[...tasks,{title:'',ask:'',purpose:'',hints:['']}]})}>{t('再加一项试验','Add a task')}</button>
      <label>{t('迁移题','Transfer')}<textarea rows={2} value={invention.transfer}
        onChange={e=>change({transfer:e.target.value})}/></label>
      <label>{t('参照解答','Reference answer')}<textarea rows={4} value={invention.answer}
        onChange={e=>change({answer:e.target.value})}/></label>
    </details>
    {error&&<p role="alert" className="ms-warning">{error}</p>}
    <div className="ms-actions"><button className="rr-button" type="button" data-testid="draft-submit"
      onClick={()=>submit(draft)}>{reply?t('保存答复新版本','Save reply revision'):t('重新试编译和检查','Compile and review changes')}</button>
      <button className="ms-link" type="button" data-testid="draft-cancel" onClick={cancel}>
        {t('撤销这次校订','Discard these edits')}</button></div>
  </fieldset>;
}
