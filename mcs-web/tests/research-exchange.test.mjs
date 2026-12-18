import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { assetKey, assetPath } from '../web/src/research/assets.ts';
import {
  createResearchPackage, dependencyGaps, integrationGaps, openResearchDirectory, openResearchFiles,
  openResearchSnapshot, openResearchZip, prepareResearchCopy, previewResearchChanges, readResearchPackage,
  scopeKeys, selectResearchScope,
} from '../web/src/research/exchange.ts';
import { digest } from '../web/src/research/exchange-archive.ts';
import { isAttachment, localStudySubset } from '../web/src/research/exchange-input.ts';

function asset(id, kind, refs = [], extra = {}) {
  return { id, version: '1', title: id, kind, body: '内容 ' + id, refs, evidence: 'NOT-CLAIMED', ...extra };
}
const premise = asset('assoc:A_1', 'assumption', [], { body: '(xy)z=x(yz)', evidence: 'DEF' });
const q = asset('Q', 'question', [assetKey(premise)], { body: 'n ≥ 2，能否严格缩小 n − 1 次？' });
const experiment = asset('table', 'experiment', ['Q@1', assetKey(premise)], {
  body: '每轮将相同行归为一类。', data: { table: [[0, 0, 0], [0, 0, 0], [0, 0, 1]] }, evidence: 'FINITE',
});
const claim = asset('bound', 'claim', ['table@1', 'Q@1'], { body: '有限实验不能推出一般结论。', source: 'https://example.org/work' });
const pdf = asset('pdf', 'file', [], { file: { name: '原稿.pdf', mime: 'application/pdf', base64: 'AQID' }, source: 'p. 3' });
function study(assets = [premise, q, experiment, claim], extra = {}) {
  return { schema: 'mcs-research/1', projectId: 'P', title: '相同行取商', revision: 'r3',
    questionId: assets.some(a => a.kind === 'question') ? 'Q@1' : '', assets: structuredClone(assets), ...extra };
}
const blank = () => study([], { projectId: 'empty' });
const zip = files => new Blob([zipSync(files)]);
const unpack = async blob => unzipSync(new Uint8Array(await blob.arrayBuffer()));
const manifest = files => JSON.parse(strFromU8(files['manifest.json']));
const result = changes => ({ schema: 'mcs-research-changes/1', projectId: 'P', revision: 'r3', title: '相同行取商', questionId: 'Q@1', changes });
const json = value => strToU8(JSON.stringify(value));
const selected = preview => preview.items.filter(i => i.selectable).map(i => i.key);
const apply = (current, preview, keys = selected(preview)) => prepareResearchCopy(current, preview, keys, preview.incoming);
function directory(files, log = []) {
  function list(prefix = '') {
    return { name: prefix || '研究', kind: 'directory', async *values() {
      const names = new Set(Object.keys(files).filter(p => p.startsWith(prefix)).map(p => p.slice(prefix.length).split('/')[0]));
      for (const name of names) {
        const path = prefix + name;
        if (Object.hasOwn(files, path)) yield { kind: 'file', name, async getFile() { log.push(path); return new File([files[path]], name); } };
        else yield { ...list(path + '/'), name };
      }
    } };
  }
  return list();
}

