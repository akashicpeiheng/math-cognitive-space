/**
 * 屏幕尺寸的单一来源（2026-12-04，屏幕适配）。
 *
 * 背景：断点原先散在组件里（`Layout` 的 860、`McsApplied` 的 860、`McsAtlas` 的 640、
 * `HomeNarrative` 的 1200/700、`NodeListPage` 的 700），样式表里另有一批字面量。
 * 「同一个 860」在五处各写一遍时，改一处就会有一处悄悄不跟——这类漂移不会报错，
 * 只会在某个宽度上看起来怪。组件侧因此收进这里；样式表仍然写媒体查询字面量
 *（CSS 的 `@media` 不能吃 `var()`），字面量清单由 `tests/responsive.test.mjs` 守住。
 *
 * 取值不是新定的，全部照现状登记（改值等于改版式，要单独一轮）：
 * - `phoneSmall` 480：手机小屏；
 * - `phone` 640：MCS 地图竖排、写作页抽屉、首页报头降档；
 * - `compact` 700：列表页筛选栏收起（`COMPACT_QUERY`）；
 * - `tablet` 860：外壳换版（侧栏变顶部整块、画布变 46vh 卡片）——**主断点**；
 * - `laptop` 1120：三栏/两栏阅读布局收成一栏；
 * - `stage` 1200：首页切换紧凑排版（另加 700 高度与 `hover: none`）。
 */

/** 组件侧用到的宽度断点（px）。 */
export const BREAKPOINT = {
  phoneSmall: 480,
  phone: 640,
  compact: 700,
  tablet: 860,
  laptop: 1120,
  stage: 1200,
} as const;

/** 拼一条 `max-width` 媒体查询，避免在组件里手写数字。 */
export const mediaMax = (px: number) => `(max-width: ${px}px)`;

/**
 * 首页紧凑排版的视口与指针判据。主栏实际宽度由首页组件另行测量。
 */
export const NARROW_STAGE_QUERY = `${mediaMax(BREAKPOINT.stage)}, (max-height: 700px), (hover: none)`;

/**
 * 触屏主要控件的最小高度（px）。
 *
 * README 早就写着「窄屏主要控件 44px」，但 `.locale-option`（34px）、`.mcs-view-switch
 * button`（30px）与顶栏下拉（30–33px）比它小——类选择器的优先级压过了媒体查询里的
 * `button`。这个数登记在这里，样式表与 `tests/responsive-page.mjs` 都按它核对。
 */
export const TOUCH_TARGET_PX = 44;

/** 正文版心（px）：`.workspace` / `.site-footer` 的 `max-width`。 */
export const CONTENT_MAX_WIDTH_PX = 1500;
