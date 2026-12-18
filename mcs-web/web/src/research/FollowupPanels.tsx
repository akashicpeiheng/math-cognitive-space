import {useMemo,useState} from 'react';
import {type GeometryInput,type Trial} from '../../../shared/research-run.mjs';
import {analyzeGradientLinearity,type GradientLinearityAnalysis} from '../../../shared/research-geometry-general.mjs';
import {explainImplications,type ImplicationStatus,type Inquiry,type ImplicationReport} from '../../../shared/research-implications.mjs';
import {type Run} from './study';
import {type ResearchAsset} from './assets';
import {gradientAssets,implicationAsset} from './followups';
import {message,useWords} from './controls';

type Props={run:Run;add:(a:ResearchAsset[])=>void;examine:(items:ResearchAsset[],a:ResearchAsset)=>void};
export type GradientAction=(trial:Trial,item:GradientLinearityAnalysis,human:boolean)=>void;
function numbers(items:number[]) {
  return items.slice(0,10).map(i=>'#'+(i+1)).join(' · ')+(items.length>10?' …':'');
}

function InquiryEditor({report,query,change,go}:{report:ImplicationReport;query:Inquiry;change:(q?:Inquiry)=>void;go:(i:number)=>void}) {
  const t=useWords();
  const target=report.implications.find(x=>x.key===report.inquiry?.key);
  const properties=Object.entries(report.properties);
  const variations=report.inquiry?.changes??[];
  const toggle=(property:string)=>change({...query,premises:query.premises.includes(property)?
    query.premises.filter(p=>p!==property):[...query.premises,property]});
  const selected=variations.filter(v=>v.remove);
  const candidates=variations.filter(v=>!v.remove).sort((a,b)=>
    Number(!a.basis)-Number(!b.basis)||b.excluded.length-a.excluded.length||b.basis-a.basis);
  return <div className="rr-stack rr-inquiry" data-testid="custom-inquiry">
    <div className="rr-row rr-apart">
      <strong>{t('自拟猜想','Your conjecture')}</strong>
      <button className="rr-text-button" onClick={()=>change()}>{t('回到推断列表','Back to implications')}</button>
    </div>
    <label className="rr-label">{t('我想得到的结论','Desired conclusion')}
      <select className="rr-field" data-testid="inquiry-conclusion" value={query.conclusion}
        onChange={e=>change({conclusion:e.target.value,premises:query.premises.filter(k=>k!==e.target.value)})}>
        {properties.map(([key,title])=><option key={key} value={key}>{title}</option>)}
      </select>
    </label>
    {target&&<div className="rr-stack">
      <div className="rr-row rr-apart">
        <strong data-testid="inquiry-title">{target.title}</strong>
        <span>{target.basis.length?t('样本','Samples')+' '+target.basis.length+' · '+t('反例','Counterexamples')+' '+target.counterexamples.length:t('缺样本','No eligible examples')}</span>
      </div>
      <small>{t('点击一项就增删一个前提。下方数字预告改动后仍满足前提的样本和反例。只查已完成的试验，不改变预算。','Toggle a premise to inspect its effect. Counts show eligible examples and counterexamples after the change. Only completed trials are used.')}</small>
      <div className="rr-conditions">
        {[...selected,...candidates].map(change=>{
          const {property,remove,basis,counterexamples,gained,excluded}=change;
          const difference=gained.length?t('新增反例','New counterexamples')+' '+gained.length:
            excluded.length?t('排除反例','Excluded counterexamples')+' '+excluded.length:'';
          return <div key={property}>
            <button type="button" data-testid={'inquiry-'+property} aria-pressed={remove} onClick={()=>toggle(property)}>
              <span>{remove?'−': '+'}</span>
              <span>{report.properties[property]}<small>{basis?t('样本','Samples')+' '+basis+' · '+t('反例','Counterexamples')+' '+counterexamples:t('缺样本','No eligible examples')}</small></span>
            </button>
            {difference&&<button className="rr-text-button" onClick={()=>go(gained[0]??excluded[0])}>
              {difference} · #{(gained[0]??excluded[0])+1}
            </button>}
          </div>;
        })}
      </div>
      {!selected.length&&<small>{t('⊤ 表示只用本页所列背景，不附加条件。','⊤ means the stated background alone, with no additional premises.')}</small>}
      <div className="rr-row"><button className="rr-text-button" disabled={!selected.length} onClick={()=>change({...query,premises:[]})}>{t('撤去附加前提','Remove added premises')}</button></div>
    </div>}
  </div>;
}

