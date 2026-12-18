import { analyzeAlgebra } from '../../../shared/research-algebra.mjs';
import { analyzeGeometry, verifyGeometryCertificate } from '../../../shared/research-geometry.mjs';
import {
  comparableGoal, fingerprint, interpretTable, matchCertificate,
  type Derivation, type KernelReceipt, type Problem,
} from '../../../shared/research-logic.mjs';
import type { Finding, Seed } from '../../../shared/research-run.mjs';
import { assetKey, textPrefix, type ResearchAsset, type ResearchSnapshot } from './assets.ts';
import type { InputPin } from './branch.ts';
import {
  auditLedger, auditVersions, claimKey, claimSources, validReceipt,
  type Argument, type Statement, type Support,
} from './evidence.ts';
import { autoVersion, formatFinding, generalCriterion } from './projection.ts';
import { runQuestion, type Link, type Run } from './study.ts';

type Translation = (zh: string, en: string) => string;
type Index = Map<string, ResearchAsset>;
type Payload = {
  schema?: string;
  claim?: Statement;
  argument?: Argument;
  support?: Support;
  seed?: Seed;
  problem?: Problem;
  proof?: Derivation;
  receipt?: KernelReceipt;
  finding?: Finding;
  networkVersion?: string;
  locale?: 'zh' | 'en';
};
const data = (a?: ResearchAsset) => (a?.data ?? {}) as Payload;
const same = (a: unknown, b: unknown) => fingerprint([a]) === fingerprint([b]);

// Only traverse exact references within one project. A pin may be shared by
// several runs, so excluding the current question must not delete an older use.
function priorAssets(run: Run, snapshot: ResearchSnapshot): Index {
  const assets: Index = new Map();
  const blocked = new Set([runQuestion(run)]);
  const consumers = new Map<string, string[]>();
  const currentPins = new Set<string>();
  for (const a of snapshot.assets) {
    if (!a || typeof a.id !== 'string' || typeof a.version !== 'string' || !Array.isArray(a.refs)) continue;
    const key = assetKey(a);
    const previous = assets.get(key);
    // Imported credentials never survive a handoff. The exact statement of
    // a built-in criterion can be reconstructed independently. It still
    // requires a new review in the receiving notebook.
    const imported = typeof a.source === 'string' && a.source.includes('[mcs:');
    const reconstructed = imported && isCriterion(a);
    if ((previous && !same(previous, a)) || a.version.startsWith('ext-') ||
      (a.source !== undefined && (typeof a.source !== 'string' || imported && !reconstructed))) blocked.add(key);
    if (a.id === 'conditions-' + run.id) {
      blocked.add(key);
      a.refs.forEach(ref => currentPins.add(ref));
    }
    assets.set(key, a);
    const claim = data(a).claim;
    // An imported question is provenance, not a mathematical premise of
    // the independently reconstructible criterion or of its local review.
    const localReview = claim?.source && a.source === claim.source && data(a).schema === 'mcs-claim/1';
    for (const ref of reconstructed ? [] : [...a.refs, claim?.source,
      localReview && claim?.question !== runQuestion(run) ? undefined : claim?.question]) {
      if (!ref) continue;
      if (!consumers.has(ref)) consumers.set(ref, []);
      consumers.get(ref)!.push(key);
    }
  }
  // Set iteration includes newly added dependants and terminates even on cycles.
  for (const key of blocked) {
    assets.delete(key);
    for (const next of consumers.get(key) ?? []) blocked.add(next);
  }
  for (const pin of currentPins) {
    if (!consumers.get(pin)?.some(key => assets.has(key))) assets.delete(pin);
  }
  return assets;
}

function intact({ id, version, ...content }: ResearchAsset) {
  return autoVersion(id, content).version === version;
}

