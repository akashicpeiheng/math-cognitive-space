import assert from 'node:assert/strict';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';

const server = await startTestServer({ lean: { enabled: false } });
const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
const browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined });
const errors = [];
const atlas = '[data-mcs-atlas]';
const network = '.network-canvas-full';
const readCamera = el => [el.dataset.cameraX, el.dataset.cameraY, el.dataset.zoom].map(Number);
async function expectCamera(page, selector, expected) {
  await page.waitForFunction(({ selector, expected }) => {
    const data = document.querySelector(selector)?.dataset;
    return data && [data.cameraX, data.cameraY, data.zoom].every((v, i) =>
      Math.abs(Number(v) - expected[i]) < (i === 2 ? .001 : 1));
  }, { selector, expected }, { timeout: 8000 });
}

try {
  for (const mobile of [false, true]) {
    const prefix = mobile ? '/en' : '';
    const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 860 },
      hasTouch: mobile, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
    page.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
    page.on('crash', () => console.error('Browser page crashed at', new URL(page.url()).pathname));
    const switcher = page.getByRole('group', { name: mobile ? 'MCS view' : 'MCS 视图', exact: true });
    const focus = switcher.getByRole('button', { name: mobile ? 'Focus' : '聚焦', exact: true });
    const build = switcher.getByRole('button', { name: mobile ? 'Build' : '构建', exact: true });
    await page.goto(server.origin + prefix + '/mcs');
    await page.locator('[data-atlas-node="atlas:analysis"] button').click();
    assert.equal(await focus.getAttribute('aria-pressed'), 'true');
    const mapCamera = await page.locator(atlas).evaluate(readCamera);
    await build.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('.mcs-view-switch button:nth-child(2)')?.getAttribute('aria-pressed') === 'true');
    assert.equal(await build.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator(atlas).count(), 0);
    assert.equal(await page.locator('.nav-primary a[aria-current="page"]').getAttribute('href'), prefix + '/mcs');
    assert.equal(await page.locator('.nav-primary a[href$="/network"]').count(), 0);

    const add = page.locator('.network-node-list input[type=checkbox]').first();
    const toggleList = page.getByRole('checkbox', { name: mobile ? 'Show the All nodes panel' : '显示全部节点面板', exact: true });
    await toggleList.check();
    await add.click();
    const node = page.locator('.network-node').first();
    await node.waitFor();
    const id = await node.getAttribute('data-node');
    const filters = page.locator('.network-filters');
    const caseFilter = filters.locator('select').first();
    const selectedCase = (await caseFilter.selectOption({ index: 1 }))[0];
    await filters.locator('input').fill(id);
    const zoomOut = page.getByRole('button', { name: mobile ? 'Zoom out' : '缩小', exact: true });
    await zoomOut.click();
    const graphCamera = await page.locator(network).evaluate(readCamera);
    if (mobile) await focus.tap(); else await focus.click();
    await expectCamera(page, atlas, mapCamera);
    await page.reload();
    await expectCamera(page, atlas, mapCamera);
    await build.click();
    await expectCamera(page, network, graphCamera);
    assert.equal(await node.getAttribute('data-node'), id);
    assert.equal(await filters.locator('input').inputValue(), id);
    assert.equal(await caseFilter.inputValue(), selectedCase);
    await page.goBack();
    await expectCamera(page, atlas, mapCamera);
    await page.goForward();
    await expectCamera(page, network, graphCamera);

    const replay = '/network?play=1&entry=bg%3Aset%3Afunction&path=top%3Aspace%2Ctop%3Acoordinate-chart&goal=top%3Acoordinate-chart';
    await page.goto(server.origin + prefix + replay);
    const progress = page.locator('.replay-panel input[type=range]');
    const speed = page.locator('.replay-panel select');
    const selectedSpeed = (await speed.selectOption('2'))[0];
    await progress.focus();
    await page.keyboard.press('End');
    const step = await progress.inputValue();
    assert(Number(step) > 0);
    await focus.click(); await build.click();
    await page.waitForFunction(step => document.querySelector('.replay-panel input[type=range]')?.value === step, step);
    assert.equal(await speed.inputValue(), selectedSpeed);
    assert.equal(new URL(page.url()).searchParams.get('play'), '1');

    const deepLink = prefix + '/mcs?view=applied';
    await page.goto(server.origin + deepLink);
    await page.locator('[data-mcs-applied]').waitFor();
    await page.locator('[data-applied-search]').fill('Fourier');
    await build.click(); await focus.click();
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, deepLink + '&q=Fourier');
    assert.equal(await page.locator('[data-applied-search]').inputValue(), 'Fourier');
    assert(await build.evaluate(el => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
    const fragment = '#nodes=' + Array(800).fill('top%3Aspace').join(',');
    await page.goto(server.origin + prefix + '/network' + fragment);
    await page.locator('[data-node="top:space"]').waitFor();
    await focus.click(); await build.click();
    assert.equal(new URL(page.url()).hash, fragment);
    await page.locator('[data-node="top:space"]').waitFor();
    await page.goto(server.origin + (mobile ? '/en' : '/zh') + '/graph?merge=0' + fragment);
    await page.locator('[data-node="top:space"]').waitFor();
    const alias = new URL(page.url());
    assert.equal(alias.pathname, prefix + '/network');
    assert.equal(alias.search, '?merge=0');
    assert.equal(alias.hash, fragment);

    await page.goto(server.origin + prefix + '/mcs');
    await page.getByRole('button', { name: mobile ? 'Frameworks' : '框架', exact: true }).click();
    const panel = page.locator('[data-framework-panel]');
    const search = panel.getByRole('searchbox');
    const collected = panel.getByRole('checkbox', { name: mobile ? 'Collected only' : '只看已收录' });
    await search.fill('53');
    await collected.check();
    // Refresh before the first switch, then return from the other workspace.
    await page.reload();
    assert.equal(await search.inputValue(), '53');
    assert(await collected.isChecked());
    await build.click(); await focus.click();
    assert.equal(await search.inputValue(), '53');
    assert(await collected.isChecked());

    await page.goto(server.origin + prefix + '/mcs?view=objects');
    await page.getByRole('button', { name: mobile ? 'Filters' : '滤镜', exact: true }).click();
    const objectSearch = page.getByRole('searchbox', { name: mobile ? 'Search objects and formulas' : '搜索对象与公式' });
    await objectSearch.fill('Jacobi');
    await build.click(); await focus.click();
    assert.equal(await objectSearch.inputValue(), 'Jacobi');
    assert(await page.locator('.mcs-filters').isVisible());
    await ctx.close();
    console.log(mobile ? '390px English Focus / Build passed' : 'Desktop 聚焦 / 构建 passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.cleanup();
}
