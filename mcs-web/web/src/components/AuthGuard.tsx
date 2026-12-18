import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useI18n } from '../i18n';

/**
 * 个人页面的轻量守卫（2026-10 加）。
 *
 * ## 它守什么、不守什么
 *
 * 「我的学习」中的档案分区使用此守卫。笔记库分区可由游客使用浏览器副本，
 * 因此守卫放在分区内部，避免游客触发档案请求。
 *
 * **不包**公共页面：本体、知识网络、对象列表、方法论、介绍都不需要登录；
 * 公网模式下服务端对它们的策略本来就是 `public`。
 *
 * ## 本机模式直接放行
 *
 * `mode === 'local'` 时 `user` 恒为 `null`，但本机模式**没有登录这回事**，
 * 所以这里必须放行原页面，而不是显示「请先登录」——那正是这一层最容易犯的错。
 *
 * ## 加载中不闪门禁
 *
 * 会话还没回来时不画「请先登录」，也不画原页面：画后者会让未登录者的页面
 * 先请求一轮个人数据（必然 401），画前者会让已登录的人看到一闪而过的登录提示。
 *
 * 双语（2026-10）：文案成对写在本文件；站内跳转仍用相对路径，`Link` 会带上语种前缀。
 */

const COPY = {
  zh: {
    checking: '正在确认登录状态…',
    unknown: '登录状态未知：',
    title: '请先登录',
    lead: '这一页的内容属于你自己的学习档案（事件、笔记与进度），公网模式下需要登录才能读取，也必须登录才能确认是谁在读。公共本体与知识网络不需要登录。',
    embeddedLead: '这个分区显示你的学习档案，登录后可以查看。你仍可在「我的笔记库」使用浏览器里的本地笔记。',
    signIn: '去登录',
    signUp: '注册账号',
    browse: '先看公共内容',
  },
  en: {
    checking: 'Checking sign-in status…',
    unknown: 'Sign-in status unknown: ',
    title: 'Please sign in',
    lead: 'This page shows your own learning record (events, notes and progress). In public mode you must sign in to read it, and to confirm who is reading. The public ontology and the knowledge network need no sign-in.',
    embeddedLead: 'Sign in to view your learning record in this section. Your browser libraries remain available under My note libraries.',
    signIn: 'Sign in',
    signUp: 'Create an account',
    browse: 'Browse public content first',
  },
} as const;

export function AuthGuard({ children, embedded = false }: { children: ReactNode; embedded?: boolean }) {
  const auth = useAuth();
  const location = useLocation();
  const { locale, hrefFor } = useI18n();
  const text = COPY[locale];

  if (auth.mode === 'local') return <>{children}</>;

  if (auth.mode === null) {
    return (
      <div className={embedded ? undefined : 'page'}>
        <section className="card">
          <p role="status">{text.checking}</p>
          {auth.error && <p className="error" role="alert">{text.unknown}{auth.error}</p>}
        </section>
      </div>
    );
  }

  if (!auth.user) {
    // 带着当前路径去登录页：验证完把人送回他本来要看的那一页。
    const target = `${location.pathname}${location.search}${location.hash}`.replace(/:/g, '%3A');
    const next = encodeURIComponent(target);
    return (
      <div className={embedded ? undefined : 'page'}>
        <section className="card auth-gate">
          {embedded ? <h2>{text.title}</h2> : <h1>{text.title}</h1>}
          <p>{embedded ? text.embeddedLead : text.lead}</p>
          {auth.error && <p className="error" role="alert">{auth.error}</p>}
          <p className="card-actions">
            {/* `next` 里已经带了当前路径（含 `/en` 前缀），登录页按它回跳；三个静态入口走 `hrefFor`。 */}
            <Link className="button primary" to={hrefFor(`/login?next=${next}`)}>{text.signIn}</Link>
            <Link className="button" to={hrefFor('/login?tab=signup')}>{text.signUp}</Link>
            <Link className="button ghost" to={hrefFor('/nodes')}>{text.browse}</Link>
          </p>
        </section>
      </div>
    );
  }

  return <>{children}</>;
}
