// D only. Classification is navigation, never formal membership or a new proof edge.
import { createHash } from 'node:crypto';
import { createMcsAtlas } from '../shared/mcs-atlas.mjs';
import { frameworkFor } from '../shared/mcs-framework.mjs';
import { learningMethods, reviewed } from '../data/mcs-method-review.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
export const nodeDigest = n => `sha256:${digest(JSON.stringify(n))}`;
const plain = body => (body || '').trim().replaceAll('\r','');
const unique = list => [...new Set(list.filter(Boolean))];
const branches = {
  数理逻辑:['logic','03'], 集合论:['set-theory','03'], 分析:['real-analysis','26'],
  线性代数:['linear-algebra','15'], 多重线性与张量代数:['linear-algebra','15'],
  拓扑:['point-set-topology','54'], 群论:['group-theory','20'], 数学方法:['logic','00'],
  微分几何:['differential-geometry','53'], 测度论:['real-analysis','28'],
  相对论与宇宙论:['differential-geometry','83'], 域与数系:['rings-fields','12'],
};
const calculus = new Set(['bg:manifold:calc','dg:implicit-function-theorem','dg:inverse-function-theorem','gt:jacobi-matrix','dg:method-inverse-check','vault:directional-derivative',
  ...['derivative','mean-value-theorem','lhospital-rule','taylor-theorem','vector-derivative','riemann-stieltjes','integral-properties','fundamental-theorem','rectifiable-curve','several-variable-derivative','rank-theorem','simplex-chain'].map(s=>'rudin:'+s)]);
// Editorial shelves within each branch. Never infer an M/L match from these names.
function shelf(n) {
  if (n.discipline==='线性代数') {
    if (/正交|内积|二次型|双线性|酉|自伴|正定|等距|正规算|QR|Cholesky/.test(n.title)) return ['内积与二次型','Inner products and quadratic forms'];
    if (/矩阵|主元|消元|方程组|行列式|行变换|Cramer|代数余子|逆序数|相抵/.test(n.title)) return ['矩阵与方程组','Matrices and systems'];
    if (/特征|谱|若尔当|Jordan|对角|幂零|相似/.test(n.title)) return ['谱与标准形','Spectra and normal forms'];
    return ['向量空间与映射','Vector spaces and maps'];
  }
  const names = {
    数理逻辑:'Logic',集合论:'Sets',分析:'Real analysis',拓扑:'Topology',群论:'Groups',数学方法:'Methods',
    微分几何:'Differential geometry',多重线性与张量代数:'Tensor algebra',测度论:'Measure theory',
    相对论与宇宙论:'Relativity and cosmology',域与数系:'Fields and numbers',
  };
  if (n.case==='limit') return ['极限与连续','Limits and continuity'];
  if (n.case==='manifold') return ['图册与正则性','Atlases and regularity'];
  if (calculus.has(n.id)) return ['微分与积分','Differentiation and integration'];
  if (n.discipline==='微分几何' && /形式|微分|积分|Stokes|外积/.test(n.title)) return ['微分形式与积分','Forms and integration'];
  return [n.discipline,names[n.discipline]??n.discipline];
}

export function methodCoverage(nodes,localized,ledger=reviewed) {
  const byId = new Map(nodes.map(n=>[n.id,n]));
  const methods = nodes.filter(n=>n.construct==='Method').map(n=>({
    id:n.id,title:n.title,en:localized?.maybeNode(n.id)?.title??n.title,
    links:{demo:n.formal.Demo,applicable:n.formal.applicableTo,material:n.formal.Use},
  }));
  return [...methods,...learningMethods].map(m=>{
    const study=m.id.startsWith('study:');
    const links=study?{demo:m.links}:m.links;
    const records=Object.entries(links).flatMap(([kind,ids])=>(ids??[]).map((target,index)=>{
      const node=byId.get(target);
      const text=!node&&!/^[a-z][\w-]*:/.test(target);
      const source=study?'method-library.links':('formal.'+({demo:'Demo',applicable:'applicableTo',material:'Use'})[kind]);
      return {kind,target,source:source+'['+index+']',gap:!node?(text?'text':'missing'):!plain(node.contentMarkdown)?'empty':undefined};
    }));
    for(const pin of ledger.filter(p=>p.methods.includes(m.id))){
      const node=byId.get(pin.target),body=plain(node?.contentMarkdown);
      const valid=node?.version===pin.version && digest(body)===pin.bodyHash && body.split('\n')[pin.line-1]?.includes(pin.needle);
      records.push({kind:valid?'checked':'lead',target:pin.target,source:'mcs-method-review',line:pin.line,bodyHash:pin.bodyHash,
        ...(valid?{role:pin.role}:{gap:'stale'})});
    }
    return {id:m.id,title:m.title,en:m.en,study,records};
  });
}

