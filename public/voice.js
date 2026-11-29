/**
 * Mera Sathi speech layer (browser only). Speech RECOGNITION and speech SYNTHESIS are separate here, on purpose.
 *
 *   Voice.listen({ lang })   speech -> text. Uses the browser's recogniser (Chrome/Edge). Resolves { text, confidence }.
 *                            Rejects { code } with a precise cause (blocked, no mic, unsupported, network...).
 *   Voice.speak(text, lang)  text -> speech, in three tiers, so Gujarati is never silent:
 *                              1. a voice the device already has (best quality; used whenever one exists)
 *                              2. the built-in Gujarati voice pack (public/audio-gu.js): robotic but clear, offline
 *                              3. nothing: the caller shows the text (it is always on screen)
 *   Voice.diagnose()         a real test of the microphone, permission and voices, with a plain-language verdict.
 *
 * Nothing here needs a key or a server. Requires window.MeraEngine (for the shared hash helpers).
 */
(function (global) {
  'use strict';
  var E = global.MeraEngine;
  var BCP = { hi: 'hi-IN', gu: 'gu-IN', en: 'en-IN' };
  var synth = global.speechSynthesis || null;
  var SR = global.SpeechRecognition || global.webkitSpeechRecognition || null;

  // ---------------------------------------------------------------- environment
  function env() {
    var ua = (global.navigator && navigator.userAgent) || '';
    var browser = /Edg\//.test(ua) ? 'edge' : /OPR\//.test(ua) ? 'opera' : /SamsungBrowser/.test(ua) ? 'samsung'
      : /Firefox\/|FxiOS/.test(ua) ? 'firefox' : /Chrome\/|CriOS/.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'other';
    var os = /iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : /Mac OS X|Macintosh/.test(ua) ? 'mac'
      : /Windows/.test(ua) ? 'windows' : /Linux|CrOS/.test(ua) ? 'linux' : 'other';
    var inFrame = false;
    try { inFrame = global.self !== global.top; } catch (e) { inFrame = true; }
    return { browser: browser, os: os, inFrame: inFrame, secure: !!global.isSecureContext, protocol: (global.location && location.protocol) || '' };
  }

  /** Which message (a key in strings.js) best explains a recogniser error? */
  function explainError(code) {
    var e = env();
    switch (code) {
      case 'no-sr': return e.browser === 'safari' ? 'errSafari' : 'errNoSR';
      case 'not-allowed':
      case 'service-not-allowed':
        if (!e.secure && e.protocol !== 'file:') return 'errInsecure';
        if (e.inFrame) return 'errFrame';
        if (e.browser === 'safari') return 'errSafari';
        return e.os === 'mac' ? 'errDeniedMac' : 'errDenied';
      case 'network': return 'errNetwork';
      case 'audio-capture': return 'errNoMic';
      case 'language-not-supported': return 'errLang';
      default: return 'errMicStart';
    }
  }

  // ---------------------------------------------------------------- listening (speech -> text)
  var recToken = 0, rec = null;
  function stopListening() { recToken++; if (rec) { try { rec.abort(); } catch (e) { /* ignore */ } rec = null; } }

  /**
   * opts: { lang, onstart(), oninterim(text), startTimeoutMs }
   * Returns { promise, stop() }. promise resolves { text, confidence, aborted? } or rejects { code }.
   */
  function listen(opts) {
    stopListening();
    var token = ++recToken;
    var ctl = { stop: function () { if (token === recToken) stopListening(); } };
    ctl.promise = new Promise(function (resolve, reject) {
      if (!SR) return reject({ code: 'no-sr' });
      var r;
      try { r = new SR(); } catch (e) { return reject({ code: 'start-failed' }); }
      rec = r;
      r.lang = BCP[opts.lang] || 'hi-IN';
      r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
      var started = false, done = false, finalText = '', conf = null, timer = null;
      var end = function (fn) { if (done) return; done = true; clearTimeout(timer); if (token === recToken) rec = null; fn(); };
      timer = setTimeout(function () {
        if (!started && token === recToken) { stopListening(); end(function () { reject({ code: 'start-timeout' }); }); }
      }, opts.startTimeoutMs || 4500);
      r.onstart = function () { started = true; clearTimeout(timer); if (token === recToken && opts.onstart) opts.onstart(); };
      r.onresult = function (e) {
        if (token !== recToken) return;
        var interim = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var res = e.results[i];
          if (res.isFinal) { finalText += res[0].transcript; conf = typeof res[0].confidence === 'number' && res[0].confidence > 0 ? res[0].confidence : 0.8; }
          else interim += res[0].transcript;
        }
        if (opts.oninterim) opts.oninterim(finalText || interim);
      };
      r.onerror = function (e) {
        if (token !== recToken) return end(function () { resolve({ text: '', confidence: 0, aborted: true }); });
        var code = e && e.error;
        if (code === 'no-speech') return end(function () { resolve({ text: '', confidence: 0 }); });
        if (code === 'aborted') return end(function () { resolve({ text: '', confidence: 0, aborted: true }); });
        end(function () { reject({ code: code || 'error' }); });
      };
      r.onend = function () {
        if (token !== recToken) return end(function () { resolve({ text: '', confidence: 0, aborted: true }); });
        end(function () { resolve({ text: finalText, confidence: finalText ? conf : 0 }); });
      };
      try { r.start(); } catch (err) { end(function () { reject({ code: 'start-failed' }); }); }
    });
    return ctl;
  }

  // ---------------------------------------------------------------- speaking (text -> speech)
  var current = null; // the sentence being spoken right now: { cancelled, audio }
  var packPromise = {}, voicesReady = null;

  function whenVoices(ms) {
    if (!synth) return Promise.resolve([]);
    var have = synth.getVoices() || [];
    if (have.length) return Promise.resolve(have);
    if (voicesReady) return voicesReady;
    voicesReady = new Promise(function (res) {
      var done = function () { res(synth.getVoices() || []); };
      try { synth.addEventListener('voiceschanged', done, { once: true }); } catch (e) { /* old browser */ }
      setTimeout(done, ms || 900);
    });
    return voicesReady;
  }
  function norm(v) { return String(v.lang || '').replace('_', '-').toLowerCase(); }
  function pickVoice(lang) {
    if (!synth || !synth.getVoices) return null;
    var vs = synth.getVoices() || [], code = (BCP[lang] || '').toLowerCase();
    return vs.filter(function (v) { return norm(v) === code; })[0] || vs.filter(function (v) { return norm(v).indexOf(lang) === 0; })[0] || null;
  }

  function loadPack(lang) {
    if (lang !== 'gu') return Promise.resolve(false);
    if (global.MeraAudioGu) return Promise.resolve(true);
    if (packPromise.gu) return packPromise.gu;
    packPromise.gu = new Promise(function (resolve) {
      if (!global.document) return resolve(false);
      var s = document.createElement('script');
      s.src = 'audio-gu.js';
      s.onload = function () { resolve(!!global.MeraAudioGu); };
      s.onerror = function () { packPromise.gu = null; resolve(false); };
      document.head.appendChild(s);
    });
    return packPromise.gu;
  }

  /** Which tier will speak this language? 'device' | 'pack' | 'none'. Loads the pack if that is what is needed. */
  function prepare(lang) {
    return whenVoices().then(function () {
      if (pickVoice(lang)) return 'device';
      return loadPack(lang).then(function (ok) { return ok ? 'pack' : 'none'; });
    });
  }

  function speakDevice(text, voice, ticket) {
    return new Promise(function (resolve) {
      var done = false, guard = null;
      var finish = function (ok) { if (!done) { done = true; clearTimeout(guard); resolve(ok); } };
      var u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = 0.92;
      u.onend = function () { finish(true); };
      u.onerror = function () { finish(false); };
      ticket.finish = function () { finish(false); };
      guard = setTimeout(function () { finish(true); }, Math.max(2500, text.length * 110) + 2000); // some browsers never fire onend
      try { synth.speak(u); } catch (e) { finish(false); }
    });
  }

  function playClip(b64, ticket) {
    return new Promise(function (resolve) {
      var a;
      try { a = new Audio('data:audio/mpeg;base64,' + b64); } catch (e) { return resolve(false); }
      ticket.audio = a;
      var done = false;
      var finish = function (ok) { if (!done) { done = true; clearTimeout(guard); resolve(ok); } };
      var guard = setTimeout(function () { finish(false); }, 20000);
      a.onended = function () { finish(true); };
      a.onerror = function () { finish(false); };
      ticket.finish = function () { finish(false); };
      var p = a.play();
      if (p && p.catch) p.catch(function () { finish(false); });
    });
  }

  function packClips(text) {
    var pack = global.MeraAudioGu;
    if (!pack || !E) return null;
    var pieces = E.strings.splitForPack(text);
    if (!pieces.length) return null;
    var clips = [];
    for (var i = 0; i < pieces.length; i++) {
      var c = pack.clips[E.strings.hashText(pieces[i])];
      if (!c) return null; // never speak half a sentence
      clips.push(c);
    }
    return clips;
  }

  /** Can the built-in pack say exactly this text? (Used by tests and by the UI to decide what to promise.) */
  function packCanSpeak(text) { return !!packClips(text); }

  /** Speak one sentence. Resolves 'device' | 'pack' | 'none' | 'cancelled'. */
  function speak(text, lang) {
    var ticket = { cancelled: false, audio: null, finish: null };
    current = ticket;
    return whenVoices().then(function () {
      if (ticket.cancelled) return 'cancelled';
      var v = pickVoice(lang);
      if (v && synth) return speakDevice(text, v, ticket).then(function (ok) { return ticket.cancelled ? 'cancelled' : (ok ? 'device' : 'none'); });
      return loadPack(lang).then(function (ok) {
        if (ticket.cancelled) return 'cancelled';
        var clips = ok ? packClips(text) : null;
        if (!clips) return 'none';
        var chain = Promise.resolve(true);
        clips.forEach(function (c) { chain = chain.then(function (good) { return good && !ticket.cancelled ? playClip(c, ticket) : false; }); });
        return chain.then(function (good) { return ticket.cancelled ? 'cancelled' : (good ? 'pack' : 'none'); });
      });
    });
  }

  function cancel() {
    if (current) {
      current.cancelled = true;
      try { if (current.audio) current.audio.pause(); } catch (e) { /* ignore */ }
      if (current.finish) current.finish();
    }
    try { if (synth) synth.cancel(); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- self-test
  /**
   * Really tests the microphone (asks permission if needed, then measures input level for ~2 s) and
   * reports which voices exist. Returns a report plus a verdict { key, status } where key is a strings.js key.
   * opts: { durationMs, onlevel(level 0..1), onphase(name) }
   */
  function diagnose(opts) {
    opts = opts || {};
    var e = env();
    var r = { env: e, secure: e.secure || e.protocol === 'file:', sr: !!SR, perm: 'unknown', mic: 'untested', level: 0, micError: null, voices: {} };
    var steps = Promise.resolve();

    steps = steps.then(function () {
      try {
        if (navigator.permissions && navigator.permissions.query) {
          return navigator.permissions.query({ name: 'microphone' }).then(function (p) { r.perm = p.state; }, function () { /* unsupported name */ });
        }
      } catch (x) { /* ignore */ }
    });

    steps = steps.then(function () {
      if (opts.onphase) opts.onphase('mic');
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { r.mic = 'unsupported'; return; }
      return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        r.mic = 'ok'; r.perm = 'granted';
        return new Promise(function (resolve) {
          var Ctx = global.AudioContext || global.webkitAudioContext, ctx = null, an = null, timer = null, peak = 0;
          var stop = function () {
            clearInterval(timer);
            try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (x) { /* ignore */ }
            try { if (ctx) ctx.close(); } catch (x) { /* ignore */ }
            r.level = peak; resolve();
          };
          if (!Ctx) return stop();
          try {
            ctx = new Ctx(); an = ctx.createAnalyser(); an.fftSize = 1024;
            ctx.createMediaStreamSource(stream).connect(an);
            var buf = new Float32Array(an.fftSize), t0 = Date.now();
            timer = setInterval(function () {
              an.getFloatTimeDomainData(buf);
              var sum = 0; for (var i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
              var rms = Math.sqrt(sum / buf.length); if (rms > peak) peak = rms;
              if (opts.onlevel) opts.onlevel(Math.min(1, rms * 8));
              if (Date.now() - t0 > (opts.durationMs || 2200)) stop();
            }, 80);
          } catch (x) { stop(); }
        });
      }, function (err) {
        var n = err && err.name;
        r.micError = n || 'error';
        r.mic = (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') ? 'denied'
          : (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') ? 'notfound' : 'error';
        if (r.mic === 'denied') r.perm = 'denied';
      });
    });

    steps = steps.then(function () { return whenVoices(); }).then(function () {
      if (opts.onphase) opts.onphase('voices');
      return Promise.all(['hi', 'gu', 'en'].map(function (l) {
        return prepare(l).then(function (mode) { r.voices[l] = mode; });
      }));
    });

    return steps.then(function () {
      var key, status = 'problem';
      if (e.inFrame && (r.mic !== 'ok' || !r.sr)) key = 'errFrame';
      else if (!r.secure) key = 'errInsecure';
      else if (!r.sr) key = e.browser === 'safari' ? 'errSafari' : 'errNoSR';
      else if (r.mic === 'denied') key = e.os === 'mac' ? 'errDeniedMac' : 'errDenied';
      else if (r.mic === 'notfound') key = 'errNoMic';
      else if (r.mic === 'error' || r.mic === 'unsupported') key = 'errMicStart';
      else if (r.mic === 'ok' && r.level < 0.004) { key = 'fixMicSilent'; status = 'maybe'; }
      else { key = 'fixOk'; status = 'ok'; }
      return { report: r, key: key, status: status };
    });
  }

  global.MeraVoice = {
    env: env, explainError: explainError, listen: listen, stopListening: stopListening,
    speak: speak, cancel: cancel, prepare: prepare, loadPack: loadPack, packCanSpeak: packCanSpeak,
    hasDeviceVoice: function (lang) { return !!pickVoice(lang); },
    canListen: !!SR, canSpeak: !!synth, diagnose: diagnose, whenVoices: whenVoices
  };
})(window);
