import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { digest } from '../web/src/research/exchange-archive.ts';
import { assetPath } from '../web/src/research/assets.ts';
import { createResearchPackage, openResearchDirectory, openResearchFiles, openResearchZip, readResearchPackage } from '../web/src/research/exchange.ts';

const packed = (files, options = {}) => new Blob([zipSync(files, options)]);
const encode = value => strToU8(JSON.stringify(value));
const note = { id: 'a', version: '1', title: 'Sample', kind: 'note', evidence: 'NOT-CLAIMED', body: 'a', refs: [] };
const input = { schema: 'mcs-research/1', projectId: 'study', title: 'Test', revision: '1', questionId: '', assets: [note] };
const record = changes => encode({ ...input, schema: 'mcs-research-changes/1', changes });
const unpack = async () => unzipSync(new Uint8Array(await (await createResearchPackage(input)).arrayBuffer()));
const locate = (data, signature) => Buffer.from(data).indexOf(Buffer.from(signature));

test('paths reject traversal, aliasing, ambiguous case, reserved names and non-basename attachments', async () => {
  for (const path of ['../out.md', '/out.md', 'C:/out.md', 'd\\out.md', 'x/../out.md', 'CON.md', 'NUL.txt',
    'x/.git/out.md', 'foo//bar.md', 'x/%2e%2e/file.md', 'x/\u202edm.foo', 'x/./bar.md', 'bad./file.md']) {
    await assert.rejects(openResearchZip(packed({ [path]: strToU8('test') })), /path/i, path);
  }
  await assert.rejects(openResearchZip(packed({ 'A.md': strToU8('x'), 'a.md': strToU8('y') })), /duplicate/i);
  await assert.rejects(openResearchZip(packed({ 'a': strToU8('x'), 'a/child.md': strToU8('body') })), /invalid/i);
  await assert.rejects(createResearchPackage({ ...input, assets: [{ ...note, file: { name: 'notes/test.pdf', mime: '', base64: 'AQID' } }] }), /basename/);
  await assert.rejects(createResearchPackage(input, { promptFiles: { 'prompts/../outside.md': 'test' } }), /prompt/);
});

test('ZIP validates local headers, CRC, symlinks, encrypted entries, expanded size and entry count', async () => {
  const data = { 'one.md': strToU8('a'.repeat(48000)) };
  for (const corrupt of [
    (raw) => { raw[30] ^= 1; },
    (raw, c) => { raw[c + 41] = 0xa1; },
    (raw, c) => { raw[c + 8] |= 1; raw[6] |= 1; },
    (raw, c) => { raw[c + 16] ^= 8; raw[14] ^= 8; },
    (raw, c, view) => { view.setUint32(22, 2, true); view.setUint32(c + 24, 2, true); },
    (raw, c, view) => { view.setUint32(22, 50 * 1024 ** 2, true); view.setUint32(c + 24, 50 * 1024 ** 2, true); },
  ]) {
    const raw = zipSync(data);
    corrupt(raw, locate(raw, [0x50, 0x4b, 1, 2]), new DataView(raw.buffer));
    await assert.rejects(openResearchZip(new Blob([raw])), /invalid|limit/i);
  }
  const names = Object.fromEntries(Array.from({ length: 769 }, (_, i) => [i + '.md', new Uint8Array(0)]));
  await assert.rejects(openResearchZip(packed(names)), /limit/i);
  await assert.rejects(openResearchZip(new Blob(['not a zip'])), /invalid/i);
  await assert.rejects(openResearchZip({ size: 53 * 1024 ** 2, arrayBuffer: () => assert.fail('read oversized input') }), /52 MiB/);
  await assert.rejects(openResearchFiles([{ path: 'data.csv', file: { size: 13 * 1024 ** 2, arrayBuffer: () => assert.fail('read oversized file') } }]), /limit/i);
});

