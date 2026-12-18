// All edits belong to a study. Public ObjectRefs remain source pins, never
// credentials for a locally changed statement or a newly checked proof.
import { deepEqual, openBody } from '../core/formal/terms.mjs';
import { check, hash, parseAt, positionsFor, sealDeclaration, compatibleContext, outerIndices,
  withConstants, readReplacement, editDeclaration } from './research-term.mjs';

import {registerDependencies,clauseRewrite,metricParts,originPath,afterDrop} from './research-dependencies/state.mjs';
import {dependencyWalker} from './research-dependencies/activate.mjs';
export {clauseRewrite};

const key = ref => JSON.stringify([ref.id, ref.version, ref.anchor, ref.formalHash]);
const sameObject = (a, b) => a.id === b.id && a.version === b.version;
const overlaps = (a, b) => sameObject(a, b) && (a.anchor === '$' || b.anchor === '$' || key(a) === key(b));
const pin = (o, d) => ({id:o.id, version:o.version, anchor:d?.id ?? '$', formalHash:(d ?? o).formalHash});
const message = (error, objectId = '') => ({
  code: error.details?.reason ?? error.code ?? 'invalid', message: error.message, objectId,
});
const by = (items, fn) => new Map(items.map(x => [fn(x), x]));
function group(items, fn) {
  const groups = new Map();
  for (const x of items) {
    const k = fn(x);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(x);
  }
  return groups;
}

function frozen(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) frozen(child);
  }
  return value;
}

function localObject(input) {
  const {id, version = '1', anchor = 'definition', title, context, source, kind = 'formula', references = []} = input;
  const type = input.type ?? (kind === 'formula' ? 'o' : '');
  check(id?.trim() && version?.trim() && anchor?.trim() && anchor !== '$' && title?.trim(), 'identity', '本地声明需要身份、版本、锚点和名称');
  check(!context.bound?.length, 'binding', '本地新增声明请显式关闭外层变量');
  const canonical = parseAt(source, context, {type, formula:kind === 'formula'});
  const formalHash = hash({context, canonical, kind, type});
  const declarations = [{id:anchor, source, canonical, type, kind, formalHash, status:'NOT-CLAIMED'}];
  return {id, version, title, normalizedContext:context, declarations, assumptions:[], references,
    formalHash:hash([id, version, anchor, formalHash, references]), local:true};
}

function initialDeclaration(o, d) {
  check(o.local || (o.language === 'mcs-formal/1' && ['mcs-object-grammar/1','mcs-object-grammar/2'].includes(o.grammar)),
    'grammar', '形式语言或语法版本不受支持');
  check(o.version && o.formalHash && d.id && d.formalHash, 'identity', '缺少版本或形式摘要');
  return sealDeclaration({
    ref:pin(o,d), objectHash:o.formalHash, title:o.title, context:o.normalizedContext,
    assumptions:o.assumptions, kind:d.kind, type:d.type, local:!!o.local,
    source:d.source, canonical:d.canonical, status:d.status,
    originalSource:d.source, originalStatus:d.status, originalCanonical:d.canonical, originalContext:o.normalizedContext,
  });
}

function exactOccurrence(def, at, source, target) {
  if (def.type !== at.type || def.formula !== at.formula || !deepEqual(def.canonical, at.canonical)) return false;
  if (!compatibleContext(source, target, def.canonical)) return false;
  // Closed terms may be embedded under additional binders. Open v2 terms
  // require the complete inherited context, including unused variables.
  if (def.bindings.length || outerIndices(def.canonical).size) {
    return deepEqual(def.bindings.map(b => b.type), at.bindings.map(b => b.type));
  }
  return true;
}

function proofMismatch(proof, decls) {
  const {revisions, premises, conclusion} = proof;
  if (!revisions) return [];
  const mismatched = premises.filter((ref,i) => decls.get(key(ref))?.revision !== revisions.premises[i]);
  if (decls.get(key(conclusion))?.revision !== revisions.conclusion) mismatched.push(conclusion);
  return mismatched.map(ref => ref.id);
}

const leftMulId = 'obj:group:left-mul';
const injectiveId = 'obj:group:injective';
const injectiveGoal = 'forall g:G h:G. (lam x:G. mul(g)(x)) = (lam x:G. mul(h)(x)) -> g = h';
function instantiate(tree, argument, depth) {
  // A nested edit already sits below the parameter binder. Opening it at
  // the corresponding depth preserves every intervening lambda.
  if (depth !== undefined) return openBody(tree,argument,depth);
  return tree[0] === 'lam' ? openBody(tree[2],argument) : ['app',tree,argument];
}

// A whole-object reference alone is insufficient. Check the original pair,
// then independently reconstruct each current use at its bound argument.
function leftMulInstances(def, claim, sites) {
  if (!def || !claim || def.local || claim.local || def.ref.anchor !== 'definition' || claim.ref.anchor !== 'claim'
    || def.context.signature !== 'signature:right-unital/1' || def.type !== 'G -> G -> G'
    || def.assumptions.length || def.context.bound?.length || claim.context.bound?.length
    || !compatibleContext(def,claim,def.originalCanonical) || !compatibleContext(def,claim,def.canonical)) return [];
  try {
    const original = parseAt('lam g:G. lam x:G. mul(g)(x)',def.originalContext,{type:def.type,formula:false});
    if (!deepEqual(def.originalCanonical,original) ||
        !deepEqual(claim.originalCanonical,formula(claim,'(forall x:G. mul(x)(e) = x) -> ' + injectiveGoal))) return [];
  } catch { return []; }
  const at = by(sites.filter(p=>p.revision===claim.revision),p=>p.path);
  const root = at.get('$')?.kind === 'imp' ? '$.right' : '$';
  const body = root + '.body.body';
  if (at.get(root)?.kind !== 'forall' || at.get(root+'.body')?.kind !== 'forall' ||
      at.get(body)?.kind !== 'imp' || at.get(body+'.left')?.kind !== 'eq' || at.get(body+'.right')?.kind !== 'eq') return [];
  const result = [];
  for (const [side,index] of [['left',1],['right',0]]) {
    const argument = at.get(body+'.right.'+side), use = at.get(body+'.left.'+side);
    if (!argument || !deepEqual(argument.canonical,['b',index,'G'])) return [];
    if (use?.type === 'G -> G' && deepEqual(use.canonical,instantiate(def.canonical,argument.canonical))) {
      result.push({definitionId:def.revision+'#$', positionId:use.id, argumentId:argument.id,
        from:def.ref, to:claim.ref, note:argument.source+' ↦ '+use.source});
    }
  }
  return result;
}

