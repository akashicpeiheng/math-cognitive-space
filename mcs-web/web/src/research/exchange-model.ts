import { assetKey, assetKinds, assetPath, type ResearchAsset, type ResearchSnapshot } from './assets.ts';
import { check, decode, digest, exchangeLimits, safePath, type Bytes } from './exchange-archive.ts';

export type Origin = Omit<ResearchSnapshot, 'assets' | 'schema'>;
export type Baseline = { key: string; sha256: string };
export interface Candidate {
  path: string;
  originalPath?: string;
  base?: Baseline;
  asset?: ResearchAsset;
  unpaired?: boolean;
  /** Source files changed outside a declared structured revision. */
  detachedData?: boolean;
}
export interface Incoming {
  origin?: Origin;
  candidates: Candidate[];
  warnings: string[];
  fingerprint: string;
}
const evidences = ['DEF', 'PROOF', 'REF', 'FINITE', 'ILLUSTRATION', 'NOT-CLAIMED'];
const token = /^[A-Za-z0-9_.:-]{1,160}$/;
const ref = /^[A-Za-z0-9_.:-]{1,160}@[A-Za-z0-9_.:-]{1,160}$/;
export const isHash = (s: unknown): s is string => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
export const isKey = (s: unknown): s is string => typeof s === 'string' && ref.test(s);
export const isString = (s: unknown, max = 2048): s is string =>
  typeof s === 'string' && s.length <= max && !!s.trim() && !/[\x00-\x1f\x7f]/.test(s);

export function parseJson(bytes: Bytes, path: string) {
  const text = decode(bytes, path).replace(/^\ufeff/, '');
  try { return JSON.parse(text); }
  catch { check(false, 'JSON 无法解析', 'Invalid JSON', path); }
}

// Reject lossy values and hazardous keys before copying a public data payload.
// Only explicitly defined fields of an asset or study are ever exported.
function canonical(value: unknown, depth = 0): unknown {
  check(depth <= 48, '数据嵌套过深', 'Data nesting limit exceeded');
  if (Array.isArray(value)) return value.map(item => canonical(item, depth + 1));
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const entries = Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    return Object.fromEntries(entries.map(([key, item]) => {
      check(!['__proto__', 'prototype', 'constructor'].includes(key), '不支持的数据字段', 'Invalid data field');
      return [key, canonical(item, depth + 1)];
    }));
  }
  check(value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value),
    '数据须能完整保存为 JSON', 'Expected JSON-compatible data');
  return value;
}
export const canonicalJson = (value: unknown) => JSON.stringify(canonical(value));
export const assetDigest = (asset: ResearchAsset) => digest(canonicalJson(asset));

// After a single-letter type annotation, recognize TeX arguments, sets and
// maps both in the manuscript and in the JSON quoted inside a prompt.
function texType(rest: string) {
  return /^[A-Za-z]+\{/.test(rest)
    || /^[A-Za-z]+(?:[_^](?:\w|\{[^{}\n]+\}))?[ \t]*\\+(?:to|mapsto|longrightarrow|rightarrow|times)\b/.test(rest)
    || /^(?:mathbb|mathcal|mathfrak|mathsf|mathbf|mathrm|mathit|mathscr)[ \t]+[A-Za-z]\b/.test(rest)
    || /^\{[^{}\n]*\\\}/.test(rest)
    || /^(?:alpha|beta|gamma|delta|epsilon|zeta|eta|theta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|chi|psi|omega|ell)(?:[_^]\w)?(?=$|[\r\n,;)}$"])/i.test(rest);
}

function hasDrivePath(value: string) {
  if (!value.includes(':')) return false;
  for (const match of value.matchAll(/\b[a-z]:(?:\/(?!\/)|\\+)/gi)) {
    if (match[0].endsWith('/') || !texType(value.slice(match.index! + match[0].length))) return true;
  }
  return false;
}

const local = /file:\/{2}|(?:^|[^\w./-])(?:~\/|\/(?:Users|home|private|Volumes|var\/folders|mnt|tmp|root)\/)/i;
// A UNC prefix uses twice as many backslashes as its separator, including in JSON.
const share = /(?:^|[^\w./\\-])(\\{1,2})\1[\p{L}\p{N}._-]+\1[\p{L}\p{N}.$_-]/u;

// Inspect canonical data before JSON escaping changes the separators of a UNC path.
export function verifyPortable(value: unknown, path = ''): void {
  if (Array.isArray(value)) {
    for (const item of value) verifyPortable(item, path);
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      verifyPortable(key, path);
      verifyPortable(item, path);
    }
  } else if (typeof value === 'string') {
    check(!local.test(value) && !share.test(value) && !hasDrivePath(value),
      '含本机路径，请先移除或取消选择', 'Remove local paths or exclude this material', path);
  }
}

