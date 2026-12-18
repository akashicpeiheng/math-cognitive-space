import {useMemo,useState, type RefObject} from 'react';
import {Link} from 'react-router-dom';
import {useI18n} from '../i18n';
import {ResearchReading} from './ResearchReading';
import { analyzeRightUnit } from '../../../shared/research-network.mjs';
import { type Seed,type AlgebraInput,type GeometryInput } from '../../../shared/research-run.mjs';
import { type Branch,type Form,type Lang,declFor,GROUP,GRADIENT,METRIC,PARTS,isMetric,relaxedMetric } from './branch';
import { currentRun,type Study,type Selection,type Run,selectedText } from './study';
import { Icon,Switch,useWords,Formula,dateLabel } from './controls';
import { AlgebraInputPanel } from './AlgebraLab';
import { GeometryInputPanel } from './GeometryLab';
import {clauseText} from './dependency-report';
import { ResearchGraph,UnitTrace } from './ResearchGraph';

type Subject={
  study:Study; branch:Branch; locale:Lang;
  choose:(id:string,anchor?:string)=>void;
  setForm:(f:Form)=>void; setAlgebra:(a:AlgebraInput)=>void;setGeometry:(g:GeometryInput)=>void;
  openImpact:()=>void;edit:()=>void;pick:()=>void;
};
export function DraftPane({study,draft,selection,select,update,insert,locate}:{study:Study;
  draft:RefObject<HTMLTextAreaElement|null>;selection:Selection;select:(value:Selection)=>void;
  update:(s:string)=>void;insert:()=>void;locate:(r:Run)=>void}) {
  const t=useWords(),{locale}=useI18n();
  const [preview,setPreview]=useState(false);
  const {from,to}=selection;
  const text=study.draft.slice(from,to);
  const ends=(el:HTMLTextAreaElement)=>select({from:el.selectionStart,to:el.selectionEnd});
  const matches=study.runs.map((r,i)=>({r,i})).filter(({r})=>r.anchor&&study.draft===r.anchor.original&&
    from>=r.anchor.from&&to<=r.anchor.to);
  return <section className="rr-draft" aria-label={t('自由草稿','Private draft')} hidden={study.layout==='network'}>
    <div className="rr-pane-heading">
      <h3><Icon name="pen"/>{t('自由草稿','Notebook')}</h3>
      <div className="rr-row">
        <button className="rr-text-button" onClick={()=>{setPreview(false);insert();}}>{t('插入当前式','Insert formula')}</button>
        <button className="rr-text-button" aria-pressed={preview} onClick={()=>setPreview(!preview)} disabled={!study.draft.trim()}>{preview?t('编辑','Edit'):t('预览','Preview')}</button>
      </div>
    </div>
    <textarea data-testid="research-draft" hidden={preview} className="rr-paper" ref={draft}
      aria-label={t('研究草稿','Research draft')} placeholder={t('写下问题、猜想，或一段未完成的证明。\n\n选中文字再发起研究，只有选段会随数学输入保存为资产。','Write a question, conjecture or unfinished proof.\n\nSelect the text to include with your mathematical input. Everything else stays in this notebook.')}
      spellCheck={false} value={study.draft}
      onChange={e=>{update(e.currentTarget.value);ends(e.currentTarget);}} onSelect={e=>ends(e.currentTarget)}
      onPointerUp={e=>ends(e.currentTarget)} onKeyUp={e=>ends(e.currentTarget)} onBlur={e=>ends(e.currentTarget)}/>
    {preview&&<ResearchReading text={study.draft} className="rr-paper rr-preview"/>}
    <div className="rr-draft-footer">
      <span className="rr-muted" data-testid="selection-info">{text.trim()? t('已选','Selected')+' '+Array.from(text).length+' · '+from+'–'+to:t('草稿不参与计算','Draft excluded')}</span>
      {matches.length>1?<select className="rr-field" value="" aria-label={t('定位这段原文的研究','Find runs for this range')}
        onChange={e=>{const match=matches.find(({r})=>r.id===e.target.value);if(match)locate(match.r);}}>
        <option value="" disabled>{t('定位研究','Find run')} · {matches.length}</option>
        {matches.map(({r,i})=><option key={r.id} value={r.id}>#{study.runs.length-i} · {dateLabel(r.at,locale)} · {r.pin?.title} · {r.state.history.length}/{r.state.budget}</option>)}
      </select>:matches.length?<button onClick={()=>locate(matches[0].r)} className="rr-text-button">{t('定位研究','Find run')}</button>:
        <span className="rr-muted">Markdown · LaTeX</span>}
    </div>
  </section>;
}
export function NetworkPane({study,branch,choose,openImpact,edit,pick,setAlgebra}:Subject) {
  const t=useWords(),n=branch.network,form=study.form;
  const {hrefFor}=useI18n();
  const d=declFor(n,form.objectId,form.anchor);
  const obj=n.library.objects.find(o=>o.id===form.objectId);
  const group=form.objectId===GROUP;
  const changes=n.dependencies.index.nodes.filter(r=>r.objectId===form.objectId&&n.dependencies.variants[r.id]);
  const located=!!n.dependencies.index.pins[METRIC]&&!!n.dependencies.index.pins[GRADIENT];
  const changed=d && d.source!==d.originalSource;
  return <section className="rr-network" hidden={study.layout==='draft'} aria-label={t('数学关系网络','Mathematical network')}>
    <div className="rr-pane-heading">
      <h3><Icon name="graph" size={18}/>{t('关系网络','Dependency graph')}</h3>
      <button type="button" onClick={pick} className="rr-text-button"><Icon name="search" size={14}/>{t('全库','Library')} · {n.library.objects.length}</button>
    </div>
    <ResearchGraph branch={branch} form={form} choose={choose} openImpact={openImpact}/>
    {group?<UnitTrace network={n} change={value=>setAlgebra({...form.algebra,requireUnit:value})}/>:<div className="rr-trace">
      {isMetric(form.objectId) && <Formula source="B(w,\,\cdot\,) = df"/>}
      <div className="rr-apart rr-row">
        <strong>{d?.title??obj?.title}</strong>
        {changed && <span className="rr-warning">{t('个人改写','Personal revision')}</span>}
      </div>
      <div className="rr-expr">{d?.source || t('此层登记组织关系，可查看成员或补充声明。','This object records organization. Inspect members or add a declaration.')}</div>
      {changes.map(r=><span className="rr-muted" key={r.id} data-variant={r.id}>{clauseText(n,r)}</span>)}
      {isMetric(form.objectId)&&!changes.length&&<span className="rr-muted">{declFor(n,PARTS)?.source??
        (located?t('正定性用于从 B(v,v) = 0 得出 v = 0。可在「查看影响」中逐项检查。','Positive definiteness gives v = 0 from B(v,v) = 0. Trace the individual conditions.')
          :t('当前版本的使用位置待核对。','Check the use sites for this version.'))}</span>}
    </div>}
    <div className="rr-network-footer rr-row">
      <button className="rr-text-button" data-testid="edit-definition" onClick={edit}><Icon name="pen" size={14}/>{t('修改定义','Edit definition')}</button>
      {obj&&!d?.local?<Link className="rr-muted" data-testid="published-object" to={hrefFor('/objects/'+encodeURIComponent(obj.id))}>
        {t('公开对象','Public object')} · {obj.id}{d?' · #'+d.ref.anchor:''}</Link>:
        <span className="rr-muted">{d?.ref.id??obj?.id} {d?' · #'+d.ref.anchor:''}</span>}
    </div>
  </section>;
}
export function InputPane({study,branch,choose,setForm,setAlgebra,setGeometry,locale,edit,selection}:Subject&{selection:Selection}) {
  const t=useWords(),form=study.form,n=branch.network,id=form.objectId;
  const items=n.declarations.filter(d=>d.ref.id===id);
  const d=declFor(n,id,form.anchor);
  const unit=useMemo(()=>analyzeRightUnit(n),[n]);
  function change(mode:Seed['kind']){
    if(mode==='geometry' && !isMetric(id)) choose(GRADIENT);
    else if(mode==='algebra' && id!==GROUP) choose(GROUP);
    else setForm({...form,engine:mode});
  }
  const active=currentRun(study);
  const selected=study.draft.slice(selection.from,selection.to).trim();
  return <section className="rr-input-panel" aria-label={t('本次输入','Research input')}>
    <div className="rr-row rr-apart rr-input-heading">
      <h3><Icon name="settings"/>{t('实验输入','Input')}</h3>
      <Switch<Seed['kind']> label={t('计算方式','Method')} value={form.engine} change={change}
        items={[['algebra',t('运算表','Operation')],['geometry',t('梯度方程','Gradient')],['formal',t('形式推导','Formal proof')]]}/>
    </div>
    {form.engine==='algebra' && <>
      <AlgebraInputPanel value={form.algebra} onChange={setAlgebra} locale={locale} lockUnit={id===GROUP && !unit.matched}/>
      {id===GROUP && !unit.matched && <p className="rr-alert">{t('已偏离原单射命题。数表指标单独计算，改写后的公式另列检验。','The original claim changed. Table statistics and the edited formula are tested separately.')}</p>}
    </>}
    {form.engine==='geometry' && <>
      <GeometryInputPanel value={form.geometry} onChange={setGeometry} locale={locale}/>
      {isMetric(id) && <div className="rr-row rr-apart rr-geometry-link">
        <button className="rr-text-button" onClick={()=>choose(id===METRIC?GRADIENT:METRIC)}>{id===METRIC?t('查看梯度定义','Gradient definition'):t('查看度量定义','Metric definition')}</button>
        {relaxedMetric(n)?<small data-testid="relaxed-condition">{t('正定性已撤去。矩阵只检验单点的对称双线性型。','Positive definiteness removed. This matrix tests symmetry and bilinearity at one point.')}</small>:
          <button className="rr-text-button" onClick={()=>{if(declFor(n,PARTS))choose(PARTS);else setGeometry(form.geometry);}}>{declFor(n,PARTS)?t('查看条件拆分','Inspect conditions'):t('在分支补齐度量条件','Expand metric conditions')}</button>}
      </div>}
    </>}
    {form.engine==='formal' && <div className="rr-stack">
      {items.length>1 && <select className="rr-field" aria-label={t('声明','Declaration')} value={d?.ref.anchor} onChange={e=>choose(id,e.target.value)}>
        {items.map(o=><option key={o.ref.anchor} value={o.ref.anchor}>{o.ref.anchor} · {o.type}</option>)}
      </select>}
      {d?<><div className="rr-row rr-apart">
        <span className="rr-muted">{d.context.signature} · {d.type}</span>
        <button className="rr-text-button" onClick={edit}>{t('编辑签名与表达式','Edit declaration')}</button>
      </div>
      <details className="rr-small-details"><summary>{t('查看符号与背景','Symbols and context')}</summary>
        {d.context.constants.map(c=><div key={c.name}><code>{c.name} ∶ {c.type}</code> · {c.background}</div>)}
        <code>{d.revision}</code>
      </details>
      <label className="rr-label">{t('证明目标','Target')}
        <textarea data-testid="formal-goal" className="rr-field" rows={3} value={form.formal.goal} placeholder={d.kind==='formula'?d.source:t('用当前签名写下命题','Enter a formula in this signature')}
          onChange={e=>setForm({...form,formal:{...form.formal,goal:e.target.value}})}/>
      </label>
      {selected && <button className="rr-text-button" onClick={()=>setForm({...form,formal:{...form.formal,goal:selected}})}>{t('将选段用作目标公式','Use selection as target')}</button>}
      <label className="rr-label">{t('附加假设，每行一个公式','Additional hypotheses, one per line')}
        <textarea data-testid="formal-premises" className="rr-field" rows={2} value={form.formal.premises}
          onChange={e=>setForm({...form,formal:{...form.formal,premises:e.target.value}})}/>
      </label>
      <label className="rr-row">{t('同时检验有限解释','Check finite interpretations')}
        <select className="rr-field" data-testid="model-order" value={form.formal.modelOrder??2}
          onChange={e=>setForm({...form,formal:{...form.formal,modelOrder:Number(e.target.value) as 0|1|2|3}})}>
          <option value="0">{t('关闭','Off')}</option>
          {[1,2,3].map(n=><option value={n} key={n}>{t('每个非真值基本类型','Each non-Boolean sort')} · {n}</option>)}
        </select>
      </label>
      <div className="rr-muted">{t('推导和模型只使用明写的前提。每轮最多检查 4,096 种赋值，未展开的谓词可自由取值。','Only explicit premises constrain proofs and models. Up to 4,096 assignments per step. Opaque predicates are freely interpreted.')}</div>
      </>:<div className="rr-alert">{t('尚无可计算声明。请先补充表达式，或选择成员对象。','No computable declaration. Add an expression or select a member first.')} <button className="rr-text-button" onClick={edit}>{t('补充声明','Add a declaration')}</button></div>}
    </div>}
    {active?.anchor && selectedText(active.anchor)!==selected && selected && <span className="rr-muted">{t('选段已改变，再次发起将保留新旧两个版本。','Selection changed. Rerun to preserve both versions.')}</span>}
  </section>;
}
