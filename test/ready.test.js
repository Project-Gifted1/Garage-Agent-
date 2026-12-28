import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { READY, TICKS, wantsReady } from '../data/ready.js';
import { BY_ID, garageMessage } from '../core.js';
import { greet } from '../helper.js';
import { fixedAnswer } from '../ai/rules.js';
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
test('every stop has a real place on the drawing, and every fix is a real NCT item', () => {
  assert.equal(new Set(TICKS.map(t => t.id)).size, TICKS.length);
  for (const s of READY) { assert.ok(['front', 'back', 'inside', 'wheel', 'under'].includes(s.view), s.id); for (const k of s.spots) assert.ok(css.includes(`.on-${k} .k-${k}`), k); }
  for (const t of TICKS) if (t.fix) assert.ok(BY_ID.has(t.fix), t.id);
});
test('it never promises a pass or says the car is safe', () => {
  const all = READY.flatMap(s => [s.say, ...s.ticks.map(t => t[1])]).join(' ');
  assert.doesNotMatch(all, /\b(will pass|guarantee|safe to|is safe)\b/i); assert.match(all, /hot coolant/); assert.match(all, /never get under a car on a jack/);
});
test('asking how to get ready opens the list, and a fault question doesn’t', () => {
  for (const q of ['How do I get ready for my NCT?', 'what should I bring to the test', 'nct checklist', 'My NCT is next week', 'how can I prepare for the NCT', 'what do I check before my nct']) assert.ok(wantsReady(q), q);
  for (const q of ['it failed the nct on tyres', 'when is my retest due', 'it grinds when I brake', 'what does a test cost', 'can I drive to the test', 'is my battery ready']) assert.ok(!wantsReady(q), q);
  assert.ok(fixedAnswer('my brakes feel spongy and my nct is next week'), 'danger still comes first');
});
test('a list made before the test never says the car failed', () => {
  const faults = [{ id: '5.2.3', result: '' }], m = garageMessage({ faults, before: true });
  assert.match(m, /has its NCT coming up/); assert.doesNotMatch(m, /failed/); assert.match(garageMessage({ faults }), /failed its NCT/);
  assert.match(greet({ faults, before: true }), /before your NCT/); assert.match(greet({ faults }), /to look at/);
});
