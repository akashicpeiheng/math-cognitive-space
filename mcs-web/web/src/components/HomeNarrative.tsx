import { memo, useCallback, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';
import { Link } from 'react-router-dom';
import {
  HOME_NARRATIVE_ACTS,
  HOME_NARRATIVE_BY_LOCALE,
  HOME_NARRATIVE_CHROME,
  HOME_NARRATIVE_FINAL_ACTIONS_BY_LOCALE,
  homeNarrativeActAriaLabel,
  homeNarrativeSpanLabel,
  type HomeNarrativeAct,
  type HomeNarrativeScene,
} from '../home-narrative';
import { useI18n } from '../i18n';
import { SITE } from '../site';
import { useMediaQuery } from '../useMediaQuery';
import { NARROW_STAGE_QUERY } from '../breakpoints';
import { useThemePalette } from '../theme-palette';
import { HomeStoryAnnotations } from './HomeStoryAnnotations';
import { StoryPortrait } from './StoryPortrait';

const ACT_COUNT = HOME_NARRATIVE_ACTS.length;
const AMBIENT_SIGNALS = Array.from({ length: 9 }, (_, index) => index);
const PORTRAIT_COOLDOWN_MS = 3000;

gsap.registerPlugin(useGSAP);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(value: number): number {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

export function HomeNarrative({ startHref = '/start' }: { startHref?: string }) {
  const rootRef = useRef<HTMLElement>(null);
  const sectionsRef = useRef<HTMLDivElement>(null);
  const mastheadRef = useRef<HTMLDivElement>(null);
  const visibleTopRef = useRef(0);
  const { locale, pick } = useI18n();
  const acts = pick(HOME_NARRATIVE_BY_LOCALE);
  const chrome = pick(HOME_NARRATIVE_CHROME);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const narrow = useMediaQuery(NARROW_STAGE_QUERY);
  const [hasSideSpace, setHasSideSpace] = useState(true);
  const flowMode = reduceMotion || narrow || !hasSideSpace;
  const [{ active, local }, setScroll] = useState({ active: 0, local: 0 });

  useLayoutEffect(() => {
    const root = rootRef.current;
    const masthead = mastheadRef.current;
    if (!root || !masthead || !sectionsRef.current) return;
    const topbar = document.querySelector<HTMLElement>('.topbar');
    const sections = Array.from(sectionsRef.current.children) as HTMLElement[];
    let bounds: { top: number; bottom: number }[] = [];
    let maxScroll = 0;
    let frame = 0;
    let needsLayout = false;

    const update = () => {
      const y = window.scrollY;
      const center = (visibleTopRef.current + window.innerHeight) / 2;
      const focus = y + center;
      const nextBoundary = bounds.findIndex(({ bottom }) => focus < bottom);
      const index = nextBoundary < 0 ? bounds.length - 1 : nextBoundary;
      const { top, bottom } = bounds[index];
      const start = Math.max(0, top - center);
      const end = Math.min(bottom - center, maxScroll);
      const progress = flowMode ? 1 : clamp((y - start) / Math.max(1, end - start), 0, 1);
      setScroll(current => current.active === index && current.local === progress
        ? current
        : { active: index, local: progress });
    };

    const measure = () => {
      const rootFont = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      const style = getComputedStyle(root);
      // The two CSS layout tokens are specified in rem, including under text zoom.
      const copyWidth = Number.parseFloat(style.getPropertyValue('--home-story-copy-width')) * rootFont;
      const sideWidth = Number.parseFloat(style.getPropertyValue('--home-story-side-min')) * rootFont;
      setHasSideSpace(root.clientWidth >= copyWidth + 2 * sideWidth);
      const topHeight = topbar && getComputedStyle(topbar).position === 'sticky'
        ? topbar.getBoundingClientRect().height
        : 0;
      const mastheadHeight = masthead.getBoundingClientRect().height;
      root.style.setProperty('--home-story-top', `${topHeight}px`);
      root.style.setProperty('--home-story-masthead', `${mastheadHeight}px`);
      visibleTopRef.current = topHeight + (flowMode ? 0 : mastheadHeight);
      const y = window.scrollY;
      maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      bounds = sections.map(section => {
        const { top, bottom } = section.getBoundingClientRect();
        return { top: top + y, bottom: bottom + y };
      });
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (needsLayout) {
          needsLayout = false;
          measure();
        }
        update();
      });
    };
    const scheduleLayout = () => {
      needsLayout = true;
      schedule();
    };

    measure();
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleLayout);
    [document.body, root, masthead, ...sections].forEach(element => observer?.observe(element));
    if (topbar) observer?.observe(topbar);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', scheduleLayout);
    return () => {
      observer?.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', scheduleLayout);
    };
  }, [flowMode]);

  const jumpToAct = (index: number) => {
    const copy = sectionsRef.current?.children[index]?.querySelector<HTMLElement>('.home-story-act-copy');
    if (!copy) return;
    const { top, height } = copy.getBoundingClientRect();
    const available = window.innerHeight - visibleTopRef.current;
    const inset = Math.max(12, (available - height) / 2);
    window.scrollTo({ top: window.scrollY + top - visibleTopRef.current - inset, behavior: 'smooth' });
  };

  useGSAP(() => {
    if (reduceMotion) return;
    gsap.from('.home-story-brand', { y: -5, duration: 0.34, ease: 'power2.out', clearProps: 'transform' });
  }, { scope: rootRef, dependencies: [reduceMotion], revertOnUpdate: true });

  useGSAP(() => {
    if (flowMode) return;
    const section = sectionsRef.current?.children[active];
    const light = section?.querySelector('.home-story-pointer-light');
    if (!(section instanceof HTMLElement) || !light) return;
    const follow = { duration: 0.36, ease: 'power3.out' };
    const moveX = gsap.quickTo(light, 'x', follow);
    const moveY = gsap.quickTo(light, 'y', follow);
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const rect = section.getBoundingClientRect();
      moveX(event.clientX - rect.left - rect.width / 2);
      moveY(event.clientY - rect.top - rect.height / 2);
    };
    const onLeave = () => { moveX(0); moveY(0); };
    section.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerleave', onLeave);
    return () => {
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
    };
  }, { scope: rootRef, dependencies: [active, flowMode], revertOnUpdate: true });

  const [portraitPulse, setPortraitPulse] = useState(0);
  const portraitAtRef = useRef(-Infinity);
  const firePortrait = useCallback(() => {
    const now = Date.now();
    if (now - portraitAtRef.current < PORTRAIT_COOLDOWN_MS) return;
    portraitAtRef.current = now;
    setPortraitPulse(count => count + 1);
  }, []);

  const presentedPortrait = useRef(0);
  useLayoutEffect(() => {
    if (portraitPulse === presentedPortrait.current) return;
    presentedPortrait.current = portraitPulse;
    if (!flowMode) return;
    const portrait = rootRef.current?.querySelector('.home-story-portrait-slot .story-portrait');
    if (!portrait) return;
    const belowViewport = portrait.getBoundingClientRect().bottom + 12 - window.innerHeight;
    if (belowViewport > 0) window.scrollBy({ top: belowViewport, behavior: 'instant' });
  }, [portraitPulse, flowMode]);

  const overall = (active + local) / ACT_COUNT;

  return (
    <section ref={rootRef} className={`home-story${flowMode ? ' is-flow' : ''}`}
      data-active-act={active} data-story-progress={overall.toFixed(4)} aria-labelledby="home-story-title">
      <div ref={mastheadRef} className="home-story-masthead" style={{ '--home-story-progress': overall } as CSSProperties}>
        <div className="home-story-brand">
          <h1 id="home-story-title">{chrome.brandName} <span>MCS</span></h1>
          <p>{chrome.tagline}</p>
        </div>
        <div className="home-story-masthead-actions">
          <Link className="home-story-skip" to={startHref}>{chrome.skip}</Link>
          {!flowMode && (
            <ol className="home-story-progress" aria-label={chrome.progressAria}>
              {acts.map((act, index) => (
                <li key={act.id} className={index === active ? 'is-active' : ''}
                  aria-current={index === active ? 'step' : undefined}>
                  <button type="button" onClick={() => jumpToAct(index)}
                    aria-label={homeNarrativeActAriaLabel(locale, index, act.kicker)}>
                    <span>{act.number}</span>
                    <small>{act.kicker}</small>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
        {!flowMode && <div className="home-story-playbar" aria-hidden="true"><span /></div>}
      </div>

      <div className="home-story-sections" ref={sectionsRef}>
        {acts.map((act, index) => {
          const last = index === ACT_COUNT - 1;
          const current = index === active;
          const progress = flowMode || index < active ? 1 : current ? local : 0;
          const side = index % 2 === 0 ? 'left' : 'right';
          const portrait = last && !reduceMotion ? (
            <StoryPortrait armed={current || portraitPulse > 0} pulse={portraitPulse} />
          ) : null;
          return (
            <section key={act.id} className="home-story-section" data-act={act.id} data-index={index}
              data-active={current ? 'true' : undefined} data-played={progress.toFixed(3)}
              aria-labelledby={`home-story-act-${act.id}-title`} aria-describedby={`home-story-act-${act.id}-scene`}
              style={{ '--act-index-rotation': `${index * 8}deg` } as CSSProperties}>
              <StoryAtmosphere />
              {!flowMode && (
                <>
                  <div className="home-story-visual-stage" aria-hidden="true">
                    <div className="home-story-visual-layer" data-scene-side={side}>
                      <HomeStoryScene scene={act.scene} local={progress} />
                    </div>
                    {act.cornerMark && <img className="home-story-corner-mark" src={act.cornerMark.src}
                      alt="" width={act.cornerMark.width} height={act.cornerMark.height} />}
                    {act.bandMark && <div className="home-story-wordmark"><img src={act.bandMark.src}
                      alt="" width={act.bandMark.width} height={act.bandMark.height} /></div>}
                    <p className="home-story-visual-note">{chrome.visualNote}</p>
                  </div>
                  <div className="home-story-scrim" aria-hidden="true" />
                  <HomeStoryAnnotations scene={act.scene} labels={act.sceneLabels} side={side} local={progress} compact={false} />
                  {portrait}
                </>
              )}

              <HomeNarrativeActCard act={act} last={last}
                portraitEnabled={!reduceMotion} onAuthorClick={firePortrait} />
              {flowMode && (
                <div className="home-story-compact-art">
                  {portrait && <div className="home-story-portrait-slot">{portrait}</div>}
                  <div className="home-story-act-mobile-visual" aria-hidden="true">
                    <HomeStoryScene scene={act.scene} local={1} />
                  </div>
                  <HomeStoryAnnotations scene={act.scene} labels={act.sceneLabels} side={side} local={1} compact />
                </div>
              )}
              <p className="visually-hidden" id={`home-story-act-${act.id}-scene`}>{chrome.scenePrefix}{act.sceneLabel}</p>
            </section>
          );
        })}
      </div>

      <div className="home-story-foot" aria-hidden="true">
        <span className="home-story-foot-line" />
        <span>{homeNarrativeSpanLabel(locale, ACT_COUNT)}</span>
        <span>{chrome.footMotto}</span>
      </div>
    </section>
  );
}

const StoryAtmosphere = memo(function StoryAtmosphere() {
  return (
    <div className="home-story-atmosphere" aria-hidden="true">
      <span className="home-story-atmosphere-glow" />
      <span className="home-story-pointer-light" />
      <span className="home-story-orbit home-story-orbit-a" />
      <span className="home-story-orbit home-story-orbit-b" />
      <span className="home-story-orbit-core" />
      <span className="home-story-signal-field">
        {AMBIENT_SIGNALS.map(signal => <i key={signal} />)}
      </span>
    </div>
  );
});

/**
 * 幕内条目的图标：一组 24×24 的线描图，一个条目一张。
 * 图标用的是同一套描边参数（细线、圆头），颜色继承卡片的 tone，
 * 因此换配色时不用改 `d`。图形语义与 `home-narrative.ts` 的 `icon` 字段一一对应：
 *
 * - 「主题」幕的三条主线：一个带连线的节点（知识节点化）、三点两线的网络（关系网络化）、
 *   一页带折角的纸加一支笔（笔记人性化）；
 * - 「现状」幕的六条痛点：重叠的三张卡（重合）、等距顺序里被强调的末点（既定）、
 *   错开的两枚标签（未对齐）、散落的点（分散）、两份相同文档加回环箭头（重复）、
 *   放大镜里一只表（搜寻耗时）。
 */
function PointIcon({ name }: { name: string }) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const shapes: Record<string, ReactNode> = {
    // 知识节点化：一个节点带着三条出边，右边各接一个更小的节点。
    node: (
      <>
        <circle cx="7.4" cy="12" r="3.9" {...stroke} />
        <circle cx="7.4" cy="12" r="1" fill="currentColor" stroke="none" />
        <path d="M11.1 10.2 17.4 6.4M11.3 12h6.4M11.1 13.8l6.3 3.8" {...stroke} />
        <circle cx="19.2" cy="6" r="1.8" {...stroke} />
        <circle cx="19.6" cy="12" r="1.8" {...stroke} />
        <circle cx="19.2" cy="18" r="1.8" {...stroke} />
      </>
    ),
    // 关系网络化：四个节点由实线（硬前置）与虚线（软关系）分开连。
    network: (
      <>
        <path d="M6.8 8.4 12 5.6l5.2 2.8v6.4L12 17.6l-5.2-2.8z" {...stroke} />
        <path d="M12 5.6v12M6.8 8.4l10.4 6.4" strokeDasharray="2.6 2.8" {...stroke} />
        <circle cx="6.8" cy="8.4" r="2" {...stroke} />
        <circle cx="12" cy="5.6" r="2" {...stroke} />
        <circle cx="17.2" cy="8.4" r="2" {...stroke} />
        <circle cx="12" cy="17.6" r="2" {...stroke} />
      </>
    ),
    // 笔记人性化：一页纸（右上折角）+ 三行字 + 右下角一支笔。
    notebook: (
      <>
        <path d="M4.6 3.8h9.2l5.6 5.4v11H4.6z" {...stroke} />
        <path d="M13.8 3.8v5.4h5.6" {...stroke} />
        <path d="M7.6 12.6h6.4M7.6 15.6h4.6" {...stroke} />
        <path d="M14.2 20.4l4.4-4.4 1.8 1.8-4.4 4.4-2.4.6z" {...stroke} />
      </>
    ),
    stack: (
      <>
        <rect x="2.8" y="2.8" width="11" height="11" rx="2.6" {...stroke} />
        <rect x="6.6" y="6.6" width="11" height="11" rx="2.6" {...stroke} />
        <rect x="10.4" y="10.4" width="10.8" height="10.8" rx="2.6" {...stroke} />
      </>
    ),
    sequence: (
      <>
        <path d="M2.6 12h18.8" {...stroke} />
        <circle cx="6" cy="12" r="1.7" {...stroke} />
        <circle cx="10.4" cy="12" r="1.7" {...stroke} />
        <circle cx="14.8" cy="12" r="1.7" {...stroke} />
        <circle cx="19.6" cy="12" r="2.9" {...stroke} />
        <circle cx="19.6" cy="12" r="0.9" fill="currentColor" stroke="none" />
      </>
    ),
    mismatch: (
      <>
        <rect x="2.6" y="4.6" width="9" height="5.6" rx="2.8" {...stroke} />
        <rect x="12.4" y="13.8" width="9" height="5.6" rx="2.8" {...stroke} />
        <path d="M11.6 7.4h2.2a2.2 2.2 0 0 1 2.2 2.2v1.4" strokeDasharray="2.6 2.6" {...stroke} />
      </>
    ),
    scatter: (
      <>
        <circle cx="4.6" cy="6.2" r="1.7" {...stroke} />
        <circle cx="12" cy="4.2" r="1.7" {...stroke} />
        <circle cx="19.2" cy="7.2" r="1.7" {...stroke} />
        <circle cx="7.2" cy="13.6" r="1.7" {...stroke} />
        <circle cx="16.2" cy="15" r="1.7" {...stroke} />
        <circle cx="11" cy="19.6" r="1.7" {...stroke} />
        <path d="M3.4 19.4 5 21M21 3l1.4 1.6" {...stroke} />
      </>
    ),
    duplicate: (
      <>
        <rect x="2.8" y="5.2" width="9.4" height="12.2" rx="2.4" {...stroke} />
        <rect x="7.6" y="7.8" width="9.4" height="12.2" rx="2.4" {...stroke} />
        <path d="M17 5.6a3.6 3.6 0 1 0 2.8 3.5" {...stroke} />
        <path d="M19.9 4.9v2.7h-2.7" {...stroke} />
      </>
    ),
    search: (
      <>
        <circle cx="10.4" cy="10.4" r="6.2" {...stroke} />
        <path d="M14.9 14.9 20.8 20.8" {...stroke} />
        <path d="M10.4 7.2v3.4l2.4 1.5" {...stroke} />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" role="presentation" focusable="false">
      {shapes[name] ?? shapes.stack}
    </svg>
  );
}

const HomeNarrativeActCard = memo(function HomeNarrativeActCard({ act, last, portraitEnabled, onAuthorClick }: {
  act: HomeNarrativeAct;
  last: boolean;
  portraitEnabled: boolean;
  onAuthorClick: () => void;
}) {
  const { pick } = useI18n();
  const finalActions = pick(HOME_NARRATIVE_FINAL_ACTIONS_BY_LOCALE);
  const chrome = pick(HOME_NARRATIVE_CHROME);

  return (
    <article className={`home-story-act${last ? ' is-final' : ''}`} data-act={act.id}>
      <div className="home-story-act-copy">
        <p className="home-story-kicker"><span>{act.number}</span>{act.kicker}</p>

        <h2 id={`home-story-act-${act.id}-title`}>{act.title}</h2>
        <div className="home-story-body">
          {act.paragraphs.map((paragraph) => <p key={paragraph.slice(0, 22)}>{paragraph}</p>)}
        </div>

        {/* 条目清单与证据边界都是可选字段：「主题」幕的三条主线与「现状」幕的六条现状使用。
            条目是「图标 + 短名 + 一句说明」的卡片，不是加粗文字列表——
            「现状」幕的图形就是这六张卡，右侧场景图是它的补充。
            固定舞台的高度是硬约束，见 tests/home-narrative.mjs 的溢出断言。 */}
        {act.points && act.points.length > 0 && (
          <ul className="home-story-points">
            {act.points.map((point) => (
              <li className="home-story-point" key={point.id} data-point={point.id} data-tone={point.tone}>
                <span className="home-story-point-icon" aria-hidden="true">
                  <PointIcon name={point.icon} />
                </span>
                <span className="home-story-point-text">
                  <span className="home-story-point-label">{point.label}</span>
                  <span className="home-story-point-detail">{point.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {act.boundary && <p className="home-story-boundary">{act.boundary}</p>}

        {last && (
          <>
            <div className="hero-actions home-story-actions">
              {finalActions.map((action) => (
                action.to.startsWith('#')
                  ? (
                    <a
                      key={action.label}
                      className={`button${action.primary ? ' primary' : ''}${action.ghost ? ' ghost' : ''}${action.primary ? ' hero-cta' : ''}`}
                      href={action.to}
                    >
                      {action.label}
                    </a>
                  )
                  : (
                    <Link
                      key={action.label}
                      className={`button${action.primary ? ' primary' : ''}${action.ghost ? ' ghost' : ''}${action.primary ? ' hero-cta' : ''}`}
                      to={action.to}
                    >
                      {action.label}
                    </Link>
                  )
              ))}
            </div>
            <div className="hero-mark home-story-mark" aria-hidden="true">
              <img src="/logo.png" alt="" width={330} height={330} />
            </div>
            <p className="byline">
              {/*
                署名里的作者名是末幕人像序列的入口（2026-10-04 第四次改口径）。
                它必须是**真的按钮**：键盘能聚焦、读屏会念出「按钮」，这是可访问性；
                但外观要与原来的 <strong> 一模一样——样式全在 `.byline-author` 里抹平，
                `cursor` 也保持继承，不额外改成 pointer。

                「减少动态效果」下这条路本来就不通（见 HomeNarrative 的 portraitEnabled），
                那就退回普通 <strong>：**入口在不在，要看得出来**——留着按钮而点不动，
                正是 2026-10-05 手机上暴露的那个问题。
              */}
              {chrome.bylineAuthor} {portraitEnabled
                ? <button type="button" className="byline-author" onClick={onAuthorClick}>{SITE.author}</button>
                : <strong>{SITE.author}</strong>} · {chrome.bylineContact} <a href={SITE.mailto}>{SITE.email}</a>
            </p>
          </>
        )}
      </div>

    </article>
  );
});

interface HomeStorySceneProps {
  scene: HomeNarrativeScene;
  local: number;
}

function HomeStorySceneBase({ scene, local }: HomeStorySceneProps) {
  const uid = useId().replace(/:/g, '');
  /* 幕内插图的两条渐变按外观取色（第一百零九轮）：深色舞台上深紫几乎看不见。 */
  const palette = useThemePalette();
  const t = clamp(local, 0, 1);
  const content = scene === 'theme'
    ? <ThemeScene t={t} uid={uid} />
    : scene === 'pain'
      ? <PainScene t={t} />
      : scene === 'path'
        ? <PathScene t={t} uid={uid} />
        : scene === 'methods'
          ? <MethodsScene t={t} uid={uid} />
          : scene === 'human'
            ? <HumanScene t={t} />
            : <InfrastructureScene t={t} uid={uid} />;

  return (
    <figure className="home-story-scene">
      <svg viewBox="0 0 720 560" role="presentation" aria-hidden="true">
        <defs>
          <linearGradient id={`story-brand-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.colors.storyBrandFrom} />
            <stop offset="52%" stopColor={palette.colors.storyBrandVia} />
            <stop offset="100%" stopColor={palette.colors.storyBrandTo} />
          </linearGradient>
          <linearGradient id={`story-cyan-${uid}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={palette.colors.storyCyanFrom} />
            <stop offset="100%" stopColor={palette.colors.storyCyanTo} />
          </linearGradient>
          <filter id={`story-glow-${uid}`} x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {content}
      </svg>
    </figure>
  );
}

const HomeStoryScene = memo(HomeStorySceneBase);

interface SceneProps {
  t: number;
  uid: string;
}

function StoryBackdrop() {
  return <rect className="story-backdrop" x="22" y="22" width="676" height="516" rx="28" />;
}

function ThemeScene({ t, uid }: SceneProps) {
  const amount = smoothstep(t);
  /*
   * 顶点：第一个是「数学对象」原点，其余是后来连上的节点。
   *
   * 横向位置是量出来的：本幕的图形层让到左侧（`data-scene-side='left'`，-12% 的自身宽度），
   * 画布最左约 190 单位落在舞台之外（被裁掉），所以整张网从 x≈186 起——
   * 最左两个节点落在左带里看得见，其余节点向中心延伸、被柔光罩洗淡，
   * 这正是「图形从文字背后经过」的那套构图。
   */
  const nodes = [
    { x: 300, y: 286, r: 26, origin: true },
    { x: 232, y: 204, r: 13 },
    { x: 224, y: 372, r: 12 },
    { x: 372, y: 192, r: 14 },
    { x: 398, y: 300, r: 12 },
    { x: 352, y: 396, r: 13 },
    { x: 446, y: 352, r: 11 },
    { x: 332, y: 130, r: 10 },
    { x: 454, y: 224, r: 10 },
  ];
  /** 边：前五条从原点长出，后几条把新节点织进同一张网。 */
  const edges = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [3, 8], [4, 6], [2, 5], [1, 7], [7, 3], [6, 8]];
  /*
   * 逐条画出来：每条边在自己的那一档进度里补齐。
   * 下限 0.42 是**首帧**的下限——开场那一屏不该是一张只有点、没有连线的图。
   */
  const edgeProgress = (index: number) => 0.42 + 0.58 * smoothstep(clamp(amount * 1.9 - index * 0.11, 0, 1));
  const nodeProgress = (index: number) => 0.42 + 0.58 * smoothstep(clamp(amount * 1.7 - (index - 1) * 0.1, 0, 1));
  /*
   * 路径：从网里那个「已经理解」的节点出发，绕到右侧的目标。
   *
   * 用 `pathLength={1}` 把整条路径的长度归一化，虚线就不必手调常数——
   * 进度到哪儿，线就画到哪儿（其余各幕是按实测长度写死的，这里不必再引入一个魔数）。
   */
  const routeProgress = 0.4 + 0.6 * smoothstep(clamp(amount * 1.4 - 0.1, 0, 1));
  const goal = { x: 640, y: 168 };

  return (
    <g className="story-scene story-scene-theme">
      <StoryBackdrop />

      <g className="story-theme-net">
        {edges.map(([from, to], index) => {
          const a = nodes[from];
          const b = nodes[to];
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          return (
            <line
              key={`${from}-${to}`}
              className="story-theme-edge"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              strokeDasharray={length}
              strokeDashoffset={length * (1 - edgeProgress(index))}
              opacity={0.3 + 0.7 * edgeProgress(index)}
            />
          );
        })}
        {nodes.map((node, index) => (
          <circle
            key={`${node.x}-${node.y}`}
            className={node.origin ? 'story-theme-origin' : 'story-theme-node'}
            cx={node.x}
            cy={node.y}
            r={node.r * (0.88 + 0.12 * amount)}
            opacity={node.origin ? 1 : nodeProgress(index)}
          />
        ))}
        {/* 原点外面的一圈柔光：它要一眼看出是这张网的中心。 */}
        <circle
          className="story-theme-origin-halo"
          cx={nodes[0].x}
          cy={nodes[0].y}
          r={lerp(38, 56, amount)}
          opacity={0.26 + amount * 0.3}
        />
        <circle className="story-theme-origin-core" cx={nodes[0].x} cy={nodes[0].y} r={9} />
      </g>

      {/* 路径：起点就是网里那个已理解的节点，终点是本幕右侧的目标。 */}
      <path
        className="story-study-route is-brand"
        d={`M${nodes[5].x} ${nodes[5].y}C430 448 470 462 520 440C570 418 596 300 ${goal.x - 6} ${goal.y + 30}`}
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - routeProgress}
        style={{ stroke: `url(#story-brand-${uid})` }}
      />
      <circle className="story-route-start is-brand" cx={nodes[5].x} cy={nodes[5].y} r={9} />
      <circle className="story-theme-node" cx="516" cy="438" r="7" />
      <circle className="story-theme-node" cx="590" cy="316" r="7" />

      <g className="story-goal" transform={`translate(${goal.x} ${goal.y}) scale(${lerp(0.92, 1.06, amount)})`}>
        <circle className="story-goal-halo" r="74" />
        <circle className="story-goal-disc" r="46" style={{ stroke: `url(#story-brand-${uid})` }} />
        <path className="story-goal-spark" d="M0-24 6-6 24 0 6 6 0 24-6 6-24 0-6-6Z" />
      </g>
    </g>
  );
}

/**
 * 第二幕「现状」：教材内容重合、顺序既定、前置不问。
 *
 * 三本教材随进度从「错开」收敛到「几乎重合」——重合本身就是要看见的东西；
 * 下半部突出固定序列的末点。教材叠层和前置标签的读法由侧边图文组承载。
 */
function PainScene({ t }: Pick<SceneProps, 't'>) {
  const amount = smoothstep(t);
  // 三本从「错开 44」收敛到「错开 22」：始终留着一条缝，让每本书都露出同一行内容。
  const spread = lerp(44, 22, amount);
  const sharedOpacity = 0.15 + 0.85 * amount;

  return (
    <g className="story-scene story-scene-pain">
      <StoryBackdrop />

      {[0, 1, 2].map((index) => (
        <g key={index} transform={`translate(${120 + index * spread} ${132 + index * 18})`}>
          <rect className="story-book-cover" width="212" height="122" rx="13" />
          <rect className="story-book-page" x="14" y="15" width="184" height="92" rx="8" />
          {[0, 1, 2, 3].map((line) => (
            <line
              key={line}
              className={`story-book-line${line === 1 ? ' is-shared' : ''}`}
              x1={line === 1 ? 20 : 30}
              y1={34 + line * 16}
              x2={line === 1 ? 196 : line % 3 === 0 ? 148 : 170 - line * 7}
              y2={34 + line * 16}
              opacity={line === 1 ? sharedOpacity : 0.85}
            />
          ))}
          <rect className="story-book-tab" x="152" y="20" width="48" height="20" rx="10" />
        </g>
      ))}

      <path className="story-route story-route-fixed" d="M70 452H650" strokeDasharray="580" strokeDashoffset={580 * (1 - amount)} />
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <g key={index} transform={`translate(${90 + index * 104} 452)`} opacity={0.45 + amount * 0.55}>
          <circle className={`story-route-node${index === 5 ? ' is-target' : ''}`} r="20" />
        </g>
      ))}
    </g>
  );
}

function PathScene({ t, uid }: SceneProps) {
  const amount = smoothstep(t);
  const dash = 560 * (1 - amount);
  const markers = [
    { x: 106, y: 306, tx: 176, ty: 440, className: 'is-green' },
    { x: 300, y: 226, tx: 366, ty: 440, className: 'is-brand' },
    { x: 496, y: 344, tx: 556, ty: 440, className: 'is-cyan' },
  ];

  return (
    <g className="story-scene story-scene-path">
      <StoryBackdrop />

      <g transform={`translate(${lerp(-16, 0, amount)} ${lerp(18, 0, amount)})`}>
        {[0, 1, 2].map((index) => (
          <g key={index} transform={`translate(${64 + index * 22} ${146 + index * 62})`}>
            <rect className="story-book-cover" width="208" height="118" rx="13" />
            <rect className="story-book-page" x="14" y="15" width="180" height="88" rx="8" />
            {[0, 1, 2, 3].map((line) => (
              <line
                key={line}
                className="story-book-line"
                x1="30"
                y1={33 + line * 15}
                x2={line % 3 === 0 ? 142 : 166 - line * 7}
                y2={33 + line * 15}
              />
            ))}
            <rect className="story-book-tab" x="114" y="16" width="94" height="30" rx="15" />
          </g>
        ))}
      </g>

      <path className="story-route story-route-fixed" d="M70 440H650" strokeDasharray="580" strokeDashoffset={dash} style={{ stroke: `url(#story-brand-${uid})` }} />
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <g key={index} transform={`translate(${90 + index * 104} 440)`} opacity={0.45 + amount * 0.55}>
          <circle className="story-route-node" r="20" />
        </g>
      ))}

      {markers.map((marker) => (
        <g key={marker.className} className={`story-personal-marker ${marker.className}`} opacity={0.28 + amount * 0.72}>
          <path className="story-marker-line" d={`M${marker.x + 60} ${marker.y + 20} Q${marker.x + 78} ${marker.ty - 26} ${marker.tx} ${marker.ty - 14}`} />
          <circle className="story-route-node" cx={marker.x + 60} cy={marker.y + 20} r="11" />
        </g>
      ))}
    </g>
  );
}

function MethodsScene({ t, uid }: SceneProps) {
  const amount = smoothstep(t);
  const books = [
    { x: 34 },
    { x: 258 },
    { x: 482 },
  ];
  const highlights = [
    { from: [78, 188], to: [286, 344], tone: 'brand' },
    { from: [126, 250], to: [330, 386], tone: 'cyan' },
    { from: [306, 206], to: [386, 386], tone: 'ember' },
    { from: [522, 246], to: [432, 344], tone: 'brand' },
  ];

  return (
    <g className="story-scene story-scene-methods">
      <StoryBackdrop />

      {books.map((book) => (
        <g key={book.x} transform={`translate(${book.x} 148)`}>
          <rect className="story-book-cover" width="204" height="272" rx="14" />
          <rect className="story-book-page" x="14" y="16" width="176" height="238" rx="9" />
          {[0, 1, 2, 3, 4, 5, 6].map((line) => (
            <line key={line} className="story-book-line" x1="26" y1={70 + line * 23} x2={line % 3 === 1 ? 132 : 168 - (line % 3) * 8} y2={70 + line * 23} />
          ))}
          {[0, 1, 2].map((tab) => (
            <rect key={tab} className="story-book-tab" x="140" y={74 + tab * 38} width="46" height="24" rx="12" />
          ))}
        </g>
      ))}

      {highlights.map((highlight) => {
        const x = lerp(highlight.from[0], highlight.to[0], amount);
        const y = lerp(highlight.from[1], highlight.to[1], amount);
        return (
          <g key={highlight.from[0]} className={`story-highlight is-${highlight.tone}`}>
            <path className="story-highlight-line" d={`M${highlight.from[0]} ${highlight.from[1] + 12} Q${(highlight.from[0] + x) / 2} ${Math.min(highlight.from[1], y) - 26} ${x} ${y}`} opacity={0.22 + amount * 0.62} />
            <circle className="story-route-node" cx={x} cy={y} r="10" opacity={0.42 + amount * 0.58} />
            <path className="story-converge-line" d={`M${x} ${y} Q${(x + 360) / 2} ${y + 66} 360 396`} opacity={amount * 0.62} />
          </g>
        );
      })}

      <g className="story-center-node" transform={`translate(360 424) scale(${lerp(0.88, 1.06, amount)})`}>
        <circle className="story-center-halo" r="96" opacity={0.18 + amount * 0.28} />
        <circle className="story-center-disc" r="70" style={{ stroke: `url(#story-brand-${uid})` }} />
      </g>
    </g>
  );
}

function HumanScene({ t }: Pick<SceneProps, 't'>) {
  const amount = smoothstep(t);
  const chain = [
    { y: 126 },
    { y: 228 },
    { y: 330 },
  ];
  const detailOpacity = smoothstep((t - 0.12) / 0.62);

  return (
    <g className="story-scene story-scene-human">
      <StoryBackdrop />

      {chain.map((item, index) => (
        <g key={item.y}>
          <rect className="story-chain-card" x="210" y={item.y} width="300" height="78" rx="20" />
          <path className="story-side-arrow"
            d={`M${240 + index * 28} ${item.y + 33}H480m${-212 + index * 32} 13H457`} />
          {index < chain.length - 1 && (
            <path className="story-chain-arrow" d={`M360 ${item.y + 82}V${chain[index + 1].y - 10}`} strokeDasharray="36" strokeDashoffset={36 * (1 - smoothstep(clamp(amount * 1.7 - index * 0.35, 0, 1)))} />
          )}
        </g>
      ))}

      <g opacity={detailOpacity}>
        <rect className="story-side-card" x="30" y="170" width="172" height="168" rx="20" />
        <path className="story-side-arrow" d="M58 262H176M58 288H146" />

        <rect className="story-side-card is-warm" x="520" y="170" width="172" height="168" rx="20" />
      </g>

      <g opacity={detailOpacity}>
        <rect className="story-outer-card" x="210" y="424" width="300" height="74" rx="20" />
      </g>
    </g>
  );
}

function InfrastructureScene({ t, uid }: SceneProps) {
  const amount = smoothstep(t);
  const backgroundNodes = [
    [110, 120], [220, 92], [560, 112], [640, 210], [108, 330], [610, 386], [250, 484], [500, 492],
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [0, 4], [3, 5], [4, 6], [5, 7], [6, 7], [1, 6], [2, 7],
  ];

  return (
    <g className="story-scene story-scene-infrastructure">
      <StoryBackdrop />

      <g className="story-space" opacity={0.3 + amount * 0.7}>
        {edges.map(([from, to]) => (
          <line
            key={`${from}-${to}`}
            className="story-space-edge"
            x1={backgroundNodes[from][0]}
            y1={backgroundNodes[from][1]}
            x2={backgroundNodes[to][0]}
            y2={backgroundNodes[to][1]}
          />
        ))}
        {backgroundNodes.map(([x, y], index) => (
          <circle key={`${x}-${y}`} className="story-space-node" cx={x} cy={y} r={index % 3 === 0 ? 15 : 11} />
        ))}
      </g>

      <path className="story-study-route is-brand" d="M106 438C170 410 218 354 360 310" strokeDasharray="420" strokeDashoffset={420 * (1 - amount)} style={{ stroke: `url(#story-brand-${uid})` }} />
      <path className="story-study-route is-cyan" d="M626 138C548 178 492 230 360 310" strokeDasharray="430" strokeDashoffset={430 * (1 - amount)} style={{ stroke: `url(#story-cyan-${uid})` }} />
      <circle className="story-route-start is-brand" cx="106" cy="438" r="14" />
      <circle className="story-route-start is-cyan" cx="626" cy="138" r="14" />

      <g className="story-goal" transform={`translate(360 310) scale(${lerp(0.9, 1.08, amount)})`}>
        <circle className="story-goal-halo" r="98" />
        <circle className="story-goal-disc" r="72" style={{ stroke: `url(#story-brand-${uid})` }} />
        <path className="story-goal-spark" d="M0-36 10-10 36 0 10 10 0 36-10 10-36 0-10-10Z" />
      </g>
    </g>
  );
}
