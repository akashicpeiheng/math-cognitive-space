// Browser-safe projection of the compiled HOL trees. Addresses index the original
// App/Abs tree, even when the displayed syntax contracts eq_o(P,true) to P.
import { parseFormula, parseTerm, parseType, formulaToTerm, typeToString } from '../core/formal/language.mjs';
import { deepEqual, inferTerm, objectFv, typeOk } from '../core/formal/terms.mjs';
import { digest } from '../core/formal/portable-codec.mjs';

export const hash = value => 'sha256:' + digest(value);
export function check(ok, code, message) {
  if (!ok) throw Object.assign(new Error(message), {code});
}

export function signature(context) {
  const {signature: id, bases} = context;
  check(id?.trim() && bases.includes('o') && new Set(bases).size === bases.length, 'signature', '签名或基本类型无效');
  const constants = Object.create(null);
  for (const {name, type, background} of context.constants) {
    check(/^[A-Za-z][A-Za-z0-9_.:-]*$/.test(name) && background?.trim(), 'signature', '常元须有合法名称、类型与背景');
    check(!Object.hasOwn(constants, name), 'signature', '重复常元 ' + name);
    constants[name] = typeOk(parseType(type), bases);
  }
  const bound = (context.bound ?? []).map(t => typeOk(parseType(t), bases));
  return {bases, constants, bound, strict: true};
}

export function withConstants(context, additions = []) {
  if (!additions.length) return context;
  const constants = [...context.constants];
  for (const {name, type, background} of additions) {
    const normalized = typeToString(parseType(type));
    const known = constants.find(c => c.name === name);
    if (known) {
      check(known.type === normalized && known.background === background, 'signature', '与既有签名冲突 ' + name);
    } else {
      check(/^[A-Za-z][A-Za-z0-9_]*$/.test(name) && !/^(forall|exists|lam|let|in|eq|all|ex|imp|and|or|not|iff|true|false)$/.test(name),
        'signature', '新增符号必须是可解析的常元名 ' + name);
      constants.push({name, type: normalized, background});
    }
  }
  const updated = {...context, constants};
  signature(updated);
  return updated;
}

function checked(term, sig, bound, expected) {
  const free = Object.keys(objectFv(term));
  check(!free.length, 'free-variable', '未声明自由变量 ' + free.join(', '));
  const type = inferTerm(term, sig, bound);
  check(deepEqual(type, expected), 'type', '所选位置需要 ' + typeToString(expected) + '，实际为 ' + typeToString(type));
  return term;
}

// The parser starts with an empty binder stack. Temporarily give the displayed
// outer variables constant types, then close only their occurrences, counting
// intervening binders. Inner shadowing is already resolved by the HOL parser.
export function parseAt(source, context, {formula, type, bindings = []}) {
  check(typeof source === 'string' && source.trim(), 'empty', '请填写形式表达式');
  check(source.length <= 65536, 'budget', '单次形式输入过长');
  const sig = signature(context);
  const bound = bindings.map(b => parseType(b.type));
  const expected = typeOk(parseType(type), sig.bases);
  const names = new Map();
  for (const [i, b] of bindings.entries()) {
    check(!Object.hasOwn(sig.constants, b.name), 'capture', '常元与绑定变量重名 ' + b.name);
    names.set(b.name, i);
    sig.constants[b.name] = bound[i];
  }
  const tree = formula ? formulaToTerm(parseFormula(source, sig), sig) : parseTerm(source, {...sig, expected});
  function close(t, depth) {
    if (t[0] === 'c' && names.has(t[1])) {
      const i = names.get(t[1]);
      return ['b', depth + i, bound[i]];
    }
    if (t[0] === 'app') return ['app', close(t[1], depth), close(t[2], depth)];
    if (t[0] === 'lam') return ['lam', t[1], close(t[2], depth + 1)];
    return t;
  }
  return checked(close(tree, 0), signature(context), bound, expected);
}

