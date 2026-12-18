import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApi, formatError } from '../api';
import { useI18n } from '../i18n';
import { matchesQuery, scoreNode } from '../search-rank';
import type { Entry, Index } from '../explore/model';
import { Markdown } from './Markdown';
import './global-search.css';

type SearchEntry = Entry & { aliases?: string[] };
type Document = { id:string; version:string; body?:string; contentMarkdown?:string; formal?:unknown; declarations?:Array<{id:string;type:string;source:string;status:string}>; formalHash?:string; nodeHash?:string; formalStatement?:{tex?:string} };
type Detail = { node?:Document; object?:Document };

function paths(n: SearchEntry) {
  const prefix = n.ref.source === 'ontology' ? 'nodes' : n.ref.source === 'math-object' ? 'objects' : 'learning-nodes';
  const endpoint = n.ref.source === 'ontology' ? '/ontology/nodes/' : n.ref.source === 'math-object' ? '/ontology/objects/' : '/learning/nodes/';
  return { page: `/${prefix}/${encodeURIComponent(n.id)}`, endpoint: endpoint + encodeURIComponent(n.id) };
}

export function GlobalSearch() {
  const { locale, hrefFor } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const t = (zh:string,en:string) => locale === 'zh' ? zh : en;
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState<SearchEntry | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const index = useApi<Index>(enabled ? '/ontology/mcs-explore' : null);
  const detail = useApi<Detail>(selected ? paths(selected).endpoint : null);
  const candidates = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return ((index.data?.entries ?? []) as SearchEntry[]).map(n => {
      const searchable = { id:n.id, title:n.title, summary:[n.summary,n.summaryEn].filter(Boolean).join(' '), alsoKnownAs:[...n.aliases ?? [],n.zh,n.en].filter((x):x is string => Boolean(x)) };
      return { n, searchable, score:scoreNode(searchable,q).score };
    }).filter(x=>matchesQuery(x.searchable,q)).sort((a,b)=>b.score-a.score || a.n.id.localeCompare(b.n.id)).map(x=>x.n);
  }, [index.data,query]);
  useEffect(()=>{ setActive(0); },[query]);
  useEffect(()=>{ const fn=(e:PointerEvent)=>{if(!wrapper.current?.contains(e.target as Node))setOpen(false)}; document.addEventListener('pointerdown',fn);return ()=>document.removeEventListener('pointerdown',fn); },[]);
  const closeReader=()=>{setSelected(null);requestAnimationFrame(()=>input.current?.focus())};
  useEffect(()=>{ const fn=(e:KeyboardEvent)=>{if(e.key==='Escape'){if(open){setOpen(false);input.current?.focus();e.preventDefault()}else if(selected){closeReader();e.preventDefault()}}};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn); },[open,selected]);
  const openPage=(url:string)=>{
    const path=location.pathname.replace(/^\/en(?=\/|$)/,'');
    const libraryTab = new URLSearchParams(location.search).get('tab');
    const preserve = /^\/(plan|authoring|contribute|library\/write|learning-nodes\/|nodes\/|network|mcs)(\/|$)/.test(path)
      || (/^\/profile\/?$/.test(path) && (!libraryTab || libraryTab === 'library'));
    const target=hrefFor(url);
    if(preserve) window.open(target,'_blank','noopener,noreferrer'); else navigate(target);
    setOpen(false);
  };
  const choose=(n:SearchEntry)=>{setSelected(n);setOpen(false)};
  const label=(source:string)=> source==='math-object'?t('形式对象','Formal object'):source==='learning-node'?t('阅读节点','Reading node'):t('公共节点','Public node');
  const record=detail.data?.node ?? detail.data?.object;
  const body=record?.contentMarkdown ?? record?.body ?? '';
  return <>
    <div className="global-search" ref={wrapper}>
      <label className="global-search-input"><span aria-hidden="true">⌕</span><input ref={input} type="search" aria-label={t('搜索公共内容','Search public content')} placeholder={t('搜索对象与节点','Search objects and nodes')} value={query} onFocus={()=>{setEnabled(true);setOpen(true)}} onChange={e=>{setQuery(e.target.value);setOpen(true)}} onKeyDown={e=>{if(e.nativeEvent.isComposing)return;if(e.key==='ArrowDown'&&candidates.length){e.preventDefault();setActive(i=>Math.min(i+1,candidates.length-1))}else if(e.key==='ArrowUp'&&candidates.length){e.preventDefault();setActive(i=>Math.max(i-1,0))}else if(e.key==='Enter'&&open&&candidates[active]){e.preventDefault();choose(candidates[active])}}}/></label>
      {open&&<div className="global-search-results" aria-label={t('搜索结果','Search results')}>
        {!query.trim()?<><button onClick={()=>openPage('/nodes')}>{t('浏览全部数学对象','Browse all nodes')}</button><button onClick={()=>openPage('/objects')}>{t('形式对象与阅读节点','Formal objects and readings')}</button></>:<>
          {index.loading&&<p role="status">{t('正在读取…','Loading…')}</p>}
          {index.error&&<p role="alert">{formatError(index.error)} <button onClick={index.reload}>{t('重试','Retry')}</button></p>}
          {!index.loading&&!index.error&&candidates.length===0&&<p>{t('没有找到结果','No results found')}</p>}
          {candidates.map((n,i)=><button className={i===active?'active':''} key={n.id} onMouseEnter={()=>setActive(i)} onClick={()=>choose(n)}><span>{locale==='en'?(n.en||n.title):n.title}<small>{n.branchName?.[locale] ?? n.id}</small></span><small>{label(n.ref.source)}</small></button>)}
        </>}
      </div>}
    </div>
    {selected&&<aside className="global-reader" aria-label={t('搜索结果阅读','Search result reader')}>
      <header><span>{label(selected.ref.source)}</span><button onClick={closeReader} aria-label={t('关闭阅读','Close reader')}>×</button></header>
      <div className="global-reader-content"><h2>{locale==='en'?(selected.en||selected.title):selected.title}</h2><p className="global-reader-id">{selected.id}</p>
        {detail.loading&&<p role="status">{t('读取中…','Loading…')}</p>}
        {detail.error&&<p role="alert">{formatError(detail.error)} <button onClick={detail.reload}>{t('重试','Retry')}</button></p>}
        {record&&record.id===selected.id&&<>{selected.ref.source==='math-object'&&record.declarations?.map(d=><section key={d.id}><h3>{d.id} · {d.type}</h3><pre>{d.source}</pre><small>{d.status}</small></section>)}{selected.ref.source==='math-object'&&record.formalStatement?.tex&&<Markdown>{`$$\n${record.formalStatement.tex}\n$$`}</Markdown>}{body?<Markdown>{body}</Markdown>:<p>{selected.summary}</p>}{selected.ref.source==='math-object'&&record.formal&&<details><summary>{t('精确形式记录','Formal record')}</summary><pre>{JSON.stringify(record.formal,null,2)}</pre></details>}</>}
        <button className="button" onClick={()=>openPage(paths(selected).page)}>{t('打开完整详情','Open full details')}</button>
      </div>
    </aside>}
  </>;
}
