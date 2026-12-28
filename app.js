import { BY_ID, RESULTS, readSheet, readCodes, search, searchPart, deadlines, nice, sortFaults, garageMessage } from './core.js';
import { fixedAnswer, redact, aboutAnswer, VERIFY } from './ai/rules.js';
import { INSIDE_BY_ID, searchInside, webSearch } from './data/inside.js';
import { nearFor, needsTow, TOW } from './near.js';
import { browserKind, outsideLink } from './browser.js';
import { PRICE, PRICE_LIST, SOURCE, priceFrom, priceText } from './data/prices.js';
import { CAUSES } from './data/causes.js';
import { placesOf, placeOfWords, facing, lineFor, vary } from './places.js';
import { READY, READY_SOURCE, TICKS, wantsReady } from './data/ready.js';
import { QUESTIONS, groupsOf, greet, answer, calendar } from './helper.js';
const $ = id => document.getElementById(id);
// Text only ever goes in as text, so nothing typed or read from a photo can run as code.
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const state = { faults: [], codes: [], example: false, before: false }; // before: the list is for a test that hasn't happened yet
const WHO = { you: 'You could fix this yourself', either: 'You might fix this yourself', garage: 'Garage job' };
const NAMES = { minor: 'Advisory', major: 'Major', dangerous: 'Dangerous' };
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
$('date').max = today();

const say = text => { $('msg').hidden = !text; $('msg').textContent = text || ''; };

// Fault codes
const files = new Map();
async function lookUp(code) {
  const p = code.slice(0, 2);
  if (!files.has(p)) files.set(p, fetch(`data/codes-${p}.json`).then(r => r.ok ? r.json() : r.status === 404 ? {} : Promise.reject(new Error('load'))));
  try { return (await files.get(p))[code] || null; } catch (e) { files.delete(p); throw e; }
}
async function codeCard(code) {
  const card = el('div', 'fault'), top = el('div', 'top', el('h3', '', `Fault code ${code}`)), rm = el('button', '', 'Remove');
  rm.setAttribute('aria-label', `Remove ${code}`);
  rm.onclick = () => { state.codes = state.codes.filter(c => c !== code); draw(); };
  top.append(rm); card.append(top);
  try {
    const hit = await lookUp(code);
    if (hit) card.append(el('p', '', hit[0]), el('p', 'small soft', 'Common causes:'), el('ul', 'small', ...hit[1].map(c => el('li', '', c))), el('p', 'small soft', 'These are possible causes, not a diagnosis. Have it tested before you buy a part.'));
    else card.append(el('p', '', 'This isn’t in our list. It may be specific to your car’s maker, so ask a garage or dealer to look it up.'));
  } catch { card.append(el('p', '', 'Couldn’t load the fault code list. Check your connection and add the code again.')); }
  return card;
}

// Results
function faultCard(f) {
  const i = BY_ID.get(f.id), card = el('article', `fault ${f.result || ''}`), rm = el('button', '', 'Remove');
  card.id = 'fault-' + f.id; card.tabIndex = -1;
  rm.setAttribute('aria-label', `Remove ${i.name}`);
  rm.onclick = () => { state.faults = state.faults.filter(x => x.id !== f.id); draw(); };
  const pick = el('fieldset', 'pick', el('legend', '', 'What your report says'));
  for (const r of [...RESULTS].reverse()) {
    const b = el('button', '', NAMES[r]);
    b.type = 'button'; b.setAttribute('aria-pressed', String(f.result === r)); b.dataset.key = f.id + r;
    b.onclick = () => { f.result = f.result === r ? '' : r; draw(); document.querySelector(`[data-key="${f.id + r}"]`)?.focus(); };
    pick.append(b);
  }
  card.append(el('div', 'top', el('h3', '', i.name), rm), el('p', `who ${i.who}`, f.note ? `${WHO[i.who]} · ${f.note[0].toUpperCase()}${f.note.slice(1)}` : WHO[i.who]), el('p', '', i.means), el('p', '', el('strong', '', 'What to do: '), i.todo), ...causeList(f.id), ...priceBox(f.id), ...(state.before ? [] : [pick]));
  if (i.who !== 'garage') {
    const box = el('input'), row = el('label', 'mine', box, 'I’ll fix this one myself');
    box.type = 'checkbox'; box.checked = !!f.mine; box.dataset.key = f.id + 'mine';
    box.onchange = () => { f.mine = box.checked; draw(); document.querySelector(`[data-key="${f.id}mine"]`)?.focus(); };
    card.append(row);
  }
  return card;
}
function number(value, label) { return el('div', 'num', el('b', '', String(value)), el('span', '', label)); }

