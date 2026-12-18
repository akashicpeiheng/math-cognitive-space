import {textPrefix} from './assets.ts';
import { assetKey, type ResearchAsset, type ResearchSnapshot } from './assets.ts';
import { isTextAsset } from './source-search.ts';
import { describeScope, searchLibrary, type Library, type Paper } from './source-library.ts';

export const comparison = {
  same: ['同一命题', 'Same statement'],
  special: ['仅特例', 'Special case only'],
  general: ['推广', 'Generalization'],
  different: ['条件不同', 'Different conditions'],
  unknown: ['尚不能判断', 'Undetermined'],
};
export const reported = {
  open: ['当时列为开放问题', 'Reported open at the time'],
  proved: ['原文给出证明', 'Proof in the source'],
  refuted: ['原文给出反例', 'Counterexample in the source'],
  other: ['其他或待定', 'Other or unclear'],
};

export interface Review {
  version: string;
  locator: string;
  quote: string;
  checked: string;
  statement: keyof typeof reported;
  relation: keyof typeof comparison;
  background: string;
  conditions: string;
  quantifiers: string;
  conclusion: string;
  remaining: string;
  personal: string;
  catalog: string;
  catalogVersion: string;
  readOriginal: boolean;
}

function today() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}
export function initialReview(p: Paper): Review {
  return {
    version: p.version, locator: '', quote: '', checked: today(),
    statement: 'other', relation: 'unknown', background: '', conditions: '', quantifiers: '', conclusion: '',
    remaining: '', personal: '', catalog: '', catalogVersion: '', readOriginal: false,
  };
}
export function needsRemainder(r: Review) {
  if (r.statement === 'proved') return !['same', 'general'].includes(r.relation);
  if (r.statement === 'refuted') return r.relation !== 'same';
  return true;
}
export function canCite(r: Review) {
  const fields = [r.version, r.locator, r.quote, r.background, r.conditions, r.quantifiers, r.conclusion];
  if (needsRemainder(r)) fields.push(r.remaining);
  if (r.catalog.trim()) fields.push(r.catalogVersion);
  const date = new Date(r.checked);
  return r.readOriginal && fields.every(f => !!f.trim()) && Number.isFinite(date.getTime())
    && date.toISOString().slice(0,10) === r.checked && r.checked <= today()
    && Object.hasOwn(comparison, r.relation) && Object.hasOwn(reported, r.statement);
}

export interface Focus { snapshot: ResearchSnapshot; target: string; english: boolean }
function subject({ snapshot, target }: Focus) {
  if (target && !snapshot.assets.some(a => isTextAsset(a) && assetKey(a) === target)) throw new Error('Unknown target');
  return { projectId: snapshot.projectId, revision: snapshot.revision, target };
}
function titleLine(text: string) { return textPrefix(text.replace(/[\x00-\x1F\x7F]/g, ' '),240); }

// A metadata record has no original passage. Even an explicit human check
// produces only a scoped citation, never a proof or an update to the problem.
export function citation(focus: Focus, p: Paper, review?: Review): ResearchAsset {
  if (review && (!focus.target || !canCite(review) || (p.version && p.version !== review.version)))
    throw new Error('Incomplete or mismatched comparison');
  const { english, target } = focus;
  const t = (zh: string, en: string) => english ? en : zh;
  const { id, key, origin, title, authors, published, updated, at, pdfHash } = p;
  const version = review?.version ?? p.version;
  const record = { id, key, origin, title, authors, published, updated, at, pdfHash, version };
  const lines = [
    [authors, title, published, id, version].filter(Boolean).join(' · '),
    [origin, updated, at, key].filter(Boolean).join(' · '),
  ];
  if (review) {
    const r = review;
    lines.push(
      r.checked + ' · ' + r.locator, '“' + r.quote + '”',
      reported[r.statement][+english] + ' · ' + comparison[r.relation][+english],
      t('背景', 'Background') + ' · ' + r.background, t('条件', 'Conditions') + ' · ' + r.conditions,
      t('量词', 'Quantifiers') + ' · ' + r.quantifiers, t('结论', 'Conclusion') + ' · ' + r.conclusion,
      t('未覆盖部分', 'Remaining') + ' · ' + (r.remaining || '—'),
      t('个人进展', 'Personal progress') + ' · ' + (r.personal || t('未记录', 'Unrecorded')),
      'MCS · ' + (r.catalog ? r.catalogVersion + ' · ' + r.catalog : t('未核对收录', 'Holdings unchecked')),
      t('人工核对的引用，未机验。当前问题状态与首创性另查。', 'Human-checked citation only. Current status and priority are separate questions.'),
    );
  } else lines.push(t('题录线索，未核对原文。', 'Bibliographic lead. Original unchecked.'));
  return {
    id: 'literature-' + crypto.randomUUID(), version: '1', kind: 'literature',
    title: titleLine((review ? t('文献核对', 'Citation') : t('文献线索', 'Lead')) + ' · ' + title),
    evidence: review ? 'REF' : 'NOT-CLAIMED', body: lines.join('\n'), source: origin + ' · ' + id,
    refs: target ? [target] : [],
    data: { schema: 'mcs-citation/1', ...subject(focus), record, review: review ?? null },
  };
}

export function searchRecord(focus: Focus, library: Library, query: string): ResearchAsset {
  const at = new Date().toISOString();
  const scope = describeScope(library);
  const matches = searchLibrary(library, query).map(h => h.paper.key);
  const caveat = focus.english ? 'This search alone establishes neither problem status nor novelty.'
    : '仅限本次本机检索范围，无法据此判定问题状态或首创性。';
  return {
    id: 'search-' + crypto.randomUUID(), version: '1', kind: 'literature', evidence: 'NOT-CLAIMED',
    title: titleLine((focus.english ? 'Local search · ' : '本机检索 · ') + query),
    source: 'MCS · ' + at, refs: focus.target ? [focus.target] : [],
    body: [query, ...scope.map(s => [s.origin, s.records, s.at].join(' · ')),
      (focus.english ? 'Matches · ' : '命中 · ') + matches.length, caveat].join('\n'),
    data: { schema: 'mcs-library-search/1', ...subject(focus), query, at, scope, matches,
      versions: library.papers.map(p => p.key) },
  };
}

export function relatedCitations(snapshot: ResearchSnapshot, p: Paper) {
  return snapshot.assets.filter(a => {
    if (a.kind !== 'literature' || !isTextAsset(a)) return false;
    const data = a.data as { schema?: unknown; record?: { id?: string } } | undefined;
    return data?.schema === 'mcs-citation/1' && data.record?.id === p.id;
  });
}
