/**
 * Serializable search frontier. One budget unit pays for one submitted
 * mathematical test (including generating its bounded neighbourhood).
 * The browser worker and optional local runner use exactly these transitions.
 */
import { analyzeAlgebra, makeTable, generateAlgebraVariants, validateAlgebraInput } from './research-algebra.mjs';
import { analyzeGeometry, validateGeometryInput, geometrySampleKey } from './research-geometry.mjs';
import { finiteInterpretations,interpretationFinding } from './research-model.mjs';
import { proveResearch, interpretTable, propositionalTest, formalVariations, comparableGoal, fingerprint } from './research-logic.mjs';

export const MAX_BUDGET = 1000;
const MAX_FRONTIER = 96;
const tr = locale => (zh, en) => locale === 'en' ? en : zh;
const workKey = (step, seed) => fingerprint([step, seed]);
const work = (seed, label, lane = 'main', parent = null, step = seed.kind === 'formal' ? 'logic' : seed.kind) =>
  ({key:workKey(step, seed), step, lane, parent, seed, label});
const validLimit = n => Number.isSafeInteger(n) && n > 0 && n <= MAX_BUDGET;
const string = s => typeof s === 'string';
const texts = a => Array.isArray(a) && a.every(string);
const validSeed = (s,locale) => {
  if (!s || !['algebra','geometry','formal'].includes(s.kind)) return false;
  if (s.kind==='algebra') validateAlgebraInput(s.algebra,locale);
  if (s.kind==='geometry') validateGeometryInput(s.geometry,locale);
  if (s.modelOrder!==undefined && (s.kind!=='formal'||![1,2,3].includes(s.modelOrder)))return false;
  const p=s.problem, c=p?.context;
  if (p===undefined) return s.kind!=='formal';
  return !!p && string(p.goal) && !!p.goal.trim() && p.goal.length<=8000 &&
    string(c?.signature) && texts(c.bases) && Array.isArray(c.constants) &&
    c.constants.every(x=>string(x?.name)&&string(x.type)) &&
    (p.environment===undefined||string(p.environment)) &&
    (p.hypotheses===undefined || Array.isArray(p.hypotheses) && p.hypotheses.length<=48 &&
      p.hypotheses.every(h=>string(h?.id)&&string(h.formula)&&h.formula.length<=8000));
};
const allowedKinds = new Set(['definition','finite','counterexample','proof','question','conjecture','gap','analogy','observation']);
function validFinding(f,h,history) {
  if(!f || !allowedKinds.has(f.kind) || ![f.title,f.key,f.detail].every(string) ||
    [f.premises,f.witness,f.uses].some(v=>v!==undefined&&!texts(v)))return false;
  const r=f.rule;
  if(r===undefined)return true;
  const vocabulary=properties[h.step];
  if(!r||!vocabulary||!texts(r.premises)||!r.premises.length||r.premises.length>3||
    !string(r.conclusion)||![...r.premises,r.conclusion].every(k=>Object.hasOwn(vocabulary,k))||
    new Set([...r.premises,r.conclusion]).size!==r.premises.length+1) return false;
  const prior=i=>Number.isSafeInteger(i)&&i>=0&&i<=h.index&&history[i]?.step===h.step;
  return Array.isArray(r.basis)&&r.basis.length>0&&r.basis.length<=8&&r.basis.every(prior)&&
    (r.respondsTo===undefined||prior(r.respondsTo));
}

export function startStudy(seed, budget, locale = 'zh') {
  if (!validLimit(budget) || !['zh','en'].includes(locale) || !validSeed(seed,locale)) throw new Error('请核对研究输入和预算 · Invalid input or budget');
  return {schema:'mcs-exploration/1', locale, input:seed, budget, history:[], queue:[
    work(seed, tr(locale)('检验当前输入', 'Check the submitted input')),
  ], deferred:0};
}

export function workRemaining(state) {
  return !!state.queue.length && state.history.length < state.budget;
}

export function addBudget(state, extra) {
  if (!validLimit(extra) || !validLimit(state.budget + extra)) throw new Error('计算预算超限 · Budget limit exceeded');
  return {...state, budget:state.budget + extra};
}

export function prioritize(state, key) {
  // A choice can be changed before a step runs. Keep the underlying order
  // reproducible from the steps alone, independent of abandoned choices.
  if (!state.queue.some(w => w.key === key)) return state;
  return {...state, priority:key};
}

