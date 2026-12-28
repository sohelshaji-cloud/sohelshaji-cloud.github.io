/* অনুবাদ সাথী — মুখোমুখি কথা বলার অনুবাদ অ্যাপ */
{
const VERSION = '1.2.0';
const $ = id => document.getElementById(id);

// সামনের মানুষের ভাষা। sr = কথা শোনার ভাষা কোড, ocr = ছবির লেখা পড়ার ভাষা
const LANGS = [
  { code: 'ko', name: '한국어', bn: 'কোরিয়ান', sr: 'ko-KR', ocr: 'kor' },
  { code: 'ja', name: '日本語', bn: 'জাপানি', sr: 'ja-JP', ocr: 'jpn' },
  { code: 'zh-CN', name: '中文', bn: 'চীনা', sr: 'zh-CN', ocr: 'chi_sim' },
  { code: 'en', name: 'English', bn: 'ইংরেজি', sr: 'en-US', ocr: 'eng' },
  { code: 'ar', name: 'العربية', bn: 'আরবি', sr: 'ar-SA', ocr: 'ara' },
  { code: 'ms', name: 'Bahasa Melayu', bn: 'মালয়', sr: 'ms-MY', ocr: 'msa' },
  { code: 'id', name: 'Bahasa Indonesia', bn: 'ইন্দোনেশীয়', sr: 'id-ID', ocr: 'ind' },
  { code: 'th', name: 'ไทย', bn: 'থাই', sr: 'th-TH', ocr: 'tha' },
  { code: 'vi', name: 'Tiếng Việt', bn: 'ভিয়েতনামি', sr: 'vi-VN', ocr: 'vie' },
  { code: 'ne', name: 'नेपाली', bn: 'নেপালি', sr: 'ne-NP', ocr: 'nep' },
  { code: 'hi', name: 'हिन्दी', bn: 'হিন্দি', sr: 'hi-IN', ocr: 'hin' },
  { code: 'ur', name: 'اردو', bn: 'উর্দু', sr: 'ur-PK', ocr: 'urd' },
  { code: 'tr', name: 'Türkçe', bn: 'তুর্কি', sr: 'tr-TR', ocr: 'tur' },
  { code: 'ru', name: 'Русский', bn: 'রুশ', sr: 'ru-RU', ocr: 'rus' },
  { code: 'fr', name: 'Français', bn: 'ফরাসি', sr: 'fr-FR', ocr: 'fra' },
  { code: 'de', name: 'Deutsch', bn: 'জার্মান', sr: 'de-DE', ocr: 'deu' },
  { code: 'es', name: 'Español', bn: 'স্প্যানিশ', sr: 'es-ES', ocr: 'spa' },
  { code: 'it', name: 'Italiano', bn: 'ইতালীয়', sr: 'it-IT', ocr: 'ita' },
  { code: 'pt', name: 'Português', bn: 'পর্তুগিজ', sr: 'pt-PT', ocr: 'por' }
];
// সামনের মানুষের অংশের লেখা। অন্য ভাষা হলে ইংরেজি থেকে অনুবাদ করে রাখা হয়
const UI = {
  ko: { speak: '말하기', hint: '아래 버튼을 누르고 한국어로 말씀하세요', listen: '듣고 있어요… 말씀하세요' },
  en: { speak: 'Speak', hint: 'Press the button below and speak in English', listen: 'Listening… please speak' }
};

// ---------- সংরক্ষণ ----------
function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
const S = Object.assign({ lang: 'ko', flip: true, autoThem: true, autoMe: true, back: true, rate: 0.9, key: '', aiKind: 'lite' }, load('onubad.set', {}));
let hist = load('onubad.hist', []);
const uiCache = load('onubad.ui', {});
const phCache = load('onubad.ph', {});
const L = () => LANGS.find(l => l.code === S.lang) || LANGS[0];
const ui = () => UI[S.lang] || uiCache[S.lang] || UI.en;

// ---------- ছোট সাহায্যকারী ----------
let toastT;
function toast(msg, ms) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms || 3500);
}
function busy(on, txt) { const b = $('busy'); b.textContent = txt || 'অনুবাদ হচ্ছে…'; b.classList.toggle('show', !!on); }
function withTimeout(ms) { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }
function pron(text, code) {
  if (code === 'ko' && window.Hangul && Hangul.hasHangul(text)) return Hangul.toBengali(text);
  return '';
}

