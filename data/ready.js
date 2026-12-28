// "Before your NCT": one walk round the car, with things to tick off.
// What NCTS asks for comes from its own FAQ, read 28 December 2026. The rest are quick looks at things on the test's item list.
// tick: [id, what to check, the item to add if it isn't right]
export const READY_SOURCE = 'https://www.ncts.ie/about-the-test/faq/';
export const READY = [
  { id: 'papers', name: 'What to bring', view: 'front', spots: [], say: 'Let’s get her ready. Papers first. Put these in the car the night before.', ticks: [
    ['cert', 'The car’s registration certificate or licensing certificate'],
    ['id', 'Driving licence of whoever brings the car. Without it you won’t get the cert on the day'],
    ['fee', 'A way to pay, if you haven’t paid already'] ] },
  { id: 'engine', name: 'Under the bonnet', view: 'front', spots: ['engine'], say: 'Pop the bonnet while the engine is cold. Never open a hot coolant cap, because it can burn you.', ticks: [
    ['oil', 'Oil is between the two marks on the dipstick'],
    ['water', 'Coolant is between the marks on the bottle. If it keeps dropping, ask a garage'],
    ['belt', 'Timing belt isn’t overdue, if the car has one. You may be asked to sign a disclaimer'] ] },
  { id: 'lights', name: 'Lights at the front', view: 'front', spots: ['lights'], say: 'Lights next. Get someone to stand in front, or watch the reflection in a window.', ticks: [
    ['dip', 'Dipped and full beam work on both sides', '4.1.1'],
    ['side', 'Side lights work', '4.2.1'],
    ['turn', 'Every indicator flashes, front and back', '4.4.1'],
    ['aim', 'A garage has checked where the headlights point. NCTS recommends it, because it’s a common fail', '4.1.2'] ] },
  { id: 'glass', name: 'Windscreen and mirrors', view: 'front', spots: ['glass', 'mirrors'], say: 'Now the glass. Look at it from the driver’s seat.', ticks: [
    ['crack', 'No cracks or chips where you look out', '3.2'],
    ['wipe', 'Wipers clear the glass and aren’t torn', '3.4'],
    ['wash', 'Washers spray, and the bottle is full', '3.5'],
    ['mirror', 'Mirrors are there, and none are cracked or loose', '3.3'] ] },
  { id: 'tyres', name: 'Tyres and wheels', view: 'wheel', spots: ['tyre'], say: 'Tyres fail a lot of cars. Look at the whole tyre, inside edge too. Do all four.', ticks: [
    ['tread', 'At least 1.6 mm of tread, right across', '5.2.3'],
    ['cuts', 'No cuts, bulges or cracks', '5.2.3'],
    ['air', 'Pressures match the sticker on the door or the handbook'],
    ['caps', 'Hubcaps off, but only if they hide the wheel nuts'] ] },
  { id: 'back', name: 'Round the back', view: 'back', spots: ['stop', 'backplate'], say: 'Round the back. Have someone press the brake while you look.', ticks: [
    ['stop', 'All the brake lights come on', '4.3.1'],
    ['rev', 'Reversing light and rear fog light work', '4.6.1'],
    ['plate', 'Both number plates are clean, readable and the standard Irish type', '0.1'],
    ['platelight', 'The light over the plate works', '4.7.1'] ] },
  { id: 'boot', name: 'Boot and seats', view: 'back', spots: ['boot'], say: 'Clear her out. If there’s stuff in the way, they may not be able to test the car.', ticks: [
    ['empty', 'Boot is empty, and nothing is left on the seats'],
    ['child', 'Child seat is out, or fitted properly. If it’s left in, they’ll check how it’s fitted'] ] },
  { id: 'inside', name: 'Inside the car', view: 'inside', spots: ['clocks', 'belt'], say: 'Hop in and start her up. The warning lights should come on, then go out.', ticks: [
    ['warn', 'No warning lights stay on'],
    ['belts', 'Every seat belt is easy to see, clicks in and pulls back, rear ones too', '7.1.2'],
    ['horn', 'Horn works', '7.7'],
    ['glove', 'Glovebox is unlocked and empty'],
    ['obd', 'Nothing is plugged into the diagnostic socket'] ] },
  { id: 'day', name: 'On the day', view: 'under', spots: ['floor'], say: 'Last bit. Wash the mud off underneath with a hose, but never get under a car on a jack.', ticks: [
    ['clean', 'Car is reasonably clean, especially underneath'],
    ['warm', 'Engine is warm when you get there'],
    ['early', 'You’re 10 minutes early. If you’re late, you may have to rebook and pay a fee'],
    ['cam', 'Dashcam is switched off. They don’t allow recording'] ] }
];
export const TICKS = READY.flatMap(s => s.ticks.map(([id, text, fix]) => ({ id: `${s.id}-${id}`, text, fix, stop: s.id })));
// Someone asking how to get ready, not about a fault
export const wantsReady = q => {
  const t = q.toLowerCase().replace(/[’`]/g, "'");
  if (!/\b(nct|test)\b/.test(t) || /\bre-?test|failed\b/.test(t)) return false;
  return /\b(get|getting|make|is) (it |her |my car |the car |my \w+ )?ready\b|\bprepar(e|ing)\b|\bchecklist\b|\bwhat (do|should|will|must) (i|we) (need to )?(bring|check|do before)\b|\b(check|do) before (my|the|an) (nct|test)\b|\b(nct|test) (is )?(coming up|next week|tomorrow|soon|due)\b/.test(t);
};
