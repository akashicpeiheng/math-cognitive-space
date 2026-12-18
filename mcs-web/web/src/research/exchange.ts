import { assetKey, assetKinds, type AssetKind, type ResearchAsset, type ResearchSnapshot } from './assets.ts';
import { check, digest, exchangeLimits } from './exchange-archive.ts';
import { assetDigest, dependencyGaps, isKey, portableAsset, reachable, type Candidate, type Incoming } from './exchange-model.ts';

export { createResearchPackage, type PackageOptions } from './exchange-package.ts';
export { openResearchDirectory, openResearchFiles, openResearchSnapshot, openResearchZip, readResearchPackage,
  type LocalFile, type ReadDirectory } from './exchange-input.ts';
export { dependencyGaps, scopeKeys, selectResearchScope, type Incoming } from './exchange-model.ts';
export { ExchangeError, exchangeLimits } from './exchange-archive.ts';

export type ChangeStatus = 'added' | 'modified' | 'renamed' | 'missing' | 'conflict' | 'same' | 'older' | 'newer' | 'version';
export type Pairings = Record<string, { revises?: string; reference?: string; kind?: AssetKind }>;
export interface ExchangeItem extends Candidate {
  key: string;
  status: ChangeStatus;
  local?: ResearchAsset;
  baseline?: ResearchAsset;
  sha256?: string;
  nextKey?: string;
  affected: string[];
  selectable: boolean;
  historical?: boolean;
}
export interface ExchangePreview {
  incoming: Incoming;
  currentHash: string;
  items: ExchangeItem[];
}

const importTag = / \[mcs:([0-9a-f]{64}):([0-9a-f]{64})\]$/;

// Only recognise a prior import while the actual local copy is still intact.
// This also detects a subsequent edit made without changing the revision.
async function originalDigest(asset: ResearchAsset, hash: string) {
  const match = asset.source?.match(importTag);
  if (!match || asset.evidence !== 'NOT-CLAIMED') return hash;
  const body = { ...asset, source: asset.source!.slice(0, -match[0].length) };
  return await assetDigest(body) === match[2] ? match[1] : hash;
}

// Only order comparable numeric revision labels. Opaque hashes are siblings.
function versionOrder(a: string, b: string) {
  const parse = (s: string) => /^(v|r)?(\d+(?:\.\d+)*)$/.exec(s);
  const left = parse(a), right = parse(b);
  if (!left || !right || left[1] !== right[1]) return 0;
  const x = left[2].split('.'), y = right[2].split('.');
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = BigInt(x[i] || '0') - BigInt(y[i] || '0');
    if (diff) return diff > 0n ? 1 : -1;
  }
  return 0;
}

function unusedRevision(id: string, hash: string, occupied: Set<string>) {
  const version = 'ext-' + hash.slice(0, 24);
  let key = id + '@' + version, i = 1;
  while (occupied.has(key)) key = id + '@' + version + '-' + i++;
  occupied.add(key);
  return key;
}

export const currentFingerprint = (snapshot: ResearchSnapshot) => digest(JSON.stringify(snapshot));

