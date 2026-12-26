import { CORE_SECTIONS, WRITING_SECTIONS, WRITING_TYPES, type WritingDepth, type WritingType } from '../../../shared/writing-template.mjs';
import { roles, sections as baseGuidance } from './writing-guidance.ts';

export type Pair = { zh: string; en: string };

export type GuidanceOption = {
  id: string;
  label: Pair;
  prompt: Pair;
};

export type UnsuitableSpec = {
  reason: Pair;
  guardrail: Pair;
};

export type ChapterSpec = {
  id: string;
  group: number;
  solo?: boolean;
  title: Pair;
  summary: Pair;
  core: Pair;
  detail: Pair;
  directives: GuidanceOption[];
  custom?: boolean;
  unsuitable?: UnsuitableSpec;
};

type ChapterOverride = {
  title?: Pair;
  summary?: Pair;
  core?: Pair;
  appendCore?: Pair;
  detail?: Pair;
  directives?: GuidanceOption[];
  custom?: boolean;
};

type TypeBlueprint = {
  available: string[];
  coreDefaults: string[];
  deepDefaults?: string[];
  unsuitable?: Record<string, UnsuitableSpec>;
  overrides?: Record<string, ChapterOverride>;
};

const p = (zh: string, en: string): Pair => ({ zh, en });
const unsuitable = (zhReason: string, enReason: string, zhGuardrail: string, enGuardrail: string): UnsuitableSpec => ({
  reason: p(zhReason, enReason),
  guardrail: p(zhGuardrail, enGuardrail),
});
const opt = (id: string, zhLabel: string, enLabel: string, zhPrompt: string, enPrompt: string): GuidanceOption => ({
  id,
  label: p(zhLabel, enLabel),
  prompt: p(zhPrompt, enPrompt),
});

const baseTitles = Object.fromEntries(WRITING_SECTIONS.map(section => [section.id, section.title])) as Record<string, Pair>;

const baseMeta: Record<string, { summary: Pair; directives: GuidanceOption[]; solo?: boolean }> = {
  overview: {
    summary: p('一句话说明对象、所针对的问题与实际作用，并附检索标签。', 'State what the object is, the problem it addresses, its role, and tags.'),
    directives: [
      opt('problem-hook', '附上手小问题', 'Opening concrete problem', '紧接简介给出一道无需新术语即可尝试的具体问题，写明已知条件与目标。', 'Follow immediately with a concrete problem stating givens and goal without unintroduced terms.'),
      opt('cognitive-shift', '说明解决的核心矛盾', 'State core conceptual role', '用一两句话说明该对象统一了哪些原本分开的现象，或使哪类推理得以形式化。', 'State in one or two sentences what separate phenomena this unifies or what reasoning it formalizes.'),
      opt('scope-boundary', '限定本篇讨论范围', 'State scope and exclusions', '写明本篇限定的范围（如有限维、实数域或局部情形）及暂不展开的内容。', 'Specify the scope assumed here (e.g. finite-dimensional, real, local) and what is deferred.'),
    ],
  },
  background: {
    summary: p('给出无冗余的最小数学环境，交代参数依赖与约定差异。', 'Specify the minimal non-redundant setting, parameter dependencies and conventions.'),
    directives: [
      opt('zero-redundancy-stage', '删去无关背景', 'Keep only used context', '只保留后文实际用到的集合、结构与参数，简述各项在文中的作用。', 'Include only domains, structures and parameters actually used later, noting each item’s role.'),
      opt('dependency-order', '标明参数依赖顺序', 'Parameter dependency order', '写明哪些量先固定、哪些可自由选取，以及后续量对前序量的依赖关系。', 'State which quantities are fixed first, which vary freely, and how later quantities depend on them.'),
      opt('convention-map', '对照不同教材约定', 'Compare textbook conventions', '若常见文献在记号或边界约定上有差异，用同一式子写出换算关系及受影响的结论。', 'Where texts differ in notation or boundary conventions, show the translation on one expression and note affected claims.'),
    ],
  },
  prerequisites: {
    summary: p('只列必不可少的前置知识，注明首次使用位置并简短补足。', 'List only indispensable prerequisites with their first uses and brief reminders.'),
    directives: [
      opt('asset-binding', '逐项绑定使用位置', 'Bind each item to first use', '每条前置注明在文中首次调用的步骤及作用，删去后文不调用的条目。', 'State the exact step where each prerequisite is first used and omit unused items.'),
      opt('layer-split', '区分必备与辅助前置', 'Separate essential from optional', '分开理解问题、读懂定义和跟完证明所需的知识，标出初读可暂跳过的辅助项。', 'Separate prerequisites for the problem, statement and proof, marking optional items safe to skip initially.'),
    ],
  },
  introduction: {
    summary: p('用已有工具推演具体问题至受阻处，将障碍转化为新对象的需求。', 'Push existing tools on a concrete problem until they stall, turning the obstacle into requirements.'),
    directives: [
      opt('cross-domain-motives', '整合跨时代跨学科动机', 'Cross-era & cross-field motives', '结合不同分支、时代或学科中的相关问题，说明它们如何指向同一个数学需求，并标明教学重构。', 'Combine relevant problems across branches, eras or fields to show the shared mathematical requirement, labeling teaching reconstructions.'),
      opt('wall-diagnosis', '指明旧方法的具体障碍', 'Pinpoint where old methods fail', '算到旧方法受阻的具体步骤，说明障碍属于表达能力不足、计算复杂、运算不封闭还是无法区分对象。', 'Compute to the step where old methods fail and state whether the issue is expressiveness, complexity, closure or discrimination.'),
      opt('history-boundary', '区分史实与教学重构', 'Separate history from reconstruction', '将有出处的历史事实与为帮助理解设计的现代重构分开标注，不编造人物或年代。', 'Keep sourced historical facts separate from modern pedagogical reconstructions without inventing attributions or dates.'),
    ],
  },
  construction: {
    summary: p('从初步方案出发检验问题，展示各条限制条件如何逐步确立为规范形式。', 'Test an initial candidate and show how each condition is refined into the standard form.'),
    directives: [
      opt('counterexample-forge', '展示反例如何促成修正', 'Show counterexample-driven fixes', '用具体反例指出初步方案的缺陷，并排写出修改前后的式子，说明新条件如何排除反例并保留有效情形。', 'Use concrete counterexamples to expose flaws in early candidates, showing before/after expressions for each added clause.'),
      opt('competing-designs', '比较竞争定义与取舍', 'Compare competing formulations', '若存在更强或更弱的替代方案，在同一例子上比较各自保留的性质与增加的代价。', 'Compare stronger or weaker alternative designs on the same example, stating preserved properties and added costs.'),
      opt('inevitability-check', '总结形式的必要性', 'Summarize why the form is needed', '结合给定前提与目标需求，说明现行规范形式为何是自然且紧凑的选择。', 'Explain why the standard form is a natural, compact way to meet the stated requirements given available tools.'),
    ],
  },
  intuition: {
    summary: p('给出对应形式符号的具体表征，完成预测与验算并指明失效边界。', 'Provide a concrete model mapped to formal symbols, verify a prediction, and state failure limits.'),
    directives: [
      opt('predict-verify', '改变参数先预测再计算', 'Predict then verify by calculation', '在主例中改变一个量，先按直观表征预测变化，再通过严格计算核对。', 'Vary one quantity in the running example, predict the outcome from the model, then verify by calculation.'),
      opt('failure-signal', '指出直观失效的边界例', 'Identify failure boundary & cue', '举一个外观相似但直观判断出错的例子，写明被忽略的隐含条件及回归严格定义的判据。', 'Give a close case where the intuitive model fails, state the omitted assumption, and note when to check the definition.'),
      opt('complementary-views', '对照两种互补视角', 'Compare two complementary views', '在同一对象上比较几何、代数或计算等不同视角各自便于观察的性质。', 'Compare what two perspectives (e.g., geometric and algebraic) reveal on the same object.'),
    ],
  },
  form: {
    solo: true,
    summary: p('先自然语言后规范形式，按量词顺序解读并核查条件作用。', 'Give plain meaning before formal statement, read quantifiers in order and examine conditions.'),
    directives: [
      opt('quantifier-readback', '量词顺序解读与换序对比', 'Quantifier order & swap check', '按量词嵌套顺序逐层解释公式，并说明交换关键量词顺序会如何改变数学含义。', 'Read the formula in quantifier order and show how swapping key quantifiers changes the meaning.'),
      opt('condition-probe', '逐条调查条件删减后果', 'Examine condition removal', '逐条考察删去条件后的结果，如实记录反例、冗余、条件相依、表达式无意义或待查。', 'Examine removing each condition, recording counterexample, redundancy, dependence, ill-formedness or open status.'),
      opt('equivalent-forms', '对比常见等价表述', 'Compare equivalent formulations', '列出常用等价形式，写明共同前提、双向推导依据，以及各自适用于判别、计算还是证明。', 'List key equivalent forms with shared premises, two-way justification, and suitability for testing, calculation or proof.'),
    ],
  },
  argument: {
    solo: true,
    summary: p('先说明核心思路与关键构造依据，再给出标明假设调用的正向推理。', 'State the core idea and basis for auxiliary choices, then give a forward proof marking hypothesis uses.'),
    directives: [
      opt('discovery-first', '先呈现倒推与正推思路', 'Show backward/forward discovery', '先从目标倒推、从假设正推说明思路来源及辅助对象的约束条件，再写正向证明。', 'Show how backward and forward reasoning determine auxiliary choices before writing the forward proof.'),
      opt('hypothesis-map', '标明每条假设调用处', 'Mark where each hypothesis enters', '在关键步骤注明使用了哪条假设，并核对所引用定理的前提是否全部满足。', 'Mark where each assumption is used and check every premise of cited theorems.'),
      opt('unpack-obvious', '补足关键省略步骤', 'Fill in omitted transitions', '在容易跳步的推理处写出中间变形、估计式或辅助小引理。', 'Supply the intermediate algebra, estimate or lemma at delicate steps often labeled “obvious”.'),
      opt('second-route', '比较机制不同的证法', 'Compare a distinct proof route', '仅在存在思路本质不同的另一证法时，比较两者的前置依赖、计算量与可推广范围。', 'Only when a genuinely different proof mechanism exists, compare prerequisites, length and generalizability.'),
    ],
  },
  applications: {
    summary: p('通过具体问题对比旧方法与新工具，完整核对前提与结论对应。', 'Demonstrate the tool on a concrete problem, contrasting older methods and checking all premises.'),
    directives: [
      opt('old-vs-new', '对比旧方法与新工具', 'Contrast older method with new tool', '先指出旧方法受阻或繁琐的步骤，再展示本工具如何简化该步并核验结果。', 'Point out the step where older methods stall or grow lengthy, then resolve it with this tool and check the answer.'),
      opt('condition-translation', '逐项核对原题与前提对应', 'Match problem data to premises', '把题目条件逐条对应到定理或工具的前提，说明漏掉某条检查会导致什么错误。', 'Map problem data item by item to formal premises and note what fails if a premise goes unchecked.'),
      opt('indirect-chain', '说明在后续结论中的作用', 'Note downstream theoretical uses', '写明本结果提供什么中间结论供后续定理调用；跨学科应用须注明模型假设。', 'Identify what intermediate claim this provides for later theorems, stating modeling assumptions in applied contexts.'),
    ],
  },
  connections: {
    summary: p('同例区分易混概念，结合更基础重述与更一般理论定位其关系。', 'Distinguish nearby concepts on one example, linking lower-level restatements and broader theories.'),
    directives: [
      opt('near-neighbour', '同例对比易混淆概念', 'Contrast nearby concepts on one case', '用同一具体例子比较相邻概念，写明等价、单向蕴含、特例或类比关系及分界例。', 'Compare neighbouring concepts on one concrete example, establishing exact implications and separating cases.'),
      opt('down-and-up', '基础语言重述与一般理论特例', 'Basic restatement & broader special case', '给出更基础语言下的展开表述，并在适用时写明代入什么结构可由一般理论还原本例。', 'Unpack into simpler terms and, where applicable, specify how a broader theory specializes to this case.'),
      opt('generalize-step', '逐条放宽条件观察结论变化', 'Relax one condition at a time', '每次放宽一条假设并说明结论如何相应调整，对不成立的逆向推广给出反例。', 'Relax one assumption at a time, tracking how the conclusion adjusts and giving counterexamples where converses fail.'),
    ],
  },
  mistakes: {
    summary: p('指出常见误解的合理诱因、首处逻辑错误与简短检验方法。', 'Explain why a common misconception looks plausible, locate the first error, and give a quick test.'),
    directives: [
      opt('tempting-trap', '分析误解诱因与首个错误步', 'Identify plausible basis & first error', '说明哪条正确性质容易诱发该误解，指出推理失效的第一步并给出最小修正。', 'State the true fact tempting the error, locate the first invalid step, and give the minimal correction.'),
      opt('instant-check', '附简短特例检验', 'Provide a quick special-case check', '给出一个低维特例、特定参数代入或极端情形，用于快速检验该错误与修正结果。', 'Supply a small special case, parameter substitution or limit check that exposes the error and verifies the fix.'),
    ],
  },
  summary: {
    summary: p('提炼可检索的核心思路名称，回看原问题并整理可复用的方法要素。', 'Name the core idea concisely, revisit the opening problem, and list reusable method elements.'),
    directives: [
      opt('named-idea', '概括并命名核心转化思路', 'Name and state the core idea', '给核心思路起一个简明名称，用一两句话说明它把什么问题转化为什么可处理任务。', 'Give the main idea a concise name and state in one or two sentences what problem it turns into what tractable task.'),
      opt('reusable-move', '整理方法的触发条件与步骤', 'Summarize trigger, steps & conditions', '按“触发特征、操作步骤、适用条件、文中位置”整理可复用方法，并回应对开头问题的解答。', 'List reusable moves by trigger, steps, validity conditions and location in the note, tying back to the opening problem.'),
    ],
  },
  review: {
    summary: p('留下针对关键条件或推理步骤的复习与变式问题，附自检标准。', 'Leave review and variation questions on key conditions or proof steps with self-check criteria.'),
    directives: [
      opt('close-book', '设计合卷重构问题', 'Closed-book reconstruction task', '提出 1–2 个不看笔记重构定义条件或关键步骤的问题，给出核对要点而不直接写出全文答案。', 'Pose 1–2 tasks to reconstruct defining clauses or key proof steps from memory, giving check criteria rather than full answers.'),
      opt('boundary-probe', '设计单条件改动追问', 'Single-condition variation question', '提出“改动一个量词、维数或边界条件后结论如何变化”的问题供读者自行检验。', 'Ask how the result changes if one quantifier, dimension or boundary condition is altered.'),
    ],
  },
  evidence: {
    summary: p('梳理关键断言的支撑依据、核对方式与尚未验证的范围。', 'Record the basis, verification entry and unverified scope for load-bearing claims.'),
    directives: [
      opt('load-bearing', '列出关键断言及其依据', 'List key claims and their basis', '只列影响结论成立的核心断言，逐条注明依据是定义、文中证明、外部文献还是有限验算。', 'List load-bearing claims and state whether each rests on definition, proof in note, citation or finite check.'),
      opt('open-gaps', '标明未验证部分与适用边界', 'State unverified parts & boundaries', '明确列出未加证明的推广、有限验算范围、待核实史实与示意例，不把有限验算当作一般证明。', 'Separate unproved extensions, finite checks, unverified history and illustrations from general proofs.'),
    ],
  },
  references: {
    summary: p('只列实际使用且可定位的来源，注明核对程度，不编造书目。', 'List only locatable sources actually used and state the extent of verification.'),
    directives: [
      opt('claim-mapping', '标明每条来源支撑的结论', 'Match sources to supported claims', '写清每条文献具体支撑文中的哪个定义、定理或史实，缺少版次或页码时如实注明。', 'Specify which definition, theorem or historical point each source supports, noting any missing details.'),
      opt('reading-extent', '注明原文核对、转引或摘录', 'Note direct check vs secondary citation', '区分亲自核对原文、转引与摘录；仅使用输入材料时按材料定位，不凑外部书目。', 'Distinguish directly checked originals, secondary citations and excerpts; do not pad with unused textbooks.'),
    ],
  },
};

