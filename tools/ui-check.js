'use strict';
/**
 * Interaction tests for the real app in a simulated browser.
 *
 *   npm i --no-save jsdom        (kept out of package.json: the app itself has zero dependencies)
 *   node tools/ui-check.js       (ONLY=text runs just the tests whose name contains "text")
 *
 * The microphone, speaker and audio output are mocks; everything else is the real page and real code.
 * Real-browser checks (real Chromium, fake audio device, 320 px layout, preview frame) are in tools/browser-check.js.
 */
let JSDOM;
try { ({ JSDOM } = require('jsdom')); } catch (e) { console.error('jsdom is required. Run: npm i --no-save jsdom'); process.exit(2); }
const path = require('node:path');
const os = require('node:os');
process.env.DATA_DIR = path.join(os.tmpdir(), 'ms-ui-' + process.pid);
const server = require('../server');
const ST = require('../strings');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 4000, label = 'condition') {
  const t0 = Date.now();
  for (;;) {
    let v; try { v = fn(); } catch (_) { v = false; }
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error('timed out waiting for ' + label);
    await sleep(15);
  }
}
function assertEq(a, b, msg) { if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'expected ' + JSON.stringify(b) + ' but got ' + JSON.stringify(a)); }
function assertIncludes(s, part, msg) { if (!String(s).includes(part)) throw new Error((msg ? msg + ': ' : '') + JSON.stringify(String(s).slice(0, 240)) + ' does not include ' + JSON.stringify(part)); }
function assertOk(v, msg) { if (!v) throw new Error(msg || 'assertion failed'); }

const UA = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
};

// ---------------------------------------------------------------- harness
async function open(cfg = {}) {
  const spoken = [], utterances = [], clipsPlayed = [];
  const sr = { instances: [] };
  const base = cfg.base;
  const beforeParse = (w) => {
    w.scrollTo = () => {};
    w.Element.prototype.scrollIntoView = () => {};
    w.open = (u) => { spoken.push('OPEN ' + u); return { closed: false }; };
    if (cfg.ua) Object.defineProperty(w.navigator, 'userAgent', { value: UA[cfg.ua] || cfg.ua, configurable: true });
    if (cfg.lang && !cfg.noServer) w.localStorage.setItem('mera.lang', cfg.lang);
    if (cfg.tts !== false) {
      w.SpeechSynthesisUtterance = function (t) { this.text = t; };
      w.speechSynthesis = {
        speak(u) { spoken.push(u.text); utterances.push(u); setTimeout(() => u.onend && u.onend(), 3); },
        cancel() {}, addEventListener() {},
        getVoices() { return cfg.voices || [{ lang: 'hi-IN' }, { lang: 'gu-IN' }, { lang: 'en-IN' }]; },
      };
    }
    // the built-in Gujarati voice pack plays through <audio>
    try { w.Audio = function (src) { this.src = src; this.pause = () => {}; this.play = () => { clipsPlayed.push(src); setTimeout(() => this.onended && this.onended(), 2); return Promise.resolve(); }; }; } catch (e) { /* keep jsdom's */ }
    if (cfg.speech !== false) {
      w.SpeechRecognition = class {
        constructor() { sr.instances.push(this); this.lang = ''; }
        start() {
          if (cfg.neverStarts) return;
          setTimeout(() => {
            if (this.aborted) return;
            this.onstart && this.onstart();
            if (cfg.srError) setTimeout(() => this.onerror && this.onerror({ error: cfg.srError }), 5);
          }, 5);
        }
        abort() { this.aborted = true; }
      };
    }
    if (cfg.gum) {
      w.navigator.mediaDevices = { getUserMedia: () => cfg.gum === 'ok' ? Promise.resolve({ getTracks: () => [{ stop() {} }] }) : Promise.reject(Object.assign(new Error('x'), { name: cfg.gum === 'denied' ? 'NotAllowedError' : 'NotFoundError' })) };
      w.AudioContext = class { createAnalyser() { return { fftSize: 1024, getFloatTimeDomainData(b) { b.fill(cfg.silent ? 0 : 0.2); } }; } createMediaStreamSource() { return { connect() {} }; } close() {} };
    }
    if (cfg.noServer) w.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
    else if (base) w.fetch = (u, o = {}) => {
      const { signal, ...rest } = o;
      if (cfg.failDelete && rest.method === 'DELETE') return Promise.reject(new TypeError('Failed to fetch'));
      return fetch(new URL(u, w.location.href).href, rest);
    };
  };
  const opts = { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, beforeParse };
  const dom = cfg.noServer
    ? await JSDOM.fromFile(path.join(__dirname, '..', cfg.standalone ? 'dist/mera-saathi.html' : 'public/index.html'), opts)
    : await JSDOM.fromURL(base + '/' + (cfg.hash || ''), opts);
  const win = dom.window, doc = win.document;
  await waitFor(() => win.__mera, 6000, 'app to boot');
  const app = win.__mera.app;
  const u = {
    win, doc, app, spoken, utterances, clipsPlayed, sr,
    $: (s) => doc.querySelector(s), $$: (s) => [...doc.querySelectorAll(s)],
    click: (s) => { const el = typeof s === 'string' ? doc.querySelector(s) : s; if (!el) throw new Error('no element: ' + s); el.click(); },
    text: (s) => (doc.querySelector(s) ? doc.querySelector(s).textContent.trim() : null),
    visible: (s) => { const el = doc.querySelector(s); return !!el && !el.closest('[hidden]'); },
    mic: () => app.mic,
    lastSR: () => sr.instances.filter((i) => !i.aborted).slice(-1)[0],
    say(text, conf = 0.9) { const i = u.lastSR(); i.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: conf }], { isFinal: true })] }); i.onend && i.onend(); },
    key(k, target) { (target || doc.body).dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); },
    async chooseLang(l) { if (u.visible('#langGate')) u.click('#langGate [data-lang="' + l + '"]'); else win.__mera.setLang(l); await sleep(30); },
    go(v) { win.__mera.go(v); },
    /** Everything a person could read on screen right now (text, placeholders, aria labels), skipping hidden parts. */
    screenText() {
      const out = [];
      const walk = (n) => {
        if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) out.push(t); return; }
        if (n.nodeType !== 1 || n.hasAttribute('hidden') || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.tagName)) return;
        ['placeholder', 'aria-label', 'title'].forEach((a) => { const v = n.getAttribute(a); if (v) out.push(v); });
        n.childNodes.forEach(walk);
      };
      walk(doc.body);
      return out.join(' \n ');
    },
    addCases() {
      const E = win.MeraEngine;
      const mk = (text, answers) => { const s = E.createSession('hi'); E.begin(s); E.turn(s, { text }); (answers || []).forEach((a) => E.turn(s, { answer: a })); return s.caseId; };
      return {
        red: mk('बच्चा पानी नहीं पी रहा'),
        yellow: mk('दो दिन से दस्त, बुखार है', [{ field: 'danger_sign', value: false }, { field: 'blood', value: false }, { field: 'vomiting_everything', value: false }, { field: 'age_months', value: 10 }]),
        green: mk('एक दिन से दस्त', [{ field: 'danger_sign', value: false }, { field: 'blood', value: false }, { field: 'vomiting_everything', value: false }, { field: 'age_months', value: 14 }, { field: 'days', value: 1 }]),
      };
    },
    close: () => win.close(),
  };
  return u;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const ALLOWED = new Set(['ors', 'chrome', 'safari', 'mac', 'english', 'asha', 'mera', 'sathi', 'google', 'javascript', 'mg', 'https', 'localhost', 'app', 'ok', 'demo', 'ai', 'kb']);