/** Reversible comparison only. No handle, repository or network writes. */
export async function previewResearchChanges(current: ResearchSnapshot, incoming: Incoming, pairings: Pairings = {},
  previous: readonly ResearchAsset[] = []): Promise<ExchangePreview> {
  const currentHash = await currentFingerprint(current);
  const byKey = new Map<string, ResearchAsset>(), byHash = new Map<string, ResearchAsset>();
  for (const asset of current.assets) {
    const key = assetKey(asset), data = portableAsset(asset), hash = await assetDigest(data);
    check(!byKey.has(key), '本机同一版本重复，请先核对', 'Duplicate local asset revision', key);
    const original = await originalDigest(data, hash);
    byKey.set(key, asset);
    byHash.set(original, asset);
    byHash.set(hash, asset);
  }
  // Archived proofs stay out of the active graph. A round trip of an
  // identical historical revision must not resurrect it as new evidence.
  const archived = new Map<string,ResearchAsset>();
  for (const asset of previous) {
    const hash = await assetDigest(asset);
    archived.set(hash, asset);
    archived.set(await originalDigest(asset, hash), asset);
  }
  const occupied = new Set([...byKey.keys(),...previous.map(assetKey)]);
  for (const row of incoming.candidates) if (row.asset) occupied.add(assetKey(row.asset));
  const items: ExchangeItem[] = [];
  for (const row of incoming.candidates) {
    const { base, path, originalPath } = row;
    const baseline = base ? byHash.get(base.sha256) : undefined;
    if (!row.asset) {
      check(base, '缺失记录没有起始版本', 'Missing file without baseline');
      items.push({ ...row, key: base.key, baseline, local: byKey.get(base.key), status: 'missing', selectable: false, affected: [] });
      continue;
    }
    const key = assetKey(row.asset), pairing = pairings[key];
    let asset = row.asset;
    const target = pairing?.revises ? byKey.get(pairing.revises) : undefined;
    if (pairing) {
      check(row.unpaired && (!pairing.revises || target) && (!pairing.kind || assetKinds.includes(pairing.kind))
        && (!pairing.reference || isKey(pairing.reference) && occupied.has(pairing.reference) && pairing.reference !== key),
        '配对目标已变化，请重新选择', 'Pairing target changed. Choose again');
      asset = { ...row.asset, kind: pairing.kind || target?.kind || row.asset.kind,
        refs: pairing.reference ? [pairing.reference] : row.asset.refs };
      if (target) asset = { ...asset, id: target.id, version: 'ext-' + (await assetDigest(asset)).slice(0, 24) };
    }
    // Pairing a loose draft changes its interpretation, not its input identity.
    // Keep the original digest so another scan recognises the same file.
    const sha256 = await assetDigest(row.asset);
    const original = await originalDigest(row.asset, sha256);
    // A peer can write arbitrary provenance text. Matching an alleged
    // ancestor also requires agreement of identity, payload and references.
    const unchanged = async (known?: ResearchAsset) => {
      if (!known || original === sha256 || assetKey(known) !== assetKey(row.asset!)) return;
      const core = ({ source, evidence, ...rest }: ResearchAsset) => rest;
      if (await digest(JSON.stringify(core(portableAsset(known)))) === await digest(JSON.stringify(core(portableAsset(row.asset!))))) return known;
    };
    const same = byHash.get(sha256) ?? await unchanged(byHash.get(original));
    const prior = !same && (archived.get(sha256) ?? await unchanged(archived.get(original)));
    if (prior) {
      items.push({ ...row, asset, key, sha256, baseline, local:prior, nextKey:assetKey(prior),
        historical:true, status:'older', selectable:false, affected:[] });
      continue;
    }
    const exact = byKey.get(assetKey(asset));
    const edited = !!base && sha256 !== base.sha256;
    // Do not choose an old baseline over an independent local revision. With
    // opaque labels we can detect divergence, but cannot infer a time order.
    const versions = current.assets.filter(other => other.id === asset.id && (!edited || other !== baseline)
      && (!edited || !baseline || versionOrder(other.version, baseline.version) >= 0));
    const latest = versions.reduce<ResearchAsset | undefined>((old, a) =>
      !old || versionOrder(a.version, old.version) > 0 ? a : old, undefined);
    const local = same || target || (edited && latest ? latest : exact || latest || baseline);
    const localChanged = !!base && !!local && local !== baseline;
    const order = local ? versionOrder(asset.version, local.version) : 0;
    let status: ChangeStatus;
    if (same) status = originalPath && path !== originalPath ? 'renamed' : 'same';
    else if ((exact && exact !== baseline) || (edited && localChanged)) status = 'conflict';
    else if (target || edited) status = 'modified';
    else if (originalPath && path !== originalPath) status = 'renamed';
    else if (!local) status = 'added';
    else status = order > 0 ? 'newer' : order < 0 ? 'older' : 'version';
    // An edited Markdown file still carries its original key. Never reuse that
    // immutable revision, including on a computer with no original study.
    const nextKey = same ? assetKey(same)
      : exact || previous.some(a=>assetKey(a)===assetKey(asset)) || edited && base?.key === assetKey(asset) ? unusedRevision(asset.id, sha256, occupied) : assetKey(asset);
    items.push({ ...row, asset, key, status, local, baseline, sha256, nextKey, selectable: !same, affected: [] });
  }
  const graph = [...current.assets, ...items.flatMap(item => item.asset ? [item.asset] : [])];
  for (const item of items) {
    if (item.status === 'same') continue;
    const seeds = new Set([item.key]);
    if (item.base) seeds.add(item.base.key);
    if (item.local) seeds.add(assetKey(item.local));
    item.affected = [...reachable(graph, seeds, true)].filter(key => !seeds.has(key));
  }
  return { incoming, currentHash, items };
}

