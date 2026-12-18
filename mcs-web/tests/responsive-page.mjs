/**
 * 屏幕尺寸适配的浏览器矩阵（2026-12-04，第一百一十二轮）。
 *
 * 为什么单独一份，而不是继续挂在 `tests/browser.mjs` 里：
 * `browser.mjs` 的「窄屏无横向溢出」只覆盖 `/` 一页、390px 一档；规划页那两条也是
 * 单点回归。屏幕适配要回答的是**一整张表**——10 条路由 × 7 档宽度，外加横屏、
 * 触屏、200% 文字、861–1024 的中间档。放在一个断言列表里，失败时能一眼看出
 * 「哪一页 × 哪一档」。
 *
 * 五组断言：
 * 1. **不横向滚动**：文档 `scrollWidth` 不超过视口 1px，且没有「祖先没裁剪」的元素
 *    右缘越界（SVG 内部不算——画布本来就画在 `overflow: hidden` 里）；
 * 2. **宽屏版心居中**：2560px 下正文页在 `.main-column` 里左右留白差 ≤4px、宽 1500±1；
 *    `/mcs` 的画布仍铺满（`network-fullbleed.mjs` 守的是另一件事，两边不冲突）；
 * 3. **触屏目标**：390px 触屏上下文里，顶栏控件、导航项、折叠键 ≥44px；顶栏 ≤120px；
 * 4. **中间档与横屏**：笔记库标签在 861/900/1024 单列且阅读区 ≥80%；844×390 下
 *    网络画布 ≥200px、`/mcs` 工作区 ≥300px；
 * 5. **文字与目录**：200% 文字下不溢出；`/manual` 的目录在窄屏收进 `<details>`、
 *    宽屏回到右侧吸附栏。
 *
 * 证据边界：全部来自本机 Chromium 自动化，**不是真机验收**；iOS Safari 的动态工具栏、
 * Android 字体缩放、Firefox 的排版差异都不在这份测试里（见 `docs/屏幕适配.md`）。
 */
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';

const NODE_ROUTE = '/nodes/bg%3Amisc%3Acounterexample-method';

const ROUTES = [
  '/',
  '/start',
  '/nodes',
  NODE_ROUTE,
  '/mcs',
  '/network',
  '/plan',
  '/profile?tab=library',
  '/manual',
  '/prompts',
];

const SIZES = [
  [320, 568],
  [390, 844],
  [480, 900],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [2560, 1440],
];

const WAIT_FOR = {
  '/': '.home-story',
  '/start': 'main h1',
  '/nodes': 'main h1',
  [NODE_ROUTE]: 'header.node-header h1',
  '/mcs': '.mcs-workspace',
  '/network': '.network-canvas-full',
  '/plan': '.plan-form',
  '/profile?tab=library': '.library-workspace',
  '/manual': '.manual-layout',
  '/prompts': '.pw-board',
};

const failures = [];
function check(name, condition, detail = '') {
  if (condition) console.log('  ✓ ' + name);
  else {
    failures.push(name + (detail ? ' :: ' + detail : ''));
    console.log('  ✗ ' + name + (detail ? ' :: ' + detail : ''));
  }
}

/** 在页面里量：文档宽度、越界元素、版心与主列矩形、首个 h1 位置。 */
function probe() {
  const vw = window.innerWidth;
  const label = (element) => element.tagName.toLowerCase()
    + (element.id ? '#' + element.id : '')
    + (typeof element.className === 'string' && element.className.trim()
      ? '.' + element.className.trim().split(/\s+/).slice(0, 2).join('.')
      : '');
  const clipped = (element) => {
    for (let ancestor = element.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      if (getComputedStyle(ancestor).overflowX !== 'visible') return true;
    }
    return false;
  };
  const wide = [];
  for (const element of document.querySelectorAll('body *')) {
    if (element.closest('svg')) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 2 || rect.right <= vw + 1 || clipped(element)) continue;
    wide.push({ sel: label(element), right: Math.round(rect.right), width: Math.round(rect.width) });
  }
  wide.sort((left, right) => right.right - left.right);
  const rectOf = (selector) => {
    const element = document.querySelector(selector);
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right, width: rect.width, top: rect.top };
  };
  const heading = rectOf('main h1');
  const backdropEl = document.querySelector('[data-act="theme"] .home-story-visual-layer .story-backdrop');
  const backdropRect = backdropEl ? backdropEl.getBoundingClientRect() : null;
  return {
    vw,
    docW: document.documentElement.scrollWidth,
    wide: wide.slice(0, 3),
    workspace: rectOf('.workspace'),
    main: rectOf('.main-column'),
    story: rectOf('.home-story'),
    backdrop: backdropRect
      ? { left: Math.round(backdropRect.left), right: Math.round(backdropRect.right), fill: getComputedStyle(backdropEl).fill }
      : null,
    h1Top: heading ? Math.round(heading.top) : null,
  };
}

