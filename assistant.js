'use strict';
/**
 * Help assistant and voice-command router. No network, no keys.
 *
 *   route("मेरा माइक काम क्यों नहीं कर रहा है?")      -> { type:'faq', id:'mic_not_working' }
 *   route("मेरा नया केस बनाओ।")                        -> { type:'cmd', cmd:'new_case' }
 *   route("નવો કેસ કેવી રીતે બનાવવો?")                 -> { type:'faq', id:'new_case' }      (a question: explain it)
 *   route("મારા જૂના કેસ બતાવો.")                      -> { type:'cmd', cmd:'cases' }
 *   route("मेरा केस कैसे डिलीट करूं?")                  -> { type:'faq', id:'delete_case' }
 *   route("इस केस को डिलीट करो")                        -> { type:'cmd', cmd:'delete' }       (the app then ASKS first)
 *
 * Rule of thumb: an imperative ("create", "show", "delete") does it; a "how/why" question explains it.
 * Anything destructive is never executed here: the app always asks for a yes first.
 */

const { normalise, tokenise, parseYesNo } = require('./extract');

// All word lists are in normalised form (see extract.normalise): no nukta, anusvara instead of chandrabindu.
const W = {
  mic: ['mic', 'mike', 'microphone', 'mik', 'माइक', 'माईक', 'मायक', 'मिक', 'માઇક', 'માઈક', 'માયક'],
  broken: ['काम', 'चल', 'चलता', 'चलती', 'नहीं', 'नही', 'बंद', 'खराब', 'दिक्कत', 'समस्या', 'problem', 'issue', 'working', 'broken', 'not', 'nahi', 'nahin', 'nathi', 'kaam', 'band', 'નથી', 'ખરાબ', 'બંધ', 'કામ', 'સમસ્યા', 'ચાલતું', 'ચાલતો', 'ચાલે'],
  perm: ['permission', 'अनुमति', 'इजाज़त', 'इजाजत', 'परमिशन', 'anumati', 'ijazat', 'allow', 'પરવાનગી', 'પરમિશન'],
  newer: ['नया', 'नयी', 'नई', 'नए', 'new', 'naya', 'nayi', 'nai', 'નવો', 'નવી', 'નવું', 'નવા', 'navo', 'navi'],
  kase: ['केस', 'केसेस', 'केसों', 'case', 'cases', 'kes', 'मामला', 'मामले', 'કેસ', 'કેસો', 'કેસને', 'કેસની', 'કેસમાં', 'કેસનો', 'મામલો'],
  create: ['बनाओ', 'बनाना', 'बनाऊ', 'बनाऊं', 'बनाएं', 'बनाइए', 'बनानी', 'banao', 'banana', 'create', 'make', 'start', 'शुरू', 'शुरु', 'चालू', 'chalu', 'shuru', 'બનાવ', 'શરૂ', 'શરુ', 'કરો', 'કરવો', 'કરું'],
  old: ['पुराने', 'पुराना', 'पुरानी', 'purane', 'purana', 'old', 'existing', 'पिछले', 'જૂના', 'જૂનો', 'જૂની', 'પાછલા', 'junaa'],
  show: ['दिखाओ', 'दिखाना', 'दिखा', 'दिखाइए', 'बताओ', 'देखना', 'देखो', 'देखूं', 'show', 'see', 'view', 'list', 'open', 'खोलो', 'खोलना', 'dikhao', 'batao', 'dekhna', 'dekho', 'બતાવો', 'બતાવ', 'જુઓ', 'જોવા', 'ખોલો', 'batavo'],
  dash: ['डैशबोर्ड', 'dashboard', 'dashbord', 'ડેશબોર્ડ', 'ડૅશબોર્ડ'],
  del: ['डिलीट', 'delete', 'हटाओ', 'हटाना', 'हटाऊं', 'हटाइए', 'हटाएं', 'मिटाओ', 'मिटाना', 'मिटाऊं', 'remove', 'erase', 'hatao', 'mitao', 'ડિલીટ', 'કાઢી', 'કાઢો', 'કાઢવો', 'હટાવો', 'ભૂંસ', 'ભૂસ', 'ભુસી'],
  how: ['कैसे', 'कैसा', 'तरीका', 'तरह', 'kaise', 'tarika', 'how', 'કેવી', 'કેવું', 'કેવો', 'રીતે', 'rite', 'keevi'],
  why: ['क्यों', 'क्यूं', 'kyun', 'kyon', 'why', 'કેમ', 'શા', 'શાથી'],
  help: ['मदद', 'सहायता', 'help', 'madad', 'sahayata', 'મદદ', 'સહાય'],
  langw: ['भाषा', 'language', 'bhasha', 'bhasa', 'ભાષા'],
  sound: ['आवाज', 'awaaz', 'awaz', 'sound', 'volume', 'वॉल्यूम', 'स्पीकर', 'speaker', 'सुनाई', 'સ્પીકર', 'અવાજ', 'સંભળાય', 'સંભળાતો', 'સંભળાતું'],
  priv: ['सुरक्षित', 'privacy', 'प्राइवेसी', 'निजता', 'डेटा', 'data', 'safe', 'સુરક્ષિત', 'ગોપનીયતા', 'ડેટા'],
  emerg: ['108', 'emergency', 'इमरजेंसी', 'एम्बुलेंस', 'ambulance', 'हालत', 'haalat', 'खतरा', 'खतरे', 'khatra', 'बीमार', 'bimar', 'unwell', 'serious', 'हालत', 'ગંભીર', 'બીમાર', 'જોખમ', 'ખતરો', 'હાલત', 'एमरजेंसी', 'ઇમરજન્સી'],
  urgent: ['जरूरी', 'जरुरी', 'urgent', 'important', 'तुरंत', 'તાત્કાલિક', 'જરૂરી', 'अर्जेंट'],
  what: ['क्या', 'kya', 'what', 'શું', 'करता', 'karta', 'કરે'],
  app: ['ऐप', 'एप', 'app', 'એપ', 'application'],
  keypad: ['keypad', 'कीपैड', 'बटनवाले', 'बटन', 'साधारण', 'બટનવાળા', 'કીપેડ', 'કીપૅડ', 'basic'],
  under: ['समझ', 'samajh', 'understand', 'સમજ', 'पहचान', 'pehchan', 'recognise', 'recognize', 'ओળખ', 'ઓળખ', 'सुन', 'sun', 'સાંભળ'],
  seen: ['देख', 'seen', 'visited', 'જોઈ', 'જોયું', 'dekh'],
  me: ['मेरा', 'मेरी', 'मैं', 'mera', 'meri', 'મારો', 'મારી', 'મારું', 'મારા', 'main'],
};

