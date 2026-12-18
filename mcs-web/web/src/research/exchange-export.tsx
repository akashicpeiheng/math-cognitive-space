import {textPrefix} from './assets.ts';
import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { assetKey, type ResearchAsset, type ResearchSnapshot } from './assets';
import { createResearchPackage, dependencyGaps, scopeKeys, selectResearchScope } from './exchange';
import { reachable } from './exchange-model';
import { AssetText, Gaps, kindLabel, message, toggle, useExchangeText } from './exchange-view';
import { ResearchPrompts } from './ResearchPrompts';

function defaultKeys(snapshot: ResearchSnapshot, question: string) {
  const keys = scopeKeys(snapshot, question);
  for (const a of snapshot.assets) if (a.file || a.kind === 'file') keys.delete(assetKey(a));
  return keys;
}

function ExportItem({ asset, selected, citation, required, onSelect, onCite }: {
  asset: ResearchAsset; selected: boolean; citation: boolean; required: boolean; onSelect: () => void; onCite: () => void;
}) {
  const t = useExchangeText();
  const [expanded, setExpanded] = useState(false);
  return <div className="rx-entry">
    <div className="rx-line">
      <label><input type="checkbox" checked={selected} onChange={onSelect} />
        <span>{asset.title}</span>
      </label>
      {asset.file && asset.source && <label className="rx-cite">
        <input type="checkbox" checked={citation} onChange={onCite} />{t('仅出处', 'Citation only')}
      </label>}
      <button type="button" className="rx-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? t('收起', 'Close') : t('原文', 'Inspect')}
      </button>
    </div>
    <div className="rx-meta">{assetKey(asset)} · {kindLabel(asset.kind, t)} · {asset.evidence}
      {asset.file && ' · ' + asset.file.name}
      {required && t(' · 复核依赖', ' · Prerequisite')}
      {!required && asset.kind !== 'question' && t(' · 可选材料', ' · Optional')}
    </div>
    {expanded && <div className="rx-inspect"><AssetText asset={asset} /></div>}
  </div>;
}

