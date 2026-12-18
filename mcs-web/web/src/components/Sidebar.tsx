import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { SITE } from '../site';
import {
  clampSidebarWidth,
  maxSidebarWidth,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN,
} from '../sidebar-state';

type NavIconName =
  | 'home'
  | 'nodes'
  | 'network'
  | 'plan'
  | 'profile'
  | 'manual'
  | 'intro'
  | 'method'
  | 'tutor'
  | 'lab'
  | 'authoring';

interface NavItem {
  to: string;
  key: MessageKey;
  icon: NavIconName;
  also?: string[];
  badge?: { text: string; titleKey: MessageKey };
}

interface NavGroup {
  headingKey: MessageKey;
  items: NavItem[];
}

/*
 * 主导航围绕学习主线：开始学习 → 看结构 → 定路线 → 回看自己的记录与笔记库。
 * 首页不占导航项，点侧栏品牌即可回到首页。
 *
 * `to` 一律写站内绝对路径，再经 `hrefFor()` 套语种前缀；不能写相对路径——
 * 本站路由是两层 `/*` 套 `/*`，Link 的相对解析基准是当前 URL 的完整路径，
 * 在 `/nodes` 上点「开始学习」会去到 `/nodes/start`（tests/start-page.mjs 当场抓到）。
 */
const NAV_PRIMARY: NavItem[] = [
  { to: '/start', key: 'nav.start', icon: 'home' },
  { to: '/mcs', key: 'nav.mcs', icon: 'network', also: ['/network', '/graph'] },
  { to: '/plan', key: 'nav.plan', icon: 'plan' },
  { to: '/profile', key: 'nav.profile', icon: 'profile', also: ['/review', '/library'] },
];

/*
 * 「按需查阅」保持扁平入口的可达性，只加分组标题，不折叠、不隐藏。
 * 用户手册仍在第一位；链接、图标与徽标不变，分组只改变阅读顺序。
 */
const NAV_SECONDARY_GROUPS: NavGroup[] = [
  {
    headingKey: 'nav.groupGuide',
    items: [
      { to: '/manual', key: 'nav.guide', icon: 'manual', also: ['/intro'] },
      { to: '/method', key: 'nav.method', icon: 'method' },
      { to: '/prompts', key: 'nav.prompts', icon: 'manual' },
    ],
  },
  {
    headingKey: 'nav.groupTools',
    items: [
      {
        to: '/tutor',
        key: 'nav.tutor',
        icon: 'tutor',
        /*
         * 「已接入 DeepTutor」必须写在侧栏上，而不是等人点进去才知道。
         * 只断言「接入」这一件可核对的事；连通状态由辅导页按证据显示。
         */
        badge: { text: 'DeepTutor', titleKey: 'nav.tutorBadgeTitle' },
      },
      { to: '/lab', key: 'nav.lab', icon: 'lab' },
    ],
  },
  {
    headingKey: 'nav.groupSite',
    items: [
      { to: '/maintenance', key: 'nav.maintenance', icon: 'intro' },
      { to: '/authoring', key: 'nav.authoring', icon: 'authoring' },
    ],
  },
];

function isActivePath(activePath: string, item: NavItem): boolean {
  return activePath === item.to
    || activePath.startsWith(item.to + '/')
    || Boolean(item.also?.some(path => activePath === path || activePath.startsWith(path + '/')));
}

