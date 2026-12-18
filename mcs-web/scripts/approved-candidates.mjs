// 候选包以 Git 目录树为不可变版本。公开副本没有 .git 时也能离线验证原包。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const candidateRoot = 'mcs-content/candidates';
const oid = /^[0-9a-f]{40}$/;
const policyPath = 'mcs-web/scripts/candidate-allowlist.json';

function stat(path) {
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (info?.isSymbolicLink()) throw new Error('拒绝导出符号链接或目录联接：' + path);
  return info;
}

function readPolicy(root) {
  const file = join(root, policyPath);
  if (!stat(file)?.isFile()) throw new Error('缺少候选包白名单 ' + policyPath);
  const policy = JSON.parse(readFileSync(file, 'utf8'));
  if (policy?.schema !== 1 || !Array.isArray(policy.packages)) throw new Error('候选包白名单格式错误');
  const seen = new Set();
  for (const item of policy.packages) {
    if (!item || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(item.id) ||
        seen.has(item.id) || typeof item.commit !== 'string' || !oid.test(item.commit) ||
        typeof item.tree !== 'string' || !oid.test(item.tree)) throw new Error('候选包白名单条目无效或重复');
    seen.add(item.id);
  }
  return policy.packages;
}

// 只允许数据文件和普通目录。用 Git 原生的字节顺序、模式和长度重算树，
// 避免调用 git add、修改索引，或让换行转换与本机 Git 配置改变批准版本。
function hashObject(kind, bytes) {
  return createHash('sha1').update(kind + ' ' + bytes.length + '\0').update(bytes).digest('hex');
}

function scan(dir, prefix, files) {
  const entries = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const info = stat(path);
    if (info.isDirectory()) {
      const hash = scan(path, prefix + name + '/', files);
      if (hash) entries.push({name, hash, directory:true});
    } else if (info.isFile()) {
      const data = readFileSync(path);
      const hash = hashObject('blob', data);
      files.set(prefix + name, {hash, data});
      entries.push({name, hash, directory:false});
    } else throw new Error('候选目录包含特殊文件：' + prefix + name);
  }
  if (!entries.length) return null;
  const key = entry => Buffer.from(entry.name + (entry.directory ? '/' : ''));
  const bytes = entries.sort((a,b) => Buffer.compare(key(a), key(b))).flatMap(entry => [
    Buffer.from((entry.directory ? '40000 ' : '100644 ') + entry.name + '\0'),
    Buffer.from(entry.hash, 'hex'),
  ]);
  return hashObject('tree', Buffer.concat(bytes));
}

function git(repo, args, input) {
  return execFileSync('git', ['--no-optional-locks', '--no-replace-objects', '-C', repo, ...args], {
    // Deny every transport even on older Git releases that can lazily fetch.
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' },
    input, stdio: ['pipe','pipe','pipe'], maxBuffer: 256 * 1024 * 1024,
  });
}

function approvedFiles(root, item, local) {
  const prefix = candidateRoot + '/' + item.id;
  const repos = [join(root, '_ops/publish/math-cognitive-space'), root];
  const repo = repos.find(dir => {
    if (!stat(join(dir, '.git'))) return false;
    try {
      return git(dir, ['rev-parse', '--verify', item.commit + ':' + prefix]).toString().trim() === item.tree;
    } catch { return false; }
  });
  if (!repo) throw new Error('找不到已批准的候选版本：' + prefix + ' @ ' + item.tree);
  const files = new Map();
  const missing = new Set();
  for (const line of git(repo, ['ls-tree', '-rz', item.tree]).toString().split('\0')) {
    if (!line) continue;
    const match = /^100644 blob ([0-9a-f]{40})\t(.+)$/.exec(line);
    if (!match) throw new Error('批准版本含非普通文件：' + prefix);
    const [,hash,path] = match;
    const current = local.get(path);
    if (current?.hash === hash) files.set(path, current);
    else {
      files.set(path, {hash});
      missing.add(hash);
    }
  }
  // 一次读取所需的原始对象，避免逐个启动 Git 进程。相同内容可安全复用。
  if (missing.size) {
    const batch = git(repo, ['cat-file', '--batch'], [...missing].join('\n') + '\n');
    let at = 0;
    const blobs = new Map();
    for (const hash of missing) {
      const end = batch.indexOf(10, at);
      const [id, type, length] = batch.toString('ascii', at, end).split(' ');
      const data = batch.subarray(end + 1, end + 1 + Number(length));
      if (id !== hash || type !== 'blob' || hashObject('blob', data) !== hash)
        throw new Error('候选内容校验失败：' + prefix + ' @ ' + hash);
      blobs.set(hash, data);
      at = end + 2 + Number(length);
    }
    for (const file of files.values()) file.data ??= blobs.get(file.hash);
  }
  return files;
}

export function selectCandidates(root) {
  const policy = readPolicy(root);
  const dir = join(root, candidateRoot);
  stat(join(root, 'mcs-content'));
  const names = stat(dir) ? readdirSync(dir) : [];
  for (const name of names) stat(join(dir, name));
  const skipped = names.filter(name => !policy.some(item => item.id === name)).sort();
  const packages = [], selected = [];
  for (const item of policy) {
    const folder = join(dir, item.id);
    const local = new Map();
    const current = stat(folder)?.isDirectory() && scan(folder, '', local) === item.tree;
    const approved = current ? local : approvedFiles(root, item, local);
    if (!approved.size) throw new Error('已批准候选包为空：' + item.id);
    for (const [path, file] of approved) {
      const parts = path.split('/');
      if (parts.some(s => !s || s.startsWith('.') || /[:\\\x00-\x1f]/.test(s) ||
          ['runtime','tmp','node_modules','credentials.json','config.local.json'].includes(s) ||
          /\.(?:sqlite3(?:-shm|-wal)?|log|pid|pyc)$/.test(s))) throw new Error('不允许的候选包路径：' + path);
      selected.push({path: candidateRoot + '/' + item.id + '/' + path, data: file.data});
    }
    const changes = [...new Set([...approved.keys(), ...local.keys()])]
      .filter(path => approved.get(path)?.hash !== local.get(path)?.hash).sort();
    packages.push({...item, files: approved.size, source: current ? 'verified-copy' : 'pinned-git', changes});
  }
  return { files: selected, report: { packages, skipped } };
}