function DownloadPackage({ snapshot }: { snapshot: ResearchSnapshot }) {
  const { locale } = useI18n(), t = useExchangeText();
  const [files, setFiles] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const gaps = useMemo(() => dependencyGaps(snapshot.assets), [snapshot]);
  const attachments = snapshot.assets.filter(a => a.file).length;
  async function download() {
    setBusy(true);
    setError('');
    try {
      const file = await createResearchPackage(snapshot, { promptFiles: files, locale });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'MCS-' + textPrefix(snapshot.title.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-'),80) + '.zip';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (e) { setError(message(e, t)); }
    finally { setBusy(false); }
  }
  return <>
    <Gaps gaps={gaps} />
    <details className="rx-prompts">
      <summary>{t('附带研究提示词（可选）', 'Include research prompts (optional)')} · {Object.keys(files).length}</summary>
      <ResearchPrompts snapshot={snapshot} onFilesChange={setFiles} />
    </details>
    <div className="rr-row rx-actions">
      <span role="status">{t(snapshot.assets.length + ' 项资产 · ' + attachments + ' 个附件 · ' + Object.keys(files).length + ' 份提示词',
        snapshot.assets.length + ' assets · ' + attachments + ' attachments · ' + Object.keys(files).length + ' prompts')}</span>
      <button className="rr-button is-primary" type="button" disabled={busy || !snapshot.assets.length} onClick={download}>
        {busy ? t('正在打包…', 'Packing…') : t('下载研究包 ZIP', 'Download research ZIP')}
      </button>
    </div>
    {error && <div className="rr-alert" role="alert">{error}</div>}
  </>;
}

export function ExportResearch({ snapshot, previous }: { snapshot: ResearchSnapshot; previous?: ResearchAsset[] }) {
  const t = useExchangeText();
  const [question, setQuestion] = useState(snapshot.questionId);
  const [chosen, setChosen] = useState(() => defaultKeys(snapshot, snapshot.questionId));
  const [citations, setCitations] = useState(new Set<string>());
  const [showOthers, setShowOthers] = useState(false);
  const active = useMemo(() => scopeKeys(snapshot, question), [snapshot, question]);
  const available = snapshot.assets.filter(a => showOthers || active.has(assetKey(a)) || chosen.has(assetKey(a)) || citations.has(assetKey(a)));
  const older = useMemo(() => {
    const live = new Set(snapshot.assets.map(assetKey));
    return previous?.filter(a=>!live.has(assetKey(a))) ?? [];
  },[snapshot,previous]);
  const required = reachable(available, available.filter(a => chosen.has(assetKey(a))).flatMap(a => a.refs));
  const selection = useMemo(() => {
    try {
      const scoped = selectResearchScope({ ...snapshot, assets: [...snapshot.assets, ...older] }, chosen, question);
      for (const a of snapshot.assets) if (citations.has(assetKey(a))) {
        scoped.assets.push({ id: a.id, version: a.version + '.citation', title: a.title,
          kind: 'literature', evidence: 'NOT-CLAIMED', body: a.source!, source: a.source, refs: [assetKey(a)] });
      }
      return { scoped };
    } catch (error) { return { error }; }
  }, [snapshot, older, chosen, citations, question]);

  function focus(id: string) {
    setQuestion(id);
    setShowOthers(false);
    setChosen(defaultKeys(snapshot, id));
    setCitations(new Set());
  }

  return <div className="rr-stack">
    <div className="rr-row rx-select">
      <label>{t('导出范围', 'Scope')}
        <select className="rr-field" value={question} onChange={e => focus(e.target.value)}>
          <option value="">{t('全部问题', 'All questions')}</option>
          {snapshot.assets.filter(a => a.kind === 'question').map(a => <option key={assetKey(a)} value={assetKey(a)}>
            {a.title} · {assetKey(a)}
          </option>)}
        </select>
      </label>
      <button type="button" className="rr-button" onClick={() => focus(question)}>{t('选中正文', 'Select text')}</button>
      <button type="button" className="rr-button" onClick={() => { setChosen(new Set()); setCitations(new Set()); }}>{t('清空', 'Clear')}</button>
    </div>
    <p className="rr-muted">{t('按问题汇集相关工作和所引版本。附件需逐项勾选，导出前请核对原文、出处和数据。',
      'Includes work on this question and its prerequisites. Opt into attachments individually. Check text, sources and data before sharing.')}</p>
    {question && snapshot.assets.some(a => !active.has(assetKey(a))) && <button type="button" className="rx-more" aria-expanded={showOthers}
      onClick={() => setShowOthers(!showOthers)}>
      {showOthers ? t('收起未选的其他材料', 'Hide other unselected material') : t('另选本研究中的其他材料', 'Include other material from this study')}
    </button>}
    <div className="rx-list" role="group" aria-label={t('可选资产', 'Available assets')}>
      {[...new Map(available.map(a => [assetKey(a), a])).values()].map(a => {
        const key = assetKey(a);
        return <ExportItem key={key} asset={a} selected={chosen.has(key)} citation={citations.has(key)} required={required.has(key)}
          onSelect={() => { setChosen(toggle(chosen, key)); if (citations.has(key)) setCitations(toggle(citations, key)); }}
          onCite={() => { setCitations(toggle(citations, key)); if (chosen.has(key)) setChosen(toggle(chosen, key)); }} />;
      })}
    </div>
    {older.length>0&&<details className="rr-small-details">
      <summary>{t('追加历史证据与记录','Include prior evidence and logs')} · {older.filter(a=>chosen.has(assetKey(a))).length} / {older.length}</summary>
      <p className="rr-muted">{t('旧版按当时的证据状态保留。请同时附上后续修订、异议与复核记录。','These versions show their original status. Include any later revisions, objections and reviews.')}</p>
      <div className="rx-list">{[...older].reverse().map(a=>{
        const key=assetKey(a);
        return <ExportItem key={key} asset={a} selected={chosen.has(key)} citation={false} required={required.has(key)}
          onSelect={()=>setChosen(toggle(chosen,key))} onCite={()=>{}}/>;
      })}</div>
    </details>}
    {selection.scoped ? <DownloadPackage snapshot={selection.scoped} /> : <div role="alert" className="rr-alert">{message(selection.error, t)}</div>}
  </div>;
}
