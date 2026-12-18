import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { assetKey, type ResearchSnapshot } from './assets';
import { currentFingerprint, integrationGaps, prepareResearchCopy, previewResearchChanges,
  type ChangeStatus, type ExchangePreview, type Pairings } from './exchange';
import { ExportResearch } from './exchange-export';
import { ExchangeSources, FolderSelection, type Source } from './exchange-sources';
import { Gaps, message, ReviewRow, statusLabel, toggle, useExchangeText } from './exchange-view';
import './exchange-panel.css';

interface Props {
  snapshot: ResearchSnapshot;
  previous?: ResearchSnapshot['assets'];
  onIntegrate: (next: ResearchSnapshot) => void;
}
interface Review {
  source: Source;
  preview: ExchangePreview;
  pairings: Pairings;
}

function ImportResearch({ snapshot, previous, onIntegrate }: Props) {
  const t = useExchangeText();
  const [review, setReview] = useState<Review>();
  const [chosen, setChosen] = useState(new Set<string>());
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [filter, setFilter] = useState<ChangeStatus | 'selected' | ''>('');
  const request = useRef(0), latest = useRef(snapshot);
  useLayoutEffect(() => { latest.current = snapshot; }, [snapshot]);
  useLayoutEffect(() => () => { request.current++; }, []);
  const preview = review?.preview;
  const gaps = useMemo(() => preview && chosen.size ? integrationGaps(snapshot, preview, chosen) : new Map(), [snapshot, preview, chosen]);
  const origin = preview?.incoming.origin;
  const items = preview?.items ?? [];
  const references = [...new Map([...snapshot.assets, ...items.flatMap(item =>
    !item.unpaired && item.asset && item.asset.kind === 'question' ? [item.asset] : [])]
    .map(a => [assetKey(a), a])).values()];
  const statuses = [...new Set(items.map(item => item.status))];
  const shown = filter === 'selected' ? items.filter(item => chosen.has(item.key))
    : filter ? items.filter(item => item.status === filter)
    : [...items].sort((a, b) => Number(a.status === 'same') - Number(b.status === 'same'));

  function cancel() {
    request.current++;
    setReview(undefined);
    setChosen(new Set());
    setFilter('');
    setError('');
    setBusy(false);
  }

  async function run(action: (id: number) => Promise<void>) {
    const id = ++request.current;
    setBusy(true);
    setError('');
    try { await action(id); }
    catch (e) { if (id === request.current) setError(message(e, t)); }
    finally { if (id === request.current) setBusy(false); }
  }

  async function open(source: Source) {
    cancel();
    await run(async id => {
      const batch = await source.load();
      const next = await previewResearchChanges(latest.current, batch, {}, previous);
      if (id === request.current) setReview({ source, preview: next, pairings: {} });
    });
  }

  async function pair(key: string, pairing: Pairings[string]) {
    if (!review) return;
    const pairings = { ...review.pairings, [key]: pairing };
    await run(async id => {
      const next = await previewResearchChanges(latest.current, review.preview.incoming, pairings, previous);
      if (id !== request.current) return;
      setChosen(new Set(next.items.filter(item => item.selectable && chosen.has(item.key)).map(item => item.key)));
      setFilter('');
      setReview({ ...review, preview: next, pairings });
    });
  }

  async function integrate(selected?: Source) {
    if (!review || !chosen.size) return;
    const source=selected??review.source;
    if(review.source.once&&(!selected?.once||source.label!==review.source.label)){
      setError(t('请重选预览时的目录。','Select the same folder as in the preview.'));
      return;
    }
    await run(async id => {
      const fresh = await source.load();
      const current = latest.current;
      if (fresh.fingerprint !== review.preview.incoming.fingerprint || await currentFingerprint(current) !== review.preview.currentHash) {
        const next = await previewResearchChanges(current, fresh, {}, previous);
        if (id !== request.current) return;
        setChosen(new Set());
        setFilter('');
        setReview({ source, preview: next, pairings: {} });
        setError(t('研究或外部文件已变化。已刷新预览，请重新选择。', 'The study or files changed. Preview refreshed. Select again.'));
        return;
      }
      const copy = await prepareResearchCopy(current, review.preview, chosen, fresh);
      if (id !== request.current) return;
      if (latest.current !== current) {
        await open(source);
        setError(t('研究已变化，请重新选择。', 'Study changed. Review again.'));
        return;
      }
      await onIntegrate(copy);
      if (id === request.current) cancel();
    });
  }

  return <div className="rr-stack" aria-busy={busy}>
    <fieldset className="rr-stack rx-fields" disabled={busy}>
      <ExchangeSources snapshot={snapshot} open={open} clearDirectory={() => { if (review?.source.directory) cancel(); }} />
      {review && preview && <>
        <div className="rx-head">
          <strong>{review.source.label}</strong>
          {origin && <div>{origin.title} · {origin.projectId} · {origin.revision}{origin.questionId && ' · ' + origin.questionId}</div>}
          <p className="rr-muted">{t('只把选中项另存到私有分支。原记录保留，缺失文件不会删除。外部证据均待复核。',
            'Only selected items enter a new private branch. Originals stay intact, including missing files. All external evidence needs review.')}</p>
        </div>
        {!!preview.incoming.warnings.length && <details open className="rx-warning">
          <summary>{t('变更、缺失或未列入资产的文件', 'Changed, missing or unlisted files')} · {preview.incoming.warnings.length}</summary>
          <ul>{preview.incoming.warnings.map(path => <li key={path}>{path}</li>)}</ul>
        </details>}
        <div className="rr-row rx-select">
          <select value={filter} className="rr-field" aria-label={t('变更类型', 'Change type')} onChange={e => setFilter(e.target.value as typeof filter)}>
            <option value="">{t('全部变更', 'All entries')} · {items.length}</option>
            <option value="selected">{t('只看已选', 'Selected only')} · {chosen.size}</option>
            {statuses.map(status => <option key={status} value={status}>{statusLabel(status, t)} · {items.filter(i => i.status === status).length}</option>)}
          </select>
          <button type="button" className="rr-button" disabled={!shown.some(item => item.selectable)}
            onClick={() => setChosen(new Set([...chosen, ...shown.filter(i => i.selectable).map(i => i.key)]))}>
            {t('选中本组可整合项', 'Select eligible items in view')}
          </button>
          <button type="button" className="rr-button" disabled={!chosen.size} onClick={() => { setChosen(new Set()); setFilter(''); }}>{t('清空选择', 'Clear selection')}</button>
        </div>
        <div className="rx-list" role="group" aria-label={t('变更预览', 'Changes preview')}>
          {shown.map(item => <ReviewRow key={item.key} item={item} selected={chosen.has(item.key)} targets={snapshot.assets} references={references}
            pairing={review.pairings[item.key]} onPair={value => pair(item.key, value)}
            onToggle={() => setChosen(toggle(chosen, item.key))} />)}
        </div>
        <Gaps gaps={gaps} />
        <div className="rr-row rx-actions">
          <span role="status">{t('已选 ' + chosen.size + ' 项', chosen.size + ' selected')}</span>
          <button type="button" className="rr-button" onClick={cancel}>{t('取消预览', 'Cancel preview')}</button>
          {review.source.once?<FolderSelection open={integrate} confirm disabled={!chosen.size}/>:
            <button type="button" className="rr-button is-primary" disabled={!chosen.size} onClick={()=>integrate()}>
              {t('整合到新分支', 'Integrate into new branch')}
            </button>}
        </div>
      </>}
    </fieldset>
    {busy && <div role="status">{t('正在核对文件与版本…', 'Checking files and revisions…')}</div>}
    {error && <div role="alert" className="rr-alert">{error}</div>}
  </div>;
}

