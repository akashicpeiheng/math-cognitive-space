import { useState } from 'react';
import { useWords } from '../research/controls';
import { addExperiment,removeExperiment,revise } from './revision';
import type { Design } from './types';

type Route=Design['routes'][number];
interface Props {study:Design;column:number;commit:(v:Design,focus:number)=>void}

export function PathEditor({study,column,commit}:Props){
  const t=useWords();
  const {tasks,routes}=study;
  const [active,setActive]=useState(0);
  const [restore,setRestore]=useState<{original:Design;after:Design;column:number}>();
  const route=routes[active]??routes[0],index=routes.indexOf(route);
  const q=tasks[column];
  function structural(next:Design,focus:number){
    setRestore({original:study,after:next,column});
    commit(next,focus);
  }
  function change(diff:Partial<Route>){
    commit(revise(study,{...study,routes:routes.map((r,i)=>i===index?{...r,...diff}:r)}),column);
  }
  function swap(i:number,j:number){
    const order=[...route.order];
    [order[i],order[j]]=[order[j],order[i]];
    return order;
  }
  const find=(s:string)=>tasks.find(q=>q.id===s)!;
  const inOrder=(order:string[])=>order.every((s,i)=>
    find(s).needs?.every(a=>order.slice(0,i).includes(a))??true);
  const prior=tasks.filter(a=>routes.filter(r=>r.order.includes(q.id)).every(r=>
    r.order.slice(0,r.order.indexOf(q.id)).includes(a.id)));
  const used=tasks.filter(a=>a.needs?.includes(q.id));
  const add=(n:number)=>{
    structural(addExperiment(study,n),tasks.length);
    setActive(n<0?routes.length:n);
  };
  return <details className="ms-fold ms-paths" data-testid="design-paths">
    <summary>{t('安排路线和先修','Arrange routes and prerequisites')} · {routes.length}</summary>
    <p className="ms-faint">{t('一条路线可以只选部分试验。每项先修都要先出现。改动路线后，请重核这一条路线上的判断。',
      'Routes may cover different tasks. Keep prerequisites earlier. Recheck all tasks on an edited route.')}</p>
    <label>{t('当前路线','Current route')}
      <select value={index} onChange={e=>setActive(Number(e.target.value))}>
        {routes.map((r,i)=><option key={r.id} value={i}>{i+1}. {r.entry||r.id}</option>)}
      </select></label>
    <label>{t('入口说明','Entry text')}<textarea data-testid="path-entry" rows={2} value={route.entry}
      onChange={e=>change({entry:e.target.value})}/></label>
    {study.schema==='mcs-invention/2'&&<details className="ms-fold">
      <summary>{t('另定本路的问题、工具或迁移题','Override the problem, tools or transfer')}</summary>
      <p className="ms-faint">{t('空白沿用共用材料。','Leave blank to use shared material.')}</p>
      {(['challenge','background','transfer'] as const).map((k,i)=>
        <label key={k}>{[t('本路的问题','Problem'),t('本路的工具，每行一项','Tools, one per line'),
          t('本路的迁移题','Transfer')][i]}
          <textarea rows={2} value={(k==='background'?route.background?.join('\n'):route[k])??''}
            onChange={e=>change({[k]:e.target.value?(k==='background'?e.target.value.split('\n'):e.target.value):undefined})}/></label>)}
    </details>}
    <ol className="ms-path-list">
      {route.order.map((key,i)=><li key={key}>
        <button type="button" className="ms-link" aria-current={key===q.id?'step':undefined}
          onClick={()=>commit(study,tasks.findIndex(x=>x.id===key))}>{i+1}. {find(key).title||key}</button>
        <div>{[-1,1].map(d=><button type="button" key={d} className="ms-link"
          disabled={i+d<0||i+d>=route.order.length||!inOrder(swap(i,i+d))}
          onClick={()=>change({order:swap(i,i+d)})}>{d<0?t('上移','Up'):t('下移','Down')}</button>)}</div>
      </li>)}
    </ol>
    {route.order.includes(q.id)?<>
      <h4>{t('先做完哪些试验才能开始','Prerequisites for')} · {q.title||q.id}</h4>
      {prior.length===0&&<p>{t('这一步之前没有可共用的试验。','No earlier shared tasks.')}</p>}
      {prior.map(a=><label className="ms-check" key={a.id}><input type="checkbox" checked={q.needs?.includes(a.id)??false}
        onChange={e=>{
          const needs=[...(q.needs??[]).filter(k=>k!==a.id),...(e.target.checked?[a.id]:[])];
          commit(revise(study,{...study,tasks:tasks.map(v=>v===q?{...q,needs}:v)}),column);
        }}/>{a.title||a.id}</label>)}
      {used.length>0&&<p>{t('这一步还供以下试验使用','Used by')} · {used.map(x=>x.title||x.id).join(' / ')}</p>}
    </>:study.schema==='mcs-invention/2'&&
      <button type="button" className="ms-link" disabled={!inOrder([...route.order,q.id])}
        onClick={()=>change({order:[...route.order,q.id]})}>{t('把这一步也加入本路','Include this step')} · {q.title||q.id}</button>}
    <div className="ms-actions">
      {(study.schema==='mcs-invention/2'||routes.length===1)&&<button className="rr-button"
        data-testid="path-extend" disabled={tasks.length>=16} onClick={()=>add(index)}>{t('追加一项试验','Add task')}</button>}
      {study.schema==='mcs-invention/2'&&<button className="rr-button" disabled={tasks.length>=16||routes.length>=8}
        data-testid="path-new" onClick={()=>add(-1)}>{t('另起一条路线','Start another route')}</button>}
      {route.order.includes(q.id)&&<button className="ms-link" disabled={!!used.length||tasks.length===1}
        onClick={()=>structural(removeExperiment(study,q.id),0)}>
        {t('从各路移除这一步和空路线','Remove this step from all routes and omit empty routes')} · {q.title||q.id}</button>}
      {restore?.after===study&&<button className="ms-link" data-testid="path-undo"
        onClick={()=>commit(restore.original,restore.column)}>{t('撤销增删','Undo addition or removal')}</button>}
    </div>
  </details>;
}