export const BASE_CHAPTERS: Record<string, ChapterSpec> = Object.fromEntries(
  WRITING_SECTIONS.map(section => {
    const guide = baseGuidance[section.id];
    const meta = baseMeta[section.id];
    return [section.id, {
      id: section.id,
      group: guide.group,
      solo: meta.solo,
      title: baseTitles[section.id],
      summary: meta.summary,
      core: guide.core,
      detail: guide.detail,
      directives: meta.directives,
    }];
  }),
);

function special(
  id: string,
  group: number,
  title: Pair,
  summary: Pair,
  core: Pair,
  detail: Pair,
  directives: GuidanceOption[],
  solo = false,
): [string, ChapterSpec] {
  return [id, { id, group, solo, title, summary, core, detail, directives, custom: true }];
}

export const SPECIAL_CHAPTERS: Record<string, ChapterSpec> = Object.fromEntries([
  special(
    'examples',
    4,
    p('典型例与非例', 'Examples and non-examples'),
    p('用可手算的典型例与仅违反单条条件的非例标出定义边界。', 'Clarify the definition boundary with computable examples and single-condition non-examples.'),
    p('给出 1–2 个便于手算且能体现核心特征的典型例，再针对关键条件配 1–2 个满足其余条件、仅违反该条条件的非例，逐条核对各条件的满足情况。', 'Give 1–2 hand-computable examples showing the core structure, paired with 1–2 non-examples satisfying all conditions except one, checking each condition explicitly.'),
    p('补充一个外观不典型但满足全部定义条件的合法例子，区分由定义保证的性质与主例偶然具有的特殊性质。', 'Add a less obvious valid example that meets every condition, separating properties guaranteed by the definition from accidental features of the main example.'),
    [
      opt('running-example', '选用贯穿全文的简短主例', 'Use one compact running example', '选一个规模较小、可在后文性质与应用部分重复使用的具体例子。', 'Pick one small concrete example that later properties and applications can reuse.'),
      opt('per-condition-nonexample', '按关键条件配对非例', 'Single-condition non-examples', '围绕核心的 2–3 条条件，分别给出其余条件均成立、仅缺该条的非例。', 'For 2–3 core conditions, supply non-examples violating only that single clause while satisfying the rest.'),
      opt('surprising-valid', '补充不典型的合法例子', 'Include a non-obvious valid case', '给出一个直观上易被误判排除、但经逐条检验满足定义的例子。', 'Include a valid example that might look excluded at first glance and verify each condition.'),
    ],
  ),
  special(
    'properties',
    4,
    p('基本性质', 'Basic properties'),
    p('推导由定义直接得出的核心性质，注明所依赖的定义条款与结构保持性。', 'Derive immediate core properties, noting which defining clauses they use and checking preservation.'),
    p('列出 2–4 条最基本、后续最常调用的性质。说明每条性质依赖定义中的哪项条件，区分无条件直接成立的性质与需附加额外假设才成立的性质，并给出简短推导。', 'State 2–4 fundamental properties used most often downstream. Specify which defining clauses each relies on, separate unconditional consequences from those needing extra assumptions, and give brief derivations.'),
    p('检验该概念在子结构、直积、商结构及常见态射/映射下是否保持；保持时说明理由，不保持时给出最小反例及恢复保持所需的附加条件。', 'Check whether the concept is preserved under substructures, products, quotients and standard maps; give brief reasons where preserved and minimal counterexamples plus repair conditions where it fails.'),
    [
      opt('direct-consequences', '注明每条性质依赖的定义条件', 'Tie properties to defining clauses', '推导直接命题时标明每一步调用了定义中的哪一条款。', 'Mark which defining clauses are invoked in each step when deriving immediate consequences.'),
      opt('preservation', '子结构与映射保持性', 'Preservation under operations & maps', '逐项检查子对象、直积、商结构、交并及标准映射下的保持性，不保持处给最小反例。', 'Check preservation under subobjects, products, quotients, intersections/unions and standard maps, giving minimal counterexamples on failure.'),
      opt('quick-criteria', '提炼便于检验的判别条件', 'Extract practical recognition tests', '从基本性质中归纳 1–2 条验证陌生对象时更省力的充要或充分条件。', 'Extract 1–2 sufficient or equivalent criteria that simplify checking unfamiliar objects.'),
      opt('degenerate-cases', '退化与边界情形检验', 'Degenerate & boundary cases', '检查空集、零元、平凡对象、一维或边界参数下上述性质是否仍然成立。', 'Verify whether these properties still hold in empty, zero, trivial, 1D or boundary parameter cases.'),
    ],
  ),
  special(
    'well_defined',
    4,
    p('存在性与良定义', 'Existence and well-definedness'),
    p('核对构造型、商结构或隐式定义的存在性、取值范围、代表元无关性与唯一性。', 'Verify existence, target domain, independence of representatives and uniqueness for constructive or implicit definitions.'),
    p('若定义依赖辅助选择、商代表元、局部坐标、极限或泛性质，逐项核查：对象存在、结果落在目标集合内、结果不随代表元或辅助选择改变；若声称唯一，写明是相等、唯一同构还是同构。非构造型定义简述不涉及即可。', 'Where the definition uses choices, quotient representatives, coordinates, limits or universal properties, verify existence, target domain and independence of choices; specify uniqueness as equality, unique isomorphism or isomorphism. If non-constructive, note briefly that this check is not needed.'),
    p('取同一等价类的两个代表元（或两套坐标）具体验算结果一致，指出保证良定义的相容条件；声称典范（canonical）时说明它不依赖哪些选择。', 'Compute explicitly with two representatives (or coordinate systems) to show agreement, naming the compatibility condition used; justify any claim of canonicity.'),
    [
      opt('rep-independence', '双代表元代入验算', 'Two-representative verification', '取同一等价类的两个代表元代入定义式，逐步核对输出结果相同。', 'Evaluate on two representatives of the same class step by step to confirm identical output.'),
      opt('uniqueness-level', '区分唯一性的等价关系层次', 'Specify exact uniqueness relation', '写明唯一性是指集合相等、唯一同构还是非唯一同构，并给出比较映射。', 'Distinguish strict equality, unique isomorphism and non-canonical isomorphism, writing out the comparison map.'),
    ],
  ),
  special(
    'condition_boundary',
    5,
    p('条件必要性与边界', 'Necessity of hypotheses and boundaries'),
    p('逐一考察删去或放宽关键假设的后果，并检验逆命题与常见加强结论。', 'Examine removing or weakening key hypotheses, and test converses and common strengthenings.'),
    p('固定其余假设与结论，选取 1–3 条核心假设分别考察删去或放宽后的情形：先确认新语句仍有意义，再给出满足其余全部假设的反例及原证明受阻位置，或如实记录条件冗余、相互依赖及待查状态。', 'Fix other hypotheses and the conclusion, testing 1–3 key assumptions when weakened or dropped: check meaningfulness first, then supply a counterexample satisfying all retained premises and note where the proof breaks, or record redundancy, dependence or open status.'),
    p('写出易被误认为成立的逆命题或加强结论，分别给出反例或使其成立所需的附加条件。', 'State tempting converses or strengthened claims explicitly, providing counterexamples where false or the extra premises needed where true.'),
    [
      opt('near-counterexample', '构造仅缺单条假设的反例', 'Single-premise counterexamples', '针对关键假设构造其余前提均成立的反例，并指出原证明在哪一步无法继续。', 'Construct counterexamples satisfying all other premises and identify the step in the proof that fails.'),
      opt('converse-check', '核查逆命题与加强结论', 'Check converse & strengthenings', '显式写出逆命题与常见加强版，逐一判断真假并给出依据或反例。', 'Write out the converse and common strengthenings, determining truth or falsehood with proofs or counterexamples.'),
      opt('edge-regimes', '核查端点、维数与特征边界', 'Check endpoint, dimension & char bounds', '检查开闭区间端点、有限维与无限维、特征 2 或不可数等常见边界情形。', 'Test common boundary cases such as endpoints, finite vs infinite dimension, characteristic 2 or uncountability.'),
    ],
  ),
  special(
    'corollaries',
    5,
    p('直接推论与特例', 'Immediate corollaries and special cases'),
    p('列出由定理经参数特化或简单组合直接得出的常用推论及适用条件。', 'Present immediate consequences obtained by parameter specialization or simple combination.'),
    p('列出 1–3 条通过固定参数、限制范围或结合基本事实即可由本定理直接得出的推论或特例，写明代入方式与前提核对，不展开冗长证明。', 'List 1–3 corollaries or special cases obtained directly by fixing parameters, restricting domains or combining with basic facts, showing the substitution and premise match concisely.'),
    p('说明每条推论相比直接套用原定理简化了哪一步核查，并指出哪条推论在后续理论中常作为引理调用。', 'State what check each corollary simplifies compared to applying the full theorem, and note which serves as a standard lemma later.'),
    [
      opt('everyday-tests', '侧重常用判别法与特例', 'Focus on standard tests & special cases', '优先选取计算和后续证明中最常直接引用的判别准则与特殊情形。', 'Prioritize decision criteria and special cases invoked most frequently in exercises and later proofs.'),
      opt('downstream-bridge', '指明与后续定理的衔接', 'Note links to later theorems', '说明这些推论如何作为中间步骤用于后续重要命题的证明。', 'Explain how these corollaries enter as intermediate steps in subsequent major results.'),
    ],
  ),
  special(
    'models',
    4,
    p('满足与违背的模型', 'Models and non-models'),
    p('用满足背景公理的正反模型展示本公理纳入与排除的具体结构。', 'Exhibit structures satisfying background axioms that respectively satisfy or violate this axiom.'),
    p('给出 1–2 个满足该公理的典型模型，以及 1–2 个满足背景公理但违背该公理的反模型，逐条核对相关公理在模型中的真假，说明该公理排除了哪类结构。', 'Give 1–2 models satisfying the axiom and 1–2 structures satisfying all background axioms while violating this one, checking each axiom to show what structures are excluded.'),
    p('再举两个彼此非同构但都满足整组公理的模型，说明该公理体系未唯一固定哪些性质。', 'Give two non-isomorphic models satisfying the axiom system to show which properties remain unfixed.'),
    [
      opt('finite-model', '优先选用可手算的小规模模型', 'Prefer small hand-checkable models', '优先给出元素个数较少、可直接核对运算或关系表的有限模型与反模型。', 'Prefer small finite models and countermodels whose operations or relations can be checked directly.'),
      opt('non-isomorphic', '对比非同构的满足模型', 'Compare non-isomorphic models', '对比两个结构不同的满足模型，指出哪些命题不能仅凭当前公理组判定。', 'Contrast two structurally distinct models to illustrate properties left undetermined by the axioms.'),
    ],
  ),
  special(
    'independence',
    5,
    p('相容性与独立性', 'Consistency and independence'),
    p('分开模型满足、理论可证与约定采用，写明独立性或相对相容性的元理论前提。', 'Separate satisfaction, provability and adoption, stating metatheoretic assumptions for independence or consistency.'),
    p('讨论本公理在背景理论中的独立性、相对相容性或冗余性时，分别写明依据与所依赖的元理论假设；区分模型中为真、系统内可证与作为约定采用，未知之处如实说明。', 'When discussing independence, relative consistency or redundancy, state the evidence and metatheoretic assumptions separately; distinguish truth in a model, provability and adoption, keeping unknowns explicit.'),
    p('若独立性已有定论，指明提供见证的标准模型；若在更强公理组下可推出，标明实际用到的上游公理。', 'Where independence is established, identify the witnessing models; where derivable in a stronger system, name the axioms used.'),
    [
      opt('redundancy-check', '说明独立或冗余情况', 'Clarify independence vs redundancy', '写明在选定背景公理组下本条公理是独立、部分冗余还是可由其余公理推出。', 'State whether this axiom is independent, partially redundant or derivable from the other chosen axioms.'),
      opt('meta-assumptions', '写明相对相容性的前提理论', 'State base theory for consistency', '明确相对相容性结论所依赖的背景理论，不将相对相容表述为绝对相容。', 'Specify which base theory any relative consistency statement assumes.'),
    ],
  ),
  special(
    'criteria',
    4,
    p('判定方法与等价判据', 'Criteria and equivalent tests'),
    p('列出检验该性质的常用判据，明确标注充分、必要或充要方向与适用前提。', 'List practical tests for the property, clearly marking sufficient, necessary or equivalent directions.'),
    p('列出 2–3 条检验对象是否具有该性质的判据，每条标明是充分条件、必要条件还是充要条件，并写清共同前提与核验步骤。', 'List 2–3 criteria for testing the property, explicitly labeling each as sufficient, necessary or equivalent along with shared premises and verification steps.'),
    p('按检验成本安排实用核查顺序：先用计算简单的必要条件排除不满足情形，再用充分或充要条件完成确认。', 'Give a practical checking order: start with low-cost necessary conditions to rule out failures, then apply a sufficient or equivalent test.'),
    [
      opt('direction-table', '标明逻辑方向与共同前提', 'State direction & shared premises', '写清每条判据的前提、推导方向（充分 / 必要 / 充要）及适用的对象范围。', 'Specify shared premises, exact logical direction and applicable scope for each test.'),
      opt('check-order', '给出按成本排序的核查顺序', 'Order tests by checking effort', '按计算复杂度从简到繁排列实际判断对象时的检验顺序。', 'Arrange tests from simplest rejection checks to full confirmation criteria.'),
    ],
  ),
  special(
    'preservation',
    4,
    p('变换下的保持性', 'Preservation under transformations'),
    p('逐项检验常见构造与映射是否保持该性质，区分保持性证明与失效反例。', 'Check which constructions and maps preserve the property, giving proofs or valid counterexamples.'),
    p('考察常见构造与映射（如子结构、直积、商、交并、同态或连续映射的像与原像、极限）是否保持本性质：保持时简述理由；不保持时给出变换前满足、变换后不满足的具体反例。', 'Examine standard constructions and maps (substructures, products, quotients, intersections/unions, images/preimages, limits) for preservation: justify where preserved, and give an instance qualifying before and failing after where broken.'),
    p('在不保持的情形下，说明附加什么条件（如满射、闭映射、有限交等）即可恢复保持性；不以“不变量”名称代替保持性证明。', 'Where preservation fails, state what extra hypothesis (e.g., surjectivity, closed map, finite intersection) restores it; do not treat the name “invariant” as proof.'),
    [
      opt('algebraic-ops', '核查结构构造下的封闭性', 'Check closure under constructions', '检验交、并、子对象、直积、商或复合运算下该性质是否保持，不保持处给反例。', 'Test preservation under intersections, unions, subobjects, products, quotients or composition with counterexamples on failure.'),
      opt('map-invariance', '核查像、原像与同构不变性', 'Check images, preimages & isomorphism', '对比结构保持映射下的像与原像表现，并说明同构不变性的依据。', 'Compare forward images and preimages under morphisms and justify isomorphism invariance.'),
    ],
  ),
  special(
    'upstream',
    2,
    p('上游结果与条件匹配', 'Parent result and hypothesis matching'),
    p('列出所依赖的上游定理，逐条核对参数代入、范围限制与前提匹配。', 'State the parent theorem and match every substituted parameter, restriction and premise.'),
    p('准确写出上游命题及其前提，指明本推论对上游命题施加的具体操作（固定参数、缩小论域、取特例或结合另一结论）以及由此简化了什么条件或结论。', 'State the exact parent claim and its premises, specify the specialization, restriction or combination applied, and note how the statement simplifies.'),
    p('比较直接套用上游定理与调用本推论在核对步骤上的差别，说明何时更适合直接使用本推论。', 'Compare checking the parent theorem directly versus invoking this corollary, noting what repeated verification it saves.'),
    [
      opt('premise-map', '逐条对应上下游假设', 'Map parent premises item by item', '将上游定理的每条假设逐一对应到本推论的条件或默认背景，确保无遗漏。', 'Map every premise of the parent theorem onto the conditions or context of this corollary.'),
      opt('delta-conditions', '仅分析新增或收紧的条件', 'Analyze only incremental conditions', '重点说明相比上游新增或特化的条件，不重复上游已完成的证明。', 'Focus on newly added or tightened conditions without repeating the parent proof.'),
    ],
  ),
  special(
    'hints',
    4,
    p('审题线索与渐进提示', 'Problem cues and progressive hints'),
    p('提取题面结构特征，提供分步渐进提示而不直接给出完整解答。', 'Identify structural cues in the problem and give graded hints short of the full solution.'),
    p('指出题面中提示解法方向的关键特征（如对称性、单调或守恒关系、边界条件、特殊参数），再给出 2–3 条由浅入深的提示，供读者独立尝试第一步。', 'Point out key structural cues in the statement (symmetry, monotonicity/invariants, boundary terms, special parameters), then give 2–3 graded hints so the reader can try the first step.'),
    p('若有常见但走不通的初步思路，指出它在哪一步受阻及为何需改换路线。', 'If an obvious initial approach stalls, note the exact step where it fails and why another route is needed.'),
    [
      opt('special-case-probe', '先检验低维或特殊参数情形', 'Test small or special parameters first', '先代入简单参数、低维或极端特例观察规律或猜测中间结论。', 'Evaluate small parameters, low dimensions or extreme cases first to spot patterns or intermediate claims.'),
      opt('graded-hints', '按三层递进组织提示', 'Organize three progressive hints', '按“切入角度 → 关键变形 → 收尾衔接”三步给出提示，便于读者按需查看。', 'Structure hints in three stages—entry angle, key transformation, closing link—for selective reading.'),
    ],
  ),
  special(
    'verification',
    5,
    p('答案核验与极端情形', 'Verification and extreme cases'),
    p('将结果回代原题检查定义域、等号条件、增根漏解，并用特例交叉核对。', 'Substitute the result back to check domains, equality cases, extraneous/missing solutions and special cases.'),
    p('把所得结论或解集代回原题，检查定义域限制、等号成立条件、单向推导是否引入增根、除零或退化分类是否漏解，并用特殊值、对称性或量纲做独立核对。', 'Check the result against the original problem for domain restrictions, equality conditions, extraneous roots from one-way steps, and omitted zero/degenerate cases; cross-check with special values, symmetry or scaling.'),
    p('对求全部解或存在唯一性问题，分别核对充分性与必要性两个方向是否完整。', 'For “find all solutions” or uniqueness problems, verify that both sufficiency and necessity are established.'),
    [
      opt('edge-and-degenerate', '核查参数退化与边界情形', 'Check zero, endpoint & degenerate cases', '单独核对零值、区间端点、重根或维数退化时各推导步骤是否仍然有效。', 'Separately check zero values, endpoints, repeated roots or degenerate dimensions where steps may fail.'),
      opt('sanity-checks', '用特例与对称性交叉验算', 'Cross-check via special cases & symmetry', '代入 1–2 个可直接算出的特例，并核对奇偶性、对称性或齐次性是否吻合。', 'Test 1–2 directly computable cases and check parity, symmetry or homogeneity.'),
    ],
  ),
  special(
    'triggers',
    2,
    p('识别信号与触发条件', 'Recognition cues and triggers'),
    p('归纳适用该技巧的表达式特征与适用前提，并区分外观相似但不适用的情形。', 'Summarize expression features and legality conditions that call for this technique, distinguishing look-alike cases.'),
    p('指出表达式或证明中出现哪 2–3 种具体结构特征（如特定耦合项、缺少上界、不对称形式或特定递推/积分结构）时适合考虑该技巧，并举出外观相似但并不适用的反面情形。', 'Specify 2–3 concrete structural features (coupling, missing bound, asymmetry, specific recurrence/integral form) that suggest this technique, alongside a look-alike case where it does not apply.'),
    p('简明列出执行该操作前必须先核对的合法性条件（如非零、可积、收敛或定号）。', 'State concisely the legality conditions (non-zero, integrability, convergence, sign) to check before applying the step.'),
    [
      opt('before-after', '并排对比操作前后两行式子', 'Compare before/after lines side by side', '并排写出应用该技巧前后的关键两行，直观展示它消除了什么障碍、生成了什么结构。', 'Show the key lines before and after the move side by side to make the structural change explicit.'),
      opt('false-cues', '区分外观相近的不适用情形', 'Distinguish look-alike non-cases', '举一个形式相近但使用该技巧反而复杂化或违法的情形，说明判别要点。', 'Provide a formally similar case where this move complicates or invalidates the step, noting the distinguishing condition.'),
    ],
  ),
  special(
    'fallbacks',
    5,
    p('失灵边界与替代手段', 'Failure boundaries and fallbacks'),
    p('说明改动条件后该技巧在何处失效、如何及时识别，以及可改用的替代方法。', 'Show where the technique fails under changed conditions, how to recognize failure early, and what alternatives exist.'),
    p('改动原问题中的一项条件，展示该技巧在哪一步失效或导致计算膨胀；给出试算一两步即可识别不适用的信号，以及此时可转向的替代方法（无通用保底方法时如实说明）。', 'Change one condition to show where the technique fails or becomes unwieldy; note early signs to stop and list viable alternative methods without assuming a universal fallback exists.'),
    p('与 1–2 种相近方法对比适用范围，说明各自在什么条件下更简便。', 'Compare scope against 1–2 related methods, noting under which conditions each is simpler.'),
    [
      opt('stop-signal', '指明改换方法的判断信号', 'Identify early signs to switch approach', '写明试算中出现哪类项或发散迹象时应停止沿用该技巧并改换方法。', 'Specify what terms or divergence signs during a trial step indicate switching methods.'),
      opt('alternative-route', '列出失效后的替代方法', 'List alternative methods & premises', '指出该技巧不适用时优先考虑的 1–2 种替代工具及其前提。', 'Name 1–2 alternative tools to try when this technique fails and their required assumptions.'),
    ],
  ),
  special(
    'presentations',
    4,
    p('不同表示与同构辨认', 'Alternative presentations and sameness'),
    p('对比同一对象的不同表示及显式转换关系，用不变量区分不同构的相近对象。', 'Compare different presentations with explicit translations, and use invariants to separate non-isomorphic objects.'),
    p('给出该对象的 2–3 种常见表示（如坐标/矩阵、生成元与关系、几何实现或泛性质刻画），写出表示之间的双向转换映射，并说明按何种同构或等价关系视为同一对象。', 'Present 2–3 standard descriptions (coordinates/matrices, generators/relations, geometric realization or universal property), give explicit translations between them, and state the equivalence or isomorphism relation.'),
    p('区分不随表示改变的不变量与仅依赖所选坐标的量，并示范用不变量证明它与某相近对象不同构。', 'Distinguish representation-independent invariants from coordinate-dependent quantities, and use an invariant to distinguish a nearby non-isomorphic object.'),
    [
      opt('explicit-iso', '写出表示间的显式转换映射', 'Write explicit translation maps', '给出两种表示之间的具体转换公式或同构映射，并核对结构保持性。', 'Write out the explicit translation formula or isomorphism and check that it preserves structure.'),
      opt('invariants-sep', '用不变量区分易混非同构对象', 'Separate nearby objects via invariants', '选一个易混淆的不同对象，通过计算具体不变量说明两者不同构。', 'Compute a concrete invariant to show this object is not isomorphic to an easily confused relative.'),
    ],
  ),
  special(
    'conventions',
    4,
    p('展开示例与跨教材对照', 'Expanded examples and convention map'),
    p('完整展开含该记号的典型式子，显式列出隐含参数，并对照不同文献的约定差异。', 'Expand representative expressions completely, expose implicit parameters, and compare competing textbook conventions.'),
    p('取 1–2 条代表性式子将该记号完全展开，写明省略的默认参数、作用域与绑定变量；若不同教材在左右作用、正负号、上下标或复合顺序上约定不同，用同一对象并排写出对照式。', 'Expand 1–2 representative expressions completely, showing implicit parameters, scope and bound variables; where texts differ on actions, signs, indices or composition order, display both conventions side by side.'),
    p('给出一项简短检验计算，使不同约定在结果正负号或顺序上直接显现差异，便于核对陌生文献采用哪种约定。', 'Supply a short test calculation whose sign or order differs across conventions so readers can quickly tell which convention a source uses.'),
    [
      opt('diagnostic-calc', '附辨别约定的简短验算', 'Short convention-detecting calculation', '给出一条一步即可看出正负号或顺序差别的简单算式，用于确认文献约定。', 'Give a one-step calculation whose sign or order identifies which convention a text follows.'),
      opt('hidden-params', '显式写出默认省略的参数', 'Write out omitted implicit parameters', '将上下标或简写中省略的依赖空间、基底、测度或参数完整补出。', 'Restore suppressed parameters such as ambient space, basis, measure or index bounds.'),
    ],
  ),
  special(
    'discovery',
    4,
    p('思路探索：倒推与正推', 'Proof discovery: backward and forward'),
    p('从结论倒推、从假设正推寻找衔接点，并由约束条件推导出辅助构造。', 'Work backward from the goal and forward from premises to their meeting point, deriving auxiliary choices from constraints.'),
    p('还原证明思路的形成过程：从目标倒推充分的中间命题，从假设正推可直接控制的关系，标出两端衔接的位置；对辅助函数、拆分或放缩参数，先列出它需同时满足的约束，再由约束推出具体取法。', 'Reconstruct how the proof is found: work backward from the goal to a sufficient intermediate claim and forward from hypotheses to controllable facts, marking where they meet; derive any auxiliary function, split or parameter from the simultaneous constraints it must satisfy.'),
    p('简述一条自然但走不通的直接尝试，指出它受阻的具体步骤，说明为何需要当前转化。', 'Briefly note a direct attempt that stalls and pinpoint the step where it fails to motivate the chosen approach.'),
    [
      opt('auxiliary-origin', '由约束条件推导辅助构造', 'Derive auxiliary choices from constraints', '列出证明中关键辅助对象或放缩分解须同时满足的条件，说明取法如何由此确定。', 'List the simultaneous conditions required of the key auxiliary object or estimate and show how they determine its choice.'),
      opt('dead-end', '指出常见直接尝试的受阻处', 'Pinpoint where a direct attempt stalls', '说明初学者最易尝试的直接路线在哪一步缺少估计或条件而无法继续。', 'Show the exact step where a natural direct route lacks an estimate or premise.'),
    ],
  ),
  special(
    'alternatives',
    5,
    p('替代证法与代价比较', 'Alternative proofs and trade-offs'),
    p('仅在存在机制不同的证法时，比较各证法的前置依赖、篇幅、直观性与可推广范围。', 'Compare genuinely distinct proof mechanisms by prerequisites, length, clarity and generalizability.'),
    p('仅当存在核心机制不同的另一证法时，概述其关键步骤，并从依赖工具强弱、推理长度、直观性与向更一般空间推广的难易度四方面做比较；无实质不同证法时简短说明，不勉强补充第二证法。', 'Only when a genuinely different proof mechanism exists, outline its key idea and compare prerequisite weight, length, clarity and generalizability; do not add a cosmetic variant.'),
    p('说明哪种证法更适合初学理解核心图像，哪种更适合推广或严格形式化。', 'Note which proof is clearer on first reading and which adapts better to general settings.'),
    [
      opt('dependency-tradeoff', '比较所依赖工具与可推广范围', 'Compare required tools & reach', '对比不同证法各自依赖的上游定理（如选择公理、紧致性、对偶定理）及推广时的限制。', 'Contrast the upstream theorems each proof requires and where each hits limits under generalization.'),
    ],
  ),
  special(
    'variations',
    5,
    p('改动特征后的对比', 'Varying incidental features'),
    p('改变例子中非本质的便利设定，区分普遍成立的现象与本例特有的巧合。', 'Modify non-essential conveniences in the example to separate general behavior from coincidence.'),
    p('挑出本例中 1–2 项非定义强制、仅为方便计算而取的设定（如低维、交换性、光滑性或特殊参数），改动后重新核验，指出哪些结论保持不变、哪些结论不再成立。', 'Select 1–2 convenient but non-required settings in the example (low dimension, commutativity, smoothness, special parameters), vary them and recheck which phenomena persist and which fail.'),
    p('指明具体例子可用于验证存在性、启发猜想或否定过强命题，但不能代替一般证明。', 'Note explicitly that concrete examples establish existence, suggest conjectures or refute overbroad claims, never proving general theorems.'),
    [
      opt('coincidence-trap', '指出本例中易误认为普遍的巧合', 'Flag coincidences specific to this case', '标出一项在此例中碰巧成立、但在一般合法对象上并不成立的性质并给反例。', 'Highlight a property that holds by coincidence in this example and give another valid object where it fails.'),
    ],
  ),
  special(
    'condition_diff',
    2,
    p('原命题与删改后命题对照', 'Original vs modified claim'),
    p('并列原命题与改动单条假设后的命题，核对语句良定义性并写出量词否定式。', 'Set original and single-change claims side by side, check well-formedness and write the negated quantifier form.'),
    p('将原命题与仅删去或放宽目标条件后的命题并排写出：先核查缺少该条件时结论中的符号与运算是否仍有定义，再把新命题的逻辑否定逐层推到量词内部，列出反例见证须同时满足的全部条件。', 'Display the original claim alongside the modified claim changing only the target premise: verify all terms in the conclusion remain well-defined, then push negation through each quantifier to list every condition a counterexample witness must meet.'),
    p('若其余前提可能已蕴含被删条件，转入冗余性推导核查，不预先假定反例必定存在。', 'If the retained premises may already imply the dropped condition, check for redundancy rather than assuming a counterexample exists.'),
    [
      opt('quantifier-negation', '逐步写出修改后命题的否定式', 'Write stepwise quantifier negation', '把修改后命题的否定逐层展开为存在量词与保留前提加结论否定，明确构造目标。', 'Expand the negated claim explicitly into existential quantifiers with retained premises and negated conclusion.'),
    ],
  ),
  special(
    'trace',
    4,
    p('小输入手算演示', 'Small-input hand trace'),
    p('取覆盖关键分支的小规模输入逐步手算状态变化，并核对输出是否符合规格。', 'Hand-trace state updates step by step on a small input covering key branches and verify the output.'),
    p('选一个规模较小但非平凡的具体输入，按迭代步或状态表完整手算运行过程，记录每步变量取值、分支判断与停止时刻，并核对最终结果符合输出规格。', 'Choose a small non-trivial input and trace every iteration by hand, recording variable values, branch decisions and termination, and check the output against the specification.'),
    p('优先选取能触发主要分支或边界判断的输入，标明最易写错下标或停止条件的步骤。', 'Pick an input exercising critical branches or boundary checks, noting steps prone to index or stopping errors.'),
    [
      opt('state-table', '用状态表记录每步变量与不变量', 'Track variables & invariants in a table', '用简洁表格列出每轮迭代的关键变量取值及所保持的不变量。', 'Present a compact table showing key variable values and maintained invariants at each step.'),
      opt('edge-input', '补充极小或退化输入测试', 'Add a minimal or degenerate input check', '额外对空输入、单元素或边界参数走一遍步骤，核对停止条件正常触发。', 'Also trace an empty, singleton or boundary input to confirm the stopping rule works cleanly.'),
    ],
  ),
  special(
    'guarantees',
    4,
    p('终止性、正确性与复杂度', 'Termination, correctness and complexity'),
    p('分别论证终止性与正确性，写明复杂度运算模型与误差前提，区分试算与证明。', 'Prove termination and correctness separately, specifying cost models and error assumptions.'),
    p('将终止性（如有限步内严格递减的非负整数量）与正确性（如循环不变量或归纳证明）分开说明；报告复杂度时写明输入规模参数与基本运算口径；近似算法须写明误差度量、收敛条件与失效情形。', 'Separate termination (e.g., a strictly decreasing non-negative integer measure) from correctness (loop invariant or induction); specify input size and primitive operations for complexity, and error metrics plus convergence premises for approximations.'),
    p('区分精确算术与浮点舍入误差、最坏复杂度与平均复杂度，不将有限次算例通过表述为一般正确性证明。', 'Distinguish exact arithmetic from floating-point rounding and worst-case from average-case bounds; never treat sample runs as general proof.'),
    [
      opt('loop-invariant', '按初始化、保持、终止核对不变量', 'Verify invariant: init, step, halt', '明确写出循环不变量，依次核对初始成立、单步保持以及终止时推出输出规格。', 'State the loop invariant and check initialization, single-step maintenance and implication upon termination.'),
      opt('cost-and-error', '注明运算计数口径与误差放大条件', 'Specify cost model & error sensitivity', '写明时间/空间复杂度的计数单位，以及病态输入或步长不当导致误差放大的条件。', 'State the operation counting model and input or step-size conditions that amplify numerical error.'),
    ],
  ),
  special(
    'partial_evidence',
    4,
    p('已证特例与计算支持', 'Proved cases and computational evidence'),
    p('按证据强度分层列出已证子情形、有限计算验证范围与启发理由。', 'Organize proved special cases, bounded computational checks and heuristic reasons by evidence strength.'),
    p('按证据性质分层说明：① 已有严格证明的特例（注明所用工具及为何无法直接推广到一般情形）；② 有限计算或数值检验已覆盖的确切范围；③ 启发式或结构类比理由。严格区分有限验证与一般证明。', 'Present evidence in clear tiers: (1) rigorously proved special cases (noting the tools used and why they do not extend directly); (2) exact ranges verified by computation; (3) heuristic or structural analogies, keeping finite checks distinct from proof.'),
    p('若某项支持结论依赖另一未证假设，显式写明该条件依赖关系。', 'Explicitly state the dependency whenever a supporting result assumes another unproved conjecture.'),
    [
      opt('proved-subcases', '说明已证特例无法直接推广的原因', 'Explain why proved subcases stop short', '指出代表性已证特例所依赖的特殊结构在一般情形下哪一步失效。', 'Identify which special property used in proved subcases fails in the general setting.'),
      opt('finite-range', '写明有限计算核验的确切上限', 'State exact computational bounds', '给出已发表数值或有限检验的范围与出处，说明小规模成立不能保证一般成立。', 'Give exact bounds and sources for computational checks, noting that small-scale agreement does not ensure generality.'),
    ],
  ),
  special(
    'barriers',
    5,
    p('现有障碍与反例检验方向', 'Known barriers and test directions'),
    p('定位推广到一般情形的核心技术障碍，并指出有判别力的检验或反例搜索范围。', 'Identify core technical barriers to full generality and discriminating test or counterexample regimes.'),
    p('说明现有方法推向一般情形时受阻的具体环节（如缺乏紧致性、奇点控制不足或不变量无法区分）；列出最具判别力的检验情形或反例搜索范围，以及何种现象会迫使修改猜想陈述。个人未证出不表述为学界公开问题。', 'Explain where existing methods stall in full generality (e.g., lost compactness, singularity control, insufficient invariants), identify discriminating test regimes, and state what finding would force modifying the conjecture without equating personal uncertainty with public open status.'),
    p('仅陈述有可靠文献依据的已知受阻路线，不编造研究现状。', 'Report known failed approaches only when supported by verifiable sources.'),
    [
      opt('falsification-target', '指出易暴露问题的极端检验情形', 'Highlight discriminating extreme regimes', '列出 1–2 类最可能检验猜想强弱边界的极端参数、高维或临界情形。', 'Identify 1–2 extreme parameter, high-dimensional or critical regimes that test the conjecture most sharply.'),
    ],
  ),
  special(
    'attempts',
    4,
    p('已有方法与首个障碍', 'Existing methods and first obstruction'),
    p('在最简非平凡情形上试算已有方法，定位首个实质障碍并说明新工具解决的部分。', 'Test existing methods on the simplest non-trivial case, locate the first real obstruction and map what newer tools resolve.'),
    p('选取最简单但非平凡的具体情形，用已有工具逐步推进至第一个无法跨过的步骤，说明障碍的数学原因（如缺少不变量、表达能力不足、紧致性缺失或复杂度失控），并交代现有不同工具各自解决了哪一部分。', 'Work through the simplest non-trivial case with existing tools up to the first genuine obstacle, explain its mathematical cause, and clarify which part of the difficulty each available approach resolves.'),
    p('按问题推进顺序串联各方法，使每项新概念或工具的引入都对应前一步遗留的具体困难。', 'Order methods by the sequence of obstacles they address so each new concept responds to a concrete remaining gap.'),
    [
      opt('obstruction-diagnosis', '用具体算式或反例定位首个障碍', 'Pin the first obstacle to an explicit step', '通过具体一步推导受阻或小规模反例指明困难所在，避免笼统评价“难以处理”。', 'Exhibit the exact equation, missing estimate or small counterexample where the initial approach stalls.'),
    ],
  ),
  special(
    'next_steps',
    5,
    p('当前进展与可检验下一步', 'Current progress and checkable next steps'),
    p('区分已解决范围、有出处的公开进展与个人待检验的具体子问题。', 'Separate solved cases, sourced public progress and concrete checkable next subproblems.'),
    p('写明已知结果覆盖的条件范围，将有可靠出处的公开研究状态与个人探索疑问分开；提出 1–2 个具体可检验的下一步任务（如验证弱化命题、特定低维情形或小规模算例）。', 'Delimit the regime covered by known results, keep sourced public status separate from personal questions, and propose 1–2 checkable next tasks such as a weakened claim or low-dimensional test case.'),
    p('若原问题可拆分为若干子问题，写明子问题之间的逻辑依赖关系，不编造未获证实的完整解答。', 'Where the problem splits into subproblems, state their logical dependencies without inventing an unverified full solution.'),
    [
      opt('subproblem-split', '拆分为可分别检验的弱化子问题', 'Split into testable weaker subproblems', '将原问题分解为 2–3 个由弱到强、可独立验证的子命题。', 'Decompose the problem into 2–3 progressively stronger, independently checkable subclaims.'),
    ],
  ),
  special(
    'correspondence',
    4,
    p('对应规则：保留与丢失', 'Correspondence: preserved and lost'),
    p('列出两端对象与运算的对应规则，明确区分保留的结构、丢失的信息与启发类比。', 'List correspondence rules for objects and operations, separating preserved structure, lost information and informal analogies.'),
    p('写出原对象与表征之间关于元素、关系与运算的对应规则及映射方向，分别列明：① 严格保持的结构；② 映射中丢失或合并的信息（如多对一映射抹去了哪些差异）；③ 仅属启发类比而无严格对应的部分。', 'State the correspondence of elements, relations and operations with its direction, listing separately: (1) strictly preserved structure, (2) discarded or collapsed information under many-to-one maps, and (3) heuristic analogies without formal equivalence.'),
    p('说明舍弃上述细节换来了哪项计算或判定上的简化。', 'Explain what computational or conceptual simplification is gained by discarding those details.'),
    [
      opt('dictionary-table', '用对照表列出对象、关系与运算映射', 'Tabulate object, relation & operation map', '用简洁对照表并排写出两端对应的对象、关系、运算与映射方向。', 'Use a concise side-by-side table mapping objects, relations, operations and direction.'),
      opt('loss-audit', '单独列明丢失的信息以防误推同构', 'List discarded information explicitly', '明确标出表征未保留的结构，防止将单向或局部表征当作双射或同构使用。', 'Highlight discarded structure so partial or many-to-one representations are never mistaken for isomorphisms.'),
    ],
  ),
  special(
    'transport_check',
    4,
    p('两端操作对照与失效边界', 'Operation transport and failure limits'),
    p('在两端同步演算一项核心操作以核对可搬回的结论，并用实例标出不可搬回的边界。', 'Compare one operation on both sides to verify what transports back and exhibit a case where transport fails.'),
    p('选一项具体运算或推理在表征端完成，再回到原对象逐项核对结果是否一致；明确写清哪类结论可由表征直接推回原对象，哪类在表征中成立却在原对象上失效（附具体反例）。', 'Perform a concrete operation in the representation and verify the outcome back on the original object; state clearly which conclusions transport back validly and give a concrete example where a representational conclusion fails on the original.'),
    p('归纳一条将表征结论推回原对象前须核对的前提条件。', 'State the specific condition to check before transporting a conclusion back to the original object.'),
    [
      opt('roundtrip-demo', '演示“原对象 → 表征计算 → 译回核验”全过程', 'Demonstrate a complete round-trip calculation', '完整演算一个问题如何转入表征简化计算，再译回原对象并验证无误。', 'Walk through translating a problem into the representation, solving it there, and verifying the translated answer.'),
    ],
  ),
  special(
    'core_map',
    4,
    p('核心对象与结果全景', 'Map of core objects and results'),
    p('围绕主问题组织核心概念与主要定理，逐项标明定义依赖、推导、特例或类比关系。', 'Organize core concepts and major theorems around the central problem, labeling exact relation types.'),
    p('围绕本领域的核心问题精选基本对象与主要定理，说明每项结果分别解决哪一环节的困难；逐条标明各项之间是定义依赖、逻辑推导、特例还是类比，不写成平铺名词清单。', 'Select key objects and major theorems around the driving problem, stating which difficulty each addresses; explicitly label definitional dependence, deduction, specialization and analogy rather than listing terms flatly.'),
    p('区分支撑体系的主干结论与次要变体，并指明本综述的范围边界，不声称穷尽该领域。', 'Separate foundational results from secondary variants and state the bounded scope of the overview.'),
    [
      opt('problem-driven', '按主问题的推进层次串联对象与定理', 'Order objects & theorems by problem stages', '按“提出问题 → 引入概念 → 建立核心定理 → 导出常用工具”的顺序组织，不照搬章节目录。', 'Sequence items along problem → concept → core theorem → operational tools rather than copying a table of contents.'),
      opt('relation-labels', '标明每条联系的关系种类与方向', 'Label relation kinds and directions', '写清条目间的关系类型与方向，不将同一主题下的并列归属当作逻辑推导。', 'Specify exact relation types and directions without treating shared topic membership as deduction.'),
    ],
  ),
  special(
    'main_chain',
    4,
    p('主干推导链与学习次序', 'Main derivation chain and learning order'),
    p('沿一条核心推导链核对各步前提与结论衔接，并对比逻辑依赖顺序与学习顺序。', 'Check premise-to-conclusion links along one main derivation chain and compare logical order with learning order.'),
    p('选取一条主干推导链，逐段核对上游输出结论与下游所需前提如何衔接，其余重定理给出准确引用位置；明确对比“数学证明中不可颠倒的逻辑依赖顺序”与“适合初学理解的学习顺序”。', 'Trace one main derivation chain, checking how each result feeds the hypotheses of the next while citing other major theorems cleanly; contrast strict logical dependence with an accessible learning order.'),
    p('指出学习这条主干链时跨度最大的 1–2 个衔接处，简短说明需要补足的过渡思路。', 'Point out 1–2 transitions with the steepest conceptual jump along the chain and add brief bridging notes.'),
    [
      opt('learning-vs-logic', '对比严格逻辑先后与先直觉后严格的路线', 'Compare logical order with intuition-first study', '指明哪些环节可先借具体特例建立认识、稍后再补齐一般形式前置。', 'Indicate where concrete special cases can precede full foundational generality during study.'),
    ],
  ),
]);

