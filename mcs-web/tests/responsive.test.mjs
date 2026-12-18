import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { MCS_WEB_ROOT } from '../core/ontology.mjs';
import {
  BREAKPOINT,
  CONTENT_MAX_WIDTH_PX,
  NARROW_STAGE_QUERY,
  TOUCH_TARGET_PX,
} from '../web/src/breakpoints.ts';

/**
 * 屏幕适配的静态契约（2026-12-04，第一百一十二轮）。
 *
 * 浏览器矩阵在 `tests/responsive-page.mjs`（真排版、真溢出）；这一份只守**结构与文档**
 * 那几件不需要浏览器的事：
 *
 * 1. 组件侧的断点只有一个来源（`web/src/breakpoints.ts`），不许再把 `(max-width: 860px)`
 *    抄进组件——抄五遍就会有一处不跟，而这类漂移只在某个宽度上看得出来；
 * 2. 样式表里的媒体查询宽度是**封闭清单**：新增一档必须同时改这份清单与本文件，
 *    逼迫改动被看见（而不是悄悄多出个 873px）；
 * 3. 本次三条关键规则真在样式里：版心居中（网络页除外）、320px 的 `min()` 下限、
 *    触屏 44px；
 * 4. `docs/屏幕适配.md` 写着同一份阶梯与判据——文档不跟着改就红。
 *
 * 这一层不做「跑起来对不对」的判断：那由浏览器矩阵负责。两者分工与
 * `tests/design-values.test.mjs` 的 `source` / `computed` 分层是同一个思路。
 */

const SRC = resolve(MCS_WEB_ROOT, 'web', 'src');
const DOC = resolve(MCS_WEB_ROOT, 'docs', '屏幕适配.md');

/**
 * 全站 `@media (max-width: N)` 的 N 清单。
 *
 * 取值不是「设计阶梯」，而是**现状的全部档位**：480/560/600/640/700/720/760/800/860/
 * 900/1000/1100/1179/1200/1250/1400。它们各自绑着一段有理由的版式（见 styles.css 注释），
 * 这一轮不合并、不改写；这份清单的作用是「再冒出一个新数字时，测试当场问一句」。
 */
const CSS_WIDTH_INVENTORY = [480, 560, 600, 640, 700, 720, 760, 800, 860, 900, 1000, 1100, 1179, 1200, 1250, 1400];

function walk(dir, suffixes) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, suffixes));
    else if (suffixes.some((suffix) => entry.name.endsWith(suffix))) out.push(full);
  }
  return out;
}

/** 取一条规则的声明块原文（按大括号配对，注释原样保留）。同名规则返回全部块。 */
function cssBlocks(text, selector) {
  const blocks = [];
  let from = 0;
  for (;;) {
    const start = text.indexOf(selector, from);
    if (start < 0) break;
    from = start + selector.length;
    const open = text.indexOf('{', start);
    if (open < 0) continue;
    let depth = 0;
    for (let index = open; index < text.length; index += 1) {
      if (text[index] === '{') depth += 1;
      else if (text[index] === '}') {
        depth -= 1;
        if (depth === 0) { blocks.push(text.slice(open + 1, index)); break; }
      }
    }
  }
  return blocks;
}

const cssFiles = walk(SRC, ['.css']);
const tsFiles = walk(SRC, ['.ts', '.tsx']);
const cssText = cssFiles.map((file) => readFileSync(file, 'utf8')).join('\n');
const stylesCss = readFileSync(resolve(SRC, 'styles.css'), 'utf8');

test('断点常量与登记一致', () => {
  assert.deepEqual(BREAKPOINT, {
    phoneSmall: 480,
    phone: 640,
    compact: 700,
    tablet: 860,
    laptop: 1120,
    stage: 1200,
  });
  assert.equal(TOUCH_TARGET_PX, 44);
  assert.equal(CONTENT_MAX_WIDTH_PX, 1500);
  assert.match(NARROW_STAGE_QUERY, /max-width: 1200px/);
  assert.match(NARROW_STAGE_QUERY, /max-height: 700px/);
  assert.match(NARROW_STAGE_QUERY, /hover: none/);
  console.log('  · 断点：' + JSON.stringify(BREAKPOINT) + `· 触屏 ${TOUCH_TARGET_PX}px · 版心 ${CONTENT_MAX_WIDTH_PX}px`);
});

