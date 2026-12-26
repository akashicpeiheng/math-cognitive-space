import { researchPromptModes, type ResearchPromptMode } from '../research/research-prompts-modes.ts';
import { standalonePrompts } from '../standalone-prompts.ts';
import {
  buildLearningNodePrompt, renderLearningNodeTemplate,
  WRITING_SECTIONS, WRITING_TYPES, type WritingDepth, type WritingLocale,
} from '../../../shared/writing-template.mjs';
import { buildFormalObjectPrompt, renderMathObjectTemplate } from '../../../shared/formal-template.mjs';
import type { ObjectScale } from '../../../shared/content-documents.mjs';

import { noteTask, singleTask, type NoteType } from './writing.ts';

export type Pair = { zh: string; en: string };
export type ChapterGuidance = { directives: string[]; note: string };
type Category = 'writing' | 'understanding' | 'materials' | 'formal' | 'research';
export type Draft = {
  typeId: string;
  depth: WritingDepth;
  invention: boolean;
  section: string;
  scale: ObjectScale;
  values: Record<string, string>;
  selections: Record<string, string[]>;
  guidance: Record<string, Record<string, ChapterGuidance>>;
  split: boolean;
  batch: number;
  round: number;
};
export const initialDraft: Draft = {
  typeId: 'definition', depth: 'core', invention: false, section: WRITING_SECTIONS[0].id, scale: 'atom', values: {},
  selections: {}, guidance: {}, split: false, batch: 3, round: 0,
};
export type Field = { key: string; label: Pair; hint: Pair; multiline?: boolean };
export type Entry = {
  id: string;
  category: Category;
  title: Pair;
  description: Pair;
  noteType?: NoteType;
  researchMode?: ResearchPromptMode;
  pending?: boolean;
  chinese?: boolean;
  template?: boolean;
  pickers?: ('type' | 'depth' | 'section' | 'scale')[];
  fields?: Field[];
  build?: (draft: Draft & { locale: WritingLocale }) => string;
};
export const pair = (zh: string, en: string): Pair => ({ zh, en });
export const categories: { id: Category; title: Pair }[] = [
  { id: 'writing', title: pair('节点写作', 'Writing notes') },
  { id: 'understanding', title: pair('理解与证明', 'Understanding and proof') },
  { id: 'materials', title: pair('资料整理', 'Organizing materials') },
  { id: 'formal', title: pair('形式对象', 'Formal objects') },
  { id: 'research', title: pair('研究任务', 'Research tasks') },
];


const title: Field = {
  key: 'title', label: pair('数学对象', 'Subject'), hint: pair('例如，度量空间上的连续映射', 'e.g. Continuous maps'),
};
const audience: Field = {
  key: 'audience', label: pair('读者背景', 'Reader background'), hint: pair('例如，学过数学分析，初学拓扑', 'e.g. New to topology'),
};
const materials: Field = {
  key: 'materials', label: pair('参考材料', 'Source materials'), multiline: true,
  hint: pair('粘贴教材原文、公式或自己的问题…', 'Paste an excerpt, a formula or a question…'),
};
const markdown: Field = {
  key: 'markdown', label: pair('原笔记', 'Existing note'), multiline: true,
  hint: pair('粘贴完整笔记，保留原有章节和数学背景…', 'Paste the full note with its sections and context…'),
};
const question: Field = {
  key: 'question', label: pair('我想弄懂', 'My question'),
  hint: pair('例如，为什么偏偏需要这个条件？', 'e.g. Why do we need this condition?'),
};
const subjectFields = [title, question, audience, materials];

// 仅在原稿末尾的输入区识别待填项。先按原文切片，再插入用户内容，避免二次替换公式、占位符和 $&。
function standalone(source: keyof typeof standalonePrompts, englishLabels: string[]) {
  const text = standalonePrompts[source];
  const start = text.lastIndexOf('### 本次输入');
  const inputs = Array.from(text.slice(start).matchAll(/^- (.+?)：〔(.+?)〕$/gm), (match, i) => {
    const label = match[1];
    const offset = start + match.index! + match[0].indexOf('〔');
    const field: Field = {
      key: 'input' + i, label: pair(label, englishLabels[i] ?? label), hint: pair(match[2], match[2]),
      multiline: ['原节点内容', '参考材料及证据', '书本、资料或话题'].includes(label),
    };
    return { field, offset, end: start + match.index! + match[0].length };
  });
  return {
    chinese: true, fields: inputs.map(input => input.field),
    build: ({ values }: Draft) => {
      let result = '', cursor = 0;
      for (const { field, offset, end } of inputs) {
        if (!values[field.key]) continue;
        result += text.slice(cursor, offset) + values[field.key];
        cursor = end;
      }
      return result + text.slice(cursor);
    },
  };
}

