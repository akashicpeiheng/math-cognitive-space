import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';

function fixture(t, publicLayout = false) {
  const dir = mkdtempSync(join(tmpdir(), 'mcs-export-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'repo');
  const put = (path, content = 'fixture\n') => {
    const full = join(repo, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  };
  for (const name of ['export-open-source.mjs', 'approved-candidates.mjs']) {
    put('mcs-web/scripts/' + name, readFileSync(new URL('../scripts/' + name, import.meta.url), 'utf8'));
  }
  put('mcs-web/scripts/candidate-allowlist.json', JSON.stringify({schema: 1, packages: []}));
  for (const path of ['validation/certification', 'arxiv', 'publication', 'cases', 'edition', 'lean']) {
    put('mcs-foundations/' + path + '/README.md');
  }
  put('mcs-foundations/00-README.md');
  put('mcs-content/objects/example.md');
  put('mcs-content/nodes/example.md');
  put('mcs-foundations/08-关系代数与结构.md');
  put('mcs-foundations/15-验证与完成标准.md');
  for (const name of ['LICENSE-MIT', 'LICENSE-CONTENT', 'NOTICE', 'SECURITY.md', 'CONTRIBUTING.md', '.gitignore']) {
    put(publicLayout ? name : 'mcs-web/release/' + name);
  }
  put(publicLayout ? 'README.md' : 'mcs-web/release/README-OPEN-SOURCE.md', 'Public README\n');
  const out = join(dir, 'export');
  const run = (target = out) => spawnSync(process.execPath, [join(repo, 'mcs-web/scripts/export-open-source.mjs'), '--out', target], { encoding: 'utf8' });
  return { dir, repo, put, out, run };
}

test('export excludes build caches and local credentials, retains official paper and source', (t) => {
  const f = fixture(t);
  const excluded = [
    'mcs-foundations/arxiv/output/pdf/main.pdf',
    'mcs-foundations/arxiv/package-staging/package/main.tex',
    'mcs-foundations/edition/main.aux', 'mcs-foundations/edition/main.out',
    'mcs-foundations/edition/main.toc', 'mcs-foundations/edition/main.synctex.gz',
    'mcs-web/.DS_Store', 'mcs-content/.DS_Store', 'mcs-web/web/Thumbs.db',
    'mcs-web/.env.local', 'mcs-web/.env.production', 'mcs-web/config.local.json',
    'mcs-web/runtime/user.sqlite3', 'mcs-web/credentials.json',
    'mcs-web/.vercel/project.json', 'mcs-web/web/dist/index.html',
    'mcs-foundations/lean/.lake/packages/mathlib/Mathlib.olean',
    'mcs-web/.lean-tools/lean.exe',
    'mcs-foundations/lean/reports/lean-group-injective-' + 'a'.repeat(64) + '-2026-10-12T00-00-00-000Z.json',
  ];
  excluded.forEach(path => f.put(path));
  f.put('mcs-foundations/arxiv/submission/paper.pdf', 'original paper');
  f.put('mcs-web/web/src/App.tsx', 'export default null;');
  f.put('mcs-foundations/lean/reports/lean-group-injective.json', 'current report fixture');
  const result = f.run();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  for (const path of excluded) assert.equal(existsSync(join(f.out, path)), false, path);
  assert.equal(readFileSync(join(f.out, 'mcs-foundations/arxiv/submission/paper.pdf'), 'utf8'), 'original paper');
  assert.equal(existsSync(join(f.out, 'mcs-web/web/src/App.tsx')), true);
  assert.equal(existsSync(join(f.out, 'mcs-foundations/lean/reports/lean-group-injective.json')), true);
  const report = JSON.parse(readFileSync(f.out + '.export-report.json', 'utf8'));
  assert.deepEqual(report.missing, []);
  assert.deepEqual(report.secrets, []);
});

test('an exported public repository can export itself again with its root licenses', (t) => {
  const f = fixture(t, true);
  assert.equal(f.run().status, 0);
  assert.equal(readFileSync(join(f.out, 'README.md'), 'utf8'), 'Public README\n');
  assert.equal(existsSync(join(f.out, 'LICENSE-MIT')), true);
});

test('only the known preview sandbox is excluded; other links still block export', (t) => {
  const f = fixture(t);
  const outside = join(f.dir, 'outside');
  mkdirSync(outside);
  writeFileSync(join(outside, 'private.md'), 'private fixture');
  f.put('mcs-web/.tmp-shadow/probe.mjs', 'local probe');
  f.put('mcs-web/web/src/App.tsx', 'export default null;');
  try {
    symlinkSync(outside, join(f.repo, 'mcs-web/.tmp-shadow/public'), process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) return t.skip('system cannot create a link');
    throw error;
  }
  const result = f.run();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(existsSync(join(f.out, 'mcs-web/.tmp-shadow')), false);
  assert.equal(existsSync(join(f.out, 'mcs-web/web/src/App.tsx')), true);
  symlinkSync(outside, join(f.repo, 'mcs-web/.tmp-shadow-other'), process.platform === 'win32' ? 'junction' : 'dir');
  const blocked = f.run(join(f.dir, 'export-with-unreviewed-link'));
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /拒绝导出符号链接或目录联接/);
});

test('missing mandatory license fails instead of claiming a complete release', (t) => {
  const f = fixture(t);
  rmSync(join(f.repo, 'mcs-web/release/LICENSE-MIT'));
  const result = f.run();
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(readFileSync(f.out + '.export-report.json', 'utf8')).missing, ['release/LICENSE-MIT']);
});

test('existing output and output inside a source tree are rejected without overwriting', (t) => {
  const f = fixture(t);
  assert.equal(f.run().status, 0);
  const before = readFileSync(join(f.out, 'README.md'));
  assert.equal(f.run().status, 2);
  assert.deepEqual(readFileSync(join(f.out, 'README.md')), before);
  assert.notEqual(f.run(join(f.repo, 'mcs-web/export')).status, 0);
  assert.equal(existsSync(join(f.repo, 'mcs-web/export')), false);
});

test('directory links cannot bring unlisted files into a release', (t) => {
  const f = fixture(t);
  const outside = join(f.dir, 'outside');
  mkdirSync(outside);
  writeFileSync(join(outside, 'private.md'), 'private fixture');
  try {
    symlinkSync(outside, join(f.repo, 'mcs-web/linked'), process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) return t.skip('system cannot create a link');
    throw error;
  }
  assert.notEqual(f.run().status, 0);
  assert.equal(existsSync(join(f.out, 'mcs-web/linked/private.md')), false);
});

test('a recognized credential pattern prevents a successful export', (t) => {
  const f = fixture(t);
  f.put('mcs-web/accidental.md', 'sk-' + 'a'.repeat(32));
  assert.equal(f.run().status, 1);
  const report = JSON.parse(readFileSync(f.out + '.export-report.json', 'utf8'));
  assert.equal(report.secrets.length, 1);
});

test('the local deny list blocks a matching term and reports itself unchecked when absent', (t) => {
  const f = fixture(t);
  // 词表在 design/ 下（不随发布包分发），所以公开仓库里没有它：那种情况下必须如实报未检查。
  const before = f.run();
  assert.equal(before.status, 0, before.stdout + before.stderr);
  assert.equal(JSON.parse(readFileSync(f.out + '.export-report.json', 'utf8')).disclosuresChecked, false);
  rmSync(f.out, { recursive: true, force: true });
  rmSync(f.out + '.export-report.json', { force: true });

  const term = 'FORBIDDEN-FIXTURE-TERM';
  f.put('design/release-deny-list.json', JSON.stringify({ blocking: [{ label: 'fixture', pattern: term }] }));
  f.put('mcs-web/disclosure.md', term + '\n');
  const after = f.run();
  assert.equal(after.status, 1);
  const report = JSON.parse(readFileSync(f.out + '.export-report.json', 'utf8'));
  assert.equal(report.disclosuresChecked, true);
  assert.equal(report.disclosures.length, 1);
});

const policyFile = 'mcs-web/scripts/candidate-allowlist.json';
const sample = 'mcs-content/candidates/example';
function candidateFixture(t) {
  const f = fixture(t);
  const git = (...args) => execFileSync('git', ['-C', f.repo, ...args], { encoding: 'utf8' }).trim();
  git('init', '--quiet');
  git('config', 'core.autocrlf', 'false');
  function approve() {
    git('add', '--', sample);
    const tree = git('write-tree');
    const commit = git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
      '-c', 'commit.gpgsign=false', 'commit-tree', tree, '-m', 'fixture');
    const version = {id: 'example', commit, tree: git('rev-parse', commit + ':' + sample)};
    f.put(policyFile, JSON.stringify({schema: 1, packages: [version]}));
    return version;
  }
  f.put(sample + '/README.md', 'approved\n');
  f.put(sample + '/nodes/阅读.md', 'approved content\n');
  f.put(sample + '/nodes.md', 'sibling file\n');
  const version = approve();
  return {...f, approve, version};
}

