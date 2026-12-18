// Capture real routes, including sticky controls, inside the standard MCS shell.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';

const out = resolve(process.env.MCS_PROMPTS_SHOTS ?? 'runtime/prompts-qa');
await mkdir(out, { recursive: true });
const server = await startTestServer();
let browser;
const issues = [];
try {
  const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
  browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  for (const [width, height, language, variant = ''] of [
    [1440, 900, 'zh'], [390, 844, 'zh'], [1280, 720, 'zh'], [1024, 768, 'zh'],
    [820, 1180, 'zh'], [768, 1024, 'en'], [320, 568, 'zh'], [390, 844, 'en'],
    [1440, 900, 'en', 'dark'], [390, 844, 'zh', 'dark'], [1440, 900, 'zh', 'collapsed'], [1225, 1261, 'zh', 'dark'],
    [320, 568, 'en', 'zoom'], [1280, 720, 'en', 'zoom'], [2560, 1440, 'zh'],
  ]) {
    const name = [width, language, variant].filter(Boolean).join('-');
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 820,
      isMobile: width < 600, colorScheme: variant === 'dark' ? 'dark' : 'light', reducedMotion: 'reduce' });
    page.on('pageerror', error => issues.push([name, error.message]));
    await page.goto(server.origin + (language === 'zh' ? '/prompts' : '/en/prompts'));
    await page.locator('.pw-copy').waitFor({ timeout: 9000 });
    if (variant === 'collapsed') await page.locator('.sidebar-toggle').click();
    if (variant === 'zoom') await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.evaluate(() => document.fonts.ready);
    const capture = async (suffix = '') => {
      const facts = await page.evaluate(() => {
        const rect = document.querySelector('.pw-copy').getBoundingClientRect();
        const visible = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('.pw-copy');
        const wide = Array.from(document.querySelectorAll('.prompts-page *'))
          .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 2 && !el.matches('select,input,textarea'))
          .map(el => [el.className, el.scrollWidth - el.clientWidth]);
        return { overflow: document.documentElement.scrollWidth - innerWidth, wide, top: Math.round(rect.top),
          inView: !!visible && rect.top >= 0 && rect.bottom <= innerHeight + 1 };
      });
      console.log(name + suffix, JSON.stringify(facts));
      if (facts.overflow > 1 || facts.wide.length || (!suffix && variant !== 'zoom' && !facts.inView)) issues.push([name + suffix, facts]);
      await page.screenshot({ path: resolve(out, name + suffix + '.png') });
    };
    await capture();
    if (width === 1225 || width === 320 || width === 390 || width === 1280) {
      await page.locator('.pw-depth:not(.pw-mode) button').last().click();
      await page.locator('#pw-field-title').fill(language === 'zh' ? '李代数' : 'Lie algebra');
      await page.locator('.pw-remove').first().click();
      await capture('-columns');
      await page.locator('.pw-mode button').last().click();
      if (await page.locator('.pw-switch').isVisible()) await page.locator('.pw-switch button').last().click();
      await page.locator('.pw-round-controls button').last().click();
      await capture('-part');
      if (await page.locator('.pw-switch').isVisible()) await page.locator('.pw-switch button').first().click();
      await page.locator('.pw-mode button').first().click();
    }
    if (!variant && (width === 390 || width === 1440)) {
      await page.locator('.pw-options select').selectOption('theorem');
      await page.locator('#pw-field-title').fill(language === 'zh' ? '闭区间套定理' : 'Nested interval theorem');
      await page.locator('#pw-field-materials').fill(language === 'zh'
        ? '闭区间逐层嵌套，长度趋于零。请说明实数的完备性在证明中的作用。'
        : 'Explain where the completeness of the real numbers enters the proof.');
      if (width === 390) await page.locator('.pw-switch button').last().click();
      await capture('-preview');
      await page.locator('.pw-search').click();
      await page.getByRole('combobox', { name: /搜索任务|Search tasks/ }).fill('证明');
      await capture('-search');
    }
    await page.close();
  }
  assert.deepEqual(issues, []);
} finally {
  await browser?.close();
  await server.cleanup();
}
