#!/usr/bin/env node
// node --experimental-strip-types scripts/research-examples.mjs [--verify]
// Create missing examples only. Existing files are always verified in place.
import assert from 'node:assert/strict';
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { loadContentLibrary } from '../core/content-library.mjs';
import { analyzeAlgebra } from '../shared/research-algebra.mjs';
import { analyzeGeometry, verifyGeometryCertificate } from '../shared/research-geometry.mjs';
import { analyzeGradientLinearity } from '../shared/research-geometry-general.mjs';
import { prioritize, reviewState, stepStudy, workRemaining } from '../shared/research-run.mjs';
import { assetKey } from '../web/src/research/assets.ts';
import { materialize } from '../web/src/research/branch.ts';
import { auditLedger, claimKey, writeArgument } from '../web/src/research/evidence.ts';
import { decode, digest, encode, packZip, unpackZip } from '../web/src/research/exchange-archive.ts';
import { reachable, verifyPortable } from '../web/src/research/exchange-model.ts';
import {
  createResearchPackage, dependencyGaps, openResearchDirectory, openResearchZip, prepareResearchCopy, previewResearchChanges,
  readResearchPackage, scopeKeys, selectResearchScope,
} from '../web/src/research/exchange.ts';
import { gradientLedger } from '../web/src/research/followups.ts';
import { autoVersion, experimentAsset, projectSnapshot, replaySeed } from '../web/src/research/projection.ts';
import { reconstructInput } from '../web/src/research/reconstruction.ts';
import { buildResearchPrompts, promptPath } from '../web/src/research/research-prompts.ts';
import { addRun, createStudy, integrate, reapplyInput, recordChange, runQuestion, startRun } from '../web/src/research/study.ts';
import { replayTranscript, transcript } from '../web/src/research/transcript.ts';

const { values } = parseArgs({ options: { verify: { type: 'boolean' } } });
const output = new URL('../tmp/research-build/交付样例/', import.meta.url);
const { objects, relations, objectVersion } = loadContentLibrary();
const library = { objects, relations: relations.filter(r => r.layer === 'M'), objectVersion };
const root = materialize(library, []);
const modes = ['initialize', 'focus', 'resume'];

// Order the elements as 0, a, b. The unit slot is unused when requireUnit is false.
const algebra = {
  table: [[0, 0, 0], [0, 0, 0], [0, 0, 1]],
  goal: 'quotient', requireAssociative: true, requireUnit: false, unit: 0,
};
const geometry = { matrix: [['1', '2'], ['2', '4']], df: ['3', '6'], condition: 'symmetric' };
const beta = ['-1', '-2'];
const scalar = '2';
const examples = [
  {
    file: 'semigroup-3-2-1.zip',
    title: '三阶半群的相同行取商',
    question: '在 G = {0,a,b} 上令 b⋆b = a，其余乘积均为 0。不要求单位元。核对结合律与相同行取商 3 → 2 → 1，再研究一般 n 元半群的取等问题。',
    input: { kind: 'algebra', algebra },
    next: { kind: 'algebra', algebra: { ...algebra, table: [[0, 0], [0, 0]] } },
    findings: ['quotient-chain', 'associative-quotient', 'quotient-limit'],
    focus: ['结合律', '不要求右单位律', 'x ∼ y ⇔ ∀t, x ⋆ t = y ⋆ t', '对每个 n ≥ 2', '严格缩小 n − 1 次'],
    guide: [
      '用 0、1、2 依次编码 0、a、b。表中唯一非零项为 `b*b=a`。0 是吸收元。原声明里的右单位律已移除，输入槽 e = 0 不表示 0 是单位元。任意两个元素的积都在 {0,a} 内，再从任一侧乘任意元素均为 0，故两种括号下三重积相等。',
      '第一步核对三阶表。0 和 a 的行相同，b 的行可由末列区分。商类为 {0,a} 与 {b}，商表全零。第二步把二阶商表作为新输入，两行合并为一类。',
      '三阶例严格缩小两次，达到该阶上界。轨迹里的 k 是不同乘积的个数，关于 k 的猜想与取商轮数要分开检验。下一步请给出对任意 n 的构造并证明每层的行划分，或找出取等障碍。有限检验只覆盖所列输入。',
    ],
  },
  {
    file: 'gradient-mod-kernel.zip',
    title: '奇异双线性型的模核梯度',
    question: '在 ℝ² 上取 B(x,y) = (x₁+2x₂)(y₁+2y₂)，K = ker B。何时 B(w,·) = df 有唯一解类 [w]？给定 α = (3,6)、β = (−1,−2)，在 ℝ²/K 中是否有 [w_{α+2β}] = [w_α] + 2[w_β]？',
    input: { kind: 'geometry', geometry },
    next: { kind: 'geometry', geometry: { ...geometry, df: ['0', '1'] } },
    findings: ['condition', 'quotient', 'quotient-proof', 'additivity', 'directional-derivative'],
    focus: ['对称双线性型', '允许退化', 'α+2β', 'ℝ²/K'],
    guide: [
      '只讨论一点处的对称双线性型，撤去原度量的正定性要求。标准基下矩阵为 [[1,2],[2,4]]，右端是协向量的坐标列。第一步解 Bw = α。K 由 (−2,1) 张成，所有解为 (3,0) + K，且 α(w) = 9。第二步只把右端改成 γ = (0,1)，此时 γ(−2,1) = 1，方程无解。',
      '另做组合检验，不占探索步数。β 的一个解为 (−1,0)，α + 2β = (1,2) 的一个解为 (1,0)。请把两个代表元分别加上核向量，再比较所得解类。',
      '下一步请在有限维实向量空间中说明右端消去 K 的必要性与充分性，证明解类映射的线性。区分向量唯一性、解类唯一性和严格上升性。形式推导仍有开放前提，未经内核认证。',
    ],
  },
];

