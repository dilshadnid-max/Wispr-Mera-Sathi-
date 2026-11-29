'use strict';
/**
 * ALL user-facing text for the app, in one place. Each entry is [hindi, gujarati, english].
 *
 * Why one file: the old page kept some text in the page, some in a dictionary, and some hard-coded in
 * English (dashboard, help). One global language setting now drives everything through t(key, lang).
 * tests assert that every key exists in all three languages, and that Hindi/Gujarati strings do not
 * leak English words (apart from a short allow-list such as ORS, Chrome, 108).
 *
 * Medical wording the child's treatment depends on lives in scripts.json (clinician-reviewed), not here.
 * Hindi and Gujarati were drafted by an AI: a native speaker should review tone and everyday wording.
 */

const LANG_LIST = ['hi', 'gu', 'en'];
const IDX = { hi: 0, gu: 1, en: 2 };
const LANG_NAMES = { hi: 'हिन्दी', gu: 'ગુજરાતી', en: 'English' };   // each language in its OWN script (picker, top bar)
// A language named in the language of the screen it appears on ("Gujarati" on an English screen, "गुजराती" on a Hindi one).
const LANG_LABELS = {
  hi: { hi: 'हिन्दी', gu: 'गुजराती', en: 'अंग्रेज़ी' },
  gu: { hi: 'હિન્દી', gu: 'ગુજરાતી', en: 'અંગ્રેજી' },
  en: { hi: 'Hindi', gu: 'Gujarati', en: 'English' },
};
function langLabel(lang, uiLang) { return (LANG_LABELS[uiLang] || LANG_LABELS.en)[lang] || lang; }

