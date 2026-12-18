import { memo, useLayoutEffect, useRef, useState } from 'react';
import type { HomeNarrativeScene } from '../home-narrative';

type Motif = 'object' | 'network' | 'note' | 'entry' | 'overlap' | 'preset'
  | 'prerequisite' | 'scatter' | 'branch' | 'gather' | 'highlight' | 'source'
  | 'motivation' | 'proof' | 'condition' | 'detail' | 'search';

const sceneMotifs: Record<HomeNarrativeScene, readonly [Motif, Motif, Motif, Motif]> = {
  theme: ['object', 'network', 'note', 'entry'],
  pain: ['overlap', 'preset', 'prerequisite', 'scatter'],
  path: ['preset', 'prerequisite', 'entry', 'branch'],
  methods: ['scatter', 'gather', 'highlight', 'source'],
  human: ['motivation', 'proof', 'condition', 'detail'],
  infrastructure: ['network', 'gather', 'branch', 'search'],
};

type Point = readonly [number, number];

// These diagrams join separately labelled components, besides the edges within a drawing.
const annotationLinks: Partial<Record<HomeNarrativeScene, readonly (readonly [number, number])[]>> = {
  methods: [[0, 1], [1, 2], [3, 2]],
  infrastructure: [[0, 2], [1, 2]],
};

function Nodes({ points, links, progress }: {
  points: readonly Point[];
  links: readonly (readonly [number, number])[];
  progress: number;
}) {
  return (
    <>
      {links.map(([from, to]) => (
        <line key={`${from}-${to}`} data-story-connector="" data-from={from} data-to={to}
          x1={points[from][0]} y1={points[from][1]} x2={points[to][0]} y2={points[to][1]}
          pathLength={1} strokeDasharray={1} strokeDashoffset={0.35 * (1 - progress)} />
      ))}
      {points.map(([x, y], index) => (
        <circle key={index} data-story-node={index} cx={x} cy={y} r={index === 0 ? 4 : 3} />
      ))}
    </>
  );
}

function MotifDrawing({ motif, progress }: { motif: Motif; progress: number }) {
  switch (motif) {
    case 'object':
      return <><circle cx="27" cy="20" r="14" fill="none" /><circle cx="27" cy="20" r="6" /></>;
    case 'network':
      return <Nodes points={[[25, 20], [9, 10], [13, 32], [43, 8], [46, 31]]}
        links={[[0, 1], [0, 2], [0, 3], [0, 4], [3, 4]]} progress={progress} />;
    case 'entry':
      return <Nodes points={[[9, 28], [26, 23], [43, 11]]} links={[[0, 1], [1, 2]]} progress={progress} />;
    case 'preset':
      return <Nodes points={[[7, 20], [20, 20], [34, 20], [47, 20]]}
        links={[[0, 1], [1, 2], [2, 3]]} progress={progress} />;
    case 'branch':
      return <Nodes points={[[11, 20], [27, 10], [27, 30], [44, 20]]}
        links={[[0, 1], [0, 2], [1, 3], [2, 3]]} progress={progress} />;
    case 'gather':
      return <Nodes points={[[45, 20], [9, 8], [9, 20], [9, 32]]}
        links={[[1, 0], [2, 0], [3, 0]]} progress={progress} />;
    case 'scatter':
      return <Nodes points={[[11, 13], [17, 31], [27, 20], [43, 9], [46, 29]]} links={[]} progress={progress} />;
    case 'overlap': {
      const spread = 1 - progress;
      return (
        <>
          {[2, 1, 0].map((page) => (
            <g key={page} data-story-page={page} transform={`translate(${page * (3 + 4 * spread)} ${-page * (2 + 2 * spread)})`}>
              <rect x="7" y="13" width="32" height="21" rx="4" />
              <path d="M13 20h19m-19 7h14" />
            </g>
          ))}
        </>
      );
    }
    case 'prerequisite':
      return <><rect x="4" y="8" width="21" height="10" rx="5" /><rect x="29" y="23" width="21" height="10" rx="5" /><path d="m19 24 5 5m1-10 5 5" /></>;
    case 'note':
      return <><path d="M13 6h18l8 8v20H13Zm18 0v8h8M19 20h13m-13 7h13" /><path d="m38 27 9-9 4 4-9 9-5 1Z" /></>;
    case 'highlight':
      return <><rect x="5" y="10" width="44" height="20" rx="10" /><path d="M13 20h28" strokeWidth="3" /></>;
    case 'source':
      return <><rect x="12" y="6" width="30" height="28" rx="4" /><path d="M19 14h16m-16 7h16m-16 7h10" /><path d="M34 6v13l4-3 4 3V6" /></>;
    case 'motivation':
      return <><rect x="6" y="8" width="42" height="24" rx="9" /><path d="M18 24c0-9 11-13 17-7m-5-1 5 1-1 5" /></>;
    case 'proof':
      return <><rect x="7" y="7" width="40" height="26" rx="5" /><path d="M14 15h25m-22 7h21m-18 5h14" /></>;
    case 'condition':
      return <><rect x="7" y="7" width="40" height="26" rx="5" /><path d="m16 20 5 5 8-10m5 3 5 5m0-5-5 5" /></>;
    case 'detail':
      return <><rect x="7" y="8" width="40" height="24" rx="5" /><path d="M14 14h26m-21 6h21m-16 6h16" /></>;
    case 'search':
      return <><circle cx="23" cy="17" r="10" /><path d="m30 24 11 10" /><path d="M19 17h8m-4-4v8" /></>;
  }
}

