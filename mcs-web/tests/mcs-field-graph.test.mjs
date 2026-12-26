import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldOverview } from '../web/src/explore/fieldOverviews.ts';
import { branchGraph, hasBranchGraph, fieldTitle } from '../web/src/explore/fieldGraphModel.ts';
import { createMcsAtlas } from '../shared/mcs-atlas.mjs';
import { MCS_CROSS_FIELDS } from '../shared/mcs-crossfields.mjs';
import { loadContentLibrary } from '../core/content-library.mjs';
import { mcsPresentation } from '../shared/mcs-presentation.mjs';
import { startTestServer, jsonCall } from './helpers.mjs';

function checkConnected(ids, edges, scope) {
  const all = new Set(ids);
  assert.equal(all.size, ids.length, scope);
  const seen = new Set([ids[0]]);
  for (const {from, to} of edges) {
    assert(from !== to && all.has(from) && all.has(to), scope);
  }
  for (let i = 0; i < ids.length; i++) {
    for (const {from, to} of edges) {
      if (seen.has(from) || seen.has(to)) seen.add(from).add(to);
    }
  }
  assert.deepEqual(seen, all, scope);
}

test('学科导览跨分支组织概念，收录量不能把微分几何的主线提升为整个几何的主线', () => {
  const field = 'atlas:geometry', branch = 'atlas:differential-geometry';
  const entries = ['smooth-manifold','tangent','forms'].map(key => ({id:'learn:tdg:'+key, branch, field}));
  const relations = [{id:'a', from:entries[0].id, to:entries[1].id, kind:'hardPrereq'}];
  assert.equal(hasBranchGraph(field), false);
  assert.deepEqual(branchGraph(field, entries, relations, 7), {nodes:[], edges:[]});
  assert.equal(branchGraph(branch, entries, relations, 7).nodes[0], entries[0]);
  assert.equal(fieldOverview(branch, false), undefined);
  assert.equal(fieldOverview('atlas:unknown', false), undefined);
  for (const compact of [false, true]) {
    const {nodes, edges} = fieldOverview(field, compact);
    assert.deepEqual(nodes.map(n => n.title.zh),
      ['几何空间','图形','几何结构','几何变换','不变量','坐标','度量'].slice(0, compact ? 5 : 7));
    assert(edges.some(e => e.from === 'figure' && e.verb.zh === '位于' && e.to === 'space'));
    assert(edges.some(e => e.from === 'transformation' && e.verb.zh === '保持' && e.to === 'invariant'));
  }
  const limited = fieldOverview(field, false, new Set([branch, entries[0].id]));
  assert.equal(limited.nodes[0].title.zh, '几何空间');
  assert.deepEqual(limited.nodes.flatMap(n => n.examples), [branch]);
  assert.equal(fieldOverview('atlas:analysis', false).nodes[0].title.zh, '极限');
  assert.equal(fieldOverview('atlas:algebra', false).nodes[0].title.zh, '代数结构');
});

test('八个学科的导览在宽窄屏上均连通，例子只引用已有条目、分支或有来源的交叉介绍', async () => {
  const {objects, relations} = loadContentLibrary();
  const data = {objects, relations, presentation:mcsPresentation(objects)};
  const fields = createMcsAtlas(data).root.children.filter(n => n.id !== 'atlas:collected');
  assert.equal(fields.length, 8);
  const app = await startTestServer({ lean: { enabled: false } });
  try {
    const { entries } = (await jsonCall(app.origin, '/api/v2/ontology/mcs-explore')).payload.data;
    const index = new Set(entries.map(n => n.id));
    const defined = pair => pair.zh.trim() && pair.en.trim();
    for (const {id} of fields) {
      const atlas = createMcsAtlas(data, false, id);
      for (const compact of [false, true]) {
        const {nodes, edges} = fieldOverview(id, compact);
        assert(nodes.length >= 5 && nodes.length <= (compact ? 5 : 7), id);
        checkConnected(nodes.map(n => n.key), edges, id);
        for (const n of nodes) {
          assert(!n.id && !n.ref && defined(n.title) && defined(n.note), n.key);
          assert(n.examples.length, n.key);
          for (const example of n.examples) {
            assert(index.has(example) || atlas.byId[example]?.depth === 2 ||
              MCS_CROSS_FIELDS.some(c => c.id === example && c.sources.length), example);
          }
        }
        for (const e of edges) assert(!e.kind && !e.id && defined(e.verb) && defined(e.note), id);
      }
    }
  } finally {
    await app.cleanup();
  }
});

test('进入对应分支后才展示选读主线，沿已登记关系可走到全部节点', async () => {
  const app = await startTestServer({ lean: { enabled: false } });
  try {
    const { entries, relations } = (await jsonCall(app.origin, '/api/v2/ontology/mcs-explore')).payload.data;
    const centers = {
      'atlas:differential-geometry': 'learn:tdg:smooth-manifold',
      'atlas:group-theory': 'group:group-concept',
      'atlas:point-set-topology': 'top:space',
    };
    for (const [branch, center] of Object.entries(centers)) {
      for (const count of [5, 7]) {
        const { nodes, edges } = branchGraph(branch, entries, relations, count);
        assert.equal(nodes[0].id, center);
        assert.equal(nodes.length, count, branch);
        assert(nodes.every(n => entries.includes(n) && n.branch === branch && fieldTitle(n, 'zh') && fieldTitle(n, 'en')));
        assert(edges.every(e => relations.includes(e)), '保留实际关系、端点、方向和证据');
        checkConnected(nodes.map(n => n.id), edges, branch);
      }
    }
  } finally {
    await app.cleanup();
  }
});

test('分支限定精确到同一学科内的分支，筛选不扩大范围，联合前提和讲解引用不会变成二元推导', () => {
  const branch = 'atlas:differential-geometry';
  const items = ['a', 'b', 'c', 'd', 'other'].map(id => ({
    id, field:'atlas:geometry', branch: id === 'other' ? 'atlas:euclidean-geometry' : branch, body: true, zh: '同名节点',
  }));
  const relations = [
    { id: '1', from: 'b', to: 'a', kind: 'hardPrereq' },
    { id: '2', from: 'b', to: 'c', kind: 'application' },
    { id: '3', from: 'a', to: 'c', kind: 'deduction', premises: ['a', 'd'] },
    { id: '4', from: 'a', to: 'd', kind: 'reading' },
    { id: '5', from: 'c', to: 'd', kind: 'noteReference' },
    { id: '6', from: 'other', to: 'a', kind: 'bridge' },
    { id: '7', from: 'c', to: 'missing', kind: 'softPrereq' },
  ];
  const result = branchGraph(branch, items, relations, 5);
  assert.equal(result.nodes[0].id, 'b');
  assert.equal(result.nodes.length, 4);
  assert.deepEqual(result.edges, [relations[1], relations[0]]);
  assert.deepEqual(branchGraph(branch, items.toReversed(), relations.toReversed(), 5), result);
  assert.deepEqual(branchGraph(branch, items.slice(0, 4), relations, 5), result);
  assert.deepEqual(branchGraph(branch, [], relations, 5), { nodes: [], edges: [] });
});
