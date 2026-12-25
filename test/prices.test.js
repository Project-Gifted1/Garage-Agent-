import test from 'node:test';
import assert from 'node:assert/strict';
import { PRICE, SOURCE, priceFrom, priceText } from '../data/prices.js';
import { ITEMS } from '../data/items.js';
import { allowed } from '../ai/rules.js';
test('prices match real items, are ranges, and leave out hidden jobs', () => {
  const ids = new Set(ITEMS.map(i => i.id));
  for (const [id, p] of PRICE) { assert.ok(ids.has(id), id); assert.ok(p.low > 0 && p.high >= p.low && p.high <= p.low * 8, id); assert.match(priceText(id), /^Roughly €\d+( to €\d+)? /); assert.match(priceFrom, /local Dublin garage.*aren’t our own figures/); }
  assert.match(SOURCE, /^https:\/\//);
  for (const id of ['2.1.3', '5.3.2', '6.1.1', '8.2.1', '2.1.1', '1.1.11', '7.1.5', 'aircon']) assert.equal(priceText(id), '', id);
});
test('the AI still can’t give a price of its own', () => { for (const t of ['That will cost €200', 'about 150 euro', 'fifty quid']) assert.ok(!allowed(t), t); });