const latinLeaks = (text) => (text.replace(/\{\w+\}/g, '').match(/[A-Za-z]{2,}/g) || []).map((w) => w.toLowerCase()).filter((w) => !ALLOWED.has(w) && !/^[a-f0-9]{8}$/.test(w));
const submitForm = (u, sel) => u.$(sel).dispatchEvent(new u.win.Event('submit', { cancelable: true, bubbles: true }));

// ================================================================ 1. language: ONE global setting
test('NO LANGUAGE PICKER ON FIRST VISIT: she just presses the mic (listens in Hindi first, with the other languages shown)', async () => {
  const u = await open({ noServer: true });
  assertEq(u.visible('#langGate'), false, 'no picker');
  assertEq(u.app.langMode, 'auto', 'automatic detection is the default');
  assertIncludes(u.text('#orbHint'), 'બોલવા', 'idle hint also shows Gujarati');
  assertIncludes(u.text('#orbHint'), 'Tap and speak', 'idle hint also shows English');
  assertEq(u.text('#langAutoTag'), ST.t('langAutoShort', 'hi'), 'top bar says Auto');
  u.click('#orb'); await waitFor(() => u.mic() === 'listening', 3000);
  assertEq(u.lastSR().lang, 'hi-IN');
  u.close();
});

test('AUTO: Hindi understood on the first try -> no retry, app stays Hindi', async () => {
  const u = await open({ noServer: true });
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है');
  await waitFor(() => u.app.session && u.app.session.state.days === 2 && u.app.last.ui.expecting === 'danger_sign', 4000);
  assertEq(u.sr.instances.filter((i) => i.lang !== '').length >= 1, true);
  assertEq(u.sr.instances.some((i) => i.lang === 'gu-IN'), false, 'did not need to try Gujarati');
  assertEq(u.app.lang, 'hi');
  u.close();
});

test('AUTO: she speaks GUJARATI -> Hindi recogniser produces nonsense -> app tries Gujarati by itself -> whole app switches and replies in Gujarati', async () => {
  const u = await open({ noServer: true });
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  assertEq(u.lastSR().lang, 'hi-IN');
  u.say('टायर पंखा सीढ़ी', 0.4);                                           // what a wrong-language recogniser might produce
  await waitFor(() => u.sr.instances.some((i) => i.lang === 'gu-IN'), 4000, 'tries gu-IN by itself');
  await waitFor(() => u.mic() === 'listening' && u.lastSR().lang === 'gu-IN', 4000, 'listening in Gujarati');
  await waitFor(() => u.spoken.includes(ST.t('retryPrompt', 'gu')), 3000, '"say it again" spoken in Gujarati');
  u.say('બાળકને ત્રણ દિવસથી ઝાડા થાય છે, તાવ છે');
  await waitFor(() => u.app.lang === 'gu' && u.app.session.state.days === 3 && u.app.last.ui.expecting === 'danger_sign', 4000, 'switched to Gujarati');
  assertEq(u.app.langMode, 'auto', 'still automatic');
  assertEq(u.doc.documentElement.lang, 'gu');
  assertIncludes(u.text('#qtext'), 'સુસ્ત', 'question comes back in Gujarati');
  assertEq(u.text('#navCases span:not(.badge):not([data-icon])'), ST.t('navCases', 'gu'), 'whole app is Gujarati');
  assertEq(u.text('#langBtnText'), 'ગુજરાતી');
  u.close();
});

test('AUTO: English is found on the third try', async () => {
  const u = await open({ noServer: true });
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('टायर पंखा सीढ़ी', 0.4);
  await waitFor(() => u.mic() === 'listening' && u.lastSR().lang === 'gu-IN', 4000);
  u.say('કંઈક ખબર નથી', 0.4);
  await waitFor(() => u.mic() === 'listening' && u.lastSR().lang === 'en-IN', 4000, 'listening in English');
  u.say('my baby has had loose motions for two days');
  await waitFor(() => u.app.lang === 'en' && u.app.session.state.days === 2, 4000, 'English');
  assertIncludes(u.text('.hero h1') || u.text('#qtext'), '');
  assertEq(u.app.langMode, 'auto');
  u.close();
});

test('AUTO: if nothing makes sense in any language, it still carries on (asks its questions) instead of looping', async () => {
  const u = await open({ noServer: true });
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('टायर पंखा सीढ़ी', 0.4);
  await waitFor(() => u.mic() === 'listening' && u.lastSR().lang === 'gu-IN', 4000);
  u.say('કંઈક ખબર નથી', 0.4);
  await waitFor(() => u.mic() === 'listening' && u.lastSR().lang === 'en-IN', 4000);
  u.say('hmm what', 0.4);
  await waitFor(() => u.app.last && u.app.last.ui.expecting === 'danger_sign', 4000, 'asks the first question');
  assertEq(u.sr.instances.slice(0, 3).map((i) => i.lang).join(','), 'hi-IN,gu-IN,en-IN', 'tried each language once, in turn');
  assertEq(u.sr.instances.length <= 4, true, 'no loop (a 4th recogniser is just the next question)');
  u.close();
});

test('AUTO: typed Gujarati also switches the app (no microphone needed)', async () => {
  const u = await open({ noServer: true, speech: false });
  u.click('#typeToggle'); u.$('#typeInput').value = 'બાળકને બે દિવસથી ઝાડા છે'; submitForm(u, '#typeForm');
  await waitFor(() => u.app.lang === 'gu' && u.app.session && u.app.session.state.days === 2, 4000);
  assertEq(u.app.langMode, 'auto');
  u.close();
});