test('网站继续更新，新增候选和包内草稿均不导出，批准版整包保留且可以离线再导出', t => {
  const f = candidateFixture(t);
  f.put('mcs-web/web/src/App.tsx', 'updated');
  f.put('mcs-content/candidates/next/note.md', 'unapproved');
  f.put(sample + '/README.md', 'draft');
  f.put(sample + '/nodes/unreviewed.md', 'draft');
  rmSync(join(f.repo, sample, 'nodes/阅读.md'));
  const result = f.run();
  assert.equal(result.status, 0, result.stderr);
  const verify = out => {
    assert.equal(readFileSync(join(out, 'mcs-web/web/src/App.tsx'), 'utf8'), 'updated');
    assert.equal(readFileSync(join(out, sample, 'README.md'), 'utf8'), 'approved\n');
    assert.equal(readFileSync(join(out, sample, 'nodes/阅读.md'), 'utf8'), 'approved content\n');
    assert.equal(existsSync(join(out, sample, 'nodes/unreviewed.md')), false);
    assert.equal(existsSync(join(out, 'mcs-content/candidates/next')), false);
  };
  verify(f.out);
  const report = JSON.parse(readFileSync(f.out + '.export-report.json')).candidates;
  assert.deepEqual(report.skipped, ['next']);
  assert.deepEqual(report.packages[0], {...f.version, source: 'pinned-git', files: 3,
    changes: ['README.md', 'nodes/unreviewed.md', 'nodes/阅读.md']});
  assert.equal(readFileSync(join(f.repo, sample, 'README.md'), 'utf8'), 'draft');
  const again = join(f.dir, 'again');
  const rerun = spawnSync(process.execPath, [join(f.out, 'mcs-web/scripts/export-open-source.mjs'), '--out', again]);
  assert.equal(rerun.status, 0, rerun.stderr.toString());
  verify(again);

  const next = f.approve();
  assert.notEqual(next.tree, f.version.tree);
  const approved = join(f.dir, 'updated');
  assert.equal(f.run(approved).status, 0);
  assert.equal(readFileSync(join(approved, sample, 'README.md'), 'utf8'), 'draft');
  assert.equal(existsSync(join(approved, sample, 'nodes/阅读.md')), false);
});