function samePin(asset: ResearchAsset, current: InputPin) {
  if (asset.kind !== 'object' || asset.evidence !== 'REF' || !intact(asset)) return false;
  const prior = asset.data as InputPin | undefined;
  if (!prior?.ref || !prior.revision || !prior.objectHash || !prior.ref.formalHash) return false;
  // Display titles are not part of mathematical identity.
  const identity = (p: InputPin) => [
    p.ref, p.objectHash, p.revision, p.context, p.type, p.kind, p.assumptions, p.positions,
    p.source, p.originalSource,
  ];
  return same(identity(prior), identity(current));
}

function formalScope(problem?: Problem) {
  if (!problem) return;
  const goal = comparableGoal(problem);
  if (!goal) return;
  const premises = new Map<string, Problem>();
  const ids = new Set<string>();
  const hypotheses = problem.hypotheses ?? [];
  if (!Array.isArray(hypotheses) || hypotheses.length > 48) return;
  for (const h of hypotheses) {
    if (!h?.id || ids.has(h.id)) return;
    ids.add(h.id);
    const target = { ...problem, goal: h.formula };
    const key = comparableGoal(target);
    if (!key) return;
    // Matching an earlier proof of a premise must not assume that premise.
    premises.set(key, target);
  }
  function match(source?: Problem) {
    if (!source) return;
    const key = comparableGoal(source);
    if (!key) return;
    if (key === goal) return { kind: 'exact' as const, problem: problem!, key };
    const target = premises.get(key);
    if (target) return { kind: 'premise' as const, key, problem: {
      ...target, hypotheses: hypotheses.filter(h => comparableGoal({ ...target, goal: h.formula }) !== key),
    } };
  }
  return { match, premises };
}
type Scope = ReturnType<typeof formalScope>;

// Rebuild the audited graph, not just the last row's evidence label. In
// particular, removing or downgrading a supporting route invalidates its uses.
function reviewedRoutes(assets: Index, checker?: string) {
  const claims = new Map<string, Statement>();
  const routes = new Map<string, Argument>();
  const ambiguous = new Set<string>();
  const objections = [];
  for (const [key, a] of assets) {
    const d = data(a);
    if (a.kind === 'claim' && d.schema === 'mcs-claim/1' && d.claim && claimKey(d.claim) === key &&
      d.claim.source === a.source && same(claimSources(d.claim), a.refs) &&
      a.title===textPrefix(d.claim.title.replace(/\s+/g,' ').trim(),400) &&
      a.body===[d.claim.text,d.claim.formal?.goal!==d.claim.text&&d.claim.formal?.goal].filter(Boolean).join('\n') &&
      (!d.claim.formal || formalScope(d.claim.formal))) {
      claims.set(key, d.claim);
    }
    if (a.kind !== 'proof' || a.evidence !== 'PROOF' || d.schema !== 'mcs-argument/1') continue;
    const arg = d.argument;
    if (!arg?.id || !Array.isArray(arg.premises) || !arg.premises.every(p =>
      p && typeof p.target === 'string' && typeof p.assume === 'boolean') ||
      arg.id !== a.id || typeof arg.text !== 'string' || !arg.text.trim() || !d.support ||
      a.source !== arg.date || typeof a.body !== 'string' || !a.body.startsWith(arg.text + '\n')) continue;
    if (arg.proof?.bundle) {
      if (!validReceipt(arg.problem, arg.proof, arg.receipt, checker)) continue;
    } else if (typeof arg.human?.at !== 'string' || !arg.human.at.trim()) continue;
    if (routes.has(arg.id)) ambiguous.add(arg.id);
    routes.set(arg.id, arg);
  }
  for (const id of ambiguous) routes.delete(id);
  for (const a of assets.values()) {
    if (a.kind !== 'counterexample' || !a.id.startsWith('challenge-')) continue;
    const model=(a.data as {objection?:{model?:unknown}}|undefined)?.objection?.model;
    // This proof list contains only live reviewed routes. A table that
    // refutes C need not refute H → C when H is false in the table.
    if(model)continue;
    for (const ref of a.refs) {
      const arg = data(assets.get(ref)).argument;
      objections.push({ target: arg?.id ?? ref, text: '', date: '' });
    }
  }
  const ledger = { claims: [...claims.values()], routes: [...routes.values()], objections };
  const audit = auditLedger(ledger, checker);
  const { all } = audit;
  const versions = auditVersions(ledger, audit);
  const accepted = new Set<string>();
  for (const arg of routes.values()) {
    const support = all.get(arg.id);
    if (!support || (support.grade !== 'kernel' && support.grade !== 'manual')) continue;
    const a = assets.get(versions.keys.get(arg.id)!);
    if (a && same(support, data(a).support) && same(versions.refs(arg), a.refs)) accepted.add(arg.id);
  }
  return [...routes.values()].flatMap(arg => {
    const support = all.get(arg.id)!;
    if (!accepted.has(arg.id) || !support.trail.every(id => accepted.has(id))) return [];
    const claim = claims.get(arg.target)!;
    const assumptions = support.assumes.map(key => claims.get(key)!);
    // Implicit hypotheses inside a formal claim are also obligations, even
    // when it is an intermediate result reached via a different argument.
    const used = support.trail.map(id => claims.get(routes.get(id)!.target)!);
    function satisfied(scope: Scope, conclusion?: string) {
      function present(p?: Problem) {
        const key = p && comparableGoal(p);
        return !!key && key !== conclusion && !!scope?.premises.has(key);
      }
      return assumptions.every(c => present(c.formal)) && [...used, ...assumptions].every(c => {
        const p = c.formal;
        return !p || (p.hypotheses ?? []).every(h => present({ ...p, goal: h.formula }));
      });
    }
    return [{ arg, claim, satisfied, support, key:versions.keys.get(arg.id)! }];
  });
}

