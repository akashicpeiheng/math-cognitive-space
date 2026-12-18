import type { WritingType } from '../../../shared/writing-template.mjs';

const line = (zh: string, en: string) => ({ zh, en });
type Line = ReturnType<typeof line>;

// The aim guides the whole note. Detailed instructions belong only to the turn that needs them.
export const roles = {
  generic: {
    aim: line('先辨清读者要认出一个对象、判断一句话，还是学会一种操作。让主问题决定讲解顺序。', 'Decide whether the reader needs to recognize an object, assess a claim or perform an operation. Let that question organize the note.'),
    form: line('分清哪些话在约定用法，哪些话需要证明。混合主题要指明各部分的依赖关系，遇到尚不能核对的环节，点明缺什么。', 'Separate conventions from claims. For a mixed topic, relate the parts and name any missing checks.'),
    argument: line('围绕真正有争议的一步给出可复核的论证。若只有约定，检验它能否一致地用在原问题上。', 'Justify the step that needs it most. For a convention, check that it works consistently on the original problem.'),
  },
  definition: {
    aim: line('让读者合上笔记，能从原问题重新提出这个定义，并判断一个没见过的对象是否符合它。', 'Help the reader reconstruct the definition from the original problem and decide an unfamiliar case.'),
    form: line('分析每个条件的作用。它保留了什么、排除了什么？用只差一个关键特征的例与非例检验分界。区分约定、冗余和待查。', 'Analyze the role of each condition. What does it preserve or exclude? Test the boundary with closely matched examples and nonexamples. Identify conventions, redundancies and uncertainties.'),
    argument: line('定义本身无须证明。若借构造引入对象，说明它存在、结果落在指定范围且不依赖任意选择。若声称唯一，交代按相等、同构还是其他关系比较。否则从定义推出一条有用的直接后果。', 'A definition needs no proof. For a construction, check existence, the target domain and independence of choices. Qualify uniqueness by equality, isomorphism or the relevant relation. Otherwise derive a useful consequence.'),
  },
  theorem: {
    aim: line('让读者看懂在什么困难下，哪些信息合在一起足以推出什么结果，并能识别一次误用。', 'Show the obstacle, which information jointly suffices to overcome it and how to detect a misuse.'),
    form: line('写清量词、背景、联合假设与结论。说明结论比直觉多保证了什么，哪些更强的说法尚无依据。', 'State quantifiers, setting, joint hypotheses and conclusion. Identify the precise gain over intuition and any stronger claim left unsupported.'),
    argument: line('从结论倒推需要控制的量，再看假设能提供什么。在两端相遇处解释关键引理为何值得想到。正向写完证明，点明每条关键假设在哪一步被调用。', 'Work back from the conclusion to what needs control, then match it to the hypotheses. Motivate the bridging lemma and write the proof forward, locating each essential use of an assumption.'),
  },
  axiom: {
    aim: line('让读者看清一条约定把哪些结构纳入或排除在所讨论的理论之外。', 'Show which structures the axiom admits or excludes from the theory.'),
    form: line('先给语言和背景公理，区分单句与公理模式。说明哪些符号是原始的，哪些是定义的。', 'Fix the language and background axioms. Distinguish sentences from schemas and primitives from defined symbols.'),
    argument: line('用模型解释约束。若论独立性，要核对其余全部公理以及待查句在模型中的真假，并交代相对的元理论假设。区分满足性、可证性与真实性。', 'Use models to explain the constraint. For independence, check all remaining axioms, the truth values of the target and the metatheoretic assumptions. Distinguish satisfaction from provability.'),
  },
  property: {
    aim: line('让读者知道要检查谁的什么性质，哪些操作会保持它，怎样识别一个看似满足却失败的对象。', 'Identify the bearer of the property, operations preserving it and a deceptive near miss.'),
    form: line('把性质写成带参数的谓词。分开“怎样才算满足”和“这个对象确实满足”。给出可操作的判据，标清充分、必要或充要。', 'Write a predicate with parameters. Separate what qualifies from the claim that a given object qualifies. State which direction a test proves.'),
    argument: line('按判据逐项核对。若声称某变换保持性质，跟踪变换前后的对象与参数。一个非例只能说明它不满足性质，要反驳保持性还须让变换前满足。', 'Check the criterion. For preservation, track both object and parameters. A failure after transformation refutes preservation only if the initial object qualified.'),
  },
  corollary: {
    aim: line('让读者看出哪一步把眼前问题化成已经解决的问题，以及这样做省去了什么。', 'Show which move reduces this problem to a solved one and what work it saves.'),
    form: line('准确写出推论，标出上游结果的适用版本。说明哪些量被固定、替换或限制，哪些结论因此更具体。', 'State the corollary and the precise parent result. Identify what was fixed, substituted or restricted and how the conclusion specialized.'),
    argument: line('把当前数据代入上游命题，逐项匹配假设，写出代入后的结论，再补到目标所需的最后一步。若另用了实质性引理，单独说明。', 'Substitute the data, match every premise and display the resulting claim. Bridge the remaining gap to the target and identify any additional lemma.'),
  },
  exercise: {
    aim: line('让读者下次能自己选出第一步，也能判断什么时候该换路。', 'Enable the reader to choose a first move and recognize when to change course.'),
    form: line('保留原题的限制、目标、全部解的要求及允许使用的工具。先看特殊值或极端情形能提供什么线索。', 'Preserve the constraints, target, completeness requirements and allowed tools. Look for clues in special or extreme cases.'),
    argument: line('先给能继续思考的提示，再解释为何选这条路线。逐步区分等价变形和单向推导，回代检查增根、漏解与边界。未解时精确标出卡点。', 'Offer a productive hint, then motivate the route. Distinguish equivalences from implications. Check candidates, completeness and endpoints against the original problem. Locate unresolved steps.'),
  },
  technique: {
    aim: line('把解答中最难想到的一步还原为读者下次认得出的线索。', 'Turn the least obvious move into a cue the reader can recognize next time.'),
    form: line('截取操作前后的两行，指出原式中什么结构触发这一步、要制造什么结构、这样做需要哪些条件。', 'Show the lines before and after the move. Identify the trigger, the desired structure and the conditions making it legal.'),
    argument: line('亲手执行关键操作，逐行解释等价性、方向或误差。只改一个条件检验相同招法能否沿用。若失灵，指出应当停手的信号和能否补救。', 'Carry out the move, tracking equivalence, direction or error. Vary a condition to test its limits and identify a warning sign or possible repair.'),
  },
  object: {
    aim: line('让读者从给定数据重建对象，能对它做一次真实操作，也能认出换了表示的同一对象。', 'Enable reconstruction, a meaningful operation and recognition under a change of presentation.'),
    form: line('给出底层集合或数据、附加结构与允许的操作。哪些参数改变对象，哪些只改变坐标或代表元？明说按什么关系辨认同一个对象。', 'Specify the underlying data, extra structure and operations. Which parameters change the object and which only its coordinates or representative? Specify the notion of sameness.'),
    argument: line('实际验算定义中的约束。换表示后，证明所声称的量仍有意义。用不变量排除同构时，解释它为何在同构下保持。', 'Check the defining constraints and verify that stated quantities survive a change of presentation. Justify invariance before using it to rule out isomorphism.'),
  },
  notation: {
    aim: line('让读者遇到这个记号时能展开原意，也能判断两本书的写法是否表达同一件事。', 'Let readers unpack the symbol and reconcile conventions across texts.'),
    form: line('交代输入输出类型、作用域、绑定变量与默认参数。把一条含此记号的式子完全展开，再按另一常见约定译回。', 'Give input and output types, scope, bound variables and implicit parameters. Expand an expression and translate it across conventions where relevant.'),
    argument: line('逐项代入检验两种写法是否同义。若差异来自左右作用、正负号或复合方向，给出能看出差别的计算。', 'Test the translation by substitution. Reveal differences in actions, signs or composition order with a diagnostic calculation.'),
  },
  construction: {
    aim: line('让读者从原料和目标亲手构造对象，并分清过程中的选择会不会改变结果。', 'Build the object from its inputs and determine which choices affect the result.'),
    form: line('列明输入、目标性质和构造规则。区分可任选的步骤、必须满足的相容条件和需要另证存在的选择。', 'Specify inputs, target properties and the rule. Distinguish free choices, compatibility constraints and choices whose existence requires proof.'),
    argument: line('检查每步可做、输出满足目标、换代表元不影响所称结果。若只在同构意义下唯一，给出比较映射并核对所需结构，勿擅称典范。', 'Check feasibility, target properties and independence of representatives. For uniqueness up to isomorphism, construct the comparison and verify the structure. Justify any claim of canonicity.'),
  },
  proof: {
    aim: line('让读者理解证明中最突兀的一步从哪来，并能离开原稿重建论证。', 'Help the reader discover the surprising step and reconstruct the argument independently.'),
    form: line('锁定待证命题和可用结果。分清原始假设、临时假设以及每个中间目标的作用域。', 'Fix the target and available results. Track original and temporary hypotheses and the scope of intermediate goals.'),
    argument: line('把寻找证明的顺序和验证证明的顺序分开。说明关键构造同时满足哪些互相牵制的要求，再写不依赖猜测的正向证明，检查临时假设是否已解除。', 'Separate discovery from verification. Explain the competing demands on the key construction, then prove the claim forward and discharge temporary assumptions.'),
  },
  example: {
    aim: line('让读者看见抽象条件在一个可复算的实例中分别长什么样。', 'Make each abstract condition visible in a reproducible instance.'),
    form: line('先说要例示哪句话，再给可重建的数据。标明哪些特征被定义要求，哪些只是这个例子的便利。', 'Name the exact statement being illustrated. Supply reproducible data and distinguish defining features from convenient accidents.'),
    argument: line('用具体数据核对各条件，算到目标现象真正出现。改变一个偶然特征再检验，说明哪些观察有理由推广。', 'Verify the premises with the data and exhibit the phenomenon. Vary an incidental feature and identify what could reasonably generalize.'),
  },
  counterexample: {
    aim: line('调查删去或放宽一个条件后结论是否仍成立，允许条件冗余、相互依赖、语句失去意义或暂时未决。', 'Investigate weakening a premise. Allow redundancy, interactions, loss of meaning and an unresolved outcome.'),
    form: line('并列原命题与改动后的命题，只改目标条件。审查新语句是否有意义，把它的否定写到量词和见证对象这一层。', 'Set the original and modified claims side by side. Change only the target premise. Check meaning, negate the modified claim explicitly and identify the witness required.'),
    argument: line('从结论失败需要的现象反推候选对象，逐项验证其余前提，算出失败的具体见证。若其余前提已推出所删条件，给出推导。没找到反例就标明查到哪里，不能据此宣布冗余。', 'Work backwards from failure to a candidate. Check every retained hypothesis and exhibit the precise failure. Prove any claimed redundancy. An unsuccessful search leaves the question open.'),
  },
  algorithm: {
    aim: line('让读者能手算一次运行，并知道在什么条件下能相信输出。', 'Let the reader trace a run and know when its result is trustworthy.'),
    form: line('明确输入域、输出规格、步骤、停止判据及所用算术。近似算法说明误差按什么量度，容许多大。', 'Specify the input domain, output contract, steps, stopping rule and arithmetic. For approximations, define the error measure and tolerance.'),
    argument: line('用小输入跟踪状态变化。分开核查终止性与正确性。若报告复杂度，写清输入规模和成本模型。若报告误差，说明界来自哪里以及何时失效。', 'Trace the state on a small input. Check termination separately from correctness. Justify complexity in an explicit size and cost model, and specify the conditions behind error bounds.'),
  },
  conjecture: {
    aim: line('让读者看清证据最远到哪里，什么观察会迫使我们修改猜想。', 'Show where the evidence ends and what observation would force a revision.'),
    form: line('给出可判真假的精确版本并写出否定。区分已证特例、计算支持、启发来源和尚无进展的部分。', 'State a testable version and its negation. Distinguish proved cases, computational evidence, motivation and unresolved cases.'),
    argument: line('只证明有把握的子命题，指出推广所缺的一步。给出最有辨别力的检验或反例搜索范围，保留失败记录，不把有限验证写成一般证明。', 'Prove only justified subclaims, locate the missing step and propose a discriminating test. Preserve failed attempts without promoting finite checks to proof.'),
  },
  problem: {
    aim: line('沿着一个尚未解决的困难组织已有工具，让每个新概念的出现都回应前一步留下的问题。', 'Organize the tools around a difficulty, so each new idea answers a specific need.'),
    form: line('给出已知数据、允许的操作、约束与成功标准。区分存在、求出、分类和最优等不同任务。标清已知进展及其范围。', 'State data, permitted moves, constraints and success criteria. Separate existence, computation, classification and optimality. Delimit known progress.'),
    argument: line('在最简单的非平凡情形上试行原方法。指出第一个过不去的步骤，解释新增工具究竟解决哪一部分，并保留仍未解决的问题。', 'Try the existing method on the simplest informative case. Locate the first obstruction and explain exactly what a new tool resolves and what remains.'),
  },
  representation: {
    aim: line('让读者学会借另一种表示推理，同时知道哪些结论不能带回来。', 'Use another representation to reason and identify what cannot be transported back.'),
    form: line('列明两端对象、对应规则与方向。指明保留的关系、丢失的信息、能否逆向还原，以及类比尚无严格对应之处。', 'Give both sides and the direction of correspondence. Specify preserved relations, lost information, recoverability and any informal analogy.'),
    argument: line('把同一操作在两端分别做一次，核对结果能否对应。若以图像猜测，回到原对象验证。若不同对象映到同一表示，交代这对推理的限制。', 'Perform the same operation on both sides and compare. Verify visual guesses on the original object. Explain the limits imposed by a many-to-one representation.'),
  },
  theory: {
    aim: line('让读者从一个代表性问题走进理论，知道不同结果分别解决哪一层困难。', 'Use a representative problem to reveal which difficulty each result addresses.'),
    form: line('限定综述范围、基本语言与背景。选择能串起主问题的对象和命题，标明哪些关系是定义依赖、推导、特例或类比。', 'Delimit the scope, language and background. Connect selected objects and results to the central problem. Distinguish definitional dependence, deduction, specialization and analogy.'),
    argument: line('沿一条关键推导核对每个接口的假设与结论，其余重结果给准确引用。区分便于学习的先后次序与数学上不可缺的依赖。', 'Audit premises and conclusions along one essential chain. Cite other major results precisely. Separate pedagogical order from logical dependence.'),
  },
} satisfies Record<WritingType, { aim: Line; form: Line; argument: Line }>;