function evidence(study, run) {
  const first = run.state.history[0];
  if (first.step === 'geometry') {
    const analysis = analyzeGradientLinearity(first.seed.geometry, beta, scalar, 'zh');
    // Never record a human confirmation or an external checker receipt.
    return gradientLedger(study.ledger, run, first, analysis, false);
  }
  const claim = {
    id: 'quotient-bound-' + run.id, title: '逐轮取商的终止上界', question: runQuestion(run),
    text: '对任意 n 元半群，按相同行反复取商至多严格缩小 n − 1 次。',
    source: assetKey(experimentAsset(run, first)),
  };
  const ledger = { ...study.ledger, claims: [claim] };
  const argument = writeArgument(ledger, claimKey(claim), [],
    '待复核。若 x ∼ x′ 且 y ∼ y′，则 xy = x′y。对任意 z，(x′y)z = x′(yz) = x′(y′z) = (x′y′)z。因而乘法在商上良定义，并继承结合律。每次严格缩小至少少一个元素，非空商集至少有一个元素。此论证不证明每个阶数都能取等。');
  return { ledger: { ...ledger, routes: [argument] }, assets: [] };
}

function buildExample(example) {
  const study = { ...createStudy(library, example.title), draft: example.question, budget: 2 };
  study.form = reapplyInput(study.form, example.input, root.network);
  const run = startRun(study, materialize(library, study.form.changes),
    { from: 0, to: study.draft.length }, 'zh');
  const first = stepStudy(run.state);
  const next = first.queue.find(work => isDeepStrictEqual(work.seed, example.next));
  assert.ok(next, '未找到指定的第二步，停止生成');
  run.state = stepStudy(prioritize(first, next.key));
  reviewState(run.state);
  run.status = workRemaining(run.state) ? 'paused' : 'complete';
  const { ledger, assets } = evidence(study, run);
  for (const support of auditLedger(ledger).all.values()) assert.equal(support.grade, 'candidate');
  const experiments = run.state.history.map(trial => experimentAsset(run, trial));
  const guide = autoVersion('guide-' + run.id, {
    title: '复算顺序与下一步', kind: 'note', evidence: 'NOT-CLAIMED',
    body: ['本次预算为两步。以下为人工构造的演示材料，推理待独立核对。', ...example.guide].join('\n\n'),
    refs: [runQuestion(run), ...experiments.map(assetKey)],
  });
  const snapshot = projectSnapshot(addRun({ ...study, ledger, additions: [guide, experiments[1], ...assets] }, run));
  // Omit unrelated first-step explorations, keeping the entire replay log and
  // the transitive prerequisites of the selected findings and arguments.
  const scope = scopeKeys(snapshot, snapshot.questionId);
  const selected = snapshot.assets.filter(a => scope.has(assetKey(a)) && a.data?.schema !== 'mcs-outline/1' &&
    (a.data?.schema !== 'mcs-finding/1' || example.findings.includes(a.data.finding.key)));
  return selectResearchScope(snapshot, reachable(snapshot.assets, selected.map(assetKey)));
}