export function reviewState(state) {
  if (state?.schema !== 'mcs-exploration/1' || !validLimit(state.budget) || !validSeed(state.input,state.locale) ||
      !Number.isSafeInteger(state.deferred) || state.deferred<0 ||
      !Array.isArray(state.history) || state.history.length > state.budget || !Array.isArray(state.queue) ||
      state.queue.length > MAX_FRONTIER || !['zh','en'].includes(state.locale)) {
    throw new Error('缺失研究任务或预算记录 · Invalid research checkpoint');
  }
  if (state.priority!==undefined && (!string(state.priority)||!state.queue.some(w=>w?.key===state.priority)))
    throw new Error('优先项与队列不符 · Invalid priority');
  const seen = new Set();
  const both = [...state.history, ...state.queue];
  if (both[0]?.key !== startStudy(state.input, 1, state.locale).queue[0].key) throw new Error('起始输入不符 · Changed starting point');
  both.forEach((w, i) => {
    if (!w || !validSeed(w.seed,state.locale) || !['algebra','geometry','logic'].includes(w.step) ||
        (w.step==='logic' ? !w.seed.problem : w.step!==w.seed.kind) || !['main','side'].includes(w.lane) ||
        w.key !== workKey(w.step, w.seed) || seen.has(w.key) || !string(w.label) ||
        (i === 0 && (w.parent!==null||w.lane!=='main')) ||
        (i > 0 && (!Number.isInteger(w.parent) || w.parent < 0 || w.parent >= Math.min(i,state.history.length))) ||
        (i >= state.history.length && Object.keys(w).some(k=>!['key','lane','step','seed','label','parent'].includes(k))) ||
        (i < state.history.length && (i !== w.index || !Array.isArray(w.findings) ||
          w.findings.some(f=>!validFinding(f,w,state.history)) ||
          (w.proof!==undefined && (w.step!=='logic'||!texts(w.proof?.used))) ||
          (w.error!==undefined && !string(w.error)) ||
          (w.facts!==undefined && (!w.facts||typeof w.facts!=='object'||Array.isArray(w.facts)||
            Object.values(w.facts).some(x=>x!==null&&!['number','boolean','string'].includes(typeof x))))))) {
      throw new Error('任务引用或记录有误 · Invalid task or provenance');
    }
    seen.add(w.key);
  });
}

const finding = (key, kind, title, detail, witness = []) => ({ key, kind, title, detail, witness });
function examineLogic(w, t) {
  const p = w.seed.problem;
  const proof = proveResearch(p);
  const found = proof.status === 'candidate';
  const boolean = propositionalTest(p);
  const findings = [finding('proof-search', found ? 'proof' : 'gap',
    found ? t('已构造推导，等待独立复核','Derivation found, pending replay') : t('给定范围内未证出','Proof search inconclusive'),
    p.goal, [found ? t('推导步骤','Steps') + ' · ' + proof.steps.length : proof.reason,
      ...proof.used.map(id => id + ' · ' + p.hypotheses.find(h=>h.id===id).formula)])];
  if (boolean) {
    findings.push(finding('truth-table', 'finite',
      boolean.assignment ? t('发现形式反赋值','Countervaluation in the abstraction') :
        boolean.admissible ? t('命题抽象通过真值表检查','Boolean truth table checked') : t('前提在布尔解释下不相容','No Boolean valuation meets the premises'),
      t('只把 o 型常元解释为真值。具体数学结构中能否实现该赋值仍待核对。','These are truth values for propositional constants. Realizability in the intended structures is separate.'),
      [t('已检查赋值','Checked') + ' · ' + boolean.examined, ...(boolean.assignment ? [JSON.stringify(boolean.assignment)] : [])]));
  }
  if(w.seed.kind==='formal'&&w.seed.modelOrder){
    const model=finiteInterpretations(p,w.seed.modelOrder);
    findings.push(interpretationFinding(model,t));
    return {proof,findings,model};
  }
  return {proof, findings};
}

function tableFinding(seed, t, r) {
  if (!seed.problem) return [];
  if (!r) return [finding('table-formal', 'gap', t('表与形式式待对应','Formula and table not matched'), seed.problem.goal)];
  if (!r.applicable) return [finding('table-formal', 'gap', t('这个模型不满足前提','Premise fails in this model'), String(r.failed))];
  return [finding('table-formal', r.value ? 'finite' : 'counterexample',
    r.value ? t('当前形式式在表上成立','The formula holds on this table') : t('找到形式式的反例','The table refutes this formula'),
    seed.problem.goal, r.witness?.path ?? [])];
}

