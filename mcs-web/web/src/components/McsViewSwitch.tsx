import { useLayoutEffect, useRef, type MutableRefObject } from 'react';
import { useLocation, useNavigate, useNavigationType, useOutletContext } from 'react-router-dom';
import { useI18n } from '../i18n';
import type { McsViewState } from '../../../shared/mcs-view.mjs';
import type { BuildViewState } from '../pages/NetworkPage';

export interface AtlasPanelState {
  selected: string | null;
  crossing: string | null;
  query: string;
  frameworkOpen: boolean;
  frameworkTab: 'classification' | 'formal';
  frameworkQuery: string;
  onlyCollected: boolean;
}

type ViewState = {
  explore?: import("../explore/model").Snapshot;
  mcsAtlas?: unknown;
  atlasPanel?: AtlasPanelState;
  mcsReturn?: McsViewState;
  filtersOpen?: boolean;
  mcsBuild?: BuildViewState;
};
export type CaptureView = MutableRefObject<null | (() => ViewState)>;
type Destination = { search: string; hash: string; state?: ViewState };
const reloadKey = 'mcs:workspace-reload/1';

function updateEntry(state: Record<string, unknown>) {
  try {
    const current = window.history.state;
    window.history.replaceState({ ...current, usr: { ...current?.usr, ...state } }, '');
  } catch { /* Switching still works if the browser limits history storage. */ }
}

// Chrome may already have selected the history state for a reload by the
// time pagehide runs. Hand off the final changes before BrowserRouter starts.
export function restoreReloadedMcsView() {
  try {
    const raw = sessionStorage.getItem(reloadKey);
    if (!raw) return;
    sessionStorage.removeItem(reloadKey);
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (navigation?.type !== 'reload') return;
    const saved = JSON.parse(raw);
    if (saved.href === window.location.href && saved.key === window.history.state?.key) updateEntry(saved.state);
  } catch { /* History and the existing workspace drafts are still available. */ }
}

export function useCaptureMcsView(read: () => ViewState) {
  const capture = useOutletContext<CaptureView>();
  useLayoutEffect(() => {
    capture.current = read;
    return () => { capture.current = null; };
  }, [capture, read]);
}

export function McsViewSwitch({ build, capture }: { build: boolean; capture: CaptureView }) {
  const { pick, hrefFor } = useI18n();
  const location = useLocation(), navigate = useNavigate(), action = useNavigationType();
  const previous = useRef<{ build: boolean; other?: Destination } | null>(null);
  // Each history entry remembers only its opposite view. A same-mode URL edit
  // (adding nodes, changing an index filter) carries that destination forward.
  const other: Destination | undefined = location.state?.mcsOtherView ?? window.history.state?.usr?.mcsOtherView
    ?? (action !== 'POP' && previous.current?.build === build ? previous.current.other : undefined);
  useLayoutEffect(() => {
    previous.current = { build, other };
    if (other && !window.history.state?.usr?.mcsOtherView) updateEntry({ mcsOtherView: other });
    const save = () => {
      const state = capture.current?.();
      if (!state) return;
      try {
        sessionStorage.setItem(reloadKey, JSON.stringify({ href: window.location.href, key: window.history.state?.key, state }));
      } catch { /* Browsing also works without tab storage. */ }
      updateEntry(state);
    };
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, [location.key, build, other, capture]);

  useLayoutEffect(()=>{
    const transfer=(e:Event)=>switchView((e as CustomEvent).detail)
    window.addEventListener('mcs-transfer',transfer)
    return ()=>window.removeEventListener('mcs-transfer',transfer)
  })
  function switchView(transfer?:{ids?:string[],focus?:string}) {
    const state = capture.current?.();
    const leaving: Destination = { search: location.search, hash: location.hash, state };
    if (state) updateEntry(state);
    navigate({ pathname: hrefFor(build ? '/mcs' : '/network'), search: transfer?.focus ? "" : other?.search, hash: transfer?.focus ? "" : other?.hash },
      { state: { ...other?.state, ...(transfer?.focus?{mcsReturn:undefined,focusNode:transfer.focus}:{}), transferIds:transfer?.ids, mcsOtherView: leaving } });
  }

  return <div className="mcs-view-switch" role="group" aria-label={pick({ zh: 'MCS 视图', en: 'MCS view' })}>
    <button type="button" aria-pressed={!build} onClick={!build ? undefined : ()=>switchView()}>{pick({ zh: '聚焦', en: 'Focus' })}</button>
    <button type="button" aria-pressed={build} onClick={build ? undefined : ()=>switchView()}>{pick({ zh: '构建', en: 'Build' })}</button>
  </div>;
}
