import { useMemo,useState } from 'react';
import {
  type Trial,type Finding,type Seed,addBudget,prioritize,replayTrial,visibleTrial,criticalTrial,isRelevantFinding,workRemaining,MAX_BUDGET,
} from '../../../shared/research-run.mjs';
import { fingerprint } from '../../../shared/research-logic.mjs';
import { type Run,type Mode, type Study,selectedText } from './study';
import { verifiedTrial } from './evidence';
import { type ResearchAsset } from './assets';
import { type Runtime } from './useNotebook';
import { type useEngine,verifyProof } from './useEngine';
import { type Lang } from './branch';
import { conditions,seedText,trialSummary,experimentAsset,formatFinding } from './projection';
import { Icon,useWords,Switch,dateLabel,message } from './controls';
import { AlgebraResult } from './AlgebraLab';
import { GeometryResult } from './GeometryLab';
import { trialLabel,explainModel } from './trial-display';
import { SampleMap } from './SampleMap';
import { Consequences,Linearity,type GradientAction } from './FollowupPanels';

type Engine=ReturnType<typeof useEngine>;
export interface Capture{run:Run;finding:Finding;trial:Trial}
type Props={study:Study;run:Run;locale:Lang;engine:Engine;runtime:Runtime;
  setMode:(mode:Mode)=>void;useInput:(input:Seed,from:Trial)=>void;history:()=>void;theory:()=>void;handOff:()=>void;
  add:(assets:ResearchAsset[])=>void;inspect:(c:Capture)=>void;openLinks:()=>void; report:(error:unknown)=>void;
  examine:(items:ResearchAsset[],a:ResearchAsset)=>void;resolve:GradientAction;
  launch:(r:Run)=>void;changed:boolean};
function proofTitle(f:Finding,t:ReturnType<typeof useWords>){
  return ({
    finite:t('有限检验','Finite test'),definition:t('定义','Definition'),proof:t('论证待核','Argument'),
    counterexample:t('反例','Counterexample'),observation:t('观察','Observation'),question:t('问题','Question'),
    conjecture:t('猜想','Conjecture'),analogy:t('类比','Analogy'),gap:t('待查','Open'),
  })[f.kind];
}

