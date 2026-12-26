/**
 * 侧栏交互验收（2026-12-15）。
 *
 * 桌面：固定头/尾 + 可滚动导航、活动项进入视野、折叠轨的可访问名与说明气泡、
 * 宽度拖柄（指针/键盘/双击复位）、折叠保持宽度与偏好持久化、Ctrl/⌘+\ 快捷键。
 * 窄屏：顶栏菜单按钮、原生 dialog 抽屉、焦点约束与归还、滚动锁、遮罩/Esc/导航关闭、
 * 跨回桌面自动收起、320px 无横向溢出与 44px 触控目标。
 */
import { resolve } from 'node:path';
import { startTestServer } from './helpers.mjs';
import { MCS_WEB_ROOT } from '../core/ontology.mjs';
import { PLAYWRIGHT_SPECIFIER as PLAYWRIGHT, CHROME_PATH as CHROME } from './browser-runtime.mjs';

const failures = [];
function check(name, condition, detail = '') {
  if (condition) console.log('  ✓ ' + name);
  else {
    failures.push(name + (detail ? ' :: ' + detail : ''));
    console.log('  ✗ ' + name + (detail ? ' :: ' + detail : ''));
  }
}

const server = await startTestServer({ staticDir: resolve(MCS_WEB_ROOT, 'web', 'dist') });
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
let browser;
try {
  const { chromium } = await import(PLAYWRIGHT);
  browser = await chromium.launch({ executablePath: CHROME ?? undefined, headless: true });

  /* ---------------- 桌面 ---------------- */
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 460 },
      colorScheme: 'light',
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => consoleErrors.push(error.message));
    page.on('response', (response) => { if (response.status() === 404) consoleErrors.push('HTTP 404: ' + response.url()); });

    await page.goto(server.origin + '/start', { waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar');
    check('侧栏不再显示数学对象与形式对象入口',
      await page.locator('.sidebar .nav-item[href="/nodes"], .sidebar .nav-item[href="/objects"]').count() === 0);
    await page.waitForTimeout(300);

    const initial = await page.evaluate(() => {
      const scroll = document.querySelector('.sidebar-scroll');
      const head = document.querySelector('.sidebar-head')?.getBoundingClientRect();
      const author = document.querySelector('.sidebar-author')?.getBoundingClientRect();
      const sidebar = document.querySelector('.sidebar')?.getBoundingClientRect();
      return {
        width: sidebar ? Math.round(sidebar.width) : 0,
        scrollable: Boolean(scroll && scroll.scrollHeight > scroll.clientHeight),
        headTop: head ? Math.round(head.top) : null,
        authorBottom: author ? Math.round(author.bottom) : null,
        viewportHeight: window.innerHeight,
      };
    });
    check('桌面默认展开宽 258px', initial.width === 258, JSON.stringify(initial));
    check('短视口下导航区可独立滚动', initial.scrollable, JSON.stringify(initial));

    await page.keyboard.press('Tab');
    const firstFocus = await page.evaluate(() => document.activeElement?.className ?? '');
    check('键盘第一个焦点是「跳到正文」', firstFocus === 'skip-link', firstFocus);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    const mainFocus = await page.evaluate(() => document.activeElement?.id ?? '');
    check('「跳到正文」把焦点送到 main', mainFocus === 'main-content', mainFocus);

    await page.evaluate(() => {
      const scroll = document.querySelector('.sidebar-scroll');
      if (scroll) scroll.scrollTop = scroll.scrollHeight;
    });
    await page.waitForTimeout(60);
    const afterScroll = await page.evaluate(() => {
      const scroll = document.querySelector('.sidebar-scroll');
      const head = document.querySelector('.sidebar-head')?.getBoundingClientRect();
      const author = document.querySelector('.sidebar-author')?.getBoundingClientRect();
      return {
        scrollTop: scroll?.scrollTop ?? 0,
        headTop: head ? Math.round(head.top) : null,
        authorBottom: author ? Math.round(author.bottom) : null,
        viewportHeight: window.innerHeight,
        sidebarScrollTop: document.querySelector('.sidebar')?.scrollTop ?? 0,
      };
    });
    check('滚到导航底部后品牌与开关仍在原处',
      afterScroll.scrollTop > 0 && afterScroll.headTop === initial.headTop && afterScroll.sidebarScrollTop === 0,
      JSON.stringify({ initial, afterScroll }));
    check('署名固定可见且在视口内',
      afterScroll.authorBottom !== null && afterScroll.authorBottom <= afterScroll.viewportHeight,
      JSON.stringify(afterScroll));

    await page.goto(server.origin + '/authoring', { waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar .nav-item.active');
    await page.waitForTimeout(700);
    const activeVisibility = await page.evaluate(() => {
      const scroll = document.querySelector('.sidebar-scroll')?.getBoundingClientRect();
      const active = document.querySelector('.sidebar .nav-item.active')?.getBoundingClientRect();
      return {
        activeText: document.querySelector('.sidebar .nav-item.active .nav-label')?.textContent?.trim() ?? '',
        visible: Boolean(scroll && active && active.top >= scroll.top - 1 && active.bottom <= scroll.bottom + 1),
        ariaCurrent: document.querySelector('.sidebar .nav-item.active')?.getAttribute('aria-current'),
      };
    });
    check('深链接打开时当前项被滚入导航区视野',
      activeVisibility.visible && activeVisibility.ariaCurrent === 'page' && activeVisibility.activeText === '介绍与手册', JSON.stringify(activeVisibility));

    await page.goto(server.origin + '/start', { waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar-toggle');
    await page.locator('.sidebar-toggle').click();
    await page.waitForTimeout(400);
    const collapsed = await page.evaluate(() => ({
      shell: document.querySelector('.app-shell')?.classList.contains('sidebar-collapsed') ?? false,
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
      expanded: document.querySelector('.sidebar-toggle')?.getAttribute('aria-expanded'),
      saved: localStorage.getItem('mcs-sidebar-collapsed-v1'),
      total: document.querySelectorAll('.sidebar .nav-item').length,
      labelled: [...document.querySelectorAll('.sidebar .nav-item')].filter((item) => item.getAttribute('aria-label')).length,
      titled: [...document.querySelectorAll('.sidebar .nav-item')].filter((item) => item.getAttribute('title')).length,
    }));
    check('折叠为图标轨、标记状态并记住',
      collapsed.shell && collapsed.width === 84 && collapsed.expanded === 'false' && collapsed.saved === 'true',
      JSON.stringify(collapsed));
    check('图标轨所有导航链接有可访问名且不依赖原生 title',
      collapsed.total === 8 && collapsed.labelled === collapsed.total && collapsed.titled === 0, JSON.stringify(collapsed));

    const nodesLink = page.locator('.sidebar .nav-item[href="/start"]');
    await nodesLink.hover();
    await page.waitForTimeout(360);
    const hoverTooltip = await page.evaluate(() => {
      const tip = document.querySelector('.sidebar-tooltip');
      if (!tip) return null;
      const rect = tip.getBoundingClientRect();
      return {
        text: tip.textContent?.trim() ?? '',
        inside: rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0 && rect.bottom <= window.innerHeight,
      };
    });
    check('图标轨悬停出现说明气泡且夹在视口内',
      Boolean(hoverTooltip && hoverTooltip.text.includes('开始学习') && hoverTooltip.inside),
      JSON.stringify(hoverTooltip));
    await page.locator('.topbar-title').hover();
    await page.waitForTimeout(60);
    check('移出导航项后说明气泡消失', await page.locator('.sidebar-tooltip').count() === 0);

    await nodesLink.focus();
    await page.waitForTimeout(60);
    check('键盘聚焦也出现说明气泡', await page.locator('.sidebar-tooltip').count() === 1);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
    check('Escape 关闭说明气泡', await page.locator('.sidebar-tooltip').count() === 0);

    await page.locator('.sidebar-toggle').click();
    await page.waitForTimeout(300);
    check('桌面可恢复展开', !(await page.locator('.app-shell').evaluate((node) => node.classList.contains('sidebar-collapsed'))));

    /* 宽度：键盘、持久化、折叠记住、双击复位、指针拖动。 */
    const resizer = page.locator('.sidebar-resizer');
    await resizer.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(320);
    const afterKeys = await page.evaluate(() => ({
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
      stored: localStorage.getItem('mcs-sidebar-width-v1'),
      now: document.querySelector('.sidebar-resizer')?.getAttribute('aria-valuenow'),
    }));
    check('拖柄键盘调整宽度并写入偏好',
      afterKeys.width === 290 && afterKeys.stored === '290' && afterKeys.now === '290',
      JSON.stringify(afterKeys));

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar-resizer');
    const restored = await page.evaluate(() => ({
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
      stored: localStorage.getItem('mcs-sidebar-width-v1'),
    }));
    check('刷新后恢复自定义宽度', restored.width === 290 && restored.stored === '290', JSON.stringify(restored));

    const resizerBox = await page.locator('.sidebar-resizer').boundingBox();
    if (resizerBox) {
      await page.mouse.move(resizerBox.x + resizerBox.width / 2, resizerBox.y + 200);
      await page.mouse.down();
      await page.mouse.move(resizerBox.x + resizerBox.width / 2 + 40, resizerBox.y + 200, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(100);
    }
    const afterDrag = await page.evaluate(() => ({
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
      stored: localStorage.getItem('mcs-sidebar-width-v1'),
    }));
    check('指针拖动调整宽度并在松手后提交',
      afterDrag.width >= 320 && afterDrag.width <= 340 && afterDrag.stored === String(afterDrag.width),
      JSON.stringify(afterDrag));

    await page.locator('.sidebar-toggle').click();
    await page.waitForTimeout(300);
    await page.locator('.sidebar-toggle').click();
    await page.waitForTimeout(300);
    const afterCollapse = await page.evaluate(() => Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0));
    check('折叠再展开保留用户宽度', afterCollapse === afterDrag.width, String(afterCollapse));

    await page.locator('.sidebar-resizer').dblclick();
    await page.waitForTimeout(320);
    const afterReset = await page.evaluate(() => ({
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
      stored: localStorage.getItem('mcs-sidebar-width-v1'),
    }));
    check('双击拖柄恢复默认宽度', afterReset.width === 258 && afterReset.stored === '258', JSON.stringify(afterReset));

    /* 快捷键与输入框放行。 */
    await page.keyboard.press(`${mod}+Backslash`);
    await page.waitForTimeout(300);
    check('快捷键可折叠侧栏', await page.locator('.app-shell').evaluate((node) => node.classList.contains('sidebar-collapsed')));
    await page.keyboard.press(`${mod}+Backslash`);
    await page.waitForTimeout(300);
    check('快捷键可恢复展开', !(await page.locator('.app-shell').evaluate((node) => node.classList.contains('sidebar-collapsed'))));
    await page.evaluate(() => {
      const input = document.createElement('input');
      input.id = 'sidebar-shortcut-probe';
      input.setAttribute('aria-label', 'shortcut probe');
      document.body.appendChild(input);
      input.focus();
    });
    await page.keyboard.press(`${mod}+Backslash`);
    await page.waitForTimeout(120);
    check('输入框内不触发侧栏快捷键',
      !(await page.locator('.app-shell').evaluate((node) => node.classList.contains('sidebar-collapsed'))));
    await page.evaluate(() => document.querySelector('#sidebar-shortcut-probe')?.remove());

    /* 窄笔记本：存下的 360px 先被 36% 视口上限压到 324px，方向键应从可见宽度继续减。 */
    await page.setViewportSize({ width: 900, height: 700 });
    await page.evaluate(() => localStorage.setItem('mcs-sidebar-width-v1', '360'));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar-resizer');
    await page.waitForTimeout(300);
    const cappedWidth = await page.evaluate(() => ({
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
      stored: localStorage.getItem('mcs-sidebar-width-v1'),
      now: document.querySelector('.sidebar-resizer')?.getAttribute('aria-valuenow'),
    }));
    check('视口上限压住超宽偏好，屏幕与 aria 都报实际宽度',
      cappedWidth.width === 324 && cappedWidth.stored === '360' && cappedWidth.now === '324',
      JSON.stringify(cappedWidth));
    await page.locator('.sidebar-resizer').focus();
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(320);
    const cappedResize = await page.evaluate(() => ({
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
      stored: localStorage.getItem('mcs-sidebar-width-v1'),
    }));
    check('键盘从可见宽度（而不是被压住的旧偏好）继续缩',
      cappedResize.width === 308 && cappedResize.stored === '308', JSON.stringify(cappedResize));

    check('桌面流程无控制台错误', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
    await context.close();
  }

  /* ---------------- 窄屏 ---------------- */
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      colorScheme: 'light',
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => consoleErrors.push(error.message));

    await page.goto(server.origin + '/start', { waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar-menu-button');
    const mobileInitial = await page.evaluate(() => {
      const button = document.querySelector('.sidebar-menu-button')?.getBoundingClientRect();
      const topbar = document.querySelector('.topbar')?.getBoundingClientRect();
      const dialog = document.querySelector('#sidebar-drawer');
      return {
        open: Boolean(dialog?.hasAttribute('open')),
        button: button ? { width: Math.round(button.width), height: Math.round(button.height) } : null,
        topbarHeight: topbar ? Math.round(topbar.height) : null,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    check('窄屏初始抽屉关闭、菜单按钮 ≥44px、顶栏 ≤120px',
      !mobileInitial.open && mobileInitial.button?.width >= 44 && mobileInitial.button?.height >= 44
      && mobileInitial.topbarHeight !== null && mobileInitial.topbarHeight <= 120,
      JSON.stringify(mobileInitial));
    check('窄屏无横向溢出', mobileInitial.overflow <= 2, String(mobileInitial.overflow));

    await page.locator('.sidebar-menu-button').click();
    await page.waitForTimeout(300);
    const opened = await page.evaluate(() => {
      const dialog = document.querySelector('#sidebar-drawer');
      const active = document.activeElement;
      return {
        open: Boolean(dialog?.hasAttribute('open')),
        modal: Boolean(dialog?.matches(':modal')),
        focusInDrawer: Boolean(active?.closest('.sidebar-drawer')),
        focusIsActive: Boolean(active?.matches('.nav-item.active')),
        locked: document.documentElement.classList.contains('sidebar-drawer-open')
          && getComputedStyle(document.documentElement).overflow === 'hidden',
        expanded: document.querySelector('.sidebar-menu-button')?.getAttribute('aria-expanded'),
      };
    });
    check('打开原生模态抽屉、焦点落当前项、背景滚动锁定',
      opened.open && opened.modal && opened.focusInDrawer && opened.focusIsActive && opened.locked
      && opened.expanded === 'true',
      JSON.stringify(opened));

    let trapped = true;
    for (let step = 0; step < 24; step += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => Boolean(document.activeElement?.closest('.sidebar-drawer')));
      if (!inside) { trapped = false; break; }
    }
    check('Tab 焦点被约束在抽屉内', trapped);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const afterEscape = await page.evaluate(() => ({
      open: Boolean(document.querySelector('#sidebar-drawer')?.hasAttribute('open')),
      locked: document.documentElement.classList.contains('sidebar-drawer-open'),
      focusReturned: Boolean(document.activeElement?.matches('.sidebar-menu-button')),
    }));
    check('Escape 关闭抽屉、解除滚动锁并把焦点还给菜单按钮',
      !afterEscape.open && !afterEscape.locked && afterEscape.focusReturned,
      JSON.stringify(afterEscape));

    await page.locator('.sidebar-menu-button').click();
    await page.waitForTimeout(260);
    await page.mouse.click(375, 400);
    await page.waitForTimeout(300);
    check('点击遮罩关闭抽屉', !(await page.locator('#sidebar-drawer').evaluate((dialog) => dialog.hasAttribute('open'))));

    await page.locator('.sidebar-menu-button').click();
    await page.waitForTimeout(260);
    await page.locator('#sidebar-drawer .nav-item[href="/start"]').click();
    await page.waitForTimeout(400);
    check('点击导航项跳转并关闭抽屉',
      new URL(page.url()).pathname === '/start'
      && !(await page.locator('#sidebar-drawer').evaluate((dialog) => dialog.hasAttribute('open'))),
      page.url());

    await page.locator('.sidebar-menu-button').click().catch(() => {});
    await page.waitForTimeout(200);
    await page.setViewportSize({ width: 900, height: 844 });
    await page.waitForTimeout(400);
    const afterWide = await page.evaluate(() => ({
      dialogOpen: Boolean(document.querySelector('#sidebar-drawer')?.hasAttribute('open')),
      locked: document.documentElement.classList.contains('sidebar-drawer-open'),
      menuButton: Boolean(document.querySelector('.sidebar-menu-button')),
      width: Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0),
    }));
    check('跨回桌面后抽屉卸载、滚动锁解除、侧栏回到桌面形态',
      !afterWide.dialogOpen && !afterWide.locked && !afterWide.menuButton && afterWide.width > 84,
      JSON.stringify(afterWide));

    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(server.origin + '/start', { waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar-menu-button');
    const narrow320 = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      return { overflow };
    });
    check('320px 无横向溢出', narrow320.overflow <= 2, JSON.stringify(narrow320));
    await page.locator('.sidebar-menu-button').click();
    await page.waitForTimeout(300);
    const touchTargets = await page.evaluate(() => {
      const items = [...document.querySelectorAll('#sidebar-drawer .nav-item, #sidebar-drawer .sidebar-toggle')];
      return {
        count: items.length,
        small: items
          .map((item) => item.getBoundingClientRect())
          .filter((rect) => rect.height < 43.5)
          .map((rect) => Math.round(rect.height)),
        panelWidth: Math.round(document.querySelector('.sidebar-drawer-panel')?.getBoundingClientRect().width ?? 0),
      };
    });
    check('320px 抽屉内导航与关闭键 ≥44px、面板不超视口',
      touchTargets.count === 9 && touchTargets.small.length === 0 && touchTargets.panelWidth <= 320,
      JSON.stringify(touchTargets));

    check('窄屏流程无控制台错误', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
    await context.close();
  }

  /* ---------------- 画布页桌面端保持既有形态 ---------------- */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    const page = await context.newPage();
    await page.goto(server.origin + '/network', { waitUntil: 'networkidle' });
    await page.waitForSelector('.network-stage');
    await page.waitForTimeout(300);
    const canvas = await page.evaluate(() => {
      const shell = document.querySelector('.app-shell');
      const sidebar = document.querySelector('.app-shell > .sidebar');
      const style = sidebar ? getComputedStyle(sidebar) : null;
      return {
        collapsed: Boolean(shell?.classList.contains('sidebar-collapsed')),
        visible: Boolean(sidebar && style && style.display !== 'none' && sidebar.getBoundingClientRect().width > 0),
        resizer: document.querySelectorAll('.sidebar-resizer').length,
      };
    });
    check('画布页桌面端保持默认收起（覆盖浮层）、不提供宽度拖柄',
      canvas.collapsed && !canvas.visible && canvas.resizer === 0, JSON.stringify(canvas));
    await page.locator('.x-brand').click();
    await page.waitForTimeout(300);
    const canvasOpen = await page.evaluate(() => {
      const sidebar = document.querySelector('.app-shell > .sidebar');
      const workspace = document.querySelector('.workspace')?.getBoundingClientRect();
      const stage = document.querySelector('.network-stage')?.getBoundingClientRect();
      return {
        visible: Boolean(sidebar && getComputedStyle(sidebar).display !== 'none'),
        width: Math.round(sidebar?.getBoundingClientRect().width ?? 0),
        stageWidth: Math.round(stage?.width ?? 0),
        workspaceWidth: Math.round(workspace?.width ?? 0),
        resizer: document.querySelectorAll('.sidebar-resizer').length,
      };
    });
    check('画布页打开侧栏时是覆盖浮层，不挤动画布且仍无宽度拖柄',
      canvasOpen.visible && canvasOpen.width === 300
      && Math.abs(canvasOpen.stageWidth - canvasOpen.workspaceWidth) <= 1
      && canvasOpen.resizer === 0,
      JSON.stringify(canvasOpen));
    await context.close();
  }

  /* ---------------- 减少动态效果 ---------------- */
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
      colorScheme: 'dark',
    });
    const page = await context.newPage();
    await page.goto(server.origin + '/start', { waitUntil: 'networkidle' });
    await page.waitForSelector('.sidebar-menu-button');
    const reduceBefore = await page.evaluate(() => ({
      panel: getComputedStyle(document.querySelector('.sidebar-drawer-panel')).transitionDuration,
      indicator: getComputedStyle(document.querySelector('.sidebar-active-indicator')).transitionDuration,
    }));
    await page.locator('.sidebar-menu-button').click();
    await page.waitForTimeout(80);
    const reduceOpened = await page.evaluate(() => ({
      open: Boolean(document.querySelector('#sidebar-drawer')?.hasAttribute('open')),
      panel: getComputedStyle(document.querySelector('.sidebar-drawer-panel')).transitionDuration,
      indicator: getComputedStyle(document.querySelector('.sidebar-active-indicator')).transitionDuration,
      panelBackground: getComputedStyle(document.querySelector('.sidebar-drawer-panel')).backgroundImage,
    }));
    check('减少动态效果时抽屉与指示条无过渡，深色下抽屉仍用主题底色',
      reduceBefore.panel === '0s' && reduceBefore.indicator === '0s'
      && reduceOpened.panel === '0s' && reduceOpened.indicator === '0s'
      && reduceOpened.panelBackground !== 'none',
      JSON.stringify({ reduceBefore, reduceOpened }));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
    const reduceClosed = await page.evaluate(() => ({
      open: Boolean(document.querySelector('#sidebar-drawer')?.hasAttribute('open')),
      focusReturned: Boolean(document.activeElement?.matches('.sidebar-menu-button')),
    }));
    check('减少动态效果时抽屉立即关闭并归还焦点',
      !reduceClosed.open && reduceClosed.focusReturned, JSON.stringify(reduceClosed));
    await context.close();
  }
} finally {
  await browser?.close();
  await server.cleanup();
}

if (failures.length > 0) {
  console.error('\n侧栏交互验收失败：\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log('\n侧栏交互验收通过。');
