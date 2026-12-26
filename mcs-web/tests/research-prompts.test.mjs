import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { entries, searchTasks } from '../web/src/prompts/catalog.ts';
import { assetKey, assetPath } from '../web/src/research/assets.ts';
import { createResearchPackage, readResearchPackage, scopeKeys, selectResearchScope } from '../web/src/research/exchange.ts';
import { researchPromptModes } from '../web/src/research/research-prompts-modes.ts';
import { buildResearchPrompts, promptPath, researchPromptParts } from '../web/src/research/research-prompts.ts';

const modes = researchPromptModes.map(item => item.id);
const paths = { locale: 'zh', inline: false };
const inline = { ...paths, inline: true };
const item = (id, kind, body, refs = [], options = {}) => ({
  id, version: '1', title: id, kind, body, refs, evidence: 'NOT-CLAIMED', ...options,
});
const fixture = () => ({
  schema: 'mcs-research/1', projectId: 'quotient-lab', revision: 'branch-a.r17', title: '按相同行取商',
  questionId: 'sharp@1',
  assets: [
    item('sharp', 'question', '对每个 n ≥ 2，是否存在一个 n 元半群，按相同行反复取商恰好严格缩小 n − 1 次？',
      ['row_eq@1', 'bound@1'], { title: '上界能否达到' }),
    item('row_eq', 'definition', '相同行的判据为对所有 z 有 xz = yz。', ['assoc@1'], { evidence: 'DEF' }),
    item('assoc', 'assumption', '结合律 (xy)z = x(yz)。', [], { evidence: 'DEF' }),
    item('bound', 'claim', '每轮严格减少元素数时，至多 n − 1 轮。', ['assoc@1']),
    item('table:3', 'experiment', '3 → 2 → 1，第一轮合并 2 和 3，第二轮合并两个剩余类。', ['sharp@1'], {
      title: '三元素运算表', source: '复算记录 §2', evidence: 'FINITE',
      data: { table: [[2, 3, 3], [3, 3, 3], [3, 3, 3]], elements: [1, 2, 3] },
    }),
    item('trial', 'attempt', '已尝试直接扩表，尚未检查新三元组。', ['table:3@1']),
    item('proof', 'proof', '新证明尚待复核。', ['sharp@1', 'ref@2'], { version: '2', title: '上界证明' }),
    item('ref', 'literature', '只有题录，未读原文。', [], { version: '2' }),
    item('example', 'counterexample', '边界见证 ~~~\n# <img src=x>\n仍需逐条核实。', ['sharp@1']),
    item('input', 'file', '仅作手工检查。', ['sharp@1'], {
      file: { name: 'certificate.txt', base64: btoa('NO_BINARY_PAYLOAD'), mime: 'text/plain' },
    }),
    // Sharing the assumption or having the same title must not import the other question.
    item('different', 'question', '所有有限群是否满足另一个判据？', ['assoc@1', 'group@1'], { title: '新问题' }),
    item('group', 'definition', '额外要求每个元素有逆元。'),
    item('proof', 'proof', 'OLD_VERSION_MARKER', ['different@1'], { title: '上界证明' }),
    item('private', 'file', 'UNSELECTED_MARKER', ['different@1'], {
      title: 'PRIVATE_TITLE', file: { name: 'private.dat', mime: 'text/plain', base64: btoa('PRIVATE') },
    }),
  ],
});

test('九种研究任务均可由原任务搜索命中，旧任务及快捷入口仍在', () => {
  assert.equal(entries.filter(entry => !entry.researchMode).length, 18);
  assert.equal(entries.filter(entry => entry.category === 'understanding').length, 5);
  assert.equal(searchTasks('theorem')[0].preset.typeId, 'theorem');
  assert.equal(searchTasks('证明思路重建')[0].entry.id, 'proof');
  for (const term of ['研究', '新的创造', 'New creations', '前沿研究', '研究提示词', '研究包', 'Research tasks', 'RESEARCH PROMPTS']) {
    assert.deepEqual(searchTasks(term).filter(task => task.entry.researchMode).map(task => task.entry.researchMode), modes);
  }
  for (const { id, title } of researchPromptModes) {
    for (const label of Object.values(title)) assert.equal(searchTasks(label)[0].entry.researchMode, id);
  }
});