function section(group: number, core: Line, detail: Line) {
  return { group, core, detail };
}

export const sections: Record<string, ReturnType<typeof section>> = {
  overview: section(1,
    line('第一行用「> 一句话：」说清对象是什么、它让哪件事变得可做。下一行只放贴切的学科与类型标签。', 'Open with “> In one sentence:” explaining the subject and what it makes possible. Follow with precise subject and type tags on a single line.'),
    line('随即给读者一道现在就能试的问题。把已知量、想求的量和判断成功的标准说清，让人先有自己的猜测。开头不预支只有学完才懂的术语。', 'Pose a problem the reader can attempt now. Make the data, goal and criterion for success concrete enough to invite a prediction. Avoid terminology that will only make sense at the end.')),
  background: section(1,
    line('固定论域、对象类型、参数和符号的含义。会影响结论的不同约定要明说。', 'Fix the domain, types, parameters and notation. Identify conventions that change the answer.'),
    line('指出哪些量先给定，哪些可自由选，哪些允许依赖前面的选择。教材约定不同时，用同一条式子演示如何互译。无关的背景不要前置。', 'Specify what is fixed, what can be chosen and which earlier choices a quantity may depend on. Translate conflicting conventions on the same expression. Defer unrelated background.')),
  prerequisites: section(1,
    line('只列缺了就读不下去的知识。每项指出首次用在哪里，尽量用一句话补足。', 'List only indispensable prerequisites. Locate each first use and supply a one-sentence bridge where possible.'),
    line('区分看懂问题、读懂表述和跟完证明各自的门槛。能靠一个小例子就地说明的就地说明。辅助理解和拓展联系另放，告诉读者暂时跳过哪一步仍能跟上。', 'Separate the prerequisites for understanding the problem, reading the statement and following the proof. Teach small gaps in place. Separate optional help and extensions, naming what a reader can safely skip.')),
  introduction: section(2,
    line('先用当时能想到的旧办法实际做一遍，停在第一次缺信息、算不动或无法区分两种情形的地方。把困难改写成新工具必须完成的任务。', 'Try an available method until a precise failure of information, computation or discrimination appears. Turn that failure into a requirement for a new tool.'),
    line('若另一条来自不同领域的需求也通向这里，展示两条路究竟在哪个要求上会合。标清哪些是有来源的历史，哪些是今天为理解而重构的思路。不要把事后合理写成历史必然。', 'If a different field leads here independently, locate the shared requirement. Distinguish documented history from modern teaching reconstruction. Avoid retrospective inevitability.')),
  construction: section(2,
    line('拿一个朴素候选去做原题，算出它在哪一步不够用。只改能修复这个困难的地方，回到原题检验。', 'Try a naive candidate on the original problem. Show exactly where it falls short, change what is needed and retest.'),
    line('从最初的胚子到规范形式，每次修改都交代触发它的现象、保留下来的好处和新增的代价。若有竞争方案，用同一例子比较它们各自擅长什么。若没有可靠的中间形态，直接解释形式的设计理由。', 'For each genuine refinement from first idea to standard form, identify the trigger, retained benefit and new cost. Compare competing designs on the same case. Where no intermediate form is justified, explain the design directly.')),
  intuition: section(2,
    line('给一幅能拿来做判断的图景。先用它预测改变一个量会怎样，再计算核对。说清图景中的每个动作对应哪个数学操作。', 'Offer a mental model that makes a prediction. Vary a quantity, predict, compute and map each move back to the mathematics.'),
    line('找一个外表相近、结果却可能不同的情形，定位直觉偷偷借用的假设。给读者一个该停止类推、改查定义的信号。若未找到失效例，只说核对过的范围。', 'Probe a close variant where the outcome may differ. Identify an assumption smuggled in by the picture and a signal to return to the definition. If no failure is known, limit the claim to what was checked.')),
  form: section(3,
    line('先用自己的话说清含义，再写规范形式。按量词顺序读回关键公式，说明符号指向什么、谁依赖谁。', 'Explain the meaning in plain language before giving the standard form. Read the central expression back in quantifier order, with its referents and dependencies.'),
    line('挑最容易读错的一处，写出一种貌似相同的读法，检验它是否改变含义。若有重要等价表述，说明共同前提，分别给出两个方向的理由或出处，并指出哪种形式更适合计算、判别或证明。', 'Test a plausible misreading at the most delicate point. For a useful equivalent form, state common hypotheses and justify or cite both directions. Say which version helps with computation, recognition or proof.')),
  argument: section(4,
    line('先用一句话概括突破口，再展开关键推理。标明条件的用处，引用的结果要逐项对上前提。', 'Give the key idea in one sentence, then develop the reasoning. Locate uses of hypotheses and match the premises of cited results.'),
    line('在最难跨过的一步放慢，补上“显然”遮掉的中间式或引理。区分“这个证法用到了它”和“没有它结论就错”。若另一个证明揭示不同机制，比较各自代价。最后核对所得命题与目标的量词、方向和范围。', 'Slow down at the hardest transition. Supply the equation or lemma hidden behind “obvious”. Distinguish what this proof uses from what the result needs. Compare a second route only if its mechanism differs. Check the conclusion against the original quantifiers, direction and scope.')),
  applications: section(5,
    line('解一个能凸显工具价值的问题。先展示旧办法最费力的一步，再指出新工具怎样替代它，并核验答案。', 'Solve a problem that reveals the payoff. Expose the expensive step of the old approach, replace it with the new tool and check the answer.'),
    line('写出从题目到适用条件的翻译，再把结论译回原题。若有间接用途，沿实际依赖说清它先产生什么中间结果、下游哪一步因此可做。迁移到别的学科时说明模型假设。', 'Translate the data into the hypotheses and the result back into the problem. For an indirect use, trace the intermediate result to the step it enables. State modelling assumptions in other disciplines.')),
  connections: section(5,
    line('选一个最易混淆的相邻对象，在同一例子上比较。说清是等价、单向蕴含、特例还是局部类比，并给出判别依据。', 'Compare a confusable neighbour on the same case. Justify the exact relation: equivalence, implication, specialization or a limited analogy.'),
    line('向下把关键句展开成更基本的语言。向上若能放入一般理论，写出代入后怎样还原本例。推广时一次改变一个条件，跟踪结论要不要减弱。反向不成立时给出可核验的分界例，尚未核实就保留疑问。', 'Unpack the central statement in simpler terms. When a broader theory applies, specialize it explicitly to recover this case. Vary one assumption at a time and track any weakened conclusion. Exhibit a separating example for a failed converse. Flag unresolved cases.')),
  mistakes: section(5,
    line('展示一条貌似合理的推断并明确标为误解。哪条真命题让它显得合理？停在第一处无效推导，用最小改动修正。', 'Label a plausible misconception explicitly. Which true fact makes it tempting? Locate the first invalid step and make a minimal repair.'),
    line('给出能当场识破它的代入、图像或极端情形，再让修正后的说法接受同一检验。只根据本人提供的记录还原试错，没有记录就用假设情境，不虚构经历。', 'Test the error and its repair with the same substitution, picture or limiting case. Recount personal attempts only from supplied records. Otherwise use a hypothetical situation.')),
  summary: section(6,
    line('给核心想法起一个能检索的名字，用一两句说清它把什么困难转化成什么任务。', 'Give the idea a memorable name. Explain in one or two sentences what difficulty it converts into what task.'),
    line('回到最初的问题，指出现在能做而起初做不到的那一步。把方法写成以后可复用的动作，连同触发线索、适用条件和文中使用位置。别再复述一遍目录。', 'Return to the starting problem and identify the newly possible step. Describe the reusable move, its cue, validity conditions and where it was used. Avoid reciting the outline.')),
  review: section(6,
    line('留下一个合上笔记仍值得追问的问题，指向真正的难点。给出检验自己想法的办法，先留出独立思考的空间。', 'Leave a question worth revisiting with the note closed. Offer a way to check an attempt without giving away the answer.'),
    line('可让读者重建关键选择、辨别一对近例，或试探只改变一个条件的问题。若有旧问题与日期，保留原判断并另记新依据。没有记录就不虚构复习日期或感受。', 'Invite reconstruction of a key choice, discrimination of near cases or investigation of one changed premise. Preserve earlier dated judgments and append new evidence. Invent no dates or reactions.')),
  evidence: section(7,
    line('挑出最影响结论的判断，指向它的定义、证明或可查来源。区分有限核验、示意例子和待查事项，说清目前能断言到哪里。', 'Trace decisive claims to definitions, proofs or verifiable sources. Distinguish finite checks, illustrations and open checks. State exactly what is warranted.'),
    line('若调查某个前提，先固定其他前提和结论，检查删去它后语句是否仍有意义。可能出现反例、冗余、条件相依或暂时无解。反例须逐项满足其余前提并明确违背结论。个人未解的问题不能冒称公认的公开问题。', 'When testing a premise, keep the others and the conclusion fixed. Check meaningfulness, redundancy and interdependence. A counterexample must satisfy every remaining premise and violate the conclusion. Personal uncertainty does not establish an open problem.')),
  references: section(7,
    line('文末只列实际用到的来源，写清各自支持哪句话。给出能核实的作者、题名、版本与章页或条目号，缺什么就说缺什么。', 'End with only the sources actually used. Match each to the claim it supports. Give verifiable authors, titles, editions and section, page or item numbers. Mark missing details.'),
    line('区分亲自核对的原文、转引和仅见的摘录。若只有用户材料，按材料中的标题或原句定位。没有外部来源时不要凑书目。', 'Distinguish directly checked originals, secondary citations and excerpts. Locate supplied texts by heading or quoted words. Do not pad a bibliography.')),
};
