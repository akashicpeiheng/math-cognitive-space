import { assetKey, assetPath, type ResearchAsset, type ResearchSnapshot } from './assets.ts';
import { check, checkSize, decode, digest, exchangeLimits, safePath, unpackZip, type Bytes, type ExchangeFiles } from './exchange-archive.ts';
import { assetDigest, isHash, isKey, originOf, parseJson, portableAsset, selectResearchScope, toBase64,
  type Baseline, type Candidate, type Incoming, type Origin } from './exchange-model.ts';
import { readBaseline, readManifest } from './exchange-package.ts';

interface Change extends ResearchAsset {
  base?: Baseline;
  path?: string;
  sha256?: string;
}
interface Changes extends Origin { schema: 'mcs-research-changes/1'; changes: Change[] }
export type LocalFile = { path: string; file: Blob; type?: string };

function readChanges(files: ExchangeFiles, origin?: Origin) {
  const data = files.get('changes.json');
  if (!data) return;
  const record: Changes = parseJson(data, 'changes.json');
  check(record?.schema === 'mcs-research-changes/1' && Array.isArray(record.changes)
    && record.changes.length <= exchangeLimits.assets, '变更清单无效', 'Invalid changes.json');
  const source = originOf(record);
  check(!origin || source.projectId === origin.projectId && source.revision === origin.revision && source.questionId === origin.questionId,
    '变更清单的研究、问题或起始版本不匹配', 'Study, question or revision mismatch in changes.json');
  return record;
}

async function changeCandidate(change: Change, files: ExchangeFiles, used: Set<string>, baseline: Map<string, string>) {
  check(change && typeof change === 'object', '变更条目缺失', 'Missing change entry');
  const { base, path, sha256 } = change;
  check(base === undefined || base && isKey(base.key) && base.key.split('@')[0] === change.id && isHash(base.sha256)
    && (!baseline.size || baseline.get(base.key) === base.sha256), '变更起始版本或摘要不符', 'Changed asset has an invalid baseline');
  let body = change.body;
  if (path !== undefined) {
    check(safePath(path) && /\.(md|txt)$/i.test(path) && !used.has(path) && body === undefined,
      '变更须单独指定正文或未占用的文本路径', 'Use either body or a distinct text file', path);
    used.add(path);
    const bytes = files.get(path);
    check(bytes, '缺少变更文件', 'Missing change file', path);
    check(sha256 === undefined || isHash(sha256) && await digest(bytes) === sha256, '变更文件摘要不符', 'Change digest mismatch', path);
    body = decode(bytes, path);
  } else {
    check(typeof body === 'string' && (sha256 === undefined || isHash(sha256) && await digest(body) === sha256),
      '变更正文或摘要无效', 'Invalid inline body or digest');
  }
  const asset = portableAsset({ ...change, body });
  return { asset, path: path ?? 'changes.json', base };
}

