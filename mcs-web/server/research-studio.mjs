/** Stateless local bridge. Only the fixed workspace worker is executable.
 * Input bytes travel by pipe. A child never receives credentials or a user path.
 */
import { spawn } from 'node:child_process';
import { dirname, join, delimiter } from 'node:path';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { McsError, CODES } from '../shared/errors.mjs';

const bad = (message, status = 400) => new McsError(status === 429 ? CODES.RESOURCE_EXHAUSTED : CODES.BAD_REQUEST, message, status);
let active = 0;

function terminate(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform !== 'win32' && child.pid) {
    try { process.kill(-child.pid, 'SIGKILL'); return; } catch { /* already closed */ }
  }
  child.kill('SIGKILL');
}

async function work(root, job, scratch, res) {
  const payload = JSON.stringify(job);
  if (!payload || Buffer.byteLength(payload) > 116 * 1024 * 1024) throw bad('请缩小取材范围。', 413);
  const worker = join(root, 'mcs-foundations', 'book', 'tools', 'studio.py');
  const win = process.platform === 'win32';
  const env = {
    ...Object.fromEntries(['HOME','USERPROFILE','SYSTEMROOT','LANG','LC_ALL','LOCALAPPDATA','DEVELOPER_DIR']
      .filter(k => process.env[k]).map(k => [k, process.env[k]])),
    PATH: dirname(process.execPath) + delimiter + process.env.PATH,
    TMPDIR: scratch, TMP: scratch, TEMP: scratch,
  };
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.MCS_WEB_PYTHON || (win ? 'python' : 'python3'), ['-E', '-s', '-B', '-X', 'utf8', worker, 'request'], {
      cwd: root, windowsHide: true, env, detached: !win, stdio: ['pipe', 'pipe', 'ignore'],
    });
    const chunks = [];
    let size = 0, failure;
    const stop = message => { failure ||= message; terminate(child); };
    const disconnected = () => stop('已中止本机处理。');
    res.once('close', disconnected);
    if (res.destroyed) disconnected();
    const timer = setTimeout(() => stop('处理超时，请减少页数或关闭图像复核。'), 150000);
    child.on('error', () => { failure = '找不到本机处理程序，请确认 Python 3.10 或更高版本可用。'; });
    child.stdin.on('error', () => {/* child close reports failure */});
    child.stdout.on('data', b => {
      if (failure) return;
      size += b.length;
      if (size > 48 * 1024 * 1024) stop('预览过大，请按节处理。');
      else chunks.push(b);
    });
    child.on('close', code => {
      clearTimeout(timer);
      res.removeListener('close', disconnected);
      if (code || failure) return reject(bad(failure || '本机程序暂不可用，请确认完整工作区和 Python 环境。', 503));
      try {
        const reply = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (reply.ok === true) resolve(reply.result);
        else reject(bad(reply.error || '核对未通过。'));
      } catch { reject(bad('本机程序未给出有效结果。')); }
    });
    child.stdin.end(payload);
  });
}

export async function runStudio(root, job, res) {
  if (!job || typeof job !== 'object' || typeof job.op !== 'string') throw bad('未指定本机操作。');
  if (active >= 3) throw bad('本机正在处理其他材料，请稍后再试。', 429);
  // Reserve before the first await. Concurrent requests can all enter while mkdtemp is pending.
  active++;
  try {
    const scratch = await mkdtemp(join(tmpdir(), 'mcs-local-intake-'));
    try { return await work(root, job, scratch, res); }
    finally { await rm(scratch, { recursive: true, force: true }); }
  } finally { active--; }
}

export async function localBook(root, key, res) {
  const file = key === 'book' ? 'MCS.pdf' : 'MCS-practice.pdf';
  let bytes;
  try { bytes = await readFile(join(root, 'mcs-foundations', 'book', 'output', file)); }
  catch { throw bad('该本机版本尚未生成。',404); }
  res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': bytes.length,
    'Content-Disposition': 'inline; filename="' + file + '"', 'Cache-Control': 'private, no-store' });
  res.end(bytes);
}
