import { useRef,useLayoutEffect,useState,type MutableRefObject } from 'react';
import { useWords } from '../research/controls';
import type { ResearchAsset,ResearchSnapshot } from '../research/assets';
import type { Sheet,Design,Preview } from './types';
import { Candidate } from './Candidate';
import { SourceRows,ReviewText,Statements } from './Review';
import { IntakeForm } from './Intake';
import { Designer } from './Designer';
import { saveData } from './client';
import './studio.css';

type Tab='input'|'source'|'math'|'reading'|'preview'|'design';
export interface WorkCopy {project:string;sheet?:Sheet;study?:Design;preview?:Preview;tab:Tab}
interface Props {snapshot:ResearchSnapshot;add:(assets:ResearchAsset[])=>void;cache:MutableRefObject<WorkCopy|undefined>}
export default function StudioDesk({snapshot,add,cache}:Props) {
  const t=useWords();
  const project=snapshot.projectId;
  const [work,setWork]=useState<WorkCopy>(()=>cache.current?.project===project?cache.current:{project,tab:'input'});
  const {sheet,study,preview,tab}=work;
  const top=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{top.current?.scrollIntoView({block:'start'});},[tab]);
  useLayoutEffect(()=>{cache.current=work;},[work]);
  const patch=(value:Partial<WorkCopy>)=>setWork(w=>({...w,...value}));
  const open=(s:Sheet)=>setWork({project, sheet:s,preview:undefined,tab:'source',study:s.study});
  const update=(s:Sheet)=>setWork(w=>w.sheet!==sheet?w:{...w,sheet:s,preview:undefined,study:s.study!==sheet?.study?s.study:w.study});
  const design=(s?:Design)=>patch({study:s,tab:'design'});
  const tabs:[Tab,string][]=[
    ['input',t('取材','Source')],['source',t('分段与提案','Excerpts')],['math',t('形式陈述','Statements')],
    ['reading',t('阅读与审阅','Reading')],['preview',t('候选包','Candidate')],['design',t('发明模式','Invention')],
  ];
  return <div ref={top} className="ms-desk" data-testid="studio-desk">
    <nav className="ms-tabs" aria-label={t('消化流与发明模式','Digest and invention')}>
      {tabs.map(([key,title])=><button key={key} data-testid={'studio-tab-'+key} aria-pressed={tab===key}
        disabled={!sheet&&!['input','design'].includes(key)} onClick={()=>patch({tab:key})}>{title}</button>)}
    </nav>
    {sheet&&<div className="ms-bar"><span className="ms-faint">
      {t('本次会话 · 重载或另取材料前请保存，审阅单含原件。','Session copy · Save before reloading or replacing. Includes source bytes.')}
      </span><button data-testid="digest-save" className="ms-link" onClick={()=>saveData(sheet,'private-review.json')}>{t('保存私有审阅单','Save private review')}</button></div>}
    {tab==='input'&&<IntakeForm snapshot={snapshot} inspect={open} open={open}/>}
    {sheet&&tab==='source'&&<SourceRows sheet={sheet} update={update} design={design}/>}
    {sheet&&tab==='math'&&<Statements sheet={sheet} update={update}/>}
    {sheet&&tab==='reading'&&<ReviewText sheet={sheet} update={update}/>}
    {sheet&&tab==='preview'&&<Candidate sheet={sheet} preview={preview} setPreview={preview=>setWork(w=>w.sheet!==sheet?w:{...w,preview})}
      add={add} design={design}/>}
    {tab==='design'&&<>
      {sheet&&<div className="ms-actions">
        {sheet.study&&<button className="ms-link" onClick={()=>design(sheet.study)}>{t('审阅单的发明题','Review exercise')}</button>}
        {sheet.proposals?.map((a,i)=>a.study&&<button key={i} className="ms-link" onClick={()=>design(a.study)}>{a.label} · {i+1}</button>)}
        {study&&<button className="rr-button" disabled={sheet.study===study} data-testid="design-attach" onClick={()=>update({...sheet,study})}>{sheet.study===study?t('已附入审阅单','Attached'):t('附入审阅单，候选须重跑','Attach and invalidate preview')}</button>}
        {sheet.study&&<button className="ms-link" onClick={()=>patch({sheet:{...sheet,study:undefined},preview:undefined})}>{t('从审阅单移除','Detach')}</button>}
      </div>}
      <Designer study={study} change={study=>patch({study})} snapshot={snapshot} add={add}/>
    </>}
  </div>;
}
