# Mera Sathi · मेरा साथी · મારો સાથી

A voice-first guide for mothers when a child has diarrhoea. Hindi, Gujarati and English, spoken in and spoken out, on every screen.

> **Prototype. Not a medical device.** The clinical rules follow Indian health-ministry and WHO guidance but are **pending clinician review** (`rules.json` → `needs_clinician_confirmation`). Hindi and Gujarati wording was drafted by an AI and needs a native speaker's review.

Built for *India Runs on Voice* (Scaler × Wispr Flow), Healthcare track.

## Open it (no API keys, no accounts)

| How | What to do |
|---|---|
| **Single file** | Open `dist/mera-saathi.html` in **Chrome**. Everything is inside it, including the Gujarati voice. |
| **Docker** | `docker compose up --build`, then open http://localhost:3000 |
| **Node 20+** | `node server.js`, then open http://localhost:3000 |

Use **Chrome (Android or desktop)** for voice. Safari and Firefox cannot listen reliably. Every screen also works by tapping and by typing.

## What a mother sees

1. **First visit:** no menu at all. She presses the microphone and speaks. The app **detects her language** (Hindi, Gujarati or English), then the whole app switches to it and replies in it. The top bar shows a small *Auto* tag and a button to **choose a language manually** instead. A manual choice is saved and **drives every screen; nothing she says can override it**.
2. **Talk:** one big microphone. She says what happened, answers a few yes/no questions by voice or big buttons, and gets a clear result: ORS steps, zinc, danger signs, **Call 108**.
3. **My cases:** every case, most urgent first. Tap one to see it, hear it, mark it seen, check on the child later, or **delete it** (a confirmation names that exact case; it can also be done by voice).
4. **Help:** ask anything by voice or text ("मेरा माइक काम क्यों नहीं कर रहा?", "મારે નવો કેસ કેવી રીતે બનાવવો?"). Answers are short numbered steps, shown and spoken. **Test my microphone** checks permission, level and voices and names the exact fix.

Help is in the bottom bar on every screen. Voice commands work everywhere ("मेरा नया केस बनाओ", "મારા જૂના કેસ બતાવો", "डैशबोर्ड दिखाओ"). Anything destructive asks first.

## Speech: how Gujarati works, honestly

Listening and speaking are separate, and both follow the selected language.

| | How | Limits |
|---|---|---|
| **Listening** | The browser's recogniser with `hi-IN` / `gu-IN` / `en-IN`. **Automatic language detection:** a browser must be told a language *before* it listens and cannot identify one from audio, so in Auto mode the app listens in the most likely language (the last one used, else Hindi), checks whether what it heard makes sense, and if not says "please say it again" in the next language and listens in that one. It stops at the first that makes sense (at most three tries), then switches the whole app. Typed text is detected instantly. | Chrome and Edge only. Chrome sends the audio to Google's speech service. Gujarati recognition quality can only be judged on a real device. |
| **Speaking, tier 1** | A voice the device already has. Used whenever one exists. | Voices belong to the operating system. Many computers have no Gujarati voice. |
| **Speaking, tier 2** | A **built-in Gujarati voice pack**: 267 pre-rendered clips (~2.7 MB, loaded only when needed). | Robotic (eSpeak NG). Clear, offline, no keys. Replace with natural audio from a speech service for production. |
| **Speaking, tier 3** | Nothing: the text is always on screen, and she is told once. | |

Rebuild the pack with `npm i --no-save espeak-ng lamejs && npm run voicepack`. eSpeak NG is GPL-3.0 and is only a build tool; none of its code ships in the app. **Do not lower the MP3 bitrate in `tools/make-gu-audio.mjs`**: below ~28 kbps the encoder silently outputs silence (found and fixed in testing).

### If the microphone does not work (for example on a Mac)

Open **Help → Test my microphone**. It tells you which of these it is: the page is open inside a preview frame; it is not a secure page; the browser is Safari or has no recogniser; Chrome's permission is blocked; **macOS Settings → Privacy & Security → Microphone → Chrome** is off; no microphone; or the microphone works but is silent.

## Keypad phones and keyboards

Every control is a real button, link or field with a strong focus outline, and nothing needs a swipe or a drag. **1 / 2** = Yes / No (and the first answers), **1 / 2 / 3** choose the language, **0** = microphone, **\*** = Help, **#** = repeat, **Esc** closes a dialog, **Tab** stays inside dialogs.

**Limit:** a web app cannot run on most basic keypad phones (no JavaScript or speech support). For them the real answer is a **phone-call or missed-call voice line**. That is not built. The app says so in Help and always shows a **Call 108** link.

## How it works

```
speech ──► extract.js ──► triage.js (rules.json) ──► scripts.json ──► speech
           what she said   what to do                 what we say
strings.js   every other word on screen, once, in 3 languages
assistant.js help answers and voice commands (offline)
```

| File | Job |
|---|---|
| `strings.js` | **All** screen text, 12 help answers and spoken sentences, in three languages. A test fails if any entry is missing, mis-scripted, or leaks English into Hindi/Gujarati. |
| `assistant.js` | Understands help questions and commands in Hindi, Gujarati, English and mixed phrasing. "Create a case" does it; "how do I create a case" explains it. |
| `extract.js`, `triage.js`, `rules.json`, `scripts.json`, `dialog.js` | The conversation and the fixed clinical rules. Scripts only claim what is true: the case is **recorded**; nothing is sent to anyone. |
| `public/voice.js` | Speech recognition, three-tier speaking, microphone self-test. |
| `public/app.js`, `app.css`, `index.html` | The app. |
| `store.js`, `store.browser.js`, `server.js` | Cases. Deleting removes exactly one case and cannot be undone by another device syncing (`DELETE /api/cases/:id`). |
| `build-engine.js` | Builds `public/engine.js` and the single-file `dist/mera-saathi.html`. |

## Tests

```bash
npm test                                          # unit, strings, assistant, server (incl. DELETE), build: no dependencies
npm i --no-save jsdom && npm run test:ui          # 72 interaction checks on the real app (mock mic and speaker)
npm i --no-save puppeteer-core @sparticuz/chromium && npm run test:browser   # 151 real-Chromium checks
```

The real-browser checks cover: a real `getUserMedia` path with a fake microphone, the preview-frame cause, **no sideways scrolling and every tap target at least 44 px on every screen at 320, 360, 390 and 768 px**, and decoding every Gujarati clip. Recognition itself is stubbed (headless Chromium has no speech service).

## Privacy

No recordings, transcripts, names or phone numbers are stored. A case holds only: outcome, reasons, age range, days, language, a few flags. Chrome's recogniser sends audio to Google's service (stated in Help).

## Honest limits

- **Automatic detection is not instant for every speaker.** If the first language guess produces plausible-looking nonsense, it can be accepted wrongly; she can fix it with the language button. A true single-pass detector needs a speech service with language identification (not built).

- **Not verified on a real device:** Gujarati and Hindi recognition quality, and how the built-in Gujarati voice sounds to a native listener.
- **Rule-based understanding:** precise on known phrasing; falls back to read-back, buttons and a human.
- **No alerting:** nothing is sent to an ASHA worker. The 4-hour check is started by opening the case later.
- **Clinical rules and translations** are unreviewed (see top).

MIT licence.