function evaluate(w, index, locale) {
  const t = tr(locale);
  const trial = {...w, index};
  if (w.step === 'logic') return {...trial, ...examineLogic(w,t)};
  if (w.step === 'algebra') {
    const r = analyzeAlgebra(w.seed.algebra, locale);
    const { n, k, s, injective, associative, quotientDepth, quotientWellDefined } = r;
    const { problem,algebra }=w.seed;
    const formal=problem && r.admissible ? interpretTable(problem,algebra.table,algebra.unit) : null;
    const admissible=r.admissible && (!problem || formal?.applicable===true);
    const goalHolds=problem ? (admissible ? formal.value : null) : r.goalHolds;
    // A raw nilpotency index is undefined outside semigroups. The predicate
    // "is a nilpotent semigroup" is false on every nonassociative operation.
    const facts = {n,k,s,injective,associative,quotientDepth,quotientWellDefined,admissible,goalHolds,
      ...(problem?{tableAdmissible:r.admissible,formalApplicable:formal?.applicable??null}:{}),
      nilpotent:associative && r.nilpotent===true,
      rightUnit:r.rightUnits.length>0, oneColumn:r.separatingColumns.length>0, twoColumns:s!==null && s<=2,
      multiple:quotientDepth>1, fullDepth:quotientDepth===n-1, binary:k===2};
    const observations=problem && (!admissible || r.goalHolds!==goalHolds)
      ? r.findings.map(f=>f.key==='domain'&&r.admissible&&!admissible
          ? {...f,kind:'gap',detail:t('表的勾选条件通过，形式前提或解释未通过。','The table passes its checkboxes, but the formal premises or interpretation failed.')}
          : f.key===algebra.goal
          ? finding(f.key,'observation',t('独立的表性质','Separate table property')+' · '+f.title,
            t('只报告表本身的性质。提交的公式及其前提见独立形式检验。','Table statistics only. Check the separate formal evaluation for the submitted sequent.'),f.witness)
          : f)
      : r.findings;
    return {...trial, facts, findings:[...(r.admissible?tableFinding(w.seed,t,formal):[]), ...observations]};
  }
  const r = analyzeGeometry(w.seed.geometry, locale);
  const facts = {dimension:r.matrix.length, rank:r.rank, kernel:r.kernel.length, direction:r.directionalDerivative,
    regular:r.nondegenerate, positive:r.positiveDefinite, admissible:r.admissible,
    nonzeroDf:r.df.some(x=>x!=='0'), nonzeroSolution:r.solution!=='none'&&r.df.some(x=>x!=='0'),
    ascent:r.solution!=='none'&&r.ascent===true, exists:r.solution!=='none', unique:r.solution==='unique', descends:r.quotient.dfWellDefined};
  return {...trial, facts, findings:r.findings, variants:r.variants};
}

export function replayTrial(trial, locale = 'zh') {
  const fresh = work(trial.seed, trial.label, trial.lane, trial.parent, trial.step);
  const { variants, ...result } = evaluate(fresh, trial.index, locale);
  return result;
}

export function isRelevantFinding(f, w) {
  if (f.key === 'table-formal' || f.key === 'domain' || f.key.startsWith('test-')) return true;
  if (w.step === 'logic') return true;
  if (w.step === 'geometry') return ['rank','condition','solution','existence','directional-derivative','ascent-counterexample'].includes(f.key);
  const { goal } = w.seed.algebra;
  return f.key === goal || f.key === 'associativity' && w.seed.algebra.requireAssociative ||
    (goal === 'injective' && ['right-units','evaluate','rewrite-g','rewrite-h','unit-not-necessary'].includes(f.key)) ||
    (goal === 'quotient' && ['associative-quotient','quotient-criterion','quotient-chain','quotient-limit'].includes(f.key)) ||
    (['bound','separate','one-column'].includes(goal) && ['coverage','coding-bound','bound','one-column','separate'].includes(f.key));
}

/** Refuting a suggested generalization or a weaker variant is not a
 * counterexample to the submitted problem. Always surface the latter. */
export function criticalTrial(trial, input) {
  const {seed,step,facts}=trial;
  if (facts?.admissible===false || step==='logic')return false;
  if (input && (seed.kind!==input.kind || (input.kind==='algebra' &&
       (seed.algebra.goal!==input.algebra.goal || seed.algebra.requireUnit!==input.algebra.requireUnit ||
        seed.algebra.requireAssociative!==input.algebra.requireAssociative ||
        (seed.problem!==input.problem&&fingerprint([seed.problem])!==fingerprint([input.problem])))) ||
       (input.kind==='geometry' && seed.geometry.condition!==input.geometry.condition))) return false;
  if (step==='algebra') return facts?.goalHolds===false ||
    trial.findings.some(f=>f.kind==='counterexample' && f.key==='table-formal');
  return facts?.exists===false || facts?.unique===false || trial.findings.some(f=>f.kind==='counterexample' && f.key==='ascent-counterexample');
}
export function visibleTrial(trial, mode, input) {
  if (mode === 'all' || trial.index === 0 || trial.error) return true;
  if (criticalTrial(trial,input)) return true;
  if (mode === 'focus') return trial.lane === 'main' && trial.step === 'logic' && !!trial.proof?.bundle;
  return trial.model?.status==='countermodel' || trial.findings.some(f=>!!f.rule || f.kind==='analogy' || f.kind==='counterexample' && isRelevantFinding(f,trial)) ||
    !!trial.proof?.bundle || trial.facts?.quotientDepth>1 || (trial.facts?.kernel>0 && trial.facts?.descends);
}