async function looseCandidate(path: string, bytes: Bytes, mime = ''): Promise<Candidate> {
  const name = path.split('/').pop()!;
  const text = /\.(md|markdown|txt)$/i.test(name);
  const hash = await digest(bytes);
  const id = 'local-' + (await digest(path + '\n' + hash)).slice(0, 24);
  const body = text ? decode(bytes, path) : '';
  const title = body.match(/^#\s+([^\r\n]{1,200})$/m)?.[1]?.trim() || name;
  const asset: ResearchAsset = {
    id, version: '1', title, body, refs: [], kind: text ? 'note' : 'file', evidence: 'NOT-CLAIMED',
  };
  if (!text) asset.file = { name, mime: mime || 'application/octet-stream', base64: toBase64(bytes) };
  return { asset: portableAsset(asset), path, unpaired: true };
}

async function fingerprint(files: ExchangeFiles) {
  const hashes = [];
  for (const path of [...files.keys()].sort()) hashes.push([path, await digest(files.get(path)!)]);
  return digest(JSON.stringify(hashes));
}

export async function readResearchPackage(file: Blob): Promise<ResearchSnapshot> {
  const files = await unpackZip(file);
  const manifest = await readManifest(files);
  check(manifest, '请选择带 manifest.json 的原始研究包', 'Expected an original research ZIP with manifest.json');
  const used = new Set<string>();
  const { candidates } = await readBaseline(files, manifest, true, used);
  check(used.size === files.size, '原包包含额外文件，请改用变更预览', 'Additional files found. Open the changes preview instead');
  const assets = candidates.map(item => item.asset!);
  return selectResearchScope({ schema: 'mcs-research/1', ...originOf(manifest), assets }, assets.map(assetKey));
}

async function readIncoming(files: ExchangeFiles, looseTypes?: Map<string, string>): Promise<Incoming> {
  const manifest = await readManifest(files);
  check(manifest || !files.has('manifest.sha256'), '缺少研究包清单', 'Missing manifest.json');
  const used = new Set<string>();
  const { candidates, warnings } = manifest ? await readBaseline(files, manifest, false, used) : { candidates: [] as Candidate[], warnings: [] as string[] };
  const changes = readChanges(files, manifest);
  const origin = manifest ? originOf(manifest) : changes ? originOf(changes) : undefined;
  if (changes) {
    used.add('changes.json');
    const baselines = new Map(manifest?.assets.map(a => [assetKey(a), a.sha256]));
    for (const change of changes.changes) {
      const row = await changeCandidate(change, files, used, baselines);
      const key = assetKey(row.asset);
      const original = candidates.findIndex(item => item.base?.key === key && item.originalPath);
      if (original < 0) candidates.push(row);
      else {
        const prior = candidates[original];
        check(row.base?.key === key && (!prior.asset || await assetDigest(prior.asset) === row.base.sha256),
          '同一资产有多份改稿，请分别使用新版本', 'Multiple edits to one revision. Use distinct new versions', key);
        candidates[original] = row;
      }
    }
  }
  for (const [path, bytes] of files) {
    if (used.has(path)) continue;
    if (looseTypes || /\.(md|markdown)$/i.test(path) && !/^prompts\//i.test(path)) {
      candidates.push(await looseCandidate(path, bytes, looseTypes?.get(path)));
    } else warnings.push(path);
  }
  check(candidates.length && candidates.length <= exchangeLimits.assets,
    '没有可读取的研究材料，或超出 360 项上限', 'No readable research assets or more than 360 entries');
  const keys = new Set<string>();
  for (const { asset } of candidates) if (asset) {
    check(!keys.has(assetKey(asset)), '变更条目版本重复', 'Duplicate incoming revision', assetKey(asset));
    check(origin?.questionId !== assetKey(asset) || asset.kind === 'question', '问题引用类型不符', 'Invalid question reference');
    keys.add(assetKey(asset));
  }
  return { origin, candidates, warnings, fingerprint: await fingerprint(files) };
}

export const openResearchZip = async (file: Blob) => readIncoming(await unpackZip(file));

/** Explicit file selection may include non-text data. Never interpret or execute it. */
export async function openResearchFiles(sources: LocalFile[]) {
  const types = new Map<string, string>(), files: ExchangeFiles = new Map();
  let total = 0;
  for (const source of sources) {
    const path = safePath(source.path.normalize('NFC'));
    check(!files.has(path), '所选文件重名，请分批导入', 'Duplicate file name. Import separately', path);
    checkSize(source.file.size, total += source.file.size, files.size + 1);
    types.set(path, source.type || source.file.type);
    files.set(path, new Uint8Array(await source.file.arrayBuffer()));
  }
  return readIncoming(files, types);
}

export const isAttachment = (asset: ResearchAsset) => asset.kind === 'file' || asset.file !== undefined;

/** Resolve the exact selection again, without re-running a search or widening it
 * if the source was reordered, grew or acquired a new attachment after preview. */
export function localStudySubset(source: ResearchSnapshot, questionId: string, selected: readonly ResearchAsset[]): ResearchSnapshot {
  const approved = new Map(selected.map(a => [assetKey(a), a]));
  check(approved.size && approved.size <= exchangeLimits.assets,
    '请分批选择，每批 1 至 360 项', 'Select 1 to 360 assets per batch');
  const assets = source.assets.filter(a => approved.has(assetKey(a)));
  check(new Set(assets.map(assetKey)).size === approved.size,
    '所选版本已变化，请重新列出本机研究', 'Selected revisions changed. Refresh the study list');
  for (const asset of assets) {
    const original = approved.get(assetKey(asset))!;
    check(!isAttachment(asset) || isAttachment(original) && asset.file?.name === original.file?.name
      && asset.file?.base64 === original.file?.base64,
      '所选条目的附件已变化，请重新列出研究并确认附件', 'Attachment changed. Refresh the study list and choose the file explicitly');
  }
  const { schema, projectId, revision, title } = source;
  return { schema, projectId, revision, title, assets, questionId: approved.has(questionId) ? questionId : '' };
}

export async function openResearchSnapshot(snapshot: ResearchSnapshot): Promise<Incoming> {
  const copy = selectResearchScope(snapshot, snapshot.assets.map(assetKey));
  return { origin: originOf(copy), candidates: copy.assets.map(asset => ({ asset, path: assetPath(asset) })),
    warnings: [], fingerprint: await digest(JSON.stringify(copy)) };
}

export interface ReadDirectory {
  kind: 'directory';
  name: string;
  values(): AsyncIterable<ReadDirectory | { kind: 'file'; name: string; getFile(): Promise<File> }>;
  queryPermission?(options: { mode: 'read' }): Promise<string>;
  requestPermission?(options: { mode: 'read' }): Promise<string>;
}

/** Only read Markdown, control files and files explicitly named by those manifests. */
export async function openResearchDirectory(dir: ReadDirectory): Promise<Incoming> {
  const options = { mode: 'read' } as const;
  if (dir.queryPermission && await dir.queryPermission(options) !== 'granted') {
    check(await dir.requestPermission?.(options) === 'granted', '读取权限已失效，请重新选择目录', 'Read permission expired. Choose the directory again');
  }
  const available = new Map<string, () => Promise<File>>();
  let visited = 0;
  async function walk(current: ReadDirectory, prefix: string) {
    for await (const entry of current.values()) {
      check(++visited <= 5000, '目录过大，请选择更小的研究目录', 'Too many entries. Choose a smaller working directory');
      if (entry.name.startsWith('.') || /^(node_modules|__MACOSX)$/i.test(entry.name)) continue;
      check(!entry.name.includes('/'), '目录项无效', 'Invalid directory entry');
      const path = safePath(prefix + entry.name.normalize('NFC'));
      if (entry.kind === 'directory') await walk(entry, path + '/');
      else {
        check(!available.has(path), '重复的文件路径', 'Duplicate file path', path);
        available.set(path, () => entry.getFile());
      }
    }
  }
  await walk(dir, '');
  return readDirectoryIndex(available);
}

/** Directory uploads grant a snapshot of relative File entries, never a handle.
 * Apply exactly the same selection rules and byte limits as a linked folder. */
export function openFolderSelection(entries: readonly File[]) {
  check(entries.length>0&&entries.length<=5000, '请选择较小的非空目录', 'Choose a smaller, non-empty folder');
  const available = new Map<string, () => Promise<File>>();
  const root=entries[0].webkitRelativePath.split('/')[0];
  const folders=new Set<string>();
  for(const file of entries){
    const [top,...parts]=file.webkitRelativePath.split('/');
    check(root&&root===top&&parts.length&&parts.at(-1)===file.name,
      '目录项无效，请重新选择同一目录', 'Invalid relative entry. Choose the same folder again');
    if(parts.some(p=>p.startsWith('.')||/^(node_modules|__MACOSX)$/i.test(p)))continue;
    const path=safePath(parts.join('/').normalize('NFC'));
    const segments=path.split('/');
    for(let i=1;i<segments.length;i++)folders.add(segments.slice(0,i).join('/'));
    check(!available.has(path), '重复的文件路径', 'Duplicate file path', path);
    available.set(path,async()=>file);
    check(available.size+folders.size<=5000,'目录过大，请选择更小的研究目录','Too many entries. Choose a smaller working directory');
  }
  for(const folder of folders)check(!available.has(folder),'目录与文件同名','A directory and file share a path');
  return readDirectoryIndex(available);
}

async function readDirectoryIndex(available: Map<string, () => Promise<File>>) {
  const files: ExchangeFiles = new Map();
  let total = 0;
  async function load(path: string) {
    if (files.has(path)) return;
    const get = available.get(path);
    if (!get) return;
    const blob = await get();
    checkSize(blob.size, total += blob.size, files.size + 1);
    files.set(path, new Uint8Array(await blob.arrayBuffer()));
  }
  for (const path of ['manifest.json', 'manifest.sha256', 'changes.json']) await load(path);
  const manifest = await readManifest(files);
  for (const record of manifest?.files ?? []) await load(record.path);
  const changes = readChanges(files, manifest);
  for (const change of changes?.changes ?? []) if (change?.path && /\.(md|txt)$/i.test(change.path)) await load(safePath(change.path));
  for (const path of available.keys()) if (/\.(md|markdown)$/i.test(path) && !/^prompts\//i.test(path)) await load(path);
  return readIncoming(files);
}
