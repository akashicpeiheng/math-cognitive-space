import { useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { WRITING_TYPES, WRITING_SECTIONS, writingType, DEPTH_LABELS } from '../../../shared/writing-template.mjs';
import { Chapters, type Edit } from './Chapters';
import { roles } from './writing-guidance';
import type { NotePlan } from './writing';
import { FORMAL_TEMPLATE_SCALES } from '../../../shared/formal-template.mjs';
import { initialDraft, scales, type Draft, type Entry, type Field } from './catalog';
import { useWords } from './TaskPicker';
import { Icon } from './Icon';

type Update = Edit;

function TextField({ field, value, update, children }: { field: Field; value: string; update: Update; children?: React.ReactNode }) {
  const t = useWords();
  const { pick } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const { key } = field;
  const label = pick(field.label);

  function edit(text: string, append = false) {
    update(current => {
      const old = current.values[key];
      const next = append && old && text ? old + (old.endsWith('\n') ? '' : '\n') + text : text;
      return { ...current, values: { ...current.values, [key]: next } };
    });
  }

  async function read(file: File) {
    setError('');
    if (!/\.(md|txt)$/i.test(file.name)) {
      setError(t('请选择 .md 或 .txt 文件。', 'Choose an .md or .txt file.'));
      return;
    }
    setReading(true);
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (text && fileInput.current) edit(text.replace(/\r\n?/g, '\n'), true);
      if (!text) setError(t('文件为空，未追加内容。', 'Empty file. Nothing added.'));
    } catch {
      setError(t('读取失败，请检查文件是否为 UTF-8 文本。', 'Could not read the file. Check its UTF-8 encoding.'));
    } finally { setReading(false); }
  }

  const props = {
    id: 'pw-field-' + key, placeholder: pick(field.hint), value,
    autoComplete: 'off', spellCheck: false,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setError('');
      edit(event.target.value);
    },
  };
  return <div className="pw-field">
    <div className="pw-field-label">
      <label htmlFor={props.id}>{label}</label>
      {children}
      {field.multiline && <>
        <input ref={fileInput} type="file" hidden accept=".md,.txt" aria-label={t('导入到', 'Import into ') + label}
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void read(file);
          }} />
        <button disabled={reading} className="pw-quiet pw-import" title={t('在末尾追加本地 Markdown 或 TXT 文件', 'Append a local Markdown or TXT file')}
          onClick={() => fileInput.current?.click()}>
          <Icon name="upload" />{reading ? t('读取中', 'Reading') : t('导入文件', 'Import file')}
        </button>
      </>}
    </div>
    {field.multiline || key === 'question'
      ? <textarea {...props} rows={key === 'goals' || key === 'question' ? 2 : 5} />
      : <input {...props} />}
    {error && <span className="pw-error" role="alert">{error}</span>}
  </div>;
}

