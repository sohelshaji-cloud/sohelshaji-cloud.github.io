/* 💬 চ্যাট এজেন্ট (v5.0) — every service has its own chat.
   The list of services (with status) comes from the AI server's GET /services; each turn goes to POST /chat.
   The server keeps the task (step + last messages) so the person can carry on later; this file keeps a copy
   on the phone for showing it without the network. Papers stay on the phone (Vault / Bag); passwords only go
   into the 🔑 safe (Cred / Keystore) — never into the chat. Long numbers are cut to their last 4 before sending.
   index.html calls Chat.init({S, save, draw, open_, fetchDoc, toast, esc, bn, aiUrl, APP_KEY}) (its script is one block). */
(function () {
  var KEY = 'visa_chat_v1';
  /* shown until /services answers (and when offline) */
  var FALLBACK = [
    { id: 'e74', c: 'kr', ic: '🛠️', t: 'E-7-4 দক্ষ কর্মী ভিসা', st: 'auto', steps: ['যোগ্যতা', 'কাগজের তালিকা', 'কাগজ জমা', 'ফর্ম তৈরি', 'জমা'] },
    { id: 'income', c: 'kr', ic: '💰', t: 'আয়ের সনদ (소득금액증명원)', st: 'auto', steps: ['লগইন', 'সনদ আনা'] },
    { id: 'tax', c: 'kr', ic: '🧾', t: 'ট্যাক্স সনদ (납세증명서)', st: 'auto', steps: ['লগইন', 'সনদ আনা'] },
    { id: 'ko', c: 'kr', ic: '🇰🇷', t: 'TOPIK ফলের সনদ', st: 'auto', steps: ['তথ্য', 'সনদ আনা'] },
    { id: 'exp', c: 'kr', ic: '⏰', t: 'ভিসার মেয়াদ চেক', st: 'auto', steps: ['চেক'] },
    { id: 'epass', c: 'bd', ic: '🛂', t: 'ই-পাসপোর্ট (সিউল দূতাবাস)', st: 'auto', steps: ['তথ্য', 'অনলাইন ফর্ম', 'দূতাবাসে হাজিরা'] },
    { id: 'nid', c: 'bd', ic: '🪪', t: 'NID সংশোধন', st: 'help', steps: ['তথ্য', 'কাগজ', 'আবেদন'] }
  ];
  var ST_BN = { auto: 'অ্যাপ নিজে করবে', help: 'চ্যাটে সাহায্য', soon: 'শীঘ্রই' };
  /* server paper names → the app's own document keys (E-7-4 Vault keys; the rest go to 📁 Bag) */
  var VKEY = { passport: 'pass', arc: 'arc', photo: 'photo', income: 'income', taxclear: 'tax', korean: 'ko', recommend: 'rec', contract: 'contract', bizreg: 'biz', insur: 'insur' };
  var VKO = { pass: '여권 사본', arc: '외국인등록증 사본(앞·뒤)', photo: '사진', income: '소득금액증명원', tax: '납세증명서(본인)', ko: '한국어능력 입증서류', rec: '고용기업 추천서', contract: '표준근로계약서(E-7-4)', biz: '사업자등록증 사본', insur: '4대보험 사업장 가입자 명부' };
  var BAGKO = { nid: '국민신분증(NID)', brc: '출생등록증' };
  var LOGIN_RE = { hikorea: /hikorea|하이코리아|হাইকোরিয়া/i, hometax: /hometax|홈택스|হোমট্যাক্স/i, topik: /topik/i, epassport: /e-?passport|ই-পাসপোর্ট/i };

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } }
  var D = load(); D.tasks = D.tasks || {}; D.msgs = D.msgs || {};
  var busy = false, list = null;
  /* the page's own functions and state, handed over by index.html (its script is one block, so they are not globals) */
  var X = { APP_KEY: 'labonno-visa-v1' };

  function api() { return (X.aiUrl ? X.aiUrl() : 'https://visa-ai.sohelshaji.workers.dev').replace(/\/$/, ''); }
  function mask(s) { return String(s || '').replace(/[A-Za-z]{0,2}[0-9][0-9\- ]{5,}[0-9A-Za-z]/g, function (m) { var d = m.replace(/[\s\-]/g, ''); return d.length >= 7 ? '••••' + d.slice(-4) : m; }); }
  function E(s) { return X.esc ? X.esc(s) : String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(n) { return X.bn ? X.bn(n) : String(n); }
  function svc(id) {
    if (id === 'open') return { id: 'open', c: 'kr', ic: '💬', t: 'অন্য কাজ (চ্যাটে বলুন)', st: 'help', steps: ['বোঝা', 'পরিকল্পনা', 'কাজ'] };
    return (list || D.list || FALLBACK).filter(function (s) { return s.id === id; })[0] || null;
  }

  async function services() {
    if (list) return list;
    try {
      var r = await fetch(api() + '/services', { headers: { 'X-App-Key': X.APP_KEY } });
      var j = await r.json();
      if (j && Array.isArray(j.services) && j.services.length) { list = j.services; D.list = list; store(D); return list; }
    } catch (e) { }
    list = D.list || FALLBACK; return list;
  }

  async function have() {
    var out = [];
    try {
      var c = await Vault.counts();
      Object.keys(VKEY).forEach(function (k) { if (c[VKEY[k]]) out.push(k); });
    } catch (e) { }
    try {
      (await window.Bag.list()).forEach(function (b) { if (/NID|জাতীয় পরিচয়/i.test(b.label + b.ko) && out.indexOf('nid') < 0) out.push('nid'); if (/출생|জন্ম নিবন্ধন/.test(b.label + b.ko) && out.indexOf('brc') < 0) out.push('brc'); });
    } catch (e) { }
    return out;
  }
  async function logins() {
    var out = [];
    try {
      (await window.Cred.list()).forEach(function (e) { Object.keys(LOGIN_RE).forEach(function (k) { if (LOGIN_RE[k].test(e.label || '') && out.indexOf(k) < 0) out.push(k); }); });
    } catch (e) { }
    try { var P = window.Capacitor && window.Capacitor.Plugins; if (P && P.HiKorea && P.HiKorea.loginStatus) { var st = await P.HiKorea.loginStatus(); if (st && st.has && out.indexOf('hikorea') < 0) out.push('hikorea'); } } catch (e) { }
    return out;
  }

  function task(id) { return D.tasks[id] || null; }
  function msgs(id) { var t = task(id); if (!t) return []; return D.msgs[t.task] || D.msgs[t.pending] || []; }

  /* one turn: the person's words, or an app event ("paper added", "fetch finished") */
  async function send(id, text, event) {
    if (busy) return; busy = true;
    var s = svc(id), t = task(id);
    /* the conversation so far, sent every turn (the server's own copy may lag behind) */
    var hist = msgs(id).filter(function (m) { return m.r === 'u' || m.r === 'a' || m.r === 'e'; }).slice(-30).map(function (m) { return { r: m.r, x: m.x }; });
    if (event) push(id, { r: 'e', x: mask(event) });
    if (text) push(id, { r: 'u', x: mask(text) });
    render(id, true);
    var t0 = Date.now(), tick = setInterval(function () { var el = document.getElementById('chWait'); if (el) el.textContent = '⏱ ' + N(Math.round((Date.now() - t0) / 1000)) + ' সেকেন্ড'; }, 1000);
    var res = null, err = '';
    try {
      var body = { svc: id, task: t && t.task, hist: hist, step: t && t.step, text: text ? mask(text) : '', event: event ? mask(event) : '', have: await have(), logins: await logins(), facts: {} };
      var r = await fetch(api() + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-App-Key': X.APP_KEY }, body: JSON.stringify(body) });
      res = await r.json();
      if (r.status === 502 && res && res.error === 'ai') { if (res.task) body.task = res.task; r = await fetch(api() + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-App-Key': X.APP_KEY }, body: JSON.stringify(body) }); res = await r.json(); }
      if (!r.ok || !res || res.error) { err = res && res.error === 'ai' ? 'AI এখন উত্তর দিতে পারছে না' : 'সার্ভার উত্তর দিল না'; if (res && res.task) saveTask(id, s, res); res = null; }
    } catch (e) { err = 'ইন্টারনেট নেই বা সার্ভারে পৌঁছানো গেল না'; }
    clearInterval(tick); busy = false;
    if (res) {
      saveTask(id, s, res);
      push(id, { r: 'a', x: res.reply_bn, c: res.cards || [] });
      if (res['switch'] && svc(res['switch'])) { var to = res['switch']; render(id); setTimeout(function () { var t2 = task(to); openChat(to, t2 && t2.task ? '' : text); }, 1200); return; }
    } else push(id, { r: 'x', x: err, retry: { text: text || '', event: event || '' } });
    render(id);
  }
  function saveTask(id, s, res) {
    var old = D.tasks[id] || {};
    D.tasks[id] = { task: res.task || old.task, svc: id, t: s.t, ic: s.ic, step: res.step || old.step || 1, steps: res.steps || s.steps || [], done: !!res.done, at: Date.now(), pending: old.pending };
    store(D);
  }
  function push(id, m) {
    var t = task(id); var k = (t && (t.task || t.pending)) || 'new:' + id;
    D.msgs[k] = (D.msgs[k] || []).concat([m]).slice(-60);
    if (!t) { D.tasks[id] = { task: null, svc: id, t: (svc(id) || {}).t, ic: (svc(id) || {}).ic, step: 1, steps: (svc(id) || {}).steps || [], at: Date.now(), pending: k }; }
    store(D);
  }
  /* the first answer gives the task id: move the messages kept under the temporary key */
  function fixKeys(id) {
    var t = task(id); if (!t || !t.task || !t.pending) return;
    D.msgs[t.task] = (D.msgs[t.pending] || []).concat(D.msgs[t.task] || []); delete D.msgs[t.pending]; delete t.pending; store(D);
  }

  /* ---------- the service list ---------- */
  async function drawList() {
    var v = document.getElementById('view'), f = document.getElementById('foot');
    X.S.chTab = X.S.chTab || X.S.tab || 'kr';
    var all = await services();
    var q = (X.S.chQ || '').trim().toLowerCase();
    var mine = Object.keys(D.tasks).map(function (k) { return D.tasks[k]; }).filter(function (t) { return t && !t.done; }).sort(function (a, b) { return b.at - a.at; });
    var rows = all.filter(function (s) { return q ? (s.t + ' ' + s.id).toLowerCase().indexOf(q) >= 0 : s.c === X.S.chTab; });
    v.innerHTML = '<h1>💬 কী কাজ করবেন?</h1><p class="lead">কাজটা বেছে নিন। অ্যাপ নিজেই প্রশ্ন করবে, কাগজ চাইবে, যতটা পারে নিজে করে দেবে।</p>' +
      '<label class="chsearch"><span aria-hidden="true">🔍</span><input id="chQ" type="text" placeholder="খুঁজুন, যেমন: এনআইডি, পাসপোর্ট" value="' + E(X.S.chQ || '') + '"></label>' +
      (mine.length && !q ? '<div class="card"><h2>আমার কাজ</h2>' + mine.map(function (t) { return '<button class="row chmine" data-svc="' + E(t.svc) + '"><i>' + (t.ic || '💬') + '</i><span>' + E(t.t || t.svc) + '<small>ধাপ ' + N(t.step || 1) + '/' + N((t.steps || []).length || 1) + (t.steps && t.steps[(t.step || 1) - 1] ? ' · ' + E(t.steps[(t.step || 1) - 1]) : '') + '</small></span><em>চালিয়ে যান</em></button>'; }).join('') + '</div>' : '') +
      (q ? '' : '<div class="tabs" role="tablist"><button role="tab" aria-selected="' + (X.S.chTab === 'kr') + '" class="' + (X.S.chTab === 'kr' ? 'on' : '') + '" data-ct="kr">🇰🇷 কোরিয়া</button><button role="tab" aria-selected="' + (X.S.chTab === 'bd') + '" class="' + (X.S.chTab === 'bd' ? 'on' : '') + '" data-ct="bd">🇧🇩 বাংলাদেশ</button></div>') +
      '<div class="card">' + (rows.length ? rows.map(function (s) { return '<button class="row" data-svc="' + E(s.id) + '"><i>' + s.ic + '</i><span>' + E(s.t) + '</span><em class="chst ' + s.st + '"><b aria-hidden="true"></b>' + ST_BN[s.st] + '</em></button>'; }).join('') : '<p class="lead">তালিকায় পাওয়া গেল না।</p>') + '</div>' +
      '<button class="chopen full" id="chOpen">💬 ' + (q ? 'চ্যাটে লিখুন: “' + E(X.S.chQ) + '”' : 'তালিকায় নেই? চ্যাটে লিখুন') + '</button>';
    var inp = document.getElementById('chQ');
    inp.oninput = function () { X.S.chQ = inp.value; var p = inp.selectionStart; drawList().then(function () { var i = document.getElementById('chQ'); if (i) { i.focus(); try { i.setSelectionRange(p, p); } catch (e) { } } }); };
    v.querySelectorAll('[data-ct]').forEach(function (b) { b.onclick = function () { X.S.chTab = b.dataset.ct; X.save(); drawList(); }; });
    v.querySelectorAll('[data-svc]').forEach(function (b) { b.onclick = function () { openChat(b.dataset.svc); }; });
    document.getElementById('chOpen').onclick = function () { var first = (X.S.chQ || '').trim(); X.S.chQ = ''; openChat('open', first); };
    f.innerHTML = '<button class="ghost full" id="chHome">🏠 হোমে ফিরুন</button>';
    document.getElementById('chHome').onclick = function () { X.open_('home'); };
  }

  /* ---------- one service's chat ---------- */
  function openChat(id, firstText) {
    X.S.chSvc = id; X.S.scr = 'chat'; X.S.view = ''; X.save(); X.draw(); window.scrollTo(0, 0);
    var t = task(id);
    if (firstText) send(id, firstText);
    else if (!t || (!msgs(id).length && !t.task)) {
      /* the open chat starts with our own question: with nothing said yet the model would guess a service */
      if (id === 'open') { push(id, { r: 'a', x: 'আসসালামু আলাইকুম! কোন কাগজের কাজটা করতে চান? নিজের ভাষায় লিখুন, যেমন: "এনআইডিতে জন্মতারিখ ভুল"।', c: [] }); render(id); }
      else send(id, '', '');
    }
    else if (t.task && !msgs(id).length) restore(id);
  }
  async function restore(id) {
    var t = task(id);
    try {
      var r = await fetch(api() + '/task?id=' + encodeURIComponent(t.task), { headers: { 'X-App-Key': X.APP_KEY } });
      var j = await r.json();
      if (j && Array.isArray(j.msgs)) { D.msgs[t.task] = j.msgs; t.step = j.step || t.step; store(D); render(id); }
    } catch (e) { }
  }

  function cardHtml(c, live, i) {
    var dis = live ? '' : ' disabled';
    if (c.type === 'choices') return '<div class="chopts">' + c.options.map(function (o) { return '<button data-say="' + E(o) + '"' + dis + '>' + E(o) + '</button>'; }).join('') + '</div>';
    if (c.type === 'doc') return '<div class="chcard"><b>📄 ' + E(c.label || c.key) + '</b><div class="chrow"><label class="chbtn' + (live ? '' : ' off') + '">📷 ছবি তুলুন<input type="file" accept="image/*" capture="environment" data-doc="' + E(c.key) + '" hidden' + dis + '></label><label class="chbtn ghost' + (live ? '' : ' off') + '">🖼 ফাইল বাছুন<input type="file" accept="image/*,application/pdf" data-doc="' + E(c.key) + '" hidden' + dis + '></label></div></div>';
    if (c.type === 'login') return '<div class="chcard"><b>🔒 ' + E(c.label || c.site) + ' আইডি</b><small>পাসওয়ার্ড চ্যাটে লিখবেন না। ফোনের নিরাপদ জায়গায় রাখুন।</small><div class="chrow"><button class="chbtn" data-login="' + E(c.site) + '"' + dis + '>🔒 নিরাপদে আইডি দিন</button><button class="chbtn ghost" data-said="login saved: ' + E(c.site) + '"' + dis + '>✓ রেখেছি</button></div></div>';
    if (c.type === 'run') return '<div class="chcard"><button class="chbtn go" data-run="' + E(c.action) + '"' + dis + '>▶ ' + E(c.label || 'শুরু করুন') + '</button><small>অ্যাপ নিজে কাজ করবে। পরিচয় যাচাই, ক্যাপচা আর শেষ জমা আপনি দেবেন।</small></div>';
    return '';
  }

  function render(id, waiting) {
    if (X.S.scr !== 'chat' || X.S.chSvc !== id) return;
    fixKeys(id);
    var v = document.getElementById('view'), f = document.getElementById('foot');
    var s = svc(id) || { t: id, ic: '💬', steps: [] }, t = task(id) || {}, steps = t.steps && t.steps.length ? t.steps : s.steps || [];
    var step = Math.min(t.step || 1, steps.length || 1);
    var ttl = document.getElementById('ttl'); if (ttl) ttl.textContent = s.t;
    var M = msgs(id), lastA = -1;
    M.forEach(function (m, i) { if (m.r === 'a') lastA = i; });
    var html = '<div class="chhead"><b>' + s.ic + ' ' + E(s.t) + '</b>' + (s.st === 'help' && id !== 'open' ? '<small>চ্যাটে ধাপে ধাপে সাহায্য</small>' : id === 'open' ? '<small>নতুন কাজ · পরীক্ষামূলক</small>' : '') +
      (steps.length > 1 ? '<div class="chsteps" aria-label="ধাপ ' + N(step) + ' / ' + N(steps.length) + '">' + steps.map(function (x, i) { return '<i class="' + (i < step ? 'on' : '') + '"></i>'; }).join('') + '</div><small>ধাপ ' + N(step) + '/' + N(steps.length) + ' · ' + E(steps[step - 1] || '') + '</small>' : '') + '</div><div class="chlog" id="chLog">';
    M.forEach(function (m, i) {
      if (m.r === 'u') html += '<div class="chb me">' + E(m.x) + '</div>';
      else if (m.r === 'a') html += '<div class="chb ai">' + E(m.x).replace(/\n/g, '<br>') + '</div>' + (m.c || []).map(function (c, j) { return cardHtml(c, i === lastA && !waiting, j); }).join('');
      else if (m.r === 'x') html += '<div class="chb err">⚠ ' + E(m.x) + (i === M.length - 1 ? '<button class="chbtn ghost" data-retry="' + i + '">🔄 আবার চেষ্টা</button>' : '') + '</div>';
    });
    if (waiting) html += '<div class="chb ai wait">লিখছে… <small id="chWait"></small></div>';
    v.innerHTML = html + '</div>';
    f.innerHTML = '<div class="chin"><label class="chbtn ghost round" aria-label="ছবি বা কাগজ পাঠান">📷<input type="file" accept="image/*,application/pdf" id="chAny" hidden></label><input type="text" id="chText" placeholder="প্রশ্ন বা উত্তর লিখুন" autocomplete="off"><button class="chbtn round go" id="chSend" aria-label="পাঠান">➤</button></div>';
    var box = document.getElementById('chText');
    function go() { var x = box.value.trim(); if (!x || busy) return; if (/পাসওয়ার্ড|password|비밀번호/i.test(x) && /\S{6,}/.test(x.replace(/পাসওয়ার্ড|password|비밀번호/gi, ''))) { if (!confirm('পাসওয়ার্ড চ্যাটে লিখবেন না। তবুও পাঠাবেন?')) return; } box.value = ''; send(id, x); }
    document.getElementById('chSend').onclick = go;
    box.onkeydown = function (e) { if (e.key === 'Enter') go(); };
    document.getElementById('chAny').onchange = function (e) { var fl = e.target.files[0]; e.target.value = ''; if (fl) addPaper(id, guessKey(M), fl); };
    v.querySelectorAll('[data-say]').forEach(function (b) { b.onclick = function () { send(id, b.dataset.say); }; });
    v.querySelectorAll('[data-said]').forEach(function (b) { b.onclick = function () { push(id, { r: 'u', x: '✓ রেখেছি' }); send(id, '', b.dataset.said); }; });
    v.querySelectorAll('[data-doc]').forEach(function (i) { i.onchange = function () { var fl = i.files[0]; i.value = ''; if (fl) addPaper(id, i.dataset.doc, fl); }; });
    v.querySelectorAll('[data-login]').forEach(function (b) { b.onclick = function () { openLogin(b.dataset.login); }; });
    v.querySelectorAll('[data-run]').forEach(function (b) { b.onclick = function () { run(id, b.dataset.run); }; });
    v.querySelectorAll('[data-retry]').forEach(function (b) { b.onclick = function () { var m = M[+b.dataset.retry]; M.splice(+b.dataset.retry, 1); store(D); send(id, '', (m.retry && (m.retry.event || (m.retry.text ? 'the person said again: ' + m.retry.text : ''))) || ''); }; });
    var log = document.getElementById('chLog'); if (log) setTimeout(function () { window.scrollTo(0, document.body.scrollHeight); }, 30);
  }
  function guessKey(M) {
    for (var i = M.length - 1; i >= 0; i--) { var c = (M[i].c || []).filter(function (x) { return x.type === 'doc'; })[0]; if (c) return c.key; if (M[i].r === 'a') break; }
    return '';
  }

  async function addPaper(id, key, file) {
    try {
      var vk = VKEY[key];
      if (vk) {
        var ord = 0; try { ord = (window.RECIPE_E74.docs.map(function (d) { return d.k; }).indexOf(vk)) + 1; } catch (e) { }
        await Vault.add(vk, file, VKO[vk] || vk, ord || 1);
      } else if (window.Bag) await window.Bag.addFile(file, BAGKO[key] || '', key ? (BAGKO[key] || key) : file.name, '', key === 'nid' || key === 'brc' ? 'id' : '');
      push(id, { r: 'u', x: '📄 ' + (key ? ({ passport: 'পাসপোর্ট', arc: 'রেজিস্ট্রেশন কার্ড', photo: 'ছবি', nid: 'NID', brc: 'জন্ম নিবন্ধন' }[key] || 'কাগজ') : 'কাগজ') + ' দিয়েছি' });
      if (X.toast) X.toast('✓ কাগজ ফোনে রাখা হয়েছে');
      send(id, '', 'the person added a paper' + (key ? ': ' + key : ' (kind not said)') + '; it is kept on the phone');
    } catch (e) { if (X.toast) X.toast('কাগজ রাখা গেল না'); }
  }

  function openLogin(site) {
    if (site === 'hikorea') { X.open_('acct'); return; }
    X.S.bagTab = 'cred'; X.open_('bag');
    if (X.toast) X.toast('🔑 “' + ({ hometax: '홈택스', topik: 'TOPIK', epassport: 'ই-পাসপোর্ট' }[site] || site) + '” নামে লগইন রাখুন, তারপর চ্যাটে ফিরে “✓ রেখেছি” চাপুন');
  }

  async function run(id, action) {
    var a = action.split(':');
    if (a[0] === 'fetch') {
      var before = 0, after = 0;
      try { before = ((await Vault.counts())[a[1]]) || 0; } catch (e) { }
      push(id, { r: 'u', x: '▶ শুরু করলাম' }); render(id);
      try { await X.fetchDoc(a[1]); } catch (e) { }
      try { after = ((await Vault.counts())[a[1]]) || 0; } catch (e) { }
      if (X.S.scr !== 'chat') { X.S.scr = 'chat'; X.S.chSvc = id; X.save(); X.draw(); }
      send(id, '', 'the app ran ' + action + ': ' + (after > before ? 'the paper is now kept on the phone' : 'it did not finish, no paper came'));
      return;
    }
    if (a[0] === 'open') {
      var scr = a[1] === 'e74' ? 'hub' : a[1];
      push(id, { r: 'u', x: '▶ অ্যাপের পাতা খুললাম' });
      send(id, '', 'the person opened the app screen ' + a[1]);
      X.open_(scr);
    }
  }

  /* for the home screen: tasks still open */
  function open_tasks() { return Object.keys(D.tasks).map(function (k) { return D.tasks[k]; }).filter(function (t) { return t && !t.done; }); }

  window.Chat = { init: function (o) { for (var k in o) Object.defineProperty(X, k, Object.getOwnPropertyDescriptor(o, k)); }, drawList: drawList, draw: function () { render(X.S.chSvc, busy); }, open: openChat, services: services, tasks: open_tasks, _mask: mask };
})();