function Progress({run,engine,runtime,report,handOff}:Props) {
  const t=useWords();
  const {state:s,status,local}=run;
  const {sync,syncing,patch}=engine;
  const [extra,setExtra]=useState(12);
  const running=status==='running'||local?.status==='running';
  const left=s.budget-s.history.length;
  const scheduled=s.queue.length;
  const done=!workRemaining(s);
  const where=local?t('本机服务','Local server'):t('浏览器','Browser');
  const action=local?.status??status;
  const wording={
    paused:t('已暂停','Paused'),running:t('计算中','Running'),stopped:t('已停止','Stopped'),
    pending:t('正在交接','Transferring'),interrupted:t('已中断','Interrupted'),
    complete:scheduled?t('本轮预算已用完','Budget spent'):t('当前队列已检查完','Queue exhausted'),
  }[action];
  return <div className="rr-progress">
    <div className="rr-row rr-apart">
      <div className="rr-row" role="status">
        <strong data-testid="research-status">{where} · {wording}</strong>
        <span className="rr-mono" data-testid="run-count">{s.history.length} / {s.budget}</span>
        <span className="rr-muted">{scheduled} {t('项待试','queued')}</span>
      </div>
      <div className="rr-row">
        {!local && <>
          {!done && <button className="rr-button" data-testid="toggle-run" onClick={()=>patch(run,{status:running?'paused':'running'})}>
            <Icon name={running?'pause':'play'}/>{running?t('暂停','Pause'):t('继续','Resume')}</button>}
          {!done && status!=='stopped'&&<button className="rr-button" onClick={()=>patch(run,{status:'stopped'})}><Icon name="stop"/>{t('停止','Stop')}</button>}
          {scheduled>0 && s.budget<MAX_BUDGET && !running && <div className="rr-row">
            <input className="rr-field rr-number" type="number" min="1" max={MAX_BUDGET-s.budget} aria-label={t('追加轮数','Extra steps')}
              value={extra||''} onChange={e=>setExtra(Number(e.target.value))}/>
            <button className="rr-button" onClick={()=>{try{patch(run,{state:addBudget(s,extra),status:'running'});}catch(e){report(e);}}}>
              {t('追加并继续','Extend and run')}</button>
          </div>}
          {runtime.local && !running && <button className="rr-button" data-testid="to-local" onClick={handOff}>{t('交给本机','Run locally')}</button>}
        </>}
        {local && <>
          <button className="rr-button" disabled={syncing||!runtime.local} onClick={()=>sync('read')}>{t('刷新进度','Refresh')}</button>
          {action!=='complete' && <button className="rr-button" disabled={syncing||!runtime.local}
            onClick={()=>sync(action==='pending'?'start':running?'pause':'resume')}>{action==='pending'?t('重试交接','Retry'):running?t('暂停本机','Pause server'):t('继续计算','Resume')}</button>}
          <button className="rr-button is-primary" disabled={syncing||!runtime.local} data-testid="return-browser" onClick={()=>sync('return')}>{t('取回浏览器','Return to browser')}</button>
          {(engine.lost||!runtime.local)&&<button className="rr-button" onClick={()=>patch(run,{local:undefined,status:'paused'})}>{t('保留最后收到的副本','Keep last copy')}</button>}
        </>}
      </div>
    </div>
    <progress className="rr-progress-bar" aria-label={t('预算消耗','Budget spent')} value={s.history.length} max={s.budget}/>
    {local&&(engine.lost||!runtime.local)&&<div className="rr-alert">{t('暂时无法联系原服务。仅保留副本可能让两处计算分开。','Original service unreachable. Keeping a copy can leave two independent jobs.')}</div>}
    {scheduled>0&&<details className="rr-small-details">
      <summary>{t('下一步与预算','Frontier and budget')} · {left} {t('轮可用','steps left')}</summary>
      <p className="rr-muted">{t('每轮检查一个输入及其有限邻域。优先当前问题，按反例和剩余预算穿插新构造。最多保留 96 项待试。','One input and its bounded neighbourhood per step. Current problem first, with side branches based on findings and budget. Frontier limit 96.')} {s.deferred>0 && t('队列外提议','Proposals past this limit')+' · '+s.deferred}</p>
      <div className="rr-frontier">{[...s.queue].sort((a,b)=>Number(b.key===s.priority)-Number(a.key===s.priority)).map(w=><div className="rr-row rr-apart" key={w.key}>
        <span>{w.parent!==null?'#'+(w.parent+1)+' → ':''}{trialLabel(w,t)}<small> · {w.lane==='main'?t('主问题','Main'):t('旁支','Side')}</small></span>
        {!local && <button className="rr-text-button" onClick={()=>patch(run,{state:prioritize(s,w.key),status:'paused'})}>
          {s.priority===w.key?t('优先','First'):t('优先试','Prioritize')}</button>}
      </div>)}</div>
    </details>}
  </div>;
}

