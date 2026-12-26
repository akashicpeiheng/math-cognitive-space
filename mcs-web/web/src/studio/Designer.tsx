import { useEffect,useLayoutEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { assetKey,type ResearchAsset,type ResearchSnapshot } from '../research/assets';
import { useWords } from '../research/controls';
import { useI18n } from '../i18n';
import { useProfileContext } from '../state';
import { Workshop } from './Workshop';
import { designAsset,worksheetZip } from './files';
import { revise } from './revision';
import { PathEditor } from './PathEditor';
import { Witnesses } from './Witnesses';
import { designCase,remember } from './Entry';
import { download,localStudio,messageOf,saveData } from './client';
import type { Design,Audit } from './types';

interface Props {
  snapshot:ResearchSnapshot;add:(assets:ResearchAsset[])=>void;
  study?:Design;change:(study:Design)=>void;embedded?:boolean;
}
const standard=['a47','m83','p26'];
export function Designer({study,change,snapshot,add,embedded}:Props) {
  const t=useWords(),{hrefFor}=useI18n(),{profileId}=useProfileContext();
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [json,setJson]=useState(()=>study?JSON.stringify(study,null,2):'');
  const [result,setResult]=useState<{report:Audit;source:Design}>();
  const [play,setPlay]=useState<number>();
  const [selected,setSelected]=useState(0),[notice,setNotice]=useState('');
  const [candidate,setCandidate]=useState(''),[reason,setReason]=useState(''),[signs,setSigns]=useState(''),[bridge,setBridge]=useState('unknown');
  const [alternative,setAlternative]=useState<Audit>();
  const known=snapshot.assets.filter(x=>['mcs-invention/1','mcs-invention/2'].includes((x.data as Design)?.schema));
  const report=result?.source===study?result?.report:undefined;
  const names:Record<string,string>={
    directed:t('在所列候选中指向明确','Directed within listed alternatives'),
    ambiguous:t('另有异类解','Other solutions survive'),unknown:t('证据不足','Undetermined'),
    inconsistent:t('目标也不能通过','Target fails'),
  };
  useLayoutEffect(()=>{setJson(study?JSON.stringify(study,null,2):'');setNotice('');setAlternative(undefined);},[study]);
  useEffect(()=>{
    const key=designCase(study?.id);
    if(key)remember(profileId,key,'teacher-copy');
  },[study?.id,profileId]);
  function edit(patch:Partial<Design>){if(study)change(revise(study,{...study,...patch}));}
  const run=async(fn:()=>Promise<void>)=>{
    setError('');setNotice('');setBusy(true);
    try{await fn();}catch(e){setError(messageOf(e));}finally{setBusy(false);}
  };
  const check=async(value:Design,install=false)=>{
    const report=await localStudio<Audit>({op:'audit',study:value,budget:8192});
    if(install){setSelected(0);change(value);}
    setResult({report,source:value});
  };
  const choose=(key:string)=>run(async()=>{
    const v=await localStudio<Design>({op:'design',key});
    await check(v,true);
  });
  const attempt=()=>({id:candidate,why:reason,bridge,witnesses:{once:signs}});
  const labels=(s:string[])=>s.map(k=>study?.tasks.find(x=>x.id===k)?.title??k).join('、')||'∅';
  const q=study?.tasks[selected]??study?.tasks[0];
  if(study&&report&&play!==undefined)return <Workshop name={'test-'+report.version} study={study}
    version={report.version} route={play} practice leave={()=>setPlay(undefined)}/>;
  return <section className="ms-design" data-testid="studio-designer">
    <div className="ms-bar">
      <h3>{t('发明题设计','Exercise design')}</h3>
      <Link to={hrefFor('/invent')}>{t('独立作答入口','Start without answers')} ↗</Link>
    </div>
    {!embedded&&<>
      <p>{t('这里含参照定义与解答。打开案例会把本档案中对应的练习记作再构造。','This editor reveals answers. Opening a case marks it as reconstruction for this profile.')}</p>
      <div className="ms-actions">
        <button className="rr-button" data-testid="design-new" disabled={busy} onClick={()=>run(async()=>{
          await check(await localStudio<Design>({op:'blank'}),true);
        })}>{t('从一个问题新建','New from a question')}</button>
        {standard.map((s,i)=>
        <button className="rr-button" key={s} disabled={busy} data-testid={'design-'+s}
          onClick={()=>choose(s)}>{[t('Fréchet 全导数','Fréchet derivative'),t('梯度','Gradient'),t('李代数','Lie algebra')][i]}</button>)}</div>
      {known.length>0&&<label>{t('从现有研究资产继续','Resume a research asset')}
        <select value="" onChange={e=>{
          const entry=known.find(x=>assetKey(x)===e.target.value);
          if(entry)run(()=>check(entry.data as Design,true));
        }}><option value="">—</option>{known.map(x=><option key={assetKey(x)} value={assetKey(x)}>{x.title}</option>)}</select></label>}
      <label>{t('导入发明材料 JSON','Open an invention JSON file')}
        <input type="file" accept=".json" onChange={e=>{
          const f=e.target.files?.[0];e.target.value='';if(f)run(async()=>check(JSON.parse(await f.text()),true));
        }}/></label>
    </>}
    {study&&q&&<>
      <section className="ms-sheet">
        <label>{t('起点问题','Starting question')}<input value={study.challenge} onChange={e=>edit({challenge:e.target.value})}/></label>
        <details className="ms-fold">
          <summary>{t('手头的工具、参照定义与隐藏词','Tools, answer and hidden terms')}</summary>
          {(['background','guard','source','motivation','answer'] as const).map((k,i)=>
            <label key={k}>{[t('已有工具，每行一项','Available tools, one per line'),t('先隐藏这些词或公式，每行一条','Hide these terms or formulas, one per line'),
              t('可核验的依据','Source'),t('现代重构的动机','Modern reconstruction'),t('对照稿与解答','Definition and solution')][i]}
              <textarea rows={i===4?8:3} value={k==='background'||k==='guard'?study[k].join('\n'):study[k]??''}
                onChange={e=>edit({[k]:k==='background'||k==='guard'?e.target.value.split('\n'):e.target.value})}/>
            </label>)}
        </details>
        <label>{t('修改一项试验','Edit a task')}
          <select value={study.tasks.indexOf(q)} onChange={e=>setSelected(Number(e.target.value))}>{study.tasks.map((x,i)=>
            <option key={x.id} value={i}>{i+1}. {x.title} · {x.id}</option>)}</select></label>
        {(['ask','purpose','hints','title'] as const).map((k,i)=><label key={k}>{[t('题面','Prompt'),t('这一步有什么用','Purpose'),t('提示，每行一条','Hints, one per line'),t('这项试验的标题','Task title')][i]}
          <textarea rows={i===0?4:2} value={k==='hints'?q.hints.join('\n'):q[k]} onChange={e=>{
            const next=k==='hints'?e.target.value.split('\n'):e.target.value;
            edit({tasks:study.tasks.map(task=>task===q?{...q,[k]:next}:task)});
          }}/></label>)}
        <PathEditor study={study} column={study.tasks.indexOf(q)} commit={(value,focus)=>{
          if(study!==value)change(value);
          setSelected(focus);
        }}/>
        <Witnesses study={study} column={study.tasks.indexOf(q)} apply={choices=>edit({choices})}/>
        <label>{t('迁移题','Transfer question')}<textarea value={study.transfer} rows={3} onChange={e=>edit({transfer:e.target.value})}/></label>
        <details className="ms-fold">
          <summary>{t('完整设计稿 · 修改路线、先修、候选和解答','Full design · Routes, prerequisites, alternatives and answer')}</summary>
          <pre>{study.tasks.map((x,i)=>(i+1)+'. '+x.id).join('  ')}</pre>
          <textarea aria-label="JSON" rows={14} value={json} data-testid="design-json" onChange={e=>setJson(e.target.value)}/>
          <button className="ms-link" disabled={busy} onClick={()=>run(()=>check(revise(study,JSON.parse(json)),true))}>{t('核对并应用完整设计稿','Validate and apply JSON')}</button>
        </details>
        <div className="ms-actions">
          <button className="button primary" data-testid="design-check" disabled={busy} onClick={()=>run(()=>check(study))}>
            {t('按路线检查','Audit each route')}</button>
          <button className="ms-link" onClick={()=>saveData(study,'design.json')}>{t('保存设计稿','Save design')}</button>
          {report&&<button className="ms-link" onClick={()=>run(async()=>{
            add([designAsset(study,report.version)]);setNotice(t('已加入本研究的资产。','Added to this study.'));
          })}>{t('存为教师研究资产','Add teacher asset')}</button>}
        </div>
        {!report&&<p className="ms-faint">{t('修改后请重核判定行、解答和隐藏词。程序只检查已列材料。','Check the witness rows, answer and hidden words after edits.')}</p>}
      </section>
      {report&&<>
        <h3>{t('同一个实现能否贯穿全程','One fixed implementation across tasks')}</h3>
        <p className="ms-faint">{t('每个字符对应原任务表中的一项。+ 表示通过，− 表示失败，? 表示待查。分类和每格的数学依据另行审阅。','Each character is a task. + passes, − fails, ? is open. Review the evidence for every cell.')}</p>
        <details className="ms-fold"><summary>{t('查看判定表与依据','Witness matrix and reasons')}</summary>
          <ol>{study.tasks.map(a=><li key={a.id}>{a.title} · {a.id}</li>)}</ol>
          {study.choices.map(c=><div className="ms-line" key={c.id}><strong>{c.id} · {c.bridge}</strong>
            {Object.entries(c.witnesses).map(([k,v])=><pre key={k}>{k}　{v}</pre>)}{c.why}</div>)}
        </details>
        {report.routes.map((r,i)=><section key={r.route} className="ms-sheet">
          <h3>{String.fromCharCode(65+i)}　{names[r.result.status]}</h3>
          <p>{labels(study.routes[i].order)}</p>
          <p className="ms-faint">{t('确定通过','Pass')}　{r.result.witnesses.join(' · ')||'—'}</p>
          {!!(r.result.unclassified.length+r.result.unresolved.length)&&<p>{t('证据或分类待查','Open')}　{[...r.result.unclassified,...r.result.unresolved].join(' · ')}</p>}
          <p>{r.bases.complete?t('包含极小且满足先修的任务组','Minimal prerequisite-closed sets'):t('预算已尽，仅列已找到的组','Partial results')}</p>
          <ol>{r.bases.minimal.map((m,j)=><li key={j}>{labels(m)}</li>)}</ol>
          <details className="ms-fold"><summary>{t('删去一项，哪些方案会回来','Delete a task and check alternatives')}</summary>
            {r.deletion.map(d=><p key={d.drop}>{labels(d.removed)} → {names[d.result.status]} {d.result.competitors.join(' / ')}</p>)}
          </details>
          <p className="ms-faint">{t('先核对提示和同义改写是否泄题。下载包分题面、提示、迁移三份，可依次发放。','Check hints and paraphrases for spoilers. Give out the tasks, hints and transfer separately.')}</p>
          <div className="ms-actions">
          <button className="rr-button" disabled={busy} data-testid={'design-send-'+i} onClick={()=>run(async()=>{
            const files=await localStudio<Record<string,string>>({op:'worksheet',study,route:i});
            download(worksheetZip(files),'practice-'+(i+1)+'.zip');
          })}>{t('下载无答案题包','Download handouts')}</button>
          <button className="rr-button" data-testid={'design-try-'+i} onClick={()=>setPlay(i)}>{t('只看题面试做','Try the learner view')}</button></div>
        </section>)}
        <details className="ms-fold"><summary>{t('遇到另一种定义','Test a new definition')}</summary>
          <p>{t('先按实际用途逐项检验。只有证明可以换用时才标为同类。含有问号的行可以先留下。','Check each use. Classify as equivalent only after proving the comparison.')}</p>
          <div className="ms-pair">
            <label>{t('新编号','New ID')}<input value={candidate} onChange={e=>{setAlternative(undefined);setCandidate(e.target.value);}}/></label>
            <label>{t('判定行','Witness row')} · {study.tasks.length}<input value={signs} placeholder={'?'.repeat(study.tasks.length)} onChange={e=>{setAlternative(undefined);setSigns(e.target.value);}}/></label>
          </div>
          <label>{t('与目标的关系','Relation to target')}<select value={bridge} onChange={e=>{setAlternative(undefined);setBridge(e.target.value);}}>
            <option value="unknown">{t('待查','Open')}</option><option value="same">{t('已证可换','Equivalent')}</option><option value="different">{t('已区分','Different')}</option></select></label>
          <label>{t('构造与检验依据','Construction and evidence')}<textarea value={reason} onChange={e=>{setAlternative(undefined);setReason(e.target.value);}}/></label>
          <button className="rr-button" onClick={()=>run(async()=>setAlternative(await localStudio<Audit>({op:'audit',study,proposal:attempt(),budget:8192})))}>
            {t('在副本上复算','Recompute on a copy')}</button>
          {alternative&&<>{alternative.routes.map(r=><p key={r.route}>{r.route} · {names[r.result.status]} {r.result.competitors.join(', ')}</p>)}
            <button className="ms-link" onClick={()=>edit({choices:[...study.choices,attempt()]})}>{t('把新定义加入本稿','Keep alternative in this draft')}</button></>}
        </details>
      </>}
    </>}
    {busy&&<p role="status">{t('检查中…','Checking…')}</p>}
    {!!error&&<p role="alert">{error}</p>}
    {!!notice&&<p role="status">{notice}</p>}
  </section>;
}
