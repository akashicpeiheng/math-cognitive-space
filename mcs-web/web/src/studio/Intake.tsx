import { designCase,readingCase,remember } from './Entry';
import { useProfileContext } from '../state';
import { useEffect,useState } from 'react';
import { assetKey,type ResearchSnapshot } from '../research/assets';
import { api,useApi } from '../api';
import { useWords } from '../research/controls';
import type { Paper } from '../research/source-library';
import { readLibrary } from '../research/source-storage';
import { encodeBlob } from './files';
import { localStudio,messageOf } from './client';
import type { Demo,Intake,Material,Sheet } from './types';

interface Props {snapshot:ResearchSnapshot;inspect:(sheet:Sheet)=>void;open:(sheet:Sheet)=>void}
export function IntakeForm({snapshot,inspect,open}:Props){
  const t=useWords();
  const {profileId}=useProfileContext();
  const [kind,setKind]=useState('text'),[body,setBody]=useState(''),[file,setFile]=useState<File>();
  const [edition,setEdition]=useState(''),[first,setFirst]=useState('1'),[last,setLast]=useState('');
  const [env,setEnv]=useState('gradient'),[custom,setCustom]=useState(''),[ocr,setOcr]=useState(false);
  const [papers,setPapers]=useState<Paper[]>([]),[sel,setSel]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [blocked,setBlocked]=useState<Intake>();
  useEffect(()=>{
    if(kind==='library')readLibrary().then(x=>setPapers(x.papers)).catch(e=>setError(messageOf(e)));
  },[kind]);
  type Reading={id:string;version:string;title:string;nodeHash:string;body:string};
  const readings=useApi<{nodes:Omit<Reading,'body'>[]}>(kind==='reading'?'/learning/nodes':null);
  const current=papers.find(p=>p.key===sel);
  const asset=snapshot.assets.find(p=>assetKey(p)===sel);
  const withImage=kind==='file'?file?.name.toLowerCase().endsWith('.pdf'):kind==='library'&&!!current?.pdf;
  async function run(name?:string){
    setError('');setBusy(true);setBlocked(undefined);
    try{
      const demo=name?await localStudio<Demo>({op:'demo',name}):undefined;
      const material:Material=demo?.material??{
        suffix:'.md',edition,first:Number(first),last:last?Number(last):null,ocr:Boolean(withImage&&ocr),
        env:env==='custom'?JSON.parse(custom):env,
      };
      if(!demo){
        if(kind==='text')material.text=body;
        else if(kind==='file'&&file){
          material.suffix='.'+file.name.split('.').pop()?.toLowerCase();
          material.base64=await encodeBlob(file);
        }else if(kind==='library'&&current){
          if(current.pdf){material.suffix='.pdf';material.base64=await encodeBlob(current.pdf);}
          else material.text=current.text;
        }else if(kind==='reading'&&sel){
          const row=readings.data?.nodes.find(n=>n.id===sel);
          const {node}=await api<{node:Reading}>('/learning/nodes/'+encodeURIComponent(sel));
          if(!row||node.id!==sel||node.version!==row.version||node.nodeHash!==row.nodeHash)
            throw Error(t('阅读版本已变，请重选。','The reading changed. Select it again.'));
          material.text=node.body;
          material.edition=node.title+' · '+node.id+'@'+node.version+' · '+node.nodeHash;
        }else if(kind==='asset'&&asset)material.text=asset.body;
        else throw Error(t('请先选择一份材料。','Choose a source first.'));
      }
      const input=await localStudio<Intake>({op:'analyze',material});
      if(!input.plan){setBlocked(input);return;}
      if(demo&&demo.plan.analysisPin!==input.plan.analysisPin)throw Error(t('示例版本已变化，须重新核对。','Example needs revision.'));
      const known=designCase(demo?.study?.id);
      if(known)remember(profileId,known,'lecture');
      if(!demo && kind==='reading'){
        const key=readingCase(sel);
        if(key)remember(profileId,key,material.edition);
      }
      inspect({schema:'mcs-desk/2',material,input,plan:demo?.plan??input.plan,study:demo?.study});
    }catch(e){setError(messageOf(e));}finally{setBusy(false);}
  }
  return <div className="ms-source">
    <section className="ms-sheet">
      <h3>{t('选取材料','Select material')}</h3>
      <label>{t('从哪里取','Source')}
        <select value={kind} data-testid="digest-kind" disabled={busy} onChange={e=>{setKind(e.target.value);setSel('');setEdition('');}}>
          <option value="text">{t('粘贴文字或 Markdown','Text or Markdown')}</option>
          <option value="file">{t('本机文件','Local file')}</option>
          <option value="library">{t('文献库中的一个版本','A version from Literature')}</option>
          <option value="reading">{t('公共阅读节点','Reading from the library')}</option>
          <option value="asset">{t('研究资产正文','Research asset text')}</option>
        </select></label>
      {kind==='text'?<label>{t('原文与公式','Text and formulas')}
        <textarea data-testid="digest-body" rows={6} value={body} onChange={e=>setBody(e.target.value)}
          placeholder={t('保留标题、条件与公式。闭命题可写在一对 $ 内。','Keep headings, conditions and formulas. Enclose closed propositions in $ signs.')}/></label>:
        kind==='file'?<label>PDF · MD · TXT · TeX · PNG · JPG · TIFF
          <input type="file" data-testid="digest-file" accept=".pdf,.txt,.md,.markdown,.tex,.jpg,.jpeg,.png,.tiff" onChange={e=>setFile(e.target.files?.[0])}/></label>:
        kind==='library'?<label>{t('本浏览器文献','Browser library')}<select value={sel} onChange={e=>{
          setSel(e.target.value);const a=papers.find(x=>x.key===e.target.value);
          if(a)setEdition(a.title+' · '+a.version+' · '+a.id);
        }}><option value="">—</option>{papers.map(p=><option key={p.key} value={p.key}>{p.title} · {p.version} {p.pdf?'PDF':''}</option>)}</select></label>:
        kind==='reading'?<label>{t('只用当前版本的正文','Current reading text only')}
          <select value={sel} data-testid="digest-reading-source" disabled={readings.loading||busy} onChange={e=>{
            const node=readings.data?.nodes.find(n=>n.id===e.target.value);
            setSel(e.target.value);setEdition(node?node.title+' · '+node.id+'@'+node.version+' · '+node.nodeHash:'');
          }}><option value="">—</option>{readings.data?.nodes.map(x=>
            <option key={x.id} value={x.id}>{x.title} · {x.version}</option>)}</select>
          {readings.error&&<span role="alert">{messageOf(readings.error)}</span>}</label>:
        <label>{t('本研究中的文字','Text from this study')}<select value={sel} onChange={e=>{
          setSel(e.target.value);const a=snapshot.assets.find(x=>assetKey(x)===e.target.value);
          if(a)setEdition(a.title+' · '+assetKey(a));
        }}><option value="">—</option>{snapshot.assets.filter(x=>x.body&&x.kind!=='file').map(x=><option key={assetKey(x)} value={assetKey(x)}>{x.title}</option>)}</select></label>}
      <label>{t('资料名称与版次','Source and edition')}<input data-testid="digest-edition" readOnly={kind==='reading'} value={edition} onChange={e=>setEdition(e.target.value)}/></label>
      <div className="ms-pair">
        <label>{t('从物理页','First physical page')}<input type="number" min={1} value={first} onChange={e=>setFirst(e.target.value)}/></label>
        <label>{t('至物理页（含）','Through page')}<input type="number" placeholder={t('末页','Last')} min={1} value={last} onChange={e=>setLast(e.target.value)}/></label>
      </div>
      {withImage&&<label className="ms-check"><input type="checkbox" checked={ocr} onChange={e=>setOcr(e.target.checked)}/>{t('用 macOS 图像识别再读一遍','Compare macOS OCR')}</label>}
      <label>{t('固定试译用的语言与签名','Formal environment')}
        <select data-testid="digest-env" value={env} onChange={e=>setEnv(e.target.value)}>
          <option value="gradient">{t('现库 · 可微与内积表示','Library · Differentiability and representation')}</option>
          <option value="survey">{t('有限图与差分','Finite graph and differences')}</option>
          <option value="margin">{t('实数列与收敛','Real sequences and convergence')}</option>
          <option value="first-order">Fréchet</option>
          <option value="metric">{t('实内积与梯度','Real inner products')}</option>
          <option value="bracket">{t('实李代数','Real Lie algebras')}</option>
          <option value="custom">{t('自定签名或无导入的 mcs-object/1','Custom or import-free mcs-object/1')}</option>
        </select></label>
      {env==='custom'&&<label>JSON<textarea value={custom} rows={6} onChange={e=>setCustom(e.target.value)}
        placeholder={'{"id":"logic","version":"1","bases":["o"],"constants":{"P":["o","假设甲"]}}'}/></label>}
      <p className="ms-faint">{t('仅在按下按钮后把所选材料交给这台电脑的 MCS 程序。不会交给模型或写入正式库。文件限 80 MiB，单次至多 150 页，图像复核至多 24 页。','The selected source goes to local MCS on submit. No model or library write. Limit 80 MiB and 150 pages, or 24 with OCR.')}</p>
      <button data-testid="digest-run" className="button primary" disabled={busy||!edition.trim()||kind==='text'&&!body.trim()} onClick={()=>run()}>{t('本机解析与试编译','Analyze locally')}</button>
    </section>
    <aside className="ms-side">
      <h3>{t('先走一遍完整示例','Explore a worked example')}</h3>
      <p className="ms-faint">{t('示例重跑取材，再装入一份已填写的审阅单。可修改、试编译并生成候选。','Rerun analysis with an editable sample review.')}</p>
      <button className="ms-example" disabled={busy} data-testid="digest-survey" onClick={()=>run('survey')}>
        <strong>{t('两份高度表','Two station surveys')} ↗</strong>
        {t('一条边上相同的落差，够不够确定整张图？','Do local differences determine the entire map?')}</button>
      <button className="ms-example" disabled={busy} data-testid="digest-readouts" onClick={()=>run('readouts')}>
        <strong>{t('读数表与箭头','Readouts and arrows')} ↗</strong>
        {t('复用一个已登记的声明，再从联合推导生成一道新题。','Reuse a versioned statement and derive an exercise.')}</button>
      <button className="ms-example" disabled={busy} data-testid="digest-margin" onClick={()=>run('margin')}>
        <strong>{t('《不等式》第一章补题','An exercise from Inequalities')} ↗</strong>
        {t('每一局都赢，最后会打平吗？保留原书问题，补作一个可检验的判别法。','Could every round be a win and the limit still be a tie?')}</button>
      <details className="ms-fold" data-testid="digest-lectures">
        <summary>{t('三篇讲义的完整整理稿','Full lecture walkthroughs')}</summary>
        <p className="ms-faint">{t('含定义与解答。打开后，对应的练习将记为再构造。若想自己先试，请从发明模式进入。','These include answers. Opening a lecture marks its exercise as reconstruction.')}</p>
        {(['first-order','metric','bracket'] as const).map((x,i)=><button className="ms-example" key={x} disabled={busy} data-testid={'digest-'+x} onClick={()=>run(x)}>
          <strong>{[t('Fréchet 全导数','Fréchet derivative'),t('梯度','Gradient'),t('李代数','Lie algebra')][i]} ↗</strong>
          {[t('只沿直线校准会漏掉什么？','What is missed on straight lines?'),t('读数不变，换尺后还用同一支箭头吗？','What changes when the ruler changes?'),t('只把交换次序造成的差留下来。','Save only the order differences.')][i]}
        </button>)}
      </details>
      <label>{t('恢复本机审阅单','Restore a private review')}
        <input type="file" data-testid="digest-restore" accept=".json" disabled={busy} onChange={async e=>{
          const f=e.target.files?.[0];e.target.value='';if(!f)return;
          setBusy(true);setError('');
          try {
            const sheet=JSON.parse(await f.text()) as Sheet;
            if(sheet.schema!=='mcs-desk/2'||!sheet.plan?.items?.length||!sheet.material?.suffix)throw Error('mcs-desk/2');
            const {input,plan}=await localStudio<Pick<Sheet,'input'|'plan'>>({op:'restore',catalog:sheet.input.catalog,
              material:sheet.material,plan:sheet.plan,proposals:sheet.proposals,study:sheet.study});
            const prior=designCase(sheet.study?.id)??readingCase(['learn:tdg:frechet','learn:tdg:gradient']
              .find(key=>sheet.material.edition.includes(' · '+key+'@')));
            if(prior)remember(profileId,prior,'private-review');
            open({schema:'mcs-desk/2',material:sheet.material,plan,input,proposals:sheet.proposals,study:sheet.study});
          }catch(e){setError(messageOf(e));}finally{setBusy(false);}
        }}/>
      </label>
      {busy&&<p role="status">{t('正在本机核对…','Analyzing…')}</p>}
      {error&&<p role="alert">{error}</p>}
      {blocked&&<p role="alert">{blocked.blocked} · {blocked.pages.map(p=>p.page).join(', ')}</p>}
    </aside>
  </div>;
}
