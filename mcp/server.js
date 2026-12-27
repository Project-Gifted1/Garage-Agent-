// Garage Agent for AI assistants: the same answers as the page, over MCP.
// Read only. It keeps nothing, calls no AI and no other site, and never asks for a report, a reg or a name.
// Every fact comes from the page's own files, so the two can't disagree.
import { BY_ID, GROUPS, LABEL, search, searchPart, sortFaults, deadlines, nice, garageMessage } from '../core.js';
import { answer, retestFee } from '../helper.js';
import { CAUSES } from '../data/causes.js';
import { PRICE, priceText, priceFrom, SOURCE, CHECKED } from '../data/prices.js';
import { fixedAnswer, redact, VERIFY } from '../ai/rules.js';

export const NAME = 'pg1-garage-agent', VERSION = '0.1.0';
export const APP = 'https://project-gifted1.github.io/Garage-Agent-/';
const NOTICE = 'Independent. Not affiliated with or endorsed by NCTS, Applus or the RSA. Built by Project-Gifted1™';
const STOP = 'Marked dangerous: it’s an offence to use the car on the road until this is fixed. Ask a garage to collect it or come to you.';
const WHO = { you: 'Many owners can sort this themselves', either: 'Some owners can do this, others will want a garage', garage: 'A job for a garage' };
const RESULT = { dangerous: 'dangerous', major: 'major', minor: 'minor', advisory: 'minor' };
const clean = s => redact(String(s)).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
const today = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));

class Bad extends Error {}
const text = (v, name, max) => { if (typeof v !== 'string' || !v.trim()) throw new Bad(`${name} is needed, as text.`); if (v.length > max) throw new Bad(`${name} is too long (${max} characters at most).`); return v.trim(); };
const resultOf = v => { if (v === undefined || v === null || v === '') return ''; const k = String(v).toLowerCase(), r = Object.hasOwn(RESULT, k) ? RESULT[k] : ''; if (!r) throw new Bad('result must be dangerous, major or advisory, as printed on the report.'); return r; };
const dateOf = (v, now) => { if (v === undefined || v === null || v === '') return null; if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v) throw new Bad('test_date must be a real date written YYYY-MM-DD.'); const d = deadlines(v, today(now)); if (!d) throw new Bad('test_date can’t be in the future.'); return d; };

// "5.2.3", "tyres" or "my back tyre is worn": the items it could mean, best first
export function findItems(q) {
  const id = /^\s*(\d(?:\.\d+)+)\b/.exec(q)?.[1];
  if (id) return BY_ID.has(id) ? [BY_ID.get(id)] : [];
  const hits = search(q); if (hits.length) return hits;
  return searchPart(q).map(i => BY_ID.get(i));
}
const itemOut = (i, result = '') => {
  const c = CAUSES.get(i.id), p = PRICE.get(i.id);
  return { item: i.id, name: i.name, group: GROUPS[+i.id[0]], ...(result ? { result: LABEL[result] } : {}), means: i.means, what_to_do: i.todo, who: WHO[i.who],
    ...(c?.causes.length ? { possible_causes: c.causes, sources: c.sources.map(s => s.url) } : {}),
    ...(p ? { rough_price: { text: priceText(i.id), low_eur: p.low, high_eur: p.high, source: SOURCE, checked: CHECKED } } : {}) };
};
const itemText = o => [`${o.item} ${o.name}${o.result ? ` (${o.result})` : ''}`, o.means, `What to do: ${o.what_to_do}`, `${o.who}.`,
  o.possible_causes ? `Possible causes, the usual one first: ${o.possible_causes.join('; ')}.` : '', o.rough_price ? `Price: ${o.rough_price.text} ${priceFrom}Source: ${o.rough_price.source}` : ''].filter(Boolean).join('\n');
const done = (say, data) => ({ content: [{ type: 'text', text: `${say}\n\n${VERIFY}\n${NOTICE}` }], structuredContent: { ...data, confirm: VERIFY, notice: NOTICE, app: APP } });