// Propose implications from properties measured on previously examined
// structures. Test the antecedent as well as the conclusion. A repair is a
// new conjecture with a nonempty support set, never a certified lemma.
const properties = {
  algebra: {
    rightUnit:['存在右单位','has a right identity'], injective:['行互异','distinct rows'],
    oneColumn:['一列可区分','one column suffices'], twoColumns:['s ≤ 2','s ≤ 2'], binary:['k = 2','k = 2'],
    associative:['结合律','associativity'], quotientWellDefined:['乘法可在商集定义','multiplication descends'],
    multiple:['严格取商至少两轮','at least two strict quotients'], nilpotent:['幂零半群','nilpotent semigroup'], fullDepth:['严格取商 n − 1 轮','n − 1 strict quotients'],
  },
  geometry: {
    positive:['正定','positive definite'], regular:['非退化','nondegenerate'], exists:['有解','solvable'],
    nonzeroDf:['df ≠ 0','df ≠ 0'], nonzeroSolution:['有解且每个解非零','solvable with every solution nonzero'],
    unique:['唯一解','unique solution'], ascent:['有解且严格上升','solvable with strict ascent'], descends:['微分在商上良定义','differential descends'],
  },
};
// Workers append immutable trials. Cache the rational normal forms across
// repeated scans of a long exploration without trusting imported fact labels.
const samples=new WeakMap();
function structure(trial) {
  if(!samples.has(trial))samples.set(trial,trial.step==='algebra'
    ? JSON.stringify(trial.seed.algebra.table) : geometrySampleKey(trial.seed.geometry));
  return samples.get(trial);
}
function induce(trial, history, t) {
  const vocabulary = properties[trial.step];
  if (!vocabulary || !trial.facts?.admissible) return [];
  // A change to a research question or a checkbox is not an independent
  // example. A rule always ranges over the stated ambient class.
  const previous = new Map();
  const proposed=new Map(),refuted=new Set();
  for(const h of history) {
    if (h.step!==trial.step||!h.facts?.admissible)continue;
    if(!previous.has(structure(h)))previous.set(structure(h),h);
    for(const f of h.findings)if(f.rule){
      const key=f.rule.premises.join('-')+'-'+f.rule.conclusion;
      if(f.kind==='counterexample')refuted.add(key);
      else proposed.set(key,{premises:f.rule.premises,conclusion:f.rule.conclusion,index:h.index});
    }
  }
  if(previous.has(structure(trial))||!previous.size)return [];
  const sample=[...previous.values(),trial];
  const show = k=>t(...vocabulary[k]);
  const ambient=trial.step==='algebra'?t('在所有非空有限二元运算表中','Over all nonempty finite operation tables'):
    t('在所有有限维实对称双线性型与微分的组合中','Over finite-dimensional real symmetric bilinear forms and differentials');
  const evidence=(group)=>[t('前件成立','Antecedent holds')+' · '+group.map(i=>'#'+(i+1)).join(', ')];
  const refs=(group)=>[...group.slice(0,7),...group.slice(Math.max(7,group.length-1))].map(h=>h.index);
  const report=(kind,assumptions,b,group,index)=>{
    const basis=refs(group);
    const type=kind==='reject'?'counterexample':'conjecture';
    const detail=kind==='reject'?t('此例满足前件且后件失败，推翻该推广。条件推导仍须分别考察。','The antecedent holds but the consequent fails. This refutes the generalization, not every conditional argument.'):
      kind==='repair'?t('增加排除反例且仍保留实例的条件。尚未证明。','This additional condition excludes the counterexample and retains a witness. Proof pending.'):
      t('由不同的有限样本提出。继续寻找满足前件但后件失败的结构。','Distinct finite examples suggest testing the antecedent with a false consequent.');
    const key=assumptions.join('-')+'-'+b;
    return {...finding('test-'+kind+'-'+key,type,assumptions.map(show).join(' ∧ ')+' ⇒ '+show(b),detail,evidence(basis)),
      premises:[ambient],rule:{premises:assumptions,conclusion:b,basis,...(index===undefined?{}:{respondsTo:index})}};
  };
  const keys=Object.keys(vocabulary);
  const pairs=trial.step==='algebra'?[['injective','twoColumns'],['associative','quotientWellDefined'],['nilpotent','fullDepth']]:
    [['regular','ascent'],['positive','ascent'],['exists','unique'],['descends','exists']];
  // Do not spend a discovery slot on a predicate already stipulated
  // in the definition of its premise.
  const included={
    nilpotent:['associative'],ascent:['exists'],unique:['exists'],nonzeroSolution:['exists'],
    multiple:['quotientWellDefined'],fullDepth:['quotientWellDefined'],
  };
  for(const a of keys)for(const b of keys)
    if(a!==b&&!included[a]?.includes(b)&&!pairs.some(p=>p[0]===a&&p[1]===b))pairs.push([a,b]);
  const rules=[...proposed.values(),...pairs.map(([a,b])=>({premises:[a],conclusion:b}))];
  const out=[];
  let candidate;
  for(const {premises:p,conclusion:b,index} of rules) {
    const key=p.join('-')+'-'+b;
    if(refuted.has(key)||p.some(a=>trial.facts[a]!==true)||typeof trial.facts[b]!=='boolean')continue;
    if(index===undefined && (proposed.has(key)||proposed.size>=32))continue;
    if(index!==undefined && trial.facts[b])continue;
    const active=sample.filter(h=>p.every(a=>h.facts[a]===true)&&typeof h.facts[b]==='boolean');
    const bad=active.filter(h=>!h.facts[b]);
    if(bad.length===1&&bad[0]===trial&&active.length>1) {
      const reject=report('reject',p,b,active,index);
      out.push(reject);
      refuted.add(key);
      if(p.length<3 && proposed.size<32){
        const repair=keys.find(k=>!p.includes(k)&&k!==b&&trial.facts[k]===false&&
          active.some(h=>h.facts[k]===true&&h.facts[b])&&!proposed.has([...p,k,b].join('-')));
        if(repair){
          const condition=[...p,repair];
          out.push(report('repair',condition,b,active.filter(h=>h.facts[repair]===true),trial.index));
          proposed.set([...condition,b].join('-'),{premises:condition,conclusion:b,index:trial.index});
        }
      }
      // Check all earlier proposals against this example. One surprise
      // outside the current agenda is enough to open another direction.
      if(index===undefined)break;
    }else if(!bad.length&&active.length>=2&&!candidate)candidate=report('propose',p,b,active);
  }
  if(!out.length&&candidate)out.push(candidate);
  return out;
}