export function buildExplore(library,view,source,localized=source) {
  const {nodes,actions,relationDescriptions}=source.raw, atlas=createMcsAtlas(view);
  const area = (branch,topic,topicEn,msc) => {
    const b=atlas.byId[branch],f=atlas.byId[b.parentId];
    return {field:f.id,fieldName:f.title,branch,branchName:b.title,topic,topicEn,msc:msc?[msc]:frameworkFor(b,atlas).msc.map(c=>c.code)};
  };
  const areas=new Map();
  for(const item of atlas.nodes.filter(n=>n.objectId)){
    let b=item,topic=item;
    while(b.depth>2){if(b.depth===4)topic=b;b=atlas.byId[b.parentId];}
    areas.set(item.objectId,area(b.id,topic.title.zh,topic.title.en));
  }
  const refs=view.notes.byObject;
  const links=Object.entries(refs).flatMap(([from,notes])=>notes.map(n=>({from,to:n.id,coverage:n.coverage,kind:'reading'})));
  const entries=nodes.map(n=>{
    const [key,msc]=calculus.has(n.id)?['calculus','26']:branches[n.discipline]??['logic','00'];
    const [topic,en]=shelf(n),display=localized.maybeNode(n.id)??n;
    return {id:n.id,title:display.title,zh:n.title,aliases:[...(n.alsoKnownAs??[])],summary:display.summary,type:n.construct,discipline:n.discipline,
      ref:{source:'ontology',id:n.id,version:n.version,contentHash:nodeDigest(n)},
      body:Boolean(plain(n.contentMarkdown)),evidence:unique([n.teaching?.evidenceStatus,...source.evidenceFor(n.id).map(e=>e.status)]),
      ...area('atlas:'+key,topic,en,msc)};
  });
  for (const o of library.objects) {
    const title=view.presentation.titles[o.id],summary=view.presentation.summaries[o.id];
    entries.push({id:o.id,title:o.title,zh:o.title,en:title?.en,aliases:[...(view.presentation.aliases?.[o.id]??[])],summary:summary?.zh??o.title,summaryEn:summary?.en,
      ref:{source:'math-object',id:o.id,version:o.version,formalHash:o.formalHash},type:o.declarations[0]?.id==='claim'?'Claim':'Concept',
      scale:o.scale,body:false,members:o.members.map(r=>r.id),evidence:unique(o.declarations.map(d=>d.status)),...areas.get(o.id)});
  }
  for(const n of library.nodes){
    const owner=n.objects.find(r=>refs[r.id]?.some(k=>k.id===n.id))?.id;
    entries.push({id:n.id,title:n.title,zh:n.title,aliases:[],summary:n.goals.join(' · '),type:'Reading',body:Boolean(plain(n.body)),
      ref:{source:'learning-node',id:n.id,version:n.version,nodeHash:n.nodeHash},evidence:[],
      ...(areas.get(owner)??area('atlas:logic','未分类','Unclassified','00'))});
  }
  const byId=new Map(entries.map(n=>[n.id,n]));
  if(byId.size!==entries.length)throw Error('Public source identity collision');
  for(const n of entries){
    n.readings=links.filter(k=>k.to===n.id||k.from===n.id);
    n.explained=n.type==='Reading'||n.readings.some(k=>refs[k.from].some(r=>r.kind==='learning-node'));
    if(n.scale)n.body=n.readings.some(k=>byId.get(k.to)?.body);
  }
  const routes=[...actions.map(a=>({id:a.id,title:a.title,kind:a.mode,inputs:a.inputs.map(i=>i.node),outputs:a.outputs.map(i=>i.node),status:a.witness.status})),
    ...library.nodes.flatMap(n=>(n.routes??[{id:'route:'+n.id,title:n.title,inputs:n.prerequisites}]).map(r=>({id:r.id,title:r.title,kind:'route',inputs:r.inputs.map(i=>i.id),outputs:[n.id]})))];
  const relations=[
    ...relationDescriptions.map(({id,kind,from,to,direction,scope,witness})=>({id,kind,from,to,direction,scope,status:witness?.status})),
    ...library.relations.map(r=>({id:r.id,kind:r.kind,from:r.from.id,to:r.to.id,premises:r.premises.map(p=>p.id),
      routeId:r.routeId,scope:r.context,direction:r.direction,status:r.evidence.status,pins:[r.from,r.to,...r.premises]})),
    ...links.map(k=>({...k,id:k.from+'/'+k.to})),
  ];
  return {schema:'mcs-explore/1',version:source.version,objectVersion:library.objectVersion,learningVersion:library.learningVersion,
    entries,methods:methodCoverage(nodes,localized),relations,routes};
}
