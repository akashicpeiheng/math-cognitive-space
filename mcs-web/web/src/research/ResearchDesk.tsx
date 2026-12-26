import { lazy,Suspense,useEffect,useMemo,useRef,useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { type AlgebraInput,type GeometryInput,type Seed,MAX_BUDGET,workRemaining } from '../../../shared/research-run.mjs';
import { transcript,replayTranscript } from './transcript';
import { reconstructInput,relatedArguments } from './reconstruction';
import { gradientLedger } from './followups';
import type { GradientAction } from './FollowupPanels';
import { fingerprint } from '../../../shared/research-logic.mjs';
import { type Study,type Panel,type Run,type Selection,currentRun,createStudy,startRun,addRun,withRun,
  goalText,recordChange,selectedText,mergeAssets,integrate,forkStudy,reapplyInput } from './study';
import { selectedGoal,algebraTargets } from './draft-target';
import { assetKey,type ResearchAsset,type ResearchSnapshot } from './assets';
import { projectSnapshot,replaySeed,experimentAsset,autoVersion,findingKind,formatFinding } from './projection';
import { findReuse } from './reuse';
import { listResearchSnapshots } from './repository';
import {
  type BranchChange, type Form, emptyForm, materialize, applyChange, chooseObject, declFor,
  GROUP,GRADIENT, isMetric, unitChange,metricChanges,seedOf,PARTS,
} from './branch';
import { useNotebook,type Place } from './useNotebook';
import { useEngine } from './useEngine';
import { DraftPane,InputPane,NetworkPane } from './Inputs';
import { Results,type Capture } from './Results';
import { Dialog,Icon,Switch,useWords } from './controls';
import { ObjectPicker,ImpactView } from './ResearchGraph';
import { AddToModule,DefinitionEditor } from './DefinitionEditor';
import { NotebookView,Timeline } from './NotebookViews';
import { AssetsView,TheoryView } from './AssetsView';
import { EvidenceBoard } from './EvidenceBoard';
import { ResearchSources } from './ResearchSources';
import { ExchangePanel } from './ExchangePanel';
import './research.css';
import type { WorkCopy } from '../studio/StudioDesk';
const StudioDesk=lazy(()=>import('../studio/StudioDesk'));

type WindowName='studio'|'objects'|'definition'|'impact'|'assets'|'exchange'|'history'|'sources'|'proof'|'theory'|
  'choose'|'create'|'backup'|'handoff'|'links'|'locate'|'interpret';
type Notebook=ReturnType<typeof useNotebook>;
type Engine=ReturnType<typeof useEngine>;
type DeskProps={book:Notebook;engine:Engine;place:Place};

function PersonalLinks({run,go,checker}:{run:Run;go:(id:string)=>void;checker?:string}) {
  const t=useWords();
  const [index,setIndex]=useState<ResearchSnapshot[]>();
  useEffect(()=>{
    let live=true;
    listResearchSnapshots().then(s=>{if(live)setIndex(s);}).catch(()=>{if(live)setIndex([]);});
    return()=>{live=false;};
  },[]);
  const now=useMemo(()=>index&&findReuse(run,index,checker),[run,index,checker]);
  return <div className="rr-stack">
    <div className="rr-muted">{t('仅检索已提交的本机版本。未选的其他研究不会随包导出。','Only submitted local material is indexed. Other studies stay out of the package unless selected.')}</div>
    {run.links.map(link=>{
      const snapshot=index?.find(p=>p.projectId===link.study),item=snapshot?.assets.find(a=>assetKey(a)===link.target);
      const latest=now?.find(l=>l.study===link.study&&l.target===link.target);
      const changed=!!index&&!!link.support&&(!latest||latest.kind!==link.kind||latest.support!==link.support);
      const support=snapshot?.assets.find(a=>assetKey(a)===link.support);
      const revision=!support&&link.support&&snapshot?.assets.find(a=>a.id===link.support?.split('@')[0]);
      const kind={origin:t('续研来源','Source material'),exact:t('同目标证明','Same target'),criterion:t('判据复用','Criterion'),analogy:t('类比','Analogy'),premise:t('定义或前提','Premise'),gap:t('需核对','Review')}[link.kind];
      return <div key={link.study+link.target} className="rr-ledger-item rr-stack">
        <small>{changed?t('发起时','At launch')+' · ':''}{kind} · {link.source}</small>
        {changed&&<div className="rr-alert" data-testid="prior-review" role="status">
          {t('原论证已更新、缺失或不再满足复用条件。请重新核对，原引用保持发起时的版本。','The cited proof changed, is missing or is no longer applicable. Check the original citation again.')}
          {latest?.kind==='gap'&&<p>{latest.description}</p>}
          {revision&&<details className="rr-small-details"><summary>{t('查看当前记录','Current record')} · {revision.evidence}</summary>
            <code>{assetKey(revision)}</code><div className="rr-expr">{revision.body}</div></details>}
        </div>}
        <strong>{item?.title??link.target}</strong>
        <p>{link.description}</p>
        {item&&<details className="rr-small-details"><summary>{t('查看原件','Inspect original')} · {item.evidence}</summary>
          <div className="rr-expr">{item.body}</div><code>{link.target}</code></details>}
        {link.support&&link.support!==link.target&&<details className="rr-small-details"><summary>{t('引用的论证','Cited argument')} · {support?.evidence??t('未匹配','Unavailable')}</summary>
          <code>{link.support}</code>{support&&<div className="rr-expr">{support.body}</div>}</details>}
        {!index?<span>{t('核对当前版本…','Checking the latest version…')}</span>:snapshot?<button className="rr-text-button" onClick={()=>go(link.study)}>{t('打开来源研究','Open source study')} <Icon name="arrow"/></button>:
          <span className="rr-muted">{t('来源未在此设备找到。','Source not found here.')}</span>}
      </div>;
    })}
    {!run.links.length && <p>{t('已提交的本机材料中，尚未匹配到同版本输入、可用证明或取商判据。','No matching version, usable argument or quotient criterion in submitted material.')}</p>}
  </div>;
}

export function ResearchDesk(){
  const {locale}=useI18n(),t=useWords();
  const book=useNotebook(locale);
  const engine=useEngine(book);
  if(!book.place) return <section className="rr-desk">
    <h1>{t('新的创造','New creations')}</h1>
    {book.error?<div className="rr-alert">{book.error} <button className="rr-button" onClick={book.retry}>{t('重新载入','Retry')}</button></div>:
      <p role="status">{t('正在打开本机研究库…','Opening local notebooks…')}</p>}
  </section>;
  return <Desk book={book} place={book.place} engine={engine} key={book.place.study.id}/>;
}

function ObjectRequest({book}:{book:Notebook}){
  const [params,setParams]=useSearchParams(),t=useWords();
  const [saving,setSaving]=useState(false);
  const id=params.get('object'),lib=book.latest;
  if(!id||!lib)return null;
  // URLs can request public objects. They cannot choose a private branch,
  // change an input, submit a task or supply an unverified declaration.
  const o=lib.objects.find(x=>x.id===id&&x.version===params.get('version')&&x.formalHash===params.get('formalHash'));
  const close=()=>{
    const fresh=new URLSearchParams(params);
    for(const key of ['object','version','formalHash'])fresh.delete(key);
    setParams(fresh,{replace:true});
  };
  const begin=async()=>{
    if(!o||saving)return;
    setSaving(true);
    try{
      await book.confirmSaved();
      const study=createStudy(lib,o.title,o.id);
      study.form=chooseObject(study.form,materialize(lib,[]).network,o.id);
      await book.insert(study,lib);
      close();
    }catch(error){book.report(error);}
    finally{setSaving(false);}
  };
  return <div className="rr-row rr-apart rr-source-input" data-testid="object-request">
    {o?<div>
      <strong>{o.title} · v{o.version}</strong>
      <p>{o.declarations.length?t('按此版本新建私人研究，当前草稿和研究记录保留。','Start a private study at this revision. Your current draft and history are preserved.'):
        t('这个对象没有声明。新建后可以选择成员或补充私人声明。','This object has no declaration. Choose a member or add a private declaration after opening it.')}</p>
    </div>:<p role="alert">{t('当前库中找不到链接指向的准确版本。请从对象页重新打开。','The linked revision is unavailable. Open the current revision from its object page.')}</p>}
    <div className="rr-row">
      {o&&<button className="rr-button is-primary" disabled={saving} onClick={begin}>{t('以此对象新建研究','Start a study with this object')}</button>}
      <button className="rr-text-button" disabled={saving} onClick={close}>{t('留在当前研究','Stay here')}</button>
    </div>
  </div>;
}

function Desk({book,place,engine}:DeskProps) {
  const {locale}=useI18n(),t=useWords();
  const {study,library}=place;
  const {edit,report,setNotice,runtime}=book;
  const {form}=study;
  const branch=useMemo(()=>materialize(library,form.changes),[library,form.changes]);
  const n=branch.network;
  const d=declFor(n,form.objectId,form.anchor);
  const obj=n.library.objects.find(o=>o.id===form.objectId);
  const draft=useRef<HTMLTextAreaElement>(null);
  const [selection,select]=useState<Selection>({from:0,to:0});
  const studioCache=useRef<WorkCopy|undefined>(undefined);
  const [modal,setModal]=useState<WindowName>();
  const [asset,setAsset]=useState<ResearchAsset>();
  const [initialNode,startAt]=useState<string>();
  const [statement,setStatement]=useState<string>();
  const [oldRun,setOldRun]=useState<Run>();
  const [pending,setPending]=useState(false);
  const [suggested,suggest]=useState<AlgebraInput['goal']>();
  const focus=currentRun(study);
  const [budget,limit]=useState(String(study.budget));
  const open=(key:WindowName,item?:ResearchAsset)=>{startAt(undefined);setNotice('');setAsset(item);setStatement(undefined);setModal(key);};
  const close=()=>{setModal(undefined);setNotice('');};
  const attempt=(task:()=>void)=>{try{task();}catch(e){report(e);}};
  const top=()=>requestAnimationFrame(()=>document.getElementById('research-work')?.scrollIntoView({block:'start'}));
  const setForm=(f:Form)=>edit(s=>({...s,form:f}));
  const choose=(id:string,anchor='')=>{setForm(chooseObject(form,n,id,anchor));close();};
  const load=(f:Form)=>{
    attempt(()=>{materialize(library,f.changes);edit(s=>recordChange(s,f,t('另开版本','Return to version')));close();top();});
  };
  const modify=(change:BranchChange,id?:string)=>{
    attempt(()=>{
      const branch=applyChange(n,change);
      const modified={...form,changes:[...form.changes,change]};
      const selected=chooseObject(modified,branch.network,id??form.objectId,id?'':form.anchor);
      if(form.engine==='formal'&&!id) selected.engine='formal';
      edit(s=>recordChange(s,selected,t('修改定义','Edit definition')+' · '+(d?.title??form.objectId)));
      close();
    });
  };
  const setAlgebra=(input:AlgebraInput,move=false)=>{
    attempt(()=>{
      const base=move?chooseObject(form,n,GROUP):form;
      const change=base.objectId===GROUP&&base.algebra.requireUnit!==input.requireUnit?unitChange(n,input.requireUnit):null;
      if(change)applyChange(n,change);
      const next={...base,algebra:input,changes:change?[...base.changes,change]:base.changes};
      if(change) edit(s=>recordChange(s,next,input.requireUnit?t('恢复右单位律','Restore right identity'):t('删去右单位律','Drop right identity')));
      else setForm(next);
      if(move){close();top();}
    });
  };
  const setGeometry=(g:GeometryInput,move=false)=>{
    attempt(()=>{
      const base=move?chooseObject(form,n,GRADIENT):form;
      const expand=isMetric(base.objectId) && (!declFor(n,PARTS) || g.condition!==base.geometry.condition);
      const ops=expand?metricChanges(n,g.condition):[];
      const next={...base,geometry:g,changes:ops.length?[...base.changes,...ops]:base.changes};
      if(ops.length) edit(s=>recordChange(s,next,t('调整度量条件','Change metric')+' · '+g.condition));
      else setForm(next);
      if(move){close();top();}
    });
  };
  const useInput=(s:Seed,a?:ResearchAsset,fromTrial?:number)=>{
    attempt(()=>{
      const next=a&&snapshot&&fromTrial===undefined?reconstructInput(a,snapshot,form,s,branch):reapplyInput(form,s,n);
      materialize(library,next.changes);
      if(a&&fromTrial!==undefined)next.origin={key:assetKey(a),related:[]};
      edit(prev=>{
        const changed=recordChange(prev,next,t('采用研究输入','Load research input'));
        // The initial trial already belongs to the run. Preserve a side trial
        // explicitly, so a new submission can cite the exact input it reused.
        return fromTrial&&a?{...changed,additions:mergeAssets(changed.additions,[a])}:changed;
      });
      select({from:0,to:0});close();top();
    });
  };
  const showText=(from:number,to:number)=>{
    select({from,to});
    requestAnimationFrame(()=>{draft.current?.focus({preventScroll:true});draft.current?.setSelectionRange(from,to);});
  };
  const insert=()=>{
    const {to}=selection;
    const piece=(to&&study.draft[to-1]!=='\n'?'\n':'')+(d?.source??obj?.title??form.objectId);
    edit(s=>({...s,draft:s.draft.slice(0,to)+piece+s.draft.slice(to)}));
    showText(to,to+piece.length);
  };
  const locate=(r:Run)=>{
    edit(s=>({...s,form:r.form,active:r.id,selectedQuestion:undefined,layout:'split'}));
    close();top();
    if(r.anchor && study.draft===r.anchor.original)showText(r.anchor.from,r.anchor.to);
    else if(r.anchor){setOldRun(r);open('locate');}
    else select({from:0,to:0});
  };
  const start=()=>{
    if(pending)return;
    if(form.engine==='algebra'){
      const goal=selectedGoal(study.draft.slice(selection.from,selection.to));
      if(goal && goal!==form.algebra.goal){suggest(goal);open('interpret');return;}
    }
    void submit(form);
  };
  const submit=async(input:Form)=>{
    if(pending)return;
    setPending(true);setNotice('');
    try{
      const count=Number(budget);
      const next=startRun({...study,form:input,budget:count},branch,selection,locale);
      const snapshots=await listResearchSnapshots().catch(()=>[]);
      if(book.current.current?.study.id!==study.id)return;
      next.links=findReuse(next,snapshots,runtime.checkerSha256);
      edit(s=>{
        const r=currentRun(s);
        const updated=r?.status==='running'&&!r.local?withRun(s,{...r,status:'paused'}):s;
        // A later edit made while opening the index must stay on screen.
        const adjusted=input!==form && s.form===form
          ?recordChange(updated,input,t('采用选段目标','Use selected goal')):updated;
        return addRun({...adjusted,budget:count},next);
      });
      if(modal==='interpret')close();
      requestAnimationFrame(()=>document.getElementById('research-results')?.scrollIntoView({block:'start'}));
    }catch(e){report(e);}finally{setPending(false);}
  };
  const add=(items:ResearchAsset[])=>edit(s=>({...s,additions:mergeAssets(s.additions,items)}));
  const resolve:GradientAction=(trial,result,human)=>attempt(()=>{
    if(!focus)return;
    const record=gradientLedger(study.ledger,focus,trial,result,human);
    edit(s=>({...s,ledger:record.ledger,additions:mergeAssets(s.additions,record.assets)}));
    open('proof');setStatement(record.active);
  });
  const inspect=(c:Capture)=>{
    const {run,trial,finding}=c;
    const [kind,evidence]=findingKind(finding);
    const exp=experimentAsset(run,trial);
    const result=autoVersion('picked-'+trial.key.slice(0,20)+'-'+finding.key,{
      kind,evidence,title:finding.title,body:formatFinding(finding),refs:[assetKey(exp)],source:run.id+' #'+(trial.index+1)});
    if(trial.index) add([exp,result]);
    const a=!trial.index?projectSnapshot(study,runtime.checkerSha256).assets.find(x=>x.id==='result-'+run.id+'-'+finding.key):undefined;
    open('proof',a??result);
  };
  const snapshot=useMemo(()=>['theory','exchange','assets','sources','studio','impact'].includes(modal??'')?projectSnapshot(study,runtime.checkerSha256):undefined,
    [modal,study.id,study.runs,study.active,study.additions,study.title,study.ledger,study.selectedQuestion,runtime.checkerSha256]);
  const integrateCopy=async(next:ResearchSnapshot)=>{
    const current=book.current.current!;
    const before=projectSnapshot(current.study,runtime.checkerSha256);
    if(!snapshot || snapshot.revision!==before.revision)throw new Error(t('本机研究有更新，请重新预览','Study changed. Review the changes again.'));
    let copy=integrate(current.study,before,next,next.title+t(' · 带回',' · Returned'));
    let message=t('已在新分支整合，外部结果待复核。可在研究资产中载入复算。','Integrated in a new branch. Review external results and load inputs from Assets.');
    // Populate only an untouched workspace. Never replace a user's edited
    // mathematical input or implicitly run a returned task.
    if(!before.assets.length && !current.study.draft && !current.study.history.length &&
      fingerprint(current.study.form)===fingerprint(emptyForm())){
      const questions=next.assets.filter(a=>a.kind==='question');
      const experiments=next.assets.filter(a=>a.kind==='experiment');
      const source=questions.find(a=>assetKey(a)===next.questionId) ??
        (questions.length===1?questions[0]:!questions.length&&experiments.length===1?experiments[0]:undefined);
      const seed=source&&replaySeed(source);
      if(source&&seed){
        try{
          const loaded=reconstructInput(source,next,copy.form,seed,materialize(library,copy.form.changes));
          materialize(library,loaded.changes);
          copy=recordChange(copy,loaded,t('载入研究包的起始输入','Load the package input'));
          message=t('已在新分支载入原问题的输入。核对条件后再发起。外部结果均待复核。','The original input is ready in a new branch. Check its conditions before starting. Returned evidence awaits review.');
        }catch{
          message=t('材料已保留。原问题的签名或版本无法在当前分支重建，请在研究资产中查看原件。','Materials preserved. The original signature or version could not be reconstructed. Inspect the source in Assets.');
        }
      }
    }
    await book.insert(copy,library);close();
    book.setNotice(message);
  };
  const createTheory=async(item:ResearchAsset)=>{
    if(!snapshot)return;
    try{
      const fork=forkStudy(study,item.title,snapshot.revision);
      fork.additions=mergeAssets(fork.additions,[item]);
      await book.insert(fork,library);close();
      book.setNotice(t('理论已保存在独立分支，引用仍固定在原版本。','Theory saved in a separate branch with versioned references.'));
    }catch(e){report(e);}
  };
  const changed=useMemo(()=>{
    if(!focus)return false;
    try {return focus.networkVersion!==n.revision || focus.form.objectId!==form.objectId ||
      fingerprint(seedOf(form,n))!==fingerprint(focus.state.input);}
    catch{return true;}
  },[focus,form,n]);
  const layout=(layout:Panel)=>{edit(s=>({...s,layout}));};
  const active=focus?.status==='running' || focus?.local?.status==='running';
  const replay=async(a:ResearchAsset,progress:(completed:number)=>boolean)=>{
    try {
      if(active)throw new Error(t('先暂停当前任务，再重放历史。','Pause the current task before replaying a log.'));
      const log=transcript(a);
      if(!log||!snapshot)return;
      const next=reconstructInput(a,snapshot,form,log.trace[0].seed,branch);
      const prior=recordChange(study,next,t('重放探索','Replay exploration'));
      const run=startRun({...prior,budget:log.budget},materialize(library,next.changes),{from:0,to:0},log.locale);
      run.links=findReuse(run,[snapshot],runtime.checkerSha256);
      const state=await replayTranscript(log,run.state.input,progress);
      if(!progress(state.history.length))return;
      if(book.current.current?.study!==study)throw new Error(t('研究已变化，请重新选择重放记录。','Study changed. Select the log again.'));
      const question=t('复算','Replay')+' · '+run.question;
      edit(()=>addRun(prior,{...run,state,question,status:workRemaining(state)?'paused':'complete'}));
      select({from:0,to:0});close();
      setNotice(t('已独立重放全部输入、结果和待试队列。证明证书仍需本机复核。','All steps and remaining work agree. Certificates still require local replay.'));
      requestAnimationFrame(()=>document.getElementById('research-results')?.scrollIntoView({block:'start'}));
    }catch(e){report(e);}
  };
  const origin=form.origin;
  const sources=useMemo(()=>{
    if(!origin)return;
    const items=projectSnapshot(study,runtime.checkerSha256).assets;
    return {item:items.find(x=>assetKey(x)===origin.key),arguments:relatedArguments(origin.key,items)};
  },[origin,study.runs,study.additions,study.ledger,runtime.checkerSha256]);
  const panel={study,branch,locale,choose,setForm,setAlgebra,setGeometry,openImpact:()=>open('impact'),
    edit:()=>open('definition'),pick:()=>open('objects')};
  const range=study.draft.slice(selection.from,selection.to).trim();
  const titles:Record<WindowName,string>={
    interpret:t('确认选段中的数学目标','Confirm the selected mathematical target'),
    history:t('研究历史与版本比较','History and versions'),objects:t('选择研究对象','Choose a mathematical object'),
    definition:t('改写个人分支','Edit personal branch'),impact:t('影响与证据路径','Impact and evidence'),
    assets:t('研究资产','Research assets'),exchange:t('研究包与工作目录','Packages and directories'),
    studio:t('消化流与发明模式','Digest & invention'),
    sources:t('文献与本机 AI','Literature and local AI'),proof:t('命题、假设与证明','Claims, assumptions and proofs'),
    theory:t('组织理论版本','Organize a theory'),handoff:t('交给本机服务','Continue on this device'),
    choose:t('本机研究库','Local notebooks'),create:t('创建研究','New study'),backup:t('备份与恢复','Backup and restore'),
    links:t('个人数学网络','Personal mathematics network'),locate:t('发起时的原稿','Original submission'),
  };
  const saving={saved:t('已存本机','Saved locally'),saving:t('保存中','Saving'),memory:t('仅本次会话','In memory'),conflict:t('版本冲突','Conflict')}[book.busy];
  return <section className="rr-desk" id="research-work" aria-label={t('新的创造','New creations')}>
    <header className="rr-heading">
      <div className="rr-row">
        <h1>{t('新的创造','New creations')}</h1>
        <button className="rr-status" onClick={()=>open('backup')} title={titles.backup} data-save={book.busy}>
          <Icon name="save" size={13}/>{saving}
        </button>
      </div>
      <div className="rr-row rr-main-actions">
        {runtime.local&&runtime.studio&&<button className="rr-button" data-testid="research-studio" onClick={()=>open('studio')}><Icon name="pen"/>{t('消化流与发明','Digest & invention')}</button>}
        <button className="rr-button" onClick={()=>open('sources')} data-testid="research-sources"><Icon name="book"/>{t('文献与 AI','Literature & AI')}</button>
        <button className="rr-button" onClick={()=>open('assets')} data-testid="research-assets"><Icon name="folder"/>{t('研究资产','Assets')}</button>
        <button className="rr-button" onClick={()=>open('exchange')} data-testid="research-exchange"><Icon name="package"/>{t('打包与带回','Packages')}</button>
        <button className="rr-button" onClick={()=>open('create')} data-testid="new-study"><Icon name="add"/>{t('新研究','New study')}</button>
      </div>
    </header>
    <ObjectRequest book={book}/>
    {book.notice&&!modal&&<div role="status" className="rr-alert rr-row rr-apart">
      <span>{book.notice}</span><button className="rr-icon-button" aria-label={t('关闭提示','Dismiss')} onClick={()=>setNotice('')}><Icon name="close"/></button>
    </div>}
    {['memory','conflict'].includes(book.busy)&&<div className="rr-alert">{t('当前修改尚未写入持久存储，请下载完整备份或另存分支。','Changes are in memory. Save a backup or fork the study.')} <button className="rr-text-button" onClick={()=>open('backup')}>{titles.backup}</button></div>}
    <div className="rr-workspace">
      <div className="rr-toolbar">
        <button className="rr-study" onClick={()=>open('choose')} data-testid="current-study" title={study.title}>
          <Icon name="folder" size={18}/><span>{study.title}</span><Icon name="chevron" size={14}/>
        </button>
        <div className="rr-row">
          <button className="rr-text-button" onClick={()=>open('history')} data-testid="run-history"><Icon name="history"/>{t('历史','History')} {study.runs.length||''}</button>
          <button className="rr-text-button" onClick={()=>open('proof')} data-testid="proof-board"><Icon name="scale"/>{t('假设与证明','Proofs')}</button>
          <Switch<Panel> label={t('工作区布局','Layout')} value={study.layout} change={layout}
            items={[['draft',t('草稿','Draft')],['split',t('并排','Split')],['network',t('网络','Graph')]]}/>
        </div>
      </div>
      <div className="rr-subject rr-row rr-apart">
        <button className="rr-subject-name" data-testid="pick-object" onClick={()=>open('objects')}>
          <span>{t('研究对象','Object')}</span><strong>{d?.title??obj?.title??form.objectId}</strong><Icon name="chevron"/>
        </button>
        <div className="rr-row">
          {form.changes.length>0&&<button className="rr-text-button" onClick={()=>open('history')}>{t('个人改写','Edits')} · {form.changes.length}</button>}
          <button className="rr-button is-primary" data-testid="quick-launch" onClick={start} disabled={pending||active||!d}>
            <Icon name="play"/>{active?t('探索中','Exploring'):range?t('研究选段','Run selection'):t('发起研究','Start research')}
          </button>
        </div>
      </div>
      <div className="rr-panes" data-layout={study.layout}>
        <DraftPane study={study} draft={draft} selection={selection} select={select} update={draft=>edit(s=>({...s,draft}))} insert={insert} locate={locate}/>
        <NetworkPane {...panel}/>
      </div>
      {origin&&sources&&<div className="rr-stack rr-source-input" data-testid="continuation-source">
        <div className="rr-row rr-apart">
          <strong>{t('从此版本继续','Continuing from')} · {sources.item?.title??origin.key}</strong>
          <button className="rr-text-button" onClick={()=>setForm({...form,origin:undefined})}>{t('解除引用，保留输入','Detach, keep input')}</button>
        </div>
        <details className="rr-small-details"><summary>{t('核对原始输入','Inspect the source')} · {origin.key}</summary>
          <div className="rr-expr">{sources.item?.body}</div>
        </details>
        {!!sources.arguments.length&&<div className="rr-checklist">
          <span>{t('一并引用同一问题下的外部论证，保留待复核状态。','Cite related external arguments as unreviewed material.')}</span>
          {sources.arguments.map(a=><label key={assetKey(a)}>
            <input type="checkbox" checked={origin.related.includes(assetKey(a))} onChange={e=>setForm({...form,origin:{
              ...origin,related:e.target.checked?[...origin.related,assetKey(a)]:origin.related.filter(k=>k!==assetKey(a))
            }})}/>{a.title} <small>{assetKey(a)}</small>
          </label>)}
        </div>}
      </div>}
      <InputPane {...panel} selection={selection}/>
      <div className="rr-launch rr-row rr-apart">
        <div className="rr-row">
          <label className="rr-row">{t('探索预算','Budget')}
            <input className="rr-field rr-number" min="1" max={MAX_BUDGET} data-testid="research-budget" value={budget} type="number"
              onChange={e=>limit(e.target.value)}/> {t('轮','steps')}
          </label>
          <span className="rr-muted">{t('主问题优先，兼顾新结构','Main question first, with side branches')}</span>
        </div>
        <div className="rr-row">
          <span className="rr-muted">{range?t('含选段','Selection')+' · '+range.length:t('只提交数学输入','Mathematical input only')}</span>
          <button data-testid="run-input" className="rr-button is-primary" disabled={pending||active||!d} onClick={start}>
            <Icon name="play"/>{focus?t('发起新一轮','New run'):t('开始探索','Explore')}</button>
        </div>
      </div>
    </div>
    {focus&&<Results key={focus.id} run={focus} locale={locale} study={study} engine={engine} runtime={runtime}
      setMode={mode=>edit(s=>({...s,mode}))} useInput={(seed,trial)=>useInput(seed,experimentAsset(focus,trial),trial.index)} history={()=>open('history')} theory={()=>open('theory')}
      handOff={()=>open('handoff')} add={add} inspect={inspect} resolve={resolve}
      examine={(items,a)=>{add(items);open('proof',a);}} openLinks={()=>open('links')} report={report} launch={locate} changed={changed}/>}
    <div className="rr-row rr-foot-links">
      <button className="rr-text-button" onClick={()=>open('backup')}><Icon name="download"/>{t('私人备份与恢复','Private backup')}</button>
      <a href="#open">{t('练习与库内缺口','Exercises and gaps')}</a>
      <a href="#tools">{t('已有工具','Tools')}</a>
      <a href="#lean-verification">{t('Lean 验证','Lean verification')}</a>
    </div>
    {modal&&<Dialog key={modal} title={titles[modal]} close={close} notice={book.notice}
      wide={['exchange','definition','proof','assets','history','sources','studio','impact'].includes(modal)}>
      {modal==='interpret'&&suggested&&<div className="rr-stack">
        <blockquote>{range}</blockquote>
        <p>{t('选段与面板的目标不同。请核对量词和条件。两种选择都保留原文、运算表和当前前提。','The selection suggests another goal. Check the quantifiers and conditions. Both choices preserve the excerpt, table and premises.')}</p>
        <div className="rr-muted">{t('阶数','Order')} {form.algebra.table.length} · {form.algebra.requireUnit?t('要求右单位','Right identity required'):t('不要求右单位','No right identity required')} · {form.algebra.requireAssociative?t('要求结合律','Associativity required'):t('不要求结合律','No associativity required')}</div>
        {[suggested,form.algebra.goal].map((goal,i)=>{
          const algebra={...form.algebra,goal};
          return <div className="rr-stack" key={goal}>
            <strong>{goalText({kind:'algebra',algebra},locale)}</strong>
            <code>{algebraTargets[goal]}</code>
            <button className={'rr-button'+(!i?' is-primary':'')} disabled={pending} data-testid={i?'keep-goal':'accept-goal'}
              onClick={()=>void submit(i?form:{...form,algebra})}>
              {i?t('按面板目标研究','Use the existing goal'):t('按选段目标研究','Use the suggested goal')}
            </button>
          </div>;
        })}
      </div>}
      {modal==='objects'&&<ObjectPicker network={n} selected={form.objectId} choose={choose}/>}
      {modal==='impact'&&<ImpactView form={form} branch={branch} choose={choose}
        questions={snapshot?.assets.filter(a=>a.kind==='question')??[]}
        add={items=>edit(s=>{const q=items.find(a=>a.kind==='question');return {...s,additions:mergeAssets(s.additions,items),
          selectedQuestion:q?assetKey(q):s.selectedQuestion};})}
        edit={(id,node)=>{setForm(chooseObject(form,n,id));open('definition');startAt(node);}}/>}
      {modal==='definition'&&(d?<DefinitionEditor network={n} declaration={d} initialNode={initialNode} onApply={modify} locale={locale}/>:
        <AddToModule network={n} locale={locale} objectId={form.objectId} onApply={modify}/>)}
      {modal==='history'&&<Timeline study={study} locale={locale} locate={locate} load={load}/>}
      {modal==='proof'&&<EvidenceBoard study={study} source={asset} initial={statement} branch={branch} report={report} runtime={runtime} edit={change=>edit(s=>{
        if(s.id!==study.id)return s;
        const ledger=typeof change==='function'?change(s.ledger):change;
        return s.ledger===ledger?s:{...s,ledger};
      })}/>}
      {modal==='assets'&&snapshot&&<AssetsView localReplies={runtime.local&&runtime.studio} previous={study.previousAssets} snapshot={snapshot} add={add} question={selectedQuestion=>edit(s=>({...s,selectedQuestion}))}
        reuse={useInput} replay={replay} review={a=>open('proof',a)} exchange={()=>open('exchange')} build={a=>open('theory',a)}/>}
      {modal==='studio'&&runtime.local&&snapshot&&<Suspense fallback={<p role="status">…</p>}><StudioDesk key={snapshot.projectId} cache={studioCache} snapshot={snapshot} add={add}/></Suspense>}
      {modal==='sources'&&snapshot&&<ResearchSources snapshot={snapshot} onAdd={add}/>}
      {modal==='exchange'&&snapshot&&<ExchangePanel previous={study.previousAssets} snapshot={snapshot} onIntegrate={integrateCopy}/>}
      {modal==='theory'&&snapshot&&<TheoryView snapshot={snapshot} prior={asset} create={createTheory}/>}
      {modal==='links'&&focus&&<PersonalLinks checker={runtime.checkerSha256} run={focus} go={async id=>{try{await book.select(id);close();}catch(e){report(e);}}}/>}
      {(modal==='create'||modal==='choose'||modal==='backup')&&<NotebookView initial={modal} locale={locale} book={book} close={close}/>}
      {modal==='locate'&&oldRun?.anchor&&<div className="rr-stack">
        <p>{t('草稿已变化，保留发起时的原位置。当前草稿不变。','Draft changed. Showing its original range without editing the current draft.')}</p>
        <div className="rr-old-text">{oldRun.anchor.original.slice(0,oldRun.anchor.from)}<mark>{selectedText(oldRun.anchor)}</mark>{oldRun.anchor.original.slice(oldRun.anchor.to)}</div>
      </div>}
      {modal==='handoff'&&focus&&<div className="rr-stack">
        <p>{t('把这次任务的数学输入、已用预算、待试队列及证明材料交给本机 MCS。关闭页面后服务仍会运行。','Send the mathematical input, progress, frontier and proofs to local MCS. It can continue after you close the tab.')}</p>
        <p className="rr-muted">{t('不含草稿或附件。证书由本机 Python 内核复核。取回并保存到浏览器后，服务会清除临时检查点。','Draft and attachments excluded. Python replays certificates locally. The server removes the temporary checkpoint after retrieval and a successful browser save.')}</p>
        <code>{location.origin} · {focus.state.history.length} / {focus.state.budget}</code>
        <button className="rr-button is-primary" data-testid="confirm-local" onClick={()=>{close();void engine.sync('start');}}>{t('确认并接续','Continue locally')}</button>
      </div>}
    </Dialog>}
  </section>;
}
