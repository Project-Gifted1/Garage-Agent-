import test from 'node:test';
import assert from 'node:assert/strict';
import { CAUSES } from '../data/causes.js';
import { ITEMS } from '../data/items.js';
import { INSIDE_BY_ID } from '../data/inside.js';
import { allowed } from '../ai/rules.js';
test('his notes match real items, keep our rules and always say where they came from', () => {
  const ids = new Set(ITEMS.map(i => i.id)); assert.ok(CAUSES.size > 35);
  for (const [id, { causes, sources }] of CAUSES) {
    assert.ok(ids.has(id) || INSIDE_BY_ID.has(id), id); assert.ok(sources.length >= 1 && sources.every(s => s.site && s.url.startsWith('https://')), id);
    if (ids.has(id)) assert.ok(causes.length >= 3, id);
    for (const c of causes) { assert.ok(allowed(c), c); assert.ok(c.length < 90, c); }
  }
});
