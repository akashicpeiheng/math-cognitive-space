import assert from 'node:assert/strict';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';

const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
const app = await startTestServer({ lean: { enabled: false } });
const browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
const errors = [];

async function open(mobile, indexReady, query = '', viewport) {
  const page = await browser.newPage({
    viewport: viewport ?? (mobile ? { width: 390, height: 844 } : { width: 1330, height: 798 }),
    hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce', colorScheme: mobile ? 'light' : 'dark',
  });
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push(e.message));
  if (indexReady) await page.route('**/ontology/mcs-explore*', async route => {
    await indexReady;
    await route.continue();
  });
  await page.goto(app.origin + (mobile ? '/en/mcs' : '/mcs') + query, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-mcs-atlas]').waitFor();
  if (!indexReady && !query) await page.locator('.x-density').first().waitFor();
  return page;
}

async function focus(page, field, zoom = 244) {
  await page.locator('.mcs-atlas-core-picker select').selectOption('atlas:' + field);
  await page.locator('.mcs-atlas-tools button').first().click();
  const svg = page.locator('[data-mcs-atlas]');
  const box = await svg.boundingBox();
  // Zoom around the actual viewport centre, within the wheel event cap.
  const steps = Math.ceil(Math.log(zoom / 100) / .48);
  for (let i = 0; i < steps; i++) {
    await svg.dispatchEvent('wheel', {
      clientX: box.x + box.width / 2, clientY: box.y + box.height / 2,
      deltaY: -Math.log(zoom / 100) / steps / .004, deltaMode: 0,
    });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  }
  await page.waitForFunction(z => document.querySelector('.mcs-atlas-tools output').textContent === z + '%', zoom);
  return page.locator('[data-field-graph="atlas:' + field + '"]');
}

async function checkGeometry(page, count) {
  const graph = await focus(page, 'geometry');
  await graph.waitFor();
  assert.equal(await graph.getAttribute('data-scope'), 'overview');
  assert.equal(await graph.locator('[data-field-idea]').count(), count);
  assert.equal(await graph.locator('[data-idea-link]').count(), count === 7 ? 8 : 5);
  assert.equal(await graph.locator('[data-field-entry], [data-field-edge], [data-source], .field-key').count(), 0);
  const core = graph.locator('[data-core=true]');
  assert.equal(await core.getAttribute('data-field-idea'), 'space');
  assert.doesNotMatch(await graph.textContent(), /光滑流形|切空间|Smooth manifold|Tangent space/);
  await checkLayout(graph);
  return core;
}

const branchButton = page => page.locator('[data-atlas-node="atlas:differential-geometry"] > .mcs-atlas-label-offset button');

async function checkBranch(page, count) {
  const graph = page.locator('[data-field-graph="atlas:differential-geometry"][data-scope="branch"]');
  await graph.waitFor();
  assert.equal(await graph.locator('[data-field-entry]').count(), count);
  assert.equal(await graph.locator('[data-field-edge][data-kind="hardPrereq"]').count(), count === 7 ? 7 : 4);
  assert.equal(await graph.locator('[data-field-idea], [data-idea-link]').count(), 0);
  assert.equal(await graph.locator('[data-core=true]').getAttribute('data-field-entry'), 'learn:tdg:smooth-manifold');
  await checkLayout(graph);
  return graph.locator('[data-core=true]');
}

async function checkLayout(graph) {
  const overlaps = await graph.evaluate(g => {
    const rect = el => el.getBoundingClientRect();
    const svg = rect(g.ownerSVGElement);
    const dot = rect(g.querySelector('[data-core=true] i'));
    const issues = [];
    if (Math.hypot(dot.x + dot.width/2 - svg.x - svg.width/2, dot.y + dot.height/2 - svg.y - svg.height/2) > 2) issues.push('not centered');
    const labels = [...g.querySelectorAll('strong, text'), ...document.querySelectorAll('.mcs-atlas-place strong, .mcs-atlas-tools, .mcs-toolbar, .mcs-atlas-breadcrumbs button, .x-branch-actions button')];
    for (const a of g.querySelectorAll('strong, text')) {
      const r = rect(a);
      if (r.left < svg.left || r.right > svg.right || r.top < svg.top || r.bottom > svg.bottom) issues.push(a.textContent);
      for (const b of labels) {
        const s = rect(b);
        if (a !== b && r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom) issues.push([a.textContent, b.textContent]);
      }
    }
    return issues;
  });
  assert.deepEqual(overlaps, []);
}

