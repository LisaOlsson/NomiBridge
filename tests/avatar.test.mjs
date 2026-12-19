import assert from 'node:assert/strict';
import { handleRequest } from '../worker/index.js';

// A real 16x16 synthetic red WebP; all fetches are mocked.
const fixture = Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvD8ADAAdQo7ZXpv+BiOh/AAA=', 'base64');
const id = '00000000-0000-4000-8000-00000000001a';
const key = 'mock-avatar-key';
const secret = 'PRIVATE_UPSTREAM_FIELD';
const max = 5 * 1024 * 1024;
async function rpc(method, params, fetchFn, env = { NOMI_API_KEY: key }) {
  const res = await handleRequest(new Request('https://bridge.test/mcp', {
    method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }), env, fetchFn);
  assert.equal(res.status, 200);
  return res.json();
}
const call = (args, fn, env) => rpc('tools/call', { name: 'get_nomi_avatar', arguments: args }, fn, env);
const image = (data, options = {}) => new Response(data, { headers: { 'Content-Type': 'image/webp', ...options } });
let invalidCalls = 0;
const invalidFetch = async () => { invalidCalls++; return image(fixture); };
const tools = (await rpc('tools/list', {}, invalidFetch)).result.tools;
const tool = tools.find(t => t.name === 'get_nomi_avatar');
assert.deepEqual(tool.annotations, { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true });
assert.deepEqual(tool.inputSchema.required, ['nomi_id']);
for (const args of [{}, { nomi_id: null }, { nomi_id: [id] }, { nomi_id: '../bad' }]) {
  assert.equal((await call(args, invalidFetch)).result.isError, true);
}
assert.equal((await call({ nomi_id: id, extra: true }, invalidFetch)).error.code, -32602);
assert.equal((await call({ nomi_id: id }, invalidFetch, {})).result.isError, true);
assert.equal(invalidCalls, 0);
let count = 0;
const success = await call({ nomi_id: id }, async (url, opts) => {
  count++;
  assert.equal(url, `https://api.nomi.ai/v1/nomis/${id}/avatar`);
  assert.deepEqual(opts, { method: 'GET', redirect: 'manual', headers: { Authorization: key } });
  return image(new ReadableStream({ start(c) { c.enqueue(fixture.subarray(0, 7)); c.enqueue(fixture.subarray(7)); c.close(); } }));
});
assert.equal(count, 1);
assert.deepEqual(success.result.content, [{ type: 'image', mimeType: 'image/webp', data: fixture.toString('base64') }]);
// Valid container with a large ancillary chunk exercises multi-block base64.
const large = Buffer.alloc(fixture.length + 8 + 60000);
fixture.copy(large);
large.writeUInt32LE(large.length - 8, 4);
large.write('EXIF', fixture.length);
large.writeUInt32LE(60000, fixture.length + 4);
const multi = await call({ nomi_id: id }, async () => image(large));
assert.deepEqual(Buffer.from(multi.result.content[0].data, 'base64'), large);
const badLength = Buffer.from(fixture); badLength.writeUInt32LE(999, 16);
const noImage = Buffer.from(fixture); noImage.write('JUNK', 12);
for (const [factory, expected] of [
  [() => Response.json({ error: { type: 'NotFound', detail: secret } }, { status: 404 }), 'NotFound'],
  [() => Response.json({ error: { type: secret } }, { status: 500 }), 'HTTP 500'],
  [() => new Response(secret), 'unexpected avatar'],
  [() => image(null), 'unexpected avatar'],
  [() => image(fixture, { 'Content-Type': 'image/png' }), 'unexpected avatar'],
  [() => image(fixture, { 'Content-Length': String(max + 1) }), '5 MiB'],
  [() => image(new Uint8Array(max + 1), { 'Content-Length': '1' }), '5 MiB'],
  [() => image(new Uint8Array(max + 1)), '5 MiB'],
  [() => image(fixture.subarray(0, -1)), 'invalid or truncated'],
  [() => image(badLength), 'invalid or truncated'],
  [() => image(noImage), 'invalid or truncated'],
  [() => image(new Uint8Array(30)), 'invalid or truncated'],
  [() => image(new ReadableStream({ start(c) { c.error(Error(secret)); } })), 'unreadable avatar'],
  [() => { throw Error(secret); }, 'Could not reach Nomi'],
  [() => new Response(null, { status: 302, headers: { Location: 'https://example.test/' } }), 'HTTP 302'],
]) {
  let calls = 0;
  const res = await call({ nomi_id: id }, async () => { calls++; return factory(); });
  assert.equal(calls, 1);
  assert.equal(res.result.isError, true);
  assert.ok(res.result.content[0].text.includes(expected), res.result.content[0].text);
  assert.ok(!JSON.stringify(res).includes(secret));
  assert.ok(!JSON.stringify(res).includes(key));
}
console.log('PASS: native MCP avatar image, bounded streaming, WebP screening and sanitized failures (mock network only).');
