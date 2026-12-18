import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { startTestServer } from './helpers.mjs';
import { MCS_WEB_ROOT } from '../core/ontology.mjs';
import { PLAYWRIGHT_SPECIFIER, CHROME_PATH } from './browser-runtime.mjs';

const actIds = ['theme', 'pain', 'path', 'methods', 'human', 'infrastructure'];
const zhLabels = [
  ['知识节点化', '关系网络化', '笔记人性化', '从理解处出发'],
  ['内容重合', '路径既定', '前置未对齐', '方法分散'],
  ['教材既定顺序', '你会什么由你声明', '从理解处出发', '围绕问题重组'],
  ['好讲法分散', '一次集齐', '围绕对象汇集', '保留来源与条件'],
  ['动机先于形式', '总览再细节', '条件即反例', '按需展开'],
  ['知识按对象连接', '方法持续汇集', '路径因人而异', '可复用可检索'],
];
const enLabels = [
  ['Knowledge as nodes', 'Relations as a network', 'Notes for humans', 'Start from what you understand'],
  ['Overlapping content', 'A preset path', 'Prerequisites unaligned', 'Methods scattered'],
  ['Textbook order, preset', 'You declare what you know', 'Start from what you understand', 'Reorganise around the question'],
  ['Good explanations scattered', 'Gathered in one pass', 'Converging on the object', 'Sources and conditions kept'],
  ['Motivation before form', 'Overview, then detail', 'Conditions as counterexamples', 'Unfold on demand'],
  ['Knowledge linked by object', 'Methods keep gathering', 'Paths differ by person', 'Reusable and searchable'],
];
const screenshots = resolve(MCS_WEB_ROOT, 'tmp', 'home-narrative');
const errors = [];

