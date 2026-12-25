import test from 'node:test';
import assert from 'node:assert/strict';
import { browserKind, outsideLink } from '../browser.js';
import { PRICE_LIST } from '../data/prices.js';
test('spots browsers inside other apps, and leaves normal ones alone', () => {
  const chrome = 'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Mobile Safari/537.36';
  assert.deepEqual(browserKind(chrome), { android: true, inApp: false });
  assert.deepEqual(browserKind('Mozilla/5.0 (Linux; Android 15; SM-A075F; wv) AppleWebKit/537.36 Version/4.0 Chrome/154.0.0.0 Mobile Safari/537.36 Instagram 400.0.0 Android'), { android: true, inApp: true });
  assert.deepEqual(browserKind('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 400.0'), { android: false, inApp: true });
});
test('the way out keeps the page and drops tracking', () => assert.equal(outsideLink('https://project-gifted1.github.io/Garage-Agent-/?igsh=abc#x'), 'intent://project-gifted1.github.io/Garage-Agent-/#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end'));
test('every price on the list has a name', () => { assert.equal(PRICE_LIST.length, 10); for (const p of PRICE_LIST) { assert.ok(p.name); assert.match(p.price, /€\d+/); } });