function prompts(snapshot, example) {
  const result = buildResearchPrompts(snapshot, modes, { locale: 'zh', inline: false });
  assert.equal(result.error, '');
  assert.deepEqual(result.gaps, []);
  const focus = result.files[promptPath('focus')];
  for (const text of [example.question, ...example.focus]) assert.ok(focus.includes(text), '聚焦提示词缺少原问题或前提');
  for (const mode of modes) {
    const text = result.files[promptPath(mode)];
    const required = [snapshot.questionId, snapshot.revision, 'results/*.md', '2 / 2', '复算顺序与下一步', '禁止从有限样例外推一般结论'];
    assert.ok(required.every(x => text.includes(x)), '提示词缺少来源、轨迹或证据边界 ' + mode);
  }
  return result.files;
}

function checkMath(run, assets, example) {
  const { state } = run;
  assert.deepEqual(state.history.map(h => h.seed), [example.input, example.next]);
  assert.equal(state.budget, 2);
  assert.ok(state.queue.length > 0);
  for (const h of state.history) {
    assert.ok(!h.error && h.facts.admissible);
    const recorded = assets.find(a => a.data?.schema === 'mcs-experiment/1' && a.data.inputKey === h.key);
    assert.deepEqual(recorded?.data, experimentAsset(run, h).data);
  }
  if (state.input.kind === 'algebra') {
    const table = analyzeAlgebra(state.input.algebra, 'zh');
    assert.ok(table.associative && table.quotientWellDefined && !table.rightUnits.length);
    assert.deepEqual(table.quotientSteps[0].classOf, [0, 0, 1]);
    assert.deepEqual(table.quotientTables, [algebra.table, example.next.algebra.table, [[0]]]);
    assert.deepEqual(table.quotientOrders, [3, 2, 1]);
  } else {
    for (const h of state.history) {
      const input = h.seed.geometry;
      assert.ok(verifyGeometryCertificate(input, analyzeGeometry(input, 'zh'), 'zh'));
    }
    assert.deepEqual(state.history.map(h => h.facts.exists), [true, false]);
    const data = assets.find(a => a.data?.schema === 'mcs-gradient-linearity/1').data;
    assert.deepEqual([data.seed, data.second, data.scalar], [example.input, beta, scalar]);
    const analysis = analyzeGradientLinearity(state.input.geometry, data.second, data.scalar, 'zh');
    assert.equal(analysis.space, 'quotient');
    for (const field of ['kernel', 'projection', 'checks', 'equations', 'coefficientLocus']) {
      assert.deepEqual(data[field], analysis[field]);
    }
    assert.deepEqual(analysis.kernel, [['-2', '1']]);
    const { holds, shiftedCandidate } = analysis.checks.combination;
    assert.ok(holds && shiftedCandidate.sameClass && !shiftedCandidate.sameVector);
    assert.deepEqual(analysis.equations.combination.df, ['1', '2']);
  }
}