// ---------- অনুবাদ ----------
async function google(text, sl, tl) {
  const u = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&dt=rm&sl=' + encodeURIComponent(sl) +
    '&tl=' + encodeURIComponent(tl) + '&q=' + encodeURIComponent(text);
  const r = await fetch(u, { signal: withTimeout(12000) });
  if (!r.ok) throw new Error('google ' + r.status);
  const j = await r.json();
  let out = '', rom = '';
  for (const seg of (j[0] || [])) {
    if (seg[0]) out += seg[0];
    else if (seg[2] && seg[1] == null) rom += seg[2];
  }
  return { text: out.trim(), rom: rom.trim() };
}

const NAMES = { bn: 'Bengali' };
function langName(code) {
  if (NAMES[code]) return NAMES[code];
  const m = { ko: 'Korean', ja: 'Japanese', 'zh-CN': 'Simplified Chinese', en: 'English', ar: 'Arabic', ms: 'Malay', id: 'Indonesian', th: 'Thai', vi: 'Vietnamese', ne: 'Nepali', hi: 'Hindi', ur: 'Urdu', tr: 'Turkish', ru: 'Russian', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian', pt: 'Portuguese' };
  return m[code] || code;
}

let aiErr = '';
// হালকা মডেলে দিনে অনেক বেশি বিনামূল্যের অনুবাদ পাওয়া যায়। প্রথমটা না থাকলে পরেরটা।
const MODELS = { lite: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-flash-latest'],
  strong: ['gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] };
// Google-এর দৈনিক সীমা আমেরিকার প্যাসিফিক সময়ের মাঝরাতে নতুন হয় (কোরিয়ায় বিকাল ৫টা)
const aiDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
const AI = Object.assign({ day: '', count: 0, limitDay: '', pauseUntil: 0, model: {} }, load('onubad.ai', {}));
function aiState() { if (AI.day !== aiDay()) { AI.day = aiDay(); AI.count = 0; } return AI; }
function aiSave() { save('onubad.ai', AI); }
function aiBlocked() { aiState(); return AI.limitDay === AI.day || Date.now() < AI.pauseUntil; }
function bnNum(n) { return String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]); }

async function gemini(parts, json) {
  const kind = S.aiKind === 'strong' ? 'strong' : 'lite';
  const list = MODELS[kind].slice();
  const good = AI.model[kind]; if (good && list.includes(good)) { list.splice(list.indexOf(good), 1); list.unshift(good); }
  let last;
  for (const m of list) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
      method: 'POST', signal: withTimeout(20000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': S.key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: Object.assign({ temperature: 0.2 }, json ? { responseMimeType: 'application/json' } : {}) })
    });
    if (r.status === 404) { last = 404; continue; } // এই মডেল নেই, পরেরটা
    if (r.status === 429) {
      const body = await r.text().catch(() => '');
      aiState();
      if (/PerDay|per day|daily/i.test(body)) { AI.limitDay = AI.day; aiErr = 'আজকের বিনামূল্যের AI সীমা শেষ। বিকাল ৫টার দিকে আবার চালু হবে'; }
      else { AI.pauseUntil = Date.now() + 60000; aiErr = 'এক মিনিটে অনেক বেশি অনুবাদ হয়েছে, এক মিনিট পর AI আবার চলবে'; }
      aiSave(); aiCountShow(); throw new Error('gemini 429');
    }
    if (!r.ok) {
      aiErr = (r.status === 400 || r.status === 401 || r.status === 403) ? 'AI চাবিটা ঠিক নয়, সেটিংসে আবার বসান' : 'AI এখন উত্তর দিচ্ছে না';
      throw new Error('gemini ' + r.status);
    }
    const j = await r.json();
    const t = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    const out = t.map(p => p.text || '').join('').trim();
    if (!out) throw new Error('gemini empty');
    aiState(); AI.count++; AI.model[kind] = m; aiSave(); aiCountShow();
    return out;
  }
  aiErr = 'AI এখন উত্তর দিচ্ছে না'; throw new Error('gemini ' + last);
}
function aiCountShow() {
  const e = $('aiCount'); if (!e) return;
  aiState();
  e.textContent = !S.key ? '' : AI.limitDay === AI.day ? 'আজকের AI সীমা শেষ, এখন Google অনুবাদ চলছে' : 'আজ AI অনুবাদ হয়েছে ' + bnNum(AI.count) + ' বার';
}

