'use strict';
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:os').tmpdir() + '/mera-saathi-test-' + process.pid;
const dialog = require('./dialog');
const store = require('./store');
const scripts = require('./scripts.json').scripts;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

const said = (r, key) => r.say.some((s) => s.key === key);
const textOf = (key, lang) => scripts[key][lang];

function newSession(lang = 'hi') {
  const s = dialog.createSession(lang);
  dialog.begin(s);
  return s;
}

console.log('Happy paths');

test('Hindi: one sentence, then 4 answers -> yellow (fever), full-tablet zinc, ORS steps, case recorded', () => {
  const s = newSession();
  let r = dialog.turn(s, { text: 'बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है' });
  assert.equal(s.state.days, 2);
  assert.equal(s.state.fever, true);
  assert.equal(r.ui.expecting, 'danger_sign');
  assert.equal(r.say[0].text, textOf('q_danger_sign', 'hi'));
  assert.equal(r.ui.buttons.kind, 'yesno');

  r = dialog.turn(s, { text: 'नहीं' });
  assert.equal(r.ui.expecting, 'blood');
  r = dialog.turn(s, { text: 'नहीं' });
  assert.equal(r.ui.expecting, 'vomiting_everything');
  r = dialog.turn(s, { text: 'नहीं' });
  assert.equal(r.ui.expecting, 'age_months');
  assert.equal(r.ui.buttons.kind, 'number');
  r = dialog.turn(s, { text: 'आठ महीने' });

  assert.equal(r.ui.level, 'yellow');
  assert.ok(said(r, 'result_yellow'));
  assert.equal(r.ui.steps.length, 5);
  assert.equal(r.ui.zinc.mg, 20);
  assert.ok(said(r, 'zinc_dose_full'));
  assert.ok(said(r, 'danger_watch'));
  assert.ok(r.ui.caseId);
  assert.equal(store.listCases().find((c) => c.id === r.ui.caseId).level, 'yellow');
});

test('green path: no danger, 1 day, no fever, 5 months -> half-tablet zinc', () => {
  const s = newSession();
  dialog.turn(s, { text: 'ek din se dast hai' }); // days=1 at 0.6? ("ek din se") -> days 1 explicit
  let r;
  while (!['result'].includes(s.phase)) {
    const f = s.expecting;
    if (f === 'age_months') r = dialog.turn(s, { text: '5 mahine' });
    else if (f === 'days') r = dialog.turn(s, { text: 'ek din' });
    else r = dialog.turn(s, { text: 'nahi' });
    if (s.pending) r = dialog.turn(s, { text: 'haan' });
  }
  assert.equal(r.ui.level, 'green');
  assert.ok(said(r, 'zinc_dose_half'));
});

test('Gujarati end to end, replies come back in Gujarati', () => {
  const s = newSession('hi');
  let r = dialog.turn(s, { text: 'બાળકને ત્રણ દિવસથી ઝાડા થાય છે' });
  assert.equal(s.lang, 'gu');
  assert.equal(r.say[0].text, textOf('q_danger_sign', 'gu'));
  dialog.turn(s, { text: 'ના' });
  dialog.turn(s, { text: 'ના' });
  dialog.turn(s, { text: 'ના' });
  r = dialog.turn(s, { text: 'નવ મહિના' });
  assert.equal(r.ui.level, 'yellow'); // 3 days
  assert.ok(r.say.some((x) => x.text === textOf('result_yellow', 'gu')));
});

test('Hinglish: "kal se" is read back, "haan" confirms, age + blood taken from the same sentence', () => {
  const s = newSession('en');
  let r = dialog.turn(s, { text: 'mera bachcha 8 mahine ka hai, kal se dast ho rahe hain, khoon nahi hai' });
  assert.equal(s.lang, 'hi');
  assert.equal(s.state.age_months, 8);
  assert.equal(s.state.blood, false);
  assert.deepEqual(s.pending, { field: 'days', value: 1 });
  assert.ok(said(r, 'readback'));
  r = dialog.turn(s, { text: 'haan' });
  assert.equal(s.state.days, 1);
  assert.equal(r.ui.expecting, 'danger_sign');
});

console.log('Red paths');

test('blood in stool -> red, 108 + facility actions, ASHA alert, case recorded', () => {
  const s = newSession();
  dialog.turn(s, { text: 'दो दिन से दस्त' });
  dialog.turn(s, { text: 'नहीं' });
  const r = dialog.turn(s, { text: 'हाँ' });
  assert.equal(r.ui.level, 'red');
  assert.ok(said(r, 'result_red'));
  assert.ok(said(r, 'asha_alert_sent'));
  assert.equal(r.ui.actions.call108, true);
  assert.equal(r.ui.buttons, null);
});

test('very first sentence with a danger sign goes straight to red, no questions', () => {
  const s = newSession();
  const r = dialog.turn(s, { text: 'बच्चा पानी नहीं पी रहा और दस्त हो रहे हैं' });
  assert.equal(r.ui.level, 'red');
});

test('emergency word at any time -> red with acknowledgement', () => {
  const s = newSession();
  dialog.turn(s, { text: 'दो दिन से दस्त' });
  const r = dialog.turn(s, { text: 'madad karo' });
  assert.equal(r.ui.level, 'red');
  assert.equal(r.say[0].key, 'emergency_ack');
});

test('baby under 2 months -> red', () => {
  const s = newSession();
  dialog.turn(s, { text: 'dast hai' });
  dialog.turn(s, { answer: { field: 'danger_sign', value: false } });
  dialog.turn(s, { answer: { field: 'blood', value: false } });
  dialog.turn(s, { answer: { field: 'vomiting_everything', value: false } });
  const r = dialog.turn(s, { text: 'ek mahine ka' });
  // "ek mahine" = 1 month -> red
  assert.equal(r.ui.level, 'red');
});