const RO = title => ({ title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
const RES = { type: 'string', enum: ['dangerous', 'major', 'advisory'], description: 'The result printed beside it on the report.' };
const DATE = { type: 'string', description: 'The date of the failed test, YYYY-MM-DD.' };
export const TOOLS = [
  { name: 'explain_nct_fault', title: 'Explain an NCT fault', annotations: RO('Explain an NCT fault'),
    description: 'Explains one fault from an Irish NCT (car test) report in plain English: what it means, what to do, who can fix it, possible causes with sources, and a rough Irish price where a published one exists. Give the item number or the words on the report. Don’t send a registration, VIN, name or address.',
    inputSchema: { type: 'object', properties: { fault: { type: 'string', maxLength: 200, description: 'An item number such as 5.2.3, or words such as "brake pads" or "headlight aim".' }, result: RES }, required: ['fault'], additionalProperties: false } },
  { name: 'plan_nct_repairs', title: 'Plan the repairs after a failed NCT', annotations: RO('Plan the repairs after a failed NCT'),
    description: 'Takes the list of faults from a failed Irish NCT and returns them most serious first, whether the car can be on the road, which ones an owner could fix, the retest deadlines and cost, and a message to send to garages for a price. Give item numbers and results only, never a registration, VIN, name or address.',
    inputSchema: { type: 'object', properties: { faults: { type: 'array', minItems: 1, maxItems: 40, items: { type: 'object', properties: { item: { type: 'string', maxLength: 200, description: 'The item number, or the words on the report.' }, result: RES }, required: ['item'], additionalProperties: false } }, test_date: DATE }, required: ['faults'], additionalProperties: false } },
  { name: 'nct_retest_rules', title: 'NCT retest rules and dates', annotations: RO('NCT retest rules and dates'),
    description: 'The Irish NCT retest rules: how long you have to book and finish a retest, and what it costs. With the test date it works out the exact last days.',
    inputSchema: { type: 'object', properties: { test_date: DATE }, additionalProperties: false } },
  { name: 'look_up_fault_code', title: 'Look up an engine fault code', annotations: RO('Look up an engine fault code'),
    description: 'Looks up a standard car fault code (OBD, such as P0420) and gives its name and common causes. They are possible causes, not a diagnosis.',
    inputSchema: { type: 'object', properties: { code: { type: 'string', maxLength: 12, description: 'One code, such as P0420, C0035, B0001 or U0100.' } }, required: ['code'], additionalProperties: false } }
];

const only = (args, tool) => { const known = Object.keys(tool.inputSchema.properties); const extra = Object.keys(args).find(k => !known.includes(k)); if (extra !== undefined) throw new Bad(`Unknown field. Use only: ${known.join(', ')}.`); };

function explain({ fault, result }) {
  const q = text(fault, 'fault', 200), r = resultOf(result), urgent = fixedAnswer(q, r === 'dangerous' ? [{ result: r }] : []);
  const items = findItems(clean(q)).slice(0, 3).map(i => itemOut(i, r));
  if (!items.length && !urgent) return done('No NCT item matches that. Try the item number printed on the report, or the name of the part, such as “tyres” or “rear fog lamp”.', { found: false, items: [] });
  const warn = [urgent, r === 'dangerous' && !urgent.startsWith('No. A fault') ? STOP : ''].filter(Boolean);
  return done([...warn, ...(items.length > 1 ? ['It could be any of these. The item number on the report settles it.'] : []), ...items.map(itemText)].join('\n\n'), { found: items.length > 0, ...(warn.length ? { warning: warn.join(' ') } : {}), items });
}

function plan({ faults, test_date }, now) {
  if (!Array.isArray(faults) || !faults.length) throw new Bad('faults is needed: a list of items from the report.');
  if (faults.length > 40) throw new Bad('That’s too many faults (40 at most).');
  const due = dateOf(test_date, now), got = new Map(), unclear = [], order = ['', 'minor', 'major', 'dangerous'], urgent = new Set();
  for (const f of faults) {
    if (!f || typeof f !== 'object' || Array.isArray(f)) throw new Bad('Each fault needs an item, and a result if the report shows one.');
    const q = text(f.item, 'item', 200), r = resultOf(f.result), hits = findItems(clean(q));
    const rule = fixedAnswer(q); if (rule && !/^I can’t/.test(rule)) urgent.add(rule);
    if (!hits.length) { unclear.push(clean(q)); continue; }
    const had = got.get(hits[0].id); if (!had || order.indexOf(r) > order.indexOf(had.result)) got.set(hits[0].id, { id: hits[0].id, result: r });
  }
  const list = sortFaults([...got.values()]);
  if (!list.length) return done([...urgent, 'None of those match an NCT item. Use the item numbers printed on the report.'].join('\n\n'), { items: [], not_matched: unclear });
  const items = list.map(f => itemOut(BY_ID.get(f.id), f.result)), facts = { faults: list, due };
  const first = answer('first', facts).replace('send the message below', 'send the garage message');
  const owner = list.filter(f => BY_ID.get(f.id).who !== 'garage').map(f => f.id);
  const drive = answer('drive', facts), cost = answer('cost', facts), message = garageMessage(facts);
  return done([...urgent, `Can it be driven? ${drive}`, `First: ${first}`, ...items.map(itemText), `Retest: ${cost}`, ...(unclear.length ? [`Not matched to an NCT item: ${unclear.join('; ')}.`] : []), `Message for garages:\n${message}`].join('\n\n'),
    { ...(urgent.size ? { warning: [...urgent].join(' ') } : {}), driving: drive, first, items, owner_could_fix: owner, retest: { cost, ...(due ? { book_by: nice(due.bookBy), finish_by: nice(due.doneBy) } : {}) }, garage_message: message, ...(unclear.length ? { not_matched: unclear } : {}) });
}

function rules({ test_date }, now) {
  const due = dateOf(test_date, now), fee = retestFee(now);
  const say = ['Book the retest within 21 days of the test and have it done within 30 days. After that it’s a full test at €60.', `A retest is ${fee}, or free if it doesn’t need the test lane. The report shows which.`, 'A car with a fault marked dangerous can’t be used on the road until it’s fixed.'];
  if (due) say.unshift(due.daysLeft < 0 ? `The 30 days ended on ${nice(due.doneBy)}, so it needs a full test.` : `Book by ${nice(due.bookBy)}${due.daysToBook < 0 ? ', which has passed: ring NCTS today' : ''}. Finish by ${nice(due.doneBy)}.`);
  return done(say.join('\n'), { ...(due ? { book_by: nice(due.bookBy), finish_by: nice(due.doneBy), days_left: due.daysLeft } : {}), book_within_days: 21, finish_within_days: 30, retest_fee: fee, full_test_fee: '€60', check_with: 'https://www.ncts.ie' });
}

function lookUp({ code }, codes) {
  const c = text(code, 'code', 12).toUpperCase().replace(/[\s-]/g, '');
  if (!/^[PCBU][0-3][0-9A-F]{3}$/.test(c)) throw new Bad('That isn’t a standard fault code. They look like P0420: a letter (P, C, B or U) and four characters.');
  const hit = Object.hasOwn(codes, c) ? codes[c] : null, air = c[0] === 'B' && c[1] === '0' && c[2] === '0';
  if (!hit) return done(`${c} isn’t in our list. ${c[1] === '1' ? 'Codes like this belong to the car maker, so a dealer or a garage with the maker’s data can read it.' : 'A garage can read it with the car plugged in.'}`, { found: false, code: c });
  const warn = air ? 'Leave airbags alone. They can go off and badly injure you. This one is always a job for a garage.' : '';
  return done([`${c}: ${hit[0]}`, warn, `Common causes: ${hit[1].join('; ')}.`, 'These are possible causes, not a diagnosis. Have it tested before you buy a part.'].filter(Boolean).join('\n'), { found: true, code: c, name: hit[0], common_causes: hit[1], ...(warn ? { warning: warn } : {}), source: 'OBDex (CC0)' });
}

export function callTool(name, args, { now = Date.now(), codes = {} } = {}) {
  const tool = TOOLS.find(t => t.name === name); if (!tool) return null;
  try {
    if (args === undefined || args === null) args = {};
    if (typeof args !== 'object' || Array.isArray(args)) throw new Bad('The arguments must be an object.');
    only(args, tool);
    return name === 'explain_nct_fault' ? explain(args) : name === 'plan_nct_repairs' ? plan(args, now) : name === 'nct_retest_rules' ? rules(args, now) : lookUp(args, codes);
  } catch (e) { if (!(e instanceof Bad)) throw e; return { content: [{ type: 'text', text: e.message }], isError: true }; }
}

// MCP, both kinds: 2026-07-28 (each request stands alone) and the older ones (an initialize first).
export const MODERN = '2026-07-28', LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'], SPEAKS = [MODERN, ...LEGACY];
const V = 'io.modelcontextprotocol/protocolVersion', INFO = { name: NAME, title: 'PG1 Garage Agent', version: VERSION };
const HELP = `Explains Irish NCT (car test) failures: what a fault means, what to do first, retest dates and cost, rough Irish prices and what to ask a garage. It can’t see the car and never diagnoses it. Tell people to have a mechanic confirm, never tell them it’s fine to drive, and don’t send a registration, VIN, name or address. App: ${APP}`;
const unwrap = v => { const m = /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(v); if (!m) return v; try { return new TextDecoder().decode(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0))); } catch { return null; } };