function ProofView({trial,run,engine,runtime,report}:Props&{trial:Trial}){
  const t=useWords(),[busy,setBusy]=useState(false),proof=trial.proof;
  if(!proof)return null;
  const result=verifiedTrial(trial,runtime.checkerSha256);
  const receipt=trial.receipt;
  const check=async()=>{
    if(!trial.seed.problem || !proof.bundle) return;
    setBusy(true);
    try{
      const receipt=await verifyProof(runtime,trial.seed.problem,proof.bundle);
      engine.keepReceipt(run,trial,receipt);
    }catch(e){report(e);}finally{setBusy(false);}
  };
  return <div className="rr-stack rr-proof" data-testid="proof-view">
    <div className="rr-row rr-apart"><strong>{result?t('此推导已通过本机内核','Derivation replayed locally'):
      proof.bundle?t('已构造候选推导','Candidate derivation'):t('未获得证明','No proof found')}</strong>
      {!!proof.bundle && runtime.local && !run.local && <button className="rr-button" data-testid="replay-proof"
        disabled={busy||run.status==='running'} onClick={check}>{busy?t('核验中','Verifying'):t('本机复核证书','Verify locally')}</button>}</div>
    <div className="rr-expr">{trial.seed.problem?.goal}</div>
    <span className="rr-muted">{proof.reason} {proof.bundle?t('开放假设仍须另证。','Open hypotheses require independent proofs.'):null}
      {proof.bundle&&!runtime.local?t('证书需要本机 Python 内核复核。','Replay requires the local Python kernel.'):null}</span>
    {proof.used.map(id=><div key={id}>{id} · {trial.seed.problem?.hypotheses?.find(h=>h.id===id)?.formula}</div>)}
    {receipt && <div className={result?'rr-ok':'rr-alert'} data-testid="proof-receipt">
      {receipt.status} · {receipt.checker} · {receipt.ranAt} {receipt.message}
      {!result&&receipt.status==='passed'&&t('保留历史记录，当前环境未确认。','Historical receipt, unconfirmed in this environment.')}
    </div>}
    {proof.steps && <details className="rr-small-details">
      <summary>{t('逐步查看推导','Inspect derivation')} · {proof.steps.length}</summary>
      {proof.steps.map(step=><div className="rr-step" key={step.id}><strong>{step.id}</strong>
        <span>{step.conclusion}<small>{step.rule} · {step.premises.join(' + ')}</small></span></div>)}
      <code>{proof.digest}</code><small>{receipt?.checkerSha256}</small>
    </details>}
  </div>;
}
function Detail({trial,...props}:Props&{trial:Trial}) {
  const {run,inspect,useInput,add,locale}=props;
  const t=useWords();
  const [notice,setNotice]=useState('');
  const [replayed,setReplayed]=useState<Trial>();
  const view=replayed??trial;
  const replay=()=>{
    try{
      const next=replayTrial(trial,run.state.locale);
      const same=fingerprint([next.facts,next.proof?.digest,next.model])===fingerprint([trial.facts,trial.proof?.digest,trial.model]);
      setReplayed({...next,findings:[...trial.findings.filter(f=>f.rule),...next.findings]});
      setNotice(same?t('复算结果一致。推导仍按证书核验。','Recomputed values match. Proofs require certificate replay.'):t('结果不同，请复核输入与环境。','Different result. Review inputs and environment.'));
    }catch(e){setNotice(message(e));}
  };
  const model=useMemo(()=>explainModel(run,view),[run,view]);
  const ordered=useMemo(()=>view.findings.filter(f=>f.key!=='finite-interpretation').sort((a,b)=>Number(isRelevantFinding(b,trial))-Number(isRelevantFinding(a,trial))),[trial,view]);
  return <div className="rr-detail rr-stack" data-testid="trial-detail">
    <div className="rr-row rr-apart">
      <strong>{'#'+(trial.index+1)} · {trialLabel(trial,t)}</strong>
      <div className="rr-row">
        <button className="rr-text-button" onClick={replay}>{t('复算','Replay')}</button>
        {trial.index>0 && <button className="rr-text-button" onClick={()=>{add([experimentAsset(run,trial)]);setNotice(t('已保留这个输入与结果','Saved this input and result'));}}>{t('加入资产','Keep as asset')}</button>}
        <button className="rr-text-button" onClick={()=>useInput(trial.seed,trial)}>{t('用此输入继续','Reuse input')} <Icon name="arrow" size={13}/></button>
      </div>
    </div>
    {notice&&<span className="rr-muted" role="status">{notice}</span>}
    {trial.step==='algebra'&&trial.seed.problem&&trial.findings.filter(f=>f.key==='table-formal').map(f=>
      <details className={'rr-small-details'+(f.kind==='gap'?' rr-warning':'')} key={f.key} open={f.kind==='gap'}>
        <summary>{t('形式检验','Formal test')} · {f.title}</summary>
        <div className="rr-expr">{trial.seed.problem?.goal}</div>
        <p>{f.detail!==trial.seed.problem?.goal?f.detail:''} {f.witness?.join(' · ')}</p>
      </details>)}
    {trial.error?<div className="rr-alert">{trial.error}</div>:
      trial.step==='algebra' && trial.seed.kind==='algebra'?<AlgebraResult value={trial.seed.algebra} locale={locale} onUse={algebra=>useInput({kind:'algebra',algebra},trial)}/>:
      trial.step==='geometry' && trial.seed.kind==='geometry'?<GeometryResult value={trial.seed.geometry} locale={locale} onUse={geometry=>useInput({kind:'geometry',geometry},trial)}/>:
      <ProofView {...props} trial={trial}/>}
    {view.model&&view.findings.filter(f=>f.key==='finite-interpretation').map(f=>
      <section className="rr-stack rr-interpret" key={f.key} data-testid="interpretation" data-status={view.model!.status}>
        <h3>{f.title}</h3>
        {!!model?.bindings.length&&<strong>{model.bindings.join('， ')}</strong>}
        <p className="rr-muted">{f.detail}</p>
        <div className="rr-expr">{f.witness?.join('\n')}</div>
        {model?.input&&<div className="rr-row">
          <span>{t('同一张表已按原公式独立求值。','The table independently falsifies this formula.')}</span>
          <button className="rr-button" data-testid="model-to-table" onClick={()=>useInput(model.input!,trial)}>
            {t('在运算表中继续','Continue with this table')}</button>
        </div>}
      </section>)}
    {!trial.error&&trial.step==='geometry'&&<Linearity trial={trial} run={run} add={add} resolve={props.resolve}/>}
    <details className="rr-small-details"><summary>{t('背景、输入与构造记录','Background, input and construction')}</summary>
      <p>{trial.parent===null?t('原输入','Submitted input'):'#'+(trial.parent+1)+' → '+trial.label}</p>
      <div className="rr-expr">{conditions(trial.seed,run.state.locale)}{'\n'}{seedText(trial.seed)}</div>
      <code>{trial.key}</code>
    </details>
    <div className="rr-findings">
      <h4>{t('逐条依据','Evidence')} · {ordered.length}</h4>
      {ordered.map(f=><details className="rr-finding" key={f.key} id={'finding-'+f.key} data-kind={f.kind}>
        <summary><span className="rr-evidence-label">{proofTitle(f,t)}</span><span>{f.title}</span></summary>
        <div className="rr-stack rr-finding-body">
          {f.premises?.length && <div className="rr-muted">{t('前提','Premises')} · {f.premises.join(' · ')}</div>}
          <p>{f.detail}</p>
          {f.witness?.length ? <div className="rr-expr">{f.witness.join('\n')}</div>:null}
          {f.uses?.length?<div className="rr-row">{t('用到','Uses')}{f.uses.map(k=>{
            const parent=ordered.find(a=>a.key===k);
            return parent?<button key={k} className="rr-text-button" onClick={()=>{
              const el=document.getElementById('finding-'+k) as HTMLDetailsElement|null;
              if(el) {el.open=true;el.scrollIntoView({block:'nearest'});}
            }}>{parent.title}</button>:<span key={k}>{k} · {t('复算查看','Replay to inspect')}</span>;
          })}</div>:null}
          <button className="rr-text-button" onClick={()=>inspect({run,trial,finding:f})}>{t('作为命题或假设继续','Use as a statement or hypothesis')} <Icon name="arrow"/></button>
        </div>
      </details>)}
    </div>
  </div>;
}

