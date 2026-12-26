import type { WritingType } from '../../../shared/writing-template.mjs';

const line = (zh: string, en: string) => ({ zh, en });
type Line = ReturnType<typeof line>;

// The aim guides the whole note. Detailed instructions belong only to the turn that needs them.
export const roles = {
  generic: {
    aim: line('先明确读者的核心任务：辨认并构造对象、判断命题成立范围，还是掌握一项操作。围绕旧工具在何处受阻、新工具解决什么问题组织全文。', 'Clarify the reader’s task first: constructing an object, judging a claim’s scope, or performing an operation. Organize the note around where existing tools stall and what the new tool resolves.'),
    form: line('区分用法约定与需要证明的命题。混合主题写明各部分的依赖顺序；尚未核对的环节指出具体缺少的依据。', 'Separate conventions from claims requiring proof. For mixed topics, state how the parts depend on one another and identify any missing check.'),
    argument: line('把论证放在最关键、最易出错的一步。若只涉及约定，检验它能否一致地处理开头提出的问题。', 'Focus justification on the decisive step. For conventions, check that they handle the opening problem consistently.'),
  },
  definition: {
    aim: line('让读者合上笔记后，能从原问题与已有工具重新提出这个定义，说明每条条件保留和排除什么，并判断陌生对象是否满足定义。', 'Help the reader reconstruct the definition from the problem and existing tools, explain what each condition preserves or excludes, and decide unfamiliar cases.'),
    form: line('逐条分析定义条件的作用：保留了哪项性质，删去后会纳入什么反例或使哪步运算失去意义。用仅差一条条件的例与非例划出边界，区分约定、实质限制、冗余和待查。', 'Analyze each condition: what property it preserves and what counterexample or ill-formedness appears if it is dropped. Mark boundaries with examples and non-examples differing by one condition; distinguish conventions, constraints, redundancies and open checks.'),
    argument: line('定义本身无须证明。若借构造、商结构或泛性质定义对象，核对存在性、取值范围与代表元无关性；声称唯一时说明按相等、唯一同构还是同构比较。否则直接推导核心性质。', 'A definition needs no proof. For constructions, quotients or universal properties, check existence, target domain and independence of representatives, qualifying uniqueness by equality or isomorphism. Otherwise derive key consequences.'),
  },
  theorem: {
    aim: line('让读者看清联合假设如何共同克服原有困难、关键推理步骤由哪些约束决定，并能识别缺少假设时的误用。', 'Show how the joint hypotheses overcome the obstacle, which constraints determine the key step, and how to recognize misuse when a premise fails.'),
    form: line('写清论域、量词顺序、联合假设与结论。说明结论比直觉多保证了什么（如存在性、唯一性、一致性或定量估计），标出未获支持的加强版或逆命题。', 'State domain, quantifier order, joint hypotheses and conclusion. Specify what the conclusion guarantees beyond intuition and note unsupported strengthenings or converses.'),
    argument: line('从结论倒推需控制的量，从假设正推可用条件，在交汇处说明关键引理或辅助对象由哪些约束决定；再写出正向证明，标明每条重要假设的调用位置。', 'Work backward from the conclusion to what needs control and forward from the hypotheses, deriving any lemma or auxiliary object from its required constraints; then give a forward proof marking where each key assumption is used.'),
  },
  axiom: {
    aim: line('让读者看清该公理在给定理论中纳入和排除了哪些结构，以及改动或删去它会导向什么不同理论。', 'Show which structures the axiom admits or excludes in the theory, and what alternative settings arise when it is modified or omitted.'),
    form: line('固定形式语言、背景公理与原始符号，区分单句与公理模式，区分原始符号与定义符号，不把采用公理写成普遍真理。', 'Fix the language, background axioms and primitive symbols; distinguish sentences from schemas and primitives from defined symbols without treating adoption as universal truth.'),
    argument: line('用具体模型检验背景公理与本公理的真假。讨论独立性或相容性时写明元理论假设，区分模型满足、理论可证与约定采用。', 'Use models to check the background axioms and this axiom. State metatheoretic assumptions for independence or consistency, separating model satisfaction, provability and adoption.'),
  },
  property: {
    aim: line('让读者明确要判断哪个对象的什么参数性质、用什么判据检验最直接、哪些构造与映射保持该性质，以及如何识别近似却不满足的对象。', 'Identify the bearer and parameters of the property, direct tests for checking it, operations preserving it, and near misses that fail.'),
    form: line('将性质写成带参数的谓词，分开“满足性质的定义”“判定满足的充分/必要/充要条件”和“某对象满足该性质的命题”。', 'Write the property as a parameterized predicate, separating its definition, sufficient/necessary/equivalent tests, and proved claims about specific objects.'),
    argument: line('按判据逐项核对。声称变换保持性质时跟踪变换前后的对象与参数；反驳保持性须给出变换前满足、变换后不满足的实例，不能只给普通非例。', 'Check each clause of the criterion. Track object and parameters across transformations; refuting preservation requires an instance satisfying the property before the map and failing after.'),
  },
  corollary: {
    aim: line('让读者看清哪一步代入、限制或组合把当前问题化归为上游结果，以及记住该推论能省去哪些重复推理。', 'Show which substitution, restriction or combination reduces the problem to the parent result and what repeated reasoning the corollary saves.'),
    form: line('列出所用的上游命题版本与本推论陈述，指明哪些量被固定、替换或限制，以及结论因此如何具体化。', 'State the parent result alongside the corollary, specifying what is fixed, substituted or restricted and how the conclusion specializes.'),
    argument: line('将当前条件代入上游命题，逐项核对上游前提，写出代入结果并补足到目标的最后一步；若用到额外引理须单独说明。', 'Substitute the current data, verify every premise of the parent result, write out the specialized claim and complete the final step, noting any extra lemma.'),
  },
  exercise: {
    aim: line('让读者面对同类问题时能从题面条件选出第一步，理解路线成败的原因，并知道何时调整方向。', 'Enable the reader to choose an initial move from problem cues, understand why a route works or stalls, and know when to change approach.'),
    form: line('保留原题全部限制、目标（如求全部解、最值或存在性）和可用工具范围。先借特殊值、低维或极端情形观察线索。', 'Preserve all constraints, target requirements and allowed tools. Check special values, low dimensions or extreme cases first for cues.'),
    argument: line('先给渐进提示再说明路线依据。推导中区分等价变形与单向蕴含，最后回代原题检查定义域、增根、漏解与退化情形；未解处标清具体障碍。', 'Give progressive hints before motivating the route. Distinguish equivalences from one-way implications, check candidates and edge cases against the original problem, and pinpoint any unresolved step.'),
  },
  technique: {
    aim: line('把解答中不易想到的一步拆解为可识别的触发特征、规范操作步骤、合法条件与适用边界。', 'Break down a non-obvious solution step into recognizable triggers, explicit operations, validity conditions and scope limits.'),
    form: line('并排写出操作前后的关键两行式子，指出原式中触发该操作的结构、操作后生成的目标结构，以及合法执行所需的条件。', 'Display the key lines before and after the operation side by side, identifying the triggering structure, target structure produced, and required legality conditions.'),
    argument: line('完整演算关键步骤，逐行说明等价性、不等号方向或误差界。再改动一个条件检验失灵位置、改换方法的信号与替代手段。', 'Work through the step line by line, tracking equivalence, inequality direction or error bounds. Vary one condition to show where it fails, when to switch approach and what alternative applies.'),
  },
  object: {
    aim: line('让读者能由给定数据构造该具体对象、完成典型运算，并在更换坐标或表示后辨认出同一对象。', 'Enable the reader to build the object from its data, carry out representative calculations, and recognize it across different presentations.'),
    form: line('给出底层集合或数据、附加结构与允许运算。区分改变对象本身的参数与仅改变坐标或代表元的选择，说明按什么关系认定同一对象。', 'Specify underlying data, extra structure and operations. Separate parameters changing the object from coordinate or representative choices, stating the notion of sameness.'),
    argument: line('验算该对象满足定义约束并完成一项代表性计算。更换表示后验证相关量保持良定义；使用不变量区分对象前先说明其同构不变性。', 'Verify defining constraints and perform a representative computation. Check well-definedness across presentations, justifying invariance before using an invariant to separate objects.'),
  },
  notation: {
    aim: line('让读者遇到该记号时能准确展开其数学含义与隐含参数，并能核对不同教材写法是否同义。', 'Let the reader unpack the symbol’s exact meaning and implicit parameters, and reconcile conventions across texts.'),
    form: line('写清输入输出类型、作用域、绑定变量与默认省略参数。将含此记号的典型式子完全展开，并给出另一常见约定的对应写法。', 'State input/output types, scope, bound variables and implicit parameters. Expand a typical expression completely and translate it into another common convention.'),
    argument: line('通过具体代入检验不同约定是否同义；若左右作用、正负号、上下标或复合次序不同，用一项简短计算展示差别。', 'Check whether conventions agree by explicit substitution; where actions, signs, indices or composition order differ, exhibit the difference with a short calculation.'),
  },
  construction: {
    aim: line('让读者由输入原料和目标性质逐步完成构造，并分清哪些中间选择不会改变最终对象。', 'Guide the reader to build the object from inputs and target properties while seeing which intermediate choices leave the result unchanged.'),
    form: line('列明输入、目标性质与构造规则，区分可任意选取的步骤、必须满足的相容条件与需另证存在性的选择。', 'Specify inputs, target properties and construction rules, separating free choices, compatibility conditions and choices requiring an existence proof.'),
    argument: line('逐项验证每步可行、输出满足目标且不依赖代表元。若仅在同构意义下唯一，构造比较映射并核对保持结构，不随意声称典范唯一。', 'Verify feasibility, target properties and independence of representatives. For uniqueness up to isomorphism, construct the comparison map and verify structure preservation without assuming canonicity.'),
  },
  proof: {
    aim: line('还原关键步骤的发现过程，使读者看清核心构造如何由目标与已知条件共同决定，并能独立重建证明。', 'Reconstruct how the key step is found from the interplay of goal and hypotheses so the reader can rebuild the proof independently.'),
    form: line('明确待证命题、开放假设、可引用结论以及各临时假设的作用域，避免隐式引入前提或遗漏假设解除。', 'Fix the target statement, open assumptions, cited results and the scope of temporary hypotheses so no premise is smuggled in or left undischarged.'),
    argument: line('分开“寻找思路的推理”与“正向验证的证明”：先列出关键构造须同时满足的约束，再写出完整正向论证并确认所有临时假设均已解除。', 'Separate proof discovery from verification: list the simultaneous constraints on the key construction, then give a self-contained forward proof discharging every temporary assumption.'),
  },
  example: {
    aim: line('在可复算的具体实例中逐条展示抽象条件的具体形态，并区分定义要求的特征与该例偶然具有的便利性质。', 'Make each abstract condition concrete in a reproducible instance while separating required features from incidental conveniences of the example.'),
    form: line('指明本例对应的精确定义或命题，给出足以重建对象的数据，标出哪些设定来自定义要求、哪些仅便于计算。', 'Identify the exact definition or claim illustrated, supply reproducible data, and distinguish defining requirements from convenient choices.'),
    argument: line('代入数据逐项核对条件并算出目标现象；再改动一项非本质设定重新检验，区分可推广的现象与本例巧合。', 'Check every condition with the data until the phenomenon appears; vary one incidental feature to separate generalizable behavior from coincidence.'),
  },
  counterexample: {
    aim: line('调查删去或放宽某条假设后结论是否成立，如实区分反例成立、条件冗余、条件相依、语句失义或尚未确定。', 'Investigate weakening a premise, distinguishing counterexamples, redundancy, interdependence, loss of meaning and unresolved cases honestly.'),
    form: line('并列原命题与仅改动目标条件后的命题，先检查新句子是否有意义，再将其否定写到量词与见证对象层面。', 'Place original and modified claims side by side, check well-formedness, and push negation down to quantifiers and the required witness.'),
    argument: line('从结论失效所需条件反推候选对象，逐项核对所有保留前提并算出结论失效的具体见证。若保留前提已推出被删条件则给出推导；未找到反例时如实说明已核查范围，不据此宣布冗余。', 'Work backward from failure to a candidate, check every retained premise, and exhibit the failure witness. Prove redundancy when implied; report checked bounds without claiming redundancy from an incomplete search.'),
  },
  algorithm: {
    aim: line('让读者能用小输入手算完整运行过程，并清楚终止性、正确性、复杂度或误差保证各自依赖什么前提。', 'Let the reader trace a small input by hand and understand the assumptions behind termination, correctness, complexity or error bounds.'),
    form: line('写清输入域、输出规格、执行步骤、停止判据与算术模型；近似算法须定义误差度量、容差与收敛前提。', 'Specify input domain, output specification, steps, stopping rule and arithmetic model; for approximations, define error measure, tolerance and convergence conditions.'),
    argument: line('用小输入跟踪变量状态。分开论证终止性（如严格递减量）与正确性（如循环不变量或归纳）；复杂度注明规模与运算模型，误差界注明成立条件与失效边界。', 'Trace states on a small input. Prove termination separately from correctness; anchor complexity to input size and operation model, and error bounds to explicit assumptions.'),
  },
  conjecture: {
    aim: line('划清已有证据到达的范围、已证特例与一般情形之间的障碍，以及怎样的结果会证伪或修正该猜想。', 'Delimit how far current evidence reaches, the obstacle between proved cases and full generality, and what finding would refute or revise the conjecture.'),
    form: line('写出可判真假的精确陈述及其否定，分开已证特例、有限计算支持、启发理由与尚未解决的部分。', 'Give a precise testable statement and its negation, separating proved special cases, bounded computation, heuristics and open cases.'),
    argument: line('不编造完整证明：只论证确有依据的子命题，指出推向一般情形缺少的步骤，给出有判别力的检验范围，不把有限验证写成一般证明。', 'Never fabricate a full proof: prove only justified subclaims, pinpoint the missing step to generality, suggest discriminating tests, and keep finite checks distinct from proof.'),
  },
  problem: {
    aim: line('围绕尚未解决的核心困难组织已有方法，说明现有工具各自停在哪一步、新概念解决了哪部分以及后续可检验方向。', 'Organize available methods around an unresolved difficulty, showing where existing tools stop, what newer concepts resolve and what testable steps remain.'),
    form: line('写清已知条件、允许操作、约束与解的判据，区分存在性、求解、分类与最优任务；公开进展与个人疑问分别标注。', 'Specify givens, permitted operations, constraints and solution criteria, separating existence, computation, classification and optimality; mark sourced progress separately from personal questions.'),
    argument: line('在最简非平凡情形上试用已有方法，定位第一个实质障碍并说明原因；交代新工具解决的范围，保留未解部分与下一步检验方案。', 'Test existing methods on the simplest non-trivial case, locate and explain the first real obstruction, state what new tools resolve, and keep open parts with a checkable next step.'),
  },
  representation: {
    aim: line('让读者借助另一表示做推理与计算，同时清楚哪些结构被保留、哪些信息丢失、哪些结论不能直接搬回原对象。', 'Enable reasoning in another representation while keeping clear what structure is preserved, what information is lost and what cannot be transported back.'),
    form: line('写明两端对象、对应规则与映射方向，分别列出保留的关系、丢失的信息、可否逆向还原以及仅属启发类比的部分。', 'Specify both sides, the correspondence rule and direction, listing preserved relations, lost information, invertibility and informal analogies separately.'),
    argument: line('在两端分别执行同一核心操作并核对结果。由表征得到的猜测须回原对象验证；若映射多对一，说明被合并差异对推理的限制。', 'Carry out the same operation on both sides and compare. Verify representational guesses on the original object and explain reasoning limits when distinct objects map to one representation.'),
  },
  theory: {
    aim: line('以代表性主问题串联理论中的核心对象与主要定理，区分各结果解决的困难层次，并分开逻辑依赖顺序与学习顺序。', 'Connect core objects and major theorems through a central problem, showing which difficulty each result addresses and separating logical dependence from learning order.'),
    form: line('界定综述范围、基本语言与约定。按主问题组织核心对象与命题，逐项标明定义依赖、推导、特例或类比关系。', 'Bound scope, language and conventions. Organize selected objects and results around the central problem, labeling definitional dependence, deduction, specialization and analogy.'),
    argument: line('沿一条主干推导链逐段核对前提与结论，其余重要定理给出准确定位引用；区分数学上不可省的逻辑先后与便于理解的学习次序。', 'Audit premises and conclusions along one main derivation chain while citing other major results precisely; distinguish logical necessity from pedagogical order.'),
  },
} satisfies Record<WritingType, { aim: Line; form: Line; argument: Line }>;