// AI: ভুল বা এলোমেলো কথা থেকে আসল কথা বুঝে গুছিয়ে নেয়, তারপর অনুবাদ করে
async function aiTranslate(text, sl, tl) {
  const ctx = hist.slice(-6).map(h => (h.who === 'me' ? 'Bangladeshi person' : 'Other person') + ': ' + (h.who === 'me' ? h.src : h.dst) + ' / ' + (h.who === 'me' ? h.dst : h.src)).join('\n');
  const prompt = 'You are an expert live interpreter. A Bangladeshi family living abroad is talking face to face with a ' + langName(S.lang) +
    ' speaker using a phone. The ' + langName(sl) + ' input below came from speech recognition or quick typing. The speaker may have misspoken, used a wrong or half word, mixed in English or ' + langName(S.lang) + ' words, repeated themselves, left the sentence unfinished, or the recognizer may have misheard similar-sounding words.\n' +
    'Step 1: work out what the speaker most likely meant, using the conversation so far and common sense about the situation (hospital, shop, school, office, transport, home).\n' +
    'Step 2: write that intended message clearly and correctly in ' + langName(sl) + ' ("meant"). Fix mistakes and order, but do not add facts that were not said.\n' +
    'Step 3: translate "meant" into natural, everyday spoken ' + langName(tl) + ' that a native speaker would really say ("translation").' +
    (tl === 'ko' ? ' Use polite 해요체; use 합니다체 for hospitals, offices and officials.' : '') +
    ' Keep names, numbers, dates and amounts exactly.\n' +
    'If you truly cannot tell what was meant, still give your best guess, and put a very short question in Bengali for the Bangladeshi user in "unclear"; otherwise "unclear" is "".\n' +
    'Return only JSON: {"meant": string, "translation": string, "unclear": string}' +
    (ctx ? '\n\nConversation so far (oldest first):\n' + ctx : '') + '\n\nInput (' + langName(sl) + '):\n' + text;
  const j = JSON.parse(await gemini([{ text: prompt }], true));
  if (!j.translation) throw new Error('no translation');
  return { text: String(j.translation).trim(), meant: String(j.meant || '').trim(), unclear: String(j.unclear || '').trim(), rom: '', ai: true };
}

async function translate(text, sl, tl) {
  if (S.key && aiBlocked()) {
    const r = await google(text, sl, tl);
    r.note = AI.limitDay === AI.day ? 'আজকের AI সীমা শেষ, তাই Google অনুবাদ দেখাচ্ছি। বিকাল ৫টার দিকে AI আবার চলবে।' : 'AI এক মিনিটের বিরতিতে, তাই Google অনুবাদ দেখাচ্ছি।';
    return r;
  }
  if (S.key) {
    try { return await aiTranslate(text, sl, tl); }
    catch (e) {
      console.warn(e);
      const r = await google(text, sl, tl);
      r.note = (aiErr || 'AI অনুবাদ পাওয়া গেল না') + '। এবার Google অনুবাদ দেখাচ্ছি।'; aiErr = '';
      return r;
    }
  }
  return google(text, sl, tl);
}