async function setAppearance(page, locale, theme) {
  const localeButton = page.getByRole('button', { name: locale === 'en' ? 'EN' : '中文', exact: true });
  if (!(await page.locator('html').getAttribute('lang'))?.startsWith(locale)) await localeButton.click();
  await page.getByText((locale === 'en' ? enLabels : zhLabels)[0][0], { exact: true })
    .and(page.locator('.home-story-annotation-label')).waitFor({ state: 'attached' });
  await page.locator('#theme-select').selectOption(theme);
  await page.waitForFunction(value => document.documentElement.dataset.theme === value, theme);
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

async function expectMode(page, compact) {
  await page.waitForFunction(value => document.querySelector('.home-story')?.classList.contains('is-flow') === value, compact);
}

async function verifyLayout(page, { locale, compact, name }) {
  await expectMode(page, compact);
  await page.locator('.home-story-corner-mark').evaluateAll(images => Promise.all(images.map(image => image.decode())));
  const result = await page.evaluate(function () {
    const root = document.querySelector('.home-story');
    const epsilon = 1;
    const inside = (r, b) => r.left >= b.left - epsilon && r.right <= b.right + epsilon
      && r.top >= b.top - epsilon && r.bottom <= b.bottom + epsilon;
    const intersects = (a, b) => a.left < b.right - epsilon && a.right > b.left + epsilon
      && a.top < b.bottom - epsilon && a.bottom > b.top + epsilon;
    const problems = [];
    const labels = [];
    const ids = [];
    const stages = root.querySelectorAll('.home-story-section');
    const compact = root.classList.contains('is-flow');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (root.querySelector('.home-story-label-layer, .home-story-scene text')) problems.push('残留的 SVG 文字层');
    if (document.documentElement.scrollWidth > innerWidth + epsilon) problems.push('页面横向溢出');
    const active = [...stages].filter(stage => stage.hasAttribute('data-active'));
    if (active.length !== 1) problems.push('当前幕数量不为一');
    const orbit = active[0]?.querySelector('.home-story-orbit');
    if (!reduced && getComputedStyle(orbit).animationPlayState !== 'running') {
      problems.push('当前幕装饰未运行');
    }
    for (const stage of stages) {
      const id = stage.dataset.act;
      ids.push(id);
      const bounds = stage.getBoundingClientRect();
      const copy = stage.querySelector('.home-story-act-copy');
      const copyRect = copy.getBoundingClientRect();
      const panel = stage.querySelector('.home-story-annotations');
      const drawing = stage.querySelector('.home-story-scene');
      const orbit = stage.querySelector('.home-story-orbit');
      const animation = getComputedStyle(orbit);
      if (reduced ? animation.animationName !== 'none' : !stage.hasAttribute('data-active') && animation.animationPlayState !== 'paused') {
        problems.push(id + '：离场后装饰仍在运行');
      }
      if (stage.querySelectorAll('.home-story-scene').length !== 1) problems.push(id + '：背景几何重复挂载');
      if (!inside(copyRect, bounds) || getComputedStyle(copy).opacity !== '1') problems.push(id + '：正文裁切或透明');
      if (!document.getElementById(stage.getAttribute('aria-labelledby'))?.matches('h2')
        || !document.getElementById(stage.getAttribute('aria-describedby'))?.textContent.trim()) {
        problems.push(id + '：缺少标题或画面说明');
      }
      if (compact && (drawing.getBoundingClientRect().top < copyRect.bottom - epsilon
        || panel.getBoundingClientRect().top < drawing.getBoundingClientRect().bottom - epsilon
        || !inside(drawing.getBoundingClientRect(), bounds))) {
        problems.push(id + '：紧凑版阅读顺序错误');
      }
      const rows = [...panel.querySelectorAll('.home-story-annotation')];
      labels.push(rows.map(row => row.querySelector('.home-story-annotation-label').textContent));
      if (rows.length !== 4) problems.push(id + '：关键词数量不为四');
      rows.forEach((row, index) => {
        const label = row.querySelector('.home-story-annotation-label');
        const graphic = row.querySelector('[data-story-anchor]');
        const rowRect = row.getBoundingClientRect();
        const style = getComputedStyle(label);
        const range = document.createRange();
        range.selectNodeContents(label);
        const words = [...range.getClientRects()];
        if (!inside(rowRect, bounds) || intersects(rowRect, copyRect) || !inside(graphic.getBoundingClientRect(), rowRect)
          || words.length === 0 || words.some(rect => !inside(rect, rowRect))
          || parseFloat(style.fontSize) < 14 || style.textOverflow === 'ellipsis'
          || (index > 0 && intersects(rowRect, rows[index - 1].getBoundingClientRect()))) {
          problems.push(id + '：' + label.textContent + ' 图文组越界、重叠或不可读');
        }
      });
      const mark = stage.querySelector('.home-story-corner-mark');
      if (mark && (!mark.complete || mark.naturalWidth === 0
        || !inside(mark.getBoundingClientRect(), bounds) || intersects(mark.getBoundingClientRect(), panel.getBoundingClientRect()))) {
        problems.push(id + '：主题角标裁切、未加载或压到图文组');
      }
    }
    return { ids, labels, problems };
  });
  assert.deepEqual(result.ids, actIds, name);
  assert.deepEqual(result.labels, locale === 'en' ? enLabels : zhLabels, name);
  assert.deepEqual(result.problems, [], name);
  console.log('  ✓ ' + name);
}

async function verifyMotion(page) {
  const motion = await page.evaluate(async () => {
    const stages = [...document.querySelectorAll('.home-story-section')];
    const root = document.querySelector('.home-story');
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const chrome = document.querySelector('.home-story-masthead').getBoundingClientRect().bottom;
    const center = (chrome + innerHeight) / 2;
    const maxScroll = document.documentElement.scrollHeight - innerHeight;
    const bounds = stages.map(stage => {
      const rect = stage.getBoundingClientRect();
      return [Math.max(0, scrollY + rect.top - center), Math.min(maxScroll, scrollY + rect.bottom - center)];
    });
    let maxDrift = 0;
    let maxEndpointError = 0;
    let samples = 0;
    let linkedSamples = 0;
    let bookAnimates = false;
    const hasChanged = [];
    const hasReversed = [];
    for (const [index, stage] of stages.entries()) {
      const reference = new Map();
      const positions = [];
      const pageTransforms = new Set();
      const [start, end] = bounds[index];
      const phases = Array.from({ length: 12 }, (_, i) => (i + 0.5) / 12);
      const rows = [...stage.querySelectorAll('.home-story-annotation')];
      const anchors = rows.map(row => row.querySelector('[data-story-anchor]'));
      for (const phase of [...phases, ...[...phases].reverse()]) {
        const target = start + phase * (end - start);
        window.scrollTo({ top: target, behavior: 'instant' });
        const updated = () => Number(root.dataset.activeAct) === index
          && Math.abs(scrollY - target) <= 1 && Math.abs(Number(stage.dataset.played) - phase) <= 0.015;
        for (let frame = 0; frame < 20 && !updated(); frame += 1) await nextFrame();
        if (!updated()) throw Error(JSON.stringify({
          index, phase, target, scrollY, active: root.dataset.activeAct, progress: stage.dataset.played,
        }));
        positions.push(Number(stage.dataset.played));
        rows.forEach((row, rowIndex) => {
          const box = anchors[rowIndex].getBoundingClientRect();
          const label = row.querySelector('.home-story-annotation-label').getBoundingClientRect();
          const offset = [label.left - box.left, label.top - box.top];
          if (!reference.has(row)) reference.set(row, offset);
          const previous = reference.get(row);
          maxDrift = Math.max(maxDrift, ...offset.map((value, axis) => Math.abs(value - previous[axis])));
          samples += 1;
        });
        for (const link of stage.querySelectorAll('[data-story-annotation-link]')) {
          [link.dataset.from, link.dataset.to].forEach((anchorIndex, endpoint) => {
            const pathPoint = link.getPointAtLength(endpoint ? link.getTotalLength() : 0);
            const { x, y } = pathPoint.matrixTransform(link.getScreenCTM());
            const box = anchors[Number(anchorIndex)].getBoundingClientRect();
            maxEndpointError = Math.max(maxEndpointError, Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2));
            linkedSamples += 1;
          });
        }
        const page = stage.querySelector('[data-story-page="2"]');
        if (page) pageTransforms.add(page.getAttribute('transform'));
      }
      bookAnimates ||= pageTransforms.size > 2;
      hasChanged.push(positions[11] - positions[0] > 0.75);
      hasReversed.push(positions[12] - positions[23] > 0.75);
    }
    return { maxDrift, maxEndpointError, samples, linkedSamples, bookAnimates, hasChanged, hasReversed };
  });
  assert.ok(motion.samples === 6 * 24 * 4 && motion.maxDrift <= 1, JSON.stringify(motion));
  assert.ok(motion.linkedSamples > 0 && motion.maxEndpointError <= 1, JSON.stringify(motion));
  assert.ok(motion.bookAnimates && motion.hasChanged.every(Boolean) && motion.hasReversed.every(Boolean), JSON.stringify(motion));
  console.log('  ✓ 六幕前进与回滚逐帧联动，' + JSON.stringify(motion));
}

