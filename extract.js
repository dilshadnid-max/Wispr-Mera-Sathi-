'use strict';
/**
 * Keyless extractor: speech transcript -> structured fields.
 *
 * Works in Hindi, Gujarati, English and romanised Hinglish/Gujlish with no API key.
 * It is deliberately simple and deterministic. An LLM adapter can replace it later,
 * but the prototype never depends on one.
 *
 * Output: { lang, fields: { name: { value, confidence } }, emergency, languageCommand, tokens }
 */

const { isEmergency } = require('./triage');

// ---------- normalisation ----------

function normalise(text) {
  let t = String(text || '').toLowerCase().normalize('NFD');
  t = t.replace(/[\u093C\u0ABC]/g, ''); // nukta (ज़ -> ज)
  t = t.normalize('NFC');
  t = t.replace(/\u0901/g, '\u0902').replace(/\u0A81/g, '\u0A82'); // chandrabindu -> anusvara
  t = t.replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966)); // Devanagari digits
  t = t.replace(/[\u0AE6-\u0AEF]/g, (d) => String(d.charCodeAt(0) - 0x0AE6)); // Gujarati digits
  return t;
}

function tokenise(norm) {
  return norm.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
}

// ---------- vocabulary (all in normalised form) ----------

const NUMBER_WORDS = {
  // Hindi, romanised
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5, chhe: 6, chhah: 6, chah: 6,
  saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, terah: 13,
  chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnees: 19, bees: 20,
  chaubis: 24, chhattis: 36, dedh: 1.5, dhai: 2.5,
  // Gujarati, romanised
  be: 2, tran: 3, chha: 6, nav: 9, dodh: 1.5,
  // English
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fourteen: 14, eighteen: 18, twenty: 20,
  // Hindi, Devanagari
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8,
  'नौ': 9, 'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16,
  'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19, 'बीस': 20, 'चौबीस': 24, 'छत्तीस': 36, 'डेढ': 1.5, 'ढाई': 2.5,
  // Gujarati
  'એક': 1, 'બે': 2, 'ત્રણ': 3, 'ચાર': 4, 'પાંચ': 5, 'છ': 6, 'સાત': 7, 'આઠ': 8, 'નવ': 9, 'દસ': 10,
  'અગિયાર': 11, 'બાર': 12, 'તેર': 13, 'ચૌદ': 14, 'પંદર': 15, 'સોળ': 16, 'સત્તર': 17, 'અઢાર': 18,
  'ઓગણીસ': 19, 'વીસ': 20, 'ચોવીસ': 24, 'છત્રીસ': 36, 'દોઢ': 1.5, 'અઢી': 2.5,
};

const UNITS = {
  day: {
    exact: ['din', 'dino', 'dinon', 'divas', 'diwas', 'day', 'days'],
    stems: ['दिन', 'દિવસ'],
  },
  week: {
    exact: ['hafta', 'hafte', 'hafton', 'haftey', 'week', 'weeks', 'athvadiya', 'athwadiya'],
    stems: ['हफ्त', 'सप्ताह', 'અઠવાડિ'],
  },
  month: {
    exact: ['mahina', 'mahine', 'mahinon', 'mahino', 'mahinaa', 'month', 'months', 'maas', 'mas'],
    stems: ['महीन', 'महिन', 'મહિન', 'મહીન', 'मास', 'માસ'],
  },
  year: {
    exact: ['saal', 'saalon', 'sal', 'salon', 'year', 'years', 'yr', 'yrs', 'baras', 'varsh', 'varas'],
    stems: ['साल', 'वर्ष', 'बरस', 'વર્ષ', 'વરસ'],
  },
};

const AGE_MARKERS = new Set(['ka', 'ki', 'ke', 'का', 'की', 'के', 'નું', 'ની', 'નો', 'old']);

