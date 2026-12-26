import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useProfileContext } from '../state';
import { useWords } from '../research/controls';
import { type Ticket, localStudio, messageOf, onLoopback } from './client';
import { Workshop } from './Workshop';
import { seen, useAvailability } from './Entry';
import './studio.css';

export default function InventPage(){
  const t=useWords(), {hrefFor}=useI18n(),{profileId}=useProfileContext();
  const [params,setParams]=useSearchParams(),[list,setList]=useState<Ticket[]>(),[error,setError]=useState('');
  const {available:local,loading,reload}=useAvailability();
  useEffect(()=>{
    if(!local)return;
    const control=new AbortController();
    localStudio<Ticket[]>({op:'menu'},control.signal).then(setList).catch(e=>{
      if(!control.signal.aborted)setError(messageOf(e));
    });
    return ()=>control.abort();
  },[local]);
  const chosen=list?.find(s=>s.key===params.get('case'));
  const route=params.get('route'), index=Number(route);
  const fromReading=params.get('practice')==='1';
  const start=(s:Ticket,k:number)=>setParams({case:s.key,route:String(k),...(fromReading&&chosen?.key===s.key?{practice:'1'}:{})});
  return <main className="page ms-shell" data-testid="invent-page">
    {chosen && route!==null && Number.isInteger(index) && chosen.routes[index]?
      <Workshop key={chosen.key+':'+index} name={chosen.key} version={chosen.version} route={index}
        practice={fromReading} leave={()=>setParams({})}/>:
      <>
        <header className="ms-landing">
          <span className="ms-kicker">MCS　/　{t('从问题进入','Problems')}</span>
          <h1>{t('发明模式','Invention studio')}</h1>
          <p>{t('先挑一道你愿意解决的问题。两条路各有自己的工具和难处，走一条就可以。','Choose a question and a route. Each leads to a different set of challenges, in Chinese.')}</p>
        </header>
        {!local?<div role="status">{loading?t('正在确认本机工作台…','Checking local access…'):onLoopback()?<>
          {t('本机服务未提供练习。请检查工作台是否已启动和本机验证工具是否可用。','The local studio is unavailable. Check the service and validation tools.')}
          <button className="ms-link" onClick={()=>reload()}>{t('重试','Retry')}</button></>:t('请从本机网站进入练习。','Open local MCS to practise.')}</div>:
          error?<p role="alert">{error}</p>:!list?<p role="status">…</p>:
          <div className="ms-menu">{(chosen?[chosen]:list).map((s,i)=><article key={s.key}>
            <div className="ms-count">{String(i+1).padStart(2,'0')}</div>
            <div><h2>{s.challenge}</h2>
              {(fromReading||seen(profileId,s.key))&&<p className="ms-practice">{t('已有接触记录 · 再构造练习','Prior exposure · Reconstruction')}</p>}
              <div className="ms-routes">{s.routes.map((r,j)=><button key={j} data-testid={'route-'+s.key+'-'+j} onClick={()=>start(s,j)}>
                <strong>{j?'B':'A'}　{r.count} {t('项试验','tasks')} <span aria-hidden="true">↗</span></strong>{r.entry}
              </button>)}</div>
            </div>
          </article>)}</div>}
        <div className="ms-bar">{chosen&&<button className="ms-link" onClick={()=>setParams({})}>{t('全部问题','All problems')}</button>}
          <Link to={hrefFor('/lab')}>{t('去研究台设计练习','Design an exercise in the lab')}</Link>
          <Link to={hrefFor('/objects')}>{t('普通阅读','Regular reading')}</Link>
        </div>
        <p className="ms-faint">{t('接触记录只在本浏览器当前档案内有效。若以前读过有关定义，可在作答时补记。','Exposure is tracked only in this browser and profile. You can report previous reading while you work.')}</p>
      </>}
  </main>;
}
