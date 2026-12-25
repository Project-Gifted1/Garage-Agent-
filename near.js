// Which kind of place fixes each kind of fault. The link opens Google Maps, which finds places near the driver.
// We never ask for a location, and nothing about the driver or the car is in the link.
const KINDS = [ // first match wins: [items, what to call them, map search]
  [/^5\.2/, 'tyre shops', 'tyre shop'], [/^2\.4$/, 'wheel alignment places', 'wheel alignment'], [/^3\.[23]$/, 'windscreen repair places', 'windscreen repair'],
  [/^(6\.1\.[14]|6\.2\.[1-4])$/, 'car body repair shops', 'car body repair'], [/^(6\.1\.2|8\.1\.1)$/, 'exhaust fitters', 'car exhaust repair'], [/^0\.1$/, 'number plate makers', 'car number plates'],
  [/^aircon$/, 'air conditioning specialists', 'car air conditioning repair'], [/^fob$/, 'auto locksmiths', 'auto locksmith'], [/^screen$/, 'car audio specialists', 'car audio installer'], [/^(flat|4\.13)$/, 'car battery shops', 'car battery shop'], [/^(nostart|charge)$/, 'breakdown services', 'car breakdown service'],
  [/^(windows|locks|sockets|cabin|seats|camera|dash|fuses)$|^4\.1[01]$/, 'auto electricians', 'auto electrician']
];
const maps = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + ' near me')}`;
export function nearFor(id) { const k = KINDS.find(([r]) => r.test(id)); return k ? { name: k[1], url: maps(k[2]) } : { name: 'garages', url: maps('car repair garage') }; }
export const TOW = { name: 'breakdown services', url: maps('car breakdown service') };
// Only for "don't drive it" answers. Never beside fire, fumes or someone who needs a person to talk to.
export const needsTow = text => /collect it or come to you|breakdown service/.test(text) && !/\b(112|999|116 123)\b/.test(text);
