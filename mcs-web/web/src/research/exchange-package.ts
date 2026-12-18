import { assetKey, assetPath, type ResearchAsset, type ResearchSnapshot } from './assets.ts';
import { check, checkSize, decode, digest, encode, exchangeLimits, packZip, safePath, type Bytes, type ExchangeFiles } from './exchange-archive.ts';
import { assetDigest, dependencyGaps, fromBase64, isHash, originOf, parseJson, portableAsset, selectResearchScope,
  toBase64, verifyPortable, verifyPromptText, type Candidate, type Origin } from './exchange-model.ts';

interface RecordFile { path: string; bytes: number; sha256: string }
interface AssetRecord extends Omit<ResearchAsset, 'body' | 'data' | 'file'> {
  path: string;
  sha256: string;
  dataPath?: string;
  file?: { path: string; name: string; mime: string };
}
interface Manifest extends Origin {
  schema: 'mcs-research-package/1';
  assets: AssetRecord[];
  files: RecordFile[];
  missing: Record<string, string[]>;
}
export interface PackageOptions { promptFiles?: Record<string, string>; locale?: 'zh' | 'en' }

const promptPath = /^prompts\/[a-z0-9][a-z0-9_.-]*\.md$/i;
const marker = /^<!-- mcs-asset: ([A-Za-z0-9_.:-]+@[A-Za-z0-9_.:-]+) -->\r?\n(?:\r?\n)?/;
const jsonBytes = (value: unknown) => encode(JSON.stringify(value, null, 2) + '\n');
const stem = (path: string) => path.slice('assets/'.length, -3);
const label = (s: string) => s.replace(/[\\[\]<>*_`]/g, '\\$&').replace(/[\r\n]+/g, ' ');
const link = (title: string, path: string) => '[' + label(title) + '](<' + path + '>)';

function home(snapshot: ResearchSnapshot, manifest: Manifest, prompts: string[], locale?: string) {
  const t = (zh: string, en: string) => locale === 'en' ? en : zh;
  const { title, projectId, revision, questionId, assets, missing } = manifest;
  const index = new Map(assets.map(a => [assetKey(a), a]));
  const lines = [
    '# ' + label(title), '', label(projectId) + ' · ' + label(revision) + ' · [manifest.json](manifest.json)', '',
    t('先读问题和前提，再核对论证与算例，最后查看卡点。证据等级沿用原记录，文件摘要只检查内容一致性。请勿直接运行附件。',
      'Read the question and premises first, then check arguments and examples before reviewing blockers. Evidence labels are reported by the author. Digests only check integrity. Do not run attachments.'), '',
  ];
  if (questionId) {
    lines.push('## ' + t('当前问题', 'Active question'), '', link(index.get(questionId)!.title, index.get(questionId)!.path),
      '', snapshot.assets.find(a => assetKey(a) === questionId)!.body, '');
  }
  const sections = [
    [t('问题与前提', 'Questions and premises'), ['question', 'object', 'definition', 'assumption', 'theory']],
    [t('结论、论证与检验', 'Claims, arguments and tests'), ['claim', 'proof', 'counterexample', 'experiment']],
    [t('尝试、卡点与参考资料', 'Attempts, blockers and references'), ['attempt', 'literature', 'note', 'file']],
  ] as const;
  for (const [heading, kinds] of sections) {
    const group = assets.filter(a => (kinds as readonly string[]).includes(a.kind));
    if (!group.length) continue;
    lines.push('## ' + heading, '');
    for (const a of group) {
      const key = assetKey(a);
      lines.push('- ' + link(a.title, a.path) + ' · ' + key + ' · ' + a.kind + ' · ' + a.evidence);
      if (a.source) lines.push('  - ' + label(a.source));
      if (a.dataPath) lines.push('  - ' + link(t('复算数据', 'Replay data'), a.dataPath));
      if (a.file) lines.push('  - ' + link(a.file.name, a.file.path));
      if (a.refs.length) lines.push('  - ' + t('引用 ', 'References ') + a.refs.map(ref => {
        const target = index.get(ref);
        return target ? link(ref, target.path) : ref;
      }).join(' · '));
      if (missing[key]) lines.push('  - **' + t('不能独立复核，缺少 ', 'Independent review blocked by missing ') + missing[key].join(' · ') + '**');
    }
    lines.push('');
  }
  if (prompts.length) lines.push('## ' + t('任务提示词', 'Task prompts'), '', ...prompts.map(p => '- ' + link(p, p)), '');
  lines.push('## ' + t('怎样交回成果', 'Returning work'), '',
    t('保持原清单和摘要不变。可直接增加 Markdown 文件，或保留首行身份标记编辑、移动原稿。附上前提、量词、可复算输入和待核对项。普通手稿可在导入时配对。',
      'Leave the original manifest and checksum intact. Add Markdown files, or keep the first-line identity marker when editing or moving a draft. Include assumptions, quantifiers, replay inputs and unresolved checks. Plain drafts can be paired on import.'), '',
    t('只改正文或复算数据会解除两者的关联。若需交回可复算的新版本，请在 changes.json 的同一条目中给出新正文和对应的 data 对象。',
      'Editing an asset or its replay data detaches the pair. For a replayable revision supply both the revised text and its data object in one changes.json entry.'), '',
    t('也可在根目录新建 changes.json，和所列文件一起交回。下方是格式示例，请替换条目。修改已有资产时增加 base 对象，key 填原 id@version，sha256 填 manifest.assets 中原资产的 sha256。可选 sha256 字段校验新文件字节。所有交回材料均待复核。',
      'Alternatively, return a root changes.json and the listed files. Replace the example entry below. When revising an asset, add a base object with key set to the old id@version and sha256 copied from the original manifest.assets entry. An optional sha256 verifies the new file bytes. All returns require review.'), '',
    '```json', JSON.stringify({
      schema: 'mcs-research-changes/1', projectId, revision, questionId, title,
      changes: [{ id: 'result-1', version: '1', kind: 'note', title: t('成果标题', 'Result title'),
        path: 'result.md', refs: questionId ? [questionId] : [], evidence: 'NOT-CLAIMED', source: t('来源与定位', 'Source and locator') }],
    }, null, 2), '```', '');
  return lines.join('\n');
}

