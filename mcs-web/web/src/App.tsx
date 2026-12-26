import { lazy, Suspense } from 'react';
import { MasterModeProvider } from './master-mode';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApi } from './api';
import { ProfileProvider } from './state';
import { AuthProvider } from './auth';
import { ConnectionNotesProvider } from './connection-notes';
import { VaultProvider } from './vault-context';
import { I18nProvider, localeOfPath } from './i18n';
import { ThemeProvider } from './theme-context';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StartPage } from './pages/StartPage';
import { GuidePage } from './pages/GuidePage';
import { IntroPage } from './pages/IntroPage';
import { ManualPage } from './pages/ManualPage';
import { MethodPage } from './pages/MethodPage';
import { MethodDetailPage } from './pages/MethodDetailPage';
import { NodeListPage } from './pages/NodeListPage';
import { NodePage } from './pages/NodePage';
import { NetworkPage } from './pages/NetworkPage';
import { PlanPage } from './pages/PlanPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { AuthoringPage } from './pages/AuthoringPage';
import { ProfilePage } from './pages/ProfilePage';
import { LoginPage } from './pages/LoginPage';
import { AuthConfirmPage } from './pages/AuthConfirmPage';
import { CommunityRoutePage } from './pages/CommunityRoutes';
const ContributePage = lazy(() => import('./pages/ContributePage').then(m => ({default:m.ContributePage})));
const ContributionReference = lazy(() => import('./pages/ContributePage').then(m => ({default:m.ContributionReference})));
const HomePage = lazy(() => import('./pages/HomePage').then(module => ({ default: module.HomePage })));
const WritingPage = lazy(() => import('./pages/WritingPage').then(module => ({ default: module.WritingPage })));
const ResearchPage = lazy(() => import('./pages/ResearchPage').then(m => ({ default: m.ResearchPage })));
const PromptsPage = lazy(() => import('./pages/PromptsPage').then(module => ({ default: module.PromptsPage })));
const McsPage = lazy(() => import('./pages/McsPage').then(module => ({ default: module.McsPage })));
const InventPage = lazy(() => import('./studio/InventPage'));
const ContentLibraryPage = lazy(() => import('./pages/ContentLibraryPage').then(module => ({ default: module.ContentLibraryPage })));
const MathObjectPage = lazy(() => import('./pages/ContentLibraryPage').then(module => ({ default: module.MathObjectPage })));
const LearningNodePage = lazy(() => import('./pages/ContentLibraryPage').then(module => ({ default: module.LearningNodePage })));

/**
 * 路由树：**同一棵树在两种语种下各挂一次**。
 *
 * 中文在根路径，英文在 `/en`。两组路由挂在同一条 `/*` 下、由当前路径前缀决定渲染哪一组
 * ——这样「英文版 = 同一份页面代码 + 另一种语言」是结构事实，不会再出现
 * 「某个语种下少注册了一条路由」这种只在一边 404 的缺陷。
 *
 * 相对跳转（`Navigate to="../network"`）在两组路由里都按各自前缀解析，
 * 因此旧链接的重定向在两种语言下都成立，不必写两遍。
 */
function AppRoutes() {
  const home = <Suspense fallback={<div className="page" role="status">…</div>}><HomePage /></Suspense>;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="mcs" element={<McsPage />} />
        <Route path="invent" element={<Suspense fallback={<div className="page" role="status">…</div>}><InventPage /></Suspense>} />
        <Route path="objects" element={<ContentLibraryPage />} />
        <Route path="objects/:objectId" element={<MathObjectPage />} />
        <Route path="learning-nodes/:nodeId" element={<LearningNodePage />} />
        {/* 首页只有六幕动画；学习入口在紧接着它的「开始学习」页。 */}
        <Route index element={home} />
        <Route path="start" element={<StartPage />} />
        <Route element={<GuidePage />}>
          <Route path="intro" element={<IntroPage />} />
          <Route path="manual" element={<ManualPage />} />
          <Route path="maintenance" element={<MaintenancePage />} />
          <Route path="authoring" element={<AuthoringPage />} />
        </Route>
        <Route path="method" element={<MethodPage />} />
        <Route path="prompts" element={<Suspense fallback={<div className="page" role="status">…</div>}><PromptsPage /></Suspense>} />
        <Route path="contribute" element={<ContributePage />} />
        <Route path="contribute/review" element={<ContributePage />} />
        <Route path="contribute/reference/:id" element={<ContributionReference />} />
        <Route path="community-routes/:id" element={<CommunityRoutePage />} />
        {/* 方法库单条：带简介的栏目点进来是更细致的解析。 */}
        <Route path="method/:methodId" element={<MethodDetailPage />} />
        <Route path="nodes" element={<NodeListPage />} />
        <Route path="nodes/:nodeId" element={<NodePage />} />
        {/* 旧的「探索结构」已并入「组建网络」：保留重定向，避免旧链接与书签失效。 */}
        <Route path="graph" element={<GraphRedirect />} />
        <Route path="network" element={<NetworkPage />} />
        <Route path="library" element={<LibraryRedirect />} />
        <Route path="library/write/new" element={<Suspense fallback={<div className="page" role="status">…</div>}><WritingPage /></Suspense>} />
        <Route path="library/write/:draftId" element={<Suspense fallback={<div className="page" role="status">…</div>}><WritingPage /></Suspense>} />
        {/*
          学习路线允许游客使用浏览器草稿；个人档案仍由 AuthGuard 保护。
        */}
        <Route path="plan" element={<PlanPage />} />
        {/* 复习已并入「我的学习」的待回看标签：旧链接与书签仍然可用。 */}
        <Route path="review" element={<Navigate to="../profile?tab=review" replace />} />
        {/* 「新的创造」挂在 /lab；/research 保留为同一页面的别名，避免旧链接与既有书签失效。 */}
        <Route path="lab" element={<Suspense fallback={<div className="page" role="status">…</div>}><ResearchPage /></Suspense>} />
        <Route path="research" element={<Suspense fallback={<div className="page" role="status">…</div>}><ResearchPage /></Suspense>} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="tutor" element={<LegacyNodeRedirect />} />
        {/*
          账号两个入口。**两个模式都注册**：本机模式下登录页要能打开并说清
          「本机模式没有在线账号」，把路由藏起来只会让 404 代替解释。
        */}
        <Route path="login" element={<LoginPage />} />
        {/* 邮箱验证链接的落点（服务端的回调地址正是 /auth/confirm）。 */}
        <Route path="auth/confirm" element={<AuthConfirmPage />} />
        {/* 未知路径按语种回各自的首页：英文的兜底不该把人送回中文页。 */}
        <Route path="*" element={home} />
      </Route>
    </Routes>
  );
}