const ALL_CHAPTERS: Record<string, ChapterSpec> = { ...BASE_CHAPTERS, ...SPECIAL_CHAPTERS };

export const TYPE_BLUEPRINTS: Record<WritingType, TypeBlueprint> = {
  generic: {
    available: WRITING_SECTIONS.map(section => section.id),
    coreDefaults: [...CORE_SECTIONS],
  },
  definition: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'examples', 'properties', 'well_defined',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'intuition', 'form', 'examples', 'properties', 'evidence'],
    unsuitable: {
      argument: unsuitable(
        '定义本身是约定，无须证明；构造型定义请选「存在性与良定义」，推后果请用「基本性质」。',
        'A definition is a convention and needs no proof; use “Existence and well-definedness” for constructions or “Basic properties” for immediate consequences.',
        '定义本身无须证明；此处仅限核查构造的存在性与良定义，或补充由定义直接推出的关键后果，不要把约定写成已证定理。',
        'Do not treat a definition as a theorem to prove; limit reasoning here to existence/well-definedness of a construction or immediate consequences of the definition.',
      ),
    },
    overrides: {
      form: {
        title: p('定义表述与条件分析', 'Definition and condition analysis'),
        summary: p('给出规范定义与量词解读，逐条分析各条件保留和排除的对象。', 'Give the formal definition, read quantifiers in order, and analyze what each clause preserves or excludes.'),
        directives: [
          opt('condition-audit', '逐条说明条件的保留与排除作用', 'Analyze what each clause keeps & excludes', '逐条说明定义中每个条件保留哪类性质、排除哪类反例，区分约定、实质限制、冗余与待查。', 'Explain for each clause what property it preserves and what counterexamples it excludes, separating conventions, constraints, redundancies and open checks.'),
          opt('quantifier-readback', '量词顺序解读与换序对照', 'Quantifier readback & swap comparison', '按量词与依赖顺序逐层解释定义式，并说明调换关键量词顺序会变成什么不同概念。', 'Read the definition in quantifier order and show what different concept arises if key quantifiers are swapped.'),
          opt('equiv-defs', '对照常见等价定义及适用场景', 'Compare equivalent definitions & uses', '若有常见等价定义，写明共同前提、双向推导依据，以及各自在判别、计算或证明中的便利处。', 'Compare standard equivalent definitions with shared premises, both directions, and strengths in testing, calculation or proof.'),
        ],
      },
      intuition: {
        appendCore: p('使读者能借助该表征判断陌生对象是否满足定义，并区分外观相近但缺少某条条件的非例。', 'Help the reader use the model to test unfamiliar cases and separate look-alike non-examples missing one clause.'),
      },
      connections: {
        title: p('等价刻画与概念联动', 'Equivalent forms and concept links'),
        summary: p('在同一例子上对比相近概念，梳理加强或放宽单条条件所得的概念关系。', 'Compare nearby concepts on one example and organize stronger or weaker variants obtained by changing one clause.'),
        appendCore: p('梳理加强或放宽定义中某条条件所得的相邻概念，注明单向蕴含方向与分界例。', 'Relate stronger and weaker concepts formed by tightening or relaxing single clauses, giving implication directions and separating examples.'),
      },
    },
  },
  theorem: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'argument', 'condition_boundary', 'corollaries',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'argument', 'applications', 'evidence'],
    overrides: {
      construction: {
        title: p('假设条件的形成与调整', 'Formation of hypotheses'),
        summary: p('说明定理假设如何从过强或过弱的初步猜测调整到当前恰当的强度。', 'Explain how the theorem’s hypotheses were refined from overly strong or flawed initial guesses to their current form.'),
      },
      form: {
        title: p('定理陈述与假设', 'Theorem statement and hypotheses'),
        summary: p('写清量词、联合假设与精确结论，指出结论相比直观猜测新增的严格保证。', 'State quantifiers, joint hypotheses and conclusion, noting the exact guarantee gained beyond intuition.'),
      },
      argument: {
        title: p('证明', 'Proof'),
        summary: p('先说明核心思路与辅助构造来源，再给出标明各条假设调用位置的正向证明。', 'Explain the core idea and auxiliary choices first, then give a forward proof marking where each hypothesis is used.'),
      },
      applications: {
        appendCore: p('逐条核对具体问题如何满足定理的全部联合假设，再展示应用结论如何简化原有难点。', 'Check explicitly that the problem satisfies every joint hypothesis before showing how the conclusion simplifies the task.'),
      },
    },
  },
  axiom: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'models', 'independence',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'models', 'connections', 'evidence'],
    unsuitable: {
      argument: unsuitable(
        '公理是理论起点约定而非待证定理；讨论约束与独立性请用「满足与违背的模型」「相容性与独立性」。',
        'An axiom is an adopted foundation rather than a theorem to prove; use “Models and non-models” and “Consistency and independence” instead.',
        '公理不是待证定理，不要把公理当作普遍真理去证明；此处仅限核验模型满足性或讨论显式元理论前提下的相对独立性。',
        'Do not attempt to prove an axiom as universal truth; restrict reasoning here to model checks or relative independence under explicit metatheoretic assumptions.',
      ),
    },
    overrides: {
      form: {
        title: p('公理陈述与语言', 'Axiom statement and language'),
        summary: p('固定语言、背景公理与原始符号，区分单句与公理模式，分开约定与定理。', 'Fix language, background axioms and primitives; separate sentences from schemas and adoption from proved theorems.'),
      },
    },
  },
  property: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'intuition',
      'form', 'criteria', 'preservation', 'examples', 'argument',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'criteria', 'preservation', 'evidence'],
    unsuitable: {
      construction: unsuitable(
        '性质是附着于已有对象的谓词，通常无需独立的概念构造链；请优先用「判定方法与等价判据」「变换下的保持性」。',
        'A property is a predicate on an existing object and rarely needs its own concept-building chain; prefer “Criteria and equivalent tests” and “Preservation under transformations”.',
        '若无明确历史演变依据，不要编造中间形态，直接说明为何按当前条件刻画该性质即可。',
        'Do not invent intermediate forms without evidence; explain directly why these clauses define the property.',
      ),
    },
    overrides: {
      form: {
        title: p('性质表述与参数', 'Property statement and parameters'),
        summary: p('写明承担对象、参数与谓词定义，分开性质定义、判据与具体对象的性质命题。', 'Specify bearer, parameters and predicate, separating definition, tests and claims about specific objects.'),
      },
      examples: {
        title: p('满足例与非例', 'Satisfying examples and non-examples'),
        appendCore: p('注意区分谓词的非例（对象不具该性质）与某个已证性质命题在保留全部前提下的反例。', 'Distinguish a non-example of the predicate from a counterexample to a proved proposition under all its premises.'),
      },
      argument: {
        title: p('判定与保持性论证', 'Criteria and preservation proofs'),
        summary: p('对核心判据的等价性或变换保持性给出逐步推导。', 'Provide step-by-step proofs for key recognition criteria or preservation claims.'),
      },
    },
  },
  corollary: {
    available: [
      'overview', 'background', 'prerequisites', 'intuition', 'upstream',
      'form', 'argument',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'upstream', 'form', 'argument', 'evidence'],
    unsuitable: {
      introduction: unsuitable(
        '推论直接承接上游定理，可引用上游动机，通常无需独立重写历史引入；请优先用「上游结果与条件匹配」。',
        'A corollary inherits motivation from its parent theorem and rarely needs a separate historical introduction; use “Parent result and hypothesis matching”.',
        '简短指向上游定理的动机即可，不要重复展开背景历史或另编独立起源。',
        'Refer briefly to the parent theorem’s motivation without repeating background history.',
      ),
      construction: unsuitable(
        '推论由上游命题经代入、限制或组合导出，通常无需独立的概念构造链。',
        'A corollary comes from specializing or combining a parent result rather than a standalone concept-construction chain.',
        '聚焦从上游命题到本推论的参数代入或范围限制，不要编造独立的概念演化阶段。',
        'Focus on the substitution or restriction from the parent result without inventing separate developmental stages.',
      ),
    },
    overrides: {
      form: {
        title: p('推论陈述', 'Corollary statement'),
        summary: p('准确陈述推论，并点明相比上游结果具体化或简化的部分。', 'State the corollary accurately and note how it specializes or simplifies the parent result.'),
      },
      argument: {
        title: p('简短推导', 'Short derivation'),
        summary: p('把当前条件代入上游定理、核对每条前提并完成最后一步衔接。', 'Substitute data into the parent theorem, check every premise and complete the final step.'),
      },
    },
  },
  exercise: {
    available: [
      'overview', 'background', 'prerequisites', 'intuition',
      'form', 'hints', 'argument', 'verification',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'hints', 'argument', 'mistakes', 'evidence'],
    unsuitable: {
      introduction: unsuitable(
        '习题聚焦审题线索与求解策略，通常没有独立的历史起源；请用「审题线索与渐进提示」。',
        'An exercise centers on problem cues and solution strategy rather than independent historical motivation; use “Problem cues and progressive hints”.',
        '若题目无明确出处背景，不要编造历史起源，仅说明本题考察的核心方法与切入点。',
        'Do not invent historical origins for the exercise; state only the method it tests and the entry point.',
      ),
      construction: unsuitable(
        '习题不引入新概念定义，通常无需独立的概念构造链。',
        'An exercise does not introduce a new formal definition and normally needs no concept-construction chain.',
        '不要套用概念定义的演化链；解题中的尝试与修正放在审题提示或误区反思中说明。',
        'Do not force a concept-definition evolution chain; place trial attempts inside hints or pitfalls.',
      ),
    },
    overrides: {
      form: {
        title: p('题目与已知条件', 'Problem statement and givens'),
        summary: p('完整保留原题条件、求解目标、解集完整性要求与可用工具范围。', 'Preserve all problem conditions, target requirements and permitted tools.'),
      },
      argument: {
        title: p('解题思路与完整解答', 'Strategy and full solution'),
        summary: p('先简述路线选择依据，再给出完整解答并标明等价变形与单向推导。', 'Explain why the route is chosen before giving a complete solution marking equivalences vs one-way steps.'),
      },
      mistakes: {
        title: p('常见误区与受阻分析', 'Common pitfalls and stalled routes'),
        summary: p('整理易错步骤、受阻路线与换路信号，个人试错仅依据用户材料。', 'Record common pitfalls, stalled routes and cues to switch strategy without inventing personal attempts.'),
      },
    },
  },
  technique: {
    available: [
      'overview', 'background', 'prerequisites', 'construction', 'intuition', 'triggers',
      'form', 'argument', 'fallbacks',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'triggers', 'form', 'argument', 'applications', 'evidence'],
    unsuitable: {
      introduction: unsuitable(
        '局部技巧按触发特征与适用条件即可说明，无需独立学科史；请优先用「识别信号与触发条件」。',
        'A local technique is organized around triggers and validity conditions rather than a standalone historical narrative; prefer “Recognition cues and triggers”.',
        '仅在确有可查出处时提及来源，不编造历史背景，重点说明触发该操作的具体推导障碍。',
        'Mention historical origin only when verifiable; focus on the concrete obstacle that calls for this step.',
      ),
    },
    overrides: {
      form: {
        title: p('操作步骤与合法条件', 'Steps and validity conditions'),
        summary: p('并排展示操作前后关键两行式子，写明目标结构与全部合法性前提。', 'Show before/after expressions side by side, stating target structure and all legality conditions.'),
      },
      argument: {
        title: p('示范演练与原理', 'Worked walk-through and rationale'),
        summary: p('逐步演示一次完整操作，写清每步的等价性、不等号方向或误差依据。', 'Walk through one complete application step by step, justifying equivalence, direction or error bounds.'),
      },
    },
  },
  object: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'intuition',
      'form', 'properties', 'presentations', 'argument',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'intuition', 'form', 'properties', 'evidence'],
    unsuitable: {
      construction: unsuitable(
        '具体对象侧重给定规格、不变量与不同表示；若主题是一般构造规则，建议改选「构造」类型。',
        'A concrete object centers on explicit data, invariants and presentations; switch to “Construction” if a general construction rule is the main topic.',
        '若该对象由直接给定数据定义而非经多步演化得出，不要虚构中间形态，直接说明其结构设定的作用。',
        'Do not force intermediate developmental forms if the object is specified directly; explain the role of its defining data.',
      ),
    },
    overrides: {
      form: {
        title: p('对象规格与结构', 'Object specification and structure'),
        summary: p('给出足以确定该对象的底层数据、附加结构与允许的运算。', 'Specify the underlying data, extra structure and allowed operations determining the object.'),
      },
      properties: {
        title: p('核心性质与不变量', 'Core properties and invariants'),
        summary: p('列出该具体对象的关键性质、可计算不变量与区分特征。', 'List key properties, computable invariants and distinguishing traits of the object.'),
      },
      argument: {
        title: p('约束验算与基本计算', 'Constraint verification and calculations'),
        summary: p('核对该对象满足定义约束，并完成一项代表性运算。', 'Verify that the object satisfies its defining constraints and carry out one representative computation.'),
      },
    },
  },
  notation: {
    available: [
      'overview', 'background', 'prerequisites', 'intuition',
      'form', 'conventions',
      'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'conventions', 'evidence'],
    unsuitable: {
      introduction: unsuitable(
        '记号节点只固定含义、作用域与跨教材约定，不要求独立历史引入。',
        'A notation note fixes meaning, scope and conventions without requiring a separate historical introduction.',
        '仅在有明确出处时简述记号来源，不编造符号历史，聚焦准确读法与作用域。',
        'Mention symbol history only when sourced; keep focus on exact reading and scope.',
      ),
      construction: unsuitable(
        '记号属于符号约定而非待推导结构，通常无需概念构造链。',
        'Notation is a symbolic convention rather than a structure needing a multi-stage construction chain.',
        '直接说明该记号省略或凸显了哪些参数以及与其他写法的取舍，不虚构中间形态。',
        'State directly which parameters the notation highlights or suppresses compared to alternatives without inventing stages.',
      ),
      argument: unsuitable(
        '记号约定本身不是数学存在断言，无须证明；互译核对请用「展开示例与跨教材对照」。',
        'A notation convention is not an existence claim and needs no proof; use “Expanded examples and convention map” to verify translations.',
        '不要把记号约定写成存在性证明；此处仅限代入具体表达式核对不同写法是否同义。',
        'Separate notation from existence claims; restrict checks here to substituting expressions across conventions.',
      ),
      applications: unsuitable(
        '记号本身不替代定理或解题方法，无需单独设置应用节。',
        'Notation does not replace theorems or methods and does not require a separate applications section.',
        '不要勉强补充应用题，仅展示该记号在典型式子中如何简化书写与阅读即可。',
        'Do not pad applications; show only typical expressions where the notation clarifies reading or calculation.',
      ),
    },
    overrides: {
      form: {
        title: p('记号规格与作用域', 'Notation specification and scope'),
        summary: p('写明记号含义、输入输出类型、作用域、绑定变量与默认省略参数。', 'Specify meaning, input/output types, scope, bound variables and omitted default parameters.'),
      },
    },
  },
  construction: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'well_defined', 'examples', 'argument',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'construction', 'intuition', 'form', 'well_defined', 'evidence'],
    overrides: {
      form: {
        title: p('输入输出与构造规则', 'Inputs, outputs and construction rule'),
        summary: p('列明输入对象、目标性质与构造步骤，区分任意选择与相容性条件。', 'Specify inputs, target properties and steps, separating arbitrary choices from compatibility conditions.'),
      },
      well_defined: {
        title: p('可行性、良定义与唯一性', 'Feasibility, well-definedness and uniqueness'),
        summary: p('逐项核对每步可执行、输出满足目标、不依赖代表元及唯一性层次。', 'Verify step feasibility, target satisfaction, independence of representatives and uniqueness level.'),
      },
      examples: {
        title: p('小规模手算实例', 'Small worked construction'),
        summary: p('取一个最简非平凡输入逐步完成构造并写出结果。', 'Carry out the full construction step by step on a compact non-trivial input.'),
      },
      argument: {
        title: p('构造验证', 'Construction verification'),
        summary: p('给出构造结果满足所需代数、拓扑或泛性质的完整证明。', 'Provide complete proofs that the constructed object satisfies all claimed properties.'),
      },
    },
  },
  proof: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'intuition',
      'form', 'discovery', 'argument', 'alternatives',
      'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'discovery', 'argument', 'evidence'],
    unsuitable: {
      construction: unsuitable(
        '证明节点聚焦目标命题的思路分析与正向论证，概念演化史归入定义/定理节点更恰当；请用「思路探索：倒推与正推」。',
        'A proof note focuses on discovery and forward verification rather than concept history; use “Proof discovery: backward and forward”.',
        '仅说明本证明中关键辅助构造由哪些约束决定，不偏离主题重写相关概念的历史演变。',
        'Explain only how auxiliary constructions inside this proof arise from constraints, without rewriting concept history.',
      ),
      applications: unsuitable(
        '定理的下游应用归属原定理节点更清晰；证明节点重在分析证明方法本身的迁移范围。',
        'Downstream applications belong primarily with the theorem note; a proof note focuses on where the proof method transfers.',
        '不重复罗列原定理的应用，仅说明该证明手法可迁移到哪类结构相似的命题。',
        'Avoid repeating standard applications of the theorem; note only where this proof method transfers to similar claims.',
      ),
    },
    overrides: {
      form: {
        title: p('目标命题与可用资源', 'Target claim and available resources'),
        summary: p('明确待证命题、开放假设、临时假设作用域与允许引用的上游结论。', 'Fix the target claim, open and temporary assumptions, and upstream results permitted in the proof.'),
      },
      argument: {
        title: p('完整正向证明', 'Complete forward proof'),
        summary: p('给出逻辑闭环的正向证明，标明假设调用并确认所有临时假设均已解除。', 'Write a self-contained forward proof marking premise uses and discharging every temporary assumption.'),
      },
    },
  },
  example: {
    available: [
      'overview', 'background', 'prerequisites', 'intuition',
      'form', 'argument', 'variations',
      'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'argument', 'variations', 'evidence'],
    unsuitable: {
      introduction: unsuitable(
        '例子重在用可复算实例验证目标定义或命题，通常无需独立的历史引入。',
        'An example illustrates a target definition or claim with concrete data and rarely needs a separate historical introduction.',
        '简短说明选取该实例用于展示哪项特征即可，不编造独立历史背景。',
        'State briefly which feature this instance is chosen to display without inventing separate history.',
      ),
      construction: unsuitable(
        '例子通常直接给出明确对象数据，无需概念定义的演化构造链。',
        'An example supplies reproducible data directly and rarely needs a multi-stage concept-construction chain.',
        '仅在实例本身需分步定义时写明构造步骤，不虚构历史中间形态。',
        'Write construction steps only when building the instance itself requires them, without forcing historical stages.',
      ),
      applications: unsuitable(
        '单个例子用于验证存在性或建立直观，并非通用定理工具，通常无需独立应用节。',
        'A single example confirms existence or builds intuition rather than serving as a general tool; a separate applications section is rarely suitable.',
        '明确单个例子不能证明一般命题；此处仅说明它常用于检验哪类误解或边界情形。',
        'Make explicit that one example does not prove a general claim; note only its use as a test or benchmark case.',
      ),
    },
    overrides: {
      form: {
        title: p('对象数据与对应目标', 'Object data and illustrated target'),
        summary: p('写明所例示的定义或命题，给出足以重建该实例的完整数据。', 'Name the definition or claim illustrated and supply complete reproducible data for the instance.'),
      },
      argument: {
        title: p('逐项条件验证与现象展示', 'Premise verification and phenomenon'),
        summary: p('代入实例数据逐条核对条件成立，并算出所要展示的目标结论或现象。', 'Verify every condition with the concrete data and compute until the target phenomenon appears.'),
      },
    },
  },
  counterexample: {
    available: [
      'overview', 'background', 'prerequisites', 'intuition', 'condition_diff',
      'form', 'argument',
      'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'condition_diff', 'form', 'argument', 'mistakes', 'evidence'],
    unsuitable: {
      introduction: unsuitable(
        '反例聚焦否定修改后的命题并核对保留前提，不要求独立历史引入；请用「原命题与删改后命题对照」。',
        'A counterexample focuses on refuting a modified claim and checking retained premises rather than independent history; use “Original vs modified claim”.',
        '简述为何容易误以为目标条件可以省去即可，不编造历史背景。',
        'State briefly why dropping the target premise might look plausible without inventing history.',
      ),
      construction: unsuitable(
        '反例由结论失效条件反推得出，无需概念定义的历史演化链。',
        'A counterexample works backward from the desired failure rather than tracing a concept’s historical construction chain.',
        '聚焦如何根据保留前提与结论否定反推出反例对象，不偏题写概念史。',
        'Focus on how retained premises and the negated conclusion determine the candidate object.',
      ),
      applications: unsuitable(
        '反例用于界定命题失效边界而非作为直接解题公式，通常无需独立应用节。',
        'A counterexample delimits failure boundaries rather than acting as a problem-solving formula, so a separate applications section is usually unsuitable.',
        '仅说明该反例排除了哪类常见误用或过强推广，不勉强补充应用题。',
        'Note only which misuses or overgeneralizations this counterexample rules out without padding applications.',
      ),
    },
    overrides: {
      form: {
        title: p('反例对象与否定目标', 'Counterexample object and refuted target'),
        summary: p('给出可复算的反例对象数据，写明它所要否定的精确命题与量词。', 'Specify the reproducible counterexample object and the exact quantified statement it refutes.'),
      },
      argument: {
        title: p('其余前提核验与结论失效见证', 'Retained premises and failure witness'),
        summary: p('逐条验证保留前提全部成立，并具体算出结论不成立的见证（允许冗余或待查结局）。', 'Verify all retained premises item by item and compute the explicit failure of the conclusion.'),
      },
    },
  },
  algorithm: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'trace', 'guarantees', 'argument',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'trace', 'guarantees', 'applications', 'evidence'],
    overrides: {
      form: {
        title: p('输入输出与算法步骤', 'Inputs, outputs and algorithm steps'),
        summary: p('明确输入范围、输出规格、每步操作、停止条件与算术假设。', 'Specify input domain, output contract, step-by-step operations, stopping condition and arithmetic model.'),
      },
      argument: {
        title: p('正确性论证与误差分析', 'Correctness proof and error analysis'),
        summary: p('给出终止性、循环不变量正确性或误差上界的完整推导。', 'Provide complete derivations for termination, invariant-based correctness or error bounds.'),
      },
    },
  },
  conjecture: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'partial_evidence', 'barriers',
      'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'partial_evidence', 'barriers', 'evidence'],
    unsuitable: {
      argument: unsuitable(
        '猜想尚未获证，不应要求补出完整证明；请用「已证特例与计算支持」「现有障碍与反例检验方向」。',
        'A conjecture is unproved and must not ask the model to fabricate a full proof; use “Proved cases and computational evidence” and “Known barriers and test directions”.',
        '本主题是猜想，不要编造完整证明；此处仅限证明已确立的特例，或定位现有证明尝试受阻的具体步骤。',
        'This subject is an unproved conjecture—do not fabricate a complete proof; limit reasoning to proved special cases or where existing attempts stall.',
      ),
      applications: unsuitable(
        '未证猜想不能作为已成立定理直接调用；若讨论条件推论须显式注明依赖该猜想。',
        'An unproved conjecture cannot be applied as an established theorem; any downstream uses must be explicitly marked conditional.',
        '不要把未证猜想当作已证定理使用；仅限介绍有文献依据的条件推论，并明确标注“在假设该猜想成立的前提下”。',
        'Do not apply the conjecture as proved; discuss only sourced conditional consequences explicitly marked as assuming the conjecture.',
      ),
    },
    overrides: {
      form: {
        title: p('猜想陈述与否定形式', 'Conjecture statement and negation'),
        summary: p('写出可判定真假的精确陈述及其逻辑否定，明确标明其未证状态。', 'Write a precise testable statement and its logical negation, clearly marking its unproved status.'),
      },
    },
  },
  problem: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'attempts', 'next_steps',
      'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'attempts', 'next_steps', 'evidence'],
    unsuitable: {
      argument: unsuitable(
        '开放或待研究问题不应要求编造完整解答；请用「已有方法与首个障碍」「当前进展与可检验下一步」。',
        'An open or active problem should not pressure the model to invent a full solution; use “Existing methods and first obstruction” and “Current progress and checkable next steps”.',
        '不要编造未解问题的完整解答；此处仅限推导局部进展、弱化情形结论或分析受阻原因。',
        'Do not invent a complete solution to an unresolved problem; limit reasoning to partial progress, weakened variants or obstruction analysis.',
      ),
      applications: unsuitable(
        '尚未解决的问题通常没有现成可调用的直接工具应用。',
        'An unresolved problem does not yet supply an established tool for direct applications.',
        '仅说明该问题若获解决将关联哪些下游课题，不要把未确立的解当作已知结论调用。',
        'Describe only which downstream questions a solution would affect without invoking an unresolved answer as established.',
      ),
    },
    overrides: {
      form: {
        title: p('问题规格、约束与成功标准', 'Problem specification, constraints and criteria'),
        summary: p('写明已知条件、允许操作、约束范围与判定问题获解的标准。', 'Specify givens, allowed moves, constraints and what counts as a valid solution.'),
      },
    },
  },
  representation: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'construction', 'intuition',
      'form', 'correspondence', 'transport_check',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'intuition', 'form', 'correspondence', 'transport_check', 'evidence'],
    unsuitable: {
      argument: unsuitable(
        '局部表征与类比不能代替严格证明，也不能默认对应是双射或同构；请用「对应规则：保留与丢失」「两端操作对照与失效边界」。',
        'A partial representation or analogy cannot replace rigorous proof or assume isomorphism; use “Correspondence: preserved and lost” and “Operation transport and failure limits”.',
        '局部表征或类比不能代替证明；此处仅限核对具体运算在两端是否一致，若声称双射、同构或等价须单独给出证明。',
        'Do not treat a partial representation or analogy as proof; verify specific operations on both sides and prove any claimed bijection or isomorphism separately.',
      ),
    },
    overrides: {
      form: {
        title: p('两端对象与映射规格', 'Both sides and mapping specification'),
        summary: p('写明原对象、表征对象以及对应映射的定义域、方向与适用范围。', 'Specify the original object, representation, mapping domain, direction and scope.'),
      },
    },
  },
  theory: {
    available: [
      'overview', 'background', 'prerequisites', 'introduction', 'intuition',
      'form', 'core_map', 'main_chain',
      'applications', 'connections', 'mistakes', 'summary', 'review', 'evidence', 'references',
    ],
    coreDefaults: ['overview', 'background', 'form', 'core_map', 'main_chain', 'connections', 'references', 'evidence'],
    unsuitable: {
      construction: unsuitable(
        '理论综述面向整体结构与主问题，不宜展开成单一概念的细部构造链；请用「核心对象与结果全景」。',
        'A theory overview organizes a whole landscape rather than one concept’s detailed construction chain; use “Map of core objects and results”.',
        '仅从整体层面交代核心概念引入的先后脉络，不展开单一定义的细部演化步骤。',
        'Keep developmental remarks at the theory level without expanding one isolated definition’s construction steps.',
      ),
      argument: unsuitable(
        '理论综述不宜写成单条定理的长篇完整证明；请用「主干推导链与学习次序」核对接口并定位引用。',
        'A theory overview should not read like one monolithic proof; use “Main derivation chain and learning order” to audit interfaces and cite heavy results.',
        '不要把综述写成某条单一定理的完整证明；此处仅限核对主干推导链的前提与结论衔接，重定理给出具体引用位置。',
        'Do not turn the overview into a full proof of one theorem; check premise-to-conclusion handoffs along the main chain and cite major results precisely.',
      ),
    },
    overrides: {
      form: {
        title: p('综述范围与基本语言', 'Scope and basic language'),
        summary: p('界定综述涵盖与排除的范围、基础语言、通用记号约定及核心问题。', 'Bound included and excluded scope, base language, shared conventions and the central problem.'),
      },
    },
  },
};

