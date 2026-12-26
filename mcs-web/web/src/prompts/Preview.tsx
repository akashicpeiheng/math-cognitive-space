import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { renderAiGuide, renderHumanGuide } from '../../../shared/writing-template.mjs';
import { renderFormalHumanGuide } from '../../../shared/formal-template.mjs';
import { useI18n } from '../i18n';
import { CloseButton, Modal, useWords } from './TaskPicker';
import { Icon } from './Icon';
import { sourceHeading } from './writing';
import objectPrompt from './具体对象类数学笔记提示词.md?raw';
import type { Entry } from './catalog';

export function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useWords();
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const generation = useRef(0);
  const fallback = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    setStatus('idle');
    return () => { generation.current++; };
  }, [text, label]);
  useEffect(() => {
    if (status === 'copied') {
      const timer = setTimeout(() => setStatus('idle'), 1800);
      return () => clearTimeout(timer);
    }
    if (status === 'manual') {
      fallback.current?.focus();
      fallback.current?.select();
    }
  }, [status]);

  async function copy() {
    const request = ++generation.current;
    try {
      await navigator.clipboard.writeText(text);
      if (generation.current === request) setStatus('copied');
    } catch {
      if (generation.current === request) setStatus('manual');
    }
  }

  const done = status === 'copied';
  const close = () => setStatus('idle');
  return <>
    <button className="pw-copy" disabled={!text} onClick={() => void copy()} aria-live="polite">
      <Icon name={done ? 'check' : 'copy'} />{done ? t('已复制', 'Copied') : label}
    </button>
    {status === 'manual' && <Modal label={t('手动复制', 'Copy manually')} close={close}>
      <div className="pw-modal-title">
        <strong>{t('已选中全文，请手动复制', 'Text selected. Copy it manually.')}</strong><CloseButton close={close} />
      </div>
      <textarea ref={fallback} readOnly className="pw-manual" value={text} aria-label={t('待复制全文', 'Full text to copy')} />
    </Modal>}
  </>;
}

