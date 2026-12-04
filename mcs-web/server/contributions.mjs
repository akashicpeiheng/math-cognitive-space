import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkContribution, digest, publicHref, readPublicEntries } from '../core/community-content.mjs';
import { McsError, CODES } from '../shared/errors.mjs';

import { renderMathObjectTemplate } from '../shared/formal-template.mjs';
import { renderLearningNodeTemplate } from '../shared/writing-template.mjs';

const invalid = msg => new McsError(CODES.BAD_REQUEST,msg,400);
const missing = () => new McsError(CODES.NOT_FOUND,'找不到稿件或材料 / Not found',404);
const conflict = msg => new McsError(CODES.CONFLICT,msg,409);
const kinds = ['node','object','relation','route'];
function draftInput(input) {
  if (!input || !Array.isArray(input.items) || input.items.length > 64) throw invalid('items: 0–64');
  const text = (value,max) => {
    if (typeof value !== 'string' || value.length > max) throw invalid('文本格式或长度不符 / Invalid text or length');
    return value;
  };
  const items = input.items.map(item=>{
    if (!item || !kinds.includes(item.kind)) throw invalid('item.kind');
    return {kind:item.kind,source:text(item.source,250000),baseHash:item.baseHash ? text(item.baseHash,64) : null};
  });
  return {title:text(input.title,300),credit:text(input.credit,300),source:text(input.source,3000),consent:input.consent===true,items};
}

function check(root,draft,ontology) {
  try {return checkContribution(root,draft,ontology);}
  catch (error) {throw invalid(error.message);}
}

export function receiptText(bundle) {
  return JSON.stringify({schema:'mcs-contribution-credit/1',id:bundle.id,revision:bundle.submittedRevision,title:bundle.draft.title,
    credit:bundle.draft.credit,source:bundle.draft.source,license:'CC BY 4.0',
    files:bundle.files.map(({id,version,path,hash})=>({id,version,path,hash}))},null,2)+'\n';
}

export function releaseCheck(root,bundle,production) {
  const entries=readPublicEntries(root);
  const creditFile=join(root,'credits',bundle.id+'.json');
  const creditMatches=existsSync(creditFile) && digest(readFileSync(creditFile,'utf8'))===digest(receiptText(bundle));
  const files=bundle.files.map(({id,version,hash,href,path})=>{
    const record=entries.get(id);
    return {id,href,version,expectedHash:hash,actualVersion:record?.version??null,actualHash:record?.hash??null,
      match:record?.version===version && record.hash===hash && record.path===path};
  });
  return {production,creditMatches,files,complete:production && creditMatches && files.length>0 && files.every(f=>f.match)};
}

