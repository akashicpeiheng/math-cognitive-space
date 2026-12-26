import { useLayoutEffect,useRef,useState } from 'react';
import { useWords } from '../research/controls';
import { assetKey, textPrefix, type ResearchAsset } from '../research/assets';
import { autoVersion } from '../research/projection';
import { ProposalEditor } from './ProposalEditor';
import { editableSuggestion,parseSuggestion,type Suggestion } from './proposals';
import './studio.css';

interface SelectedQuestion {
  schema:'mcs-digest-request/2';
  segments:{id:string;text:string}[];
  signature:Record<string,unknown>;
}

// This path is text-only. The recipient has neither the whole book nor the
// sender's catalog. Actual matching and compilation happen back at the source.
function readable(x:unknown):x is SelectedQuestion {
  const q=x as Partial<SelectedQuestion>|null;
  if(q?.schema!=='mcs-digest-request/2'||!q.signature||typeof q.signature!=='object'||
     Array.isArray(q.signature)||!Array.isArray(q.segments)||q.segments.length<1||q.segments.length>60)return false;
  const ids=new Set<string>();
  let chars=0;
  for(const row of q.segments){
    if(!row||typeof row.id!=='string'||!/^p[1-9]\d*\.l[1-9]\d*$/.test(row.id)||ids.has(row.id)||
      typeof row.text!=='string'||!row.text.trim())return false;
    chars+=row.text.length;
    ids.add(row.id);
  }
  return chars<=360000 && JSON.stringify(q.signature).length<=180000;
}

export function ResearchReply({asset,question,save,cancel}:{
  asset:ResearchAsset;question:ResearchAsset;save:(value:ResearchAsset)=>void;cancel:()=>void;
}){
  const t=useWords(),[error,setError]=useState('');
  const top=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{top.current?.scrollIntoView({block:'start'});},[]);
  const data=question.data;
  if(!readable(data))return null;
  const ids=data.segments.map(s=>s.id);
  const submit=(draft:Suggestion)=>{
    try{
      const body=JSON.stringify(draft,null,2);
      parseSuggestion(body,ids);
      save(autoVersion(asset.id,{title:textPrefix(draft.title.trim(),200),body,
        kind:'attempt',evidence:'NOT-CLAIMED',refs:[...asset.refs],source:assetKey(asset)}));
    }catch(e){setError(e instanceof Error?e.message:t('请补全提案','Complete the draft'));}
  };
  return <div ref={top} className="ms-desk ms-answer" data-testid="edit-excerpt-reply">
    <h3>{t('按选段写答复','Reply to selected excerpts')}</h3>
    <details className="ms-fold"><summary>{t('选段和形式签名','Excerpts and signature')} · {data.segments.length}</summary>
      {data.segments.map(s=><section key={s.id}><strong>{s.id}</strong><pre>{s.text}</pre></section>)}
      <pre>{JSON.stringify(data.signature,null,2)}</pre>
    </details>
    <ProposalEditor initial={editableSuggestion(asset.body,ids)} excerpts={data.segments} busy={false}
      error={error} submit={submit} cancel={cancel} reply/>
  </div>;
}

export function excerptQuestion(asset:ResearchAsset,index:Map<string,ResearchAsset>){
  if(asset.kind!=='attempt'||asset.refs.length!==1)return;
  const q=index.get(asset.refs[0]);
  if(q?.kind!=='question'||!readable(q.data))return;
  try{editableSuggestion(asset.body,q.data.segments.map(s=>s.id));return q;}
  catch{return;}
}
