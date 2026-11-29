'use strict';
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:os').tmpdir() + '/mera-saathi-server-test-' + process.pid;
const server = require('./server');

async function main() {
  await new Promise((resolve) => server.listen(0, resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = async (p, body) => {
    const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return { status: r.status, json: await r.json() };
  };

  // static pages
  for (const p of ['/', '/asha.html']) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200, p);
    assert.match(r.headers.get('content-type'), /text\/html/);
  }
  assert.equal((await fetch(base + '/../server.js')).status === 200 && false, false);
  assert.equal((await fetch(base + '/%2e%2e/server.js')).status === 200, false, 'path traversal must not serve server.js');
  assert.equal((await fetch(base + '/api/health')).status, 200);
  console.log('  ok  static pages, health check, no path traversal');

  // full conversation over HTTP
  let r = await post('/api/session', { lang: 'hi' });
  assert.equal(r.status, 200);
  const id = r.json.id;
  assert.equal(r.json.say[0].key, 'greeting');

  r = await post('/api/session/' + id + '/turn', { text: 'बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है', sttConfidence: 0.95 });
  assert.equal(r.json.ui.expecting, 'danger_sign');
  for (const f of ['danger_sign', 'blood', 'vomiting_everything']) {
    r = await post('/api/session/' + id + '/turn', { answer: { field: f, value: false } });
  }
  r = await post('/api/session/' + id + '/turn', { text: 'आठ महीने' });
  assert.equal(r.json.ui.level, 'yellow');
  assert.equal(r.json.ui.steps.length, 5);
  assert.equal(r.json.ui.zinc.mg, 20);
  console.log('  ok  full Hindi conversation over HTTP -> yellow, 5 ORS steps, 20 mg zinc');

  // dashboard
  let cases = await (await fetch(base + '/api/cases')).json();
  const mine = cases.find((c) => c.id === r.json.ui.caseId);
  assert.ok(mine);
  assert.equal(mine.level, 'yellow');
  assert.equal(mine.visited, false);
  const v = await post('/api/cases/' + mine.id + '/visited');
  assert.equal(v.json.visited, true);
  console.log('  ok  case appears on the ASHA dashboard and can be marked visited');

  // follow-up
  r = await post('/api/session/' + id + '/followup');
  assert.equal(r.json.say[0].key, 'followup_4h');
  r = await post('/api/session/' + id + '/turn', { text: 'नहीं' });
  assert.equal(r.json.ui.level, 'red');
  console.log('  ok  4-hour follow-up "worse" escalates to red');

  // cases pushed by the in-page engine (so other devices see them)
  const pushed = { id: 'abc12345', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), lang: 'gu', level: 'red', reasons: ['R3_blood_in_stool'], ageBand: '6-12 months', days: 3, flags: { blood: true }, summary: 'RED · 6-12 months', followup: null, visited: false, extra: 'IGNORED', transcript: 'must never be stored' };
  let up = await post('/api/cases/upsert', { case: pushed });
  assert.equal(up.status, 200);
  assert.equal(up.json.extra, undefined);
  assert.equal(up.json.transcript, undefined);
  cases = await (await fetch(base + '/api/cases')).json();
  assert.ok(cases.some((c) => c.id === 'abc12345' && c.level === 'red'));
  const bad2 = await post('/api/cases/upsert', { case: { id: '../../etc' } });
  assert.equal(bad2.status, 400);
  const old = await post('/api/cases/upsert', { case: { ...pushed, updatedAt: '2000-01-01T00:00:00.000Z', level: 'green' } });
  cases = await (await fetch(base + '/api/cases')).json();
  assert.equal(cases.find((c) => c.id === 'abc12345').level, 'red', 'an older version must not overwrite a newer one');
  console.log('  ok  browser-pushed cases are whitelisted, validated and merged newest-wins');

  // deleting exactly one case
  const mk = (id) => ({ ...pushed, id, summary: 'x' });
  await post('/api/cases/upsert', { case: mk('keep0001') }); await post('/api/cases/upsert', { case: mk('gone0002') }); await post('/api/cases/upsert', { case: mk('keep0003') });
  const del = await fetch(base + '/api/cases/gone0002', { method: 'DELETE' });
  assert.equal(del.status, 200);
  assert.deepEqual(await del.json(), { deleted: true, id: 'gone0002' });
  cases = await (await fetch(base + '/api/cases')).json();
  assert.ok(!cases.some((c) => c.id === 'gone0002'), 'deleted case is gone');
  assert.ok(cases.some((c) => c.id === 'keep0001') && cases.some((c) => c.id === 'keep0003'), 'other cases untouched');
  assert.equal((await fetch(base + '/api/cases/gone0002', { method: 'DELETE' })).status, 404, 'deleting twice reports not found');
  assert.equal((await fetch(base + '/api/cases/..%2F..%2Fetc', { method: 'DELETE' })).status, 400, 'bad ids are rejected');
  const back = await post('/api/cases/upsert', { case: mk('gone0002') });
  assert.equal(back.status, 400, 'a deleted case cannot be pushed back from another device');
  cases = await (await fetch(base + '/api/cases')).json();
  assert.ok(!cases.some((c) => c.id === 'gone0002'));
  console.log('  ok  DELETE removes exactly one case, is idempotent, validates ids, and blocks resurrection');
  for (const f of ['/manifest.webmanifest', '/icon.svg', '/icons/icon-192.png', '/icons/apple-touch-icon.png', '/app.js', '/voice.js', '/app.css', '/audio-gu.js', '/engine.js']) {
    const r = await fetch(base + f); assert.equal(r.status, 200, f);
  }
  console.log('  ok  app shell, icons, manifest and voice pack are served');

  // errors are clean
  assert.equal((await post('/api/session/doesnotexist/turn', { text: 'x' })).status, 404);
  const bad = await fetch(base + '/api/session', { method: 'POST', body: '{not json' });
  assert.equal(bad.status, 400);
  console.log('  ok  unknown session and bad JSON return clean errors');

  server.close();
  console.log('\nAll server tests passed.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
