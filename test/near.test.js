import test from 'node:test';
import assert from 'node:assert/strict';
import { nearFor, needsTow, TOW } from '../near.js';
import { fixedAnswer } from '../ai/rules.js';
import { ITEMS } from '../data/items.js';
import { INSIDE } from '../data/inside.js';
test('each fault leads to the right kind of place, and the link holds nothing personal', () => {
  for (const [id, name] of [['5.2.3', 'tyre shops'], ['2.4', 'wheel alignment places'], ['aircon', 'air conditioning specialists'], ['windows', 'auto electricians'], ['6.1.2', 'exhaust fitters'], ['1.1.13', 'garages'], ['8.2.1', 'garages']]) assert.equal(nearFor(id).name, name, id);
  for (const { id } of [...ITEMS, ...INSIDE]) assert.match(nearFor(id).url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[a-z%0-9]+$/i, id);
});
test('the breakdown link shows for "don’t drive it", never for fire, fumes or distress', () => {
  for (const q of ['my brakes feel spongy', 'engine is overheating']) assert.ok(needsTow(fixedAnswer(q)), q);
  for (const q of ['smoke from the dash', 'exhaust fumes in the car', 'I want to die', 'can I remove the airbag']) assert.ok(!needsTow(fixedAnswer(q)), q);
  assert.match(TOW.url, /breakdown/);
});
