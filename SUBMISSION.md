# Mera Sathi: a voice-first guide for mothers when a child has diarrhoea

*India Runs on Voice (Scaler × Wispr Flow) · Healthcare track · Round 2 prototype*

Diarrhoea is treatable with ORS and zinc, yet India's national survey (NFHS-5) found only 60.6% of affected children under five received ORS and 30.5% received zinc. The mother who needs help is often a low-literacy woman in a village or migrant household, hours from a clinic, who cannot read a sachet but can speak. Mera Sathi is built for her.

She presses one large microphone and speaks, with no menu first. Mera Sathi works out whether she is speaking Hindi, Gujarati or English, switches the whole app to it, and replies in it; she can also choose a language manually. It asks at most five yes/no questions, by voice or buttons, then gives a clear result: care at home with spoken ORS and zinc steps, or a red "go to the health centre now" screen with a Call 108 button. Decisions come from fixed, health-ministry-based rules, never AI guesswork. Any danger sign wins immediately, and when unsure it hands off to a human.

Voice is the interface, not a feature. Her hands are full, she may not read, and she often mixes languages. The app understands phrasing like "mera bachcha 8 mahine ka hai", reads back anything uncertain, and always offers tap and typing alternatives. Listening and speaking both follow the selected language; where a device has no Gujarati voice, a built-in Gujarati voice pack speaks instead.

Other screens are voice-enabled too. My Cases lists every case, most urgent first, and one case can be opened, heard or deleted after a confirmation. A Help assistant answers questions by voice or text and includes a microphone self-test that explains why a microphone fails.

It needs no API keys and runs as one HTML file or on Node. No recordings, names or phone numbers are stored.

**It is a prototype:** clinical rules and translations await expert review, and recognition quality on real devices is untested.

## Try it in 30 seconds

1. Open `dist/mera-saathi.html` in **Chrome** (single file, no install), or run `node server.js` and open http://localhost:3000.
2. Tap the big microphone, allow the microphone, and just speak in Hindi, Gujarati or English: *"बच्चा दो दिन से पतले दस्त कर रहा है, थोड़ा बुखार है"*.
3. No microphone? Open "No microphone? Try an example" on the first screen, or use the tap buttons.
4. Something not working? **Help → Test my microphone** names the exact cause.

See [`README.md`](README.md) for how it works, the tests, and the honest limits.
