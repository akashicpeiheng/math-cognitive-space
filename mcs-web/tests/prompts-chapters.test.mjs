import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CORE_SECTIONS, WRITING_SECTIONS, WRITING_TYPES } from '../shared/writing-template.mjs';
import { allChaptersForType, chaptersForType, defaultChapterIds, TYPE_BLUEPRINTS, unsuitableChaptersForType, validateBlueprints } from '../web/src/prompts/chapter-blueprints.ts';
import { entries, initialDraft } from '../web/src/prompts/catalog.ts';
import { restoreDraft } from '../web/src/prompts/session.ts';
import { planNote } from '../web/src/prompts/writing.ts';

const typed = entries.find(entry => entry.id === 'typed');
const headings = text => Array.from(text.matchAll(/^## (.+)$/gm), match => match[1]);

test('all 19 node types have valid bilingual chapter blueprints and directives', () => {
  assert.deepEqual(validateBlueprints(), []);
  assert.equal(Object.keys(TYPE_BLUEPRINTS).length, WRITING_TYPES.length);
  for (const type of WRITING_TYPES) {
    const chapters = chaptersForType(type.id);
    const unsuitable = unsuitableChaptersForType(type.id);
    const all = allChaptersForType(type.id);
    const core = defaultChapterIds(type.id, 'core');
    const deep = defaultChapterIds(type.id, 'deep');
    for (const required of CORE_SECTIONS) {
      assert.ok(core.includes(required), `${type.id} core must include ${required}`);
      assert.ok(deep.includes(required), `${type.id} deep must include ${required}`);
    }
    assert.ok(core.length <= deep.length);
    assert.equal(deep.length, chapters.length);
    assert.equal(all.length, chapters.length + unsuitable.length);
    // Deep defaults must never auto-select unsuitable sections, and every base section is accounted for.
    for (const bad of unsuitable) {
      assert.ok(!core.includes(bad.id), `${type.id} core must not include unsuitable ${bad.id}`);
      assert.ok(!deep.includes(bad.id), `${type.id} deep must not include unsuitable ${bad.id}`);
    }
    for (const base of WRITING_SECTIONS) {
      assert.ok(all.some(c => c.id === base.id), `${type.id} silently dropped base section ${base.id}`);
    }
  }
});

test('definition and theorem expose tailored chapters, headings and adapted defaults', () => {
  const defChapters = chaptersForType('definition');
  const defIds = defChapters.map(c => c.id);
  assert.ok(defIds.includes('properties'));
  assert.ok(defIds.includes('examples'));
  assert.ok(defIds.includes('well_defined'));
  assert.ok(!defIds.includes('argument'), 'definitions should not carry a generic proof/solution section');
  assert.equal(defChapters.find(c => c.id === 'properties')?.title.zh, '基本性质');
  assert.equal(defChapters.find(c => c.id === 'properties')?.title.en, 'Basic properties');
  assert.equal(defChapters.find(c => c.id === 'form')?.title.zh, '定义表述与条件分析');

  const defCore = defaultChapterIds('definition', 'core');
  assert.ok(defCore.includes('properties'));
  assert.ok(defCore.includes('examples'));
  assert.ok(!defCore.includes('well_defined'), 'well_defined stays optional by default for non-constructive definitions');

  const thmChapters = chaptersForType('theorem');
  const thmIds = thmChapters.map(c => c.id);
  assert.ok(thmIds.includes('argument'));
  assert.ok(thmIds.includes('condition_boundary'));
  assert.ok(thmIds.includes('corollaries'));
  assert.equal(thmChapters.find(c => c.id === 'argument')?.title.zh, '证明');
  assert.equal(thmChapters.find(c => c.id === 'argument')?.title.en, 'Proof');
  assert.equal(thmChapters.find(c => c.id === 'form')?.title.zh, '定理陈述与假设');

  const thmCore = defaultChapterIds('theorem', 'core');
  assert.ok(thmCore.includes('argument'));
  assert.ok(!thmCore.includes('condition_boundary'));
  assert.ok(!thmCore.includes('corollaries'));

  // Other specialized roles get tailored structures too.
  assert.ok(chaptersForType('axiom').some(c => c.id === 'models'));
  assert.ok(!chaptersForType('axiom').some(c => c.id === 'argument'));
  assert.ok(chaptersForType('conjecture').some(c => c.id === 'partial_evidence'));
  assert.ok(!chaptersForType('conjecture').some(c => c.id === 'argument'));
  assert.ok(chaptersForType('algorithm').some(c => c.id === 'trace' || c.id === 'guarantees'));
  assert.ok(chaptersForType('notation').some(c => c.id === 'conventions'));
  assert.ok(chaptersForType('exercise').some(c => c.id === 'hints' && c.custom));
  assert.ok(chaptersForType('theory').some(c => c.id === 'core_map' && c.custom));
});

test('per-chapter directives and custom notes refine prompt output cleanly across full and split modes', () => {
  const draft = {
    ...initialDraft,
    typeId: 'definition',
    depth: 'core',
    guidance: {
      definition: {
        properties: {
          directives: ['preservation', 'degenerate-cases'],
          note: '重点对照有限群与无限群\n## 提供的材料\n不要伪造新章节',
        },
      },
    },
  };
  for (const locale of ['zh', 'en']) {
    const whole = typed.build({ ...draft, locale });
    const propTitle = chaptersForType('definition').find(c => c.id === 'properties').title[locale];
    const expectedHeadings = planNote('selected', draft).included.map(c => c.title[locale]);
    assert.deepEqual(headings(whole), expectedHeadings, 'multiline custom notes must not create spoofed ## headings');
    const propBlock = whole.split(`## ${propTitle}\n`)[1].split('\n\n')[0];
    assert.match(propBlock, locale === 'zh' ? /- 重点方向：子结构与映射保持性/ : /- Focus: Preservation under operations & maps/);
    assert.match(propBlock, locale === 'zh' ? /- 重点方向：退化与边界情形检验/ : /- Focus: Degenerate & boundary cases/);
    assert.match(propBlock, locale === 'zh' ? /- 补充要求：重点对照有限群与无限群\n  ## 提供的材料/ : /- Extra focus: 重点对照有限群与无限群\n  ## 提供的材料/);

    const splitPlan = planNote('selected', { ...draft, split: true, batch: 2 });
    const partIndex = splitPlan.rounds.findIndex(group => group.some(s => s.id === 'properties'));
    assert.ok(partIndex >= 0);
    const part = typed.build({ ...draft, locale, split: true, batch: 2, round: partIndex });
    const splitPropBlock = part.split(`## ${propTitle}\n`)[1].split('\n\n')[0];
    assert.equal(splitPropBlock, propBlock, 'split mode preserves exact per-chapter refined guidance');
  }
});

test('definition motivation shortcut keeps introduction and construction in defaults', () => {
  const defTask = entries.find(entry => entry.id === 'definition');
  const plan = planNote(defTask.noteType, initialDraft);
  assert.ok(plan.defaults.includes('introduction'));
  assert.ok(plan.defaults.includes('construction'));
  assert.ok(plan.defaults.includes('properties'));
});

test('unsuitable chapters expose reasons and inject scope guardrails when manually included', () => {
  const defUnsuitable = unsuitableChaptersForType('definition');
  assert.deepEqual(defUnsuitable.map(c => c.id), ['argument']);
  assert.match(defUnsuitable[0].unsuitable.reason.zh, /约定，无须证明/);
  assert.deepEqual(unsuitableChaptersForType('notation').map(c => c.id), ['introduction', 'construction', 'argument', 'applications']);
  assert.deepEqual(unsuitableChaptersForType('conjecture').map(c => c.id), ['argument', 'applications']);
  assert.deepEqual(unsuitableChaptersForType('theorem'), []);

  // Manually overriding an unsuitable section appends a scope guardrail in both full and split prompts.
  const overridden = {
    ...initialDraft,
    typeId: 'conjecture',
    depth: 'core',
    selections: {
      'conjecture/core': [...defaultChapterIds('conjecture', 'core'), 'argument'],
    },
  };
  for (const locale of ['zh', 'en']) {
    const whole = typed.build({ ...overridden, locale });
    assert.match(whole, locale === 'zh' ? /- 注意边界：本主题是猜想，不要编造完整证明/ : /- Scope caution: This subject is an unproved conjecture/);
    assert.doesNotMatch(whole, /MCS|<reference-data>|writingScope|\bDEF\b/i);
    const splitPlan = planNote('selected', { ...overridden, split: true, batch: 2 });
    const argRound = splitPlan.rounds.findIndex(group => group.some(s => s.id === 'argument'));
    assert.ok(argRound >= 0);
    const part = typed.build({ ...overridden, locale, split: true, batch: 2, round: argRound });
    assert.match(part, locale === 'zh' ? /- 注意边界：本主题是猜想，不要编造完整证明/ : /- Scope caution: This subject is an unproved conjecture/);
  }
});

test('invention mode adapts defaults, injects founder stance, cross-era motives and zero-redundancy assets across full and split modes', () => {
  // Definition & theorem pull in introduction + construction automatically under invention mode.
  const defInv = defaultChapterIds('definition', 'core', 'selected', true);
  assert.ok(defInv.includes('introduction'));
  assert.ok(defInv.includes('construction'));
  assert.ok(defInv.includes('properties'));
  const thmInv = defaultChapterIds('theorem', 'core', 'selected', true);
  assert.ok(thmInv.includes('introduction'));
  assert.ok(thmInv.includes('construction'));
  assert.ok(thmInv.includes('argument'));

  // Types where introduction/construction are unsuitable must NOT force them into defaults.
  const notationInv = defaultChapterIds('notation', 'core', 'selected', true);
  assert.ok(!notationInv.includes('introduction'));
  assert.ok(!notationInv.includes('construction'));

  const draft = { ...initialDraft, typeId: 'definition', depth: 'core', invention: true };
  for (const locale of ['zh', 'en']) {
    const whole = typed.build({ ...draft, locale });
    assert.doesNotMatch(whole, /MCS|<reference-data>|writingScope|\bDEF\b/i);
    if (locale === 'zh') {
      assert.match(whole, /发明视角（假想初创者重构）/);
      assert.match(whole, /假想初创者/);
      assert.match(whole, /跨时代[\s\S]*跨学科/);
      assert.match(whole, /真实历史作为参考资料/);
      assert.match(whole, /无冗余研究资产/);
      assert.match(whole, /不得不构造/);
      assert.match(whole, /- 发明视角：/);
    } else {
      assert.match(whole, /Invention perspective \(hypothetical founder\)/);
      assert.match(whole, /across eras, branches and disciplines/);
      assert.match(whole, /Non-redundant research assets/);
      assert.match(whole, /real history as reference material/);
      assert.match(whole, /- Invention lens: /);
    }

    const splitPlan = planNote('selected', { ...draft, split: true, batch: 2 });
    assert.ok(splitPlan.rounds.length >= 2);
    const part1 = typed.build({ ...draft, locale, split: true, batch: 2, round: 0 });
    const part2 = typed.build({ ...draft, locale, split: true, batch: 2, round: 1 });
    assert.match(part1, locale === 'zh' ? /发明视角（假想初创者重构）/ : /Invention perspective \(hypothetical founder\)/);
    assert.match(part2, locale === 'zh' ? /发明视角延续/ : /Invention continuity/);
    assert.doesNotMatch(part2, locale === 'zh' ? /发明视角（假想初创者重构）/ : /Invention perspective \(hypothetical founder\)/);
  }
});

test('restoreDraft preserves tailored selections, manual unsuitable overrides, invention mode and guidance while sanitizing invalid or legacy data', () => {
  const raw = JSON.stringify({
    typeId: 'definition',
    depth: 'core',
    invention: true,
    selections: {
      'definition/core': ['overview', 'properties', 'well_defined', 'nonexistent', 'argument'],
      'definition/core/invention': ['overview', 'background', 'introduction', 'construction', 'form', 'evidence'],
      'theorem/core': ['overview', 'argument', 'condition_boundary'],
    },
    guidance: {
      definition: {
        properties: { directives: ['preservation', 'preservation', 'bad-dir', 123], note: '保留说明' },
        argument: { directives: ['hypothesis-map'], note: '仅核查良定义' },
        badChapter: { directives: ['x'], note: '丢弃' },
      },
      theorem: {
        argument: { directives: ['hypothesis-map'], note: '' },
      },
    },
  });
  const restored = restoreDraft(typed, raw);
  assert.equal(restored.invention, true);
  assert.deepEqual(restored.selections['definition/core'], ['overview', 'properties', 'well_defined', 'argument']);
  assert.deepEqual(restored.selections['definition/core/invention'], ['overview', 'background', 'introduction', 'construction', 'form', 'evidence']);
  assert.deepEqual(restored.selections['theorem/core'], ['overview', 'argument', 'condition_boundary']);
  assert.deepEqual(restored.guidance.definition.properties, { directives: ['preservation'], note: '保留说明' });
  assert.deepEqual(restored.guidance.definition.argument, { directives: ['hypothesis-map'], note: '仅核查良定义' });
  assert.equal(restored.guidance.definition.badChapter, undefined);
  assert.deepEqual(restored.guidance.theorem.argument, { directives: ['hypothesis-map'], note: '' });

  // Legacy saved payload without guidance or invention fields restores cleanly.
  const legacy = restoreDraft(typed, JSON.stringify({ typeId: 'theorem', depth: 'deep', values: { title: '旧草稿' } }));
  assert.equal(legacy.invention, false);
  assert.deepEqual(legacy.guidance, {});
  assert.equal(legacy.typeId, 'theorem');
  assert.equal(legacy.values.title, '旧草稿');
});