function Conjectures({run,go,inspect}:{run:Run;go:(index:number)=>void;inspect:Props['inspect']}) {
  const t=useWords(),history=run.state.history;
  const [filter,show]=useState('all');
  const observations=useMemo(()=>{
    const latest=new Map<string,Capture>();
    const changes=new Map<string,Capture>();
    const signature=(f:Finding)=>[...f.rule!.premises.slice().sort(),f.rule!.conclusion].join('/');
    for(const trial of history)for(const finding of trial.findings)if(finding.rule){
      const item={run,trial,finding};
      const id=signature(finding);
      if(finding.kind==='counterexample'&&latest.has(id))changes.set(id,latest.get(id)!);
      latest.set(id,item);
    }
    const rank=(c:Capture)=>c.finding.key.startsWith('test-repair')?0:c.finding.kind==='counterexample'?1:2;
    return [...latest.values()].map(c=>({...c,previous:changes.get(signature(c.finding)),
      state:c.finding.kind==='counterexample'?'refuted':c.finding.key.startsWith('test-repair')?'repair':'open'}))
      .sort((a,b)=>rank(a)-rank(b)||b.trial.index-a.trial.index);
  },[run,history]);
  if(!observations.length)return null;
  const [lead]=observations,rows=observations.filter(o=>filter==='all'||o.state===filter);
  const names:Record<string,string>={all:t('全部','All'),open:t('待证','Open'),refuted:t('已推翻','Refuted'),repair:t('修正待证','Revised')};
  return <details className="rr-discoveries" data-testid="conjecture-track">
    <summary>
      <span>{t('猜想与修正','Conjectures')} · {observations.length}</span>
      <strong>{lead.finding.title}</strong>
      <span>{names[lead.state]} · #{lead.trial.index+1}</span>
    </summary>
    <div className="rr-stack">
      <div className="rr-row rr-apart">
        <span className="rr-muted">{t('逐项核对前件。有限样本可以推翻推广，保留下来的猜想仍需证明。','Inspect premises by example. A finite countermodel refutes a universal claim. Surviving conjectures need proof.')}</span>
        <select aria-label={t('按猜想状态查看','Conjecture status')} className="rr-field" value={filter} onChange={e=>show(e.target.value)}>
          {Object.entries(names).map(([k,label])=><option key={k} value={k}>{label} · {k==='all'?observations.length:observations.filter(o=>o.state===k).length}</option>)}
        </select>
      </div>
      <div className="rr-discovery-list" role="list">
        {rows.map(({trial,finding:f,state,previous})=>{
          const prior=f.rule!.respondsTo;
          const original=state==='repair'&&prior!==undefined&&history[prior]?.findings.find(h=>h.kind==='counterexample'&&h.rule?.conclusion===f.rule?.conclusion&&
            h.rule!.premises.every(p=>f.rule?.premises.includes(p)));
          return <article role="listitem" key={f.key} data-state={state}>
            <div className="rr-row rr-apart">
              <strong>{f.title}</strong><span>{names[state]}</span>
            </div>
            {original&&<div>{t('修正了','Revises')} <button className="rr-text-button" onClick={()=>go(prior!)}>{original.title} · #{prior!+1}</button></div>}
            <div className="rr-muted">{f.premises?.join(' · ')}　{f.detail}</div>
            <div className="rr-row">
              {previous&&<button className="rr-text-button" onClick={()=>go(previous.trial.index)}>{t('原猜想','Proposal')} #{previous.trial.index+1}</button>}
              {state==='refuted'&&<button className="rr-text-button" onClick={()=>go(trial.index)}>{t('看反例','Show counterexample')} #{trial.index+1}</button>}
              <small>{t('满足前件的样本','Antecedent satisfied')}</small>
              {f.rule!.basis.map(i=><button className="rr-text-button" key={i} onClick={()=>go(i)}>#{i+1}</button>)}
              <button className="rr-text-button" onClick={()=>inspect({trial,finding:f,run})}>{t('纳入核对','Review')}<Icon name="arrow" size={14}/></button>
            </div>
          </article>;
        })}
      </div>
    </div>
  </details>;
}

export function Results(props:Props) {
  const {run,locale,study,setMode,history,theory,openLinks,changed}=props,t=useWords();
  const [index,select]=useState(0);
  const {state}=run,items=state.history;
  const shown=items.filter(h=>visibleTrial(h,study.mode,state.input));
  const critical=items.filter(h=>criticalTrial(h,state.input));
  const [limit,setLimit]=useState(28);
  const focused=items[index];
  const go=(i:number)=>{
    select(i);
    requestAnimationFrame(()=>document.querySelector('.rr-detail')?.scrollIntoView({block:'start'}));
  };
  const secondary=shown.filter(h=>h.index!==0);
  return <section className="rr-results" id="research-results">
    <header className="rr-row rr-apart">
      <div><button className="rr-text-button" onClick={history}><Icon name="history"/>{t('研究记录','Run history')} · {dateLabel(run.at,locale)}</button>
        <h2>{run.question}</h2></div>
      <div className="rr-row">
        <button className="rr-button" onClick={openLinks}><Icon name="graph"/>{t('个人关联','Personal links')} · {run.links.length}</button>
        <button className="rr-button" onClick={theory} data-testid="organize-theory"><Icon name="branch"/>{t('建立理论','Build theory')}</button>
      </div>
    </header>
    {changed && <div className="rr-alert" data-testid="stale-results">{t('输入已经改变。下方仍显示发起时的版本，再次发起会保留两次记录。','Inputs changed. The results below belong to the original revision. Run again to keep both.')}</div>}
    {run.anchor && <details className="rr-small-details"><summary>{t('当时的选段','Submitted range')} · {run.anchor.from}–{run.anchor.to}</summary><blockquote>{selectedText(run.anchor)}</blockquote></details>}
    <Progress {...props}/>
    <div className="rr-results-top rr-row rr-apart">
      <Switch<Mode> label={t('探索呈现方式','Progress display')} items={[['focus',t('专注研究','Focus')],['selected',t('精选发现','Highlights')],['all',t('完整探索','All trials')]]} value={study.mode} change={setMode}/>
      <span className="rr-muted">{t('显示','Shown')} {shown.length} / {items.length}</span>
    </div>
    {critical.length>0&&<div className="rr-alert rr-row" data-testid="critical-evidence">
      <strong>{t('反例与受影响的推断','Counterexamples to review')} · {critical.length}</strong>
      {critical.slice(0,8).map(h=><button className="rr-text-button" key={h.key} onClick={()=>select(h.index)}>#{h.index+1}</button>)}
      {critical.length>8 && <details><summary>{t('全部反例','All counterexamples')}</summary>{critical.slice(8).map(h=>
        <button className="rr-text-button" key={h.key} onClick={()=>select(h.index)}>#{h.index+1}</button>)}</details>}
    </div>}
    {study.mode!=='focus'&&<Conjectures run={run} inspect={props.inspect} go={go}/>}
    <Consequences run={run} add={props.add} examine={props.examine} go={go}/>
    {study.mode!=='focus'&&items.length>1&&state.input.kind!=='formal'&&
      <SampleMap run={run} add={props.add} go={go}/>}
    {items.length>0&&<div className="rr-run-grid">
      <nav className="rr-run-nav" aria-label={t('已试方向','Tests')}>
        {[items[0],...secondary.slice(0,limit)].map(h=><button key={h.key} data-trial={h.index} aria-current={index===h.index}
          onClick={()=>select(h.index)}>
          <small>#{h.index+1} · {h.lane==='main'?t('主问题','Main'):t('旁支','Side')} {h.parent!==null?'← #'+(h.parent+1):''}</small>
          <span>{trialLabel(h,t)}</span>
          <small>{trialSummary(h,state.locale)}</small>
        </button>)}
        {secondary.length>limit&&<button onClick={()=>setLimit(n=>n+50)}>{t('查看更多','Show more')}</button>}
      </nav>
      {focused && <Detail {...props} key={focused.key} trial={focused}/>}
    </div>}
  </section>;
}