// ---------- কথা বলে শোনানো ----------
let voices = [];
function loadVoices() { try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; } }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function voiceFor(code) {
  const base = code.split('-')[0].toLowerCase();
  const list = voices.filter(v => v.lang.toLowerCase().replace('_', '-').split('-')[0] === base);
  return list.find(v => /google/i.test(v.name)) || list[0];
}
let audio = null, audioQ = [];
function stopSpeak() {
  try { speechSynthesis.cancel(); } catch (e) {}
  audioQ = []; if (audio) { audio.pause(); audio = null; }
}
function chunks(t, n) {
  const out = []; let cur = '';
  for (const w of t.split(/(\s+)/)) { if ((cur + w).length > n && cur) { out.push(cur); cur = ''; } cur += w; }
  if (cur.trim()) out.push(cur); return out;
}
function playNext() {
  if (!audioQ.length) { audio = null; return; }
  audio = new Audio(audioQ.shift()); audio.playbackRate = S.rate < 1 ? 0.9 : 1;
  audio.onended = playNext; audio.onerror = () => { audio = null; toast('এই ভাষার কণ্ঠ ফোনে নেই। ফোনের সেটিংসে Google কথা বলার ভাষা যোগ করুন।', 5000); };
  audio.play().catch(() => {});
}
function speak(text, code) {
  try { speakNow(text, code); } catch (e) { console.warn(e); }
}
function speakNow(text, code) {
  if (!text) return;
  stopSpeak();
  const v = 'speechSynthesis' in window ? voiceFor(code) : null;
  if (v) {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = S.rate;
    speechSynthesis.speak(u); return;
  }
  // ফোনে এই ভাষার কণ্ঠ না থাকলে Google-এর কণ্ঠ
  audioQ = chunks(text, 180).map(p => 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + encodeURIComponent(code) + '&q=' + encodeURIComponent(p));
  playNext();
}

