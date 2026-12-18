import { useState } from 'react';
import type { useNotebook } from './useNotebook';
import { currentRun,createStudy,type Run,type Study,selectedText } from './study';
import { type Form, type Lang, GROUP,GRADIENT } from './branch';
import { exportNotebooks } from './repository';
import { dateLabel,Icon,Switch,useWords,saveText } from './controls';
import { conditions,seedText,trialSummary } from './projection';
import { fingerprint } from '../../../shared/research-logic.mjs';
import {makeTable} from '../../../shared/research-algebra.mjs';

type Book=ReturnType<typeof useNotebook>;
export function NotebookView({book,locale,close,initial}:{book:Book;locale:Lang;close:()=>void;initial:'choose'|'create'|'backup'}) {
  const t=useWords(),{study,library}=book.place!;
  const [view,setView]=useState(initial);
  const [title,rename]=useState(study.title);
  const [name,setName]=useState('');
  const [kind,setKind]=useState('free');
  const [busy,setBusy]=useState(false);
  const [backup,setBackup]=useState<File>();
  const [replayed,count]=useState('');
  const [locked,setLocked]=useState(false);
  const templates=[
    ['free',t('自由草稿','Free draft'),t('保留空白草稿，从全库选择对象。','Start with a blank notebook and pick any object.')],
    ['identity',t('左乘映射与右单位律','Left translations'),t('删去前提，检查证明与反例。','Drop a premise and check the proof.')],
    ['separate',t('区分所有行需要几列？','Separating columns'),t('比较交换量词前后的两个问题。','Compare two quantifier orders.')],
    ['quotient',t('迭代合并相同行','Iterated quotients'),t('从三阶结合运算开始检查代表元。','Inspect representatives in a three-element semigroup.')],
    ['gradient',t('梯度的存在与唯一性','Existence of gradients'),t('弱化正定性，研究解与上升方向。','Weaken positivity and examine ascent.')],
  ];
  async function execute(fn:()=>Promise<void>,exit=true) {
    if(busy)return;
    setBusy(true);book.setNotice('');
    try{await fn();if(exit)close();}catch(e){book.report(e);}finally{setBusy(false);}
  }
  const start=async()=>{
    const lib=book.latest??library;
    const next=createStudy(lib,name.trim()||templates.find(row=>row[0]===kind)![1],kind==='gradient'?GRADIENT:GROUP);
    if(kind==='quotient'||kind==='separate') {
      const {materialize,unitChange}=await import('./branch');
      const change=unitChange(materialize(lib,[]).network,false);
      if(change) next.form.changes=[change];
      next.form.algebra={table:makeTable(3,kind==='quotient'?'truncated':'diagonal'),requireAssociative:kind==='quotient',
        unit:0,requireUnit:false,goal:kind==='quotient'?'quotient':'one-column'};
    }
    if(kind==='free')next.layout='split';
    await book.insert(next,lib);
  };
  const save=async()=>{
    await book.flush();
    const p=book.current.current!;
    const raw=await exportNotebooks(p.study,p.library);
    saveText('MCS-private-'+new Date().toISOString().slice(0,10)+'.json',raw);
    setLocked(true);
  };
  return <div className="rr-stack">
    <Switch<'choose'|'create'|'backup'> items={[['choose',t('我的研究','My studies')],['create',t('新研究','New')],['backup',t('备份与恢复','Backup')]]}
      value={view} change={setView} label={t('本机研究库','Local notebooks')}/>
    {view==='choose'&&<>
      <div className="rr-row"><input className="rr-field rr-grow" maxLength={120} aria-label={t('研究名称','Study title')} value={title}
        onChange={e=>rename(e.target.value)}/>
        <button className="rr-button" disabled={!title.trim()||title.trim()===study.title} onClick={()=>{book.edit(s=>({...s,title:title.trim()}));close();}}>{t('改名','Rename')}</button>
        <button className="rr-button" data-testid="fork-project" disabled={!title.trim()||busy} onClick={()=>execute(()=>book.saveCopy(title.trim()===study.title?study.title+t(' · 分支',' · Branch'):title.trim()))}>
          <Icon name="branch"/>{t('另存分支','Fork')}</button></div>
      <div className="rr-choice-list">{book.list.map(row=><button className="rr-choice" key={row.id} aria-current={row.id===study.id}
        disabled={busy} onClick={()=>execute(()=>book.select(row.id))}>
        <span><strong>{row.title}</strong><small>{dateLabel(row.updated,locale)} · r{row.rev}</small></span>
        <span>{row.runs} {t('次发起','runs')}<small>{row.assets} {t('项资产','assets')}</small></span>
      </button>)}</div>
      <div className="rr-muted">{t('当前固定库版本','Pinned library')} · <code>{library.objectVersion}</code></div>
      {book.latest && book.latest.objectVersion!==library.objectVersion && <div className="rr-alert">{t('活动库已更新。现有研究保留原版本，新研究使用最新版本。','The active library changed. Existing studies keep their pinned versions.')}</div>}
    </>}
    {view==='create' && <>
      <label className="rr-label">{t('研究名称','Study title')}<input className="rr-field" data-testid="project-title" value={name} onChange={e=>setName(e.target.value)} maxLength={120}
        placeholder={templates.find(row=>row[0]===kind)?.[1]}/></label>
      <div className="rr-choice-list">{templates.map(([id,label,desc])=><button className="rr-choice" key={id} aria-pressed={kind===id}
        data-template={id} onClick={()=>setKind(id)}><span><strong>{label}</strong><small>{desc}</small></span>{kind===id&&<Icon name="check"/>}</button>)}</div>
      <button className="rr-button is-primary" disabled={busy} data-testid="create-project" onClick={()=>execute(start)}>{t('创建研究','Create study')}</button>
    </>}
    {view==='backup' && <>
      <div className="rr-alert">{t('完整备份含所有研究、私人原稿、历史、附件和固定版本的数学库。请妥善保管。对外交流时使用研究包。','This private backup contains every study, personal draft, branch, attachment and pinned library. Keep it private. Use a research package for sharing.')}</div>
      <button className="rr-button" data-testid="backup-all" disabled={busy} onClick={()=>execute(save,false)}><Icon name="download"/>{t('下载完整私人备份','Download private backup')}</button>
      {locked && <small>{t('已生成备份。只有研究内引用的文献随研究保存，不含目录授权或本机任务凭据。','Backup generated. Only attached literature is included. Folder permissions and local job handles stay here.')}</small>}
      <hr/>
      <label className="rr-label">{t('从完整备份恢复为新的独立分支','Restore private backup into new branches')}
        <input type="file" accept=".json,application/json" className="rr-field" data-testid="open-backup" onChange={e=>setBackup(e.target.files?.[0])}/></label>
      <button className="rr-button is-primary" data-testid="restore-backup" disabled={busy||!backup} onClick={()=>backup&&execute(async()=>{
          count(t('核对版本和依赖…','Checking versions and references…'));
          try{await book.restore(backup,(n,total)=>count(t('重放已完成的试验','Replaying completed trials')+' · '+n+' / '+total));}
          finally{count('');}
        })}>{t('校验并恢复','Validate and restore')}</button>
      {replayed?<div role="status">{replayed}</div>:<small>{t('仅恢复自己保存的备份。试验会重新计算，人工核对记录保留，本机证书需要重新复核。','Restore your own backups only. Trials are replayed. Human attestations are retained. Certificates require a fresh kernel check.')}</small>}
    </>}
  </div>;
}