function section(group: number, core: Line, detail: Line) {
  return { group, core, detail };
}

export const sections: Record<string, ReturnType<typeof section>> = {
  overview: section(1,
    line('首行用「> 一句话：」写明对象是什么、针对什么问题、使哪项推理或计算成为可能，不写“本文介绍……”；次行给出准确的学科、主题与类型标签。', 'Start with “> In one sentence:” stating what the object is, which problem it addresses and what reasoning or calculation it enables; put subject, topic and type tags on the next line.'),
    line('随后给一道无需新术语即可尝试的具体小问题，写明已知量、目标和判据，让读者在看正式定义前先试一步。', 'Follow with a concrete problem using no unintroduced terms, giving data, goal and success criterion so the reader can try a step first.')),
  background: section(1,
    line('按无冗余原则给出所需的最小数学环境：固定论域、对象类型、参数与记号含义；会影响结论真假的约定差异须明确交代本篇取法。', 'Specify the minimal non-redundant setting: domain, types, parameters and notation; state explicitly which convention is chosen whenever alternatives change conclusions.'),
    line('标明各量的给定先后与依赖关系。不同教材记号或约定有分歧时，用同一式子写出互译方式并指出哪些结论会随之改变。', 'State the order in which quantities are fixed and their dependencies. Translate competing textbook conventions on one expression and note affected conclusions.')),
  prerequisites: section(1,
    line('只列缺少就无法读懂本篇的前置知识，不堆砌无关背景；每条注明首次使用的位置，并用一句话补足所需含义。', 'List only prerequisites indispensable to this note without extra padding; state where each is first used and add a one-sentence reminder.'),
    line('分开“理解问题”“读懂陈述”“读懂证明”所需的前置；能用简短例子就地说明的直接说明，辅助与拓展内容另列并标明初读可跳过。', 'Separate prerequisites for understanding the problem, reading the statement and following the proof; explain small gaps in place and mark optional items safe to skip at first.')),
  introduction: section(2,
    line('取一个具体可算的原型问题，用已有方法推演到首次受阻之处，指出受阻原因（语言无法刻画、计算代价过高、运算不封闭或无法区分两类对象），再将该障碍转化为新对象须满足的要求。', 'Take a concrete computable problem, push existing methods to their first real obstruction, identify its cause (expressiveness, cost, lack of closure or failure to distinguish cases), and turn it into requirements for the new object.'),
    line('若有来自其他分支或学科的独立需求也指向此处，说明它们在哪个数学要求上汇合。严格区分有出处的史实与现代教学重构，不把事后整理写成历史必然。', 'When an independent problem from another branch or field leads here, pinpoint the shared mathematical requirement. Distinguish sourced history from pedagogical reconstruction.')),
  construction: section(2,
    line('从自然的初步尝试出发检验原型问题，算到它失效的具体步骤；并排写出修改前后的关键式子，说明每次增补或调整解决了什么漏洞、保留了什么性质，直至得到规范形式。', 'Start from a natural first candidate on the prototype problem, compute where it fails, and show before/after expressions for each refinement—explaining what flaw it fixes and what property it keeps—up to the standard form.'),
    line('交代每次修改带来的收益与新增限制；若有竞争定义或不同方案，在同一例子上比较优劣。缺少可靠中间形态时直接解释现行条件的设计理由，不虚构演化阶段。', 'Note the gain and cost of each modification, comparing competing designs on the same example. If no intermediate form is warranted, explain the design rationale directly without inventing stages.')),
  intuition: section(2,
    line('给出具体可检验的几何、代数或操作表征，不要空泛比喻：写明表征中的要素分别对应形式定义中的哪些符号与关系，在主例中改变一个参数先作预测，再经计算核对并说明省去了哪步工作。', 'Give a concrete geometric, algebraic or operational model without vague metaphors: map its elements to formal symbols, vary one parameter to make a prediction, verify by calculation and state what work it saves.'),
    line('举一个外观相近但该直观不再适用的邻近情形，指出直观暗中依赖的额外假设，以及何时应停下类推、回到严格定义核查。', 'Provide a close variant where the intuitive model misleads, expose its implicit assumption, and state the cue to stop extrapolating and check the definition.')),
  form: section(3,
    line('先用平实语言概括数学含义，再给出规范形式；按量词先后逐层读回公式，写明每个符号的指代与依赖关系，使新符号都能对应前文提出的需求。', 'Summarize the meaning in plain language before giving the standard form; read formulas back in quantifier order with clear referents and dependencies tied to earlier needs.'),
    line('指出最易误读之处（如量词换序、开闭边界或隐含依赖）并与正确读法对照。若有重要等价形式，写明共同前提、双向推导依据及各自适用的场景。', 'Contrast the most common misreading (such as swapped quantifiers or boundary conventions) against the exact meaning. For equivalent forms, state shared hypotheses, two-way justification and best use cases.')),
  argument: section(4,
    line('先用一句话概括核心思路（把原问题化归为什么可解任务），再写出可逐行核对的推理；标明关键假设的使用位置，引用外部结论时逐项核对其前提。', 'Summarize the core idea in one sentence, then give line-by-line checkable reasoning; mark where key assumptions enter and verify every premise of cited results.'),
    line('在易跳步的关键转折处补齐中间推导或小引理；区分“本证法用到了某条件”与“缺少该条件结论不成立”。仅在第二种证法机制不同时比较优劣，最后核对结论量词与原目标一致。', 'Fill in hidden steps at delicate transitions and distinguish what this proof uses from what the claim strictly needs. Compare an alternative proof only if its mechanism differs, and check final quantifiers against the target.')),
  applications: section(5,
    line('选一个能体现该工具实际作用的具体问题：先指出旧方法受阻或繁琐的步骤，再把题目条件逐项对应到适用前提，得出结果并独立核验。', 'Solve a concrete problem showing the tool’s value: point out where older methods stall or grow cumbersome, match problem data to required premises, apply the result and verify independently.'),
    line('写清“原题数据 → 数学前提 → 所得结论 → 原题解释”的完整对应；若有间接用途，说明它提供什么中间结论供下游定理使用，跨学科应用须写明建模假设。', 'Trace problem data → formal premises → mathematical result → original interpretation; for indirect uses, identify the intermediate output used downstream and state modeling assumptions in applied settings.')),
  connections: section(5,
    line('选易混淆的相邻概念在同一实例上对比，明确它们是等价、单向蕴含、特例还是局部类比，并给出判别依据或分界例。', 'Compare confusable neighbouring concepts on the same example, stating whether the relation is equivalence, one-way implication, specialization or partial analogy with clear evidence.'),
    line('向下用更基础的语言重述核心内容；向上若属于某一般理论的特例，写明代入哪些参数或结构可还原本例。推广时每次只放宽一条条件，追踪结论如何相应减弱。', 'Restate the core claim in more basic terms and, when applicable, specialize a broader theory explicitly back to this case. Generalize one condition at a time while tracking how the conclusion weakens.')),
  mistakes: section(5,
    line('列出一条常见误解：先指出使它看似合理的正确事实，再定位第一步无效推理，并用最小改动给出正确表述。', 'State a common misconception: identify the true fact that makes it look plausible, pinpoint the first invalid step, and give the minimal corrected statement.'),
    line('给出一项能迅速检验该错误的代入、特例或极端情形，并用同一检验核对修正后的说法。个人试错仅依据用户提供的记录整理，不编造个人经历。', 'Supply a quick substitution, special case or limiting check that exposes the error and confirms the correction. Use only user-supplied records for personal attempts.')),
  summary: section(6,
    line('给核心思路起一个便于检索的简短名称，用一两句话概括它把什么原问题转化成了什么可处理任务，不重复罗列目录。', 'Give the core idea a concise searchable name and state in one or two sentences what problem it converts into what tractable task, without repeating the outline.'),
    line('回看开头的原型问题，指出现在得以解决的关键一步；将主要方法整理为“触发特征、操作步骤、适用条件与文中位置”。', 'Return to the opening problem to note the step now resolved, and summarize reusable methods by trigger, steps, validity conditions and location in the note.')),
  review: section(6,
    line('留 1–2 个合上笔记后值得重做的思考题，针对定义条件或推理关键步，附上自行核验答案的判据而不直接给出完整答案。', 'Leave 1–2 closed-book questions targeting key conditions or proof steps, providing self-check criteria rather than full answers.'),
    line('可设计“不看原文重构定义/关键步骤”“区分一对近例”或“改动单个条件判断结论是否仍成立”的问题；保留已有日期记录，不虚构复习经历。', 'Use reconstruction tasks, near-miss comparisons or single-condition perturbations; preserve any existing dated notes without inventing review history.')),
  evidence: section(7,
    line('列出支撑本篇结论的关键断言，逐条注明依据类型（定义约定、文中证明、外部文献出处、有限检验、示意例或待核实），说明当前结论成立的确切边界。', 'List load-bearing assertions and mark each basis (definition, proof in note, external citation, finite check, illustration or unverified), stating the exact verified scope.'),
    line('检查条件必要性时固定其余前提与结论，先确认删去目标条件后语句仍有意义；反例须逐项满足保留前提并违背结论，个人未解问题不写作公认公开问题。', 'When testing premise necessity, fix other premises and check meaningfulness first; counterexamples must satisfy all retained premises, and personal uncertainties must not be labeled public open problems.')),
  references: section(7,
    line('文末只列实际使用且可定位的来源，写明每条来源支撑的具体断言；作者、书名、版次、章节或页码若有缺失须如实注明，不编造文献。', 'List at the end only locatable sources actually used, matching each to the claim it supports; note any missing edition or page details without inventing citations.'),
    line('区分亲自核对的原文、转引与摘录；若仅依据本次提供的材料，按材料标题或原句定位，无外部文献时留空。', 'Distinguish directly checked originals, secondary citations and excerpts; locate user-supplied texts by heading or quote and leave empty if no external sources were used.')),
};
