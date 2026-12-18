import { useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { api, formatError, useApi } from '../api';
import { useAuth } from '../auth';
import { useI18n } from '../i18n';
import { ContributionItem, newRoute } from '../components/ContributionItem';
import { download, statusText, unpack, wrap } from '../community-types';
import type { Draft, Entry, Item, Kind, Resource, Submission } from '../community-types';
import { Markdown } from '../components/Markdown';
import '../contributions.css';

function blank():Draft {return {title:'',credit:'',source:'',consent:false,items:[]};}
function differences(a:string,b:string) {
  const old=a.split('\n'),next=b.split('\n');let start=0,end=0;
  while(start<Math.min(old.length,next.length)&&old[start]===next[start])start++;
  while(end<Math.min(old.length,next.length)-start&&old[old.length-end-1]===next[next.length-end-1])end++;
  return [...old.slice(start,old.length-end).map(s=>'- '+s),...next.slice(start,next.length-end).map(s=>'+ '+s)].join('\n');
}
function OriginalDiff({item}:{item:Item}) {
  const {pick}=useI18n();
  const [load,setLoad]=useState(false);
  const id=item.kind==='route'?routeId(item.source):unpack(item.source)?.data?.id;
  const result=useApi<Entry&{source:string}>(load&&item.baseHash&&typeof id==='string'?'/contribution-resources/'+encodeURIComponent(id):null);
  if(!item.baseHash)return null;
  return <details onToggle={event=>setLoad(event.currentTarget.open)}><summary>{pick({zh:'对照公开原版',en:'Compare with public source'})}</summary>
    {result.error&&<p role="alert">{formatError(result.error)}</p>}
    {result.data&&(result.data.hash!==item.baseHash?<p>{pick({zh:'公开原版已变化，请重新载入基线。',en:'The published baseline changed. Reload the source.'})}</p>:<pre>{differences(result.data.source,item.source)||pick({zh:'内容相同',en:'Identical content'})}</pre>)}</details>;
}
function routeId(source:string) {
  try {return JSON.parse(source)?.id;} catch {return null;}
}
export function ContributionReference() {
  const {id}=useParams(),{hrefFor,pick}=useI18n(),result=useApi<Entry&{source:string}>('/contribution-resources/'+encodeURIComponent(id??''));
  return <article className="page"><Link to={hrefFor('/contribute')}>{pick({zh:'贡献数学内容',en:'Contribute mathematics'})}</Link>
    {result.error && <p role="alert">{formatError(result.error)}</p>}{result.data&&<><h1>{result.data.title}</h1><Markdown>{result.data.source}</Markdown></>}</article>;
}
export function ContributePage() {
  const auth=useAuth(),loc=useLocation();
  return <Workspace key={auth.identityKey+loc.pathname} />;
}
function Workspace() {
  const {locale,hrefFor}=useI18n(),t=(zh:string,en:string)=>locale==='en'?en:zh;
  const auth=useAuth(),[params]=useSearchParams(),loc=useLocation();
  const admin=auth.mode==='local'||auth.user?.role==='admin';
  const allowed=auth.mode==='local'||Boolean(auth.user);
  const review=loc.pathname.endsWith('/review');
  const endpoint=(review?'/authoring':'/me')+'/contributions';
  const resources=useApi<Resource>('/contribution-resources');
  const list=useApi<{submissions:{id:string;status:string;revision:number;title:string}[]}>(allowed&&(!review||admin)?endpoint:null);
  const [record,setRecord]=useState<Submission|null>(null),[draft,setDraft]=useState<Draft>(blank);
  const [active,setActive]=useState(0),[kind,setKind]=useState('node'),[existing,setExisting]=useState(params.get('revise')??'');
  const [message,setMessage]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
  const [preview,setPreview]=useState(false),[highlight,setHighlight]=useState<string>(loc.state?.excerpt??'');
  const lock=useRef(false);
  const editable=allowed&&!review&&(!record||['draft','changes'].includes(record.status));
  const items=draft.items;
  const update=(delta:Partial<Draft>)=>{setDraft(d=>({...d,...delta}));setDirty(true);setPreview(false);setMessage('');};
  const add=(next:Item[])=>{update({items:[...items,...next]});setActive(items.length);};
  const accept=(v:Submission)=>{setRecord(v);setDraft(v.draft);setDirty(false);setNote('');setPreview(false);};
  const work=async(fn:()=>Promise<void>)=>{
    if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
    try {await fn();}catch(e){setMessage(formatError(e));}finally{lock.current=false;setBusy(false);}
  };
  const maySwitch=()=>!dirty||window.confirm(t('离开未保存的改动？','Leave unsaved changes?'));
  const open=(id:string)=>{if(maySwitch())void work(async()=>{accept(await api<Submission>(endpoint+'/'+id));setActive(0);});};
  const run=(action:string)=>void work(async()=>{
    if(action==='check'){const report=await api<{files:Entry[]}>('/me/contributions/check',{method:'POST',body:{draft}});setMessage(t('预检通过，已核对文件','Preflight passed for')+' · '+report.files.map(f=>f.id).join(', '));return;}
    let row=record;
    if(!row){row=await api<Submission>(endpoint,{method:'POST',body:{draft}});setRecord(row);}
    if(action!=='save'||record)row=await api<Submission>(endpoint+'/'+row.id,{method:'PATCH',body:{action,baseRevision:row.revision,draft,note}});
    accept(row);list.reload();setMessage(t('已保存','Saved')+' · r'+row.revision+' · '+statusText(row.status,t));
  });
  const addTemplate=()=>{
    if(!resources.data)return;
    let source:string,type:Kind;
    if(kind==='reading'||kind==='planning'){type='route';source=JSON.stringify(newRoute(kind),null,2);}
    else if(kind==='node'){type='node';source=wrap('node',{schema:'mcs-node/1',id:'',version:'1',title:'',goals:[],objects:[],prerequisites:[]},highlight);}
    else {type='object';source=resources.data.templates[kind];}
    add([{kind:type,source,baseHash:null}]);
  };
  const importFiles=(files:File[])=>void work(async()=>{
    const added:Item[]=[];
    for(const file of files){if(file.size>250000)throw Error(t('文件过大','File too large')+': '+file.name);const source=await file.text();
      const type=file.name.toLowerCase().endsWith('.json')?'route':unpack(source)?.data?.schema?.split('/')[0]?.replace('mcs-','');
      if(!['node','object','relation','route'].includes(type))throw Error(t('未识别文件格式','Unknown file format')+': '+file.name);
      added.push({kind:type,source,baseHash:null});}
    if(added.length)add(added);
  });
  const revise=()=>void work(async()=>{
    const r=await api<Entry&{source:string}>('/contribution-resources/'+encodeURIComponent(existing));
    add([{kind:r.kind,source:r.source,baseHash:r.hash}]);
  });
  const stages=record?.history.filter(h=>h.snapshot)??[];
  const last=stages.at(-1)?.snapshot,previous=stages.at(-2)?.snapshot;
  const exportApproved=()=>void work(async()=>{const bundle=await api(endpoint+'/'+record!.id+'/export');download('approved-'+record!.id+'.json',JSON.stringify(bundle,null,2));});
  return <main className="page contrib-page">
    <header className="intro-hero"><Link to={hrefFor('/manual#manual-contribute')}>{t('贡献者手册','Contributor handbook')}</Link>
      {' · '}<Link to={hrefFor('/prompts')}>{t('提示词与模板','Prompts and templates')}</Link>
      <h1>{review?t('数学稿件审阅','Review mathematics submissions'):t('贡献数学内容','Contribute mathematics')}</h1>
      <p>{review?t('打开送审版本，核对数学内容和公开范围。','Open the submitted revision to review its mathematics and public materials.'):t('撰写讲解、登记形式对象或分享学习路线。可单项提交，也可把互相引用的材料放在同一稿件。','Write an explanation, register a formal object or share a learning route. Submit one item or a group of related materials.')}</p>
      {admin&&<Link to={hrefFor(review?'/contribute':'/contribute/review')}>{review?t('我的稿件','My submissions'):t('管理员审阅','Administrator review')}</Link>}
    </header>
    {resources.error&&<p role="alert">{formatError(resources.error)}</p>}
    {!review&&resources.data&&<details className="card"><summary>{t('下载模板与样稿','Download templates and a worked example')}</summary>
      <div className="card-actions">{Object.entries(resources.data.templates).map(([key,src])=><button key={key} onClick={()=>download(key+'.md',src)}>{key}</button>)}
      {(['reading','planning'] as const).map(k=><button key={k} onClick={()=>download(k+'.json',JSON.stringify(newRoute(k),null,2))}>{k}</button>)}
      <Link to={hrefFor('/contribute/reference/learn%3Agroup%3Ainjective-proof')}>{t('完整证明节点样稿','Worked proof node')}</Link></div></details>}
    {!allowed?<p><Link to={hrefFor('/login?next='+encodeURIComponent(loc.pathname))}>{t('登录后继续投稿','Sign in to submit')}</Link></p>:review&&!admin?<p>{t('需要管理员权限。','Administrator access required.')}</p>:<>
      {list.error&&<p role="alert">{formatError(list.error)}</p>}
      <section className="card"><h2>{review?t('审阅队列','Review queue'):t('我的稿件','My submissions')}</h2><div className="card-actions">
        {list.data?.submissions.map(r=><button key={r.id} disabled={busy} onClick={()=>open(r.id)}>{r.title||t('无标题','Untitled')} · {statusText(r.status,t)} · r{r.revision}</button>)}
        {list.data&&!list.data.submissions.length&&<p>{t('暂无稿件。','No submissions yet.')}</p>}
        {!review&&<button disabled={busy} onClick={()=>{if(maySwitch()){setRecord(null);setDraft(blank());setActive(0);setDirty(false);setPreview(false);setMessage('');}}}>{t('新稿件','New submission')}</button>}
      </div></section>
      {(!review||record)&&<>
        <fieldset disabled={busy||!editable} className="card contrib-editor"><legend>{t('公开稿件','Public materials')}</legend>
          <div className="contrib-fields">{([['title',t('稿件标题','Submission title')],['credit',t('公开署名','Public credit')],['source',t('来源、版本与位置','Source, edition and location')]] as const).map(([k,label])=><label key={k}>{label}<input value={draft[k]} onChange={e=>update({[k]:e.target.value})}/></label>)}</div>
          {editable&&resources.data&&<>
            {loc.state?.privateDraft&&<details><summary>{t('从私人笔记选取公开文字','Select public text from a private note')}</summary><p>{t('只粘贴要公开的段落，再添加阅读节点。','Paste just the passages you wish to publish, then add a reading node.')}</p><textarea value={highlight} onChange={e=>setHighlight(e.target.value)}/></details>}
            <div className="card-actions"><label>{t('新材料','New material')}<select value={kind} onChange={e=>setKind(e.target.value)}>{[['node',t('阅读节点','Reading node')],['atom',t('原子','Atom')],['molecule',t('分子','Molecule')],['unit',t('单元','Unit')],['topic',t('话题','Topic')],['subdiscipline',t('子学科','Subdiscipline')],['reading',t('阅读路线','Reading sequence')],['planning',t('规划路线','Planner route')]].map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><button onClick={addTemplate}>{t('添加材料','Add material')}</button></div>
            <div className="card-actions"><label>{t('修订已有内容','Revise published material')}<select value={existing} onChange={e=>setExisting(e.target.value)}><option value="">—</option>{resources.data.entries.map(r=><option key={r.id} value={r.id}>{r.title} · {r.id}</option>)}</select></label><button disabled={!existing} onClick={revise}>{t('载入原版','Load original')}</button></div>
            <label>{t('添加 Markdown 或路线 JSON，可多选','Add Markdown or route JSON files (multiple allowed)')}<input type="file" multiple accept=".md,.json" onChange={e=>{const files=[...(e.target.files??[])];e.target.value='';importFiles(files);}}/></label>
          </>}
          {items.length>0&&<><label>{t('正在编辑的文件','Selected file')}<select value={active} onChange={e=>setActive(Number(e.target.value))}>{items.map((f,i)=><option key={i} value={i}>{i+1} · {f.kind}</option>)}</select></label>
            {editable&&<button onClick={()=>{update({items:items.filter((_,i)=>i!==active)});setActive(0);}}>{t('移除此文件','Remove this file')}</button>}</>}
          {editable&&items[active]&&resources.data&&<ContributionItem key={(record?.id??'new')+active} item={items[active]} resources={resources.data} group={items} t={t} change={item=>update({items:items.map((v,i)=>i===active?item:v)})}/>}
          <label><input type="checkbox" checked={draft.consent} onChange={e=>update({consent:e.target.checked})}/>{t('已核对公开材料、署名和来源，同意原创教学内容以 CC BY 4.0 发布。','I checked the public materials, credits and sources, and agree to publish my original teaching content under CC BY 4.0.')}</label>
        </fieldset>
        {(!editable||preview)&&<section className="card"><h2>{t('送审材料预览','Submission preview')}</h2>{items.map((v,i)=><details key={i} open={preview||undefined}><summary>{i+1} · {v.kind}</summary><OriginalDiff item={v}/><pre>{v.source}</pre>{unpack(v.source)&&<Markdown>{unpack(v.source)!.body}</Markdown>}</details>)}</section>}
        {editable&&<div className="card-actions"><button disabled={busy} onClick={()=>run('save')}>{t('保存草稿','Save draft')}</button><button disabled={busy} onClick={()=>run('check')}>{t('整组预检','Check bundle')}</button><button disabled={busy} onClick={()=>preview?run('submit'):setPreview(true)}>{preview?t('确认送审','Confirm submission'):t('预览并送审','Preview submission')}</button></div>}
      </>}
      {record&&<section className="card"><h2>{t('修订与审阅','Revisions and review')}</h2><p>{statusText(record.status,t)} · r{record.revision}</p>
        <ol>{record.history.map(h=><li key={h.revision}>r{h.revision} · {statusText(h.status,t)} · {h.at}<p>{h.note}</p>
          {h.report&&<details><summary>{t('核验明细','Verification details')}</summary><pre>{JSON.stringify(h.report,null,2)}</pre></details>}
          {h.snapshot&&<details><summary>{t('固定稿件','Frozen submission')}</summary><pre>{JSON.stringify(h.snapshot,null,2)}</pre></details>}</li>)}</ol>
        {previous&&last&&<details><summary>{t('对照最近两次送审','Compare latest submissions')}</summary><pre>{differences(JSON.stringify(previous,null,2),JSON.stringify(last,null,2))}</pre></details>}
        {!review&&['draft','submitted','changes','approved'].includes(record.status)&&<button disabled={busy} onClick={()=>{if(window.confirm(t('撤回这份稿件？','Withdraw this submission?')))run('withdraw');}}>{t('撤回稿件','Withdraw submission')}</button>}
        {review&&<><label>{t('审阅意见（注明文件与位置）','Review note (include file and location)')}<textarea value={note} onChange={e=>setNote(e.target.value)}/></label><div className="card-actions">
          {record.status==='submitted'&&[['changes',t('退修','Request changes')],['reject',t('不收录','Decline')],['approve',t('核准待发布','Approve for release')]].map(([a,l])=><button disabled={busy} key={a} onClick={()=>run(a)}>{l}</button>)}
          {record.status==='approved'&&<button disabled={busy} onClick={exportApproved}>{t('导出核准稿','Export approved bundle')}</button>}
          {['approved','reverted'].includes(record.status)&&<button disabled={busy} onClick={()=>run('reopen')}>{t('退回重新修订','Return for revision')}</button>}
          {['approved','published','reverted'].includes(record.status)&&<button disabled={busy} onClick={()=>run('verify')}>{t('核验正式版本','Verify production release')}</button>}</div></>}
        {record.release&&<><p>{record.release.complete?t('本版本与完整稿件一致。','This release matches the complete submission.'):t('当前部署尚未匹配完整的正式发布。','This deployment does not match a complete production release.')}</p>
        {record.release.complete&&record.status==='published'&&record.release.files.map(f=><p key={f.id}><Link to={hrefFor(f.href)}>{f.id}</Link></p>)}</>}
      </section>}
    </>}
    <p role="status" aria-live="polite">{busy?t('正在处理…','Working…'):message}</p>
  </main>;
}