/** Free relative to this subtree, not the entire declaration. */
export function outerIndices(tree) {
  const indices = new Set();
  function visit(t, depth) {
    if (t[0] === 'b' && t[1] >= depth) indices.add(t[1] - depth);
    if (t[0] === 'lam') visit(t[2], depth + 1);
    if (t[0] === 'app') { visit(t[1], depth); visit(t[2], depth); }
  }
  visit(tree, 0);
  return indices;
}

export function compatibleContext(from, to, tree) {
  if (from.context.signature !== to.context.signature || !deepEqual(from.assumptions, to.assumptions)) return false;
  const a = from.context.constants, b = to.context.constants;
  function same(t) {
    if (t[0] === 'c') {
      const x = a.find(c => c.name === t[1]), y = b.find(c => c.name === t[1]);
      return x && y && x.type === y.type && x.background === y.background;
    }
    if (t[0] === 'app') return same(t[1]) && same(t[2]);
    if (t[0] === 'lam') return same(t[2]);
    return true;
  }
  return same(tree);
}

const ops = {and: '∧', or: '∨', eq: '=', imp: '->'};
const binderOps = {all: 'forall', ex: 'exists'};
function applied(t, op) { return t[0] === 'app' && t[1][0] === 'logic' && t[1][1] === op; }
// At the start of a formula, true/false/not are consumed before the parser
// looks for an equality. A transparent let keeps the left operand a term.
function formulaOperand(text) {
  return /^(true|false|not)\b/.test(text) ? 'let value = ' + text + ' in value' : text;
}
function nameFor(base, env, sig) {
  let name = base, i = 0;
  while (env.some(b => b.name === name) || Object.hasOwn(sig.constants, name)) name = base + (++i);
  return name;
}

// Source names are for display and input only. A declaration may contain an
// expanded transparent definition whose source is unavailable in the snapshot.
function formulaHints(d, sig) {
  if (d.kind !== 'formula' || d.context.bound) return null;
  try {
    const f = parseFormula(d.source, sig);
    return deepEqual(formulaToTerm(f, sig), d.canonical) ? f : null;
  } catch { return null; }
}

export function sealDeclaration(d) {
  const sig = signature(d.context);
  checked(d.canonical, sig, sig.bound, typeOk(parseType(d.type), sig.bases));
  check(d.kind === 'term' || (d.kind === 'formula' && d.type === 'o'), 'type', '公式必须是 o 型');
  const revision = hash([d.objectHash, d.ref, d.context, d.assumptions, d.kind, d.type, d.canonical]);
  return {...d, revision};
}

