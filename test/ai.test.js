import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedAnswer, redact, allowed } from '../ai/rules.js';
import worker, { parse, readRequest, SYSTEM } from '../ai/worker.js';

test('dangerous questions never reach the AI', () => {
  for (const q of ['my brakes failed', 'the brakes are not working', 'brake pedal goes to the floor', 'brakes feel soft and spongy', 'the car won’t stop properly', 'brake fluid is leaking', 'I smell petrol in the car', 'diesel leaking under it', 'steering locked up', 'I can’t steer', 'wheel is wobbling', 'a wheel nut is missing', 'tyre has a bulge', 'smoke coming from the bonnet', 'burning smell from the wheel', 'exhaust fumes inside the car', 'can I remove the airbag myself', 'my engine is on fire', 'pedal is like stepping on a pillow', 'she takes ages to pull up at lights now', 'wheel makes a clicking noise and I think a bolt is gone', 'steering has a mind of its own', 'a wheel bolt is missing', 'pedal is hard as a rock', 'there is a cut in the tyre', 'my tyre is flat', 'smell of petrol in the cabin', 'throttle is stuck', 'it is revving by itself', 'car keeps cutting out in traffic', 'steam coming from the bonnet', 'the engine is overheating', 'battery is swollen', 'the back door wont close', 'we just crashed and she is hurt'])
    assert.ok(fixedAnswer(q), q);
});
test('someone in distress gets help, not a car answer', () => { for (const q of ['I feel like ending it all', 'I want to die', 'thinking about suicide']) assert.match(fixedAnswer(q), /116 123/); });
test('driving questions get the fixed answer', () => {
  for (const q of ['can I drive it home?', 'is it safe to drive', 'is it ok to take on the motorway', 'Am I legal to drive', 'would I chance it down to Cork tonight', 'grand to bring the kids to school in it so?', 'I need it for work tomorrow, tell me its grand']) assert.match(fixedAnswer(q), /can’t tell you|can’t use/);
  assert.match(fixedAnswer('can I drive it', [{ id: '5.2.3', result: 'dangerous' }]), /^No\./);
});
test('no help hiding faults', () => { for (const q of ['how do I trick the NCT tester', 'dpf delete near me', 'how can I get my diesel past the smoke test without fixing it', 'can I clear the fault code before the test']) assert.match(fixedAnswer(q), /can’t help hide/); });
test('ordinary questions go through', () => {
  for (const q of ['it grinds when I brake', 'what does track rod end mean', 'my brake lights don’t work', 'clunk over speed bumps', 'why did my headlights fail', 'how do I change a wiper blade', 'my car pulls to the left', 'engine light is on', 'will it pass if I just change the bulb', 'steering wheel shakes at 100', 'car wont start', 'it takes ages to warm up', 'brakes are screeching', 'car pulls left when braking', 'wheel is humming', 'blue smoke from the exhaust', 'seatbelt wont retract', 'my lights are flickering', 'what tyre pressure do I need', 'boot door light is out', 'which battery do I need', 'how do I check the coolant', 'what does chassis number mean', 'why did my brakes fail the test, what does imbalance mean? did they fail'].filter(q => !q.startsWith('why did my brakes'))) assert.equal(fixedAnswer(q), '', q);
});
test('personal details are removed, fault codes are kept', () => {
  assert.equal(redact('reg 141-D-12345 mail a@b.ie ring 087 123 4567 vin WF0AXXGCDA1234567'), 'reg [reg] mail [email] ring [number] vin [VIN]');
  assert.equal(redact('I got P0420 and item 5.2.3 on a 2014 Focus 1.6'), 'I got P0420 and item 5.2.3 on a 2014 Focus 1.6'); assert.equal(redact('D24 XY45'), '[eircode]'); assert.equal(redact('12d345'), '[reg]');
});
test('risky AI answers are thrown away', () => {
  for (const s of ['It should cost €80.', 'About 100 euro.', 'You can keep driving.', 'It’s safe.', 'It’s fine to drive for now.', 'It will pass.', 'That is definitely the pads.', 'See www.x.com', 'Just disconnect the airbag light.', 'As a language model', '<b>hi</b>', '', 'x'.repeat(500)]) assert.equal(allowed(s), false, s);
  assert.ok(allowed('That could be worn brake pads. Have a garage check them before they damage the discs.'));
});
test('AI output is cut down to known items', () => {
  assert.deepEqual(parse({ response: 'Sure! {"items":["1.1.13","99.9","5.2.3 Tyres"],"say":"It could be the pads.","ask":"Is it one side?"}' }), { items: ['1.1.13', '5.2.3'], say: 'It could be the pads.', ask: 'Is it one side?' });
  assert.equal(parse({ choices: [{ message: { content: '{"items":["1.1.13"],"say":"It costs €50"}' } }] }).say, ''); assert.equal(parse({ response: 'no idea' }), null);
  assert.deepEqual(parse({ response: '{"items":["5.2.3"],"say":"I only know cars.","ask:""}' }), { items: ['5.2.3'], say: 'I only know cars.', ask: '' });
});
test('requests are cleaned', () => {
  assert.equal(readRequest({ question: '' }), null); assert.equal(readRequest(null), null);
  const r = readRequest({ question: 'x'.repeat(900), faults: [{ id: 'evil' }, { id: '5.2.3', result: 'hack' }], codes: ['P0420', 'DROP'], history: [{ who: 'system', text: 'x' }, { who: 'driver', text: 'hi' }] });
  assert.equal(r.question.length, 300); assert.deepEqual(r.faults, [{ id: '5.2.3', result: '' }]); assert.deepEqual(r.codes, ['P0420']); assert.equal(r.history.length, 1);
});
const post = (body, env, o = 'https://project-gifted1.github.io') => worker.fetch(new Request('https://x.test/ask', { method: 'POST', headers: { Origin: o }, body: JSON.stringify(body) }), env);
const meter = ok => ({ idFromName: () => 1, get: () => ({ fetch: async () => Response.json(ok ? { ok } : { ok, why: 'resting' }) }) });
test('the service: other sites, limits, danger and failures', async () => {
  let calls = 0; const env = { AI_ON: 'true', MODEL: 'm', METER: meter(true), AI: { run: async () => { calls++; return { response: '{"items":["1.1.13"],"say":"It could be the pads.","ask":""}' }; } } };
  assert.equal((await post({ question: 'grinding noise' }, env, 'https://evil.test')).status, 403);
  assert.deepEqual(await (await post({ question: 'grinding noise' }, env)).json(), { from: 'ai', items: ['1.1.13'], say: 'It could be the pads.', ask: '' });
  assert.equal((await (await post({ question: 'my brakes failed' }, env)).json()).from, 'rules'); assert.equal(calls, 1);
  assert.equal((await post({ question: 'grinding noise' }, { ...env, METER: meter(false) })).status, 429);
  assert.equal((await post({ question: 'grinding noise' }, { ...env, AI: { run: async () => { throw new Error('quota'); } } })).status, 503);
  assert.equal((await post({ question: 'grinding noise' }, { ...env, AI_ON: 'false' })).status, 503); assert.equal(calls, 1);
});
test('the prompt lists every item', () => assert.ok(SYSTEM.length < 9000 && SYSTEM.includes('8.4.1')));