/**
 * 发明模式开启时，为关键章节补充假想初创者视角下的精确要求：
 * 围绕“无冗余的已有研究资产 → 跨时代/跨学科问题汇合的明确需求 → 不得不构造该对象”展开。
 */
const INVENTION_CHAPTER_ADDONS: Record<string, Pair> = {
  background: p(
    '按假想初创者手头已有的研究资产列出最小背景（已知对象、运算与结论），每项都须在后文用到，删去无关铺垫。',
    'List the minimal setting as the hypothetical founder’s existing research assets (known objects, operations and facts), keeping only items used later.',
  ),
  prerequisites: p(
    '将前置知识整理为初创者当时可用的研究资产，逐项对应到后续推导步骤，不保留与目标需求无关的条目。',
    'Organize prerequisites as the founder’s available research assets tied directly to downstream steps, omitting anything unrelated to the target need.',
  ),
  introduction: p(
    '站在假想初创者角度，可整合跨时代、跨分支或跨学科的问题（真实历史作参考并与教学重构区分），说明手头已有资产为何不够用，以及这些问题如何共同指向一个明确需求。',
    'From the founder’s viewpoint, integrate relevant problems across eras, branches or disciplines (using real history as reference separated from reconstruction) to show where existing assets fall short and converge on one clear need.',
  ),
  construction: p(
    '从已有研究资产出发尝试直接解决该需求，逐步指出旧方案无法仅靠局部修改满足需求的原因，推导出新对象必须具备的各条结构条件，使读者看清为何不得不构造出它。',
    'Start from existing assets to address the need, show why minor adjustments to old tools fail, and derive each structural clause so it is clear why constructing this object becomes unavoidable.',
  ),
  form: p(
    '使规范表述中的每个符号与条件都能对应前文初创者所面临的具体需求，不出现无来由的限制条款。',
    'Ensure every symbol and condition in the formal statement answers a specific requirement identified earlier, with no unmotivated clauses.',
  ),
  properties: p(
    '优先验证该对象满足初创者最初提出的核心需求，再列出由此自然导出的直接性质。',
    'Verify first that the constructed object fulfills the founder’s core requirements, then derive immediate accompanying properties.',
  ),
  argument: p(
    '保持初创者由已有研究资产与目标缺口双向推导的顺序，先交代关键构造的约束来源，再给出完整正向证明。',
    'Follow the founder’s reasoning from available assets and the target gap to motivate key constructions before giving the clean forward proof.',
  ),
  summary: p(
    '简明归纳“已有研究资产 + 明确需求 → 为何不得不构造该对象”的逻辑链条，便于读者合上笔记后独立重推。',
    'Summarize concisely how the minimal research assets and explicit need require this construction so the reader can reconstruct it independently.',
  ),
};