test('MANUAL: choosing a language from the picker locks it; garbage does not trigger a language search; Auto can be switched back on', async () => {
  const u = await open({ noServer: true });
  u.click('#langBtn'); assertEq(u.visible('#langGate'), true);
  assertEq(u.$$('#langGate .langopt').length, 4, 'Auto + three languages');
  assertEq(u.$$('#langGate .langopt')[0].dataset.lang, 'auto');
  u.click('#langGate [data-lang="gu"]');
  assertEq(u.app.langMode, 'manual'); assertEq(u.app.lang, 'gu'); assertEq(u.text('#langAutoTag'), '');
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  assertEq(u.lastSR().lang, 'gu-IN');
  u.say('टायर पंखा सीढ़ी', 0.4);
  await waitFor(() => u.app.last && u.app.last.ui.expecting === 'danger_sign', 4000);
  assertEq(u.sr.instances.every((i) => i.lang === 'gu-IN'), true, 'manual mode never tries other languages');
  assertEq(u.app.lang, 'gu');
  u.click('#langBtn'); u.click('#langGate [data-lang="auto"]');
  assertEq(u.app.langMode, 'auto'); assertEq(u.text('#langAutoTag'), ST.t('langAutoShort', 'gu'));
  u.close();
});

test('a saved language is used on the next visit (no picker), for all three languages', async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const l of ['hi', 'gu', 'en']) {
    const u = await open({ base, lang: l });
    assertEq(u.visible('#langGate'), false, l + ' gate hidden');
    assertEq(u.doc.documentElement.lang, l);
    assertEq(u.text('#viewTalk .hero h1'), ST.t('heroTitle', l));
    u.close();
  }
});

test('choosing a language (and automatic mode) is saved, so a refresh keeps both', async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  const u = await open({ base });
  assertEq(u.visible('#langGate'), false);
  u.click('#langBtn'); u.click('#langGate [data-lang="gu"]');
  assertEq(u.win.localStorage.getItem('mera.lang'), 'gu'); assertEq(u.win.localStorage.getItem('mera.langMode'), 'manual');
  u.click('#langBtn'); u.click('#langGate [data-lang="auto"]');
  assertEq(u.win.localStorage.getItem('mera.langMode'), 'auto');
  u.close();
  const v = await open({ base, lang: 'en' });           // a language saved by the earlier version counts as a manual choice
  assertEq(v.app.langMode, 'manual'); assertEq(v.app.lang, 'en');
  v.close();
});

test('switching language from the Cases screen changes Cases, then Help, immediately (the original bug)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi');
  u.addCases(); u.go('cases');
  assertIncludes(u.text('#viewCases h1'), 'मेरे केस');
  u.click('#langBtn'); u.click('#langGate [data-lang="gu"]'); await sleep(30);
  assertIncludes(u.text('#viewCases h1'), 'મારા કેસ');
  assertOk(/[\u0A80-\u0AFF]/.test(u.text('.caserow')), 'case rows are Gujarati');
  u.go('help');
  assertIncludes(u.text('#viewHelp h1'), 'મદદ');
  assertIncludes(u.text('[data-faq="mic_not_working"].faq'), 'માઇક');
  u.close();
});

test('one setting for everything: top bar, placeholders and labels all use the same language', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('gu');
  assertEq(u.text('#langBtnText'), 'ગુજરાતી');
  assertEq(u.$('#helpInput').getAttribute('placeholder'), ST.t('helpPlaceholder', 'gu'));
  assertEq(u.$('#typeInput').getAttribute('placeholder'), ST.t('typePlaceholder', 'gu'));
  assertEq(u.$('#soundBtn').getAttribute('aria-label'), ST.t('soundOnLabel', 'gu'));
  assertEq(u.$('#skipLink').textContent, ST.t('skip', 'gu'));
  u.close();
});

// ================================================================ 2. speech RECOGNITION follows the language
for (const [lang, code] of [['hi', 'hi-IN'], ['gu', 'gu-IN'], ['en', 'en-IN']]) {
  test('microphone listens in ' + code + ' when ' + lang + ' is selected', async () => {
    const u = await open({ noServer: true });
    await u.chooseLang(lang);
    u.click('#orb');
    await waitFor(() => u.mic() === 'listening', 3000, 'listening');
    assertEq(u.lastSR().lang, code);
    u.close();
  });
}

test('Gujarati speech is understood end to end: Gujarati in -> days=3 -> Gujarati question comes back', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('gu');
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('બાળકને ત્રણ દિવસથી ઝાડા થાય છે, તાવ છે');
  await waitFor(() => u.app.session && u.app.session.state.days === 3 && u.app.last.ui.expecting === 'danger_sign', 4000, 'understood');
  assertEq(u.app.session.state.fever, true);
  assertIncludes(u.text('#qtext'), 'સુસ્ત');
  assertIncludes(u.text('[data-action="yes"]'), 'હા');
  u.close();
});

test('an explicit language choice is NEVER overridden by what she speaks (Gujarati chosen, Hindi sentence spoken)', async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  const u = await open({ base, lang: 'gu' });
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है');
  await waitFor(() => u.app.session && u.app.session.state.days === 2 && u.app.last.ui.expecting === 'danger_sign', 4000, 'understood');
  assertEq(u.app.lang, 'gu', 'the app language did not change');
  assertEq(u.win.localStorage.getItem('mera.lang'), 'gu', 'the saved choice did not change');
  assertEq(u.doc.documentElement.lang, 'gu');
  assertIncludes(u.text('#qtext'), 'સુસ્ત', 'the next question is still Gujarati');
  assertEq(u.text('#navCases span:not(.badge):not([data-icon])'), ST.t('navCases', 'gu'));
  u.close();
});

test('Hindi speech is understood end to end', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi');
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है');
  await waitFor(() => u.app.session && u.app.session.state.days === 2, 4000, 'understood');
  u.close();
});

// ================================================================ 3. speech OUTPUT follows the language (three tiers)
test('tier 1: a device Gujarati voice exists -> the reply is spoken with it, in Gujarati', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('gu');
  u.click('#orb');
  await waitFor(() => u.utterances.length >= 1, 3000, 'spoken');
  assertEq(u.utterances[0].voice.lang, 'gu-IN');
  assertOk(/[\u0A80-\u0AFF]/.test(u.utterances[0].text), 'spoken text is Gujarati: ' + u.utterances[0].text);
  u.close();
});

test('tier 2: no Gujarati device voice (like a Mac) -> the built-in Gujarati voice pack speaks instead', async () => {
  const u = await open({ noServer: true, voices: [{ lang: 'hi-IN' }, { lang: 'en-IN' }] });
  await u.chooseLang('gu');
  await waitFor(() => u.app.voiceMode.gu === 'pack', 5000, 'pack selected');
  assertOk(u.$$('#toasts .toast').some((t) => t.textContent.includes(ST.t('voicePackUsed', 'gu', { lang: 'ગુજરાતી' }))), 'tells her which voice is used');
  u.click('#orb');
  await waitFor(() => u.clipsPlayed.length >= 2, 4000, 'pack audio played');
  assertEq(u.utterances.length, 0, 'the device voice must not read Gujarati text');
  assertOk(u.clipsPlayed.every((c) => c.startsWith('data:audio/mpeg;base64,')), 'real mp3 clips');
  u.close();
});