async function verify(file, example) {
  // Strict reading verifies manifest.sha256, every file digest and every asset digest.
  const snapshot = await readResearchPackage(file);
  assert.equal(snapshot.title, example.title);
  assert.equal(snapshot.assets.filter(a => a.kind === 'question').length, 1);
  assert.equal(dependencyGaps(snapshot.assets).size, 0);
  assert.ok(snapshot.assets.every(a => !a.file && a.evidence !== 'PROOF'));
  const experiments = snapshot.assets.filter(a => a.kind === 'experiment');
  assert.ok(experiments.length >= 2 && experiments.every(a => a.evidence === 'FINITE'));
  const routes = snapshot.assets.filter(a => a.data?.schema === 'mcs-argument/1');
  assert.equal(routes.length, 1);
  const { argument, support } = routes[0].data;
  assert.ok(!argument.human && !argument.receipt);
  assert.equal(support.grade, 'candidate');
  assert.equal(support.assumes.length, example.input.kind === 'geometry' ? 5 : 0);
  const texts = prompts(snapshot, example);
  const files = await unpackZip(file);
  assert.deepEqual([...files.keys()].filter(p => p.startsWith('prompts/')).sort(), Object.keys(texts).sort());
  for (const [path, bytes] of files) {
    const text = decode(bytes, path);
    verifyPortable(text, path);
    assert.ok(!/"(?:draft|anchorOriginal|localHandle|profileId|token|password|apiKey)"\s*:|[\w.+-]+@(?:[\w-]+\.)+(?!(?:md|json)\b)[a-z]{2,}\b/i.test(text),
      '检测到非演示字段或联系人信息 ' + path);
  }
  for (const [path, text] of Object.entries(texts)) assert.ok(decode(files.get(path)) === text, '提示词不一致 ' + path);

  const blank = createStudy(library, '独立复算');
  const before = projectSnapshot(blank);
  const preview = await previewResearchChanges(before, await openResearchZip(file));
  assert.ok(preview.items.every(item => item.status === 'added' && item.selectable));
  const copy = await prepareResearchCopy(before, preview, preview.items.map(item => item.key), await openResearchZip(file));
  const branch = integrate(blank, before, copy, example.title);
  const imported = projectSnapshot(branch);
  assert.notEqual(branch.id, blank.id);
  assert.notEqual(branch.id, snapshot.projectId);
  assert.equal(branch.parent.id, blank.id);
  assert.equal(imported.questionId, snapshot.questionId);
  assert.equal(imported.assets.length, snapshot.assets.length);
  assert.ok(imported.assets.every(a => a.evidence === 'NOT-CLAIMED'));
  assert.deepEqual(projectSnapshot(blank), before);
  const log = imported.assets.find(a => transcript(a));
  const question = imported.assets.find(a => assetKey(a) === imported.questionId);
  assert.ok(log && question, '缺少可重放的记录或源问题');
  const record = transcript(log);
  assert.deepEqual(replaySeed(question), record.trace[0].seed);
  const form = reconstructInput(log, imported, branch.form, record.trace[0].seed, root);
  const prior = recordChange(branch, form, '重放探索');
  const run = startRun({ ...prior, budget: record.budget }, materialize(library, form.changes), { from: 0, to: 0 }, record.locale);
  run.state = await replayTranscript(record, run.state.input);
  checkMath(run, imported.assets, example);
  run.status = workRemaining(run.state) ? 'paused' : 'complete';
  assert.equal(projectSnapshot(addRun(prior, run)).questionId, runQuestion(run));
  return snapshot.assets.length;
}

if (!values.verify) await mkdir(output, { recursive: true });
for (const example of examples) {
  const path = new URL(example.file, output);
  let expectedHash;
  const existing = await lstat(path).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!existing && !values.verify) {
    const snapshot = buildExample(example);
    const file = await createResearchPackage(snapshot, { locale: 'zh', promptFiles: prompts(snapshot, example) });
    await verify(file, example);
    const bytes = new Uint8Array(await file.arrayBuffer());
    expectedHash = await digest(bytes);
    await writeFile(path, bytes, { flag: 'wx' });
  } else {
    assert.ok(existing?.isFile(), '缺少常规文件 ' + example.file);
  }
  const bytes = await readFile(path);
  const hash = await digest(bytes);
  if (expectedHash) assert.equal(hash, expectedHash, '写入后 ZIP 摘要不同');
  const count = await verify(new Blob([bytes]), example);
  console.log(example.file, '·', count, '项资产 · 3 份提示词 · 已验包、导入独立分支并重放两步 · SHA-256', hash);
}