export const entries: Entry[] = [
  {
    id: 'typed', category: 'writing', pickers: ['type', 'depth'], fields: subjectFields, ...noteTask('selected'),
    title: pair('按节点类型起草', 'Draft by node type'),
    description: pair(
      '按所选角色和篇幅安排章节，起草一篇数学笔记。',
      'Draft a note with sections chosen for its role and depth.',
    ),
  },
  {
    id: 'whole', category: 'writing', fields: subjectFields,
    ...noteTask('generic'),
    title: pair('整篇笔记起草', 'Draft a complete note'),
    description: pair('围绕一个数学对象起草笔记。准备对象名称、背景和参考材料。', 'Draft a note about a mathematical object. Prepare its name, context and source materials.'),
  },
  {
    id: 'section', category: 'writing', pickers: ['section'], fields: [question, markdown, materials], build: singleTask('section'),
    title: pair('单章辅助', 'Draft a section'),
    description: pair('选择章节，结合已有笔记和数学背景进行补充。', 'Choose a section and supply your note and mathematical context.'),
  },
  {
    id: 'public', category: 'writing', fields: [title, {
      key: 'goals', label: pair('学习目标', 'Learning goals'), hint: pair('每行写一个目标', 'One goal per line'), multiline: true,
    }, { ...materials, label: pair('对象引用与材料', 'Object references and materials'),
      hint: pair('已有的对象 ID、版本、锚点、形式摘要及相关材料…', 'Object IDs, versions, anchors, formal hashes and materials…') }],
    build: ({ locale, values }) => buildLearningNodePrompt({
      locale, title: values.title, materials: values.materials,
      data: {
        ...(values.title && { title: values.title }),
        ...(values.goals && { goals: values.goals.split('\n').filter(line => line.trim()) }),
      },
    }),
    title: pair('公共学习节点起草', 'Draft a public learning node'),
    description: pair('为公共内容起草讲解。准备学习目标和准确对象引用。', 'Draft a public explanation with learning goals and exact object references.'),
  },
  {
    id: 'master', category: 'writing', ...standalone('master', [
      'Task', 'Subject', 'Roles', 'Context and conventions', 'Reader background', 'Existing note',
      'Sources and evidence', 'Exact references', 'Scope',
    ]),
    title: pair('大师模式节点写作', 'Master-mode note'),
    description: pair('帮助已有背景的读者快速恢复一个对象的精确结构。', 'Restore the precise structure of an object for a reader with prior background.'),
  },
  {
    id: 'node', category: 'writing', template: true, build: ({ locale }) => renderLearningNodeTemplate({ locale }),
    title: pair('学习节点模板', 'Learning node template'),
    description: pair('填写学习目标、对象引用与讲解。对象引用填在接口块的 objects 中。', 'Fill in learning goals, object references and explanations. Add references to objects in the interface block.'),
  },
  {
    id: 'method', category: 'writing', template: true, build: ({ locale }) => renderLearningNodeTemplate({ locale, methodology: true }),
    title: pair('方法论节点模板', 'Methodology node template'),
    description: pair('用于组织学习方法；不引用对象时可保留空对象列表。', 'Organize a learning method; the object list can be empty when no object is referenced.'),
  },
  {
    id: 'technique', category: 'writing', fields: [title, question, materials], ...noteTask('technique'),
    title: pair('局部技巧提炼', 'Extract a local technique'),
    description: pair('从一道题或一段证明中抽出关键的一步，说明看到什么线索会想到它、这一步为何成立、还能用在哪里。', 'Extract a key step from a problem or proof, its cues, justification and other uses.'),
  },
  {
    id: 'problem', category: 'writing', fields: [title, question, materials], ...noteTask('problem'),
    title: pair('核心问题梳理', 'Explore a central problem'),
    description: pair('从一章或一组材料中找出推动理论发展的问题，说明已有工具卡在哪里，后续概念分别解决了哪一部分。', 'Identify the questions driving a theory, limitations of existing tools and how later concepts address them.'),
  },
  {
    id: 'review', category: 'understanding', fields: [question, markdown, materials],
    build: singleTask('review'),
    title: pair('笔记审校', 'Review a note'),
    description: pair('检查现有笔记的数学缺口、证据缺口与可选深化。准备完整笔记。', 'Check a note for mathematical and evidence gaps and possible extensions. Supply the full note.'),
  },
  {
    id: 'definition', category: 'understanding', fields: [title, question, materials], ...noteTask('definition'),
    title: pair('定义的动机与构造', 'Motivation and construction of a definition'),
    description: pair('从原始问题和朴素尝试出发，追踪哪些困难促使我们引入新条件，逐步得到正式定义。', 'Trace the difficulties and choices that lead from an initial problem to a formal definition.'),
  },
  {
    id: 'proof', category: 'understanding', fields: [
      { ...title, label: pair('定理名称', 'Theorem') }, question,
      { ...materials, label: pair('命题与已有证明', 'Statement and proof') },
    ], build: singleTask('proof'),
    title: pair('证明思路重建', 'Reconstruct a proof'),
    description: pair('拿到定理和已有证明后，找出突破口、中间目标和关键构造，留下可以自己重走的证明路径。', 'Identify the breakthrough, intermediate goals and constructions in an existing proof.'),
  },
  {
    id: 'counterexample', category: 'understanding', fields: [title, question, { ...materials, label: pair('命题与待查条件', 'Statement and assumptions') }],
    ...noteTask('counterexample'),
    title: pair('条件分析与反例构造', 'Analyze assumptions and construct counterexamples'),
    description: pair('调查删去或减弱某个条件会怎样；若找到反例，逐项核对其余前提，并指出结论在哪里失效。', 'Investigate weakened assumptions and check the remaining premises of any counterexample.'),
  },
  {
    id: 'intuition', category: 'understanding', fields: [title, question, materials], build: singleTask('intuition'),
    title: pair('直觉的建立与失效', 'Build and test intuition'),
    description: pair('把对数学对象的直观理解说清楚，用例子检验它能解释什么，并寻找让它失效的边界。', 'Articulate an intuition, test it on examples and find its limits.'),
  },
  {
    id: 'compress', category: 'materials', ...standalone('compress', [
      'Text or topic', 'Scope', 'Reader background', 'Conventions', 'Focus and exclusions',
    ]),
    title: pair('数学知识节点极简压缩', 'Compress mathematical knowledge into nodes'),
    description: pair('将讲义、书本或话题整理为一组紧凑且关联的数学节点。', 'Organize a text or topic into a compact, connected set of mathematical nodes.'),
  },
  {
    id: 'mcs', category: 'materials', pending: true,
    title: pair('资料的 MCS 化', 'Organize materials in MCS'),
    description: pair('针对指定资料与范围，梳理数学对象、构造、关系、来源和阅读入口，逐项记录覆盖情况与缺口。', 'Map objects, constructions, relations, sources and reading entries for a defined scope, recording coverage and gaps.'),
  },
  {
    id: 'formal-prompt', category: 'formal', pickers: ['scale'], fields: [title, {
      ...materials, label: pair('形式背景与参考材料', 'Formal context and materials'),
      hint: pair('填写签名、表达、假设与准确引用…', 'Add the signature, expressions, assumptions and references…'),
    }],
    build: ({ locale, scale, values }) => buildFormalObjectPrompt({
      locale, scale, data: { scale, ...(values.title && { title: values.title }) }, materials: values.materials,
    }),
    title: pair('形式对象起草', 'Draft a formal object'),
    description: pair('选择尺度，准备形式背景、表达和准确引用。', 'Choose a scale and prepare the formal context, expressions and exact references.'),
  },
  {
    id: 'formal-template', category: 'formal', template: true, pickers: ['scale'], build: ({ locale, scale }) => renderMathObjectTemplate({ locale, scale }),
    title: pair('形式对象 Markdown 模板', 'Formal object Markdown template'),
    description: pair('按选定尺度填写对象身份、形式背景和声明。', 'Fill in the identity, formal context and declarations for the selected scale.'),
  },
  ...researchPromptModes.map(({ id, title, description }): Entry => ({
    id: 'research-' + id, category: 'research', researchMode: id, title, description,
  })),
];
export const scales: Record<ObjectScale, Pair> = {
  atom: pair('原子', 'Atom'), molecule: pair('分子', 'Molecule'), unit: pair('单元', 'Unit'), topic: pair('话题', 'Topic'), subdiscipline: pair('子学科', 'Subdiscipline'),
};


