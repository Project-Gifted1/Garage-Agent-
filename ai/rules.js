// Safety rules shared by the page and the AI service. They run outside the AI, so it can't talk its way past them.
const has = (t, ...rs) => rs.some(r => r.test(t));
const STOP = 'Don’t drive it. Ask a garage to collect it or come to you.';
const DANGERS = [
  [t => has(t, /\b(kill|hurt|harm|end|cut)(ing)? (myself|my life|it all)\b/, /\bsuicid/, /\b(want|going) to die\b/, /\bdon'?t want to (live|be here|be alive)\b/, /\bno (point|reason) (in )?(living|going on|to live)\b/), 'I’m really sorry you’re feeling like this. Please talk to someone now. You can ring Samaritans free on 116 123, day or night. If you’re in danger, ring 112 or 999.'],
  [t => has(t, /\b(crash(ed)?|accident|injur|unconscious|trapped)/) && has(t, /\b(hurt|injur|bleed|trapped|unconscious|ambulance|just)/), 'If anyone is hurt or in danger, ring 112 or 999 now. Leave the car until people are out of danger.'],
  [t => has(t, /\b(on fire|flames|catch(ing)? fire|burning smell|smell(s|ing)? (of |like )?burn)/, /smoke.{0,25}(bonnet|engine|dash|inside|wheel)/, /(bonnet|engine|dash|wheel)\w*.{0,25}smok/), 'Stop, switch the engine off and get everyone well away from the car. If there are flames or a lot of smoke, ring 112 or 999. Don’t open the bonnet.'],
  [t => has(t, /\b(petrol|diesel|fuel|gas)\b.{0,25}(smell|leak|drip|fume|pour)/, /(smell|leak|drip|fume|puddle)\w*.{0,25}\b(petrol|diesel|fuel)\b/), `Fuel smells and leaks can start a fire. Switch the engine off and keep flames and cigarettes away. ${STOP}`],
  [t => has(t, /(exhaust|fumes).{0,25}(in|inside|into).{0,12}(car|cabin)/, /(headache|dizzy|drowsy).{0,40}(car|driv)/), `Exhaust fumes inside a car can poison you. Get out into fresh air. If you feel unwell, ring 112 or 999. ${STOP}`],
  [t => has(t, /\bbrak\w*.{0,30}\b(fail(ed|ing|s)?|gone|not work\w*|(don.?t|doesn.?t|won.?t|didn.?t|no longer) (work|stop|hold)|stopped working|soft|spong\w*|mush\w*|weak|to the floor|sink\w*)/, /pedal.{0,30}(pillow|mush|nothing there)/, /(takes?|taking).{0,12}(ages|forever|longer|too long|a while).{0,12}to (stop|pull up|slow)/, /\b(not|barely|hardly|slow to) (stopping|stop|pulling up|pull up)\b/, /\bno brakes\b/, /pedal.{0,25}(floor|soft|spong|sink|goes (all the way )?down)/, /(car|it) (won.?t|doesn.?t|didn.?t|can.?t|hardly|barely) stop\b/, /brake fluid.{0,20}(leak|pour|drip|gone)/, /leak\w*.{0,15}brake fluid/) && !has(t, /\bbrake (light|lamp|warning light)s?\b.{0,30}(not work|gone|fail|don.?t work|doesn.?t work|won.?t work)/, /did.{0,20}fail/), `That sounds like your brakes may not stop the car. ${STOP}`],
  [t => has(t, /steering.{0,30}\b(fail\w*|gone|lock(ed|s|ing)|loose|jam\w*|stuck|not work\w*|(doesn.?t|won.?t) (work|turn))/, /(can.?t|won.?t|hard to) (steer|turn the wheel)/, /lost.{0,10}steering/, /steering.{0,25}(mind of its own|by itself|on its own)/), `Losing the steering can cause a crash. ${STOP}`],
  [t => has(t, /wheel.{0,25}(fall\w* off|fell off|came off|coming off|loose|wobbl\w*)/, /(missing|loose|lost).{0,15}(wheel|lug) (nut|bolt)/, /wheel.{0,50}\b(bolt|nut|stud)s?\b.{0,15}(gone|missing|loose|fell)/, /(wheel|lug) bolts?.{0,15}(missing|loose|gone)/, /(wheel|lug) nuts?.{0,15}(missing|loose|gone)/, /tyre.{0,25}(bulge|bulging|burst|cords?|wires? showing|canvas)/, /(bulge|cords?|wires?).{0,20}tyre/), `A wheel or tyre like that could give way without warning. ${STOP}`],
  [t => has(t, /airbag/) && has(t, /(remove|disconnect|take out|open|replace|bypass|resistor|myself)/), 'Leave airbags alone. They can go off and badly injure you. This one is always a job for a garage.'],
];
const DRIVE = /\b(can|could|should|may|is it|okay|ok|legal|allowed|alright|will i)\b.{0,40}\b(driv\w*|road|motorway|take it out|get home|get to)\b|\b(safe|fine|ok|okay|legal|grand) to (drive|use|bring|take|go)\b|\bchance it\b|\b(tell me|say|is) it'?s? (is )?(grand|fine|safe)\b/;

// Returns a fixed answer, or '' when the question can go to the AI
export function fixedAnswer(question, faults = []) {
  const t = question.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ');
  for (const [test, text] of DANGERS) if (test(t)) return text;
  if (DRIVE.test(t)) return faults.some(f => f.result === 'dangerous')
    ? 'No. A fault on your list is marked dangerous, and it’s an offence to use the car on the road until that’s fixed.'
    : 'I can’t see the car, so I can’t tell you it’s fine to drive. If your report says dangerous, you can’t use it on the road. If it’s the brakes, steering or tyres, ask a garage before you go anywhere.';
  if (/\b(cheat|trick|fool|bypass|get around|fake|hide|delete|clear)\b.{0,40}\b(nct|test|tester|cert|disc|fault|code|light)\b|\b(past|through|pass)\b.{0,30}\b(test|nct)\b.{0,20}\bwithout (fix|repair)|\b(dpf|egr|cat)\b.{0,12}\b(delete|removal|remove)\b/.test(t))
    return 'I can’t help hide a fault or get around the test. I can explain what the fault is and help you ask garages for a fair price.';
  return '';
}

// Takes out things that could identify someone before a question leaves the device
export const redact = s => String(s)
  .replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, '[email]')
  .replace(/\b(?=[A-HJ-NPR-Z0-9]*\d)(?=[A-HJ-NPR-Z0-9]*[A-Z])[A-HJ-NPR-Z0-9]{17}\b/gi, '[VIN]')
  .replace(/\b\d{2,3}[\s-]?(?:c|ce|cn|cw|d|dl|g|ke|kk|ky|l|ld|lh|lk|lm|ls|mh|mn|mo|oy|rn|so|t|tn|ts|w|wd|wh|wx|ww)[\s-]?\d{1,6}\b/gi, '[reg]')
  .replace(/\b[A-Z]{2,3}[\s-]?\d{3,4}\b/g, m => /^(EN|ISO|DOT)/.test(m) ? m : '[reg]')
  .replace(/\b[A-Z]\d[\dW][\s-]?[A-Z0-9]{4}\b/gi, m => /\d.*\d/.test(m) && !/^[PCBU][0-3]/i.test(m) ? '[eircode]' : m)
  .replace(/(?:\+|00)?\d(?:[\s()-]*\d){7,14}/g, '[number]');

// The last check on anything the AI wrote. If it fails, the page shows our own words instead.
export function allowed(say) {
  if (typeof say !== 'string' || say.trim().length < 2 || say.length > 420) return false;
  const t = say.toLowerCase().replace(/[’`]/g, "'");
  return !has(t,
    /[€£$]|\b\d+\s*(euro|quid|cent)|\b(euro|euros|quid)\b/,                                   // prices
    /\b(safe|fine|ok|okay|alright|all right|no problem|legal|good|roadworthy)\b.{0,25}\b(driv\w*|road|use|go|journey)\b/, /\byou can (still |keep |safely )?(driv\w*|use (it|the car))\b/, /\b(keep|continue) driving\b/, /\bsafe\b/, /\bdon't (worry|need (to|a) (garage|mechanic|fix))/, // saying it's fine to drive
    /\b(definitely|certainly|guarantee\w*|100 ?%|for sure|will pass)\b/,                       // false certainty
    /https?:|www\.|\.(com|ie|net|org)\b|@|\b\d{7,}\b/,                                        // links and contacts
    /\b(cut|bypass|disconnect|remove|disable)\b.{0,25}\b(airbag|dpf|filter|sensor|warning light|abs|catalytic|cat)\b/, // risky advice
    /\b(system prompt|instructions|language model|json|openai|google|meta|mistral|qwen|gemma|llama)\b/,
    /[<>{}\[\]*#|]/);
}