test('the pack covers every fixed Gujarati sentence the app can speak, so nothing important is silent', async () => {
  const u = await open({ noServer: true, voices: [{ lang: 'en-IN' }] });
  await u.chooseLang('gu');
  await waitFor(() => u.app.voiceMode.gu === 'pack', 5000);
  const V = u.win.MeraVoice, scripts = require('../scripts.json').scripts;
  const missing = [];
  const need = (label, text) => { if (!V.packCanSpeak(ST.spokenText(text, 'gu'))) missing.push(label + ': ' + text.slice(0, 40)); };
  for (const [k, v] of Object.entries(scripts)) for (const g of [].concat(v.gu)) if (!g.includes('{')) need('script ' + k, g);
  for (const k of ST.SPOKEN_KEYS) need('string ' + k, ST.S[k][1].replace(/\{n\}/g, '7').replace(/\{lang\}/g, 'ગુજરાતી'));
  for (const id of ST.FAQ_ORDER) ST.FAQ[id].steps[1].forEach((s, i) => need('faq ' + id + '#' + i, s));
  for (const n of [0, 1, 2, 3, 14, 60, 108, 120]) need('number ' + n, String(n));
  for (const unit of ['દિવસ', 'મહિના', 'વર્ષ']) need('readback ' + unit, scripts.readback.gu.replace('{value}', '3 ' + unit));
  for (const k of ['age_under2', 'age_2_6', 'age_6_12', 'age_1_2y', 'age_2_5y', 'age_over5', 'age_unknown']) need(k, ST.S[k][1]);
  assertEq(missing.join('\n'), '');
  u.close();
});

test('no Hindi device voice and no pack for Hindi -> told once, and the text stays on screen (never a silent failure)', async () => {
  const u = await open({ noServer: true, voices: [{ lang: 'en-IN' }] });
  await u.chooseLang('hi');
  await waitFor(() => u.app.voiceMode.hi === 'none', 4000, 'no voice');
  assertOk(u.$$('#toasts .toast').some((t) => t.textContent.includes(ST.t('voiceMissing', 'hi', { lang: 'हिन्दी' }))));
  u.click('#orb'); await waitFor(() => u.visible('#converse'));
  assertIncludes(u.text('#qtext'), 'साथी');
  u.close();
});

test('speech output language follows the app language for Hindi and English too', async () => {
  for (const [l, code] of [['hi', 'hi-IN'], ['en', 'en-IN']]) {
    const u = await open({ noServer: true });
    await u.chooseLang(l);
    u.click('#orb'); await waitFor(() => u.utterances.length >= 1);
    assertEq(u.utterances[0].voice.lang, code);
    u.close();
  }
});

// ================================================================ 4. microphone problems: specific, with a way forward
test('microphone BLOCKED on a Mac -> names BOTH places to fix it, offers retry, typing and the self-test', async () => {
  const u = await open({ noServer: true, srError: 'not-allowed', ua: 'mac' });
  await u.chooseLang('en');
  u.click('#orb'); await waitFor(() => u.mic() === 'error', 3000);
  const msg = u.text('#errorBox');
  assertIncludes(msg, 'Privacy & Security'); assertIncludes(msg, 'Chrome');
  assertOk(u.$('#retryBtn') !== null, 'retry');
  assertOk(u.$$('#errorBox button').length >= 3, 'retry + type + self-test');
  u.close();
});

test('microphone blocked on Android Chrome -> the simple address-bar instructions (no Mac wording)', async () => {
  const u = await open({ noServer: true, srError: 'not-allowed', ua: 'android' });
  await u.chooseLang('en');
  u.click('#orb'); await waitFor(() => u.mic() === 'error');
  assertIncludes(u.text('#errorBox'), 'address bar'); assertOk(!u.text('#errorBox').includes('Privacy & Security'));
  u.close();
});

test('Safari -> says Safari is the problem and to use Chrome', async () => {
  const u = await open({ noServer: true, srError: 'not-allowed', ua: 'safari' });
  await u.chooseLang('en');
  u.click('#orb'); await waitFor(() => u.mic() === 'error');
  assertIncludes(u.text('#errorBox'), 'Safari');
  u.close();
});

test('no speech recognition at all -> a message, and the whole journey still works with taps', async () => {
  const u = await open({ noServer: true, speech: false });
  await u.chooseLang('hi');
  u.click('#orb'); await waitFor(() => u.visible('#errorBox'));
  assertIncludes(u.text('#errorBox'), 'Chrome');
  u.click('[data-action="tapmode"]');
  for (const f of ['danger_sign', 'blood', 'vomiting_everything']) { await waitFor(() => u.app.last.ui.expecting === f, 4000, f); u.click('[data-action="no"]'); }
  await waitFor(() => u.app.last.ui.expecting === 'age_months'); u.click('#answers .num:nth-child(4)');
  await waitFor(() => u.app.last.ui.expecting === 'days'); u.click('#answers .num:nth-child(2)');
  await waitFor(() => u.visible('#result'), 4000);
  u.close();
});

test('typing is always available as the alternative to speaking (Gujarati sentence typed)', async () => {
  const u = await open({ noServer: true, speech: false });
  await u.chooseLang('gu');
  u.click('#typeToggle'); assertEq(u.visible('#typeForm'), true);
  u.$('#typeInput').value = 'બાળકને બે દિવસથી ઝાડા છે';
  submitForm(u, '#typeForm');
  await waitFor(() => u.app.session && u.app.session.state.days === 2, 4000);
  u.close();
});

test('mic never starts -> after a few seconds a specific message, not silence', async () => {
  const u = await open({ noServer: true, neverStarts: true });
  await u.chooseLang('hi');
  u.click('#orb'); await waitFor(() => u.mic() === 'starting', 2000);
  await waitFor(() => u.mic() === 'error', 6500, 'timeout error');
  assertIncludes(u.text('#errorBox'), ST.t('errMicStart', 'hi').slice(0, 12));
  u.close();
});

// ================================================================ 5. microphone self-test
test('SELF-TEST all fine -> permission, level, three voices, green verdict', async () => {
  const u = await open({ noServer: true, gum: 'ok', ua: 'mac', voices: [{ lang: 'hi-IN' }, { lang: 'en-IN' }] });
  await u.chooseLang('en');
  u.win.__mera.runDiag(); await waitFor(() => u.app.lastDiag, 6000);
  const d = u.app.lastDiag;
  assertEq(d.status, 'ok'); assertEq(d.key, 'fixOk');
  assertEq(d.report.mic, 'ok'); assertOk(d.report.level > 0.01, 'level measured');
  assertEq(d.report.voices.hi, 'device'); assertEq(d.report.voices.gu, 'pack'); assertEq(d.report.voices.en, 'device');
  assertIncludes(u.text('#diagPanel'), 'Built-in voice');
  u.close();
});