/** This API takes the already selected portable snapshot. No database lookup. */
export async function createResearchPackage(input: ResearchSnapshot, options: PackageOptions = {}) {
  const snapshot = selectResearchScope(input, input.assets.map(assetKey));
  check(snapshot.assets.length, '请先选择资产', 'Select at least one asset');
  const files: ExchangeFiles = new Map();
  let total = 0;
  function add(path: string, bytes: Bytes) {
    checkSize(bytes.length, total += bytes.length, files.size + 1);
    check(!files.has(path), '文件名重复', 'Duplicate path', path);
    files.set(path, bytes);
  }
  const manifest: Manifest = {
    schema: 'mcs-research-package/1', ...originOf(snapshot), assets: [], files: [],
    missing: Object.fromEntries(dependencyGaps(snapshot.assets, exchangeLimits.file)),
  };
  for (const asset of snapshot.assets) {
    const { body, data, file, ...fields } = asset;
    const path = assetPath(asset);
    verifyPortable(body, path);
    verifyPortable(asset.title, path);
    const record: AssetRecord = { ...fields, path, sha256: await assetDigest(asset) };
    add(path, encode('<!-- mcs-asset: ' + assetKey(asset) + ' -->\n\n' + body));
    if (data !== undefined) {
      record.dataPath = 'data/' + stem(path) + '.json';
      verifyPortable(data, record.dataPath);
      add(record.dataPath, jsonBytes(data));
    }
    if (file) {
      record.file = { name: file.name, mime: file.mime, path: 'attachments/' + stem(path) + '/' + file.name };
      add(record.file.path, fromBase64(file.base64));
    }
    manifest.assets.push(record);
  }
  const prompts = Object.entries(options.promptFiles ?? {});
  for (const [path, text] of prompts) {
    check(promptPath.test(path), '提示词须使用 prompts/ 下的英文 Markdown 文件名', 'Expected a named Markdown prompt under prompts/');
    verifyPromptText(text, path);
    add(path, encode(text));
  }
  add('README.md', encode(home(snapshot, manifest, prompts.map(([path]) => path), options.locale)));
  for (const [path, bytes] of files) manifest.files.push({ path, bytes: bytes.length, sha256: await digest(bytes) });
  const json = jsonBytes(manifest);
  add('manifest.json', json);
  add('manifest.sha256', encode(await digest(json) + '  manifest.json\n'));
  return packZip(files);
}

