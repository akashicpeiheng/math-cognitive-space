import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { assetKey,type ResearchSnapshot } from './assets';
import { ExchangeError, exchangeLimits } from './exchange-archive';
import { scopeKeys,verifyPromptText } from './exchange-model';
import { researchPromptModes, type ResearchPromptMode } from './research-prompts-modes';
import { buildResearchPrompts, promptPath, researchPromptParts } from './research-prompts';
import './research-controls.css';
import './research-prompts.css';

type Files = Record<string, string>;
type Props = {
  snapshot: ResearchSnapshot;
  onFilesChange?: (files: Files) => void;
  initialMode?: string;
};
type Edit = { original: string; text: string };

function sameFiles(a: Files, b: Files) {
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(path => a[path] === b[path]);
}

function download(path: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = path.slice('prompts/'.length);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PromptEditor({ path, text, original, valid, change, budget, setBudget }: Edit & {
  path: string; valid: boolean; change: (text: string) => void;
  budget: number; setBudget: (limit: number) => void;
}) {
  const { locale, fmtNumber } = useI18n();
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en;
  const [part, setPart] = useState(0);
  const [notice, setNotice] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  const request = useRef(0);
  const parts = useMemo(() => researchPromptParts(text, budget, locale), [text, budget, locale]);
  const shown = part && parts[part - 1] !== undefined ? parts[part - 1] : text;
  useLayoutEffect(() => {
    setNotice('');
    return () => { request.current++; };
  }, [shown]);
  useLayoutEffect(() => { setPart(0); }, [text, budget]);
  useLayoutEffect(() => { if (area.current) area.current.scrollTop = 0; }, [part, original]);

  async function copy() {
    const id = ++request.current;
    try {
      await navigator.clipboard.writeText(shown);
      if (id === request.current) setNotice(t('已复制', 'Copied'));
    } catch {
      if (id !== request.current) return;
      area.current?.focus();
      area.current?.select();
      setNotice(t('已选中文本，请手动复制。', 'Text selected. Copy it manually.'));
    }
  }

  return <div className="rp-editor">
    <div className="rp-row rp-tools">
      <code>{path}</code>
      <button type="button" className="rr-button" disabled={text === original} onClick={() => change(original)}>
        {t('恢复原稿', 'Reset text')}
      </button>
      <select className="rr-field" aria-label={t('每段字符上限', 'Character limit per part')} value={budget}
        onChange={event => setBudget(Number(event.target.value))}>
        {[500, 1000, 2000, 4000, 8000, 16000].map(n => <option key={n} value={n}>
          {t('每段最多 ' + fmtNumber(n) + ' 字符', fmtNumber(n) + ' characters per part')}
        </option>)}
      </select>
    </div>
    {parts.length > 1 && <div className="rp-row rp-parts">
      <span className="rr-muted">{t('需分 ' + parts.length + ' 段粘贴，收齐后再作答。', 'Paste all ' + parts.length + ' parts before requesting an answer.')}</span>
      <button type="button" className="rr-button" onClick={() => setPart(part ? 0 : 1)}>
        {part ? t('编辑全文', 'Edit full text') : t('分段预览', 'Preview parts')}
      </button>
      {!!part && <>
        <button type="button" className="rr-button" disabled={part === 1} onClick={() => setPart(part - 1)}>{t('上一段', 'Previous part')}</button>
        <span aria-live="polite">{part} / {parts.length}</span>
        <button type="button" className="rr-button" disabled={part === parts.length} onClick={() => setPart(part + 1)}>{t('下一段', 'Next part')}</button>
      </>}
    </div>}
    <textarea className="rr-field" ref={area} rows={14} spellCheck={false} autoComplete="off"
      aria-label={part ? t('分段提示词', 'Prompt part') : t('编辑研究提示词', 'Edit research prompt')}
      value={shown} readOnly={!!part} aria-invalid={!valid} onChange={event => change(event.target.value)} />
    <div className="rp-row rp-actions">
      <span role="status" className="rr-muted">{notice}</span>
      <button type="button" className="rr-button" disabled={!valid} onClick={() => download(path, text)}>
        {t('下载全文', 'Download full text')}
      </button>
      <button type="button" className="rr-button is-primary" disabled={!valid} onClick={() => void copy()}>
        {part ? t('复制第 ' + part + ' 段', 'Copy part ' + part) : t('复制提示词', 'Copy prompt')}
      </button>
    </div>
  </div>;
}

export function ResearchPrompts({ snapshot, onFilesChange, initialMode }: Props) {
  const { locale, pick } = useI18n();
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en;
  const initial = researchPromptModes.find(mode => mode.id === initialMode)?.id;
  const [selected, setSelected] = useState<ResearchPromptMode[]>(() => initial ? [initial] : []);
  const [active, setActive] = useState(initial);
  const [inline, setInline] = useState(false);
  const [budget, setBudget] = useState(4000);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const last = useRef<Files>({});
  const scope = JSON.stringify([snapshot.projectId,snapshot.revision,snapshot.questionId]);
  const [extra,setExtra] = useState<{scope:string; keys:string[]}>({scope:'',keys:[]});
  const optional = useMemo(()=>{
    if(!snapshot.questionId)return [];
    const keys=scopeKeys(snapshot,snapshot.questionId);
    return snapshot.assets.filter(a=>!keys.has(assetKey(a)) && a.kind!=='question' && !a.file && a.kind!=='file');
  },[snapshot]);
  const additional = useMemo(()=>extra.scope===scope?optional.map(assetKey).filter(k=>extra.keys.includes(k)):[],[optional,scope,extra]);
  const result = useMemo(() => buildResearchPrompts(snapshot, selected, { locale, inline,additional }), [snapshot, selected, locale, inline, additional]);

  // A different research task picked in search can open here without losing other files.
  useLayoutEffect(() => {
    if (!initial) return;
    setSelected(ids => ids.includes(initial) ? ids : [...ids, initial]);
    setActive(initial);
  }, [initial]);

  // Match edits to the exact generated base, including the question and all dependency
  // gaps. Parent renders may recreate an equivalent snapshot or an inline callback.
  const drafts: Files = {};
  const files: Files = {};
  const excluded: Files = {};
  const invalid = new Set<string>();
  for (const [path, original] of Object.entries(result.files)) {
    const text = edits[path]?.original === original ? edits[path].text : original;
    drafts[path] = text;
    try {
      verifyPromptText(text);
    } catch (error) {
      if (!(error instanceof ExchangeError)) throw error;
      invalid.add(path);
      excluded[path] = locale === 'zh' ? error.zh : error.message;
      continue;
    }
    // UTF-8 takes at most three bytes per UTF-16 unit. Only measure near the limit.
    if (onFilesChange && text.length > exchangeLimits.file / 3 && new Blob([text]).size > exchangeLimits.file) {
      const limit = exchangeLimits.file / (1024 * 1024) + ' MiB';
      excluded[path] = t('超过单文件 ' + limit + ' 上限，请缩短正文或单独下载', 'Exceeds ' + limit + '. Shorten the text or download it separately');
    } else files[path] = text;
  }
  useLayoutEffect(() => {
    if (!onFilesChange || sameFiles(files, last.current)) return;
    last.current = files;
    onFilesChange({ ...files });
  }, [files, onFilesChange]);

  function toggle(id: ResearchPromptMode) {
    if (selected.includes(id)) {
      const next = selected.filter(value => value !== id);
      setSelected(next);
      if (id === active) setActive(next[0]);
    } else {
      setSelected([...selected, id]);
      setActive(id);
    }
  }
  const mode = researchPromptModes.find(item => item.id === active);
  const path = mode ? promptPath(mode.id) : '';
  return <section className="rp-prompts" aria-label={t('研究提示词', 'Research prompts')}>
    <div className="rp-layout">
      <div className="rp-settings">
        <fieldset>
          <legend>{t('任务文件', 'Task files')} · {Object.keys(files).length}</legend>
          <div className="rp-choices">
            {researchPromptModes.map(item => <label key={item.id} title={pick(item.description)}>
              <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
              {pick(item.title)}
            </label>)}
          </div>
        </fieldset>
        {optional.length>0&&<details className="rr-small-details">
          <summary>{t('补充问题范围外的材料','Additional materials')} · {additional.length} / {optional.length}</summary>
          <p className="rr-muted">{t('以下版本默认不写入提示词。仅加入勾选项，缺少的依赖另列。','These versions are omitted by default. Only checked items will be included. Missing dependencies are listed separately.')}</p>
          <div className="rp-choices rp-supplement">
            {optional.map(a=>{
              const key=assetKey(a);
              return <label key={key}><input type="checkbox" checked={additional.includes(key)}
                onChange={e=>setExtra({scope,keys:e.target.checked?[...additional,key]:additional.filter(k=>k!==key)})}/>
                <span>{a.title} <small>{key}</small></span></label>;
            })}
          </div>
        </details>}
        <label className="rp-format">
          {t('材料形式', 'Material format')}
          <select className="rr-field" value={inline ? 'inline' : 'paths'} onChange={event => setInline(event.target.value === 'inline')}>
            <option value="paths">{t('工作区 · 按相对路径读取', 'Workspace · relative paths')}</option>
            <option value="inline">{t('文字对话 · 附原文和数据', 'Chat · include text and data')}</option>
          </select>
        </label>
        <p className="rr-muted">{t('可多选或不选。聚焦任务不会缩小研究包范围。内容仅在本机生成，附件需另读。', 'Choose any tasks or none. Focusing a task does not narrow the package. Generated locally. Read attachments separately.')}</p>
      </div>
      <div className="rp-output">
        {Object.keys(excluded).length > 0 && <div role="alert" className="rr-alert">
          <strong>{t('以下文件不会加入研究包', 'Excluded from the research package')}</strong>
          {Object.entries(excluded).map(([name, reason]) => <div key={name}><code>{name}</code> · {reason}</div>)}
        </div>}
        {result.error ? <p role="status" className="rp-message">{result.error}</p>
          : !mode ? <p role="status" className="rp-message">{t('勾选任务即可预览、编辑和下载独立的 Markdown 文件。', 'Select a task to preview, edit and download its Markdown file.')}</p>
          : <>
            <div className="rp-row">
              <select className="rr-field" aria-label={t('预览任务文件', 'Preview task file')} value={mode.id}
                onChange={event => setActive(event.target.value as ResearchPromptMode)}>
                {researchPromptModes.filter(item => selected.includes(item.id)).map(item => <option key={item.id} value={item.id}>
                  {pick(item.title)}{files[promptPath(item.id)] ? '' : t('（未纳入）', ' (excluded)')}
                </option>)}
              </select>
              <span className="rr-muted">{t(result.count + ' 项相关资产', result.count + ' related assets')}</span>
            </div>
            <p className="rr-muted">{pick(mode.description)}</p>
            {result.gaps.length > 0 && <details className="rp-gaps" open>
              <summary>{t('依赖缺口，以下材料尚不能独立复核', 'Dependency gaps block independent verification')}</summary>
              <ul>{result.gaps.map(gap => <li key={gap}>{gap}</li>)}</ul>
            </details>}
            <PromptEditor key={path} path={path} original={result.files[path]} text={drafts[path]}
              valid={!invalid.has(path)} budget={budget} setBudget={setBudget}
              change={text => setEdits({ ...edits, [path]: { original: result.files[path], text } })} />
          </>}
      </div>
    </div>
  </section>;
}
