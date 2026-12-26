import { useLayoutEffect, useState } from 'react';
import { WRITING_TYPES, WRITING_SECTIONS } from '../../../shared/writing-template.mjs';
import { FORMAL_TEMPLATE_SCALES } from '../../../shared/formal-template.mjs';
import { allChaptersForType } from './chapter-blueprints.ts';
import { entries, initialDraft, type ChapterGuidance, type Choice, type Draft, type Entry } from './catalog.ts';

export function restoreDraft(entry: Entry, raw: string): Draft {
  const saved: Draft = JSON.parse(raw);
  const values: Draft['values'] = {};
  for (const { key } of entry.fields ?? []) {
    if (typeof saved.values?.[key] === 'string') values[key] = saved.values[key];
  }
  const selections: Draft['selections'] = {};
  const guidance: Draft['guidance'] = {};
  for (const type of WRITING_TYPES) {
    const available = allChaptersForType(type.id);
    const byId = new Map(available.map(chapter => [chapter.id, chapter]));
    for (const depth of ['core', 'deep']) {
      for (const suffix of ['', '/invention']) {
        const key = type.id + '/' + depth + suffix;
        const ids = saved.selections?.[key];
        if (Array.isArray(ids)) selections[key] = available.filter(s => ids.includes(s.id)).map(s => s.id);
      }
    }
    const savedTypeGuidance = saved.guidance?.[type.id];
    if (savedTypeGuidance && typeof savedTypeGuidance === 'object') {
      const cleanType: Record<string, ChapterGuidance> = {};
      for (const [chapterId, item] of Object.entries(savedTypeGuidance)) {
        const spec = byId.get(chapterId);
        if (!spec || !item || typeof item !== 'object') continue;
        const validDirectives = new Set(spec.directives.map(d => d.id));
        const directives = Array.isArray(item.directives)
          ? [...new Set(item.directives.filter((id): id is string => typeof id === 'string' && validDirectives.has(id)))]
          : [];
        const note = typeof item.note === 'string' ? item.note : '';
        if (directives.length || note) cleanType[chapterId] = { directives, note };
      }
      if (Object.keys(cleanType).length) guidance[type.id] = cleanType;
    }
  }
  return {
    typeId: WRITING_TYPES.find(type => type.id === saved.typeId)?.id ?? initialDraft.typeId,
    depth: saved.depth === 'deep' ? 'deep' : 'core',
    invention: saved.invention === true,
    section: WRITING_SECTIONS.find(section => section.id === saved.section)?.id ?? initialDraft.section,
    scale: FORMAL_TEMPLATE_SCALES.includes(saved.scale) ? saved.scale : initialDraft.scale,
    values,
    selections,
    guidance,
    split: saved.split === true,
    batch: [1, 2, 3].includes(saved.batch) ? saved.batch : initialDraft.batch,
    round: Number.isSafeInteger(saved.round) && saved.round >= 0 ? saved.round : 0,
  };
}

function restore(key: string) {
  let entry = entries[0];
  const drafts: Record<string, Draft> = {};
  try {
    const last = sessionStorage.getItem(key);
    entry = entries.find(item => item.id === last) ?? entry;
    for (const item of entries) {
      const raw = sessionStorage.getItem(key + '/' + item.id);
      if (raw) {
        try { drafts[item.id] = restoreDraft(item, raw); }
        catch { /* 单条旧草稿损坏时，其余任务仍可恢复。 */ }
      }
    }
  } catch { /* 写入也被禁用时由保存状态提示。 */ }
  return { entry, drafts };
}

// 每项单独暂存。只写活动任务的输入，不缓存生成的大段正文或上传的文件名。
export function usePromptSession(key: string) {
  const [{ entry, drafts }, setState] = useState(() => restore(key));
  const [saved, setSaved] = useState(true);
  const draft = drafts[entry.id] ?? initialDraft;
  useLayoutEffect(() => {
    const itemKey = key + '/' + entry.id;
    try {
      if (draft === initialDraft) sessionStorage.removeItem(itemKey);
      else sessionStorage.setItem(itemKey, JSON.stringify(draft));
      sessionStorage.setItem(key, entry.id);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [key, entry, draft]);

  function choose({ entry: next, preset }: Choice) {
    setState(previous => {
      const drafts = previous.drafts;
      const patched = preset ? { ...drafts, [next.id]: { ...(drafts[next.id] ?? initialDraft), ...preset, round: 0 } } : drafts;
      return { entry: next, drafts: patched };
    });
  }
  function update(change: (current: Draft) => Draft) {
    setState(previous => {
      const { drafts } = previous;
      const draft = drafts[entry.id] ?? initialDraft;
      const next = change(draft);
      const restart = next.round !== 0 && (next.values !== draft.values || next.selections !== draft.selections
        || next.typeId !== draft.typeId || next.depth !== draft.depth || next.invention !== draft.invention
        || next.batch !== draft.batch || next.split !== draft.split);
      return { ...previous, drafts: { ...drafts, [entry.id]: restart ? { ...next, round: 0 } : next } };
    });
  }
  return { entry, draft, saved, choose, update };
}
