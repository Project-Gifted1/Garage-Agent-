// The thinking part of Garage Agent. No page code here, so it can be tested on its own.
import { ITEMS } from './data/items.js';
import { readWords, worse } from './sheet.js';
export { ITEMS };
export const BY_ID = new Map(ITEMS.map(i => [i.id, i]));
export const GROUPS = { 0: 'Plates and identity', 1: 'Brakes', 2: 'Steering', 3: 'Glass and mirrors', 4: 'Lights and electrics', 5: 'Wheels, tyres and suspension', 6: 'Body and underneath', 7: 'Seat belts and safety', 8: 'Exhaust and leaks' };
export const RESULTS = ['dangerous', 'major', 'minor'];
export const LABEL = { dangerous: 'dangerous', major: 'major', minor: 'advisory' };

const DULL = new Set(['and', 'the', 'condition', 'operation', 'compliance', 'general', 'system', 'systems', 'complete']);
const score = (item, line) => new Set(item.words.split(/[\s-]+/).filter(w => w.length > 2 && !DULL.has(w) && line.includes(w))).size;

// Reads one line of the sheet. Numbers like "3.4" also appear among the test readings,
// so a short number only counts when the words beside it fit that item.
function itemOnLine(raw) {
  const line = raw.toLowerCase().replace(/(\d)\s*[.,]\s*(?=\d)/g, '$1.');
  const m = line.match(/^[^a-z0-9]*(\d[\d.]*\d)(?![\d/])/);
  if (!m) return null;
  const id = m[1], exact = BY_ID.get(id);
  if (exact && (score(exact, line) > 0 || (id.split('.').length === 3 && /[a-z]{4}/.test(line)))) return exact;
  const digits = id.replace(/\./g, '');
  const close = ITEMS.filter(i => i.id.replace(/\./g, '') === digits).map(i => [score(i, line), i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]);
  return close.length ? close[0][1] : null;
}

export function readCodes(text) {
  const out = new Set();
  for (const m of text.toUpperCase().matchAll(/\b([PCBU])([0-3O])([0-9A-FO]{3})\b/g)) {
    const code = m[1] + (m[2] + m[3]).replace(/O/g, '0');
    if (/\d/.test(m[2] + m[3])) out.add(code);
  }
  return [...out];
}

// Returns only item numbers, results and fault codes. Names, reg and VIN are never kept.
export function readSheet(text) {
  const found = new Map();
  const keep = (id, result, note = '') => {
    const had = found.get(id) || { id, result: '', places: [] };
    had.result = worse(had.result, result);
    if (note && !had.places.includes(note)) had.places.push(note);
    found.set(id, had);
  };
  for (const f of readWords(text)) keep(f.id, f.result, f.note);
  for (const line of text.split(/\r?\n/)) {
    const item = itemOnLine(line);
    if (item && !found.has(item.id)) keep(item.id, RESULTS.find(x => line.toLowerCase().includes(x)) || '');
  }
  return { faults: [...found.values()].map(({ id, result, places }) => ({ id, result, ...(places.length ? { note: places.join(', ') } : {}) })), codes: readCodes(text) };
}

// Everyday faults come first when several match.
const COMMON = new Set(['1.1.13', '1.1.14', '1.2.1', '1.4.2', '3.4', '4.1.1', '4.1.2', '4.3.1', '4.4.1', '4.7.1', '5.2.3', '5.3.1', '5.3.4', '6.1.2', '8.2.1', '8.2.2']);
export function search(q) {
  const t = q.toLowerCase().trim();
  if (!t) return [];
  if (/^[\d.]+$/.test(t)) return ITEMS.filter(i => i.id.startsWith(t)).slice(0, 8);
  const terms = t.split(/\s+/).map(w => w.length > 3 ? w.replace(/s$/, '') : w);
  return ITEMS.map(i => {
    const name = i.name.toLowerCase(), all = `${name} ${i.words} ${i.means}`.toLowerCase();
    return [terms.every(w => all.includes(w)) ? terms.filter(w => name.includes(w)).length + 1 + (COMMON.has(i.id) ? .5 : 0) : 0, i];
  }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]).slice(0, 8);
}