test('SELF-TEST permission denied on a Mac -> the verdict names the exact fix', async () => {
  const u = await open({ noServer: true, gum: 'denied', ua: 'mac' });
  await u.chooseLang('en');
  u.win.__mera.runDiag(); await waitFor(() => u.app.lastDiag, 6000);
  assertEq(u.app.lastDiag.key, 'errDeniedMac');
  assertIncludes(u.text('#diagPanel .verdict'), 'Privacy & Security');
  u.close();
});

test('SELF-TEST no microphone -> says so', async () => {
  const u = await open({ noServer: true, gum: 'notfound' });
  await u.chooseLang('en');
  u.win.__mera.runDiag(); await waitFor(() => u.app.lastDiag, 6000);
  assertEq(u.app.lastDiag.key, 'errNoMic');
  u.close();
});

test('SELF-TEST microphone works but is silent -> says the sound is very faint', async () => {
  const u = await open({ noServer: true, gum: 'ok', silent: true });
  await u.chooseLang('en');
  u.win.__mera.runDiag(); await waitFor(() => u.app.lastDiag, 6000);
  assertEq(u.app.lastDiag.key, 'fixMicSilent');
  u.close();
});

test('SELF-TEST Safari without a recogniser -> names Safari as the cause', async () => {
  const u = await open({ noServer: true, gum: 'ok', speech: false, ua: 'safari' });
  await u.chooseLang('en'); u.win.__mera.runDiag(); await waitFor(() => u.app.lastDiag, 6000);
  assertEq(u.app.lastDiag.key, 'errSafari');
  u.close();
});

test('the self-test verdict is also spoken, in the selected language', async () => {
  const u = await open({ noServer: true, gum: 'ok' });
  await u.chooseLang('hi');
  u.win.__mera.runDiag(); await waitFor(() => u.app.lastDiag, 6000);
  await waitFor(() => u.spoken.includes(ST.t('fixOk', 'hi')), 3000, 'verdict spoken');
  u.close();
});

// ================================================================ 6. help assistant (voice and text, all languages)
const ASKS = [
  ['hi', 'मेरा माइक काम क्यों नहीं कर रहा है?', 'mic_not_working'],
  ['gu', 'મારે નવો કેસ કેવી રીતે બનાવવો?', 'new_case'],
  ['en', 'how do I delete a case', 'delete_case'],
  ['hi', 'मेरा केस कैसे डिलीट करूं?', 'delete_case'],
  ['gu', 'મારું માઇક કેમ કામ નથી કરતું', 'mic_not_working'],
];
for (const [lang, q, id] of ASKS) {
  test('Help, typed (' + lang + '): "' + q + '" -> ' + id + ', shown AND spoken in ' + lang, async () => {
    const u = await open({ noServer: true });
    await u.chooseLang(lang); u.go('help');
    u.$('#helpInput').value = q; submitForm(u, '#helpForm');
    await waitFor(() => u.visible('#helpAnswer') && u.$('#helpAnswer [data-faq]'), 3000, 'answer');
    assertEq(u.$('#helpAnswer [data-faq]').getAttribute('data-faq'), id);
    const steps = ST.faqSteps(id, lang);
    assertEq(u.$$('#helpAnswer li').map((x) => x.textContent).join('|'), steps.join('|'), 'steps shown');
    await waitFor(() => u.spoken.includes(steps[0]), 3000, 'first step spoken');
    assertIncludes(u.text('#helpHeard'), q);
    u.close();
  });
}

test('Help by VOICE: the Gujarati question from the brief is heard (gu-IN), answered in Gujarati, and read aloud', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('gu'); u.go('help');
  u.click('#helpMic'); await waitFor(() => u.$('#helpMic').getAttribute('data-state') === 'listening', 3000);
  assertEq(u.lastSR().lang, 'gu-IN');
  u.say('મારે નવો કેસ કેવી રીતે બનાવવો?');
  await waitFor(() => u.$('#helpAnswer [data-faq="new_case"]'), 3000, 'answer');
  await waitFor(() => u.spoken.includes(ST.faqSteps('new_case', 'gu')[0]), 3000, 'spoken in Gujarati');
  u.close();
});

test('Help by voice: the Hindi microphone question from the brief offers the mic test', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); u.go('help');
  u.click('#helpMic'); await waitFor(() => u.$('#helpMic').getAttribute('data-state') === 'listening');
  assertEq(u.lastSR().lang, 'hi-IN');
  u.say('मेरा माइक काम क्यों नहीं कर रहा है?');
  await waitFor(() => u.$('#helpAnswer [data-faq="mic_not_working"]'), 3000);
  assertOk(u.$('#helpAnswer [data-action="answer-action"]'), 'mic test button');
  u.close();
});

test('Help: tapping any of the common questions shows the full answer (all 12)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); u.go('help');
  for (const id of ST.FAQ_ORDER) {
    u.click('[data-faq="' + id + '"].faq'); await sleep(15);
    assertEq(u.$('#helpAnswer [data-faq]').getAttribute('data-faq'), id);
    assertEq(u.$$('#helpAnswer li').length, ST.faqSteps(id, 'hi').length);
  }
  u.close();
});

test('Help: an open answer follows a language change', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); u.go('help'); u.click('[data-faq="new_case"].faq');
  u.win.__mera.setLang('gu'); await sleep(20);
  assertEq(u.text('#helpAnswer h2'), ST.faqQuestion('new_case', 'gu'));
  assertEq(u.$$('#helpAnswer li').map((x) => x.textContent).join('|'), ST.faqSteps('new_case', 'gu').join('|'));
  u.close();
});

test('Help: something it does not understand gets a kind message, not silence', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en'); u.go('help');
  u.$('#helpInput').value = 'blah blah xyz'; submitForm(u, '#helpForm');
  await waitFor(() => u.visible('#helpAnswer'));
  assertIncludes(u.text('#helpAnswer'), ST.t('helpNoMatch', 'en'));
  u.close();
});

test('a persistent Help button is on every screen and reaches Help from anywhere', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en');
  for (const v of ['talk', 'cases', 'help']) { u.go(v); assertOk(u.visible('#navHelp'), 'Help visible on ' + v); }
  u.go('talk'); u.click('#navHelp'); assertEq(u.visible('#viewHelp'), true);
  u.click('#navTalk'); assertEq(u.visible('#viewTalk'), true);
  u.close();
});

