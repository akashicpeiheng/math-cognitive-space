// The file-system boundary stays out of the in-browser parser and proof search.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
export * from './portable-codec.mjs';

/**
 * 文件字节的 sha256（不带前缀）——与 `kernel.file_hash()` 同口径。
 *
 * 用同步读：调用点（检查器文件哈希、证书输入哈希）都在同步路径上，
 * 而且文件只有几百 KB，为了一个哈希把整条链改成 Promise 不划算。
 */
export function fileHash(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}
