import { useState } from 'react';
import type { ResearchAsset } from './assets';
import { listResearchSnapshots } from './repository';
import { retrieve } from './source-search';
import { localEndpoint, localPorts, suggest } from './source-requests';
import { requestSource } from './source-transport';
import { Field, useSourceTask, useText, type SourceContext } from './source-controls';

export function SourceAssistant({ context }: { context: SourceContext }) {
  const { snapshot, target, english, add } = context;
  const t = useText();
  const [terms, setTerms] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [model, setModel] = useState('');
  const [port, setPort] = useState<string>(localPorts[0]);
  const [selection, setSelection] = useState<ReturnType<typeof retrieve>>();
  const [candidate, setCandidate] = useState<ResearchAsset>();
  const lookup = useSourceTask(), inference = useSourceTask();

  function reset() {
    inference.stop();
    setCandidate(undefined);
  }
  function search() {
    reset();
    setSelection(undefined);
    lookup.run(async () => retrieve(await listResearchSnapshots(), snapshot.projectId, target, terms), setSelection);
  }
  function toggle(on: boolean) {
    setEnabled(on);
    if (on) search();
    else { lookup.stop(); reset(); }
  }

  return <div className="rr-stack">
    <p className="rr-muted">{t('只检索各研究已提交的文字资产。自由草稿、文件和文献库原件均排除。按文字匹配和直接引用选取至多 8 段，条件仍须核对。',
      'Searches committed text across studies. Drafts, files and original papers are excluded. Up to eight excerpts by text and direct references. Check assumptions separately.')}</p>
    <div className="rs-actions">
      <Field label={t('本机检索词，可留空用当前问题', 'Local terms, or leave blank for the selected question')}
        value={terms} edit={v => { lookup.stop(); reset(); setTerms(v); setSelection(undefined); }}/>
      <button type="button" className="rr-button" disabled={lookup.busy || (!target && !terms.trim())} onClick={search}>
        {t('检索已提交材料', 'Search submissions')}</button>
    </div>
    <label className="rs-check"><input type="checkbox" checked={enabled} onChange={e => toggle(e.target.checked)}/>
      {t('启用本机 AI 并自动检索', 'Enable local AI and retrieve context')}</label>
    {lookup.busy && <span role="status">{t('正在检索…', 'Searching…')}</span>}
    {lookup.error && <span role="alert">{t('无法读取已提交材料。', 'Could not load submissions.')}</span>}
    {selection && <div className="rs-panel">
      <strong role="status">{t('研究数', 'Studies')} {selection.projects} · {t('已查资产', 'Scanned')} {selection.scanned}
        {' · '}{t('相关及目标', 'Related and target')} {selection.matched} · {t('入选', 'Selected')} {selection.passages.length}</strong>
      {selection.passages.map((p, i) => <details key={i}>
        <summary>{i + 1}. {p.title} · {p.evidence} <small>{p.projectId} / {p.revision} · {p.key}</small></summary>
        <small>{p.kind} · L{p.line} · UTF-16 [{p.start}, {p.end})</small>
        <div className="rs-text">{p.text}</div>
      </details>)}
      {!selection.hasTarget && <p>{t('找不到已提交的目标版本，暂不发给模型。', 'No committed target version. Model input disabled.')}</p>}
    </div>}
    {enabled && <>
      <div className="rs-grid">
        <label>{t('本机接收端', 'Local endpoint')}
          <select className="rr-field" value={port} onChange={e => { reset(); setPort(e.target.value); }}>
            {localPorts.map(p => <option key={p} value={p}>{localEndpoint(p)}</option>)}
          </select>
        </label>
        <Field label={t('本机已加载的模型 ID', 'Loaded local model ID')} value={model} max={180} edit={v => { reset(); setModel(v); }}/>
      </div>
      <p className="rr-muted">{t('仅连接你信任且不会转发的本机模型。发送上列选段及版本，不发送检索框内容。退出此栏即关闭。',
        'Use a trusted, offline model without forwarding. Only the listed excerpts and versions go to it, never the search field. Leaving this pane turns AI off.')}</p>
      <div className="rr-row">
        <button className="rr-button is-primary" type="button"
          disabled={!selection?.hasTarget || !model || /\s/.test(model) || inference.busy}
          onClick={() => {
            setCandidate(undefined);
            if (selection) inference.run(signal => suggest(selection, { enabled, port, model, english }, signal, requestSource), setCandidate);
          }}>{inference.busy ? t('本机推理中…', 'Generating…') : t('用这些选段生成建议', 'Suggest from these excerpts')}</button>
        {inference.busy && <button type="button" className="rr-button" onClick={reset}>{t('停止', 'Stop')}</button>}
      </div>
      {inference.error && <p role="alert" className="rr-alert">{t('本机模型无响应或返回无效。请核对模型、端口和跨域许可。没有改用远程服务，数学任务不受影响。',
        'Local model failed. Check model, port and CORS. No remote fallback. Math tasks are unaffected.')}</p>}
      {candidate && <div className="rs-panel">
        <strong>{candidate.title} · NOT-CLAIMED</strong>
        <small>{candidate.source}</small>
        <div className="rs-text">{candidate.body}</div>
        <button type="button" className="rr-button" onClick={() => { add(candidate); setCandidate(undefined); }}>
          {t('将候选和输入选段加入研究', 'Attach candidate and input excerpts')}</button>
      </div>}
    </>}
  </div>;
}