function expand(trial, variants, state, t) {
  const { index, seed, lane, step } = trial;
  const offered = [];
  const propose = (next, label, branch = lane, operation) => {
    const w = work(next, label, branch, index, operation);
    offered.push(w);
  };
  if (step === 'logic') {
    if (seed.kind !== 'formal' && index !== 0) return offered;
    for (const {rule,problem} of formalVariations(seed.problem)) {
      const main = index === 0 && rule.startsWith('omit');
      propose({...seed,kind:'formal',problem}, t('改变前提或量词','Vary premise or quantifier')+' · '+rule, main ? 'main' : 'side');
    }
    return offered;
  }
  if (seed.problem && index===0) {
    propose(seed, t('在当前签名下搜索证明','Search for a derivation in the given signature'), 'main','logic');
  }
  if (step==='geometry') {
    for (const v of variants) {
      propose({kind:'geometry',geometry:v.input},v.title,v.branch==='quotient'?'side':lane);
    }
    const g = seed.geometry;
    const n=g.df.length;
    if(lane==='main' && n<8) {
      // Orthogonal sums preserve the old block, and make it possible to
      // isolate the effects of signature and a new kernel direction.
      const signs=g.condition==='positive'?[1]:g.condition==='nondegenerate'?[1,-1]:[1,-1,0];
      for(const value of signs) {
        const matrix=[...g.matrix.map(row=>[...row,0]),[...Array(n).fill(0),value]];
        for(const rate of [1,0])propose({kind:'geometry',geometry:{matrix,condition:g.condition,df:[...g.df,rate]}},
          t('加一个正交方向','Adjoin an orthogonal direction')+' · B ⊕ ['+value+'], df ⊕ ('+rate+')');
      }
    } else if (lane==='main' && n===8) {
      propose({kind:'geometry',geometry:{matrix:g.matrix.slice(0,-1).map(row=>row.slice(0,-1)),df:g.df.slice(0,-1),condition:g.condition}},
        t('限制到前七个坐标方向','Restrict to the first seven coordinate directions'));
    }
    for (const condition of ['symmetric','nondegenerate','positive']) if (condition!==g.condition) {
      propose({kind:'geometry',geometry:{...g,condition}},
        t('换条件，复查存在性与唯一性','Review solvability and uniqueness')+' · '+condition,'side');
    }
    return offered;
  }

  const a = seed.algebra;
  const {table,unit,goal,requireAssociative,requireUnit} = a;
  const n = table.length;
  const algebra = (patch, label, branch = lane) => {
    // Changes in the background or goal need a fresh formal interpretation.
    const keep = !Object.keys(patch).some(k=>['goal','requireUnit','requireAssociative'].includes(k));
    propose({kind:'algebra',algebra:{...a,...patch},...(keep && seed.problem ? {problem:seed.problem} : {})}, label, branch);
  };
  if (index===0 || state.history.length<5 && n<=5) {
    const candidates = generateAlgebraVariants(a,{limit:10},state.locale);
    for (const v of candidates.slice(0,4)) {
      algebra({table:v.input.table,unit:v.input.unit},t('保留所选条件，检验构造','Preserve premises and test construction')+' · '+v.key);
    }
  }
  if (trial.facts.quotientDepth>0) {
    const q = analyzeAlgebra(a,state.locale);
    const table = q.quotientTables[1];
    const unit = q.quotientSteps[0].classOf[a.unit];
    algebra({table,unit}, t('在相同行的商集上继续','Continue on the quotient by equal rows')+' · '+n+' → '+table.length, goal==='quotient'?lane:'side');
  }
  if (goal==='injective' && !requireUnit) {
    algebra({table:makeTable(n,'reverse')},t('失去右单位后检验行能否互异','Try distinct rows without a right identity'));
    algebra({table:makeTable(n,'zero')},t('用常值运算尝试使两行相同','Try identifying rows by a constant operation'));
  }
  const nextOrder = n===10 ? n-1 : n+1;
  if (!requireUnit && !requireAssociative && goal!=='quotient') {
    for (const m of new Set([nextOrder,3,4,5])) {
      if (unit<m) algebra({table:makeTable(m,'diagonal')},t('改变规模，检验区分列数','Change order to test separation')+' · n = '+m,
        ['bound','separate','one-column'].includes(goal)?lane:'side');
    }
  }
  const tryOther = (patch, zh, en) => algebra(patch,t(zh,en),'side');
  if (goal!=='quotient') {
    if (!trial.facts.injective) tryOther({goal:'quotient'},'合并重复行，核对乘法是否良定义','Identify equal rows and test descent');
    if (trial.facts.injective && !trial.facts.oneColumn && goal!=='bound') {
      tryOther({goal:'bound'},'一列不够，试验两列的上界','One column failed. Test the two-column bound');
    }
    tryOther({requireUnit:false,goal:'quotient',table:makeTable(Math.max(3,n),'truncated')},
      '构造能多次取商的截断乘法','Construct truncated multiplication and iterate the quotient');
  } else if (unit<nextOrder) {
    algebra({table:makeTable(nextOrder,'truncated'),requireUnit:false},
      t('扩大截断乘法，比较严格取商轮数','Compare strict quotient depths for truncated multiplication'),
      requireUnit?'side':lane);
  }
  if(n<10 && lane==='main') {
    // A new zero and a new identity give two extensions of *this* input,
    // not a relabelled catalogue example. Retest all requested conditions.
    const absorbing=[...table.map(r=>[...r,n]),Array(n+1).fill(n)];
    algebra({table:absorbing},t('添一个吸收元','Adjoin a zero')+' · '+n+' → '+(n+1));
    const identity=[...table.map((r,i)=>[...r,i]),Array.from({length:n+1},(_,i)=>i)];
    algebra({table:identity,unit:n},t('外加单位元','Adjoin an identity')+' · e = '+n);
  }
  if(lane==='main' && n<=5 && trial.facts.admissible) {
    // Product with C₂, encoding (x,i) as 2x+i.
    const product=Array.from({length:2*n},(_,x)=>Array.from({length:2*n},(_,y)=>
      2*table[x>>1][y>>1]+((x+y)%2)));
    algebra({table:product,unit:2*unit},t('与二阶循环群作直积','Take the product with C₂')+' · '+n+' × 2');
  }
  if (lane==='main' && requireAssociative && index>0) {
    // Addition in the translated coordinates, deformed by the product term.
    // These are actual families of associative operations with neutral element e.
    // Retest instead of using the construction rule as a proof.
    for(const m of new Set([n,2+index%9])) {
      const e=unit%m;
      const c=(index+trial.facts.k)%m;
      const labels=Array.from({length:m},(_,i)=>(i-e+m)%m);
      const law=labels.map(x=>labels.map(y=>(e+x+y+c*x*y)%m));
      algebra({table:law,unit:e},t('变形模加法','Deform modular addition')+' · e = '+e+', x + y + '+c+'xy (mod '+m+')');
      // Monogenic monoids obtained by identifying powers from a chosen
      // index on. Each retained old exponent i is its canonical label.
      const start=(index+trial.facts.quotientDepth)%m;
      const reduce=x=>x<start?x:start+(x-start)%(m-start);
      const powers=labels.map(x=>labels.map(y=>(e+reduce(x+y))%m));
      algebra({table:powers,unit:e},t('在幂中引入周期','Identify powers periodically')+' · a^'+m+' = a^'+start);
    }
  }
  tryOther({requireUnit:!requireUnit}, requireUnit?'去掉右单位律':'补入右单位律',requireUnit?'Drop the right identity':'Require a right identity');
  tryOther({requireAssociative:!requireAssociative},requireAssociative?'去掉结合律':'补入结合律',requireAssociative?'Drop associativity':'Require associativity');
  tryOther({requireUnit:!requireUnit,requireAssociative:!requireAssociative},'联合改变两个条件','Vary both conditions together');

  // Try individual perturbations, even after the predefined families run out.
  if (n>1 && (!requireAssociative || (trial.facts.associative && index%5===0))) {
    const offset = (index * 7) % (n*n);
    let added = 0;
    for (let i=0; i<n*n && added<3; i++) {
      const address=(offset+i)%(n*n), x=Math.floor(address/n), y=address%n;
      if (requireUnit && y===unit) continue;
      const value = (table[x][y]+1)%n;
      const next=table.map(row=>row.slice());
      next[x][y]=value;
      algebra({table:next},t('单项扰动，重新检查所有前提','Perturb one cell and check all premises')+' · '+x+' ⋆ '+y+' = '+value);
      added++;
    }
  }
  return offered;
}