function NavIcon({ name }: { name: NavIconName }) {
  const common = { className: 'nav-icon', viewBox: '0 0 24 24', 'aria-hidden': true } as const;
  switch (name) {
    case 'home':
      return <svg {...common}><path d="M4 10.5 12 4l8 6.5v8.2a1.3 1.3 0 0 1-1.3 1.3H5.3A1.3 1.3 0 0 1 4 18.7Z" /><path d="M9.2 20v-6.2h5.6V20" /></svg>;
    case 'intro':
      return <svg {...common}><circle cx="12" cy="12" r="8.4" /><path d="M12 10.7v5.4M12 7.5h.01" /></svg>;
    case 'method':
      return <svg {...common}><circle cx="12" cy="12" r="8.3" /><path d="m14.9 9.1-1.5 4.3-4.3 1.5 1.5-4.3Z" /></svg>;
    case 'manual':
      return <svg {...common}><path d="M4 5.6c2.7-1.1 5.3-1.1 8 .6 2.7-1.7 5.3-1.7 8-.6v12.2c-2.7-1.1-5.3-1.1-8 .6-2.7-1.7-5.3-1.7-8-.6Z" /><path d="M12 6.2v12.8" /></svg>;
    case 'nodes':
      return <svg {...common}><circle cx="7" cy="7" r="2.5" /><rect x="14.5" y="4.5" width="5" height="5" rx="1.2" /><path d="M4.8 18.8 7 14.6l2.2 4.2ZM12 7h2.5M8.2 9l-1 5.4M16.7 9.5l-6.1 6.2" /></svg>;
    case 'network':
      return <svg {...common}><circle cx="12" cy="5" r="2.2" /><circle cx="5.3" cy="17.8" r="2.2" /><circle cx="18.7" cy="17.8" r="2.2" /><path d="m10.9 6.9-4.5 8.9M13.1 6.9l4.5 8.9M7.5 17.8h9" /></svg>;
    case 'plan':
      return <svg {...common}><circle cx="5" cy="18.5" r="1.8" /><circle cx="19" cy="5.5" r="1.8" /><path d="M6.8 18.3c5.3-.5 1.7-7.6 6.6-8.1 3.1-.3 2.8-3 3.8-3.8" /><path d="M8 5h4M8 8h2" /></svg>;
    case 'profile':
      return <svg {...common}><circle cx="12" cy="8" r="3.2" /><path d="M5.3 20c.6-4.1 3-6.2 6.7-6.2s6.1 2.1 6.7 6.2" /></svg>;
    case 'tutor':
      return <svg {...common}><path d="M4 5.2h16v10.6H9l-4.8 3 .8-3H4Z" /><path d="M8 9h8M8 12h5" /></svg>;
    case 'lab':
      return <svg {...common}><path d="M9 3h6M10 3v5.4l-5 9A2.4 2.4 0 0 0 7.1 21h9.8a2.4 2.4 0 0 0 2.1-3.6l-5-9V3" /><path d="M7.8 15h8.4" /></svg>;
    case 'authoring':
      return <svg {...common}><circle cx="6.2" cy="7.2" r="2.3" /><circle cx="17.8" cy="16.8" r="2.3" /><path d="M7.9 8.9c1.4 1.6 6.8 4.4 8.3 6.1" /><path d="m13.6 15.6 2.8-.3-.6 2.7" /></svg>;
  }
}

interface TooltipState {
  label: string;
  top: number;
  left: number;
}

export interface SidebarPanelProps {
  activePath: string;
  collapsed: boolean;
  variant: 'desktop' | 'drawer';
  toggleExpanded: boolean;
  toggleLabel: string;
  onToggle: () => void;
  onNavigate?: () => void;
  /** 桌面侧栏始终为 true；抽屉在关闭时不测活动项。 */
  visible: boolean;
}

/**
 * 侧栏的本体内容（品牌、开关、导航、署名）。
 *
 * 桌面 `<aside>` 与窄屏 `<dialog>` 共用这一份，保证两处的链接顺序、活动项判定、
 * 分组与无障碍名称完全一致；差别只在容器与「收起后显示什么」。
 */
