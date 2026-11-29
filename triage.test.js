'use strict';
const assert = require('node:assert/strict');
const {
  triage,
  nextQuestion,
  zincFor,
  applyExtraction,
  confirmReadback,
  isEmergency,
} = require('./triage');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

// A child with no danger signs, all required answers given.
const calm = { danger_sign: false, blood: false, vomiting_everything: false, age_months: 14, days: 2 };

console.log('Triage rules');

test('no danger signs, 2 days, no fever -> green, 20 mg zinc', () => {
  const r = triage(calm);
  assert.equal(r.level, 'green');
  assert.equal(r.zinc.mg, 20);
});

test('fever -> yellow', () => {
  assert.equal(triage({ ...calm, fever: true }).level, 'yellow');
});

test('3 days -> yellow', () => {
  assert.equal(triage({ ...calm, days: 3 }).level, 'yellow');
});

test('14 days -> red (persistent diarrhoea)', () => {
  const r = triage({ ...calm, days: 14 });
  assert.equal(r.level, 'red');
  assert.ok(r.reasons.includes('R7_diarrhoea_14_days_or_more'));
});

test('blood in stool -> red', () => {
  assert.equal(triage({ ...calm, blood: true }).level, 'red');
});

test('cannot drink / very sleepy -> red', () => {
  assert.equal(triage({ ...calm, danger_sign: true }).level, 'red');
});

test('vomiting everything -> red', () => {
  assert.equal(triage({ ...calm, vomiting_everything: true }).level, 'red');
});

test('under 2 months -> red, no zinc', () => {
  const r = triage({ ...calm, age_months: 1 });
  assert.equal(r.level, 'red');
  assert.equal(r.zinc, null);
});

test('volunteered no_urine_6h or sunken_eyes -> red', () => {
  assert.equal(triage({ ...calm, no_urine_6h: true }).level, 'red');
  assert.equal(triage({ ...calm, sunken_eyes: true }).level, 'red');
});

test('red fires immediately, even with everything else unknown', () => {
  const r = triage({ danger_sign: true });
  assert.equal(r.level, 'red');
});

console.log('Questions');

test('empty state asks the danger question first', () => {
  assert.equal(nextQuestion({}), 'danger_sign');
  assert.equal(triage({}).next, 'danger_sign');
});

test('one sentence fills fields; only missing ones are asked', () => {
  // "bachcha do din se patla potty kar raha hai, thoda bukhar hai"
  const { state } = applyExtraction({}, {
    days: { value: 2, confidence: 0.93 },
    fever: { value: true, confidence: 0.88 },
  });
  const r = triage(state);
  assert.equal(r.level, 'ask');
  assert.equal(r.next, 'danger_sign');
  // answer the rest, with no danger signs -> yellow because of fever
  const done = { ...state, danger_sign: false, blood: false, vomiting_everything: false, age_months: 9 };
  assert.equal(triage(done).level, 'yellow');
});

test('never needs more than 5 questions', () => {
  let state = {};
  let asked = 0;
  while (triage(state).level === 'ask') {
    state = { ...state, [triage(state).next]: triage(state).next === 'age_months' || triage(state).next === 'days' ? 2 : false };
    asked += 1;
    assert.ok(asked <= 5, 'asked more than 5 questions');
  }
  assert.equal(asked, 5);
});

console.log('Noise and misheard input');

test('low-confidence value is not accepted; it is read back', () => {
  const { state, readback } = applyExtraction({}, {
    days: { value: 3, confidence: 0.55 },
    blood: { value: false, confidence: 0.95 },
  });
  assert.equal(state.days, undefined);
  assert.equal(state.blood, false);
  assert.deepEqual(readback.map((x) => x.field), ['days']);
});

test('read-back "yes" accepts the value, "no" does not', () => {
  assert.equal(confirmReadback({}, 'days', 3, true).days, 3);
  assert.equal(confirmReadback({}, 'days', 3, false).days, undefined);
});

test('emergency words in Hindi, Gujarati and English', () => {
  assert.ok(isEmergency('madad karo'));
  assert.ok(isEmergency('बच्चे को बचाओ'));
  assert.ok(isEmergency('મદદ કરો'));
  assert.ok(isEmergency('call 108'));
  assert.ok(!isEmergency('do din se dast'));
});

console.log('Zinc by age');

test('half tablet 2-6 months, one tablet 6 months-5 years, none outside', () => {
  assert.equal(zincFor(1), null);
  assert.equal(zincFor(2).tablet, 'half');
  assert.equal(zincFor(5).mg, 10);
  assert.equal(zincFor(6).tablet, 'one');
  assert.equal(zincFor(59).mg, 20);
  assert.equal(zincFor(60), null);
});

console.log('\nAll ' + passed + ' tests passed.');