// A return ZIP contains one new input. The workspace repeats that input and
// adds a draft general argument. Reading either first must not change the result.
function continuation(snapshot,kind){
  const original=snapshot.assets.find(a=>a.kind==='experiment'&&a.data?.seed?.kind===kind);
  const refs=[snapshot.questionId,assetKey(original)];
  if(kind==='algebra'){
    const input={...algebra,table:[[0,0,0,0],[0,0,0,0],[0,0,0,1],[0,0,1,2]]};
    const {associative,quotientOrders,quotientWellDefined}=analyzeAlgebra(input);
    assert.ok(associative&&quotientWellDefined);
    assert.deepEqual(quotientOrders,[4,3,2,1]);
    return [{id:'exercise-four',title:'四元素表的三次严格取商',kind:'experiment',evidence:'FINITE',refs,
      data:{schema:'mcs-experiment/1',seed:{kind,algebra:input},record:{associative,quotientOrders}},
      body:['在 {0,1,2,3} 上取下表。不要求单位元，要求结合律。','',
        ...input.table.map(row=>'    '+row.join(' ')),'',
        '每一步仅合并前两行。按行类的首次出现顺序重新编号，得到 4 → 3 → 2 → 1。此记录只检验四阶输入。'].join('\n')},
    {id:'exercise-all-orders',title:'截断乘法能否在每阶达到上界',kind:'proof',evidence:'NOT-CLAIMED',refs:[snapshot.questionId,'exercise-four@1'],
      body:['待复核。要让 n 元表恰好严格缩小 n − 1 次，可以让每次取商仅少一个元素，并得到同一族的上一张表。',
        '在 {0,…,n−1} 上令 x ⋆ₙ y = max(0,x+y−n)，n ≥ 1。因 x,z < n，两种括号次序均给出 max(0,x+y+z−2n)。',
        '若 n ≥ 2，第 0 行和第 1 行为零。末列的值为 max(0,x−1)，因此它们是唯一相同的两行。',
        '令 π(x)=max(0,x−1)。若 x,y ≥ 1，π(x ⋆ₙ y) 和 π(x) ⋆ₙ₋₁ π(y) 均为 max(0,x+y−n−1)。任一输入为 0 时，两端都是 0。',
        '故 π 是满同态，纤维恰为相同行类。每取一次商，阶数恰减 1，直到单元素。此构造未要求单位元。'].join('\n\n')}];
  }
  const input={matrix:[['0','1'],['1','0']],df:['1','-2'],condition:'nondegenerate'};
  const result=analyzeGeometry(input,'zh');
  assert.ok(verifyGeometryCertificate(input,result,'zh'));
  assert.deepEqual(result.particular,['-2','1']);
  assert.equal(result.directionalDerivative,'-4');
  return [{id:'exercise-descent',title:'唯一梯度也可能给出下降方向',kind:'experiment',evidence:'FINITE',refs,
    data:{schema:'mcs-experiment/1',seed:{kind,geometry:input},record:{certificate:result.certificate}},
    body:'另取对称非退化型 B(x,y)=x₁y₂+x₂y₁，微分 α=(1,−2)。方程 w₂=1、w₁=−2 唯一确定 w=(−2,1)。但 α(w)=−4。这是正定性换成非退化之后的实验，与原奇异型的模核问题分开。'},
  {id:'exercise-positivity',title:'从所有非零微分的上升性找回正定性',kind:'proof',evidence:'NOT-CLAIMED',refs:[snapshot.questionId,'exercise-descent@1'],
    body:['以下一般论证待独立复核。设 V 为有限维实向量空间，B 为对称非退化双线性型。每个微分 α ∈ V* 唯一对应向量 w，使 B(w,·)=α。',
      '若 B 正定，α ≠ 0 蕴含 w ≠ 0，故 α(w)=B(w,w)>0。',
      '反之，若每个非零微分都满足 α(w)>0，任取非零 v。由非退化性，α=B(v,·) 非零。由解的唯一性 w=v，故 B(v,v)>0。',
      '这说明在该背景下，两种条件等价。退化型的良定义与解类仍须单独讨论。'].join('\n\n')}];
}

