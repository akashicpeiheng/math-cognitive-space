/**
 * 侧栏状态：宽度、折叠与快捷键的纯函数。
 *
 * 这一层不进 React：`tests/sidebar.test.mjs` 直接用 node 导入核对边界。
 * 侧栏偏好是**界面偏好**，与学习者档案（E 层）无关，因此只写当前浏览器的
 * localStorage，不走接口、不随档案导出。
 *
 * 存储键与值格式保持兼容：
 * - `mcs-sidebar-collapsed-v1` 仍写 `'true'` / `'false'`；
 * - 新增 `mcs-sidebar-width-v1` 只存用户选择的像素宽度（默认 258）。
 */

export interface SidebarStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SIDEBAR_COLLAPSED_KEY = 'mcs-sidebar-collapsed-v1';
export const SIDEBAR_WIDTH_KEY = 'mcs-sidebar-width-v1';

/** 与 `web/src/styles.css` 的侧栏自定义属性成对维护，由 `tests/sidebar.test.mjs` 核对。 */
export const SIDEBAR_WIDTH_DEFAULT = 258;
export const SIDEBAR_WIDTH_MIN = 224;
export const SIDEBAR_WIDTH_MAX = 360;
export const SIDEBAR_WIDTH_RAIL = 84;
/** 展开宽度最多占视口的比例；窄笔记本上不让侧栏把正文压没。 */
export const SIDEBAR_MAX_VIEWPORT_FRACTION = 0.36;

/** `KeyboardEvent.code`：不随键盘布局改变。 */
export const SIDEBAR_SHORTCUT_CODE = 'Backslash';

/** 当前视口允许的最大展开宽度（px）。 */
export function maxSidebarWidth(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return SIDEBAR_WIDTH_MAX;
  const cap = Math.floor(viewportWidth * SIDEBAR_MAX_VIEWPORT_FRACTION);
  return Math.max(SIDEBAR_WIDTH_MIN, Math.min(SIDEBAR_WIDTH_MAX, cap));
}

/** 把任意宽度夹进当前视口允许的范围。非数字回落到默认宽度。 */
export function clampSidebarWidth(value: number, viewportWidth: number): number {
  const safe = Number.isFinite(value) ? value : SIDEBAR_WIDTH_DEFAULT;
  return Math.min(Math.max(Math.round(safe), SIDEBAR_WIDTH_MIN), maxSidebarWidth(viewportWidth));
}

/** 读取存储值：非数字或越界一律回落默认值；不在这里按视口夹取。 */
export function parseStoredSidebarWidth(raw: string | null): number {
  if (raw === null || raw === '') return SIDEBAR_WIDTH_DEFAULT;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < SIDEBAR_WIDTH_MIN || parsed > SIDEBAR_WIDTH_MAX) {
    return SIDEBAR_WIDTH_DEFAULT;
  }
  return Math.round(parsed);
}

function safeGet(storage: SidebarStorage | null | undefined, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: SidebarStorage | null | undefined, key: string, value: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    /* 隐私模式或配额已满：偏好丢失不阻断本次会话的侧栏操作。 */
  }
}

/** 当前浏览器的 localStorage；不可用时返回 null（调用方仍可用内存状态）。 */
export function sidebarStorage(): SidebarStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readSidebarCollapsed(storage?: SidebarStorage | null): boolean {
  return safeGet(storage, SIDEBAR_COLLAPSED_KEY) === 'true';
}

export function writeSidebarCollapsed(collapsed: boolean, storage?: SidebarStorage | null): void {
  safeSet(storage, SIDEBAR_COLLAPSED_KEY, String(collapsed));
}

export function readSidebarWidth(storage?: SidebarStorage | null): number {
  return parseStoredSidebarWidth(safeGet(storage, SIDEBAR_WIDTH_KEY));
}

export function writeSidebarWidth(width: number, storage?: SidebarStorage | null): void {
  safeSet(storage, SIDEBAR_WIDTH_KEY, String(Math.round(width)));
}

export interface SidebarShortcutEvent {
  code: string;
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
}

export interface SidebarShortcutContext {
  /** 焦点在输入框、文本域、下拉或可编辑内容里。 */
  editable: boolean;
  /** 其他模态框已经打开；侧栏快捷键不跨模态抢事件。 */
  otherModalOpen: boolean;
}

/**
 * 是否应当用快捷键切换侧栏。
 *
 * 只在 `Ctrl+\\` / `⌘+\\` 上响应；带 Alt/Shift、输入法组合中、已阻止的事件、
 * 可编辑目标与其他模态框打开时一律放行给页面/浏览器。
 */
export function isSidebarShortcut(
  event: SidebarShortcutEvent,
  context: SidebarShortcutContext,
): boolean {
  if (event.defaultPrevented || event.isComposing) return false;
  if (event.altKey || event.shiftKey) return false;
  if (!event.ctrlKey && !event.metaKey) return false;
  if (event.code !== SIDEBAR_SHORTCUT_CODE && event.key !== '\\') return false;
  if (context.editable || context.otherModalOpen) return false;
  return true;
}
