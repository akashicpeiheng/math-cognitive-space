import { useEffect, useRef, useState } from 'react';
import { useProfileContext } from '../state';
import { useWords } from '../research/controls';
import { ResearchReading, WritingPreview } from '../research/ResearchReading';
import { type Issue,type Comparison,localStudio,messageOf,saveData } from './client';
import { remember,seen } from './Entry';
import { archived, resume, reviseAttempt, start, type Prior, type Attempt } from './attempts';
import './studio.css';

type Props={name:string;version:string;route:number;practice:boolean;study?:unknown;leave:()=>void};
export function Workshop(props:Props) {
  const {profileId}=useProfileContext();
  const id=JSON.stringify(['mcs-attempt/2',profileId,props.name,props.version,props.route]);
  return <AttemptView key={id} {...props} slot={id}/>;
}
function AttemptView({name,version,route,practice,study,leave,slot}:Props&{slot:string}) {
  const t=useWords(),{profileId}=useProfileContext();
  const [initial]=useState(()=>resume(slot,start(name,version,route,
    study?'preview':practice?'reading':seen(profileId,name)?'seen':'problem')));
  const [a,setA]=useState(initial.value);
  const active=useRef(a);
  const [past,setPast]=useState<Attempt[]>();
  const [issue,setIssue]=useState<Issue>(),[transfer,setTransfer]=useState<string>(),[comparison,setComparison]=useState<Comparison>();
  const [error,setError]=useState(''),[offline,setOffline]=useState(initial.raw===undefined),[retry,setRetry]=useState(0);
  const heading=useRef<HTMLHeadingElement>(null);
  const original=useRef(initial.raw);
  function change(next:Partial<Attempt>,event?:string,note?:string) {
    const updated=reviseAttempt(active.current,next,event,note);
    try {
      if(original.current!==localStorage.getItem(slot))throw Error('changed in another window');
      const json=JSON.stringify(updated);
      localStorage.setItem(slot,json);
      original.current=json;
    } catch {setOffline(true);}
    active.current=updated;
    setA(updated);
  }
  useEffect(()=>{
    const controller=new AbortController();
    // Neither answers nor hints are sent. Only the phase is requested.
    const info=study?{op:'preview',study,route}:{op:'play',key:name,version,route};
    const run=async()=>{
      setError('');
      const ask=<T,>(phase:string)=>localStudio<T>({...info,phase,draft:a.draft.trim()?'recorded':'',
        revision:a.revision.trim()?'recorded':''},controller.signal);
      if(!issue){
        const intro=await ask<Issue>('start');
        if(controller.signal.aborted)return;
        setIssue(intro);
      }
      if(['transfer','compare'].includes(a.stage) && !transfer){
        const next=await ask<{transfer:string}>('transfer');
        if(controller.signal.aborted)return;
        setTransfer(next.transfer);
        if(a.stage==='transfer'&&!active.current.history.some(h=>h.event==='transfer-opened'))change({},'transfer-opened');
      }
      if(a.stage==='compare'&&!comparison){
        const output=await ask<Comparison>('compare');
        if(!controller.signal.aborted){
          if(!study&&!remember(profileId,name,'comparison'))setOffline(true);
          if(!active.current.history.some(h=>h.event==='comparison-opened'))change({},'comparison-opened');
          setComparison(output);
        }
      }
    };
    run().catch(e=>{if(!controller.signal.aborted)setError(messageOf(e));});
    return ()=>controller.abort();
  },[a.stage,retry]);
  useEffect(()=>{heading.current?.focus();},[a.stage,a.step,!!issue]);
  const practiceNow=a.practice||a.prior==='known'||(a.stage!=='compare'&&(practice||seen(profileId,name)));
  const capture=()=>({...active.current,practice:practiceNow});
  const save=()=>saveData(capture(),'attempt-'+a.id+'.json');
  const rewind=()=>{
    const blank=start(name,version,route,'retry');
    try {
      if(localStorage.getItem(slot)!==original.current)throw Error('conflict');
      const old=slot+':'+a.id, copy=JSON.stringify(capture());
      if(localStorage.getItem(old)!==null&&localStorage.getItem(old)!==copy)throw Error('archive conflict');
      localStorage.setItem(old,copy);
      localStorage.setItem(slot,JSON.stringify(blank));
      original.current=JSON.stringify(blank);
      active.current=blank;
      setPast(undefined);setComparison(undefined);setTransfer(undefined);setA(blank);setError('');
    }catch {setOffline(true);}
  };
  useEffect(()=>{
    if(issue&&a.step>=issue.tasks.length)change({step:0},'reset-index');
  },[issue,a.step]);
  const task=issue?.tasks[a.step], last=a.step===(issue?.tasks.length??0)-1;
  const notes=a.notes[a.step]??'', shown=a.hints[a.step]??0;
  const role=t('再构造练习','Reconstruction');
  const stepText=a.stage==='tasks'?t('试一试','Try')+' '+(a.step+1)+' / '+issue?.tasks.length:
    a.stage==='write'?t('写下定义','Define'):a.stage==='transfer'?t('换个场景','Transfer'):t('对照与修订','Compare');
  const title=issue?.challenge;
  return <div className="ms-work" data-testid="invent-work">
    <div className="ms-bar">
      <button className="ms-link" onClick={leave}>← {t('返回问题','Problems')}</button>
      <strong>{practiceNow?role:t('从问题开始','Problem first')}</strong>
      <button className="ms-link" data-testid="attempt-save" onClick={save}>{t('导出我的作答','Save my work')}</button>
    </div>
    {offline&&<p role="alert">{t('本地记录不可用或另一窗口已更新。请先导出作答。','Storage unavailable or changed. Save your work before leaving.')}</p>}
    {error&&<p role="alert">{error} <button onClick={()=>setRetry(v=>v+1)}>{t('重试','Retry')}</button></p>}
    {!issue&&!error&&<p role="status">{t('正在取题…','Opening…')}</p>}
    {issue&&<>
      <header><h2 tabIndex={-1} ref={heading}>{title}</h2>
        <p className="ms-lead">{issue.entry}</p>
      </header>
      <div className="ms-grid">
        <aside>
          <h3>{t('手头的工具','Available tools')}</h3>
          {issue.tools.map((line,i)=><ResearchReading key={i} text={line}/>)}
          <h3>{t('研究记录','Notebook')}</h3>
          <ol className="ms-path">
            {issue.tasks.map((q,i)=><li key={i} aria-current={a.stage==='tasks'&&i===a.step?'step':undefined}>
              {a.stage==='tasks'&&i>a.step?<span>{t('下一项','Next')}</span>:
                a.stage==='tasks'?<button className="ms-link" onClick={()=>change({step:i},'revisit')}>{q.title}</button>:q.title}
            </li>)}
          </ol>
          <p className="ms-faint">{t('作答和用过的提示只记在此浏览器，按学习档案区分。','Attempts and hints stay in this browser, by profile.')}</p>
          {!study&&['tasks','write'].includes(a.stage)&&<label>
            {t('以前见过相关定义吗？','Seen a related definition before?')}
            <select data-testid="invent-prior" value={a.prior??'unreported'} onChange={e=>{
              const prior=e.target.value as Prior;
              change({prior},'prior',prior);
            }}>
              <option value="unreported">{t('暂不填','Leave blank')}</option>
              <option value="known">{t('见过，按再构造记录','Yes · reconstruction')}</option>
              <option value="new">{t('没见过','No')}</option>
              <option value="uncertain">{t('不确定','Unsure')}</option>
            </select>
          </label>}
          <button className="ms-link" data-testid="attempt-archives" onClick={()=>{
            try {setPast(past?undefined:archived(slot,a));} catch {setOffline(true);}
          }}>{past?t('收起旧作答','Hide earlier work'):t('取回本路线的旧作答','Earlier attempts on this route')}</button>
          {past&&<div className="ms-faint" role="status">
            {!past.length?t('本版本还没有存下的旧作答。','No earlier attempts for this version.'):
              past.map((old,i)=><p key={old.id}><button className="ms-link" data-testid={'archive-'+i}
                onClick={()=>saveData(old,'attempt-'+old.id+'.json')}>
                {t('导出','Export')} {old.history.at(-1)?.at.slice(0,16).replace('T',' ')||i+1}
                {old.history.length?' UTC':''} · {old.practice?role:t('从问题开始','Problem first')}
              </button></p>)}
          </div>}
        </aside>
        <section className="ms-page">
          <p className="ms-kicker">{stepText}</p>
          {a.stage==='tasks'&&task&&<>
            <h3>{task.title}</h3>
            <ResearchReading text={task.ask}/>
            {task.hints.slice(0,shown).map((line,i)=>
              <div key={i} className="ms-hint"><strong>{t('提示','Hint')} {i+1}</strong>
                <ResearchReading text={line}/></div>)}
            {shown<task.hints.length&&<button className="ms-link" data-testid="invent-hint" onClick={()=>{
              const hints=a.hints.slice();hints[a.step]=shown+1;
              change({hints},'hint',String(shown+1));
            }}>{t('看一条提示','Show a hint')} · {shown}/{task.hints.length}</button>}
            <label>{t('先写下猜想，再找一个难例','Write a conjecture, then try a hard case')}
              <textarea value={notes} data-testid="invent-note" rows={5} onChange={e=>{
                const list=a.notes.slice();list[a.step]=e.target.value;change({notes:list});
              }}/></label>
            <WritingPreview text={notes}/>
            <div className="ms-actions">
              <button className="button" data-testid="invent-next" onClick={()=>last?
                change({stage:'write'},'to-definition',notes):change({step:a.step+1},'next',notes)}>
                {last?t('独立写定义','Write my definition'):t('下一项','Next')} →</button>
            </div>
          </>}
          {a.stage!=='tasks'&&<details className="ms-fold">
            <summary>{t('回看问题与我的尝试','Review my attempts')}</summary>
            {issue.tasks.map((q,i)=><div key={i}><h4>{q.title}</h4><ResearchReading text={q.ask}/>
              <ResearchReading text={a.notes[i]||'—'}/></div>)}
          </details>}
          {a.stage==='write'&&<>
            <h3>{t('合上材料，给它一个名字','Name your construction')}</h3>
            <p>{t('写清对象、允许的构造和条件。拿掉其中一条，会失去什么？还没解决的地方可以保留。','Specify the objects, construction and conditions. What breaks if one is removed? Record unresolved points.')}</p>
            <label>{t('我的定义','My definition')}<textarea rows={9} value={a.draft} data-testid="invent-definition" onChange={e=>change({draft:e.target.value})}/></label>
            <WritingPreview text={a.draft}/>
            <div className="ms-actions">
              <button className="ms-link" onClick={()=>change({stage:'tasks'},'back')}>{t('继续试','Try again')}</button>
              <button className="button" data-testid="invent-freeze" disabled={!a.draft.trim()}
                onClick={()=>{
                  if(a.prior==='known'&&!study&&!remember(profileId,name,'declared'))setOffline(true);
                  change({stage:'transfer',practice:practiceNow},'freeze',a.draft);
                }}>
                {t('封存初稿，做迁移题','Freeze and transfer')} →</button>
            </div>
          </>}
          {['transfer','compare'].includes(a.stage)&&<>
            <h3>{t('我的初稿','My first draft')}</h3>
            <ResearchReading text={a.draft}/>
            {transfer?<><h3>{t('迁移题','Transfer')}</h3><ResearchReading text={transfer}/></>:!error&&<p role="status">…</p>}
          </>}
          {a.stage==='transfer'&&transfer&&<>
            <label>{t('用初稿试做，记下需要修订的地方','Test your definition and note changes')}
              <textarea rows={6} value={a.revision} data-testid="invent-transfer" onChange={e=>change({revision:e.target.value})}/></label>
            <WritingPreview text={a.revision}/>
            <button className="button" disabled={!a.revision.trim()} data-testid="invent-compare"
              onClick={()=>change({stage:'compare',practice:practiceNow},'transfer',a.revision)}>
              {t('保留尝试，打开对照稿','Save attempt and compare')}</button>
          </>}
          {a.stage==='compare'&&<>
            <ResearchReading text={a.revision}/>
            {comparison?<div data-testid="invent-comparison">
              <h3>{t('对照稿','Reference')}</h3><p>{comparison.motivation}</p>
              <ResearchReading text={comparison.answer}/>
              <p className="ms-faint">{comparison.source}</p>
              <h3>{t('另一种定义也可能成立','Other definitions can work')}</h3>
              <p>{t('先查能否解决原问题，再写出两种定义互换的条件，或给出能分开它们的新问题。','Check the original problem. Show how to translate both ways, or separate the proposals with a new question.')}</p>
              <ul>{comparison.rubric.map((point,i)=><li key={i}>{point}</li>)}</ul>
              <label>{t('修订与待查','Revision and open questions')}<textarea value={a.reflection} rows={5} onChange={e=>change({reflection:e.target.value})}/></label>
              <div className="ms-actions"><button className="button" onClick={save}>{t('保存作答副本','Save a copy')}</button>
                <button className="ms-link" data-testid="attempt-retry" onClick={rewind}>{t('保存本次，另做一次','Keep this and retry')}</button></div>
            </div>:!error&&<p role="status">…</p>}
          </>}
        </section>
      </div>
    </>}
  </div>;
}