function compileNetwork(library, options, previous = [], oldEdges = [], edit) {
  const objects = by(library.objects, o => o.id);
  check(objects.size === library.objects.length, 'duplicate', '研究快照含重复对象身份');
  const gaps = [], declarations = [], positions = [], edges = [], proofs = [];
  const prior = by(previous, d => key(d.ref));
  for (const addition of options.additions ?? []) {
    try {
      check(!objects.has(addition.id), 'duplicate', '本地对象身份已存在');
      objects.set(addition.id, localObject(addition));
    } catch (error) { gaps.push(message(error, addition.id)); }
  }
  for (const o of objects.values()) {
    for (const d of o.declarations) {
      try {
        const decl = prior.get(key(pin(o,d))) ?? initialDeclaration(o,d);
        positions.push(...positionsFor(decl));
        declarations.push(decl);
      } catch (error) { gaps.push(message(error, o.id)); }
    }
  }
  const decls = by(declarations, d => key(d.ref));
  // ObjectRefs stay pinned to the source. Capture branch hashes once, when
  // an unpinned manual proof first enters the study, never on later edits.
  if (options.proofs?.some(p => p.revisions === undefined)) {
    const revision = ref => ref && decls.get(key(ref))?.revision;
    options = {...options, proofs:options.proofs.map(proof => {
      if (proof.revisions !== undefined || !Array.isArray(proof.premises) || !proof.conclusion) return proof;
      return {...proof, revisions:{premises:proof.premises.map(revision), conclusion:revision(proof.conclusion)}};
    })};
  }
  const sites = by(positions, p => p.id);
  const inObject = group(positions, p => p.ref.id);
  // ObjectRefs are pinned to the original statement. A change P ↦ Q must
  // never redirect an old reference to the pre-existing Q in P -> Q.
  const originals = new Map();
  for (const d of declarations) {
    if (d.canonical === d.originalCanonical && d.context === d.originalContext) continue;
    const original = sealDeclaration({...d, source:d.originalSource, canonical:d.originalCanonical, context:d.originalContext});
    originals.set(d.revision,{decl:original, sites:by(positionsFor(original), p=>p.path)});
  }
  function witnessed(def, at) {
    const source = decls.get(key(def.ref)), target = decls.get(key(at.ref));
    if (!exactOccurrence(def, at, source, target)) return false;
    const a = originals.get(def.revision), b = originals.get(at.revision);
    if (!a && !b) return true;
    const oldSite = b ? b.sites.get(at.path) : at;
    return oldSite && exactOccurrence(a ? a.sites.get('$') : def, oldSite, a?.decl ?? source, b?.decl ?? target);
  }
  const complete = new Set(), needsReview = new Set();
  const pair = (from, to) => JSON.stringify([key(from), to.id]);
  function markPair(set, from, to) {
    set.add(pair(from,to));
    // One declaration cannot silently close a multi-declaration object.
    const owner = objects.get(from.id);
    if (owner?.declarations.length === 1) set.add(pair(pin(owner),to));
  }
  function validate(ref, objectId, relationId) {
    const o = objects.get(ref?.id);
    const valid = o && o.version === ref.version && (ref.anchor === '$'
      ? o.formalHash === ref.formalHash : decls.has(key(ref)));
    if (!valid) gaps.push({code:'stale-reference', objectId, targetId:ref?.id, relationId,
      message:'未找到相符的对象、版本、锚点与形式摘要 ' + (ref?.id ?? '')});
    return valid;
  }

  const priorUses = by(oldEdges.filter(e => e.useKind), e => e.id);
  const stale = [];
  for (const [i, use] of (options.uses ?? []).entries()) {
    const def = sites.get(use.definitionId), at = sites.get(use.positionId);
    try {
      check(def && at, 'stale-position', '补充记录的声明或位置已变动，请重新核对');
      check(use.note?.trim() && ['expression','proof','detail'].includes(use.kind), 'use', '须说明使用种类与依据');
      const outer = [...outerIndices(def.canonical)];
      check(outer.every(i => {
        const a = def.bindings[i], b = at.bindings[i];
        return a.type === b?.type && (a.kind === 'inherited' ||
          (a.kind === b.kind && a.path === b.path && def.revision === at.revision));
      }), 'capture', '开放表达式需要相符的外层绑定，未提供变量对应');
      if (use.kind === 'expression') {
        check(exactOccurrence(def, at, decls.get(key(def.ref)), decls.get(key(at.ref))),
          'mismatch', '表达式、类型、背景或绑定语境不相符');
      } else {
        check(def.type === 'o' && at.type === 'o' && def.signature === at.signature,
          'type', '条件使用须指向同一签名的命题位置');
      }
      edges.push({id:'manual:' + i, kind:'use', from:def.ref, to:at.ref, propagates:true,
        precision:use.kind === 'expression' ? 'position' : 'manual', definitionId:def.id, positionId:at.id, note:use.note, useKind:use.kind});
      if (use.complete) markPair(complete,def.ref,at.ref);
    } catch (error) {
      const old = priorUses.get('manual:' + i);
      if (old && error.code === 'stale-position') {
        // An invalidated witness still tells us *which* two declarations
        // need review. It no longer supplies a usable replacement location.
        const {id,kind,from,to,useKind} = old;
        // Do not transfer a previously exhaustive witness to a different
        // equal subterm merely because the selected site disappeared.
        if (use.complete) markPair(needsReview,from,to);
        const link = {id,kind,from,to,useKind,propagates:true,precision:'whole',note:error.message};
        stale.push(link);
        edges.push(link);
      }
      gaps.push({...message(error, at?.ref.id ?? old?.to.id), targetId:def?.ref.id ?? old?.from.id,
        positionId:use.positionId, relationId:old?.id});
    }
  }

  for (const o of objects.values()) {
    const owner = pin(o);
    // Resolve against all referenced declarations at once. Two distinct
    // definitions of the same expression require a human choice of identity.
    const inputs = (o.references ?? []).flatMap((ref,i) => {
      if (!validate(ref,o.id)) return [];
      const sources = (inObject.get(ref.id) ?? []).filter(p=>p.path==='$' && overlaps(p.ref,ref));
      return [{id:'reference:'+o.id+':'+i,ref,sources,resolved:complete.has(pair(ref,owner))}];
    });
    const definitions = [...by(inputs.flatMap(r=>r.sources),p=>p.id).values()];
    const located = new Map();
    if (definitions.length) for (const at of inObject.get(o.id) ?? []) {
      const candidates = definitions.filter(def=>witnessed(def,at));
      if (candidates.length === 1) located.set(at,candidates[0]);
      if (candidates.length > 1 && !candidates.every(def=>complete.has(pair(def.ref,owner)))) {
        gaps.push({code:'ambiguous-position',objectId:o.id,positionId:at.id,
          message:'同一位置对应多个定义，请手工指定使用关系 '+at.path});
      }
    }
    for (const {id,ref,sources,resolved} of inputs) {
      let count = 0;
      const infer = !resolved && !needsReview.has(pair(ref,owner));
      if (infer && ref.id === leftMulId && o.id === injectiveId && sources.length === 1) {
        const def = decls.get(key(sources[0].ref));
        const claim = declarations.find(d=>d.ref.id===o.id && d.ref.anchor==='claim');
        const instances = leftMulInstances(def,claim,inObject.get(o.id) ?? []);
        for (const instance of instances) {
          edges.push({id:id+':instance:'+count++,kind:'use',propagates:true,precision:'position',...instance});
        }
        if (instances.length < 2) gaps.push({code:'missing-position',objectId:o.id,targetId:ref.id,
          message:'左乘定义与单射命题中的两个使用位置未完全匹配'});
      }
      for (const [at,def] of located) {
        if (!infer || !sources.includes(def)) continue;
        edges.push({id:id + ':use:' + count++, kind:'use', from:def.ref, to:at.ref, propagates:true,
          precision:'position', definitionId:def.id, positionId:at.id});
      }
      edges.push({id, kind:'reference', from:ref, to:owner, propagates:!resolved,
        precision:ref.anchor === '$' ? 'whole' : 'declaration'});
      if (!resolved && (ref.anchor === '$' || !count)) {
        gaps.push({code:ref.anchor === '$' ? 'whole-reference' : 'missing-position', objectId:o.id, targetId:ref.id,
          message:count ? '已匹配原式，仍缺逐步证明的使用记录' : '引用未定位到相符的声明子式或证明步骤'});
      }
    }
    for (const [i, input] of (o.construction?.inputs ?? []).entries()) {
      if (!validate(input.ref, o.id)) continue;
      const def = inObject.get(input.ref.id)?.find(p => p.path === '$' && overlaps(input.ref, p.ref));
      const at = inObject.get(o.id)?.find(p => p.path === '$.' + input.position);
      const exact = def && at && exactOccurrence(def, at, decls.get(key(def.ref)), decls.get(key(at.ref)));
      edges.push({id:'construction:' + o.id + ':' + i, kind:'construction', from:input.ref, to:at?.ref ?? owner,
        propagates:true, precision:exact ? 'position' : 'declaration',
        ...(exact ? {positionId:at.id, definitionId:def.id} : {})});
      if (!exact) gaps.push({code:'construction', objectId:o.id, targetId:input.ref.id, message:'构造输入与当前表达位置不再相符'});
    }
    for (const [kind, refs] of [['member',o.members], ['import',o.imports], ['export',o.exports?.map(e=>e.ref)]]) {
      for (const [i, ref] of (refs ?? []).entries()) {
        if (validate(ref, o.id)) edges.push({id:kind + ':' + o.id + ':' + i, kind, from:ref, to:owner,
          propagates:false, precision:ref.anchor === '$' ? 'whole' : 'declaration'});
      }
    }
    for (const link of o.links ?? []) {
      if (validate(link.from, o.id) && validate(link.to, o.id)) edges.push({id:'link:' + o.id + ':' + link.id,
        kind:'interface', from:link.from, to:link.to, propagates:false, precision:'whole', note:link.status});
    }
  }
  for (const p of positions) {
    if (p.path === '$' && p.formula && p.kind === 'constant' && !edges.some(e => e.useKind === 'detail' && e.positionId === p.id)) {
      gaps.push({code:'opaque-predicate', objectId:p.ref.id, positionId:p.id, message:p.source + ' 尚未登记内部条件'});
    }
  }
  compileRelations({library, options, decls, objects, validate, edges, proofs, gaps});
  // A pin to the source version is already encoded by the ObjectRef. Omit
  // only these redundant hashes from the digest so legacy /1 studies with
  // original-version proofs still replay. Branch pins always affect identity.
  const sourceRevision = ref => {
    const d = ref && decls.get(key(ref));
    return originals.get(d?.revision)?.decl.revision ?? d?.revision;
  };
  const versionOptions = options.proofs?.length ? {...options, proofs:options.proofs.map(proof => {
    const {revisions,...legacy} = proof;
    return Array.isArray(proof.premises) && Array.isArray(revisions?.premises) &&
      deepEqual(proof.premises.map(sourceRevision),revisions.premises) &&
      sourceRevision(proof.conclusion) === revisions.conclusion ? legacy : proof;
  })} : options;
  const revision = hash([library.objects.map(o => [o.id, o.version, o.formalHash]),
    library.relations.map(r => [r.id, r.version, r.relationHash]), versionOptions, declarations.map(d => d.revision), ...(stale.length ? [stale] : [])]);
  const detail = registerDependencies(library,positions,declarations,proofs,edges,gaps,edit,options);
  return frozen({revision, library, options, declarations, positions, edges, proofs, ...detail});
}