type Descent = { ok: boolean; description: string };
type Current = { allowed: boolean; refuted?: boolean; descent?: Descent; definitions?: Finding[] };

// Check F on the product equivalence, not on a single row class: two
// different products can have the same output class. Recompute every level.
function algebraDescent(seed: Extract<Seed, {kind: 'algebra'}>, t: Translation): Current {
  const { algebra: a, problem } = seed;
  const r = analyzeAlgebra(a);
  const model = problem && interpretTable(problem, a.table, a.unit);
  const facts = {
    allowed: r.admissible && (a.goal !== 'bound' || r.injective)
      && (!problem?.hypotheses?.length || model?.applicable === true),
    refuted: model?.applicable && model.value === false,
    definitions: r.findings.filter(f => f.kind === 'definition'),
  };
  const relation = t('行相同是等价关系。在 G × G 上逐坐标取等价，检验 F(x,y) = [x ⋆ y]。',
    'Equality of rows is an equivalence. On G × G use componentwise equivalence and test F(x,y) = [x ⋆ y].');
  for (const [i, table] of r.quotientTables.entries()) {
    const { classOf } = r.quotientSteps[i];
    const seen = new Map<string, { x: number; y: number; output: number }>();
    for (let x = 0; x < table.length; x++) for (let y = 0; y < table.length; y++) {
      const key = classOf[x] + ',' + classOf[y];
      const output = classOf[table[x][y]];
      const prior = seen.get(key);
      if (prior && prior.output !== output) {
        const witness = `(${prior.x},${prior.y}) ∼ (${x},${y}), F(${prior.x},${prior.y}) = C_${prior.output} ≠ C_${output} = F(${x},${y})`;
        return { ...facts, descent: { ok: false, description: relation + ' ' +
          t(`第 ${i + 1} 次取商时乘积类依赖代表元。`, `The product class depends on representatives at quotient step ${i + 1}.`) + ' ' + witness } };
      }
      if (!prior) seen.set(key, { x, y, output });
    }
  }
  return { ...facts, descent: { ok: true, description: relation + ' ' +
    t('各类对中所有代表都给出相同的乘积类，故商乘法良定义。逐层阶数为 ', 'All representatives of each class pair give the same output class. Multiplication descends. Orders ') +
    r.quotientOrders.join(' → ') } };
}