// ---------- পর্দায় দেখানো ----------
function setThem(text, hint) {
  const t = $('themText'); t.textContent = text || '';
  t.classList.toggle('ko', true);
  $('themHint').textContent = hint == null ? '' : hint;
}
function setMe(text, other, otherLabel, p, back, raw) {
  $('meText').textContent = text || '';
  const rw = $('meRaw');
  if (raw) { rw.textContent = raw; rw.hidden = false; } else rw.hidden = true;
  const box = $('mePron');
  box.textContent = '';
  if (other) {
    const sm = document.createElement('small'); sm.textContent = otherLabel; box.appendChild(sm);
    const k = document.createElement('div'); k.textContent = other; k.style.fontFamily = '"Noto Sans KR",sans-serif'; box.appendChild(k);
    if (p) { const pp = document.createElement('div'); pp.textContent = 'উচ্চারণ: ' + p; pp.style.fontWeight = '700'; box.appendChild(pp); }
    box.hidden = false;
  } else box.hidden = true;
  const b = $('meBack');
  if (back) { b.textContent = back; b.hidden = false; } else b.hidden = true;
}
let last = null; // শেষ কথা: আবার শোনানোর জন্য
function addHist(h) { hist.push(h); if (hist.length > 200) hist = hist.slice(-200); save('onubad.hist', hist); }
function same(a, b) { const n = x => (x || '').replace(/[\s.,!?।'"-]/g, ''); return n(a) === n(b); }
function aiTip() { $('aiTip').hidden = !!S.key; }

async function fromMe(text) {
  setMe(text); busy(true, S.key ? 'বুঝে অনুবাদ করছি…' : 'অনুবাদ হচ্ছে…');
  try {
    const r = await translate(text, 'bn', S.lang);
    const meant = r.meant || text;
    const raw = r.meant && !same(r.meant, text) ? 'আপনি বলেছিলেন: ' + text : '';
    const p = pron(r.text, S.lang) || r.rom;
    const lbl = L().bn + ' ভাষায় বলা হলো';
    setThem(r.text, '');
    setMe(meant, r.text, lbl, p, r.unclear ? 'নিশ্চিত না: ' + r.unclear : (r.note || ''), raw);
    last = { me: meant, them: r.text, p };
    addHist({ who: 'me', src: meant, dst: r.text, p, lang: S.lang, t: Date.now() });
    if (S.autoThem && !r.unclear) speak(r.text, S.lang);
    if (S.back && !r.unclear && !r.note) {
      google(r.text, S.lang, 'bn').then(b => { if (last && last.them === r.text) setMe(meant, r.text, lbl, p, 'ফেরত অনুবাদ: ' + b.text, raw); }).catch(() => {});
    }
  } catch (e) { console.warn(e); toast('অনুবাদ হলো না। ইন্টারনেট চালু আছে কিনা দেখুন।'); }
  busy(false);
}

async function fromThem(text) {
  setThem(text, ''); busy(true, S.key ? 'বুঝে অনুবাদ করছি…' : 'অনুবাদ হচ্ছে…');
  try {
    const r = await translate(text, S.lang, 'bn');
    const said = r.meant || text;
    if (r.meant) setThem(said, '');
    const p = pron(said, S.lang);
    setMe(r.text, said, 'ওনি ' + L().bn + ' ভাষায় বললেন', p, r.unclear ? 'নিশ্চিত না: ' + r.unclear : (r.note || ''));
    last = { me: r.text, them: said, p };
    addHist({ who: 'them', src: said, dst: r.text, p, lang: S.lang, t: Date.now() });
    if (S.autoMe) speak(r.text, 'bn');
  } catch (e) { console.warn(e); toast('অনুবাদ হলো না। ইন্টারনেট চালু আছে কিনা দেখুন।'); }
  busy(false);
}

// ---------- কথা শোনা ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recWho = null, wake = null;
function micOn(who, on) {
  if (who === 'me') { $('meMic').classList.toggle('on', on); $('meMicTxt').textContent = on ? 'শুনছি… বলুন' : 'বাংলায় বলুন'; }
  else { $('themMic').classList.toggle('on', on); $('themMicTxt').textContent = on ? ui().listen : ui().speak; }
}
async function keepAwake() { try { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
function listen(who) {
  if (!SR) { toast('এই ব্রাউজারে কথা শোনা যায় না। Chrome দিয়ে খুলুন, অথবা "লিখুন" বোতাম ব্যবহার করুন।', 6000); return; }
  if (rec) { const same = recWho === who; rec.stop(); if (same) return; }
  stopSpeak(); keepAwake();
  const r = new SR();
  r.lang = who === 'me' ? 'bn-BD' : L().sr;
  r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let fin = '', mid = '', failed = false;
  r.onresult = e => {
    fin = ''; mid = '';
    for (let i = 0; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) fin += t; else mid += t;
    }
    const now = (fin + mid).trim();
    if (who === 'me') { $('meText').textContent = now; } else { setThem(now, ''); }
  };
  r.onerror = e => {
    failed = true;
    const m = {
      'not-allowed': 'মাইক্রোফোনের অনুমতি দিন: ঠিকানার পাশের তালা চিহ্ন > অনুমতি > মাইক্রোফোন।',
      'service-not-allowed': 'মাইক্রোফোনের অনুমতি দিন: ঠিকানার পাশের তালা চিহ্ন > অনুমতি > মাইক্রোফোন।',
      'no-speech': 'কিছু শোনা যায়নি। বোতাম চেপে আবার বলুন।',
      'audio-capture': 'মাইক্রোফোন পাওয়া যাচ্ছে না।',
      'network': 'কথা শুনতে ইন্টারনেট লাগে। ইন্টারনেট চালু করুন।',
      'language-not-supported': 'এই ফোনে এই ভাষার কথা শোনা যাচ্ছে না।'
    }[e.error];
    if (m) toast(m, 5000);
  };
  r.onend = () => {
    micOn(who, false); if (rec === r) { rec = null; recWho = null; }
    const t = (fin || mid).trim();
    if (t) (who === 'me' ? fromMe : fromThem)(t);
    else if (who === 'them') setThem(last ? last.them : '', last ? '' : ui().hint);
    else if (!failed && !last) $('meText').textContent = 'মাঝের বোতাম চেপে বাংলায় বলুন';
  };
  rec = r; recWho = who; micOn(who, true);
  if (who === 'them') setThem('', ui().listen); else $('meText').textContent = 'শুনছি… বাংলায় বলুন';
  try { r.start(); } catch (e) { micOn(who, false); rec = null; toast('আবার চাপুন'); }
}

// ---------- নিচ থেকে ওঠা পাতা ----------
function open(id) { $(id).classList.add('show'); }
function close(id) { $(id).classList.remove('show'); }
document.querySelectorAll('.sheet').forEach(s => {
  s.addEventListener('click', e => { if (e.target === s || e.target.hasAttribute('data-close')) close(s.id); });
});

// ---------- তৈরি বাক্য ----------
let phTab = 'gen';
function drawTabs() {
  const box = $('phTabs'); box.textContent = '';
  for (const g of PHRASES) {
    const b = document.createElement('button'); b.textContent = g.bn; b.className = g.id === phTab ? 'on' : '';
    b.onclick = () => { phTab = g.id; drawTabs(); drawPhrases(); };
    box.appendChild(b);
  }
}
async function phraseTargets(g) {
  if (S.lang === 'ko') return g.items.map(i => i[1]);
  const key = S.lang + ':' + g.id;
  if (phCache[key] && phCache[key].length === g.items.length) return phCache[key];
  const r = await google(g.items.map(i => i[0]).join('\n'), 'bn', S.lang);
  const lines = r.text.split('\n').map(s => s.trim()).filter(Boolean);
  if (lines.length !== g.items.length) throw new Error('lines');
  phCache[key] = lines; save('onubad.ph', phCache); return lines;
}
async function drawPhrases() {
  const g = PHRASES.find(x => x.id === phTab), box = $('phList');
  box.textContent = 'লোড হচ্ছে…';
  let tg;
  try { tg = await phraseTargets(g); } catch (e) { box.textContent = 'এই ভাষার বাক্য আনতে ইন্টারনেট লাগবে।'; return; }
  box.textContent = '';
  g.items.forEach((it, i) => {
    const b = document.createElement('button'); b.className = 'ph';
    const p = pron(tg[i], S.lang);
    for (const [cls, txt] of [['b', it[0]], ['k', tg[i]], ['p', p ? 'উচ্চারণ: ' + p : '']]) {
      if (!txt) continue; const d = document.createElement('div'); d.className = cls; d.textContent = txt; b.appendChild(d);
    }
    b.onclick = () => {
      close('sPh');
      setThem(tg[i], ''); setMe(it[0], tg[i], L().bn + ' ভাষায় বলা হলো', p);
      last = { me: it[0], them: tg[i], p };
      addHist({ who: 'me', src: it[0], dst: tg[i], p, lang: S.lang, t: Date.now() });
      speak(tg[i], S.lang);
    };
    box.appendChild(b);
  });
}

// ---------- আগের কথা ----------
function drawHist() {
  const box = $('histList'); box.textContent = '';
  if (!hist.length) { box.textContent = 'এখনো কোনো কথা নেই।'; return; }
  for (const h of hist.slice().reverse()) {
    const d = document.createElement('button'); d.className = 'hist'; d.style.width = '100%'; d.style.textAlign = 'left';
    const tm = new Date(h.t);
    const w = document.createElement('div'); w.className = 'w';
    w.textContent = (h.who === 'me' ? 'আপনি বললেন' : 'ওনি বললেন') + ' · ' + tm.toLocaleString('bn-BD', { dateStyle: 'short', timeStyle: 'short' });
    const bnTxt = h.who === 'me' ? h.src : h.dst, otTxt = h.who === 'me' ? h.dst : h.src;
    const a = document.createElement('div'); a.className = 'a'; a.textContent = bnTxt;
    const t = document.createElement('div'); t.className = 't'; t.textContent = otTxt;
    d.append(w, a, t);
    d.onclick = () => {
      close('sHist'); setThem(otTxt, '');
      setMe(bnTxt, otTxt, h.who === 'me' ? 'অনুবাদ' : 'ওনি বললেন', h.p);
      last = { me: bnTxt, them: otTxt, p: h.p };
      speak(otTxt, h.lang || S.lang);
    };
    box.appendChild(d);
  }
}

// ---------- ছবির লেখা ----------
let tessP = null;
function loadTess() {
  if (window.Tesseract) return Promise.resolve();
  if (!tessP) tessP = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload = ok; s.onerror = () => { tessP = null; no(new Error('tess')); }; document.head.appendChild(s);
  });
  return tessP;
}
function shrink(file, max) {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', 0.88);
    };
    img.onerror = no; img.src = URL.createObjectURL(file);
  });
}
function b64(blob) { return new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(blob); }); }
function camShow(orig, bn, note) {
  const box = $('camOut'); box.textContent = '';
  const h1 = document.createElement('label'); h1.className = 'f'; h1.textContent = 'বাংলায় অর্থ';
  const p1 = document.createElement('div'); p1.className = 'ocr'; p1.textContent = bn || '(লেখা পাওয়া যায়নি)';
  box.append(h1, p1);
  if (note) { const n = document.createElement('p'); n.className = 'note'; n.textContent = note; box.appendChild(n); }
  if (orig) {
    const h2 = document.createElement('label'); h2.className = 'f'; h2.textContent = 'ছবিতে যা লেখা আছে';
    const p2 = document.createElement('div'); p2.className = 'ocr k'; p2.textContent = orig;
    const btn = document.createElement('button'); btn.className = 'btn alt'; btn.textContent = 'বাংলা অর্থ শুনুন'; btn.style.marginTop = '12px';
    btn.onclick = () => speak(bn, 'bn');
    box.append(h2, p2, btn);
  }
}
async function handleImage(file) {
  if (!file) return;
  const prev = $('camPrev'); prev.textContent = '';
  const im = document.createElement('img'); im.alt = 'তোলা ছবি'; im.src = URL.createObjectURL(file); prev.appendChild(im);
  const box = $('camOut'); box.textContent = 'লেখা পড়া হচ্ছে… একটু অপেক্ষা করুন';
  let blob;
  try { blob = await shrink(file, 1800); } catch (e) { blob = file; }
  if (S.key && !aiBlocked()) {
    try {
      const txt = await gemini([
        { text: 'Read all the text in this photo (it is probably ' + langName(S.lang) + '). Return JSON {"original": all text as written, "bengali": a natural Bengali translation of all of it, "note": one or two short Bengali sentences explaining what this is and anything important to do. If it is a food label, say in note whether it lists pork, gelatin, alcohol or other non-halal ingredients}.' },
        { inline_data: { mime_type: 'image/jpeg', data: await b64(blob) } }
      ], true);
      const j = JSON.parse(txt);
      camShow(j.original, j.bengali, j.note); return;
    } catch (e) { console.warn(e); }
  }
  try {
    await loadTess();
    const w = await Tesseract.createWorker(L().ocr === 'eng' ? 'eng' : L().ocr + '+eng', 1, {
      logger: m => { if (m.status === 'recognizing text') box.textContent = 'লেখা পড়া হচ্ছে… ' + Math.round(m.progress * 100) + '%'; else if (/load/.test(m.status)) box.textContent = 'প্রথমবার ভাষার ফাইল নামছে…'; }
    });
    const { data } = await w.recognize(blob);
    await w.terminate();
    const orig = (data.text || '').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
    if (!orig) { camShow('', '', 'ছবিতে লেখা পড়া গেল না। কাছ থেকে, সোজা করে, ভালো আলোতে আবার তুলুন।'); return; }
    box.textContent = 'অনুবাদ হচ্ছে…';
    const r = await google(orig, S.lang, 'bn');
    camShow(orig, r.text, 'ছবির লেখা ফোনে পড়া হয়েছে, তাই দু-একটা শব্দ ভুল হতে পারে।');
  } catch (e) { console.warn(e); box.textContent = 'ছবির লেখা পড়া গেল না। ইন্টারনেট চালু রেখে আবার চেষ্টা করুন।'; }
}

