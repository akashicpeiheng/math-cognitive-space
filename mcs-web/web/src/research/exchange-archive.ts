import { Inflate, zipSync } from 'fflate';

const MiB = 1024 * 1024;
export const exchangeLimits = { archive: 52 * MiB, total: 48 * MiB, file: 12 * MiB, files: 768, assets: 360, depth: 12 };
export type Bytes = Uint8Array<ArrayBuffer>;
export type ExchangeFiles = Map<string, Bytes>;
export const encode = (value: string) => new TextEncoder().encode(value);
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export class ExchangeError extends Error {
  zh: string;
  constructor(zh: string, en: string, path = '') {
    super(en + (path ? ' · ' + path : ''));
    this.zh = zh + (path ? ' · ' + path : '');
  }
}
export function check(ok: unknown, zh: string, en: string, path = ''): asserts ok {
  if (!ok) throw new ExchangeError(zh, en, path);
}

export function decode(bytes: Bytes, path = '') {
  try { return decoder.decode(bytes); }
  catch { throw new ExchangeError('文件须使用 UTF-8', 'Expected UTF-8 text', path); }
}
export async function digest(value: Bytes | string) {
  const hash = await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encode(value) : value);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

export function safePath(path: string) {
  check(typeof path === 'string' && path.length <= 768 && path === path.normalize('NFC')
    && !/[\x00-\x1f\x7f\\:*?"<>|\u202a-\u202e\u2066-\u2069\ufeff]/.test(path)
    && !/%(?:2e|2f|5c|00)/i.test(path)
    && path.split('/').length <= exchangeLimits.depth
    && path.split('/').every(part => part && !part.startsWith('.') && !/[. ]$/.test(part)
      && part.trim() === part && encode(part).length <= 255
      && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)),
    '路径无效，请检查相对路径、文件名和长度', 'Unsafe or unsupported relative path');
  return path;
}

export function checkSize(size: number, total: number, count: number) {
  check(size <= exchangeLimits.file && total <= exchangeLimits.total && count <= exchangeLimits.files,
    '超出容量限制。单个文件 12 MiB，合计 48 MiB，最多 768 项', 'Limit exceeded. Up to 12 MiB per file, 48 MiB total and 768 entries');
}

export function packZip(files: ExchangeFiles) {
  const names = new Set<string>();
  let total = 0;
  for (const [path, value] of files) {
    const name = safePath(path).toLowerCase();
    check(!names.has(name), '文件名重复或仅大小写不同', 'Duplicate or case-colliding path', path);
    names.add(name);
    checkSize(value.length, total += value.length, names.size);
  }
  const data = zipSync(Object.fromEntries(files), { level: 4, mtime: new Date(2000, 0, 1) });
  return new Blob([data], { type: 'application/zip' });
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; ++i) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n;
});
function crc32(data: Bytes) {
  let crc = -1;
  for (const b of data) crc = (crc >>> 8) ^ crcTable[(crc ^ b) & 255];
  return (crc ^ -1) >>> 0;
}
function validZip(ok: unknown): asserts ok {
  check(ok, 'ZIP 损坏或格式不支持，请使用普通 ZIP（存储或 Deflate）', 'Invalid or unsupported ZIP. Use a standard stored or Deflate archive');
}

// Bound actual output even if a header understates the expanded length.
function inflate(data: Bytes, size: number) {
  const out = new Uint8Array(size);
  let offset = 0;
  const stream = new Inflate(chunk => {
    validZip(offset + chunk.length <= size);
    out.set(chunk, offset);
    offset += chunk.length;
  });
  for (let i = 0; i < data.length; i += 4096) stream.push(data.subarray(i, i + 4096), i + 4096 >= data.length);
  validZip(offset === size && data.length > 0);
  return out;
}

// Check both headers before trusting a name. A name-keyed unzip result would
// already have lost duplicate entries, local header differences and CRCs.
function unpack(bytes: Bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u16 = (i: number) => view.getUint16(i, true);
  const u32 = (i: number) => view.getUint32(i, true);
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557) && u32(end) !== 0x06054b50) --end;
  validZip(end >= 0 && u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length && !u32(end + 4));
  const count = u16(end + 10), central = u32(end + 16);
  validZip(count && count === u16(end + 8) && central + u32(end + 12) === end);
  checkSize(0, 0, count);
  let pos = central, total = 0;
  const files: ExchangeFiles = new Map(), seen = new Set<string>(), folders = new Set<string>();
  const ranges: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    validZip(u32(pos) === 0x02014b50 && !u16(pos + 34));
    const flags = u16(pos + 8), method = u16(pos + 10), crc = u32(pos + 16);
    const packed = u32(pos + 20), size = u32(pos + 24), local = u32(pos + 42);
    const nameEnd = pos + 46 + u16(pos + 28);
    const name = decode(bytes.subarray(pos + 46, nameEnd));
    const mode = u16(pos + 40) & 0xf000;
    validZip((mode === 0 || mode === 0x8000 || mode === 0x4000 && name.endsWith('/'))
      && !(flags & ~0x80e) && (method === 0 || method === 8)
      && u32(local) === 0x04034b50 && flags === u16(local + 6) && method === u16(local + 8));
    const localEnd = local + 30 + u16(local + 26);
    const start = localEnd + u16(local + 28);
    validZip(start + packed <= central && name === decode(bytes.subarray(local + 30, localEnd)));
    if (!(flags & 8)) validZip(crc === u32(local + 14) && packed === u32(local + 18) && size === u32(local + 22));
    ranges.push([local, start + packed]);
    pos = nameEnd + u16(pos + 30) + u16(pos + 32);
    checkSize(size, total += size, count);
    const dir = name.endsWith('/');
    // Finder adds these alongside the real entries. Never expose their contents.
    if (/^(?:__MACOSX\/)?(?:[^./][^/]*\/)*(?:\.DS_Store|\._[^/]+)$/.test(name)) continue;
    const path = safePath((dir ? name.slice(0, -1) : name).normalize('NFC'));
    const folded = path.toLowerCase();
    check(!seen.has(folded), 'ZIP 中的路径重复', 'Duplicate ZIP path', path);
    seen.add(folded);
    if (dir) { validZip(!size); folders.add(folded); continue; }
    const slice = bytes.subarray(start, start + packed);
    const value = method ? inflate(slice, size) : slice;
    validZip(value.length === size && crc32(value) === crc);
    files.set(path, value);
  }
  validZip(pos === end && files.size);
  ranges.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < ranges.length; i++) validZip(ranges[i - 1][1] <= ranges[i][0]);
  for (const name of seen) {
    const parts = name.split('/');
    while (parts.pop() && parts.length) validZip(!seen.has(parts.join('/')) || folders.has(parts.join('/')));
  }
  // A user may have compressed the enclosing directory on another machine.
  const prefix = files.keys().next().value!.split('/')[0] + '/';
  if ((files.has(prefix + 'manifest.json') || files.has(prefix + 'changes.json'))
      && [...files.keys()].every(path => path.startsWith(prefix))) {
    return new Map([...files].map(([path, bytes]) => [path.slice(prefix.length), bytes]));
  }
  return files;
}

export async function unpackZip(blob: Blob): Promise<ExchangeFiles> {
  check(blob.size <= exchangeLimits.archive, '压缩包上限为 52 MiB', 'ZIP limit is 52 MiB');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  try { return unpack(bytes); }
  catch (error) {
    if (error instanceof ExchangeError) throw error;
    throw new ExchangeError('ZIP 解压失败，请检查文件是否完整', 'Could not decompress ZIP. Check the file for damage');
  }
}
