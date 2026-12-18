import type { AssetKind } from './assets.ts';

const pair = (zh: string, en: string) => ({ zh, en });

interface Mode {
  id: string;
  title: ReturnType<typeof pair>;
  description: ReturnType<typeof pair>;
  priority: AssetKind[];
  task: ReturnType<typeof pair>;
  deliverable: ReturnType<typeof pair>;
}

// The task picker, the package editor and both language versions share this order and these IDs.
export const researchPromptModes = [
  {
    id: 'initialize',
    title: pair('初始化工作区', 'Initialize a workspace'),
    description: pair('清点研究包，按依赖定位原文，复算已有结果并列出缺口。', 'Inventory a research package, trace dependencies and reproduce recorded results.'),
    priority: ['theory', 'definition', 'assumption', 'object', 'experiment', 'file'],
    task: pair(
      '按所给材料建立只读索引，先统一记号与约定，再分开列出目标、已有结论和卡点。对每项实验从原始输入独立复算，逐轮记录规则、输入规模、中间对象、输出规模及其与原记录的差异。缺少工具版本、参数、输入或核验环境时，写明受阻的步骤和最少补件。',
      'Build a read-only index of the supplied materials. Align notation and separate goals, reported results and blockers. Independently replay each experiment from its inputs. At each round record the rule, input size, intermediate objects, output size and deviations from the record. Identify steps blocked by missing tools, versions, parameters, inputs or verification environments.'),
    deliverable: pair('阅读顺序与路径索引、复现环境、逐轮核对表、已复现和未复现的结果、缺件及下一步。', 'A reading order and path index, environment, round-by-round checks, reproduced and outstanding results, missing items and next steps.'),
  },
  {
    id: 'focus',
    title: pair('聚焦关键问题', 'Focus on a key question'),
    description: pair('锁定一个问题和它的前提，尝试证明、反驳或缩小剩余困难。', 'Work on one precise question, its premises and the smallest remaining obstacle.'),
    priority: ['assumption', 'definition', 'claim', 'counterexample', 'attempt'],
    task: pair(
      '只推进源问题。逐字核对量词顺序、参数范围和要达到的结论。若目标是判断命题真假，先写出它的否定。用定义、引理和已有见证排查边界，指出各步到底用到哪个假设。尝试构造或证明，若反驳则验证见证满足全部前提且确实否定目标。不要用已知的较弱结论替换目标。',
      'Work only on the source question. Preserve quantifier order, parameter ranges and the exact target. For a truth claim, write its negation. Test the boundaries against the definitions, lemmas and witnesses. Identify each assumption used. Try a construction or proof. For a refutation check all premises and the negated target. Do not substitute a weaker known claim.'),
    deliverable: pair('源问题的精确陈述、所用前提、可逐步核对的证明或反例。未决时给出最小剩余子问题和它与原目标的逻辑关系。', 'The exact statement, premises used and a checkable proof or counterexample. If unresolved, isolate the smallest outstanding subproblem and its logical relation to the target.'),
  },
  {
    id: 'resume',
    title: pair('从断点续研', 'Resume from a checkpoint'),
    description: pair('找回最后可靠的一步，分析失败路径，实际尝试下一步。', 'Recover the last reliable step, diagnose failed attempts and try the next step.'),
    priority: ['attempt', 'note', 'proof', 'counterexample', 'experiment', 'claim'],
    task: pair(
      '用进度记录和引用恢复推导，逐步辨认已核对、仅尝试和已排除的部分。仅按明确的版本或时间线索判断先后。对照失败尝试与反例，定位第一次卡住的推理及其原因。从最后可靠的一步选择一条尚未排除的路线，实际走一步并检查结果。保留失败记录。',
      'Reconstruct the argument from progress notes and references. Separate verified steps, trials and ruled-out routes. Use only recorded revision or time information for chronology. Pinpoint where and why past attempts stalled. From the last justified step, take and test one step along a remaining route. Preserve unsuccessful trials.'),
    deliverable: pair('可靠断点、失败路线与原因、本轮尝试的输入和推导、验证结果、下次接续点。', 'The justified checkpoint, failed routes and causes, this attempt’s inputs and derivation, checks and the next checkpoint.'),
  },
  {
    id: 'review',
    title: pair('独立复核证明', 'Independently review a proof'),
    description: pair('逐步检查证明和证书，定位首处缺口及受影响的推导。', 'Audit proof steps and certificates, locating the first gap and its downstream effects.'),
    priority: ['claim', 'proof', 'assumption', 'definition', 'file'],
    task: pair(
      '从命题原文重新列出假设与待证结论，再独立逐行重建证明。检查绑定范围、每次引理实例化的条件、联合前提、循环论证和证书对应的准确版本。无法重放证书时保留未验证状态。定位首处无法推出的步骤，沿引用回查受影响的后续步骤。证明有缺口不能据此判定命题为假。',
      'Restate hypotheses and conclusion from the claim, then reconstruct the proof line by line. Check binding, lemma instantiations, joint premises, circularity and certificate versions. Leave unreplayed certificates unverified. Identify the first unsupported step and trace dependent steps. A gap alone does not refute a claim.'),
    deliverable: pair('逐步复核表（位置、前提、依据、判定）、首处缺口、下游影响、仍可保留的段落与最小修补建议。', 'A step audit with locations, premises, grounds and verdicts, first gap, downstream effects, reusable passages and minimal repair.'),
  },
  {
    id: 'counterexample',
    title: pair('寻找反例与边界', 'Find counterexamples and boundaries'),
    description: pair('逐项改变条件，核验小反例并说明搜索覆盖的范围。', 'Vary assumptions one at a time, verify small witnesses and bound the search.'),
    priority: ['assumption', 'claim', 'counterexample', 'object', 'experiment'],
    task: pair(
      '先给出待查断言的逻辑否定。区分原条件与拟删改条件，检查删改后表达是否仍有意义，再从小规模和退化情形开始找见证。逐项验证其余前提，精确指出结论在哪个输入上失效。若声称最小性，交代更小规模的排除依据。未找到反例不能断言条件冗余。',
      'Negate the claim precisely. Distinguish original and weakened assumptions and check that the variant is meaningful. Search small and degenerate cases first. Verify every remaining premise and exhibit the input where the conclusion fails. Justify any minimality claim by ruling out smaller cases. An unsuccessful search does not establish redundancy.'),
    deliverable: pair('条件对照、见证的完整输入与复算过程、失败位置、枚举范围、剪枝依据及未查区域。', 'An assumption comparison, full witness inputs and replay, failure location, search bounds, pruning justification and unsearched cases.'),
  },
  {
    id: 'definition',
    title: pair('改定义并追踪影响', 'Change a definition and trace its impact'),
    description: pair('比对定义版本，沿引用追踪命题、证明及例子的变化。', 'Compare definition versions and trace effects on claims, proofs and examples.'),
    priority: ['definition', 'object', 'theory', 'claim', 'proof', 'counterexample'],
    task: pair(
      '并列旧定义与新变体，检查类型、量词、存在性和良定义。未给新定义时明确标出你提出的候选，禁止覆盖原件。逐处定位旧定义的引用，从直接使用者反向追踪到间接依赖。重检各步条件、反例和边界，不能由同名或旧版证明自动推出新版结论。',
      'Compare the old definition and proposed variant for types, quantifiers, existence and well-definedness. If the variant is missing, label any proposal as your own. Keep originals intact. Locate each use and trace reverse dependencies from direct to indirect users. Recheck premises, examples and boundaries. Names and old proofs do not establish a revised claim.'),
    deliverable: pair('新旧定义差异、引用位置与依赖路径，按仍成立、已反驳、待复核、失去意义四类列出受影响命题及理由。', 'A definition diff and dependency paths with use sites. Classify affected claims as preserved, refuted, pending review or no longer meaningful, with reasons.'),
  },
  {
    id: 'transfer',
    title: pair('跨理论迁移', 'Transfer across theories'),
    description: pair('对齐源理论与目标理论，检查映射保留的条件和类比失效点。', 'Compare two theories, test what a map preserves and locate where analogy fails.'),
    priority: ['theory', 'object', 'definition', 'assumption', 'claim', 'counterexample'],
    task: pair(
      '分别标明源理论与目标理论的版本、对象、运算和假设。若缺少任一侧的说明，先列待补材料，不自行虚构第二项研究。写出映射方向、定义域与陪域，检验良定义及所需的保持性质。挑一个引理逐步翻译，核对其前提能否在目标侧满足，给出证明或首个类比失效点。',
      'Identify each theory’s version, objects, operations and assumptions. If either side is absent, request it instead of inventing a second study. State map direction, domain and codomain. Check well-definedness and required preservation properties. Translate one lemma step by step and verify its premises on the target side. Prove it or locate the first failure of analogy.'),
    deliverable: pair('两侧对应表、映射及保持性检查、引理的译文、成立依据或失效见证、未满足的条件。', 'A correspondence table, map and preservation checks, translated lemma, justification or failure witness and unmet conditions.'),
  },
  {
    id: 'literature',
    title: pair('文献核对', 'Verify literature and citations'),
    description: pair('核对版本和定理位置，比较原文与研究断言的适用范围。', 'Check editions and theorem locations against the exact scope of each claim.'),
    priority: ['literature', 'claim', 'assumption', 'definition', 'proof'],
    task: pair(
      '为每条待查断言定位作者、题名、版本、页码或定理编号。分别标明实际读到的原文、摘录、转引和只有目录的记录。统一记号后逐项比较背景、量词、前提和结论，判断蕴含方向。无法取得原文时列出待查项，禁止编造引文或把检索线索写成已读证明。',
      'Locate author, title, edition and page or theorem number for each claim. Distinguish originals actually read, excerpts, secondary citations and metadata only. Align notation and compare context, quantifiers, premises and conclusions in both directions. List unavailable sources. Never invent citations or claim to have read a proof from a catalogue entry.'),
    deliverable: pair('断言与文献定位对照表、实际可见范围、相同结果或特例的判断与方向、未覆盖部分和待查来源。', 'A claim-to-source table with locations, access scope, equivalence or special-case direction, uncovered claims and sources to check.'),
  },
  {
    id: 'handoff',
    title: pair('整理理论与交接', 'Organize and hand off a theory'),
    description: pair('按依赖编排可独立阅读的理论稿，保留证据等级和未决问题。', 'Write a self-contained account with dependencies, evidence levels and open questions.'),
    priority: ['theory', 'definition', 'assumption', 'claim', 'proof', 'counterexample', 'attempt'],
    task: pair(
      '从源问题的动机开始，按所需背景、记号、定义、引理和主要结果编排理论稿。先给证明思路再写关键步骤，配能说明边界的例子和失败路线。保留每项结论的依赖、出处与核验状态。将循环依赖、争议和未决陈述单列，不能为了叙述完整而把猜想写成定理。',
      'Begin with the motivation for the source question. Order the account by background, notation, definitions, lemmas and main results. Outline each proof before its key steps. Include boundary examples and failed routes. Preserve dependencies, attribution and verification status. List cycles, disagreements and open statements separately. Do not promote conjectures to theorems for narrative completeness.'),
    deliverable: pair('可独立阅读的理论稿、依赖与证据索引、复核入口、未决问题及下一位研究者可执行的第一步。', 'A self-contained manuscript, dependency and evidence index, verification entry points, open questions and a concrete first step for the next researcher.'),
  },
] as const satisfies readonly Mode[];

export type ResearchPromptMode = typeof researchPromptModes[number]['id'];
