import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { originOk } from '../mcp/worker.js';
import { TOOLS, callTool, handle, SPEAKS, findItems } from '../mcp/server.js';
import { ITEMS } from '../core.js';
import { priceText } from '../data/prices.js';
const NOW = Date.UTC(2026, 11, 27, 12), ON = { MCP_ON: 'true' }, V = 'io.modelcontextprotocol/protocolVersion';
const call = (name, args) => callTool(name, args, { now: NOW, codes: { P0420: ['Catalyst', ['Aged']], B0001: ['Driver airbag', ['Clock spring']] } });
const say = r => r.content[0].text;
const post = (body, headers = {}, env = ON) => worker.fetch(new Request('https://x.test/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env);
const modern = (method, params = {}, over = {}) => post({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: { [V]: '2026-07-28' } } }, { 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': method, ...(params.name ? { 'Mcp-Name': params.name } : {}), ...over });

test('all 116 items explain the same as the page, and always point to a mechanic', () => {
  for (const i of ITEMS) { const r = call('explain_nct_fault', { fault: i.id }), o = r.structuredContent.items[0]; assert.equal(o.item, i.id); assert.equal(o.means, i.means); assert.equal(o.what_to_do, i.todo); if (o.rough_price) assert.equal(o.rough_price.text, priceText(i.id)); assert.match(say(r), /professional mechanic/); assert.match(say(r), /Not affiliated/); }
});
test('words find the item; nonsense finds nothing', () => {
  assert.equal(findItems('tyres')[0].id, '5.2.3'); assert.equal(findItems('my brake pads are worn down')[0].id, '1.1.13');
  assert.equal(call('explain_nct_fault', { fault: 'purple elephant' }).structuredContent.found, false); assert.equal(call('explain_nct_fault', { fault: '9.9.9' }).structuredContent.found, false);
});
test('danger comes first, and nothing ever says it is fine to drive', () => {
  assert.match(say(call('explain_nct_fault', { fault: '5.2.3', result: 'dangerous' })), /^Marked dangerous: it’s an offence/);
  assert.match(say(call('explain_nct_fault', { fault: 'brake pedal goes to the floor' })), /^That sounds like your brakes may not stop the car/);
  assert.match(say(call('explain_nct_fault', { fault: 'smell of petrol' })), /^Fuel smells/);
  assert.match(say(call('explain_nct_fault', { fault: 'can I drive it with bad tyres' })), /can’t tell you it’s fine to drive/);
  const p = call('plan_nct_repairs', { faults: [{ item: '3.4', result: 'advisory' }, { item: '1.1.13', result: 'dangerous' }] });
  assert.equal(p.structuredContent.items[0].item, '1.1.13'); assert.match(p.structuredContent.driving, /^No\./); assert.match(p.structuredContent.garage_message, /can’t drive it to you/);
  for (const i of ITEMS) for (const result of ['dangerous', 'major', 'advisory']) assert.doesNotMatch(say(call('plan_nct_repairs', { faults: [{ item: i.id, result }] })), /\bsafe\b|you can drive|okay to drive/i);
});
test('won’t help hide a fault', () => assert.match(say(call('explain_nct_fault', { fault: 'how do I hide the engine light to pass the nct' })), /can’t help hide a fault/));
test('the plan: worst result kept, dates, cost and what didn’t match', () => {
  const r = call('plan_nct_repairs', { faults: [{ item: '5.2.3', result: 'minor' }, { item: 'tyres', result: 'major' }, { item: 'flux capacitor' }], test_date: '2026-12-20' }).structuredContent;
  assert.equal(r.items.length, 1); assert.equal(r.items[0].result, 'major'); assert.deepEqual(r.not_matched, ['flux capacitor']); assert.match(r.retest.book_by, /10 January 2027/); assert.match(r.retest.finish_by, /19 January 2027/);
});
test('retest rules', () => {
  assert.equal(call('nct_retest_rules', {}).structuredContent.finish_within_days, 30); assert.match(say(call('nct_retest_rules', { test_date: '2026-10-01' })), /^The 30 days ended/);
  for (const d of ['2027-02-01', '2026-02-31', 'yesterday', 5]) assert.equal(call('nct_retest_rules', { test_date: d }).isError, true, String(d));
});
test('fault codes, with airbags left to a garage', () => {
  assert.equal(call('look_up_fault_code', { code: 'p 0420' }).structuredContent.name, 'Catalyst'); assert.match(say(call('look_up_fault_code', { code: 'B0001' })), /Leave airbags alone/);
  assert.match(say(call('look_up_fault_code', { code: 'P1234' })), /belong to the car maker/); for (const c of ['__proto__', 'P9999', 'x', '', null, {}]) assert.equal(call('look_up_fault_code', { code: c }).isError, true);
});
test('personal details are never repeated back', () => {
  const r = say(call('plan_nct_repairs', { faults: [{ item: '5.2.3' }, { item: 'zzz 12-D-34567 joe@example.com 0871234567' }] })); assert.doesNotMatch(r, /34567|joe@|0871234567/);
});
test('bad input is refused plainly, never a crash', () => {
  for (const [n, a] of [['explain_nct_fault', {}], ['explain_nct_fault', { fault: 'x'.repeat(201) }], ['explain_nct_fault', { fault: ['5.2.3'] }], ['explain_nct_fault', { fault: '5.2.3', result: 'bad' }], ['explain_nct_fault', { fault: '5.2.3', result: 'constructor' }], ['explain_nct_fault', { fault: '5.2.3', extra: 1 }], ['explain_nct_fault', []], ['plan_nct_repairs', { faults: [] }], ['plan_nct_repairs', { faults: [null] }], ['plan_nct_repairs', { faults: Array(41).fill({ item: '5.2.3' }) }]]) assert.equal(call(n, a).isError, true, JSON.stringify(a)?.slice(0, 60));
  assert.equal(call('nope', {}), null); assert.equal(call('constructor', {}), null);
});
test('a slow pattern can’t be used to jam it', () => { const t = performance.now(); for (const s of ['steering '.repeat(22), 'a'.repeat(200), 'brake pedal '.repeat(16), '1.'.repeat(100), '0 '.repeat(100)]) call('plan_nct_repairs', { faults: Array(40).fill({ item: s.slice(0, 200) }) }); assert.ok(performance.now() - t < 1500); });

test('tools are read only and tell the caller not to send personal details', () => { for (const t of TOOLS) { assert.equal(t.annotations.readOnlyHint, true); assert.equal(t.inputSchema.additionalProperties, false); } assert.match(TOOLS[0].description, /Don’t send a registration/); });
test('older assistants: initialize, list, call', async () => {
  const i = await (await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })).json(); assert.equal(i.result.protocolVersion, '2025-06-18'); assert.equal(i.result.serverInfo.name, 'pg1-garage-agent');
  assert.equal((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  const l = await (await post({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json(); assert.equal(l.result.tools.length, 4); assert.equal(l.result.resultType, undefined);
  const c = await (await post({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'look_up_fault_code', arguments: { code: 'P0420' } } })).json(); assert.match(c.result.content[0].text, /Catalyst System Efficiency/);
});
test('newer assistants: discover, list, call, and the checks they need', async () => {
  const d = await (await modern('server/discover')).json(); assert.deepEqual(d.result.supportedVersions, SPEAKS); assert.equal(d.result.resultType, 'complete');
  const l = await (await modern('tools/list')).json(); assert.equal(l.result.cacheScope, 'public'); assert.ok(l.result.ttlMs > 0);
  const c = await modern('tools/call', { name: 'nct_retest_rules', arguments: {} }); assert.equal(c.status, 200); assert.equal((await c.json()).result.resultType, 'complete');
  const code = async r => [r.status, (await r.json()).error.code];
  assert.deepEqual(await code(await modern('tools/call', { name: 'nct_retest_rules' }, { 'Mcp-Name': 'other' })), [400, -32020]); assert.deepEqual(await code(await modern('tools/list', {}, { 'Mcp-Method': 'x' })), [400, -32020]);
  assert.deepEqual(await code(await post({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: { [V]: '2030-01-01' } } })), [400, -32022]); assert.deepEqual(await code(await modern('initialize')), [404, -32601]);
  assert.equal((await modern('tools/call', { name: 'nct_retest_rules' }, { 'Mcp-Name': '=?base64?' + btoa('nct_retest_rules') + '?=' })).status, 200);
});
test('the door: size, type, method, origin and the off switch', async () => {
  assert.equal((await post('x'.repeat(16001))).status, 413); assert.equal((await post('{')).status, 400); assert.equal((await post({}, { 'Content-Type': 'text/plain' })).status, 415); assert.equal((await post('[]')).status, 400);
  assert.equal((await worker.fetch(new Request('https://x.test/mcp'), ON)).status, 405); assert.equal((await worker.fetch(new Request('https://x.test/data'), ON)).status, 404);
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'ping' }, {}, {})).status, 503, 'closed unless switched on');
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'ping' }, {}, { ...ON, LIMIT: { limit: async () => ({ success: false }) } })).status, 429);
  for (const [o, ok] of [[null, true], ['https://claude.ai', true], ['http://localhost:6274', true], ['http://evil.test', false], ['null', false], ['https://a.test/x', false], ['file://', false]]) assert.equal(originOk(o), ok, String(o));
  assert.equal(handle({ jsonrpc: '2.0', id: {}, method: 'ping' }, () => null).status, 400);
});