export function inventionChapterAddon(chapterId: string): Pair | undefined {
  return INVENTION_CHAPTER_ADDONS[chapterId];
}

function mergePair(first: Pair, second?: Pair): Pair {
  if (!second) return first;
  return { zh: first.zh + '\n' + second.zh, en: first.en + '\n' + second.en };
}

const baseOrder = new Map(WRITING_SECTIONS.map((section, index) => [section.id, index]));

function resolveChapter(typeId: WritingType, id: string, unsuitableSpec?: UnsuitableSpec): ChapterSpec {
  const blueprint = TYPE_BLUEPRINTS[typeId] ?? TYPE_BLUEPRINTS.generic;
  const role = roles[typeId];
  const base = ALL_CHAPTERS[id];
  const override = blueprint.overrides?.[id];
  let core = override?.core ?? base.core;
  if (!override?.core && role) {
    if (id === 'form') core = mergePair(core, role.form);
    if (id === 'argument') core = mergePair(core, role.argument);
  }
  if (override?.appendCore) core = mergePair(core, override.appendCore);
  return {
    ...base,
    title: override?.title ?? base.title,
    summary: override?.summary ?? base.summary,
    core,
    detail: override?.detail ?? base.detail,
    directives: override?.directives ?? base.directives,
    custom: override?.custom ?? base.custom ?? false,
    ...(unsuitableSpec ? { unsuitable: unsuitableSpec } : {}),
  };
}

