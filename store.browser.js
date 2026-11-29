'use strict';
/**
 * Browser case store. Same interface as store.js (the Node version).
 *
 * - Always works in memory.
 * - Persists to localStorage when the page is allowed to (not in some sandboxed previews).
 * - Notifies subscribers on every change so the ASHA dashboard view updates instantly.
 * - Holds no transcripts, names, phone numbers or audio. Only outcome, age band, days, flags.
 */

const { buildCase, summary, ageBand, REASON_LABELS } = require('./cases');

const KEY = 'mera-saathi.cases.v1';
const DEL_KEY = 'mera-saathi.deleted.v1';
const PEND_KEY = 'mera-saathi.pending-delete.v1';
const MAX_CASES = 200;

let cases = [];
let persistent = false;
const listeners = new Set();

try {
  const raw = window.localStorage.getItem(KEY);
  cases = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(cases)) cases = [];
  persistent = true;
} catch (_) {
  cases = [];
  persistent = false;
}

// Tombstones (so a deleted case is not resurrected by a merge) and deletions still to be sent to the server.
function readSet(key) {
  try { const v = JSON.parse(window.localStorage.getItem(key) || '[]'); return new Set(Array.isArray(v) ? v : []); } catch (_) { return new Set(); }
}
function writeSet(key, set) {
  try { window.localStorage.setItem(key, JSON.stringify([...set].slice(-1000))); } catch (_) { /* memory only */ }
}
let deleted = readSet(DEL_KEY);
let pending = readSet(PEND_KEY);

function emit(changed) {
  listeners.forEach((fn) => {
    try { fn(changed || null); } catch (_) { /* a bad listener must not break the store */ }
  });
}

function persist(changed) {
  if (cases.length > MAX_CASES) cases.length = MAX_CASES;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cases));
    persistent = true;
  } catch (_) {
    persistent = false;
  }
  emit(changed);
}

function createCase(session, level, reasons) {
  const c = buildCase(session, level, reasons);
  cases.unshift(c);
  persist(c);
  return c;
}

function updateCase(id, patch, session) {
  const c = cases.find((x) => x.id === id);
  if (!c) return null;
  Object.assign(c, patch, { updatedAt: new Date().toISOString() });
  if (session && patch.level) c.summary = summary(c.level, session.state, c.reasons);
  persist(c);
  return c;
}

function listCases() {
  return cases;
}

function markVisited(id) {
  const c = cases.find((x) => x.id === id);
  if (!c) return null;
  c.visited = true;
  c.updatedAt = new Date().toISOString();
  persist(c);
  return c;
}

/** Delete exactly one case. Returns true if it existed, false if it was already gone. */
function deleteCase(id) {
  const i = cases.findIndex((x) => x.id === id);
  deleted.add(id); writeSet(DEL_KEY, deleted);
  pending.add(id); writeSet(PEND_KEY, pending);
  if (i === -1) return false;
  cases.splice(i, 1);
  persist(null);
  return true;
}
function isDeleted(id) { return deleted.has(id); }
function getPendingDeletes() { return [...pending]; }
function clearPendingDelete(id) { pending.delete(id); writeSet(PEND_KEY, pending); }

/** Merge cases from a server: newest updatedAt wins. Deleted cases are never brought back. */
function merge(remote) {
  if (!Array.isArray(remote)) return;
  let changed = false;
  remote.forEach((r) => {
    if (!r || typeof r.id !== 'string' || deleted.has(r.id)) return;
    const i = cases.findIndex((x) => x.id === r.id);
    if (i === -1) { cases.push(r); changed = true; }
    else if (String(r.updatedAt || '') > String(cases[i].updatedAt || '')) { cases[i] = r; changed = true; }
  });
  if (changed) {
    cases.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    try { window.localStorage.setItem(KEY, JSON.stringify(cases)); } catch (_) { /* ignore */ }
    emit(null);
  }
}

function reset() {
  cases.forEach((c) => { deleted.add(c.id); pending.add(c.id); });
  writeSet(DEL_KEY, deleted); writeSet(PEND_KEY, pending);
  cases = [];
  persist(null);
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function isPersistent() {
  return persistent;
}

module.exports = { createCase, updateCase, listCases, markVisited, deleteCase, isDeleted, getPendingDeletes, clearPendingDelete, merge, reset, subscribe, isPersistent, ageBand, REASON_LABELS };
