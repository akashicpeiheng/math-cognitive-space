import { Interpretation } from './Interpretation';
import { useState } from 'react';
import { useWords } from '../research/controls';
import { ResearchReading } from '../research/ResearchReading';
import type { ResearchAsset } from '../research/assets';
import { download,localStudio,messageOf } from './client';
import type { Design,Sheet,Preview } from './types';
import { intoResearch,candidateZip } from './files';

interface Props {sheet:Sheet;preview?:Preview;setPreview:(x:Preview)=>void;add:(a:ResearchAsset[])=>void;design:(s?:Design)=>void}
export function Candidate({sheet,preview:p,setPreview,add,design}:Props){
  const t=useWords();
  const [read,setRead]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
  const [path,setPath]=useState('');
  const create=async()=>{
    if(!read)return;
    setBusy(true);setError('');
    try{
      const preview=await localStudio<Preview>({op:'stage',catalog:sheet.input.catalog,material:sheet.material,
        plan:sheet.plan,study:sheet.study});
      setPreview(preview);
    }catch(e){setError(messageOf(e));}finally{setBusy(false);}
  };
  const stats=p?.ready.structure.cases[0],full=p?.coverage.structure;
  const names:Record<string,string>={
    proved:t('可由命题规则推出','Proved propositionally'),
    refuted:t('仅靠命题结构不足','Needs more than propositional form'),
    undecided:t('未判定','Undecided'),
  };
  return <div className="ms-sheet">
    <h3>{t('本机候选','Local candidate')}</h3>
    <p>{t('重新读取原件，检查语法、类型、引用、构造与来源位置。阅读和推导仍待独立审阅。','Recheck source, typing, references and reconstruction. Interpretation and arguments still need review.')}</p>
    {!p&&<><label className="ms-check">
      <input type="checkbox" data-testid="digest-reviewed" checked={read} onChange={e=>setRead(e.target.checked)}/>
      {t('已逐项查看取材范围、关键歧义和拟公开的文字，仅生成本机候选。','I reviewed the scope, ambiguities and proposed text. Create a local candidate only.')}
    </label>
    <button disabled={!read||busy} className="button primary" onClick={create} data-testid="digest-stage">
      {busy?t('编译与重构中…','Compiling…'):t('核对并生成候选','Check and stage')}</button></>}
    {p&&stats&&full&&<>
      <h3 data-testid="digest-staged">{sheet.plan.title} · {t('待批准','Pending approval')}</h3>
      <div className="ms-stats">
        {[[stats.rootCount,t('新根','New roots')],[stats.reused,t('复用','Reused')],[full.bound,t('带绑定语境','Bound terms')],
          [full.occurrences,t('出现位置','Occurrences')],[full.objects,t('新增对象','Objects')],
          [stats.readings,t('阅读','Readings')],[stats.relations,t('推导','Inferences')]].map(([x,label])=>
          <div key={label}><strong>{x}</strong>{label}</div>)}
      </div>
      {!!stats.reused&&<p>{t('复用声明里的出现位置','Occurrences inside reused statements')} · {full.reusedOccurrences}　{t('补登记的语境表达','Additional scoped terms')} · {full.supplemented}</p>}
      <p>{t('新增尺度分布','New object scales')} · {Object.entries(p.coverage.structure.newScales).map(([k,v])=>k+' '+v).join(' / ')||'—'}</p>
      {!p.coverage.sufficientNewScales&&<p>{t('新增项不足两种尺度。复用范围与覆盖需单独核对。','Fewer than two new scales. Review coverage including reused objects.')}</p>}
      <p>{t('逐项待核','Pending review')} · {p.coverage.pending.length}　{t('请逐条复核原意、量词和证据。','Check source meaning, quantifiers and evidence separately.')}</p>
      <h4>{t('只看命题之间的联结','Propositional structure alone')}</h4>
      {Object.entries(p.ready.connectives.results).map(([k,v])=><p key={k}>{k} · {names[v]??v}</p>)}
      <p className="ms-faint">{t('命题层反例只针对抽去内部结构的推断，图、实数等背景仍须另查。','Propositional countermodels concern the abstraction only. Check the mathematical background separately.')}</p>
      <Interpretation preview={p} plan={sheet.plan}/>
      <details className="ms-fold" open><summary>{t('试读','Reading preview')}</summary><ResearchReading text={sheet.plan.reading}/></details>
      <details className="ms-fold"><summary>{t('逐件查看规范树、引用与证据','Inspect files, canonical terms and evidence')}</summary>
        <label>{t('文件','File')}<select value={path} onChange={e=>setPath(e.target.value)}>
          <option value="">coverage.json</option>{Object.keys(p.files).filter(k=>k!=='coverage.json').map(k=><option key={k}>{k}</option>)}
        </select></label><pre>{p.files[path||'coverage.json']}</pre></details>
      <div className="ms-actions"><button data-testid="digest-download" className="button primary" onClick={()=>{
        try{download(candidateZip(p),p.ready.id+'-candidate.zip');}catch(e){setError(messageOf(e));}
      }}>{t('下载待审候选 ZIP','Download candidate ZIP')}</button>
        <button className="rr-button" data-testid="digest-to-research" disabled={done} onClick={()=>{
          try{add(intoResearch(sheet,p));setDone(true);}catch(e){setError(messageOf(e));}
        }}>{done?t('已加入研究资产','Added to assets'):t('把问题、陈述与推导交给研究台','Continue in research assets')}</button>
      </div>
      {p.studies.map((s,i)=><button key={i} className="ms-example" onClick={()=>design(s)} data-testid={'digest-design-'+i}>
        <strong>{t('审阅与试做','Audit and try')} ↗</strong>{s.challenge}</button>)}
      {!p.studies.length&&<button className="ms-link" onClick={()=>design()}>{t('另拟发明任务','Design an exercise')}</button>}
      <p className="ms-faint">{p.pin}</p>
      <p>{t('候选包按本机现有的版本批准流程进入正式内容。此处不会更改正式库、批准清单或公网。','Use the existing version approval process to admit this package. Staging leaves the catalog and approval list unchanged.')}</p>
    </>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