export function positionsFor(d, hints = new Map()) {
  const sig = signature(d.context);
  const bindings = [];
  for (const [i, type] of sig.bound.entries()) {
    bindings.push({name: nameFor('v' + i, bindings, sig), type: typeToString(type), path: '@' + i, kind: 'inherited'});
  }
  const positions = [];
  function walk(t, path, address, env, formula, canDrop, hint) {
    const type = typeToString(inferTerm(t, sig, env.map(b => parseType(b.type))));
    const pos = {
      id: d.revision + '#' + path, ref: d.ref, objectHash: d.objectHash, revision: d.revision,
      signature: d.context.signature, path, address, bindings: env, type, canonical: t, canDrop, formula,
    };
    positions.push(pos);
    const child = (node, key, offset, isFormula = false, drop = false, bindings = env, subHint = null) =>
      walk(node, path + '.' + key, [...address, ...offset], bindings, isFormula, drop, subHint);
    const bind = (kind, ty, preferred) => {
      const name = nameFor(preferred ?? hints.get(path) ?? 'x', env, sig);
      return {name, type: typeToString(ty), kind, path};
    };
    // In a formula, B(t) is the parser's encoding of one atomic proposition.
    const bare = formula && t[0] === 'app' && applied(t[1], 'eq') && t[1][1][2] === 'o' && deepEqual(t[2], ['logic', 'true']);
    const raw = bare ? t[1][2] : t;
    const offset = bare ? [1, 2] : [];
    const binary = formula && !bare && raw[0] === 'app' && raw[1][0] === 'app' && raw[1][1][0] === 'logic' && raw[1][1][1];
    const quant = formula && !bare && raw[0] === 'app' && raw[1][0] === 'logic' && raw[2][0] === 'lam' && binderOps[raw[1][1]];
    if (quant || raw[0] === 'lam') {
      pos.kind = quant || 'lambda';
      const lam = quant ? raw[2] : raw;
      const b = bind(pos.kind, lam[1], quant ? hint?.[1]?.[1] : undefined);
      const body = child(lam[2], 'body', quant ? [2, 2] : [...offset, 2], !!quant, false, [b, ...env], hint?.[2]);
      pos.source = (quant || 'lam') + ' ' + b.name + ':' + b.type + '. ' + body.source;
    } else if (Object.hasOwn(ops, binary)) {
      pos.kind = binary;
      const left = child(raw[1][2], 'left', [1, 2], binary !== 'eq', binary === 'and' || binary === 'imp', env, hint?.[1]);
      const right = child(raw[2], 'right', [2], binary !== 'eq', binary === 'and', env, hint?.[2]);
      const group = p => ['imp', 'and', 'or', 'forall', 'exists', 'lambda'].includes(p.kind) ? '(' + p.source + ')' : p.source;
      const lhs = binary === 'eq' ? formulaOperand(group(left)) : group(left);
      pos.source = lhs + ' ' + ops[binary] + ' ' + group(right);
    } else if (raw[0] === 'app') {
      pos.kind = 'application';
      const fn = child(raw[1], 'function', [...offset, 1]);
      const arg = child(raw[2], 'argument', [...offset, 2]);
      pos.source = (fn.kind === 'lambda' ? '(' + fn.source + ')' : fn.source) + '(' + arg.source + ')';
    } else {
      pos.kind = {c: 'constant', b: 'variable', logic: 'logic'}[raw[0]];
      pos.source = raw[0] === 'b' ? env[raw[1]].name : raw[1];
    }
    if (bare && pos.source !== 'true') pos.source = formulaOperand(pos.source);
    return pos;
  }
  // v2 expressions are literal HOL terms. Even a raw truth-valued constant
  // there must not acquire the formula parser's extra equality to true.
  walk(d.canonical, '$', [], bindings, d.kind === 'formula' && !d.context.bound, false, formulaHints(d, sig));
  return positions;
}

function put(tree, address, value) {
  if (!address.length) return value;
  const [key, ...rest] = address;
  const copy = tree.slice();
  copy[key] = put(tree[key], rest, value);
  return copy;
}

export function readReplacement(decl, selected, request) {
  const action = request.action ?? 'replace';
  if (action === 'restore' || action === 'drop') return null;
  if (action === 'forall' || action === 'exists') {
    check(['forall', 'exists'].includes(selected.kind), 'quantifier', '请选中带类型的量词');
    return ['app', ['logic', action === 'forall' ? 'all' : 'ex', selected.canonical[1][2]], selected.canonical[2]];
  }
  check(action === 'replace', 'action', '未知改写操作');
  const ctx = withConstants(decl.context, request.constants);
  const tree = parseAt(request.replacement, ctx, selected);
  const allowed = outerIndices(selected.canonical);
  for (const i of outerIndices(tree)) {
    const {name} = selected.bindings[i];
    check(allowed.has(i) || request.allowBindings?.includes(name), 'capture', '新增对外层变量 ' + name + ' 的引用，须显式确认绑定');
  }
  return tree;
}

// Keep original whitespace and sibling syntax when the edited span can be
// confirmed by parsing the *entire* result. Text search never chooses a site.
function preserveSource(d, old, replacement) {
  if (!old || d.context.bound || d.source.length > 8192) return null;
  let at = -1;
  for (let n = 0; n < 32; n++) {
    at = d.source.indexOf(old, at + 1);
    if (at < 0) break;
    for (const text of [replacement, '(' + replacement + ')']) {
      const candidate = d.source.slice(0, at) + text + d.source.slice(at + old.length);
      try {
        if (deepEqual(parseAt(candidate, d.context, {formula: d.kind === 'formula', type: d.type}), d.canonical)) return candidate;
      } catch { /* Ambiguous substring or precedence. Try the normalized print. */ }
    }
  }
  return null;
}