test('independent ZIP opens offline with stable paths, original evidence, data, binary and selected tasks', async () => {
  const input = study([premise, q, experiment, claim, pdf]);
  const prompts = { 'prompts/initialize.md': '清点输入', 'prompts/focus.md': q.body };
  const file = await createResearchPackage(input, { promptFiles: prompts });
  const files = await unpack(file);
  assert.deepEqual(await readResearchPackage(file), input);
  assert.equal(strFromU8(files['prompts/focus.md']), q.body);
  assert.match(strFromU8(files['README.md']), /changes\.json/);
  assert.equal(strFromU8(files[assetPath(premise)]).endsWith(premise.body), true);
  const m = manifest(files);
  for (const row of m.files) {
    assert.equal(row.sha256, await digest(files[row.path]));
    assert.equal(row.bytes, files[row.path].length);
  }
  assert.deepEqual([...files[m.assets.at(-1).file.path]], [1, 2, 3]);
  const replay = JSON.parse(strFromU8(files[m.assets[2].dataPath])).table;
  const sizes = [replay.length];
  let table = replay;
  while (true) {
    const groups = [...new Set(table.map(row => row.join(',')))];
    if (groups.length === table.length) break;
    const ids = table.map(row => groups.indexOf(row.join(',')));
    const reps = groups.map((_, i) => ids.indexOf(i));
    table = reps.map(i => reps.map(j => ids[table[i][j]]));
    sizes.push(table.length);
  }
  assert.deepEqual(sizes, [3, 2, 1]);
  const nested = Object.fromEntries(Object.entries(files).map(([key, bytes]) => ['moved/' + key, bytes]));
  assert.deepEqual(await readResearchPackage(zip(nested)), input);
  assert.deepEqual(await unpack(await createResearchPackage(await readResearchPackage(file), { promptFiles: prompts })), files);
});

test('scope keeps shared prerequisites once, excludes unrelated or private records, and propagates omitted evidence', async () => {
  const other = asset('private', 'question', [assetKey(premise)], { body: 'SECRET-PAPER' });
  const source = study([q, premise, premise, experiment, claim, pdf, other], { account: 'SECRET-A', learner: 'SECRET-E' });
  source.assets[0].draft = 'SECRET-SCRATCH';
  const scope = scopeKeys(source, 'Q@1');
  assert.deepEqual(new Set(['Q@1', 'table@1', 'bound@1', assetKey(premise)]), scope);
  assert.equal(selectResearchScope(source, scope).assets.length, 4);
  scope.delete(assetKey(premise));
  const chosen = selectResearchScope(source, scope);
  assert.deepEqual(dependencyGaps(chosen.assets).get('bound@1'), [assetKey(premise)]);
  const files = await unpack(await createResearchPackage(chosen));
  assert.deepEqual(manifest(files).missing['bound@1'], [assetKey(premise)]);
  assert.match(strFromU8(files['README.md']), /不能独立复核/);
  for (const raw of Object.values(files)) assert.doesNotMatch(strFromU8(raw), /SECRET|原稿\.pdf/);
  assert.equal(selectResearchScope(source, ['table@1']).questionId, '');
  assert.throws(() => selectResearchScope(study([q, { ...q, body: 'other' }]), ['Q@1']), /same revision/);
});

test('modified and renamed drafts, missing evidence and two independently changed premises remain reviewable', async () => {
  const files = await unpack(await createResearchPackage(study()));
  const path = assetPath(premise);
  files['revised.md'] = strToU8(strFromU8(files[path]).replace(premise.body, 'only left identity'));
  delete files[path];
  files['moved.md'] = files[assetPath(q)];
  delete files[assetPath(q)];
  delete files[assetPath(experiment)];
  await assert.rejects(readResearchPackage(zip(files)), /checksum/);
  const current = study();
  current.assets[0].body = 'only right identity';
  const preview = await previewResearchChanges(current, await openResearchZip(zip(files)));
  const changed = preview.items[0];
  assert.equal(changed.status, 'conflict');
  assert.equal(changed.path, 'revised.md');
  assert.equal(changed.local.body, 'only right identity');
  assert.equal(changed.asset.body, 'only left identity');
  assert.ok(changed.affected.includes('bound@1'));
  assert.equal(preview.items[1].status, 'renamed');
  assert.equal(preview.items[2].status, 'missing');
  assert.deepEqual(selected(preview), [assetKey(premise)]);
  const copy = await apply(current, preview);
  assert.equal(copy.assets.length, 5);
  assert.deepEqual(copy.assets.slice(0, 4), current.assets);
  assert.notEqual(assetKey(copy.assets[4]), assetKey(premise));
  assert.equal(copy.assets[4].evidence, 'NOT-CLAIMED');
  assert.match(copy.assets[4].source, /外部未复核.*DEF/);
  const again = await previewResearchChanges(copy, await openResearchDirectory(directory(files)));
  assert.deepEqual(selected(again), []);
});

