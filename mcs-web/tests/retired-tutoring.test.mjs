import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, jsonCall } from './helpers.mjs';

// 旧数据留在档案里。已下线的服务不能继续收发消息或产生新事件。
let server;
before(async () => { server = await startTestServer(); });
after(async () => { await server?.cleanup(); });

test('网站不再注册辅导状态、会话或回合接口', async () => {
  assert.equal(Object.hasOwn(server, 'tutor'), false);
  for (const [method, path] of [
    ['GET', 'status'], ['POST', 'sessions'], ['GET', 'sessions/old'],
    ['POST', 'sessions/old/turns'], ['GET', 'turns/old'],
  ]) {
    const { status, payload } = await jsonCall(server.origin, '/api/v2/tutor/' + path, {
      method, ...(method === 'POST' ? { body: {} } : {}),
    });
    assert.equal(status, 404, method + ' ' + path);
    assert.equal(payload.error.code, 'NOT_FOUND');
  }
  const { payload } = await jsonCall(server.origin, '/api/v2/health');
  assert.equal(payload.data.ok, true);
  assert.equal(Object.hasOwn(payload.data, 'tutor'), false);
  const { payload: coverage } = await jsonCall(server.origin, '/api/v2/ontology/coverage');
  assert.doesNotMatch(JSON.stringify(coverage.data), /deeptutor/i);
});

test('旧版辅导记录可以导入和再导出，在线写入拒绝冒用历史来源', async () => {
  const source = { kind: 'deeptutor', ref: 'legacy-turn' };
  const events = ['tutor_message', 'evaluation'].map((kind, index) => ({
    kind, eventId: 'history-' + index, nodeId: 'limit:bridge', source,
    occurredAt: '2026-01-02T00:00:0' + index + '.000Z',
    payload: { text: '旧档案样例 ' + index }, ontologyVersion: 'previous-version',
  }));
  const bundle = { schema: 'mcs-web-profile-export/1', profile: { name: '历史样例' }, events, notes: [] };
  const response = await jsonCall(server.origin, '/api/v2/import', { method: 'POST', body: { bundle } });
  assert.equal(response.status, 200, JSON.stringify(response.payload.error));
  const path = '/api/v2/profiles/' + response.payload.data.profile.id;
  for (const event of [
    { ...events[0], source: { kind: 'browser', ref: 'ui' } },
    { ...events[1] },
  ]) {
    const live = await jsonCall(server.origin, path + '/events', {
      method: 'POST', body: { event: { ...event, eventId: 'new-' + event.kind, importing: true }, importing: true },
    });
    assert.equal(live.status, 400);
    assert.equal(live.payload.error.code, 'BAD_REQUEST');
  }
  const read = await jsonCall(server.origin, path + '/events');
  assert.equal(read.payload.data.events.length, 2);
  const exported = await jsonCall(server.origin, path + '/export');
  assert.equal(exported.payload.data.events.length, 2);
  for (const original of events) {
    const saved = exported.payload.data.events.find(entry => entry.eventId === original.eventId);
    assert.ok(saved);
    for (const [key, value] of Object.entries(original)) assert.deepEqual(saved[key], value, key);
  }
});