test('批准包在本地缺失时可以整包恢复，缺少可信来源时停止', t => {
  const f = candidateFixture(t);
  rmSync(join(f.repo, sample), { recursive:true });
  const result = f.run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(f.out, sample, 'README.md'), 'utf8'), 'approved\n');
  f.put(sample + '/README.md', 'changed');
  f.put(policyFile, JSON.stringify({schema:1, packages:[{...f.version, tree:'0'.repeat(40)}]}));
  const out = join(f.dir, 'incomplete');
  const invalid = f.run(out);
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /找不到已批准.*example/);
  assert.equal(existsSync(join(out, sample)), false);
  assert.equal(existsSync(out + '.export-report.json'), false);
});

test('缺失或无效的白名单不允许宽松导出', t => {
  const f = candidateFixture(t);
  const attempt = () => {
    const output = f.run();
    assert.notEqual(output.status, 0);
    assert.equal(existsSync(join(f.out, sample)), false);
  };
  rmSync(join(f.repo, policyFile));
  attempt();
  for (const packages of [null, [f.version,f.version], [{...f.version,id:'../escape'}], [{...f.version,commit:'main'}]]) {
    f.put(policyFile, JSON.stringify({schema:1,packages}));
    attempt();
  }
});

test('候选包内不接受目录联接', t => {
  const f = candidateFixture(t);
  try {
    symlinkSync(f.dir, join(f.repo, sample, 'external'), process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) return t.skip('system cannot create a link');
    throw error;
  }
  const result = f.run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /拒绝导出符号链接或目录联接/);
});