export function registerContributions({route,config,authoring}) {
  const root=join(config.repoRoot,'mcs-content');
  function production(req) {
    if(!config.publicMode)return false;
    if(process.env.VERCEL_ENV && process.env.VERCEL_ENV!=='production')return false;
    // A production-target build also has an unpromoted deployment URL.
    return Boolean(config.publicOrigin && new URL(config.publicOrigin).origin==='https://mathcognitivespace.com'
      && req.headers.host?.toLowerCase().replace(/:443$/,'')==='mathcognitivespace.com');
  }
  const bundleFor = row => ({schema:'mcs-contribution-export/1',id:row.id,...row.payload.approval});
  const decode = row => ({...row,payload:JSON.parse(row.payload)});
  const load = async (store,id,owner) => {
    const row=await store.prepare('SELECT * FROM contributions WHERE id = ?').get(id);
    if (!row || (owner && owner!==row.owner_id)) throw missing();
    return decode(row);
  };
  const view = async (store,row,req) => {
    const history=await store.prepare('SELECT entry FROM contribution_history WHERE submission = ? ORDER BY revision').all(row.id);
    return {id:row.id,revision:row.revision,status:row.status,draft:row.payload.draft,history:history.map(r=>JSON.parse(r.entry)),
      release:row.payload.approval ? releaseCheck(root,bundleFor(row),production(req)) : null};
  };
  route('GET',/^\/api\/v2\/contribution-resources$/,async({query,ontology})=>{
    const entries=[...readPublicEntries(root).values()].map(({id,title,kind,version,hash})=>({id,title,kind,version,hash}));
    const locale=query.get('locale')==='en'?'en':'zh';
    return {entries,planner:ontology.raw.nodes.map(({id,title})=>({id,title})),templates:{
      node:renderLearningNodeTemplate({locale}),...Object.fromEntries(['atom','molecule','unit','topic','subdiscipline'].map(scale=>[scale,renderMathObjectTemplate({scale,locale})]))}};
  });
  route('GET',/^\/api\/v2\/contribution-resources\/([^/]+)$/,async({params})=>{
    const record=readPublicEntries(root).get(decodeURIComponent(params[0]));
    if (!record) throw missing();
    return {...record,href:publicHref(record)};
  });
  route('GET',/^\/api\/v2\/community-routes$/,async()=>({routes:[...readPublicEntries(root).values()].filter(r=>r.kind==='route').map(({id,title,version,source})=>({id,title,version,kind:JSON.parse(source).kind}))}));
  route('GET',/^\/api\/v2\/community-routes\/([^/]+)$/,async({params})=>{
    const item=readPublicEntries(root).get(decodeURIComponent(params[0]));
    if(item?.kind!=='route') throw missing();
    return JSON.parse(item.source);
  });

  for (const admin of [false,true]) {
    const prefix='/api/v2/'+(admin?'authoring':'me')+'/contributions';
    const endpoint=suffix=>new RegExp('^'+prefix+suffix+'$');
    route('GET',endpoint(''),async({identity})=>{
      const store=await authoring();
      const fields='id, revision, status, title, updated_at';
      const rows=admin ? await store.prepare('SELECT '+fields+' FROM contributions WHERE submitted_revision IS NOT NULL ORDER BY updated_at DESC').all()
        : await store.prepare('SELECT '+fields+' FROM contributions WHERE owner_id = ? ORDER BY updated_at DESC').all(identity.user.id);
      return {submissions:rows};
    });
    route('GET',endpoint('/([^/]+)'),async({identity,params,req})=>{
      const store=await authoring();
      const row=await load(store,params[0],admin?null:identity.user.id);
      if(admin && !row.payload.submittedRevision) throw missing();
      const result=await view(store,row,req);
      if(admin) result.draft=result.history.filter(h=>h.snapshot).at(-1).snapshot;
      return result;
    });
    route('PATCH',endpoint('/([^/]+)'),async({identity,params,body,ontology,req})=>{
      const store=await authoring();
      return store.transaction(async()=>{
        const row=await load(store,params[0],admin?null:identity.user.id);
        if (row.revision!==body.baseRevision) throw conflict('版本已变化，请重新打开 / Reload the current revision');
        const action=body.action;
        const allowed=admin ? {changes:['submitted'],reject:['submitted'],approve:['submitted'],verify:['approved','published','reverted'],reopen:['approved','reverted']}
          : {save:['draft','changes'],submit:['draft','changes'],withdraw:['draft','changes','submitted','approved']};
        if (!Object.hasOwn(allowed,action) || !allowed[action].includes(row.status)) throw conflict('该状态不支持此操作 / Invalid transition');
        const next={save:row.status,submit:'submitted',withdraw:'withdrawn',changes:'changes',reject:'rejected',approve:'approved',verify:'published',reopen:'changes'};
        const note=body.note ?? '';
        if(typeof note!=='string'||note.length>5000||(['changes','reject','reopen'].includes(action)&&!note.trim())) throw invalid('请填写审阅意见 / Review note required');
        const payload=row.payload;
        const revision=row.revision+1;
        let snapshot, report;
        if (action==='withdraw' && payload.approval && releaseCheck(root,bundleFor(row),production(req)).complete) throw conflict('已上线，请发起更正 / Already released; submit a correction');
        if (action==='save'||action==='submit') payload.draft=draftInput(body.draft);
        if (action==='submit'||action==='approve') {
          const files=check(root,payload.draft,ontology);
          if(action==='submit') {
            payload.submittedRevision=revision;
            snapshot={...payload.draft,items:payload.draft.items.map((item,i)=>({...item,source:files[i].source}))};
            payload.draft=snapshot;
          } else payload.approval={draft:payload.draft,submittedRevision:payload.submittedRevision,files};
        }
        if (action==='reopen'||action==='withdraw') delete payload.approval;
        if (action==='verify') {
          report=releaseCheck(root,bundleFor(row),production(req));
          if (!report.production) throw conflict('请在正式部署核验 / Production verification required');
          next.verify=report.complete?'published':row.status==='approved'?'approved':'reverted';
        }
        const at=new Date().toISOString(),status=next[action];
        const title=action==='save' && row.status==='changes'?row.title:payload.draft.title;
        const result=await store.prepare('UPDATE contributions SET revision=?,status=?,title=?,updated_at=?,payload=?,submitted_revision=? WHERE id=? AND revision=?')
          .run(revision,status,title,at,JSON.stringify(payload),payload.submittedRevision??null,row.id,row.revision);
        if(result.changes!==1) throw conflict('修订冲突 / Revision conflict');
        if(action!=='save') await store.prepare('INSERT INTO contribution_history (submission,revision,entry) VALUES (?,?,?)')
          .run(row.id,revision,JSON.stringify({revision,status,note,at,...(snapshot?{snapshot}:{}),...(report?{report}:{})}));
        return view(store,await load(store,row.id),req);
      });
    });
  }
  route('POST',/^\/api\/v2\/me\/contributions\/check$/,async({body,ontology})=>({files:check(root,draftInput(body.draft),ontology)}));
  route('POST',/^\/api\/v2\/me\/contributions$/,async({body,identity,req})=>{
    const store=await authoring(),draft=draftInput(body.draft),id=randomUUID();
    await store.prepare('INSERT INTO contributions (id,owner_id,revision,status,title,updated_at,payload) VALUES (?,?,1,?,?,?,?)')
      .run(id,identity.user.id,'draft',draft.title,new Date().toISOString(),JSON.stringify({draft}));
    return view(store,await load(store,id),req);
  });
  route('GET',/^\/api\/v2\/authoring\/contributions\/([^/]+)\/export$/,async({params,ontology})=>{
    const row=await load(await authoring(),params[0]);
    if(row.status!=='approved') throw conflict('仅可导出核准稿 / Approval required');
    check(root,row.payload.draft,ontology);
    return bundleFor(row);
  });
}
