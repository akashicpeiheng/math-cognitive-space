#!/usr/bin/env node
/**
 * 一键启动 / 更新本机 MCS 网站。
 *
 * 双击根目录的「启动MCS本地网站.command」或直接运行本脚本：
 * 1. 缺依赖时先 `npm install`；
 * 2. 每次重新构建前端（`npm run build`），让 `web/src` / `data` 的更新立刻生效；
 * 3. 如果本端口上已有**本工作区**的 MCS 服务，先停止它，让 `server/` 的更新也生效；
 * 4. 后台启动 `node server/index.mjs`，等待健康接口后打开浏览器；日志在 `runtime/server.*.log`。
 *
 * 用法：
 *   node scripts/open-local.mjs                 构建、重启并打开浏览器
 *   node scripts/open-local.mjs --no-open       只构建和启动，不开浏览器
 *   node scripts/open-local.mjs --no-build      跳过前端构建（保留当前 dist）
 *   node scripts/open-local.mjs stop            停止本机 MCS 服务（只停止本工作区的）
 *   node scripts/open-local.mjs --stop          同上
 *
 * 端口优先取 `MCS_WEB_PORT`，其次 `config.local.json` 的 `port`，默认 3784。
 * 这只管理**本机开发/预览服务**，不触碰公网部署。
 */

import { spawn, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const runtimeDir = join(root, 'runtime');
const args = new Set(process.argv.slice(2));
const stopMode = args.has('stop') || args.has('--stop');
const noOpen = args.has('--no-open') || process.env.MCS_LOCAL_NO_OPEN === '1';
const noBuild = args.has('--no-build');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));

function configuredPort() {
  const fromEnv = process.env.MCS_WEB_PORT;
  if (fromEnv) {
    const value = Number(fromEnv);
    if (Number.isInteger(value) && value > 0 && value < 65536) return value;
  }
  const file = join(root, 'config.local.json');
  if (existsSync(file)) {
    try {
      const value = Number(JSON.parse(readFileSync(file, 'utf8')).port);
      if (Number.isInteger(value) && value > 0 && value < 65536) return value;
    } catch {
      /* 配置损坏时由服务启动阶段报错；这里只负责优先用环境变量与合法端口。 */
    }
  }
  return 3784;
}

const port = configuredPort();
const origin = `http://127.0.0.1:${port}`;
const pidFile = join(runtimeDir, `local-server-${port}.pid`);

function run(command, commandArgs, { capture = false } = {}) {
  const result = spawnSync(command, commandArgs, capture
    ? { cwd: root, encoding: 'utf8' }
    : { cwd: root, stdio: 'inherit' });
  if (result.error) {
    console.error(`无法运行 ${command}：${result.error.message}`);
    return 1;
  }
  if (result.status !== 0 && capture) {
    process.stdout.write(result.stdout ?? '');
    process.stderr.write(result.stderr ?? '');
  }
  return result.status ?? 1;
}

