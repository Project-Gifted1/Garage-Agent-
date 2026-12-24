// Reads the text of an NCT Vehicle Inspection Report.
// Real reports print words, not item numbers: Item | Description | Reason | Location | MAJOR.
// Item names come from the NCT manuals and the report layout used in 2025.
const RULES = [ // first match wins, so the specific ones come first
  [/regist\w* plate lamp|number plate (lamp|light)/, '4.7.1'], [/regist\w* plate/, '0.1'], [/chassis number|\bvin\b/, '0.2'], [/modification/, '0.5'],
  [/side lamp|position lamp|daytime|rear lamp|tail lamp/, '4.2.1'], [/stop lamp|brake (lamp|light)/, '4.3.1'], [/fog/, '4.5.1'], [/revers\w* lamp/, '4.6.1'], [/aux\w*\.? (lamp|light)/, '4.12'],
  [/head ?(lamp|light).*(aim|align)|dip beam|full beam/, '4.1.2'], [/head ?(lamp|light)/, '4.1.1'], [/direction indicator|\bindicators?\b(?! lamp)|hazard/, '4.4.1'], [/tell.?tale/, '4.9.1'], [/reflector/, '4.8.1'],
  [/brake (line|pipe).*(perish|crack|bulg|flexible)|flexible.*hose|brake hose/, '1.1.12'], [/brake (line|pipe)/, '1.1.11'], [/master cyl|servo/, '1.1.10'], [/brake wheel unit|cal+iper|wheel cylinder/, '1.1.16'],
  [/brake fluid/, '1.8'], [/brake pedal/, '1.1.2'], [/hand lever|hand ?brake lever|parking brake (lever|control)/, '1.1.6'], [/brake.*(lining|\bpads?\b)|(lining|\bpads?\b).*brake/, '1.1.13'], [/brake.*(\bdiscs?\b|\bdrums?\b)/, '1.1.14'], [/brake.*(cable|\brod\b|linkage)/, '1.1.15'], [/mechanical brake/, '1.1.21'],
  [/power steering/, '2.1.5'], [/steering wheel.*play/, '2.3'], [/steering wheel/, '2.2.1'], [/steering column/, '2.2.2'], [/steering.*(rack|rank|pinion|\bbox\b)/, '2.1.1'], [/steering|track rod/, '2.1.3'],
  [/anti.?roll|stabili[sz]er|drop link|(front|rear|coil|leaf|road) spring|\bsprings?\b/, '5.3.1'], [/shock abs|damper/, '5.3.2'], [/ball ?joint/, '5.3.4'], [/air suspension/, '5.3.5'], [/suspension|wishbone|control arm|swing\w* arm/, '5.3.3'],
  [/wheel bearing/, '5.1.3'], [/spare wheel/, '6.1.5'], [/ty(re|ro|r)s?\b/, '5.2.3'], [/wheel nut|\bhub\b/, '5.2.1'], [/^\W*wheels?\b/, '5.2.2'], [/stub axle/, '5.1.2'], [/\baxles?\b/, '5.1.1'],
  [/transmission|cv (boot|joint)|drive ?shaft/, '6.1.7'], [/chassis|under ?body|\bsills?\b/, '6.1.1'], [/exhaust.*nois/, '8.1.1'], [/smoke|opacity/, '8.2.2'], [/emission|lambda|catalytic/, '8.2.1'], [/exhaust/, '6.1.2'],
  [/fuel (system|tank|pipe|line|cap)/, '6.1.3'], [/bumper/, '6.1.4'], [/tow(ing|bar)/, '6.1.6'], [/engine mount/, '6.1.8'], [/driver.?s? seat/, '6.2.5'], [/(safety|seat).?belt/, '7.1.2'], [/\bseats?\b/, '6.2.6'], [/\bfloor\b/, '6.2.4'], [/body ?work|\bbody\b/, '6.2.1'], [/\bdoors?\b/, '6.2.3'], [/\blocks?\b|anti.?theft/, '7.3'],
  [/wiper/, '3.4'], [/washer/, '3.5'], [/mirror/, '3.3'], [/windscreen|\bglass\b/, '3.2'], [/airbag/, '7.1.5'], [/\bsrs\b/, '7.1.6'], [/\babs\b|anti.?lock/, '1.6'], [/stability control|\besc\b/, '7.12'], [/e.?call/, '7.13'], [/horn/, '7.7'], [/speedo/, '7.8'], [/wiring|electrical/, '4.11'], [/battery/, '4.13'], [/(oil|fluid|coolant) leak/, '8.4.1'],
];
const RESULTS = ['dangerous', 'major', 'minor'];
const resultOf = raw => /DANG[EO]R[O0]?US/i.test(raw) ? 'dangerous' : /\bMAJ[O0]R\b/i.test(raw) ? 'major' : /\bADV[I1L]S[O0]RY\b|\bMIN[O0]R\b/i.test(raw) ? 'minor' : /\bFAIL(ED)?\b/.test(raw) ? 'major' : '';

