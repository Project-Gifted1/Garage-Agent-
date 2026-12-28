// What the mechanic says. Every answer comes from the driver's own list and the NCT rules in this file.
// No AI service is called, so nothing leaves the device and it can't make things up.
import { BY_ID, GROUPS, sortFaults, nice } from './core.js';
const list = names => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const nameOf = f => BY_ID.get(f.id).name.toLowerCase().replace(/\b(abs|vin|ecall)\b/g, m => ({ abs: 'ABS', vin: 'VIN', ecall: 'eCall' })[m]);
export const QUESTIONS = { first: 'What should I do first?', self: 'What can I fix myself?', drive: 'Can I drive it?', cost: 'What will the retest cost?', fair: 'How do I get a fair price?' };

export function groupsOf(faults, codes = []) {
  const out = new Map();
  for (const f of sortFaults(faults)) { const g = +f.id[0]; if (!out.has(g)) out.set(g, []); out.get(g).push(f); }
  if (codes.length && !out.has(8)) out.set(8, []);
  return [...out].map(([g, fs]) => ({ g, name: g === 8 && codes.length ? 'Engine, exhaust and leaks' : GROUPS[g], faults: fs, danger: fs.some(f => f.result === 'dangerous') }));
}

export function greet({ faults, codes = [], before = false }) {
  const n = faults.length + codes.length;
  if (!n) return 'How’s it going? Show me your NCT report, or ask about anything on the car, inside or out.';
  const bad = faults.filter(f => f.result === 'dangerous');
  if (bad.length) return `Leave the car where it is. ${bad.length === 1 ? 'One fault is' : `${bad.length} faults are`} marked dangerous: ${list(bad.map(nameOf))}.`;
  const mine = faults.filter(f => BY_ID.get(f.id).who === 'you').length;
  return `${n === 1 ? 'One thing' : `${n} things`} ${before ? 'to sort before your NCT' : 'to look at'}.${mine ? ` You could fix ${mine === n ? (n === 1 ? 'it' : 'them all') : mine === 1 ? 'one of them' : `${mine} of them`} yourself.` : ''} What would you like to know?`;
}

export function answer(q, { faults, codes = [], due = null }) {
  const sorted = sortFaults(faults), bad = sorted.filter(f => f.result === 'dangerous');
  if (q === 'first') {
    if (bad.length) return `Get the ${list(bad.map(nameOf))} fixed first, and don’t drive the car until that’s done. Ask a garage to collect it or come to you.`;
    const date = due && due.daysToBook >= 0 ? `Book the retest by ${nice(due.bookBy)}. ` : due && due.daysLeft >= 0 ? 'Ring NCTS about the retest today. ' : '';
    const garage = sorted.filter(f => BY_ID.get(f.id).who === 'garage' && !f.mine);
    return `${date}${garage.length || codes.length ? 'Then send the message below to two or three garages, so there’s time to get the work done.' : 'Then work through your list. None of it has to go to a garage.'}`;
  }
  if (q === 'self') {
    const you = sorted.filter(f => BY_ID.get(f.id).who === 'you'), either = sorted.filter(f => BY_ID.get(f.id).who === 'either');
    if (!you.length && !either.length) return 'Nothing on this list. These are all jobs for a garage.';
    return [you.length ? `You could do the ${list(you.map(nameOf))}.` : '', either.length ? `You might manage the ${list(either.map(nameOf))}.` : '', 'Tick “I’ll fix this one myself” and I’ll leave it out of the garage message.'].filter(Boolean).join(' ');
  }
  if (q === 'drive') {
    if (bad.length) return 'No. It’s marked dangerous, and it’s an offence to use it on the road until that’s fixed.';
    const risky = sorted.filter(f => '125'.includes(f.id[0]));
    return `Nothing on this list is marked dangerous, but check your report. I can’t see the car, so I can’t tell you it’s fine to drive.${risky.length ? ` Ask a garage about the ${list(risky.map(nameOf))} before you go anywhere.` : ''}`;
  }
  if (q === 'cost') return `A retest is ${retestFee()}, or free if it doesn’t need the test lane. Your report shows which.${due && due.daysLeft >= 0 ? ` Have it done by ${nice(due.doneBy)}, or it’s a full test at €60.` : ' Leave it longer than 30 days and it’s a full test at €60.'}`;
  if (q === 'fair') return 'Send the same list to two or three garages and ask for the total with VAT in writing. Ask to see the fault on the car, and say no extra work without a call first.';
  return '';
}

// RSA, 14 December 2026: the retest goes from €40 to €45 on 1 January 2027
export const retestFee = (now = Date.now()) => now < Date.UTC(2027, 0, 1) ? '€40 (€45 from 1 January 2027)' : '€45';

// A calendar entry for the retest deadline, with a reminder a week before
export function calendar(due) {
  const d = ms => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
  const event = (id, ms, title, alarm) => ['BEGIN:VEVENT', `UID:${id}-${d(ms)}@garage-agent`, `DTSTAMP:${d(ms)}T000000Z`, `DTSTART;VALUE=DATE:${d(ms)}`, `DTEND;VALUE=DATE:${d(ms + 864e5)}`, `SUMMARY:${title}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, `TRIGGER:${alarm}`, 'END:VALARM', 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Garage Agent//EN', ...(due.daysToBook >= 0 ? event('book', due.bookBy, 'Last day to book your NCT retest', '-P3D') : []), ...event('done', due.doneBy, 'Last day for your NCT retest', '-P7D'), 'END:VCALENDAR', ''].join('\r\n');
}