export function buildResearchNetwork(library, options = {}) {
  const snapshot = structuredClone({objects:library.objects, relations:library.relations});
  return compileNetwork(snapshot, structuredClone(options));
}

export function extendResearchNetwork(network, options) {
  const merged = {...network.options};
  for (const k of ['additions','uses','proofs','steps']) {
    if (options[k]?.length) merged[k] = [...(merged[k] ?? []), ...structuredClone(options[k])];
  }
  return compileNetwork(network.library, merged, network.declarations, network.edges, {network});
}

// The content compiler may emit one navigation row per input of a single
// deduction. Coalesce by complete evidence, not just by the conclusion.
function compileRelations({library, options, decls, objects, validate, edges, proofs, gaps}) {
  const grouped = new Map();
  for (const r of library.relations) {
    const {id, from, to, kind, layer} = r;
    const valid = ref => (layer === 'L' && !objects.has(ref.id) && !ref.formalHash) || validate(ref, to.id, id);
    if (!valid(from) || !valid(to)) continue;
    if (kind === 'deduction' && layer === 'M') {
      if (!r.premises.some(p => key(p) === key(from))) {
        gaps.push({code:'premises', objectId:to.id, relationId:id, message:'推导来源不在联合前提中'});
        continue;
      }
      const k = hash([r.premises.map(key).sort(), to, r.context, r.witness, r.evidence]);
      if (!grouped.has(k)) grouped.set(k, {id, premises:r.premises, conclusion:to,
        evidence:r.evidence.status, note:r.evidence.source, relationIds:[]});
      grouped.get(k).relationIds.push(id);
    } else {
      const edgeKind = kind === 'analogy' ? 'analogy' : ['hardPrereq','softPrereq'].includes(kind)
        ? 'prerequisite' : layer === 'L' ? 'explanation' : kind;
      edges.push({id, from, to, kind:edgeKind, propagates:layer === 'M' && kind === 'application',
        precision:from.anchor === '$' || to.anchor === '$' ? 'whole' : 'declaration', note:r.witness?.statement});
    }
  }
  const claims = new Map();
  const submitted = (options.proofs ?? []).map(({relationIds, ...proof}) => proof);
  for (const proof of [...grouped.values(), ...submitted]) {
    const {id, premises, conclusion} = proof;
    if (!Array.isArray(premises) || !conclusion || (proof.usesProofs && !Array.isArray(proof.usesProofs))) {
      gaps.push({code:'invalid-proof', objectId:conclusion?.id ?? '', relationId:id, message:'缺少联合前提或证明结论'});
      continue;
    }
    const refs = [...premises, conclusion];
    const valid = refs.every(ref => validate(ref, conclusion.id, id)) && refs.every(ref => {
      const d = decls.get(key(ref));
      return d?.type === 'o' && !d.context.bound?.length;
    });
    const pins = proof.revisions;
    const pinned = proof.relationIds || (Array.isArray(pins?.premises) && pins.premises.length === premises.length &&
      [...pins.premises,pins.conclusion].every(v => typeof v === 'string' && /^sha256:[a-f0-9]{64}$/.test(v)));
    if (!valid || !pinned || !id?.trim() || claims.has(id) || !premises.length) {
      gaps.push({code:'invalid-proof', objectId:conclusion.id, relationId:id, message:'证明须有唯一身份、完整前提与版本相符的闭命题'});
      continue;
    }
    const stale = proofMismatch(proof,decls);
    if (stale.length) gaps.push({code:'stale-proof',objectId:conclusion.id,relationId:id,
      message:'人工证明登记的声明版本已变化 ' + stale.join('、')});
    proofs.push(proof);
    claims.set(id, proof);
    for (const alias of proof.relationIds ?? []) claims.set(alias, proof);
    for (const [i, ref] of premises.entries()) {
      edges.push({id:'premise:' + id + ':' + i, kind:'deduction', from:ref, to:conclusion,
        proofId:id, propagates:true, precision:'declaration'});
    }
  }
  for (const proof of proofs) {
    for (const [i, proofId] of (proof.usesProofs ?? []).entries()) {
      const input = claims.get(proofId);
      if (!input) {
        gaps.push({code:'missing-proof', objectId:proof.conclusion.id, relationId:proof.id, message:'缺少所用证明 ' + proofId});
        continue;
      }
      edges.push({id:'proof-use:' + proof.id + ':' + i, kind:'deduction', from:input.conclusion,
        to:proof.conclusion, proofId:proof.id, usesProofId:input.id, propagates:true, precision:'declaration'});
    }
  }
}