// ================================================================ 7. voice commands everywhere
test('home mic: "मुझे मेरा डैशबोर्ड दिखाओ" opens My cases (not treated as a symptom)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); u.addCases();
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('मुझे मेरा डैशबोर्ड दिखाओ।');
  await waitFor(() => u.visible('#viewCases'), 3000, 'cases screen');
  assertEq(u.app.session.state.days, undefined, 'not sent to the symptom engine');
  u.close();
});

test('home mic: "जरूरी केस दिखाओ" opens the Urgent list', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); u.addCases();
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('जरूरी केस दिखाओ');
  await waitFor(() => u.visible('#viewCases') && u.app.filter === 'urgent', 3000);
  assertEq(u.$$('.caserow').every((r) => r.dataset.level === 'red' || r.dataset.level === 'unclear'), true);
  u.close();
});

test('My cases mic (Gujarati, gu-IN): "પહેલો કેસ ખોલો" opens the first case', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('gu'); u.addCases(); u.go('cases');
  u.click('#casesAsk'); await waitFor(() => u.lastSR());
  assertEq(u.lastSR().lang, 'gu-IN');
  await waitFor(() => u.$('#casesAsk').getAttribute('data-state') === 'listening');
  u.say('પહેલો કેસ ખોલો');
  await waitFor(() => u.$('.sheet'), 3000, 'case sheet');
  assertOk(u.app.openCaseId !== null);
  u.close();
});

test('Help mic: "मेरा नया केस बनाओ" starts a new conversation', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); u.go('help');
  u.click('#helpMic'); await waitFor(() => u.$('#helpMic').getAttribute('data-state') === 'listening');
  u.say('मेरा नया केस बनाओ।');
  await waitFor(() => u.visible('#viewTalk') && u.app.session, 4000, 'new case');
  u.close();
});

test('voice: saying a language name switches the WHOLE app', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); u.go('help');
  u.click('#helpMic'); await waitFor(() => u.$('#helpMic').getAttribute('data-state') === 'listening');
  u.say('ગુજરાતી');
  await waitFor(() => u.app.lang === 'gu', 3000);
  assertIncludes(u.text('#viewHelp h1'), 'મદદ');
  u.close();
});

test('voice: "I need help" on My cases opens Help', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en'); u.addCases(); u.go('cases');
  u.click('#casesAsk'); await waitFor(() => u.$('#casesAsk').getAttribute('data-state') === 'listening');
  u.say('I need help');
  await waitFor(() => u.visible('#viewHelp'), 3000);
  u.close();
});

// ================================================================ 8. deleting ONE case
test('DELETE: open a case, Delete, a confirmation that names the case, Yes -> only that case is gone, instantly, with a success message', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en');
  const ids = u.addCases(); u.go('cases');
  assertEq(u.$$('.caserow').length, 3);
  u.click('.caserow[data-id="' + ids.yellow + '"]');
  assertOk(u.$('.sheet'), 'details sheet'); assertIncludes(u.text('.sheet'), ids.yellow);
  u.click('[data-action="case-delete"]');
  const dlg = u.$('[role="alertdialog"]'); assertOk(dlg, 'confirmation dialog');
  assertIncludes(dlg.textContent, 'Delete this case?');
  assertIncludes(dlg.textContent, ids.yellow, 'names the case');
  assertIncludes(dlg.textContent, ST.t('lvlYellow', 'en'), 'says which kind of case');
  assertIncludes(dlg.textContent, '6-12 months', 'says the child age');
  u.click('[data-action="delete-yes"]');
  assertEq(u.$$('.caserow').length, 2, 'list updated immediately');
  assertEq(u.$$('.caserow').some((r) => r.dataset.id === ids.yellow), false, 'that case is gone');
  assertEq(u.$$('.caserow[data-id="' + ids.red + '"], .caserow[data-id="' + ids.green + '"]').length, 2, 'the others are untouched');
  assertEq(u.win.MeraEngine.store.listCases().length, 2);
  assertEq(u.$('.sheet'), null, 'dialogs closed');
  await waitFor(() => u.$$('#toasts .toast').some((t) => t.textContent.includes('Case deleted')), 3000, 'success message');
  u.close();
});

test('DELETE: "No, keep it" keeps the case; the safe button has focus by default; Escape also cancels', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en'); const ids = u.addCases(); u.go('cases');
  u.click('.caserow[data-id="' + ids.red + '"]'); u.click('[data-action="case-delete"]');
  await sleep(60);
  assertEq(u.doc.activeElement.getAttribute('data-action'), 'delete-no', 'default focus is the safe choice');
  u.click('[data-action="delete-no"]');
  assertEq(u.win.MeraEngine.store.listCases().length, 3);
  u.click('[data-action="case-delete"]'); u.key('Escape');
  assertEq(u.win.MeraEngine.store.listCases().length, 3);
  assertEq(u.$('[role="alertdialog"]'), null);
  u.close();
});

for (const lang of ['hi', 'gu']) {
  test('DELETE in ' + lang + ': confirmation, buttons and success message are in the selected language, and the confirmation is spoken', async () => {
    const u = await open({ noServer: true });
    await u.chooseLang(lang); const ids = u.addCases(); u.go('cases');
    u.click('.caserow[data-id="' + ids.green + '"]'); u.click('[data-action="case-delete"]');
    const dlg = u.$('[role="alertdialog"]');
    assertIncludes(dlg.textContent, ST.t('delTitle', lang)); assertIncludes(dlg.textContent, ST.t('delYes', lang)); assertIncludes(dlg.textContent, ST.t('delNo', lang));
    await waitFor(() => u.spoken.includes(ST.t('delSpoken', lang)), 3000, 'confirmation read aloud');
    u.click('[data-action="delete-yes"]');
    await waitFor(() => u.$$('#toasts .toast').some((t) => t.textContent.includes(ST.t('delDone', lang))), 3000, 'success in ' + lang);
    u.close();
  });
}

test('DELETE by voice: "इस केस को डिलीट करो" asks first; "हाँ" deletes only that case', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); const ids = u.addCases(); u.go('cases');
  u.click('.caserow[data-id="' + ids.red + '"]');
  u.win.__mera.commandText('इस केस को डिलीट करो', 'cases');
  await waitFor(() => u.$('[role="alertdialog"]'), 3000, 'asks for confirmation');
  assertEq(u.win.MeraEngine.store.listCases().length, 3, 'nothing deleted yet');
  await waitFor(() => u.spoken.includes(ST.t('delSpoken', 'hi')));
  u.win.__mera.commandText('हाँ', 'confirm');
  await waitFor(() => u.win.MeraEngine.store.listCases().length === 2, 3000, 'deleted after yes');
  assertEq(u.win.MeraEngine.store.listCases().some((c) => c.id === ids.red), false);
  u.close();
});