test('structured changes track the baseline, exact dependencies and a conflicting local branch', async () => {
  const files = await unpack(await createResearchPackage(study()));
  const base = { key: assetKey(premise), sha256: manifest(files).assets[0].sha256 };
  const revised = { ...premise, version: '2', body: 'weakened assumption', base };
  const proof = asset('universal', 'proof', [assetKey(revised), 'Q@1'], { evidence: 'PROOF', source: 'Lemma 2', body: '∀ n ≥ 2. Check each step.' });
  const incoming = await openResearchZip(zip({ 'changes.json': json(result([revised, proof])) }));
  const local = study();
  const preview = await previewResearchChanges(local, incoming);
  assert.equal(preview.items[0].status, 'modified');
  assert.deepEqual(preview.items[0].baseline, premise);
  assert.deepEqual(integrationGaps(local, preview, new Set([assetKey(proof)])).get(assetKey(proof)), [assetKey(revised)]);
  const copy = await apply(local, preview, [assetKey(proof)]);
  assert.equal(copy.assets.length, 5);
  assert.equal(copy.assets.at(-1).evidence, 'NOT-CLAIMED');
  assert.match(copy.assets.at(-1).source, /PROOF/);
  local.assets.push({ ...premise, version: '3', body: 'independent variant' });
  assert.equal((await previewResearchChanges(local, incoming)).items[0].status, 'conflict');
  await assert.rejects(apply(local, preview), /changed/);
});

test('new research from a ZIP or directory, then the other route, imports one copy and no hidden files', async () => {
  const files = await unpack(await createResearchPackage(study([q, premise, experiment, pdf])));
  files['results/check.md'] = strToU8('# 四元素检验\n\n只检查四个元素。');
  const log = [];
  const dir = directory({ ...files, '.secret.md': strToU8('private'), 'other.bin': new Uint8Array(5), '.git/note.md': strToU8('private') }, log);
  const a = await openResearchZip(zip(files)), b = await openResearchDirectory(dir);
  assert.equal(a.fingerprint, b.fingerprint);
  assert.ok(!log.includes('.secret.md') && !log.includes('other.bin') && !log.includes('.git/note.md'));
  for (const [first, second] of [[a, b], [b, a]]) {
    const current = blank();
    const preview = await previewResearchChanges(current, first);
    const copy = await apply(current, preview);
    assert.equal(copy.questionId, 'Q@1');
    assert.equal(copy.assets.length, 5);
    assert.ok(copy.assets.every(a => a.evidence === 'NOT-CLAIMED'));
    assert.equal(copy.assets.find(a => a.id === 'table').data.table.length, 3);
    assert.deepEqual(selected(await previewResearchChanges(copy, second)), []);
    assert.deepEqual(await readResearchPackage(await createResearchPackage(copy)), copy);
    assert.equal(current.assets.length, 0);
  }
});

test('anonymous drafts need manual pairing, exact identity wins over titles and byte equality', async () => {
  const files = await openResearchFiles(['a.md', 'b.md'].map(path => ({ path, file: new Blob(['# same\nnew proof']) })));
  const local = study(), key = assetKey(files.candidates[0].asset);
  const preview = await previewResearchChanges(local, files, { [key]: { reference: 'Q@1', kind: 'proof' } });
  assert.notEqual(preview.items[0].key, preview.items[1].key);
  const copy = await apply(local, preview, [key]);
  assert.equal(copy.assets.at(-1).kind, 'proof');
  assert.deepEqual(copy.assets.at(-1).refs, ['Q@1']);
  assert.ok(scopeKeys(copy, 'Q@1').has(key));
  await assert.rejects(prepareResearchCopy(local, preview, [key], await openResearchFiles([{ path: 'a.md', file: new Blob(['edited']) }])), /changed/);
  const newer = await openResearchSnapshot(study([{ ...premise, version: '2' }]));
  assert.equal((await previewResearchChanges(local, newer)).items[0].status, 'newer');
  assert.equal((await previewResearchChanges(study([{ ...premise, version: '3' }]), newer)).items[0].status, 'older');
  const ambiguous = await openResearchSnapshot(study([{ ...premise, version: 'archive' }]));
  assert.equal((await previewResearchChanges(local, ambiguous)).items[0].status, 'version');
});