function checkCurrent(seed: Seed, t: Translation): Current {
  try {
    if (seed.kind === 'formal') return { allowed: true };
    if (seed.kind === 'algebra') return algebraDescent(seed, t);
    const r = analyzeGeometry(seed.geometry);
    if (!verifyGeometryCertificate(seed.geometry, r)) return { allowed: false };
    const relation = t(
      `K = ker B 是子空间，dim K = ${r.kernel.length}。u − v ∈ K 定义等价关系。B 在两输入换代表元后不变。`,
      `K = ker B is a subspace of dimension ${r.kernel.length}. The relation u − v ∈ K is an equivalence. B is invariant under changes in both representatives.`);
    const bad = r.certificate.kernelEvaluations.findIndex(value => value !== '0');
    const conclusion = bad < 0
      ? t('核基上的 df 值全为零，故 df 也在 V/K 上良定义。', 'The kernel basis is annihilated by df, so df also descends to V/K.')
      : `k = (${r.kernel[bad].join(', ')}), 0 ∼ k, df(k) = ${r.certificate.kernelEvaluations[bad]} ≠ df(0) = 0. ` +
        t('故 df 不能下降到 V/K。', 'Thus df does not descend to V/K.');
    return { allowed: r.admissible, definitions: r.findings.filter(f => f.kind === 'definition'),
      descent: { ok: r.quotient.dfWellDefined, description: relation + ' ' + conclusion } };
  } catch {
    // Invalid finite input or an unsupported calculation grants no evidence.
    return { allowed: false };
  }
}

// Compare the definition in the language of the prior experiment. Its
// numerical witnesses are local examples and are never carried forward.
function definitionMatcher(run: Run, current: Current) {
  const seed = run.state.input;
  const definitions = current.definitions;
  if (seed.kind === 'formal' || !definitions) return;
  const key = seed.kind === 'geometry' ? 'domain' : seed.algebra.goal === 'quotient' ? 'row-equivalence'
    : seed.algebra.goal === 'injective' ? 'rows' : 'coverage';
  const zh = definitions.find(f => f.key === key);
  let en: Finding | undefined;
  return (asset: ResearchAsset, assets: Index) => {
    if (asset.kind !== 'definition' || asset.evidence !== 'DEF' || data(asset).schema !== 'mcs-finding/1') return false;
    const f = data(asset).finding;
    if (f?.key !== key || f.kind !== 'definition' || asset.refs.some(ref => !assets.has(ref))) return false;
    const experiment = assets.get(asset.refs[0]);
    const prior = data(experiment);
    if (experiment?.kind !== 'experiment' || prior.schema !== 'mcs-experiment/1' || prior.seed?.kind !== seed.kind) return false;
    const q = assets.get(experiment.refs[0]);
    const question = data(q);
    if (q?.kind !== 'question' || question.schema !== 'mcs-question/1' || question.networkVersion !== run.networkVersion ||
      !same(prior.seed, question.seed)) return false;
    const pinKey = assets.get(q.refs[0])?.refs[0];
    const pin = pinKey && assets.get(pinKey);
    if (run.pin ? !pin || !samePin(pin, run.pin) : pinKey) return false;
    if (prior.locale === 'en' && !en) {
      const result = seed.kind === 'geometry' ? analyzeGeometry(seed.geometry, 'en') : analyzeAlgebra(seed.algebra, 'en');
      en = result.findings.find(item => item.key === key);
    }
    const expected = prior.locale === 'en' ? en : zh;
    return !!expected && same({ ...f, witness: undefined }, { ...expected, witness: undefined })
      && (!f.witness || Array.isArray(f.witness)) && formatFinding(f) === asset.body;
  };
}