export const HomeStoryAnnotations = memo(function HomeStoryAnnotations({ scene, labels, side, local, compact }: {
  scene: HomeNarrativeScene;
  labels: readonly string[];
  side: 'left' | 'right';
  local: number;
  compact: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [anchors, setAnchors] = useState<Point[]>([]);
  const links = !compact ? annotationLinks[scene] : undefined;

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || !links) return;
    const drawings = Array.from(panel.querySelectorAll<SVGSVGElement>('[data-story-anchor]'));
    const measure = () => {
      const bounds = panel.getBoundingClientRect();
      setAnchors(drawings.map(drawing => {
        const box = drawing.getBoundingClientRect();
        const rowTransform = getComputedStyle(drawing.parentElement!).transform;
        const x = rowTransform === 'none' ? 0 : new DOMMatrixReadOnly(rowTransform).m41;
        return [box.left + box.width / 2 - bounds.left - x, box.top + box.height / 2 - bounds.top];
      }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    drawings.forEach(drawing => observer.observe(drawing.parentElement!));
    return () => observer.disconnect();
  }, [links, labels]);

  const rows = sceneMotifs[scene].map((motif, index) => {
    const phase = Math.max(0, Math.min(1, (local - index * 0.08) / 0.72));
    const progress = phase * phase * (3 - 2 * phase);
    return { motif, label: labels[index], progress, offset: (1 - progress) * (side === 'left' ? -8 : 8) };
  });

  return (
    <div ref={panelRef} className="home-story-annotations" data-side={side} aria-hidden="true">
      {links && anchors.length === rows.length && (
        <svg className="home-story-annotation-links" focusable="false">
          {links.map(([from, to]) => {
            const x1 = anchors[from][0] + rows[from].offset;
            const y1 = anchors[from][1];
            const x2 = anchors[to][0] + rows[to].offset;
            const y2 = anchors[to][1];
            const rail = Math.min(x1, x2) - 30;
            return <path key={`${from}-${to}`} data-story-annotation-link="" data-from={from} data-to={to}
              d={`M${x1} ${y1}H${rail}V${y2}H${x2}`} />;
          })}
        </svg>
      )}
      <ul className="home-story-annotation-list">
        {rows.map(({ motif, label, progress, offset }) => (
          <li key={motif} className="home-story-annotation" data-motif={motif}
            style={compact ? undefined : { transform: `translateX(${offset}px)`, opacity: 0.78 + 0.22 * progress }}>
            <svg className="home-story-annotation-figure" viewBox="0 0 54 40" data-story-anchor="" focusable="false">
              <MotifDrawing motif={motif} progress={progress} />
            </svg>
            <span className="home-story-annotation-label">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
});