test('a conflicting premise never binds its incoming argument to the local premise, even on partial integration', async () => {
  const local = study([premise, q]);
  const external = { ...premise, body: 'external assumption' };
  const proof = asset('universal', 'proof', [assetKey(external), 'Q@1'], { evidence: 'PROOF' });
  const incoming = await openResearchSnapshot(study([external, q, proof], { projectId: 'peer' }));
  const preview = await previewResearchChanges(local, incoming);
  const replacement = preview.items[0].nextKey;
  assert.notEqual(replacement, assetKey(premise));
  assert.equal(preview.items[0].status, 'conflict');
  assert.deepEqual(integrationGaps(local, preview, new Set([assetKey(proof)])).get(assetKey(proof)), [replacement]);
  const copy = await apply(local, preview);
  assert.deepEqual(copy.assets[1].refs, [assetKey(premise)]);
  assert.deepEqual(copy.assets.at(-1).refs, [replacement, 'Q@1']);
  assert.equal(copy.assets.at(-1).evidence, 'NOT-CLAIMED');
  assert.equal(dependencyGaps(copy.assets).size, 0);
  assert.deepEqual(selected(await previewResearchChanges(copy, incoming)), []);
  copy.assets.at(-1).body = 'a subsequent local edit';
  assert.equal((await previewResearchChanges(copy, incoming)).items.at(-1).status, 'conflict');
});

test('a paired manuscript is recognised on the next scan without repeating manual pairing', async () => {
  const current = study(), path = 'result.md', data = strToU8('∀ n ≥ 2. Verify this draft.');
  const batch = await openResearchZip(zip({ [path]: data }));
  const draft = assetKey(batch.candidates[0].asset);
  const preview = await previewResearchChanges(current, batch, { [draft]: { reference: 'Q@1', revises: 'bound@1', kind: 'proof' } });
  const next = await apply(current, preview);
  assert.equal(next.assets.at(-1).id, 'bound');
  assert.notEqual(assetKey(next.assets.at(-1)), 'bound@1');
  assert.deepEqual(selected(await previewResearchChanges(next, await openResearchDirectory(directory({ [path]: data })))), []);
  assert.equal(next.assets.at(-1).kind, 'proof');
  assert.deepEqual(next.assets.at(-1).refs, ['Q@1']);
});

test('after an import and re-export, its own unreviewed version is a valid new baseline', async () => {
  const local = blank(), first = await openResearchZip(await createResearchPackage(study()));
  const initial = await apply(local, await previewResearchChanges(local, first));
  const files = await unpack(await createResearchPackage(initial));
  const path = assetPath(premise);
  files[path] = strToU8(strFromU8(files[path]) + '\nexternal revision');
  const preview = await previewResearchChanges(initial, await openResearchZip(zip(files)));
  assert.equal(preview.items[0].status, 'modified');
  assert.deepEqual(preview.items[0].baseline, initial.assets[0]);
  assert.equal(preview.items[1].status, 'same');
});

