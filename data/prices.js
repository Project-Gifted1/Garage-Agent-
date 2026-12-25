// Rough Irish prices for common jobs, fitted, for an ordinary family car. A guide, not a quote.
// Read 25 December 2026 from prices Irish garages and guides publish. Some say VAT is included and some don't say,
// so a mechanic must agree these ranges before they go live. The AI never makes up a price: it only comes from here.
export const CHECKED = 'December 2026';
const PRICES = [ // [items, low, high, what it's for, anything to know]
  [['1.1.13'], 100, 250, 'for the front pads, fitted', 'Main dealers usually charge more.'],
  [['1.1.14'], 220, 380, 'for front discs and pads, fitted', 'A main dealer can be €400 to €550.'],
  [['2.1.3'], 80, 200, 'for one track rod end, fitted', 'You’ll normally need wheel alignment after it.'],
  [['2.4'], 45, 85, 'for wheel alignment', 'Four wheels cost more than two.'],
  [['3.4'], 15, 40, 'for wiper blades', ''],
  [['4.1.2'], 20, 80, 'to adjust the headlights', ''],
  [['4.1.1', '4.2.1', '4.3.1', '4.4.1', '4.5.1', '4.6.1', '4.7.1'], 5, 40, 'for one ordinary bulb', 'A sealed LED light costs a lot more.'],
  [['5.2.3'], 85, 150, 'for one tyre, fitted, in a common family size (205/55 R16)', 'Budget tyres are at the lower end and premium ones at the top. Bigger wheels cost more.'],
  [['5.3.2'], 150, 400, 'for one shock absorber, fitted', 'They’re normally replaced in pairs.'],
  [['5.3.3'], 180, 320, 'a side for bushes or links', ''],
  [['6.1.2', '8.1.1'], 95, 220, 'for an exhaust repair, such as a silencer', 'A full system or a catalytic converter costs much more.'],
  [['8.2.2'], 150, 250, 'to clean a blocked soot filter (DPF)', 'Find the cause first, or it can block again.']
];
export const PRICE = new Map(PRICES.flatMap(([ids, low, high, what, note]) => ids.map(id => [id, { low, high, what, note }])));
export const priceText = id => { const p = PRICE.get(id); return p ? `Roughly €${p.low} to €${p.high} ${p.what}. ${p.note}`.trim() : ''; };