// A challenge starts from a family known to satisfy the requested premises.
// These construction guards never become evidence. Only the paid trial below
// records any property (including the premises), using the ordinary solver.
function* tableProbes({premises,conclusion}) {
  const prefer={
    nilpotent:'cyclic',multiple:'cyclic',fullDepth:'zero',twoColumns:'diagonal',oneColumn:'diagonal',
    rightUnit:'reverse',associative:'reverse',quotientWellDefined:'obstruction',injective:'zero',binary:'left',
  }[conclusion];
  const family=[...new Set([prefer,'cyclic','zero','reverse','diagonal','left','truncated','right','obstruction'])];
  const order=conclusion==='twoColumns'?[4,5,3,2]:conclusion==='oneColumn'?[3,4,5,2]:[2,3,4,5];
  for(const kind of family)for(const n of order){
    if(!kind || (kind==='obstruction' && n!==3))continue;
    // For n >= 2 a right identity or a permuted first projection separates
    // all rows. The diagonal family needs n-1 columns. Truncation by n
    // merges exactly one pair at each step. The right projection has one
    // row class, and no right identity or two-sided zero.
    const injective=['cyclic','reverse','left','diagonal'].includes(kind);
    const truncated=kind==='truncated';
    const zero=kind==='zero';
    const diagonal=kind==='diagonal';
    const associative=kind!=='reverse'&&kind!=='obstruction'&&(!diagonal||n===2);
    const provides={
      rightUnit:kind==='left'||kind==='cyclic'||diagonal&&n===2,
      injective,oneColumn:injective&&(!diagonal||n===2),twoColumns:injective&&(!diagonal||n<=3),
      binary:diagonal||kind==='obstruction'||truncated&&n===3||n===2&&!(truncated||zero),
      associative,quotientWellDefined:associative||injective,multiple:truncated&&n>=3,
      nilpotent:truncated||zero,fullDepth:truncated||n===2&&(zero||kind==='right'),
    };
    if(!premises.every(p=>provides[p]))continue;
    if(kind==='obstruction')yield [[0,2,0],[0,2,0],[0,0,0]];
    else if(kind==='right')yield Array.from({length:n},()=>Array.from({length:n},(_,j)=>j));
    else yield makeTable(n,kind);
  }
}

