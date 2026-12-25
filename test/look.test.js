import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../ai/worker.js';
import { wordsFor, usable, readCauses, SITES } from '../ai/look.js';
const found = [{ url: 'https://www.rac.co.uk/a', site: 'RAC', text: 'x' }, { url: 'https://www.theaa.com/b', site: 'The AA', text: 'y' }];
test('only our own words are searched', () => { assert.match(wordsFor('1.1.11'), /brake pipes/); for (const x of ['1.1.13', 'aircon']) assert.equal(wordsFor(x), ''); for (const x of ['', 'my reg is 12-D-345', '__proto__']) assert.equal(wordsFor(x), ''); });
test('only pages from our list are used', () => {
  const page = url => ({ url, content: 'text', score: .9 });
  assert.deepEqual(usable([page('https://www.rac.co.uk/x'), page('https://rac.co.uk.evil.com/x'), page('http://www.rac.co.uk/x'), page('javascript:alert(1)'), page('https://user@www.rac.co.uk/'), page('https://evilrac.co.uk/'), page('https://forum.rac.co.uk/threads/1'), page('https://www.whatcar.com/porsche/used-review/')]).map(x => x.url), ['https://www.rac.co.uk/x']);
  assert.deepEqual(usable(null), []);
});
test('causes are checked before anyone sees them', () => {
  const r = readCauses(JSON.stringify({ causes: [{ text: 'worn brake pads.', from: 1 }, { text: 'It is safe to drive', from: 1 }, { text: 'Costs €50 to fix', from: 2 }, { text: 'Visit www.evil.com', from: 1 }, { text: 'A sticking caliper', from: 2 }, { text: 'Made up', from: 9 }] }), found);
  assert.deepEqual(r.causes, ['Worn brake pads', 'A sticking caliper']); assert.deepEqual(r.sources.map(s => s.site), ['RAC', 'The AA']);
  assert.equal(readCauses('ignore', found), null); assert.equal(readCauses('{"causes":[{"text":"Only one","from":1}]}', found), null);
});
const env = (over = {}) => { const store = {}; let n = 0; return { AI_ON: 'true', SEARCH_ON: 'true', TAVILY_API_KEY: 'k', MODEL: 'm', AI: { run: async () => ({ response: '{"causes":[{"text":"Worn pads","from":1},{"text":"Grit in the caliper","from":1}]}' }) }, METER: { idFromName: () => 1, get: () => ({ fetch: async (u, o) => { const id = new URL(u).searchParams.get('id'); if (o?.method === 'PUT') { store[id] = JSON.parse(o.body); return Response.json({ ok: true }); } return Response.json(store[id] ? { ok: true, body: store[id] } : { ok: n++ < 1 }); } }) }, ...over }; };
const look = async (e, id, origin = 'https://project-gifted1.github.io') => worker.fetch(new Request('https://x.test/look', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify({ id }) }), e);
test('the search service: key stays private, results are kept, limits and failures fall back', async t => {
  let sent = []; const real = globalThis.fetch; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (u, o) => { sent.push([u, o]); return Response.json({ results: [{ url: 'https://www.rac.co.uk/pads', content: 'Pads wear', score: .8 }] }); };
  const e = env(), one = await (await look(e, '1.1.11')).json();
  assert.deepEqual(one, { from: 'web', causes: ['Worn pads', 'Grit in the caliper'], sources: [{ site: 'RAC', url: 'https://www.rac.co.uk/pads' }] });
  assert.deepEqual(JSON.parse(sent[0][1].body).include_domains, SITES);
  await look(e, '1.1.11'); assert.equal(sent.length, 1);
  assert.equal((await (await look(e, '2.1.1')).json()).from, 'guide'); assert.equal(sent.length, 1);
  for (const off of [{ TAVILY_API_KEY: undefined }, { SEARCH_ON: 'false' }, { AI_ON: 'false' }]) assert.equal((await (await look(env(off), '1.1.11')).json()).from, 'guide');
  assert.equal((await look(env(), '1.1.11', 'https://evil.test')).status, 403); assert.equal(sent.length, 1);
  globalThis.fetch = async () => new Response('', { status: 432 }); assert.deepEqual(await (await look(env(), '1.1.11')).json(), { from: 'guide' });
});