// His voice: the one built into this phone or laptop. Only voices that run on the device are used.
const synth = window.speechSynthesis;
let reading_aloud = false, voices = [], at = 0;
// He's a man, so men's voices come first. Chrome on Android only lists languages and hides who is
// speaking, so any voice we can't place is spoken lower instead.
const MALE = /\b(male|daniel|arthur|rishi|george|ryan|thomas|oliver|gordon|aaron|guy|david|mark|james|william|liam|connor|alex|fred|reed|rocko|eddy)\b|-x-(rjs|gbb|gbd|iol|iom|tpd|aub|aud)\b/i;
function pickVoice() {
  const near = v => /^en[-_]IE/i.test(v.lang) ? 0 : /^en[-_]GB/i.test(v.lang) ? 1 : 2;
  const all = (synth ? synth.getVoices() : []).filter(v => v.localService && /^en/i.test(v.lang)).map(v => ({ v, id: `${v.name}|${v.lang}`, male: MALE.test(v.name) || MALE.test(v.voiceURI) }));
  voices = all.filter((x, i) => all.findIndex(y => y.id === x.id) === i).sort((x, y) => y.male - x.male || near(x.v) - near(y.v)).slice(0, 8);
  let kept = ''; try { kept = localStorage.getItem('voice') || ''; } catch { /* private mode */ }
  at = Math.max(0, voices.findIndex(x => x.id === kept));
  $('voice').hidden = !voices.length; if (voices.length) $('noVoice').hidden = true;
}
if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }
// No voice here? Say so and show the way out, instead of quietly hiding the button.
function noVoice() {
  if (synth && !voices.length) pickVoice();
  if (voices.length) return;
  const { android, inApp } = browserKind(navigator.userAgent), way = $('outside');
  $('noVoiceText').textContent = inApp ? `I can’t speak here, because you opened this inside another app. ${android ? 'Open it in your own browser to hear me. If the button does nothing, tap the menu at the top and pick “Open in browser”.' : 'To hear me, tap the menu and pick “Open in browser”.'}` : 'This browser hasn’t given me a voice, so I can’t read answers aloud. You can still read them here.';
  way.hidden = !(android && inApp); if (!way.hidden) way.href = outsideLink(location.href);
  $('noVoice').hidden = false;
}
setTimeout(noVoice, synth ? 2500 : 0);
function aloud(text) {
  if (!reading_aloud || !voices.length) return false;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\bNCTS?\b/g, m => m.split('').join(' ')).replace(/€(\d+)/g, '$1 euro'));
  const { v, male } = voices[at];
  u.voice = v; u.lang = v.lang.replace('_', '-'); u.rate = male ? 1 : .95; u.pitch = male ? 1 : .55;
  u.onstart = () => mood('talking'); u.onend = u.onerror = () => { if (!synth.speaking) mood('', 1); };
  synth.speak(u); return true;
}
function setAloud(on) {
  reading_aloud = on; $('voice').setAttribute('aria-pressed', String(reading_aloud)); $('voice').textContent = reading_aloud ? 'Stop reading aloud' : 'Read answers aloud';
  $('other').hidden = !reading_aloud || voices.length < 2;
}
$('voice').onclick = () => {
  setAloud(!reading_aloud);
  if (reading_aloud) aloud($('says').textContent); else { synth.cancel(); mood('', 1); }
};
$('other').onclick = () => {
  at = (at + 1) % voices.length; $('other').textContent = `Try another voice (${at + 1} of ${voices.length})`;
  try { localStorage.setItem('voice', voices[at].id); } catch { /* private mode */ }
  aloud('How’s this one? I can read out what each fault means.');
};
addEventListener('pagehide', () => synth?.cancel());

// The mechanic
let asked = '', about = '', calm, chatting = false;
function mood(name, ms = 0) {
  clearTimeout(calm); $('mech').setAttribute('class', `mech ${name}`);
  if (ms) calm = setTimeout(() => mood(state.faults.some(f => f.result === 'dangerous') ? 'worried' : ''), ms);
}
function speak(text, how) {
  if ($('says').textContent === text) return;
  $('says').textContent = text;
  if (!aloud(text)) mood(how || 'talking', Math.min(3500, 900 + text.length * 22));
}
// A walk round the car, one fault at a time, worst first
let walk = -1;
function stops() { return [...sortFaults(state.faults).map(f => ({ ids: [f.id], name: BY_ID.get(f.id).name, result: f.result, note: f.note, text: `${BY_ID.get(f.id).means} ${BY_ID.get(f.id).todo}` })), ...state.codes.map(c => ({ ids: ['8.2.1'], name: `Fault code ${c}`, text: 'Its common causes are in your list below. Ask a garage to test it before you buy a part.' }))]; }
function walkTo(n) {
  const all = stops(), s = all[n]; walk = s ? n : -1;
  $('walk').hidden = !s; $('asks').hidden = !!s; $('tour').hidden = !!s || !all.length; $('chat').hidden = !!s; $('found').hidden = true;
  if (!s) return;
  chatting = true; asked = ''; goTo(facing(placesOf(s.ids), s.note, true), false, true);
  const last = n === all.length - 1;
  $('walkNow').textContent = `${n + 1} of ${all.length}`; $('back').disabled = !n; $('next').textContent = last ? 'Finish' : 'Next';
  speak(`${s.name}${s.result ? `, ${NAMES[s.result].toLowerCase()}` : ''}${s.note ? `, ${s.note}` : ''}. ${s.result === 'dangerous' ? 'Don’t drive the car until this is fixed. ' : ''}${s.text}`);
}
function endWalk(done) {
  walkTo(-1); goTo(); const all = stops(), bad = all.filter(s => s.result === 'dangerous').length;
  speak(done ? `That’s the lot, ${all.length} ${all.length === 1 ? 'thing' : 'things'} to sort. ${bad ? 'Leave the car where it is until the dangerous one is fixed. ' : ''}The message for garages is ready below. ${VERIFY}` : 'No bother. What would you like to know?');
  document.querySelector('[data-walk]')?.focus({ preventScroll: true });
}
$('next').onclick = () => prep >= 0 ? (prep + 1 < READY.length ? prepTo(prep + 1) : endPrep(true)) : walk + 1 < stops().length ? walkTo(walk + 1) : endWalk(true);
$('back').onclick = () => prep >= 0 ? prepTo(Math.max(0, prep - 1)) : walkTo(Math.max(0, walk - 1));
$('stopWalk').onclick = () => prep >= 0 ? endPrep(false) : endWalk(false);