function isCriterion(a: ResearchAsset) {
  if (a.kind !== 'proof' || data(a).schema !== 'mcs-factorization/1') return false;
  // The statement, scope and revision must agree. Its own evidence is always
  // NOT-CLAIMED: review is a separate ledger asset.
  const {source,...payload}=a;
  if (source!==undefined && !/ \[mcs:[a-f0-9]{64}:[a-f0-9]{64}\]$/.test(source))return false;
  return same(payload, generalCriterion('zh', a.refs)) || same(payload, generalCriterion('en', a.refs));
}

function historicalDomain(a: ResearchAsset, assets: Index) {
  const record = data(a);
  if (a.kind !== 'proof' || record.schema !== 'mcs-finding/1' || record.finding?.kind !== 'proof') return;
  const key = record.finding.key;
  if (key !== 'quotient-proof' && key !== 'quotient-criterion') return;
  const domain = key === 'quotient-proof' ? 'geometry' : 'algebra';
  const exp = data(assets.get(a.refs[0]));
  // A theory may retain just this special argument, without its experiment.
  // That suffices only for an analogy.
  if (!exp.schema || (exp.schema === 'mcs-experiment/1' && exp.seed?.kind === domain)) return domain;
}

/** Read only the submitted projection. In particular, never use a draft,
 * display title or natural-language similarity as a mathematical premise. */
