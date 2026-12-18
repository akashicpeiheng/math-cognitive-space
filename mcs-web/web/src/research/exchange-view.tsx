import {textPrefix} from './assets.ts';
import { useState } from 'react';
import { useI18n } from '../i18n';
import { assetKey, assetKinds, type AssetKind, type ResearchAsset } from './assets';
import { decode } from './exchange-archive';
import { fromBase64 } from './exchange-model';
import { ExchangeError, type ChangeStatus, type ExchangeItem, type Pairings } from './exchange';

export function useExchangeText() {
  const { locale } = useI18n();
  return (zh: string, en: string) => locale === 'en' ? en : zh;
}

type Text = ReturnType<typeof useExchangeText>;
const names: Record<AssetKind, string> = {
  question: '问题', object: '对象', definition: '定义', assumption: '假设', claim: '命题', proof: '证明',
  counterexample: '反例', experiment: '实验', attempt: '尝试', theory: '理论', literature: '文献', note: '手稿', file: '附件',
};
const changes: Record<ChangeStatus, [string, string]> = {
  added: ['新增', 'New'], modified: ['修改', 'Modified'], renamed: ['改名', 'Renamed'], missing: ['缺失', 'Missing'],
  conflict: ['冲突', 'Conflict'], same: ['相同', 'Identical'], older: ['旧版', 'Older'], newer: ['新版', 'Newer'], version: ['异版', 'Variant'],
};
export const statusLabel = (status: ChangeStatus, t: Text) => t(...changes[status]);
export const kindLabel = (kind: AssetKind, t: Text) => t(names[kind], kind);
export const message = (error: unknown, t: Text) => error instanceof ExchangeError ? t(error.zh, error.message) :
  t('读取或保存失败，请检查文件、浏览器权限和本机空间后重新选择。', 'Could not read or save. Check files, permissions and browser storage, then select again.');

export function toggle(keys: Set<string>, key: string) {
  const next = new Set(keys);
  if (next.has(key)) next.delete(key); else next.add(key);
  return next;
}

export function Gaps({ gaps }: { gaps: Map<string, string[]> }) {
  const t = useExchangeText();
  return gaps.size ? <details className="rx-warning" open>
    <summary>{t(gaps.size + ' 项尚不能独立复核', 'Independent verification blocked for ' + gaps.size + ' assets')}</summary>
    <ul>{[...gaps].map(([key, missing]) => <li key={key}>{key} · {t('缺少 ', 'Missing ')}{missing.join(', ')}</li>)}</ul>
  </details> : null;
}

export function AssetText({ asset, heading }: { asset: ResearchAsset; heading?: string }) {
  const t = useExchangeText();
  const [full, setFull] = useState(false);
  let sample = '';
  if (asset.file && /\.(csv|tsv|json|jsonl|txt|md)$/i.test(asset.file.name)) {
    // Show raw text, never evaluate spreadsheet cells, markup or source files.
    try {
      const bytes = fromBase64(asset.file.base64);
      sample = full || bytes.length <= 12000 ? decode(bytes) : new TextDecoder().decode(bytes.subarray(0, 12000)) + '…';
    } catch { sample = t('附件无法按 UTF-8 预览。', 'No UTF-8 preview available.'); }
  }
  const text = [asset.body, sample, asset.data === undefined ? '' : JSON.stringify(asset.data, null, 2)].filter(Boolean).join('\n\n');
  return <div className="rx-text">
    {heading && <strong>{heading} · {asset.title}</strong>}
    <div>{assetKey(asset)} · {kindLabel(asset.kind, t)} · {asset.evidence}</div>
    {asset.source && <div>{t('来源 ', 'Source ')}{asset.source}</div>}
    {!!asset.refs.length && <div>{t('引用 ', 'References ')}{asset.refs.join(' · ')}</div>}
    {asset.file && <div>{t('附件 ', 'Attachment ')}{asset.file.name} · {asset.file.mime} · {Math.ceil(asset.file.base64.length * .75 / 1024)} KiB</div>}
    {text && <pre tabIndex={0}>{full || text.length <= 12000 ? text : textPrefix(text,12000) + '…'}</pre>}
    {(text.length > 12000 || sample && asset.file && asset.file.base64.length > 16000) && <button type="button" className="rr-button" onClick={() => setFull(!full)}>
      {full ? t('收起', 'Collapse') : t('显示全文', 'Show full text')}
    </button>}
  </div>;
}

