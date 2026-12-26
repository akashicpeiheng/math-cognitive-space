import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth';
import { useI18n } from '../i18n';
import { useProfileContext } from '../state';
import { ResearchSource } from '../prompts/ResearchSource';
import { Configuration } from '../prompts/Configuration';
import { ModeSwitch, RoundControls } from '../prompts/Chapters';
import { planNote } from '../prompts/writing';
import { Icon } from '../prompts/Icon';
import { CopyButton, Guide, Preview } from '../prompts/Preview';
import { TaskPicker, useWords } from '../prompts/TaskPicker';
import { usePromptSession } from '../prompts/session';
import type { Choice } from '../prompts/catalog';
import '../prompts.css';

export function PromptsPage() {
  const { ready, mode, user } = useAuth();
  const { profileId } = useProfileContext();
  if (!ready) return <div role="status">…</div>;
  const scope = 'mcs-prompts-v1/' + JSON.stringify([mode, user?.id ?? null, profileId]);
  return <Workbench key={scope} scope={scope} />;
}

function Workbench({ scope }: { scope: string }) {
  const { locale, pick, fmtNumber } = useI18n();
  const t = useWords();
  const { entry, draft, saved, choose, update } = usePromptSession(scope);
  const [modal, setModal] = useState<'tasks' | 'research' | 'guide' | null>(null);
  const [preview, setPreview] = useState(false);
  const [target, setTarget] = useState<{ section: string }>();
  const root = useRef<HTMLDivElement>(null);
  const content = useMemo(() => entry.build?.({ ...draft, locale }) ?? '', [entry, draft, locale]);
  const plan = entry.noteType ? planNote(entry.noteType, draft) : undefined;
  const split = !!plan && draft.split;
  const noSections = plan?.included.length === 0;
  const layoutKey = [entry.id, locale, draft.depth, draft.typeId, draft.invention, draft.section, draft.scale,
    plan?.included.map(s => s.id).join(','), split, draft.batch, plan?.round].join('/');
  const count = useMemo(() => {
    let length = 0;
    for (const _ of content) length++;
    return fmtNumber(length);
  }, [content, fmtNumber]);
  const copyLabel = entry.template ? t('复制 Markdown 模板', 'Copy Markdown template')
    : split && plan && !noSections ? t('复制第 ' + (plan.round + 1) + ' 段', 'Copy part ' + (plan.round + 1))
    : t('复制提示词', 'Copy prompt');
  const taskTitle = pick(entry.title);

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || document.querySelector('dialog[open]')) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      setModal('tasks');
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function adjust() {
      if (!root.current || !viewport) return;
      const covered = viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      root.current.style.setProperty('--pw-keyboard', covered + 'px');
      root.current.style.setProperty('--pw-visible', viewport.height + 'px');
      root.current.style.setProperty('--pw-visual-top', viewport.offsetTop + 'px');
      root.current.toggleAttribute('data-keyboard', covered > 80);
    }
    adjust();
    viewport.addEventListener('resize', adjust);
    viewport.addEventListener('scroll', adjust);
    return () => {
      viewport.removeEventListener('resize', adjust);
      viewport.removeEventListener('scroll', adjust);
    };
  }, []);

  function select(choice: Choice) {
    setModal(null);
    choose(choice);
    setTarget(undefined);
    setPreview(!!choice.entry.template && !choice.entry.pickers);
    root.current?.querySelector('.pw-fields')?.scrollTo(0, 0);
  }
  function switchView(value: boolean) {
    setPreview(value);
    if (root.current && root.current.getBoundingClientRect().top < 0) root.current.scrollIntoView({ block: 'start' });
  }
  function jump(id: string) {
    if (!plan) return;
    const section = plan.included.find(item => item.id === id);
    if (!section) return;
    const round = split ? plan.rounds.findIndex(items => items.includes(section)) : 0;
    if (split && round !== plan.round) update(current => ({ ...current, round }));
    setTarget({ section: pick(section.title) });
    switchView(true);
  }
  return <div className="prompts-page" ref={root}>
    <header className="pw-header">
      <h1>{t('提示词与模板', 'Prompts and templates')}</h1>
      <button className="pw-search" onClick={() => setModal('tasks')} aria-haspopup="dialog" aria-keyshortcuts="/">
        <Icon name="search" /><span>{t('搜索任务、节点类型或章节', 'Search tasks, node types or sections')}</span><kbd>/</kbd>
      </button>
      <button className="pw-quiet pw-research-open" onClick={() => setModal(entry.researchMode ? 'tasks' : 'research')} aria-haspopup="dialog">
        {entry.researchMode ? t('写作任务', 'Writing tasks') : t('研究任务', 'Research tasks')}
      </button>
      <button className="pw-quiet pw-help" onClick={() => setModal('guide')} aria-haspopup="dialog">
        <Icon name="book" />{t('写作指南', 'Guides')}
      </button>
    </header>
    {entry.researchMode
      ? <ResearchSource initialMode={entry.researchMode} chooseTask={() => setModal('research')} />
      : <div className="pw-board" data-view={preview ? 'preview' : 'config'} data-pending={!!entry.pending}>
      <div className="pw-taskbar">
        <button aria-haspopup="dialog" aria-label={t('选择任务，当前为', 'Choose task, current task is ') + taskTitle} onClick={() => setModal('tasks')}>
          <Icon name="layers" /><span>{taskTitle}</span><Icon name="down" />
        </button>
      </div>
      <Configuration key={entry.id} {...{entry, draft, saved, update, jump, plan}} />
      {entry.pending ? <div className="pw-pending">
        <Icon name="file" /><h2>{taskTitle}</h2><span className="pw-flag">{t('待编写', 'To be written')}</span>
      </div> : <>
        <div className="pw-output-title">
          <h2>{entry.template ? t('模板预览', 'Template preview') : t('提示词预览', 'Prompt preview')}</h2>
          <span>{count} {t('字符', 'characters')}</span>
          {plan && <ModeSwitch draft={draft} update={update} />}
        </div>
        {noSections ? <div className="pw-preview pw-empty-preview" role="status">
          {t('请在配置中选择至少一个章节。', 'Choose at least one section in Setup.')}
        </div> : <Preview layoutKey={layoutKey} text={content} entry={entry} target={target}>
          {plan && split && <RoundControls {...{plan, draft, update}} />}
        </Preview>}
        <div className="pw-actions">
          <div className="pw-switch">
            <button aria-pressed={!preview} onClick={() => switchView(false)}>{t('配置', 'Setup')}</button>
            <button aria-pressed={preview} onClick={() => switchView(true)}>{t('预览', 'Preview')}</button>
          </div>
          <CopyButton key={entry.id} text={content} label={copyLabel} />
        </div>
      </>}
    </div>}
    {(modal === 'tasks' || modal === 'research') && <TaskPicker research={modal === 'research'} current={entry} choose={select} close={() => setModal(null)} />}
    {modal === 'guide' && <Guide formal={entry.category === 'formal'} close={() => setModal(null)} />}
  </div>;
}