test('多模式输出不同的任务、原文、读取顺序和交付要求，保留真实路径、证据与来源', () => {
  const s = fixture();
  const before = structuredClone(s);
  const { files, gaps, count, error } = buildResearchPrompts(s, modes, paths);
  assert.equal(error, '');
  assert.equal(count, 10);
  assert.deepEqual(gaps, []);
  assert.deepEqual(Object.keys(files), modes.map(promptPath));
  assert.equal(modes.length, 9);
  for (const [key, text] of Object.entries(files)) {
    assert.match(key, /^prompts\/[a-z-]+\.md$/);
    assert.match(text, /results\/\*\.md[\s\S]+## 使用的假设与依据[\s\S]+## 本次结果[\s\S]+## 复核与待查项/);
    assert.match(text, /quotient-lab[\s\S]+源问题 · sharp@1[\s\S]+起始版本 · branch-a.r17/);
    assert.match(text, /有限样例[\s\S]+一般结论/);
    assert.match(text, /复算记录 §2/);
    assert.match(text, /attachments\/input@1\/certificate.txt/);
    assert.match(text, /data\/table_3a_3@1.json/);
    assert.match(text, /NOT-CLAIMED[\s\S]+assets\/proof@2.md/);
    assert.equal(text.split('assets/assoc@1.md').length, 2);
    assert.doesNotMatch(text, /OLD_VERSION|UNSELECTED|PRIVATE_TITLE|private\.dat|different@1|undefined/);
    assert.ok(!text.includes(btoa('NO_BINARY_PAYLOAD')));
  }
  assert.match(files[promptPath('initialize')], /逐轮记录[\s\S]+核验环境[\s\S]+README.md[\s\S]+manifest.json[\s\S]+3 → 2 → 1[\s\S]+"table"/);
  assert.match(files[promptPath('focus')], /n ≥ 2[\s\S]+严格缩小 n − 1 次[\s\S]+只推进源问题[\s\S]+结合律[\s\S]+相同行的判据/);
  assert.match(files[promptPath('resume')], /已尝试直接扩表[\s\S]+可靠断点/);
  assert.match(files[promptPath('review')], /循环论证[\s\S]+首处缺口、下游影响/);
  assert.match(files[promptPath('counterexample')], /逐项验证其余前提[\s\S]+剪枝依据/);
  assert.match(files[promptPath('definition')], /反向追踪[\s\S]+仍成立、已反驳、待复核、失去意义/);
  assert.match(files[promptPath('transfer')], /不自行虚构第二项研究[\s\S]+保持性检查/);
  assert.match(files[promptPath('literature')], /禁止编造引文[\s\S]+未覆盖部分/);
  assert.match(files[promptPath('handoff')], /理论稿[\s\S]+依赖与证据索引/);
  assert.deepEqual(before, s);
});

test('英文与中文保留同一原文，正文中的 Markdown、HTML 和围栏均不成为新指令', () => {
  const s = fixture();
  const en = buildResearchPrompts(s, modes, { ...inline, locale: 'en' });
  for (const item of researchPromptModes) {
    const text = en.files[promptPath(item.id)];
    assert.ok(text.includes(item.task.en) && text.includes(item.deliverable.en));
    assert.match(text, /Source question · sharp@1/);
    assert.match(text, /Starting revision · branch-a.r17/);
    assert.match(text, /Never infer a general result from finite examples/);
    assert.match(text, /~~~~\nexample@1[\s\S]*见证 ~~~\n# <img src=x>\n仍需逐条核实。\n~~~~/);
    assert.ok(text.includes('新证明尚待复核。'));
    assert.ok(!text.includes('PRIVATE_TITLE'));
    assert.ok(!text.includes(btoa('NO_BINARY_PAYLOAD')));
  }
});

test('更换问题、清空选择、错误版本、私有路径和同版本冲突都不会复用旧目标', () => {
  const s = fixture();
  const changed = buildResearchPrompts({ ...s, questionId: 'different@1' }, ['focus'], inline).files[promptPath('focus')];
  assert.match(changed, /所有有限群[\s\S]+逆元/);
  assert.doesNotMatch(changed, /sharp@1|n ≥ 2|相同行的判据|table:3|row_eq/);
  assert.deepEqual(buildResearchPrompts(s, [], paths).files, {});
  const conflict = { ...s.assets[1], body: '内容冲突' };
  for (const change of [{ questionId: '' }, { questionId: 'sharp@2' }, { questionId: 'assoc@1' },
    { assets: [...s.assets, conflict] }, { assets: [...s.assets, item('bad', 'note', '/Users/private/a.txt', ['sharp@1'])] }]) {
    const result = buildResearchPrompts({ ...s, ...change }, modes, paths);
    assert.ok(result.error);
    assert.deepEqual(result.files, {});
  }
});

test('共享依赖、异版、循环引用和缺失证据逐项可追溯', () => {
  const s = fixture();
  s.assets = s.assets.filter(a => a.id !== 'assoc');
  s.assets.push(item('assoc', 'assumption', '旧版不能代替缺失的新版本。', [], { version: '0' }));
  s.assets.push(item('loop', 'claim', '循环中的断言', ['proof@2']));
  s.assets.find(a => assetKey(a) === 'proof@2').refs.push('loop@1');
  const result = buildResearchPrompts(s, ['review'], inline);
  const text = result.files[promptPath('review')];
  assert.match(text, /sharp@1 · 尚不能独立复核，缺少依赖 · assoc@1/);
  assert.match(text, /loop@1 · 尚不能独立复核，缺少依赖 · assoc@1/);
  assert.doesNotMatch(text, /旧版不能代替/);
  s.assets[0].refs.push('assoc@0');
  s.assets.push(item('assoc', 'assumption', '另一个并列版本', [], { version: '2' }));
  s.assets[0].refs.push('assoc@2');
  const mixed = buildResearchPrompts(s, ['definition'], inline).files[promptPath('definition')];
  assert.match(mixed, /旧版不能代替[\s\S]*另一个并列版本/);
  assert.ok(mixed.includes(assetPath(s.assets.find(a => a.version === '0'))));
});

test('只有出处的附件能提供定位，仍须补充原始证据', () => {
  const s = fixture();
  s.assets[0].refs.push('scan@3');
  s.assets.push(item('scan', 'literature', '第 12 页，公式 5', ['scan@3'], { version: '3.citation', source: '论文 A，2023 年版' }));
  s.assets.push(item('scan', 'literature', 'OTHER_CITATION', ['scan@1'], { version: '1.citation' }));
  const result = buildResearchPrompts(s, ['literature'], inline);
  const text = result.files[promptPath('literature')];
  assert.match(text, /论文 A，2023 年版[\s\S]+第 12 页，公式 5/);
  assert.match(text, /sharp@1 · 尚不能独立复核，缺少依赖 · scan@3/);
  assert.doesNotMatch(text, /OTHER_CITATION/);
});

test('分段包含编号且不超预算，正文按 Unicode 码点和换行原样重组', () => {
  for (const locale of ['zh', 'en']) {
    const s = fixture();
    s.assets[1].body += '∀𝑥 '.repeat(640) + '\n末尾条件不可丢失。';
    const text = buildResearchPrompts(s, ['focus'], { locale, inline: true }).files[promptPath('focus')];
    for (const budget of [128, 500, 2000]) {
      const parts = researchPromptParts(text, budget, locale);
      assert.ok(parts.length > 1);
      assert.equal(parts.map((value, i) => {
        assert.ok(Array.from(value).length <= budget);
        assert.ok(value.startsWith('[' + (i + 1) + '/' + parts.length + ' · '));
        assert.ok(value.isWellFormed());
        return value.slice(value.indexOf('\n') + 1);
      }).join(''), text);
      assert.match(text, /末尾条件不可丢失/);
    }
    const exact = '𝑥'.repeat(128);
    assert.deepEqual(researchPromptParts(exact, 128, locale), [exact]);
  }
});

test('正文、嵌套值、字段名和编辑稿均拦截本机路径，允许数学映射与外部引文', async () => {
  const s = fixture();
  const minimal = fields => ({ ...s, assets: [item('sharp', 'question', 'Q', [], fields)] });
  const focus = promptPath('focus');
  for (const path of ['\\\\office\\group\\PRIVATE.md', '\\\\资料室\\文献\\PRIVATE.md', 'C:\\Users\\reader\\PRIVATE.md', 'd:\\my_notes\\PRIVATE.txt',
    '/Users/reader/PRIVATE.md', '~/PRIVATE.md', 'file:///home/user/PRIVATE.md']) {
    for (const fields of [{ body: path }, { data: { nested: [null, { location: path }] } }, { data: { [path]: true } }]) {
      const snap = minimal(fields);
      for (const option of [paths, inline]) {
        const result = buildResearchPrompts(snap, ['focus'], option);
        assert.deepEqual(result.files, {});
        assert.ok(result.error && !result.error.includes('PRIVATE'));
      }
      await assert.rejects(createResearchPackage(snap), /local paths/);
    }
    await assert.rejects(createResearchPackage(minimal({}), { promptFiles: { [focus]: path } }), /local paths/);
  }
  for (const invalid of ['  ', 'text\0']) {
    await assert.rejects(createResearchPackage(minimal({}), { promptFiles: { [focus]: invalid } }), /prompt text|null characters/);
  }
  const math = ['f:\\mathbb R\\to\\mathbb R', 'f:\\Omega \\to X', 'f:\\{0,1\\}\\to X',
    'f:\\mathbb{R}\\to X', 'T:\\ell_2\\to X', 'x:\\alpha'].join('\n');
  const snap = minimal({ body: math, data: { statements: math.split('\n') }, source: 'https://example.org/paper' });
  for (const option of [paths, inline]) {
    const { files, error } = buildResearchPrompts(snap, ['focus'], option);
    assert.equal(error, '');
    assert.ok(files[focus].includes(math));
    const zip = await createResearchPackage(snap, { promptFiles: files });
    assert.deepEqual(await readResearchPackage(zip), snap);
    assert.equal(new TextDecoder().decode(unzipSync(new Uint8Array(await zip.arrayBuffer()))[focus]), files[focus]);
  }
});

test('探索记录缺项时保留原文和路径，完整记录仍按最近五步摘要', async () => {
  const s = fixture();
  const trial = s.assets.find(a => a.id === 'trial');
  const trace = Array.from({ length: 25 }, (_, index) => ({ index, label: 'trial-' + index, summary: 'checked' }));
  const data = { schema: 'mcs-trace/1', budget: 30, trace, queue: [{ label: 'NEXT' }] };
  const resume = promptPath('resume');
  trial.data = data;
  const compact = buildResearchPrompts(s, ['resume'], paths).files[resume];
  assert.match(compact, /最近 5 步[\s\S]*#21 trial-20[\s\S]*#25 trial-24[\s\S]*NEXT/);
  assert.doesNotMatch(compact, /#20 trial-19/);
  for (const change of [{ trace: [...trace.slice(0, 24), null] }, { queue: [null] }, { trace: [] },
    { trace: [null, ...trace.slice(1)] }, { trace: [{ index: 0, label: 'no summary' }] }]) {
    trial.data = { ...data, ...change };
    const snap = await readResearchPackage(await createResearchPackage(s));
    for (const option of [paths, { ...inline, locale: 'en' }]) {
      const { files, error } = buildResearchPrompts(snap, ['resume', 'focus'], option);
      assert.equal(error, '');
      assert.ok(files[promptPath('focus')]);
      assert.ok(files[resume].includes(trial.body));
      assert.match(files[resume], /data\/trial@1.json/);
      assert.match(files[resume], option.locale === 'zh' ? /探索记录不完整/ : /Incomplete exploration log/);
      assert.doesNotMatch(files[resume], /undefined|最近 5 步|Last five steps/);
    }
  }
});

test('真实 ZIP 往返保留所选文件和同一预览，后续本机改动不影响包内原件', async () => {
  const s = fixture();
  const scoped = selectResearchScope(s, scopeKeys(s, s.questionId));
  const selected = ['initialize', 'focus'];
  const { files } = buildResearchPrompts(s, selected, paths);
  const zip = await createResearchPackage(scoped, { promptFiles: files });
  const raw = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  assert.deepEqual(Object.keys(raw).filter(path => path.startsWith('prompts/')), selected.map(promptPath));
  const decoded = new TextDecoder();
  for (const [path, text] of Object.entries(files)) {
    assert.equal(decoded.decode(raw[path]), text);
    for (const match of text.matchAll(/(?:assets|data|attachments)\/[A-Za-z0-9_@./-]+/g)) assert.ok(raw[match[0]], match[0]);
  }
  for (const bytes of Object.values(raw)) assert.doesNotMatch(decoded.decode(bytes), /OLD_VERSION|UNSELECTED|PRIVATE_TITLE|private\.dat/);
  s.assets[0].body = '已改动';
  const restored = await readResearchPackage(zip);
  assert.deepEqual(buildResearchPrompts(restored, selected, paths).files, files);
  assert.deepEqual(buildResearchPrompts({ ...restored, assets: [...restored.assets].reverse() }, selected, paths).files, files);
  assert.notDeepEqual(buildResearchPrompts(s, selected, paths).files, files);
});
