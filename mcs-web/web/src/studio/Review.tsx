import { useState } from 'react';
import { useWords } from '../research/controls';
import { WritingPreview } from '../research/ResearchReading';
import type { Design,Claim,Intake,Plan,Row,Sheet,Test } from './types';
import { Propose } from './Propose';
import { localStudio,messageOf } from './client';

interface Props {sheet:Sheet;update:(x:Sheet)=>void}
export function SourceRows({sheet,update,design}:Props&{design:(s:Design)=>void}){
  const t=useWords(),{input,plan:p}=sheet;
  const [focus,setFocus]=useState(0),[keys,setKeys]=useState<string[]>([]);
  const [building,setBuilding]=useState(false),[draftError,setDraftError]=useState('');
  const create=async(view?:string)=>{
    setBuilding(true);setDraftError('');
    try{design(await localStudio<Design>({op:'starter',plan:p,at:r.id,view}));}
    catch(e){setDraftError(messageOf(e));}finally{setBuilding(false);}
  };
  const r=p.items[focus],source=input.items[focus];
  const set=(patch:Partial<Row>)=>update({...sheet,plan:{...p,items:p.items.map((item,i)=>i===focus?{...item,...patch}:item)}});
  const outputs=input.trials.filter(x=>x.at===r.id);
  const close=[...new Set([...source.repeatedAt,...source.similarText,...source.priorNames,...source.nearText.map(x=>x.item)])];
  return <>
    <div className="ms-bar">
      <span>{p.source.edition} · {p.source.range.join('–')}</span>
      <span>{input.items.length} {t('段','excerpts')} · {input.trials.filter(x=>x.wellTyped).length}/{input.trials.length} {t('原段试译通过','raw fragments typed')} · {p.claims.length} {t('条待审陈述','review drafts')}</span>
    </div>
    {input.trials.some(x=>!x.wellTyped)&&p.claims.length>0&&<p className="ms-faint">{t('原段里的记号常缺少变量声明。进入「形式陈述」可核对独立写成的闭命题。','Source fragments can lack binders. Inspect the closed propositions in Statements.')}</p>}
    <details className="ms-fold"><summary>{t('来源版本、图像识别与形式环境','Source, OCR and formal environment')}</summary>
      <pre>{JSON.stringify({source:p.source,catalog:input.catalog,environment:input.environment,pages:input.pages,groups:input.groups},null,2)}</pre></details>
    <div className="ms-inspect">
      <nav className="ms-segments" aria-label={t('选择原段','Choose excerpts')}>
        {p.items.map((item,i)=><div className="ms-segment" key={item.id} data-current={focus===i}>
          <input type="checkbox" aria-label={t('提案选段 ','Select ')+item.id} checked={keys.includes(item.id)}
            onChange={e=>setKeys(e.target.checked?[...keys,item.id]:keys.filter(k=>k!==item.id))}/>
          <button onClick={()=>setFocus(i)} aria-current={focus===i?'location':undefined}>
            <strong>{item.id} {item.issues.length?' · △':''}</strong>
            {item.excerptForLocalReview.slice(0,48)}
          </button>
        </div>)}
      </nav>
      <section className="ms-sheet">
        <h3>{r.id}　{source.roles.join(' · ')}</h3>
        <p className="ms-faint">{t('页','Page')} {source.page} · {t('行','Lines')} {source.lines[0]}–{source.lines[1]-1}</p>
        <blockquote>{r.excerptForLocalReview}</blockquote>
        {!!r.issues.length&&<p className="ms-warning">{t('请核对','Review')} · {r.issues.join(' / ')}</p>}
        {close.length>0&&<p>{t('本文内查重线索','Similar passages')} · {close.join(', ')}</p>}
        {source.lookup.map(x=><p key={x.id}>{t('同名线索','Title match')} · {x.title} <code>{x.id}@{x.version}</code></p>)}
        {outputs.map((x,i)=><div className="ms-line" key={i}><strong>{x.wellTyped?t('结构可读','Typed'):t('需改写','Revise')}</strong>　<code>{x.text}</code>
          {x.error&&<p>{x.error}</p>}{!!x.previous?.length&&<p>{t('相同载荷','Same payload')} · {x.previous.join(', ')}</p>}
          {x.hits?.map((h,j)=><p key={j}>{h.match} · {h.ref.id}@{h.ref.version}#{h.ref.anchor}</p>)}</div>)}
        <label>{t('这一段放在哪里','Disposition')}
          <select value={r.disposition} onChange={e=>set({disposition:e.target.value as Row['disposition']})}>
            <option value="formal">{t('数学陈述','Statement')}</option><option value="reading">{t('阅读','Reading')}</option>
            <option value="background">{t('背景引用','Background')}</option><option value="excluded">{t('明确排除','Excluded')}</option>
          </select></label>
        {r.disposition!=='excluded'&&<label>{t('供他人阅读的重述','Public paraphrase')}
          <textarea value={r.summary} rows={3} onChange={e=>set({summary:e.target.value})}/></label>}
        <label>{t('歧义、保留原式或排除的依据','Ambiguities, quotation or scope decisions')}
          <textarea value={r.explanation} rows={2} onChange={e=>set({explanation:e.target.value})}/></label>
        {p.research.filter(x=>x.at===r.id).map((v,i)=><div key={i} className="ms-hint">
          <strong>{v.view} · {t('发明起点','Possible exercise')}</strong><p>{v.opening}</p><p>{v.strengthen}</p>
          <button className="ms-link" data-testid="digest-plan-task" disabled={building||r.disposition==='excluded'} onClick={()=>create(v.view)}>
            {t('据此起草三项试验','Draft three tests')}</button></div>)}
        {!p.research.some(v=>v.at===r.id)&&r.disposition!=='excluded'&&
          <button className="ms-link" data-testid="digest-plan-task" disabled={building} onClick={()=>create()}>
            {t('为本段起草辨别问题','Draft a comparison for this excerpt')}</button>}
        {draftError&&<p role="alert">{draftError}</p>}
        <div className="ms-bar"><button className="ms-link" disabled={!focus} onClick={()=>setFocus(focus-1)}>← {t('上一段','Previous')}</button>
          <button className="ms-link" disabled={focus===p.items.length-1} onClick={()=>setFocus(focus+1)}>{t('下一段','Next')} →</button></div>
      </section>
    </div>
    <Propose sheet={sheet} keys={keys} apply={update}/>
  </>;
}

const empty=(id:string,at:string):Claim=>({id,items:[at],title:'',expr:'',meaning:'',origin:'reconstruction',reuse:null});
function nextId(p:Plan){
  let n=1;while(p.claims.some(c=>c.id==='p'+n))n++;
  return 'p'+n;
}
export function Statements({sheet,update}:Props){
  const t=useWords(), {plan:p}=sheet;
  const [index,setIndex]=useState(0),[test,setTest]=useState<{id:string;expr:string;result:Test}>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false),[relations,setRelations]=useState(JSON.stringify(p.relations,null,2));
  const id=Math.max(0, Math.min(index,p.claims.length-1)), c=p.claims[id];
  const result=c&&test?.id===c.id&&test.expr===c.expr?test.result:undefined;
  const set=(patch:Partial<Plan>)=>update({...sheet,plan:{...p,...patch}});
  const change=(patch:Partial<Claim>)=>set({claims:p.claims.map((x,i)=>i===id?{...x,...patch}:x)});
  const run=async()=>{
    setBusy(true);setError('');
    try{
      const [x]=await localStudio<Test[]>({op:'compile',env:sheet.material.env,expressions:[c.expr]});
      setTest({result:x,id:c.id,expr:c.expr});
    }catch(e){setError(messageOf(e));}finally{setBusy(false);}
  };
  return <>
    <div className="ms-bar"><strong>{p.claims.length} {t('条候选陈述','statements')}</strong>
      <button className="rr-button" onClick={()=>{setIndex(p.claims.length);set({claims:[...p.claims,empty(nextId(p),p.items.find(r=>r.disposition==='formal')?.id??p.items[0].id)]});}}>
        + {t('补一条','Add claim')}</button></div>
    {c&&<section className="ms-sheet">
      <label>{t('正在审阅','Reviewing')}
        <select value={id} onChange={e=>setIndex(Number(e.target.value))}>{p.claims.map((x,i)=><option key={x.id} value={i}>{x.id} · {x.title}</option>)}</select></label>
      <div className="ms-pair"><label>{t('数学名称','Title')}<input value={c.title} onChange={e=>change({title:e.target.value})}/></label>
        <label>{t('来源性质','Origin')}<select value={c.origin} onChange={e=>change({origin:e.target.value})}>
          <option value="transcription">{t('转写','Transcribed')}</option><option value="reconstruction">{t('重构','Reconstructed')}</option>
          <option value="supplement">{t('补充','Supplement')}</option><option value="correction">{t('纠错','Correction')}</option></select></label></div>
      <fieldset className="ms-checks"><legend>{t('关联的所有原段','All source occurrences')}</legend>
        {p.items.map(r=><label key={r.id} className="ms-check"><input type="checkbox" checked={c.items.includes(r.id)}
          onChange={e=>change({items:e.target.checked?[...c.items,r.id]:c.items.filter(k=>k!==r.id)})}/>{r.id}</label>)}</fieldset>
      {p.items.filter(x=>c.items.includes(x.id)).map(x=><blockquote key={x.id}>{x.excerptForLocalReview}</blockquote>)}
      <label>{t('闭合表达','Closed proposition')}<textarea data-testid="digest-expression" rows={4} value={c.expr} onChange={e=>change({expr:e.target.value,reuse:null})}/></label>
      <button data-testid="digest-compile" className="rr-button" disabled={busy||!c.expr.trim()} onClick={run}>{busy?'…':t('重试编译并查重','Compile and compare')}</button>
      {result&&<><p data-testid="digest-typed">{result.wellTyped?t('类型通过，真值未核','Typed, truth unreviewed'):result.error}</p>
        {result.wellTyped&&<details className="ms-fold"><summary>{t('规范树与载荷','Canonical tree and hash')}</summary><pre>{JSON.stringify(result,null,2)}</pre></details>}
        {result.hits?.map((h,i)=><div className="ms-line" key={i}>
          <p>{h.ref.id}@{h.ref.version}#{h.ref.anchor}</p>
          {h.match==='same-formal-payload'?<button className="ms-link" onClick={()=>change({reuse:h.ref})}>{t('确认背景与原意一致，精确复用','Background checked, reuse this version')}</button>:
            t('只有语法相同，另核背景。','Syntax only. Review the context.')}</div>)}
      </>}
      {c.reuse&&<p>{t('已选复用','Reuse')} · {c.reuse.id}@{c.reuse.version}#{c.reuse.anchor}　<button className="ms-link" onClick={()=>change({reuse:null})}>{t('另建','Keep separate')}</button></p>}
      <label>{t('原意、量词与条件说明','Meaning, binders and conditions')}<textarea rows={3} value={c.meaning} onChange={e=>change({meaning:e.target.value})}/></label>
      <button className="ms-link" onClick={()=>{set({claims:p.claims.filter((_,i)=>i!==id)});setTest(undefined);}}>
        {t('移出本次陈述表，仍保留原段','Remove claim and keep source')}</button>
    </section>}
    <details className="ms-fold"><summary>{t('联合推导与命题层建议','Joint premises and propositional suggestions')}</summary>
      {p.propositionalSuggestions.map((x,i)=><p key={i}><code>{x.from.join(', ')||'∅'} ⊢ {x.to}</code> · {x.support}</p>)}
      <p>{t('建议基于最初试译，编辑后要重算。proof 须能在阅读稿内定位。同一行的 from 数组是联合前提。','Suggestions refer to the original trial. The proof excerpt must occur in the reading. Each from array is a joint premise.')}</p>
      <label>{t('推导记录','Inference records')}<textarea rows={8} value={relations} onChange={e=>setRelations(e.target.value)}/></label>
      <button className="ms-link" onClick={()=>{
        try{const list=JSON.parse(relations);if(!Array.isArray(list)||list.some(r=>!r||!Array.isArray(r.from)||!r.from.every((x:unknown)=>typeof x==='string')||
          !['id','to','title','context','why','proof'].every(k=>typeof r[k]==='string')))throw Error('JSON');
          set({relations:list});setError('');}catch(e){setError(messageOf(e));}
      }}>{t('应用推导表','Apply records')}</button>
    </details>
    {error&&<p role="alert">{error}</p>}
  </>;
}
export function ReviewText({sheet,update}:Props){
  const t=useWords(), {plan:p}=sheet;
  const set=(patch:Partial<Plan>)=>update({...sheet,plan:{...p,...patch}});
  const loose=p.items.filter(r=>(r.disposition==='formal')!==p.claims.some(c=>c.items.includes(r.id)));
  return <section className="ms-sheet">
    <h3>{t('阅读承诺与审阅记录','Reading and review')}</h3>
    <div className="ms-pair"><label>{t('候选编号','Candidate ID')}<input value={p.id} onChange={e=>set({id:e.target.value})}/></label>
      <label>{t('版本','Version')}<input value={p.version} onChange={e=>set({version:e.target.value})}/></label></div>
    <label>{t('标题','Title')}<input value={p.title} onChange={e=>set({title:e.target.value})}/></label>
    <label>{t('读完后能做什么，每行一项','Learning goals, one per line')}
      <textarea value={p.goals.join('\n')} onChange={e=>set({goals:e.target.value.split('\n')})}/></label>
    <label>{t('公共阅读稿 · Markdown','Reading · Markdown')}<textarea data-testid="digest-reading" value={p.reading} rows={12} onChange={e=>set({reading:e.target.value})}/></label>
    <WritingPreview text={p.reading}/>
    {loose.length>0&&<p className="ms-warning">{t('本段分派与陈述来源不一致','Statement and disposition disagree')} · {loose.map(x=>x.id).join(', ')}</p>}
    {!!p.pageIssues.length&&<label>{t('疑难页的核对结果','Page review')} · {p.pageIssues.join(', ')}
      <textarea value={p.pagesChecked} onChange={e=>set({pagesChecked:e.target.value})}/></label>}
    {sheet.proposals?.map((r,i)=><div key={i} className="ms-hint">{r.label} · {r.claimIds.join(', ')}<p>{r.uncertainties.join(' / ')}</p></div>)}
    <label>{t('审阅说明 · 变更、条件与未决问题','Review notes · Changes, conditions and open questions')}
      <textarea rows={4} value={p.editorNote} onChange={e=>set({editorNote:e.target.value})}/></label>
    <p className="ms-faint">{t('候选的出处、公开重述、阅读稿和推导依据会随内容包一起导出。请确认未包含私人材料或无权分发的原文。','The candidate includes attributions, paraphrases, reading and arguments. Check for private or restricted content before export.')}</p>
  </section>;
}
