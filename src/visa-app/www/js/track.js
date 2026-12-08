/* 🗺️ ট্র্যাকিং — shows the person where the application has reached, like a parcel tracker.
   It reads the app's own status diary (RunLog.java, via P.HiKorea.runLog) and adds the lines this
   side knows about (papers read, form filled …). Nothing leaves the phone.

   Two things it answers:
     ১. এখন কোন ধাপে আছি, আর কতটা বাকি?
     ২. কোথায় সমস্যা হলো, কেন, আর কী করলে ঠিক হবে — সাথে সমাধানের আসল বোতাম।
*/
(function () {
  var KEY = 'visa_run_v1';

  /* the route a service takes, start to finish */
  var PHASES = {
    bpass: [
      { k: 'prep', t: 'তৈরি', bn: 'কাগজ ও তথ্য গোছানো' },
      { k: 'open', t: 'পোর্টাল খোলা', bn: 'epassport.gov.bd-তে ঢোকা' },
      { k: 'signin', t: 'অ্যাকাউন্ট ও সাইন ইন', bn: 'পোর্টালে লগইন করা' },
      { k: 'form', t: 'ফরম পূরণ', bn: 'নাম, ঠিকানা, মেয়াদ বসানো' },
      { k: 'verify', t: 'পরিচয় যাচাই', bn: 'OTP / নিরাপত্তা কোড — আপনি নিজে' },
      { k: 'fee', t: 'ফি', bn: 'পেমেন্ট — আপনি নিজে' },
      { k: 'submit', t: 'শেষ জমা', bn: 'আপনার "হ্যাঁ"-র পরেই' },
      { k: 'done', t: 'শেষ', bn: 'স্লিপ / সার্টিফিকেট' }
    ],
    doc: [
      { k: 'open', t: 'সাইট খোলা', bn: 'সরকারি সাইটে ঢোকা' },
      { k: 'signin', t: 'লগইন', bn: 'আইডি দিয়ে ঢোকা' },
      { k: 'form', t: 'তথ্য বসানো', bn: 'নাম, নম্বর, ঠিকানা' },
      { k: 'verify', t: 'পরিচয় যাচাই', bn: 'কোড / নিরাপত্তা কোড — আপনি নিজে' },
      { k: 'fetch', t: 'কাগজ আনা', bn: 'সার্টিফিকেট নামানো' },
      { k: 'done', t: 'শেষ', bn: 'কাগজ ভান্ডারে রাখা' }
    ],
    signup: [
      { k: 'prep', t: 'তৈরি', bn: 'নাম, জন্মতারিখ, ফোন' },
      { k: 'open', t: 'সাইন আপ পাতা', bn: '회원가입 খোলা' },
      { k: 'terms', t: 'শর্তে সম্মতি', bn: '동의 টিক দেওয়া' },
      { k: 'id', t: 'আইডি বাছাই', bn: '중복확인 সহ' },
      { k: 'verify', t: 'ফোন যাচাই', bn: 'SMS কোড — আপনি নিজে' },
      { k: 'done', t: 'শেষ', bn: 'আইডি তৈরি' }
    ]
  };
  function phasesFor(svc) { return PHASES[svc] || PHASES.doc; }

  /* which phase does one status line belong to? */
  var HINTS = [
    [/শেষ|✓|সেভ|সম্পন্ন|done|완료/i, 'done'],
    [/জমা|submit|신청 ?완료|접수/i, 'submit'],
    [/ফি|পেমেন্ট|결제|payment|수수료/i, 'fee'],
    [/যাচাই|SMS|OTP|인증|보안문자|ছবির অক্ষর|কোড/i, 'verify'],
    [/শর্ত|동의|terms/i, 'terms'],
    [/중복확인|আইডি|아이디|id ?check/i, 'id'],
    [/আনা|নামানো|발급|출력|PDF|ডাউনলোড|fetch/i, 'fetch'],
    [/ফরম|তথ্য|نام|নাম|জন্মতারিখ|ঠিকানা|বসাচ্ছি|ভরছি|fill/i, 'form'],
    [/লগইন|সাইন ?ইন|로그인|비밀번호|পাসওয়ার্ড/i, 'signin'],
    [/খুলছি|ঢুকছি|open|접속|পাতা/i, 'open'],
    [/কাগজ|ফাইল|ভান্ডার|첨부|attach/i, 'prep']
  ];
  function phaseOf(msg) {
    for (var i = 0; i < HINTS.length; i++) if (HINTS[i][0].test(msg)) return HINTS[i][1];
    return null;
  }

  /* known problems -> what it means, what to do, and the real button that fixes it */
  var FIXES = [
    { re: /যোগ হয়নি[^\n]*\(কাগজের ব্যাগে নেই\)[:\s]*(.*)/i,
      bn: 'কাগজভান্ডারে একটা কাগজ নেই', fix: 'যে কাগজটা বাদ পড়েছে সেটা "আমার কাগজপত্র"-এ দিয়ে আবার চালান।', act: { t: '📁 কাগজপত্র খুলুন', go: 'bag' } },
    { re: /SMS|যাচাই নম্বর|인증번호/i,
      bn: 'আপনার ফোনে আসা যাচাই নম্বর লাগবে', fix: 'SMS-এ আসা নম্বরটা নিজে টাইপ করুন। অ্যাপ এটা আপনার হয়ে করতে পারে না।', act: { t: '🔑 হাইকোরিয়া আইডি পাতা', go: 'acct' } },
    { re: /ছবির অক্ষর|보안문자|캡차|captcha/i,
      bn: 'নিরাপত্তার ছবির অক্ষর লাগবে', fix: 'ছবিতে যা দেখছেন হুবহু টাইপ করুন — ছোট/বড় হাতের অক্ষর খেয়াল রাখুন।', act: null },
    { re: /পাসওয়ার্ড|비밀번호/i,
      bn: 'পাসওয়ার্ড দরকার', fix: '"লগইন ও নাম্বার"-এ পাসওয়ার্ড রাখা আছে কি না দেখুন। না থাকলে যোগ করে আবার চালান।', act: { t: '🔑 লগইন ও নাম্বার', go: 'bag', tab: 'cred' } },
    { re: /ফি|결제|payment|수수료/i,
      bn: 'টাকা লাগবে', fix: 'ফি সবসময় আপনি নিজে দিবেন — অ্যাপ কখনো টাকা দেয় না।', act: null },
    { re: /বিজ্ঞাপন|팝업|광고|notice/i,
      bn: 'সাইটে বিজ্ঞাপন/নোটিশ এসেছিল', fix: 'অ্যাপ নিজেই সেগুলো বন্ধ করে দিয়েছে — কিছু করতে হবে না।', act: null },
    { re: /ক্যাপচা|차단|blocked|Access Denied/i,
      bn: 'সাইট অ্যাপকে আটকে দিয়েছে', fix: 'সাইটের নিরাপত্তা ব্যবস্থা অ্যাপকে ঢুকতে দিচ্ছে না। নিজে ব্রাউজারে গিয়ে করে নিন।', act: { t: '🌐 নিজে সাইটে যান', url: 'site' } },
    { re: /পারলাম না|পারল না|ব্যর্থ|আটকে|সময় শেষ|timeout/i,
      bn: 'অ্যাপ একটা ধাপে আটকে গেছে', fix: 'আবার চেষ্টা করুন। দুবারেও না হলে নিজে সাইটে গিয়ে করতে হবে।', act: { t: '🌐 নিজে সাইটে যান', url: 'site' } }
  ];
  function fixFor(msg) {
    for (var i = 0; i < FIXES.length; i++) if (FIXES[i].re.test(msg)) {
      var f = FIXES[i];
      return { bn: f.bn, fix: f.fix, act: f.act, at: msg };
    }
    return null;
  }

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(r) { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) { } }

  function blank(svc, label, siteUrl) {
    return { svc: svc || 'doc', label: label || '', site: siteUrl || '', startedAt: Date.now(), endedAt: 0,
      cur: '', events: [], problem: null, pulled: 0, phaseAt: {} };
  }

  function begin(svc, label, siteUrl) {
    var r = blank(svc, label, siteUrl);
    save(r);
    note('কাজ শুরু করা হলো' + (label ? ' — ' + label : ''), 'start');
    return load();
  }

  /* a line this side knows about */
  function note(msg, kind) {
    var r = load() || blank();
    var k = kind || 'info';
    var last = r.events[r.events.length - 1];
    if (last && last.m === msg) return r;
    r.events.push({ t: Date.now(), m: String(msg).slice(0, 200), k: k });
    if (r.events.length > 160) r.events = r.events.slice(-160);
    var p = phaseOf(msg);
    if (p && !r.phaseAt[p]) r.phaseAt[p] = Date.now();
    if (p) r.cur = p;
    if (k === 'warn') { var f = fixFor(msg); if (f) { f.phase = phaseOf(msg) || r.cur; r.problem = f; } }
    if (k === 'ok' && /শেষ|✓ সম্পন্ন/.test(msg)) r.endedAt = Date.now();
    save(r);
    return r;
  }

  /* pull the app's own diary and fold it in */
  async function pull() {
    var r = load() || blank();
    try {
      var P = (window.Capacitor && window.Capacitor.Plugins) || {};
      if (!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && P.HiKorea && P.HiKorea.runLog)) return r;
      var res = await P.HiKorea.runLog();
      var j = JSON.parse((res && res.log) || '{}');
      var lines = j.lines || [];
      if (j.runId && !r.runId) { r.runId = j.runId; r.site = j.site || ''; }
      if (j.startedAt && !r.startedAt) r.startedAt = j.startedAt;
      for (var i = 0; i < lines.length; i++) {
        var l = lines[i];
        var last = r.events[r.events.length - 1];
        if (last && last.m === l.m && last.t >= l.t - 2000) continue;
        r.events.push({ t: l.t, m: l.m, k: l.k || 'info' });
        var p = phaseOf(l.m);
        if (p && !r.phaseAt[p]) r.phaseAt[p] = l.t;
        if (p) r.cur = p;
        if (l.k === 'warn') { var f = fixFor(l.m); if (f) { f.phase = phaseOf(l.m) || r.cur; r.problem = f; } }
        if (l.k === 'ok' && /হয়েছে|সেভ|শেষ/.test(l.m)) r.endedAt = l.t;
      }
      r.events.sort(function (a, b) { return a.t - b.t; });
      if (r.events.length > 160) r.events = r.events.slice(-160);
      /* the app itself got stuck: its own cause + way out wins over anything guessed here */
      if (j.problem && j.problem.bn) {
        r.problem = {
          bn: String(j.problem.bn),
          fix: String(j.problem.fix || ''),
          at: '', native: true,
          phase: phaseOf(j.problem.bn) || r.cur,
          act: { t: '🌐 নিজে সাইটে যান', url: 'site' }
        };
      } else if (r.problem && r.problem.native) {
        r.problem = null;   /* the app moved on */
      }
      if (j.more) r.more = String(j.more);
      r.pulled = Date.now();
      save(r);
    } catch (e) { }
    return load();
  }

  async function clear() {
    try {
      var P = (window.Capacitor && window.Capacitor.Plugins) || {};
      if (P.HiKorea && P.HiKorea.runClear) await P.HiKorea.runClear();
    } catch (e) { }
    try { localStorage.removeItem(KEY); } catch (e) { }
    return blank();
  }

  function state() {
    var r = load();
    if (!r) return null;
    var ph = phasesFor(r.svc);
    var curIdx = -1;
    for (var i = 0; i < ph.length; i++) if (r.phaseAt[ph[i].k]) curIdx = i;
    if (r.cur) for (var j = 0; j < ph.length; j++) if (ph[j].k === r.cur && j > curIdx) curIdx = j;
    var badK = (r.problem && !r.endedAt) ? r.problem.phase : null;
    var badIdx = -1;
    for (var bi = 0; bi < ph.length; bi++) if (ph[bi].k === badK) badIdx = bi;
    var steps = ph.map(function (p, i) {
      var stt;
      if (badIdx >= 0) {
        /* the run stopped at badIdx: everything before it did happen, nothing after it did */
        stt = i < badIdx ? 'ok' : i === badIdx ? 'bad' : 'todo';
      } else if (i < curIdx || (r.endedAt && i <= curIdx)) stt = 'ok';
      else if (i === curIdx) stt = r.endedAt ? 'ok' : 'run';
      else stt = 'todo';
      return { k: p.k, t: p.t, bn: p.bn, at: r.phaseAt[p.k] || 0, st: stt };
    });
    var done = steps.filter(function (s) { return s.st === 'ok'; }).length;
    var pct = Math.round(done / steps.length * 100);
    return { run: r, phases: steps, curIdx: curIdx, done: done, total: steps.length, pct: pct,
      endedAt: r.endedAt || 0,
      problem: r.endedAt ? null : r.problem,
      live: !r.endedAt && (Date.now() - r.pulled < 15000 || Date.now() - r.startedAt < 600000) };
  }

  async function read(full) {
    var r = await pull();
    if (full) return r;
    return state();
  }
  function bg() { return load(); }

  /* the app itself failed (not the site) — always show it, with a way forward */
  function fail(bn, fix, at) {
    var r = load() || blank();
    note(bn || 'কাজটা শেষ করা গেল না', 'warn');
    r = load() || r;
    r.endedAt = 0;
    r.problem = {
      bn: bn || 'কাজটা শেষ করা গেল না',
      fix: fix || 'আবার চেষ্টা করুন। না হলে 🌐 নিজে সাইটে গিয়ে হাতে করুন — অ্যাপ তথ্য কপি করে দেবে।',
      at: at ? String(at).slice(0, 200) : '',
      act: null,
      phase: r.cur || null
    };
    save(r);
    return r.problem;
  }

  window.Track = {
    PHASES: PHASES, phasesFor: phasesFor, phaseOf: phaseOf, fixFor: fixFor,
    begin: begin, note: note, pull: pull, read: read, state: state, clear: clear, bg: bg, fail: fail,
    /* helper for the pages that drive a run */
    started: function () { var r = load(); return r && !r.endedAt ? r : null; },
    end: function (msg) { note(msg || '✓ কাজ শেষ', 'ok'); var r = load(); if (r) { r.endedAt = Date.now(); save(r); } }
  };
})();
