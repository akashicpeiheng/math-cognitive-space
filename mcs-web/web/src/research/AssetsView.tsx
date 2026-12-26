import { useEffect,useMemo,useRef,useState } from 'react';
import {ResearchText,WritingPreview} from './ResearchReading';
import { ResearchReply,excerptQuestion } from '../studio/ResearchReply';
import type { Seed } from '../../../shared/research-run.mjs';
import { assetKey,assetKinds,type AssetKind,type ResearchAsset,type ResearchSnapshot } from './assets';
import { dependencyGaps,scopeKeys,toBase64 } from './exchange-model';
import { freshId } from './evidence';
import { autoVersion,replaySeed } from './projection';
import { transcript } from './transcript';
import { useWords,Icon,message } from './controls';

function useKind(){
  const t=useWords();
  const labels:Record<AssetKind,string>={question:t('问题','Question'),object:t('对象','Object'),definition:t('定义','Definition'),
    assumption:t('假设','Assumption'),claim:t('命题','Claim'),proof:t('证明','Proof'),counterexample:t('反例','Counterexample'),
    experiment:t('实验','Test'),attempt:t('探索记录','Log'),theory:t('理论','Theory'),literature:t('文献','Source'),
    note:t('札记','Note'),file:t('附件','File')};
  return (key:AssetKind)=>labels[key];
}
type Props={localReplies?:boolean;snapshot:ResearchSnapshot;previous?:ResearchAsset[];add:(a:ResearchAsset[])=>void;question:(key:string)=>void;
  reuse:(seed:Seed,source:ResearchAsset)=>void;review:(a:ResearchAsset)=>void;exchange:()=>void;build:(a?:ResearchAsset)=>void;
  replay:(source:ResearchAsset,progress:(step:number)=>boolean)=>Promise<void>};
const short=(k:string)=>k.slice(0,13)+'…@'+k.split('@').pop()?.slice(0,8);

function Author({snapshot,save,prior,close}:{snapshot:ResearchSnapshot;save:(a:ResearchAsset)=>void;prior?:ResearchAsset;close:()=>void}){
  const t=useWords(),name=useKind();
  const [kind,change]=useState<AssetKind>(prior?.kind??'note');
  const [title,setTitle]=useState(prior?.title??''),[text,setText]=useState(prior?.body??'');
  const [refs,setRefs]=useState<string[]>(prior?.refs??(snapshot.questionId?[snapshot.questionId]:[]));
  const [file,setFile]=useState<File>(),[error,setError]=useState('');
  const submit=async()=>{
    try{
      if(!title.trim()||(!text.trim()&&!file))throw new Error(t('先写标题和内容。','Enter a title and content.'));
      if(kind==='file'&& !file)throw new Error(t('请指定附件。','Select a file.'));
      if(file&&file.size>12*1024*1024)throw new Error(t('附件需在 12 MiB 以内。','Attachment limit is 12 MiB.'));
      const data=file?{name:file.name,mime:file.type,base64:toBase64(new Uint8Array(await file.arrayBuffer()))}:undefined;
      const asset=autoVersion(prior?.id??freshId('item'),{kind,title:title.trim(),body:text,evidence:'NOT-CLAIMED',refs,
        ...(prior?{source:assetKey(prior)}:{}),...(data?{file:data}:{})});
      save(asset);close();
    }catch(e){setError(message(e));}
  };
  return <div className="rr-stack">
    <div className="rr-row">
      <select className="rr-field" disabled={!!prior} aria-label={t('资产类型','Asset type')} value={kind}
        onChange={e=>{change(e.target.value as AssetKind);setFile(undefined);}}>
        {assetKinds.map(k=><option key={k} value={k}>{name(k)}</option>)}
      </select>
      <input className="rr-field rr-grow" aria-label={t('资产标题','Asset title')} maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}
        placeholder={t('资产标题','Asset title')}/>
    </div>
    {kind==='file'&&<input type="file" className="rr-field" aria-label={t('研究附件','Attachment')} onChange={e=>{
      const f=e.target.files?.[0];setFile(f);if(!title&&f)setTitle(f.name);
    }}/>}
    <textarea value={text} onChange={e=>setText(e.target.value)} placeholder={t('写下适用范围、条件和核对办法','State the scope, hypotheses and checks')}
      aria-label={t('资产内容','Asset text')} rows={6} className="rr-field"/>
    <WritingPreview text={text}/>
    <details className="rr-small-details"><summary>{t('引用准确版本','Versioned dependencies')} · {refs.length}</summary>
      <div className="rr-checklist">{snapshot.assets.map(a=><label key={assetKey(a)}>
        <input type="checkbox" checked={refs.includes(assetKey(a))} onChange={e=>setRefs(e.target.checked?[...refs,assetKey(a)]:refs.filter(k=>k!==assetKey(a)))}/>
        {name(a.kind)} · {a.title} <small>{short(assetKey(a))}</small>
      </label>)}</div>
    </details>
    {prior && <small>{t('新文本另存为版本，旧证据和执行输入不会转移。','This text gets a new revision. Prior verification and executable inputs stay with the original.')}</small>}
    {error&&<div role="alert" className="rr-alert">{error}</div>}
    <div className="rr-row">
      <button className="rr-button is-primary" onClick={submit}>{t('保存资产','Save asset')}</button>
      <button className="rr-button" onClick={close}>{t('取消','Cancel')}</button>
    </div>
  </div>;
}