export function chaptersForType(typeId: WritingType): ChapterSpec[] {
  const blueprint = TYPE_BLUEPRINTS[typeId] ?? TYPE_BLUEPRINTS.generic;
  return blueprint.available.map(id => resolveChapter(typeId, id));
}

export function unsuitableChaptersForType(typeId: WritingType): ChapterSpec[] {
  const blueprint = TYPE_BLUEPRINTS[typeId] ?? TYPE_BLUEPRINTS.generic;
  const entries = Object.entries(blueprint.unsuitable ?? {});
  entries.sort(([a], [b]) => (baseOrder.get(a) ?? 999) - (baseOrder.get(b) ?? 999));
  return entries.map(([id, spec]) => resolveChapter(typeId, id, spec));
}

export function allChaptersForType(typeId: WritingType): ChapterSpec[] {
  const result = [...chaptersForType(typeId)];
  for (const item of unsuitableChaptersForType(typeId)) {
    const targetOrder = baseOrder.get(item.id) ?? 999;
    const insertAt = result.findIndex(existing => {
      const existingOrder = baseOrder.get(existing.id);
      if (existingOrder !== undefined) return existingOrder > targetOrder;
      return existing.group > item.group;
    });
    if (insertAt < 0) result.push(item);
    else result.splice(insertAt, 0, item);
  }
  return result;
}