export function Timeline({study,locale,locate,load,initial}:{study:Study;locale:Lang;locate:(r:Run)=>void;load:(f:Form)=>void;initial?:Run}) {
  const t=useWords(),[index,setIndex]=useState(()=>Math.max(0,study.runs.indexOf(initial??currentRun(study)!)));
  const r=study.runs[index],previous=study.runs.find(h=>h.id===r?.parent)??study.runs[index+1];
  const [other,compare]=useState('');
  const ref=study.runs.find(h=>h.id===other)??previous;
  const view=(r:Run)=><div className="rr-timeline-summary">
    <strong>{r.question}</strong><small>{dateLabel(r.at,locale)} · {r.id.slice(4,12)} · {r.state.history.length} / {r.state.budget}</small>
    <code>{r.pin?.ref.id} · {r.pin?.revision.slice(7,19)}</code>
    <div className="rr-expr">{r.pin?.source}{'\n'}{conditions(r.state.input,r.state.locale)}{'\n'}{seedText(r.state.input)}</div>
    <p>{r.state.history[0] && trialSummary(r.state.history[0],locale)}</p>
    {r.anchor&&<>
      <small>{t('发起时的原稿','Draft at submission')} · {r.anchor.revision.slice(0,12)} · {r.anchor.from}–{r.anchor.to}</small>
      <div className="rr-old-text">{r.anchor.original.slice(0,r.anchor.from)}<mark>{selectedText(r.anchor)}</mark>{r.anchor.original.slice(r.anchor.to)}</div>
    </>}
    <button className="rr-button" onClick={()=>locate(r)}>{t('定位原输入与结果','Open this run')}</button>
  </div>;
  return <div className="rr-stack">
    {!!r ? <>
      <div className="rr-row">
        <select className="rr-field rr-grow" aria-label={t('发起记录','Choose run')} value={index} onChange={e=>{setIndex(Number(e.target.value));compare('');}}>
          {study.runs.map((x,i)=><option key={x.id} value={i}>{'#'+(study.runs.length-i)+' · '+x.question}</option>)}
        </select>
        {study.runs.length>1 && <select className="rr-field rr-grow" value={ref?.id??''} aria-label={t('对比版本','Compare with')} onChange={e=>compare(e.target.value)}>
          <option value="">{t('选择对比记录','Compare')}</option>
          {study.runs.map((x,i)=>x!==r&&<option key={x.id} value={x.id}>{'#'+(study.runs.length-i)+' · '+x.question}</option>)}
        </select>}
      </div>
      {ref && <div className="rr-muted">{fingerprint(r.state.input)===fingerprint(ref.state.input)?t('数学输入相同','Same mathematical input'):t('数学输入有变化','Mathematical input changed')} · {r.networkVersion===ref.networkVersion?t('同一网络版本','Same network'):t('不同网络版本','Network changed')}</div>}
      <div className="rr-timeline">{view(r)}{ref&&view(ref)}</div>
    </>:<p className="rr-muted">{t('还没有发起研究。每次发起都会单独保留原输入。','No runs yet. Each submission pins its inputs.')}</p>}
    <details className="rr-small-details" open={!r}><summary>{t('改写前的个人版本','Earlier personal versions')} · {study.history.length}</summary>
      <div className="rr-choice-list">{[...study.history].reverse().map((h,i)=>
        <button key={i} className="rr-choice" onClick={()=>load(h.form)}>
          <span>{h.description}<small>{h.form.objectId} · {dateLabel(h.at,locale)}</small></span>
          <span>{t('从此处继续','Branch from here')}</span>
        </button>)}</div>
    </details>
  </div>;
}
