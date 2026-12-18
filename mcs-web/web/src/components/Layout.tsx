import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useProfileContext } from '../state';
import { SITE } from '../site';
import { PressFeedback } from './PressFeedback';
import { AuthStatus } from './AuthStatus';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeSwitch } from './ThemeSwitch';
import { ReadingModeSwitch } from './MasterView';
import { McsViewSwitch, type CaptureView } from './McsViewSwitch';
import { SidebarPanel, SidebarResizer } from './Sidebar';
import { SidebarDrawer } from './SidebarDrawer';
import { GlobalSearch } from './GlobalSearch';
import { useI18n } from '../i18n';
import { stripLocale } from '../i18n/paths';
import { BREAKPOINT, mediaMax } from '../breakpoints';
import { useMediaQuery } from '../useMediaQuery';
import type { MessageKey } from '../i18n/messages';
import {
  isSidebarShortcut,
  readSidebarCollapsed,
  readSidebarWidth,
  sidebarStorage,
  writeSidebarCollapsed,
  writeSidebarWidth,
} from '../sidebar-state';

/**
 * 顶栏显示「当前在哪」；节点页与回放等二级页面沿用所属栏目名。
 *
 * 传入的是**去掉语种前缀**的站内路径：`/en/nodes` 与 `/nodes` 落在同一个栏目上，
 * 否则英文页面顶栏会一直显示站名（`/en/...` 谁也匹配不上）。
 */
function locationKey(pathname: string): MessageKey {
  if (pathname === '/' || pathname === '') return 'topbar.home';
  if (pathname.startsWith('/start')) return 'nav.start';
  if (pathname.startsWith('/mcs')) return 'nav.mcs';
  if (pathname.startsWith('/nodes')) return 'nav.nodes';
  if (pathname.startsWith('/plan')) return 'nav.plan';
  if (pathname === '/library' || pathname.startsWith('/library/')) return 'nav.profile';
  if (pathname.startsWith('/network') || pathname.startsWith('/graph')) return 'nav.mcs';
  if (pathname.startsWith('/profile') || pathname.startsWith('/review')) return 'nav.profile';
  if (pathname.startsWith('/intro')) return 'nav.intro';
  if (pathname.startsWith('/manual')) return 'nav.manual';
  if (pathname.startsWith('/contribute')) return 'nav.contribute';
  if (pathname.startsWith('/community-routes')) return 'nav.plan';
  if (pathname.startsWith('/objects') || pathname.startsWith('/learning-nodes')) return 'nav.formalObjects';
  if (pathname.startsWith('/method')) return 'nav.method';
  if (pathname.startsWith('/prompts')) return 'nav.prompts';
  if (pathname.startsWith('/tutor')) return 'nav.tutor';
  if (pathname.startsWith('/lab') || pathname.startsWith('/research')) return 'nav.lab';
  if (pathname.startsWith('/maintenance')) return 'nav.maintenance';
  if (pathname.startsWith('/authoring')) return 'nav.authoring';
  return 'site.shortName';
}

/** 外壳换版的那一档（≤860px：侧栏变抽屉、画布变 46vh 卡片）。 */
const NARROW_QUERY = mediaMax(BREAKPOINT.tablet);

/**
 * 站点外壳：侧栏、顶栏、正文与页脚。
 *
 * 侧栏在桌面是网格里的 `<aside>`（展开 / 84px 图标轨），在窄屏是原生 `<dialog>`
 * 抽屉；导航内容、当前项与无障碍名称由 `SidebarPanel` 一份实现提供。
 * 折叠与宽度是当前浏览器的界面偏好（localStorage），不是学习者数据（E 层）。
 */