test('云端运行包只收录批准版本，不重新带入本地草稿', t => {
  const f = candidateFixture(t);
  f.put('mcs-web/scripts/build-vercel-runtime.mjs', readFileSync(new URL('../scripts/build-vercel-runtime.mjs', import.meta.url), 'utf8'));
  for (const name of ['cloud-runner.mjs', 'plan-worker.mjs', 'network-check-worker.mjs', 'snapshot.mjs', 'extensions.mjs'])
    f.put('mcs-web/server/' + name, '// fixture\n');
  f.put('mcs-web/package.json', '{"type":"module"}');
  f.put('mcs-web/node_modules/mdast-util-from-markdown/package.json', '{"name":"mdast-util-from-markdown","version":"1.0.0","dependencies":{}}');
  f.put('mcs-web/node_modules/mdast-util-from-markdown/index.js', 'export {};\n');
  f.put('mcs-web/node_modules/@noble/hashes/package.json', '{"name":"@noble/hashes","version":"2.5.0","dependencies":{}}');
  f.put('mcs-web/node_modules/@noble/hashes/sha2.js', 'export {};\n');
  f.put('mcs-web/core/example.mjs', '// fixture\n');
  f.put('mcs-web/shared/example.mjs', '// fixture\n');
  f.put('mcs-web/data/example.mjs', '// fixture\n');
  f.put('mcs-foundations/validation/certification/example.py', '# fixture\n');
  f.put('mcs-foundations/lean/example.lean', '-- fixture\n');
  f.put('mcs-foundations/lean/registrations.json', '{"registrations":[]}');
  f.put(sample + '/README.md', 'draft');
  f.put(sample + '/nodes/new.md', 'unapproved');
  f.put('mcs-content/candidates/next/note.md', 'unapproved');
  const build = () => spawnSync(process.execPath, [join(f.repo, 'mcs-web/scripts/build-vercel-runtime.mjs')], { encoding: 'utf8' });
  const result = build();
  assert.equal(result.status, 0, result.stderr);
  const bundle = JSON.parse(gunzipSync(readFileSync(join(f.repo, 'mcs-web/dist/cloud-runtime.json.gz')), 'utf8'));
  const files = new Map(bundle.files.map(item => [item.path, Buffer.from(item.content, 'base64').toString('utf8')]));
  assert.equal(files.has('mcs-web/node_modules/@noble/hashes/sha2.js'), true);
  assert.equal(files.get(sample + '/README.md'), 'approved\n');
  assert.equal(files.get(sample + '/nodes/阅读.md'), 'approved content\n');
  assert.equal(files.has(sample + '/nodes/new.md'), false);
  assert.equal(files.has('mcs-content/candidates/next/note.md'), false);
  assert.equal(files.has(sample + '/nodes.md'), true);
  f.put(policyFile, JSON.stringify({schema:1, packages:[{...f.version, tree:'0'.repeat(40)}]}));
  assert.notEqual(build().status, 0);
});