export async function readManifest(files: ExchangeFiles): Promise<Manifest | undefined> {
  const json = files.get('manifest.json');
  if (!json) return;
  const checksum = files.get('manifest.sha256');
  check(checksum && decode(checksum).trim() === await digest(json) + '  manifest.json',
    '清单摘要缺失或不匹配，请保留原始清单', 'Missing or mismatched manifest checksum. Keep the original manifest');
  const manifest: Manifest = parseJson(json, 'manifest.json');
  check(manifest?.schema === 'mcs-research-package/1' && Array.isArray(manifest.assets)
    && manifest.assets.length && manifest.assets.length <= exchangeLimits.assets && Array.isArray(manifest.files)
    && manifest.files.length <= exchangeLimits.files && manifest.missing && typeof manifest.missing === 'object',
    '研究包清单无效', 'Invalid research package manifest');
  originOf(manifest);
  const declared = new Set<string>(), required = new Set(['README.md']), keys = new Set<string>();
  for (const f of manifest.files) {
    check(f && safePath(f.path) && !declared.has(f.path) && isHash(f.sha256) && Number.isSafeInteger(f.bytes)
      && f.bytes >= 0 && f.bytes <= exchangeLimits.file, '清单的文件记录无效或重复', 'Invalid or duplicate file record');
    declared.add(f.path);
  }
  for (const a of manifest.assets) {
    check(a && isHash(a.sha256) && a.path === assetPath(portableAsset({ ...a, body: '', file: undefined }))
      && !keys.has(assetKey(a)), '清单的资产路径或标识无效', 'Invalid manifest asset path or identity');
    keys.add(assetKey(a));
    required.add(a.path);
    if (a.dataPath !== undefined) {
      check(a.dataPath === 'data/' + stem(a.path) + '.json', '数据引用无效', 'Invalid data reference');
      required.add(a.dataPath);
    }
    if (a.file !== undefined) {
      check(a.file && a.file.path === 'attachments/' + stem(a.path) + '/' + a.file.name && typeof a.file.name === 'string'
        && !a.file.name.includes('/'), '附件引用无效', 'Invalid attachment reference');
      required.add(a.file.path);
    }
  }
  check([...required].every(path => declared.has(path)) && [...declared].every(path => required.has(path) || promptPath.test(path)),
    '清单引用与文件表不一致', 'Manifest references do not match the file list');
  check(!manifest.questionId || manifest.assets.some(a => assetKey(a) === manifest.questionId && a.kind === 'question'),
    '问题引用无效', 'Invalid question reference');
  const missing = Object.fromEntries(dependencyGaps(manifest.assets.map(a => ({ ...a, body: '', file: undefined })), exchangeLimits.file));
  check(JSON.stringify(missing) === JSON.stringify(manifest.missing), '缺失依赖记录不一致', 'Inconsistent missing dependency report');
  return manifest;
}

export async function readBaseline(files: ExchangeFiles, manifest: Manifest, strict: boolean, used: Set<string>) {
  used.add('manifest.json');
  used.add('manifest.sha256');
  const mismatches = new Set<string>();
  for (const f of manifest.files) {
    used.add(f.path);
    const bytes = files.get(f.path);
    if (!bytes || bytes.length !== f.bytes || await digest(bytes) !== f.sha256) {
      check(!strict, '文件缺失或摘要不符，请在变更预览中查看', 'Missing file or checksum mismatch. Use the changes preview', f.path);
      mismatches.add(f.path);
    }
  }
  const marked = new Map<string, string[]>();
  for (const [path, bytes] of files) {
    if (!used.has(path) && /\.md$/i.test(path)) {
      const key = decode(bytes, path).match(marker)?.[1];
      if (key) marked.set(key, [...(marked.get(key) ?? []), path]);
    }
  }
  const candidates: Candidate[] = [];
  for (const record of manifest.assets) {
    const { path, file, dataPath } = record, key = assetKey(record);
    const base = { key, sha256: record.sha256 };
    const moves = marked.get(key);
    const found = files.has(path) ? path : moves?.length === 1 ? moves[0] : undefined;
    const content = found ? decode(files.get(found)!, found) : '';
    const header = content.match(marker);
    if (!found || header?.[1] !== key || file && !files.has(file.path) || dataPath && !files.has(dataPath)) {
      check(!strict, '资产身份或文件缺失', 'Missing asset identity or file', path);
      if (found && header?.[1] !== key) used.delete(found); // Preserve the unmatched draft separately.
      candidates.push({ base, path, originalPath: path });
      continue;
    }
    used.add(found);
    const asset = portableAsset({ ...record, body: content.slice(header[0].length),
      data: dataPath ? parseJson(files.get(dataPath)!, dataPath) : undefined,
      file: file ? { ...file, base64: toBase64(files.get(file.path)!) } : undefined });
    const matches = await assetDigest(asset) === base.sha256;
    if (![path, file?.path, dataPath].some(p => p && mismatches.has(p))) {
      check(matches, '资产内容与清单不符', 'Asset digest mismatch', path);
    }
    if (found !== path && matches) mismatches.delete(path);
    // Separate prose and replay data form one immutable revision. An edit
    // to either file cannot establish that the pair still describes the
    // same mathematical input. Accept the text but never execute stale JSON.
    const detachedData = !matches && !!dataPath;
    if (detachedData) {
      const changed = await assetDigest(asset);
      delete asset.data;
      asset.evidence = 'NOT-CLAIMED';
      asset.source = [asset.source, '正文与复算数据待配对 / Replay data detached · ' + changed].filter(Boolean).join(' · ');
    }
    candidates.push({ asset, path: found, originalPath: path, base, ...(detachedData ? { detachedData } : {}) });
  }
  return { candidates, warnings: [...mismatches] };
}
