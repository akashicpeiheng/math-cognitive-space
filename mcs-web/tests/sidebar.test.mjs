import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  clampSidebarWidth,
  isSidebarShortcut,
  maxSidebarWidth,
  parseStoredSidebarWidth,
  readSidebarCollapsed,
  readSidebarWidth,
  SIDEBAR_COLLAPSED_KEY,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_KEY,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN,
  SIDEBAR_WIDTH_RAIL,
  writeSidebarCollapsed,
  writeSidebarWidth,
} from '../web/src/sidebar-state.ts';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    values,
  };
}

test('侧栏宽度常量与样式表自定义属性一致', () => {
  const rules = [
    ['--sidebar-width-expanded', SIDEBAR_WIDTH_DEFAULT],
    ['--sidebar-rail-width', SIDEBAR_WIDTH_RAIL],
    ['--sidebar-width-min', SIDEBAR_WIDTH_MIN],
    ['--sidebar-width-max', SIDEBAR_WIDTH_MAX],
  ];
  for (const [name, value] of rules) {
    assert.match(css, new RegExp(`${name}:\\s*${value}px;`), `${name} 应与 sidebar-state.ts 的 ${value} 一致`);
  }
});

test('宽度按视口上限夹取，而不是无限放宽', () => {
  assert.equal(maxSidebarWidth(1440), SIDEBAR_WIDTH_MAX);
  assert.equal(maxSidebarWidth(1024), SIDEBAR_WIDTH_MAX);
  assert.equal(maxSidebarWidth(900), 324);
  assert.equal(maxSidebarWidth(861), 309);
  assert.equal(clampSidebarWidth(120, 1440), SIDEBAR_WIDTH_MIN);
  assert.equal(clampSidebarWidth(999, 1440), SIDEBAR_WIDTH_MAX);
  assert.equal(clampSidebarWidth(360, 861), 309);
  assert.equal(clampSidebarWidth(SIDEBAR_WIDTH_DEFAULT, 1440), SIDEBAR_WIDTH_DEFAULT);
  assert.equal(clampSidebarWidth(Number.NaN, 1440), SIDEBAR_WIDTH_DEFAULT);
});

test('存储值损坏或越界回落默认宽度，折叠值保持旧格式', () => {
  for (const raw of [null, '', 'abc', 'NaN', '0', '100', '999']) {
    assert.equal(parseStoredSidebarWidth(raw), SIDEBAR_WIDTH_DEFAULT, JSON.stringify(raw));
  }
  assert.equal(parseStoredSidebarWidth('300'), 300);
  assert.equal(parseStoredSidebarWidth('224.4'), 224);

  const store = storage();
  writeSidebarCollapsed(true, store);
  assert.equal(store.values.get(SIDEBAR_COLLAPSED_KEY), 'true');
  assert.equal(readSidebarCollapsed(store), true);
  writeSidebarCollapsed(false, store);
  assert.equal(store.values.get('mcs-sidebar-collapsed-v1'), 'false');
  assert.equal(readSidebarCollapsed(store), false);

  writeSidebarWidth(300, store);
  assert.equal(store.values.get(SIDEBAR_WIDTH_KEY), '300');
  assert.equal(readSidebarWidth(store), 300);

  const broken = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  assert.equal(readSidebarCollapsed(broken), false);
  assert.equal(readSidebarWidth(broken), SIDEBAR_WIDTH_DEFAULT);
  assert.doesNotThrow(() => writeSidebarWidth(300, broken));
});

test('只有 Ctrl/⌘ + 反斜杠触发侧栏切换', () => {
  const base = {
    code: 'Backslash',
    key: '\\',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    defaultPrevented: false,
  };
  const context = { editable: false, otherModalOpen: false };
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true }, context), true);
  assert.equal(isSidebarShortcut({ ...base, metaKey: true }, context), true);
  assert.equal(isSidebarShortcut(base, context), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true, altKey: true }, context), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true, shiftKey: true }, context), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true, isComposing: true }, context), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true, defaultPrevented: true }, context), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true, key: 'b', code: 'KeyB' }, context), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true }, { editable: true, otherModalOpen: false }), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true }, { editable: false, otherModalOpen: true }), false);
  assert.equal(isSidebarShortcut({ ...base, ctrlKey: true, code: 'Other', key: '\\' }, context), true);
});