export function Layout() {
  const captureView = useRef<CaptureView['current']>(null);
  const { profiles, profileId, setProfileId } = useProfileContext();
  const location = useLocation();
  const navigate = useNavigate();
  const { t, locale, hrefFor } = useI18n();
  const isNarrow = useMediaQuery(NARROW_QUERY);

  const [desktopCollapsed, setDesktopCollapsed] = useState(() => (
    readSidebarCollapsed(sidebarStorage())
  ));
  const [sidebarWidth, setSidebarWidth] = useState(() => readSidebarWidth(sidebarStorage()));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [canvasNavOpen, setCanvasNavOpen] = useState(false);
  const [preferences, setPreferences] = useState(false);

  /*
   * `bare` 去掉语种前缀与尾斜杠：`/en/nodes/` 与 `/nodes` 落在同一处。
   * 画布页 / 普通页的侧栏开关分两种状态：桌面画布页默认收起（把整个画布让出来），
   * 普通页默认展开且记住折叠偏好；窄屏两种页面都走同一个抽屉。
   */
  const bare = stripLocale(location.pathname).replace(/\/$/, '') || '/';
  const isNetwork = bare === '/network' || bare === '/mcs';
  const isHome = bare === '/';
  const drawerOpen = isNetwork ? canvasNavOpen : mobileOpen;
  const sidebarExpanded = isNarrow
    ? drawerOpen
    : isNetwork ? canvasNavOpen : !desktopCollapsed;
  /** 只有桌面才给外壳加折叠类；窄屏的侧栏不在文档流里。 */
  const shellCollapsed = !isNarrow && !sidebarExpanded;

  useEffect(() => {
    writeSidebarCollapsed(desktopCollapsed, sidebarStorage());
  }, [desktopCollapsed]);

  const commitSidebarWidth = useCallback((width: number) => {
    setSidebarWidth(width);
    writeSidebarWidth(width, sidebarStorage());
  }, []);

  /* 窄屏完成一次跳转后自动收起抽屉，把正文空间还给学习内容。 */
  useEffect(() => {
    setMobileOpen(false);
    setCanvasNavOpen(false);
    setPreferences(false);
  }, [location.pathname]);

  /* 视口跨回桌面时，窄屏抽屉状态不再适用。 */
  useEffect(() => {
    if (!isNarrow) {
      setMobileOpen(false);
      setCanvasNavOpen(false);
    }
  }, [isNarrow]);

  const closeDrawer = useCallback(() => {
    if (isNetwork) setCanvasNavOpen(false);
    else setMobileOpen(false);
  }, [isNetwork]);

  const toggleSidebar = useCallback(() => {
    if (isNarrow) {
      if (isNetwork) setCanvasNavOpen((open) => !open);
      else setMobileOpen((open) => !open);
      return;
    }
    if (isNetwork) setCanvasNavOpen((open) => !open);
    else setDesktopCollapsed((collapsed) => !collapsed);
  }, [isNarrow, isNetwork]);

  /*
   * `Ctrl+\` / `⌘+\` 切换侧栏：桌面折叠、窄屏抽屉、画布页浮层是同一个动作。
   * 输入框内、输入法组合中、已有其他模态框或浏览器已处理的事件一律放行。
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const editable = Boolean(
        target
        && (target.isContentEditable || target.closest('input, textarea, select')),
      );
      const otherModalOpen = Boolean(document.querySelector('dialog[open]:not(.sidebar-drawer)'));
      if (!isSidebarShortcut(event, { editable, otherModalOpen })) return;
      event.preventDefault();
      toggleSidebar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);

  /*
   * 首页自己收尾：
   * 1. 不显示全站页脚——末幕的幕内署名已经写了同一份「作者 · 联系邮箱」；
   * 2. 正文区不留通用的 4rem 下内边距——末幕底部那行「滚轮提示」就是页面最后一行。
   *
   * 知识网络页同样不显示页脚：画布要占满「除侧栏以外的全部空间」，
   * 页脚是画布之外唯一的内容，也是那条多余滚动的来源。
   */
  const toggleLabel = sidebarExpanded
    ? t(isNarrow ? 'topbar.collapseNav' : 'topbar.collapseSidebar')
    : t(isNarrow ? 'topbar.expandNav' : 'topbar.expandSidebar');

  return (
    <>
      <a className="skip-link" href="#main-content">{t('a11y.skipToContent')}</a>
      {/*
        主要按键的按下反馈：只挂一个 pointerdown 监听，把落点写进 `--press-x/--press-y`
        （见 PressFeedback.tsx 与 styles.css 的同一处说明）。挂在这里是因为全部路由都经过本组件。
      */}
      <div
        className={`app-shell${shellCollapsed ? ' sidebar-collapsed' : ''}${isNetwork ? ' is-network' : ''}`}
        style={{ '--sidebar-width-expanded': `${sidebarWidth}px` } as CSSProperties}
      >
        <PressFeedback />
        {isNarrow ? (
          <SidebarDrawer
            open={drawerOpen}
            label={t('topbar.sidebarAria')}
            onClose={closeDrawer}
          >
            <SidebarPanel
              activePath={bare}
              collapsed={false}
              variant="drawer"
              toggleExpanded
              toggleLabel={t('topbar.collapseNav')}
              onToggle={closeDrawer}
              onNavigate={closeDrawer}
              visible={drawerOpen}
            />
          </SidebarDrawer>
        ) : (
          <aside className="sidebar" aria-label={t('topbar.sidebarAria')}>
            <SidebarPanel
              activePath={bare}
              collapsed={shellCollapsed}
              variant="desktop"
              toggleExpanded={sidebarExpanded}
              toggleLabel={toggleLabel}
              onToggle={toggleSidebar}
              visible
            />
            {!shellCollapsed && !isNetwork && (
              <SidebarResizer width={sidebarWidth} onCommit={commitSidebarWidth} />
            )}
          </aside>
        )}
        <div className="main-column">
          <header className="topbar">
            {isNetwork && (
              <button
                className="x-brand"
                aria-label={toggleLabel}
                aria-expanded={sidebarExpanded}
                aria-keyshortcuts={'Control+\\ Meta+\\'}
                onClick={toggleSidebar}
              >
                <img alt="MCS" width={68} src="/wordmark-256.png" />
              </button>
            )}
            {isNetwork ? <McsViewSwitch build={bare === '/network'} capture={captureView} /> : (
              <nav className="topbar-crumbs" aria-label={t('topbar.location')}>
                {isNarrow && (
                  <button
                    type="button"
                    className="sidebar-menu-button"
                    aria-label={mobileOpen ? t('topbar.collapseNav') : t('topbar.expandNav')}
                    aria-expanded={mobileOpen}
                    aria-controls="sidebar-drawer"
                    aria-keyshortcuts={'Control+\\ Meta+\\'}
                    onClick={() => setMobileOpen((open) => !open)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 7h14M5 12h14M5 17h14" />
                    </svg>
                  </button>
                )}
                <span className="topbar-title">{t(locationKey(bare))}</span>
              </nav>
            )}
            {isNetwork && (
              <>
                <div id="explore-bar" />
                <button
                  className="x-settings"
                  aria-label={locale === 'en' ? 'Preferences' : '偏好设置'}
                  aria-expanded={preferences}
                  onClick={() => setPreferences((open) => !open)}
                >
                  •••
                </button>
              </>
            )}
            {(!isNetwork || (bare === '/mcs' && new URLSearchParams(location.search).get('view') === 'applied')) && <GlobalSearch />}
            <div className={'topbar-side' + (preferences ? ' is-open' : '')}>
              {/* 语言切换按键：放在档案选择器之前，因为它是页面级开关，不是个人数据。 */}
              <LanguageSwitch />
              {/* 外观（浅色 / 深色 / 跟随系统）与语言同类：页面级显示选项，不写进档案。 */}
              <ThemeSwitch />
              <ReadingModeSwitch />
              <div className="profile-picker">
                <label htmlFor="profile-select">{t('profile.pickerLabel')}</label>
                <select
                  id="profile-select"
                  value={profileId ?? ''}
                  onChange={(event) => {
                    /*
                     * 「新建档案…」是这一档里的动作，不是一个可选档案。
                     * 用 `__new__` 当哨兵值：选中它就跳到建档案的地方，选择器本身不动。
                     */
                    if (event.target.value === '__new__') {
                      navigate(hrefFor('/profile?tab=advanced'));
                      return;
                    }
                    setProfileId(event.target.value || null);
                  }}
                >
                  <option value="">{t('profile.none')}</option>
                  {profiles.map((profile) => (
                    /*
                     * `data-i18n-keep`：档案名是学习者自己的数据（E 层），
                     * 英文站上不该被要求翻译，也进不了译文表。
                     */
                    <option
                      key={profile.id}
                      value={profile.id}
                      data-i18n-keep
                      title={`${t('profile.revisionTitle')} ${profile.revision}`}
                    >{profile.name}</option>
                  ))}
                  <option value="__new__">{t('profile.newOption')}</option>
                </select>
              </div>
              <AuthStatus />
            </div>
          </header>
          <main
            id="main-content"
            tabIndex={-1}
            className={`workspace${isHome ? ' is-home' : ''}${isNetwork ? ' is-network' : ''}`}
          >
            <Outlet context={captureView} />
          </main>
          {!isHome && !isNetwork && (
            <footer className="site-footer">
              <span>{t('site.name')} · {t('site.author')} <strong>{SITE.author}</strong></span>
              <span className="site-contact">
                {t('site.contact')} <a href={SITE.mailto}>{SITE.email}</a>
              </span>
            </footer>
          )}
        </div>
      </div>
    </>
  );
}