function atOrBelow(path, root) { return path === root || path.startsWith(root + '.'); }

/** Compute only witnessed occurrence equivalence. Even identical strings in
 * unrelated objects do not give permission to rewrite across them. */
export function researchMatches(network, positionId, legacy = false) {
  const sites = by(network.positions, p => p.id);
  const selected = sites.get(positionId);
  if (!selected) return [];
  const perDeclaration = group(network.positions, p => p.revision);
  const indices = outerIndices(selected.canonical);
  const links = new Map();
  const manual = new Set();
  const originals = new Map();
  // A local repetition has to be a repetition in the source declaration too.
  // After P -> Q, the original Q is still a different occurrence family.
  function sameOrigin(p, other) {
    if (manual.has(p.id) || manual.has(other.id)) return false;
    if (!originals.has(p.revision)) {
      const d = network.declarations.find(d => d.revision === p.revision);
      const state=network.dependencies;
      if(!legacy&&Object.hasOwn(state.index.pins,d.ref.id)){
        // An original sibling can have a new path after dropping a conjunct.
        // Repetitions must agree at their *surviving* source occurrences.
        const origins=state.index.positions.filter(q=>q.ref.id===d.ref.id);
        originals.set(p.revision,by(origins,q=>originPath(state,q)));
      }else{
        const sites = d.canonical === d.originalCanonical ? null : positionsFor({
          ...d, source:d.originalSource, context:d.originalContext, canonical:d.originalCanonical,
        });
        originals.set(p.revision, sites && by(sites, x => x.path));
      }
    }
    const sites = originals.get(p.revision);
    if (!sites) return true;
    const a = sites.get(p.path), b = sites.get(other.path);
    return a && b && a.type === b.type && a.formula === b.formula && deepEqual(a.canonical,b.canonical)
      && [...outerIndices(a.canonical)].every(i => a.bindings[i]?.path === b.bindings[i]?.path);
  }
  function link(from, to) {
    if (!links.has(from.revision)) links.set(from.revision, []);
    links.get(from.revision).push([from, to]);
  }
  for (const edge of network.edges) {
    if (edge.precision !== 'position' || edge.argumentId || (legacy && edge.dependency)) continue;
    if (edge.useKind === 'expression') manual.add(edge.positionId);
    const a = sites.get(edge.definitionId), b = sites.get(edge.positionId);
    if (a && b) { link(a,b); link(b,a); }
  }
  const found = new Set([selected]);
  function add(p) {
    if (p && p.type === selected.type && p.formula === selected.formula && deepEqual(p.canonical, selected.canonical)) found.add(p);
  }
  for (const p of found) {
    for (const other of perDeclaration.get(p.revision)) {
      if (!found.has(other) && deepEqual(p.canonical,other.canonical) && sameOrigin(p,other)
        && [...indices].every(i => other.bindings[i]?.path === p.bindings[i]?.path)) add(other);
    }
    for (const [from, to] of links.get(p.revision) ?? []) {
      if (!atOrBelow(p.path, from.path)) continue;
      const relative = p.path.slice(from.path.length);
      add(perDeclaration.get(to.revision).find(q => q.path === to.path + relative));
    }
  }
  if (selected.ref.id !== leftMulId) return [...found];
  // Instantiation is directional. A use at g cannot determine a new
  // two-argument definition, and the two uses need different arguments.
  const result = new Map([...found].map(p=>[p.id,p]));
  for (const e of network.edges) {
    if (!e.argumentId || e.from.id !== leftMulId) continue;
    const root = sites.get(e.positionId), arg = sites.get(e.argumentId);
    if (!root || !arg) continue;
    const whole = selected.path === '$';
    if (!whole && !atOrBelow(selected.path,'$.body')) continue;
    const path = root.path + (whole ? '' : selected.path.slice('$.body'.length));
    const target = sites.get(root.revision+'#'+path);
    const depth = whole ? undefined : selected.bindings.length-1;
    if (!target || !deepEqual(target.canonical,instantiate(selected.canonical,arg.canonical,depth))) continue;
    result.set(target.id,{...target,instance:{argumentId:arg.id,argument:arg.source,...(whole?{}:{depth})}});
  }
  return [...result.values()];
}