const S = {
  // ---------- brand, navigation, language ----------
  brand: ['मेरा साथी', 'મારો સાથી', 'Mera Sathi'],
  brandSub: ['Mera Sathi', 'Mera Sathi', 'Your companion'],
  navTalk: ['बात करें', 'વાત કરો', 'Talk'],
  navCases: ['मेरे केस', 'મારા કેસ', 'My cases'],
  navHelp: ['मदद', 'મદદ', 'Help'],
  langTitle: ['अपनी भाषा चुनिए', 'તમારી ભાષા પસંદ કરો', 'Choose your language'],
  langHint: ['अपनी भाषा का बड़ा बटन दबाइए', 'તમારી ભાષાનું મોટું બટન દબાવો', 'Tap the big button for your language'],
  langAria: ['भाषा', 'ભાષા', 'Language'],
  langAuto: ['अपने आप पहचानें', 'આપોઆપ ઓળખો', 'Detect automatically'],
  langAutoShort: ['अपने आप', 'આપોઆપ', 'Auto'],
  langAutoHint: ['बस बोलिए, मैं आपकी भाषा पहचान लूँगी', 'બસ બોલો, હું તમારી ભાષા ઓળખી લઈશ', 'Just speak and I will find your language'],
  listeningIn: ['{lang} में सुन रही हूँ…', '{lang}માં સાંભળી રહી છું…', 'Listening in {lang}…'],
  retryPrompt: ['दोबारा बोलिए।', 'ફરી બોલો.', 'Please say it again.'],
  soundOnLabel: ['आवाज़ चालू है', 'અવાજ ચાલુ છે', 'Sound is on'],
  soundOffLabel: ['आवाज़ बंद है', 'અવાજ બંધ છે', 'Sound is off'],
  navLabel: ['मुख्य मेनू', 'મુખ્ય મેનૂ', 'Main menu'],
  caseRecorded: ['यह केस दर्ज हो गया है।', 'આ કેસ નોંધાઈ ગયો છે.', 'This case has been recorded.'],
  skip: ['सीधे मुख्य भाग पर जाएँ', 'સીધા મુખ્ય ભાગ પર જાઓ', 'Skip to content'],
  noscript: ['यह ऐप चलाने के लिए JavaScript चाहिए। बच्चे की हालत खराब हो तो अभी 108 पर फ़ोन कीजिए।', 'આ એપ ચલાવવા JavaScript જોઈએ. બાળકની હાલત ખરાબ હોય તો હમણાં 108 પર ફોન કરો.', 'This app needs JavaScript. If the child is very unwell, call 108 now.'],
  footNote: ['मैं डॉक्टर नहीं हूँ। मैं स्वास्थ्य मंत्रालय के नियमों के आधार पर सही कदम बताती हूँ। यह अभी परीक्षण वाला ऐप है।', 'હું ડૉક્ટર નથી. હું આરોગ્ય મંત્રાલયના નિયમોના આધારે સાચાં પગલાં જણાવું છું. આ હજી પરીક્ષણવાળી એપ છે.', 'I am not a doctor. I follow health-ministry rules to suggest the right next steps. This is still a test version.'],
  loading: ['थोड़ा रुकिए…', 'થોડું રાહ જુઓ…', 'One moment…'],
  toWord: ['से', 'થી', 'to'],

  // ---------- talk: welcome ----------
  heroTitle: ['बच्चे को दस्त हैं? बस बोलकर बताइए।', 'બાળકને ઝાડા છે? બસ બોલીને જણાવો.', 'Child has loose motions? Just tell me.'],
  heroSub: ['हिन्दी, ગુજરાતી या English में बोलिए। मैं कुछ सवाल पूछूँगी और बताऊँगी कि अभी क्या करना है।', 'હિન્દી, ગુજરાતી કે English માં બોલો. હું થોડા સવાલ પૂછીશ અને જણાવીશ કે હમણાં શું કરવું.', 'Speak in Hindi, Gujarati or English. I will ask a few questions and tell you what to do.'],
  how1: ['बताइए क्या हुआ', 'જણાવો શું થયું', 'Tell me what happened'],
  how2: ['कुछ सवालों के जवाब दीजिए', 'થોડા સવાલોના જવાબ આપો', 'Answer a few questions'],
  how3: ['साफ़ कदम पाइए', 'સ્પષ્ટ પગલાં મેળવો', 'Get clear steps'],
  tapMode: ['बटन दबाकर जवाब दीजिए', 'બટન દબાવીને જવાબ આપો', 'Answer with taps instead'],
  typeInstead: ['लिखकर बताएँ', 'લખીને જણાવો', 'Type instead'],
  typePlaceholder: ['यहाँ लिखिए…', 'અહીં લખો…', 'Type here…'],
  send: ['भेजें', 'મોકલો', 'Send'],
  exTitle: ['माइक नहीं है? उदाहरण आज़माइए', 'માઇક નથી? ઉદાહરણ અજમાવો', 'No microphone? Try an example'],
  exText: ['ये बिना माइक के भी वही काम करते हैं जो बोलने पर होता है।', 'આ માઇક વગર પણ એ જ કામ કરે છે જે બોલવાથી થાય છે.', 'These work exactly like speaking, without a microphone.'],
  ex1: ['हिन्दी उदाहरण', 'હિન્દી ઉદાહરણ', 'Hindi example'],
  ex2: ['गुजराती उदाहरण (शोर में)', 'ગુજરાતી ઉદાહરણ (અવાજમાં)', 'Gujarati example (noisy)'],
  ex3: ['मिली-जुली भाषा', 'મિશ્ર ભાષા', 'Mixed language'],
  ex4: ['खतरे का उदाहरण', 'જોખમનું ઉદાહરણ', 'Danger example'],
  ex5: ['मदद माँगने का उदाहरण', 'મદદ માંગવાનું ઉદાહરણ', 'Asking for help example'],

  // ---------- talk: microphone states ----------
  sIdle: ['बोलने के लिए दबाइए', 'બોલવા માટે દબાવો', 'Tap and speak'],
  sStarting: ['माइक चालू हो रहा है…', 'માઇક ચાલુ થઈ રહ્યું છે…', 'Starting microphone…'],
  sListening: ['सुन रही हूँ… बोलिए', 'સાંભળી રહી છું… બોલો', 'Listening… speak now'],
  sProcessing: ['समझ रही हूँ…', 'સમજી રહી છું…', 'Understanding…'],
  sSpeaking: ['बता रही हूँ…', 'જણાવી રહી છું…', 'Speaking…'],
  sPaused: ['रुका हुआ है', 'અટકાવેલું છે', 'Paused'],
  sError: ['सुन नहीं पाई', 'સાંભળી શકી નહીં', "Couldn't hear you"],
  hListening: ['रोकने के लिए दबाइए', 'અટકાવવા માટે દબાવો', 'Tap to pause'],
  hSpeaking: ['अभी जवाब देने के लिए दबाइए', 'હમણાં જવાબ આપવા દબાવો', 'Tap to answer now'],
  hPaused: ['दोबारा बोलने के लिए दबाइए', 'ફરી બોલવા માટે દબાવો', 'Tap to speak again'],
  hError: ['दोबारा बोलने के लिए दबाइए', 'ફરી બોલવા માટે દબાવો', 'Tap to try again'],
  progressFree: ['बताइए क्या हुआ', 'જણાવો શું થયું', 'Tell me what happened'],
  progress: ['सवाल {n} / {total}', 'સવાલ {n} / {total}', 'Question {n} of {total}'],
  followupLabel: ['4 घंटे बाद की जाँच', '4 કલાક પછીની તપાસ', '4-hour check-in'],
  sayLabel: ['मेरा साथी', 'મારો સાથી', 'Mera Sathi'],
  repeat: ['दोहराइए', 'ફરી બોલો', 'Repeat'],
  restart: ['फिर से शुरू करें', 'ફરી શરૂ કરો', 'Start over'],
  yes: ['हाँ', 'હા', 'Yes'],
  no: ['नहीं', 'ના', 'No'],
  understood: ['मैंने समझा', 'મેં સમજ્યું', 'What I understood'],
  youSaid: ['आपने कहा:', 'તમે કહ્યું:', 'You said:'],
  tapped: ['आपने दबाया:', 'તમે દબાવ્યું:', 'You tapped:'],
  kpHint: ['बटन वाले फ़ोन पर: 1 = हाँ, 2 = नहीं, 0 = माइक, * = मदद', 'બટનવાળા ફોન પર: 1 = હા, 2 = ના, 0 = માઇક, * = મદદ', 'Keypad phone: 1 = Yes, 2 = No, 0 = Mic, * = Help'],

  // ---------- talk: result ----------
  orsTitle: ['ओआरएस घोल कैसे बनाएँ', 'ઓઆરએસ દ્રાવણ કેવી રીતે બનાવવું', 'How to make ORS'],
  zincTitle: ['ज़िंक', 'ઝિંક', 'Zinc'],
  feedTitle: ['खाना जारी रखें', 'ખોરાક ચાલુ રાખો', 'Keep feeding'],
  watchTitle: ['ये दिखे तो तुरंत जाइए', 'આ દેખાય તો તરત જાઓ', 'Go at once if you see'],
  call108: ['108 पर फ़ोन करें', '108 પર ફોન કરો', 'Call 108'],
  facility: ['पास का स्वास्थ्य केंद्र', 'નજીકનું આરોગ્ય કેન્દ્ર', 'Nearest health centre'],
  followupBtn: ['4 घंटे बाद की जाँच (डेमो)', '4 કલાક પછીની તપાસ (ડેમો)', 'Check in after 4 hours (demo)'],
  newCase: ['नया केस शुरू करें', 'નવો કેસ શરૂ કરો', 'Start a new case'],
  viewCases: ['मेरे केस में देखें', 'મારા કેસમાં જુઓ', 'See it in My cases'],
  callAsha: ['आशा दीदी को बुलाएँ', 'આશા દીદીને બોલાવો', 'Call my ASHA didi'],
  readAloud: ['सुनिए', 'સાંભળો', 'Read aloud'],
  stopReading: ['पढ़ना रोकें', 'વાંચવાનું બંધ કરો', 'Stop reading'],
  mapFail: ['नक्शा नहीं खुल सका। "पास का स्वास्थ्य केंद्र" खोजकर देखिए।', 'નકશો ખુલી શક્યો નહીં. "નજીકનું આરોગ્ય કેન્દ્ર" શોધી જુઓ.', 'Could not open the map. Search for "health centre near me".'],
  noFollowup: ['4 घंटे बाद की जाँच केवल घर पर देखभाल वाले केस में होती है।', '4 કલાક પછીની તપાસ ફક્ત ઘરે સંભાળવાળા કેસમાં થાય છે.', 'The 4-hour check is only for care-at-home cases.'],

  // ---------- facts shown as "what I understood" ----------
  factFever: ['बुखार', 'તાવ', 'Fever'],
  factBloodYes: ['पॉटी में खून', 'ઝાડામાં લોહી', 'Blood in stool'],
  factBloodNo: ['खून नहीं', 'લોહી નથી', 'No blood'],
  factVomYes: ['सब उल्टी हो जाती है', 'બધું ઊલટી થઈ જાય છે', 'Vomits everything'],
  factVomNo: ['सब उल्टी नहीं', 'બધું ઊલટી નથી', 'Not vomiting everything'],
  factDangerNo: ['पी रहा है, जागा हुआ है', 'પી રહ્યું છે, જાગે છે', 'Drinking and awake'],
  factDangerYes: ['पी नहीं पा रहा / सुस्त', 'પી શકતું નથી / સુસ્ત', 'Cannot drink / very sleepy'],

  // ---------- microphone and speech problems (shown next to the mic, never elsewhere) ----------
  errNoSR: ['इस ब्राउज़र में बोलकर जवाब देना नहीं चलता। Chrome में खोलिए। तब तक बड़े बटन दबाइए या लिखकर बताइए।', 'આ બ્રાઉઝરમાં બોલીને જવાબ આપવાનું ચાલતું નથી. Chrome માં ખોલો. ત્યાં સુધી મોટા બટન દબાવો અથવા લખીને જણાવો.', 'Voice input does not work in this browser. Open it in Chrome. Until then, use the big buttons or type.'],
  errSafari: ['Safari में माइक अक्सर नहीं चलता। Chrome में खोलिए। अगर Safari ही चाहिए, तो Mac की सेटिंग्स में "डिक्टेशन" चालू कीजिए।', 'Safari માં માઇક ઘણીવાર ચાલતું નથી. Chrome માં ખોલો. Safari જ વાપરવું હોય તો Mac ની સેટિંગ્સમાં "ડિક્ટેશન" ચાલુ કરો.', 'The microphone often does not work in Safari. Open this in Chrome. To keep Safari, turn on Dictation in Mac settings.'],
  errFrame: ['यह पेज किसी दूसरे पेज के अंदर खुला है, इसलिए माइक बंद है। इसे Chrome में पूरे पेज पर खोलिए।', 'આ પેજ બીજા પેજની અંદર ખુલ્યું છે, તેથી માઇક બંધ છે. તેને Chrome માં આખા પેજ પર ખોલો.', 'This page is open inside another page, so the microphone is blocked. Open it in Chrome as a full page.'],
  errInsecure: ['माइक सिर्फ़ सुरक्षित पेज (https या localhost) पर चलता है। ऐप को सही पते से खोलिए।', 'માઇક ફક્ત સુરક્ષિત પેજ (https અથવા localhost) પર ચાલે છે. એપને સાચા સરનામેથી ખોલો.', 'The microphone only works on a secure page (https or localhost). Open the app from the right address.'],
  errDenied: ['माइक की अनुमति बंद है। एड्रेस बार में माइक या ताले का निशान दबाइए, "अनुमति दें" चुनिए, फिर दोबारा दबाइए।', 'માઇકની પરવાનગી બંધ છે. એડ્રેસ બારમાં માઇક અથવા તાળાનું નિશાન દબાવો, "પરવાનગી આપો" પસંદ કરો, પછી ફરી દબાવો.', 'Microphone access is blocked. Click the microphone or lock icon in the address bar, choose Allow, then tap again.'],
  errDeniedMac: ['माइक बंद है। दो जगह जाँचिए: (1) Chrome में एड्रेस बार का माइक निशान, "अनुमति दें"। (2) Mac की सेटिंग्स → प्राइवेसी और सिक्योरिटी → माइक्रोफ़ोन → Chrome चालू कीजिए। फिर Chrome बंद करके दोबारा खोलिए।', 'માઇક બંધ છે. બે જગ્યાએ તપાસો: (1) Chrome માં એડ્રેસ બારનું માઇક નિશાન, "પરવાનગી આપો". (2) Mac ની સેટિંગ્સ → પ્રાઇવસી અને સિક્યોરિટી → માઇક્રોફોન → Chrome ચાલુ કરો. પછી Chrome બંધ કરીને ફરી ખોલો.', 'The microphone is blocked. Check two places: (1) the microphone icon in Chrome\'s address bar, choose Allow. (2) Mac Settings → Privacy & Security → Microphone → turn on Chrome. Then quit and reopen Chrome.'],
  errNetwork: ['आवाज़ पहचानने की सेवा से जुड़ नहीं पाए। इंटरनेट जाँचिए, फिर दोबारा कोशिश कीजिए।', 'અવાજ ઓળખવાની સેવા સાથે જોડાઈ શકાયું નથી. ઇન્ટરનેટ તપાસો, પછી ફરી પ્રયાસ કરો.', 'Could not reach the speech service. Check your internet and try again.'],
  errNoMic: ['माइक नहीं मिला। देखिए कि माइक लगा है और किसी और ऐप में इस्तेमाल नहीं हो रहा।', 'માઇક મળ્યું નથી. માઇક જોડાયેલું છે અને બીજી એપમાં વપરાતું નથી તે જુઓ.', 'No microphone found. Check it is connected and not used by another app.'],
  errMicStart: ['माइक चालू नहीं हो पाया। दोबारा कोशिश कीजिए, या बटन दबाकर या लिखकर जवाब दीजिए।', 'માઇક ચાલુ થઈ શક્યું નથી. ફરી પ્રયાસ કરો, અથવા બટન દબાવીને કે લખીને જવાબ આપો.', 'The microphone did not start. Try again, or answer with the buttons or by typing.'],
  errLang: ['यह ब्राउज़र इस भाषा में सुन नहीं सकता। बटन दबाइए या लिखकर बताइए।', 'આ બ્રાઉઝર આ ભાષામાં સાંભળી શકતું નથી. બટન દબાવો અથવા લખીને જણાવો.', 'This browser cannot listen in this language. Use the buttons or type.'],
  errEngine: ['कुछ गड़बड़ हो गई। नया केस शुरू कीजिए।', 'કંઈક ખોટું થયું. નવો કેસ શરૂ કરો.', 'Something went wrong. Please start a new case.'],
  errNoSpeech: ['कुछ सुनाई नहीं दिया। माइक दबाकर फिर बोलिए।', 'કંઈ સંભળાયું નહીં. માઇક દબાવીને ફરી બોલો.', 'I heard nothing. Tap the mic and speak again.'],
  voiceMissing: ['इस फ़ोन में {lang} आवाज़ नहीं मिली। सब कुछ स्क्रीन पर दिख रहा है।', 'આ ફોનમાં {lang} અવાજ મળ્યો નથી. બધું સ્ક્રીન પર દેખાય છે.', 'No {lang} voice on this device. Everything is shown on screen.'],
  voicePackUsed: ['इस फ़ोन में {lang} आवाज़ नहीं है, इसलिए हमारी अपनी आवाज़ चल रही है।', 'આ ફોનમાં {lang} અવાજ નથી, તેથી અમારો પોતાનો અવાજ વાપર્યો છે.', 'This device has no {lang} voice, so the built-in voice is being used.'],
  soundOffMsg: ['आवाज़ बंद है। चालू करने के लिए ऊपर स्पीकर का निशान दबाइए।', 'અવાજ બંધ છે. ચાલુ કરવા માટે ઉપર સ્પીકરનું નિશાન દબાવો.', 'Sound is off. Tap the speaker icon at the top to turn it on.'],
  soundOnMsg: ['आवाज़ चालू हो गई।', 'અવાજ ચાલુ થઈ ગયો.', 'Sound is on.'],
  soundOffDone: ['आवाज़ बंद। सब कुछ स्क्रीन पर रहेगा।', 'અવાજ બંધ. બધું સ્ક્રીન પર રહેશે.', 'Sound off. Everything stays on screen.'],
  noSynth: ['यह ब्राउज़र बोल नहीं सकता। सब कुछ स्क्रीन पर दिख रहा है।', 'આ બ્રાઉઝર બોલી શકતું નથી. બધું સ્ક્રીન પર દેખાય છે.', 'This browser cannot speak. Everything is shown on screen.'],
  retry: ['दोबारा कोशिश करें', 'ફરી પ્રયાસ કરો', 'Try again'],
  micHelp: ['माइक की मदद', 'માઇક મદદ', 'Microphone help'],

  // ---------- my cases ----------
  casesTitle: ['मेरे केस', 'મારા કેસ', 'My cases'],
  casesSub: ['यहाँ सब केस दिखते हैं। जरूरी केस सबसे ऊपर।', 'અહીં બધા કેસ દેખાય છે. જરૂરી કેસ સૌથી ઉપર.', 'All cases are here. Urgent ones come first.'],
  filterAll: ['सभी', 'બધા', 'All'],
  filterUrgent: ['जरूरी', 'જરૂરી', 'Urgent'],
  emptyTitle: ['अभी कोई केस नहीं', 'હજી કોઈ કેસ નથી', 'No cases yet'],
  emptyText: ['जब आप बच्चे के बारे में बताएँगी, उसका केस यहाँ दिखेगा।', 'જ્યારે તમે બાળક વિશે જણાવશો, તેનો કેસ અહીં દેખાશે.', 'When you tell me about a child, the case will appear here.'],
  emptyFilter: ['इस सूची में कोई केस नहीं।', 'આ યાદીમાં કોઈ કેસ નથી.', 'No cases in this list.'],
  startConv: ['नया केस शुरू करें', 'નવો કેસ શરૂ કરો', 'Start a new case'],
  lvlRed: ['अभी जाना जरूरी', 'હમણાં જવું જરૂરી', 'Needs a visit now'],
  lvlYellow: ['ध्यान रखें', 'ધ્યાન રાખો', 'Watch closely'],
  lvlGreen: ['घर पर देखभाल', 'ઘરે સંભાળ', 'Care at home'],
  lvlUnclear: ['किसी से बात करें', 'કોઈની સાથે વાત કરો', 'Needs a person'],
  age_under2: ['2 महीने से छोटा', '2 મહિનાથી નાનું', 'Under 2 months'],
  age_2_6: ['2-6 महीने', '2-6 મહિના', '2-6 months'],
  age_6_12: ['6-12 महीने', '6-12 મહિના', '6-12 months'],
  age_1_2y: ['1-2 साल', '1-2 વર્ષ', '1-2 years'],
  age_2_5y: ['2-5 साल', '2-5 વર્ષ', '2-5 years'],
  age_over5: ['5 साल से बड़ा', '5 વર્ષથી મોટું', 'Over 5 years'],
  age_unknown: ['उम्र नहीं बताई', 'ઉંમર જણાવી નથી', 'Age not given'],
  daysN: ['{n} दिन', '{n} દિવસ', '{n} days'],
  day1: ['1 दिन', '1 દિવસ', '1 day'],
  r_R1_age_under_2_months: ['2 महीने से छोटा बच्चा', '2 મહિનાથી નાનું બાળક', 'Baby under 2 months'],
  r_R2_danger_sign: ['पी नहीं पा रहा / बहुत सुस्त', 'પી શકતું નથી / ખૂબ સુસ્ત', 'Cannot drink / very sleepy'],
  r_R3_blood_in_stool: ['पॉटी में खून', 'ઝાડામાં લોહી', 'Blood in stool'],
  r_R4_vomiting_everything: ['सब उल्टी हो जाती है', 'બધું ઊલટી થઈ જાય છે', 'Vomits everything'],
  r_R5_no_urine_6h: ['6 घंटे से पेशाब नहीं', '6 કલાકથી પેશાબ નથી', 'No urine for 6 hours'],
  r_R6_sunken_eyes: ['आँखें धँसी हुई', 'આંખો ઊંડી ઊતરી ગઈ', 'Sunken eyes'],
  r_R7_diarrhoea_14_days_or_more: ['14 दिन या ज़्यादा से दस्त', '14 દિવસ કે વધુથી ઝાડા', 'Diarrhoea for 14 days or more'],
  r_Y1_fever: ['बुखार', 'તાવ', 'Fever'],
  r_Y2_three_or_more_days: ['3 दिन या ज़्यादा', '3 દિવસ કે વધુ', '3 days or more'],
  r_EMERGENCY_KEYWORD: ['मदद माँगी गई', 'મદદ માંગવામાં આવી', 'Help was asked for'],
  r_FOLLOWUP_WORSE: ['4 घंटे बाद हालत बिगड़ी', '4 કલાક પછી હાલત બગડી', 'Worse after 4 hours'],
  r_UNCLEAR_NEEDS_HUMAN: ['समझ नहीं आया, किसी से बात करें', 'સમજાયું નહીં, કોઈની સાથે વાત કરો', 'Could not understand, needs a person'],
  r_OUT_OF_SCOPE_AGE: ['5 साल से बड़ा बच्चा', '5 વર્ષથી મોટું બાળક', 'Child over 5 years'],
  tNow: ['अभी', 'હમણાં', 'just now'],
  tMin: ['{n} मिनट पहले', '{n} મિનિટ પહેલાં', '{n} min ago'],
  tHour: ['{n} घंटे पहले', '{n} કલાક પહેલાં', '{n} h ago'],
  tDay: ['{n} दिन पहले', '{n} દિવસ પહેલાં', '{n} d ago'],
  fuBetter: ['4 घंटे बाद: ठीक है', '4 કલાક પછી: સારું છે', 'After 4 hours: better'],
  fuWorse: ['4 घंटे बाद: बिगड़ा', '4 કલાક પછી: બગડ્યું', 'After 4 hours: worse'],
  seen: ['देख लिया', 'જોઈ લીધું', 'Seen'],
  markSeen: ['देख लिया, निशान लगाइए', 'જોઈ લીધું, નિશાન કરો', 'Mark as seen'],
  caseDetail: ['केस की जानकारी', 'કેસની માહિતી', 'Case details'],
  dAge: ['उम्र', 'ઉંમર', 'Age'],
  dDays: ['कितने दिन से', 'કેટલા દિવસથી', 'For how long'],
  dLang: ['भाषा', 'ભાષા', 'Language'],
  dTime: ['कब', 'ક્યારે', 'When'],
  dWhy: ['कारण', 'કારણ', 'Reasons'],
  dCheck: ['4 घंटे बाद की जाँच', '4 કલાક પછીની તપાસ', '4-hour check'],
  dNone: ['अभी नहीं हुई', 'હજી થઈ નથી', 'Not done yet'],
  dNumber: ['केस नंबर', 'કેસ નંબર', 'Case number'],
  checkChild: ['बच्चे की जाँच करें', 'બાળકની તપાસ કરો', 'Check on the child'],
  close: ['बंद करें', 'બંધ કરો', 'Close'],
  cancel: ['रद्द करें', 'રદ કરો', 'Cancel'],
  listen: ['सुनिए', 'સાંભળો', 'Listen'],
  askVoice: ['बोलकर पूछें', 'બોલીને પૂછો', 'Ask by voice'],
  spCases0: ['अभी कोई केस नहीं है।', 'હજી કોઈ કેસ નથી.', 'You have no cases yet.'],
  spCasesN: ['आपके पास {n} केस हैं।', 'તમારી પાસે {n} કેસ છે.', 'You have {n} cases.'],
  spUrgent: ['इनमें {n} जरूरी हैं।', 'તેમાંથી {n} જરૂરી છે.', '{n} of them are urgent.'],
  spNoUrgent: ['कोई जरूरी केस नहीं है।', 'કોઈ જરૂરી કેસ નથી.', 'None of them is urgent.'],

  // ---------- deleting one case ----------
  deleteCase: ['केस हटाइए', 'કેસ કાઢી નાખો', 'Delete case'],
  delTitle: ['यह केस हटाएँ?', 'આ કેસ કાઢી નાખીએ?', 'Delete this case?'],
  delBody: ['यह केस हटेगा:', 'આ કેસ નીકળશે:', 'This case will be deleted:'],
  delWarn: ['हटाने के बाद यह वापस नहीं आएगा। बाकी सभी केस वैसे ही रहेंगे।', 'કાઢ્યા પછી તે પાછો આવશે નહીં. બાકીના બધા કેસ એમ જ રહેશે.', 'It cannot be brought back. All your other cases stay as they are.'],
  delYes: ['हाँ, हटाइए', 'હા, કાઢી નાખો', 'Yes, delete it'],
  delNo: ['नहीं, रहने दें', 'ના, રહેવા દો', 'No, keep it'],
  delSpoken: ['क्या आप यह केस हटाना चाहती हैं? हाँ या नहीं बोलिए।', 'શું તમે આ કેસ કાઢી નાખવા માંગો છો? હા કે ના બોલો.', 'Do you want to delete this case? Say yes or no.'],
  delDone: ['केस हटा दिया गया।', 'કેસ કાઢી નાખ્યો.', 'Case deleted.'],
  delKept: ['ठीक है, केस रखा है।', 'ઠીક છે, કેસ રાખ્યો છે.', 'OK, the case is kept.'],
  delSyncLater: ['केस हटा दिया। साझा सूची से इंटरनेट आने पर हट जाएगा।', 'કેસ કાઢી નાખ્યો. વહેંચાયેલી યાદીમાંથી ઇન્ટરનેટ આવે ત્યારે નીકળી જશે.', 'Case deleted. It will leave the shared list when you are back online.'],
  delGone: ['यह केस पहले ही हट चुका है।', 'આ કેસ પહેલેથી જ નીકળી ગયો છે.', 'This case was already deleted.'],
  delFailed: ['केस हटा नहीं पाए। दोबारा कोशिश कीजिए।', 'કેસ કાઢી શકાયો નહીં. ફરી પ્રયાસ કરો.', 'Could not delete the case. Please try again.'],
  seenDone: ['निशान लगा दिया।', 'નિશાન કરી દીધું.', 'Marked as seen.'],

  // ---------- help ----------
  helpTitle: ['मदद', 'મદદ', 'Help'],
  helpSub: ['कुछ भी पूछिए, बोलकर या लिखकर।', 'કંઈ પણ પૂછો, બોલીને અથવા લખીને.', 'Ask anything, by voice or by typing.'],
  helpAsk: ['बोलकर पूछें', 'બોલીને પૂછો', 'Ask by voice'],
  helpPlaceholder: ['यहाँ लिखकर पूछिए…', 'અહીં લખીને પૂછો…', 'Type your question…'],
  helpCommon: ['आम सवाल', 'સામાન્ય સવાલો', 'Common questions'],
  helpHeard: ['आपने पूछा:', 'તમે પૂછ્યું:', 'You asked:'],
  helpNoMatch: ['मैं समझ नहीं पाई। नीचे से कोई सवाल चुनिए, या दूसरे शब्दों में पूछिए।', 'હું સમજી શકી નહીં. નીચેથી કોઈ સવાલ પસંદ કરો, અથવા બીજા શબ્દોમાં પૂછો.', 'I did not understand. Pick a question below, or ask in other words.'],
  helpMicTest: ['माइक की जाँच करें', 'માઇકની તપાસ કરો', 'Test my microphone'],
  helpAbout: ['निजता और जानकारी', 'ગોપનીયતા અને માહિતી', 'Privacy and about'],
  helpTesting: ['जाँच के लिए (डेमो)', 'ચકાસણી માટે (ડેમો)', 'For testing (demo)'],
  privacyText: ['यह ऐप आपकी आवाज़ की रिकॉर्डिंग, नाम या फ़ोन नंबर नहीं रखता। केस में सिर्फ़ यह रहता है: कितने दिन, उम्र का दायरा, भाषा और कारण। ध्यान दें: Chrome आपकी आवाज़ पहचानने के लिए Google की सेवा इस्तेमाल करता है।', 'આ એપ તમારા અવાજનું રેકોર્ડિંગ, નામ કે ફોન નંબર રાખતી નથી. કેસમાં ફક્ત આ રહે છે: કેટલા દિવસ, ઉંમરનો દાયરો, ભાષા અને કારણ. ધ્યાન રાખો: Chrome તમારો અવાજ ઓળખવા માટે Google ની સેવા વાપરે છે.', 'This app does not keep voice recordings, names or phone numbers. A case holds only: how many days, an age range, the language and the reasons. Note: Chrome uses a Google service to recognise your voice.'],
  testingText: ['ये सिर्फ़ जाँच के लिए हैं। असली इस्तेमाल में इनकी ज़रूरत नहीं।', 'આ ફક્ત ચકાસણી માટે છે. અસલી ઉપયોગમાં તેની જરૂર નથી.', 'These are only for testing. You do not need them in real use.'],
  addSample: ['एक नमूना केस जोड़ें', 'એક નમૂનાનો કેસ ઉમેરો', 'Add a sample case'],
  sampleAdded: ['नमूना केस जुड़ गया।', 'નમૂનાનો કેસ ઉમેરાયો.', 'Sample case added.'],
  clearAll: ['सभी केस हटाएँ', 'બધા કેસ કાઢી નાખો', 'Delete all cases'],
  clearSure: ['पक्का? फिर से दबाइए', 'ખાતરી? ફરી દબાવો', 'Sure? Tap again'],
  cleared: ['सभी केस हटा दिए।', 'બધા કેસ કાઢી નાખ્યા.', 'All cases deleted.'],

  // ---------- microphone self-test ----------
  diagTitle: ['माइक की जाँच', 'માઇકની તપાસ', 'Microphone test'],
  diagRun: ['जाँच शुरू करें', 'તપાસ શરૂ કરો', 'Start the test'],
  diagRunning: ['जाँच हो रही है। अनुमति माँगे तो "अनुमति दें" दबाइए, फिर कुछ बोलिए।', 'તપાસ ચાલી રહી છે. પરવાનગી માંગે તો "પરવાનગી આપો" દબાવો, પછી કંઈક બોલો.', 'Testing. If it asks for permission, tap Allow, then say something.'],
  dgSecure: ['सुरक्षित पेज', 'સુરક્ષિત પેજ', 'Secure page'],
  dgSR: ['ब्राउज़र आवाज़ सुन सकता है', 'બ્રાઉઝર અવાજ સાંભળી શકે છે', 'Browser can listen'],
  dgPerm: ['माइक की अनुमति', 'માઇકની પરવાનગી', 'Microphone permission'],
  dgMic: ['माइक चालू है', 'માઇક ચાલુ છે', 'Microphone works'],
  dgVoice: ['{lang} बोलने की आवाज़', '{lang} બોલવાનો અવાજ', '{lang} speaking voice'],
  stOk: ['ठीक है', 'બરાબર છે', 'OK'],
  stProblem: ['दिक्कत', 'સમસ્યા', 'Problem'],
  stMaybe: ['पक्का नहीं', 'ખાતરી નથી', 'Not sure'],
  stBuiltin: ['हमारी अपनी आवाज़', 'અમારો પોતાનો અવાજ', 'Built-in voice'],
  stNone: ['नहीं है', 'નથી', 'Not available'],
  permGranted: ['मिली हुई है', 'મળેલી છે', 'Allowed'],
  permDenied: ['बंद है', 'બંધ છે', 'Blocked'],
  permAsk: ['अभी पूछी जाएगी', 'હમણાં પૂછાશે', 'Will be asked'],
  permUnknown: ['पता नहीं', 'ખબર નથી', 'Unknown'],
  dgSpeakNow: ['अब कुछ बोलिए…', 'હવે કંઈક બોલો…', 'Say something now…'],
  dgHeard: ['आवाज़ सुनाई दी', 'અવાજ સંભળાયો', 'Sound detected'],
  dgSilent: ['कोई आवाज़ नहीं सुनाई दी', 'કોઈ અવાજ સંભળાયો નહીં', 'No sound detected'],
  fixOk: ['सब ठीक है। माइक दबाकर बोलकर देखिए।', 'બધું બરાબર છે. માઇક દબાવીને બોલી જુઓ.', 'Everything looks fine. Tap the mic and speak.'],
  fixMicSilent: ['माइक चालू है पर आवाज़ बहुत कम आ रही है। फ़ोन मुँह के पास रखिए, या कंप्यूटर की आवाज़ सेटिंग में माइक का वॉल्यूम बढ़ाइए।', 'માઇક ચાલુ છે પણ અવાજ ઘણો ઓછો આવે છે. ફોન મોઢા પાસે રાખો, અથવા કમ્પ્યુટરની સાઉન્ડ સેટિંગમાં માઇકનો વૉલ્યુમ વધારો.', 'The microphone works but the sound is very faint. Hold it closer, or raise the microphone volume in the computer sound settings.'],
  fixNoVoiceGu: ['इस डिवाइस में गुजराती बोलने की आवाज़ नहीं है, इसलिए हमारी अपनी आवाज़ चलेगी।', 'આ ડિવાઇસમાં ગુજરાતી બોલવાનો અવાજ નથી, તેથી અમારો પોતાનો અવાજ ચાલશે.', 'This device has no Gujarati speaking voice, so the built-in voice will be used.'],

  // ---------- voice commands (spoken back) ----------
  cmdNew: ['ठीक है, नया केस शुरू करते हैं।', 'ઠીક છે, નવો કેસ શરૂ કરીએ.', 'OK, starting a new case.'],
  cmdCases: ['ये रहे आपके केस।', 'આ રહ્યા તમારા કેસ.', 'Here are your cases.'],
  cmdUrgent: ['जरूरी केस दिखा रही हूँ।', 'જરૂરી કેસ બતાવું છું.', 'Showing urgent cases.'],
  cmdAll: ['सभी केस दिखा रही हूँ।', 'બધા કેસ બતાવું છું.', 'Showing all cases.'],
  cmdHelp: ['मदद खोल रही हूँ।', 'મદદ ખોલું છું.', 'Opening help.'],
  cmdLang: ['भाषा बदल दी।', 'ભાષા બદલી.', 'Language changed.'],
  cmdOpen: ['केस खोल रही हूँ।', 'કેસ ખોલું છું.', 'Opening the case.'],
  cmdNoCase: ['वह केस नहीं मिला।', 'તે કેસ મળ્યો નહીં.', 'I could not find that case.'],
  cmdDeleteWhich: ['पहले कोई केस खोलिए, फिर "केस हटाइए" बोलिए।', 'પહેલાં કોઈ કેસ ખોલો, પછી "કેસ કાઢી નાખો" બોલો.', 'Open a case first, then say "delete case".'],
  cmdNotUnderstood: ['समझ नहीं पाई। "नया केस", "मेरे केस" या "मदद" बोलकर देखिए।', 'સમજાયું નહીં. "નવો કેસ", "મારા કેસ" અથવા "મદદ" બોલી જુઓ.', 'I did not understand. Try "new case", "my cases" or "help".'],
  cmdDial: ['108 लगा रही हूँ। बटन दबाकर फ़ोन कीजिए।', '108 લગાવું છું. બટન દબાવીને ફોન કરો.', 'Opening 108. Tap the button to call.'],
};

