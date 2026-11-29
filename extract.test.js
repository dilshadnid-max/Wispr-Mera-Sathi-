'use strict';
const assert = require('node:assert/strict');
const { extract, parseYesNo } = require('./extract');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}
const val = (r, f) => (r.fields[f] ? r.fields[f].value : undefined);

console.log('Quantities');

test('Hindi: do din se ... bukhar -> days 2, fever true', () => {
  const r = extract('बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है');
  assert.equal(val(r, 'days'), 2);
  assert.equal(val(r, 'fever'), true);
  assert.equal(r.lang, 'hi');
});

test('Gujarati: ત્રણ દિવસથી -> days 3, language gu', () => {
  const r = extract('બાળકને ત્રણ દિવસથી ઝાડા થાય છે');
  assert.equal(val(r, 'days'), 3);
  assert.equal(r.lang, 'gu');
});

test('Hinglish: 8 mahine ka + kal se + khoon nahi', () => {
  const r = extract('mera bachcha 8 mahine ka hai, kal se dast ho rahe hain, khoon nahi hai');
  assert.equal(val(r, 'age_months'), 8);
  assert.equal(val(r, 'days'), 1);
  assert.ok(r.fields.days.confidence < 0.7, 'kal se must be read back');
  assert.equal(val(r, 'blood'), false);
  assert.equal(r.lang, 'hi');
});

test('English: baby 6 months old, 3 days of loose motions, no blood', () => {
  const r = extract('my baby is 6 months old and has had loose motions for 3 days, no blood');
  assert.equal(val(r, 'age_months'), 6);
  assert.equal(val(r, 'days'), 3);
  assert.equal(val(r, 'blood'), false);
  assert.equal(r.lang, 'en');
});

test('Devanagari digits and "ek saal" = 12 months', () => {
  assert.equal(val(extract('३ दिन से दस्त', {}), 'days'), 3);
  assert.equal(val(extract('एक साल का है', { expecting: 'age_months' }), 'age_months'), 12);
});

test('"dedh saal" = 18 months', () => {
  assert.equal(val(extract('dedh saal ka bachcha', { expecting: 'age_months' }), 'age_months'), 18);
});

test('"do din ka bachcha" is a 2-day-old baby, not 2 days of diarrhoea', () => {
  const r = extract('do din ka bachcha hai');
  assert.ok(val(r, 'age_months') < 2);
  assert.equal(val(r, 'days'), undefined);
});

test('weeks: ek hafta = 7 days', () => {
  assert.equal(val(extract('ek hafta se dast', {}), 'days'), 7);
});

test('bare number answers', () => {
  assert.equal(val(extract('teen', { expecting: 'days' }), 'days'), 3);
  assert.equal(val(extract('नौ', { expecting: 'age_months' }), 'age_months'), 9);
  // a bare "1" for age could mean one year, so it must be read back
  assert.ok(extract('ek', { expecting: 'age_months' }).fields.age_months.confidence < 0.7);
});

test('nonsense numbers are dropped', () => {
  assert.equal(val(extract('999 din se', {}), 'days'), undefined);
});

console.log('Negation and flags');

test('khoon nahi hai, bukhar hai -> blood false, fever true', () => {
  const r = extract('khoon nahi hai bukhar hai');
  assert.equal(val(r, 'blood'), false);
  assert.equal(val(r, 'fever'), true);
});

test('bukhar hai khoon nahi hai -> negation does not leak backwards', () => {
  const r = extract('bukhar hai khoon nahi hai');
  assert.equal(val(r, 'fever'), true);
  assert.equal(val(r, 'blood'), false);
});

test('blood in stool, Hindi / Gujarati / English', () => {
  assert.equal(val(extract('पॉटी में खून आ रहा है'), 'blood'), true);
  assert.equal(val(extract('ઝાડામાં લોહી આવે છે'), 'blood'), true);
  assert.equal(val(extract('there is blood in the stool'), 'blood'), true);
});

test('cannot drink -> danger sign (Hindi, Hinglish, Gujarati)', () => {
  assert.equal(val(extract('बच्चा पानी नहीं पी रहा'), 'danger_sign'), true);
  assert.equal(val(extract('doodh nahi pee raha'), 'danger_sign'), true);
  assert.equal(val(extract('બાળક પાણી પીતું નથી'), 'danger_sign'), true);
});

test('very sleepy -> danger sign, but "sust nahi" never sets danger false', () => {
  assert.equal(val(extract('bachcha bahut sust hai'), 'danger_sign'), true);
  assert.equal(val(extract('bachcha sust nahi hai'), 'danger_sign'), undefined);
});

test('vomits everything vs plain vomiting', () => {
  assert.equal(val(extract('sab kuch ulti kar deta hai'), 'vomiting_everything'), true);
  assert.equal(val(extract('ulti ho rahi hai'), 'vomiting_everything'), undefined);
  assert.equal(val(extract('ulti nahi ho rahi'), 'vomiting_everything'), false);
});

test('no urine volunteered -> no_urine_6h true', () => {
  assert.equal(val(extract('peshab nahi kiya'), 'no_urine_6h'), true);
});

console.log('Yes / no answers');

test('yes and no in four scripts', () => {
  assert.equal(parseYesNo('हाँ').value, true);
  assert.equal(parseYesNo('नहीं').value, false);
  assert.equal(parseYesNo('હા').value, true);
  assert.equal(parseYesNo('ના').value, false);
  assert.equal(parseYesNo('haan ji').value, true);
  assert.equal(parseYesNo('nahi').value, false);
  assert.equal(parseYesNo('yes').value, true);
});

test('"haan nahi" is ambiguous -> low confidence', () => {
  assert.ok(parseYesNo('haan nahi').confidence < 0.7);
});

test('answer to the expected boolean question', () => {
  assert.equal(val(extract('nahi', { expecting: 'blood' }), 'blood'), false);
  assert.equal(val(extract('haan', { expecting: 'danger_sign' }), 'danger_sign'), true);
});

console.log('Commands and emergencies');

test('language commands', () => {
  assert.equal(extract('gujarati').languageCommand, 'gu');
  assert.equal(extract('ગુજરાતી બોલો').languageCommand, 'gu');
  assert.equal(extract('हिंदी').languageCommand, 'hi');
  assert.equal(extract('english please').languageCommand, 'en');
  assert.equal(extract('mera bachcha do din se bimar hai').languageCommand, null);
});

test('emergency words', () => {
  assert.equal(extract('madad karo').emergency, true);
  assert.equal(extract('मदद').emergency, true);
  assert.equal(extract('do din se dast').emergency, false);
});

test('empty text is safe', () => {
  const r = extract('');
  assert.deepEqual(r.fields, {});
});

console.log('\nAll ' + passed + ' extractor tests passed.');