export function verifyPromptText(text: string, path = '') {
  check(typeof text === 'string' && text.trim(), '请填写提示词正文', 'Add prompt text', path);
  check(!text.includes('\0'), '请移除空字符', 'Remove null characters', path);
  verifyPortable(text, path);
}

export function toBase64(bytes: Bytes) {
  let raw = '';
  for (let i = 0; i < bytes.length; i += 16384) raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(raw);
}
export function fromBase64(value: string) {
  check(typeof value === 'string' && value.length <= Math.ceil(exchangeLimits.file / 3) * 4
    && value.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(value),
    '附件内容无效或超过 12 MiB', 'Invalid attachment or larger than 12 MiB');
  const raw = atob(value);
  check(btoa(raw) === value, '附件编码无效', 'Invalid base64 attachment');
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function originOf(raw: Origin): Origin {
  check(raw && isString(raw.projectId, 200) && isString(raw.revision, 200) && isString(raw.title)
    && (raw.questionId === '' || isKey(raw.questionId)), '研究或起始版本无效', 'Invalid study or starting revision');
  const { projectId, revision, title, questionId } = raw;
  for (const str of [projectId, revision, title]) verifyPortable(str);
  return { projectId, revision, title, questionId };
}

export function portableAsset(raw: ResearchAsset): ResearchAsset {
  check(raw && isString(raw.id) && token.test(raw.id) && isString(raw.version) && token.test(raw.version)
    && assetKinds.includes(raw.kind) && isString(raw.title) && typeof raw.body === 'string'
    && !/[\u0000\ud800-\udfff]/u.test(raw.body) && evidences.includes(raw.evidence)
    && Array.isArray(raw.refs) && raw.refs.length <= 1024 && raw.refs.every(isKey)
    && (raw.source === undefined || typeof raw.source === 'string' && raw.source.length <= 8192),
    '资产标识、内容、证据或版本引用无效', 'Invalid asset identity, content, evidence or exact reference');
  const { id, version, kind, title, body, evidence, refs, source, file } = raw;
  const asset: ResearchAsset = { id, version, kind, title, body, evidence, refs: [...refs] };
  if (source !== undefined) { verifyPortable(source, assetKey(asset)); asset.source = source; }
  if (raw.data !== undefined) asset.data = canonical(raw.data);
  if (file !== undefined) {
    check(file && isString(file.name, 255) && !file.name.includes('/') && safePath(file.name)
      && typeof file.mime === 'string' && file.mime.length <= 256 && !/[\x00-\x1f\x7f]/.test(file.mime),
      '附件须使用文件名，不能含路径', 'Expected an attachment basename and MIME type');
    fromBase64(file.base64);
    asset.file = { name: file.name, mime: file.mime, base64: file.base64 };
  }
  safePath(assetPath(asset));
  return asset;
}

export function selectResearchScope(snapshot: ResearchSnapshot, keys: Iterable<string>, questionId = snapshot.questionId): ResearchSnapshot {
  const selected = new Set(keys);
  const assets = new Map<string, ResearchAsset>();
  check(snapshot.schema === 'mcs-research/1' && selected.size <= exchangeLimits.assets,
    '研究格式无效或超过 360 项资产', 'Invalid study or more than 360 assets');
  for (const item of snapshot.assets) {
    const key = assetKey(item);
    if (!selected.has(key)) continue;
    const asset = portableAsset(item), previous = assets.get(key);
    check(!previous || canonicalJson(previous) === canonicalJson(asset),
      '同一版本对应不同内容，请先分开版本', 'Different assets claim the same revision', key);
    assets.set(key, asset);
  }
  check(assets.size === selected.size, '所选版本已变化，请重新选择', 'Selection changed. Select the revisions again');
  const origin = originOf({ ...snapshot, questionId: selected.has(questionId) ? questionId : '' });
  check(!origin.questionId || assets.get(origin.questionId)?.kind === 'question', '问题引用无效', 'Invalid active question');
  return { schema: 'mcs-research/1', ...origin, assets: [...assets.values()] };
}

export function reachable(assets: ResearchAsset[], seeds: Iterable<string>, downstream = false) {
  const graph = new Map<string, string[]>();
  for (const asset of assets) {
    const key = assetKey(asset);
    for (const ref of asset.refs) {
      const from = downstream ? ref : key;
      if (!graph.has(from)) graph.set(from, []);
      graph.get(from)!.push(downstream ? key : ref);
    }
  }
  const result = new Set(seeds);
  for (const key of result) for (const target of graph.get(key) ?? []) result.add(target);
  return result;
}

// Follow work on the question, then close over prerequisites. A shared
// prerequisite alone must never pull in another question's private work.
export function scopeKeys(snapshot: ResearchSnapshot, questionId: string) {
  const available = new Set(snapshot.assets.map(assetKey));
  if (!questionId) return available;
  // A proof belongs to the question its conclusion addresses. Using another
  // question's lemma does not publish the new work with the older question.
  // Keep ownership distinct from a mathematical prerequisite in the reverse
  // direction, so citing a lemma does not include its entire parent study.
  const starts = [questionId];
  const within = snapshot.assets.filter(item => {
    const data = item.data as { owner?: string; schema?: string } | undefined;
    if (item.kind === 'question') return assetKey(item) === questionId;
    if (data?.owner && ['mcs-claim/1','mcs-argument/1','mcs-challenge/1','mcs-citation/1'].includes(data.schema ?? '')) {
      if (data.owner !== questionId) return false;
      starts.push(assetKey(item));
    }
    return true;
  });
  const relevant = reachable(within, starts, true);
  // A citation can refer to an earlier lemma which itself cites a draft
  // selection. Keep the lemma and expose the missing question as a gap.
  // Including an earlier question's text requires an explicit selection.
  const prerequisites = snapshot.assets.filter(a => a.kind !== 'question' || assetKey(a) === questionId);
  const permitted = new Set(prerequisites.map(assetKey));
  return new Set([...reachable(prerequisites, relevant)].filter(key => permitted.has(key)));
}

export function dependencyGaps(assets: ResearchAsset[], reportLimit = Infinity) {
  // A small cyclic graph can imply a very large transitive report. Bound the
  // expanded report before allocating or serialising it for a package.
  let reportSize = 0;
  const byKey = new Map(assets.map(asset => [assetKey(asset), asset]));
  const missing = new Map<string, string[]>();
  for (const key of byKey.keys()) {
    const queue = new Set([key]), gaps: string[] = [];
    for (const ref of queue) {
      const item = byKey.get(ref);
      if (item) for (const next of item.refs) queue.add(next);
      else {
        reportSize += ref.length + 3;
        check(reportSize <= reportLimit, '缺失引用过多，请缩小范围', 'Too many unresolved references. Narrow the scope');
        gaps.push(ref);
      }
    }
    if (gaps.length) missing.set(key, gaps);
  }
  return missing;
}