function* diagonalProbes({premises,conclusion}) {
  // With df=0 or a coordinate covector the solvability and sign partitions
  // of a diagonal form are known by construction. The actual trial still
  // performs a full exact solve, independent of these filters.
  const order=conclusion==='ascent'?[[-1],[1,-1],[1,0],[1]]:[[1,0],[0],[-1],[1,-1],[1]];
  for(const diagonal of [...order,[0,0],[1,1],[0,1],[-1,0],[1,1,-1],[2,1],[1,0,0],[0,0,1]]) {
    const regular=!diagonal.includes(0);
    const positive=diagonal.every(x=>x>0);
    for(let j=-1;j<diagonal.length;j++){
      const exists=j===-1||diagonal[j]!==0;
      const provides={regular,positive,exists,descends:exists,unique:regular,nonzeroDf:j!==-1,nonzeroSolution:exists&&j!==-1,ascent:j!==-1&&diagonal[j]>0};
      if(!premises.every(p=>provides[p]))continue;
      const matrix=diagonal.map((x,i)=>diagonal.map((_,k)=>i===k?x:0));
      yield {condition:'symmetric',matrix,df:diagonal.map((_,i)=>Number(i===j))};
    }
  }
}

function challenge(trial,history,queue,t) {
  const ideas=trial.findings.filter(f=>f.rule&&f.kind==='conjecture');
  if(!ideas.length)return;
  const domain=trial.step;
  const used=new Set(history.filter(h=>h.step===domain&&h.facts?.admissible).map(structure));
  used.add(structure(trial));
  const waiting=new Set(queue.filter(w=>w.step===domain).map(structure));
  for(const f of ideas) {
    const label=t('尝试推翻','Challenge')+' #'+(trial.index+1)+' · '+f.title;
    if(domain==='algebra') {
      for(const table of tableProbes(f.rule)){
        const key=JSON.stringify(table);
        if(used.has(key)||waiting.has(key))continue;
        const algebra={...trial.seed.algebra,unit:0,table,requireUnit:false,requireAssociative:false};
        return work({kind:'algebra',algebra},label+' · n = '+table.length,'side',trial.index);
      }
    } else if(domain==='geometry') {
      for(const geometry of diagonalProbes(f.rule)){
        const key=geometrySampleKey(geometry);
        if(used.has(key)||waiting.has(key))continue;
        const diagonal=geometry.matrix.map((row,i)=>row[i]);
        return work({kind:'geometry',geometry},label+' · diag('+diagonal+') · df = ('+geometry.df+')','side',trial.index);
      }
    }
  }
}