// 换行与标点保留在原来的片段中，渲染只增加样式和锚点。用户提供的正文不作为 HTML 或页面目录解析。
function annotate(text: string, entry: Entry) {
  const marker = entry.chinese ? '### 本次输入' : entry.id === 'public' ? '<node-data>'
    : entry.id === 'formal-prompt' ? '<formal-data>' : '<reference-data>';
  const materialAt = entry.noteType || ['section', 'review', 'proof', 'intuition'].includes(entry.id)
    ? text.search(new RegExp('\n(?:' + sourceHeading.zh + '|' + sourceHeading.en + ')\n'))
    : text.indexOf('\n' + marker + '\n');
  const before = materialAt < 0 ? text : text.slice(0, materialAt + 1);
  const parts = before.split(/(?<=\n)/);
  const chapters: { title: string; index: number }[] = [];
  let focus = -1;
  let invention = -1;
  const lines = parts.map((line, index) => {
    const title = line.match(/^#{1,3} (.+)/)?.[1];
    if (title && (entry.chinese || entry.template || line.startsWith('## '))) chapters.push({ title, index });
    if (focus === -1 && /^(写作要求|Writing requirements|角色义务|Role obligations)/.test(line)) focus = index;
    if (invention === -1 && /^(发明视角（|Invention perspective )/.test(line)) invention = index;
    const style = !line.trim() ? 'space' : title || index === 0 ? 'heading'
      : /^(任务: |模板: |Task: |Template: |<!--|\x60{3,}|mcs-formal-object-template@)/.test(line) ? 'meta'
      : index === focus || index === invention || /^(选中内容|Selected content)/.test(line) ? 'subhead'
      : /^- (重点方向：|补充要求：|Focus: |Extra focus: )/.test(line) ? 'guide'
      : /^- (发明视角：|Invention lens: )/.test(line) ? 'invention'
      : /^- (注意边界：|Scope caution: )/.test(line) ? 'warn'
      : /^(自检|Check): /.test(line) ? 'check' : '';
    return { line, style };
  });
  if (materialAt >= 0) lines.push({ line: text.slice(materialAt + 1), style: 'data' });
  return { lines, chapters, focus, invention, data: materialAt < 0 ? -1 : lines.length - 1 };
}

type PreviewProps = {
  children?: React.ReactNode;
  layoutKey: string;
  text: string;
  entry: Entry;
  target?: { section: string };
};

export function Preview({ text, entry, layoutKey, target, children }: PreviewProps) {
  const t = useWords();
  const { lines, chapters, focus, invention, data } = useMemo(() => annotate(text, entry), [text, entry]);
  const [active, setActive] = useState(0);
  const paper = useRef<HTMLDivElement>(null);
  function trackScroll() {
    const root = paper.current;
    if (!root) return;
    const top = root.getBoundingClientRect().top + 22;
    const reached = (index: number) => index > 0 && root.children[index]?.getBoundingClientRect().top <= top;
    if (root.scrollTop === 0) return setActive(0);
    if (data > 0 && (reached(data) || root.scrollTop + root.clientHeight >= root.scrollHeight - 1)) return setActive(data);
    let current = reached(invention) ? invention : reached(focus) ? focus : 0;
    for (const { index } of chapters) {
      if (!reached(index)) continue;
      current = index;
    }
    setActive(current);
  }
  function jump(index: number) {
    const root = paper.current;
    const line = root?.children[index];
    if (!root || !line) return;
    root.scrollTop = index === 0 ? 0 : root.scrollTop + line.getBoundingClientRect().top - root.getBoundingClientRect().top - 18;
    setActive(index);
  }

  // Keep the round controls mounted so keyboard users can step through parts.
  useLayoutEffect(() => { jump(0); }, [layoutKey]);
  useLayoutEffect(() => {
    if (target) jump(chapters.find(item => item.title === target.section)?.index ?? 0);
  }, [target]);
  return <div className="pw-preview">
    {children}
    <nav className="pw-jumps" aria-label={t('预览定位', 'Jump in preview')}>
      <button className="pw-quiet" aria-pressed={active === 0} onClick={() => jump(0)}>{t('全文', 'Full text')}</button>
      {focus > 0 && <button className="pw-quiet" aria-pressed={active === focus} onClick={() => jump(focus)}>
        {t('写作要求', 'Focus')}
      </button>}
      {invention > 0 && <button className="pw-quiet" aria-pressed={active === invention} onClick={() => jump(invention)}>
        {t('发明视角', 'Invention')}
      </button>}
      {chapters.length > 0 && <label className="pw-chapters" data-active={chapters.some(c => active > 0 && c.index === active)}>
        {t('章节', 'Sections')}<Icon name="down" />
        <select aria-label={t('跳转章节', 'Jump to section')} value="" onChange={event => jump(Number(event.target.value))}>
          <option disabled value="">{t('跳转章节', 'Jump to section')}</option>
          {chapters.map(({ index, title }) => <option key={index} value={index}>{title}</option>)}
        </select>
      </label>}
      {data > 0 && <button className="pw-quiet" aria-pressed={active === data} onClick={() => jump(data)}>{t('材料', 'Inputs')}</button>}
    </nav>
    <div className="pw-paper" ref={paper} tabIndex={0} role="region" onScroll={trackScroll} aria-label={t('完整预览', 'Full preview')}>
      {lines.map(({ line, style }, i) => <span key={i} className={style ? 'pw-line-' + style : undefined}>{line}</span>)}
    </div>
  </div>;
}

export function Guide({ close, formal }: { close: () => void; formal: boolean }) {
  const { locale } = useI18n();
  const t = useWords();
  const [guide, setGuide] = useState(formal ? 'formal' : 'human');
  const text = useMemo(() => guide === 'human' ? renderHumanGuide(locale)
    : guide === 'object' ? objectPrompt.trim().replace(/\r\n?/g, '\n')
    : guide === 'ai' ? renderAiGuide(locale) : renderFormalHumanGuide(), [guide, locale]);
  return <Modal label={t('写作指南', 'Writing guides')} close={close}>
    <div className="pw-modal-title">
      <select value={guide} onChange={event => setGuide(event.target.value)} aria-label={t('选择指南', 'Choose a guide')}>
        <option value="human">{t('节点写作指南', 'Note writing guide')}</option>
        <option value="object">{t('具体对象类数学笔记 · 独立提示词', 'Mathematics note prompt (Chinese)')}</option>
        <option value="ai">{t('节点 AI 写作提示词（含角色模块）', 'AI writing prompts with role modules')}</option>
        <option value="formal">{t('形式对象写作指南', 'Formal object writing guide (Chinese)')}</option>
      </select>
      <CloseButton close={close} />
    </div>
    <div className="pw-guide" key={guide} tabIndex={0}>{text}</div>
    <div className="pw-guide-actions"><CopyButton text={text} label={t('复制全文', 'Copy full text')} /></div>
  </Modal>;
}