function selectedAssets(preview: ExchangePreview, keys: Set<string>) {
  const { items } = preview;
  // Do not accidentally bind an unselected conflicting premise to the local
  // object with the same key. Leave the new reference visibly unresolved.
  const replace = new Map(items.map(item => [item.key, item.nextKey ?? item.key]));
  const result = new Map<ExchangeItem, ResearchAsset>();
  for (const item of items) {
    if (!keys.has(item.key)) continue;
    check(item.selectable && item.asset && item.nextKey, '选择包含缺失或相同版本', 'Missing or identical asset selected', item.key);
    const [id, version] = item.nextKey.split('@');
    const refs = item.asset.refs.map(ref => replace.get(ref) ?? ref);
    result.set(item, { ...item.asset, id, version, refs, evidence: 'NOT-CLAIMED' });
  }
  check(result.size === keys.size, '变更选择已失效', 'Change selection is stale');
  return result;
}

export function integrationGaps(current: ResearchSnapshot, preview: ExchangePreview, keys: Set<string>) {
  const additions = [...selectedAssets(preview, keys).values()];
  const gaps = dependencyGaps([...current.assets, ...additions]);
  return new Map(additions.flatMap(a => gaps.has(assetKey(a)) ? [[assetKey(a), gaps.get(assetKey(a))!] as const] : []));
}

/** Call only after a fresh scan. The parent creates a private branch. */
export async function prepareResearchCopy(current: ResearchSnapshot, preview: ExchangePreview,
  selected: Iterable<string>, fresh: Incoming): Promise<ResearchSnapshot> {
  check(fresh.fingerprint === preview.incoming.fingerprint && await currentFingerprint(current) === preview.currentHash,
    '研究或源文件已变化，请重新预览', 'Study or files changed. Refresh the preview');
  const keys = new Set(selected), { origin } = preview.incoming;
  // This limit applies to one incoming batch, never to the receiving study.
  check(keys.size && keys.size <= exchangeLimits.assets,
    '请至少选择一项，本次不超过 360 项', 'Select at least one item, up to 360 at a time');
  const additions = selectedAssets(preview, keys);
  const copy = structuredClone(current);
  const occupied = new Set(copy.assets.map(assetKey));
  for (const [item, asset] of additions) {
    check(!occupied.has(assetKey(asset)), '整合版本冲突，请重新选择', 'Revision collision. Review selection', assetKey(asset));
    occupied.add(assetKey(asset));
    // Forwarding an unchanged, unreviewed copy preserves its original
    // identity and digest. Adding a wrapper at every crossing would hide
    // the source digest and turn every older directory into a conflict.
    if (asset.source?.match(importTag) && item.sha256 && await assetDigest(asset) === item.sha256 &&
        await originalDigest(asset, item.sha256) !== item.sha256) {
      copy.assets.push(portableAsset(asset));
      continue;
    }
    const source = [asset.source?.replace(importTag, ''), '外部未复核 / External, unreviewed',
      origin && origin.projectId + ' @ ' + origin.revision, origin?.questionId, item.key, item.asset!.evidence,
      item.path, item.base && 'base ' + item.base.key + ' ' + item.base.sha256].filter(Boolean).join(' · ');
    const record = portableAsset({ ...asset, source });
    record.source = source + ' [mcs:' + item.sha256 + ':' + await assetDigest(record) + ']';
    copy.assets.push(portableAsset(record));
  }
  if (!current.assets.length && origin) {
    copy.title = origin.title;
    copy.projectId = origin.projectId;
    copy.revision = origin.revision;
    copy.questionId = '';
  }
  if (!copy.questionId) {
    const question = preview.items.find(item => item.key === origin?.questionId && item.nextKey && occupied.has(item.nextKey));
    if (question?.asset?.kind === 'question') copy.questionId = question.nextKey!;
  }
  return copy;
}