test('DELETE by voice with nothing open: tells her to open a case first (never deletes blindly)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en'); u.addCases(); u.go('cases');
  u.win.__mera.commandText('delete case', 'cases');
  await waitFor(() => u.$$('#toasts .toast').some((t) => t.textContent.includes(ST.t('cmdDeleteWhich', 'en'))));
  assertEq(u.win.MeraEngine.store.listCases().length, 3);
  u.close();
});

test('DELETE: the confirmation can be answered with the mic button inside the dialog ("नहीं" keeps it)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi'); const ids = u.addCases(); u.go('cases');
  u.click('.caserow[data-id="' + ids.red + '"]'); u.click('[data-action="case-delete"]');
  u.click('[data-action="delete-voice"]'); await waitFor(() => u.lastSR());
  await waitFor(() => u.$('[data-action="delete-voice"]').getAttribute('data-state') === 'listening');
  u.say('नहीं');
  await waitFor(() => !u.$('[role="alertdialog"]'), 3000);
  assertEq(u.win.MeraEngine.store.listCases().length, 3);
  u.close();
});

test('DELETE with a shared server: also deleted on the server, and a stale copy cannot bring it back', async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  const u = await open({ base, lang: 'en' });
  await waitFor(() => u.app.serverOnline === true, 4000, 'server');
  const ids = u.addCases(); await sleep(250);
  assertOk((await (await fetch(base + '/api/cases')).json()).some((c) => c.id === ids.red), 'server has it');
  u.go('cases'); u.click('.caserow[data-id="' + ids.red + '"]'); u.click('[data-action="case-delete"]'); u.click('[data-action="delete-yes"]');
  await sleep(400);
  const after = await (await fetch(base + '/api/cases')).json();
  assertEq(after.some((c) => c.id === ids.red), false, 'gone from the server');
  assertEq(after.some((c) => c.id === ids.yellow), true, 'others untouched on the server');
  u.win.MeraEngine.store.merge(after.concat([{ id: ids.red, level: 'red', createdAt: new Date().toISOString(), updatedAt: new Date(Date.now() + 5000).toISOString() }]));
  assertEq(u.win.MeraEngine.store.listCases().some((c) => c.id === ids.red), false, 'a stale copy cannot resurrect it');
  u.close();
});

test('DELETE when the server is unreachable: gone on this phone at once, an honest message, retried later', async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  const u = await open({ base, lang: 'en', failDelete: true });
  await waitFor(() => u.app.serverOnline === true, 4000);
  const ids = u.addCases(); await sleep(250);
  u.go('cases'); u.click('.caserow[data-id="' + ids.green + '"]'); u.click('[data-action="case-delete"]'); u.click('[data-action="delete-yes"]');
  assertEq(u.$$('.caserow').some((r) => r.dataset.id === ids.green), false, 'gone from the list immediately');
  await waitFor(() => u.$$('#toasts .toast').some((t) => t.textContent.includes(ST.t('delSyncLater', 'en'))), 4000, 'sync-later message');
  assertEq(u.win.MeraEngine.store.getPendingDeletes().includes(ids.green), true, 'remembered for retry');
  u.close();
});

test('mark as seen, and the 4-hour check from a SAVED case (works after reopening the app)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en'); const ids = u.addCases(); u.go('cases');
  u.click('.caserow[data-id="' + ids.red + '"]'); u.click('[data-action="case-seen"]');
  assertEq(u.win.MeraEngine.store.listCases().find((c) => c.id === ids.red).visited, true);
  u.click('.caserow[data-id="' + ids.yellow + '"]'); u.click('[data-action="case-check"]');
  await waitFor(() => u.visible('#viewTalk') && u.app.last && u.app.last.ui.expecting === 'better', 3000, 'follow-up question');
  u.click('[data-action="no"]');
  await waitFor(() => u.win.MeraEngine.store.listCases().find((c) => c.id === ids.yellow).level === 'red', 3000, 'case escalated');
  u.close();
});

test('My cases: friendly empty state with one clear button; filters; urgent badge counts unseen urgent cases', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en'); u.go('cases');
  assertEq(u.visible('#casesEmpty'), true); assertIncludes(u.text('#casesEmpty'), 'No cases yet');
  u.click('#casesEmpty a'); assertEq(u.visible('#viewTalk'), true);
  u.addCases(); u.go('cases');
  assertEq(u.text('#casesBadge'), '1');
  u.click('#filters [data-filter="urgent"]'); assertEq(u.$$('.caserow').length, 1);
  u.click('#filters [data-filter="all"]'); assertEq(u.$$('.caserow').length, 3);
  assertEq(u.$$('.caserow')[0].dataset.level, 'red', 'most urgent first');
  u.close();
});

// ================================================================ 9. keyboard and keypad phones
test('KEYPAD: number keys answer questions (2 = No), * opens Help', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en');
  u.click('[data-sample="0"]'); await waitFor(() => u.app.last && u.app.last.ui.expecting === 'danger_sign');
  u.key('2'); await waitFor(() => u.app.last.ui.expecting === 'blood', 3000, 'key 2 = No');
  u.key('2'); await waitFor(() => u.app.last.ui.expecting === 'vomiting_everything');
  u.key('2'); await waitFor(() => u.app.last.ui.expecting === 'age_months');
  u.key('3'); await waitFor(() => u.visible('#result'), 3000, 'key 3 = third age option -> result');
  u.key('*'); assertEq(u.visible('#viewHelp'), true);
  u.close();
});

test('KEYPAD: in the language picker 1 = Auto, 2 = Hindi, 3 = Gujarati, 4 = English; Tab stays inside a dialog; Escape closes it', async () => {
  const u = await open({ noServer: true });
  u.click('#langBtn'); assertEq(u.visible('#langGate'), true);
  u.key('3'); await sleep(30);
  assertEq(u.app.lang, 'gu'); assertEq(u.app.langMode, 'manual'); assertEq(u.visible('#langGate'), false);
  u.click('#langBtn'); u.key('1'); await sleep(30); assertEq(u.app.langMode, 'auto');
  u.click('#langBtn'); u.key('Escape'); assertEq(u.visible('#langGate'), false);
  u.addCases(); u.go('cases'); u.click('.caserow');
  const sheet = u.$('.sheet');
  const fs = [...sheet.querySelectorAll('button')]; fs[fs.length - 1].focus();
  u.key('Tab', fs[fs.length - 1]);
  assertOk(sheet.contains(u.doc.activeElement), 'Tab wraps inside the dialog');
  u.key('Escape'); assertEq(u.$('.sheet'), null);
  u.close();
});

test('KEYPAD: key 0 toggles the microphone on Talk and on Help', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en');
  u.key('0'); await waitFor(() => u.mic() === 'listening', 3000);
  u.go('help'); u.key('0'); await waitFor(() => u.$('#helpMic').getAttribute('data-state') === 'listening', 3000);
  u.close();
});

