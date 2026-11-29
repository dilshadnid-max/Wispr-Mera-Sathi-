'use strict';
/**
 * Pure case-record helpers shared by the Node store and the browser store.
 * A case holds ONLY: id, time, language, outcome, reasons, age band, days, a few flags.
 * It never holds what the mother said (no transcripts, audio, names or phone numbers).
 */

function uid() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID().slice(0, 8);
  } catch (_) { /* fall through */ }
  return Math.random().toString(36).slice(2, 10);
}

function ageBand(ageMonths) {
  if (ageMonths === undefined || ageMonths === null) return 'unknown';
  if (ageMonths < 2) return 'under 2 months';
  if (ageMonths < 6) return '2-6 months';
  if (ageMonths < 12) return '6-12 months';
  if (ageMonths < 24) return '1-2 years';
  if (ageMonths < 60) return '2-5 years';
  return 'over 5 years';
}

const REASON_LABELS = {
  R1_age_under_2_months: 'under 2 months',
  R2_danger_sign: 'cannot drink / very sleepy',
  R3_blood_in_stool: 'blood in stool',
  R4_vomiting_everything: 'vomiting everything',
  R5_no_urine_6h: 'no urine for 6 hours',
  R6_sunken_eyes: 'sunken eyes',
  R7_diarrhoea_14_days_or_more: 'diarrhoea 14+ days',
  Y1_fever: 'fever',
  Y2_three_or_more_days: '3+ days',
  EMERGENCY_KEYWORD: 'emergency word spoken',
  FOLLOWUP_WORSE: 'worse at 4-hour check',
  UNCLEAR_NEEDS_HUMAN: 'could not understand, needs a person',
  OUT_OF_SCOPE_AGE: 'child over 5 years',
};

function summary(level, state, reasons) {
  const age = ageBand(state.age_months);
  const bits = [level === 'unclear' ? 'NEEDS A PERSON' : level.toUpperCase(), age === 'unknown' ? 'age not given' : age];
  if (state.days !== undefined && state.days !== null) bits.push(state.days === 1 ? '1 day' : state.days + ' days');
  const why = reasons.map((r) => REASON_LABELS[r] || r);
  if (why.length) bits.push(why.join(', '));
  return bits.join(' · ');
}

function buildCase(session, level, reasons) {
  const now = new Date().toISOString();
  return {
    id: uid(),
    createdAt: now,
    updatedAt: now,
    lang: session.lang,
    level,
    reasons,
    ageBand: ageBand(session.state.age_months),
    days: session.state.days ?? null,
    flags: {
      blood: session.state.blood ?? null,
      fever: session.state.fever ?? null,
      vomiting_everything: session.state.vomiting_everything ?? null,
      danger_sign: session.state.danger_sign ?? null,
    },
    summary: summary(level, session.state, reasons),
    followup: null,
    visited: false,
  };
}

module.exports = { uid, ageBand, REASON_LABELS, summary, buildCase };