// ---------- help questions and answers (spoken as well as shown) ----------
// steps: [hindi[], gujarati[], english[]]. action: a button shown under the answer.
const FAQ = {
  mic_not_working: {
    q: ['मेरा माइक काम क्यों नहीं कर रहा?', 'મારું માઇક કેમ કામ નથી કરતું?', 'Why is my microphone not working?'],
    steps: [
      ['Chrome ब्राउज़र में ऐप खोलिए। Safari या दूसरे ब्राउज़र में आवाज़ अक्सर नहीं चलती।', 'एड्रेस बार में माइक या ताले का निशान दबाइए और "अनुमति दें" चुनिए।', 'Mac या कंप्यूटर में: सेटिंग्स, फिर प्राइवेसी, फिर माइक्रोफ़ोन में जाकर Chrome चालू कीजिए।', '"माइक की जाँच करें" दबाइए। हम बताएँगे कि दिक्कत क्या है।', 'तुरंत जवाब देना हो तो बड़े हाँ और नहीं बटन दबाइए, या लिखकर बताइए।'],
      ['Chrome બ્રાઉઝરમાં એપ ખોલો. Safari કે બીજા બ્રાઉઝરમાં અવાજ ઘણીવાર ચાલતો નથી.', 'એડ્રેસ બારમાં માઇક અથવા તાળાનું નિશાન દબાવો અને "પરવાનગી આપો" પસંદ કરો.', 'Mac કે કમ્પ્યુટરમાં: સેટિંગ્સ, પછી પ્રાઇવસી, પછી માઇક્રોફોનમાં જઈને Chrome ચાલુ કરો.', '"માઇકની તપાસ કરો" દબાવો. અમે જણાવીશું કે સમસ્યા શું છે.', 'તરત જવાબ આપવો હોય તો મોટા હા અને ના બટન દબાવો, અથવા લખીને જણાવો.'],
      ['Open the app in Chrome. Voice often does not work in Safari or other browsers.', 'Click the microphone or lock icon in the address bar and choose Allow.', 'On a Mac or computer: Settings, then Privacy, then Microphone, and turn on Chrome.', 'Tap "Test my microphone". It will tell you what is wrong.', 'To answer right now, use the big Yes and No buttons, or type.'],
    ],
    action: 'mic_test',
  },
  mic_permission_why: {
    q: ['माइक की अनुमति क्यों माँगी जा रही है?', 'માઇકની પરવાનગી કેમ માંગવામાં આવે છે?', 'Why does it ask for microphone permission?'],
    steps: [
      ['माइक की अनुमति इसलिए चाहिए कि आप बोलकर बता सकें।', 'आपकी आवाज़ की रिकॉर्डिंग हम अपने पास नहीं रखते।', 'अनुमति न देना चाहें तो बटन दबाकर या लिखकर भी सब कर सकती हैं।'],
      ['માઇકની પરવાનગી એટલા માટે જોઈએ કે તમે બોલીને જણાવી શકો.', 'તમારા અવાજનું રેકોર્ડિંગ અમે અમારી પાસે રાખતા નથી.', 'પરવાનગી ન આપવી હોય તો બટન દબાવીને કે લખીને પણ બધું કરી શકાય છે.'],
      ['It needs the microphone so you can speak to it.', 'We do not keep recordings of your voice.', 'If you prefer not to allow it, you can do everything with buttons or typing.'],
    ],
  },
  new_case: {
    q: ['नया केस कैसे बनाऊँ?', 'નવો કેસ કેવી રીતે બનાવું?', 'How do I create a new case?'],
    steps: [
      ['नीचे "बात करें" दबाइए।', 'बड़ा माइक दबाइए और बताइए कि बच्चे को क्या हुआ है।', 'कुछ सवाल पूछे जाएँगे। हाँ या नहीं बोलिए, या बड़े बटन दबाइए।', 'आख़िर में साफ़ बताया जाएगा कि क्या करना है। केस अपने आप सेव हो जाता है।'],
      ['નીચે "વાત કરો" દબાવો.', 'મોટું માઇક દબાવો અને જણાવો કે બાળકને શું થયું છે.', 'થોડા સવાલ પુછાશે. હા કે ના બોલો, અથવા મોટા બટન દબાવો.', 'છેલ્લે સ્પષ્ટ જણાવાશે કે શું કરવું. કેસ આપોઆપ સેવ થઈ જાય છે.'],
      ['Tap "Talk" at the bottom.', 'Tap the big microphone and say what has happened to the child.', 'You will be asked a few questions. Say yes or no, or tap the big buttons.', 'At the end you are told clearly what to do. The case is saved by itself.'],
    ],
    action: 'new_case',
  },
  find_case: {
    q: ['पुराना केस कहाँ मिलेगा?', 'જૂનો કેસ ક્યાં મળશે?', 'Where do I find an old case?'],
    steps: [
      ['नीचे "मेरे केस" दबाइए।', 'सबसे जरूरी केस ऊपर दिखते हैं।', 'किसी केस को दबाने पर उसकी पूरी जानकारी खुलती है।'],
      ['નીચે "મારા કેસ" દબાવો.', 'સૌથી જરૂરી કેસ ઉપર દેખાય છે.', 'કોઈ કેસ દબાવવાથી તેની આખી માહિતી ખુલે છે.'],
      ['Tap "My cases" at the bottom.', 'The most urgent cases are at the top.', 'Tap a case to see all its details.'],
    ],
    action: 'cases',
  },
  delete_case: {
    q: ['केस कैसे हटाऊँ?', 'કેસ કેવી રીતે કાઢી નાખું?', 'How do I delete a case?'],
    steps: [
      ['नीचे "मेरे केस" दबाइए।', 'जो केस हटाना है उसे दबाइए।', '"केस हटाइए" दबाइए।', 'पूछा जाएगा "यह केस हटाएँ?" "हाँ, हटाइए" दबाइए। सिर्फ़ वही केस हटेगा।'],
      ['નીચે "મારા કેસ" દબાવો.', 'જે કેસ કાઢવો છે તે દબાવો.', '"કેસ કાઢી નાખો" દબાવો.', 'પુછાશે "આ કેસ કાઢી નાખીએ?" "હા, કાઢી નાખો" દબાવો. ફક્ત તે જ કેસ નીકળશે.'],
      ['Tap "My cases" at the bottom.', 'Tap the case you want to delete.', 'Tap "Delete case".', 'You will be asked "Delete this case?" Tap "Yes, delete it". Only that case is deleted.'],
    ],
    action: 'cases',
  },
  voice_fails: {
    q: ['मेरी बात समझ में नहीं आ रही, क्या करूँ?', 'મારી વાત સમજાતી નથી, શું કરું?', 'It does not understand me, what do I do?'],
    steps: [
      ['शांत जगह जाइए और फ़ोन मुँह के पास रखिए।', 'धीरे और साफ़ बोलिए। छोटे वाक्य बोलिए।', 'मैं जो सुनती हूँ वह स्क्रीन पर लिखा दिखता है। ग़लत हो तो "नहीं" बोलिए।', 'फिर भी न हो तो बड़े बटन दबाइए या लिखकर बताइए।'],
      ['શાંત જગ્યાએ જાઓ અને ફોન મોઢા પાસે રાખો.', 'ધીમેથી અને સ્પષ્ટ બોલો. નાના વાક્યો બોલો.', 'હું જે સાંભળું છું તે સ્ક્રીન પર લખેલું દેખાય છે. ખોટું હોય તો "ના" બોલો.', 'છતાં ન થાય તો મોટા બટન દબાવો અથવા લખીને જણાવો.'],
      ['Go somewhere quiet and hold the phone close to your mouth.', 'Speak slowly and clearly, in short sentences.', 'What I hear is shown on the screen. If it is wrong, say "no".', 'If it still does not work, use the big buttons or type.'],
    ],
  },
  change_language: {
    q: ['भाषा कैसे बदलूँ?', 'ભાષા કેવી રીતે બદલું?', 'How do I change the language?'],
    steps: [
      ['ऊपर हिन्दी, ગુજરાતી या English में से अपनी भाषा दबाइए।', 'पूरा ऐप उसी भाषा में हो जाएगा और याद रहेगा।', 'आप बोलकर भी कह सकती हैं: "गुजराती"।'],
      ['ઉપર હિન્દી, ગુજરાતી કે English માંથી તમારી ભાષા દબાવો.', 'આખી એપ એ જ ભાષામાં થઈ જશે અને યાદ રહેશે.', 'તમે બોલીને પણ કહી શકો: "ગુજરાતી".'],
      ['Tap your language at the top: Hindi, Gujarati or English.', 'The whole app switches to it and remembers it.', 'You can also say it, for example "Gujarati".'],
    ],
  },
  what_is_this: {
    q: ['यह ऐप क्या करता है?', 'આ એપ શું કરે છે?', 'What does this app do?'],
    steps: [
      ['जब बच्चे को दस्त हों, यह बताता है कि घर पर क्या करना है और अस्पताल कब जाना है।', 'आप बोलकर बताइए, मैं कुछ सवाल पूछती हूँ।', 'मैं डॉक्टर नहीं हूँ। खतरा लगे तो 108 पर फ़ोन कीजिए।'],
      ['જ્યારે બાળકને ઝાડા થાય, આ જણાવે છે કે ઘરે શું કરવું અને હોસ્પિટલ ક્યારે જવું.', 'તમે બોલીને જણાવો, હું થોડા સવાલ પૂછું છું.', 'હું ડૉક્ટર નથી. જોખમ લાગે તો 108 પર ફોન કરો.'],
      ['When a child has loose motions, it tells you what to do at home and when to go to a health centre.', 'You tell me by speaking and I ask a few questions.', 'I am not a doctor. If you see danger, call 108.'],
    ],
  },
  privacy: {
    q: ['मेरी जानकारी सुरक्षित है?', 'મારી માહિતી સુરક્ષિત છે?', 'Is my information safe?'],
    steps: [
      ['हम आपकी आवाज़ की रिकॉर्डिंग, नाम या फ़ोन नंबर नहीं रखते।', 'केस में सिर्फ़ उम्र का दायरा, कितने दिन, भाषा और कारण रहते हैं।', 'Chrome आवाज़ पहचानने के लिए Google की सेवा इस्तेमाल करता है।'],
      ['અમે તમારા અવાજનું રેકોર્ડિંગ, નામ કે ફોન નંબર રાખતા નથી.', 'કેસમાં ફક્ત ઉંમરનો દાયરો, કેટલા દિવસ, ભાષા અને કારણ રહે છે.', 'Chrome અવાજ ઓળખવા માટે Google ની સેવા વાપરે છે.'],
      ['We do not keep recordings of your voice, names or phone numbers.', 'A case holds only an age range, how many days, the language and the reasons.', 'Chrome uses a Google service to recognise your voice.'],
    ],
  },
  emergency: {
    q: ['बच्चे की हालत बहुत खराब है, क्या करूँ?', 'બાળકની હાલત ખૂબ ખરાબ છે, શું કરું?', 'The child is very unwell, what do I do?'],
    steps: [
      ['अभी 108 पर फ़ोन कीजिए।', 'बच्चा पी न पा रहा हो, बहुत सुस्त हो या पॉटी में खून हो तो तुरंत स्वास्थ्य केंद्र जाइए।', 'जाते समय बच्चा पी सके तो ओआरएस के छोटे घूँट पिलाइए।'],
      ['હમણાં 108 પર ફોન કરો.', 'બાળક પી ન શકતું હોય, ખૂબ સુસ્ત હોય કે ઝાડામાં લોહી હોય તો તરત આરોગ્ય કેન્દ્રે જાઓ.', 'જતી વખતે બાળક પી શકે તો ઓઆરએસના નાના ઘૂંટડા પાવો.'],
      ['Call 108 now.', 'If the child cannot drink, is very sleepy, or has blood in the stool, go to the health centre at once.', 'On the way, if the child can drink, give small sips of ORS.'],
    ],
    action: 'call108',
  },
  sound_not_working: {
    q: ['आवाज़ क्यों नहीं सुनाई दे रही?', 'અવાજ કેમ સંભળાતો નથી?', 'Why can I not hear the voice?'],
    steps: [
      ['फ़ोन की आवाज़ बढ़ाइए और साइलेंट बंद कीजिए।', 'ऊपर स्पीकर का निशान देखिए। अगर कटा हुआ है तो दबाकर आवाज़ चालू कीजिए।', '"सुनिए" बटन दबाकर देखिए।', 'अगर आपकी भाषा की आवाज़ फ़ोन में नहीं है, तो हमारी अपनी आवाज़ चलती है।'],
      ['ફોનનો અવાજ વધારો અને સાઇલેન્ટ બંધ કરો.', 'ઉપર સ્પીકરનું નિશાન જુઓ. કપાયેલું હોય તો દબાવીને અવાજ ચાલુ કરો.', '"સાંભળો" બટન દબાવી જુઓ.', 'તમારી ભાષાનો અવાજ ફોનમાં ન હોય તો અમારો પોતાનો અવાજ ચાલે છે.'],
      ['Turn up the phone volume and switch off silent mode.', 'Look at the speaker icon at the top. If it is crossed out, tap it to turn sound on.', 'Try the "Read aloud" button.', 'If your language voice is not on the phone, our built-in voice is used.'],
    ],
  },
  keypad: {
    q: ['बटन वाले फ़ोन पर कैसे चलाऊँ?', 'બટનવાળા ફોન પર કેવી રીતે ચલાવું?', 'How do I use this on a keypad phone?'],
    steps: [
      ['अगर फ़ोन में इंटरनेट ब्राउज़र है तो ऐप खोलिए। ऊपर-नीचे वाले बटन से आगे बढ़िए और बीच वाला बटन दबाइए।', 'हाँ के लिए 1 और नहीं के लिए 2 दबाइए। भाषा के लिए 1, 2, 3 दबाइए। माइक के लिए 0।', 'मदद के लिए तारा (*) दबाइए।', 'अगर ऐप नहीं खुलता, तो खतरे में सीधे 108 पर फ़ोन कीजिए।'],
      ['ફોનમાં ઇન્ટરનેટ બ્રાઉઝર હોય તો એપ ખોલો. ઉપર-નીચેના બટનથી આગળ વધો અને વચ્ચેનું બટન દબાવો.', 'હા માટે 1 અને ના માટે 2 દબાવો. ભાષા માટે 1, 2, 3 દબાવો. માઇક માટે 0.', 'મદદ માટે તારો (*) દબાવો.', 'એપ ન ખુલે તો જોખમમાં સીધો 108 પર ફોન કરો.'],
      ['If the phone has an internet browser, open the app. Move with the up and down keys and press the middle key.', 'Press 1 for Yes and 2 for No. Press 1, 2, 3 to pick a language. Press 0 for the microphone.', 'Press the star key (*) for help.', 'If the app does not open, call 108 directly in an emergency.'],
    ],
    action: 'call108',
  },
};
const FAQ_ORDER = ['mic_not_working', 'new_case', 'find_case', 'delete_case', 'voice_fails', 'change_language', 'sound_not_working', 'mic_permission_why', 'what_is_this', 'privacy', 'emergency', 'keypad'];