function PairDraft({ item, targets, references, value, change }: {
  item: ExchangeItem; targets: ResearchAsset[]; references: ResearchAsset[]; value: Pairings[string]; change: (pair: Pairings[string]) => void;
}) {
  const t = useExchangeText();
  return <div className="rx-pair">
    <label>{t('作为', 'Treat as')}
      <select className="rr-field" value={value.kind || item.asset!.kind} onChange={e => change({ ...value, kind: e.target.value as AssetKind })}>
        {assetKinds.map(kind => <option value={kind} key={kind}>{kindLabel(kind, t)}</option>)}
      </select>
    </label>
    <label>{t('引用问题或依据', 'Reference question or premise')}
      <select className="rr-field" value={value.reference || ''} onChange={e => change({ ...value, reference: e.target.value })}>
        <option value="">{t('暂不关联', 'No reference')}</option>
        {references.map(a => <option key={assetKey(a)} value={assetKey(a)}>{a.title} · {assetKey(a)}</option>)}
      </select>
    </label>
    <label>{t('与本机版本配对', 'Pair with local revision')}
      <select className="rr-field" value={value.revises || ''} onChange={e => change({ ...value, revises: e.target.value })}>
        <option value="">{t('作为独立资产', 'Keep separate')}</option>
        {targets.map(a => <option key={assetKey(a)} value={assetKey(a)}>{a.title} · {assetKey(a)}</option>)}
      </select>
    </label>
  </div>;
}

function difference(local: ResearchAsset, external: ResearchAsset, t: Text) {
  const fields: string[] = [];
  if (local.body !== external.body) {
    let line = 1;
    for (let i = 0; i < local.body.length && local.body[i] === external.body[i]; ++i) {
      if (local.body[i] === '\n') ++line;
    }
    fields.push(t('正文自第 ' + line + ' 行起不同', 'Text differs from line ' + line));
  }
  if (local.kind !== external.kind || local.title !== external.title) fields.push(t('类型或标题', 'Kind or title'));
  if (JSON.stringify(local.refs) !== JSON.stringify(external.refs)) fields.push(t('版本引用', 'Version references'));
  if (JSON.stringify(local.data) !== JSON.stringify(external.data)) fields.push(t('复算数据', 'Replay data'));
  if (local.file?.base64 !== external.file?.base64 || local.file?.name !== external.file?.name) fields.push(t('附件', 'Attachment'));
  if (local.evidence !== external.evidence || local.source !== external.source) fields.push(t('证据或来源', 'Evidence or source'));
  return fields.join(' · ');
}

export function ReviewRow({ item, selected, onToggle, targets, references, pairing, onPair }: {
  item: ExchangeItem; selected: boolean; onToggle: () => void;
  targets: ResearchAsset[]; references: ResearchAsset[]; pairing?: Pairings[string]; onPair: (pair: Pairings[string]) => void;
}) {
  const t = useExchangeText();
  const [expanded, setExpanded] = useState(false);
  const external = item.asset, local = item.local;
  const moved = item.originalPath && item.path !== item.originalPath;
  return <div className="rx-entry" data-status={item.status}>
    <div className="rx-line">
      <label>
        <input type="checkbox" disabled={!item.selectable} checked={selected} onChange={onToggle} />
        <span className="rx-status">{statusLabel(item.status, t)}</span>
        <span>{external?.title || local?.title || item.key}</span>
      </label>
      <button type="button" className="rx-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? t('收起', 'Close') : item.unpaired ? t('查看与配对', 'Inspect & pair') : t('比较', 'Compare')}
      </button>
    </div>
    <div className="rx-meta">
      {moved && item.originalPath + ' → '}{item.path}
      {external && ' · ' + kindLabel(external.kind, t) + ' · ' + external.evidence}
      {item.unpaired && !pairing?.revises && !pairing?.reference && t(' · 待配对', ' · Unpaired')}
      {!!item.affected.length && t(' · 影响 ' + item.affected.length + ' 项', ' · Affects ' + item.affected.length)}
    </div>
    {item.historical && <div className="rx-meta">{t('已保存在历史版本中，不重复导入。','Already archived. No re-import needed.')}</div>}
    {item.detachedData && <div className="rr-alert">{t('正文或复算数据已修改。本次只接收文字，旧输入已停用。请用 changes.json 一并交回新正文与 data。','Text or data changed. Only text will be imported. To restore replay, pair the new text with data in changes.json.')}</div>}
    {expanded && <div className="rx-inspect">
      {item.unpaired && <PairDraft item={item} targets={targets} references={references} value={pairing || {}} change={onPair} />}
      {item.base && <div>{t('导出基线 ', 'Baseline ')}{item.base.key} · SHA-256 {item.base.sha256}</div>}
      {item.sha256 && <div>{t('传入摘要 ', 'Incoming digest ')}{item.sha256}</div>}
      {item.base && !item.baseline && item.sha256 !== item.base.sha256 &&
        <div>{t('本机未找到基线原文，起始版本按摘要定位。', 'Baseline text not found locally. Only the original digest is available.')}</div>}
      {external && local && item.selectable && <strong>{difference(local, external, t)}</strong>}
      {item.baseline && item.baseline !== local && <AssetText heading={t('起始版本', 'Baseline')} asset={item.baseline} />}
      <div className="rx-compare">
        {local && <AssetText heading={t('本机保留', 'Local, kept')} asset={local} />}
        {external && <AssetText heading={t('传入，待复核', 'Incoming, unreviewed')} asset={external} />}
      </div>
      {item.selectable && <div>{t('将另存为 ', 'Will be saved as ')}{item.nextKey} · NOT-CLAIMED</div>}
      {!!item.affected.length && <div>{t('沿引用受影响 ', 'Affected references ')}{item.affected.join(' · ')}</div>}
    </div>}
  </div>;
}
