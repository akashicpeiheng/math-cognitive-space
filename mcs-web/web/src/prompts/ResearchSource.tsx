import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { assetKey, type ResearchSnapshot } from '../research/assets';
import { readResearchPackage, scopeKeys } from '../research/exchange';
import { listResearchSnapshots } from '../research/repository';
import { researchPromptModes, type ResearchPromptMode } from '../research/research-prompts-modes';
import { ResearchPrompts } from '../research/ResearchPrompts';
import { Icon } from './Icon';
import { useWords } from './TaskPicker';
import './research.css';

export function ResearchSource({ initialMode, chooseTask }: { initialMode: ResearchPromptMode; chooseTask: () => void }) {
  const t = useWords();
  const { locale, pick } = useI18n();
  const task = researchPromptModes.find(item => item.id === initialMode)!;
  const [local, setLocal] = useState<ResearchSnapshot[]>([]);
  const [localState, setLocalState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [source, setSource] = useState<ResearchSnapshot>();
  const [questionId, setQuestionId] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    listResearchSnapshots().then(items => {
      if (active) { setLocal(items); setLocalState('ready'); }
    }).catch(() => { if (active) setLocalState('error'); });
    return () => { active = false; };
  }, []);

  function open(snapshot?: ResearchSnapshot) {
    setSource(snapshot);
    setAttachments([]);
    setQuestionId(snapshot?.questionId ?? '');
    setError('');
  }
  async function read(file: File) {
    open();
    setReading(true);
    try { open(await readResearchPackage(file)); }
    catch (err) {
      const detail = err instanceof Error && 'zh' in err ? String(locale === 'zh' ? err.zh : err.message) : '';
      setError(t('无法读取研究包。请检查 ZIP 和清单。', 'Could not read the research package. Check the ZIP and manifest.') + ' ' + detail);
    } finally { setReading(false); }
  }
  const questions = source?.assets.filter(item => item.kind === 'question') ?? [];
  const index = source ? local.indexOf(source) : -1;
  const current = questions.some(item => assetKey(item) === questionId) ? questionId : '';

  // Local snapshots can still contain private attachments. ZIP contents have
  // already been selected by their author. Never load a file outside this question.
  const optional = useMemo(() => {
    if (!source || index < 0 || !current) return [];
    const related = scopeKeys(source, current);
    return source.assets.filter(a => (a.file || a.kind === 'file') && related.has(assetKey(a)));
  }, [source, index, current]);
  const snapshot = useMemo(() => source && ({
    ...source, questionId: current,
    assets: index < 0 ? source.assets : source.assets.filter(a => (!a.file && a.kind !== 'file') || attachments.includes(assetKey(a))),
  }), [source, index, current, attachments]);

  return <section className="pw-research">
    <div className="pw-research-heading">
      <button type="button" onClick={chooseTask} aria-haspopup="dialog"><Icon name="layers" />
        {source ? t('研究提示词', 'Research prompts') : pick(task.title)}<Icon name="down" />
      </button>
      <span>{source ? t('只读打开，编辑内容仅保留在当前页面。', 'Sources open read-only. Edits stay on this page only.') : pick(task.description)}</span>
    </div>
    <div className="pw-research-source">
      <label>{t('本机研究', 'Local study')}
        <select value={index < 0 ? '' : index} disabled={reading || !local.length}
          onChange={event => open(event.target.value === '' ? undefined : local[Number(event.target.value)])}>
          <option value="">{localState === 'loading' ? t('正在读取…', 'Loading…')
            : localState === 'error' ? t('无法读取本机研究', 'Local studies unavailable')
            : local.length ? t('选择已保存的研究', 'Choose a saved study') : t('暂无已保存的研究', 'No saved studies')}</option>
          {local.map((item, i) => <option value={i} key={i}>{item.title} · {item.revision} · {item.projectId}</option>)}
        </select>
      </label>
      <button type="button" disabled={reading} onClick={() => input.current?.click()}>
        <Icon name="upload" />{reading ? t('正在检查…', 'Checking…') : t('打开研究包', 'Open research package')}
      </button>
      <input ref={input} type="file" hidden accept=".zip,application/zip" aria-label={t('选择研究包 ZIP', 'Choose research ZIP')}
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void read(file);
        }} />
      {source && <label>{t('源问题', 'Source question')}
        <select value={current} onChange={event => { setQuestionId(event.target.value); setAttachments([]); }}>
          <option value="">{questions.length ? t('请选择问题', 'Choose a question') : t('此版本没有问题', 'No question in this revision')}</option>
          {questions.map(item => <option key={assetKey(item)} value={assetKey(item)}>{item.title} · {assetKey(item)}</option>)}
        </select>
      </label>}
    </div>
    {error && <p role="alert" className="pw-error">{error}</p>}
    {snapshot ? <>
      {index < 0 && <p className="pw-research-package">{snapshot.title} · {snapshot.revision} · {snapshot.projectId}
        <button type="button" className="pw-quiet" onClick={() => open()}>{t('关闭研究包', 'Close package')}</button>
      </p>}
      {optional.length > 0 && <details className="pw-research-attachments">
        <summary>{t('本机附件，按需勾选', 'Opt in to local attachments')} · {attachments.length} / {optional.length}</summary>
        {optional.map(asset => {
          const key = assetKey(asset);
          return <label key={key}>
            <input type="checkbox" checked={attachments.includes(key)} onChange={event => setAttachments(
              event.target.checked ? [...attachments, key] : attachments.filter(id => id !== key))} />
            {asset.title} · {key}
          </label>;
        })}
      </details>}
      <ResearchPrompts snapshot={snapshot} initialMode={initialMode} />
    </> : !reading && <p className="pw-research-empty">{t('选择本机研究或打开 ZIP，再按问题生成任务文件。无需联网或调用 AI。', 'Choose a local study or open a ZIP to generate tasks for a question. No network or AI required.')}</p>}
  </section>;
}
