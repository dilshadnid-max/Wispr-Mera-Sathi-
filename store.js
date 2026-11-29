'use strict';
/**
 * Server-side case store (Node). In memory, mirrored to data/cases.json when writable.
 * The browser has its own store (store.browser.js) with the same interface.
 */

const fs = require('node:fs');
const path = require('node:path');
const { buildCase, summary, ageBand, REASON_LABELS } = require('./cases');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = path.join(DATA_DIR, 'cases.json');
const DEL_FILE = path.join(DATA_DIR, 'deleted.json');
const MAX_CASES = 500;

let cases = [];
try {
  cases = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (!Array.isArray(cases)) cases = [];
} catch (_) {
  cases = [];
}

// Ids of deleted cases ("tombstones"). Without them, a device that still holds a deleted case would
// push it back to the server on its next sync and the case would come back to life.
let deleted = new Set();
try {
  const d = JSON.parse(fs.readFileSync(DEL_FILE, 'utf8'));
  if (Array.isArray(d)) deleted = new Set(d);
} catch (_) { /* none yet */ }

function persist() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(cases, null, 2));
    fs.writeFileSync(DEL_FILE, JSON.stringify([...deleted].slice(-2000)));
  } catch (_) {
    /* read-only filesystem is fine: the prototype keeps working in memory */
  }
}

function createCase(session, level, reasons) {
  const c = buildCase(session, level, reasons);
  cases.unshift(c);
  persist();
  return c;
}

function updateCase(id, patch, session) {
  const c = cases.find((x) => x.id === id);
  if (!c) return null;
  Object.assign(c, patch, { updatedAt: new Date().toISOString() });
  if (session && patch.level) c.summary = summary(c.level, session.state, c.reasons);
  persist();
  return c;
}

function listCases() {
  return cases;
}

/** Delete exactly one case. Returns true if it existed, false if it was already gone. */
function deleteCase(id) {
  const i = cases.findIndex((x) => x.id === id);
  deleted.add(id);
  if (i === -1) { persist(); return false; }
  cases.splice(i, 1);
  persist();
  return true;
}

function isDeleted(id) {
  return deleted.has(id);
}

function markVisited(id) {
  const c = cases.find((x) => x.id === id);
  if (!c) return null;
  c.visited = true;
  c.updatedAt = new Date().toISOString();
  persist();
  return c;
}

// Accept a case pushed by a browser (the in-page engine). Whitelist fields; keep the newest version.
function upsertCase(input) {
  if (!input || typeof input.id !== 'string' || !/^[a-z0-9]{4,16}$/i.test(input.id)) return null;
  if (deleted.has(input.id)) return null; // a deleted case must not come back from another device
  const clean = {
    id: input.id,
    createdAt: typeof input.createdAt === 'string' ? input.createdAt.slice(0, 40) : new Date().toISOString(),
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt.slice(0, 40) : new Date().toISOString(),
    lang: ['hi', 'gu', 'en'].includes(input.lang) ? input.lang : 'hi',
    level: ['red', 'yellow', 'green', 'unclear'].includes(input.level) ? input.level : 'unclear',
    reasons: Array.isArray(input.reasons) ? input.reasons.filter((r) => typeof r === 'string').slice(0, 8).map((r) => r.slice(0, 60)) : [],
    ageBand: typeof input.ageBand === 'string' ? input.ageBand.slice(0, 30) : 'unknown',
    days: typeof input.days === 'number' ? input.days : null,
    flags: {
      blood: input.flags && typeof input.flags.blood === 'boolean' ? input.flags.blood : null,
      fever: input.flags && typeof input.flags.fever === 'boolean' ? input.flags.fever : null,
      vomiting_everything: input.flags && typeof input.flags.vomiting_everything === 'boolean' ? input.flags.vomiting_everything : null,
      danger_sign: input.flags && typeof input.flags.danger_sign === 'boolean' ? input.flags.danger_sign : null,
    },
    summary: typeof input.summary === 'string' ? input.summary.slice(0, 200) : '',
    followup: input.followup === 'better' || input.followup === 'worse' ? input.followup : null,
    visited: input.visited === true,
  };
  const i = cases.findIndex((x) => x.id === clean.id);
  if (i === -1) cases.unshift(clean);
  else if (String(clean.updatedAt) >= String(cases[i].updatedAt || '')) cases[i] = clean;
  if (cases.length > MAX_CASES) cases.length = MAX_CASES;
  persist();
  return clean;
}


function reset() {
  cases.forEach((c) => deleted.add(c.id));
  cases = [];
  persist();
}

module.exports = { createCase, updateCase, listCases, markVisited, deleteCase, isDeleted, upsertCase, reset, ageBand, REASON_LABELS };
