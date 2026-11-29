'use strict';
/**
 * Mera Saathi dialog manager.
 *
 *   speech text  ->  extract.js  ->  state  ->  triage.js (rules)  ->  scripts.json (approved wording)
 *
 * Nothing here improvises medical wording: every spoken line is a key in scripts.json,
 * and every outcome comes from rules.json. Sessions hold only the structured answers.
 */

const scriptsFile = require('./scripts.json');
const rules = require('./rules.json');
const { triage, applyExtraction } = require('./triage');
const { extract, parseYesNo, BOOLEAN_FIELDS } = require('./extract');
const store = require('./store');
const { uid } = require('./cases');

const SCRIPTS = scriptsFile.scripts;
const LANGS = Object.keys(scriptsFile.languages);
const KNOWN_FIELDS = new Set([...rules.required_fields, ...rules.optional_fields]);
const OUT_OF_SCOPE_MONTHS = 60;

// ---------- wording ----------

function render(key, lang, vars = {}) {
  const entry = SCRIPTS[key];
  if (!entry) throw new Error('Missing script key: ' + key);
  let s = entry[lang] !== undefined ? entry[lang] : entry.hi;
  if (Array.isArray(s)) s = s.join(' ');
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : '{' + k + '}'));
}

const UNIT_WORDS = {
  months: { hi: 'महीने', gu: 'મહિના', en: 'months' },
  years: { hi: 'साल', gu: 'વર્ષ', en: 'years' },
  days: { hi: 'दिन', gu: 'દિવસ', en: 'days' },
};

function formatValue(field, value, lang) {
  if (field === 'age_months') {
    if (value >= 24 && value % 12 === 0) return value / 12 + ' ' + UNIT_WORDS.years[lang];
    return value + ' ' + UNIT_WORDS.months[lang];
  }
  if (field === 'days') return value + ' ' + UNIT_WORDS.days[lang];
  return String(value);
}

// ---------- session ----------

function createSession(lang = 'hi', opts = {}) {
  return {
    autoDetect: opts.autoDetect !== false, // the web app passes false: her chosen language is never overridden
    id: uid(),
    createdAt: Date.now(),
    lang: LANGS.includes(lang) ? lang : 'hi',
    phase: 'collect', // collect | result | followup | closed
    expecting: 'free', // 'free' | a field name | 'better'
    state: {},
    pending: null, // { field, value } waiting for a yes/no read-back
    failures: {},
    freeSilence: 0,
    turns: 0,
    level: null,
    caseId: null,
  };
}

/**
 * Rebuild just enough of a session from a SAVED case to run the 4-hour check on it later
 * (after the page was closed and reopened). Only the case record is needed; nothing she said.
 */
function resumeSession(c, lang) {
  const s = createSession(lang || c.lang, { autoDetect: false });
  s.state = { days: c.days === null ? undefined : c.days };
  if (c.flags) for (const [k, v] of Object.entries(c.flags)) if (v !== null && v !== undefined) s.state[k] = v;
  s.phase = 'result';
  s.level = c.level;
  s.caseId = c.id;
  s.expecting = null;
  return s;
}

function makeOut() {
  return { say: [], ui: { steps: null, zinc: null, actions: null, escalate: false } };
}

function say(session, out, key, vars) {
  out.say.push({ key, text: render(key, session.lang, vars) });
}

// ---------- buttons shown as a tap fallback (always visible: faster for low-literacy users) ----------

const AGE_OPTIONS = [1, 3, 6, 9, 12, 18, 24, 36, 48];
const DAY_OPTIONS = [1, 2, 3, 4, 5, 7, 10, 14];

