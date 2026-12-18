/**
 * MCS local research sequents. Source expressions are parsed in the exact
 * declared signature, never as a string substitution or an implicit axiom.
 * Proof search produces candidates. Only independent replay may certify them.
 */
import { parseType, parseFormula, formulaToReadable } from '../core/formal/language.mjs';
import { digest, KERNEL_VERSION, MAX_BYTES } from '../core/formal/portable-codec.mjs';
import { formulaFv, typeOk, formulaOk, formulaKey, lift, sameFormula, termType, V, Eq, App, deepEqual } from '../core/formal/terms.mjs';
import { parseAt, positionsFor, sealDeclaration, readReplacement, editDeclaration } from './research-term.mjs';
import {
  kernelTheory, assembleBundle, assembleProof, checkProofGraph,
  eqRewrite, reflNode, abstractionInstance, axiomNode, allElim, allIntro,
  hypothesisNode, impIntro,
} from '../core/formal/certificate.mjs';
import { search, collectHypotheses } from '../core/formal/search.mjs';
import { evaluateFormulaWithWitness } from '../core/formal/finite.mjs';

export const fingerprint = value => digest(value);
const matchesId = name => typeof name === 'string' && /^[A-Za-z_][A-Za-z0-9_'.:@-]{0,159}$/.test(name) &&
  !Object.hasOwn(Object.prototype, name);
const text = (s, limit = 8000) => typeof s === 'string' && s.trim() && s.length <= limit;

function certified(f, sig) {
  switch (f[0]) {
    case 'eq': return Eq(lift(f[1], sig), lift(f[2], sig));
    case 'all': case 'ex': return [f[0], f[1], certified(f[2], sig)];
    case 'and': case 'or': case 'imp': return [f[0], certified(f[1], sig), certified(f[2], sig)];
    case 'false': return f;
    default: throw new Error('暂不支持这类公式 · Unsupported formula');
  }
}

function parseProblem(problem) {
  const { context, goal, hypotheses = [] } = problem;
  if (!context || !text(context.signature, 256) ||
      !Array.isArray(context.bases) || !context.bases.includes('o') || context.bases.length > 64 ||
      context.bases.some(b => !matchesId(b)) || new Set(context.bases).size !== context.bases.length || !Array.isArray(context.constants) || context.constants.length > 128 ||
      context.bound?.length || !text(goal) || !Array.isArray(hypotheses) || hypotheses.length > 48) {
    throw new Error('请检查类型环境和目标，先封闭外层绑定变量。Check the signature, goal and variable bindings.');
  }
  const constants = {};
  for (const c of context.constants) {
    if (!matchesId(c.name) || Object.hasOwn(constants, c.name) || !text(c.type, 300)) throw new Error('签名符号有误 · Invalid signature');
    constants[c.name] = typeOk(parseType(c.type), context.bases);
  }
  // Include symbol meanings and the exact branch in the theory identity. No axioms are silently inherited.
  const parts = kernelTheory({ id: 'mcs-study-' + digest([context, problem.environment ?? null]), bases: context.bases, constants });
  const parse = source => {
    if (!text(source)) throw new Error('公式为空或超限 · Missing or oversized formula');
    const f = certified(parseFormula(source, { ...parts.sig, strict: true }), parts.sig);
    formulaOk(f, parts.sig);
    const free = Object.keys(formulaFv(f));
    if (free.length) throw new Error('目标或前提含未绑定变量 · Unbound variables · ' + free.join(', '));
    return f;
  };
  const seen = new Set();
  const premises = hypotheses.map(h => {
    if (!matchesId(h.id) || seen.has(h.id)) throw new Error('前提标识重复或无效 · Invalid premise identity');
    seen.add(h.id);
    return { id: h.id, formula: parse(h.formula) };
  });
  return { ...parts, target: parse(goal), premises };
}

// Search for an evaluation point where both abstraction bodies can be reduced
// by an available universal law. All rewrites must match the actual terms.
function evaluationProof(target, sig) {
  if (target[0] !== 'imp' || target[1][0] !== 'all') return null;
  const quantified = target[2];
  if (quantified[0] !== 'all' || quantified[2][0] !== 'all') return null;
  const x = quantified[1], y = quantified[2][1], body = quantified[2][2];
  if (body[0] !== 'imp' || body[1][0] !== 'eq' || !sameFormula(body[2], Eq(x, y))) return null;
  const [, f, g] = body[1];
  if (f[0] !== 'lift' || g[0] !== 'lift') return null;
  const ft = termType(f, sig);
  const fn = V('_function', ft), v = V('_output', ft[2]);
  const law = hypothesisNode('law', target[1]), same = hypothesisNode('translations', body[1]);
  for (const [name, type] of Object.entries(sig.constants)) {
    if (!deepEqual(ft[1], type)) continue;
    const at = ['c', name], left = App(f, at);
    const beta = term => [...term[2], at].reduce(allElim,
      axiomNode(abstractionInstance(term[1], sig), sig));
    const rewrite = (e, node, ctx) => {
      if (e.goal[0] !== 'eq') return null;
      const expr = ctx(e.goal[1]);
      if (!sameFormula(expr, node.goal)) return null;
      return eqRewrite(e, node, v, ctx(v));
    };
    try {
      let derivation = eqRewrite(same, reflNode(left), fn, Eq(left, App(fn, at)));
      const lhs = a => Eq(a, App(g, at)), rhs = b => Eq(x, b);
      for (const [equation, context] of [[beta(f), lhs], [allElim(law, x), lhs],
        [beta(g), rhs], [allElim(law, y), rhs]]) {
        derivation = rewrite(equation, derivation, context);
        if (!derivation) break;
      }
      if (!derivation || !sameFormula(body[2], derivation.goal)) continue;
      const result = impIntro(allIntro(allIntro(impIntro(derivation, 'translations', body[1]), y), x), 'law', target[1]);
      if (sameFormula(target, result.goal)) return result;
    } catch { /* This constant did not supply a well-typed evaluation point. */ }
  }
  return null;
}

export function proveResearch(problem, level = 0) {
  try {
    const { target, premises, sig, theory, definitions, theoryAxioms } = parseProblem(problem);
    const rank = Number.isInteger(level) ? Math.min(3, Math.max(0, level)) : 0;
    const result = search(target, { hypotheses: premises }, {
      sig, strict: true, maxStates: 300 * (rank + 1), maxDepth: 8 + 2 * rank, maxMs: 120 * (rank + 1),
    });
    const tree = result.proof ?? evaluationProof(target, sig);
    if (!tree) return { status: result.status, reason: result.reason, states: result.stats.states, used: [] };
    const proof = assembleProof(tree, { sig, hypotheses: collectHypotheses(tree),
      definitions, theoryAxioms, lemmas: [], rootConclusion: target });
    const bundle = assembleBundle({ theory, proof });
    const match = matchCertificate(problem, bundle);
    if (!match.ok) throw new Error(match.reason);
    return { status: 'candidate', bundle, digest: digest(bundle), used: match.used, states: result.stats.states,
      steps: proof.steps.map(step => ({ id: step.id, rule: step.rule, premises: step.premises ?? [],
        conclusion: readable(step.conclusion) })) };
  } catch (e) {
    return { status: 'unsupported', reason: String(e.message ?? e), used: [] };
  }
}

function readable(f) {
  try { return formulaToReadable(f); } catch { return JSON.stringify(f); }
}

/** Structural and identity check only. It is deliberately not a proof checker. */
export function matchCertificate(problem, bundle) {
  const no = reason => ({ ok: false, used: [], reason });
  try {
    const { target, premises, sig, theory } = parseProblem(problem);
    if (!bundle || bundle.format !== KERNEL_VERSION || bundle.target !== 'main' ||
        !bundle.proofs?.main || Object.keys(bundle.proofs).length !== 1 ||
        new TextEncoder().encode(JSON.stringify(bundle)).byteLength > MAX_BYTES ||
        digest(bundle.theory) !== digest(theory)) return no('理论、签名或证书版本不符 · Theory or version mismatch');
    const proof = bundle.proofs.main;
    if (proof.theory_sha256 !== digest(theory) || !sameFormula(proof.conclusion, target) || proof.object_conclusion != null) {
      return no('证明目标不同 · Different target');
    }
    checkProofGraph(proof, sig);
    const used = Object.keys(proof.open_hypotheses).sort();
    for (const id of used) {
      const premise = premises.find(p => p.id === id);
      if (!premise || !sameFormula(premise.formula, proof.open_hypotheses[id])) return no('假设不符 · Premise changed');
    }
    return { ok: true, used };
  } catch (e) { return no(String(e.message ?? e)); }
}

/** Interpret the actual edited formula on the researcher's table. */
export function interpretTable(problem, table, unit) {
  try {
    const { target, premises, sig } = parseProblem(problem);
    if (!deepEqual(sig.constants.mul, ['->', 'G', ['->', 'G', 'G']]) ||
        Object.keys(sig.constants).some(k => !['mul', 'e'].includes(k)) ||
        (sig.constants.e && sig.constants.e !== 'G')) return null;
    if (!Array.isArray(table) || !table.length || table.length > 10) return null;
    const element = x => Number.isSafeInteger(x) && x >= 0 && x < table.length;
    if (sig.constants.e && !element(unit)) return null;
    for (const row of table) {
      if (!Array.isArray(row) || row.length !== table.length) return null;
      for (const value of row) if (!element(value)) return null;
    }
    // The evaluator is exhaustive. Bound nested quantifiers before enumeration.
    const work = f => ['all', 'ex'].includes(f[0]) ? table.length * work(f[2])
      : ['and', 'imp', 'or'].includes(f[0]) ? work(f[1]) + work(f[2]) : 1;
    if (work(target) + premises.reduce((sum, p) => sum + work(p.formula), 0) > 200000) return null;
    const model = { id: 'local-table', carrier: 'G', elements: table.map((_, i) => String(i)),
      ops: { mul: { type: sig.constants.mul, table: table.map(row => row.map(String)) } },
      consts: sig.constants.e ? { e: String(unit) } : {} };
    const run = f => evaluateFormulaWithWitness(f, model);
    const failed = premises.find(p => !run(p.formula).value);
    if (failed) return { applicable: false, failed: failed.id };
    const { value, witnessSummary } = run(target);
    return { applicable: true, value, witness: witnessSummary };
  } catch { return null; }
}

/** Exhaust the propositional abstraction of a task. A truth assignment is
 * not a counterexample to the intended mathematical interpretation. */
export function propositionalTest(problem) {
  try {
    const { target, premises } = parseProblem(problem);
    const names = new Set();
    function atom(t, env) {
      if (t[0] === 'logic' && t[1] === 'true') return true;
      if (t[0] !== 'c') throw new Error('outside propositional fragment');
      if (problem.context.constants.find(c => c.name === t[1])?.type !== 'o') throw new Error('not boolean');
      names.add(t[1]);
      return !!env[t[1]];
    }
    function check(f, env) {
      if (f[0] === 'false') return false;
      if (f[0] === 'eq') return atom(f[1], env) === atom(f[2], env);
      const a = check(f[1], env), b = check(f[2], env);
      switch (f[0]) {
        case 'and': return a && b;
        case 'or': return a || b;
        case 'imp': return !a || b;
        default: throw new Error('outside propositional fragment');
      }
    }
    for (const p of premises) check(p.formula, {});
    check(target, {});
    const keys = [...names].sort();
    if (keys.length > 12) return null;
    let admissible = 0;
    for (let mask = 0; mask < 2 ** keys.length; mask++) {
      const env = Object.fromEntries(keys.map((k, i) => [k, !!(mask & (1 << i))]));
      if (!premises.every(p => check(p.formula, env))) continue;
      admissible++;
      if (!check(target, env)) return { assignment: env, examined: mask + 1, admissible };
    }
    return { assignment: null, examined: 2 ** keys.length, admissible };
  } catch { return null; }
}

/** Equivalent spellings may match after binding-aware normalisation, with
 * the original context and branch version still part of the key. */
export function comparableGoal(problem) {
  try {
    const { target, theory } = parseProblem({ ...problem, hypotheses: [] });
    return digest([theory, formulaKey(target)]);
  } catch { return null; }
}

export function formalVariations(problem) {
  const candidates = [], seen = new Set();
  const original = comparableGoal(problem);
  if (!original) return [];
  const save = (rule, next) => {
    const id = comparableGoal(next);
    const key = digest([id, next.hypotheses ?? []]);
    if (id && !seen.has(key) && (id !== original || rule.startsWith('omit'))) {
      seen.add(key);
      candidates.push({ rule, problem: next });
    }
  };
  const hypotheses = problem.hypotheses ?? [];
  for (const h of hypotheses.slice(0, 6)) {
    save('omit ' + h.id, { ...problem, hypotheses: hypotheses.filter(p => p.id !== h.id) });
  }
  const context = problem.context, source = problem.goal;
  try {
    const canonical = parseAt(source, context, {formula:true, type:'o'});
    const d = sealDeclaration({ref:{id:'local:goal',version:'1',anchor:'query'}, objectHash:digest(context),
      source, canonical, context, kind:'formula',type:'o',assumptions:[],
      originalContext:context, originalSource:source, originalCanonical:canonical});
    const positions = positionsFor(d);
    if (positions[0].kind === 'imp') {
      const get = p => positions.find(o=>o.path === p)?.source;
      save('converse', { ...problem, goal: '(' + get('$.right') + ') -> (' + get('$.left') + ')' });
    }
    const targets = positions.filter(p=>p.canDrop || p.kind==='forall' || p.kind==='exists').slice(0,8);
    for (const pos of targets) {
      const actions = pos.canDrop ? ['drop'] : [];
      if (pos.kind === 'forall' || pos.kind === 'exists') actions.push(pos.kind === 'forall' ? 'exists' : 'forall');
      for (const action of actions) {
        try {
          const variant = editDeclaration(d, positions, [pos], readReplacement(d,pos,{action}), {action});
          save(action + ' ' + pos.path, {...problem, goal:variant.source});
        } catch { /* Discard any candidate that cannot be reconstructed. */ }
      }
    }
  } catch { /* Incomplete or unsupported context. Keep the named premises above. */ }
  return candidates;
}
