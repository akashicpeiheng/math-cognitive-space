import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readContentSources } from './content-library.mjs';
import { compileContentLibrary, formatContentDocument, objectReference, parseContentDocument } from '../shared/content-documents.mjs';
import { makePlanner } from './planner.mjs';

export const digest = text => createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex');
const folders = { object:'objects', node:'nodes', relation:'relations', route:'routes' };
const need = (ok, message) => { if (!ok) throw new Error(message); };
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const safeId = value => typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_.:-]{0,180}$/.test(value);

function entry(kind, data, source, path) {
  need(safeId(data.id) && nonempty(data.version) && nonempty(data.title), 'id / version / title');
  const name = data.id.replaceAll(':','-').slice(0,70) + '-' + digest(data.id).slice(0,12);
  return {kind,id:data.id,title:data.title,version:data.version,path:path ?? folders[kind]+'/'+name+(kind==='route'?'.json':'.md'),source,hash:digest(source)};
}

let cachedEntries;
export function readPublicEntries(root) {
  const sources = readContentSources(root);
  const records = sources.map(({path,markdown}) => {
    const cached=cachedEntries?.root===root && cachedEntries.byPath.get(path);
    if(cached && cached.source===markdown) return cached;
    const {kind,data} = parseContentDocument(markdown,path);
    return entry(kind,data,markdown,path);
  });
  const dir = join(root,'routes');
  for (const file of existsSync(dir) ? readdirSync(dir,{withFileTypes:true}) : []) {
    if (!file.isFile() || !file.name.endsWith('.json')) continue;
    const source = readFileSync(join(dir,file.name),'utf8');
    records.push(entry('route',JSON.parse(source),source,'routes/'+file.name));
  }
  const indexed = new Map(records.map(record=>[record.id,record]));
  need(indexed.size===records.length,'Duplicate public ID');
  cachedEntries={root,byPath:new Map(records.map(r=>[r.path,r]))};
  return indexed;
}

export function publicHref(record) {
  const id = encodeURIComponent(record.id);
  if (record.kind === 'node') return '/learning-nodes/'+id;
  if (record.kind === 'object') return '/objects/'+id;
  if (record.kind === 'relation') return '/contribute/reference/'+id;
  return '/community-routes/'+id;
}

export function validateRoute(route, library, ontology) {
  need(route.schema === 'mcs-community-route/1', 'route.schema');
  need(['reading','planning'].includes(route.kind), 'route.kind');
  need(Array.isArray(route.steps) && route.steps.length > 0 && route.steps.length <= 32, 'steps: 1–32');
  const known = new Set();
  for (const [i,step] of route.steps.entries()) {
    const where = route.id+' / steps['+i+']';
    need(step && nonempty(step.note),where+' / note');
    if (route.kind === 'reading') {
      const node = library.nodes.find(n=>n.id === step.node);
      need(node && node.version === step.version,where+' / node/version: '+step.node);
      need(typeof step.optional === 'boolean',where+' / optional');
      continue;
    }
    need(Array.isArray(step.entries) && Array.isArray(step.goals) && step.goals.length && step.goals.length <= 16,where+' / entries/goals');
    need(new Set(step.entries).size===step.entries.length && new Set(step.goals).size===step.goals.length,where+' / duplicate entries or goals');
    for (const id of [...step.entries,...step.goals]) need(ontology.maybeNode(id),where+' / unknown node: '+id);
    if (!i) for (const id of step.entries) known.add(id);
    for (const id of step.entries) need(known.has(id),where+' / missing previous goal: '+id);
    need(Number.isInteger(step.horizon) && step.horizon >= 1 && step.horizon <= 32,where+' / horizon: 1–32');
    const background = step.entries.map(node=>({entryId:'route:'+node,node,provides:['definition','statement'],kind:'confirmed',confirmed:true}));
    const result = makePlanner(ontology).plan({goalId:step.goals[0],goalIds:step.goals.slice(1),background,horizon:step.horizon,maxCandidates:5000});
    const usable = result.routes.some(r=>!r.entry.length && step.goals.every(goal=>r.events.some(event=>event.provides.some(p=>p.node===goal))));
    need(usable,where+' / '+result.status+' / check background, goals and search bound');
    for (const id of step.goals) known.add(id);
  }
}

// Empty pins are explicit requests for a first pin. Existing hashes always pass the strict compiler.
function fillNewPins(value, library) {
  if (Array.isArray(value)) return value.map(v=>fillNewPins(v,library));
  if (!value || typeof value !== 'object') return value;
  if (value.formalHash === '' && value.anchor && library.objects.some(o=>o.id===value.id)) {
    const ref = objectReference(library,value.id,value.anchor);
    need(ref.version === value.version,'stale reference: '+value.id);
    return {...value,formalHash:ref.formalHash};
  }
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,fillNewPins(v,library)]));
}

export function checkContribution(root, draft, ontology) {
  need(nonempty(draft.title) && nonempty(draft.credit) && nonempty(draft.source) && draft.consent === true,'请填写稿件标题、公开署名、来源，并确认公开授权 / Title, credit, source and consent required');
  need(draft.items.length > 0,'稿件为空 / Empty submission');
  const current = readPublicEntries(root), merged = new Map(current), changed = new Map(), seen = new Set();
  for (const [i,item] of draft.items.entries()) {
    try {
      const parsed = item.kind === 'route' ? {kind:'route',data:JSON.parse(item.source)} : parseContentDocument(item.source);
      need(parsed.kind === item.kind,'file kind');
      const old = current.get(parsed.data.id);
      need(!seen.has(parsed.data.id),'duplicate id: '+parsed.data.id);
      seen.add(parsed.data.id);
      need((item.baseHash || null) === (old?.hash ?? null),'同名或基线已变 / ID or baseline conflict: '+parsed.data.id);
      need(!old || (old.kind===item.kind && old.version!==parsed.data.version),'修订须使用新版本 / Change version: '+parsed.data.id);
      const record = entry(parsed.kind,parsed.data,item.source,old?.path);
      changed.set(record.id,record);
      merged.set(record.id,record);
    } catch (error) { throw new Error('文件 / Item '+(i+1)+': '+error.message); }
  }
  const inputs = () => [...merged.values()].filter(r=>r.kind!=='route').map(r=>({path:r.path,markdown:r.source}));
  if ([...changed.values()].some(r=>/"formalHash"\s*:\s*""/.test(r.source))) {
    const preliminary = compileContentLibrary(inputs(),{checkPins:false});
    for (const record of changed.values()) {
      if (record.kind==='route' || !/"formalHash"\s*:\s*""/.test(record.source)) continue;
      const doc = parseContentDocument(record.source);
      record.source = formatContentDocument(fillNewPins(doc.data,preliminary),doc.body);
      record.hash = digest(record.source);
    }
  }
  const library = compileContentLibrary(inputs());
  for (const record of merged.values()) if (record.kind==='route') validateRoute(JSON.parse(record.source),library,ontology);
  return [...changed.values()].map(r=>({...r,href:publicHref(r),baseHash:current.get(r.id)?.hash ?? null}));
}