// When the AI is off and a whole sentence matches nothing, go by the part it names. First match wins.
const PARTS = [
  [/hand ?brake|parking brake/, ['1.4.2', '1.1.15', '1.4.1']], [/anti-?lock|\babs\b/, ['1.6']], [/brake light/, ['4.3.1']], [/brake fluid/, ['1.8', '1.1.11', '1.1.12']], [/\bbrak(e|es|ing)\b/, ['1.1.13', '1.1.16', '1.2.1']],
  [/air ?bag/, ['7.1.6', '7.1.5']], [/seat ?-?belt/, ['7.1.2', '7.1.4', '7.1.1']], [/steering lock/, ['7.3', '2.2.2']], [/wheel nut|locking nut|locking wheel/, ['5.2.1']], [/\bty(re|er)s?\b|\btread\b/, ['5.2.3']],
  [/steering|track rod/, ['2.1.3', '2.1.5', '2.3']], [/exhaust|silencer/, ['6.1.2', '8.1.1']], [/head ?(light|lamp)|dipped beam/, ['4.1.1', '4.1.2']], [/\bleak/, ['8.4.1']], [/shock absorber|\bshocks\b/, ['5.3.2']], [/wheel bearing/, ['5.1.3']], [/ball joint/, ['5.3.4']]
];
export const searchPart = q => { const t = q.toLowerCase().replace(/[’`]/g, "'"); return (PARTS.find(([re]) => re.test(t)) || [0, []])[1]; };

// Dates are handled as plain calendar days so clock changes can't move them.
const day = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export function deadlines(testIso, todayIso) {
  if (!/^\d{4}-\d\d-\d\d$/.test(testIso || '')) return null;
  const t = day(testIso), now = day(todayIso);
  if (Number.isNaN(t) || t > now) return null;
  const bookBy = t + 21 * 864e5, doneBy = t + 30 * 864e5;
  return { bookBy, doneBy, daysToBook: (bookBy - now) / 864e5, daysLeft: (doneBy - now) / 864e5 };
}
export const nice = ms => new Date(ms).toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const rank = f => (f.result ? RESULTS.indexOf(f.result) : 1) * 10 + ({ garage: 0, either: 1, you: 2 })[BY_ID.get(f.id).who];
export const sortFaults = fs => [...fs].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id, 'en', { numeric: true }));

export function garageMessage({ faults, codes = [], car = '', due = null, before = false }) {
  faults = faults.filter(f => !f.mine);
  const lines = sortFaults(faults).map(f => {
    const i = BY_ID.get(f.id);
    return `- ${i.name}${f.note ? `, ${f.note}` : ''}${f.result ? ` (${LABEL[f.result]})` : ''}`;
  });
  if (!lines.length && !codes.length) return '';
  const danger = faults.some(f => f.result === 'dangerous');
  return [
    `Hi, my car${car ? ` (${car})` : ''} ${before ? 'has its NCT coming up. Could you give me a price to sort these first' : 'failed its NCT. Could you give me a price to fix these'}?`, '',
    ...lines, ...(codes.length ? [`- Fault code${codes.length > 1 ? 's' : ''}: ${codes.join(', ')}`] : []), '',
    ...(danger ? ['It was marked dangerous, so I can’t drive it to you. Can you collect it, or come to it?', ''] : []),
    'Could you tell me:',
    '1. The total with VAT, with parts and labour shown separately',
    '2. Which jobs it needs to pass, and which could wait',
    due && due.daysLeft >= 0 ? `3. Whether you can finish in time for a retest by ${nice(due.doneBy)}` : '3. When you could do it', '',
    'Please check with me before doing any extra work. Thanks.'
  ].join('\n');
}
