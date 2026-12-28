import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS } from '../data/items.js';
import { INSIDE, searchInside, webSearch } from '../data/inside.js';
import { placeOf, placesOf, placeOfWords, facing, lineFor, vary } from '../places.js';
import { aboutAnswer, fixedAnswer, allowed, VERIFY } from '../ai/rules.js';
import { parse, SYSTEM } from '../ai/worker.js';
import { retestFee } from '../helper.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
test('every fault and topic leads to a spot that is drawn and can light up', () => {
  for (const id of [...ITEMS, ...INSIDE].map(x => x.id)) {
    const [view, spot] = placeOf(id);
    assert.match(view, /^(front|back|inside|wheel|under)$/, id); assert.ok(html.includes(`k-${spot}"`), `${id} ${spot}`); assert.ok(css.includes(`.on-${spot} .k-${spot}`), spot);
  }
});
test('he goes to the right place', () => {
  for (const [id, want] of [['aircon', 'inside vents'], ['1.1.13', 'wheel brake'], ['5.2.3', 'wheel tyre'], ['6.1.2', 'under exhaust'], ['8.4.1', 'under sump'], ['7.1.2', 'inside belt'], ['6.2.5', 'inside seat'], ['4.1.1', 'front lights'], ['8.2.1', 'front engine'], ['2.1.3', 'under arms'], ['1.4.2', 'inside lever'], ['5.3.1', 'wheel spring'], ['0.1', 'front plate']]) assert.equal(placeOf(id).join(' '), want, id);
  for (const [q, want] of [['my exhaust is blowing', 'under'], ['oil leak on the drive', 'under'], ['it grinds when I brake', 'wheel'], ['headlight is out', 'front'], ['seat belt is stuck', 'inside'], ['steering wheel shakes', 'inside'], ['windscreen is cracked', 'front']]) assert.equal(placeOfWords(q, searchInside(q)).view, want, q);
  assert.deepEqual(placesOf(['1.1.13', '5.2.3', '6.1.2']), { view: 'wheel', spots: ['brake', 'tyre'] }); assert.equal(placesOf([]), null);
  for (const v of ['front', 'back', 'inside', 'wheel', 'under']) for (const n of [0, 1, 2]) assert.ok(allowed(lineFor(v, n)));
});
test('cabin questions find the right topic', () => {
  for (const [q, want] of [['my air con is not blowing cold', 'aircon'], ['the heater only blows cold air', 'heater'], ['fan only works on number 4', 'fan'], ['touchscreen is frozen', 'screen'], ['the drivers window won’t go up', 'windows'], ['key fob stopped working', 'fob'], ['battery keeps going flat', 'flat'], ['battery light is on', 'charge'], ['car won’t start', 'nostart'], ['usb port is dead', 'sockets'], ['interior light stays on', 'cabin'], ['heated seat not working', 'seats'], ['parking sensors keep beeping', 'camera'], ['central locking is broken', 'locks']]) assert.ok(searchInside(q).includes(want), `${q}: ${searchInside(q)}`);
  for (const q of ['windscreen is cracked', 'seatbelt won’t retract', 'seat-belt beep', 'airbag light on the dash', 'wheels lock when I brake', 'anti-lock light is on', 'beeping when braking', 'steering lock is stuck', 'lost my locking wheel nut']) assert.deepEqual(searchInside(q), [], q);
  for (const [q, want] of [['sunroof drain is leaking', 'windows'], ['the key won’t turn in the ignition', 'nostart'], ['lost my car key', 'fob'], ['constant beeping when reversing', 'camera']]) assert.deepEqual(searchInside(q), [want], q);
  assert.match(webSearch(INSIDE[0]), /^https:\/\/duckduckgo\.com\/\?q=car%20air/);
});
test('he knows who he is, and does not hijack car questions', () => {
  for (const q of ['who built you?', 'Who made this app', 'who are you', 'what are you?', 'what’s your name', 'who is Project-Gifted1', 'what can you do', 'what do you know about project gifted1']) assert.match(aboutAnswer(q), /Project-Gifted1/, q);
  assert.match(aboutAnswer('are you a real mechanic'), /AI/); assert.match(aboutAnswer('what AI model are you using'), /don’t share/); assert.match(aboutAnswer('can you look it up online?'), /short list of sites/);
  for (const q of ['who makes good tyres', 'what is a track rod', 'are you sure its the pads', 'can you check my brakes', 'what can i do about rust', 'my aircon is gone']) assert.equal(aboutAnswer(q), '', q);
});
test('cabin dangers are fixed answers, comfort faults are not', () => {
  for (const q of ['red oil light came on', 'can I replace the hybrid battery myself', 'what are the orange cables for', 'burning smell from the heater', 'smoke from the dash']) assert.ok(fixedAnswer(q), q);
  for (const q of ['steering wheel buttons not working', 'my heated steering wheel is not working', 'air con not working', 'battery light is on', 'car won’t start']) assert.equal(fixedAnswer(q), '', q);
  assert.ok(fixedAnswer('steering is not working'));
});
test('the AI can pick cabin topics, and the guide keeps our rules', () => {
  assert.deepEqual(parse({ response: '{"items":["aircon","madeup"],"say":"Could be low on gas.","ask":""}' }).items, ['aircon']); assert.match(SYSTEM, /built by Project-Gifted1/);
  for (const t of INSIDE) assert.doesNotMatch(`${t.could} ${t.check} ${t.who}`, /€|\bsafe to\b|definitely|—/, t.id);
  assert.match(VERIFY, /professional mechanic/);
});
test('answers do not all open the same way', () => {
  assert.equal(vary('Ah yeah, that could be the pads.', 0), 'That could be the pads.'); assert.equal(vary('Ah, that could be the pads.', 1), 'Right so. That could be the pads.');
  for (const t of ['It could be the pads.', 'Often it’s a fuse.', 'A leak, maybe.']) assert.equal(vary(t, 1), t);
});
test('the retest fee changes by itself on 1 January 2027', () => {
  assert.match(retestFee(Date.UTC(2026, 11, 31)), /€40 \(€45 from 1 January 2027\)/); assert.equal(retestFee(Date.UTC(2027, 0, 1)), '€45'); assert.match(html, /€45 from 1 January 2027/);
});
test('a question about the back of the car goes round the back', () => {
  for (const [q, want] of [['my back brake light is out', 'back stop'], ['brake light', 'back stop'], ['back left indicator not working', 'back tail'], ['rear lights are out', 'back tail'], ['tail light is cracked', 'back tail'], ['the light at the back is gone', 'back tail'], ['back window is smashed', 'back backglass'], ['rear wiper stopped', 'back backglass'], ['back number plate is faded', 'back backplate'], ['back bumper is hanging off', 'back bumper'], ['reversing light not working', 'back rev'], ['boot won’t close', 'back boot'], ['towbar socket is broken', 'back bumper'], ['rear fog light is out', 'back tail'],
    ['headlight is out', 'front lights'], ['front indicator is out', 'front lights'], ['windscreen is cracked', 'front glass'], ['number plate is cracked', 'front plate'], ['bonnet won’t open', 'front body'], ['brake light on the dash', 'inside clocks'], ['back brakes are grinding', 'wheel brake'], ['cv boot is split', 'under arms'], ['engine light came back on', 'inside clocks']]) { const p = placeOfWords(q); assert.equal(`${p.view} ${p.spots[0]}`, want, q); }
  for (const [id, want] of [['4.3.1', 'back stop'], ['4.6.1', 'back rev'], ['4.7.1', 'back backplate'], ['4.8.1', 'back bumper'], ['4.10', 'back bumper'], ['4.4.1', 'front lights']]) assert.equal(placeOf(id).join(' '), want, id);
  assert.deepEqual(facing(placesOf(['4.4.1']), 'rear left indicator'), { view: 'back', spots: ['tail'] }); assert.equal(facing(placesOf(['4.4.1']), 'my indicator is out').view, 'front'); assert.equal(facing(placesOf(['4.4.1']), 'rear', true).view, 'back'); assert.equal(facing(placesOf(['5.2.3']), 'rear', true).view, 'wheel');
});