test('a plain return can reference a package question on a new computer, preserving exact input data', async () => {
  const files = await unpack(await createResearchPackage(study()));
  files['results/new.md'] = strToU8('# Four elements\nCheck only this size.');
  const batch = await openResearchZip(zip(files)), current = blank();
  const key = assetKey(batch.candidates.at(-1).asset);
  const preview = await previewResearchChanges(current, batch, { [key]: { reference: 'Q@1', kind: 'experiment' } });
  const next = await apply(current, preview);
  assert.ok(scopeKeys(next, 'Q@1').has(key));
  assert.equal(next.assets.at(-1).evidence, 'NOT-CLAIMED');
  const bytes = new TextEncoder().encode('n,size\n4,9007199254740993\n');
  const attachment = await openResearchFiles([{ path: 'trial.csv', file: new Blob([bytes], { type: 'text/csv' }) }]);
  const result = await apply(next, await previewResearchChanges(next, attachment));
  assert.deepEqual([...Buffer.from(result.assets.at(-1).file.base64, 'base64')], [...bytes]);
  assert.deepEqual(await readResearchPackage(await createResearchPackage(result)), result);
});

test('real exploration → portable inputs → finite replay → separate unreviewed return → continuation prompt', async () => {
  const { startStudy, stepStudy } = await import('../shared/research-run.mjs');
  const { analyzeAlgebra } = await import('../shared/research-algebra.mjs');
  const { runAssets, replaySeed } = await import('../web/src/research/projection.ts');
  const { buildResearchPrompts } = await import('../web/src/research/research-prompts.ts');
  const algebra = { table: experiment.data.table, requireAssociative: true, requireUnit: false, unit: 0, goal: 'quotient' };
  const seed = { kind: 'algebra', algebra };
  const state = stepStudy(startStudy(seed, 1, 'zh'));
  const assets = runAssets({ id: 'exchange', question: q.body, state, at: '2026-12-16', networkVersion: 'fixture' });
  const questionId = assetKey(assets.find(a => a.kind === 'question'));
  const current = study(assets, { questionId });
  const tasks = buildResearchPrompts(current, ['initialize', 'focus'], { locale: 'zh', inline: false });
  assert.equal(tasks.error, '');
  const archive = await createResearchPackage(current, { promptFiles: tasks.files });
  const copy = await readResearchPackage(archive);
  const replay = replaySeed(copy.assets.find(a => a.kind === 'experiment'));
  assert.deepEqual(analyzeAlgebra(replay.algebra).quotientOrders, [3, 2, 1]);

  const four = { ...algebra, table: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 1, 2]] };
  const fourResult = analyzeAlgebra(four);
  assert.equal(fourResult.associative, true);
  assert.deepEqual(fourResult.quotientOrders, [4, 3, 2, 1]);
  const trial = asset('four', 'experiment', [questionId], {
    title: '四元素新算例', body: '4 → 3 → 2 → 1。仅此表。', evidence: 'FINITE',
    data: { schema: 'mcs-experiment/1', seed: { kind: 'algebra', algebra: four } },
  });
  const proposed = asset('general', 'proof', [questionId, 'four@1'], {
    title: '一般界的候选论证', body: '∀ n ≥ 2。还需检查一般步骤。', evidence: 'PROOF',
  });
  const files = await unpack(archive);
  files['changes.json'] = json({ ...result([trial, proposed]), questionId });
  const preview = await previewResearchChanges(current, await openResearchZip(zip(files)));
  assert.deepEqual(selected(preview), ['four@1', 'general@1']);
  const next = await apply(current, preview);
  assert.deepEqual(replaySeed(next.assets.at(-2)).algebra, four);
  assert.ok(next.assets.slice(-2).every(a => a.evidence === 'NOT-CLAIMED'));
  assert.deepEqual(selected(await previewResearchChanges(next, await openResearchDirectory(directory(files)))), []);
  const resume = buildResearchPrompts(next, ['resume'], { locale: 'zh', inline: true });
  assert.equal(resume.error, '');
  assert.match(resume.files['prompts/resume.md'], /四元素新算例/);
  assert.match(resume.files['prompts/resume.md'], /一般界的候选论证/);
  assert.match(resume.files['prompts/resume.md'], /外部未复核/);
});