export function ExchangePanel({ snapshot, previous, onIntegrate }: Props) {
  const t = useExchangeText(), empty = !snapshot.assets.length;
  const [tab, setTab] = useState<'export' | 'import'>(empty ? 'import' : 'export');
  const exporting = !empty && tab === 'export';
  const scope = JSON.stringify([snapshot.projectId, snapshot.questionId]);
  return <section className="rx-panel rr-stack" aria-label={t('研究包与目录', 'Research packages and folders')}>
    <div className="rr-row rx-tabs">
      {!empty && <div role="group" aria-label={t('研究材料操作', 'Research material actions')}>
        <button type="button" aria-pressed={exporting} onClick={() => setTab('export')}>{t('导出研究包', 'Export')}</button>
        <button type="button" aria-pressed={!exporting} onClick={() => setTab('import')}>{t('带回与整合', 'Import & merge')}</button>
      </div>}
      <span className="rr-muted">{t('仅在本机处理，不上传、不调用 AI', 'Local only. No uploads or AI calls.')}</span>
    </div>
    {!empty && <div hidden={!exporting}><ExportResearch key={scope + snapshot.revision} snapshot={snapshot} previous={previous} /></div>}
    {!exporting && <ImportResearch key={scope} snapshot={snapshot} previous={previous} onIntegrate={onIntegrate} />}
  </section>;
}