export type Choice = { entry: Entry; label: Pair; group: Pair; preset?: Partial<Pick<Draft, 'typeId' | 'section'>> };
const tasks: Choice[] = entries.map(entry => ({
  entry, label: entry.title, group: categories.find(category => category.id === entry.category)!.title,
}));
const shortcuts: Choice[] = [
  ...WRITING_TYPES.map(type => ({
    entry: entries.find(entry => entry.id === 'typed')!, label: type.title,
    group: pair('节点类型', 'Node types'), preset: { typeId: type.id },
  })),
  ...WRITING_SECTIONS.map(section => ({
    entry: entries.find(entry => entry.id === 'section')!, label: section.title,
    group: pair('章节', 'Sections'), preset: { section: section.id },
  })),
];
const normalize = (term: string) => term.normalize('NFKC').trim().toLowerCase();

export function searchTasks(query: string): Choice[] {
  const q = normalize(query);
  if (!q) return tasks;
  const matches = (text: Pair) => [text.zh, text.en].some(term => normalize(term).includes(q));
  const direct = shortcuts.filter(item => matches(item.label));
  const exact = (item: Choice) => [item.label.zh, item.label.en].some(term => normalize(term) === q);
  return [
    ...direct.filter(exact), ...direct.filter(item => !exact(item)),
    ...tasks.filter(item => matches(item.label) || matches(item.entry.description) || matches(item.group)
      || (item.entry.researchMode && matches(pair('新的创造 前沿研究 研究包 研究提示词', 'new creations frontier research research package research prompts')))),
  ];
}
