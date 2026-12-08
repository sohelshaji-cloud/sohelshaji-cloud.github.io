/* ⚡ সব তথ্য একসাথে — one tap collects every fact the phone already holds, from every place, so the
   person never types the same thing again.
   Sources: 📁 the papers (AI already read them once) · 🔑 the logins & numbers · 📝 whatever the person
   typed in an earlier application. Where a value exists in more than one place the first source wins,
   and the screen still shows where each value came from so it can be trusted. */
(function () {
  /* Bengali labels for everything we can gather — papers, contacts, and the profile */
  var BN = {
    name: 'পুরো নাম (পাসপোর্ট অনুযায়ী)', sur: 'নামের প্রথম অংশ', giv: 'নামের বাকি অংশ',
    father: 'বাবার নাম', mother: 'মায়ের নাম', dob: 'জন্মতারিখ', sex: 'লিঙ্গ', nationality: 'জাতীয়তা',
    address_bd: 'দেশের ঠিকানা', address_kr: 'কোরিয়ার ঠিকানা',
    phone: 'ফোন নম্বর', email: 'ইমেইল',
    issue_date: 'ইস্যুর তারিখ', expiry_date: 'মেয়াদ শেষ',
    employer: 'মালিক / কোম্পানি', workplace: 'কর্মস্থল',
    passport_no: 'পাসপোর্ট নম্বর', nid: 'NID নম্বর', arc: 'রেজিস্ট্রেশন কার্ড নম্বর',
    brc: 'জন্ম নিবন্ধন নম্বর', id_number: 'অন্য আইডি নম্বর',
    pexp: 'পাসপোর্টের মেয়াদ', piss: 'পাসপোর্ট ইস্যু', pno: 'পাসপোর্ট নম্বর'
  };
  var SRC = { bag: '📁 কাগজপত্র', cred: '🔑 লগইন ও নাম্বার', me: '📝 আগে লেখা' };

  /* the fields the passport form and the visa application actually want, in the order they appear */
  var ORDER = ['sur', 'giv', 'name', 'father', 'mother', 'dob', 'sex', 'nationality',
    'passport_no', 'pno', 'nid', 'arc', 'address_bd', 'address_kr', 'phone', 'email',
    'issue_date', 'expiry_date', 'pexp', 'piss', 'employer', 'workplace'];

  /* profile keys that are the same fact under a different name */
  var ALIAS = {
    pno: 'passport_no', piss: 'issue_date', pexp: 'expiry_date',
    addr_bd: 'address_bd', addr_kr: 'address_kr', name_full: 'name'
  };
  function norm(k) { return ALIAS[k] || k; }

  function splitName(full) {
    var p = String(full || '').trim().split(/\s+/).filter(Boolean);
    if (p.length < 2) return { sur: p[0] || '', giv: '' };
    return { sur: p[p.length - 1], giv: p.slice(0, -1).join(' ') };
  }

  /**
   * profile = a flat map of whatever the app has already filled in (S.f, S.ef, …).
   * Returns { fields: { key: { v, src } }, count, bySrc, missing }.
   */
  async function collect(profile) {
    var out = {};
    function put(k, v, src) {
      k = norm(k);
      if (v === undefined || v === null) return;
      var s = String(v).trim();
      if (!s || s === 'null' || s === 'undefined') return;
      if (!out[k]) out[k] = { v: s, src: src };
    }

    /* ১. the papers — already read once by the AI, never read again */
    try {
      var bv = (window.Bag && window.Bag.values()) || {};
      for (var k in bv) put(k, bv[k], 'bag');
    } catch (e) { }

    /* ২. the logins & numbers */
    try {
      var cv = (window.Cred && await window.Cred.values()) || {};
      put('phone', cv.phone, 'cred');
      put('email', cv.email, 'cred');
    } catch (e) { }

    /* ৩. what the person typed before */
    if (profile) for (var p in profile) put(p, profile[p], 'me');

    /* a full name also gives us the two parts, if nobody gave them separately */
    if (out.name) {
      var sp = splitName(out.name.v);
      if (sp.sur && !out.sur) out.sur = { v: sp.sur, src: out.name.src };
      if (sp.giv && !out.giv) out.giv = { v: sp.giv, src: out.name.src };
    } else if (out.sur || out.giv) {
      var full = [out.giv && out.giv.v, out.sur && out.sur.v].filter(Boolean).join(' ');
      if (full && !out.name) out.name = { v: full, src: (out.sur || out.giv).src };
    }

    var bySrc = { bag: 0, cred: 0, me: 0 }, count = 0;
    for (var q in out) { count++; bySrc[out[q].src] = (bySrc[out[q].src] || 0) + 1; }

    var seen = {}, missing = [];
    for (var mi = 0; mi < ORDER.length; mi++) {
      var key = norm(ORDER[mi]);
      if (seen[key] || out[key]) continue;
      seen[key] = 1;
      missing.push(key);
    }
    return { fields: out, count: count, bySrc: bySrc, missing: missing };
  }

  /* ready-to-show rows: label, value, where it came from */
  function rows(got, keys) {
    var ks = keys || ORDER;
    return ks.filter(function (k) { return got.fields[k]; }).map(function (k) {
      return { k: k, bn: BN[k] || k, v: got.fields[k].v, src: got.fields[k].src, srcBn: SRC[got.fields[k].src] || got.fields[k].src };
    });
  }

  window.Gather = { BN: BN, SRC: SRC, ORDER: ORDER, collect: collect, rows: rows, splitName: splitName };
})();
