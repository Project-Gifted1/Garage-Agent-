import test from 'node:test';
import assert from 'node:assert/strict';
import { BY_ID, searchPart, readSheet, readCodes, search, deadlines, garageMessage, ITEMS } from '../core.js';
import { QUESTIONS, groupsOf, greet, answer, calendar } from '../helper.js';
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
// Laid out like a real 2025 report, with made-up faults
const REAL = `Service Brake Front 2.410 kN 1.620 kN 33 % Imbalance Above 30 % MAJOR
Parking Brake 1.610 kN 1.110 kN 31 % Parking Imbalance Above 50 % PASS
Performance 25 % Performance less than 16 % PASS
Exhaust Emissions Failing Limits Result
Low Idle Engine/Oil Temperature 87 C
CO 0.13 vol% Above 0.30 % PASS
Lambda 1.00 Not between 0.97 and 1.03 PASS
CO 0.26 vol% Above 0.20 % MAJOR
Lights Nearside Offside Result
Dip Beam PASS PASS PASS
Fog Light N/A N/A
Visual Defects
Item Description Reason Location
Side Lamps Not Working Offside MAJOR
Transmission CV boot Frayed/Cut NearsideFront, Outer MAJOR
Registration Plate Lamps Registration Plate Lamps Not working or faulty (up to 50%) ADVISORY
Steering Linkage Rack/Pinion Condition Play Offside Front DANGEROUS
Brake Lines/Hoses Advanced corrosion Offside Rear MAJOR
Front Suspension Ball Joint Excessive play Nearside Front MAJOR
OBD Faults
Item Code Description Location Type
P0420 Catalyst efficiency Engine MAJOR
BookingID: 12345678 Page Number 1 of 1`;
test('reads a real report layout, which has words and no item numbers', () => {
  const { faults, codes } = readSheet(REAL), got = Object.fromEntries(faults.map(f => [f.id, [f.result, f.note]]));
  assert.deepEqual(got, { '1.2.1': ['major', 'front'], '8.2.1': ['major', undefined], '4.2.1': ['major', 'offside'], '6.1.7': ['major', 'nearside front'], '4.7.1': ['minor', undefined], '2.1.1': ['dangerous', 'offside front'], '1.1.11': ['major', 'offside rear'], '5.3.4': ['major', 'nearside front'] });
  assert.deepEqual(codes, ['P0420']);
  assert.match(garageMessage({ faults, codes }), /- Brake pipes, offside rear \(major\)/);
});
test('failed readings are found without the headings', () => {
  const got = t => readSheet(t).faults.map(f => f.id);
  assert.deepEqual(got('Front Axle -16 m/km Outside -14 to +14 m/km MAJOR'), ['2.4']); assert.deepEqual(got('Front Axle 34 mm 19 mm 44 % Above 30 % MAJOR'), ['5.3.2']);
  assert.deepEqual(got('Performance 12% Less than 16 % MAJOR'), ['1.4.2']); assert.deepEqual(got('Performance 48% Less than 58 % MAJOR'), ['1.2.2']); assert.deepEqual(got('Dip Beam FAIL PASS MAJOR'), ['4.1.2']); assert.deepEqual(got('CO 0.26 vol% Above 0.20 % MAJOR'), ['8.2.1']);
});
test('a report with no faults gives none', () => assert.deepEqual(ids('NCT Report Fuel Type Petrol\nOwner Mary Major\nSide Slip Front 2 m/km Outside -14 to +14 PASS\nSuspension Front 34 mm 32 mm 6 % Imbalance above 30 % PASS\nVisual Defects\nItem Description Reason Location\nOBD Faults\nBookingID: 1'), []));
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
  assert.match(m, /Tyres \(dangerous\)/); assert.match(m, /can’t drive it/); assert.match(m, /P0420/);
});
test('jobs you do yourself stay out of the message', () => {
  const m = garageMessage({ faults: [{ id: '4.7.1', result: 'minor', mine: true }, { id: '5.2.3', result: 'major' }] });
  assert.doesNotMatch(m, /plate light/); assert.match(m, /Tyres/); assert.equal(garageMessage({ faults: [{ id: '4.7.1', mine: true }] }), '');
});
test('the mechanic answers every question from the list', () => {
  const v = { faults: [{ id: '5.2.3', result: 'dangerous' }, { id: '4.7.1', result: 'minor' }], codes: ['P0420'], due: deadlines('2026-12-20', '2026-12-24') };
  for (const q of Object.keys(QUESTIONS)) { const a = answer(q, v); assert.ok(a.length > 20 && !/undefined|null/.test(a), q); }
  assert.match(answer('drive', v), /^No\./); assert.match(answer('first', v), /tyres/); assert.match(answer('self', v), /number plate light/); assert.match(greet(v), /Leave the car/);
});
test('the mechanic never says a car is fine to drive', () => {
  for (const i of ITEMS) { const a = answer('drive', { faults: [{ id: i.id, result: 'minor' }] }); assert.match(a, /can’t tell you it’s fine/); assert.doesNotMatch(a, /\bsafe\b/); }
});
test('car areas and calendar', () => {
  assert.deepEqual(groupsOf([{ id: '5.2.3', result: 'major' }, { id: '5.3.1', result: 'major' }], ['P0420']).map(p => [p.g, p.faults.length]), [[5, 2], [8, 0]]);
  const c = calendar(deadlines('2026-12-20', '2026-12-24')); assert.match(c, /DTSTART;VALUE=DATE:20270110/); assert.match(c, /DTSTART;VALUE=DATE:20270119/);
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
test('with the AI off, a question about a part still finds that part', () => {
  const some = 'x'.repeat(300);
  for (const [q, want] of [['wheels lock when I brake', '1.1.13'], ['beeping when braking', '1.1.13'], ['seat-belt warning', '7.1.2'], ['tyre has cracks', '5.2.3'], ['steering lock is stuck', '7.3'], ['lost my locking wheel nut', '5.2.1'], ['handbrake won’t hold', '1.4.2'], ['my exhaust is blowing', '6.1.2'], ['headlight is out', '4.1.1'], ['brake light is out', '4.3.1']]) assert.equal(searchPart(q)[0], want, q);
  assert.deepEqual(searchPart('hello there'), []); assert.deepEqual(searchPart(some), []);
  for (const q of ['brake', 'tyre', 'airbag', 'leak', 'steering', 'exhaust', 'seat-belt', 'wheel nut', 'shocks', 'ball joint', 'wheel bearing', 'abs', 'brake fluid', 'headlight']) for (const id of searchPart(q)) assert.ok(BY_ID.has(id), id);
});