function Chart({run,add,examine,go}:Props&{go:(i:number)=>void}) {
  const t=useWords();
  const [mode,filter]=useState(''),[key,focus]=useState(''),[notice,tell]=useState('');
  const [query,specify]=useState<Inquiry>();
  const report=useMemo(()=>explainImplications(run.state,query),[run.state,query]);
  const label:Record<ImplicationStatus,string>={candidate:t('推导待核','Candidate'),conditional:t('临时假设','Conditional'),
    refuted:t('已有反例','Refuted'),open:t('尚待证明','Open')};
  const options=report.implications.filter(x=>!mode||x.status===mode);
  const item=query?report.implications.find(r=>r.key===report.inquiry?.key):options.find(r=>r.key===key)??options[0];
  const choose=(id:string)=>{focus(id);tell('');};
  const keep=(review:boolean)=>{
    if(!item)return;
    try{
      const {assets,primary}=implicationAsset(run,report,item);
      if(review)examine(assets,primary);
      else {add(assets);tell(t('已保存推导与所引样本。','Saved with the referenced examples.'));}
    }catch(e){tell(message(e));}
  };
  return <section className="rr-stack rr-inference" data-testid="inference-panel">
    <p>{report.background}</p>
    {query?<InquiryEditor report={report} query={query} change={value=>{specify(value);tell('');}} go={go}/>:<div className="rr-row">
      <select className="rr-field" value={mode} aria-label={t('按证据筛选','Evidence filter')} onChange={e=>{filter(e.target.value);choose('');}}>
        <option value="">{t('全部推断','All implications')} · {report.implications.length}</option>
        {Object.entries(label).map(([value,text])=><option key={value} value={value}>
          {text} · {report.implications.filter(x=>x.status===value).length}
        </option>)}
      </select>
      <select className="rr-field rr-grow" data-testid="inference-choose" aria-label={t('条件与结论','Implication')}
        value={item?.key??''} onChange={e=>choose(e.target.value)} disabled={!item}>
        {options.map(row=><option key={row.key} value={row.key}>{row.title}</option>)}
      </select>
      {item&&<button className="rr-button" data-testid="compose-inquiry"
        onClick={()=>{specify({premises:item.premises,conclusion:item.conclusion});tell('');}}>{t('自拟猜想 · 增删前提','Edit premises and conclusion')}</button>}
    </div>}
    {!item?<p>{t('此范围暂无推断。可以切换筛选或尝试更多样本。','No results in this scope. Change the filter or try more inputs.')}</p>:
      <div className="rr-stack" data-status={item.status} data-testid="inference-record">
        <h3>{item.title}</h3><div><strong>{label[item.status]}</strong> · {item.detail}</div>
        {item.assumes.length>0&&<div className="rr-alert">{t('仅在下列未证猜想下','Conditional on these open conjectures')} · {item.assumes.map(k=>report.rules.find(r=>r.key===k)?.title).join(' ∧ ')}</div>}
        {item.steps.map((step,i)=><div className="rr-step" key={i}><strong>{i+1}</strong>
          <span>{step.temporary?t('假设','Assume')+' · ':''}{step.title}<small>{step.detail}</small></span></div>)}
        {!!item.invalidated.length&&<div className="rr-alert">{t('下列路径失效，请复核引用','Withdrawn routes')} · {item.invalidated.map(k=>report.rules.find(r=>r.key===k)?.title??k).join(' · ')}</div>}
        {item.counterexamples.length>0&&<div className="rr-row">{t('核对反例','Inspect counterexamples')}
          {item.counterexamples.slice(0,10).map(i=><button className="rr-text-button" key={i} onClick={()=>go(i)}>#{i+1}</button>)}
          {item.counterexamples.length>10&&<span>… {item.counterexamples.length}</span>}</div>}
        {item.basis.length>0&&<small>{t('已检验前件','Premises checked')} · {numbers(item.basis)}</small>}
        {(item.witness.length>0||item.gaps.length>0)&&<details className="rr-small-details">
          <summary>{t('样本依据与未决项','Witnesses and gaps')}</summary>
          <div className="rr-expr">{[...item.witness,...item.gaps].join('\n')}</div>
        </details>}
        <div className="rr-row">
          <button className="rr-button" onClick={()=>keep(false)}>{t('保存推断与样本','Save with examples')}</button>
          <button className="rr-button" onClick={()=>keep(true)}>{t('纳入证据核对','Review evidence')}</button>
          <small role="status">{notice}</small>
        </div>
      </div>}
    {!!report.gaps.length&&<div className="rr-muted">{report.gaps.join(' · ')}</div>}
  </section>;
}

export function Consequences(props:Props&{go:(i:number)=>void}) {
  const t=useWords(),[show,open]=useState(false);
  if(props.run.state.input.kind==='formal'||!props.run.state.history.length)return null;
  return <details data-testid="inference" className="rr-small-details rr-followup" open={show} onToggle={e=>open(e.currentTarget.open)}>
    <summary>{t('条件推演','Conditional reasoning')} · {props.run.state.input.kind==='algebra'?
      props.run.state.input.algebra.goal==='quotient'?t('改变取商条件，检验新猜想','Vary the quotient conditions and test a conjecture'):
      t('上界被推翻后，哪些推导还能保留？','Which consequences survive a failed bound?'):
      t('存在、唯一和上升分别需要哪些前提？','What ensures existence, uniqueness or ascent?')}</summary>
    {show&&<Chart {...props}/>}
  </details>;
}

const tuple=(v:string[])=>'('+v.join(', ')+')';
type LinearityProps={run:Run;trial:Trial;add:Props['add'];resolve:GradientAction};
export function Linearity(props:LinearityProps){
  const {run,trial}=props;
  if(trial.error || trial.step!=='geometry' || trial.seed.kind!=='geometry')return null;
  // A report and its review checkbox belong to one submitted trial.
  const key=JSON.stringify([run.id,trial.key,run.state.locale]);
  return <Combination key={key} {...props} g={trial.seed.geometry}/>;
}

function Combination({run,trial,add,resolve,g}:LinearityProps & {g:GeometryInput}){
  const t=useWords();
  const [values,set]=useState(()=>g.df.map(String));
  const [scalar,scale]=useState('1'),[checked,check]=useState(false);
  const [report,setReport]=useState<GradientLinearityAnalysis>(),[notice,tell]=useState('');
  const clear=()=>{setReport(undefined);check(false);tell('');};
  const compute=()=>{
    clear();
    try{setReport(analyzeGradientLinearity(g,values,scalar,run.state.locale));}catch(e){tell(message(e));}
  };
  const save=()=>{
    if(!report)return;
    try{
      add(gradientAssets(run,trial,report).assets);
      tell(t('已将算例和候选论证分别保存。','Example and argument saved separately.'));
    }catch(e){tell(message(e));}
  };
  const law=report?.checks.combination;
  const where=report?.coefficientLocus;
  return <details className="rr-small-details rr-followup" data-testid="gradient-linearity">
    <summary>{t('继续研究','Go further')} · {t('两个微分相加，梯度也相加吗？','Do gradients add when differentials do?')}</summary>
    <div className="rr-stack rr-inference">
      <p>{t('固定本次的 B，记 α = df。再给一个微分 β 和系数 c，比较 S(α + cβ) 与 S(α) + cS(β)。','Keep B fixed and put α = df. Enter another differential β and scalar c to compare S(α + cβ) with S(α) + cS(β).')}</p>
      <div className="rr-row"><span>α = {tuple(g.df.map(String))}　β = </span>
        {values.map((x,i)=><input key={i} className="rr-field rr-number" aria-label={'β '+(i+1)}
          value={x} onChange={e=>{clear();set(old=>old.map((v,j)=>j===i?e.target.value:v));}}/>)}
        <label className="rr-row">c = <input className="rr-field rr-number" aria-label="c" value={scalar} onChange={e=>{clear();scale(e.target.value);}}/></label>
        <button className="rr-button" data-testid="test-linearity" onClick={compute}>{t('检验组合','Check combination')}</button>
      </div>
      {notice&&<small role="status">{notice}</small>}
      {report&&law&&where&&<>
        {!report.admissible&&<div className="rr-alert">{t('B 不满足所选条件，以下只计算这个具体例子。','The selected premise fails. Only this specific instance was computed.')}</div>}
        <strong data-testid="linear-verdict" data-space={law.status}>{law.status==='outside-domain'?
          t('至少一个微分没有解，右侧表达式无定义。','At least one differential has no solution. The right side is undefined.'):
          law.status==='quotient'?t('相等的是解类。代表元可以不同。','The solution classes agree. Representatives may differ.'):
          t('这组输入得到相等的向量。','The solution vectors agree for these inputs.')}</strong>
        {(['first','second','combination'] as const).map(key=>{
          const e=report.equations[key];
          return <div className="rr-expr" key={key}>{e.expression} = {tuple(e.df)}　{e.solution==='none'?
            t('无解','No solution')+' · k = '+tuple(e.contradiction.vector)+', d(k) = '+e.contradiction.value:
            'w₀ = '+tuple(e.particular)+'　B w₀ = '+tuple(e.image)+(e.shifted?'　w₁ = '+tuple(e.shifted.vector)+'　P w₀ = P w₁ = '+tuple(e.coordinates):'')}</div>;
        })}
        <div>{t('α + λβ 可解的范围','Solvability of α + λβ')} · <strong data-testid="scalar-locus">{where.kind==='all'?'λ ∈ ℝ':where.kind==='none'?'∅':'λ = '+where.value}</strong>
          <small>　{where.witness.join(' · ')}</small></div>
        <details className="rr-small-details"><summary>{t('一般论证与形式边界','General argument and formal scope')}</summary>
          <p>{report.manualProof.scope}</p>
          {report.manualProof.steps.map(s=><div key={s.key}><strong>{s.title}</strong><p>{s.detail}</p></div>)}
          <p>{report.formal.scope}</p>
          <div className="rr-expr">{report.problem.hypotheses!.map(h=>h.id+' · '+h.formula).join('\n')}{'\n⊢ '+report.problem.goal}</div>
          {report.formal.gaps.map(gap=><p key={gap}>{gap}</p>)}
        </details>
        {report.formal.applicable&&<label><input type="checkbox" checked={checked} onChange={e=>check(e.target.checked)}/>
          {t('我已核对上述唯一性论证，作为人工前提使用','I checked the uniqueness argument and accept it as a human-reviewed premise')}</label>}
        <div className="rr-row">
          <button className="rr-button" onClick={save}>{t('保存组合实验','Save experiment')}</button>
          <button className="rr-button" data-testid="linear-proof" disabled={!report.formal.applicable}
            onClick={()=>resolve(trial,report,checked)}>{t('分列前提并搜索后半段证明','Record assumptions and derive the final step')}</button>
        </div>
      </>}
    </div>
  </details>;
}
