// Asks the online copy real questions, the way an assistant would. Usage: node mcp/smoke.mjs <address>
import assert from 'node:assert/strict';
const url = new URL('/mcp', process.argv[2]), V = '2026-07-28';
const send = (body, headers = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const old = async (method, params) => (await send({ jsonrpc: '2.0', id: 1, method, params })).json();
const now = async (method, params = {}) => (await send({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': V, 'io.modelcontextprotocol/clientInfo': { name: 'smoke', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} } } }, { 'MCP-Protocol-Version': V, 'Mcp-Method': method, ...(params.name ? { 'Mcp-Name': params.name } : {}) })).json();
const check = async (name, f) => { const t = Date.now(); await f(); console.log(`ok ${name} (${Date.now() - t} ms)`); };

await check('older assistants connect', async () => assert.equal((await old('initialize', { protocolVersion: '2025-06-18' })).result.serverInfo.name, 'pg1-garage-agent'));
await check('newer assistants connect', async () => assert.ok((await now('server/discover')).result.supportedVersions.includes(V)));
await check('four tools', async () => assert.equal((await now('tools/list')).result.tools.length, 4));
await check('a dangerous fault warns first', async () => assert.match((await now('tools/call', { name: 'explain_nct_fault', arguments: { fault: '5.2.3', result: 'dangerous' } })).result.content[0].text, /^Marked dangerous/));
await check('the repair plan', async () => assert.equal((await old('tools/call', { name: 'plan_nct_repairs', arguments: { faults: [{ item: '4.1.2', result: 'advisory' }, { item: 'brake pads', result: 'major' }] } })).result.structuredContent.items[0].item, '1.1.13'));
await check('retest rules', async () => assert.equal((await old('tools/call', { name: 'nct_retest_rules', arguments: {} })).result.structuredContent.finish_within_days, 30));
await check('a fault code', async () => assert.match((await old('tools/call', { name: 'look_up_fault_code', arguments: { code: 'P0420' } })).result.content[0].text, /Catalyst/));
await check('bad input is refused', async () => assert.equal((await old('tools/call', { name: 'explain_nct_fault', arguments: { fault: '5.2.3', result: 'constructor' } })).result.isError, true));
await check('too long is refused', async () => assert.equal((await send('x'.repeat(16001))).status, 413));
await check('a bad origin is refused', async () => assert.equal((await send({ jsonrpc: '2.0', id: 1, method: 'ping' }, { Origin: 'http://evil.test' })).status, 403));
await check('only POST', async () => assert.equal((await fetch(url)).status, 405));
if (process.argv[3] === 'limit') await check('too many calls are slowed', async () => { const all = await Promise.all(Array.from({ length: 150 }, () => send({ jsonrpc: '2.0', id: 1, method: 'ping' }).then(r => r.status))); const n = all.filter(s => s === 429).length; console.log(`  ${n} of 150 refused`); assert.ok(n > 0); });