function buttonsFor(session) {
  if (session.phase === 'result' || session.phase === 'closed') return null;
  if (session.pending) return { kind: 'yesno', field: 'readback' };
  const e = session.expecting;
  if (e === 'better') return { kind: 'yesno', field: 'better' };
  if (BOOLEAN_FIELDS.has(e)) return { kind: 'yesno', field: e };
  if (e === 'age_months') {
    return { kind: 'number', field: e, options: AGE_OPTIONS.map((v) => ({ value: v, label: formatValue(e, v, session.lang) })) };
  }
  if (e === 'days') {
    return { kind: 'number', field: e, options: DAY_OPTIONS.map((v) => ({ value: v, label: formatValue(e, v, session.lang) })) };
  }
  return null;
}

function finish(session, out) {
  out.ui.lang = session.lang;
  out.ui.phase = session.phase;
  out.ui.expecting = session.expecting;
  out.ui.level = session.level;
  out.ui.caseId = session.caseId;
  out.ui.buttons = buttonsFor(session);
  return { id: session.id, say: out.say, ui: out.ui };
}

// ---------- asking ----------

function ask(session, out, field) {
  session.expecting = field;
  say(session, out, 'q_' + field);
}

function askAgain(session, out) {
  if (session.pending) {
    say(session, out, 'readback', { value: formatValue(session.pending.field, session.pending.value, session.lang) });
  } else if (session.expecting === 'better') {
    say(session, out, 'followup_4h');
  } else if (session.expecting === 'free') {
    say(session, out, 'greeting');
  } else if (session.expecting === 'age_months' && (session.failures.age_months || 0) > 0) {
    say(session, out, 'ask_age_vague');
  } else if (session.expecting) {
    say(session, out, 'q_' + session.expecting);
  }
}

function fail(session, out, field, wasEmpty) {
  const n = (session.failures[field] = (session.failures[field] || 0) + 1);
  if (n === 1) {
    say(session, out, wasEmpty ? 'silence' : 'noise');
    askAgain(session, out);
  } else if (n === 2) {
    say(session, out, 'use_buttons');
    askAgain(session, out);
  } else {
    say(session, out, 'handoff_human');
    say(session, out, 'call_asha_offer');
    out.ui.escalate = true;
  }
}

// ---------- results ----------

function registerCase(session, level, reasons) {
  if (session._represent) return; // re-presenting a result in another language: never touch the case
  if (session.caseId) {
    store.updateCase(session.caseId, { level, reasons }, session);
  } else {
    session.caseId = store.createCase(session, level, reasons).id;
  }
}

function redResult(session, out, reasons, ackFirst) {
  session.level = 'red';
  session.phase = 'result';
  session.expecting = null;
  session.pending = null;
  if (ackFirst) say(session, out, 'emergency_ack');
  say(session, out, 'result_red');
  registerCase(session, 'red', reasons);
  say(session, out, 'asha_alert_sent');
  out.ui.actions = { call108: true, facility: true };
}

function careResult(session, out, level, reasons, zinc) {
  session.level = level;
  session.phase = 'result';
  session.expecting = null;
  session.pending = null;
  say(session, out, level === 'yellow' ? 'result_yellow' : 'result_green');

  const steps = SCRIPTS.ors_steps[session.lang] || SCRIPTS.ors_steps.hi;
  steps.forEach((t) => out.say.push({ key: 'ors_steps', text: t }));
  out.ui.steps = steps;

  say(session, out, 'zinc_intro');
  if (zinc) {
    say(session, out, zinc.script_key);
    out.ui.zinc = { mg: zinc.mg, tablet: zinc.tablet, days: zinc.days };
  }
  say(session, out, 'feeding');
  say(session, out, 'danger_watch');
  registerCase(session, level, reasons);
  out.ui.actions = { call108: true, facility: true };
}

function escalate(session, out, reason) {
  session.level = 'unclear';
  session.phase = 'result';
  session.expecting = null;
  session.pending = null;
  registerCase(session, 'unclear', [reason || 'UNCLEAR_NEEDS_HUMAN']);
  say(session, out, 'asha_alert_sent');
  out.ui.actions = { call108: true, facility: true };
}

// ---------- public API ----------

function begin(session) {
  const out = makeOut();
  say(session, out, 'greeting');
  say(session, out, 'consent');
  return finish(session, out);
}