// One message in, { status, body } out. body is null for a notification.
export function handle(msg, header, opts) {
  const fail = (status, code, message, data) => ({ status, body: { jsonrpc: '2.0', id: ok ? msg.id : null, error: { code, message, ...(data ? { data } : {}) } } });
  let ok = false;
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(400, -32600, 'Invalid request');
  if (msg.id === undefined) return { status: 202, body: null };
  if (typeof msg.id !== 'string' && !Number.isSafeInteger(msg.id)) return fail(400, -32600, 'Invalid request');
  ok = true;
  const p = msg.params === undefined ? {} : msg.params; if (!p || typeof p !== 'object' || Array.isArray(p)) return fail(400, -32602, 'params must be an object');
  const asked = p._meta && typeof p._meta === 'object' ? p._meta[V] : undefined;
  const modern = asked !== undefined && !LEGACY.includes(asked);
  if (modern) {
    if (asked !== MODERN) return fail(400, -32022, 'Unsupported protocol version', { supported: SPEAKS, requested: String(asked).slice(0, 40) });
    const wrong = (h, want, required = true) => { const v = header(h); return v === null ? required : unwrap(v) !== want; };
    if (wrong('MCP-Protocol-Version', MODERN)) return fail(400, -32020, 'Header mismatch: MCP-Protocol-Version is missing or doesn’t match the body');
    if (wrong('Mcp-Method', msg.method)) return fail(400, -32020, 'Header mismatch: Mcp-Method is missing or doesn’t match the body');
    if (msg.method === 'tools/call' && wrong('Mcp-Name', p.name)) return fail(400, -32020, 'Header mismatch: Mcp-Name is missing or doesn’t match the body');
  }
  const send = (result, keep) => ({ status: 200, body: { jsonrpc: '2.0', id: msg.id, result: modern ? { resultType: 'complete', ...result, ...(keep ? { ttlMs: 3600000, cacheScope: 'public' } : {}), _meta: { 'io.modelcontextprotocol/serverInfo': INFO } } : result } });
  const can = { tools: { listChanged: false } };
  switch (msg.method) {
    case 'server/discover': return send({ supportedVersions: SPEAKS, capabilities: can, instructions: HELP }, true);
    case 'tools/list': return send({ tools: TOOLS }, true);
    case 'tools/call': { const out = typeof p.name === 'string' ? callTool(p.name, p.arguments, opts) : null; return out ? send(out) : fail(modern ? 400 : 200, -32602, 'Unknown tool'); }
    case 'initialize': if (!modern) return send({ protocolVersion: LEGACY.includes(p.protocolVersion) ? p.protocolVersion : LEGACY[0], capabilities: can, serverInfo: INFO, instructions: HELP }); break;
    case 'ping': if (!modern) return send({}); break;
  }
  return fail(modern ? 404 : 200, -32601, 'Method not found');
}
