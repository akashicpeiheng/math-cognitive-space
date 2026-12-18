import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { categories, searchTasks, type Choice, type Entry } from './catalog';
import { Icon } from './Icon';

export function useWords() {
  const { locale } = useI18n();
  return (zh: string, en: string) => locale === 'zh' ? zh : en;
}

export function Modal({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector('input')?.focus();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="pw-modal" aria-label={label} onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="pw-modal-inner">{children}</div>
  </dialog>;
}

export function CloseButton({ close }: { close: () => void }) {
  const t = useWords();
  return <button className="pw-quiet pw-square" aria-label={t('关闭', 'Close')} onClick={close}><Icon name="close" /></button>;
}

export function TaskPicker({ current, choose, close, research = false }: {
  research?: boolean;
  current: Entry; choose: (choice: Choice) => void; close: () => void;
}) {
  const { locale, pick } = useI18n();
  const t = useWords();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(research ? 'research' : '');
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Keep the familiar writing catalogue on first open. Search spans both catalogues.
  const choices = searchTasks(query).filter(({ entry }) => filter
    ? entry.category === filter : query.trim() || entry.category !== 'research');
  const searchLabel = t('搜索任务、节点类型或章节', 'Search tasks, node types or sections');

  function search(value: string, category = '') {
    setQuery(value);
    setFilter(category);
    setIndex(0);
    input.current?.focus();
  }
  useEffect(() => {
    if (index === 0) list.current?.scrollTo(0, 0);
    else document.getElementById('pw-choice-' + index)?.scrollIntoView({ block: 'nearest' });
  }, [index, query, filter]);

  return <Modal label={t('选择任务', 'Choose a task')} close={close}>
    <div className="pw-search-row">
      <Icon name="search" />
      <input ref={input} type="text" role="combobox" aria-autocomplete="list" autoComplete="off"
        aria-label={searchLabel} placeholder={searchLabel} value={query} aria-expanded="true"
        aria-controls="pw-choices" aria-activedescendant={choices.length ? 'pw-choice-' + index : undefined}
        onChange={event => search(event.target.value, filter)} onKeyDown={event => {
          if (event.nativeEvent.isComposing || !choices.length) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            choose(choices[index]);
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setIndex((index + step + choices.length) % choices.length);
          }
        }} />
      {query && <button className="pw-quiet" onClick={() => search('')}>{t('清空', 'Clear')}</button>}
      <CloseButton close={close} />
    </div>
    <div className="pw-filters">
      <button className="pw-quiet" aria-pressed={!filter} onClick={() => search('')}>{query.trim() ? t('全部', 'All') : t('常规任务', 'General tasks')}</button>
      {categories.map(category => <button key={category.id} className="pw-quiet" aria-pressed={filter === category.id}
        onClick={() => search('', category.id)}>{pick(category.title)}</button>)}
    </div>
    <div className="pw-results" role="listbox" id="pw-choices" ref={list} aria-label={t('任务列表', 'Tasks')}>
      {choices.map(({ entry, label, group, preset }, i) => <div key={entry.id + label.en} role="presentation">
        {group.zh !== choices[i - 1]?.group.zh && <div className="pw-group" role="presentation">{pick(group)}</div>}
        <div id={'pw-choice-' + i} role="option" aria-selected={index === i} aria-label={pick(label)}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(choices[i])}>
          <Icon name={entry.template ? 'file' : 'layers'} />
          <div><strong>{pick(label)}</strong><small>{pick(preset ? entry.title : entry.description)}</small></div>
          {entry.pending ? <small>{t('待编写', 'To be written')}</small> : entry.template ? <small>Markdown</small>
            : entry.chinese && locale === 'en' ? <small>中文</small> : null}
          {current.id === entry.id && !preset && <Icon name="check" />}
        </div>
      </div>)}
    </div>
    {!choices.length && <div className="pw-empty" role="status">{t('没有匹配的任务', 'No tasks found')}
      <button className="pw-quiet" onClick={() => search('')}>{t('清空搜索', 'Clear search')}</button>
    </div>}
  </Modal>;
}