test('full return supports a change record anchored to its unchanged original, even for opaque sibling versions', async () => {
  const input = { ...premise, version: 'f59d' };
  const current = study([input]);
  const files = await unpack(await createResearchPackage(current));
  const base = { key: assetKey(input), sha256: manifest(files).assets[0].sha256 };
  const change = { ...input, base, body: 'Revision checked externally' };
  files['changes.json'] = json({ ...result([change]), questionId: '' });
  const incoming = await openResearchZip(zip(files));
  const preview = await previewResearchChanges(current, incoming);
  assert.equal(preview.items.length, 1);
  assert.equal(preview.items[0].status, 'modified');
  const merged = await apply(current, preview);
  assert.notEqual(assetKey(merged.assets.at(-1)), base.key);
  const other = { ...input, version: 'a13b', body: 'Local variant' };
  const both = await previewResearchChanges(study([input, other]), incoming);
  assert.equal(both.items[0].status, 'conflict');
  assert.equal(both.items[0].local.version, 'a13b');
  files[assetPath(input)] = strToU8(strFromU8(files[assetPath(input)]) + ' and a second edit');
  await assert.rejects(openResearchZip(zip(files)), /Multiple edits/);
});

test('a question from ten real runs fits a batch even when both studies exceed the ZIP limit', async () => {
  const { startStudy, stepStudy } = await import('../shared/research-run.mjs');
  const { runAssets } = await import('../web/src/research/projection.ts');
  const seed = { kind: 'algebra', algebra: { table: experiment.data.table, requireAssociative: true, requireUnit: false, unit: 0, goal: 'quotient' } };
  const state = stepStudy(startStudy(seed, 1, 'zh'));
  const runs = prefix => Array.from({ length: 10 }, (_, i) => runAssets({
    id: prefix + i, question: 'Question ' + i, state, at: '2026-12-16', networkVersion: 'test',
  })).flat();
  const source = study(runs('source'), { projectId: 'source', questionId: 'q-source0@1' });
  const target = study(runs('target'), { projectId: 'target', questionId: 'q-target2@1' });
  assert.ok(source.assets.length > 360 && target.assets.length > 360);
  await assert.rejects(createResearchPackage(source), /360/);
  const key = 'q-source7@1';
  const personal = asset('private', 'note', [key], { file: { name: 'private.pdf', mime: 'application/pdf', base64: 'invalid-if-read' } });
  source.assets.push(personal);
  const relevant = scopeKeys(source, key);
  const selection = source.assets.filter(a => relevant.has(assetKey(a)) && !isAttachment(a));
  const scoped = localStudySubset(source, key, selection);
  const batch = await openResearchSnapshot(scoped);
  assert.equal(batch.origin.questionId, key);
  assert.equal(batch.candidates.length, selection.length);
  assert.doesNotMatch(JSON.stringify(batch), /private\.pdf|invalid-if-read|q-source0@1/);
  const preview = await previewResearchChanges(target, batch);
  const copy = await apply(target, preview, [key]);
  assert.equal(copy.assets.length, target.assets.length + 1);
  assert.deepEqual(copy.assets.slice(0, -1), target.assets);
  assert.equal(assetKey(copy.assets.at(-1)), key);
  assert.equal(copy.questionId, target.questionId);
  assert.doesNotMatch(JSON.stringify(copy), /invalid-if-read/);
  assert.equal((await readResearchPackage(await createResearchPackage(scoped))).questionId, key);
});

