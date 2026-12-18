import {textPrefix} from './assets.ts';
import { useState } from 'react';
import { Field, useSourceTask, useText, type SavePapers } from './source-controls';
import { importPaper, parsePublic, type LocalPaper } from './source-library';
import { previewPublic, subjects, validTerms, type Provider, type PublicInput } from './source-requests';
import { requestSource } from './source-transport';

export function SourceImport({ save }: { save: SavePapers }) {
  const t = useText();
  const [entry, setEntry] = useState<LocalPaper>({ id: '', title: '', version: '', authors: '', published: '', text: '' });
  const [file, setFile] = useState<File>();
  const task = useSourceTask();
  const field = (name: keyof LocalPaper, label: string, placeholder?: string) =>
    <Field label={label} value={entry[name]} edit={v => setEntry({ ...entry, [name]: v })} placeholder={placeholder}
      rows={name === 'text' ? 6 : undefined} max={name === 'text' ? 500000 : 500}/>;
  return <div className="rr-stack">
    <p className="rr-muted">{t('用相同标识关联不同版本。每次按内容保存，保留旧版和引用。原件留在此浏览器，不随研究资产交付。',
      'Reuse an identifier to group versions. Changed contents keep their own records. Originals stay in this browser, outside research exports.')}</p>
    <div className="rs-grid">
      {field('id', t('文献标识 *', 'Identifier *'), 'DOI / arXiv / ID')}
      {field('version', t('原文版本 *', 'Source version *'), t('如 v2、修订日期或版次', 'e.g. v2, revision date or edition'))}
      {field('title', t('题名 *', 'Title *'))}
      {field('authors', t('作者', 'Authors'))}
      {field('published', t('发表日期或年份', 'Publication date or year'))}
      <label>{t('本机文件，可选', 'Optional local file')}
        <input type="file" className="rr-field" accept=".txt,.tex,.md,.pdf" onChange={e => setFile(e.target.files?.[0])}/>
      </label>
    </div>
    {field('text', t('粘贴原文或补充摘录', 'Paste source text or add excerpts'))}
    <small>{t('UTF-8 TXT、MD、TeX 正文上限 5 MiB。PDF 上限 50 MiB，仅存文件，可搜索题录和手录摘文。',
      'UTF-8 TXT, MD and TeX up to 5 MiB. PDFs up to 50 MiB are stored intact. Only metadata and manual excerpts are searchable for PDFs.')}</small>
    {task.error && <p role="alert">{t('请检查标识、版本、文件类型、大小与编码。', 'Check the identifier, version, file type, size and encoding.')}</p>}
    <div className="rr-row"><button type="button" className="rr-button is-primary"
      disabled={task.busy || !entry.id.trim() || !entry.title.trim() || !entry.version.trim()}
      onClick={() => task.run(() => importPaper(entry, file), p => void save([p]))}>{t('存入个人文献库', 'Save to personal library')}</button></div>
  </div>;
}

export function PublicSources({ save, title }: { save: SavePapers; title: string }) {
  const t = useText();
  const [input, setInput] = useState<PublicInput>({ mode: 'search', provider: 'Crossref', terms: '' });
  const [preview, setPreview] = useState<ReturnType<typeof previewPublic>>();
  const request = useSourceTask();
  function change(value: PublicInput) {
    preview?.cancel();
    request.stop();
    setPreview(undefined);
    setInput(value);
  }
  function confirm() {
    if (!preview) return;
    setPreview(undefined);
    request.run(async signal => parsePublic(await preview.confirm(input, signal, requestSource)), result => {
      void save(result.papers, result.receipt);
    });
  }
  const isSearch = input.mode === 'search';
  const labels = { mathematics: t('数学', 'Mathematics'), algebra: t('代数', 'Algebra'), geometry: t('几何', 'Geometry') };
  return <div className="rr-stack">
    <div className="rr-row">
      <button type="button" className="rr-button" aria-pressed={isSearch}
        onClick={() => change({ mode: 'search', provider: 'Crossref', terms: '' })}>{t('按词查询', 'Search by terms')}</button>
      <button type="button" className="rr-button" aria-pressed={!isSearch}
        onClick={() => change({ mode: 'index', subject: 'mathematics' })}>{t('更新公开索引', 'Update public index')}</button>
    </div>
    {input.mode === 'search' ? <>
      <div className="rs-grid">
        <label>{t('接收服务', 'Recipient')}
          <select className="rr-field" value={input.provider}
            onChange={e => change({ ...input, provider: e.target.value as Provider })}>
            <option value="Crossref">Crossref · {t('题录', 'Bibliography')}</option>
            <option value="DataCite">DataCite · {t('元数据', 'Metadata')}</option>
          </select>
        </label>
        <Field label={t('将发送的完整检索词', 'Exact terms to send')} value={input.terms} max={300}
          edit={terms => change({ ...input, terms })}/>
      </div>
      {title && <div className="rr-row"><button type="button" className="rr-button"
        onClick={() => change({ ...input, terms: textPrefix(title.replace(/\s+/g,' ').trim(),300) })}>
        {t('用目标题名拟词', 'Draft from target title')}</button></div>}
      <p className="rr-muted">{t('请删去私人内容。确认后仅发出所示查询，最多取 20 条，不附送研究材料。',
        'Remove any private wording. Confirmation sends the displayed query only, up to 20 records. No research materials are attached.')}</p>
      {input.terms.trim() && !validTerms(input.terms) && <p role="alert">{t('请去掉制表符或控制字符。', 'Remove tabs or control characters.')}</p>}
    </> : <>
      <label>{t('Crossref 公开主题', 'Public Crossref topic')}
        <select className="rr-field" value={input.subject}
          onChange={e => change({ mode: 'index', subject: e.target.value as typeof subjects[number] })}>
          {subjects.map(s => <option key={s} value={s}>{labels[s]} · {s}</option>)}
        </select>
      </label>
      <p className="rr-muted">{t('按固定公开词取最近更新的至多 50 条题录，累积到本机。仅覆盖该批检索结果，不读取个人检索词。',
        'Accumulates up to 50 recently updated records for a fixed public term. Partial coverage. No personal terms are used.')}</p>
    </>}
    {preview && <div className="rs-panel">
      <strong>{t('即将发送至', 'Recipient')} {preview.provider}</strong>
      <code dir="ltr">GET {preview.url}</code>
      <p>{t('返回的题录和查询记录将留在本机。修改后需重新确认。', 'Results and search receipts stay on this device. Changes require fresh confirmation.')}</p>
    </div>}
    <div className="rr-row">
      {preview ? <button type="button" className="rr-button is-primary" onClick={confirm}>
        {t('确认并发送一次', 'Confirm and send once')}</button> :
        <button type="button" className="rr-button" disabled={request.busy || (input.mode === 'search' && !validTerms(input.terms))}
          onClick={() => setPreview(previewPublic(input))}>{request.busy ? t('查询中…', 'Retrieving…') : t('预览完整请求', 'Preview full request')}</button>}
      {(preview || request.busy) && <button type="button" className="rr-button" onClick={() => change(input)}>
        {request.busy ? t('停止接收', 'Stop receiving') : t('取消发送', 'Cancel before sending')}</button>}
    </div>
    {request.error && <p className="rr-alert" role="alert">{t('未取得可核对的结果。请检查连接、访问限制或返回格式。本机文献库仍可用。',
      'No usable response. Check connectivity, access restrictions or response format. Local search remains available.')}</p>}
  </div>;
}
