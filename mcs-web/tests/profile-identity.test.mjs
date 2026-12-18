import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { PLAYWRIGHT_SPECIFIER, CHROME_PATH } from './browser-runtime.mjs';

// 挂载实际的 AuthProvider、ProfileProvider 和退出按钮；只替换网络端点。
const harness = `
  import React, { StrictMode, useLayoutEffect } from 'react';
  import { createRoot } from 'react-dom/client';
  import { MemoryRouter } from 'react-router-dom';
  import { AuthProvider, useAuth } from '/src/auth.tsx';
  import { ProfileProvider, useProfileContext } from '/src/state.tsx';
  import { I18nProvider } from '/src/i18n/index.tsx';
  import { AuthStatus } from '/src/components/AuthStatus.tsx';

  window.harness = { pending: [], snapshots: [] };
  function Probe() {
    const auth = useAuth(), profile = useProfileContext();
    const snapshot = {
      user: auth.user?.id ?? null, ready: auth.ready, authError: auth.error,
      profiles: profile.profiles.map(p => ({ id: p.id, revision: p.revision })),
      profileId: profile.profileId, profilesError: profile.profilesError,
    };
    useLayoutEffect(() => {
      window.harness.auth = auth;
      window.harness.profile = profile;
      window.harness.current = snapshot;
      window.harness.snapshots.push(snapshot);
    });
    return React.createElement('output', { id: 'profile-state' }, JSON.stringify(snapshot));
  }
  createRoot(document.getElementById('root')).render(
    React.createElement(StrictMode, null,
      React.createElement(MemoryRouter, null,
        React.createElement(AuthProvider, null,
          React.createElement(ProfileProvider, null,
            React.createElement(I18nProvider, null,
              React.createElement(AuthStatus), React.createElement(Probe)))))));
`;

const unavailable = PLAYWRIGHT_SPECIFIER.includes('browser-unavailable.mjs');
if (unavailable && process.env.MCS_WEB_REQUIRE_BROWSER === '1') throw new Error('档案身份回归测试需要 Playwright 和浏览器');

let server, browser, cacheDir, origin;
if (!unavailable) {
  before(async () => {
    cacheDir = mkdtempSync(join(tmpdir(), 'mcs-profile-vite-'));
    const root = resolve(fileURLToPath(new URL('../web', import.meta.url)));
    server = await createServer({
      configFile: false, root, cacheDir, logLevel: 'error',
      plugins: [react(), {
        name: 'profile-identity-harness',
        resolveId(id) { return id === 'virtual:profile-identity' ? '\0virtual:profile-identity' : null; },
        load(id) { return id === '\0virtual:profile-identity' ? harness : null; },
        configureServer(vite) {
          vite.middlewares.use('/profile-test', (_req, res) => {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end('<!doctype html><div id="root"></div><script type="module" src="/@id/virtual:profile-identity"></script>');
          });
        },
      }],
      server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [resolve(root, '..')] } },
    });
    await server.listen();
    origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    const { chromium } = await import(PLAYWRIGHT_SPECIFIER);
    browser = await chromium.launch({ executablePath: CHROME_PATH ?? undefined, headless: true });
  });
  after(async () => {
    await browser?.close();
    await server?.close();
    if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
  });
}

const options = { skip: unavailable ? '未找到 Playwright 或 Chromium' : false };
const profile = (id, revision = 1) => ({ id, name: id, revision, kind: 'learner', archived: false });
const session = user => ({ mode: 'supabase', user: user ? { id: user, email: `${user}@example.com`, role: 'user' } : null, csrfToken: user ? 'csrf' : null });
const good = data => ({ status: 200, json: { ok: true, data } });
const bad = message => ({ status: 500, json: { ok: false, error: { message, code: 'INTERNAL' } } });
function deferred() {
  let resolvePromise;
  const promise = new Promise(resolve => { resolvePromise = resolve; });
  return { promise, resolve: resolvePromise };
}

