import { useEffect,useState,useRef } from 'react';
import { useWords } from '../research/controls';
import { localEndpoint,localPorts,validModel } from '../research/source-requests';
import { requestSource } from '../research/source-transport';
import { ResearchReading } from '../research/ResearchReading';
import { localStudio,download,messageOf } from './client';
import { requestPack,readReply,selected,type ReplySet,type ReplyRecord } from './files';
import { ProposalEditor } from './ProposalEditor';
import { parseSuggestion,append,draftStudy,echoes,editableSuggestion,replyTemplate,type Suggestion } from './proposals';
import type { Sheet,Test,Design } from './types';

interface Props {sheet:Sheet;keys:string[];apply:(sheet:Sheet)=>void}
export function Propose({sheet,keys,apply}:Props){
  const t=useWords();
  const {input,plan}=sheet;
  const [model,setModel]=useState(''),[port,setPort]=useState('1234'),[allowed,setAllowed]=useState(false);
  const [structured,setStructured]=useState(false);
  const [raw,setRaw]=useState(''),[origin,setOrigin]=useState(''),[picked,setPicked]=useState<string[]>([]);
  const [options,setOptions]=useState<ReplySet>();
  const [result,setResult]=useState<{tests:Test[];draft:Design;exerciseError:string;value:ReturnType<typeof parseSuggestion>}>();
  const [edit,setEdit]=useState<{body:Suggestion;ids:string[];label:string}>();
  const [busy,setBusy]=useState(false),[err,setErr]=useState('');
  const [take,setTake]=useState({claims:[] as boolean[],reading:true,exercise:true});
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  const rows=selected(input,keys),signature=JSON.stringify(input.environment);
  // Changing the selection cancels consent. A draft still belongs to its original excerpts.
  const selection=JSON.stringify(keys);
  useEffect(()=>{setAllowed(false);active.current?.abort();},[selection,signature]);
  const eligible=rows.length>0&&rows.length<=10&&rows.every(r=>r.text.length<=3200)&&
    rows.reduce((n,x)=>n+x.text.length,0)<=12000&&signature.length<=10000;
  const reset=(body:string,label:string,ids:string[])=>{setRaw(body);setOrigin(label);setPicked(ids);setResult(undefined);setOptions(undefined);};
  const openReply=(item:ReplyRecord,ids:string[])=>{
    reset(item.body,t('研究包答复','Research reply')+' · '+item.title+' · '+item.id+'@'+item.version,ids);
  };
  async function run(fn:(signal:AbortSignal)=>Promise<void>) {
    const c=new AbortController();
    active.current=c;
    setBusy(true);setErr('');
    try{await fn(c.signal);}catch(e){if(!c.signal.aborted)setErr(messageOf(e));}
    finally{setBusy(false);}
  }
  const examine=async(body:string,ids:string[],description:string,signal:AbortSignal)=>{
    const value=parseSuggestion(body,ids);
    const draft=draftStudy(value,plan,ids,description);
    const tests=value.claims.length?await localStudio<Test[]>({op:'compile',env:sheet.material.env,
        expressions:value.claims.map(c=>c.expr)},signal):[];
    let exerciseError='';
    try {await localStudio({op:'audit',study:draft,budget:64},signal);}
    catch(e) {exerciseError=messageOf(e);}
    signal.throwIfAborted();
    setResult({value,draft,tests,exerciseError});
    const risks=echoes(value,selected(input,ids));
    setTake({claims:tests.map((c,i)=>c.wellTyped&&!plan.claims.some(x=>x.expr===value.claims[i].expr&&x.items.includes(value.claims[i].at))),
      reading:!risks.reading.length,exercise:!exerciseError&&!risks.example.length});
  };
  const ask=()=>run(async signal=>{
    if(!eligible||!allowed||!validModel(model))return;
    setAllowed(false);
    setResult(undefined);
    let response;
    try{
      response=await requestSource({mode:'digest',model,port,english:t('zh','en')==='en',
        segments:rows,signature,structured},signal) as {content:string};
    }catch{
      throw Error(t('本次没有收到答复。请核对本机服务、模型名、跨域与格式支持，或用研究包接续。',
        'No response. Check the local service, ID, CORS and format support, or use an exchange package.'));
    }
    signal.throwIfAborted();
    const label='本机模型 '+model;
    reset(response.content,label,keys);
    await examine(response.content,keys,label,signal);
  });
  const check=()=>run(signal=>examine(raw,picked,origin,signal));
  const risks=result?echoes(result.value,selected(input,picked)):undefined;
  function review() {
    setErr('');
    try{
      const ids=raw?picked:keys;
      setEdit({body:raw?editableSuggestion(raw,ids):replyTemplate(ids[0]),ids,label:origin||'手工转录'});
    }catch{
      setErr(t('答复的字段不全。请先按答复范本修正格式，再逐项校订。','Fix the response structure using the template before editing fields.'));
    }
  }
  const resubmit=(draft:Suggestion)=>run(async signal=>{
    if(!edit)return;
    const body=JSON.stringify(draft);
    await examine(body,edit.ids,edit.label,signal);
    setRaw(body);setPicked(edit.ids);setOrigin(edit.label);setEdit(undefined);
  });
  if(edit)return <section className="ms-sheet ms-generate">
    <ProposalEditor initial={edit.body} excerpts={selected(input,edit.ids)} busy={busy} error={err}
      cancel={()=>{setErr('');setEdit(undefined);}} submit={resubmit}/>
    {busy&&<p role="status">{t('核对中…','Checking…')} <button className="ms-link" onClick={()=>active.current?.abort()}>{t('中止','Cancel')}</button></p>}
  </section>;
  return <section className="ms-sheet ms-generate">
    <h3>{options?t('带回的答复','Returned replies'):raw?t('核读草稿','Review draft'):
      t('从选段起草','Draft from excerpts')+' · '+keys.length}</h3>
    <p>{t('在原段旁勾选要交给研究者或本机模型的内容。只带出勾选的文字和当前签名，研究包另附版本定位。','Select excerpts beside the source. Only those texts and the signature are sent. Packages include version references.')}</p>
    {!!keys.length&&<details className="ms-fold"><summary>{t('逐字预览选段和签名','Inspect the exact excerpts and signature')}</summary>
      <pre>{JSON.stringify({segments:rows,signature:input.environment},null,2)}</pre></details>}
    <div className="ms-actions">
      <button className="rr-button" disabled={!keys.length||busy} data-testid="digest-request" onClick={()=>run(async()=>{
        download(await requestPack(input,keys),'mcs-excerpts.zip');
      })}>{t('导出选段研究包','Export selected excerpts')}</button>
      <button className="ms-link" type="button" onClick={review} disabled={busy||!(raw?picked:keys).length} data-testid="digest-edit">
        {raw?t('逐项校订','Review fields'):t('从空白提案起草','Start a draft')}</button>
      <label className="ms-file">{t('带回答复包','Read reply package')}
        <input type="file" accept=".zip" disabled={busy} onChange={e=>{
          const file=e.target.files?.[0];e.target.value='';
          if(file)run(async signal=>{
            reset('','',[]);setAllowed(false);
            const x=await readReply(file,input);
            signal.throwIfAborted();
            if(x.replies.length===1)openReply(x.replies[0],x.keys);
            else setOptions(x);
          });
        }}/></label>
    </div>
    {options&&<section data-testid="select-reply" className="ms-replies">
      <h4>{t('有多份答复，先选一份核对','Select a reply to review')}</h4>
      <p className="ms-faint">{t('对应原段','Source excerpts')}　{options.keys.join(' · ')}</p>
      {options.replies.map((item,i)=><article key={item.id+'@'+item.version}>
        <div className="ms-bar">
          <div><strong>{item.title}</strong><small>{t('版本','Revision')}　{item.version.slice(0,10)}</small></div>
          <button type="button" disabled={busy} className="rr-button" data-testid={'select-reply-'+i}
            onClick={()=>openReply(item,options.keys)}>{t('核对这份答复','Review this reply')}</button>
        </div>
        <details><summary>{t('查看原文与完整版本','Full text and revision')}</summary>
          <code>{item.id}@{item.version}</code><pre>{item.body}</pre></details>
      </article>)}
    </section>}
    <p className="ms-faint">{t('在研究资产中打开「答复范本」，点「按选段写答复」。保存后连同原问题打包。也可直接粘贴答复 JSON。','Edit the response template in the lab and package it with the original question, or paste the response JSON below.')}</p>
    <details className="ms-fold" data-testid="digest-assistant">
      <summary>{t('可选 · 使用本机模型','Optional · Local model')}</summary>
      <div className="ms-pair">
        <label>{t('端口','Port')}<select data-testid="digest-port" disabled={busy} value={port} onChange={e=>{setPort(e.target.value);setAllowed(false);}}>
          {localPorts.map(p=><option key={p}>{p}</option>)}</select></label>
        <label>{t('模型名称','Model ID')}<input disabled={busy} value={model} data-testid="digest-model" onChange={e=>{setModel(e.target.value);setAllowed(false);}}/></label>
      </div>
      <p className="ms-faint">{localEndpoint(port)}</p>
      <label className="ms-check"><input type="checkbox" data-testid="digest-structured" checked={structured} disabled={busy} onChange={e=>{setStructured(e.target.checked);setAllowed(false);}}/>
        {t('按 JSON Schema 限定答复格式（须本机服务支持）','Constrain the reply with JSON Schema (requires local support)')}</label>
      <label className="ms-check"><input type="checkbox" checked={allowed} disabled={!eligible||busy} data-testid="digest-consent" onChange={e=>setAllowed(e.target.checked)}/>
        {t('已核对本次选段和签名，允许发送到以上本机服务。','I checked the excerpts and signature. Send them to this local endpoint.')}</label>
      {!eligible&&<p>{t('每次选 1 至 10 段，每段至多 3200 字，总计 12000 字以内，签名至多 10000 字。','Select 1–10 excerpts, up to 3,200 characters each, 12,000 in all. Signature limit is 10,000.')}</p>}
      <button className="rr-button" data-testid="digest-ask" onClick={ask} disabled={busy||!eligible||!allowed||!validModel(model)}>
        {t('拟出表达、阅读稿和发明题','Draft formulas, reading and exercises')}</button>
    </details>
    <details className="ms-fold" open={raw?true:undefined}>
      <summary>{t('核对提案原文','Review draft JSON')}</summary>
      {raw&&!!picked.length&&<p className="ms-faint">{t('这份草稿对应','This draft uses')} {picked.join('、')}</p>}
      <label>{origin||t('研究答复','Research reply')}<textarea data-testid="digest-response" value={raw} rows={7}
        disabled={busy} onChange={e=>reset(e.target.value,origin||'手工转录',raw&&picked.length?picked:keys)}/></label>
      <button className="rr-button" data-testid="digest-check-proposal" disabled={!raw||busy} onClick={check}>
        {t('试编译并检查题面','Compile and screen tasks')}</button>
    </details>
    {busy&&<p role="status">{t('处理中…','Processing…')} <button className="ms-link" onClick={()=>active.current?.abort()}>{t('中止','Cancel')}</button></p>}
    {err&&<p role="alert">{err}</p>}
    {result&&<section>
      <button className="ms-link" type="button" onClick={review} disabled={busy}>{t('对照原段校订提案','Edit alongside excerpts')}</button>
      <h4>{result.value.title}</h4>
      <p className="ms-faint">{t('勾选要保留的部分。重合和未通过的部分默认不追加。','Select the parts to retain. Repetitions and failed checks are off by default.')}</p>
      {result.tests.map((c,i)=><label key={i} className="ms-check">
        <input type="checkbox" checked={!!take.claims[i]} disabled={!c.wellTyped} onChange={e=>setTake({...take,
          claims:take.claims.map((v,j)=>j===i?e.target.checked:v)})}/>
        <span>{c.wellTyped?'✓':'×'} {result.value.claims[i].at} · {result.value.claims[i].expr} {c.error}<br/>
          {result.value.claims[i].meaning} {c.hits?.length?t(' · 有库中近似或匹配项',' · Potential matches'):''}</span>
      </label>)}
      {result.tests.some(x=>!x.wellTyped)&&<p className="ms-warning">{t('上面标 × 的表达未通过试编译。请在「逐项校订」中修改表达。','Edit the marked formulas under Review fields.')}</p>}
      <label className="ms-check"><input type="checkbox" checked={take.reading} onChange={e=>setTake({...take,reading:e.target.checked})}/>
        {t('阅读稿','Reading')}</label>
      {!!risks?.reading.length&&<p className="ms-warning">{t('与选段有连续文字重合，请对读并重写。','Wording overlaps. Check and rewrite.')} {risks.reading.join(', ')}</p>}
      <ResearchReading text={result.value.reading}/>
      <label className="ms-check"><input type="checkbox" checked={take.exercise} disabled={!!result.exerciseError} onChange={e=>setTake({...take,exercise:e.target.checked})}/>
        {t('发明题','Exercise')} · {result.draft.challenge}</label>
      {!!risks?.example.length&&<p className="ms-warning">{t('题中出现格式示范的措辞，核对问题与解答是否相符。','Example wording found. Check the task against the answer.')} {risks.example.join(' / ')}</p>}
      <details className="ms-fold"><summary>{t('对读题面、用途与答案','Compare prompts, purposes and answers')}</summary>
        {result.draft.tasks.map(q=><p key={q.id}>{q.ask}　{q.purpose}</p>)}
        <p>{result.draft.transfer}</p><p>{result.draft.answer}</p>
      </details>
      <p>{t('未决项','Uncertainties')} · {result.value.uncertainties.join(' / ')||'—'}</p>
      {result.exerciseError&&<p className="ms-warning" role="alert">{t('发明题','Exercise')} · {result.exerciseError}</p>}
      <button className="rr-button" disabled={busy||(!take.reading&&!take.exercise&&!take.claims.some(Boolean))} data-testid="digest-adopt" onClick={()=>{
        const chosen={...result.value,claims:result.value.claims.filter((_,i)=>take.claims[i]),reading:take.reading?result.value.reading:''};
        apply(append(sheet,chosen,take.exercise?result.draft:undefined,origin,picked));
        setResult(undefined);setRaw('');setPicked([]);setOrigin('');
      }}>{t('追加到草稿，逐项审阅','Append to draft for review')}</button>
    </section>}
  </section>;
}