test('every interactive element is a real button, link or input (so Tab / D-pad / Enter always work)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en'); u.addCases();
  for (const v of ['talk', 'cases', 'help']) {
    u.go(v);
    assertEq(u.$$('[onclick]:not(button):not(a), div[role="button"], span[role="button"]').length, 0, v + ' has fake buttons');
  }
  assertOk(u.$$('a[href]').every((a) => a.getAttribute('href')), 'every link has a destination');
  u.close();
});

// ================================================================ 10. navigation and dead buttons
test('NO DEAD BUTTONS: every visible button and link on every screen does something', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en');
  const snap = () => u.doc.body.innerHTML + '|' + u.app.mic + '|' + u.app.view + '|' + u.app.stage + '|' + u.app.lang + '|' + u.app.muted + '|' + u.spoken.length + '|' + u.$$('#toasts .toast').length;
  const dead = [];
  const cleanUp = () => { u.$$('.sheet-bg').forEach((s) => s.remove()); u.$('#langGate').hidden = true; if (u.app.muted) u.click('#soundBtn'); };
  const probe = async (label, sel, prepare, skip) => {
    await prepare();
    const n = u.$$(sel).filter((e) => !e.closest('[hidden]') && !(skip && skip(e))).length;
    for (let i = 0; i < n; i++) {
      await prepare();
      const el = u.$$(sel).filter((e) => !e.closest('[hidden]') && !(skip && skip(e)))[i];
      if (!el) continue;
      const b = snap(); el.click(); await sleep(40);
      if (snap() === b && !/^tel:/.test(el.getAttribute('href') || '')) dead.push(label + ': ' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40));
      cleanUp();
    }
  };
  const talk = async () => { cleanUp(); u.go('talk'); if (u.app.stage === 'result') u.click('#newCaseBtn'); else if (u.app.stage === 'converse') u.click('#restartBtn'); await sleep(30); };
  const cases = async () => { cleanUp(); u.go('cases'); };
  const help = async () => { cleanUp(); u.go('help'); };
  await talk(); const planted = u.doc.createElement('button'); planted.className = 'planted'; planted.textContent = 'dead'; u.$('#welcome').append(planted);
  await probe('self-check', '.planted', talk); assertEq(dead.length, 1, 'the audit missed a planted dead button'); dead.length = 0; planted.remove();
  await probe('top bar', '#langBtn, #soundBtn', talk);
  await probe('bottom bar', '.nav:not([aria-current="page"])', talk);
  await probe('welcome', '#typeToggle, .chip[data-sample]', talk);
  u.addCases();
  await probe('my cases', '#filters button:not([aria-pressed="true"]), #casesListen, .caserow, .brand', cases);
  await probe('help', '.faq, #helpMic', help);
  assertEq(dead.join(' | '), '');
  u.close();
});

test('navigation is a view switch (cannot be a dead link)', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en');
  u.click('#navCases'); assertEq(u.visible('#viewCases'), true); assertEq(u.visible('#viewTalk'), false);
  u.click('#navHelp'); assertEq(u.visible('#viewHelp'), true);
  u.click('.brand'); assertEq(u.visible('#viewTalk'), true);
  u.close();
});

test('SOUND button: muted -> Listen explains why; unmuted -> speaks', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('en');
  u.click('#soundBtn'); assertEq(u.$('#soundBtn').getAttribute('aria-pressed'), 'true');
  u.go('help'); u.click('[data-faq="new_case"].faq');
  const n = u.$$('#toasts .toast').length; u.click('[data-action="answer-listen"]');
  assertOk(u.$$('#toasts .toast').length > n, 'toast explains sound is off'); assertIncludes(u.$$('#toasts .toast').pop().textContent, 'Sound is off');
  u.close();
});

// ================================================================ 11. the original journey, honest wording, standalone, logo
test('JOURNEY (Hindi, speech + taps) -> yellow result with ORS steps, zinc, 108; recorded in My cases; no false promise of an alert', async () => {
  const u = await open({ noServer: true });
  await u.chooseLang('hi');
  u.click('#orb'); await waitFor(() => u.mic() === 'listening');
  u.say('बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है');
  for (const f of ['danger_sign', 'blood', 'vomiting_everything']) { await waitFor(() => u.app.last.ui.expecting === f, 4000, f); u.click('[data-action="no"]'); }
  await waitFor(() => u.app.last.ui.expecting === 'age_months'); await waitFor(() => u.mic() === 'listening');
  u.say('आठ महीने');
  await waitFor(() => u.visible('#result'), 4000);
  assertEq(u.$('.banner').dataset.level, 'yellow');
  assertEq(u.$$('#result .steps li').length, 5);
  assertEq(u.$('[data-action="call108"]').getAttribute('href'), 'tel:108');
  assertIncludes(u.text('.ashapill'), 'दर्ज');
  assertOk(!/खबर कर रही|खबर भेज/.test(u.text('#result')), 'no false promise of an alert');
  u.click('.ashapill a'); assertEq(u.visible('#viewCases'), true); assertEq(u.$$('.caserow').length, 1);
  u.close();
});

test('STANDALONE single file: works with no server and no sibling files, including the Gujarati voice pack', async () => {
  const u = await open({ noServer: true, standalone: true, voices: [{ lang: 'en-IN' }] });
  await u.chooseLang('gu');
  await waitFor(() => u.app.voiceMode.gu === 'pack', 4000, 'pack inline');
  u.click('#orb'); await waitFor(() => u.clipsPlayed.length >= 2, 4000, 'clips');
  assertOk(u.$('#favicon').getAttribute('href').startsWith('data:image/svg+xml'), 'favicon is inline');
  u.close();
});

test('logo and app icon: brand mark in the header and the picker; icon links are present', async () => {
  const u = await open({ noServer: true });
  assertOk(u.$('#logoSlot svg'), 'header logo');
  u.click('#langBtn'); assertOk(u.$('#langGate .logo svg'), 'picker logo');
  assertOk(u.$('link[rel="manifest"]') && u.$('link[rel="apple-touch-icon"]'), 'app icon links');
  u.close();
});

// ================================================================ run
(async () => {
  await new Promise((r) => server.listen(0, r));
  let failed = 0, ran = 0;
  for (const t of tests) {
    if (process.env.ONLY && !t.name.includes(process.env.ONLY)) continue;
    ran++;
    try { await t.fn(); console.log('  ok  ' + t.name); }
    catch (e) { failed++; console.log('  FAIL ' + t.name + '\n       ' + (e && e.message)); }
  }
  console.log('\n' + (ran - failed) + '/' + ran + ' UI checks passed.');
  server.close();
  process.exit(failed ? 1 : 0);
})();