try {
  const index = Promise.withResolvers();
  const page = await open(false, index.promise);
  assert.equal(await page.locator('[data-field-graph]').count(), 0);
  const pending = await focus(page, 'geometry');
  await pending.locator('[data-field-idea="space"]').waitFor();
  assert.equal(await pending.locator('[data-field-entry]').count(), 0);
  await pending.locator('[data-field-idea="space"]').click();
  const earlyGuide = page.locator('[data-field-guide]');
  await earlyGuide.waitFor();
  assert.equal(await earlyGuide.locator('[data-guide-example="dg:metric-space"]').count(), 0);
  index.resolve();
  await earlyGuide.locator('[data-guide-example="dg:metric-space"]').waitFor();
  assert.match(await earlyGuide.locator('[data-guide-example="rudin:euclidean-space"]').innerText(), /仅有摘要/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-atlas-core-intro]').count(), 0);
  await focus(page, 'geometry', 181);
  await page.locator('[data-atlas-core-intro]').waitFor();
  assert.equal(await page.locator('[data-field-graph]').count(), 0);
  const core = await checkGeometry(page, 7);
  await core.click();
  const guide = page.getByRole('complementary', { name: '学科导览' });
  await guide.waitFor();
  assert.match(await guide.innerText(), /几何空间/);
  assert.equal(await page.locator('[data-reader]').count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await guide.count(), 0);
  assert(await core.evaluate(n => document.activeElement === n));
  await page.locator('[data-idea-link="transformation-invariant"] text').click();
  assert.match(await guide.innerText(), /几何变换 保持 不变量/);
  await guide.getByRole('button', {name:'不变量 →'}).click();
  assert.match(await guide.innerText(), /正方形/);
  await guide.locator('summary').click();
  assert.equal(await guide.locator('a[href^="https://"]').count(), 2);
  await guide.getByRole('button', {name:'关闭学科导览'}).click();
  await page.locator('[data-field-idea="metric"]').press('Enter');
  await guide.locator('[data-guide-example="dg:metric-space"]').click();
  await page.locator('[data-reader="dg:metric-space"]').waitFor();
  assert.equal(await guide.count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.mcs-atlas-tools output').innerText(), '244%');

  // Escape closes the current guide even if a prior reading is still selected.
  await core.click();
  await guide.waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await guide.count(), 0);
  await branchButton(page).click();
  const manifold = await checkBranch(page, 7);
  await page.getByRole('button', {name:'返回上层'}).click();
  await core.waitFor();
  assert.equal(await page.locator('[data-field-entry]').count(), 0);
  await page.getByRole('button', {name:'浏览后退'}).click();
  await manifold.click();
  await page.locator('[data-reader="learn:tdg:smooth-manifold"] .markdown').first().waitFor();
  await page.keyboard.press('Escape');

  const edge = page.locator('[data-from="learn:tdg:smooth-manifold"][data-to="learn:tdg:tangent"]');
  const id = await edge.getAttribute('data-field-edge');
  const point = await edge.locator('.field-edge-line').evaluate(el => {
    const p = el.getPointAtLength(el.getTotalLength()/2).matrixTransform(el.getScreenCTM());
    return { x: p.x, y: p.y };
  });
  await page.mouse.click(point.x, point.y);
  const highlighted = page.locator('[data-reader="learn:tdg:tangent"] [data-focused-relation]');
  await highlighted.waitFor();
  assert.equal(await highlighted.getAttribute('data-focused-relation'), id);
  assert(await highlighted.evaluate(el => {
    const parent = el.closest('.x-prose').getBoundingClientRect(), row = el.getBoundingClientRect();
    return row.top >= parent.top - 1 && row.top < parent.bottom;
  }));
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name:'形式对象',exact:true}).click();
  assert.equal(await page.locator('[data-field-graph]').count(), 0, '让出专题与对象层');
  await page.getByRole('button', {name:'浏览后退'}).click();
  await checkBranch(page, 7);
  await page.getByRole('button', {name:/^阅读节点 · [0-9]+/}).click();
  await page.locator('.x-topic,.x-point').first().waitFor();
  assert.equal(await page.locator('[data-field-graph]').count(), 0);
  await page.getByRole('button', {name:'浏览后退'}).click();
  await checkBranch(page, 7);
  await page.getByRole('button', {name:'浏览后退'}).click();
  assert.equal(await page.locator('.mcs-atlas-tools output').innerText(), '244%');
  await core.waitFor();
  const analysis = await focus(page, 'analysis', 225);
  await analysis.locator('[data-idea-link="derivative-integral"]').press('Enter');
  assert.match(await guide.innerText(), /变上限积分/);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '组合滤镜' }).click();
  await page.getByRole('button', { name: '仅看匹配' }).click();
  const fields = page.locator('.x-panel details').filter({ has: page.locator('summary', { hasText: /^学科/ }) });
  await fields.locator('summary').click();
  await fields.getByRole('checkbox', { name: '几何', exact: true }).check();
  assert.equal(await analysis.getAttribute('data-scope'), 'filtered');
  assert.equal(await analysis.locator('[data-field-entry], [data-field-idea]').count(), 0);
  assert.match(await analysis.textContent(), /没有匹配的节点/);
  await page.keyboard.press('Escape');
  // The same filter has matches in geometry. It narrows examples, without
  // promoting the only collected branch to a field-level core.
  const geometry = await focus(page, 'geometry');
  await geometry.locator('[data-field-idea="structure"]').click();
  await guide.waitFor();
  assert.equal(await geometry.locator('[data-field-entry]').count(), 0);
  assert.equal(await guide.locator('[data-guide-example="dg:metric-space"]').count(), 0);
  assert.equal(await guide.locator('[data-guide-example="atlas:differential-geometry"]').count(), 1);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '组合滤镜' }).click();
  await page.getByRole('button', { name: '全部重置' }).click();
  await page.keyboard.press('Escape');
  const number = await focus(page, 'number-theory');
  assert.equal(await number.locator('[data-field-edge], [data-field-entry]').count(), 0);
  await number.locator('[data-field-idea="prime"]').click();
  await guide.locator('[data-guide-example="cross:analytic-number-theory"]').click();
  const detail = page.getByRole('complementary', { name: '交叉学科内容' });
  assert.match(await detail.innerText(), /解析数论/);
  await detail.locator('summary').click();
  await detail.locator('a[href^="https://"]').first().waitFor();

  const phone = await open(true);
  const phoneCore = await checkGeometry(phone, 5);
  await phoneCore.tap();
  const phoneGuide = phone.getByRole('complementary', {name:'Field overview'});
  assert.match(await phoneGuide.innerText(), /Geometric space/);
  await phone.getByRole('button', { name: 'Close field overview' }).tap();
  await phone.locator('[data-field-idea="structure"]').tap();
  await phoneGuide.locator('[data-guide-example="atlas:differential-geometry"]').tap();
  const phoneManifold = await checkBranch(phone, 5);
  await phoneManifold.tap();
  await phone.locator('[data-reader="learn:tdg:smooth-manifold"]').waitFor();
  await phone.getByRole('button', { name: 'Close reader' }).tap();
  await phone.getByRole('button', {name:'Back',exact:true}).tap();
  assert.equal(await phone.locator('.mcs-atlas-tools output').innerText(), '244%');
  await phoneCore.waitFor();
  await phone.setViewportSize({width:320,height:568});
  await checkGeometry(phone, 5);
  await phone.setViewportSize({width:568,height:320});
  await checkGeometry(phone, 5);
  await phone.locator('[data-idea-link="transformation-invariant"] text').tap();
  await phoneGuide.waitFor();
  await phone.getByRole('button', {name:'Close field overview'}).tap();

  const small = await open(true, null, '?branch=atlas%3Adifferential-geometry', {width:320, height:568});
  await checkBranch(small, 5);
  assert.equal(await small.locator('.mcs-atlas-core-picker select').inputValue(), 'atlas:geometry');

  // On an analysis-centred layout a peripheral discipline overlaps its
  // neighbouring crossings. A branch link must still own the centre.
  const layout = {layout:'field/4', coreId:'atlas:analysis', size:{width:1330,height:736}, camera:{x:114.6, y:24, scale:.688}};
  const linked = await open(false, null, '?branch=atlas%3Adifferential-geometry#atlas='+encodeURIComponent(JSON.stringify(layout)));
  await checkBranch(linked, 7);
  assert.deepEqual(await linked.locator('.mcs-atlas-breadcrumbs button').allTextContents(),
    ['数学全景','几何','微分几何']);
  await linked.getByRole('button', {name:'返回上层'}).click();
  await linked.locator('[data-field-graph="atlas:geometry"] [data-field-idea="space"]').waitFor();
  assert.equal(await linked.locator('[data-field-entry]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('mcs-atlas-field-page: passed');
} finally {
  await browser.close();
  await app.cleanup();
}