async function keepSample(path,expected){
  const stat=await lstat(path).catch(error=>{if(error.code!=='ENOENT')throw error;});
  if(!stat&&!values.verify)await writeFile(path,expected,{flag:'wx'});
  else assert.ok(stat?.isFile(),'缺少常规样例文件 '+path.pathname.split('/').at(-1));
  const bytes=await readFile(path);
  assert.equal(await digest(bytes),await digest(expected),'原样例有变化，保留原件。请在独立副本复验。');
  return bytes;
}

async function returnExamples(example){
  const original=new Blob([await readFile(new URL(example.file,output))]);
  const snapshot=await readResearchPackage(original);
  const {projectId,revision,title,questionId}=snapshot;
  const {kind}=example.input;
  const entries=continuation(snapshot,kind),files=new Map(),changes=[];
  for(const {body,...item} of entries){
    const path=item.id+'.md';
    files.set(path,encode(body));
    changes.push({...item,path,version:'1',source:'MCS 往返练习',sha256:await digest(body)});
  }
  const resultFiles=count=>new Map([['changes.json',encode(JSON.stringify({
    schema:'mcs-research-changes/1',projectId,revision,title,questionId,changes:changes.slice(0,count),
  },null,2))],...[...files].slice(0,count)]);
  const zip=packZip(resultFiles(1));
  const file=new Blob([await keepSample(new URL(kind+'-return.zip',output),new Uint8Array(await zip.arrayBuffer()))]);
  const folder=new URL(kind+'-workspace/',output);
  if(!values.verify)await mkdir(folder,{recursive:true});
  assert.ok((await lstat(folder)).isDirectory());
  const paths=[];
  for(const [name,bytes] of resultFiles(2)){
    const path=new URL(name,folder);
    await keepSample(path,bytes);
    paths.push({name,path});
  }
  const readZip=()=>openResearchZip(file);
  const readFolder=()=>openResearchDirectory({name:kind+'-workspace',kind:'directory',async *values(){
    for(const {name,path} of paths)yield {kind:'file',name,getFile:async()=>new File([await readFile(path)],name)};
  }});
  for(const sequence of [[readZip,readFolder],[readFolder,readZip]]){
    let study=createStudy(library,'空白接收方');
    for(const load of [()=>openResearchZip(original),...sequence]){
      const current=projectSnapshot(study);
      const preview=await previewResearchChanges(current,await load());
      assert.ok(preview.items.every(row=>['added','same'].includes(row.status)));
      const selected=preview.items.filter(row=>row.selectable).map(row=>row.key);
      if(!selected.length)continue;
      const next=await prepareResearchCopy(current,preview,selected,await load());
      study=integrate(study,current,next,'续研');
    }
    const merged=projectSnapshot(study);
    assert.equal(merged.assets.length,snapshot.assets.length+entries.length);
    const resume=buildResearchPrompts(merged,['resume'],{locale:'zh',inline:true}).files[promptPath('resume')];
    for(const item of entries){
      const stored=merged.assets.filter(a=>a.id===item.id);
      assert.equal(stored.length,1);
      assert.equal(stored[0].evidence,'NOT-CLAIMED');
      assert.equal(stored[0].body,item.body);
      assert.ok(resume.includes(item.title));
      if(item.kind==='experiment'){
        const s=replaySeed(stored[0]);
        const form=reconstructInput(stored[0],merged,study.form,s,root);
        const run=startRun({...study,form,budget:1},materialize(library,form.changes),{from:0,to:0},'zh');
        const h=stepStudy(run.state).history[0];
        assert.deepEqual(h.seed,item.data.seed);
        assert.ok(h.facts.admissible);
        if(kind==='algebra')assert.equal(h.facts.quotientDepth,3);
        else assert.equal(h.facts.direction,'-4');
      }
    }
  }
  console.log(kind+'-return.zip · '+kind+'-workspace · 两种顺序整合、去重、复算与续研提示词通过');
}
for(const example of examples)await returnExamples(example);

