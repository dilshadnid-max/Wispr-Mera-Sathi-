'use strict';
/**
 * Checks that need a REAL browser engine (real layout, real audio decoding, real getUserMedia with a fake device).
 *
 *   npm i --no-save puppeteer-core @sparticuz/chromium      (or point CHROME at any Chrome/Chromium binary)
 *   node tools/browser-check.js [--shots dir]
 *
 * What stays mocked: Chromium here has no speech-recognition service and no speech voices, so recognition is a
 * stub. Everything else in these checks (layout, touch sizes, audio decoding, the microphone permission path) is real.
 */
const path = require('node:path');
const os = require('node:os');
process.env.DATA_DIR = path.join(os.tmpdir(), 'ms-browser-' + process.pid);
const server = require('../server');
const ST = require('../strings');
const fs = require('node:fs');

const shotsDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let puppeteer, chromium;
try { puppeteer = require('puppeteer-core'); chromium = require('@sparticuz/chromium'); chromium = chromium.default || chromium; }
catch (e) { console.error('Install: npm i --no-save puppeteer-core @sparticuz/chromium'); process.exit(2); }

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok, detail }); console.log((ok ? '  ok  ' : '  FAIL ') + name + (ok ? '' : '\n       ' + detail)); };

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const exe = process.env.CHROME || await chromium.executablePath();
  const browser = await puppeteer.launch({
    executablePath: exe, headless: 'shell',
    args: [...chromium.args, '--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  });
  const errors = [];

  async function openPage(w, h, lang) {
    // No saved language = a genuine first visit: use a fresh, empty browser profile so nothing is shared with earlier pages.
    const ctx = lang ? browser : await (browser.createBrowserContext ? browser.createBrowserContext() : browser.createIncognitoBrowserContext());
    const page = await ctx.newPage();
    await page.setViewport({ width: w, height: h || 800, deviceScaleFactor: 2, isMobile: w < 700, hasTouch: w < 700 });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    if (lang) await page.evaluateOnNewDocument((l) => { try { localStorage.setItem('mera.lang', l); } catch (e) { /* ignore */ } }, lang);
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForFunction('window.__mera');
    await sleep(500);
    return page;
  }
  const addCases = (page) => page.evaluate(() => {
    const E = window.MeraEngine;
    const mk = (text, ans) => { const s = E.createSession('hi'); E.begin(s); E.turn(s, { text }); (ans || []).forEach((a) => E.turn(s, { answer: a })); return s.caseId; };
    return {
      red: mk('बच्चा पानी नहीं पी रहा'),
      yellow: mk('दो दिन से दस्त, बुखार है', [{ field: 'danger_sign', value: false }, { field: 'blood', value: false }, { field: 'vomiting_everything', value: false }, { field: 'age_months', value: 10 }]),
      green: mk('एक दिन से दस्त', [{ field: 'danger_sign', value: false }, { field: 'blood', value: false }, { field: 'vomiting_everything', value: false }, { field: 'age_months', value: 14 }, { field: 'days', value: 1 }]),
    };
  });

  // ------------------------------------------------------------ 1. real microphone permission path (fake device)
  {
    const page = await openPage(390, 844, 'en');
    await page.evaluate(() => window.__mera.runDiag());
    await page.waitForFunction('window.__mera.app.lastDiag', { timeout: 15000 });
    const d = await page.evaluate(() => { const r = window.__mera.app.lastDiag; return { key: r.key, status: r.status, mic: r.report.mic, level: r.report.level, perm: r.report.perm, voices: r.report.voices, secure: r.report.secure }; });
    check('real getUserMedia with a fake microphone: permission granted, input level measured', d.mic === 'ok' && d.level > 0.005 && d.perm === 'granted', JSON.stringify(d));
    check('real browser has no Gujarati device voice -> the built-in pack is reported', d.voices.gu === 'pack', JSON.stringify(d.voices));
    check('self-test verdict in the real browser: ' + d.key, d.secure === true && ['fixOk', 'errNoSR'].includes(d.key), JSON.stringify(d));
    if (shotsDir) { await page.evaluate(() => { document.querySelector('#toasts').innerHTML = ''; document.querySelector('#diagBox').scrollIntoView(); }); await sleep(200); await page.screenshot({ path: path.join(shotsDir, 'selftest.png') }); }
    await page.close();
  }

  // ------------------------------------------------------------ 2. the app inside a preview frame
  {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    await page.goto(base + '/api/health');
    await page.evaluate((src) => new Promise((resolve) => { const f = document.createElement('iframe'); f.id = 'f'; f.style.cssText = 'width:400px;height:700px'; f.onload = resolve; f.src = src; document.body.append(f); }), base + '/');
    await sleep(800);
    const frame = page.frames().find((f) => f !== page.mainFrame());
    if (frame) await frame.waitForFunction('window.MeraVoice', { timeout: 8000 });
    const k = frame ? await frame.evaluate(() => window.MeraVoice.explainError('not-allowed')) : null;
    const env = frame ? await frame.evaluate(() => window.MeraVoice.env()) : null;
    check('inside a real iframe (like a preview), a blocked microphone is explained as "open as a full page"', env && env.inFrame === true && k === 'errFrame', JSON.stringify({ k, env }));
    await page.close();
  }

  // ------------------------------------------------------------ 3. layout and touch targets on every screen, 320 to 768 px
  const AUDIT = () => {
    const vw = document.documentElement.clientWidth;
    const vis = (el) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; if (el.closest('[hidden]')) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const label = (el) => (el.getAttribute('data-action') || el.id || el.className || el.tagName).toString().slice(0, 28) + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 18) + '"';
    const small = [], wide = [];
    document.querySelectorAll('button, a[href], input, summary, [role="radio"]').forEach((el) => {
      if (!vis(el) || el.classList.contains('skip') || el.closest('.sheet-bg') === null && el.classList.contains('kbd')) return;
      const r = el.getBoundingClientRect();
      if (r.right < 0 || r.left > vw) return;
      if (r.width < 44 || r.height < 44) small.push(label(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    document.querySelectorAll('body *').forEach((el) => {
      if (!vis(el) || el.closest('svg') || el.classList.contains('skip') || el.closest('.toasts')) return;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && !el.closest('[data-allow-scroll]')) wide.push(label(el) + ' right=' + Math.round(r.right));
    });
    return { vw, scrollW: document.documentElement.scrollWidth, small: small.slice(0, 8), wide: wide.slice(0, 6) };
  };
  const SCREENS = [
    ['welcome', async (p) => { await p.evaluate(() => window.__mera.go('talk')); }],
    ['question', async (p) => { await p.evaluate(() => document.querySelector('[data-sample="0"]').click()); await p.waitForFunction("window.__mera.app.last && window.__mera.app.last.ui.expecting==='danger_sign'"); await sleep(500); }],
    ['result', async (p) => { await p.evaluate(() => { window.__mera.go('talk'); document.querySelector('#restartBtn').click(); document.querySelector('[data-sample="3"]').click(); }); await p.waitForFunction("!document.querySelector('#result').hidden"); await sleep(400); }],
    ['cases', async (p) => { await addCases(p); await p.evaluate(() => window.__mera.go('cases')); await sleep(300); }],
    ['case details', async (p) => { await p.evaluate(() => document.querySelector('.caserow').click()); await sleep(300); }],
    ['delete dialog', async (p) => { await p.evaluate(() => document.querySelector('[data-action="case-delete"]').click()); await sleep(300); }],
    ['help', async (p) => { await p.evaluate(() => { document.querySelectorAll('.sheet-bg').forEach((s) => s.remove()); window.__mera.go('help'); }); await sleep(200); }],
    ['help answer', async (p) => { await p.evaluate(() => document.querySelector('[data-faq="delete_case"].faq').click()); await sleep(300); }],
    ['language picker', async (p) => { await p.evaluate(() => { document.querySelector('#langBtn').click(); }); await sleep(200); }],
  ];
  for (const w of [320, 360, 390, 768]) {
    for (const lang of ['gu', null]) {
      const page = await openPage(w, 740, lang);
      let worst = null;
      for (const [name, step] of SCREENS) {
        await step(page);
        await page.evaluate(() => { document.querySelector('#toasts').innerHTML = ''; });
        const a = await page.evaluate(AUDIT);
        if (shotsDir && (w === 320 || w === 390)) await page.screenshot({ path: path.join(shotsDir, 'w' + w + (lang ? '' : '-first') + '-' + name.replace(/ /g, '-') + '.png') });
        const bad = a.scrollW > a.vw + 1 || a.wide.length;
        check(w + 'px ' + (lang ? '' : 'FIRST VISIT ') + name + ': no sideways scrolling', !bad, 'scrollWidth ' + a.scrollW + ' vs ' + a.vw + ' ; ' + a.wide.join(' | '));
        check(w + 'px ' + (lang ? '' : 'FIRST VISIT ') + name + ': every button, link and field is at least 44x44', a.small.length === 0, a.small.join(' | '));
      }
      await page.close();
    }
  }

  // ------------------------------------------------------------ 4. the Gujarati voice pack: every clip decodes and plays
  {
    const page = await openPage(390, 844, 'gu');
    const r = await page.evaluate(async () => {
      await window.MeraVoice.loadPack('gu');
      const pack = window.MeraAudioGu, ids = Object.keys(pack.clips);
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      let ok = 0, bad = [], total = 0, shortest = 99, longest = 0;
      for (const id of ids) {
        try {
          const bin = atob(pack.clips[id]); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const buf = await ctx.decodeAudioData(bytes.buffer);
          ok++; total += buf.duration; shortest = Math.min(shortest, buf.duration); longest = Math.max(longest, buf.duration);
          // not silence: some energy in the clip
          const d = buf.getChannelData(0); let peak = 0; for (let i = 0; i < d.length; i += 7) peak = Math.max(peak, Math.abs(d[i]));
          if (peak < 0.02) bad.push(id + ' silent');
        } catch (e) { bad.push(id + ' ' + e.message); }
      }
      return { clips: ids.length, ok, bad: bad.slice(0, 5), minutes: +(total / 60).toFixed(1), shortest: +shortest.toFixed(2), longest: +longest.toFixed(1) };
    });
    check('all ' + r.clips + ' Gujarati clips decode as real audio (' + r.minutes + ' min), none silent', r.ok === r.clips && r.bad.length === 0, JSON.stringify(r));
    const played = await page.evaluate(async () => {
      const text = 'મેં સાંભળ્યું: 3 દિવસ. બરાબર છે?';
      const t0 = performance.now();
      const mode = await window.MeraVoice.speak(text, 'gu');
      return { mode, seconds: +((performance.now() - t0) / 1000).toFixed(1) };
    });
    check('a composed sentence with a number ("3 દિવસ") plays through the built-in voice, end to end', played.mode === 'pack' && played.seconds > 1.5, JSON.stringify(played));
    await page.close();
  }

  // ------------------------------------------------------------ 5. real page loads cleanly
  check('no console or page errors in any real-browser scenario', errors.length === 0, errors.slice(0, 4).join(' | '));

  await browser.close(); server.close();
  const failed = results.filter((x) => !x.ok).length;
  console.log('\n' + (results.length - failed) + '/' + results.length + ' real-browser checks passed.');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