/**
 * `/zh/...` 是中文的**显式别名**：按 `/en/...` 的规律手写 `/zh/...` 时跳到规范地址
 * （中文没有前缀），而不是落到兜底首页——那会丢掉他真正想看的页面。
 */
function ZhRedirect() {
  const location = useLocation();
  const suffix = location.pathname.replace(/^\/zh/, '') || '/';
  return <Navigate to={{ pathname: suffix, search: location.search, hash: location.hash }} replace />;
}

function GraphRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '../network', search, hash }} replace />;
}

/** 保留旧笔记库书签的库、笔记、版本、网络来源与定位锚点。 */
function LibraryRedirect() {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  params.set('tab', 'library');
  return <Navigate to={{ pathname: '../profile', search: `?${params}`, hash }} replace />;
}

/**
 * 账号层与档案层的嵌套顺序（2026-10 加，**顺序是有讲究的**）。
 *
 * `AuthProvider` 必须在外层：`ProfileProvider` 要读 `useAuth()` 的 `ready` / `identityKey`
 * 来决定何时去拉 `/profiles`。反过来嵌套时，`ProfileProvider` 读到的是 `useAuth()` 的
 * 默认值（`ready: false`），它的加载 effect 会**永远提前返回**——本机模式下档案列表
 * 一直是空的（浏览器验收就是这么抓到的：档案下拉框里一个选项都没有）。
 *
 * 「登录/退出后刷新档案」不需要额外的桥接组件：`ProfileProvider` 的 effect 已经把
 * `identityKey` 当依赖，身份一变它自己会重拉。
 *
 * `I18nProvider` 要读路由（路径前缀决定语种），所以必须在 `BrowserRouter` 以内；
 * 它要影响所有页面，所以必须在 `Layout` 以外。
 */
export function App() {
  return (
    /*
     * `ThemeProvider` 在最外层：外观是**整页**属性（首页六幕在 Layout 之外、
     * 知识网络的画布在 Layout 之内，两边都要读同一份解析结果）。
     * 它不读路由、不读账号，因此放在最外层不会与其它 Provider 的嵌套顺序纠缠。
     */
    <MasterModeProvider><ThemeProvider>
      <AuthProvider>
        <ProfileProvider>
          {/*
            错误边界在路由之外：任何一页的渲染异常都落到它身上（从前是整站白屏）。
            放在 Layout 以内会把导航一起丢掉，用户连"回首页"都点不到。
          */}
          <ErrorBoundary>
            <I18nProvider>
              <ConnectionNotesProvider>
                <VaultProvider>
                  <Routes>
                    {/* 中文的显式别名先于兜底匹配，避免被当成未知路径。 */}
                    <Route path="/zh" element={<Navigate to="/" replace />} />
                    <Route path="/zh/*" element={<ZhRedirect />} />
                    {/*
                      一条 `/*` 承载两种语种，由 `CurrentLocaleRoutes` 按路径前缀选树。
                      这样无论语种如何，路由表的形状都只有一份。
                    */}
                    <Route path="/*" element={<CurrentLocaleRoutes />} />
                  </Routes>
                </VaultProvider>
              </ConnectionNotesProvider>
            </I18nProvider>
          </ErrorBoundary>
        </ProfileProvider>
      </AuthProvider>
    </ThemeProvider></MasterModeProvider>
  );
}

/** 按路径前缀选路由树：`/en/...` 用英文前缀，其余用无前缀。 */
function CurrentLocaleRoutes() {
  const location = useLocation();
  const locale = localeOfPath(location.pathname);
  return (
    <Routes>
      <Route path={locale === 'en' ? '/en/*' : '/*'} element={<AppRoutes />} />
    </Routes>
  );
}

/** 兼容旧书签。只转到本站已有节点，忽略其他查询参数。 */
function LegacyNodeRedirect() {
  const { search } = useLocation();
  const node = new URLSearchParams(search).get('node')?.trim();
  const id = node && !/[\\/?#\s]/.test(node) && node !== '.' && node !== '..' ? encodeURIComponent(node) : null;
  const detail = useApi<{ node: { id: string } }>(id ? '/ontology/nodes/' + id : null);
  if (detail.loading) return <div className="page" role="status">…</div>;
  return <Navigate replace to={id && detail.data?.node?.id === node ? '../nodes/' + id : '../start'} />;
}
