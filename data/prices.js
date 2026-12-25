// Rough prices for common jobs, for an ordinary family car. A guide, not a quote.
// Every figure is from one Dublin garage’s own published price list (SOURCE), read on 25 December 2026. None are our own.
// A job that isn’t on that page gets no price here. The AI never makes one up: it only comes from this list.
export const CHECKED = 'December 2026';
export const SOURCE = 'https://vtmotors.net/blog/nct-cost-2026';
const PRICES = [ // [items, low, high, what it's for, anything to know]
  [['1.1.13'], 110, 180, 'for the front pads, fitted', 'Main dealers usually charge more.'],
  [['1.1.14'], 220, 380, 'for front discs and pads, fitted', 'Main dealers usually charge more.'],
  [['2.4'], 45, 85, 'for wheel alignment', 'Four wheels cost more than two.'],
  [['3.4'], 15, 25, 'for a pair of wiper blades', ''],
  [['4.1.2'], 35, 35, 'to adjust the headlights', ''],
  [['4.1.1', '4.2.1', '4.3.1', '4.4.1', '4.5.1', '4.6.1', '4.7.1'], 5, 20, 'for one ordinary bulb', 'A sealed LED light costs a lot more.'],
  [['5.2.3'], 65, 140, 'for one tyre, fitted', 'It depends on the size and brand.'],
  [['5.3.3'], 180, 320, 'a side for bushes or links', ''],
  [['6.1.2', '8.1.1'], 95, 220, 'for an exhaust repair, such as a silencer', 'A full system or a catalytic converter costs much more.'],
  [['8.2.2'], 150, 250, 'to clean a blocked soot filter (DPF)', 'Find the cause first, or it can block again.']
];
export const PRICE = new Map(PRICES.flatMap(([ids, low, high, what, note]) => ids.map(id => [id, { low, high, what, note }])));
export const priceText = id => { const p = PRICE.get(id); return p ? `Roughly €${p.low}${p.high > p.low ? ` to €${p.high}` : ''} ${p.what}. ${p.note}`.trim() : ''; };
export const priceFrom = `Based on prices published by a local Dublin garage, checked ${CHECKED}. These aren’t our own figures. `;
const NAMES = ['Front brake pads, fitted', 'Front discs and pads, fitted', 'Wheel alignment', 'Pair of wiper blades', 'Headlight adjustment', 'One ordinary bulb', 'One tyre, fitted', 'Suspension bushes or links, one side', 'Exhaust repair', 'Soot filter (DPF) clean'];
export const PRICE_LIST = PRICES.map(([, low, high], n) => ({ name: NAMES[n], price: high > low ? `€${low} to €${high}` : `About €${low}` }));
