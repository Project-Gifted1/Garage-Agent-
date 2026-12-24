// Where the mechanic goes for each kind of question: the front of the car, inside it, at a wheel or underneath.
// It's a drawing to show the area. It isn't the driver's own car.
const FRONT = ['front', ['plate', '', '', 'glass', 'lights', '', 'body', '', 'engine']];
const RULES = [ // first match wins: [item numbers, view, spot]
  [/^1\.1\.(1|2)$|^6\.2\.7$/, 'inside', 'pedals'], [/^1\.1\.6$|^1\.4/, 'inside', 'lever'],
  [/^(1\.1\.4|4\.9\.\d|7\.8|7\.12|7\.13|4\.1\.3|4\.2\.2|4\.5\.3)$|^1\.7$/, 'inside', 'clocks'], [/^(2\.2\.\d|7\.1\.[56]|7\.7|4\.4\.2)$/, 'inside', 'wheel'],
  [/^3\.6$/, 'inside', 'vents'], [/^(6\.2\.[56]|7\.1\.[1-4])$/, 'inside', 'seat'], [/^7\.3$/, 'front', 'body'],
  [/^1\.1\.(10|7|9)$|^1\.8$|^2\.1\.5$|^2\.6$|^4\.13$|^6\.1\.8$/, 'front', 'engine'], [/^3\.1$/, 'front', 'glass'], [/^4\.7/, 'front', 'plate'],
  [/^1\.1\.(11|15|17)$/, 'under', 'floor'], [/^2|^5\.1\.1$|^5\.3\.[345]$/, 'under', 'arms'], [/^6\.1\.7$/, 'under', 'arms'], [/^6\.1\.2$|^8\.1/, 'under', 'exhaust'], [/^6\.1\.[13]$|^6\.2\.[24]$|^0\.5$/, 'under', 'floor'], [/^8\.4/, 'under', 'sump'],
  [/^5\.3/, 'wheel', 'spring'], [/^5/, 'wheel', 'tyre'], [/^1/, 'wheel', 'brake']
];
const TOPICS = { aircon: 'vents', heater: 'vents', fan: 'dials', screen: 'screen', windows: 'window', locks: 'window', fob: 'window', flat: 0, charge: 'clocks', nostart: 0, sockets: 'dials', cabin: 'roof', seats: 'seat', camera: 'screen', dash: 'clocks', fuses: 'clocks' };
export function placeOf(id) {
  if (id in TOPICS) return TOPICS[id] ? ['inside', TOPICS[id]] : ['front', 'engine'];
  const r = RULES.find(([re]) => re.test(id));
  return r ? [r[1], r[2]] : ['front', FRONT[1][+id[0]] || 'body'];
}
// One view at a time: the best match decides where he goes, and anything else in that view lights up too
export function placesOf(ids) {
  if (!ids.length) return null;
  const all = ids.map(placeOf), view = all[0][0];
  return { view, spots: [...new Set(all.filter(p => p[0] === view).map(p => p[1]))] };
}
const WORDS = [
  [/(oil|warning|battery|engine|abs|dash\w*) (pressure )?(light|lamp|symbol)/, 'inside', 'clocks'],
  [/air ?bag|horn|steering wheel/, 'inside', 'wheel'], [/pedal|clutch|accelerator|throttle/, 'inside', 'pedals'], [/hand ?brake|parking brake|gear ?(stick|lever)/, 'inside', 'lever'], [/seat ?belt/, 'inside', 'seat'], [/fog(gy|s|ged)|demist|mist(s|ed|ing)? up/, 'inside', 'vents'],
  [/exhaust|blowing|rattl/, 'under', 'exhaust'], [/(oil|coolant|water|fluid|petrol|diesel|fuel).{0,20}(leak|drip|puddle|under|ground|drive ?way)|(leak|drip|puddle)/, 'under', 'sump'], [/track rod|ball joint|wishbone|steer|drive ?shaft|cv joint/, 'under', 'arms'], [/under(neath)?\b|chassis|subframe|rust|floor/, 'under', 'floor'],
  [/tyre|puncture|wheel|sidewall|tread/, 'wheel', 'tyre'], [/spring|shock|suspension|clunk|bump|bounc/, 'wheel', 'spring'], [/brak(?!e light)|disc|pads?\b|caliper|grind/, 'wheel', 'brake'],
  [/head ?light|indicator|brake light|bulb|fog light/, 'front', 'lights'], [/windscreen|wiper|washer|mirror|crack|chip/, 'front', 'glass'], [/number plate|\breg\b/, 'front', 'plate'], [/door|bonnet|bumper|boot/, 'front', 'body'],
  [/engine|petrol|diesel|fuel|rev|steam|smok|smell|overheat|coolant|radiator|battery|stall|cut|emission/, 'front', 'engine']
];
export function placeOfWords(q, inside = []) {
  const t = q.toLowerCase().replace(/[’`]/g, "'"), w = WORDS.find(([r]) => r.test(t));
  if (w && (w[1] === 'inside' || !inside.length)) return { view: w[1], spots: [w[2]] };
  return placesOf(inside) || { view: 'front', spots: [] };
}
// What he says while he goes for a look
const LINES = {
  front: ['Bonnet’s up. Let me see what that could be.', 'Right so, let’s have a look at her.', 'Give me a second there, mate.'],
  inside: ['I’ll hop in and have a look.', 'Sitting in now. Let me see what that could be.', 'Right, let’s see what’s going on in here.'],
  wheel: ['Let me have a look at that wheel for you.', 'Right so, down to the wheel.', 'I’ll check that corner now, mate.'],
  under: ['Up on the lift with her, so.', 'I’ll get in underneath and have a look.', 'Give me a second, I’ll grab the torch.']
};
export const lineFor = (view, n) => LINES[view][n % 3];
// The AI likes to open every answer the same way, so swap the opener for a different one each time
const OPEN = ['', 'Right so. ', '', 'Okay. ', 'Ah yeah. ', ''];
export const vary = (say, n) => { const rest = say.replace(/^(ah|oh)?,? ?(yeah|right so|right|okay|sure)?[,.] /i, ''); return rest === say ? say : OPEN[n % OPEN.length] + rest[0].toUpperCase() + rest.slice(1); };
