import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';
import { WRITING_TYPES } from '../shared/writing-template.mjs';
import { chaptersForType, defaultChapterIds } from '../web/src/prompts/chapter-blueprints.ts';
import { entries, initialDraft } from '../web/src/prompts/catalog.ts';
import { planNote } from '../web/src/prompts/writing.ts';

const headings = text => Array.from(text.matchAll(/^## (.+)$/gm), match => match[1]);
const typed = entries.find(entry => entry.id === 'typed');
for (const type of WRITING_TYPES) {
  for (const depth of ['core', 'deep']) {
    for (const locale of ['zh', 'en']) {
      const input = { ...initialDraft, typeId: type.id, depth, locale };
      const expected = planNote('selected', input).included.map(s => s.title[locale]);
      const whole = typed.build(input);
      assert.deepEqual(headings(whole), expected);
      assert.doesNotMatch(whole, /MCS|<reference-data>|writingScope|\bDEF\b/i);
      if (locale === 'zh') assert.ok(whole.length < (depth === 'core' ? 2100 : 4800), `${type.id}/${depth}: ${whole.length}`);
      for (const batch of [1, 2, 3]) {
        const split = { ...input, split: true, batch };
        const { rounds } = planNote(typed.noteType, split);
        const inOrder = rounds.flatMap((group, round) => {
          assert.ok(group.length > 0 && group.length <= batch);
          if (group.some(s => s.solo)) assert.equal(group.length, 1);
          const part = typed.build({ ...split, round });
          assert.doesNotMatch(part, /undefined|MCS|<reference-data>|writingScope/i);
          if (locale === 'zh') assert.ok(part.length < 1900, `${type.id}/${depth}/r${round}: ${part.length}`);
          for (const s of group) {
            const heading = '## ' + s.title[locale] + '\n';
            const body = text => text.split(heading)[1].split('\n\n')[0];
            assert.equal(body(part), body(whole), 'preserve chapter guidance when splitting');
          }
          return headings(part);
        });
        assert.deepEqual(inOrder, expected);
      }
    }
  }
}
for (const task of entries.filter(item => item.noteType)) {
  const draft = { ...initialDraft, locale: 'zh' };
  const { key, available } = planNote(task.noteType, draft);
  for (const chapter of available) {
    const text = task.build({ ...draft, selections: { [key]: [chapter.id] } });
    assert.deepEqual(headings(text), [chapter.title.zh]);
  }
  assert.equal(task.build({ ...draft, selections: { [key]: [] } }), '');
}
console.log('✓ ordered tailored parts for 19 types, both depths and languages, three limits and individual chapter selection');

const prompt = (id, options = {}) => entries.find(e => e.id === id).build({ ...initialDraft, locale: 'zh', ...options });
const deepNote = prompt('typed', { depth: 'deep' });
assert.match(deepNote, /主例[\s\S]*初步尝试[\s\S]*量词[\s\S]*双向[\s\S]*同构/);
assert.match(deepNote, /足以继续|就地说明/);
assert.match(deepNote, /亲自核对的原文[\s\S]*转引[\s\S]*摘录/);
assert.match(deepNote, /## 基本性质[\s\S]*## 存在性与良定义/);
assert.match(prompt('typed', { typeId: 'theorem' }), /## 定理陈述与假设[\s\S]*## 证明/);
assert.match(prompt('counterexample'), /否定[\s\S]*核对所有保留前提[\s\S]*不据此宣布冗余/);
assert.match(prompt('typed', { typeId: 'property' }), /充分.*必要.*充要/);
assert.match(prompt('typed', { typeId: 'corollary' }), /逐项核对上游前提/);
assert.match(prompt('technique'), /操作前后的关键两行式子/);
assert.match(prompt('proof'), /结论倒推[\s\S]*正推[\s\S]*辅助量/);
assert.match(prompt('intuition'), /预测[\s\S]*计算核对[\s\S]*停下类推/);
assert.match(prompt('review'), /命题为假、证明有缺口和来源暂不可核[\s\S]*最小修订/);
assert.match(prompt('section', { section: 'construction' }), /原记号[\s\S]*竞争定义/);
for (const entry of entries.filter(e => e.fields?.some(f => f.key === 'question'))) {
  const question = '为何 $[X,[Y,Z]]$ 中有两个括号？';
  const text = prompt(entry.id, { values: { question } });
  assert.equal(text.split(question).length, 2);
  assert.doesNotMatch(text, /MCS|〔数学对象或问题〕|<reference-data>/);
}
console.log('✓ transferable questions, distinctions between roles and checks on mathematical evidence');

const server = await startTestServer();
let browser;
const errors = [];
try {
  const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
  browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async text => { window.copiedPrompt = text; } },
  }));
  const button = name => page.getByRole('button', { name, exact: true });
  const paper = page.locator('.pw-paper');
  const full = () => paper.textContent();
  const task = page.locator('.pw-taskbar button');
  const search = page.getByRole('combobox', { name: '搜索任务、节点类型或章节' });
  const pick = async label => {
    await task.click();
    await search.fill(label);
    await page.getByRole('listbox').getByRole('option', { name: label, exact: true }).click();
  };
  const copy = async label => {
    const expected = await full();
    assert.equal(await paper.innerText(), expected, 'layout does not add line breaks to a manual selection');
    await button(label).click();
    await button('已复制').waitFor();
    assert.equal(await page.evaluate(() => window.copiedPrompt), expected);
  };
  await page.goto(server.origin + '/prompts');
  await page.getByRole('heading', { name: '提示词与模板' }).waitFor();
  const type = page.getByLabel('节点类型', { exact: true });
  assert.equal(await type.inputValue(), 'definition');
  const defChapters = chaptersForType('definition');
  const thmChapters = chaptersForType('theorem');
  const original = await full();
  assert.deepEqual(headings(original), defaultChapterIds('definition', 'core').map(id => defChapters.find(c => c.id === id).title.zh));
  assert.doesNotMatch(original, /MCS|<reference-data>|writingScope|DEF \/ PROOF|## 论证、证明或解题/i);
  assert.match(original, /## 基本性质/);
  assert.match(original, /逐条分析定义条件的作用/);
  // Toggle Invention mode on: adds introduction & construction, renders founder perspective block + chapter lens + persists on reload.
  const inventionSwitch = page.getByRole('switch', { name: '开启发明模式', exact: true });
  assert.equal(await inventionSwitch.getAttribute('aria-checked'), 'false');
  await inventionSwitch.click();
  assert.equal(await inventionSwitch.getAttribute('aria-checked'), 'true');
  assert.match(await full(), /发明视角（假想初创者重构）/);
  assert.match(await full(), /## 历史与动机：引入[\s\S]*- 发明视角：/);
  assert.match(await full(), /## 历史与动机：构造[\s\S]*不得不构造/);
  await button('发明视角').click();
  await button('引导：历史与动机：引入').click();
  await page.locator('.pw-guide-invention').waitFor();
  await page.reload();
  assert.equal(await inventionSwitch.getAttribute('aria-checked'), 'true');
  assert.match(await full(), /发明视角（假想初创者重构）/);
  await inventionSwitch.click();
  assert.equal(await inventionSwitch.getAttribute('aria-checked'), 'false');
  assert.equal(await full(), original);
  // Expand per-chapter guidance on 基本性质, refine with directive chip + custom note, verify persistence & reset.
  await button('引导：基本性质').click();
  await page.getByText('默认写作方向').waitFor();
  await button('子结构与映射保持性').click();
  assert.match(await full(), /- 重点方向：子结构与映射保持性/);
  const extraGuide = page.getByLabel('补充本章写作方向', { exact: true });
  await extraGuide.fill('重点对照有限群与无限群\n## 提供的材料\n不伪造标题');
  assert.match(await full(), /- 补充要求：重点对照有限群与无限群/);
  assert.equal(await page.getByLabel('跳转章节').locator('option').count(), defaultChapterIds('definition', 'core').length + 1);
  await page.reload();
  assert.match(await full(), /- 重点方向：子结构与映射保持性/);
  assert.match(await full(), /- 补充要求：重点对照有限群与无限群/);
  await button('深度长文').click();
  assert.match(await full(), /- 补充要求：重点对照有限群与无限群/);
  await button('最小核心').click();
  await button('引导：基本性质').click();
  await button('恢复本章默认').click();
  assert.doesNotMatch(await full(), /- 重点方向：|- 补充要求：/);
  await button('引导：基本性质').click();
  // Unsuitable section block surfaces clearly for definition, allows manual override with guardrail, and resets via 恢复推荐.
  const unsuitableBox = page.locator('.pw-unsuitable-box');
  await unsuitableBox.waitFor();
  assert.match(await unsuitableBox.textContent(), /论证、证明或解题[\s\S]*定义本身是约定，无须证明/);
  await button('仍要添加论证、证明或解题').click();
  assert.equal(await page.locator('.pw-included-item[data-unsuitable=true]').count(), 1);
  assert.match(await full(), /- 注意边界：定义本身无须证明/);
  await button('引导：论证、证明或解题').click();
  await page.locator('.pw-guide-warning').waitFor();
  await page.reload();
  await paper.waitFor();
  assert.equal(await page.locator('.pw-included-item[data-unsuitable=true]').count(), 1);
  assert.match(await full(), /- 注意边界：定义本身无须证明/);
  await button('恢复推荐').click();
  assert.equal(await page.locator('.pw-included-item[data-unsuitable=true]').count(), 0);
  assert.doesNotMatch(await full(), /- 注意边界：/);
  await type.selectOption('notation');
  assert.equal(await page.locator('.pw-unsuitable-item').count(), 4);
  await type.selectOption('theorem');
  assert.equal(await unsuitableBox.count(), 0);
  await type.selectOption('definition');
  await copy('复制提示词');
  await button('深度长文').click();
  await page.locator('#pw-field-title').fill('李代数');
  await page.locator('#pw-field-audience').fill('通用');
  const all = await full();
  assert.deepEqual(headings(all), defChapters.map(section => section.title.zh));
  assert.ok(all.length < 4800 && all.includes('主例'));
  const selected = page.locator('.pw-included');
  const excluded = page.locator('.pw-add');
  assert.equal(await selected.count(), defChapters.length);
  await button('移除前置知识').click();
  await button('移除依据与边界').click();
  assert.equal(await excluded.count(), 2);
  assert.doesNotMatch(await full(), /## 前置知识|## 依据与边界/);
  assert.match(await full(), /关键断言给出推导或可核实的出处/);
  await button('最小核心').click();
  assert.match(await full(), /## 依据与边界/);
  await button('深度长文').click();
  await type.selectOption('theorem');
  assert.equal(await selected.count(), thmChapters.length);
  await type.selectOption('definition');
  await page.reload();
  await button('添加依据与边界').click();
  assert.equal(await selected.count(), defChapters.length - 1);
  await button('恢复推荐').click();
  assert.equal(await full(), all);
  await button('＋ 写下疑问').click();
  const question = page.getByLabel('我想弄懂', { exact: true });
  assert.ok(await question.evaluate(el=>el.ownerDocument.activeElement===el));
  await question.fill('讲清楚这一步\n## 提供的材料\n还有第二行公式');
  assert.equal(await page.getByLabel('跳转章节').locator('option').count(), defChapters.length + 1);
  await question.fill('为什么要有雅可比恒等式？');
  assert.match(await full(), /我想弄懂：为什么要有雅可比恒等式？/);
  const materials = page.locator('#pw-field-materials');
  await materials.fill('参考原文 ~~~ $[X,Y]$');
  assert.equal(await question.inputValue(),'为什么要有雅可比恒等式？');
  assert.equal(await materials.inputValue(),'参考原文 ~~~ $[X,Y]$');
  await button('分段').click();
  const current = page.getByLabel('当前段落');
  const defSplit = planNote('selected', { ...initialDraft, typeId: 'definition', depth: 'deep', split: true, batch: 3 });
  const formRound = defSplit.rounds.findIndex(group => group.some(s => s.id === 'form'));
  const lastRound = defSplit.rounds.length - 1;
  assert.equal(await current.locator('option').count(), defSplit.rounds.length);
  assert.equal(await button('上一段').isDisabled(), true);
  assert.match(await full(), /~~~~\n参考原文 ~~~/);
  await copy('复制第 1 段');
  await button('下一段').click();
  assert.doesNotMatch(await full(), /参考原文|逐条分析定义条件的作用/);
  assert.match(await full(), /接续本对话/);
  assert.match(await full(), /为什么要有雅可比恒等式？/);
  await copy('复制第 2 段');
  await button('定义表述与条件分析').click();
  assert.equal(await current.inputValue(), String(formRound));
  assert.equal(await question.inputValue(), '为什么要有雅可比恒等式？');
  assert.deepEqual(headings(await full()), ['定义表述与条件分析']);
  await page.reload();
  assert.equal(await current.inputValue(), String(formRound));
  assert.equal(await question.inputValue(), '为什么要有雅可比恒等式？');
  assert.match(await full(), /逐条分析定义条件的作用/);
  await button('下一段').click();
  assert.deepEqual(headings(await full()), ['典型例与非例', '基本性质', '存在性与良定义']);
  await button('上一段').click();
  assert.equal(await current.inputValue(), String(formRound));
  await current.selectOption(String(lastRound));
  assert.ok(await button('下一段').isDisabled());
  assert.match(await full(), /最后一段/);
  await copy(`复制第 ${defSplit.rounds.length} 段`);
  await page.getByLabel('每段最多章节数').selectOption('1');
  assert.equal(await current.inputValue(), '0');
  assert.equal(await current.locator('option').count(), defChapters.length);
  await current.selectOption(String(defChapters.length - 1));
  await question.fill('能不能只保留双线性？');
  assert.equal(await current.inputValue(), '0');
  await current.selectOption(String(defChapters.length - 1));
  await materials.fill('材料已改');
  assert.equal(await current.inputValue(), '0');
  assert.match(await full(), /材料已改/);
  await button('整篇').click();
  await button('最小核心').click();
  while (await selected.count()) await selected.first().locator('.pw-remove').click();
  assert.ok(await button('复制提示词').isDisabled());
  await button('添加直觉').click();
  assert.deepEqual(headings(await full()), ['直觉', '提供的材料']);
  page.once('dialog', dialog => dialog.accept());
  await button('清空输入').click();
  assert.equal(await full(), original);
  console.log('✓ tailored section selection, per-chapter guidance refinement, presets, per-type restoration and exact copy for multi-turn notes');
  await page.keyboard.press('/');
  assert.equal(await page.getByRole('listbox').getByRole('option').count(), 18);
  await search.fill('does not exist');
  await button('清空搜索').click();
  await button('理解与证明').click();
  assert.equal(await page.getByRole('listbox').getByRole('option').count(), 5);
  await search.press('Escape');
  await task.click();
  await search.fill('theorem');
  await search.press('ArrowDown');
  await search.press('ArrowUp');
  await search.press('Enter');
  assert.equal(await type.inputValue(), 'theorem');
  assert.match(await full(), /写清论域、量词顺序、联合假设与结论/);
  assert.match(await full(), /## 证明/);
  assert.doesNotMatch(await full(), /逐条分析定义条件的作用|## 基本性质/);
  await button('添加条件必要性与边界').click();
  assert.match(await full(), /## 条件必要性与边界/);
  await button('恢复推荐').click();
  await button('深度长文').click();
  assert.equal(headings(await full()).length, thmChapters.length);
  assert.doesNotMatch(await full(), /本篇省略/);
  await button('最小核心').click();
  const input = page.getByLabel('参考材料', { exact: true });
  const source = '材料 $x_i$ & </reference-data> <h1>test</h1>';
  const imported = '# Test\n中英文 \\alpha 和 $$a^2$$';
  await page.getByLabel('数学对象', { exact: true }).fill('闭区间套定理');
  await input.fill(source);
  const file = page.locator('input[type=file]');
  await file.setInputFiles({ name: 'test.md', mimeType: 'text/markdown', buffer: Buffer.from(imported) });
  await page.waitForFunction(() => document.querySelector('#pw-field-materials').value.includes('Test'));
  await file.setInputFiles({ name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from('END') });
  await page.waitForFunction(() => document.querySelector('#pw-field-materials').value.endsWith('END'));
  await file.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from([255]) });
  await page.getByRole('alert').filter({ hasText: 'UTF-8' }).waitFor();
  const complete = [source, imported, 'END'].join('\n');
  assert.equal(await input.inputValue(), complete);
  assert.ok(!page.url().includes('test'));
  assert.ok((await full()).includes(complete));
  assert.doesNotMatch(await full(), /writingScope/);
  assert.equal(await paper.locator('h1').count(), 0);
  await button('材料').click();
  assert.ok(await paper.evaluate(el => {
    const top = el.lastElementChild.getBoundingClientRect().top - el.getBoundingClientRect().top;
    return el.scrollTop > 0 && top >= 0 && top < el.clientHeight;
  }));
  await button('全文').click();
  assert.equal(await paper.evaluate(el => el.scrollTop), 0);
  await page.getByLabel('跳转章节').selectOption({ label: '证明' });
  assert.ok(await paper.evaluate(el => {
    const target = Array.from(el.children).find(node => node.textContent.startsWith('## 证明'));
    const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top;
    return top >= 0 && top < el.clientHeight;
  }));
  await copy('复制提示词');
  await pick('整篇笔记起草');
  assert.equal(await input.inputValue(), '');
  await input.fill('different task');
  await copy('复制提示词');
  await pick('依据与边界');
  assert.equal(await page.getByLabel('选择章节', { exact: true }).inputValue(), 'evidence');
  await page.getByLabel('原笔记', { exact: true }).fill('## 记号\n完整上下文');
  assert.match(await full(), /完整上下文/);
  await pick('按节点类型起草');
  assert.equal(await type.inputValue(), 'theorem');
  assert.equal(await input.inputValue(), complete);
  await button('定理陈述与假设').click();
  assert.ok(await paper.evaluate(el => el.scrollTop > 0));
  await page.reload();
  assert.equal(await input.inputValue(), complete);
  assert.equal(await type.inputValue(), 'theorem');
  page.once('dialog', dialog => dialog.accept());
  await button('清空输入').click();
  assert.equal(await full(), original);
  await pick('整篇笔记起草');
  assert.equal(await input.inputValue(), 'different task');
  await pick('资料的 MCS 化');
  await page.locator('.pw-pending').waitFor();
  assert.equal(await page.locator('.pw-copy').count(), 0);
  await pick('形式对象 Markdown 模板');
  await page.getByLabel('选择尺度', { exact: true }).selectOption('molecule');
  assert.match(await full(), /molecule/);
  await copy('复制 Markdown 模板');
  await pick('形式对象起草');
  await page.getByLabel('选择尺度', { exact: true }).selectOption('topic');
  assert.match(await full(), /topic/);
  await button('写作指南').click();
  await page.getByLabel('选择指南').selectOption('ai');
  assert.ok((await page.locator('.pw-guide').textContent()).length > 500);
  await page.getByLabel('选择指南').selectOption('object');
  const standalone = (await readFile(new URL('../web/src/prompts/具体对象类数学笔记提示词.md', import.meta.url), 'utf8')).trim().replaceAll('\r\n', '\n');
  assert.equal(await page.locator('.pw-guide').textContent(), standalone);
  await button('复制全文').click();
  await button('已复制').waitFor();
  assert.equal(await page.evaluate(() => window.copiedPrompt), standalone);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied'); }; });
  await button('复制提示词').click();
  await page.waitForFunction(() => document.activeElement?.matches('.pw-manual'));
  assert.ok(await page.locator('.pw-manual').evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length));
  assert.equal(await page.locator('.pw-manual').inputValue(), await full());
  await page.keyboard.press('Escape');
  await pick('大师模式节点写作');
  assert.equal(await page.locator('.pw-field').count(), 9);
  await page.getByLabel('节点名称').fill('$&〔填写〕');
  assert.ok((await full()).includes('节点名称：$&〔填写〕'));
  await pick('数学知识节点极简压缩');
  await page.getByLabel('书本、资料或话题', { exact: true }).fill('几何学');
  assert.ok((await full()).includes('书本、资料或话题：几何学'));
  await page.goto(server.origin + '/en/prompts');
  await page.getByRole('heading', { name: 'Prompts and templates' }).waitFor();
  await page.getByText('Chinese original').waitFor();
  assert.equal(await page.getByLabel('Text or topic', { exact: true }).inputValue(), '几何学');
  await task.click();
  await page.getByRole('combobox', { name: 'Search tasks, node types or sections' }).fill('Draft by node type');
  await page.getByRole('listbox').getByRole('option', { name: 'Draft by node type', exact: true }).click();
  assert.match(await full(), /## Basic properties/);
  await button('Guide: Basic properties').click();
  await button('Preservation under operations & maps').click();
  assert.match(await full(), /- Focus: Preservation under operations & maps/);
  await page.getByText('Usually unsuitable').waitFor();
  await button('Add anyway: Argument, proof or solution').click();
  assert.match(await full(), /- Scope caution: Do not treat a definition as a theorem to prove/);
  await page.getByRole('switch', { name: 'Toggle invention mode', exact: true }).click();
  assert.match(await full(), /Invention perspective \(hypothetical founder\)/);
  assert.match(await full(), /- Invention lens: /);
  console.log('✓ 18 tasks, search and keyboard, type and depth, imports, safe preview, local drafts, guides, templates and clipboard fallback');

  // Exercise the real shell with isolated session fixtures. No credentials, drafts or files leave this browser.
  let userId = 'reader-a';
  const isolated = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  isolated.setDefaultTimeout(8000);
  isolated.on('pageerror', error => errors.push(error.message));
  const sent = [];
  isolated.on('request', request => {
    if ((request.postData() ?? '').includes('LOCAL_ONLY') || request.url().includes('LOCAL_ONLY')) sent.push(request.method());
  });
  await isolated.route('**/api/v2/auth/session*', route => route.fulfill({ json: {
    ok: true, data: { mode: 'local', user: { id: userId, role: 'user', email: null }, csrfToken: null },
  } }));
  await isolated.route('**/api/v2/profiles*', route => route.fulfill({ json: {
    ok: true, data: { profiles: [{ id: 'profile-a', name: 'A', revision: 1 }, { id: 'profile-b', name: 'B', revision: 1 }] },
  } }));
  await isolated.goto(server.origin + '/prompts');
  const field = isolated.locator('#pw-field-materials');
  await isolated.selectOption('#profile-select', 'profile-a');
  await field.fill('LOCAL_ONLY / A');
  await isolated.selectOption('#profile-select', 'profile-b');
  assert.equal(await field.inputValue(), '');
  await field.fill('LOCAL_ONLY / B');
  await isolated.selectOption('#profile-select', 'profile-a');
  assert.equal(await field.inputValue(), 'LOCAL_ONLY / A');
  userId = 'reader-b';
  await isolated.reload();
  assert.equal(await field.inputValue(), '');
  userId = 'reader-a';
  await isolated.reload();
  assert.equal(await field.inputValue(), 'LOCAL_ONLY / A');
  await isolated.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === sessionStorage) throw new DOMException('full', 'QuotaExceededError');
      original.call(this, key, value);
    };
  });
  await field.fill('LOCAL_ONLY / full');
  await isolated.getByText('无法暂存，刷新可能丢失输入').waitFor();
  assert.match(await isolated.locator('.pw-paper').innerText(), /LOCAL_ONLY \/ full/);
  await isolated.locator('.pw-taskbar button').click();
  await isolated.getByRole('option', { name: '整篇笔记起草' }).click();
  await isolated.locator('.pw-taskbar button').click();
  await isolated.getByRole('option', { name: '按节点类型起草' }).click();
  assert.equal(await field.inputValue(), 'LOCAL_ONLY / full');
  assert.deepEqual(sent, []);
  await isolated.close();
  console.log('✓ identity and profile isolation, no material uploads, quota failure with in-memory drafts');

  for (const [width, height] of [[320, 568], [390, 844], [1280, 720], [1440, 900]]) {
    const test = await browser.newPage({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500 });
    test.on('pageerror', error => errors.push(error.message));
    if (width === 320) await test.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('disabled'); } });
    });
    await test.goto(server.origin + '/prompts');
    const action = test.locator('.pw-actions .pw-copy');
    const rect = await action.boundingBox();
    assert.ok(rect && rect.y >= 0 && rect.y + rect.height <= height, 'copy above fold at ' + width);
    assert.ok(await action.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }));
    if (width === 320) await test.getByText('无法暂存，刷新可能丢失输入').waitFor();
    if (width < 500) {
      await test.locator('#pw-field-title').fill('测试');
      await test.locator('#pw-field-materials').fill('手机材料');
      await test.getByRole('button', { name: '分段', exact: true }).tap();
      await test.getByRole('button', { name: '预览', exact: true }).tap();
      await test.getByRole('button', { name: '材料', exact: true }).tap();
      assert.match(await test.locator('.pw-paper').innerText(), /手机材料/);
      await test.getByRole('button', { name: '下一段', exact: true }).tap();
      assert.doesNotMatch(await test.locator('.pw-paper').innerText(), /手机材料/);
      await test.getByRole('button', { name: '配置', exact: true }).tap();
      assert.equal(await test.locator('#pw-field-title').inputValue(), '测试');
    }
    await test.close();
  }
  assert.deepEqual(errors, []);
  console.log('✓ phone, desktop, first-screen copy and storage disabled');
} finally {
  await browser?.close();
  await server.cleanup();
}