// ---------- সেটিংস ----------
function fillSettings() {
  const sel = $('setLang'); sel.textContent = '';
  for (const l of LANGS) { const o = document.createElement('option'); o.value = l.code; o.textContent = l.bn + ' (' + l.name + ')'; sel.appendChild(o); }
  sel.value = S.lang; $('setFlip').checked = S.flip; $('setAutoThem').checked = S.autoThem; $('setAutoMe').checked = S.autoMe;
  $('setBack').checked = S.back; $('setRate').value = String(S.rate); $('setKey').value = S.key || '';
  $('setKind').value = S.aiKind === 'strong' ? 'strong' : 'lite'; aiCountShow();
  $('verTxt').textContent = 'সংস্করণ ' + VERSION;
}
async function themUI() {
  if (!UI[S.lang] && !uiCache[S.lang]) {
    try {
      const r = await google([UI.en.speak, UI.en.hint.replace('in English', 'in my language'), UI.en.listen].join('\n'), 'en', S.lang);
      const x = r.text.split('\n').map(s => s.trim());
      if (x.length >= 3) { uiCache[S.lang] = { speak: x[0], hint: x[1], listen: x[2] }; save('onubad.ui', uiCache); }
    } catch (e) {}
  }
  $('themLang').textContent = L().name;
  $('themMicTxt').textContent = ui().speak;
  if (!last) setThem('', ui().hint);
}
function applySettings() {
  $('them').classList.toggle('flip', !!S.flip);
  themUI();
}