const KW = {
  blood: ['khoon', 'khun', 'blood', 'lohi', 'खून', 'रक्त', 'લોહી'],
  fever: ['bukhar', 'bukhaar', 'tav', 'taav', 'fever', 'temperature', 'बुखार', 'તાવ'],
  vomit: ['ulti', 'ultee', 'vomit', 'vomiting', 'vomited', 'उल्टी', 'उलटी', 'ઊલટી', 'ઉલટી'],
  everything: ['sab', 'sabkuch', 'sara', 'har', 'everything', 'all', 'badhu', 'badhun', 'सब', 'सारा', 'हर', 'બધું', 'બધુ', 'દરેક'],
  sleepy: [
    'sust', 'susti', 'behosh', 'dheela', 'dhila', 'sleepy', 'limp', 'lethargic', 'unconscious',
    'सुस्त', 'सुस्ती', 'बेहोश', 'ढीला', 'ढीली', 'સુસ્ત', 'બેભાન', 'ઢીલ',
  ],
  drinkWord: [
    'paani', 'pani', 'doodh', 'dudh', 'water', 'milk', 'kuch', 'anything',
    'पानी', 'दूध', 'कुछ', 'પાણી', 'દૂધ', 'કંઈ', 'કાંઈ',
  ],
  drinkVerb: [
    'pi', 'pee', 'peeta', 'pita', 'peena', 'drink', 'drinking', 'drank', 'le', 'leta', 'lena',
    'पी', 'पीता', 'पीती', 'पीते', 'पीना', 'पिता', 'ले', 'लेता', 'लेती', 'પી', 'પીતું', 'પીવું', 'લે', 'લેતું',
  ],
  urine: ['peshab', 'pesab', 'urine', 'पेशाब', 'પેશાબ'],
  eyes: ['dhans', 'dhansi', 'sunken', 'धंस', 'धस', 'ઊંડી'],
};

// Negation after a keyword ("khoon nahi aa raha") and before it ("no blood", "bina khoon").
const NEG_AFTER = new Set([
  'nahi', 'nahin', 'nhi', 'nai', 'na', 'not', 'no', 'never',
  'नहीं', 'नही', 'नहि', 'ना', 'નથી', 'નહિ', 'નહીં', 'નહી', 'ના', 'nathi',
]);
const NEG_BEFORE = new Set(['no', 'not', 'without', 'bina', 'बिना', 'વગર', 'વિના']);

const YES = new Set([
  'haan', 'han', 'ha', 'haa', 'haanji', 'hanji', 'ji', 'jee', 'yes', 'yeah', 'yep', 'sahi', 'theek',
  'हां', 'हा', 'हांजी', 'जी', 'सही', 'ठीक', 'હા', 'હાજી', 'જી', 'બરાબર', 'સાચું',
]);
const NO = new Set([
  'nahi', 'nahin', 'nhi', 'na', 'no', 'nope', 'naa', 'nathi', 'nai',
  'नहीं', 'नही', 'नहि', 'ना', 'ના', 'નથી', 'નહિ', 'નહીં', 'નહી',
]);

const LANGUAGE_WORDS = {
  gu: ['gujarati', 'gujrati', 'ગુજરાતી', 'गुजराती'],
  hi: ['hindi', 'हिंदी', 'हिन्दी', 'હિન્દી', 'હિંદી'],
  en: ['english', 'angrezi', 'अंग्रेजी', 'अंग्रेज़ी', 'अंग्रेडी', 'અંગ્રેજી', 'ઇંગ્લિશ', 'इंग्लिश'],
};

const BOOLEAN_FIELDS = new Set(['danger_sign', 'blood', 'vomiting_everything', 'better']);
const NUMERIC_FIELDS = new Set(['days', 'age_months']);

// ---------- helpers ----------

function matchesKw(tok, list) {
  for (const k of list) {
    if (tok === k) return true;
    if (k.length >= 4 && tok.startsWith(k)) return true;
  }
  return false;
}

function firstIndex(tokens, list) {
  for (let i = 0; i < tokens.length; i++) if (matchesKw(tokens[i], list)) return i;
  return -1;
}

function numberAt(tok) {
  if (tok === undefined) return null;
  if (/^\d+$/.test(tok)) return parseInt(tok, 10);
  return Object.prototype.hasOwnProperty.call(NUMBER_WORDS, tok) ? NUMBER_WORDS[tok] : null;
}

