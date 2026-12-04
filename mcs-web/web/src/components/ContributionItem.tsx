import { useState } from 'react';
import { Markdown } from './Markdown';
import { download, unpack, wrap } from '../community-types';
import type { CommunityRoute, Entry, Item, Resource, RouteStep, Translate } from '../community-types';

export function newRoute(kind:CommunityRoute['kind']):CommunityRoute {
  return {schema:'mcs-community-route/1',id:'',version:'1',title:'',kind,steps:[newStep(kind)]};
}
function newStep(kind:CommunityRoute['kind']):RouteStep {
  return kind==='reading'?{node:'',version:'',optional:false,note:''}:{entries:[],goals:[],horizon:8,note:''};
}
export function ContributionItem({item,change,t,resources,group}:{item:Item;change:(item:Item)=>void;t:Translate;resources:Resource;group:Item[]}) {
  const [raw,setRaw]=useState(false);
  const document=unpack(item.source);
  const isNodeShape=(data:Record<string,any>)=>Array.isArray(data.goals) && data.goals.every((g:unknown)=>typeof g==='string')
    && Array.isArray(data.objects) && data.objects.every((r:unknown)=>r!==null && typeof r==='object' && 'id' in r && typeof r.id==='string');
  const parsed=document && (item.kind!=='node'||isNodeShape(document.data))?document:null;
  const write=(source:string)=>change({...item,source});
  const updated=(fields:Record<string,unknown>,body=parsed?.body??'')=>write(wrap(item.kind,{...parsed?.data,...fields},body));
  const candidates=new Map(resources.entries.map(r=>[r.id,r]));
  for (const other of group) {
    const data=unpack(other.source)?.data;
    if(typeof data?.id==='string' && data.id && typeof data.title==='string' && typeof data.version==='string') candidates.set(data.id,{id:data.id,kind:other.kind,title:data.title,version:data.version,hash:''});
  }
  const choices=(kind:string)=>[...candidates.values()].filter(r=>r.kind===kind);
  const options=(list:Entry[])=>list.map(r=><option key={r.id} value={r.id}>{r.title} · {r.id}</option>);
  let route:CommunityRoute|null=null;
  if(item.kind==='route') try {
    const r=JSON.parse(item.source);
    const stringList=(v:unknown)=>Array.isArray(v)&&v.every(x=>typeof x==='string');
    if(Array.isArray(r.steps)&&['reading','planning'].includes(r.kind)&&r.steps.every((s:RouteStep)=>s&&typeof s.note==='string'&&
      (r.kind==='reading'?typeof s.node==='string':stringList(s.entries)&&stringList(s.goals))))route=r;
  } catch {/* Keep invalid input editable as source. */}
  const updateRoute=(changes:Partial<CommunityRoute>)=>write(JSON.stringify({...route,...changes},null,2)+'\n');
  const stepChange=(index:number,delta:Partial<RouteStep>)=>updateRoute({steps:route!.steps.map((s,i)=>i===index?{...s,...delta}:s)});
  const basic=(data:Record<string,any>,update:(f:Record<string,string>)=>void)=><div className="contrib-fields">{[['title',t('标题','Title')],['id',t('稳定 ID','Stable ID')],['version',t('版本','Version')]].map(([key,label])=><label key={key}>{label}<input value={String(data[key]??'')} onChange={e=>update({[key]:e.target.value})}/></label>)}</div>;
  const textSource=raw || (!parsed && !route) || item.kind==='object' || item.kind==='relation';
  return <section className="contrib-item">
    <div className="card-actions"><label><input type="checkbox" checked={raw} onChange={e=>setRaw(e.target.checked)}/>{t('编辑源文件','Edit source')}</label>
    <button type="button" onClick={()=>download('item.'+(item.kind==='route'?'json':'md'),item.source)}>{t('下载当前文件','Download this file')}</button></div>
    {!raw && parsed && item.kind==='node' && <>
      {basic(parsed.data,f=>updated(f))}
      <label>{t('阅读目标，每行一个','Reading goals, one per line')}<textarea value={(parsed.data.goals??[]).join('\n')} onChange={e=>updated({goals:e.target.value.split('\n')})}/></label>
      <label>{t('添加讲解对象','Add an object to explain')}<select value="" onChange={e=>{const r=candidates.get(e.target.value);if(r)updated({objects:[...(parsed.data.objects??[]),{id:r.id,version:r.version,anchor:'$',formalHash:''}]});}}><option value="">—</option>{options(choices('object'))}</select></label>
      {(parsed.data.objects??[]).map((ref:Record<string,string>,i:number)=><div key={i} className="card-actions"><span>{ref.id} · {ref.version}</span><label>{t('声明锚点','Declaration anchor')}<input value={ref.anchor} onChange={e=>updated({objects:parsed.data.objects.map((r:unknown,j:number)=>i===j?{...ref,anchor:e.target.value,formalHash:''}:r)})}/></label><button onClick={()=>updated({objects:parsed.data.objects.filter((_:unknown,j:number)=>i!==j)})}>{t('移除引用','Remove reference')}</button></div>)}
      <label>{t('正文（Markdown 与公式）','Body (Markdown and math)')}<textarea rows={12} value={parsed.body} onChange={e=>updated({},e.target.value)}/></label>
    </>}
    {!raw && route && <>{basic(route,f=>updateRoute(f))}
      {route.steps.map((step,i)=><fieldset key={i}><legend>{t('第','Step ')}{i+1}{t('步','')}</legend>
        {route.kind==='reading'?<>
          <label>{t('公共阅读节点','Public reading node')}<select value={step.node} onChange={e=>{const n=candidates.get(e.target.value);stepChange(i,{node:n?.id??'',version:n?.version??''});}}><option value="">—</option>{options(choices('node'))}</select></label>
          {step.node&&<p>{t('引用版本','Referenced version')} · {step.version}
            {candidates.get(step.node)?.version && candidates.get(step.node)!.version!==step.version &&
              <button onClick={()=>stepChange(i,{version:candidates.get(step.node!)!.version})}>{t('采用所选节点的新版本','Use the selected node’s new version')} · {candidates.get(step.node)!.version}</button>}</p>}
          <label><input type="checkbox" checked={step.optional} onChange={e=>stepChange(i,{optional:e.target.checked})}/>{t('选读','Optional')}</label>
        </>:<>
          {(['entries','goals'] as const).map(key=><label key={key}>{key==='entries'?t('本程起点','Stage entries'):t('本程目标','Stage goals')}
            <select value="" onChange={e=>{if(e.target.value)stepChange(i,{[key]:[...new Set([...(step[key]??[]),e.target.value])]});}}><option value="">{t('选择节点','Select node')}</option>{resources.planner.map(r=><option key={r.id} value={r.id}>{r.title} · {r.id}</option>)}</select>
            <textarea rows={2} value={step[key]?.join('\n')??''} onChange={e=>stepChange(i,{[key]:e.target.value.split('\n').filter(Boolean)})}/></label>)}
          <label>{t('事件界','Event bound')}<input type="number" min={1} max={32} value={step.horizon} onChange={e=>stepChange(i,{horizon:Number(e.target.value)})}/></label>
        </>}
        <label>{t('本步理由与读法','Rationale and instructions')}<textarea value={step.note} onChange={e=>stepChange(i,{note:e.target.value})}/></label>
        <div className="card-actions"><button disabled={!i} onClick={()=>{const steps=route!.steps.slice();[steps[i-1],steps[i]]=[steps[i],steps[i-1]];updateRoute({steps});}}>{t('上移','Move up')}</button>
        <button onClick={()=>updateRoute({steps:route!.steps.filter((_,j)=>j!==i)})}>{t('移除本步','Remove step')}</button></div></fieldset>)}
      <button onClick={()=>updateRoute({steps:[...route!.steps,newStep(route!.kind)]})}>{t('添加一步','Add step')}</button>
    </>}
    {textSource && <label>{t('文件源码','Source file')}<textarea rows={16} spellCheck={false} value={item.source} onChange={e=>write(e.target.value)}/></label>}
    {parsed && <details><summary>{t('阅读预览','Reading preview')}</summary><Markdown>{parsed.body}</Markdown></details>}
  </section>;
}