async function fixture(t, initialSession = session('a')) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const state = {
    session: initialSession, sessionError: false, errorAfterLogout: false,
    logout: 'success', requests: [], holds: [],
    profiles: { a: [profile('a-profile')], b: [profile('b-profile')], local: [profile('local-profile')] },
  };
  state.hold = () => {
    const seen = deferred(), response = deferred();
    const hold = { seen: seen.promise, release: response.resolve, signal: seen.resolve, response: response.promise };
    state.holds.push(hold);
    return hold;
  };
  await page.route('**/api/v2/**', async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    let reply;
    if (path === '/api/v2/auth/session') reply = state.sessionError ? bad('session unavailable') : good(state.session);
    else if (path === '/api/v2/auth/logout') {
      if (state.logout === 'fail') reply = bad('logout failed');
      else if (state.logout === 'false') reply = good({ signedOut: false });
      else {
        state.session = session(null);
        state.sessionError = state.errorAfterLogout;
        reply = good({ signedOut: true });
      }
    } else if (path === '/api/v2/profiles') {
      state.requests.push({ user: state.session.user?.id ?? null, method: req.method() });
      const hold = state.holds.shift();
      if (hold) { hold.signal(); reply = await hold.response; }
      else reply = good({ profiles: state.profiles[state.session.mode === 'local' ? 'local' : state.session.user?.id] ?? [] });
    } else if (path === '/api/v2/health') reply = good({});
    else reply = bad(`unexpected ${req.method()} ${path}`);
    await route.fulfill(reply).catch(() => {});
  });
  t.after(async () => { await context.close(); assert.deepEqual(errors, [], '页面不应发生未捕获异常'); });
  await page.goto(`${origin}/profile-test`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.harness && window.harness.current), null, { timeout: 10000 });
  return { page, state };
}

async function waitState(page, predicate, arg) {
  await page.waitForFunction(predicate, arg, { timeout: 8000 });
  return page.evaluate(() => window.harness.current);
}
async function refresh(page) {
  return page.evaluate(() => {
    const request = window.harness.profile.refreshProfiles().then(() => ({ ok: true }), error => ({ ok: false, message: error.message }));
    return window.harness.pending.push(request) - 1;
  });
}
const settled = (page, index) => page.evaluate(index => window.harness.pending[index], index);
const storage = page => page.evaluate(() => localStorage.getItem('mcs-web-selected-profile'));
const select = async (page, id) => {
  await page.evaluate(id => window.harness.profile.setProfileId(id), id);
  await waitState(page, id => window.harness.current?.profileId === id, id);
};
const loaded = (page, user, id) => waitState(page, ({ user, id }) =>
  window.harness.current?.ready && window.harness.current.user === user && window.harness.current.profiles.some(p => p.id === id), { user, id });

test('切换账号时隐藏旧列表，迟到的成功与失败不能覆盖 B 或清除 B 的选择', options, async t => {
  const { page, state } = await fixture(t);
  await loaded(page, 'a', 'a-profile');
  await select(page, 'a-profile');
  const oldSuccess = state.hold(), oldError = state.hold();
  const first = await refresh(page); await oldSuccess.seen;
  const second = await refresh(page); await oldError.seen;
  const bResponse = state.hold();
  state.session = session('b');
  await page.evaluate(() => window.harness.auth.refresh());
  await bResponse.seen;
  const during = await waitState(page, () => window.harness.current?.user === 'b');
  assert.deepEqual(during.profiles, []);
  assert.equal(during.profileId, null);
  assert.equal(during.profilesError, null);
  bResponse.release(good({ profiles: [profile('b-profile')] }));
  await loaded(page, 'b', 'b-profile');
  await select(page, 'b-profile');
  oldError.release(bad('old a failure'));
  assert.equal((await settled(page, second)).ok, false);
  oldSuccess.release(good({ profiles: [] }));
  await settled(page, first);
  const result = await page.evaluate(() => window.harness.current);
  assert.deepEqual(result.profiles, [{ id: 'b-profile', revision: 1 }]);
  assert.equal(result.profileId, 'b-profile');
  assert.equal(result.profilesError, null);
  assert.equal(await storage(page), 'b-profile');
  assert.equal(await page.evaluate(() => window.harness.snapshots.some(s => s.user === 'b' && s.profiles.some(p => p.id === 'a-profile'))), false);
});