// Preserve an explicit correspondence when a child or an unrelated sibling
// changes. A replaced ancestor, or a dropped endpoint, destroys its address.
function carryUses(network, changed, action, legacy) {
  const {options} = network;
  if (!changed.size || !options.uses?.length) return options;
  const sites = by(network.positions, p => p.id);
  const updated = new Map();
  function endpoint(id) {
    const old = sites.get(id);
    if (!old) return null;
    const c = changed.get(old.revision);
    if (!c) return old;
    for (const target of c.positions) {
      if (action === 'drop' && atOrBelow(old.path,target.path)) return null;
      if (old.path !== target.path && atOrBelow(old.path,target.path)) return null;
    }
    if (!updated.has(old.revision)) updated.set(old.revision,by(positionsFor(c.after), p => p.path));
    const path=action==='drop'&&!legacy?afterDrop(old.path,c.positions):old.path;
    const next = updated.get(old.revision).get(path);
    if (!next || old.type !== next.type || old.formula !== next.formula) return null;
    return next;
  }
  return {...options, uses:options.uses.map(use => {
    if (use.kind !== 'expression') return use;
    const a = endpoint(use.definitionId), b = endpoint(use.positionId);
    if (!a || !b || !deepEqual(a.canonical,b.canonical)) return use;
    return {...use, definitionId:a.id, positionId:b.id};
  })};
}

export function rewriteResearch(network, request, legacy = false) {
  const empty = {paths:[], edges:[], proofs:[], review:[], retained:[], gaps:[]};
  const matches = researchMatches(network, request.positionId, legacy);
  const [selected] = matches;
  try {
    check(request.networkRevision === undefined || request.networkRevision === network.revision,
      'stale-network', '研究范围或版本已改变，请重新预览');
    check(!request.dependencyVersion || request.dependencyVersion === network.dependencies.index.version,
      'dependency-version', '依赖核对版本已变化，请重新预览');
    if (request.detail !== undefined) {
      check(hash(request) === hash(clauseRewrite(network, request.detail)),
        'dependency-clause', '条件与形式变体不一致，请重新预览');
    }
    check(selected, 'stale-position', '位置失效，请重新核对声明、版本、绑定和路径');
    const scope = request.scope ?? 'single';
    check(['single','local','network'].includes(scope), 'scope', '改写范围无效');
    const {objectIds = [], positionIds = []} = request;
    if (scope === 'local') {
      check(positionIds.every(id => matches.some(p => p.id === id)), 'stale-position', '局部选择含未匹配或已失效的位置');
      check(objectIds.every(id => network.declarations.some(d => d.ref.id === id)), 'scope', '局部对象不存在');
    }
    const targets = matches.filter(p => scope === 'single' ? p === selected
      : scope === 'network' || objectIds.includes(p.ref.id) || positionIds.includes(p.id));
    check(targets.length, 'scope', '所选范围没有可改写位置');
    const decls = by(network.declarations, d => d.revision);
    const origin = decls.get(selected.revision);
    const replacement = readReplacement(origin, selected, request);
    const changes = [];
    const perDeclaration = group(network.positions, p => p.revision);
    const instances = new Map();
    for (const [revision, positions] of group(targets, p => p.revision)) {
      const before = decls.get(revision);
      if (replacement) {
        const from = {...origin, context:withConstants(origin.context, request.constants)};
        const to = {...before, context:withConstants(before.context, request.constants)};
        check(compatibleContext(from, to, replacement), 'signature', '目标声明中符号缺失或背景不同 ' + before.ref.id);
        for (const p of positions) {
          if (p.instance) {
            const arg = perDeclaration.get(revision).find(q=>q.id===p.instance.argumentId);
            instances.set(p.id,instantiate(replacement,arg.canonical,p.instance.depth));
            continue;
          }
          for (const i of outerIndices(replacement)) {
            const a = selected.bindings[i], b = p.bindings[i];
            const shared = selected.revision === p.revision && a.path === b?.path;
            check(a.type === b?.type && (shared || outerIndices(selected.canonical).has(i)),
              'capture', '此处无法核对外层绑定 ' + a.name + '，请单独改写');
          }
        }
      }
      const generated=new Set(Object.keys(network.dependencies.variants).flatMap(id=>{
        const key=network.dependencies.current[id]?.id;
        const at=perDeclaration.get(revision).find(p=>p.id===key);
        return at?[at.source.split('(')[0]]:[];
      }));
      const after = editDeclaration(before, perDeclaration.get(revision), positions, replacement, request, instances, generated);
      if (before.revision !== after.revision) changes.push({before, after, positions});
    }
    const changed = by(changes, c => c.before.revision);
    const options = carryUses(network,changed,request.action,legacy);
    const next = changes.length ? compileNetwork(network.library, options,
      network.declarations.map(d => changed.get(d.revision)?.after ?? d), network.edges, {network, changes, request}) : network;
    const outside = matches.filter(p => !targets.includes(p));
    const scopeIds = scope === 'network' ? undefined : [...new Set(targets.map(p => p.ref.id))];
    const impact = auditChanges(network, changes.flatMap(c => c.positions), scopeIds, next);
    if (next !== network) {
      const existing = new Set(network.gaps.map(g => JSON.stringify(g)));
      impact.gaps.push(...next.gaps.filter(g => !existing.has(JSON.stringify(g))));
    }
    return {ok:true, network:next, changes, outside, issues:[], impact};
  } catch (error) {
    return {ok:false, network, issues:[message(error, selected?.ref.id)], impact:empty, changes:[], outside:[]};
  }
}

