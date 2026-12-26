import { useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { inventionChapterAddon } from './chapter-blueprints';
import { Icon } from './Icon';
import { useWords } from './TaskPicker';
import type { ChapterGuidance, Draft } from './catalog';
import type { NotePlan } from './writing';

export type Edit = (change: (current: Draft) => Draft) => void;
type Props = { plan: NotePlan; update: Edit };

export function Chapters({ plan, update, jump }: Props & { jump: (section: string) => void }) {
  const { pick } = useI18n();
  const t = useWords();
  const { included, excluded, unsuitable, excludedUnsuitable, key, typeId, guidance } = plan;
  const [expanded, setExpanded] = useState<{ typeId: string; id: string } | null>(null);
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

  function removeSection(id: string) {
    if (expanded?.typeId === typeId && expanded.id === id) setExpanded(null);
    setSections(ids.filter(value => value !== id));
  }

  function updateGuidance(chapterId: string, change: (current: ChapterGuidance) => ChapterGuidance) {
    update(draft => {
      const byType = { ...(draft.guidance?.[typeId] ?? {}) };
      const current = byType[chapterId] ?? { directives: [], note: '' };
      const next = change(current);
      if (next.directives.length || next.note) byType[chapterId] = next;
      else delete byType[chapterId];
      const all = { ...(draft.guidance ?? {}) };
      if (Object.keys(byType).length) all[typeId] = byType;
      else delete all[typeId];
      return { ...draft, guidance: all };
    });
  }

  function toggleDirective(chapterId: string, directiveId: string) {
    updateGuidance(chapterId, current => {
      const has = current.directives.includes(directiveId);
      const directives = has
        ? current.directives.filter(id => id !== directiveId)
        : [...current.directives, directiveId];
      return { ...current, directives };
    });
  }

  function setNote(chapterId: string, note: string) {
    updateGuidance(chapterId, current => ({ ...current, note }));
  }

  function resetChapterGuidance(chapterId: string) {
    updateGuidance(chapterId, () => ({ directives: [], note: '' }));
  }

  const ids = included.map(section => section.id);
  const recommended = ids.join('/') === plan.defaults.join('/');
  return <div className="pw-chapters-form">
    <div className="pw-chapter-heading">
      <div className="pw-chapter-title">
        <strong>{t('章节选择', 'Sections')}</strong>
        <small>{t('点「引导」可查看或细化各章写作方向', 'Open Guide to inspect or refine per-section prompts')}</small>
      </div>
      <button className="pw-quiet" disabled={recommended} onClick={() => setSections()}>
        {t('恢复推荐', 'Use defaults')}
      </button>
    </div>
    <section className="pw-chapter-box" aria-label={t('已选章节', 'Selected sections')}>
      <div className="pw-chapter-bar">
        <h3>{t('已选章节', 'Included')} <span>{included.length}</span></h3>
      </div>
      <div className="pw-included-list" ref={list}>
        {included.map(section => {
          const itemGuidance = guidance[section.id];
          const activeDirectives = itemGuidance?.directives ?? [];
          const note = itemGuidance?.note ?? '';
          const tunedCount = activeDirectives.length + (note.trim() ? 1 : 0);
          const isOpen = expanded?.typeId === typeId && expanded.id === section.id;
          const isCurrent = plan.split && plan.current.some(s => s.id === section.id);
          const titleText = pick(section.title);
          return <div className="pw-included-item" key={section.id}
            data-open={isOpen || undefined}
            data-unsuitable={section.unsuitable ? 'true' : undefined}
            data-current={isCurrent ? 'true' : undefined}>
            <div className="pw-included" data-current={isCurrent ? 'true' : undefined}>
              <button className="pw-quiet pw-chapter-jump" aria-label={titleText}
                onClick={() => jump(section.id)} title={t('在预览中定位', 'Show in preview')}>
                <span className="pw-chapter-name">{titleText}</span>
                {section.custom && <span className="pw-badge-custom" aria-hidden="true">{t('专属', 'Tailored')}</span>}
                {section.unsuitable && <span className="pw-badge-unsuitable" aria-hidden="true">{t('不合适', 'Unsuitable')}</span>}
                {tunedCount > 0 && <span className="pw-badge-refined" aria-hidden="true">
                  {t('已细化 ' + tunedCount, tunedCount + ' tuned')}
                </span>}
              </button>
              <div className="pw-chapter-controls">
                <button type="button" className="pw-quiet pw-guide-toggle" aria-expanded={isOpen}
                  aria-label={t('引导：', 'Guide: ') + titleText}
                  onClick={() => setExpanded(isOpen ? null : { typeId, id: section.id })}>
                  <span>{t('引导', 'Guide')}</span>
                  <Icon name="down" />
                </button>
                <button type="button" className="pw-quiet pw-remove" aria-label={t('移除', 'Remove ') + titleText}
                  onClick={() => removeSection(section.id)}>−</button>
              </div>
            </div>
            {isOpen && <div className="pw-chapter-guide" role="region" aria-label={titleText + t('引导词设置', ' guidance')}>
              {section.unsuitable && <div className="pw-guide-warning" role="note">
                <strong>{t('本类型通常不合适（已自动附加边界约束）', 'Usually unsuitable for this type (guardrail added)')}</strong>
                <p>{pick(section.unsuitable.reason)}</p>
                <p className="pw-guide-guardrail">{t('已附加护栏：', 'Guardrail: ')}{pick(section.unsuitable.guardrail)}</p>
              </div>}
              <div className="pw-guide-default">
                <span className="pw-guide-label">{t('默认写作方向', 'Default guidance')}</span>
                <p>{pick(section.core)}</p>
                {plan.depth === 'deep' && <p className="pw-guide-detail">{pick(section.detail)}</p>}
              </div>
              {plan.invention && inventionChapterAddon(section.id) && <div className="pw-guide-invention">
                <span className="pw-guide-label">{t('发明模式强化方向', 'Invention mode focus')}</span>
                <p>{pick(inventionChapterAddon(section.id)!)}</p>
              </div>}
              {section.directives.length > 0 && <div className="pw-directives">
                <span className="pw-guide-label">{t('细化方向（点选追加到提示词）', 'Refine focus (click to append)')}</span>
                <div className="pw-directive-chips" role="group" aria-label={t('细化写作方向', 'Refinement directions')}>
                  {section.directives.map(option => {
                    const active = activeDirectives.includes(option.id);
                    return <button key={option.id} type="button" className="pw-directive-chip"
                      aria-pressed={active} title={pick(option.prompt)}
                      onClick={() => toggleDirective(section.id, option.id)}>
                      {pick(option.label)}
                    </button>;
                  })}
                </div>
              </div>}
              <label className="pw-guide-note">
                <span>{t('补充本章写作方向', 'Extra guidance for this section')}</span>
                <textarea rows={2} value={note} autoComplete="off" spellCheck={false}
                  placeholder={t('例如：重点对照有限维与无限维的差异…', 'e.g. Contrast finite- and infinite-dimensional cases…')}
                  onChange={event => setNote(section.id, event.target.value)} />
              </label>
              {tunedCount > 0 && <div className="pw-guide-foot">
                <button type="button" className="pw-quiet" onClick={() => resetChapterGuidance(section.id)}>
                  {t('恢复本章默认', 'Reset section guidance')}
                </button>
              </div>}
            </div>}
          </div>;
        })}
        {!included.length && <p className="pw-chapter-empty">{t('请至少添加一章', 'Add a section')}</p>}
      </div>
    </section>
    <section className="pw-chapter-box pw-excluded-box" aria-label={t('未选章节', 'Excluded sections')}>
      <div className="pw-chapter-bar">
        <h3>{t('可添加章节', 'Optional')} <span>{excluded.length}</span></h3>
      </div>
      <div className="pw-excluded-list">
        {excluded.map(section => {
          const titleText = pick(section.title);
          return <button key={section.id} type="button"
            className={`pw-quiet pw-add ${section.custom ? 'pw-add-custom' : ''}`}
            aria-label={t('添加', 'Add ') + titleText}
            title={pick(section.summary)}
            onClick={() => setSections([...ids, section.id])}>
            <span className="pw-add-plus" aria-hidden="true">+</span>
            <span>{titleText}</span>
            {section.custom && <span className="pw-badge-custom" aria-hidden="true">{t('专属', 'Tailored')}</span>}
          </button>;
        })}
        {!excluded.length && <p className="pw-chapter-empty">{t('已全部选入', 'All included')}</p>}
      </div>
    </section>
    {unsuitable.length > 0 && <section className="pw-chapter-box pw-unsuitable-box" aria-label={t('本类型通常不合适章节', 'Usually unsuitable sections')}>
      <div className="pw-chapter-bar">
        <h3>{t('本类型通常不合适', 'Usually unsuitable')} <span>{excludedUnsuitable.length}</span></h3>
      </div>
      <div className="pw-unsuitable-list">
        {excludedUnsuitable.map(section => {
          const titleText = pick(section.title);
          return <div className="pw-unsuitable-item" key={section.id}>
            <div className="pw-unsuitable-copy">
              <div className="pw-unsuitable-head">
                <strong>{titleText}</strong>
                <span className="pw-badge-unsuitable" aria-hidden="true">{t('不合适', 'Unsuitable')}</span>
              </div>
              <p className="pw-unsuitable-reason">{pick(section.unsuitable!.reason)}</p>
            </div>
            <button type="button" className="pw-quiet pw-add-anyway"
              aria-label={t('仍要添加', 'Add anyway: ') + titleText}
              onClick={() => setSections([...ids, section.id])}>
              <span aria-hidden="true">+</span>{t('仍添加', 'Add anyway')}
            </button>
          </div>;
        })}
        {!excludedUnsuitable.length && <p className="pw-chapter-empty">
          {t('已全部手动加入上方列表，请留意各章边界提示。', 'All added above; review the scope caution in each section.')}
        </p>}
      </div>
    </section>}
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
