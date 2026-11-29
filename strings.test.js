'use strict';
const assert = require('node:assert/strict');
const { S, FAQ, FAQ_ORDER, SPOKEN_KEYS, LANG_LIST, ACTION_LABEL, t } = require('./strings');
const scripts = require('./scripts.json').scripts;
let passed = 0;
const test = (n, f) => { f(); passed++; console.log('  ok  ' + n); };

// Latin words allowed inside Hindi/Gujarati text (brand names, units, things people must recognise on screen).
const ALLOWED = new Set(['ors', 'chrome', 'safari', 'mac', 'english', 'asha', 'mera', 'sathi', 'google', 'javascript', 'mg', 'https', 'localhost', 'app', 'ok', 'demo', 'ai']);
const latinWords = (s) => (s.replace(/\{\w+\}/g, '').match(/[A-Za-z]{2,}/g) || []).map((w) => w.toLowerCase());

console.log('Strings');
test('every entry has hindi, gujarati and english, none empty', () => {
  for (const [k, v] of Object.entries(S)) {
    assert.equal(v.length, 3, k + ' must have 3 languages');
    v.forEach((x, i) => assert.ok(typeof x === 'string' && x.trim().length > 0, k + '[' + LANG_LIST[i] + '] is empty'));
  }
});
test('placeholders match across languages ({n}, {lang}, {total}...)', () => {
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k, v] of Object.entries(S)) assert.equal(ph(v[0]), ph(v[2]), k + ' hi vs en');
  for (const [k, v] of Object.entries(S)) assert.equal(ph(v[1]), ph(v[2]), k + ' gu vs en');
});
test('Hindi and Gujarati text does not leak English words', () => {
  const leaks = [];
  for (const [k, v] of Object.entries(S)) for (const i of [0, 1]) for (const w of latinWords(v[i])) if (!ALLOWED.has(w)) leaks.push(k + '[' + LANG_LIST[i] + ']: ' + w);
  assert.deepEqual(leaks, []);
});
test('Gujarati text contains Gujarati script, Hindi contains Devanagari (no cross-contamination)', () => {
  const bad = [];
  const gu = /[\u0A80-\u0AFF]/, hi = /[\u0900-\u097F]/;
  for (const [k, v] of Object.entries(S)) {
    if (/^(brandSub|noscript)$/.test(k)) continue;
    if (hi.test(v[1]) && !/हिन्दी/.test(v[1]) && !/हिंदी/.test(v[1])) bad.push(k + ' gu contains Devanagari');
    if (gu.test(v[0]) && !/ગુજરાતી/.test(v[0])) bad.push(k + ' hi contains Gujarati');
  }
  assert.deepEqual(bad, []);
});
test('every FAQ has a question and the same number of steps in each language', () => {
  for (const id of FAQ_ORDER) {
    const f = FAQ[id];
    assert.ok(f, id);
    assert.equal(f.q.length, 3);
    assert.equal(f.steps.length, 3);
    assert.equal(f.steps[0].length, f.steps[1].length, id + ' hi/gu step count');
    assert.equal(f.steps[0].length, f.steps[2].length, id + ' hi/en step count');
    if (f.action) assert.ok(ACTION_LABEL[f.action], id + ' action label');
  }
  assert.equal(Object.keys(FAQ).length, FAQ_ORDER.length);
});
test('FAQ answers do not leak English into Hindi/Gujarati either', () => {
  const leaks = [];
  for (const id of FAQ_ORDER) for (const i of [0, 1]) for (const s of FAQ[id].steps[i].concat(FAQ[id].q[i])) for (const w of latinWords(s)) if (!ALLOWED.has(w)) leaks.push(id + ': ' + w);
  assert.deepEqual(leaks, []);
});
test('spoken keys all exist', () => { for (const k of SPOKEN_KEYS) assert.ok(S[k], 'missing spoken key ' + k); });
test('scripts.json (medical wording) is complete in all three languages too', () => {
  for (const [k, v] of Object.entries(scripts)) for (const l of LANG_LIST) assert.ok(v[l] && (Array.isArray(v[l]) ? v[l].length : v[l].trim().length), k + '/' + l);
});
test('scripts do not promise things the prototype cannot do (no alerting, no callbacks)', () => {
  const all = JSON.stringify(scripts);
  assert.ok(!/खबर कर रही हूँ|खबर भेज दी|જાણ કરું છું|જાણ કરી દીધી|I am informing|has been informed|I will ask again|मैं फिर पूछूँगी|હું ફરી પૂછીશ/.test(all), 'a script still claims an alert or a call-back');
});
test('t() substitutes variables and falls back safely', () => {
  assert.equal(t('progress', 'gu', { n: 2, total: 4 }), 'સવાલ 2 / 4');
  assert.equal(t('nope_missing_key', 'hi'), 'nope_missing_key');
});
console.log('\nAll ' + passed + ' string tests passed.');
