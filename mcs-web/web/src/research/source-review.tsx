import { useRef, useState } from 'react';
import type { Paper, PaperHit } from './source-library';
import { canCite, citation, comparison, initialReview, needsRemainder, relatedCitations, reported, type Review } from './source-evidence';
import { Field, useText, type SourceContext } from './source-controls';
import { assetKey } from './assets';

function download(p: Paper) {
  if (!p.pdf) return;
  const url = URL.createObjectURL(p.pdf);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'paper-' + p.pdfHash.slice(0,12) + '.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Props = {
  context: SourceContext;
  drafts: Map<string, Review>;
  hit: PaperHit;
  versions: Paper[];
  choose: (key: string) => void;
};

export function SourceReview({ context, hit, versions, choose, drafts }: Props) {
  const { paper: p, start, end } = hit;
  const t = useText();
  const draftKey = p.key + ':' + context.target;
  const [r, setReview] = useState(() => drafts.get(draftKey) ?? initialReview(p));
  function set(next: Review) {
    drafts.set(draftKey, { ...next, readOriginal: false });
    setReview(next);
  }
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<[number,number]>();
  const text = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLDetailsElement>(null);
  const citations = relatedCitations(context.snapshot, p);
  const local = p.origin === 'local';
  const words = (key: keyof Review, label: string, placeholder?: string, rows?: number) =>
    <Field label={label} value={String(r[key])} placeholder={placeholder} max={rows ? 4000 : 500}
      rows={rows} disabled={key === 'version' && !!p.version} type={key === 'checked' ? 'date' : 'text'}
      edit={v => set({ ...r, [key]: v, readOriginal: false })}/>;
  function fillPassage(a: number, b: number) {
    const line = p.text.slice(0,a).split('\n').length;
    const quote = p.text.slice(a,b);
    set({ ...r, quote, locator: 'L' + line + ' · UTF-16 [' + a + ',' + b + ')', readOriginal: false });
    if (form.current) form.current.open = true;
  }
  function showText() {
    setOpen(true);
    requestAnimationFrame(() => {
      const area = text.current;
      if (area) {
        area.focus();
        area.setSelectionRange(start, end);
        setRange([start, end]);
        area.scrollTop = Math.max(0, area.scrollHeight * (start / p.text.length) - 30);
      }
    });
  }
  return <article className="rr-stack rs-paper">
    <header>
      <h3>{p.title}</h3>
      {p.authors && <span>{p.authors}</span>}
      <small>{p.id} · {p.version || t('原文版本待查', 'Version unknown')} · {p.origin} · {p.key.slice(0,12)}</small>
      <small>{t('发表', 'Published')} {p.published || '—'} · {t('题录更新', 'Metadata updated')} {p.updated || '—'}
        {' · '}{t('本机获取', 'Retrieved')} {p.at}</small>
    </header>
    {versions.length > 1 && <details className="rs-panel">
      <summary>{t('同标识有其他版本或题录，需重核条件和结论', 'Other records for this ID. Recheck conditions and conclusions.')} ({versions.length})</summary>
      <p>{t('题录变化不代表论文改版。未提交的核对内容仅保留到关闭窗口。', 'Metadata may change without a new edition. Unsubmitted reviews last only while this dialog stays open.')}</p>
      {versions.map(v => <button type="button" key={v.key} className="rs-item" aria-pressed={p.key === v.key} onClick={() => choose(v.key)}>
        {v.title} · {v.version || '—'} · {v.origin}
        <small>{v.published || '—'} · {v.updated || v.at} · {v.key.slice(0,12)}</small>
      </button>)}
    </details>}
    {citations.map(c => <details key={assetKey(c)}>
      <summary>{t('已有记录', 'Earlier record')} · {c.evidence} · {c.refs.join(', ') || '—'}
        {(c.data as { record: { key?: string } }).record.key !== p.key &&
          <small>{t('引用指向另一份记录，请重核条件和结论。', 'Different cited record. Recheck conditions and conclusions.')}</small>}
      </summary>
      <div className="rs-text">{c.body}</div>
    </details>)}
    {local && hit.at >= 0 && <div className="rs-panel">
      <small>{t('命中原文', 'Text match')} · L{hit.line} · UTF-16 [{start}, {end})</small>
      <div className="rs-text">{hit.text}</div>
      {context.target && <button type="button" className="rr-button" onClick={() => fillPassage(start,end)}>
        {t('将命中段填入核对表', 'Use this passage in the review')}</button>}
    </div>}
    <div className="rr-row">
      <button type="button" className="rr-button" onClick={() => context.add(citation(context,p))}>
        {t('仅加入题录线索', 'Attach metadata lead')}</button>
      {p.pdf && <button type="button" className="rr-button" onClick={() => download(p)}>{t('取出本机 PDF', 'Download local PDF')}</button>}
      {local && p.text && <button type="button" className="rr-button" onClick={() => open ? setOpen(false) : showText()}>
        {open ? t('收起原文', 'Hide text') : t('展开原文并选段', 'Select passage in source')}</button>}
    </div>
    {local && open && <>
      <textarea ref={text} className="rr-field" aria-label={t('本机原文', 'Local text')} readOnly rows={8} value={p.text}
        onSelect={({ currentTarget: el }) => setRange([el.selectionStart, el.selectionEnd])}/>
      {context.target && <button type="button" className="rr-button" disabled={!range || range[1] <= range[0] || range[1]-range[0] > 4000}
        onClick={() => range && fillPassage(...range)}>{t('将选段和位置填入下方核对表，最多 4000 字', 'Fill the review with selection and location, up to 4,000 characters')}</button>}
    </>}
    {!local && <div className="rs-text">{p.text || t('没有摘要。', 'No abstract.')}</div>}
    {!context.target ? <p>{t('请先选择要核对的研究目标。', 'Select a research target before comparing.')}</p> :
      <details className="rs-review" ref={form}>
        <summary>{t('对照原文并回接证据', 'Check the source and attach evidence')}</summary>
        <div className="rr-stack">
          <p className="rr-muted">{t('题名和摘要仅供定位。请对照完整原文。历史开放问题不自动延续至今，特例不关闭原问题。',
            'Titles and abstracts are leads. Check the original. Historical open status is dated. A special case leaves the full question unresolved.')}</p>
          <div className="rs-grid">
            {words('version', t('原文版本 *', 'Source version *'))}
            {words('checked', t('核对日期 *', 'Checked on *'))}
          </div>
          {words('locator', t('原文位置 *', 'Locator *'), t('章、定理号、印刷页 / PDF 页', 'Section, theorem number, printed / PDF page'))}
          {words('quote', t('原文关键选段 *', 'Key source passage *'), '', 3)}
          <div className="rs-grid">
            <label>{t('该版原文所述', 'This edition reports')}
              <select className="rr-field" value={r.statement} onChange={e => set({ ...r, readOriginal: false, statement: e.target.value as Review['statement'] })}>
                {Object.entries(reported).map(([id, pair]) => <option key={id} value={id}>{t(pair[0],pair[1])}</option>)}
              </select>
            </label>
            <label>{t('与目标命题的关系', 'Compared to target')}
              <select className="rr-field" value={r.relation} onChange={e => set({ ...r, readOriginal: false, relation: e.target.value as Review['relation'] })}>
                {Object.entries(comparison).map(([id, pair]) => <option key={id} value={id}>{t(pair[0],pair[1])}</option>)}
              </select>
            </label>
            {words('background', t('背景对照 *', 'Background *'))}
            {words('conditions', t('条件对照 *', 'Hypotheses *'))}
            {words('quantifiers', t('量词对照 *', 'Quantifiers *'))}
            {words('conclusion', t('结论对照 *', 'Conclusion *'))}
          </div>
          {words('remaining', t('目标尚未覆盖的部分', 'Uncovered part of target') + (needsRemainder(r) ? ' *' : ''))}
          <details>
            <summary>{t('另记个人进展与 MCS 收录情况', 'Record personal progress and MCS holdings separately')}</summary>
            {words('personal', t('个人进展或卡住的步骤', 'Personal progress or stuck step'))}
            {words('catalog', t('库内收录或缺口', 'MCS holdings or gap'))}
            {words('catalogVersion', t('核查范围与版本', 'Library scope and version') + (r.catalog.trim() ? ' *' : ''))}
          </details>
          <label className="rs-check"><input type="checkbox" checked={r.readOriginal}
            onChange={e => set({ ...r, readOriginal: e.target.checked })}/>
            {t('我已对照该版原文核实上述内容。作为人工引用保留，未机验。', 'I checked this edition and scope. Keep as a human citation, not machine verification.')}</label>
          <button type="button" className="rr-button is-primary" disabled={!canCite(r)}
            onClick={() => { context.add(citation(context, p, r)); set({ ...r, readOriginal: false }); }}>
            {t('将核对记录和选段加入研究', 'Attach citation and excerpt')} · REF</button>
        </div>
      </details>}
  </article>;
}