function unitOf(tok) {
  if (!tok) return null;
  for (const [unit, def] of Object.entries(UNITS)) {
    if (def.exact.includes(tok)) return unit;
    if (def.stems.some((s) => tok.startsWith(s))) return unit;
  }
  return null;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

// Set of token positions that are a keyword of any kind (negation windows stop there).
function keywordPositions(tokens) {
  const lists = [KW.blood, KW.fever, KW.vomit, KW.sleepy, KW.urine, KW.eyes];
  const pos = new Set();
  tokens.forEach((t, i) => {
    if (lists.some((l) => matchesKw(t, l))) pos.add(i);
  });
  return pos;
}

function negatedAfter(tokens, i, kwPos) {
  for (let j = i + 1; j <= Math.min(tokens.length - 1, i + 3); j++) {
    if (kwPos.has(j)) break;
    if (NEG_AFTER.has(tokens[j])) return true;
  }
  return false;
}

function negatedBefore(tokens, i) {
  for (let j = Math.max(0, i - 2); j < i; j++) if (NEG_BEFORE.has(tokens[j])) return true;
  return false;
}

// ---------- language ----------

const MARK = {
  gu: new Set(['chhe', 'nathi', 'thay', 'thayu', 'divas', 'divasthi', 'balak', 'shu', 'ketla', 'mahino', 'tamne', 'amne', 'mane']),
  hi: new Set(['hai', 'hain', 'nahi', 'nahin', 'din', 'se', 'raha', 'rahi', 'rahe', 'bachcha', 'bacha', 'baccha', 'bachchi', 'ko', 'ka', 'ki', 'ke', 'mera', 'meri', 'kar', 'hoon', 'dast', 'bukhar', 'khoon', 'ulti', 'haan', 'ji', 'kal', 'aaj', 'mahine', 'saal']),
  en: new Set(['the', 'is', 'are', 'has', 'have', 'since', 'days', 'day', 'child', 'baby', 'fever', 'blood', 'my', 'he', 'she', 'and', 'not', 'yes', 'vomiting', 'diarrhoea', 'diarrhea', 'loose', 'motions', 'months', 'month', 'year', 'old', 'from']),
};

function detectLang(raw, tokens) {
  let dev = 0;
  let guj = 0;
  let lat = 0;
  for (const ch of String(raw || '')) {
    const c = ch.codePointAt(0);
    if (c >= 0x0900 && c <= 0x097f) dev++;
    else if (c >= 0x0a80 && c <= 0x0aff) guj++;
    else if (/[a-z]/i.test(ch)) lat++;
  }
  if (dev + guj > 0 && dev + guj >= lat) return dev >= guj ? 'hi' : 'gu';
  if (lat === 0) return null;
  const score = { gu: 0, hi: 0, en: 0 };
  for (const t of tokens) for (const l of Object.keys(score)) if (MARK[l].has(t)) score[l] += 1;
  const best = Object.entries(score).sort((a, b) => b[1] - a[1]);
  if (best[0][1] > 0 && best[0][1] > best[1][1]) return best[0][0];
  return null;
}

function languageCommand(tokens) {
  if (tokens.length === 0 || tokens.length > 5) return null;
  for (const [lang, words] of Object.entries(LANGUAGE_WORDS)) {
    if (tokens.some((t) => words.includes(t))) return lang;
  }
  return null;
}

// ---------- extraction ----------

function extractQuantities(tokens, expecting, set) {
  let gotDays = false;
  let gotAge = false;

  for (let i = 0; i < tokens.length; i++) {
    const n = numberAt(tokens[i]);
    if (n === null) continue;
    const unit = unitOf(tokens[i + 1]);
    if (!unit) continue;
    const marker = tokens[i + 2];

    if (unit === 'day') {
      if (expecting === 'age_months' || (AGE_MARKERS.has(marker) && expecting !== 'days')) {
        set('age_months', round1(n / 30), 0.8);
        gotAge = true;
      } else {
        set('days', Math.round(n), 0.92);
        gotDays = true;
      }
    } else if (unit === 'week') {
      if (expecting === 'age_months') {
        set('age_months', round1((n * 7) / 30), 0.8);
        gotAge = true;
      } else {
        set('days', Math.round(n * 7), 0.9);
        gotDays = true;
      }
    } else if (unit === 'month') {
      if (expecting === 'days') {
        set('days', Math.round(n * 30), 0.6);
        gotDays = true;
      } else {
        set('age_months', round1(n), 0.92);
        gotAge = true;
      }
    } else if (unit === 'year') {
      set('age_months', round1(n * 12), 0.92);
      gotAge = true;
    }
  }

  // "kal se" / "aaj se" (since yesterday / today) -> about 1 day, low confidence so it is read back
  if (!gotDays && (expecting === 'days' || expecting === 'free')) {
    const kal = tokens.some((t) => ['kal', 'कल', 'કાલ', 'કાલથી', 'aaj', 'आज', 'આજ', 'આજથી', 'yesterday', 'today'].includes(t));
    if (kal) set('days', 1, 0.6);
  }

  // Bare number answer to "how many days / months?"
  if ((expecting === 'days' || expecting === 'age_months') && !(expecting === 'days' ? gotDays : gotAge)) {
    const nums = tokens.map(numberAt).filter((n) => n !== null);
    if (nums.length >= 1 && tokens.length <= 3) {
      const n = nums[0];
      if (expecting === 'days') set('days', Math.round(n), 0.85);
      else set('age_months', round1(n), n === 1 ? 0.6 : 0.85); // a bare "1" could be one year
    }
  }
}

function extractFlags(tokens, set) {
  const kwPos = keywordPositions(tokens);

  tokens.forEach((tok, i) => {
    if (matchesKw(tok, KW.blood)) {
      const neg = negatedAfter(tokens, i, kwPos) || negatedBefore(tokens, i);
      set('blood', !neg, neg ? 0.85 : 0.9);
    }
    if (matchesKw(tok, KW.fever)) {
      const neg = negatedAfter(tokens, i, kwPos) || negatedBefore(tokens, i);
      set('fever', !neg, neg ? 0.85 : 0.9);
    }
    if (matchesKw(tok, KW.vomit)) {
      const near = tokens.slice(Math.max(0, i - 3), i + 4);
      const every = near.some((t) => matchesKw(t, KW.everything));
      const neg = negatedAfter(tokens, i, kwPos) || negatedBefore(tokens, i);
      if (neg) set('vomiting_everything', false, 0.8);
      else if (every) set('vomiting_everything', true, 0.8);
    }
    if (matchesKw(tok, KW.sleepy)) {
      const neg = negatedAfter(tokens, i, kwPos) || negatedBefore(tokens, i);
      if (!neg) set('danger_sign', true, 0.85); // never inferred false from a partial negation
    }
    if (matchesKw(tok, KW.urine) && negatedAfter(tokens, i, kwPos)) set('no_urine_6h', true, 0.7);
    if (matchesKw(tok, KW.eyes)) {
      const neg = negatedAfter(tokens, i, kwPos);
      if (!neg) set('sunken_eyes', true, 0.7);
    }
  });

  // "paani nahi pi raha" / "kuch nahi pee raha": cannot drink -> danger sign
  tokens.forEach((tok, i) => {
    if (!matchesKw(tok, KW.drinkWord)) return;
    const window = tokens.slice(i + 1, i + 5);
    const hasNeg = window.some((t) => NEG_AFTER.has(t));
    const around = tokens.slice(Math.max(0, i - 1), i + 5);
    const hasVerb = around.some((t) => matchesKw(t, KW.drinkVerb));
    if (hasNeg && hasVerb) set('danger_sign', true, 0.85);
  });
}

/** Returns { value, confidence } for a yes/no answer, or null. */
function parseYesNo(text) {
  const tokens = tokenise(normalise(text));
  let first = null;
  let yes = 0;
  let no = 0;
  for (const t of tokens) {
    if (YES.has(t)) {
      yes += 1;
      if (first === null) first = true;
    } else if (NO.has(t)) {
      no += 1;
      if (first === null) first = false;
    }
  }
  if (yes + no === 0) return null;
  const mixed = yes > 0 && no > 0;
  return { value: first, confidence: mixed ? 0.5 : 0.95 };
}

function validate(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    if (k === 'days' && !(v.value >= 0 && v.value <= 120)) continue;
    if (k === 'age_months' && !(v.value >= 0 && v.value <= 216)) continue;
    out[k] = v;
  }
  return out;
}

function extract(text, opts = {}) {
  const expecting = opts.expecting || 'free';
  const norm = normalise(text);
  const tokens = tokenise(norm);
  const result = {
    lang: detectLang(text, tokens),
    fields: {},
    emergency: isEmergency(text),
    languageCommand: languageCommand(tokens),
    tokens,
  };
  if (tokens.length === 0) return result;

  const set = (field, value, confidence) => {
    const cur = result.fields[field];
    if (!cur || cur.confidence < confidence) result.fields[field] = { value, confidence };
  };

  extractQuantities(tokens, expecting, set);
  extractFlags(tokens, set);

  if (BOOLEAN_FIELDS.has(expecting) && !result.fields[expecting]) {
    const yn = parseYesNo(text);
    if (yn) set(expecting, yn.value, yn.confidence);
  }

  result.fields = validate(result.fields);
  return result;
}

module.exports = { extract, parseYesNo, normalise, tokenise, detectLang, BOOLEAN_FIELDS, NUMERIC_FIELDS };
