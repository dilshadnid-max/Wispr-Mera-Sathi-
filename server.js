'use strict';
/**
 * Mera Saathi server. Zero dependencies, zero secret keys.
 *   node server.js            -> http://localhost:3000
 *
 * API
 *   POST /api/session                 { lang }                       -> { id, say, ui }
 *   POST /api/session/:id/turn        { text, sttConfidence, answer, setLang, escalate }
 *   POST /api/session/:id/followup    (simulates "4 hours later")
 *   GET  /api/cases                   ASHA dashboard data
 *   POST /api/cases/upsert            { case }  pushed by the in-page engine so other devices can see it
 *   DELETE /api/cases/:id             delete exactly one case (404 if it is already gone)
 *   POST /api/cases/:id/visited
 *   POST /api/cases/reset             clears demo cases
 *   GET  /api/health
 *
 * The web app itself runs its conversation engine IN THE PAGE (public/engine.js), so it works
 * without this server. The server adds: serving the files, and syncing cases between devices.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const dialog = require('./dialog');
const store = require('./store');

const PORT = parseInt(process.env.PORT || '3000', 10);
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_TTL_MS = 60 * 60 * 1000;
const sessions = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 100 * 1024) {
        reject(new Error('body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(new Error('invalid json'));
      }
    });
    req.on('error', reject);
  });
}

function pruneSessions() {
  const cutoff = Date.now() - SESSION_TTL_MS;
  for (const [id, s] of sessions) if (s.createdAt < cutoff) sessions.delete(id);
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  rel = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}

async function handleApi(req, res, pathname) {
  const parts = pathname.split('/').filter(Boolean); // ['api', ...]

  if (req.method === 'GET' && pathname === '/api/health') return sendJson(res, 200, { ok: true });
  if (req.method === 'GET' && pathname === '/api/cases') return sendJson(res, 200, store.listCases());

  if (req.method === 'POST' && pathname === '/api/cases/upsert') {
    const body = await readJson(req);
    const saved = store.upsertCase(body.case);
    return saved ? sendJson(res, 200, saved) : sendJson(res, 400, { error: 'invalid case' });
  }

  if (req.method === 'POST' && pathname === '/api/cases/reset') {
    store.reset();
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'DELETE' && parts[1] === 'cases' && parts[2] && !parts[3]) {
    if (!/^[a-z0-9]{4,16}$/i.test(parts[2])) return sendJson(res, 400, { error: 'invalid case id' });
    const existed = store.deleteCase(parts[2]);
    return existed ? sendJson(res, 200, { deleted: true, id: parts[2] }) : sendJson(res, 404, { error: 'case not found', id: parts[2] });
  }
  if (req.method === 'POST' && parts[1] === 'cases' && parts[3] === 'visited') {
    const c = store.markVisited(parts[2]);
    return c ? sendJson(res, 200, c) : sendJson(res, 404, { error: 'case not found' });
  }

  if (req.method === 'POST' && pathname === '/api/session') {
    const body = await readJson(req);
    pruneSessions();
    const session = dialog.createSession(body.lang);
    sessions.set(session.id, session);
    return sendJson(res, 200, dialog.begin(session));
  }

  if (req.method === 'POST' && parts[1] === 'session' && parts[2]) {
    const session = sessions.get(parts[2]);
    if (!session) return sendJson(res, 404, { error: 'session expired, start again' });
    if (parts[3] === 'turn') {
      const body = await readJson(req);
      return sendJson(res, 200, dialog.turn(session, body));
    }
    if (parts[3] === 'followup') return sendJson(res, 200, dialog.followup(session));
  }

  return sendJson(res, 404, { error: 'not found' });
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      return res.end();
    }
    return serveStatic(req, res, pathname);
  } catch (e) {
    return sendJson(res, 400, { error: e.message });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log('Mera Saathi running on http://localhost:' + PORT + '  (no API keys needed)');
  });
}

module.exports = server;
