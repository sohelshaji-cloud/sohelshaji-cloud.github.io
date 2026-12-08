/* 🔑 লগইন ও নাম্বার — the person's own phone numbers, e-mail addresses, website logins and passwords.
   In the Android app every value is encrypted with an AES-256 key inside the phone's Android Keystore
   (CredStore.java) and never leaves the device. list() returns masked text only; reveal() is the one
   call that returns a real value, used the moment the person taps দেখুন, and the result is never stored.
   In a plain browser there is no Keystore, so values are only lightly scrambled and Cred.secure is false. */
(function () {
  var KEY = 'visa_cred_v1';
  var Cap = window.Capacitor;
  var NATIVE = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  var P = (Cap && Cap.Plugins) || {};
  var NAT = !!(NATIVE && P.HiKorea && P.HiKorea.credSave);

  var KINDS = [
    { k: 'phone', t: '📱 ফোন নম্বর' },
    { k: 'email', t: '✉️ ইমেইল' },
    { k: 'site', t: '🌐 ওয়েবসাইট / অ্যাপ' },
    { k: 'gov', t: '🏛 সরকারি পোর্টাল' },
    { k: 'bank', t: '🏦 ব্যাংক / কার্ড' },
    { k: 'other', t: '🔖 অন্যান্য' }
  ];

  /* ---- browser fallback: obfuscated only, never pretend it is encrypted ---- */
  function loadLocal() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function saveLocal(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { } }
  function enc(s) { try { return btoa(unescape(encodeURIComponent(String(s || '')))); } catch (e) { return String(s || ''); } }
  function dec(s) { try { return decodeURIComponent(escape(atob(String(s || '')))); } catch (e) { return String(s || ''); } }

  function maskUser(s) {
    s = String(s || '');
    if (!s) return '';
    if (s.length < 3) return '***';
    return s.slice(0, 2) + '***' + s.slice(-1);
  }
  function dots(n) {
    n = n | 0;
    return n > 0 ? new Array(Math.min(n, 12) + 1).join('•') : '';
  }

  async function list() {
    if (NAT) {
      var r = await P.HiKorea.credList();
      return JSON.parse((r && r.items) || '[]');
    }
    return loadLocal().map(function (e) {
      var u = dec(e.user), s = dec(e.secret);
      return { id: e.id, kind: e.kind || 'other', label: e.label || '', userMask: maskUser(u),
        secretMask: dots(s.length), hasSecret: !!s, note: e.note || '', added: e.added || 0 };
    });
  }

  async function save(entry) {
    if (NAT) return await P.HiKorea.credSave({ entry: entry });
    var a = loadLocal(), id = entry.id || '';
    if (!id) id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var prev = null;
    for (var i = 0; i < a.length; i++) if (a[i].id === id) prev = a[i];
    var rec = { id: id, kind: entry.kind || 'other', label: entry.label || '',
      user: enc(entry.user || ''), secret: enc(entry.secret || ''), note: entry.note || '',
      added: (prev && prev.added) || Date.now(), at: Date.now() };
    var idx = -1;
    for (var j = 0; j < a.length; j++) if (a[j].id === id) idx = j;
    if (idx >= 0) a[idx] = rec; else a.push(rec);
    saveLocal(a);
    return { ok: true, id: id };
  }

  async function reveal(id) {
    if (NAT) {
      var r = await P.HiKorea.credReveal({ id: id });
      return { user: (r && r.user) || '', secret: (r && r.secret) || '' };
    }
    var a = loadLocal();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return { user: dec(a[i].user), secret: dec(a[i].secret) };
    return null;
  }

  async function del(id) {
    if (NAT) return await P.HiKorea.credDel({ id: id });
    saveLocal(loadLocal().filter(function (x) { return x.id !== id; }));
    return { ok: true };
  }

  async function count() {
    if (NAT) { try { var r = await P.HiKorea.credCount(); return (r && r.count) || 0; } catch (e) { return 0; } }
    return loadLocal().length;
  }

  /* values an application form can use straight away: the phone number and the e-mail address */
  async function values() {
    var items = await list(), out = {};
    for (var i = 0; i < items.length; i++) {
      var k = items[i].kind;
      if (k !== 'phone' && k !== 'email') continue;
      if (out[k]) continue;
      try {
        var r = await reveal(items[i].id);
        if (r && r.user) out[k] = r.user;
      } catch (e) { }
    }
    return out;
  }

  /* a strong password the person never has to invent */
  function genPw(len) {
    len = len || 16;
    var U = 'ABCDEFGHJKLMNPQRSTUVWXYZ', L = 'abcdefghijkmnopqrstuvwxyz', D = '23456789', S = '!@#$%^&*-_=+?';
    var all = U + L + D + S;
    function rnd(n) {
      if (window.crypto && window.crypto.getRandomValues) {
        var b = new Uint32Array(1); window.crypto.getRandomValues(b); return b[0] % n;
      }
      return Math.floor(Math.random() * n);
    }
    out = [U[rnd(U.length)], L[rnd(L.length)], D[rnd(D.length)], S[rnd(S.length)]];
    while (out.length < len) out.push(all[rnd(all.length)]);
    for (var i = out.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = out[i]; out[i] = out[j]; out[j] = t; }
    return out.join('');
  }

  window.Cred = {
    KINDS: KINDS, secure: NAT,
    list: list, save: save, reveal: reveal, del: del, count: count,
    values: values, genPw: genPw, maskUser: maskUser,
    clearAll: async function () {
      if (NAT && P.HiKorea.credClear) return await P.HiKorea.credClear();
      saveLocal([]);
      return { ok: true };
    }
  };
})();
