import assert from 'node:assert/strict';
import { handleRequest } from '../worker/index.js';

// Stage 2: every upstream request is mocked; no real changes.
const key = 'mock-update-secret';
const roomId = '00000000-0000-4000-8000-00000000001a';
const a = '00000000-0000-4000-8000-00000000002b';
const b = '00000000-0000-4000-8000-00000000003c';
const c = '00000000-0000-4000-8000-00000000004d';
const room = { uuid: roomId, name: 'Original', note: 'Original note', backchannelingEnabled: true,
  status: 'Default', created: '2026-11-18T12:00:00Z', updated: '2026-12-13T12:00:00Z',
  nomis: [{ uuid: a, name: 'A' }, { uuid: b, name: 'B' }] };
const secret = 'PRIVATE_UPSTREAM_FIELD';
const logs = [];
const originalError = console.error;
console.error = line => logs.push(JSON.parse(line));
async function rpc(method, params, fetchFn, env = { NOMI_API_KEY: key }) {
  const response = await handleRequest(new Request('https://bridge.test/mcp', {
    method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }), env, fetchFn);
  assert.equal(response.status, 200);
  return response.json();
}
const call = (args, fn, env) => rpc('tools/call', { name: 'update_room', arguments: args }, fn, env);
const report = response => JSON.parse(response.result.content[0].text);
let discoveryCalls = 0;
const tools = (await rpc('tools/list', {}, async () => { discoveryCalls++; })).result.tools;
const tool = tools.find(t => t.name === 'update_room');
assert.equal(discoveryCalls, 0);
assert.deepEqual(tool.annotations, { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true });
assert.deepEqual(tool.inputSchema.required, ['room_id']);
assert.equal(tool.inputSchema.additionalProperties, false);
assert.equal(tool.inputSchema.anyOf.length, 4);