export function defaultChapterIds(
  typeId: WritingType,
  depth: WritingDepth,
  noteType?: WritingType | 'selected',
  invention = false,
): string[] {
  const blueprint = TYPE_BLUEPRINTS[typeId] ?? TYPE_BLUEPRINTS.generic;
  const baseDefaults = depth === 'deep'
    ? (blueprint.deepDefaults ?? blueprint.available)
    : [...blueprint.coreDefaults];
  // “定义的动机与构造” and Invention mode include introduction/construction whenever suitable for this type.
  const extras = noteType === 'definition' || invention ? ['introduction', 'construction'] : [];
  const chosen = new Set([...baseDefaults, ...extras]);
  return blueprint.available.filter(id => chosen.has(id));
}

export function validateBlueprints(): string[] {
  const problems: string[] = [];
  for (const type of WRITING_TYPES) {
    const blueprint = TYPE_BLUEPRINTS[type.id];
    if (!blueprint) {
      problems.push(`Missing blueprint: ${type.id}`);
      continue;
    }
    const availableSet = new Set<string>();
    for (const id of blueprint.available) {
      if (!ALL_CHAPTERS[id]) problems.push(`Unknown chapter ${id} in ${type.id}`);
      if (availableSet.has(id)) problems.push(`Duplicate chapter ${id} in ${type.id}`);
      availableSet.add(id);
    }
    const unsuitableMap = blueprint.unsuitable ?? {};
    const unsuitableSet = new Set<string>();
    for (const [id, spec] of Object.entries(unsuitableMap)) {
      if (!ALL_CHAPTERS[id]) problems.push(`Unknown unsuitable chapter ${id} in ${type.id}`);
      if (availableSet.has(id)) problems.push(`Chapter ${id} in both available and unsuitable for ${type.id}`);
      if (CORE_SECTIONS.includes(id)) problems.push(`Core chapter ${id} cannot be unsuitable in ${type.id}`);
      unsuitableSet.add(id);
      for (const locale of ['zh', 'en'] as const) {
        if (!spec.reason[locale]?.trim()) problems.push(`Missing unsuitable reason.${locale} for ${type.id}/${id}`);
        if (!spec.guardrail[locale]?.trim()) problems.push(`Missing unsuitable guardrail.${locale} for ${type.id}/${id}`);
      }
    }
    for (const base of WRITING_SECTIONS) {
      if (!availableSet.has(base.id) && !unsuitableSet.has(base.id)) {
        problems.push(`Base section ${base.id} silently omitted in ${type.id}`);
      }
    }
    for (const coreId of CORE_SECTIONS) {
      if (!availableSet.has(coreId)) problems.push(`Missing core chapter ${coreId} in ${type.id}.available`);
      if (!blueprint.coreDefaults.includes(coreId)) problems.push(`Missing core chapter ${coreId} in ${type.id}.coreDefaults`);
    }
    for (const id of blueprint.coreDefaults) {
      if (!availableSet.has(id)) problems.push(`coreDefault ${id} not in ${type.id}.available`);
    }
    for (const chapter of allChaptersForType(type.id)) {
      const directiveIds = new Set<string>();
      for (const locale of ['zh', 'en'] as const) {
        if (!chapter.title[locale]?.trim()) problems.push(`Missing title.${locale} for ${type.id}/${chapter.id}`);
        if (!chapter.summary[locale]?.trim()) problems.push(`Missing summary.${locale} for ${type.id}/${chapter.id}`);
        if (!chapter.core[locale]?.trim()) problems.push(`Missing core.${locale} for ${type.id}/${chapter.id}`);
        if (!chapter.detail[locale]?.trim()) problems.push(`Missing detail.${locale} for ${type.id}/${chapter.id}`);
      }
      if (!chapter.directives.length) problems.push(`No directives for ${type.id}/${chapter.id}`);
      for (const option of chapter.directives) {
        if (directiveIds.has(option.id)) problems.push(`Duplicate directive ${option.id} in ${type.id}/${chapter.id}`);
        directiveIds.add(option.id);
        for (const locale of ['zh', 'en'] as const) {
          if (!option.label[locale]?.trim()) problems.push(`Missing directive label.${locale} for ${type.id}/${chapter.id}/${option.id}`);
          if (!option.prompt[locale]?.trim()) problems.push(`Missing directive prompt.${locale} for ${type.id}/${chapter.id}/${option.id}`);
        }
      }
    }
  }
  return problems;
}