function portOpen(targetPort) {
  return new Promise((resolveOpen) => {
    const socket = createConnection({ host: '127.0.0.1', port: targetPort });
    const finish = (value) => {
      socket.destroy();
      resolveOpen(value);
    };
    socket.setTimeout(800, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

async function fetchHealth() {
  try {
    const response = await fetch(`${origin}/api/v2/health`, {
      signal: AbortSignal.timeout(1500),
      headers: { accept: 'application/json' },
    });
    if (!response.ok) return null;
    const body = await response.json();
    const data = body?.data ?? body;
    if (body?.ok === false || data?.service !== 'mcs-web') return null;
    return data;
  } catch {
    return null;
  }
}

function processCommand(pid) {
  if (process.platform === 'darwin') {
    const result = spawnSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' });
    return typeof result.stdout === 'string' ? result.stdout.trim() : '';
  }
  if (process.platform === 'linux') {
    try {
      return readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ').trim();
    } catch {
      return '';
    }
  }
  return '';
}

function processCwd(pid) {
  if (process.platform === 'darwin') {
    const result = spawnSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8' });
    const output = typeof result.stdout === 'string' ? result.stdout : '';
    const line = output.split('\n').find((entry) => entry.startsWith('n'));
    return line ? line.slice(1) : '';
  }
  if (process.platform === 'linux') {
    try {
      return realpathSync(`/proc/${pid}/cwd`);
    } catch {
      return '';
    }
  }
  return '';
}

function readLocalPid() {
  try {
    const value = Number(readFileSync(pidFile, 'utf8').trim());
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeLocalPid(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  try {
    mkdirSync(runtimeDir, { recursive: true });
    writeFileSync(pidFile, `${pid}\n`);
  } catch {
    /* PID 文件只是辅助证据；健康接口仍能识别服务。 */
  }
}

function clearLocalPid() {
  try {
    unlinkSync(pidFile);
  } catch {
    /* 没有记录时不报错。 */
  }
}

/** 只把「从本工作区启动的 node server/index.mjs」认作自己的本地服务，避免误杀别的进程。 */
function ownsThisCheckout(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  if (readLocalPid() === pid) return true;
  const command = processCommand(pid);
  if (!command.includes('server/index.mjs')) return false;
  const cwd = processCwd(pid);
  if (!cwd) return false;
  try {
    return realpathSync(cwd) === realpathSync(root);
  } catch {
    return false;
  }
}

function tail(file, lines = 20) {
  try {
    return readFileSync(file, 'utf8').trim().split('\n').slice(-lines).join('\n');
  } catch {
    return '';
  }
}

async function stopExisting({ quiet = false } = {}) {
  const health = await fetchHealth();
  if (!health) {
    clearLocalPid();
    if (!quiet) console.log('没有发现运行中的本机 MCS 服务。');
    return 0;
  }
  const pid = Number(health.runtime?.pid);
  if (!ownsThisCheckout(pid)) {
    console.error(`端口 ${port} 上有一个 MCS 服务（PID ${pid || '未知'}），但它不是从本工作区启动的；`
      + '为免误停，本脚本不处理它。');
    return 1;
  }
  if (!quiet) console.log(`停止旧的本地 MCS 服务（PID ${pid}）…`);
  try {
    process.kill(pid, 'SIGTERM');
  } catch (error) {
    console.error(`无法停止旧服务（PID ${pid}）：${error.message}`);
    return 1;
  }
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (!(await fetchHealth()) && !(await portOpen(port))) {
      clearLocalPid();
      if (!quiet) console.log('旧的本地 MCS 服务已停止。');
      return 0;
    }
    await delay(200);
  }
  console.error('旧的本地 MCS 服务在 10 秒内没有退出；本脚本未启动新服务。');
  return 1;
}

function findPython() {
  if (process.env.MCS_WEB_PYTHON) return process.env.MCS_WEB_PYTHON;
  for (const name of ['python3', 'python']) {
    const probe = spawnSync(name, ['--version'], { stdio: 'ignore' });
    if (!probe.error && probe.status === 0) return name;
  }
  return null;
}

function startDetached() {
  mkdirSync(runtimeDir, { recursive: true });
  const outFile = join(runtimeDir, 'server.out.log');
  const errFile = join(runtimeDir, 'server.err.log');
  const env = { ...process.env, MCS_WEB_PORT: String(port) };
  const python = findPython();
  if (python) env.MCS_WEB_PYTHON = python;
  const outFd = openSync(outFile, 'w');
  const errFd = openSync(errFile, 'w');
  let child;
  try {
    child = spawn(process.execPath, ['server/index.mjs'], {
      cwd: root,
      detached: true,
      stdio: ['ignore', outFd, errFd],
      env,
    });
  } finally {
    closeSync(outFd);
    closeSync(errFd);
  }
  child.unref();
  return { child, outFile, errFile };
}

function openBrowser() {
  const command = process.platform === 'darwin'
    ? ['open', [origin]]
    : process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', origin]]
      : ['xdg-open', [origin]];
  try {
    const child = spawn(command[0], command[1], { stdio: 'ignore', detached: true });
    child.on('error', () => console.log(`请手动在浏览器打开 ${origin}`));
    child.unref();
  } catch {
    console.log(`请手动在浏览器打开 ${origin}`);
  }
}

async function buildFrontend() {
  if (!existsSync(join(root, 'node_modules'))) {
    console.log('首次运行：安装依赖（npm install）…');
    if (run(npm, ['install']) !== 0) {
      console.error('依赖安装失败，未启动本机服务。');
      return false;
    }
  }
  if (noBuild) {
    console.log('已跳过前端构建（--no-build）。');
    return true;
  }
  console.log('构建前端（npm run build）…');
  if (run(npm, ['run', 'build'], { capture: true }) !== 0) {
    console.error('前端构建失败，未启动本机服务（如果旧服务正在运行，它保持原样）。');
    return false;
  }
  console.log('前端已重新构建。');
  return true;
}

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 12)) {
    console.error(`需要 Node.js 22.12 或更高版本，当前是 ${process.versions.node}。`);
    return 1;
  }
  if (stopMode) return stopExisting();
  if (!(await buildFrontend())) return 1;

  if (await fetchHealth()) {
    const stopped = await stopExisting();
    if (stopped !== 0) return stopped;
  } else if (await portOpen(port)) {
    console.error(`端口 ${port} 被其他程序占用，无法启动本机 MCS 服务。`);
    return 1;
  }
  clearLocalPid();

  const { child, outFile, errFile } = startDetached();
  let exited = false;
  let exitCode = null;
  child.once('exit', (code, signal) => {
    exited = true;
    exitCode = code ?? (signal ? 1 : 0);
  });
  child.once('error', (error) => {
    exited = true;
    exitCode = 1;
    console.error(`无法启动本地服务：${error.message}`);
  });

  let ready = null;
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline && !exited) {
    ready = await fetchHealth();
    if (ready) break;
    await delay(300);
  }
  if (!ready) {
    if (!exited && child.pid) {
      try { process.kill(child.pid, 'SIGTERM'); } catch { /* 已退出 */ }
    }
    const detail = tail(errFile) || tail(outFile);
    console.error(`本机 MCS 服务未能在 30 秒内就绪（端口 ${port}）${exitCode !== null ? `，退出码 ${exitCode}` : ''}。`);
    if (detail) console.error(`最近日志：\n${detail}`);
    return 1;
  }

  writeLocalPid(Number(ready.runtime?.pid));
  console.log(`本机 MCS 已就绪：${origin}`);
  if (!noOpen) openBrowser();
  else console.log('（--no-open：未打开浏览器）');
  return 0;
}

main().then((code) => {
  process.exitCode = code;
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
