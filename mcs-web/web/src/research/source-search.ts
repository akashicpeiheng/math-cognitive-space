import {textPrefix} from './assets.ts';
import { assetKey, type ResearchAsset, type ResearchSnapshot } from './assets.ts';

// Keep UTF-16 offsets into the original body, including line breaks. Chinese bigrams
// allow e.g. 取商判据 to match a sentence without whitespace or a word dictionary.
const words = /\p{Script=Han}+|[\p{L}\p{N}]+/gu;
const stop = new Set(['the', 'and', 'can', 'for', 'are', 'with', 'does', 'what', 'how', 'from', 'show', 'that', '证明', '是否', '一个', '如何']);
function tokens(query: string) {
  const parts = new Set<string>();
  for (const [word] of query.toLowerCase().matchAll(words)) {
    if (word.length > 2 && /^\p{Script=Han}/u.test(word)) {
      const chars = Array.from(word);
      for (let i = 1; i < chars.length && parts.size < 48; i++) parts.add(chars[i-1] + chars[i]);
    } else if (word.length > 1) parts.add(word);
    if (parts.size >= 48) break;
  }
  return [...parts].filter(part => !stop.has(part));
}

export function matcher(query: string) {
  const phrase = query.trim().toLowerCase();
  const parts = tokens(phrase);
  return (title: string, body: string) => {
    if (!phrase) return { score: 0, at: -1 };
    const heading = title.toLowerCase(), text = body.toLowerCase();
    let score = 0, at = -1;
    if (heading.includes(phrase)) score += 16;
    at = text.indexOf(phrase);
    if (at !== -1) score += 12;
    for (const part of parts) {
      if (heading.includes(part)) score += 3;
      const index = text.indexOf(part);
      if (index !== -1) {
        score++;
        if (at === -1) at = index;
      }
    }
    // Lowercasing can change a Unicode string's length (e.g. dotted I).
    if (at >= 0 && text.length !== body.length) {
      let original = 0, folded = 0;
      for (const char of body) {
        folded += char.toLowerCase().length;
        if (folded > at) break;
        original += char.length;
      }
      at = original;
    }
    return { score, at };
  };
}

export function excerpt(body: string, at: number, size = 640) {
  let start = Math.max(0, at - Math.floor(size / 4));
  if (start > 0 && /[\uDC00-\uDFFF]/.test(body.charAt(start))) start--;
  let end = Math.min(body.length, start + size);
  if (/[\uD800-\uDBFF]/.test(body.charAt(end - 1))) end--;
  return { start, end, line: body.slice(0, start).split('\n').length, text: body.slice(start, end) };
}

export interface Passage {
  projectId: string;
  revision: string;
  key: string;
  kind: ResearchAsset['kind'];
  evidence: ResearchAsset['evidence'];
  title: string;
  start: number;
  end: number;
  line: number;
  text: string;
}

export function isTextAsset(a: ResearchAsset) {
  return a.kind !== 'file' && !a.file;
}

/** Only index committed assets returned by listResearchSnapshots. Never spread an
 * asset into a prompt: structured payloads, files and private state stay outside. */
export function retrieve(snapshots: ResearchSnapshot[], projectId: string, target: string, query = '') {
  const entries = snapshots.flatMap(s => s.assets.filter(isTextAsset).map(a => ({
    projectId: s.projectId, revision: s.revision, key: assetKey(a), asset: a,
  })));
  const active = entries.find(e => e.projectId === projectId && e.key === target);
  const terms = query.trim() || (active ? active.asset.title + ' ' + textPrefix(active.asset.body,500) : '');
  const match = matcher(terms);
  const hits: { score: number; passage: Passage }[] = [];
  for (const e of entries) {
    const { asset, key, projectId: project, revision } = e;
    const { score, at } = match(asset.title, asset.body);
    const linked = active && (active.asset.refs.includes(key) || asset.refs.includes(active.key));
    if (e !== active && !score && !linked) continue;
    const passage = {
      projectId: project, revision, key, kind: asset.kind, title: textPrefix(asset.title,240),
      evidence: asset.evidence, ...excerpt(asset.body, e === active ? 0 : at, e === active ? 1400 : 640),
    };
    hits.push({ score: e === active ? Infinity : score + (linked ? 6 : 0), passage });
  }
  hits.sort((a,b) => b.score - a.score);
  // Reserve room for an actual cross-project match even in a dense local graph.
  const passages = hits.slice(0, 8).map(h => h.passage);
  const other = hits.find(h => h.passage.projectId !== projectId);
  if (other && !passages.includes(other.passage)) passages[passages.length - 1] = other.passage;
  return { projects: snapshots.length, scanned: entries.length, matched: hits.length, passages, hasTarget: !!active };
}