export function AssetsView({localReplies,snapshot,previous,add,question,reuse,review,exchange,build,replay}:Props){
  const t=useWords(),name=useKind();
  const [editing,edit]=useState<ResearchAsset|null>();
  const [search,find]=useState(''),[kind,setKind]=useState('');
  const [replyTo,setReplyTo]=useState<{asset:ResearchAsset;question:ResearchAsset}>();
  const [focus,select]=useState('');
  const [compare,selectCompare]=useState('');
  const [total,limit]=useState(40);
  const [step,setStep]=useState<number>();
  const playing=useRef(false);
  useEffect(()=>()=>{playing.current=false;},[]);
  const play=async(item:ResearchAsset)=>{
    if(playing.current)return;
    playing.current=true;setStep(0);
    try {await replay(item,i=>{if(playing.current)setStep(i);return playing.current;});}
    finally {playing.current=false;setStep(undefined);}
  };
  const items=snapshot.assets, q=snapshot.questionId;
  const older=useMemo(()=>{
    const keys=new Set(items.map(assetKey));
    return previous?.filter(a=>!keys.has(assetKey(a)))??[];
  },[items,previous]);
  const index=useMemo(()=>new Map([...older,...items].map(a=>[assetKey(a),a])),[items,older]);
  const scope=useMemo(()=>scopeKeys(snapshot,q),[snapshot,q]);
  const missing=useMemo(()=>dependencyGaps(items),[items]);
  const matches=items.filter(a=>scope.has(assetKey(a))&&(!kind||a.kind===kind)&&
    [a.id,a.title,a.body,a.version].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  const active=index.get(focus);
  const alternatives=active?[...items,...older].filter(a=>a.id===active.id&&a!==active):[];
  const inspect=(a:ResearchAsset)=>{
    const s=replaySeed(a),log=transcript(a);
    const origin=localReplies?excerptQuestion(a,index):undefined;
    return <div key={assetKey(a)} className="rr-asset-card rr-stack">
      <div><small>{name(a.kind)} · {a.evidence}</small><h3>{a.title}</h3></div>
      <code>{assetKey(a)}</code>
      {older.includes(a)&&<small className="rr-warning">{t('历史记录，仅供比较。当前复核以新版为准。','Historical record for comparison. Consult the latest review.')}</small>}
      <ResearchText text={a.body}/>
      {a.source&&(a.source.length>160?<details className="rr-small-details" data-testid="asset-provenance">
        <summary>{a.source.includes('外部未复核 / External, unreviewed')
          ?t('外部未复核 · 查看来源与摘要','External, unreviewed · Source and digests')
          :t('查看完整来源','Show full source')}</summary>
        <small>{a.source}</small>
      </details>:<small>{a.source}</small>)}
      {a.file&&<small>{a.file.name} · {a.file.mime}</small>}
      {a.data!==undefined&&<details className="rr-small-details"><summary>{t('核对结构化原件','Structured original')}</summary>
        <pre className="rr-expr">{JSON.stringify(a.data,null,2)}</pre>
      </details>}
      {a.refs.length>0&&<div className="rr-row">{t('引用','Uses')}
        {a.refs.map(k=>index.has(k)?<button className="rr-text-button" key={k} onClick={()=>{select(k);selectCompare('');}}>{index.get(k)?.title}</button>:<span className="rr-warning" key={k}>{k}</span>)}
      </div>}
      {!older.includes(a)&&<div className="rr-row">
        {origin&&<button type="button" className="rr-button is-primary" data-testid="edit-reply"
          onClick={()=>setReplyTo({asset:a,question:origin})}>{t('按选段写答复','Reply to selected excerpts')}</button>}
        {s&&<button className="rr-button is-primary" data-testid="use-asset" onClick={()=>reuse(s,a)}>{t('载入复算','Load for replay')}</button>}
        {log&&(step===undefined?<button className="rr-button is-primary" data-testid="replay-trace" onClick={()=>void play(a)}>
          {t('逐步重放','Replay all')} · {log.trace.length}</button>:<button className="rr-button" onClick={()=>{playing.current=false;}}>
          {t('取消复算','Cancel replay')} · {step}/{log.trace.length}</button>)}
        {a.kind==='theory'?<button className="rr-button" onClick={()=>build(a)}>{t('修订理论','Revise theory')}</button>:
        <button className="rr-button" onClick={()=>edit(a)}>{t('修订文本','New revision')}</button>}
        {!['file','question'].includes(a.kind)&&<button className="rr-button" onClick={()=>review(a)}>{t('纳入证据核对','Review evidence')}</button>}
      </div>}
    </div>;
  };
  if(replyTo&&localReplies)return <ResearchReply {...replyTo} cancel={()=>setReplyTo(undefined)}
    save={a=>{add([a]);select(assetKey(a));setReplyTo(undefined);}}/>;
  if(editing!==undefined)return <Author prior={editing??undefined} close={()=>edit(undefined)} snapshot={snapshot} save={a=>{add([a]);select(assetKey(a));if(a.kind==='question')question(assetKey(a));}}/>;
  return <div className="rr-stack">
    <div className="rr-row">
      <button className="rr-button" onClick={()=>edit(null)}><Icon name="add"/>{t('添加材料','Add material')}</button>
      <button className="rr-button" onClick={()=>build()}><Icon name="branch"/>{t('组织理论','Build theory')}</button>
      <button className="rr-button is-primary" onClick={exchange} data-testid="go-exchange"><Icon name="package"/>{t('打包、提示词与带回','Package, prompts and import')}</button>
    </div>
    <div className="rr-row">
      <select className="rr-field rr-grow" aria-label={t('按问题归集','Group by question')} value={q} onChange={e=>{question(e.target.value);select('');}}>
        <option value="">{t('全部问题与未归类','All questions and unfiled')}</option>
        {items.filter(a=>a.kind==='question').map(a=><option key={assetKey(a)} value={assetKey(a)}>{a.title} · {a.source?.slice(0,19)}</option>)}
      </select>
      <select className="rr-field" value={kind} onChange={e=>setKind(e.target.value)} aria-label={t('筛选类型','Filter type')}>
        <option value="">{t('全部类型','All types')}</option>
        {assetKinds.map(k=><option key={k} value={k}>{name(k)}</option>)}
      </select>
      <input className="rr-field" type="search" aria-label={t('搜索资产','Find asset')} placeholder={t('搜索资产','Find asset')} value={search} onChange={e=>find(e.target.value)}/>
    </div>
    {older.length>0&&<details className="rr-small-details" data-testid="prior-assets">
      <summary>{t('本研究的历史证据与记录','Prior evidence and logs in this study')} · {older.length}</summary>
      <p>{t('旧记录保存在私人备份中。打包时可以逐项追加。','Private backups retain these records. Select individual versions to include in a package.')}</p>
      <div className="rr-choice-list">{[...older].reverse().map(a=><button className="rr-choice" key={assetKey(a)} onClick={()=>{
        select(assetKey(a));const current=items.find(x=>x.id===a.id);selectCompare(current?assetKey(current):'');
      }}><span>{a.title}<small>{short(assetKey(a))}</small></span><span>{a.evidence}</span></button>)}</div>
    </details>}
    {active && <div className="rr-stack">
      <div className="rr-row">
        <button className="rr-text-button" onClick={()=>select('')}>{t('收起详情','Close detail')}</button>
        {alternatives.length>0&&<select className="rr-field" aria-label={t('比较版本','Compare revision')} value={compare} onChange={e=>selectCompare(e.target.value)}>
          <option value="">{t('选择其他版本','Other revisions')}</option>
          {alternatives.map(a=><option key={assetKey(a)} value={assetKey(a)}>{older.includes(a)?t('旧版','Prior')+' · ':''}{a.version} · {a.title}</option>)}
        </select>}
      </div>
      <div className="rr-timeline">{inspect(active)}{index.get(compare)&&inspect(index.get(compare)!)}</div>
    </div>}
    <span className="rr-muted">{matches.length} / {items.length} {t('项资产','assets')} · {t('仅包含已提交或指定的材料','Only submitted or attached material')}</span>
    <div className="rr-choice-list">
      {matches.slice(0,total).map(a=><button key={assetKey(a)} className="rr-choice" data-kind={a.kind} aria-current={assetKey(a)===focus}
        onClick={()=>{select(assetKey(a));selectCompare('');document.querySelector('.rr-dialog-body')?.scrollTo(0,0);}}>
        <span><strong>{a.title}</strong><small>{name(a.kind)} · {short(assetKey(a))}</small></span>
        <span>{a.evidence}<small>{missing.has(assetKey(a))?t('缺少依赖','Missing reference'):a.refs.length+' '+t('个引用','refs')}</small></span>
      </button>)}
    </div>
    {matches.length>total&&<button className="rr-text-button" onClick={()=>limit(total+40)}>{t('更多','Show more')}</button>}
    {!matches.length && <div className="rr-muted">{t('可从草稿发起研究、添加材料，或带回一份研究包。','Submit a selection, attach material, or open a research package.')}</div>}
  </div>;
}

export function TheoryView({snapshot,prior,create}:{snapshot:ResearchSnapshot;prior?:ResearchAsset;create:(asset:ResearchAsset)=>void}) {
  const t=useWords(),label=useKind();
  const scope=scopeKeys(snapshot,snapshot.questionId);
  const options=snapshot.assets.filter(a=>scope.has(assetKey(a))||prior?.refs.includes(assetKey(a)));
  const [title,setTitle]=useState(prior?.title??snapshot.title);
  const [intro,setIntro]=useState(prior?.body??options.find(a=>(a.data as {schema?:string})?.schema==='mcs-outline/1')?.body??'');
  const [chosen,select]=useState(()=>new Set(prior?.refs??options.filter(a=>['definition','question','claim','assumption','proof','counterexample'].includes(a.kind)).map(assetKey)));
  const records=options.filter(a=>chosen.has(assetKey(a)));
  const gaps=dependencyGaps(records);
  const save=()=>{
    const asset=autoVersion(prior?.id??freshId('theory'),{kind:'theory',title:title.trim(),body:intro.trim()||title.trim(),refs:records.map(assetKey),
      evidence:'NOT-CLAIMED',data:{schema:'mcs-theory/1',sections:records.map(a=>({kind:a.kind,key:assetKey(a)}))},
      ...(prior?{source:assetKey(prior)}:{})});
    create(asset);
  };
  return <div className="rr-stack">
    <label className="rr-label">{t('理论名称','Theory name')}
      <input className="rr-field" value={title} data-testid="theory-title" maxLength={140} onChange={e=>setTitle(e.target.value)}/></label>
    <textarea className="rr-field" rows={4} aria-label={t('理论范围','Scope')} value={intro} onChange={e=>setIntro(e.target.value)}
      placeholder={t('说明想保留的结构、适用背景与尚未解决的问题。','Describe the structure, domain of validity and open problems.')}/>
    <div className="rr-row">
      <button className="rr-text-button" onClick={()=>select(new Set(options.map(assetKey)))}>{t('全选','Select all')}</button>
      <button className="rr-text-button" onClick={()=>select(new Set())}>{t('清空选择','Clear')}</button>
      <span className="rr-muted">{records.length} / {options.length}</span>
    </div>
    <div className="rr-checklist">{options.map(a=><label key={assetKey(a)}>
      <input type="checkbox" checked={chosen.has(assetKey(a))} onChange={e=>{
        const next=new Set(chosen);if(e.target.checked)next.add(assetKey(a));else next.delete(assetKey(a));select(next);
      }}/>
      {label(a.kind)} · {a.title} <small>{a.evidence}</small>
    </label>)}</div>
    <div className="rr-muted">{t('新分支固定所选版本，保留原证据等级与引用。','A new branch pins the selected versions with their original evidence and references.')}
      {gaps.size>0 && t(' 部分依据仍需通过引用展开。',' Expand references for indirectly included prerequisites.')}</div>
    <button className="rr-button is-primary" data-testid="create-theory" onClick={save} disabled={!title.trim()||!records.length}>{t('建立独立理论分支','Create theory branch')}</button>
  </div>;
}
