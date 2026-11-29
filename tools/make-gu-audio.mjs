/**
 * Pre-renders the built-in Gujarati voice pack: public/audio-gu.js
 *
 * WHY: browsers speak with voices that belong to the operating system. Many computers (including Macs)
 * have no Gujarati voice at all, so a mother who selects Gujarati would hear nothing. This pack makes
 * Gujarati speech work everywhere, offline, with no keys and no large download.
 *
 * HOW: every FIXED Gujarati sentence the app can speak (plus the numbers 0-120 for dynamic parts such as
 * "3 દિવસ") is synthesised once, here, with eSpeak NG, and stored as a small MP3. At run time the app just
 * plays clips. No speech engine ships in the app.
 *
 * QUALITY, honestly: eSpeak NG is a rule-based synthesiser. It is clear but robotic. A device voice is always
 * preferred when one exists. For production, replace this pack with natural Gujarati audio from a speech
 * service (for example Google Cloud, Azure or AI4Bharat) using the same manifest format.
 *
 * LICENCE NOTE: eSpeak NG is GPL-3.0. It is used here only as a build tool; its code is NOT part of the app.
 *
 * Usage:  npm i --no-save espeak-ng lamejs   &&   node tools/make-gu-audio.mjs
 *         (if the packages are installed elsewhere, copy this file next to them and set MERA_ROOT to the project folder)
 */
import { createRequire } from 'node:module';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = process.env.MERA_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ESpeakNg = (await import('espeak-ng')).default;
// lamejs' package entry is broken on modern Node ("MPEGMode is not defined"); its single-file build works.
const lamejs = (() => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require.resolve('lamejs/lame.all.js'), 'utf8') + ';this.lamejs = lamejs;', ctx);
  return ctx.lamejs;
})();
const { S, FAQ, FAQ_ORDER, SPOKEN_KEYS, LANG_NAMES, hashText, splitForPack, spokenText } = require(path.join(root, 'strings.js'));
const scripts = require(path.join(root, 'scripts.json')).scripts;

// ---- 1. every Gujarati text the app may speak ----
const texts = new Set();
const add = (s) => { if (s) splitForPack(spokenText(s, 'gu')).forEach((p) => texts.add(p)); };

for (const v of Object.values(scripts)) {
  for (const g of [].concat(v.gu)) {
    if (g.includes('{value}')) for (const unit of ['દિવસ', 'મહિના', 'વર્ષ']) add(g.replace('{value}', '7 ' + unit));
    else if (!g.includes('{')) add(g);
  }
}
for (const k of SPOKEN_KEYS) {
  const g = S[k][1];
  add(g.replace(/\{n\}/g, '7').replace(/\{lang\}/g, LANG_NAMES.gu));
}
for (const id of FAQ_ORDER) FAQ[id].steps[1].forEach(add);
for (let n = 0; n <= 120; n++) texts.add(String(n));
// units and words used when a number is spoken inside a template
['દિવસ', 'મહિના', 'વર્ષ', 'કેસ'].forEach((w) => texts.add(w));

// ---- 2. how Latin words are pronounced by the Gujarati voice (the original text is the manifest key) ----
const PRON = [[/ORS/g, 'ઓઆરએસ'], [/Chrome/g, 'ક્રોમ'], [/Safari/g, 'સફારી'], [/Mac/g, 'મેક'], [/Google/g, 'ગૂગલ'], [/English/g, 'ઇંગ્લિશ'], [/ASHA/g, 'આશા'], [/JavaScript/g, 'જાવાસ્ક્રિપ્ટ'], [/→/g, ','], [/\(\*\)/g, ''], [/\*/g, 'તારો'], [/"/g, ''], [/[()]/g, ','], [/\//g, ' અથવા ']];
const speakable = (s) => PRON.reduce((acc, [re, rep]) => acc.replace(re, rep), s);

// ---- 3. synthesise + encode ----
async function synth(text) {
  const out = [];
  const e = await ESpeakNg({ arguments: ['-v', 'gu+f3', '-s', '150', '-w', 'o.wav', speakable(text)], print: (x) => out.push(x), printErr: (x) => out.push(x) });
  const wav = Buffer.from(e.FS.readFile('o.wav'));
  // 16-bit mono PCM after the 44-byte header
  const rate = wav.readUInt32LE(24);
  const pcm = new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length - ((wav.length - 44) % 2)));
  return { pcm, rate };
}
// Trim near-silence at both ends (keep ~40 ms) so clips join smoothly and files stay small.
function trim({ pcm, rate }) {
  const thr = 400, pad = Math.round(rate * 0.04);
  let a = 0, b = pcm.length - 1;
  while (a < b && Math.abs(pcm[a]) < thr) a++;
  while (b > a && Math.abs(pcm[b]) < thr) b--;
  return { pcm: pcm.subarray(Math.max(0, a - pad), Math.min(pcm.length, b + pad)), rate };
}
function toMp3({ pcm, rate }) {
  // DO NOT LOWER THIS. lamejs silently produces SILENCE at <= 24 kbps for 22.05 kHz speech (measured in a real
  // browser: 0% loudness at 16/20/24 kbps, 91-96% at 28/32 kbps). tools/browser-check.js decodes every clip to catch this.
  const enc = new lamejs.Mp3Encoder(1, rate, 32);
  const chunks = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const b = enc.encodeBuffer(pcm.subarray(i, i + 1152));
    if (b.length) chunks.push(Buffer.from(b));
  }
  const tail = enc.flush(); if (tail.length) chunks.push(Buffer.from(tail));
  return Buffer.concat(chunks);
}

const list = [...texts];
console.log('Rendering ' + list.length + ' Gujarati clips...');
const clips = {};
let bytes = 0, seconds = 0, done = 0;
for (const text of list) {
  const r = await synth(text);
  const t = trim(r);
  const mp3 = toMp3(t);
  clips[hashText(text)] = mp3.toString('base64');
  bytes += mp3.length; seconds += t.pcm.length / t.rate;
  if (++done % 60 === 0) console.log('  ' + done + '/' + list.length);
}
const manifest = { v: 1, voice: 'espeak-ng gu+f3, 150 wpm, mp3 32 kbps mono 22.05 kHz', count: list.length, clips };
fs.writeFileSync(path.join(root, 'public', 'audio-gu.js'),
  '/* GENERATED by tools/make-gu-audio.mjs. Built-in Gujarati voice pack (' + list.length + ' clips). Do not edit. */\n' +
  'window.MeraAudioGu = ' + JSON.stringify(manifest) + ';\n');
console.log('Done: ' + list.length + ' clips, ' + seconds.toFixed(0) + ' s of speech, ' + (bytes / 1024).toFixed(0) + ' KB of audio.');
