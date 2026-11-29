/**
 * Mera Sathi: the application (browser).
 *
 * One global language drives EVERY screen through strings.js (E.strings). Voice is available on every screen
 * (Talk, My cases, Help); touch, keyboard and keypad shortcuts always work too. Speech lives in voice.js.
 */
(function () {
  'use strict';
  var E = window.MeraEngine, V = window.MeraVoice;
  if (!E || !V) { var f = document.getElementById('fatal'); if (f) f.hidden = false; var m = document.querySelector('main'); if (m) m.hidden = true; return; }
  var ST = E.strings, ASSIST = E.assistant, EX = E.extract;

  // ================================================================ helpers
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function h(tag, props) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === false || v == null) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) {
      [].concat(arguments[i]).forEach(function (c) { if (c == null || c === false) return; el.append(c.nodeType ? c : document.createTextNode(String(c))); });
    }
    return el;
  }

  var LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12a0aa"/><stop offset="1" stop-color="#075a62"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#mg)"/><path fill="#fff" d="M32 50C14 38 9 28 9 22c0-6.5 5-10.5 11-10.5 5 0 9.5 2.5 12 7 2.5-4.5 7-7 12-7 6 0 11 4 11 10.5 0 6-5 16-23 28.5z"/><path fill="#fff" d="M17.5 41 11 54l16-7.5z"/><g fill="#0a6a72"><rect x="23.5" y="23" width="4.4" height="11" rx="2.2"/><rect x="29.8" y="18.5" width="4.4" height="20" rx="2.2"/><rect x="36.1" y="22" width="4.4" height="13" rx="2.2"/></g><circle cx="51.5" cy="12.5" r="5.2" fill="#f5b301"/></svg>';

  var ICONS = {
    mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    volumeOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    tick: '<polyline points="20 6 9 17 4 12"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    xcircle: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
    keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2"/>',
    droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    pill: '<path d="M10.5 20.5L3.5 13.5a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7z"/><line x1="8.5" y1="8.5" x2="15.5" y2="15.5"/>',
    chevron: '<polyline points="6 9 12 15 18 9"/>',
    chevronR: '<polyline points="9 18 15 12 9 6"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>'
  };
  function icon(name, size) {
    var s = document.createElement('span');
    s.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (size || 24) + '" height="' + (size || 24) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
    return s.firstChild;
  }
  function hydrateIcons(root) {
    $$('[data-icon]', root || document).forEach(function (el) {
      if (el.firstChild) return;
      el.append(icon(el.getAttribute('data-icon'), parseInt(el.getAttribute('data-size') || '24', 10)));
    });
  }
  function kbd(n) { return h('span', { class: 'kbd', 'aria-hidden': 'true', text: String(n) }); }

  // ================================================================ preferences + state
  var memPrefs = {};
  var pref = {
    get: function (k) { try { var v = window.localStorage.getItem('mera.' + k); if (v !== null) return v; } catch (e) { /* blocked */ } return memPrefs[k] !== undefined ? memPrefs[k] : null; },
    set: function (k, v) { memPrefs[k] = v; try { window.localStorage.setItem('mera.' + k, v); } catch (e) { /* memory only */ } }
  };

  function guessLang() {
    var n = String((navigator.languages && navigator.languages[0]) || navigator.language || 'hi').toLowerCase();
    return n.indexOf('gu') === 0 ? 'gu' : 'hi';   // Hindi is the most likely first guess; she is never asked to choose
  }
  var savedLang = pref.get('lang'), savedMode = pref.get('langMode');
  var hasLang = ST.LANG_LIST.indexOf(savedLang) >= 0;
  var app = {
    lang: hasLang ? savedLang : guessLang(),
    // 'auto' (default): the app finds her language from what she says. 'manual': she chose one; nothing overrides it.
    langMode: savedMode === 'auto' ? 'auto' : savedMode === 'manual' ? 'manual' : (hasLang ? 'manual' : 'auto'),
    autoDone: false, autoToken: 0,
    view: 'talk', stage: 'welcome', mic: 'idle', session: null, last: null, result: null,
    autoListen: true, muted: pref.get('muted') === '1', consentHeard: false, speakId: 0,
    voiceMode: {}, warned: {}, qTotal: null, filter: 'all', openCaseId: null, serverOnline: false,
    clearArmed: false, helpAnswerId: null, keyMode: false, pendingYesNo: null, lastDiag: null
  };
  function T(key, vars) { return ST.t(key, app.lang, vars); }

  // ================================================================ toasts and sheets
  function toast(msg, opts) {
    opts = opts || {};
    var node = h('div', { class: 'toast ' + (opts.type || ''), role: 'status' }, h('span', { text: msg }));
    if (opts.action) node.append(h('button', { type: 'button', text: opts.action.label, onclick: function () { node.remove(); opts.action.onClick(); } }));
    $('#toasts').append(node);
    setTimeout(function () { node.remove(); }, opts.ms || 5200);
    return node;
  }

  var sheets = [];
  function focusables(root) {
    return $$('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])', root).filter(function (el) { return !el.closest('[hidden]'); });
  }
  function openSheet(o) {
    var head = h('div', { class: 'sheet-head ' + (o.tone || 'plain') }, o.icon ? icon(o.icon, 40) : null, h('h2', { id: 'sheetTitle' + sheets.length, text: o.title }));
    var sheet = h('div', { class: 'sheet', role: o.alert ? 'alertdialog' : 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheetTitle' + sheets.length },
      head, h('div', { class: 'sheet-body' }, o.body || []), h('div', { class: 'sheet-actions' }, o.actions || []));
    var bg = h('div', { class: 'sheet-bg' }, sheet);
    var entry = { el: bg, sheet: sheet, onClose: o.onClose, opener: document.activeElement, alert: !!o.alert };
    if (!o.alert) bg.addEventListener('click', function (e) { if (e.target === bg) closeSheet(entry); });
    $('#sheetRoot').append(bg);
    sheets.push(entry);
    var first = $('[data-autofocus]', sheet) || focusables(sheet)[0];
    if (first) setTimeout(function () { try { first.focus(); } catch (e) { /* ignore */ } }, 20);
    return entry;
  }
  function closeSheet(entry) {
    var i = sheets.indexOf(entry); if (i < 0) return;
    sheets.splice(i, 1); entry.el.remove();
    if (entry.opener && document.contains(entry.opener)) { try { entry.opener.focus(); } catch (e) { /* ignore */ } }
    if (entry.onClose) entry.onClose();
  }
  function closeTopSheet() { var e = sheets[sheets.length - 1]; if (e) { closeSheet(e); return true; } return false; }
  function closeAllSheets() { while (sheets.length) closeSheet(sheets[sheets.length - 1]); }

  // ================================================================ language (ONE global setting)
  function updateSoundBtn() {
    var b = $('#soundBtn'); b.innerHTML = ''; b.append(icon(app.muted ? 'volumeOff' : 'volume', 28));
    b.setAttribute('aria-pressed', String(app.muted));
    b.setAttribute('aria-label', app.muted ? T('soundOffLabel') : T('soundOnLabel'));
    b.title = b.getAttribute('aria-label');
  }
  function applyI18n() {
    $$('[data-i18n]').forEach(function (el) { el.textContent = T(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', T(el.getAttribute('data-i18n-ph'))); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', T(el.getAttribute('data-i18n-aria'))); });
    document.documentElement.lang = app.lang;
    $('#brandName').textContent = T('brand'); $('#brandSub').textContent = T('brandSub');
    $('#langBtnText').textContent = ST.LANG_NAMES[app.lang];
    $('#langAutoTag').textContent = app.langMode === 'auto' ? T('langAutoShort') : '';
    $('#langBtn').setAttribute('aria-label', T('langAria') + ': ' + ST.LANG_NAMES[app.lang] + (app.langMode === 'auto' ? ' (' + T('langAutoShort') + ')' : ''));
    $('#skipLink').textContent = T('skip');
    document.title = T('brand') + ' · Mera Sathi';
    updateSoundBtn();
    setMic(app.mic);
    buildSamples(); renderCases(); renderHelp(); updateBadge();
    if (!$('#langGate').hidden) buildLangGate();
  }

  function checkVoice(lang) {
    return V.prepare(lang).then(function (mode) {
      app.voiceMode[lang] = mode;
      if (lang !== app.lang || app.muted) return mode;
      var k = lang + mode;
      if (mode === 'pack' && !app.warned[k]) { app.warned[k] = true; toast(T('voicePackUsed', { lang: ST.langLabel(lang, app.lang) }), { ms: 4500 }); }
      else if (mode === 'none' && !app.warned[k]) { app.warned[k] = true; toast(T(V.canSpeak ? 'voiceMissing' : 'noSynth', { lang: ST.langLabel(lang, app.lang) }), { ms: 4500 }); }
      return mode;
    });
  }

  /** The single place the language changes. Everything on every screen follows. */
  function setLang(l, opts) {
    if (ST.LANG_LIST.indexOf(l) < 0) return;
    opts = opts || {};
    var changed = l !== app.lang;
    app.lang = l; pref.set('lang', l);
    if (!opts.detected) { app.langMode = 'manual'; pref.set('langMode', 'manual'); if (app.session) app.session.autoDetect = false; }
    applyI18n();
    checkVoice(l);
    if (changed && app.session) {
      stopSpeech(); stopListen();
      if (app.stage === 'result') {
        app.session.lang = l;
        var r = E.represent(app.session);
        if (r) { app.last = r; app.result = r; renderResult(r); }
      } else if (app.view === 'talk') {
        run({ setLang: l }, '', 'tap');
      } else { app.session.lang = l; }
    }
  }

  /** Detect-automatically mode: she just speaks, the app finds the language. */
  function setAuto() {
    app.langMode = 'auto'; app.autoDone = false; pref.set('langMode', 'auto');
    if (app.session) app.session.autoDetect = true;
    applyI18n();
  }
  /** The language picker: "detect automatically" plus the three languages. Opened from the top bar only. */
  function buildLangGate() {
    var gate = $('#langGate'); gate.innerHTML = ''; gate.hidden = false;
    gate.setAttribute('role', 'dialog'); gate.setAttribute('aria-modal', 'true');
    var logo = h('div', { class: 'logo' }); logo.innerHTML = LOGO;
    var ids = ['auto'].concat(ST.LANG_LIST);
    var opts = ids.map(function (id, i) {
      var isAuto = id === 'auto';
      var checked = isAuto ? app.langMode === 'auto' : (app.langMode === 'manual' && id === app.lang);
      return h('button', { type: 'button', class: 'langopt' + (isAuto ? ' auto' : ''), role: 'radio', lang: isAuto ? null : id, 'aria-checked': String(checked), 'data-lang': id, 'data-k': String(i + 1), 'data-autofocus': i === 0 ? true : false, onclick: function () { chooseLang(id); } },
        h('span', { class: 'lo-text' }, h('span', { text: isAuto ? T('langAuto') : ST.LANG_NAMES[id] }), isAuto ? h('small', { text: T('langAutoHint') }) : null), kbd(i + 1));
    });
    var inner = h('div', { class: 'gate-in' }, logo, h('h1', { text: T('langTitle') }), h('div', { class: 'langopts', role: 'radiogroup', 'aria-label': T('langAria') }, opts),
      h('button', { type: 'button', class: 'btn ghost', style: 'margin-top:14px', onclick: function () { gate.hidden = true; $('#langBtn').focus(); } }, T('close')));
    gate.append(inner);
    var f1 = $('[data-autofocus]', gate); if (f1) setTimeout(function () { try { f1.focus(); } catch (e) { /* ignore */ } }, 30);
  }
  function chooseLang(id) {
    $('#langGate').hidden = true;
    if (id === 'auto') setAuto(); else setLang(id);
    if (canSpeakNow()) speakAll([T('heroTitle')]);   // she hears it right away, in her language
  }
  /** The app has worked out her language from what she said: the whole app follows (saved, but still in auto mode). */
  function adoptDetected(lang) {
    app.autoDone = true;
    if (app.session) app.session.lang = lang;
    if (lang !== app.lang) { app.lang = lang; pref.set('lang', lang); applyI18n(); checkVoice(lang); }
  }

  // ================================================================ routing
  var ROUTES = { talk: '#/', cases: '#/cases', help: '#/help' };
  function setView(name, opts) {
    opts = opts || {};
    if (!ROUTES[name]) name = 'talk';
    var prev = app.view; app.view = name;
    ['talk', 'cases', 'help'].forEach(function (v) {
      $('#view' + v.charAt(0).toUpperCase() + v.slice(1)).hidden = v !== name;
      var n = $('#nav' + v.charAt(0).toUpperCase() + v.slice(1)); n.setAttribute('aria-current', v === name ? 'page' : 'false');
    });
    if (prev !== name) { stopSpeech(); stopListen(); if (app.mic === 'listening' || app.mic === 'speaking' || app.mic === 'starting') setMic('idle'); }
    if (name === 'cases') { syncInit(); renderCases(); }
    if (name === 'help') renderHelp();
    if (!opts.noScroll) { try { window.scrollTo(0, 0); } catch (e) { /* not available */ } }
    if (!opts.noFocus) { try { $('#main').focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function go(name) {
    setView(name);
    try { var t = ROUTES[name]; if (location.hash !== t && !(name === 'talk' && (location.hash === '' || location.hash === '#'))) location.hash = t; } catch (e) { /* sandboxed: the view already switched */ }
  }
  function viewFromHash() { return /^#\/cases/.test(location.hash) ? 'cases' : /^#\/help/.test(location.hash) ? 'help' : 'talk'; }
  window.addEventListener('hashchange', function () { var w = viewFromHash(); if (w !== app.view) setView(w); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-route]');
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute('data-route'));
  });
  document.addEventListener('pointerdown', function () { app.keyMode = false; });

  // ================================================================ speaking
  function canSpeakNow() { return !app.muted && app.voiceMode[app.lang] !== 'none' && (V.canSpeak || app.voiceMode[app.lang] === 'pack'); }
  function stopSpeech() { app.speakId++; V.cancel(); }
  /** Speak lines one after another. Returns false if something else took over (so callers stop). */
  async function speakAll(lines, onFirst) {
    var id = ++app.speakId;
    for (var i = 0; i < lines.length; i++) {
      if (id !== app.speakId) return false;
      if (i === 0 && onFirst) onFirst();
      var r = await V.speak(ST.spokenText(lines[i], app.lang), app.lang);
      if (id !== app.speakId || r === 'cancelled') return false;
      if (r === 'none') await sleep(80);
    }
    return id === app.speakId;
  }
  /** Say something short: shown as a message AND spoken. */
  function respond(key, vars, opts) {
    var text = T(key, vars);
    toast(text, opts);
    return canSpeakNow() ? speakAll([text]) : Promise.resolve(true);
  }
  /** For buttons she pressed on purpose (Repeat, Listen): never fail silently, say why. */
  function canSpeakExplain() {
    if (app.muted) { toast(T('soundOffMsg'), { ms: 4200 }); return false; }
    if (!V.canSpeak && app.voiceMode[app.lang] !== 'pack') { toast(T('noSynth'), { ms: 4200 }); return false; }
    if (app.voiceMode[app.lang] === 'none') { toast(T('voiceMissing', { lang: ST.langLabel(app.lang, app.lang) }), { ms: 4200 }); return false; }
    return true;
  }

  // ================================================================ listening (any screen)
  var listenCtl = null;
  function stopListen() { var c = listenCtl; listenCtl = null; if (c) c.stop(); else V.stopListening(); }
  /** ui: { state(s), interim(text), error(msgKey, code) }. onResult({text, confidence}). */
  function listenFor(ui, onResult, lang) {
    stopListen();
    ui.state('starting');
    var ctl = V.listen({ lang: lang || app.lang, onstart: function () { ui.state('listening'); }, oninterim: function (t) { ui.interim(t); } });
    listenCtl = ctl;
    ctl.promise.then(function (res) {
      if (listenCtl !== ctl) return;
      listenCtl = null;
      if (res.aborted) return ui.state('paused');
      ui.state('processing');
      onResult(res);
    }, function (err) {
      if (listenCtl !== ctl) return;
      listenCtl = null;
      ui.state('error');
      ui.error(V.explainError(err && err.code), err && err.code);
    });
  }
  function miniUi(btn, labelEl, idleKey, statusEl, errBox) {
    var KEYS = { idle: idleKey, starting: 'sStarting', listening: 'sListening', processing: 'sProcessing', speaking: 'sSpeaking', paused: idleKey, error: idleKey };
    return {
      state: function (s) { btn.setAttribute('data-state', s); if (labelEl) labelEl.textContent = T(KEYS[s] || idleKey); if (s === 'listening' && statusEl) statusEl.textContent = ''; },
      interim: function (t) { if (statusEl) { statusEl.innerHTML = ''; statusEl.append(document.createTextNode(T('youSaid') + ' '), h('b', { text: t })); } },
      error: function (key) {
        if (errBox) { errBox.hidden = false; errBox.innerHTML = ''; errBox.append(errorCard(key)); }
        else if (statusEl) statusEl.textContent = T(key);
      }
    };
  }
  function errorCard(key, extraActions) {
    var actions = h('div', { class: 'row' }, extraActions || [],
      h('button', { type: 'button', class: 'btn small', onclick: function () { go('help'); setTimeout(runDiag, 60); } }, icon('help', 22), T('helpMicTest')));
    return h('div', { class: 'errbox', role: 'alert' }, icon('xcircle', 28), h('div', {}, h('p', { text: T(key) }), actions));
  }

  // ================================================================ TALK: microphone orb
  var orb = $('#orb');
  var STATE_KEY = { idle: 'sIdle', starting: 'sStarting', listening: 'sListening', processing: 'sProcessing', speaking: 'sSpeaking', paused: 'sPaused', error: 'sError' };
  var HINT_KEY = { listening: 'hListening', speaking: 'hSpeaking', paused: 'hPaused', error: 'hError' };
  var STATE_ICON = { speaking: 'volume' };
  function setMic(state) {
    app.mic = state;
    orb.setAttribute('data-state', state);
    var label = T(STATE_KEY[state]), hint = HINT_KEY[state] ? T(HINT_KEY[state]) : '';
    if (state === 'idle' && app.langMode === 'auto' && !app.autoDone && app.stage === 'welcome') {   // she can speak in any of the three
      hint = ST.LANG_LIST.filter(function (l) { return l !== app.lang; }).map(function (l) { return ST.t('sIdle', l); }).join(' · ');
    }
    $('#orbLabel').textContent = label; $('#orbHint').textContent = hint;
    orb.setAttribute('aria-label', label + (hint ? '. ' + hint : ''));
    orb.setAttribute('aria-busy', String(state === 'starting' || state === 'processing'));
    $('#bars').hidden = state !== 'listening';
    var slot = $('#orbIcon'); slot.innerHTML = ''; slot.append(icon(STATE_ICON[state] || 'mic', 74));
    document.body.setAttribute('data-mic', state);
  }
  function showLive(text, kind) {
    var live = $('#live'); live.innerHTML = '';
    if (!text) return;
    live.append(document.createTextNode((kind === 'tap' ? T('tapped') : T('youSaid')) + ' '), h('b', { text: text }));
  }
  var talkUi = {
    state: function (s) { if (app.view === 'talk') setMic(s); },
    interim: function (t) { showLive(t, 'voice'); },
    error: function (key) { fail(key); }
  };
  function clearError() { var b = $('#errorBox'); b.hidden = true; b.innerHTML = ''; }
  function fail(key) {
    stopListen();
    if (key !== 'errNoSR' && key !== 'errSafari') { stopSpeech(); setMic('error'); }
    var box = $('#errorBox'); box.hidden = false; box.innerHTML = '';
    var extra = [];
    if (['errDenied', 'errDeniedMac', 'errNetwork', 'errNoMic', 'errMicStart'].indexOf(key) >= 0) {
      extra.push(h('button', { type: 'button', class: 'btn primary small', id: 'retryBtn', onclick: function () { if (app.session) startListening(); else startFromMic(); } }, icon('refresh', 22), T('retry')));
    }
    if (key === 'errEngine') extra.push(h('button', { type: 'button', class: 'btn primary small', onclick: resetToWelcome }, icon('plus', 22), T('newCase')));
    extra.push(h('button', { type: 'button', class: 'btn small', onclick: function () { openType(true); } }, icon('keyboard', 22), T('typeInstead')));
    box.append(errorCard(key, extra));
    // speak the explanation too: someone who cannot read the screen still learns what to do
    if (canSpeakNow() && key !== 'errEngine') speakAll([T(key)]);
    try { box.scrollIntoView && box.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
  }
  function onTalkResult(res) { submit(res.text, res.confidence, 'voice'); }
  function startListening() {
    clearError();
    if (!V.canListen) return fail(V.explainError('no-sr'));
    app.autoToken++;
    var auto = app.langMode === 'auto' && !app.autoDone && app.session && app.session.expecting === 'free';
    if (!auto) return listenFor(talkUi, onTalkResult, app.lang);
    listenAuto(app.autoToken, [app.lang].concat(ST.LANG_LIST.filter(function (l) { return l !== app.lang; })), 0, []);
  }
  /** Did the recogniser understand her, or guess the wrong language and produce nonsense? */
  function understood(text) {
    if (!text) return false;
    var x = EX.extract(text, { expecting: 'free' });
    return !!(x.emergency || Object.keys(x.fields).length || ASSIST.looksLikeChildTalk(text) || ASSIST.route(text, { view: 'talk' }).type !== 'unknown');
  }
  /**
   * Automatic language detection. A browser must be told a language BEFORE it listens, so: listen in the most
   * likely language; if what comes back does not make sense, say "please say it again" in the NEXT language and
   * listen in that one; stop at the first that makes sense. Then the whole app switches to that language.
   */
  function listenAuto(token, order, idx, tried) {
    var cand = order[idx];
    listenFor(talkUi, function (res) {
      if (token !== app.autoToken) return;
      var ok = understood(res.text);
      tried.push({ lang: cand, res: res, ok: ok });
      if (ok || idx === order.length - 1) {
        var heard = tried.filter(function (t) { return t.res.text; }).sort(function (x, y) { return (y.res.confidence || 0) - (x.res.confidence || 0); })[0];
        var pick = ok ? tried[tried.length - 1] : (heard || tried[0]);
        adoptDetected(pick.lang);
        return submit(pick.res.text, pick.res.confidence, 'voice');
      }
      var next = order[idx + 1];
      $('#live').textContent = ST.t('listeningIn', next, { lang: ST.langLabel(next, next) });
      setMic('speaking');
      return V.speak(ST.t('retryPrompt', next), next).then(function () {
        if (token !== app.autoToken || app.view !== 'talk' || !app.session) return;
        listenAuto(token, order, idx + 1, tried);
      });
    }, cand);
  }

  // ================================================================ TALK: typing
  function openType(focus) {
    $('#typeForm').hidden = false; $('#typeToggle').setAttribute('aria-expanded', 'true');
    if (focus) setTimeout(function () { $('#typeInput').focus(); }, 30);
  }
  $('#typeToggle').addEventListener('click', function () {
    var open = $('#typeForm').hidden; $('#typeForm').hidden = !open; this.setAttribute('aria-expanded', String(open));
    if (open) $('#typeInput').focus();
  });
  $('#typeForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var v = $('#typeInput').value.trim();
    if (!v) { $('#typeInput').focus(); return; }
    $('#typeInput').value = '';
    stopSpeech(); stopListen(); clearError();
    if (!app.session) { app.autoListen = false; await startSession({ silent: true }); }
    submit(v, null, 'typed');
  });

  // ================================================================ TALK: conversation
  async function startSession(opts) {
    opts = opts || {};
    stopSpeech(); stopListen(); clearError();
    app.session = E.createSession(app.lang, { autoDetect: app.langMode === 'auto' });   // a manual choice is never overridden
    app.result = null; app.qTotal = null; app.autoDone = false;
    var r = E.begin(app.session);
    app.stage = 'converse';
    showLive('');
    return present(r, { silent: !!opts.silent, skipConsent: app.consentHeard });
  }
  function startFromMic() {
    app.autoListen = V.canListen;
    var p = startSession({});
    if (!V.canListen) fail(V.explainError('no-sr'));
    return p;
  }

  /** Is this utterance a command (e.g. "show my cases") rather than a description of the child? */
  function asCommand(text) {
    if (!text) return null;
    var r = ASSIST.route(text, { view: 'talk' });
    if (r.type === 'unknown' || r.type === 'yesno' || r.type === 'lang') return null;
    if (r.type === 'faq' && r.id === 'emergency') return null;           // never intercept a possible emergency
    if (r.type === 'cmd' && (r.cmd === 'help' || r.cmd === 'delete' || r.cmd === 'seen')) return null;
    var x = EX.extract(text, { expecting: 'free' });
    if (x.emergency || Object.keys(x.fields).length) return null;        // she is describing the child
    return r;
  }

  async function run(input, shown, kind) {
    if (!app.session) return;
    var sess = app.session;
    stopSpeech(); stopListen(); clearError();
    showLive(shown, kind);
    setMic('processing'); setBusy(true);
    var t0 = Date.now(), r;
    try { r = E.turn(sess, input); }
    catch (e) { setBusy(false); return fail('errEngine'); }
    var wait = 380 - (Date.now() - t0);
    if (wait > 0) await sleep(wait);
    setBusy(false);
    if (app.session !== sess) return;       // she started a new case while this was processing
    return present(r, {});
  }
  function submit(text, stt, kind) {
    if (app.session && app.session.expecting === 'free') {
      var c = asCommand(text);
      if (c) { showLive(text, kind); setMic('idle'); return handleRoute(c, 'talk'); }
    }
    return run({ text: text, sttConfidence: stt }, text, kind);
  }
  function answer(field, value, label) { return run({ answer: { field: field, value: value } }, label, 'tap'); }
  function setBusy(b) { $$('#answers .btn, #typeForm button, #repeatBtn, #restartBtn').forEach(function (x) { if (b) x.setAttribute('aria-disabled', 'true'); else x.removeAttribute('aria-disabled'); }); }

  async function present(r, opts) {
    opts = opts || {};
    app.last = r;
    var ui = r.ui;
    if (ui.lang && ui.lang !== app.lang) { app.lang = ui.lang; pref.set('lang', ui.lang); applyI18n(); checkVoice(ui.lang); }
    if (app.session && app.session.turns >= 1) app.autoDone = true;   // auto-detected: the WHOLE app follows
    var finished = (ui.phase === 'result' || ui.phase === 'closed') && !!ui.level;
    app.stage = finished ? 'result' : 'converse';
    renderStage();
    if (finished) renderResult(r); else renderConverse(r);

    var lines = r.say.filter(function (s) { return !(opts.skipConsent && s.key === 'consent'); }).map(function (s) { return s.text; });
    var wantsInput = !!ui.expecting && ui.phase !== 'result' && ui.phase !== 'closed' && !ui.escalate;
    if (!opts.silent && lines.length && canSpeakNow()) {
      var done = await speakAll(lines, function () { if (app.view === 'talk') setMic('speaking'); });
      if (!done) return;   // something else took over
      if (r.say.some(function (s) { return s.key === 'consent'; })) app.consentHeard = true;
    }
    if (wantsInput && app.autoListen && V.canListen && !opts.silent && app.view === 'talk') startListening();
    else setMic('idle');
  }

  function renderStage() {
    var s = app.stage;
    $('#welcome').hidden = s !== 'welcome';
    $('#welcomeExtra').hidden = s !== 'welcome';
    $('#converse').hidden = s !== 'converse';
    $('#result').hidden = s !== 'result';
    $('#orbwrap').hidden = s === 'result';
    $('#typeToggle').parentNode.hidden = s === 'result';
    if (s === 'result') $('#typeForm').hidden = true;
    var v = $('#viewTalk'); v.setAttribute('data-stage', s); v.classList.remove('view'); void v.offsetWidth; v.classList.add('view');
  }

  function factChips(st) {
    var out = [];
    if (st.days != null) out.push(st.days === 1 ? T('day1') : T('daysN', { n: st.days }));
    if (st.age_months != null) out.push(E.formatValue('age_months', st.age_months, app.lang));
    if (st.fever === true) out.push(T('factFever'));
    if (st.blood === true) out.push(T('factBloodYes')); else if (st.blood === false) out.push(T('factBloodNo'));
    if (st.vomiting_everything === true) out.push(T('factVomYes')); else if (st.vomiting_everything === false) out.push(T('factVomNo'));
    if (st.danger_sign === false) out.push(T('factDangerNo')); else if (st.danger_sign === true) out.push(T('factDangerYes'));
    return out;
  }
  function renderConverse(r) {
    var ui = r.ui, st = app.session.state, req = E.rules.required_fields;
    var free = ui.expecting === 'free', follow = ui.expecting === 'better';
    var missing = req.filter(function (f) { return st[f] == null; }).length;
    if (!free && !follow && app.qTotal == null) app.qTotal = Math.max(missing, 1);
    var total = app.qTotal || req.length, done = Math.max(0, total - missing);
    var pct = follow ? 100 : free ? 4 : Math.min(100, Math.round(done / total * 100));
    $('#progressLabel').textContent = follow ? T('followupLabel') : free ? T('progressFree') : T('progress', { n: Math.min(done + 1, total), total: total });
    $('#trackFill').style.width = pct + '%';
    $('#track').setAttribute('aria-valuenow', String(pct));

    var qt = $('#qtext'); qt.innerHTML = '';
    var mainIdx = -1;
    r.say.forEach(function (s, i) { if (s.key !== 'consent') mainIdx = i; });
    r.say.forEach(function (s, i) { qt.append(h('p', { class: i === mainIdx ? 'q' : 'fine', text: s.text })); });

    var ans = $('#answers'); ans.innerHTML = '';
    var b = ui.buttons;
    if (b && b.kind === 'yesno') {
      ans.append(
        h('button', { type: 'button', class: 'btn yes', 'data-action': 'yes', 'data-k': '1', onclick: function () { answer(b.field, true, T('yes')); } }, icon('tick', 28), T('yes'), kbd(1)),
        h('button', { type: 'button', class: 'btn no', 'data-action': 'no', 'data-k': '2', onclick: function () { answer(b.field, false, T('no')); } }, icon('x', 28), T('no'), kbd(2)));
    } else if (b && b.kind === 'number') {
      b.options.forEach(function (o, i) { ans.append(h('button', { type: 'button', class: 'btn num', 'data-action': 'num', 'data-k': i < 9 ? String(i + 1) : null, onclick: function () { answer(b.field, o.value, o.label); } }, o.label, i < 9 ? kbd(i + 1) : null)); });
    }
    if (ui.expecting === 'free' && !ui.buttons) {
      ans.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'tapmode', onclick: function () { run({ startQuestions: true }, '', 'tap'); } }, icon('tick', 24), T('tapMode')));
    }
    if (ui.escalate) {
      ans.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'asha', onclick: function () { run({ escalate: true }, T('callAsha'), 'tap'); } }, icon('users', 24), T('callAsha')));
    }
    if (app.keyMode) { var f1 = $('#answers .btn'); if (f1) { try { f1.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }

    var facts = factChips(st), u = $('#understood');
    u.hidden = facts.length === 0; u.innerHTML = '';
    if (facts.length) { u.append(h('span', { text: T('understood') })); facts.forEach(function (x) { u.append(h('span', { class: 'fact' }, icon('tick', 16), x)); }); }
  }
  $('#restartBtn').addEventListener('click', function () { resetToWelcome(); });
  $('#repeatBtn').addEventListener('click', function () {
    if (!app.last) return;
    stopSpeech(); stopListen();
    if (!canSpeakExplain()) return;
    var lines = app.last.say.filter(function (s) { return s.key !== 'consent'; }).map(function (s) { return s.text; });
    speakAll(lines, function () { setMic('speaking'); }).then(function (ok) {
      if (!ok) return;
      if (app.last.ui.expecting && V.canListen && app.autoListen && app.stage === 'converse' && app.view === 'talk') startListening(); else setMic('idle');
    });
  });

  // ---------- result
  function firstSentence(text) { var m = text.match(/^(.+?[।.!?])\s+(.*)$/); return m ? { head: m[1], rest: m[2] } : { head: text, rest: '' }; }
  function pick(r, prefix) { return r.say.filter(function (s) { return s.key.indexOf(prefix) === 0; }); }
  function renderResult(r) {
    var betterNote = r.say.some(function (s) { return s.key === 'followup_better'; });
    if (!betterNote) app.result = r;
    var base = app.result || r, ui = base.ui, level = ui.level;
    var root = $('#result'); root.innerHTML = '';
    if (betterNote) root.append(h('div', { class: 'followup-note', role: 'status' }, icon('check', 26), r.say[0].text));

    var main = pick(base, 'result_')[0] || pick(base, 'asha_alert')[0] || base.say[0];
    var parts = firstSentence(main.text);
    root.append(h('div', { class: 'banner ' + level, 'data-level': level },
      icon(level === 'green' ? 'check' : level === 'unclear' ? 'users' : 'alert', 44), h('div', {}, h('h2', { text: parts.head }), parts.rest ? h('p', { text: parts.rest }) : null)));

    if (ui.caseId) {
      root.append(h('div', { class: 'ashapill' }, icon('users', 22), h('span', { text: (pick(base, 'asha_alert')[0] || {}).text || T('caseRecorded') }),
        h('a', { href: '#/cases', 'data-route': 'cases', text: T('viewCases') + ' →' })));
    }
    var readBtn = h('button', { type: 'button', class: 'btn' + (level === 'yellow' || level === 'green' ? ' primary' : ''), id: 'readBtn', onclick: readResultAloud }, icon('volume', 24), h('span', { text: T('readAloud') }));
    var actions = h('div', { class: 'actions' });
    if (level === 'yellow' || level === 'green') {
      actions.append(readBtn, h('a', { class: 'btn', href: 'tel:108', 'data-action': 'call108' }, icon('phone', 24), T('call108')));
    } else {
      actions.append(h('a', { class: 'btn danger', href: 'tel:108', 'data-action': 'call108' }, icon('phone', 24), T('call108')),
        h('button', { type: 'button', class: 'btn', 'data-action': 'facility', onclick: openFacility }, icon('pin', 24), T('facility')), readBtn);
    }
    root.append(actions);

    if (ui.steps && ui.steps.length) {
      var ICO = ['🧼', '💧', '🧂', '🥄', '🍼'];
      root.append(h('div', { class: 'card' }, h('h3', {}, icon('droplet', 24), T('orsTitle')),
        h('ol', { class: 'steps' }, ui.steps.map(function (s, i) { return h('li', {}, h('span', { class: 'ico', 'aria-hidden': 'true', text: ICO[i] || '•' }), h('span', { text: s })); }))));
    }
    var zincLines = pick(base, 'zinc_');
    if (zincLines.length) {
      root.append(h('div', { class: 'card' }, h('h3', {}, icon('pill', 24), T('zincTitle') + (ui.zinc ? ' · ' + ui.zinc.mg + ' mg · ' + (ui.zinc.days === 1 ? T('day1') : T('daysN', { n: ui.zinc.days })) : '')),
        zincLines.map(function (z) { return h('p', { text: z.text, style: 'margin-bottom:8px' }); })));
    }
    var feed = pick(base, 'feeding')[0];
    if (feed) root.append(h('div', { class: 'card' }, h('h3', {}, icon('heart', 24), T('feedTitle')), h('p', { text: feed.text })));
    var watch = pick(base, 'danger_watch')[0];
    if (watch) root.append(h('div', { class: 'card watch' }, h('h3', {}, icon('alert', 24), T('watchTitle')), h('p', { text: watch.text })));

    var bottom = h('div', { class: 'actions' });
    if (level === 'yellow' || level === 'green') {
      bottom.append(h('button', { type: 'button', class: 'btn', 'data-action': 'followup', onclick: startFollowup }, icon('clock', 22), T('followupBtn')),
        h('button', { type: 'button', class: 'btn', 'data-action': 'facility', onclick: openFacility }, icon('pin', 22), T('facility')));
    }
    bottom.append(h('button', { type: 'button', class: 'btn', id: 'newCaseBtn', onclick: resetToWelcome }, icon('plus', 22), T('newCase')));
    root.append(bottom);
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function readResultAloud() {
    var label = $('#readBtn span:last-child');
    if (app.mic === 'speaking') { stopSpeech(); setMic('idle'); if (label) label.textContent = T('readAloud'); return; }
    var base = app.result; if (!base) return;
    if (!canSpeakExplain()) return;
    if (label) label.textContent = T('stopReading');
    speakAll(base.say.map(function (s) { return s.text; }), function () { setMic('speaking'); }).then(function () { setMic('idle'); var l2 = $('#readBtn span:last-child'); if (l2) l2.textContent = T('readAloud'); });
  }
  function openFacility() {
    var q = 'primary+health+centre';
    var open = function (u) { var w = null; try { w = window.open(u, '_blank', 'noopener'); } catch (e) { /* blocked */ } if (!w) toast(T('mapFail'), { type: 'error' }); };
    if (navigator.geolocation) navigator.geolocation.getCurrentPosition(
      function (p) { open('https://www.google.com/maps/search/' + q + '/@' + p.coords.latitude + ',' + p.coords.longitude + ',14z'); },
      function () { open('https://www.google.com/maps/search/' + q + '+near+me'); }, { timeout: 6000 });
    else open('https://www.google.com/maps/search/' + q + '+near+me');
  }
  function startFollowup() {
    if (!app.session) return;
    stopSpeech(); stopListen(); clearError();
    var r = E.followup(app.session);
    if (!r.say.length) return toast(T('noFollowup'), { type: 'error' });
    showLive('');
    present(r, {});
  }
  function resetToWelcome() {
    stopSpeech(); stopListen(); clearError();
    app.session = null; app.last = null; app.result = null; app.qTotal = null; app.stage = 'welcome'; app.autoDone = false; app.autoToken++;
    showLive(''); setMic('idle'); renderStage();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }

  // ---------- examples (no microphone needed)
  var SAMPLES = [
    { key: 'ex1', text: 'बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है', stt: 0.95 },
    { key: 'ex2', text: 'બાળકને ત્રણ દિવસથી ઝાડા થાય છે', stt: 0.3 },
    { key: 'ex3', text: 'mera bachcha 8 mahine ka hai, kal se dast ho rahe hain, khoon nahi hai', stt: 0.9 },
    { key: 'ex4', text: 'बच्चा पानी नहीं पी रहा', stt: 0.9 },
    { key: 'ex5', text: 'madad karo', stt: 0.9 }
  ];
  function buildSamples() {
    var box = $('#samples'); box.innerHTML = '';
    SAMPLES.forEach(function (s, i) {
      box.append(h('button', { type: 'button', class: 'chip', 'data-sample': String(i), onclick: async function () {
        app.autoListen = false; clearError();
        await startSession({ silent: true });
        submit(s.text, s.stt, 'demo');
      } }, T(s.key)));
    });
  }

  // ---------- orb
  orb.addEventListener('click', function () {
    switch (app.mic) {
      case 'listening': stopListen(); setMic('paused'); break;
      case 'speaking':
        stopSpeech();
        if (app.session && app.last && app.last.ui.expecting && app.stage === 'converse') { app.autoListen = V.canListen; startListening(); } else setMic('idle');
        break;
      case 'starting': case 'processing': break;
      default:
        if (!app.session) startFromMic();
        else if (app.stage === 'converse') { app.autoListen = V.canListen; startListening(); }
    }
  });

  // ================================================================ voice commands (everywhere)
  /** Central place that acts on what she said or typed, on any screen. */
  function handleRoute(r, from) {
    switch (r.type) {
      case 'yesno':
        if (app.pendingYesNo) { var p = app.pendingYesNo; app.pendingYesNo = null; return r.value ? doDelete(p.id, true) : (closeAllSheets(), respond('delKept')); }
        return undefined;
      case 'lang':
        setLang(r.lang); return respond('cmdLang');
      case 'faq':
        go('help'); showAnswer(r.id, { speak: true }); return undefined;
      case 'cmd':
        return handleCmd(r, from);
      default:
        if (from === 'help') { showHelpMessage(T('helpNoMatch')); return canSpeakNow() ? speakAll([T('helpNoMatch')]) : undefined; }
        return respond('cmdNotUnderstood');
    }
  }
  function handleCmd(r, from) {
    switch (r.cmd) {
      case 'new_case': closeAllSheets(); go('talk'); resetToWelcome(); return respond('cmdNew').then(function () { startFromMic(); });
      case 'cases': closeAllSheets(); go('cases'); app.filter = 'all'; renderCases(); return respond('cmdCases');
      case 'urgent': closeAllSheets(); go('cases'); app.filter = 'urgent'; renderCases(); return respond('cmdUrgent');
      case 'open':
        go('cases'); var list = filteredCases(); var c = list[r.n - 1];
        if (!c) return respond('cmdNoCase');
        openCase(c.id); return undefined;
      case 'delete':
        if (app.openCaseId) return confirmDelete(app.openCaseId, { voice: true });
        return respond('cmdDeleteWhich');
      case 'seen':
        if (app.openCaseId) return markSeen(app.openCaseId);
        return respond('cmdNoCase');
      case 'help': closeAllSheets(); go('help'); return respond('cmdHelp');
      default: return respond('cmdNotUnderstood');
    }
  }
  function commandText(text, from) {
    var r = ASSIST.route(text, { view: app.view, caseOpen: !!app.openCaseId, expectYesNo: !!app.pendingYesNo });
    return handleRoute(r, from);
  }

  // ================================================================ MY CASES
  var LVL_KEY = { red: 'lvlRed', yellow: 'lvlYellow', green: 'lvlGreen', unclear: 'lvlUnclear' };
  var AGE_KEY = { 'under 2 months': 'age_under2', '2-6 months': 'age_2_6', '6-12 months': 'age_6_12', '1-2 years': 'age_1_2y', '2-5 years': 'age_2_5y', 'over 5 years': 'age_over5', unknown: 'age_unknown' };
  var ORDER = { red: 0, unclear: 1, yellow: 2, green: 3 };
  function ageLabel(c) { return T(AGE_KEY[c.ageBand] || 'age_unknown'); }
  function daysLabel(c) { return c.days == null ? '' : c.days === 1 ? T('day1') : T('daysN', { n: c.days }); }
  function caseTitle(c) { return T(LVL_KEY[c.level] || 'lvlUnclear'); }
  function caseLine(c) { return [ageLabel(c), daysLabel(c)].filter(Boolean).join(' · '); }
  function agoLabel(iso) {
    var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (!isFinite(m) || m < 1) return T('tNow');
    if (m < 60) return T('tMin', { n: m });
    var hr = Math.round(m / 60); return hr < 24 ? T('tHour', { n: hr }) : T('tDay', { n: Math.round(hr / 24) });
  }
  function levelIcon(l) { return l === 'green' ? 'check' : l === 'unclear' ? 'users' : 'alert'; }
  function allCases() {
    var all = E.store.listCases().slice();
    all.sort(function (a, b) { return ((a.visited ? 1 : 0) - (b.visited ? 1 : 0)) || (ORDER[a.level] - ORDER[b.level]) || String(b.createdAt).localeCompare(String(a.createdAt)); });
    return all;
  }
  function filteredCases() { return allCases().filter(function (c) { return app.filter === 'all' || c.level === 'red' || c.level === 'unclear'; }); }
  function urgentCount() { return E.store.listCases().filter(function (c) { return !c.visited && (c.level === 'red' || c.level === 'unclear'); }).length; }
  function updateBadge() { var n = urgentCount(), b = $('#casesBadge'); b.hidden = n === 0; b.textContent = String(n); b.setAttribute('aria-label', n + ' ' + T('filterUrgent')); }

  function renderCases() {
    var all = allCases(), shown = filteredCases();
    var seg = $('#filters'); seg.innerHTML = '';
    [['all', 'filterAll'], ['urgent', 'filterUrgent']].forEach(function (p) {
      seg.append(h('button', { type: 'button', 'aria-pressed': String(app.filter === p[0]), 'data-filter': p[0], onclick: function () { app.filter = p[0]; renderCases(); } }, T(p[1])));
    });
    seg.hidden = all.length === 0;
    $('#casesTools').hidden = all.length === 0;
    var ul = $('#caseList'); ul.innerHTML = '';
    shown.forEach(function (c) {
      ul.append(h('li', {}, h('button', { type: 'button', class: 'caserow ' + c.level + (c.visited ? ' seen' : ''), 'data-id': c.id, 'data-level': c.level, onclick: function () { openCase(c.id); } },
        h('span', { class: 'ci' }, icon(levelIcon(c.level), 26)),
        h('span', { class: 'ct' }, h('b', { text: caseTitle(c) }), h('span', { text: caseLine(c) }), h('small', { text: agoLabel(c.createdAt) + (c.visited ? ' · ' + T('seen') : '') })),
        icon('chevronR', 24))));
    });
    var empty = $('#casesEmpty');
    if (!all.length) {
      empty.hidden = false; empty.innerHTML = '';
      empty.append(icon('list', 64), h('h2', { text: T('emptyTitle') }), h('p', { text: T('emptyText') }),
        h('a', { class: 'btn primary', href: '#/', 'data-route': 'talk' }, icon('mic', 24), T('startConv')));
    } else if (!shown.length) {
      empty.hidden = false; empty.innerHTML = '';
      empty.append(h('p', { text: T('emptyFilter') }));
    } else { empty.hidden = true; }
    $('#caseList').hidden = shown.length === 0;
    updateBadge();
  }

  function casesSummaryLines() {
    var n = E.store.listCases().length, u = urgentCount(), lines = [];
    lines.push(n === 0 ? T('spCases0') : T('spCasesN', { n: n }));
    if (n > 0) lines.push(u > 0 ? T('spUrgent', { n: u }) : T('spNoUrgent'));
    allCases().slice(0, 4).forEach(function (c) { lines.push([caseTitle(c), ageLabel(c), daysLabel(c)].filter(Boolean).join('. ') + '.'); });
    return lines;
  }
  $('#casesListen').addEventListener('click', function () {
    if (!canSpeakExplain()) return;
    stopSpeech(); speakAll(casesSummaryLines());
  });
  var casesAsk = $('#casesAsk');
  var casesAskUi = miniUi(casesAsk, casesAsk.querySelector('[data-i18n]'), 'askVoice', $('#casesStatus'), null);
  casesAskUi.error = function (key) { $('#casesStatus').textContent = T(key); if (canSpeakNow()) speakAll([T(key)]); };
  casesAsk.addEventListener('click', function () {
    if (casesAsk.getAttribute('data-state') === 'listening') { stopListen(); casesAskUi.state('idle'); return; }
    stopSpeech();
    listenFor(casesAskUi, function (res) {
      casesAskUi.state('idle');
      if (!res.text) { $('#casesStatus').textContent = T('errNoSpeech'); return undefined; }
      $('#casesStatus').innerHTML = ''; $('#casesStatus').append(document.createTextNode(T('youSaid') + ' '), h('b', { text: res.text }));
      return commandText(res.text, 'cases');
    });
  });

  // ---------- one case: details
  function findCase(id) { return E.store.listCases().filter(function (c) { return c.id === id; })[0] || null; }
  function openCase(id) {
    var c = findCase(id); if (!c) return respond('cmdNoCase');
    app.openCaseId = id;
    var d = function (k, v) { return h('div', {}, h('dt', { text: T(k) }), h('dd', { text: v })); };
    var reasons = (c.reasons || []).map(function (rid) { var k = 'r_' + rid; return ST.S[k] ? T(k) : rid; }).join(', ') || '—';
    var facts = h('dl', { class: 'facts' },
      d('dAge', ageLabel(c)), c.days != null ? d('dDays', daysLabel(c)) : null, d('dLang', ST.langLabel(c.lang, app.lang)), d('dTime', agoLabel(c.createdAt)),
      d('dWhy', reasons), d('dCheck', c.followup === 'better' ? T('fuBetter') : c.followup === 'worse' ? T('fuWorse') : T('dNone')), d('dNumber', c.id));
    var actions = [];
    actions.push(h('button', { type: 'button', class: 'btn', 'data-action': 'case-listen', onclick: function () {
      if (!canSpeakExplain()) return;
      speakAll([[caseTitle(c), ageLabel(c), daysLabel(c)].filter(Boolean).join('. ') + '.']);
    } }, icon('volume', 24), T('listen')));
    if (!c.visited) actions.push(h('button', { type: 'button', class: 'btn primary', 'data-action': 'case-seen', onclick: function () { markSeen(id); } }, icon('tick', 24), T('markSeen')));
    if ((c.level === 'yellow' || c.level === 'green') && !c.followup) actions.push(h('button', { type: 'button', class: 'btn primary', 'data-action': 'case-check', onclick: function () { closeAllSheets(); checkOnChild(id); } }, icon('clock', 24), T('checkChild')));
    actions.push(h('button', { type: 'button', class: 'btn outline-danger', 'data-action': 'case-delete', onclick: function () { confirmDelete(id, {}); } }, icon('trash', 24), T('deleteCase')));
    actions.push(h('button', { type: 'button', class: 'btn ghost', 'data-action': 'case-close', onclick: function () { closeTopSheet(); } }, T('close')));
    openSheet({ title: caseTitle(c), icon: levelIcon(c.level), tone: c.level, body: facts, actions: actions, onClose: function () { if (!sheets.some(function (s) { return s.isCase; })) app.openCaseId = null; } }).isCase = true;
  }
  function markSeen(id) {
    E.store.markVisited(id);
    closeAllSheets(); renderCases();
    return respond('seenDone', null, { type: 'success', ms: 2500 });
  }
  function checkOnChild(id) {
    var c = findCase(id); if (!c) return;
    go('talk');
    app.session = E.resumeSession(c, app.lang); app.result = null; app.qTotal = null; app.autoDone = true;
    var r = E.followup(app.session);
    if (!r.say.length) { app.session = null; return toast(T('noFollowup'), { type: 'error' }); }
    app.autoListen = V.canListen; app.stage = 'converse';
    showLive('');
    return present(r, {});
  }

  // ---------- deleting exactly one case
  function confirmDelete(id, opts) {
    opts = opts || {};
    var c = findCase(id); if (!c) return respond('delGone');
    var what = h('div', { class: 'whatbox' }, caseTitle(c),
      h('small', { text: [caseLine(c), agoLabel(c.createdAt), T('dNumber') + ' ' + c.id].filter(Boolean).join(' · ') }));
    var voiceBtn = h('button', { type: 'button', class: 'btn', 'data-action': 'delete-voice', onclick: function () { stopSpeech(); askYesNoByVoice(); } }, icon('mic', 24), T('askVoice'));
    var yes = h('button', { type: 'button', class: 'btn danger', 'data-action': 'delete-yes', 'data-k': '1', onclick: function () { doDelete(id, false); } }, icon('trash', 24), T('delYes'), kbd(1));
    var no = h('button', { type: 'button', class: 'btn', 'data-action': 'delete-no', 'data-k': '2', 'data-autofocus': true, onclick: function () { app.pendingYesNo = null; closeTopSheet(); } }, T('delNo'), kbd(2));
    var entry = openSheet({ title: T('delTitle'), icon: 'trash', tone: 'danger', alert: true,
      body: [h('p', { class: 'warn', text: T('delBody') }), what, h('p', { class: 'warn', text: T('delWarn') })],
      actions: [yes, no, voiceBtn], onClose: function () { app.pendingYesNo = null; } });
    app.pendingYesNo = { id: id, entry: entry };
    if (canSpeakNow()) speakAll([T('delSpoken')]).then(function (ok) { if (ok && opts.voice && app.pendingYesNo) askYesNoByVoice(); });
    return undefined;
  }
  function askYesNoByVoice() {
    var label = $('[data-action="delete-voice"] span, [data-action="delete-voice"]');
    var ui = { state: function (s) { var b = $('[data-action="delete-voice"]'); if (b) b.setAttribute('data-state', s); }, interim: function () { /* shown in the button state */ }, error: function (k) { toast(T(k), { type: 'error' }); } };
    listenFor(ui, function (res) {
      var r = ASSIST.route(res.text, { expectYesNo: true });
      if (r.type === 'yesno') handleRoute(r, 'confirm'); else if (app.pendingYesNo) respond('delSpoken');
    });
    return label;
  }
  function apiRaw(path, opts) {
    if (typeof fetch !== 'function' || !/^https?:$/.test(location.protocol)) return Promise.reject(new Error('no server'));
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 2500);
    var o = Object.assign({}, opts || {}); if (ctl) o.signal = ctl.signal;
    return fetch(path, o).finally(function () { clearTimeout(timer); });
  }
  async function doDelete(id, byVoice) {
    app.pendingYesNo = null;
    var existed = E.store.deleteCase(id);                    // exactly this one case, locally and at once
    closeAllSheets(); app.openCaseId = null;
    renderCases();
    if (!existed) return respond('delGone');
    var syncOk = true;
    if (app.serverOnline) {
      try { var res = await apiRaw('./api/cases/' + encodeURIComponent(id), { method: 'DELETE' }); if (res.ok || res.status === 404) E.store.clearPendingDelete(id); else syncOk = false; }
      catch (e) { syncOk = false; app.serverOnline = false; }
    }
    return respond(syncOk ? 'delDone' : 'delSyncLater', null, { type: 'success', ms: 4200 });
  }

  // ================================================================ HELP
  function showHelpMessage(text) {
    var a = $('#helpAnswer'); a.hidden = false; a.innerHTML = '';
    a.append(h('div', { class: 'answer', role: 'status' }, h('p', { text: text, style: 'font-size:19px;margin:0' })));
  }
  function showAnswer(id, opts) {
    opts = opts || {};
    var f = ST.FAQ[id]; if (!f) return;
    app.helpAnswerId = id;
    var steps = ST.faqSteps(id, app.lang);
    var a = $('#helpAnswer'); a.hidden = false; a.innerHTML = '';
    var row = h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', 'data-action': 'answer-listen', onclick: function () { if (!canSpeakExplain()) return; stopSpeech(); speakAll(steps); } }, icon('volume', 24), T('listen')));
    var act = f.action;
    if (act === 'mic_test') row.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'answer-action', onclick: runDiag }, icon('mic', 24), T('helpMicTest')));
    if (act === 'new_case') row.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'answer-action', onclick: function () { go('talk'); resetToWelcome(); } }, icon('plus', 24), T('newCase')));
    if (act === 'cases') row.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'answer-action', onclick: function () { go('cases'); } }, icon('list', 24), T('navCases')));
    if (act === 'call108') row.append(h('a', { class: 'btn danger', href: 'tel:108', 'data-action': 'call108' }, icon('phone', 24), T('call108')));
    a.append(h('div', { class: 'answer', 'data-faq': id }, h('h2', { text: ST.faqQuestion(id, app.lang) }), h('ol', {}, steps.map(function (s) { return h('li', { text: s }); })), row));
    try { a.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    if (opts.speak && canSpeakNow()) { stopSpeech(); speakAll(steps); }
  }
  function renderHelp() {
    var list = $('#faqList'); list.innerHTML = '';
    ST.FAQ_ORDER.forEach(function (id) {
      list.append(h('button', { type: 'button', class: 'faq', 'data-faq': id, onclick: function () { showAnswer(id, { speak: true }); } }, h('span', { text: ST.faqQuestion(id, app.lang) }), icon('chevronR', 22)));
    });
    if (app.helpAnswerId && !$('#helpAnswer').hidden && $('#helpAnswer [data-faq]')) showAnswerQuiet(app.helpAnswerId);
    $('#helpMicLabel').textContent = T('helpAsk');
    $('#aboutBody').innerHTML = '';
    $('#aboutBody').append(h('p', { text: T('privacyText') }), h('p', { text: T('footNote') }));
    var tb = $('#testBody'); tb.innerHTML = '';
    var clearLabel = h('span', { id: 'clearLabel', text: T('clearAll') });
    tb.append(h('p', { text: T('testingText') }), h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn small', id: 'addSample', onclick: addSampleCase }, icon('plus', 22), T('addSample')),
      h('button', { type: 'button', class: 'btn small outline-danger', id: 'clearCases', onclick: function () { clearAllCases(clearLabel); } }, icon('trash', 22), clearLabel)));
  }
  function showAnswerQuiet(id) { // re-render an open answer in the (possibly new) language without speaking or scrolling
    var st = app.helpAnswerId; var a = $('#helpAnswer'); var f = ST.FAQ[id]; if (!f) return;
    var steps = ST.faqSteps(id, app.lang);
    var h2 = $('#helpAnswer h2'); if (h2) h2.textContent = ST.faqQuestion(id, app.lang);
    var ol = $('#helpAnswer ol'); if (ol) { ol.innerHTML = ''; steps.forEach(function (s) { ol.append(h('li', { text: s })); }); }
    var btns = $$('#helpAnswer .btn'); btns.forEach(function (b) { var k = b.getAttribute('data-action'); var sp = b.querySelector('span:last-child') || b; });
    app.helpAnswerId = st;
    // rebuild the button row so its labels follow the language too
    var row = $('#helpAnswer .row'); if (row) { var old = a.querySelector('.answer'); showAnswerRowOnly(id, old); }
  }
  function showAnswerRowOnly(id, answerEl) {
    var f = ST.FAQ[id], steps = ST.faqSteps(id, app.lang), act = f.action;
    var row = answerEl.querySelector('.row'); if (!row) return;
    row.innerHTML = '';
    row.append(h('button', { type: 'button', class: 'btn', 'data-action': 'answer-listen', onclick: function () { if (!canSpeakExplain()) return; stopSpeech(); speakAll(steps); } }, icon('volume', 24), T('listen')));
    if (act === 'mic_test') row.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'answer-action', onclick: runDiag }, icon('mic', 24), T('helpMicTest')));
    if (act === 'new_case') row.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'answer-action', onclick: function () { go('talk'); resetToWelcome(); } }, icon('plus', 24), T('newCase')));
    if (act === 'cases') row.append(h('button', { type: 'button', class: 'btn primary', 'data-action': 'answer-action', onclick: function () { go('cases'); } }, icon('list', 24), T('navCases')));
    if (act === 'call108') row.append(h('a', { class: 'btn danger', href: 'tel:108', 'data-action': 'call108' }, icon('phone', 24), T('call108')));
  }

  function askHelp(text, source) {
    var hd = $('#helpHeard'); hd.innerHTML = '';
    if (text) hd.append(document.createTextNode(T('helpHeard') + ' '), h('b', { text: text }));
    $('#helpError').hidden = true;
    if (!text) return;
    commandText(text, 'help');
  }
  var helpMic = $('#helpMic');
  var helpUi = miniUi(helpMic, $('#helpMicLabel'), 'helpAsk', $('#helpHeard'), $('#helpError'));
  helpMic.addEventListener('click', function () {
    if (helpMic.getAttribute('data-state') === 'listening') { stopListen(); helpUi.state('idle'); return; }
    stopSpeech(); $('#helpError').hidden = true;
    listenFor(helpUi, function (res) { helpUi.state('idle'); if (!res.text) { $('#helpHeard').textContent = T('errNoSpeech'); return; } askHelp(res.text, 'voice'); });
  });
  $('#helpForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('#helpInput').value.trim(); if (!v) { $('#helpInput').focus(); return; }
    $('#helpInput').value = ''; askHelp(v, 'typed');
  });

  // ---------- microphone self-test
  function runDiag() {
    go('help');
    var box = $('#diagBox'); box.innerHTML = '';
    var meter = h('i'), status = h('p', { class: 'hint', text: T('diagRunning') });
    box.append(h('div', { class: 'diag', id: 'diagPanel' }, h('h2', { text: T('diagTitle') }), status, h('div', { class: 'meter' }, meter)));
    try { box.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    stopSpeech(); stopListen();
    return V.diagnose({ durationMs: 2200, onlevel: function (l) { meter.style.width = Math.round(l * 100) + '%'; }, onphase: function (p) { if (p === 'mic') status.textContent = T('dgSpeakNow'); } }).then(function (res) {
      app.lastDiag = res; renderDiag(res);
    });
  }
  function pill(kind, text) { return h('span', { class: 'st ' + kind, text: text }); }
  function renderDiag(res) {
    var r = res.report, box = $('#diagBox'); box.innerHTML = '';
    var permText = { granted: T('permGranted'), denied: T('permDenied'), prompt: T('permAsk'), unknown: T('permUnknown') }[r.perm] || T('permUnknown');
    var micKind = r.mic === 'ok' ? (r.level >= 0.004 ? 'ok' : 'maybe') : r.mic === 'untested' ? 'info' : 'bad';
    var micText = r.mic === 'ok' ? (r.level >= 0.004 ? T('dgHeard') : T('dgSilent')) : r.mic === 'denied' ? T('permDenied') : r.mic === 'notfound' ? T('stNone') : r.mic === 'untested' ? T('stMaybe') : T('stProblem');
    var row = function (label, p) { return h('div', { class: 'drow' }, h('span', { text: label }), p); };
    var voiceRow = function (l) {
      var m = r.voices[l];
      return row(T('dgVoice', { lang: ST.langLabel(l, app.lang) }), m === 'device' ? pill('ok', T('stOk')) : m === 'pack' ? pill('info', T('stBuiltin')) : pill('bad', T('stNone')));
    };
    var panel = h('div', { class: 'diag', id: 'diagPanel' }, h('h2', { text: T('diagTitle') }),
      row(T('dgSecure'), r.secure ? pill('ok', T('stOk')) : pill('bad', T('stProblem'))),
      row(T('dgSR'), r.sr ? pill('ok', T('stOk')) : pill('bad', T('stProblem'))),
      row(T('dgPerm'), pill(r.perm === 'granted' ? 'ok' : r.perm === 'denied' ? 'bad' : 'info', permText)),
      row(T('dgMic'), pill(micKind, micText)),
      voiceRow('hi'), voiceRow('gu'), voiceRow('en'),
      h('div', { class: 'verdict ' + (res.status === 'ok' ? 'ok' : res.status === 'maybe' ? 'maybe' : 'bad'), role: 'status', 'data-key': res.key }, T(res.key)),
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('button', { type: 'button', class: 'btn small', onclick: function () { if (canSpeakExplain()) { stopSpeech(); speakAll([T(res.key)]); } } }, icon('volume', 22), T('listen')),
        h('button', { type: 'button', class: 'btn small primary', onclick: runDiag }, icon('refresh', 22), T('retry'))));
    box.append(panel);
    if (canSpeakNow()) speakAll([T(res.key)]);
  }

  // ---------- testing tools (inside Help, not in her way)
  function addSampleCase() {
    var s = E.createSession(app.lang, { autoDetect: app.langMode === 'auto' }); E.begin(s); E.turn(s, { text: SAMPLES[3].text });
    toast(T('sampleAdded'), { type: 'success', ms: 2500 });
  }
  function clearAllCases(labelEl) {
    if (!app.clearArmed) {
      app.clearArmed = true; labelEl.textContent = T('clearSure');
      setTimeout(function () { app.clearArmed = false; var l = $('#clearLabel'); if (l) l.textContent = T('clearAll'); }, 3500);
      return;
    }
    app.clearArmed = false; labelEl.textContent = T('clearAll');
    E.store.reset();
    if (app.serverOnline) apiRaw('./api/cases/reset', { method: 'POST' }).then(function () { E.store.getPendingDeletes().forEach(E.store.clearPendingDelete); }).catch(function () { /* retried per case */ });
    toast(T('cleared'), { ms: 2500 });
  }

  // ================================================================ optional server sync
  function pushCase(c) {
    apiRaw('./api/cases/upsert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ case: c }) })
      .catch(function () { app.serverOnline = false; });
  }
  function retryPendingDeletes() {
    E.store.getPendingDeletes().forEach(function (id) {
      apiRaw('./api/cases/' + encodeURIComponent(id), { method: 'DELETE' }).then(function (r) { if (r.ok || r.status === 404) E.store.clearPendingDelete(id); }).catch(function () { /* later */ });
    });
  }
  function syncInit() {
    return apiRaw('./api/cases').then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(function (remote) {
      var first = !app.serverOnline; app.serverOnline = true;
      retryPendingDeletes();
      E.store.merge(remote);
      if (first) E.store.listCases().forEach(pushCase);
    }).catch(function () { app.serverOnline = false; });
  }
  E.store.subscribe(function (changed) {
    updateBadge();
    if (app.view === 'cases') renderCases();
    if (changed && app.serverOnline) pushCase(changed);
  });
  setInterval(function () { if (app.view === 'cases' && app.serverOnline) syncInit(); }, 5000);

  // ================================================================ top bar
  $('#langBtn').addEventListener('click', function () { buildLangGate(); });
  $('#soundBtn').addEventListener('click', function () {
    app.muted = !app.muted; pref.set('muted', app.muted ? '1' : '0');
    if (app.muted) { stopSpeech(); if (app.mic === 'speaking') setMic('idle'); }
    updateSoundBtn();
    toast(app.muted ? T('soundOffDone') : T('soundOnMsg'), { ms: 2200 });
    if (!app.muted) speakAll([T('soundOnMsg')]);
  });

  // ================================================================ keyboard and keypad phones
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
    if (e.key === 'Escape') {
      if (closeTopSheet()) { e.preventDefault(); return; }
      var g = $('#langGate'); if (!g.hidden) { g.hidden = true; e.preventDefault(); }
      return;
    }
    if (e.key === 'Tab') {   // keep focus inside an open dialog
      var top = sheets[sheets.length - 1], scope = top ? top.sheet : (!$('#langGate').hidden ? $('#langGate') : null);
      if (scope) {
        var fs = focusables(scope); if (!fs.length) return;
        var first = fs[0], last = fs[fs.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (typing) return;
    app.keyMode = true;
    var k = e.key;
    if (k === '*' || k === '?') { e.preventDefault(); go('help'); return; }
    if (k === '#') { var rb = $('#repeatBtn'); if (rb && !$('#converse').hidden) { e.preventDefault(); rb.click(); } return; }
    if (k === '0') {
      e.preventDefault();
      if (!$('#langGate').hidden || sheets.length) return;
      (app.view === 'talk' ? orb : app.view === 'cases' ? casesAsk : helpMic).click();
      return;
    }
    if (/^[1-9]$/.test(k)) {
      var scope2 = sheets.length ? sheets[sheets.length - 1].sheet : !$('#langGate').hidden ? $('#langGate') : $('#view' + app.view.charAt(0).toUpperCase() + app.view.slice(1));
      var target = $$('[data-k="' + k + '"]', scope2).filter(function (el) { return !el.closest('[hidden]'); })[0];
      if (target) { e.preventDefault(); target.click(); }
    }
  });

  // ================================================================ boot
  function boot() {
    var logo = h('span'); logo.innerHTML = LOGO; $('#logoSlot').innerHTML = LOGO;
    try { $('#favicon').setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent(LOGO)); } catch (e) { /* keep the file icon */ }
    hydrateIcons();
    applyI18n();
    renderStage();
    setView(viewFromHash(), { noScroll: true, noFocus: true });
    syncInit();
    checkVoice(app.lang);   // no language picker on first visit: she just presses the mic and talks
    window.__mera = { app: app, go: go, T: T, openCase: openCase, setLang: setLang, setAuto: setAuto, runDiag: runDiag, commandText: commandText, confirmDelete: confirmDelete };
  }
  boot();
})();
