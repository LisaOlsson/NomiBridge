import assert from 'node:assert/strict';
import { handleRequest } from '../worker/index.js';

// Stage 3: mocked fetch only; no real deletion.
const key = 'mock-delete-secret';
const roomId = '00000000-0000-4000-8000-00000000001a';
const privateData = 'PRIVATE_UPSTREAM_FIELD';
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
const call = (args, fn, env) => rpc('tools/call', { name: 'delete_room', arguments: args }, fn, env);
const report = response => JSON.parse(response.result.content[0].text);
let invalidCalls = 0;
const invalidFetch = async () => { invalidCalls++; return new Response(null, { status: 204 }); };
const tools = (await rpc('tools/list', {}, invalidFetch)).result.tools;
const tool = tools.find(t => t.name === 'delete_room');
assert.deepEqual(tool.annotations, { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true });
assert.deepEqual(tool.inputSchema.required, ['room_id', 'confirm']);
assert.equal(tool.inputSchema.properties.confirm.const, true);
assert.equal(tool.inputSchema.additionalProperties, false);
for (const args of [
  {}, { room_id: roomId }, { room_id: roomId, confirm: false }, { room_id: roomId, confirm: null },
  { room_id: roomId, confirm: 'true' }, { room_id: roomId, confirm: 1 },
  { room_id: '../bad', confirm: true }, { room_id: [roomId], confirm: true }, { confirm: true },
]) {
  const res = await call(args, invalidFetch);
  assert.equal(res.result.isError, true);
  assert.equal(report(res).operationStatus, 'not_started');
}
const args = { room_id: roomId, confirm: true };
assert.equal((await call({ ...args, extra: true }, invalidFetch)).error.code, -32602);
assert.equal(report(await call(args, invalidFetch, {})).operationStatus, 'not_started');
assert.equal(invalidCalls, 0, 'Discovery and invalid calls never contact Nomi');

for (const status of [200, 204]) {
  const calls = [];
  const res = await call(args, async (url, opts) => {
    calls.push({ url, opts });
    const response = new Response(null, { status });
    response.json = () => { assert.fail('Deletion success must not parse JSON'); };
    return response;
  });
  assert.equal(calls.length, 1, 'Exactly one DELETE, no implicit reads or writes');
  assert.equal(calls[0].url, `https://api.nomi.ai/v1/rooms/${roomId}`);
  assert.deepEqual(calls[0].opts, { method: 'DELETE', redirect: 'manual', headers: { Authorization: key } });
  assert.ok(!res.result.isError);
  assert.deepEqual(report(res), { roomId, operationStatus: 'confirmed' });
}
for (const [label, factory, expected, type, format] of [
  ['not found', () => Response.json({ error: { type: 'RoomNotFound', detail: privateData } }, { status: 404 }), 'not_started', 'RoomNotFound', 'json'],
  ['invalid route', () => Response.json({ error: { type: 'InvalidRouteParams' } }, { status: 400 }), 'not_started', 'InvalidRouteParams', 'json'],
  ['rate limited', () => Response.json({ error: { type: 'TooManyRequests' } }, { status: 429 }), 'not_started', 'TooManyRequests', 'json'],
  ['unrecognized error', () => Response.json({ error: { type: privateData } }, { status: 400 }), 'unknown', undefined, 'json'],
  ['server failure', () => Response.json({ error: { type: 'RoomNotFound' } }, { status: 500 }), 'unknown', 'RoomNotFound', 'json'],
  ['transport failure', () => { throw Error(privateData); }, 'unknown'],
  ['non JSON error', () => new Response(privateData, { status: 502 }), 'unknown', undefined, 'non_json'],
  ['unexpected success body', () => Response.json({ privateData }), 'unknown', undefined, 'unexpected_body'],
  ['whitespace body', () => new Response(' '), 'unknown', undefined, 'unexpected_body'],
  ['accepted but not completed', () => new Response(null, { status: 202 }), 'unknown', undefined, 'empty'],
  ['unexpected success status', () => new Response(null, { status: 201 }), 'unknown', undefined, 'empty'],
  ['unreadable success', () => ({ ok: true, status: 200, headers: new Headers(), arrayBuffer: async () => { throw Error(privateData); } }), 'unknown', undefined, 'unreadable'],
  ['redirect', () => new Response(null, { status: 302, headers: { Location: 'https://example.test/' } }), 'unknown', undefined, 'non_json'],
]) {
  let count = 0;
  const res = await call(args, async () => { count++; return factory(); });
  assert.equal(count, 1, label + ': no retry');
  assert.equal(res.result.isError, true, label);
  const data = report(res);
  assert.equal(data.operationStatus, expected, label);
  assert.equal(data.errorType, type, label);
  assert.equal(data.responseFormat, format, label);
  assert.match(data.error, /Do not retry automatically/);
  assert.match(data.error, /get_room or list_rooms/);
  assert.ok(!JSON.stringify(res).includes(privateData));
  assert.ok(!JSON.stringify(res).includes(key));
}
console.error = originalError;
for (const value of [key, roomId, privateData]) {
  assert.ok(!JSON.stringify(logs).includes(value), 'Diagnostics must exclude private data');
}
console.log('PASS: Stage 3 Room deletion, explicit confirmation, empty receipts, uncertain outcomes and no retries (mock network only).');