console.log('Noise, silence and misheard input');

test('low speech-confidence on a number -> read back instead of trusting it', () => {
  const s = newSession();
  let r = dialog.turn(s, { text: 'બાળકને ત્રણ દિવસથી ઝાડા થાય છે', sttConfidence: 0.3 });
  assert.equal(s.state.days, undefined);
  assert.ok(said(r, 'readback'));
  assert.ok(r.say[0].text.includes('3'));
  assert.equal(r.ui.buttons.field, 'readback');
  r = dialog.turn(s, { text: 'હા' });
  assert.equal(s.state.days, 3);
});

test('read-back "no" then she restates -> new value accepted', () => {
  const s = newSession();
  dialog.turn(s, { text: 'three days of loose motions', sttConfidence: 0.3 });
  assert.ok(s.pending);
  dialog.turn(s, { text: 'no, five days' });
  assert.equal(s.state.days, 5);
});

test('no answer: noise line, then buttons line, then hand-off to a human', () => {
  const s = newSession();
  dialog.turn(s, { text: 'dast hai' });
  assert.equal(s.expecting, 'danger_sign');
  let r = dialog.turn(s, { text: 'blah blah' });
  assert.ok(said(r, 'noise'));
  r = dialog.turn(s, { text: 'xyz' });
  assert.ok(said(r, 'use_buttons'));
  r = dialog.turn(s, { text: 'qqq' });
  assert.ok(said(r, 'handoff_human'));
  assert.equal(r.ui.escalate, true);
  r = dialog.turn(s, { escalate: true });
  assert.equal(r.ui.level, 'unclear');
  assert.ok(said(r, 'asha_alert_sent'));
});

test('silence on the first turn: "I am listening", then it simply starts asking', () => {
  const s = newSession();
  let r = dialog.turn(s, { text: '' });
  assert.ok(said(r, 'silence'));
  r = dialog.turn(s, { text: '' });
  assert.equal(r.ui.expecting, 'danger_sign');
});

test('tap buttons work without any speech', () => {
  const s = newSession();
  dialog.turn(s, { answer: { field: 'danger_sign', value: false } });
  dialog.turn(s, { answer: { field: 'blood', value: false } });
  dialog.turn(s, { answer: { field: 'vomiting_everything', value: false } });
  dialog.turn(s, { answer: { field: 'age_months', value: 14 } });
  const r = dialog.turn(s, { answer: { field: 'days', value: 2 } });
  assert.equal(r.ui.level, 'green');
});

test('"answer with taps instead" skips the narrative and asks the first question', () => {
  const s = newSession();
  const r = dialog.turn(s, { startQuestions: true });
  assert.equal(r.ui.expecting, 'danger_sign');
  assert.equal(r.ui.buttons.kind, 'yesno');
  assert.equal(r.say[0].text, textOf('q_danger_sign', 'hi'));
});

console.log('Language switching');

test('saying a language name switches and repeats the question', () => {
  const s = newSession();
  dialog.turn(s, { text: 'दो दिन से दस्त' });
  const r = dialog.turn(s, { text: 'gujarati' });
  assert.equal(s.lang, 'gu');
  assert.equal(r.say[0].text, textOf('q_danger_sign', 'gu'));
});

test('language chip (setLang) works too', () => {
  const s = newSession();
  const r = dialog.turn(s, { setLang: 'en' });
  assert.equal(r.ui.lang, 'en');
});

console.log('4-hour follow-up');

test('better -> closed; worse -> red', () => {
  const a = newSession();
  dialog.turn(a, { text: 'do din se dast, bukhar hai' });
  for (const f of ['danger_sign', 'blood', 'vomiting_everything']) dialog.turn(a, { answer: { field: f, value: false } });
  dialog.turn(a, { answer: { field: 'age_months', value: 10 } });
  assert.equal(a.level, 'yellow');
  let r = dialog.followup(a);
  assert.ok(said(r, 'followup_4h'));
  r = dialog.turn(a, { text: 'haan' });
  assert.ok(said(r, 'followup_better'));
  assert.equal(store.listCases().find((c) => c.id === a.caseId).followup, 'better');

  const b = newSession();
  dialog.turn(b, { text: 'do din se dast, bukhar hai' });
  for (const f of ['danger_sign', 'blood', 'vomiting_everything']) dialog.turn(b, { answer: { field: f, value: false } });
  dialog.turn(b, { answer: { field: 'age_months', value: 10 } });
  dialog.followup(b);
  r = dialog.turn(b, { text: 'nahi' });
  assert.equal(r.ui.level, 'red');
  assert.equal(store.listCases().find((c) => c.id === b.caseId).level, 'red');
});

console.log('Privacy');

test('case records hold no transcripts, names or phone numbers', () => {
  const s = newSession();
  dialog.turn(s, { text: 'मेरा नाम सीता है, फोन 9876543210, दो दिन से दस्त हैं' });
  const all = JSON.stringify(store.listCases());
  assert.ok(!all.includes('सीता'));
  assert.ok(!all.includes('9876543210'));
});

test('every spoken key used by the dialog exists in all three languages', () => {
  for (const lang of dialog.LANGS) {
    for (const key of Object.keys(scripts)) {
      assert.ok(scripts[key][lang], key + '/' + lang);
    }
  }
});

console.log('\nAll ' + passed + ' dialog tests passed.');