const ACTION_LABEL = {
  mic_test: 'helpMicTest',
  new_case: 'newCase',
  cases: 'navCases',
  call108: 'call108',
};

// ---------- lookup ----------
function t(key, lang, vars) {
  const e = S[key];
  if (!e) return key;
  let s = e[IDX[lang] !== undefined ? IDX[lang] : 0];
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : '{' + k + '}'));
  return s;
}
/** Text as it should be SPOKEN: "6-12 months" is read "6 to 12 months", not "6 12 months". */
function spokenText(text, lang) {
  return String(text).replace(/(\d+)\s*-\s*(\d+)/g, '$1 ' + t('toWord', lang) + ' $2');
}
function faqQuestion(id, lang) { return FAQ[id].q[IDX[lang]]; }
function faqSteps(id, lang) { return FAQ[id].steps[IDX[lang]]; }

/** Keys that may be spoken aloud by the app (used to pre-render the built-in Gujarati voice pack). */
const SPOKEN_KEYS = [
  'noscript', 'errNoSR', 'errSafari', 'errFrame', 'errInsecure', 'errDenied', 'errDeniedMac', 'errNetwork', 'errNoMic', 'errMicStart', 'errLang', 'errEngine', 'errNoSpeech',
  'soundOnMsg', 'delSpoken', 'delDone', 'delKept', 'delSyncLater', 'delGone', 'delFailed', 'seenDone',
  'spCases0', 'spCasesN', 'spUrgent', 'spNoUrgent', 'lvlRed', 'lvlYellow', 'lvlGreen', 'lvlUnclear',
  'age_under2', 'age_2_6', 'age_6_12', 'age_1_2y', 'age_2_5y', 'age_over5', 'age_unknown', 'daysN', 'day1',
  'helpNoMatch', 'fixOk', 'fixMicSilent', 'fixNoVoiceGu', 'dgSpeakNow',
  'cmdNew', 'cmdCases', 'cmdUrgent', 'cmdAll', 'cmdHelp', 'cmdLang', 'cmdOpen', 'cmdNoCase', 'cmdDeleteWhich', 'cmdNotUnderstood', 'cmdDial',
  'privacyText', 'footNote', 'langTitle', 'emptyText', 'emptyTitle', 'heroTitle', 'toWord', 'soundOnMsg', 'retryPrompt',
];

// ---------- built-in voice pack helpers (shared by tools/make-gu-audio.mjs and public/voice.js) ----------
/** FNV-1a 32-bit hash of a text piece, as 8 hex chars. Identical everywhere it is used. */
function hashText(text) {
  let h = 0x811c9dc5;
  const s = String(text).trim();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
/** Split a sentence into pieces that can be played one after another: text runs and numbers. */
function splitForPack(text) {
  return String(text).split(/(\d+)/).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
}

module.exports = { hashText, splitForPack, spokenText, langLabel, LANG_LABELS, LANG_LIST, LANG_NAMES, IDX, S, FAQ, FAQ_ORDER, ACTION_LABEL, SPOKEN_KEYS, t, faqQuestion, faqSteps };