test('组件里不再手写 max-width 媒体查询', () => {
  const offenders = [];
  for (const file of tsFiles) {
    if (file.endsWith('breakpoints.ts')) continue;
    const text = readFileSync(file, 'utf8');
    if (/max-width:\s*\d+px/.test(text)) offenders.push(file.replace(SRC, 'web/src'));
    if (/matchMedia\(\s*['"`]\(max-width/.test(text)) offenders.push(file.replace(SRC, 'web/src') + '（matchMedia 字面量）');
  }
  assert.deepEqual(offenders, [], '这些文件把断点写死了，应改用 web/src/breakpoints.ts:\n' + offenders.join('\n'));
  console.log(`  · 扫了 ${tsFiles.length} 个 .ts/.tsx，未发现手写 max-width`);
});

test('样式表的宽度档位是封闭清单', () => {
  const found = new Map();
  for (const file of cssFiles) {
    const text = readFileSync(file, 'utf8');
    /*
     * 只收 **`@media` 前导括号里** 的 `max-width`。直接全表扫会把
     * `.workspace { max-width: 1500px }`、`min(340px, …)` 这类声明也算成断点
     * （第一版就这么红了，报出 1060 / 1500 / 62 一堆「断点」）。
     */
    for (const media of text.matchAll(/@media([^{]*)\{/g)) {
      for (const width of media[1].matchAll(/max-width:\s*(\d+)px/g)) {
        const value = Number(width[1]);
        found.set(value, (found.get(value) ?? 0) + 1);
      }
    }
  }
  const unknown = [...found.keys()].filter((value) => !CSS_WIDTH_INVENTORY.includes(value));
  assert.deepEqual(unknown, [], `样式表里出现了未登记的断点：${unknown.join(', ')}；`
    + '新增档位请同时更新 CSS_WIDTH_INVENTORY 与 docs/屏幕适配.md');
  for (const required of [480, 640, 700, 860, 1100]) {
    assert.ok(found.has(required), `清单里的 ${required}px 在样式表里一次都没出现，说明清单过期了`);
  }
  const sorted = [...found.keys()].sort((left, right) => left - right);
  console.log('  · 样式表宽度档位：' + sorted.map((value) => `${value}×${found.get(value)}`).join('  '));
});

test('本次三条关键规则在样式里', () => {
  const centered = cssBlocks(stylesCss, '.workspace:not(.is-network)')
    .some((block) => /margin-inline:\s*auto/.test(block));
  assert.ok(centered, '`.workspace:not(.is-network)` 缺 `margin-inline: auto`：宽屏正文不会居中');

  for (const selector of ['.case-grid', '.two-column', '.lc-grid']) {
    const ok = cssBlocks(stylesCss, selector).some((block) => block.includes('min(100%, 320px)'));
    assert.ok(ok, `${selector} 的轨道下限还没改成 min(100%, 320px)，320px 视口会溢出`);
  }

  const touch = /@media \(max-width: 860px\), \(pointer: coarse\)/.test(stylesCss)
    && cssBlocks(stylesCss, '.locale-option').some((block) => /min-height:\s*44px/.test(block))
    && cssBlocks(stylesCss, '.mcs-view-switch button').some((block) => /min-height:\s*44px/.test(block));
  assert.ok(touch, '触屏 44px 规则缺失（`.locale-option` / `.mcs-view-switch button`）');

  const library = /@media \(max-width: 1100px\)[^}]*\.library-workspace[^}]*grid-template-columns:\s*1fr/.test(stylesCss);
  assert.ok(library, '`.library-workspace` 没有在 1100px 收成单列');
  console.log('  · 版心居中、320px 下限、触屏 44px、库页单列：都在');
});

test('文档写着同一份阶梯与判据', () => {
  assert.ok(existsSync(DOC), '缺少 docs/屏幕适配.md');
  const doc = readFileSync(DOC, 'utf8');
  for (const keyword of ['320', '3440', '480 / 640 / 700 / 860 / 1120 / 1200', '44px', '1500px', 'tests/responsive-page.mjs']) {
    assert.ok(doc.includes(keyword), `docs/屏幕适配.md 缺少关键词：${keyword}`);
  }
  console.log('  · 文档：阶梯、判据与测试入口都在');
});
