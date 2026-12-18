import { useLayoutEffect, useRef } from 'react';
import { useI18n } from '../i18n';
import { useWords } from './TaskPicker';
import type { Draft } from './catalog';
import type { NotePlan } from './writing';

export type Edit = (change: (current: Draft) => Draft) => void;
type Props = { plan: NotePlan; update: Edit };

export function Chapters({ plan, update, jump }: Props & { jump: (section: string) => void }) {
  const { pick } = useI18n();
  const t = useWords();
  const { included, excluded, key } = plan;
  const list = useRef<HTMLDivElement>(null);

  // Keep the current part in view without scrolling the form or the page.
  useLayoutEffect(() => {
    const root = list.current;
    if (!root) return;
    const rows = root.querySelectorAll('[data-current=true]');
    if (!rows.length) return;
    const bounds = root.getBoundingClientRect();
    const start = rows[0].getBoundingClientRect().top - bounds.top;
    const end = rows[rows.length - 1].getBoundingClientRect().bottom - bounds.bottom;
    if (start < 0) root.scrollTop += start;
    else if (end > 0) root.scrollTop += Math.min(start, end);
  }, [plan.split, plan.round, key]);

  function setSections(ids?: string[]) {
    update(draft => {
      const selections = { ...draft.selections };
      if (ids) selections[key] = ids;
      else delete selections[key];
      return { ...draft, selections };
    });
  }
  const ids = included.map(section => section.id);
  const recommended = ids.join('/') === plan.defaults.join('/');
  return <div className="pw-chapters-form">
    <div className="pw-chapter-heading">
      <strong>{t('章节选择', 'Sections')}</strong>
      <button className="pw-quiet" disabled={recommended} onClick={() => setSections()}>
        {t('恢复推荐', 'Use defaults')}
      </button>
    </div>
    <div className="pw-columns">
      <section aria-label={t('已选章节', 'Selected sections')}>
        <h3>{t('已选', 'Included')} <span>{included.length}</span></h3>
        <div className="pw-chapter-list" ref={list}>
          {included.map(({ id, title }) => <div className="pw-included" key={id}
            data-current={plan.split && plan.current.some(s => s.id === id)}>
            <button className="pw-quiet" onClick={() => jump(id)} title={t('在预览中定位', 'Show in preview')}>{pick(title)}</button>
            <button className="pw-quiet pw-remove" aria-label={t('移除', 'Remove ') + pick(title)}
              onClick={() => setSections(ids.filter(value => value !== id))}>−</button>
          </div>)}
          {!included.length && <p>{t('请至少添加一章', 'Add a section')}</p>}
        </div>
      </section>
      <section aria-label={t('未选章节', 'Excluded sections')}>
        <h3>{t('未选', 'Excluded')} <span>{excluded.length}</span></h3>
        <div className="pw-chapter-list">
          {excluded.map(({ id, title }) => <button key={id} className="pw-quiet pw-add" aria-label={t('添加', 'Add ') + pick(title)}
            onClick={() => setSections([...ids, id])}><span aria-hidden="true">+</span>{pick(title)}</button>)}
          {!excluded.length && <p>{t('已全部选入', 'All included')}</p>}
        </div>
      </section>
    </div>
  </div>;
}

export function ModeSwitch({ draft, update }: { draft: Draft; update: Edit }) {
  const t = useWords();
  return <div className="pw-depth pw-mode" role="group" aria-label={t('输出方式', 'Output mode')}>
    <button aria-pressed={!draft.split} onClick={() => update(d => ({ ...d, split: false }))}>{t('整篇', 'Full')}</button>
    <button aria-pressed={draft.split} onClick={() => update(d => ({ ...d, split: true }))}>{t('分段', 'In parts')}</button>
  </div>;
}

export function RoundControls({ plan, draft, update }: Props & { draft: Draft }) {
  const t = useWords();
  const { pick } = useI18n();
  const { rounds, round } = plan;
  function go(index: number) { update(d => ({ ...d, round: index })); }
  return <div className="pw-rounds">
    <div className="pw-round-controls">
      <button className="pw-quiet" aria-label={t('上一段', 'Previous part')} disabled={round === 0} onClick={() => go(round - 1)}>‹</button>
      <select aria-label={t('当前段落', 'Current part')} value={round} onChange={event => go(Number(event.target.value))}>
        {rounds.map((items, i) => <option key={i} value={i}>
          {t('第 ' + (i + 1) + ' / ' + rounds.length + ' 段', 'Part ' + (i + 1) + ' of ' + rounds.length)}
          {' · ' + items.map(item => pick(item.title)).join(t('、', ', '))}
        </option>)}
      </select>
      <button className="pw-quiet" aria-label={t('下一段', 'Next part')} disabled={round + 1 >= rounds.length} onClick={() => go(round + 1)}>›</button>
      <select aria-label={t('每段最多章节数', 'Sections per part')} value={draft.batch}
        onChange={event => update(d => ({ ...d, batch: Number(event.target.value) }))}>
        {[1, 2, 3].map(n => <option key={n} value={n}>{t('每段最多 ' + n + ' 章', 'Up to ' + n + (n === 1 ? ' section' : ' sections'))}</option>)}
      </select>
    </div>
    <p>{rounds.length === 1 ? t('已选章节可在一段内写完。', 'All selected sections fit in one part.') : <>
      {t('在同一对话中依次发送。每段写完后，再复制下一段。', 'Send each part in the same chat. Wait for the reply before sending the next.')}
      {draft.values.materials && t('材料只附在第 1 段。', ' Sources appear in part 1 only.')}
    </>}</p>
  </div>;
}