export function Configuration({ entry, draft, saved, update, jump, plan }: {
  entry: Entry; draft: Draft; saved: boolean; update: Update; jump: (section: string) => void; plan?: NotePlan;
}) {
  const t = useWords();
  const { locale, pick } = useI18n();
  const [reset, setReset] = useState(0);
  const [ask, setAsk] = useState(!!draft.values.question);
  const focusQuestion = useRef(false);
  useLayoutEffect(() => {
    // Focus in the commit that mounts the field. A later animation frame
    // can steal focus after the writer has moved on to their materials.
    if (ask && focusQuestion.current) document.getElementById('pw-field-question')?.focus();
    focusQuestion.current = false;
  }, [ask]);
  const compactQuestion = entry.noteType && entry.fields?.some(f => f.key === 'audience');
  const type = writingType(draft.typeId);
  const typed = entry.pickers?.includes('type');
  const patch = (fields: Partial<Draft>) => update(current => ({ ...current, ...fields }));

  function clear() {
    const hasInput = Object.values(draft.values).some(Boolean)
      || Object.values(draft.guidance ?? {}).some(byChapter => Object.values(byChapter).some(g => Boolean(g.note.trim())));
    if (hasInput && !window.confirm(t('清空当前任务的输入并重置选项？', 'Clear this task and reset its options?'))) return;
    update(() => initialDraft);
    setAsk(false);
    setReset(r => r + 1);
  }

  return <section className="pw-config" aria-label={t('配置与材料', 'Settings and materials')}>
    <div className="pw-fields" key={reset}>
      {!typed && <p className="pw-description">{pick(entry.description)}</p>}
      {entry.chinese && locale === 'en' && <span className="pw-flag">Chinese original</span>}
      {typed && <div className="pw-options">
        <label>{t('节点类型', 'Node type')}
          <select aria-label={t('节点类型', 'Node type')} value={draft.typeId} onChange={event => patch({ typeId: event.target.value })}>
            {WRITING_TYPES.map(item => <option key={item.id} value={item.id}>{pick(item.title)}</option>)}
          </select>
        </label>
        <div className="pw-field" role="group" aria-label={t('篇幅', 'Depth')}>
          <span className="pw-label">{t('篇幅', 'Depth')}</span>
          <div className="pw-depth">
            {(['core', 'deep'] as const).map(depth => <button key={depth} aria-pressed={draft.depth === depth}
              title={pick(DEPTH_LABELS[depth])} onClick={() => patch({ depth })}>
              {depth === 'core' ? t('最小核心', 'Core') : t('深度长文', 'In depth')}
            </button>)}
          </div>
        </div>
      </div>}
      {plan && <div className="pw-invention" data-active={draft.invention ? 'true' : undefined}>
        <div className="pw-invention-head">
          <div className="pw-invention-copy">
            <div className="pw-invention-title">
              <Icon name="spark" />
              <strong>{t('发明模式', 'Invention mode')}</strong>
              <span className="pw-invention-tag">
                {draft.invention ? t('已开启', 'On') : t('可选增强', 'Optional')}
              </span>
            </div>
            <p>{t(
              '站在假想初创者角度，用无冗余的已有研究资产整合跨时代、跨学科动机，说明为何不得不构造该对象。',
              'Write from a hypothetical founder’s viewpoint: use non-redundant research assets and cross-era, cross-field motives to show why constructing this object is required.',
            )}</p>
          </div>
          <button type="button" className="pw-invention-switch" role="switch"
            aria-checked={draft.invention}
            aria-label={t('开启发明模式', 'Toggle invention mode')}
            onClick={() => patch({ invention: !draft.invention })}>
            <span className="pw-switch-track" aria-hidden="true"><span className="pw-switch-thumb" /></span>
          </button>
        </div>
        {draft.invention && <div className="pw-invention-pillars">
          <span>{t('假想初创者视角', 'Founder viewpoint')}</span>
          <span>{t('无冗余研究资产', 'Non-redundant assets')}</span>
          <span>{t('跨时代跨学科动机', 'Cross-era & cross-field')}</span>
          <span>{t('历史作参考、标明重构', 'History as reference')}</span>
        </div>}
      </div>}
      {entry.pickers?.includes('section') && <label>{t('选择章节', 'Choose a section')}
        <select aria-label={t('选择章节', 'Choose a section')} value={draft.section} onChange={event => patch({ section: event.target.value })}>
          {WRITING_SECTIONS.map(item => <option key={item.id} value={item.id}>{pick(item.title)}</option>)}
        </select>
      </label>}
      {entry.pickers?.includes('scale') && <label>{t('选择尺度', 'Choose a scale')}
        <select aria-label={t('选择尺度', 'Choose a scale')} value={draft.scale} onChange={event => patch({ scale: event.target.value as Draft['scale'] })}>
          {FORMAL_TEMPLATE_SCALES.map(item => <option key={item} value={item}>{pick(scales[item])}</option>)}
        </select>
      </label>}
      {entry.fields?.map(field => {
        if (compactQuestion && field.key === 'question' && !ask) return null;
        return <TextField key={field.key} field={field} value={draft.values[field.key] ?? ''} update={update}>
          {compactQuestion && field.key === 'title' && !ask &&
            <button className="pw-quiet pw-import" onClick={() => {
              focusQuestion.current = true;
              setAsk(true);
            }}>{t('＋ 写下疑问', '+ Add a question')}</button>}
        </TextField>;
      })}
      {typed && <div className="pw-notes">
        <details>
          <summary><Icon name="book" />{t('写作要求与自检', 'Focus and checks')}<Icon name="down" /></summary>
          {plan && <p>{pick(roles[plan.typeId].aim)}</p>}<p>{pick(type.checks)}</p>
        </details>
      </div>}
      {plan && <Chapters plan={plan} update={update} jump={jump} />}
    </div>
    {(entry.fields || entry.pickers) && <div className="pw-session">
      {saved ? <span title={t('按任务暂存在当前标签页，材料不会上传。', 'Saved per task in this tab. Materials stay on this device.')}>
        <Icon name="lock" />{t('仅在本标签页暂存', 'Saved in this tab')}</span>
        : <span role="alert" className="pw-error">{t('无法暂存，刷新可能丢失输入', 'Not saved. Reloading may lose your input.')}</span>}
      <button className="pw-quiet" onClick={clear}><Icon name="reset" />{t('清空输入', 'Reset')}</button>
    </div>}
  </section>;
}