/** 打开一页：等路由自己的锚点元素，再留一点时间给入场动画与懒加载。 */
async function open(page, origin, route) {
  await page.goto(origin + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector(WAIT_FOR[route], { timeout: 25000 });
  await page.waitForTimeout(route === '/mcs' ? 900 : 350);
}

async function main() {
  const server = await startTestServer({ lean: { enabled: false } });
  const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
  const browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  const measured = new Map();
  const summary = [];
  try {
    // ---- 1. 8 路由 × 7 档宽度 ----
    for (const route of ROUTES) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const pageErrors = new Set();
      page.on('pageerror', (error) => pageErrors.add(String(error.message).slice(0, 160)));
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await open(page, server.origin, route);
        const metrics = await page.evaluate(probe);
        measured.set(`${route}@${width}x${height}`, metrics);
        check(`${route} ${width}×${height} 不横向滚动`,
          metrics.docW <= metrics.vw + 1,
          `docW=${metrics.docW} vw=${metrics.vw}`);
        check(`${route} ${width}×${height} 没有被裁剪的越界元素`,
          metrics.wide.length === 0,
          JSON.stringify(metrics.wide));
      }
      check(`${route} 全程无 JS 报错`, pageErrors.size === 0, [...pageErrors].join(' | '));
      await page.close();
      summary.push(`${route}: 7 档`);
    }

    // ---- 2. 宽屏：正文版心居中、画布满宽 ----
    for (const route of ROUTES) {
      const metrics = measured.get(`${route}@2560x1440`);
      if (!metrics?.workspace || !metrics?.main) {
        check(`${route} 2560px 量到版心`, false, JSON.stringify(metrics));
        continue;
      }
      if (route === '/' || route === '/mcs' || route === '/network') {
        const label = route === '/' ? '叙事舞台' : '画布';
        check(`${route} 2560px ${label}铺满主列`,
          Math.abs(metrics.workspace.width - metrics.main.width) <= 1,
          `workspace=${Math.round(metrics.workspace.width)} main=${Math.round(metrics.main.width)}`);
        if (route === '/') {
          check('/ 2560px 叙事舞台左右贴到主列边',
            metrics.story !== null
            && Math.abs(metrics.story.width - metrics.main.width) <= 1
            && Math.abs(metrics.story.left - metrics.main.left) <= 1
            && Math.abs(metrics.story.right - metrics.main.right) <= 1,
            JSON.stringify(metrics.story));
          const backdrop = metrics.backdrop;
          const painted = backdrop !== null && backdrop.fill !== 'rgba(0, 0, 0, 0)' && backdrop.fill !== 'transparent';
          check('/ 2560px 图形背景板不在舞台内露出竖边',
            !painted
            || (backdrop.left <= metrics.story.left + 1 && backdrop.right >= metrics.story.right - 1),
            JSON.stringify(backdrop));
        }
        continue;
      }
      const leftGap = metrics.workspace.left - metrics.main.left;
      const rightGap = metrics.main.right - metrics.workspace.right;
      check(`${route} 2560px 版心居中（左右留白差 ≤4px）`,
        Math.abs(leftGap - rightGap) <= 4,
        `left=${Math.round(leftGap)} right=${Math.round(rightGap)}`);
      check(`${route} 2560px 版心宽 1500px`, Math.abs(metrics.workspace.width - 1500) <= 1,
        String(Math.round(metrics.workspace.width)));
    }

    // ---- 3. 触屏：外壳控件 ≥44px、顶栏 ≤120px ----
    const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const touchPage = await touchContext.newPage();
    for (const route of ['/', '/start', NODE_ROUTE, '/manual', '/prompts']) {
      await open(touchPage, server.origin, route);
      const metrics = await touchPage.evaluate(() => {
        const label = (element) => element.tagName.toLowerCase()
          + (typeof element.className === 'string' && element.className.trim()
            ? '.' + element.className.trim().split(/\s+/)[0]
            : '');
        const small = [];
        for (const element of document.querySelectorAll('.topbar button, .topbar select, .sidebar-toggle, .nav-item, .locale-option')) {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          if (rect.width < 1 || rect.height < 1 || style.visibility === 'hidden') continue;
          if (rect.height < 43.5) small.push(label(element) + ' ' + Math.round(rect.width) + '×' + Math.round(rect.height));
        }
        const topbar = document.querySelector('.topbar')?.getBoundingClientRect();
        return { small, topbar: topbar ? Math.round(topbar.height) : null };
      });
      check(`${route} 触屏外壳控件 ≥44px`, metrics.small.length === 0, JSON.stringify(metrics.small));
      check(`${route} 390px 顶栏 ≤120px`, metrics.topbar !== null && metrics.topbar <= 120, String(metrics.topbar));
    }
    await touchContext.close();

    // ---- 4. 中间档、横屏与节点页首屏 ----
    const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
    for (const width of [861, 900, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, server.origin, '/profile?tab=library');
      const metrics = await page.evaluate(() => {
        const workspace = document.querySelector('.library-workspace');
        const reader = document.querySelector('.library-reader');
        return {
          columns: getComputedStyle(workspace).gridTemplateColumns,
          readerWidth: reader ? reader.getBoundingClientRect().width : 0,
          workspaceWidth: document.querySelector('.workspace').getBoundingClientRect().width,
        };
      });
      check(`笔记库标签 ${width}px 单列`, metrics.columns.trim().split(/\s+/).length === 1, metrics.columns);
      check(`笔记库标签 ${width}px 阅读区 ≥80% 工作区`,
        metrics.readerWidth >= metrics.workspaceWidth * 0.8,
        `reader=${Math.round(metrics.readerWidth)} workspace=${Math.round(metrics.workspaceWidth)}`);
    }

    const portrait = measured.get(`${NODE_ROUTE}@390x844`);
    const small = measured.get(`${NODE_ROUTE}@320x568`);
    check('节点页 390px 首个 h1 在首屏内（≤620px）', portrait?.h1Top !== null && portrait.h1Top <= 620, String(portrait?.h1Top));
    check('节点页 320px 首个 h1 在首屏附近（≤640px）', small?.h1Top !== null && small.h1Top <= 640, String(small?.h1Top));

    const landscape = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    const landscapePage = await landscape.newPage();
    await open(landscapePage, server.origin, '/network');
    const canvas = await landscapePage.evaluate(() => {
      const element = document.querySelector('.network-canvas-full');
      return element ? Math.round(element.getBoundingClientRect().height) : 0;
    });
    check('横屏 844×390 网络画布 ≥200px', canvas >= 200, String(canvas));
    await open(landscapePage, server.origin, '/mcs');
    const mcsHeight = await landscapePage.evaluate(() => {
      const element = document.querySelector('.mcs-workspace');
      return element ? Math.round(element.getBoundingClientRect().height) : 0;
    });
    check('横屏 844×390 MCS 工作区 ≥300px', mcsHeight >= 300, String(mcsHeight));
    await landscape.close();

    // ---- 5. 200% 文字与手册目录 ----
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const route of ['/nodes', '/plan', '/manual', '/prompts']) {
      await open(page, server.origin, route);
      await page.addStyleTag({ content: 'html{font-size:200%}' });
      await page.waitForTimeout(300);
      const zoom = await page.evaluate(probe);
      check(`${route} 200% 文字不横向滚动`, zoom.docW <= zoom.vw + 1, `docW=${zoom.docW} vw=${zoom.vw}`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, server.origin, '/manual');
    const phoneToc = await page.evaluate(() => ({
      aside: getComputedStyle(document.querySelector('.manual-aside')).display,
      details: getComputedStyle(document.querySelector('.manual-toc-details')).display,
    }));
    check('/manual 390px 目录收进 <details>', phoneToc.aside === 'none' && phoneToc.details === 'block', JSON.stringify(phoneToc));
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, server.origin, '/manual');
    const wideToc = await page.evaluate(() => ({
      aside: getComputedStyle(document.querySelector('.manual-aside')).display,
      details: getComputedStyle(document.querySelector('.manual-toc-details')).display,
    }));
    check('/manual 1280px 目录回到右侧吸附栏', wideToc.aside !== 'none' && wideToc.details === 'none', JSON.stringify(wideToc));
    await page.close();
  } finally {
    await browser.close();
    await server.cleanup();
  }

  console.log(`\n路由与档位：${summary.join(' · ')}`);
  if (failures.length > 0) {
    console.error(`失败 ${failures.length} 条：`);
    for (const failure of failures) console.error('  - ' + failure);
    process.exitCode = 1;
  } else {
    console.log('屏幕适配矩阵全部通过（Chromium 自动化；真机未验）');
  }
}

await main();