export function placeOf(raw) {
  const t = raw.toLowerCase().replace(/[^a-z]/g, ' ').replace(/(near|off)\s*side/g, '$1side ');
  const side = t.match(/\b(near|off)side\b/), end = t.match(/side\s+(front|rear)\b/) || t.match(/\b(front|rear)\b(?!\s*(suspension|springs?|lamps?|regist))/);
  const both = /nearside/.test(t) && /offside/.test(t);
  return [both ? 'both sides' : side ? `${side[1]}side` : '', end ? end[1] : ''].filter(Boolean).join(' ');
}
const byWords = line => (RULES.find(([r]) => r.test(line)) || [])[1] || null;

// Failed readings from the test lane. The white-on-dark headings often can't be read from a photo,
// so the units and limits on the line itself say which test it is.
function reading(line) {
  if (/smoke|opacity|m-1\b/.test(line)) return '8.2.2';
  if (/\bvol|\bppm|lambda|\b(co|hc|c0)\b.*\d/.test(line)) return '8.2.1';
  if (/m ?\/ ?km|side.?slip/.test(line)) return '2.4';
  if (/fog (light|lamp)/.test(line)) return '4.5.1';
  if (/aux\w*\.? (light|lamp)/.test(line)) return '4.12';
  if (/(dip|full|main).{0,3}beam/.test(line)) return '4.1.2';
  if (/parking|\b16 ?%/.test(line)) return /imbal|above/.test(line) ? '1.4.1' : '1.4.2';
  if (/\bk ?n\b|service brake|ovality/.test(line)) return /less than|performance/.test(line) ? '1.2.2' : '1.2.1';
  if (/performance.*less than/.test(line)) return '1.2.2';
  if (/\d ?mm\b|suspension/.test(line)) return '5.3.2';
  return null;
}

// Only item, result and place come out. Names, reg, VIN and booking numbers are never kept.
export function readWords(text) {
  const out = [], lines = text.split(/\r?\n/);
  let part = '';
  for (const raw of lines) {
    const line = raw.toLowerCase().replace(/[|_~]/g, ' ').replace(/\s+/g, ' ').trim();
    if (line.length < 4) continue;
    if (/visual def/.test(line)) { part = 'visual'; continue; }
    if (/obd fault/.test(line)) { part = 'obd'; continue; }
    if (/booking ?id|page number|centre name|inspector id|printed/.test(line)) { part = 'end'; continue; }
    if (/item.*(descri|reason|locat)/.test(line)) continue;
    const result = resultOf(raw);
    if (part === 'visual' || (!part && result && byWords(line) && /[a-z]{4,}.*[a-z]{4,}/.test(line) && !/above|less than|outside|between|ppm|vol|\bk ?n\b|\bbeam\b|\d ?mm\b/.test(line))) {
      const id = byWords(line); if (id) out.push({ id, result, note: placeOf(raw) });
    } else if (part !== 'obd' && part !== 'end') {
      if (result) { const id = reading(line); if (id) out.push({ id, result, note: /front/.test(line) ? 'front' : /rear/.test(line) ? 'rear' : '' }); }
    }
  }
  return out;
}
export const worse = (a, b) => !a ? b : !b ? a : RESULTS.indexOf(a) <= RESULTS.indexOf(b) ? a : b;