function conclude(session, out) {
  const t = triage(session.state);
  if (t.level === 'red') return redResult(session, out, t.reasons, false);
  if (t.level === 'ask') return ask(session, out, t.next);
  if (session.state.age_months >= OUT_OF_SCOPE_MONTHS) {
    session.expecting = null;
    session.escalateReason = 'OUT_OF_SCOPE_AGE';
    say(session, out, 'handoff_human');
    say(session, out, 'call_asha_offer');
    out.ui.escalate = true;
    return undefined;
  }
  return careResult(session, out, t.level, t.reasons, t.zinc);
}

function sttScale(stt) {
  return typeof stt === 'number' ? 0.6 + 0.4 * Math.max(0, Math.min(1, stt)) : 1;
}

function turn(session, input = {}) {
  const out = makeOut();
  session.turns += 1;
  const text = String(input.text || '').trim();
  const scale = sttScale(input.sttConfidence);

  // ---- explicit UI actions ----
  if (input.setLang && LANGS.includes(input.setLang)) {
    session.lang = input.setLang;
    askAgain(session, out);
    return finish(session, out);
  }
  if (input.escalate) {
    escalate(session, out, session.escalateReason);
    return finish(session, out);
  }

  // ---- "answer with taps instead": skip the free-form narrative, go straight to the questions ----
  if (input.startQuestions && session.phase === 'collect' && session.expecting === 'free') {
    conclude(session, out);
    return finish(session, out);
  }

  // ---- after a result: only emergencies and language changes ----
  if (session.phase === 'result' || session.phase === 'closed') {
    const ext = extract(text, { expecting: 'free' });
    if (ext.emergency) say(session, out, 'emergency_ack');
    if (ext.languageCommand) session.lang = ext.languageCommand;
    return finish(session, out);
  }

  // ---- follow-up phase ----
  if (session.phase === 'followup') return followupTurn(session, out, input, text, scale);

  // ---- normal collection ----
  const ext = input.answer
    ? { fields: {}, emergency: false, languageCommand: null, lang: null }
    : extract(text, { expecting: session.expecting });

  if (ext.emergency) {
    redResult(session, out, ['EMERGENCY_KEYWORD'], true);
    return finish(session, out);
  }
  if (ext.languageCommand) {
    session.lang = ext.languageCommand;
    askAgain(session, out);
    return finish(session, out);
  }

  const first = session.expecting === 'free';
  if (first && session.turns === 1 && text && ext.lang && ext.lang !== session.lang && session.autoDetect) session.lang = ext.lang;

  // ---- a pending read-back: "I heard 3 days. Is that right?" ----
  if (session.pending) {
    const p = session.pending;
    const restated = text ? extract(text, { expecting: p.field }).fields[p.field] : null;
    let yn = null;
    if (input.answer && input.answer.field === 'readback') yn = { value: !!input.answer.value, confidence: 1 };
    else if (input.answer && input.answer.field === p.field) yn = { value: true, confidence: 1 };
    else if (text) yn = parseYesNo(text);

    if (input.answer && input.answer.field === p.field) {
      session.state[p.field] = input.answer.value;
      session.pending = null;
    } else if (restated && restated.confidence * scale >= rules.confidence_threshold) {
      // she repeated or corrected the value ("no, five days"): the restated value wins
      session.state[p.field] = restated.value;
      session.pending = null;
    } else if (yn && yn.value === true && yn.confidence >= rules.confidence_threshold) {
      session.state[p.field] = p.value;
      session.pending = null;
    } else if (yn && yn.value === false && yn.confidence >= rules.confidence_threshold) {
      session.pending = null;
      session.failures[p.field] = (session.failures[p.field] || 0) + 1;
      if (session.failures[p.field] >= 3) {
        say(session, out, 'handoff_human');
        say(session, out, 'call_asha_offer');
        out.ui.escalate = true;
        return finish(session, out);
      }
      session.expecting = p.field;
      askAgain(session, out);
      return finish(session, out);
    } else {
      fail(session, out, p.field, !text);
      return finish(session, out);
    }
    conclude(session, out);
    return finish(session, out);
  }

  // ---- extracted fields (buttons count as certain) ----
  let incoming = {};
  if (input.answer && KNOWN_FIELDS.has(input.answer.field)) {
    incoming[input.answer.field] = { value: input.answer.value, confidence: 1 };
  } else {
    for (const [k, v] of Object.entries(ext.fields)) {
      if (KNOWN_FIELDS.has(k)) incoming[k] = { value: v.value, confidence: v.confidence * scale };
    }
  }

  const { state, readback } = applyExtraction(session.state, incoming);
  const accepted = Object.keys(incoming).filter((k) => state[k] !== session.state[k] || incoming[k].confidence >= rules.confidence_threshold);
  session.state = state;

  if (readback.length) {
    const rb = readback.find((r) => r.field === session.expecting) || readback[0];
    if (typeof rb.value === 'boolean') {
      // yes/no facts are re-asked rather than read back
      fail(session, out, rb.field, false);
      return finish(session, out);
    }
    session.pending = { field: rb.field, value: rb.value };
    say(session, out, 'readback', { value: formatValue(rb.field, rb.value, session.lang) });
    return finish(session, out);
  }

  // ---- silence / nothing understood ----
  if (first) {
    if (!text) {
      session.freeSilence += 1;
      if (session.freeSilence === 1) {
        say(session, out, 'silence');
        return finish(session, out);
      }
    }
  } else if (accepted.length === 0) {
    fail(session, out, session.expecting, !text);
    return finish(session, out);
  }

  conclude(session, out);
  return finish(session, out);
}