// First compute reachability including possible uses. The finiteness budget is
// for the display of simple paths only, never for the propagation itself.
function tracePaths(roots, {adjacency,startSites}, scopeIds, gaps) {
  const scope = scopeIds && new Set(scopeIds);
  const paths = [], pending = roots.map(ref => ({
    ref, objects:[ref.id],
    routes:new Map((startSites.get(key(ref))??[undefined]).map(id=>[id,{edges:[],score:0}])),
  }));
  for (let i = 0; i < pending.length; i++) {
    const parent = pending[i];
    for (const links of adjacency.get(key(parent.ref))?.values() ?? []) {
      const ref=links[0].target;
      if (parent.objects.includes(ref.id)) continue;
      // Keep a real route for *each* entry position in this object path.
      // A later edge can require a different sibling than the first route.
      const routes=new Map();
      let best;
      for(const {edge,located,from,to} of links){
        for(const [at,route] of parent.routes){
          if(located&&at!==from)continue;
          const score=route.score+Number(['whole','manual'].includes(edge.precision)||edge.kind==='application');
          const candidate={edges:[...route.edges,edge.id],score};
          const preferred=old=>!old||score<old.score||score===old.score&&candidate.edges.join('\0')<old.edges.join('\0');
          if(preferred(routes.get(to)))routes.set(to,candidate);
          if(preferred(best))best=candidate;
        }
      }
      if(!best)continue;
      if (paths.length >= 2048) {
        gaps.push({objectId:ref.id, code:'path-budget', message:'仅展示前 2048 条路径，完整依赖仍可从边表核对'});
        return paths;
      }
      const objects=[...parent.objects,ref.id];
      paths.push({objects,edges:best.edges,outsideScope:!!scope&&objects.slice(1).some(id=>!scope.has(id)),uncertain:best.score>0});
      pending.push({objects,ref,routes});
    }
  }
  return paths;
}

export function auditResearchImpact(network, changed, scopeIds) {
  return auditChanges(network, changed, scopeIds);
}

export function auditResearchCondition(network, id) {
  const {index} = network.dependencies;
  const node = index.nodes.find(n => n.id === id);
  check(node, 'dependency-clause', '条件、步骤或结论不在该依赖版本中');
  return auditChanges(network, [index.pins[node.objectId].ref], [node.objectId], undefined, [id]);
}

/** Hold all currently modified declarations fixed. This is distinct from
 * varying a single condition hypothetically, or replaying the last change. */
export function auditResearchBranch(network) {
  const changes=network.declarations.filter(d=>!deepEqual(d.canonical,d.originalCanonical)||
    hash(d.context)!==hash(d.originalContext));
  return auditChanges(network,changes.map(d=>d.ref),undefined,network,network.dependencies.dirty);
}

