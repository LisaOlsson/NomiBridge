import assert from 'node:assert/strict';
import { handleRequest } from '../worker/index.js';

// Stage 1: every upstream request is injected and mocked.
const key = 'mock-detail-secret';
const nomiId = '00000000-0000-4000-8000-00000000001a';
const roomId = '00000000-0000-4000-8000-00000000002b';
const created = '2026-11-18T12:00:00.000Z';
const nomi = { uuid: nomiId, name: 'Test Nomi', gender: 'Female', created, relationshipType: 'Friend' };
const room = { uuid: roomId, name: 'Test Room', created, updated: '2026-12-13T08:00:00Z',
  status: 'Default', backchannelingEnabled: false, note: '', nomis: [nomi] };
const privateData = 'PRIVATE_UPSTREAM_FIELD';
async function rpc(method, params, fetchFn, env = { NOMI_API_KEY: key }) {
  const res = await handleRequest(new Request('https://bridge.test/mcp', {
    method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }), env, fetchFn);
  assert.equal(res.status, 200);
  return res.json();
}
const noFetch = () => { assert.fail('Unexpected upstream request'); };
const tools = (await rpc('tools/list', {}, noFetch)).result.tools;
for (const [name, idField, id, entity, endpoint, notFound] of [
  ['get_nomi', 'nomi_id', nomiId, nomi, 'nomis', 'NomiNotFound'],
  ['get_room', 'room_id', roomId, room, 'rooms', 'RoomNotFound'],
]) {
  const tool = tools.find(t => t.name === name);
  assert.deepEqual(tool.annotations, { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true });
  assert.deepEqual(tool.inputSchema.required, [idField]);
  assert.equal(tool.inputSchema.additionalProperties, false);
  const call = (args, fn, env) => rpc('tools/call', { name, arguments: args }, fn, env);
  let count = 0;
  const upstream = endpoint === 'rooms'
    ? { ...entity, private: privateData, nomis: [{ ...nomi, private: privateData }] }
    : { ...entity, private: privateData };
  const success = await call({ [idField]: id.toUpperCase() }, async (url, opts) => {
    count++;
    assert.equal(url, `https://api.nomi.ai/v1/${endpoint}/${id.toUpperCase()}`);
    assert.equal(opts.method, 'GET');
    assert.equal(opts.redirect, 'manual');
    assert.deepEqual(opts.headers, { Authorization: key });
    assert.equal(opts.body, undefined);
    return Response.json(upstream);
  });
  assert.equal(count, 1);
  assert.ok(!success.result.isError);
  assert.deepEqual(JSON.parse(success.result.content[0].text), entity);
  assert.ok(!JSON.stringify(success).includes(privateData));
  assert.ok(!JSON.stringify(success).includes(key));

  let invalidCalls = 0;
  const invalidFetch = async () => { invalidCalls++; return Response.json(entity); };
  for (const args of [{}, { [idField]: null }, { [idField]: [id] }, { [idField]: '../bad' }]) {
    assert.equal((await call(args, invalidFetch)).result.isError, true);
  }
  assert.equal((await call({ [idField]: id, extra: true }, invalidFetch)).error.code, -32602);
  assert.equal((await call({ [idField]: id }, invalidFetch, {})).result.isError, true);
  assert.equal(invalidCalls, 0);

  const malformed = [null, [], { ...entity, uuid: [id] }, { ...entity, uuid: '00000000-0000-4000-8000-000000000099' },
    { ...entity, name: null }, { ...entity, created: privateData }];
  if (endpoint === 'nomis') malformed.push({ ...entity, gender: privateData }, { ...entity, relationshipType: null });
  else malformed.push({ ...entity, updated: null }, { ...entity, status: privateData }, { ...entity, backchannelingEnabled: 'false' },
    { ...entity, note: null }, { ...entity, nomis: [null] }, { ...entity, nomis: [{ ...nomi, gender: privateData }] });
  for (const body of malformed) {
    const res = await call({ [idField]: id }, async () => Response.json(body));
    assert.equal(res.result.isError, true);
    assert.ok(!JSON.stringify(res).includes(privateData));
  }

  for (const [factory, expected] of [
    [() => Response.json({ error: { type: notFound, detail: privateData } }, { status: 404 }), notFound],
    [() => Response.json({ error: { type: privateData } }, { status: 500 }), 'HTTP 500'],
    [() => new Response(privateData, { status: 200 }), 'invalid JSON'],
    [() => new Response(privateData, { status: 502 }), 'HTTP 502'],
    [() => new Response(null, { status: 302, headers: { Location: 'https://example.test/' } }), 'HTTP 302'],
    [() => { throw new Error(privateData); }, 'Could not reach Nomi'],
    [() => ({ ok: true, json: async () => { throw Error(privateData); } }), 'unreadable'],
  ]) {
    let failures = 0;
    const res = await call({ [idField]: id }, async () => { failures++; return factory(); });
    assert.equal(failures, 1);
    assert.equal(res.result.isError, true);
    assert.ok(res.result.content[0].text.includes(expected));
    assert.ok(!JSON.stringify(res).includes(privateData));
    assert.ok(!JSON.stringify(res).includes(key));
  }
}
// Room participant metadata is optional when not supplied; base identity stays mandatory.
const briefRoom = { ...room, nomis: [{ uuid: nomiId, name: nomi.name }] };
const brief = await rpc('tools/call', { name: 'get_room', arguments: { room_id: roomId } },
  async () => Response.json(briefRoom));
assert.deepEqual(JSON.parse(brief.result.content[0].text), briefRoom);
// Live API regression: Roleplay companions appear both directly and inside Rooms.
for (const relationshipType of ['Mentor', 'Friend', 'Romantic', 'Roleplay']) {
  const companion = { ...nomi, relationshipType };
  const response = await rpc('tools/call', { name: 'get_nomi', arguments: { nomi_id: nomiId } },
    async () => Response.json(companion));
  assert.ok(!response.result.isError);
  assert.deepEqual(JSON.parse(response.result.content[0].text), companion);
}
const roleplayRoom = { ...room, nomis: [
  { ...nomi, relationshipType: 'Roleplay' },
  { ...nomi, uuid: '00000000-0000-4000-8000-00000000003c', name: 'Second Nomi', relationshipType: 'Roleplay' },
] };
const liveShape = await rpc('tools/call', { name: 'get_room', arguments: { room_id: roomId } },
  async () => Response.json({ ...roleplayRoom, type: 'ApiRoom', settings: { imageSystem: null, imageStyle: 'Realistic' },
    generatingSpeechGroupChatMessageId: null }));
assert.ok(!liveShape.result.isError);
assert.deepEqual(JSON.parse(liveShape.result.content[0].text), roleplayRoom);
for (const relationshipType of ['UnknownType', null, 123]) {
  const response = await rpc('tools/call', { name: 'get_nomi', arguments: { nomi_id: nomiId } },
    async () => Response.json({ ...nomi, relationshipType }));
  assert.equal(response.result.isError, true);
}
console.log('PASS: Stage 1 companion and Room details, read-only discovery, projection, identity checks and sanitized errors (mock network only).');