for (const [changes, payload, expected] of [
  [{ name: 'Renamed' }, { name: 'Renamed' }, { ...room, name: 'Renamed' }],
  [{ note: '' }, { note: '' }, { ...room, note: '' }],
  [{ backchanneling_enabled: false }, { backchannelingEnabled: false }, { ...room, backchannelingEnabled: false }],
  [{ nomi_ids: [c.toUpperCase(), a] }, { nomiUuids: [c.toUpperCase(), a] }, { ...room, nomis: [{ uuid: a, name: 'A' }, { uuid: c, name: 'C' }] }],
  [{ name: 'Combined', note: 'New note', backchanneling_enabled: false, nomi_ids: [b] },
    { name: 'Combined', note: 'New note', backchannelingEnabled: false, nomiUuids: [b] },
    { ...room, name: 'Combined', note: 'New note', backchannelingEnabled: false, nomis: [{ uuid: b, name: 'B' }] }],
]) {
  const calls = [];
  const res = await call({ room_id: roomId.toUpperCase(), ...changes }, async (url, opts) => {
    calls.push({ url, opts });
    return Response.json({ ...expected, private: secret, nomis: expected.nomis.map(n => ({ ...n, private: secret })) });
  });
  assert.equal(calls.length, 1, 'Only one PUT, no implicit GET or other write');
  const { url, opts } = calls[0];
  assert.equal(url, `https://api.nomi.ai/v1/rooms/${roomId.toUpperCase()}`);
  assert.equal(opts.method, 'PUT');
  assert.equal(opts.redirect, 'manual');
  assert.deepEqual(opts.headers, { Authorization: key, 'Content-Type': 'application/json' });
  assert.deepEqual(JSON.parse(opts.body), payload, 'Omitted fields must stay omitted');
  assert.ok(!res.result.isError);
  assert.deepEqual(report(res), expected);
  assert.ok(!JSON.stringify(res).includes(secret));
}
// The same validator is used for update receipts. Accept live Roleplay metadata.
const roleplayReceipt = { ...room, name: 'Renamed', nomis: room.nomis.map(n => ({
  ...n, gender: 'Female', created: '2026-04-02T18:47:30.249Z', relationshipType: 'Roleplay',
})) };
let roleplayCalls = 0;
const roleplayUpdate = await call({ room_id: roomId, name: 'Renamed' }, async (url, opts) => {
  roleplayCalls++;
  assert.equal(opts.method, 'PUT');
  assert.deepEqual(JSON.parse(opts.body), { name: 'Renamed' });
  return Response.json({ ...roleplayReceipt, type: 'ApiRoom', settings: {}, generatingSpeechGroupChatMessageId: null });
});
assert.equal(roleplayCalls, 1);
assert.ok(!roleplayUpdate.result.isError);
assert.deepEqual(report(roleplayUpdate), roleplayReceipt);
let invalidCalls = 0;
const invalidFetch = async () => { invalidCalls++; return Response.json(room); };
for (const args of [
  {}, { room_id: '../bad', name: 'X' }, { room_id: roomId }, { room_id: roomId, name: '' },
  { room_id: roomId, name: '  ' }, { room_id: roomId, name: null }, { room_id: roomId, name: 'x'.repeat(101) },
  { room_id: roomId, note: null }, { room_id: roomId, note: 'x'.repeat(1001) },
  { room_id: roomId, backchanneling_enabled: null }, { room_id: roomId, backchanneling_enabled: 'false' },
  { room_id: roomId, nomi_ids: null }, { room_id: roomId, nomi_ids: [] },
  { room_id: roomId, nomi_ids: [a, a.toUpperCase()] }, { room_id: roomId, nomi_ids: ['../bad'] },
  { room_id: roomId, nomi_ids: Array.from({ length: 11 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`) },
]) {
  const res = await call(args, invalidFetch);
  assert.equal(res.result.isError, true);
  assert.equal(report(res).operationStatus, 'not_started');
}
assert.equal((await call({ room_id: roomId, name: 'X', extra: true }, invalidFetch)).error.code, -32602);
assert.equal(report(await call({ room_id: roomId, name: 'X' }, invalidFetch, {})).operationStatus, 'not_started');
assert.equal(invalidCalls, 0);

for (const [label, changes, factory, expected, type] of [
  ['wrong Room', { name: 'X' }, () => Response.json({ ...room, uuid: a, name: 'X' }), 'unknown'],
  ['unchanged name', { name: 'X' }, () => Response.json(room), 'unknown'],
  ['unchanged note', { note: 'X' }, () => Response.json(room), 'unknown'],
  ['unchanged backchanneling', { backchanneling_enabled: false }, () => Response.json(room), 'unknown'],
  ['unchanged membership', { nomi_ids: [c] }, () => Response.json(room), 'unknown'],
  ['duplicate receipt participants', { nomi_ids: [a, b] }, () => Response.json({ ...room, nomis: [room.nomis[0], room.nomis[0]] }), 'unknown'],
  ['partly applied update', { name: 'X', note: 'Y' }, () => Response.json({ ...room, name: 'X' }), 'unknown'],
  ['malformed receipt', { name: 'X' }, () => Response.json({ ...room, name: 'X', nomis: [null] }), 'unknown'],
  ['non JSON success', { name: 'X' }, () => new Response(secret), 'unknown'],
  ['timeout', { note: 'X' }, () => Response.json({ error: { type: 'NoResponseFromServer', detail: secret } }, { status: 500 }), 'unknown', 'NoResponseFromServer'],
  ['transport failure', { name: 'X' }, () => { throw Error(secret); }, 'unknown'],
  ['not found', { name: 'X' }, () => Response.json({ error: { type: 'RoomNotFound', detail: secret } }, { status: 404 }), 'not_started', 'RoomNotFound'],
  ['invalid body', { name: 'X' }, () => Response.json({ error: { type: 'InvalidBody', detail: secret } }, { status: 400 }), 'not_started', 'InvalidBody'],
  ['note rejected', { note: 'X' }, () => Response.json({ error: { type: 'NoteNotAccepted' } }, { status: 400 }), 'not_started', 'NoteNotAccepted'],
  ['combined note rejected', { note: 'X', name: 'Y' }, () => Response.json({ error: { type: 'NoteNotAccepted' } }, { status: 400 }), 'unknown', 'NoteNotAccepted'],
  ['combined membership rejected', { nomi_ids: [c], name: 'Y' }, () => Response.json({ error: { type: 'RoomNomiCountTooSmall' } }, { status: 400 }), 'unknown', 'RoomNomiCountTooSmall'],
  ['server failure with matching snapshot', { name: 'X' }, () => Response.json({ ...room, name: 'X' }, { status: 500 }), 'unknown'],
  ['unrecognized error', { name: 'X' }, () => Response.json({ error: { type: secret } }, { status: 400 }), 'unknown'],
]) {
  let count = 0;
  const res = await call({ room_id: roomId, ...changes }, async () => { count++; return factory(); });
  assert.equal(count, 1, label);
  assert.equal(res.result.isError, true, label);
  const data = report(res);
  assert.equal(data.operationStatus, expected, label);
  assert.equal(data.errorType, type, label);
  assert.match(data.error, /Do not retry automatically/);
  assert.match(data.error, /get_room/);
  assert.ok(!JSON.stringify(res).includes(secret));
}
console.error = originalError;
for (const value of [key, roomId, a, b, c, secret, 'Original note', 'New note']) {
  assert.ok(!JSON.stringify(logs).includes(value), 'Diagnostics must exclude private data');
}
console.log('PASS: Stage 2 partial Room updates, receipt matching, conservative outcomes and no retries (mock network only).');