export function findReuse(run: Run, snapshots: ResearchSnapshot[], checker?: string): Link[] {
  if (!snapshots.length) return [];
  const t: Translation = (zh, en) => run.state.locale === 'en' ? en : zh;
  const input = run.state.input;
  const current = checkCurrent(input, t);
  const matchesDefinition = definitionMatcher(run, current);
  const scope = formalScope(input.problem);
  const links = new Map<string, Link>();
  const rank = { origin: -1, exact: 0, criterion: 1, premise: 2, analogy: 3, gap: 4 };
  const inapplicable = t('当前输入未通过所选条件的核对，不能据此引用。', 'The current input fails the selected conditions. No inference is licensed.');
  const missing = t('证据或所需前提尚未核对，不能直接引用。', 'Evidence or required hypotheses are missing. Reuse is pending.');
  const conflict = t('当前表满足前提却反驳了目标，相关证明需复核。', 'The current table satisfies the premises and refutes the goal. Review this argument.');
  const obstacle = (kind: Link['kind']) => !current.allowed ? inapplicable : kind === 'exact' && current.refuted ? conflict : undefined;

  for (const snapshot of snapshots) {
    if (snapshot?.schema !== 'mcs-research/1' || !Array.isArray(snapshot.assets)) continue;
    const assets = priorAssets(run, snapshot);
    const add = (target: string, kind: Link['kind'], description: string, support?:string) => {
      const key = JSON.stringify([snapshot.projectId, target]);
      const previous = links.get(key);
      if (!previous || rank[kind] < rank[previous.kind]) {
        links.set(key, { target, study: snapshot.projectId, source: snapshot.title, kind, description, ...(support?{support}:{}) });
      }
    };
    if(run.form?.origin && snapshot.projectId===run.studyRevision?.split('@')[0]){
      const origin=run.form.origin;
      for(const key of [origin.key,...origin.related])if(snapshot.assets.some(a=>assetKey(a)===key))
        add(key,'origin',key===origin.key?
          t('本次从这份输入继续。请对照本轮改动，旧证据不自动沿用。','Source input for this run. Compare changes and recheck prior evidence.'):
          t('同一问题的外部论证。仍需独立复核。','An external argument for the same question awaits independent review.'));
    }
    const reviewed = reviewedRoutes(assets, checker);
    const approved = new Map<string,string>();
    for (const { arg, claim, satisfied, support, key } of reviewed) {
      if (claim.source && arg.human && !arg.proof && !claim.formal && satisfied(scope) &&
          assets.get(claim.source)?.body.trim()===claim.text.trim()) approved.set(claim.source,key);
      const match = scope?.match(claim.formal);
      if (!match) continue;
      // A ledger certificate can use proved lemmas as well as open assumptions.
      // auditLedger checked the local bindings. Only the inherited assumptions
      // have to occur in the new context, checked by satisfied below.
      const sequent = arg.premises.some(p => !p.assume)
        ? { ...match.problem, hypotheses: arg.problem?.hypotheses } : match.problem;
      const failure = obstacle(match.kind);
      if (failure || !satisfied(scope, match.key) ||
        (arg.proof?.bundle && !matchCertificate(sequent, arg.proof.bundle).ok)) {
        add(key, 'gap', failure ?? missing);
        continue;
      }
      const grade = support.grade === 'kernel' ? t('本机机验', 'Local kernel replay') : t('本机人工核对', 'Local human review');
      const conclusion = match.kind === 'exact'
        ? t('目标与签名一致，全部直接和继承条件均匹配。', 'The goal, signature and all direct and inherited conditions match.')
        : t('可支持本次的一项前提，仍需推导目标。', 'Supports one current premise. The goal still needs a proof.');
      add(key, match.kind, grade + ' · ' + conclusion,key);
    }

    for (const [key, a] of assets) {
      const d = data(a);
      if (run.pin && samePin(a, run.pin)) {
        add(key, 'premise', t('同一版本的声明、签名、绑定位置与假设相符。可复用定义，未据此认定命题成立。',
          'The declaration version, signature, bindings and assumptions match. This identifies the definition without certifying a conclusion.'));
      }
      if (matchesDefinition?.(a, assets)) {
        add(key, 'premise', t('同一网络版本中使用了相同定义。只沿用定义，本次数值须另算。',
          'The same definition was used in this network version. Numerical results are specific to each input.'));
      }
      if (scope && a.kind === 'proof' && d.schema === 'mcs-proof/1') {
        const match = scope.match(d.problem);
        if (!match) continue;
        const ok = a.evidence === 'PROOF' && intact(a) && validReceipt(d.problem, d.proof, d.receipt, checker)
          && matchCertificate(match.problem, d.proof?.bundle).ok;
        const failure = obstacle(match.kind);
        if (!ok || failure) add(key, 'gap', failure ?? missing);
        else add(key, match.kind, match.kind === 'exact'
          ? t('本机回执有效。目标、签名、版本及证书实际使用的开放假设均匹配，可在这些假设下复用。',
            'The local receipt, goal, signature, version and all open hypotheses used by the certificate match. Reusable under those hypotheses.')
          : t('本机证书可支持当前一项前提，且未用该前提自身。', 'A local certificate supports a current premise without assuming that premise.'),key);
      }
      if (!current.descent) continue;
      if (isCriterion(a)) {
        const checked = approved.has(key);
        const kind = checked && current.allowed && current.descent.ok ? 'criterion' : 'gap';
        const status = !checked
          ? t('一般取商判据尚无可用的本机人工核对。以下仅为本次复算。', 'The general quotient criterion lacks an applicable local review. Only the current instance was checked.')
          : !current.allowed ? inapplicable
          : t('一般取商判据已经本机人工核对。', 'The general quotient criterion has a local human review.');
        add(key, kind, status + ' ' + current.descent.description,kind==='criterion'?approved.get(key):undefined);
      }
      const domain = historicalDomain(a, assets);
      if ((domain === 'geometry' && input.kind === 'algebra') || (domain === 'algebra' && input.kind === 'geometry')) {
        add(key, 'analogy', t('两个问题都要检验换代表元的影响。原论证只涉及特定结构，不能当作一般取商判据。',
          'Both problems ask about changes of representatives. The argument for a specific structure cannot supply the general quotient criterion.'));
      }
    }
  }
  return [...links.values()].sort((a, b) => rank[a.kind] - rank[b.kind]);
}