const ORDINALS = [
  { n: 1, w: ['पहला', 'पहले', 'पहली', 'pehla', 'pehle', 'first', 'પહેલો', 'પહેલા', 'પહેલી', 'ऊपर', 'ઉપર', 'top'] },
  { n: 2, w: ['दूसरा', 'दूसरे', 'दूसरी', 'doosra', 'dusra', 'second', 'બીજો', 'બીજા', 'બીજી'] },
  { n: 3, w: ['तीसरा', 'तीसरे', 'तीसरी', 'teesra', 'third', 'ત્રીજો', 'ત્રીજા', 'ત્રીજી'] },
  { n: 4, w: ['चौथा', 'चौथे', 'chautha', 'fourth', 'ચોથો', 'ચોથા'] },
  { n: 5, w: ['पांचवां', 'पाँचवां', 'paanchva', 'fifth', 'પાંચમો', 'પાંચમા'] },
];

const LANG_WORDS = {
  hi: ['hindi', 'हिंदी', 'हिन्दी', 'હિન્દી', 'હિંદી'],
  gu: ['gujarati', 'gujrati', 'गुजराती', 'ગુજરાતી'],
  en: ['english', 'angrezi', 'अंग्रेजी', 'अंग्रेज़ी', 'इंग्लिश', 'અંગ્રેજી', 'ઇંગ્લિશ'],
};