function takeIndex(state) {
  const {priority,history,queue}=state;
  if (priority) {
    const at=queue.findIndex(w=>w.key===priority);
    if(at!==-1)return at;
  }
  // New evidence can change the next choice. After a decisive test, inspect
  // a side branch earlier. Never let an ongoing main thread starve it.
  const last = history.at(-1);
  const advance = last && (criticalTrial(last,state.input) || last.proof?.bundle);
  const recent=history.slice(-9);
  const main=recent.filter(h=>h.lane==='main').length;
  const streak = advance && 2*main>recent.length+1 || state.budget-history.length===1 ? 1 : last?.facts?.admissible===false ? 3 : 2;
  const side = history.length>=streak && history.slice(-streak).every(w=>w.lane==='main');
  const i = queue.findIndex(w=>w.lane===(side?'side':'main'));
  return Math.max(i,0);
}

export function stepStudy(state) {
  if (!workRemaining(state)) return state;
  const t = tr(state.locale), index=state.history.length;
  const at=takeIndex(state);
  const w=state.queue[at], queue=state.queue.filter((_,i)=>i!==at);
  const seen=new Set([...state.history,...state.queue].map(item=>item.key));
  const {priority,...previous}=state;
  let deferred = state.deferred ?? 0;
  let trial;
  try {
    const { variants, ...record } = evaluate(w,index,state.locale);
    trial=record;
    const induced=induce(trial,state.history,t);
    if (index>0 && trial.step!=='logic') {
      const primary=trial.findings.filter(f=>isRelevantFinding(f,w) || f.kind==='counterexample' && f.key===w.seed.algebra?.goal);
      const keep=new Set((primary.length?primary:trial.findings.slice(0,2)).map(f=>f.key));
      const byKey=new Map(trial.findings.map(f=>[f.key,f]));
      for(const key of keep)for(const ref of byKey.get(key)?.uses??[])keep.add(ref);
      trial.findings=trial.findings.filter(f=>keep.has(f.key));
    }
    trial.findings=[...induced,...trial.findings];
    const probe=challenge(trial,state.history,queue,t);
    if(probe&&!seen.has(probe.key)){
      const side=queue.findIndex(w=>w.lane==='side');
      queue.splice(side<0?queue.length:side+1,0,probe);
      seen.add(probe.key);
    }
    for (const next of expand(trial,variants,state,t)) {
      if (seen.has(next.key)) continue;
      seen.add(next.key);
      if (queue.length>=MAX_FRONTIER) {
        deferred++;
        // A full frontier must not become a permanent monoculture. Keep
        // the tail replaceable for an underrepresented lane, never the head
        // of a user-prioritized queue. An untried proposal costs no step.
        const main=queue.reduce((n,item)=>n+Number(item.lane==='main'),0);
        const canReplace=next.lane==='main'?main<MAX_FRONTIER/2:main===MAX_FRONTIER;
        if(!canReplace)continue;
        const remove=queue.findLastIndex(item=>item.lane!==next.lane);
        if(remove<0)continue;
        queue.splice(remove,1);
      }
      queue.push(next);
    }
  } catch (e) {
    const error=String(e?.message ?? e);
    trial={...w,index,error,findings:[finding('interrupted','gap',t('输入或计算受限','Check interrupted'),error)]};
  }
  return {...previous, history:[...state.history,trial], queue, deferred};
}
