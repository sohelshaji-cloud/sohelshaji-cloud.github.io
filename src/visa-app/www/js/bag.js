/* 📁 আমার প্রয়োজনীয় কাগজপত্র — the person's own document folder, kept in folders.
   The file itself stays on the phone (Vault / IndexedDB). The AI reads each paper ONCE (/doc on our
   worker) and the values are kept here, so no application ever has to process the image or PDF again.
   Privacy: the AI never returns a full ID / passport / registration number — only its last 4 characters.
   Used by: drawBag() in index.html, and by every application screen through Bag.values(). */
(function () {
  var KEY = 'visa_bag_v2', OLD = 'visa_bag_v1';
  var APP_KEY = 'labonno-visa-v1';
  function aiUrl() {
    try { return localStorage.getItem('visa_ai_url') || 'https://visa-ai.sohelshaji.workers.dev'; }
    catch (e) { return 'https://visa-ai.sohelshaji.workers.dev'; }
  }

  /* ---- the folders a paper can live in ---- */
  var CATS = [
    { k: 'id', t: '🪪 পরিচয়', bn: 'পাসপোর্ট, আইডি কার্ড, NID, ড্রাইভিং লাইসেন্স' },
    { k: 'study', t: '🎓 শিক্ষা', bn: 'সার্টিফিকেট, ট্রান্সক্রিপ্ট, ভাষা পরীক্ষার ফল' },
    { k: 'home', t: '🏠 ঠিকানা ও চুক্তি', bn: 'ইউটিলিটি বিল, ভাড়ার চুক্তি, ঠিকানার প্রমাণ' },
    { k: 'work', t: '💼 চাকরি', bn: 'নিয়োগপত্র, বেতন স্লিপ, করের কাগজ' },
    { k: 'money', t: '🏦 টাকা-পয়সা', bn: 'ব্যাংক, রেমিট্যান্স, ইনস্যুরেন্স' },
    { k: 'etc', t: '📄 অন্যান্য', bn: 'বাকি সব কাগজ' }
  ];
  var CATK = {};
  for (var ci = 0; ci < CATS.length; ci++) CATK[CATS[ci].k] = CATS[ci];

  /* Bengali labels for every field /doc can return */
  var FIELD_BN = {
    name: 'নাম', father: 'বাবার নাম', mother: 'মায়ের নাম', dob: 'জন্মতারিখ', sex: 'লিঙ্গ',
    nationality: 'জাতীয়তা', address_kr: 'কোরিয়ার ঠিকানা', address_bd: 'দেশের ঠিকানা',
    phone: 'ফোন নম্বর', email: 'ইমেইল', issue_date: 'ইস্যুর তারিখ', expiry_date: 'মেয়াদ শেষ',
    employer: 'মালিক / কোম্পানি', workplace: 'কর্মস্থল',
    nid: 'NID নম্বর', brc: 'জন্ম নিবন্ধন নম্বর', passport_no: 'পাসপোর্ট নম্বর',
    arc: 'কোরিয়ার রেজিস্ট্রেশন নম্বর', id_number: 'অন্য আইডি নম্বর'
  };
  var ORDER = Object.keys(FIELD_BN);

  function load() {
    try {
      var v = localStorage.getItem(KEY);
      if (v) return JSON.parse(v) || [];
      var o = JSON.parse(localStorage.getItem(OLD) || '[]') || [];   /* migrate v1 -> v2 */
      for (var i = 0; i < o.length; i++) if (!o[i].cat) o[i].cat = 'etc';
      if (o.length) save(o);
      return o;
    } catch (e) { return []; }
  }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { } }
  var seq = 1;
  function uid() { return 'b' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5); }

  /* when the AI does not say which folder it is, work it out from what it read */
  function guessCat(ai) {
    var s = '';
    if (ai) s = ((ai.type_bn || '') + ' ' + (ai.doc_type || '') + ' ' + (ai.summary_bn || '')).toLowerCase();
    if (/passport|পাসপোর্ট|arc|외국인등록증|alien|id ?card|residence|nid|national id|driver|licen|birth/.test(s)) return 'id';
    if (/certificat|transcript|degree|diploma|topik|ielts|toefl|সার্টিফিকেট|ট্রান্সক্রিপ্ট|প্রমাণপত্র|সনদ/.test(s)) return 'study';
    if (/bill|utility|lease|rent|contract of lease|address|statement|বিল|ভাড়া|চুক্তি|ঠিকানা/.test(s)) return 'home';
    if (/employ|salary|pay ?slip|income|tax|নিয়োগ|বেতন|কর /.test(s)) return 'work';
    if (/bank|account|remit|insur|ব্যাংক|হিসাব|বীমা|রেমিট্যান্স/.test(s)) return 'money';
    return 'etc';
  }

  /* ---- files ---- */
  async function addFile(file, ko, label, hint, cat) {
    if (!file) return null;
    var id = uid();
    try { await Vault.add('bag:' + id, file, ko || label || 'document', 1); }
    catch (e) { return null; }
    var all = load();
    all.push({
      id: id, ko: ko || '', label: label || ko || 'কাগজ', hint: hint || '',
      cat: CATK[cat] ? cat : 'etc',
      type: file.type || '', size: file.size || 0, added: Date.now(), ai: null, readAt: 0
    });
    save(all);
    return id;
  }
  function list(cat) {
    var a = load();
    return cat ? a.filter(function (x) { return (x.cat || 'etc') === cat; }) : a;
  }
  function get(id) { return load().filter(function (x) { return x.id === id; })[0] || null; }
  function setMeta(id, patch) {
    var all = load();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) { for (var k in patch) all[i][k] = patch[k]; }
    save(all);
  }
  function setCat(id, cat) { if (CATK[cat]) setMeta(id, { cat: cat }); }
  async function remove(id) {
    try {
      var recs = await Vault.list('bag:' + id);
      for (var i = 0; i < recs.length; i++) await Vault.del(recs[i].id);
    } catch (e) { }
    save(load().filter(function (x) { return x.id !== id; }));
  }
  async function fileOf(id) {
    try { var r = (await Vault.list('bag:' + id))[0]; return r || null; } catch (e) { return null; }
  }
  async function dataUrlOf(id) {
    var r = await fileOf(id);
    return r ? await Vault.dataUrl(r) : null;
  }

  /* ---- the AI reads one document ONCE ---- */
  async function read(id) {
    var all = load(), meta = null;
    for (var i = 0; i < all.length; i++) if (all[i].id === id) meta = all[i];
    if (!meta) throw new Error('কাগজটি খুঁজে পাওয়া গেল না');
    var url = await dataUrlOf(id);
    if (!url) throw new Error('ফাইলটি পড়া গেল না');
    /* the AI accepts up to ~12 MB; say so in plain words instead of letting it fail silently */
    if (url.length * 0.75 > 11.5 * 1024 * 1024) {
      var mb = (url.length * 0.75 / 1048576).toFixed(1);
      throw new Error('কাগজটি অনেক বড় (' + mb + ' MB)। এক পাতার ছবি তুলে দিন, বা ছোট PDF দিন।');
    }
    var r = await fetch(aiUrl() + '/doc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App-Key': APP_KEY },
      body: JSON.stringify({ ko: meta.ko || '', text: meta.hint || '', files: [{ data: url }] })
    });
    if (!r.ok) throw new Error('AI সার্ভার ' + r.status);
    var j = await r.json();
    if (!j || !j.ok) throw new Error((j && j.error) || 'উত্তর বোঝা গেল না');
    meta.ai = j;
    meta.readAt = Date.now();
    if (j.type_bn) meta.label = j.type_bn;
    meta.cat = CATK[j.cat] ? j.cat : guessCat(j);   /* the AI picks the folder; we fall back to guessing */
    save(all);
    return j;
  }

  /* read every paper that has not been read yet; returns how many were read */
  async function readAll(onTick) {
    var todo = unread(), n = 0, bad = 0;
    for (var i = 0; i < todo.length; i++) {
      try { await read(todo[i].id); n++; } catch (e) { bad++; }
      if (onTick) onTick(n, todo.length);
    }
    return { read: n, failed: bad, total: todo.length };
  }

  /* ---- every value the app knows, gathered from all the papers (one read, used everywhere) ---- */
  function values() {
    var out = {};
    var all = load();
    for (var i = 0; i < all.length; i++) {
      var f = all[i].ai && all[i].ai.fields;
      if (!f) continue;
      for (var k in f) if (f[k] && !out[k]) out[k] = f[k];
    }
    return out;
  }
  function unread() { return load().filter(function (x) { return !x.ai; }); }
  function stats() {
    var all = load(), done = 0;
    for (var i = 0; i < all.length; i++) if (all[i].ai) done++;
    return { total: all.length, done: done, pending: all.length - done };
  }
  /* how many papers are in each folder (only the ones that have some) */
  function counts() {
    var all = load(), m = {};
    for (var i = 0; i < all.length; i++) { var c = all[i].cat || 'etc'; m[c] = (m[c] || 0) + 1; }
    return m;
  }
  /* how many of the wanted field keys can be served from the papers, without reading anything again */
  function coverage(keys) {
    var v = values(), have = 0;
    for (var i = 0; i < keys.length; i++) if (v[keys[i]]) have++;
    return { have: have, of: keys.length };
  }

  window.Bag = {
    CATS: CATS, FIELD_BN: FIELD_BN, ORDER: ORDER,
    list: list, get: get, addFile: addFile, remove: remove, setMeta: setMeta, setCat: setCat,
    fileOf: fileOf, dataUrlOf: dataUrlOf, read: read, readAll: readAll, guessCat: guessCat,
    values: values, unread: unread, stats: stats, counts: counts, coverage: coverage,
    clear: function () { save([]); }
  };
})();