test('同一身份的并发刷新按发起顺序防回退，并保留当前请求的错误', options, async t => {
  const { page, state } = await fixture(t);
  await loaded(page, 'a', 'a-profile');
  await select(page, 'a-profile');
  const older = state.hold(), newer = state.hold();
  const first = await refresh(page); await older.seen;
  const second = await refresh(page); await newer.seen;
  newer.release(good({ profiles: [profile('a-profile', 2)] }));
  await settled(page, second);
  await waitState(page, () => window.harness.current?.profiles[0]?.revision === 2);
  older.release(good({ profiles: [] }));
  await settled(page, first);
  assert.equal((await page.evaluate(() => window.harness.current)).profileId, 'a-profile');
  assert.equal((await page.evaluate(() => window.harness.current)).profiles[0].revision, 2);
  assert.equal(await storage(page), 'a-profile');

  const oldError = state.hold(), fresh = state.hold();
  const third = await refresh(page); await oldError.seen;
  const fourth = await refresh(page); await fresh.seen;
  fresh.release(good({ profiles: [profile('a-profile', 3)] }));
  await settled(page, fourth);
  oldError.release(bad('expired error'));
  assert.equal((await settled(page, third)).ok, false);
  await waitState(page, () => window.harness.current?.profiles[0]?.revision === 3);
  assert.equal((await page.evaluate(() => window.harness.current)).profilesError, null);

  const failure = state.hold();
  const fifth = await refresh(page); await failure.seen;
  failure.release(bad('current error'));
  assert.equal((await settled(page, fifth)).ok, false);
  await waitState(page, () => window.harness.current?.profilesError?.includes('current error'));
});

test('退出后游客不请求档案，迟到响应与旧刷新闭包不会恢复或删除选择', options, async t => {
  const { page, state } = await fixture(t);
  await loaded(page, 'a', 'a-profile');
  await select(page, 'a-profile');
  await page.evaluate(() => { window.harness.oldRefresh = window.harness.profile.refreshProfiles; });
  const late = state.hold();
  const request = await refresh(page); await late.seen;
  const count = state.requests.length;
  const health = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v2/health');
  await page.getByRole('button', { name: '退出', exact: true }).click();
  await health;
  await waitState(page, () => window.harness.current?.user === null);
  await page.getByRole('link', { name: '登录', exact: true }).waitFor();
  late.release(good({ profiles: [] }));
  await settled(page, request);
  await page.evaluate(() => window.harness.oldRefresh());
  const result = await page.evaluate(() => window.harness.current);
  assert.deepEqual(result.profiles, []);
  assert.equal(result.profileId, null);
  assert.equal(result.profilesError, null);
  assert.equal(state.requests.length, count);
  assert.equal(await storage(page), 'a-profile');
});

test('退出失败保留身份并报告错误；退出成功但会话重查失败时显示身份未知', options, async t => {
  const { page, state } = await fixture(t);
  await loaded(page, 'a', 'a-profile');
  await select(page, 'a-profile');
  const count = state.requests.length;
  state.logout = 'fail';
  await page.getByRole('button', { name: '退出', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'logout failed' }).waitFor();
  assert.equal((await page.evaluate(() => window.harness.current)).profileId, 'a-profile');
  assert.equal(state.requests.length, count);
  assert.equal(await storage(page), 'a-profile');

  state.logout = 'success';
  state.errorAfterLogout = true;
  const late = state.hold();
  const request = await refresh(page); await late.seen;
  const afterRefreshCount = state.requests.length;
  await page.getByRole('button', { name: '退出', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: '登录状态未知' }).waitFor();
  const unknown = await waitState(page, () => Boolean(window.harness.current?.authError));
  assert.deepEqual(unknown.profiles, []);
  assert.equal(unknown.profileId, null);
  assert.equal(await page.getByText('a@example.com', { exact: true }).count(), 0);
  late.release(good({ profiles: [] }));
  await settled(page, request);
  assert.equal(state.requests.length, afterRefreshCount);
  assert.equal(await storage(page), 'a-profile');
  state.sessionError = false;
  await page.evaluate(() => window.harness.auth.refresh());
  await waitState(page, () => window.harness.current?.user === null && !window.harness.current.authError);
  await page.getByRole('link', { name: '登录', exact: true }).waitFor();
  assert.equal(state.requests.length, afterRefreshCount);
});

test('未完成的退出有提示，本机模式仍能读取档案', options, async t => {
  const { page, state } = await fixture(t);
  await loaded(page, 'a', 'a-profile');
  state.logout = 'false';
  await page.getByRole('button', { name: '退出', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: '退出未完成' }).waitFor();
  await loaded(page, 'a', 'a-profile');
  assert.equal(await page.getByText('a@example.com', { exact: true }).count(), 1);

  const local = await fixture(t, { mode: 'local', user: null, csrfToken: null });
  await loaded(local.page, null, 'local-profile');
  await select(local.page, 'local-profile');
  assert.equal(local.state.requests.length > 0, true);
  assert.equal(await local.page.locator('.auth-status-bar').count(), 0);
});