function auditChanges(network, changed, scopeIds, after, selected) {
  const sites = by(network.positions, p => p.id);
  const decls = by(network.declarations, d => key(d.ref));
  const objects = by(network.library.objects, o => o.id);
  const gaps = [], roots = new Map(), locations = new Map();
  for (const change of changed) {
    const p = change.ref ? sites.get(change.id) : null;
    const ref = change.ref ?? change;
    const original = objects.get(ref.id);
    const exists = ref.anchor === '$' ? original && key(pin(original)) === key(ref) : decls.has(key(ref));
    if (!exists || (change.ref && (!p || key(p.ref) !== key(ref) || p.path !== change.path || p.revision !== change.revision))) {
      gaps.push({code:'stale-reference', objectId:ref.id, message:'影响起点的版本、声明或位置已失效'});
      continue;
    }
    roots.set(key(ref), ref);
    if (!locations.has(key(ref))) locations.set(key(ref), []);
    locations.get(key(ref)).push(p);
  }
  const byOwner = group(network.declarations, d => d.ref.id);
  function expand(ref) {
    const children = ref.anchor === '$' && byOwner.get(ref.id);
    return children?.length ? children.map(d => d.ref) : [ref];
  }
  const starts = [...roots.values()].flatMap(expand);
  const traverse = dependencyWalker(network,{key,overlaps,expand});
  const chosen = selected ?? (after ? (starts.length ? after.dependencies.roots : []) : undefined);
  const reach = traverse(starts,locations,chosen,scopeIds);
  const {reached,used,trace} = reach;
  trace.mode = !after ? 'preview' : after===network && selected ? 'branch' : 'edit';

  // Least fixed point. An unchanged statement may be used via a surviving
  // proof. Citing a particular proof demands that very proof. A cycle alone
  // cannot certify its own independence.
  const hypothetical = new Set(after ? [] : starts.map(key));
  const modified = new Set(hypothetical);
  const current = after ? by(after.declarations,d => key(d.ref)) : decls;
  for (const d of current.values()) {
    if (!deepEqual(d.canonical,d.originalCanonical) || hash(d.context) !== hash(d.originalContext)) modified.add(key(d.ref));
  }
  // Draw just the current edit, but invalidate support from *all* changes
  // still present on this branch. Otherwise, D -> X -> C can appear independent
  // of a later edit to A even when D was already modified.
  const changedRoots = new Map();
  const mismatches = new Map();
  for (const proof of network.proofs) {
    const stale = proofMismatch(proof,current);
    if (stale.length) {
      mismatches.set(proof.id,stale);
      changedRoots.set(key(proof.conclusion),proof.conclusion);
    }
  }
  const staleKeys = [...changedRoots.keys()];
  for (const k of modified) {
    const ref = decls.get(k)?.ref ?? reached.get(k);
    if (ref) changedRoots.set(k,ref);
  }
  const dirty = (after ?? network).dependencies.dirty;
  const allKeys = new Set([...dirty,...(after ? [] : trace.roots)]);
  // A lost manual proof may touch a statement that has a reviewed proof as
  // well. The latter can be recovered by the fixed point below.
  for (const k of staleKeys) {
    const ref=changedRoots.get(k);
    for(const n of network.dependencies.index.nodes) if(n.objectId===ref.id)allKeys.add(n.id);
  }
  const full=traverse([...changedRoots.values()],locations,[...allKeys],undefined,false);
  const {reached:pending,indirect} = full;
  for(const k of staleKeys)indirect.add(k);
  const registered=new Set(network.dependencies.index.groups.map(g=>g.proofId));
  const actualSources=group([...full.used].filter(e=>e.sourceNode),e=>e.to.id);
  const supported = new Set(), available = new Set();
  const safe = ref => !pending.has(key(ref)) || supported.has(key(ref));
  // A manual derivation can be conditional on a modified premise, but only
  // at the recorded revision. A hypothetical change invalidates even that pin.
  function blocked(proof) {
    const causes = new Set(mismatches.get(proof.id));
    const requiresReview = ref => hypothetical.has(key(ref)) || (!proof.revisions && modified.has(key(ref)));
    // Registered joint proofs also use things not present in the headline
    // premises (e.g. the open-union law). Use only their activated inputs.
    const inputs = registered.has(proof.id)
      ? (actualSources.get(proof.conclusion.id) ?? []).map(e=>e.from) : proof.premises;
    for (const ref of inputs) {
      if (requiresReview(ref) || (!safe(ref) && indirect.has(key(ref)))) causes.add(ref.id);
    }
    if (requiresReview(proof.conclusion)) causes.add(proof.conclusion.id);
    for (const id of proof.usesProofs ?? []) if (!available.has(id)) causes.add(id);
    return [...causes];
  }
  let grew;
  do {
    grew = false;
    for (const proof of network.proofs) {
      if (available.has(proof.id) || proof.evidence !== 'PROOF' || blocked(proof).length) continue;
      available.add(proof.id);
      for (const id of proof.relationIds ?? []) available.add(id);
      supported.add(key(proof.conclusion));
      grew = true;
    }
  } while (grew);
  const proofs = [];
  for (const proof of network.proofs) {
    const to = key(proof.conclusion);
    if (!reached.has(to)) continue;
    const causes = blocked(proof);
    const state = available.has(proof.id) ? 'retained' : causes.length ? 'review' : 'unverified';
    proofs.push({...proof, state, causes, versionMismatch:mismatches.get(proof.id) ?? []});
  }
  const review = [], retained = [];
  for (const ref of reached.values()) (safe(ref) ? retained : review).push(ref);
  const affectedIds = new Set([...reached.values()].map(r => r.id));
  const touches = ref => ref.anchor === '$' ? affectedIds.has(ref.id) : reached.has(key(ref));
  const terminals = new Set(trace.relations.map(r=>r.id));
  const edges = network.edges.filter(e => used.has(e) || terminals.has(e.id) || (e.kind === 'deduction' && touches(e.to))
    || (!e.propagates && (touches(e.from) || touches(e.to))));
  gaps.push(...network.gaps.filter(g => (affectedIds.has(g.objectId) || affectedIds.has(g.targetId))
    && (g.code !== 'stale-proof' || mismatches.has(g.relationId))));
  // Generic declaration-level uses retain all the original simple paths.
  // For fine uses, only project witnessed paths. Joining whole objects here
  // could falsely connect two independent conclusions in the same theorem.
  const paths = [...used].some(e=>e.sourceNode) ? reach.witnesses : tracePaths(starts, reach, scopeIds, gaps);
  return {paths, edges, proofs, review, retained, gaps, trace};
}

function declaration(net, id, anchor = 'definition') {
  return net.declarations.find(d => d.ref.id === id && d.ref.anchor === anchor);
}
function position(net, d, path) {
  return net.positions.find(p => p.revision === d?.revision && p.path === path);
}
function references(net, source, target) {
  return net.edges.some(e => e.kind === 'reference' && overlaps(e.from, source.ref) && overlaps(e.to, target.ref));
}
function formula(d, source) {
  return parseAt(source, d.context, {type:'o', formula:true});
}

export function analyzeRightUnit(network, claimId = 'obj:group:injective', conditionId = 'obj:group:right-unit') {
  const claim = declaration(network, claimId, 'claim');
  const condition = declaration(network, conditionId, 'condition');
  const base = {claim, condition, leanChecked:false, matched:false, originalMatched:false,
    hasPremise:false, evidence:'NOT-CLAIMED', steps:[]};
  try {
    check(claim && condition && references(network, condition, claim), 'reference', '右单位条件或单射声明的引用已失效');
    check(!claim.assumptions.length && !claim.context.bound?.length && !condition.context.bound?.length
      && compatibleContext(condition, claim, condition.originalCanonical), 'signature', '背景、绑定或额外假设不相符');
    const law = formula(condition, 'forall x:G. mul(x)(e) = x');
    const consequence = formula(claim,injectiveGoal);
    const original = ['app', ['app', ['logic','imp'], law], consequence];
    check(deepEqual(condition.canonical, law) && deepEqual(condition.originalCanonical, law)
      && deepEqual(claim.originalCanonical, original), 'mismatch', '原式前件与所引右单位定义或左乘结论不相符');
    const hasPremise = deepEqual(claim.canonical, original);
    check(hasPremise || deepEqual(claim.canonical, consequence), 'mismatch', '当前命题另有改动，不能复用右单位论证');
    if (claimId === injectiveId) {
      const uses = network.edges.filter(e=>e.argumentId && e.from.id===leftMulId && e.to.id===claimId);
      check(new Set(uses.map(e=>e.positionId)).size===2,'mismatch','左乘定义与当前命题未完全匹配，需重新核对');
    }
    const prefix = hasPremise ? '$.right' : '$';
    const equation = position(network, claim, prefix + '.body.body.left');
    const conclusion = position(network, claim, prefix + '.body.body.right');
    const [h, g] = equation.bindings;
    const steps = [{id:'evaluate', before:equation.source,
      after:'mul(' + g.name + ')(e) = mul(' + h.name + ')(e)', state:'available', positionId:equation.id}];
    // Check both instantiations separately, with the actual bound variables
    // from the claimed equality. This is a local trace, not a Lean receipt.
    for (const side of ['left','right']) {
      const lambda = position(network, claim, equation.path + '.' + side);
      const arg = position(network, claim, conclusion.path + '.' + side);
      const atE = openBody(lambda.canonical[2], ['c','e']);
      const instance = openBody(law[2][2], arg.canonical);
      check(deepEqual(atE, instance[1][2]) && deepEqual(arg.canonical, instance[2]), 'instance', '右单位实例核对失败');
      steps.push({id:side, before:'mul(' + arg.source + ')(e)', after:arg.source,
        state:hasPremise ? 'available' : 'missing', uses:condition.ref, positionId:lambda.id});
    }
    const originalMatched = hasPremise && hash(claim.context) === hash(claim.originalContext)
      && hash(condition.context) === hash(condition.originalContext);
    return {...base, matched:true, hasPremise, originalMatched, steps,
      premise:hasPremise ? position(network, claim, '$.left') : undefined,
      evidence:originalMatched ? claim.originalStatus : 'NOT-CLAIMED'};
  } catch (error) { return {...base, reason:error.message}; }
}

