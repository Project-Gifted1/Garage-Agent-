import test from 'node:test';
import assert from 'node:assert/strict';
import { readSheet, readCodes, search, deadlines, garageMessage, ITEMS } from '../core.js';
import worker from '../worker.js';
const ids = t => readSheet(t).faults.map(f => f.id);

test('every item is complete and unique', () => {
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  for (const i of ITEMS) assert.ok(i.name && i.means && i.todo && i.words && ['you', 'either', 'garage'].includes(i.who), i.id);
});
test('reads faults and results', () => {
  assert.deepEqual(readSheet('5.2.3 Tyres  Tread below limit  Major  N/S/F\n4.7.1 Rear Registration Plate Lamp Minor').faults, [{ id: '5.2.3', result: 'major' }, { id: '4.7.1', result: 'minor' }]);
});
test('keeps the most serious result for a repeated item', () => assert.equal(readSheet('5.2.3 Tyres Minor\n5.2.3 Tyres Dangerous').faults[0].result, 'dangerous'));
test('test readings are not mistaken for faults', () => assert.deepEqual(ids('Sideslip Front 2.3\n3.4 m/km\n1.6\nLambda 1.03 0.97\n24.12.2026 10:15\nBrake effort 2.41 kN\n3.3 % vol'), []));
test('copes with misread dots', () => {
  assert.deepEqual(ids('5,2,3 Tyres\n1.1. 13 Brake linings and pads\n523 Tyres'), ['5.2.3', '1.1.13']);
  assert.deepEqual(ids('4.11 Electrical wiring'), ['4.11']); assert.deepEqual(ids('411 Headlamp condition'), ['4.1.1']);
});
test('never keeps personal details', () => assert.equal(JSON.stringify(readSheet('Owner Mary Test\nRegistration 141-D-12345\nVIN WF0AXXGCDA0420123\n5.2.3 Tyres')), '{"faults":[{"id":"5.2.3","result":""}],"codes":[]}'));
test('fault codes', () => { assert.deepEqual(readCodes('PO420 p0171 BOOBS P0420 COOL'), ['P0420', 'P0171']); });
test('search', () => { assert.equal(search('tyre')[0].id, '5.2.3'); assert.equal(search('brake lights')[0].id, '4.3.1'); assert.equal(search('5.2.3')[0].id, '5.2.3'); assert.deepEqual(search('zzz'), []); });
test('deadlines', () => {
  const d = deadlines('2026-12-20', '2026-12-24'); assert.equal(d.daysLeft, 26); assert.equal(d.daysToBook, 17);
  assert.equal(new Date(d.doneBy).toISOString().slice(0, 10), '2027-01-19');
  assert.equal(deadlines('2026-03-20', '2026-04-19').daysLeft, 0); assert.equal(deadlines('2027-01-01', '2026-12-24'), null); assert.equal(deadlines('', '2026-12-24'), null);
});
test('garage message', () => {
  const m = garageMessage({ faults: [{ id: '5.2.3', result: 'dangerous' }], codes: ['P0420'], car: 'Focus' });
  assert.match(m, /Tyres \(NCT item 5\.2\.3, dangerous\)/); assert.match(m, /can’t drive it/); assert.match(m, /P0420/);
});
test('jobs you do yourself stay out of the message', () => {
  const m = garageMessage({ faults: [{ id: '4.7.1', result: 'minor', mine: true }, { id: '5.2.3', result: 'major' }] });
  assert.doesNotMatch(m, /plate light/); assert.match(m, /Tyres/); assert.equal(garageMessage({ faults: [{ id: '4.7.1', mine: true }] }), '');
});
const env = { SMARTCAR_ENABLED: 'true', SMARTCAR_CLIENT_ID: 'id', SMARTCAR_CLIENT_SECRET: 'sec', SMARTCAR_REDIRECT_URI: 'https://x.test/oauth/callback' };
const ask = (p, h = {}, e = env) => worker.fetch(new Request('https://x.test' + p, { headers: h }), e);
test('car connection is off by default', async () => assert.equal((await ask('/login', {}, { SMARTCAR_CLIENT_ID: 'id' })).status, 503));
test('callback needs the matching state', async () => { assert.equal((await ask('/oauth/callback?code=a')).status, 400); assert.equal((await ask('/oauth/callback?code=a&state=x', { Cookie: '__Host-ga_state=y' })).status, 400); });
test('callback never returns a token or allows other sites', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async u => Response.json(String(u).includes('token') ? { access_token: 'SECRET1', refresh_token: 'SECRET2' } : String(u).endsWith('/vehicles') ? { vehicles: ['CARID'] } : String(u).endsWith('odometer') ? { distance: 5 } : { id: 'CARID', make: 'Ford', model: 'Focus', year: 2014 });
  try {
    const r = await ask('/oauth/callback?code=a&state=x', { Cookie: '__Host-ga_state=x' }), t = await r.text();
    assert.equal(r.status, 200); assert.doesNotMatch(t, /SECRET|CARID/); assert.equal(r.headers.get('access-control-allow-origin'), null);
  } finally { globalThis.fetch = real; }
});