// "Before your NCT": the same walk round the car, with things to tick off. Ticks stay on this device.
let prep = -1;
const ticked = new Set();
try { for (const id of JSON.parse(localStorage.getItem('ready') || '[]')) if (TICKS.some(t => t.id === id)) ticked.add(id); } catch { /* private mode, or something odd in there */ }
const keepTicks = () => { try { localStorage.setItem('ready', JSON.stringify([...ticked])); } catch { /* private mode */ } };
const onList = id => state.faults.some(f => f.id === id);
function tickRow(t) {
  const box = el('input'), row = el('div', 'tick', el('label', '', box, el('span', '', t.text)));
  box.type = 'checkbox'; box.checked = ticked.has(t.id);
  box.onchange = () => { ticked[box.checked ? 'add' : 'delete'](t.id); keepTicks(); };
  if (t.fix) {
    const b = el('button', ''), name = BY_ID.get(t.fix).name;
    const show = () => { b.textContent = onList(t.fix) ? 'On my list' : 'Needs fixing'; b.disabled = onList(t.fix); b.setAttribute('aria-label', onList(t.fix) ? `${name} is on my list` : `Needs fixing: add ${name.toLowerCase()} to my list`); };
    show();
    b.onclick = () => {
      dropExample(); if (!state.faults.length && !state.codes.length) state.before = true;
      if (!onList(t.fix)) state.faults.push({ id: t.fix, result: '' });
      ticked.delete(t.id); box.checked = false; keepTicks(); about = signature(); draw(); $('found').querySelectorAll('.tick').forEach(r => r.refresh?.());
    };
    row.refresh = show; row.append(b);
  }
  return row;
}
const readySource = () => { const a = el('a', '', 'what NCTS asks for'); a.href = READY_SOURCE; a.target = '_blank'; a.rel = 'noopener noreferrer'; return el('p', 'small soft', 'Based on ', a, ' and the test’s item list. It covers what you can see at home, so it can’t promise a pass. Your ticks stay on this device.'); };
function prepTo(n) {
  if (walk >= 0) walkTo(-1);
  const s = READY[n]; prep = n; chatting = true; asked = '';
  $('walk').hidden = false; $('asks').hidden = $('tour').hidden = $('chat').hidden = true;
  goTo({ view: s.view, spots: s.spots }, false, true);
  $('walkNow').textContent = `${n + 1} of ${READY.length}: ${s.name}`; $('back').disabled = !n; $('next').textContent = n === READY.length - 1 ? 'Finish' : 'Next';
  const on = el('button', 'main wide', n === READY.length - 1 ? 'Finish' : `Next: ${READY[n + 1].name.toLowerCase()}`);
  on.onclick = () => { $('next').click(); $('next').focus({ preventScroll: true }); $('helper').scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  $('found').replaceChildren(el('div', 'hit ready', ...TICKS.filter(t => t.stop === s.id).map(tickRow), on)); $('found').hidden = false;
  speak(s.say);
}
function endPrep(done) {
  prep = -1; $('walk').hidden = true; $('asks').hidden = $('chat').hidden = false; goTo();
  $('tour').hidden = !stops().length;
  if (!done) { $('found').hidden = true; speak('No bother. Your ticks are saved for when you come back.'); return $('prep').focus({ preventScroll: true }); }
  const left = TICKS.filter(t => !ticked.has(t.id) && !(t.fix && onList(t.fix))), fix = state.before ? state.faults.length : 0;
  speak(`${left.length ? `${left.length} ${left.length === 1 ? 'thing' : 'things'} left to check.` : 'Every check is done.'}${fix ? ` ${fix} to fix first, and the message for garages is ready below.` : left.length ? '' : ' That gives you a good chance, but only the test can tell.'}`);
  const again = el('button', '', 'Start the list again'); again.onclick = () => { ticked.clear(); keepTicks(); startPrep(); };
  $('found').replaceChildren(el('div', 'hit ready', el('h3', '', left.length ? 'Still to check' : 'All checked'), ...left.map(tickRow), readySource(), again)); $('found').hidden = false;
  $('helper').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function startPrep() { if (state.example) { dropExample(); about = signature(); draw(); } prepTo(0); $('next').focus({ preventScroll: true }); $('helper').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
$('prep').onclick = startPrep;
const signature = () => JSON.stringify([state.faults.map(f => [f.id, f.result]), state.codes, state.before]);
function helper(due) {
  const any = state.faults.length + state.codes.length > 0, view = { ...state, due };
  // A changed list gets a fresh answer, so an old one can't hide a dangerous fault
  const now = signature();
  if (now !== about) { if (walk >= 0) walkTo(-1); if (prep >= 0) { prep = -1; $('walk').hidden = true; $('asks').hidden = $('chat').hidden = false; } goTo(); asked = ''; about = now; chatting = false; $('found').hidden = true; }
  if (!chatting) speak(asked ? answer(asked, view) : greet(view));
  $('tour').hidden = !any || walk >= 0 || prep >= 0; $('tour').onclick = () => { walkTo(0); $('next').focus({ preventScroll: true }); $('helper').scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  $('asks').replaceChildren(...(any ? Object.entries(QUESTIONS) : []).filter(([k]) => !state.before || k === 'self' || k === 'fair').map(([k, q]) => {
    const b = el('button', '', q); b.setAttribute('aria-pressed', String(asked === k)); b.dataset.ask = k;
    b.onclick = () => { asked = k; chatting = false; goTo(); $('found').hidden = true; helper(due); document.querySelector(`[data-ask="${k}"]`)?.focus({ preventScroll: true }); $('helper').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    return b;
  }));
  const p = el('button', '', 'What do common repairs cost?'); p.onclick = showPrices; $('asks').append(p);
}
// The whole price list in one go
function showPrices() {
  const src = el('a', '', 'See the source'); src.href = SOURCE; src.target = '_blank'; src.rel = 'noopener noreferrer';
  chatting = true; asked = ''; goTo(); document.querySelectorAll('[data-ask]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  speak('Here are rough prices for ten common jobs. They’re a guide, not a quote, so ask two or three garages.');
  $('found').replaceChildren(el('div', 'hit', el('h3', '', 'What common repairs cost'), el('ul', 'prices', ...PRICE_LIST.map(p => el('li', '', el('span', '', p.name), el('strong', '', p.price)))), el('p', 'small soft', priceFrom, src, '. For an ordinary family car. Ask for your price in writing, with VAT included.')));
  $('found').hidden = false; $('helper').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
// He looks the car over while he thinks, then the area he's talking about lights up.
// It's a drawing: he can't see the real car, and the page says so.
let dim, trips = 0;
function goTo(place, searching = false, stay = false) {
  clearTimeout(dim);
  const { view, spots } = place || { view: 'front', spots: [] };
  $('scene').setAttribute('class', ['scene', `at-${view}`, searching ? 'searching' : '', ...(searching ? [] : spots.map(s => `on-${s}`))].filter(Boolean).join(' '));
  if (spots.length && !searching && !stay) dim = setTimeout(() => $('scene').setAttribute('class', `scene at-${view}`), 14000);
}

// Questions typed in the driver's own words
const AI = 'https://garage-agent-ai.gnfcw9w5rk.workers.dev/ask';
const PRICED = /\b(cost|price|how much|dear|expensive|cheap)/i;
const past = []; let waiting = false;
// For faults without notes of our own, looks up the causes on motoring sites we chose. Null when search is off, busy or slow.
async function lookUpCauses(id) {
  try {
    const r = await fetch(AI.replace(/ask$/, 'look'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', signal: AbortSignal.timeout(14000), body: JSON.stringify({ id }) });
    const got = await r.json(); return r.ok && got.from === 'web' && got.causes?.length ? got : null;
  } catch { return null; }
}
const looked = new Map();
// His notes on what usually causes a fault, with links to where we read it
function causeList(id) {
  const web = looked.get(id), got = CAUSES.get(id) || web; if (!got) return [];
  const from = el('p', 'small soft', web ? 'Looked up on ' : got.causes.length ? 'From our notes. Read more on ' : 'Read more on ');
  got.sources.filter(s => /^https:\/\//.test(s.url)).forEach((s, n) => { const a = el('a', '', s.site); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; from.append(...(n ? [n === got.sources.length - 1 ? ' and ' : ', '] : []), a); });
  return got.causes.length ? [el('div', 'causes', el('p', '', el('strong', '', 'What usually causes it:')), el('ol', '', ...got.causes.map(c => el('li', '', c))), from)] : [from];
}
// A rough price, only for common jobs we could check. Never from the AI.
function priceBox(id) {
  const t = priceText(id); if (!t) return [];
  const src = el('a', '', 'See the source'); src.href = SOURCE; src.target = '_blank'; src.rel = 'noopener noreferrer';
  return [el('div', 'cost', el('p', '', el('strong', '', 'What it might cost: '), t), el('p', 'small soft', priceFrom, src, '. It’s a guide, not a quote, for an ordinary family car. Ask for your price in writing, with VAT included.'))];
}
function insideCard(t) {
  const look = el('a', 'btn', 'Look it up online'); look.href = webSearch(t); look.target = '_blank'; look.rel = 'noopener noreferrer';
  look.setAttribute('aria-label', `Look up ${t.name.toLowerCase()} online, opens DuckDuckGo in a new tab`);
  const line = (label, text) => el('p', '', el('strong', '', `${label}: `), text);
  return el('div', 'hit', el('h3', '', t.name), line('What it could be', t.could), line('Check first', t.check), line('Who to ask', t.who), ...causeList(t.id), look,
    el('p', 'small guide', 'This is a guide, not a diagnosis. Get a professional mechanic to inspect the car before you pay for parts.'));
}
function nearCard(place) {
  const a = el('a', 'btn', `Find ${place.name} near me`); a.href = place.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return el('div', 'hit near', a, el('p', 'small soft', place === TOW ? 'Check your car insurance first, because it may include breakdown cover. This opens Google Maps, and Google picks the results, not us.' : 'Opens Google Maps. Google picks the results, not us, so read the reviews and ask for a price first.'));
}
function showFound(items, tow = false) {
  const box = $('found'); box.hidden = !items.length && !tow;
  const serious = items.some(id => /^(1|2|5)\.|^6\.1\.[13]$/.test(id));
  box.replaceChildren(...(serious ? [el('p', 'notice warn', 'Don’t put this one off. If the car feels wrong when you brake or steer, or you smell fuel, don’t drive it.')] : []), ...items.map(id => {
    const t = INSIDE_BY_ID.get(id); if (t) return insideCard(t);
    const i = BY_ID.get(id); if (!i) return '';
    const b = el('button', '', 'Add to my list'), on = () => state.faults.some(f => f.id === i.id);
    const done = () => { b.textContent = 'On your list'; b.disabled = true; }; if (on()) done();
    b.setAttribute('aria-label', `Add ${i.name} to my list`);
    b.onclick = () => { dropExample(); if (!on()) state.faults.push({ id: i.id, result: '' }); about = signature(); draw(); done(); };
    return el('div', 'hit', el('h3', '', i.name), el('p', '', i.means), ...causeList(id), el('p', '', el('strong', '', 'What to do: '), i.todo), ...priceBox(id), b);
  }), ...(tow ? [nearCard(TOW)] : items.length ? [nearCard(nearFor(items[0]))] : []));
}
$('chat').onsubmit = async e => {
  e.preventDefault();
  const question = redact($('q').value.trim());
  if (question.length < 2 || waiting) return;
  asked = ''; chatting = true; document.querySelectorAll('[data-ask]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  const reply = (text, items = [], where = facing(placesOf(items), question)) => { goTo(where); speak(text); showFound(items, !items.length && needsTow(text)); past.push({ who: 'driver', text: question }, { who: 'mechanic', text }); past.splice(0, past.length - 4); $('q').value = ''; $('helper').scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const code = readCodes(question)[0];
  const fixed = fixedAnswer(question, state.faults);
  if (fixed) return reply(fixed, [], placeOfWords(question)); // danger comes first, with no show
  const about_him = aboutAnswer(question);
  if (about_him) return reply(about_him, [], null);
  if (wantsReady(question)) { $('q').value = ''; return startPrep(); }
  if (code && question.length < 9) { dropExample(); add([], [code]); return reply(`I’ve looked up ${code}. It’s on your list below.`); }
  waiting = true; $('send').disabled = true; const guess = placeOfWords(question, searchInside(question)); $('says').textContent = lineFor(guess.view, trips++); mood('checking'); goTo(guess, true);
  const began = Date.now(); $('found').hidden = true;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
  try {
    const mine = state.example ? [] : state.faults.map(({ id, result }) => ({ id, result }));
    const send = () => fetch(AI, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', signal: stop.signal, body: JSON.stringify({ question, faults: mine, codes: state.example ? [] : state.codes, history: past }) });
    let r = await send();
    // The AI sometimes trips once, so give it one more go before falling back
    if (r.status === 502 || r.status === 503) { await new Promise(go => setTimeout(go, 1000)); r = await send(); }
    const got = await r.json();
    if (!r.ok) throw new Error(got.error);
    await new Promise(go => setTimeout(go, Math.max(0, 1800 - (Date.now() - began))));
    // He doesn't always name the part, so a price question goes by the part the driver named
    if (!got.items.length && PRICED.test(question)) got.items = searchPart(question).filter(id => PRICE.has(id)).slice(0, 1);
    const say = got.say || (got.items.length ? 'Here’s the closest match from the NCT list.' : 'I’m not sure about that one. Tell me what you see, hear or feel.');
    // The usual causes come before he sends anyone to a mechanic: our notes first, a search if we have none
    const first = got.from === 'ai' && got.items[0], bare = first && !looked.has(first) && !CAUSES.has(first) && !INSIDE_BY_ID.has(first);
    if (bare) {
      goTo(facing(placesOf(got.items), question), true); $('says').textContent = `${vary(say, trips)} Hang on, let me see what usually causes that.`;
      const web = await lookUpCauses(first); if (web) looked.set(first, web);
    }
    const searched = looked.has(first) ? 'I looked it up, and the usual causes are below.' : got.items.some(id => CAUSES.get(id)?.causes.length || INSIDE_BY_ID.has(id)) ? 'I went through my notes, and the usual causes are below.' : '';
    const rough = PRICED.test(question) && got.items.some(id => PRICE.has(id)) ? 'There’s a rough price below too.' : '';
    const end = got.from === 'ai' && (got.items.length || !/\b(garage|mechanic|only know)/i.test(say)) ? VERIFY : '';
    reply([vary(say, trips), searched, rough, got.ask, end].filter(Boolean).join(' '), got.items, got.items.length ? undefined : guess);
  } catch (err) {
    // The AI is off, busy or out of reach, so use the word search instead
    const inside = searchInside(question), found = inside.length ? inside : search(question).slice(0, 3).map(i => i.id), near = found.length ? found : searchPart(question);
    reply(near.length ? 'I can’t answer in my own words right now, but this is the closest match. ' + VERIFY : err.message === 'slow_down' ? 'Give me a minute, that’s a lot of questions. The buttons below still work.' : 'I can’t answer that right now. Try one word, like “brakes”, or use the buttons below.', near);
  } finally { clearTimeout(timer); waiting = false; $('send').disabled = false; }
};

// Talking to him, the same way PG1 Transit does it
const Ears = window.SpeechRecognition || window.webkitSpeechRecognition;
let ears = null;
if (Ears) { $('mic').hidden = false; $('micNote').hidden = false; }
$('mic').onclick = () => {
  if (ears) return ears.stop();
  if (waiting) return;
  synth?.cancel();
  if (voices.length) {
    setAloud(true);
    // Phones only let a page speak after a tap, so open that door now while there is one
    const quiet = new SpeechSynthesisUtterance(' '); quiet.volume = 0; synth.speak(quiet);
  }
  const rec = ears = new Ears(); let heard = '', problem = '';
  rec.lang = 'en-IE'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  const on = yes => { $('mic').classList.toggle('on', yes); $('mic').setAttribute('aria-pressed', String(yes)); $('micText').textContent = yes ? 'Listening. Tap to stop' : 'Tap to talk'; };
  rec.onresult = e => { heard = [...e.results].map(r => r[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); $('q').value = heard.slice(0, 300); };
  rec.onerror = e => { problem = e.error; };
  rec.onend = () => {
    ears = null; on(false);
    if (heard) return $('chat').requestSubmit();
    if (problem === 'aborted') return mood('', 1);
    chatting = true; $('found').hidden = true;
    speak(problem === 'not-allowed' || problem === 'service-not-allowed' ? 'I can’t hear you, because the microphone is blocked. Allow it in your browser’s settings, or type your question.' : problem === 'network' ? 'I couldn’t reach the speech service. Check your connection, or type your question.' : 'I didn’t catch that. Tap the button and try again.');
  };
  try { rec.start(); on(true); $('says').textContent = 'I’m listening. What’s wrong with the car?'; mood('reading'); $('found').hidden = true; } catch { ears = null; on(false); }
};
addEventListener('pagehide', () => ears?.abort());

// The car drawing: one numbered marker for each area with a fault
function carMap() {
  const go = p => () => { const t = p.faults.length ? $('fault-' + p.faults[0].id) : $('codes'); t.scrollIntoView({ block: 'start', behavior: 'smooth' }); t.focus({ preventScroll: true }); };
  const places = groupsOf(state.faults, state.codes);
  $('pins').replaceChildren(...places.map((p, n) => { const b = el('button', `pin z${p.g}${p.danger ? ' bad' : ''}`, el('span', '', String(n + 1))); b.setAttribute('aria-label', `${n + 1}: ${p.name}`); b.onclick = go(p); return b; }));
  $('places').replaceChildren(...places.map(p => { const b = el('button', 'link', p.name), names = [...p.faults.map(f => BY_ID.get(f.id).name), ...(p.g === 8 ? state.codes : [])]; b.onclick = go(p); return el('li', '', b, ` ${names.join(', ')}`); }));
}

let turn = 0;
async function draw() {
  const mine = ++turn, any = state.faults.length + state.codes.length > 0;
  $('results').hidden = !any;
  const due = deadlines($('date').value, today());
  helper(due);
  if (!any) return;
  carMap();
  $('cal').hidden = !due || due.daysLeft < 0;
  const list = sortFaults(state.faults);
  $('resTitle').textContent = state.example ? 'Example faults' : state.before ? 'To sort before your NCT' : 'Your faults';
  $('danger').hidden = !list.some(f => f.result === 'dangerous');
  $('nums').replaceChildren(
    number(list.length + state.codes.length, 'to look at'),
    number(list.filter(f => BY_ID.get(f.id).who === 'you').length, 'fix yourself'),
    number(list.filter(f => BY_ID.get(f.id).who !== 'you').length + state.codes.length, 'may need garage'),
    ...(state.before ? [] : [number(due ? Math.max(0, due.daysLeft) : '–', 'days to retest')]));
  $('retest').hidden = state.before;
  $('faults').replaceChildren(...list.map(faultCard));
  const box = $('due'); box.className = 'notice';
  if (!due) box.replaceChildren(el('p', '', 'Add the date to see your retest deadline.'));
  else if (due.daysLeft < 0) { box.className = 'notice warn'; box.replaceChildren(el('p', '', 'The 30 days are up, so you’ll need a full test (€60).')); }
  else {
    box.replaceChildren(
      el('p', '', due.daysToBook >= 0 ? el('span', '', 'Book by ', el('strong', '', nice(due.bookBy))) : el('span', '', el('strong', '', 'The 21 days to book have passed. '), 'If you haven’t booked, ring NCTS today.')),
      el('p', '', 'Have it done by ', el('strong', '', nice(due.doneBy))),
      el('p', 'small soft', 'If your report shows a different date, go by the report.'));
    if (due.daysToBook < 5) box.className = 'notice warn';
  }
  $('out').value = garageMessage({ faults: state.faults, codes: state.codes, car: $('car').value.trim(), due, before: state.before }) || 'Nothing to ask a garage about. You’re fixing it all yourself.';
  $('nearby').href = nearFor('').url; $('nearby').hidden = !state.codes.length && !state.faults.some(f => !f.mine);
  $('wa').hidden = !state.codes.length && !state.faults.some(f => !f.mine); $('wa').href = `https://wa.me/?text=${encodeURIComponent($('out').value)}`;
  const out = $('out'); out.style.height = 'auto'; out.style.height = `${out.scrollHeight + 4}px`;
  const cards = await Promise.all(state.codes.map(codeCard));
  if (mine === turn) $('codes').replaceChildren(...cards);
}
function dropExample() { if (state.example) { state.before = false; state.faults = []; state.codes = []; state.example = false; $('date').value = ''; $('car').value = ''; } }
function add(faults, codes) {
  for (const f of faults) if (!state.faults.some(x => x.id === f.id)) state.faults.push(f);
  for (const c of codes) if (!state.codes.includes(c)) state.codes.push(c);
  draw();
}
const showResults = () => { $('helper').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('resTitle').focus({ preventScroll: true }); };

// Typing a fault
$('find').oninput = () => {
  const q = $('find').value, codes = readCodes(q.replace(/\s/g, '')), hits = codes.length ? [] : search(q);
  const row = (id, name, go) => { const b = el('button', '', el('span', '', id), name); b.onclick = () => { dropExample(); go(); $('find').value = ''; $('hits').replaceChildren(); say(''); showResults(); }; return b; };
  $('hits').replaceChildren(...codes.map(c => row(c, 'Look up this fault code', () => add([], [c]))), ...hits.map(i => row(i.id, i.name, () => add([{ id: i.id, result: '' }], []))));
  if (q.trim().length > 2 && !codes.length && !hits.length) $('hits').append(el('p', 'small soft', 'Nothing matches. Try one word from your report, like “lamp” or “joint”.'));
};

// Reading a photo, all on this device
async function prepare(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(2, Math.max(1, 1600 / Math.max(1, Math.min(img.width, img.height)))), s = Math.min(k, 3000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height); img.close();
  // Even out shadows and drop highlighter: compare each spot with the paper around it, using the green channel
  const w = Math.max(1, Math.round(c.width / 40)), h = Math.max(1, Math.round(c.height / 40)), m = document.createElement('canvas'); m.width = w; m.height = h;
  const mg = m.getContext('2d', { willReadFrequently: true }); mg.imageSmoothingQuality = 'high'; mg.drawImage(c, 0, 0, w, h);
  const small = mg.getImageData(0, 0, w, h).data, paper = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let top = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) top = Math.max(top, small[4 * (Math.min(h - 1, Math.max(0, y + j)) * w + Math.min(w - 1, Math.max(0, x + i))) + 1]);
    paper[y * w + x] = Math.max(60, top);
  }
  const all = g.getImageData(0, 0, c.width, c.height), d = all.data;
  for (let y = 0, p = 0; y < c.height; y++) {
    const fy = Math.min(h - 1.001, Math.max(0, y / 40 - .5)), y0 = fy | 0, ty = fy - y0, y1 = Math.min(h - 1, y0 + 1);
    for (let x = 0; x < c.width; x++, p += 4) {
      const fx = Math.min(w - 1.001, Math.max(0, x / 40 - .5)), x0 = fx | 0, tx = fx - x0, x1 = Math.min(w - 1, x0 + 1);
      const bg = (paper[y0 * w + x0] * (1 - tx) + paper[y0 * w + x1] * tx) * (1 - ty) + (paper[y1 * w + x0] * (1 - tx) + paper[y1 * w + x1] * tx) * ty;
      const v = Math.max(0, Math.min(255, (d[p + 1] / bg - .35) * 425)); d[p] = d[p + 1] = d[p + 2] = v;
    }
  }
  g.putImageData(all, 0, 0);
  return c;
}
let reading = false;
async function readPhoto(file) {
  if (!file || reading) return;
  reading = true; say(''); $('busy').hidden = false; $('bar').value = 0; $('busyText').textContent = 'Getting the reader ready…';
  $('says').textContent = 'Give me a minute while I read that.'; mood('reading');
  let worker, canvas;
  try {
    canvas = await prepare(file).catch(() => { throw new Error('photo'); });
    const base = new URL('vendor/ocr/', location.href).href.replace(/\/$/, '');
    let failed; const broke = new Promise((_, no) => { failed = no; }); broke.catch(() => {});
    worker = await Promise.race([broke, Tesseract.createWorker('eng', 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, workerBlobURL: false, errorHandler: failed,
      logger: m => { if (m.status === 'recognizing text') { $('busyText').textContent = 'Reading your report…'; $('bar').value = m.progress; } } })]);
    await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    const { data } = await worker.recognize(canvas), got = readSheet(data.text);
    if (got.faults.length + got.codes.length) { dropExample(); state.before = false; add(got.faults, got.codes); showResults(); }
    else say('Couldn’t find any faults in that photo. Lay the page flat in good light and fill the picture with the Visual Defects part, or add the faults yourself below.');
  } catch (e) {
    say(e && e.message === 'photo' ? 'Couldn’t open that file. Use a photo or screenshot (JPG or PNG).' : 'Couldn’t read the photo on this device. Check your connection and try again, or add the faults yourself below.');
  } finally {
    if (worker) worker.terminate();
    if ($('says').textContent.startsWith('Give me a minute')) helper(deadlines($('date').value, today()));
    if (canvas) canvas.width = canvas.height = 0;
    $('busy').hidden = true; reading = false;
  }
}
$('photo').onchange = () => { const file = $('photo').files[0]; $('photo').value = ''; readPhoto(file); };
// On a laptop: drop a photo anywhere, or paste one
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('drop'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
addEventListener('drop', e => { document.body.classList.remove('drop'); if (e.dataTransfer.files.length) { e.preventDefault(); scrollTo(0, 0); readPhoto(e.dataTransfer.files[0]); } });
addEventListener('paste', e => { const file = [...e.clipboardData.files][0]; if (file) { e.preventDefault(); scrollTo(0, 0); readPhoto(file); } });

$('example').onclick = () => {
  state.example = true; state.before = false; state.codes = ['P0420'];
  state.faults = [{ id: '5.2.3', result: 'major' }, { id: '4.7.1', result: 'minor' }, { id: '4.1.2', result: 'major' }];
  const d = new Date(); d.setDate(d.getDate() - 4);
  $('date').value = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  $('car').value = '2014 Ford Focus 1.6 diesel'; say(''); draw(); showResults();
};
$('cal').onclick = () => {
  const due = deadlines($('date').value, today()); if (!due) return;
  const a = el('a'), url = URL.createObjectURL(new Blob([calendar(due)], { type: 'text/calendar' }));
  a.href = url; a.download = 'nct-retest.ics'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
};
$('date').onchange = draw; $('car').oninput = draw;
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('out').value); $('copied').textContent = 'Copied. Paste it into a text, WhatsApp or email.'; }
  catch { $('out').focus(); $('out').select(); $('copied').textContent = 'Couldn’t copy it for you. The message is selected, so copy it from there.'; }
};
if (!navigator.share) { $('share').hidden = true; $('copy').parentElement.className = 'stack'; }
$('out').addEventListener('input', () => { $('wa').href = `https://wa.me/?text=${encodeURIComponent($('out').value)}`; });
$('share').onclick = () => navigator.share({ text: $('out').value }).catch(() => {});
$('clear').onclick = () => { past.length = 0; chatting = false; $('found').hidden = true; synth?.cancel(); state.faults = []; state.codes = []; state.example = state.before = false; ticked.clear(); keepTicks(); $('date').value = ''; $('car').value = ''; $('copied').textContent = ''; draw(); scrollTo(0, 0); $('find').focus({ preventScroll: true }); };
helper(null); mood('hello', 2600);