// Explicit, user-initiated local interpretations. The two cardinality changes
// are distinct formula edits. The supplied comparison on discrete N remains
// a hand argument and is never inferred from an arbitrary predicate name.
export function compactnessCandidates(network, objectId = 'obj:tdg:compact') {
  const d = declaration(network, objectId);
  const reference = declaration(network, 'obj:tdg:compact');
  if (!d || !reference || d.assumptions.length || d.context.signature !== 'signature:topology-dg/1'
    || !compatibleContext(reference,d,d.canonical)) return [];
  try {
    if (!deepEqual(d.canonical, formula(d, 'forall C:Family. OpenCover(C) -> FiniteSubcover(C)'))) return [];
    const left = position(network, d, '$.body.left'), right = position(network, d, '$.body.right');
    const c = left.bindings[0].name;
    function candidate(kind, site, replacement, name, background, holds, argument) {
      const request = {networkRevision:network.revision, positionId:site.id, replacement, constants:[{name, type:'Family -> o', background}]};
      const tree = readReplacement(d, site, request);
      const after = editDeclaration(d, network.positions.filter(p => p.revision === d.revision), [site], tree, request);
      return {kind, request, source:after.source, discreteN:{holds, argument, evidence:'ILLUSTRATION'}};
    }
    return [
      candidate('cover', left, left.source + ' ∧ Countable(' + c + ')', 'Countable',
        '族为至多可数，允许有限或空族', false, '离散 ℕ 的单点集族是可数开覆盖。任取有限个单点集只能覆盖有限多个自然数。'),
      candidate('subcover', right, 'CountableSubcover(' + c + ')', 'CountableSubcover',
        '该覆盖存在至多可数子覆盖', true, '在 ZFC 中，对每个自然数选取一个包含它的覆盖成员。所选成员组成至多可数的子覆盖。'),
    ];
  } catch { return []; }
}

/** Make the implicit metric assumptions inspectable without replacing the
 * opaque atom in public content, or certifying a correspondence by fiat. */
export function addMetricDetails(network) {
  const id = 'local:metric:parts';
  if (declaration(network, id)) return network;
  const metric = declaration(network, 'obj:tdg:metric');
  const gradient = declaration(network, 'obj:tdg:gradient');
  check(metric && gradient && references(network, metric, gradient)
    && metric.context.signature === 'signature:topology-dg/1' && !metric.assumptions.length && !gradient.assumptions.length
    && deepEqual(metric.canonical, formula(metric, 'PositiveMetric'))
    && deepEqual(gradient.canonical, formula(gradient, 'Differentiable ∧ InnerRepresentation')),
    'mismatch', '度量与梯度的声明或版本引用不相符，请手工定位条件');
  const parts = metricParts;
  const context = withConstants(metric.context, parts.map(([name,background]) => ({name,type:'o',background})));
  const expanded = extendResearchNetwork(network, {additions:[{
    id, title:'黎曼度量的局部条件', context, source:parts.map(([name]) => name).join(' ∧ '),
  }]});
  const local = declaration(expanded, id);
  const root = position(expanded, metric, '$'), at = position(expanded, gradient, '$.right');
  const uses = [
    {definitionId:position(expanded, local, '$').id, positionId:root.id, kind:'detail', complete:true,
      note:'按 PositiveMetric 的背景手工分解，未自动证明该解释与原谓词等价。'},
    {definitionId:root.id, positionId:at.id, kind:'proof', complete:true,
      note:'局部指定欧氏内积表示这一步，仅核对本次登记的使用。单点论证不使用光滑变化。'},
  ];
  for (const [name,note] of [
    ['Symmetric','使用内积对称性时交换梯度与测试向量。若始终固定表示次序，可另查是否需要此步。'],
    ['Bilinear','由两个表示相减得到 g(u−w,v)=0。'],
    ['PositiveDefinite','取 v=u−w，由 g(v,v)=0 推得 v=0。这一步用于表示的唯一性。'],
  ]) {
    const part = expanded.positions.find(p => p.revision === local.revision && p.source === name);
    uses.push({definitionId:part.id, positionId:at.id, kind:'proof', note});
  }
  return extendResearchNetwork(expanded, {uses});
}

/** A local family of conditions on two spaces. PositiveMetric in the public
 * signature is a proposition, so it must not be silently applied to a space. */
export function addDomainRangeStudy(network) {
  if (declaration(network, 'local:map:claim')) return network;
  const context = {signature:'local:metric-spaces/1', bases:['o','Space'], constants:[
    {name:'Domain', type:'Space', background:'指定映射的定义域'},
    {name:'Codomain', type:'Space', background:'指定映射的到达域'},
    {name:'Metric', type:'Space -> o', background:'空间附带指定的正定度量'},
    {name:'WeakMetric', type:'Space -> o', background:'空间附带指定的对称半正定双线性型场'},
  ]};
  const condition = {id:'local:map:metric', title:'空间的度量条件', context, kind:'term', type:'Space -> o', source:'Metric'};
  const claim = {id:'local:map:claim', title:'定义域与值域的度量条件（待查）', context,
    source:'Metric(Domain) -> Metric(Codomain)', references:[pin(localObject(condition))]};
  const use = {id:'local:map:use', title:'度量条件的使用（待查）', context,
    source:'(Metric(Domain) -> Metric(Codomain)) ∧ Metric(Domain)', references:[pin(localObject(claim))]};
  const consequence = {id:'local:map:conclusion', title:'值域上的度量条件（待查）', context,
    source:'Metric(Codomain)', references:[pin(localObject(use)), pin(localObject(condition))]};
  return extendResearchNetwork(network, {additions:[condition, claim, use, consequence]});
}