function survivingSource(d) {
  if (d.context.bound || d.source.length > 8192) return null;
  // The shape check above has already determined which subtree survives.
  // Try retaining its spelling, including grouped quantifier declarations.
  let tried = 0;
  for (const op of d.source.matchAll(/->|=>|⇒|∧|\/\\|\b(?:imp|and)\b/g)) {
    if (++tried > 32) break;
    for (const candidate of [d.source.slice(op.index + op[0].length).trim(), d.source.slice(0, op.index).trim()]) {
      try {
        if (deepEqual(parseAt(candidate, d.context, {formula:true, type:'o'}), d.canonical)) return candidate;
      } catch { /* Not an independently parseable fragment. */ }
    }
  }
  return null;
}

export function editDeclaration(d, positions, targets, replacement, request, instances, generated = []) {
  const restore = () => sealDeclaration({...d, source: d.originalSource, canonical: d.originalCanonical,
    context: d.originalContext, status: d.originalStatus});
  if (request.action === 'restore') return restore();
  let context = withConstants(d.context, request.constants);
  const byPath = new Map(positions.map(p => [p.path, p]));
  const hints = new Map(positions.flatMap(p => p.bindings.map(b => [b.path, b.name])));
  let canonical = d.canonical, source = d.source;
  const changed = [];
  for (const target of targets) {
    let site = target, value = instances?.get(target.id) ?? replacement;
    if (request.action === 'drop') {
      check(site.canDrop, 'drop', '只能删去蕴含前件或合取中的一个条件');
      const parent = site.path.slice(0, site.path.lastIndexOf('.'));
      const sibling = byPath.get(parent + (site.path.endsWith('.left') ? '.right' : '.left'));
      value = sibling.canonical;
      for (const [path, name] of [...hints]) {
        if (path === sibling.path || path.startsWith(sibling.path + '.')) hints.set(parent + path.slice(sibling.path.length), name);
      }
      site = byPath.get(parent);
    }
    check(!changed.some(p => p === site.path || site.path.startsWith(p + '.') || p.startsWith(site.path + '.')),
      'overlap', '多个改写位置互相覆盖，请拆成两次研究');
    changed.push(site.path);
    canonical = put(canonical, site.address, value);
    const intermediate = {...d, context, canonical, source};
    const printed = positionsFor(intermediate, hints);
    // Editing the RHS to true can contract an equality into a single atom.
    const text = printed.find(p => p.path === site.path)?.source;
    source = (request.action === 'drop' && site.path === '$' ? survivingSource(intermediate) : null)
      ?? (text && preserveSource(intermediate, site.source, text)) ?? printed[0].source;
  }
  // Changing one subcondition supersedes its generated predicate. Keep
  // user-declared symbols and any name still used elsewhere in the formula.
  for (const prior of generated) {
    if (/^Variant_[a-f0-9]{20}$/.test(prior) && !d.originalContext.constants.some(c=>c.name===prior)
      && !source.match(/[A-Za-z][A-Za-z_0-9]*/g)?.includes(prior)) {
      context={...context,constants:context.constants.filter(c=>c.name!==prior||!c.background.startsWith('研究变体 · '))};
    }
  }
  if (deepEqual(canonical, d.originalCanonical) && hash(context) === hash(d.originalContext)) return restore();
  // Replaying a whole declaration also needs the exact text included in
  // the input digest. Reprinting a surviving “forall g:G h:G” as nested
  // quantifiers preserves the tree but changes the recorded problem.
  // The replacement was parsed above and is independently read back below.
  if (request.retainSpelling === true && request.action === 'replace' &&
      request.scope === 'single' && targets.length === 1 && targets[0].path === '$') {
    source = request.replacement;
  }
  // The evaluator and proof search consume source. Never publish an edit
  // that would parse there as a different tree (or fail to parse at all).
  const root = positions[0];
  let roundTrip;
  try { roundTrip = parseAt(source, context, root); } catch { /* Report the failed round trip below. */ }
  check(roundTrip && deepEqual(canonical, roundTrip), 'roundtrip', '无法按原类型与绑定回读改写后的声明，请调整表达式');
  return sealDeclaration({...d, context, canonical, source, status: 'NOT-CLAIMED'});
}
