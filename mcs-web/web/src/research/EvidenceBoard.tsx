import {useMemo,useState} from 'react';
import {ResearchText,WritingPreview} from './ResearchReading';
import { comparableGoal } from '../../../shared/research-logic.mjs';
import { type Study,type Run,currentRun,now,runQuestion } from './study';
import { type Statement,type Argument,type Dependency,type Ledger,type EvidenceGrade,
  claimKey,statement,auditLedger,freshId,writeArgument,humanCheck,derive,discharge } from './evidence';
import { assetKey,type ResearchAsset } from './assets';
import type { Runtime } from './useNotebook';
import { verifyProof } from './useEngine';
import { useWords,Icon } from './controls';
import { declFor,declarationProblem,type Branch } from './branch';

export function EvidenceBoard({study,branch,source,edit,runtime,report,initial}:{
  study:Study;branch:Branch;source?:ResearchAsset;edit:(ledger:Ledger|((current:Ledger)=>Ledger))=>void;runtime:Runtime;report:(e:unknown)=>void; initial?:string;
}) {
  const t=useWords(),l=study.ledger;
  const run=currentRun(study);
  const d=declFor(branch.network,study.form.objectId,study.form.anchor);
  const current=d?declarationProblem(d):undefined;
  const audit=useMemo(()=>auditLedger(l,runtime.checkerSha256),[l,runtime.checkerSha256]);
  const [active,pick]=useState(initial??(l.claims.length?claimKey(l.claims[l.claims.length-1]):''));
  const [composing,compose]=useState(!!source||!l.claims.length);
  const [origin,setOrigin]=useState(source);
  const [replace,replacing]=useState<Statement>();
  const [title,name]=useState(source?.title??''),[text,setText]=useState(source?.body??'');
  const [formal,setFormal]=useState('');
  const [author,setAuthor]=useState('');
  const [human,confirm]=useState(false);
  const [binding,bind]=useState<Dependency[]>([]);
  const [challenging,challenge]=useState(''),[objection,object]=useState('');
  const [pending,working]=useState(false);
  const [message,tell]=useState('');
  const claim=statement(l,active);
  const related=l.routes.filter(a=>a.target===active);
  const headline=(key:string)=>statement(l,key)?.title??key;
  const grade=(g?:EvidenceGrade)=>g?({kernel:t('全链机验','Chain verified'),manual:t('含人工依据','Manual support'),candidate:t('待证','Candidate'),
    review:t('需复核','Review'),circular:t('循环引用','Cyclic')})[g]:t('待证','Open');
  const choose=(key:string)=>{
    pick(key);compose(false);bind([]);setAuthor('');confirm(false);tell('');challenge('');object('');replacing(undefined);setOrigin(undefined);
  };
  const save=()=>{
    try {
      const p=formal.trim()&&current?{...current,hypotheses:[],goal:formal.trim()}:undefined;
      if(formal.trim()&&(!p||!comparableGoal(p)))throw new Error(t('当前签名下目标无法解析，请检查类型或保留为文字命题。','Goal is ill-typed in this signature. Check the types or keep the prose statement.'));
      const c:Statement={id:replace?.id??freshId('claim'),title:title.trim(),text:text.trim()||formal.trim(),formal:p,
        source:origin?assetKey(origin):replace?.source,question:replace?.question??study.selectedQuestion??(run?runQuestion(run):undefined),supersedes:replace?claimKey(replace):undefined};
      const key=claimKey(c);
      if(statement(l,key))return choose(key);
      edit({...l,claims:[...l.claims,c]});choose(key);
      if(origin?.kind==='proof') setAuthor(origin.body);
      name('');setText('');setFormal('');
    }catch(e){report(e);}
  };
  const addArgument=()=>{
    try{
      const list:Argument[]=[];
      if(author.trim())list.push(writeArgument(l,active,binding,author.trim(),human));
      const proof=derive(l,active,binding);
      if(proof)list.push(proof);
      if(!list.length)throw new Error(t('文字命题请先提供推导。要搜索形式证明，目标和前提须使用同一签名与背景。','Provide a prose argument, or use the same signature and background for every formal statement.'));
      edit({...l,routes:[...l.routes,...list]});
      setAuthor('');confirm(false);bind([]);
      tell(proof?t('机器推导独立记录，仅列出实际用到的假设。','Machine search is tracked separately with its own dependencies.'):
        t('已保留文字论证。尚缺同一环境下的完整形式表达。','Prose saved. Matching formal statements are still needed.'));
    }catch(e){report(e);}
  };
  const updateRoute=(a:Argument)=>edit(current=>{
    const previous=l.routes.find(r=>r.id===a.id);
    if(!previous||!current.routes.includes(previous))return current;
    return {...current,routes:current.routes.map(r=>r===previous?a:r)};
  });
  const replay=async(a:Argument)=>{
    if(!a.problem||!a.proof?.bundle)return;
    working(true);
    try{updateRoute({...a,receipt:await verifyProof(runtime,a.problem,a.proof.bundle)});}
    catch(e){report(e);}finally{working(false);}
  };
  const condition=(a:Argument,assumes:string[])=>{
    try{
      const c=discharge(l,a,assumes,runtime.checkerSha256);
      const claims=[...l.claims,c];
      const ledger={...l,claims};
      const direct=a.premises.filter(p=>!p.assume&&!assumes.includes(p.target));
      const r=derive(ledger,claimKey(c),direct);
      const explanation=writeArgument(ledger,claimKey(c),direct,t('在这些假设下沿原推导得到结论，再依次解除假设。','Apply the original argument under these hypotheses, then discharge them.')+' '+a.id+'\n'+a.text);
      edit({...ledger,routes:[...l.routes,explanation,...(r?[r]:[])]});choose(claimKey(c));
    }catch(e){report(e);}
  };
  const challengeForm=(key:string)=>challenging===key?<div className="rr-stack">
    <textarea rows={3} className="rr-field" aria-label={t('复核原因','Reason')} value={objection} onChange={e=>object(e.target.value)}
      placeholder={t('明确冲突的前提、输入或反例位置。','Identify the conflicting condition or counterexample.')}/>
    <div className="rr-row"><button className="rr-button" disabled={!objection.trim()} onClick={()=>{
      edit({...l,objections:[...l.objections,{target:key,text:objection.trim(),date:now()}]});challenge('');object('');
    }}>{t('标记并重查依赖','Flag and review uses')}</button>
    <button className="rr-text-button" onClick={()=>challenge('')}>{t('取消','Cancel')}</button></div>
  </div>:<button className="rr-text-button" data-testid="raise-objection" onClick={()=>{object('');challenge(key);}}>
    {key===active?t('对命题提出反例','Challenge statement'):t('质疑这条证明','Challenge proof')}</button>;
  const status=(key:string)=>{
    const q=audit.best.get(key);
    const routes=l.routes.filter(a=>a.target===key).map(a=>audit.all.get(a.id)?.grade);
    const needsReview=l.objections.some(o=>o.target===key)||routes.includes('review');
    return grade(q?.grade??(needsReview?'review':routes.includes('circular')?'circular':undefined))+
      (q?.assumes.length?' · '+t('有条件','Conditional'):'');
  };
  const reviews=l.objections.filter(o=>o.target===active||related.some(r=>r.id===o.target));
  return <div className="rr-stack" data-testid="evidence-board">
    <div className="rr-row rr-apart">
      <select aria-label={t('命题版本','Statement version')} className="rr-field rr-grow" value={active} onChange={e=>choose(e.target.value)} disabled={!l.claims.length}>
        {!l.claims.length&&<option value="">{t('尚无自建命题','No statements yet')}</option>}
        {l.claims.map(c=><option value={claimKey(c)} key={claimKey(c)}>{c.title} · {claimKey(c).split('@')[1].slice(0,6)} · {status(claimKey(c))}</option>)}
      </select>
      <button className="rr-button" onClick={()=>{compose(true);setOrigin(undefined);replacing(undefined);name('');setText('');setFormal('');}}><Icon name="add"/>{t('新命题','Statement')}</button>
    </div>
    {composing ? <>
      {origin && <small>{t('来源','Source')} · {assetKey(origin)}</small>}
      <input className="rr-field" maxLength={200} value={title} onChange={e=>name(e.target.value)} aria-label={t('命题名称','Statement name')} placeholder={t('命题名称','Statement name')}/>
      <textarea className="rr-field" rows={4} value={text} onChange={e=>setText(e.target.value)} aria-label={t('精确陈述','Statement')}
        placeholder={t('写清背景、量词、条件和结论。猜想也可先登记。','State the background, quantifiers, premises and conclusion.')}/>
      <WritingPreview text={text}/>
      {current && <details className="rr-small-details" open={!!formal}><summary>{t('形式目标，可选','Formal goal, optional')} · {current.context.signature}</summary>
        <div className="rr-stack">
          <span className="rr-muted">{current.context.constants.map(c=>c.name+' ∶ '+c.type).join(' · ')}</span>
          <textarea className="rr-field" rows={3} aria-label={t('命题公式','Statement formula')} value={formal} onChange={e=>setFormal(e.target.value)}/>
          <button className="rr-text-button" onClick={()=>setFormal(study.form.formal.goal.trim()||current.goal)}>{t('填入当前目标','Use current goal')}</button>
        </div>
      </details>}
      <div className="rr-row">
        <button className="rr-button is-primary" disabled={!title.trim()||(!text.trim()&&!formal.trim())} onClick={save} data-testid="save-claim">{t('登记待证命题','Save as open')}</button>
        {claim&&<button className="rr-text-button" onClick={()=>choose(active)}>{t('返回','Back')}</button>}
      </div>
    </>:claim&&<>
      <div className="rr-stack rr-ledger-item">
        <div className="rr-row rr-apart"><h3>{claim.title}</h3><strong>{status(active)}</strong></div>
        <ResearchText key={claimKey(claim)} text={claim.text}/>
        {claim.formal&&<code>{claim.formal.goal}</code>}
        <small>{active} · {claim.source}</small>
        <div className="rr-row">
          {challengeForm(active)}
          <button className="rr-text-button" onClick={()=>{
            compose(true);replacing(claim);name(claim.title);setText(claim.text);setFormal(claim.formal?.goal??'');
          }}>{t('修订为新版本','New revision')}</button>
        </div>
        {reviews.map(o=><div key={o.date} className="rr-alert">{o.text} · {o.target}</div>)}
      </div>
      <h3>{t('证明路径','Proof routes')} · {related.length}</h3>
      {message && <p role="status">{message}</p>}
      {related.map((a,i)=>{
        const support=audit.all.get(a.id)!;
        return <div className="rr-ledger-item rr-stack" key={a.id} data-grade={support.grade}>
          <strong>#{i+1} · {a.proof?t('形式推导','Derivation'):t('文字论证','Prose')} · {grade(support.grade)}</strong>
          <ResearchText text={a.text}/>
          {a.premises.map((p,j)=><div key={p.target}>H{j+1} · {p.assume?t('假设','Assume'):t('引用','Use')}{' '}
            <button className="rr-text-button" onClick={()=>choose(p.target)}>{headline(p.target)}</button> · {p.via??p.target.split('@').pop()?.slice(0,8)}</div>)}
          {support.assumes.length>0 && <div className="rr-row"><span>{t('仍依赖','Still conditional on')} {support.assumes.map(headline).join(' ∧ ')}</span>
            <button className="rr-text-button" onClick={()=>condition(a,support.assumes)}>{t('解除为条件命题','Discharge into implication')}</button></div>}
          {support.reasons.length>0&&<div className="rr-warning">{t('需复核','Review')} · {support.reasons.map(headline).join(' · ')}</div>}
          {a.human&&<small>{t('人工核对','Human review')} · {a.human.at}</small>}
          {a.proof&&<div>{a.proof.status} · {a.proof.reason??a.proof.steps?.length} · {a.receipt?.status??t('未重放','Not replayed')}</div>}
          <details className="rr-small-details"><summary>{t('实际引用与核验记录','Dependency and verification record')}</summary>
            {support.trail.map(id=>{const prev=l.routes.find(r=>r.id===id)!;return <div key={id}>{headline(prev.target)} · {id} · {grade(audit.all.get(id)?.grade)}</div>;})}
            {a.proof?.steps?.map(s=><div key={s.id}>{s.id} · {s.rule} · {s.conclusion}</div>)}
            {a.receipt&&<code>{JSON.stringify(a.receipt)}</code>}
          </details>
          <div className="rr-row">
            {!a.human&&!a.proof&&<button className="rr-button" onClick={()=>updateRoute(humanCheck(a))}>{t('我已核对这条论证','Mark human-reviewed')}</button>}
            {!!a.proof?.bundle&&runtime.local&&<button className="rr-button" disabled={pending} onClick={()=>replay(a)}>{t('本机复核推导','Verify locally')}</button>}
            {challengeForm(a.id)}
          </div>
        </div>;
      })}
      <h3>{t('增加一条独立证明','Add another route')}</h3>
      <div className="rr-muted">{t('选作假设会保留为条件。引用只沿有依据的证明传播。','Assumptions remain conditions. References require grounded proofs.')}</div>
      {l.claims.length>1 && <div className="rr-checklist">{l.claims.filter(c=>claimKey(c)!==active).map(c=>{
        const key=claimKey(c),dep=binding.find(p=>p.target===key);
        return <div className="rr-row rr-apart" key={key}><span>{c.title} · {key.split('@').pop()?.slice(0,6)}</span>
          <select className="rr-field" value={!dep?'':dep.assume?'assume':dep.via??'reference'} aria-label={t('使用方式','Use')+' '+c.title}
            onChange={e=>{
              const value=e.target.value,next=binding.filter(p=>p.target!==key);
              if(value)next.push({target:key,assume:value==='assume',via:!['assume','reference'].includes(value)?value:undefined});
              bind(next);
            }}>
            <option value="">{t('不用','Unused')}</option>
            <option value="assume">{t('临时假设','Assume')}</option>
            <option value="reference">{t('引用命题','Use statement')}</option>
            {l.routes.filter(r=>r.target===key).map((r,i)=><option key={r.id} value={r.id}>{t('锁定证明','Pin route')} #{i+1} · {grade(audit.all.get(r.id)?.grade)}</option>)}
          </select>
        </div>;
      })}</div>}
      <textarea rows={4} className="rr-field" value={author} onChange={e=>{setAuthor(e.target.value);confirm(false);}} aria-label={t('人工证明','Human proof')}
        placeholder={t('先概括思路，再写出推导及实际前提。仅搜索形式证明可留空。','Outline the proof and list the premises. Leave blank for formal search only.')}/>
      <WritingPreview text={author}/>
      <label><input type="checkbox" checked={human} disabled={!author.trim()} onChange={e=>confirm(e.target.checked)}/> {t('我已核对此段及所列依赖','I checked this argument and its dependencies')}</label>
      <button className="rr-button is-primary" data-testid="add-route" onClick={addArgument}>{t('保存并尝试推导','Save and attempt proof')}</button>
    </>}
  </div>;
}