// ---------- বোতাম ----------
$('meMic').onclick = () => listen('me');
$('themMic').onclick = () => listen('them');
$('themSpeak').onclick = () => { if (last) speak(last.them, S.lang); };
$('meSpeak').onclick = () => { if (last) speak(last.me, 'bn'); };
function showBig() { if (!last) return; $('showBigTxt').textContent = last.them; $('showBig').classList.add('show'); }
$('themBig').onclick = showBig;
$('themText').onclick = showBig;
$('showBig').onclick = () => $('showBig').classList.remove('show');
$('bPh').onclick = () => { drawTabs(); drawPhrases(); open('sPh'); };
$('bType').onclick = () => { open('sType'); setTimeout(() => $('typeBox').focus(), 50); };
$('typeMe').onclick = () => { const t = $('typeBox').value.trim(); if (!t) return; close('sType'); fromMe(t); $('typeBox').value = ''; };
$('typeThem').onclick = () => { const t = $('typeBox').value.trim(); if (!t) return; close('sType'); fromThem(t); $('typeBox').value = ''; };
$('bHist').onclick = () => { drawHist(); open('sHist'); };
$('histClear').onclick = () => { hist = []; save('onubad.hist', hist); drawHist(); toast('সব আগের কথা মুছে গেছে'); };
$('bCam').onclick = () => open('sCam');
$('camShot').onclick = () => $('camFile').click();
$('camPick').onclick = () => $('camFile2').click();
$('camFile').onchange = e => { handleImage(e.target.files[0]); e.target.value = ''; };
$('camFile2').onchange = e => { handleImage(e.target.files[0]); e.target.value = ''; };
$('bSet').onclick = () => { fillSettings(); open('sSet'); };
$('aiTip').onclick = () => { fillSettings(); open('sSet'); setTimeout(() => $('setKey').scrollIntoView({ block: 'center' }), 100); };
$('setTest').onclick = async () => {
  const k = $('setKey').value.trim(), out = $('setTestOut');
  if (!k) { out.textContent = 'আগে চাবিটা বসান।'; return; }
  const old = S.key, oldKind = S.aiKind; S.key = k; S.aiKind = $('setKind').value; out.textContent = 'পরীক্ষা করছি…';
  AI.limitDay = ''; AI.pauseUntil = 0;
  try {
    const r = await aiTranslate('আমি কালকে হাসপাতাল যাবো না মানে যেতে পারবো না, আমার মেয়ের স্কুলের মিটিং আছে', 'bn', 'ko');
    out.textContent = 'চাবি ঠিক আছে। পরীক্ষা: ' + r.text + '  —  সংরক্ষণ চাপুন।';
  } catch (e) { out.textContent = aiErr || 'চাবি কাজ করছে না। ঠিকমতো কপি হয়েছে কিনা দেখুন।'; aiErr = ''; }
  S.key = old; S.aiKind = oldKind; aiCountShow();
};
$('setSave').onclick = () => {
  const old = S.lang;
  S.lang = $('setLang').value; S.flip = $('setFlip').checked; S.autoThem = $('setAutoThem').checked;
  S.autoMe = $('setAutoMe').checked; S.back = $('setBack').checked; S.rate = parseFloat($('setRate').value) || 0.9;
  if ($('setKey').value.trim() !== S.key) { AI.limitDay = ''; AI.pauseUntil = 0; AI.model = {}; aiSave(); }
  S.key = $('setKey').value.trim(); S.aiKind = $('setKind').value;
  save('onubad.set', S);
  if (old !== S.lang) { last = null; setMe('মাঝের বোতাম চেপে বাংলায় বলুন'); }
  applySettings(); aiTip(); close('sSet'); toast(S.key ? 'সংরক্ষণ হয়েছে। এখন AI বুঝে অনুবাদ করবে।' : 'সংরক্ষণ হয়েছে');
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wake === null && rec) keepAwake(); });

// ---------- শুরু ----------
applySettings(); aiTip(); aiCountShow();
if (!SR) toast('কথা বলে অনুবাদের জন্য ফোনের Chrome দিয়ে খুলুন।', 6000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