// Words that show someone is talking about a child and diarrhoea (any of our languages). Used to tell
// "the recogniser understood her" from "the recogniser guessed the wrong language and produced nonsense".
const CHILD_TALK = [
  'बच्चा', 'बच्चे', 'बच्ची', 'बेटा', 'बेटी', 'दस्त', 'पतले', 'पतला', 'पॉटी', 'पोटी', 'बुखार', 'उल्टी', 'उलटी', 'खून', 'सुस्त', 'बीमार', 'दिन', 'महीने', 'महीना', 'पानी', 'दूध', 'तबीयत',
  'બાળક', 'બાળકને', 'દીકરો', 'દીકરી', 'ઝાડા', 'તાવ', 'ઊલટી', 'ઉલટી', 'લોહી', 'સુસ્ત', 'બીમાર', 'દિવસ', 'મહિના', 'મહિનો', 'પાણી', 'દૂધ',
  'baby', 'child', 'kid', 'loose', 'motion', 'motions', 'diarrhoea', 'diarrhea', 'fever', 'vomit', 'vomiting', 'blood', 'sick', 'days', 'day', 'months', 'month', 'water', 'milk',
  'bachcha', 'bacha', 'baccha', 'bachchi', 'dast', 'potty', 'patle', 'bukhar', 'ulti', 'khoon', 'sust', 'bimar', 'din', 'mahine', 'paani', 'pani', 'doodh', 'dudh', 'balak', 'dikro', 'dikri', 'zada', 'jhada',
];
/** true if the text mentions a child, diarrhoea or the usual symptoms. */
function looksLikeChildTalk(text) {
  const tokens = tokenise(normalise(text));
  return tokens.some((t) => CHILD_TALK.some((k) => t === k || (k.length >= 4 && t.startsWith(k))));
}

function match(tok, k) {
  if (tok === k) return true;
  return k.length >= 4 && tok.startsWith(k);
}
function has(tokens, list) {
  return tokens.some((t) => list.some((k) => match(t, k)));
}

function faq(id) { return { type: 'faq', id }; }
function cmd(name, extra) { return Object.assign({ type: 'cmd', cmd: name }, extra || {}); }

function ordinalOf(tokens) {
  for (const o of ORDINALS) if (has(tokens, o.w)) return o.n;
  for (const t of tokens) if (/^[1-9]$/.test(t)) return parseInt(t, 10);
  return null;
}

/**
 * ctx: { view: 'talk' | 'cases' | 'help', caseOpen: boolean, expectYesNo: boolean }
 * Returns one of: {type:'faq',id} | {type:'cmd',cmd,...} | {type:'lang',lang} | {type:'yesno',value} | {type:'unknown'}
 */
function route(text, ctx) {
  ctx = ctx || {};
  const tokens = tokenise(normalise(text));
  if (tokens.length === 0) return { type: 'unknown' };

  // a pending yes/no question (delete confirmation) takes priority over everything
  if (ctx.expectYesNo) {
    const yn = parseYesNo(text);
    if (yn && yn.confidence >= 0.7) return { type: 'yesno', value: yn.value };
  }

  // switching language: "gujarati", "ગુજરાતી", "भाषा गुजराती"
  for (const [lang, words] of Object.entries(LANG_WORDS)) {
    if (has(tokens, words) && (tokens.length <= 4 || has(tokens, W.langw))) return { type: 'lang', lang };
  }

  const how = has(tokens, W.how) || has(tokens, W.why);
  const isCase = has(tokens, W.kase);

  if (has(tokens, W.del)) return how ? faq('delete_case') : cmd('delete');

  if ((has(tokens, W.newer) && isCase) || (has(tokens, W.create) && isCase && !has(tokens, W.old))) {
    return how ? faq('new_case') : cmd('new_case');
  }

  if (isCase && has(tokens, W.urgent)) return how ? faq('find_case') : cmd('urgent');

  const nth = ordinalOf(tokens);
  if (isCase && nth && has(tokens, W.show)) return cmd('open', { n: nth });

  if (isCase && has(tokens, W.seen) && !how && ctx.caseOpen) return cmd('seen');

  if ((isCase && has(tokens, W.old)) || has(tokens, W.dash) || (isCase && has(tokens, W.show))) {
    return how ? faq('find_case') : cmd('cases');
  }

  // problems and questions about the device
  if (has(tokens, W.perm)) return faq('mic_permission_why');
  if (has(tokens, W.mic)) return faq('mic_not_working');
  if (has(tokens, W.sound) && (has(tokens, W.broken) || how)) return faq('sound_not_working');
  if (has(tokens, W.langw)) return faq('change_language');
  if (has(tokens, W.under) && has(tokens, W.broken)) return faq('voice_fails');
  if (has(tokens, W.keypad)) return faq('keypad');
  if (has(tokens, W.priv)) return faq('privacy');
  if (has(tokens, W.emerg)) return faq('emergency');
  if (has(tokens, W.what) && has(tokens, W.app)) return faq('what_is_this');
  if (has(tokens, W.help)) return cmd('help');
  if (isCase) return how ? faq('find_case') : cmd('cases');

  return { type: 'unknown' };
}

module.exports = { route, looksLikeChildTalk, ORDINALS, W };