export function SidebarPanel({
  activePath,
  collapsed,
  variant,
  toggleExpanded,
  toggleLabel,
  onToggle,
  onNavigate,
  visible,
}: SidebarPanelProps) {
  const { t, hrefFor } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const hoverTimer = useRef<number | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }, []);

  const hideTooltip = useCallback(() => {
    clearHoverTimer();
    setTooltip(null);
  }, [clearHoverTimer]);

  const showTooltip = useCallback((anchor: HTMLElement, label: string) => {
    const rect = anchor.getBoundingClientRect();
    const estimatedHalf = 18;
    const top = Math.min(
      Math.max(rect.top + rect.height / 2, estimatedHalf + 8),
      window.innerHeight - estimatedHalf - 8,
    );
    setTooltip({ label, top, left: rect.right + 12 });
  }, []);

  const scheduleTooltip = useCallback((anchor: HTMLElement, label: string, immediate: boolean) => {
    clearHoverTimer();
    if (immediate) {
      showTooltip(anchor, label);
      return;
    }
    hoverTimer.current = window.setTimeout(() => {
      hoverTimer.current = null;
      showTooltip(anchor, label);
    }, 260);
  }, [clearHoverTimer, showTooltip]);

  useEffect(() => () => clearHoverTimer(), [clearHoverTimer]);

  useEffect(() => {
    if (!collapsed) hideTooltip();
  }, [collapsed, hideTooltip]);

  useEffect(() => {
    if (!tooltip) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideTooltip();
    };
    const onScroll = () => hideTooltip();
    const onResize = () => hideTooltip();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [tooltip, hideTooltip]);

  /*
   * 当前项指示条：量活动项在内容坐标系里的位置，用 transform/height 过渡。
   * 滚动内容包一层 position: relative 的容器，指示条跟着导航一起滚，不额外
   * 切换滚动容器的定位上下文。
   */
  useLayoutEffect(() => {
    const content = contentRef.current;
    const indicator = indicatorRef.current;
    if (!content || !indicator) return;
    if (!visible) {
      indicator.style.opacity = '0';
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const active = content.querySelector<HTMLElement>('.nav-item.active');
      if (!active) {
        indicator.style.opacity = '0';
        return;
      }
      const contentRect = content.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      indicator.style.opacity = '1';
      indicator.style.height = `${activeRect.height}px`;
      indicator.style.transform = `translateY(${activeRect.top - contentRect.top}px)`;
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(content);
    const active = content.querySelector<HTMLElement>('.nav-item.active');
    if (active) observer?.observe(active);
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [activePath, collapsed, visible]);

  /* 路由变化后把当前项滚入导航区，不让它在折叠或长列表里被藏住。 */
  useEffect(() => {
    if (!visible) return;
    const scroll = scrollRef.current;
    const active = scroll?.querySelector<HTMLElement>('.nav-item.active');
    if (!scroll || !active) return;
    const container = scroll.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    const inset = 8;
    const above = item.top < container.top + inset;
    const below = item.bottom > container.bottom - inset;
    if (!above && !below) return;
    const delta = above
      ? item.top - container.top - inset
      : item.bottom - container.bottom + inset;
    const reduce = typeof window !== 'undefined'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroll.scrollTo({ top: scroll.scrollTop + delta, behavior: reduce ? 'auto' : 'smooth' });
  }, [activePath, collapsed, visible]);

  const accessibleLabel = (item: NavItem) => {
    const label = t(item.key);
    return item.badge ? `${label} · ${item.badge.text}` : label;
  };

  const renderItem = (item: NavItem, secondary: boolean) => {
    const active = isActivePath(activePath, item);
    const label = t(item.key);
    const accessible = accessibleLabel(item);
    const tooltipProps = collapsed
      ? {
        onPointerEnter: (event: ReactPointerEvent<HTMLAnchorElement>) => {
          if (event.pointerType === 'touch') return;
          scheduleTooltip(event.currentTarget, accessible, false);
        },
        onPointerLeave: hideTooltip,
        onFocus: (event: FocusEvent<HTMLAnchorElement>) => {
          scheduleTooltip(event.currentTarget, accessible, true);
        },
        onBlur: hideTooltip,
      }
      : {};
    return (
      <Link
        key={item.to}
        to={hrefFor(item.to)}
        title={!collapsed && item.badge ? t(item.badge.titleKey) : undefined}
        aria-current={active ? 'page' : undefined}
        aria-label={collapsed ? accessible : undefined}
        className={`nav-item${secondary ? ' secondary' : ''}${active ? ' active' : ''}`}
        onClick={() => {
          hideTooltip();
          onNavigate?.();
        }}
        {...tooltipProps}
      >
        <NavIcon name={item.icon} />
        <span className="nav-label">{label}</span>
        {item.badge && (
          <span className="nav-badge" title={!collapsed ? t(item.badge.titleKey) : undefined}>
            <span className="nav-badge-dot" aria-hidden="true" />
            {item.badge.text}
          </span>
        )}
      </Link>
    );
  };

  return (
    <>
      <div className="sidebar-head">
        <Link
          className="brand"
          to={hrefFor('/')}
          title={t('topbar.brandTitle')}
          aria-label={t('topbar.brandAria')}
          onClick={() => onNavigate?.()}
        >
          <span className="brand-cta" aria-hidden="true">
            <svg className="brand-cta-icon" viewBox="0 0 24 24">
              <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
            <span className="brand-cta-label">{t('topbar.home')}</span>
            <svg className="brand-cta-chevron" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          {/* 小 logo：design/mcs-logo-v13 导出的一笔彩虹字标（透明底）；大 logo（v6 紫色徽记）在首页首屏。 */}
          <img className="brand-wordmark" src="/wordmark-256.png" alt="" aria-hidden="true" width={132} height={41} />
          <span className="brand-copy">
            <strong>{t('site.shortName')}</strong>
            <small>{t('site.tagline')}</small>
          </span>
        </Link>
        <button
          type="button"
          className="sidebar-toggle"
          aria-label={toggleLabel}
          aria-expanded={toggleExpanded}
          aria-keyshortcuts={'Control+\\ Meta+\\'}
          title={`${toggleLabel} · Ctrl/⌘ + \\`}
          onClick={onToggle}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {variant === 'drawer'
              ? <><path d="m6 6 12 12" /><path d="M18 6 6 18" /></>
              : <><path d="M5 5h14v14H5Z" /><path d="M9 5v14" /><path className="toggle-accent" d={toggleExpanded ? 'm16 9-3 3 3 3' : 'm13 9 3 3-3 3'} /></>}
          </svg>
        </button>
      </div>
      <div className="sidebar-scroll" ref={scrollRef}>
        <div className="sidebar-scroll-content" ref={contentRef}>
          <nav aria-label={t('topbar.primaryNavAria')} className="nav-primary">
            {NAV_PRIMARY.map((item) => renderItem(item, false))}
          </nav>
          <nav aria-label={t('nav.secondaryTitle')} className="nav-secondary">
            <p className="nav-secondary-title">{t('nav.secondaryTitle')}</p>
            {NAV_SECONDARY_GROUPS.map((group, index) => {
              const headingId = `sidebar-group-${index}`;
              return (
                <div
                  className="nav-group"
                  role="group"
                  aria-labelledby={headingId}
                  key={group.headingKey}
                >
                  <p className="nav-group-title" id={headingId}>{t(group.headingKey)}</p>
                  {group.items.map((item) => renderItem(item, true))}
                </div>
              );
            })}
            <p className="nav-secondary-note">{t('nav.secondaryNote')}</p>
          </nav>
          <span className="sidebar-active-indicator" ref={indicatorRef} aria-hidden="true" />
        </div>
      </div>
      <div className="sidebar-author">
        <span>{t('site.author')}</span>
        <strong>{SITE.author}</strong>
        <a href={SITE.mailto}>{SITE.email}</a>
      </div>
      {tooltip && createPortal(
        <div
          className="sidebar-tooltip"
          role="tooltip"
          aria-hidden="true"
          style={{ top: tooltip.top, left: tooltip.left }}
        >
          {tooltip.label}
        </div>,
        document.body,
      )}
    </>
  );
}

/**
 * 桌面侧栏右缘的宽度拖柄。
 *
 * 拖动中只写 CSS 变量（不逐帧 setState），pointerup 才提交偏好；键盘调整即时提交。
 * 宽度范围与视口上限都由 `sidebar-state.ts` 的纯函数决定。
 */
export function SidebarResizer({ width, onCommit }: { width: number; onCommit: (width: number) => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    lastWidth: number;
    shell: HTMLElement;
  } | null>(null);
  const pendingX = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const [viewportMax, setViewportMax] = useState(() => (
    typeof window === 'undefined' ? SIDEBAR_WIDTH_MAX : maxSidebarWidth(window.innerWidth)
  ));
  /*
   * 宽度的「目标值」：键盘连按或拖动时以它为准，而不是读正在过渡中的
   * getBoundingClientRect().width——否则 220ms 过渡期间连按两次只会加一次 16px。
   */
  const targetWidth = useRef(width);
  targetWidth.current = width;

  useEffect(() => {
    const onResize = () => setViewportMax(maxSidebarWidth(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => () => {
    if (frame.current) window.cancelAnimationFrame(frame.current);
    drag.current?.shell.classList.remove('sidebar-resizing');
  }, []);

  const shellElement = () => ref.current?.closest<HTMLElement>('.app-shell') ?? null;
  const sidebarElement = () => ref.current?.closest<HTMLElement>('.sidebar') ?? null;

  const applyWidth = (candidate: number): number => {
    const shell = shellElement();
    const clamped = clampSidebarWidth(candidate, window.innerWidth);
    targetWidth.current = clamped;
    shell?.style.setProperty('--sidebar-width-expanded', `${clamped}px`);
    return clamped;
  };

  const flush = () => {
    frame.current = null;
    const state = drag.current;
    if (!state || pendingX.current === null) return;
    state.lastWidth = applyWidth(state.startWidth + pendingX.current - state.startX);
    pendingX.current = null;
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    if (pendingX.current !== null) {
      state.lastWidth = applyWidth(state.startWidth + pendingX.current - state.startX);
      pendingX.current = null;
    }
    if (frame.current) {
      window.cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    drag.current = null;
    state.shell.classList.remove('sidebar-resizing');
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch { /* 浏览器可能已经释放 */ }
    onCommit(state.lastWidth);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const sidebar = sidebarElement();
    const shell = shellElement();
    if (!sidebar || !shell) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const startWidth = clampSidebarWidth(targetWidth.current, window.innerWidth);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth,
      lastWidth: startWidth,
      shell,
    };
    shell.classList.add('sidebar-resizing');
    event.currentTarget.focus({ preventScroll: true });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    pendingX.current = event.clientX;
    if (!frame.current) frame.current = window.requestAnimationFrame(flush);
  };

  const commit = (next: number) => {
    const applied = applyWidth(next);
    onCommit(applied);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const current = clampSidebarWidth(targetWidth.current, window.innerWidth);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const step = event.shiftKey ? 32 : 16;
      commit(current + (event.key === 'ArrowRight' ? step : -step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      commit(SIDEBAR_WIDTH_MIN);
    } else if (event.key === 'End') {
      event.preventDefault();
      commit(viewportMax);
    }
  };

  const valueNow = clampSidebarWidth(width, typeof window === 'undefined' ? 0 : window.innerWidth);

  return (
    <div
      ref={ref}
      className="sidebar-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={t('topbar.resizeSidebar')}
      aria-valuemin={SIDEBAR_WIDTH_MIN}
      aria-valuemax={viewportMax}
      aria-valuenow={valueNow}
      title={t('topbar.resizeHint')}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
      onDoubleClick={() => commit(SIDEBAR_WIDTH_DEFAULT)}
    />
  );
}