test('manifest, hash table and references are independently checked, including exact version syntax', async () => {
  const files = await unpack();
  const md = assetPath(note);
  delete files[md];
  await assert.rejects(readResearchPackage(packed(files)), /checksum/);
  const incomplete = await openResearchZip(packed(files));
  assert.equal(incomplete.candidates[0].asset, undefined);
  for (const mutate of [
    m => { m.assets[0].refs = ['x']; },
    m => { m.assets[0].refs = ['x@1']; },
    m => { m.assets[0].refs = ['x@1']; m.missing = { 'a@1': ['x@1'] }; },
    m => { m.assets.push(m.assets[0]); },
    m => { m.assets[0].path = 'assets/unlisted.md'; },
    m => { m.files[0].path = '../not-allowed'; },
    m => { m.files.push(m.files[0]); },
    m => { m.questionId = 'a@1'; },
    m => { m.assets[0].dataPath = '../data.json'; },
    m => { m.assets[0].file = { path: 'README.md', name: 'sample' }; },
    m => { m.assets[0].kind = 'code'; },
  ]) {
    const testFiles = await unpack(), m = JSON.parse(strFromU8(testFiles['manifest.json']));
    mutate(m);
    testFiles['manifest.json'] = encode(m);
    await assert.rejects(readResearchPackage(packed(testFiles)), /manifest checksum/);
    testFiles['manifest.sha256'] = strToU8(await digest(testFiles['manifest.json']) + '  manifest.json\n');
    await assert.rejects(readResearchPackage(packed(testFiles)));
  }
  const extra = await unpack();
  extra['results/raw.md'] = strToU8('# Plain return');
  await assert.rejects(readResearchPackage(packed(extra)), /Additional files/);
  assert.equal((await openResearchZip(packed(extra))).candidates.length, 2);
});

test('isolates unsafe data and local paths without rejecting mathematical notation or external citations', async () => {
  for (const patch of [
    { source: 'file:///Users/anon/note.md' }, { body: '原件 /Users/anon/tmp.md' }, { title: 'C:\\Users\\anonymous\\file.pdf' },
    { data: { private: '/home/user/input' } }, { body: 'abc\u0000' }, { data: { n: NaN } },
    { data: JSON.parse('{"__proto__":{"evidence":"PROOF"}}') }, { refs: ['v@../other/1'] },
  ]) await assert.rejects(createResearchPackage({ ...input, assets: [{ ...note, ...patch }] }));
  assert.equal({}.evidence, undefined);
  await assert.rejects(createResearchPackage(input, { promptFiles: { 'prompts/init.md': '/Users/someone/personal' } }));
  const good = { ...input, assets: [{ ...note, body: String.raw`\(f:\mathbb{R}\to\mathbb{R}\)`, source: 'https://example.org/maths' }] };
  assert.deepEqual(await readResearchPackage(await createResearchPackage(good)), good);
});

test('changes reject dangling text paths, ambiguous records and invalid baseline or content digests', async () => {
  const change = { ...note, path: 'return.md', body: undefined };
  for (const patch of [
    { path: 'missing.md' }, { path: '../return.md' }, { base: { key: 'wrong@1', sha256: '0'.repeat(64) } },
    { sha256: '0'.repeat(64) }, { body: 'second body' }, { refs: ['not-a-key'] },
  ]) {
    await assert.rejects(openResearchZip(packed({ 'changes.json': record([{ ...change, ...patch }]), 'return.md': strToU8('text') })));
  }
  const entry = { ...change, sha256: await digest('text') };
  const batch = await openResearchZip(packed({ 'changes.json': record([entry]), 'return.md': strToU8('text') }));
  assert.equal(batch.candidates[0].asset.body, 'text');
  const source = await unpack();
  source['changes.json'] = record([{ ...note, id: 'extra', base: { key: 'extra@1', sha256: '1'.repeat(64) } }]);
  await assert.rejects(openResearchZip(packed(source)), /baseline/);
});

test('directory permission is requested in read mode only, and denied access reads no files', async () => {
  const modes = [];
  const directory = {
    name: 'source', kind: 'directory',
    async queryPermission(o) { modes.push(o.mode); return 'prompt'; },
    async requestPermission(o) { modes.push(o.mode); return 'denied'; },
    values() { assert.fail('scanned without read access'); },
  };
  await assert.rejects(openResearchDirectory(directory), /permission/);
  assert.deepEqual(modes, ['read', 'read']);
});