const readme=[
  '# 两次可复算的研究 · 相同行取商与模核梯度','',
  '请先解压这份练习材料。打开 [MCS 前沿研究](http://127.0.0.1:3784/lab)，按下列顺序选取里面的文件。两组练习各用一项空白研究。起始包和成果包都保留为 ZIP，两个工作目录保持展开。','',
  '## 代数','',
  '1. 在「打包与带回」选择 [三阶研究包](semigroup-3-2-1.zip)，查看资产，选中可整合项，整合到新分支。',
  '2. 在「研究资产」找到复算记录，点「逐步重放」。检查 3 → 2 → 1。猜一猜对任意 n 能否恰好严格缩小 n − 1 次。',
  '3. 在「打包与带回」切换到「带回与整合」，选择 [四阶成果](algebra-return.zip)。预览新增材料并整合到新分支。',
  '4. 读取 [代数工作目录](algebra-workspace/)。刚才的表应显示相同，另有一条一般构造论证。只选新增材料，核对后整合。一次性读取时重选原目录。',
  '5. 打开「打包与带回」，在「导出范围」选以「在 G」开头的原问题。展开「附带研究提示词」，选「从断点续研」，预览任务文件。检查四阶表和待复核的论证是否都在。也可到[提示词与模板](http://127.0.0.1:3784/prompts)，搜索「研究任务」。',
  '6. 打开「研究资产」，在「按问题归集」选原问题。找到「四元素表的三次严格取商」，点「载入复算」再发起研究。检查 4 → 3 → 2 → 1。这只能说明四阶可行。亲自核对一般论证中的三个环节。截断乘法为什么结合？为何只有前两行合并？取商后哪一个映射把乘法带回同一构造？','',
  '## 几何','',
  '在另一项研究中依次读取 [模核梯度研究包](gradient-mod-kernel.zip)、[下降方向成果](geometry-return.zip) 与 [几何工作目录](geometry-workspace/)。参照上面的步骤，先逐步重放奇异型的计算，检查解类是否唯一。带回新成果后选以「在 ℝ²」开头的原问题，生成续研提示词。再从研究资产载入「唯一梯度也可能给出下降方向」，发起研究并核对 df(w) = −4。最后检查一般论证中如何从任意非零向量构造出非零微分。','',
  '## 保持可复验','',
  '逐步重放后，研究台会新建一个以「复算」开头的问题。新增材料仍属于起始包中的原问题。两者分别选材。起始研究包各带三份任务文件，解压后见 prompts/。外部成果包与工作目录只含增量，请从原问题带回。所有新写的一般论证待复核。文献新颖性未查。','',
  '请把供改写的材料另存一份。changes.json 中的 sha256 对应 UTF-8 正文字节。修改正文后应按新版本更新清单和摘要，再从预览确认差异。不要把个人备份当作交换包。','',
].join('\n');
const bundle=new Map([['README.md',encode(readme)]]);
for(const example of examples){
  const {kind}=example.input;
  const paths=[example.file,kind+'-return.zip',kind+'-workspace/changes.json'];
  const changes=JSON.parse(await readFile(new URL(paths[2],output),'utf8')).changes;
  for(const item of changes){
    assert.match(item.path,/^exercise-[a-z-]+\.md$/);
    paths.push(kind+'-workspace/'+item.path);
  }
  for(const path of paths)bundle.set(path,new Uint8Array(await readFile(new URL(path,output))));
}
const portable=packZip(bundle);
await keepSample(new URL('README.md',output),bundle.get('README.md'));
const saved=await keepSample(new URL('MCS-exercises.zip',output),new Uint8Array(await portable.arrayBuffer()));
assert.deepEqual(await unpackZip(new Blob([saved])),bundle);
console.log('MCS-exercises.zip · 已核对目录结构及全部 '+bundle.size+' 个文件');

