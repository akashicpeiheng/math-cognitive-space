import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { assetKey, type ResearchAsset, type ResearchSnapshot } from './assets';
import { SourceImport, PublicSources } from './source-acquire';
import { SourceAssistant } from './source-assistant';
import { Field, useText, type SavePapers, type SourceContext } from './source-controls';
import { searchRecord, type Review } from './source-evidence';
import { describeScope, mergeLibrary, searchLibrary, type Library, type Receipt } from './source-library';
import { SourceReview } from './source-review';
import { isTextAsset } from './source-search';
import { readLibrary, savePapers } from './source-storage';
import './source-styles.css';

interface Props { snapshot: ResearchSnapshot; onAdd: (assets: ResearchAsset[]) => void }

export function ResearchSources(props: Props) {
  return <Sources key={props.snapshot.projectId} {...props}/>;
}

function Sources({ snapshot, onAdd }: Props) {
  const { locale } = useI18n();
  const t = useText();
  const [tab, setTab] = useState<'library' | 'import' | 'public' | 'assistant'>('library');
  const [library, setLibrary] = useState<Library>({ papers: [], receipts: [] });
  const [storage, setStorage] = useState<'loading' | 'local' | 'temporary'>('loading');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const [limit, setLimit] = useState(30);
  const [batch, setBatch] = useState<Receipt>();
  const [choice, setChoice] = useState(snapshot.questionId);
  // Keep unfinished comparisons only while the dialog is open. They are
  // deliberately outside IndexedDB, asset snapshots and the retrieval index.
  const [drafts] = useState(() => new Map<string, Review>());
  const targets = snapshot.assets.filter(a => isTextAsset(a) && a.kind !== 'literature');
  const active = targets.find(a => assetKey(a) === choice) ?? targets.find(a => assetKey(a) === snapshot.questionId) ?? targets[0];
  const target = active ? assetKey(active) : '';
  const context: SourceContext = { snapshot, target, english: locale === 'en', add(asset) {
    onAdd([asset]);
    setNotice(t('已加入研究', 'Attached to study') + ' · ' + asset.title + ' · ' + asset.evidence);
  } };

  useEffect(() => {
    let mounted = true;
    readLibrary().then(value => {
      if (mounted) { setLibrary(value); setStorage('local'); }
    }).catch(() => { if (mounted) setStorage('temporary'); });
    return () => { mounted = false; };
  }, []);

  function filter(value: string, receipt?: Receipt) {
    setQuery(value);
    setBatch(receipt);
    setSelected('');
    setLimit(30);
    setNotice('');
  }
  const save: SavePapers = async (papers, receipt) => {
    if (storage === 'local') {
      try { await savePapers(papers, receipt); }
      catch { setStorage('temporary'); }
    }
    setLibrary(previous => mergeLibrary(previous, papers, receipt));
    filter('', receipt);
    setSelected(papers[0]?.key ?? '');
    setNotice(receipt ? t('本批可用题录', 'Usable records in batch') + ' · ' + papers.length
      : t('已加入个人文献库', 'Added to personal library'));
    setTab('library');
  };
  const hits = useMemo(() => {
    const all = searchLibrary(library, query);
    return batch ? all.filter(h => batch.keys.includes(h.paper.key)) : all;
  }, [library, query, batch]);
  const current = hits.find(h => h.paper.key === selected) ?? hits[0];
  const scopes = useMemo(() => describeScope(library), [library]);
  const tabs = { library: t('文献库与核对', 'Library & review'), import: t('导入文献', 'Import'),
    public: t('公开题录', 'Public metadata'), assistant: t('跨研究检索与本机 AI', 'Study search & local AI') };

  return <section className="rr-sources rr-stack">
    <div className="rr-row rs-tabs" role="group" aria-label={t('资料工具', 'Source tools')}>
      {(Object.keys(tabs) as (keyof typeof tabs)[]).map(id => <button className="rr-button" type="button"
        key={id} aria-pressed={id === tab} onClick={() => { setTab(id); setNotice(''); }}>{tabs[id]}</button>)}
    </div>
    {targets.length > 0 && <label>{t('研究目标与版本', 'Research target and version')}
      <select className="rr-field" value={target} onChange={e => { setChoice(e.target.value); setNotice(''); }}>
        {targets.map(a => <option key={assetKey(a)} value={assetKey(a)}>{a.title} · {assetKey(a)}</option>)}
      </select>
    </label>}
    {active && <details><summary>{t('查看目标原文', 'Read target statement')} · {active.evidence}</summary>
      <div className="rs-text">{active.body}</div></details>}
    {storage === 'temporary' && <p className="rr-alert" role="alert">{t('浏览器文献存储不可用。此次新增内容仅在当前窗口有效，关闭前请保留原件。',
      'Browser library storage unavailable. New records are temporary. Keep originals before closing.')}</p>}
    <div role="status" className="rr-muted">{notice}</div>
    {tab === 'assistant' ? <SourceAssistant key={target} context={context}/> :
      storage === 'loading' ? <p>{t('正在读取本机文献…', 'Loading local records…')}</p> :
      tab === 'import' ? <SourceImport save={save}/> :
      tab === 'public' ? <PublicSources key={target} save={save} title={active?.title ?? ''}/> :
      <>
        <div className="rs-actions">
          <Field label={t('在本机查题名、标识、作者或原文', 'Search local titles, IDs, authors or text')}
            value={query} edit={v => filter(v)} placeholder={t('分词匹配，留空显示全部', 'Word matches, blank for all')}/>
          {active && <button className="rr-button" type="button" onClick={() => filter(active.title)}>{t('用目标题名', 'Use target title')}</button>}
          {(query || batch) && <button className="rr-button" type="button" onClick={() => filter('')}>{t('显示全部', 'Show all')}</button>}
        </div>
        <div className="rs-counts">
          {scopes.map(s => <span key={s.origin}>{s.origin === 'local' ? t('个人库', 'Personal') : s.origin} · {s.records}
            <small>{s.at || t('尚无记录', 'No records yet')}</small></span>)}
        </div>
        {library.papers.length > 0 && !batch && <details>
          <summary>{t('本机检索范围与各版记录', 'Local search scope and record versions')} ({library.papers.length})</summary>
          <div className="rs-scroll">{library.papers.map(p => <button type="button" key={p.key} className="rs-item"
            onClick={() => { filter(''); setSelected(p.key); }}>
            {p.title} · {p.version || t('原文版本待查','Edition unknown')} · {p.origin}
            <small>{p.id} · {p.at} · {p.key}</small>
          </button>)}</div>
        </details>}
        {!!library.receipts.length && <details>
          <summary>{t('公开题录覆盖范围和请求记录', 'Metadata coverage and requests')} ({library.receipts.length})</summary>
          <div className="rs-scroll">{library.receipts.map((r,i) => <button type="button" key={i} className="rs-item"
            onClick={() => filter('', r)}>{r.provider} · {r.at} · {t('可用 / 返回 / 总量', 'Usable / returned / total')}
            {' '}{r.keys.length} / {r.received} / {r.available ?? '—'}<small dir="ltr">{r.url}</small></button>)}</div>
        </details>}
        {batch && <p className="rr-muted">{t('仅看本批', 'Batch only')} · {batch.at} · {batch.url}
          {' · '}{batch.keys.length} / {batch.received} / {batch.available ?? '—'}</p>}
        <div className="rr-row">
          <strong role="status">{t('匹配版本', 'Matching records')} · {hits.length}</strong>
          {query.trim() && !batch && <button type="button" className="rr-button"
            onClick={() => context.add(searchRecord(context, library, query))}>{t('记录本次检索范围和结果', 'Attach local search scope and results')}</button>}
        </div>
        {!current ? <div className="rs-panel">
          <p>{t('所查范围内没有匹配。不能据此判断问题是否开放或成果是否首创。',
            'No match in this scope. This cannot establish open status or priority.')}</p>
          <button type="button" className="rr-button" onClick={() => setTab('import')}>{t('导入第一手材料', 'Import original material')}</button>
        </div> :
          <div className="rs-split">
            <div className="rs-scroll">
              {hits.slice(0,limit).map(h => <button className="rs-item" type="button" key={h.paper.key}
                aria-pressed={current.paper.key === h.paper.key} onClick={() => setSelected(h.paper.key)}>
                <strong>{h.paper.title}</strong>
                <small>{h.paper.origin === 'local' ? t('个人库', 'Personal') : h.paper.origin} · {h.paper.version || h.paper.published || '—'} · {h.paper.key.slice(0,8)}</small>
                {h.text && <span>L{h.line} · {h.text}</span>}
              </button>)}
              {hits.length > limit && <button className="rr-button" type="button" onClick={() => setLimit(limit + 30)}>{t('更多', 'More')}</button>}
            </div>
            <SourceReview key={current.paper.key + ':' + target} context={context} hit={current} drafts={drafts}
              versions={library.papers.filter(p => p.id === current.paper.id)} choose={key => { filter(''); setSelected(key); }}/>
          </div>}
      </>}
  </section>;
}
