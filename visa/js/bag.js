/* 📁 আমার প্রয়োজনীয় কাগজপত্র — the person's own document folder.
   The file itself stays on the phone (Vault / IndexedDB). The AI reads each paper ONCE (/doc on our
   worker) and the values are kept here, so no application ever has to process the image or PDF again.
   Privacy: the AI never returns a full ID / passport / registration number — only its last 4 characters.
   Used by: drawBag() in index.html, and by every application screen through Bag.values(). */
(function () {
  var KEY = 'visa_bag_v1';
  var APP_KEY = 'labonno-visa-v1';
  function aiUrl() {
    try { return localStorage.getItem('visa_ai_url') || 'https://visa-ai.sohelshaji.workers.dev'; }
    catch (e) { return 'https://visa-ai.sohelshaji.workers.dev'; }
  }
  /* Bengali labels for every field /doc can return */
  var FIELD_BN = {
    name: 'নাম', father: 'বাবার নাম', mother: 'মায়ের নাম', dob: 'জন্মতারিখ', sex: 'লিঙ্গ',
    nationality: 'জাতীয়তা', address_kr: 'কোরিয়ার ঠিকানা', address_bd: 'দেশের ঠিকানা',
    phone: 'ফোন নম্বর', email: 'ইমেইল', issue_date: 'ইস্যুর তারিখ', expiry_date: 'মেয়াদ শেষ',
    employer: 'মালিক / কোম্পানি', workplace: 'কর্মস্থল'
  };
  var ORDER = Object.keys(FIELD_BN);

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { } }
  var seq = 1;
  function uid() { return 'b' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5); }

  /* ---- files ---- */
  async function addFile(file, ko, label, hint) {
    if (!file) return null;
    var id = uid();
    try { await Vault.add('bag:' + id, file, ko || label || 'document', 1); }
    catch (e) { return null; }
    var all = load();
    all.push({
      id: id, ko: ko || '', label: label || ko || 'কাগজ', hint: hint || '',
      type: file.type || '', size: file.size || 0, added: Date.now(), ai: null, readAt: 0
    });
    save(all);
    return id;
  }
  function list() { return load(); }
  function get(id) { return load().filter(function (x) { return x.id === id; })[0] || null; }
  function setMeta(id, patch) {
    var all = load();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) { for (var k in patch) all[i][k] = patch[k]; }
    save(all);
  }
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
    meta.label = j.type_bn || meta.label;
    save(all);
    return j;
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
  /* how many of the wanted field keys can be served from the papers, without reading anything again */
  function coverage(keys) {
    var v = values(), have = 0;
    for (var i = 0; i < keys.length; i++) if (v[keys[i]]) have++;
    return { have: have, of: keys.length };
  }

  window.Bag = {
    FIELD_BN: FIELD_BN, ORDER: ORDER,
    list: list, get: get, addFile: addFile, remove: remove, setMeta: setMeta,
    fileOf: fileOf, dataUrlOf: dataUrlOf, read: read,
    values: values, unread: unread, stats: stats, coverage: coverage,
    clear: function () { save([]); }
  };
})();
