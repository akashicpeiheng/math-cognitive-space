import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useProfileContext } from '../state';
import { useApi } from '../api';
import { onLoopback } from './client';

export function useAvailability(feature:'studio'|'book'='studio') {
  const {data,loading,error,reload}=useApi<{local:boolean;studio?:boolean;book?:boolean}>(onLoopback()?'/research/runtime':null);
  return {available:data?.local===true&&data[feature]===true,loading,error,reload};
}
export function useLocalAccess(feature:'studio'|'book'='studio') {
  return useAvailability(feature).available;
}
export function seenKey(profile:string|null, key:string) {
  return JSON.stringify(['mcs-invention-seen/2',profile,key]);
}
export function remember(profile:string|null, key:string, source:string) {
  try {
    const id=seenKey(profile,key);
    if (!localStorage.getItem(id))localStorage.setItem(id,JSON.stringify({source,at:new Date().toISOString()}));
    return true;
  } catch {return false;}
}
export function seen(profile:string|null,key:string) {
  try {return !!localStorage.getItem(seenKey(profile,key));}
  catch {return false;}
}
export function designCase(id?:string) {
  return id==='book-01'?'a47':id==='book-02'?'m83':id==='book-03'?'p26':undefined;
}
export function readingCase(node?:string) {
  return node==='learn:tdg:frechet'?'a47':node==='learn:tdg:gradient'?'m83':undefined;
}
export function InventEntry({node,version,kind='start'}:{node?:string;version?:string;kind?:'start'|'link'|'node'}) {
  const {hrefFor,pick}=useI18n();
  const {profileId}=useProfileContext();
  const local=useLocalAccess();
  const key=readingCase(node);
  useEffect(()=>{
    if(local && key && node)remember(profileId,key,node+'@'+version);
  },[local,node,version,key,profileId]);
  if(!local || (kind==='node' && !key))return null;
  const to=hrefFor('/invent'+(key?'?case='+key+'&practice=1':''));
  if(kind==='start')return <section className="card">
    <h2>{pick({zh:'发明模式',en:'Invention studio'})}</h2>
    <p>{pick({zh:'挑一道问题，只带上手头的工具。先构造，找反例，再独立写下定义。',en:'Pick a problem, build a solution, and test it before reading the definition. Exercises are in Chinese.'})}</p>
    <Link className="button ghost" to={to}>{pick({zh:'从问题进入',en:'Start with a problem'})}</Link>
  </section>;
  return <p><Link data-testid="invention-link" to={to}>{key?
    pick({zh:'发明模式 · 再构造练习',en:'Invention studio · Reconstruct'}):
    pick({zh:'发明模式 · 从问题进入',en:'Invention studio · Start with a problem'})}</Link></p>;
}

export function BookLinks() {
  const {pick}=useI18n();
  const local=useLocalAccess('book');
  return local?<p className="studio-book-links">
    <a href="/api/v2/research/book.pdf" target="_blank" rel="noreferrer">
      {pick({zh:'《数学认知空间》本机修订稿',en:'Revised monograph (Chinese)'})}</a>
    {' · '}<a href="/api/v2/research/practice.pdf" target="_blank" rel="noreferrer">
      {pick({zh:'发明练习册（无解答）',en:'Workbook without answers'})}</a>
  </p>:null;
}