async function goToAct(page, index) {
  await page.locator('.home-story-progress button').nth(index).click();
  await page.waitForFunction(act => {
    const root = document.querySelector('.home-story');
    const mastheadBottom = root.querySelector('.home-story-masthead').getBoundingClientRect().bottom;
    const copy = root.querySelectorAll('.home-story-act-copy')[act].getBoundingClientRect();
    const expected = mastheadBottom + Math.max(12, (innerHeight - mastheadBottom - copy.height) / 2);
    return root.dataset.activeAct === String(act) && Math.abs(copy.top - expected) <= 3;
  }, index);
}

const server = await startTestServer();
let browser;
try {
  const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
  browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  await mkdir(screenshots, { recursive: true });

  const context = await browser.newContext({ viewport: { width: 2420, height: 1348 } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.origin);
  await setAppearance(page, 'zh', 'dark');
  await verifyLayout(page, { locale: 'zh', compact: false, name: '2420×1348 中文深色' });
  const startPositions = await page.evaluate(() => [scrollY, Number(document.querySelector('.home-story').dataset.storyProgress)]);
  assert.deepEqual(startPositions, [0, 0]);
  assert.match(await page.locator('.home-story-brand h1').innerText(), /数学认知空间/);
  assert.equal(await page.locator('.home-story-act[data-act="theme"] .home-story-point').count(), 3);
  assert.equal(await page.locator('.home-story-act[data-act="pain"] .home-story-point').count(), 6);
  assert.match(await page.locator('.home-story-act[data-act="pain"] .home-story-boundary').innerText(), /没有测量过教学收益/);
  assert.deepEqual(await page.locator('.home-story-actions a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
    ['/start', '/plan', '/method', '/intro']);
  assert.equal(await page.locator('.home-story-wordmark img').evaluate(image => image.complete && image.naturalWidth > 0), true);
  assert.equal(await page.locator('.story-portrait').count(), 0);

  await page.mouse.move(1100, 500);
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(() => scrollY > 40 && Number(document.querySelector('.home-story').dataset.storyProgress) > 0);
  const afterWheel = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, -120);
  await page.waitForFunction(y => scrollY < y, afterWheel);
  await page.keyboard.press('PageDown');
  await page.waitForFunction(y => scrollY > y + 300, afterWheel);
  assert.equal(await page.locator('.home-story-progress [aria-current="step"]').count(), 1);
  await page.keyboard.press('Home');
  await page.waitForFunction(() => scrollY === 0 && document.querySelector('.home-story').dataset.storyProgress === '0.0000');
  await verifyMotion(page);
  // The narrative displays rounded progress. Finish the native End scroll
  // before sending the opposite key, and check the actual viewport at both ends.
  const bottom = await page.evaluateHandle(() => {
    const state = { settled: false };
    function onEnd() {
      if (Math.abs(scrollY + innerHeight - document.documentElement.scrollHeight) > 1) return;
      state.settled = true;
      document.removeEventListener('scrollend', onEnd);
    }
    document.addEventListener('scrollend', onEnd);
    return state;
  });
  await page.keyboard.press('End');
  await page.waitForFunction(state => state.settled && Number(document.querySelector('.home-story').dataset.storyProgress) === 1, bottom);
  await bottom.dispose();
  await page.keyboard.press('Home');
  await page.waitForFunction(() => scrollY === 0 && Number(document.querySelector('.home-story').dataset.storyProgress) === 0);
  console.log('  ✓ 原生滚轮、键盘、滚动位置和首尾进度一致');

  for (const [index, id] of actIds.entries()) {
    await goToAct(page, index);
    await page.screenshot({ path: resolve(screenshots, 'wide-zh-dark-' + id + '.png') });
  }
  const portrait = page.locator('.story-portrait');
  assert.equal(await portrait.getAttribute('data-visible'), 'false');
  await page.locator('.byline-author').click();
  await page.waitForFunction(() => document.querySelector('.story-portrait')?.getAttribute('data-visible') === 'true');
  console.log('  ✓ 六幕导航与末幕人像点击可用');

  await setAppearance(page, 'en', 'light');
  await verifyLayout(page, { locale: 'en', compact: false, name: '2420×1348 英文浅色' });
  await goToAct(page, 3);
  await page.screenshot({ path: resolve(screenshots, 'wide-en-light-methods.png') });

  for (const [width, height, locale, theme, compact] of [
    [1600, 900, 'zh', 'light', false],
    [1440, 1000, 'en', 'dark', false],
    [1366, 768, 'en', 'light', false],
    [1280, 800, 'zh', 'dark', true],
    [1440, 690, 'en', 'dark', true],
    [390, 844, 'en', 'light', true],
    [320, 740, 'zh', 'dark', true],
  ]) {
    await page.setViewportSize({ width, height });
    await setAppearance(page, locale, theme);
    await verifyLayout(page, { locale, compact, name: `${width}×${height} ${locale} ${theme}` });
    if (width === 390 || width === 320) {
      await page.locator('[data-act="pain"] .home-story-compact-art').scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(screenshots, `compact-${width}-${locale}-pain.png`) });
    }
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('.sidebar-toggle').click();
  await verifyLayout(page, { locale: 'zh', compact: false, name: '1280×800 收起侧栏后恢复桌面图文组' });
  await page.locator('.sidebar-toggle').click();
  await expectMode(page, true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectMode(page, false);
  await page.evaluate(() => { document.documentElement.style.fontSize = '125%'; });
  await verifyLayout(page, { locale: 'zh', compact: true, name: '1440×900 放大文字后切换紧凑版' });
  await page.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
  await expectMode(page, false);
  await page.locator('.home-story-skip').click();
  await page.waitForURL('**/start');
  await page.locator('.start-page').waitFor();
  console.log('  ✓ 学习入口落到开始学习页');
  await context.close();

  for (const [name, options] of [
    ['横屏触屏', { viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: true }],
    ['390px 触屏', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
    ['减少动态效果', { viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' }],
  ]) {
    const compactContext = await browser.newContext(options);
    const compactPage = await compactContext.newPage();
    compactPage.on('pageerror', error => errors.push(error.message));
    await compactPage.goto(server.origin);
    await setAppearance(compactPage, 'en', 'dark');
    await verifyLayout(compactPage, { locale: 'en', compact: true, name });
    if (options.hasTouch && options.viewport.width === 390) {
      const author = compactPage.locator('.byline-author');
      await author.evaluate(button => {
        window.scrollBy({ top: button.getBoundingClientRect().bottom - innerHeight + 8, behavior: 'instant' });
      });
      await author.click();
      await compactPage.waitForFunction(() => {
        const portrait = document.querySelector('.story-portrait');
        if (portrait?.getAttribute('data-visible') !== 'true') return false;
        const { top, bottom } = portrait.getBoundingClientRect();
        const byline = document.querySelector('.home-story-act.is-final .byline').getBoundingClientRect();
        return top >= byline.bottom && bottom <= innerHeight;
      });
      console.log('  ✓ 手机端在屏幕底边点署名后仍完整显示人像');
    }
    if (options.reducedMotion) {
      assert.equal(await compactPage.locator('.home-story-masthead').evaluate(header => getComputedStyle(header).position), 'static');
      assert.equal(await compactPage.locator('.home-story-orbit').first().evaluate(orbit => getComputedStyle(orbit).animationName), 'none');
      assert.equal(await compactPage.locator('.home-story-section[data-played="1.000"]').count(), 6);
      assert.equal(await compactPage.locator('.byline-author, .story-portrait').count(), 0);
    }
    await compactContext.close();
  }
  assert.deepEqual(errors, []);
  console.log('首页六幕叙事验收通过。');
} finally {
  await browser?.close();
  await server.cleanup();
}
