'use strict';
/**
 * Mera Saathi triage engine.
 *
 * The LLM only turns speech into structured fields. Everything in this file is
 * plain, deterministic code driven by rules.json. No model output ever decides
 * red / yellow / green.
 *
 * State is a plain object, e.g. { danger_sign: false, blood: false, age_months: 14 }.
 * A field that is undefined or null means "not known yet".
 */

const rules = require('./rules.json');

// ---------- rule evaluation (three-valued: true / false / null = unknown) ----------

function evalLeaf(when, state) {
  const v = state[when.field];
  if (v === undefined || v === null) return null;
  switch (when.op) {
    case '==': return v === when.value;
    case '<': return v < when.value;
    case '>=': return v >= when.value;
    default: throw new Error('Unknown operator: ' + when.op);
  }
}

function firedRules(list, state) {
  return list.filter((r) => evalLeaf(r.when, state) === true).map((r) => r.id);
}

// ---------- questions ----------

function isMissing(state, field) {
  return state[field] === undefined || state[field] === null;
}

/** Next required field she has not answered yet, or null. */
function nextQuestion(state) {
  for (const field of rules.question_order) {
    if (isMissing(state, field)) return field;
  }
  return null;
}

// ---------- zinc ----------

/** Zinc entry for an age in months, or null (under 2 months or over 5 years). */
function zincFor(ageMonths) {
  if (ageMonths === undefined || ageMonths === null) return null;
  return (
    rules.zinc.find((z) => ageMonths >= z.min_months && ageMonths < z.max_months) || null
  );
}

// ---------- triage ----------

/**
 * Returns { level, reasons, next, zinc }.
 *  level: 'red' | 'yellow' | 'green' | 'ask'
 *  - red is returned as soon as ANY red rule fires, even if other fields are unknown
 *    (the sickest children get the fastest path).
 *  - 'ask' means a required field is still missing; `next` says which.
 */
function triage(state) {
  const red = firedRules(rules.red, state);
  if (red.length > 0) {
    return { level: 'red', reasons: red, next: null, zinc: null };
  }

  const next = nextQuestion(state);
  if (next !== null) {
    return { level: 'ask', reasons: [], next, zinc: null };
  }

  const yellow = firedRules(rules.yellow, state);
  const zinc = zincFor(state.age_months);
  if (yellow.length > 0) {
    return { level: 'yellow', reasons: yellow, next: null, zinc };
  }
  return { level: 'green', reasons: [], next: null, zinc };
}

// ---------- LLM extraction handling ----------

/**
 * extraction: { field: { value, confidence } }  (what the LLM returns)
 * Fields at or above the confidence threshold are accepted into state.
 * The rest come back in `readback` so the app asks "Maine suna X. Sahi hai?"
 */
function applyExtraction(state, extraction, threshold = rules.confidence_threshold) {
  const next = { ...state };
  const readback = [];
  for (const [field, item] of Object.entries(extraction)) {
    if (!item || item.value === undefined || item.value === null) continue;
    if (item.confidence >= threshold) next[field] = item.value;
    else readback.push({ field, value: item.value, confidence: item.confidence });
  }
  return { state: next, readback };
}

/** Apply her yes/no answer to a read-back question. */
function confirmReadback(state, field, value, saidYes) {
  return saidYes ? { ...state, [field]: value } : state;
}

// ---------- emergency words ----------

function isEmergency(text) {
  if (!text) return false;
  const t = String(text).toLowerCase();
  return rules.emergency_keywords.some((k) => t.includes(k.toLowerCase()));
}

module.exports = {
  triage,
  nextQuestion,
  zincFor,
  applyExtraction,
  confirmReadback,
  isEmergency,
};