test('local batches pin exact versions, ignore unselected rows on refresh and require fresh attachment consent', async () => {
  const all = study(Array.from({ length: 370 }, (_, i) => asset('source-' + i, 'note')));
  const chosen = all.assets.slice(360);
  const second = localStudySubset(all, '', chosen);
  assert.equal(second.assets.length, 10);
  assert.throws(() => localStudySubset(all, '', all.assets), /360/);
  const refreshed = study([pdf, ...all.assets.toReversed()]);
  const resolved = localStudySubset(refreshed, '', chosen);
  assert.deepEqual(new Set(resolved.assets.map(assetKey)), new Set(chosen.map(assetKey)));
  assert.equal(resolved.assets.some(isAttachment), false);
  assert.throws(() => localStudySubset(study(all.assets.slice(0, -1)), '', chosen), /revisions changed/);
  const withFile = { ...chosen[0], file: pdf.file };
  assert.throws(() => localStudySubset(study([withFile]), '', [chosen[0]]), /Attachment changed/);
  assert.throws(() => localStudySubset(study([{ ...pdf, file: { ...pdf.file, base64: 'BAUG' } }]), '', [pdf]), /Attachment changed/);
  const explicit = await openResearchSnapshot(localStudySubset(study([withFile]), '', [withFile]));
  assert.deepEqual(explicit.candidates[0].asset.file, pdf.file);

  let copy = study(Array.from({ length: 370 }, (_, i) => asset('existing-' + i, 'note')));
  for (const batch of [all.assets.slice(0, 360), chosen]) {
    const source = await openResearchSnapshot(localStudySubset(all, '', batch));
    copy = await apply(copy, await previewResearchChanges(copy, source));
  }
  assert.equal(copy.assets.length, 740);
  assert.equal(new Set(copy.assets.map(assetKey)).size, 740);
  const repeat = await openResearchSnapshot(second);
  assert.deepEqual(selected(await previewResearchChanges(copy, repeat)), []);
});

test('原包经两次原样转交，回查首个目录与中间版本都没有新增，修改后的内容仍报冲突',async()=>{
  const source=study(),base=await createResearchPackage(source),incoming=await openResearchZip(base);
  const b=await apply(study([]),await previewResearchChanges(study([]),incoming));
  const second=await openResearchZip(await createResearchPackage(b));
  const c=await apply(study([]),await previewResearchChanges(study([]),second));
  const original=await openResearchDirectory(directory(await unpack(base)));
  for (const [local,restored] of [[c,original],[c,second],[source,second],[b,original]]) {
    const preview=await previewResearchChanges(local,restored);
    assert.deepEqual(selected(preview),[]);
    assert.ok(preview.items.every(x=>x.status==='same'));
  }
  const change=structuredClone(second);
  change.candidates[2].asset.body='a new assertion';
  assert.equal((await previewResearchChanges(source,change)).items[2].status,'conflict');
  const current=study([premise,q,experiment]);
  const archived=await previewResearchChanges(current,incoming,{},[claim]);
  assert.equal(archived.items.at(-1).historical,true);
  assert.equal(archived.items.at(-1).selectable,false);
  assert.deepEqual(selected(archived),[]);
});

test('单独改写实验正文或数据会解除执行输入，保留文字；原样改名仍能复算',async()=>{
  const original=study(),baseline=await createResearchPackage(original);
  const before=await unpack(baseline);
  const {path,dataPath}=manifest(before).assets.find(x=>x.id==='table');
  for(const [name,content] of [[path,strToU8(strFromU8(before[path])+'\n新版为四阶表')],[dataPath,json({table:[[0]]})]]) {
    const incoming=await openResearchZip(zip({...before,[name]:content}));
    const preview=await previewResearchChanges(original,incoming);
    const entry=preview.items.find(x=>x.key==='table@1');
    assert.ok(entry.detachedData);
    assert.equal(entry.status,'modified');
    const after=await apply(original,preview,[entry.key]);
    const returned=after.assets.at(-1);
    assert.equal(returned.data,undefined);assert.equal(returned.evidence,'NOT-CLAIMED');
    assert.match(returned.source,/Replay data detached/);
    if(name===path)assert.match(returned.body,/新版为四阶表/);
    assert.deepEqual(selected(await previewResearchChanges(after,incoming)),[]);
  }
  const moved={...before,'work/moved.md':before[path]};
  delete moved[path];
  const item=(await openResearchZip(zip(moved))).candidates.find(x=>x.asset.id==='table');
  assert.deepEqual(item.asset.data,experiment.data);
  assert.equal(item.detachedData,undefined);
});
