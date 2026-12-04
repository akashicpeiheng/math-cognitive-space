import { Link, useParams, useSearchParams } from 'react-router-dom';
import { formatError, useApi } from '../api';
import { useI18n } from '../i18n';
import type { CommunityRoute, RouteStep } from '../community-types';
import { Markdown } from '../components/Markdown';

export function CommunityRouteList({load}:{load:(step:RouteStep)=>void}) {
  const {pick,hrefFor}=useI18n(),[params]=useSearchParams();
  const list=useApi<{routes:{id:string;title:string}[]}>('/community-routes');
  const id=params.get('communityRoute');
  const route=useApi<CommunityRoute>(id?'/community-routes/'+encodeURIComponent(id):null);
  const stage=route.data?.kind==='planning'?route.data.steps[Number(params.get('stage')??0)]:null;
  return <section className="card"><h2>{pick({zh:'贡献者学习路线',en:'Contributor learning routes'})}</h2>
    {(list.error||route.error)&&<p role="alert">{formatError(list.error||route.error)}</p>}
    <ul>{list.data?.routes.map(r=><li key={r.id}><Link to={hrefFor('/community-routes/'+encodeURIComponent(r.id))}>{r.title}</Link></li>)}</ul>
    {stage&&<button className="button primary" onClick={()=>load(stage)}>{pick({zh:'载入本程并规划',en:'Load and plan this stage'})} · {route.data?.title}</button>}
    <Link to={hrefFor('/contribute')}>{pick({zh:'贡献学习路线',en:'Contribute a learning route'})}</Link></section>;
}

export function CommunityRoutePage(){
  const {id}=useParams(),[params,setParams]=useSearchParams(),{pick,hrefFor}=useI18n();
  const r=useApi<CommunityRoute>('/community-routes/'+encodeURIComponent(id??''));
  const index=Number(params.get('step')??0),step=r.data?.steps[index];
  const reading=useApi<{node:{title:string;version:string;body:string}}>(r.data?.kind==='reading'&&step?.node?'/learning/nodes/'+encodeURIComponent(step.node):null);
  const error=r.error||reading.error;
  return <article className="page"><Link to={hrefFor('/plan')}>{pick({zh:'学习路线',en:'Learning routes'})}</Link>
    {error&&<p role="alert">{formatError(error)}</p>}{r.data&&<><h1>{r.data.title}</h1><p>{r.data.kind==='planning'?pick({zh:'规划路线',en:'Planner route'}):pick({zh:'作者编排的阅读顺序',en:'Curated reading sequence'})} · {r.data.version}</p>
      <ol>{r.data.steps.map((s,i)=><li key={i}>{s.optional&&<strong>{pick({zh:'选读 · ',en:'Optional · '})}</strong>}{s.note}{' '}
        {r.data!.kind==='reading'?<button onClick={()=>setParams({step:String(i)})}>{pick({zh:'阅读本步',en:'Read step'})}</button>:<Link to={hrefFor('/plan?communityRoute='+encodeURIComponent(id!)+'&stage='+i)}>{pick({zh:'打开本程规划',en:'Open stage in planner'})}</Link>}</li>)}</ol>
      {step?.node&&reading.data&&<section className="card"><h2>{reading.data.node.title}</h2>
      {reading.data.node.version!==step.version?<p role="alert">{pick({zh:'阅读节点已增版，请复核此步。',en:'The reading node has changed version. This step needs review.'})}</p>:<Markdown>{reading.data.node.body}</Markdown>}
      <Link to={hrefFor('/learning-nodes/'+encodeURIComponent(step.node))}>{pick({zh:'打开节点详情',en:'Open node details'})}</Link><div className="card-actions">
      <button disabled={index<=0} onClick={()=>setParams({step:String(index-1)})}>{pick({zh:'上一步',en:'Previous step'})}</button><button disabled={index+1>=r.data.steps.length} onClick={()=>setParams({step:String(index+1)})}>{pick({zh:'下一步',en:'Next step'})}</button></div></section>}
      <Link to={hrefFor('/contribute?revise='+encodeURIComponent(id!))}>{pick({zh:'修订这条路线',en:'Revise this route'})}</Link></>}</article>;
}