// ---------- 4-hour follow-up ----------

function followup(session) {
  const out = makeOut();
  if (session.phase !== 'result' || !['yellow', 'green'].includes(session.level)) return finish(session, out);
  session.phase = 'followup';
  session.expecting = 'better';
  say(session, out, 'followup_4h');
  return finish(session, out);
}

function followupTurn(session, out, input, text, scale) {
  let yn = null;
  if (input.answer && input.answer.field === 'better') yn = { value: !!input.answer.value, confidence: 1 };
  else if (text) {
    const ext = extract(text, { expecting: 'better' });
    if (ext.emergency) {
      redResult(session, out, ['EMERGENCY_KEYWORD'], true);
      return finish(session, out);
    }
    const f = ext.fields.better;
    if (f) yn = { value: f.value, confidence: f.confidence * scale };
  }

  if (yn && yn.confidence >= rules.confidence_threshold) {
    if (yn.value) {
      session.phase = 'closed';
      session.expecting = null;
      store.updateCase(session.caseId, { followup: 'better' }, session);
      say(session, out, 'followup_better');
    } else {
      redResult(session, out, ['FOLLOWUP_WORSE'], false);
      store.updateCase(session.caseId, { followup: 'worse' }, session);
    }
    return finish(session, out);
  }
  fail(session, out, 'better', !text);
  return finish(session, out);
}

/**
 * Re-render the current result in the session's (possibly changed) language,
 * without creating or changing a case. Used when she switches language on the result screen.
 */
function represent(session) {
  if (session.phase !== 'result' && session.phase !== 'closed') return null;
  const out = makeOut();
  const keepPhase = session.phase;
  const level = session.level;
  session._represent = true;
  try {
    if (level === 'red') {
      redResult(session, out, [], false);
    } else if (level === 'yellow' || level === 'green') {
      const t = triage(session.state);
      careResult(session, out, level, t.reasons || [], t.zinc || null);
    } else if (level === 'unclear') {
      say(session, out, 'asha_alert_sent');
      out.ui.actions = { call108: true, facility: true };
    } else {
      return null;
    }
  } finally {
    session._represent = false;
    session.phase = keepPhase;
    session.level = level;
  }
  return finish(session, out);
}

module.exports = { createSession, resumeSession, begin, turn, followup, represent, render, formatValue, LANGS, rules, store };
