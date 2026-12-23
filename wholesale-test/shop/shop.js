// Labanya shop page: everything the old retail site had, in the same app and link.
// No login for customers; one small call for the catalog, the last copy is shown at once from this phone.
(function () {
  'use strict';
  var BASE = 'https://hazdusgbfnvpsaxecmbw.supabase.co/rest/v1/rpc/';
  var KEY = 'sb_publishable_at3nf6HEyBYtFFcV5NWsIQ_P14vaBfj'; // public key: reads the open catalog, places orders, nothing else
  var MEDIA = 'https://hazdusgbfnvpsaxecmbw.supabase.co/storage/v1/object/public/product-media/';
  var LS = { cat: 'lbs-test-catalog', cart: 'lbs-test-cart', fav: 'lbs-test-fav', form: 'lbs-test-form', acct: 'lbs-test-acct', pop: 'lbs-test-pop', set: 'lbs-test-settings' };
  var PAGE = 12;

  // one link: this page is what visitors see at the app's own address
  var ROOT = new URL('../', location.href).href;
  ['teamLogin', 'teamTop'].forEach(function (id) { var a = document.getElementById(id); if (a) a.href = ROOT + '#/login'; });
  // the address bar shows the app address, so a tap on an app link (#/login, #/shops ...) only changes the part after #;
  // load the app page for real when that happens
  window.addEventListener('hashchange', function () { if (/^#\//.test(location.hash)) location.reload(); });
  if (/\/shop\/(index\.html)?$/.test(location.pathname) && history.replaceState) {
    try { history.replaceState(null, '', ROOT + location.search); } catch (e) { /* keep the shop/ address */ }
  }

  var BN = '০১২৩৪৫৬৭৮৯';
  var bn = function (v) { return String(v == null ? '' : v).replace(/\d/g, function (d) { return BN[d]; }); };
  var money = function (v) { return bn(Math.round(+v || 0).toLocaleString('en-IN')) + '৳'; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var load = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var save = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } };
  var waLink = function (text) { return 'https://wa.me/' + (S.wa || D.wa) + '?text=' + encodeURIComponent(text); };
  var img = function (p) { return !p ? '' : /^https?:\/\//.test(p) ? p : MEDIA + p; };
  var digitsOf = function (s) { return String(s || '').replace(/[০-৯]/g, function (c) { return BN.indexOf(c); }).replace(/\D/g, ''); };
  var phoneOf = function (s) { return digitsOf(s).replace(/^880/, '0').replace(/^(?=1[3-9]\d{8}$)/, '0'); };
  var tt;
  // what the owner can change in সেটিং; these are the words used until something is saved
  var D = {
    shop_name: 'লাবণ্য কসমেটিকস', tagline: 'আসল কোরিয়ান স্কিনকেয়ার, খুচরা ও পাইকারি।', logo: '', wa: '821021755690', wa_show: '+82 10-2175-5690',
    ship_from: 'নারায়ণগঞ্জ, ঢাকা ও চট্টগ্রাম', wholesale_min: 6, popup: true, points_per_taka: 100, point_value: 1, banners: [],
    ticker: ['আসল কোরিয়ান স্কিনকেয়ার', 'ক্যাশ অন ডেলিভারি', 'মাল পাঠানো হয় নারায়ণগঞ্জ, ঢাকা ও চট্টগ্রাম থেকে', 'পাইকারি অর্ডার নেওয়া হয়', 'হোয়াটসঅ্যাপ: +82 10-2175-5690'],
    tips: ['ব্রণ খুঁটবেন না, দাগ গভীর হয়ে যায়।', 'রোদে বের হওয়ার ১৫ মিনিট আগে সানস্ক্রিন লাগান।', 'রাতে ঘুমানোর আগে মুখ পরিষ্কার করে নিন।', 'নতুন পণ্য আগে কানের পেছনে একটু লাগিয়ে দেখুন।', 'দিনে ৮ গ্লাস পানি ত্বকের জন্যও ভালো।', 'ভিটামিন সি সকালে, রেটিনল রাতে লাগানো ভালো।', 'বালিশের কভার সপ্তাহে একবার বদলান।'],
    about: 'লাবণ্য কসমেটিকস আসল কোরিয়ান স্কিনকেয়ার খুচরা ও পাইকারি বিক্রি করে। সিরাম, ময়েশ্চারাইজার, সানস্ক্রিন আর ফেসওয়াশ, সবই বিশ্বস্ত আমদানিকারকের কাছ থেকে কেনা।\nদোকানদার ও রিসেলাররা বেশি পরিমাণে নিলে পাইকারি দাম পাবেন। মাল পাঠানো হয় নারায়ণগঞ্জ, ঢাকা ও চট্টগ্রাম থেকে, সারা বাংলাদেশে। ক্যাশ অন ডেলিভারি ও বিকাশ/নগদে পেমেন্ট করা যায়।',
    pages: {
      how: '- পণ্যের নিচে “কার্টে যোগ” অথবা “এখনই কিনুন” চাপুন।\n- কার্ট খুলে নাম, মোবাইল নম্বর আর পুরো ঠিকানা লিখুন।\n- টাকা কীভাবে দেবেন বেছে নিন: ক্যাশ অন ডেলিভারি, বিকাশ বা নগদ।\n- “অর্ডার করুন” চাপুন। অর্ডার নম্বর দেখাবে।\n- আমরা ফোন করে দাম আর ডেলিভারি চার্জ নিশ্চিত করব, তারপর মাল পাঠাব।\nপাইকারি (৬ পিস বা বেশি) অর্ডারের জন্য হোয়াটসঅ্যাপে মেসেজ দিন: +82 10-2175-5690',
      ret: 'প্রোডাক্ট হাতে পেয়ে ডেলিভারিম্যানের সামনেই প্যাকেট খুলে দেখে নিন।\n# যে ক্ষেত্রে বদলে দেওয়া হবে\n- ভুল প্রোডাক্ট এসেছে\n- প্রোডাক্ট ভাঙা বা লিক হয়ে এসেছে\nএমন হলে ছবি তুলে দ্রুত হোয়াটসঅ্যাপে জানান: +82 10-2175-5690\n# যে ক্ষেত্রে ফেরত নেওয়া হবে না\n- প্যাকেট বা সিল খোলা ও ব্যবহৃত প্রোডাক্ট\n- ত্বকে না মানানো (ব্যবহারের আগে প্যাচ টেস্ট করে নিন)',
      terms: '- অর্ডার কনফার্ম হয় ফোনে বা হোয়াটসঅ্যাপে দাম ও ডেলিভারি চার্জ নিশ্চিত করার পর।\n- স্টক শেষ হয়ে গেলে অর্ডার বাতিল হতে পারে, সেক্ষেত্রে আপনাকে জানানো হবে।\n- ছবি আর প্রোডাক্টের প্যাকেট কখনো কখনো একটু আলাদা হতে পারে, কারণ ব্র্যান্ড প্যাকেট বদলায়।\n- প্রোডাক্টের বিবরণ প্যাকেটে লেখা তথ্য অনুযায়ী। এটা চিকিৎসা পরামর্শ নয়।',
      priv: 'অর্ডারের সময় আপনি যে নাম, মোবাইল নম্বর আর ঠিকানা দেন, সেগুলো আমাদের অর্ডার খাতায় জমা থাকে এবং শুধু আপনার অর্ডার পৌঁছানো ও যোগাযোগের জন্য ব্যবহার হয়।\nএই তথ্য কুরিয়ার ছাড়া অন্য কাউকে দেওয়া হয় না।\nআপনার পিন আমরা দেখতে পাই না, শুধু মিলিয়ে দেখা হয়। আপনার কার্ট আর পছন্দের তালিকা শুধু আপনার নিজের ফোনে থাকে।',
      pts: ''
    }
  };
  var S = {};
  function setSettings(v) {
    v = v || {};
    S = {};
    Object.keys(D).forEach(function (k) {
      var x = v[k];
      S[k] = x == null || x === '' || (Array.isArray(x) && !x.length && k !== 'banners') ? D[k] : x;
    });
    S.pages = {}; Object.keys(D.pages).forEach(function (k) { S.pages[k] = (v.pages && v.pages[k]) || D.pages[k]; });
    S.wholesale_min = Math.max(1, +S.wholesale_min || 6);
    S.points_per_taka = Math.max(1, +S.points_per_taka || 100);
    S.point_value = +S.point_value > 0 ? +S.point_value : 1;
  }
  // plain text from সেটিং: each line a paragraph, "- " a list item, "# " a small heading
  function textHtml(t) {
    var out = '', inList = false;
    String(t || '').split('\n').forEach(function (line) {
      line = line.trim(); if (!line) return;
      if (/^- /.test(line)) { if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + esc(line.slice(2)) + '</li>'; return; }
      if (inList) { out += '</ul>'; inList = false; }
      out += /^# /.test(line) ? '<h3>' + esc(line.slice(2)) + '</h3>' : '<p>' + esc(line) + '</p>';
    });
    return out + (inList ? '</ul>' : '');
  }
  function applySettings() {
    var nm = S.shop_name;
    document.title = nm + ' — আসল কোরিয়ান স্কিনকেয়ার';
    $('logoName').textContent = nm; $('footName').textContent = nm; $('copyName').textContent = nm;
    if (S.logo) { $('logoImg').src = img(S.logo); $('logoImg').hidden = false; $('logoSvg').style.display = 'none'; }
    $('footTag').textContent = S.tagline; $('footWa').textContent = S.wa_show;
    document.querySelectorAll('.shipFrom').forEach(function (e) { e.textContent = S.ship_from + ' থেকে'; });
    document.querySelectorAll('.shipFrom2').forEach(function (e) { e.textContent = S.ship_from; });
    $('wsText').textContent = bn(S.wholesale_min) + ' পিস বা বেশি নিলে পাইকারি দাম। দাম জানতে WhatsApp করুন।';
    $('aboutTitle').textContent = nm + ' সম্পর্কে';
    var ab = String(S.about).split('\n');
    $('aboutFirst').innerHTML = textHtml(ab[0]); $('aboutMore').innerHTML = textHtml(ab.slice(1).join('\n'));
    $('aboutBtn').hidden = !ab.slice(1).join('').trim();
    $('waFloat').href = waLink('আসসালামু আলাইকুম, ' + nm + ' সম্পর্কে জানতে চাই।');
    $('wsBtn').href = waLink('আসসালামু আলাইকুম, আমি দোকানদার/রিসেলার। ' + nm + 'ের পাইকারি দামের তালিকা চাই।');
  }
  setSettings(load(LS.set, null));

  // ---------- the team's work menu: only for someone signed in on this phone ----------
  var ROLE = { super_admin: 'মালিক', manager: 'টিম লিডার', marketing: 'মার্কেটিং টিম', warehouse: 'গুদাম', accountant: 'হিসাবরক্ষক' };
  function workItems(role) {
    var all = [['#/shops/new', '➕ নতুন দোকান'], ['#/shops', '🏪 দোকানগুলো'], ['#/orders', '🧾 অর্ডার'], ['#/', '📋 আজকের কাজ']];
    if (role === 'warehouse') all = [['#/orders', '🧾 অর্ডার'], ['#/products', '📦 স্টক'], ['#/', '📋 আজকের কাজ']];
    if (role === 'accountant') all = [['#/orders', '🧾 অর্ডার'], ['#/accounts', '💰 হিসাব'], ['#/', '📋 আজকের কাজ']];
    if (role === 'manager' || role === 'super_admin') all = all.concat([['#/send', '✆ মেসেজ পাঠান'], ['#/web-orders', '🛒 ওয়েব অর্ডার'], ['#/products', '📦 পণ্য']]);
    if (role === 'super_admin') all.push(['#/settings', '⚙ সেটিং']);
    return all.concat([['#/me', '👤 আমি']]);
  }
  function drawWork(p) {
    var w = $('work');
    if (!p || !p.active || !ROLE[p.role]) { w.hidden = true; w.innerHTML = ''; return; }
    w.innerHTML = '<span class="who">👋 ' + esc(p.full_name || '') + ' · ' + ROLE[p.role] + '</span>' +
      workItems(p.role).map(function (x) { return '<a href="' + ROOT + x[0] + '">' + x[1] + '</a>'; }).join('');
    w.hidden = false;
    var t = $('teamTop');
    if (t) { t.textContent = p.role === 'super_admin' ? '⚙ সেটিং' : '📋 আমার কাজ'; t.href = ROOT + (p.role === 'super_admin' ? '#/settings' : '#/'); t.onclick = null; }
  }
  function workBar() {
    var a = load('kcw-auth', null), id = a && a.user && a.user.id;
    if (!id) return drawWork(null);
    var p = load('kcw-prof:' + id, null);
    if (p) drawWork(p);
    // check with the server when the sign-in is still fresh, so a switched-off account loses the menu
    if (a.access_token && (!a.expires_at || a.expires_at * 1000 > Date.now())) {
      fetch(BASE.replace('/rpc/', '/') + 'profiles?select=full_name,role,active&id=eq.' + encodeURIComponent(id), { headers: { apikey: KEY, Authorization: 'Bearer ' + a.access_token } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) { if (rows) drawWork(rows[0] || null); })
        .catch(function () { /* offline: keep the saved menu */ });
    }
  }
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  function rpc(name, body) {
    return fetch(BASE + name, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) { var e = new Error((d && d.message) || r.status); e.server = true; throw e; } return d; }); });
  }

  // category from the product name (the database keeps no category)
  var CATS = [
    ['serum', 'সিরাম ও এসেন্স', /serum|essence|ampoule|booster|shot/i],
    ['sun', 'সানস্ক্রিন', /sun|spf|uv/i],
    ['wash', 'ফেসওয়াশ', /cleans|foam|wash/i],
    ['toner', 'টোনার', /toner/i],
    ['cream', 'ক্রিম', /cream|moistur|lotion|gel/i]
  ];
  var catOf = function (p) { for (var i = 0; i < CATS.length; i++) if (CATS[i][2].test(p.name)) return CATS[i][0]; return 'other'; };
  function catName(k) { if (k === 'offer') return 'অফার'; for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === k) return CATS[i][1]; return 'অন্যান্য'; }
  var off = function (p) { return p.mrp && p.mrp > p.price ? Math.round((p.mrp - p.price) / p.mrp * 100) : 0; };
  var STATUS = { 'new': 'নতুন, ফোনের অপেক্ষায়', confirmed: 'নিশ্চিত হয়েছে', shipped: 'পাঠানো হয়েছে', delivered: 'পৌঁছে গেছে', cancelled: 'বাতিল' };

  var items = load(LS.cat, []), cart = load(LS.cart, {}), fav = load(LS.fav, []), acct = load(LS.acct, null);
  var F = { cat: '', brand: '', q: '', sort: '', favOnly: false, min: '', max: '', stock: false, brands: [] };
  var shownN = PAGE;
  var maxOff = function () { return items.reduce(function (m, p) { return Math.max(m, off(p)); }, 0); };

  // ---------- data ----------
  function fetchCatalog() {
    return rpc('public_shop').then(function (r) {
      setSettings(r && r.settings); save(LS.set, r && r.settings || {}); applySettings();
      return r && r.products;
    }, function () { return rpc('public_catalog'); }).then(function (d) {
      items = (d || []).map(function (p) { p.cat = catOf(p); p.price = +p.price; p.mrp = p.mrp ? +p.mrp : null; return p; });
      save(LS.cat, items); render(); drawBanner(); drawTicker(); popup();
    }).catch(function () { if (!items.length) $('grid').innerHTML = '<div class="empty">পণ্য আনা গেল না। নেট দেখে আবার খুলুন।</div>'; });
  }
  var byId = function (id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; };

  // ---------- list ----------
  function filterCount() { return (F.min !== '' ? 1 : 0) + (F.max !== '' ? 1 : 0) + (F.stock ? 1 : 0) + F.brands.length; }
  function shown() {
    var q = F.q.toLowerCase();
    var l = items.filter(function (p) {
      return (!F.cat || (F.cat === 'offer' ? off(p) > 0 : p.cat === F.cat)) && (!F.brand || p.brand === F.brand) && (!F.favOnly || fav.indexOf(p.id) >= 0) &&
        (F.min === '' || p.price >= +F.min) && (F.max === '' || p.price <= +F.max) && (!F.stock || p.in_stock) &&
        (!F.brands.length || F.brands.indexOf(p.brand) >= 0) &&
        (!q || (p.name + ' ' + (p.brand || '') + ' ' + (p.description || '') + ' ' + catName(p.cat)).toLowerCase().indexOf(q) >= 0);
    });
    if (F.sort === 'disc') l.sort(function (a, b) { return off(b) - off(a); });
    if (F.sort === 'lo') l.sort(function (a, b) { return a.price - b.price; });
    if (F.sort === 'hi') l.sort(function (a, b) { return b.price - a.price; });
    if (F.sort === 'az') l.sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (F.sort === 'stock') l.sort(function (a, b) { return (b.in_stock ? 1 : 0) - (a.in_stock ? 1 : 0); });
    return l;
  }
  function priceHtml(p, big) {
    var o = off(p);
    return '<div class="pr' + (big ? ' big' : '') + '">' + money(p.price) + (o ? ' <s>' + money(p.mrp) + '</s> <span class="off">' + bn(o) + '% ছাড়</span>' : '') + '</div>';
  }
  function card(p) {
    var on = fav.indexOf(p.id) >= 0, o = off(p);
    return '<article class="card"><button class="fav" data-fav="' + p.id + '" aria-label="পছন্দের তালিকায় রাখুন">' + (on ? '♥' : '♡') + '</button>' +
      (o ? '<span class="badge">' + bn(o) + '%<small>ছাড়</small></span>' : '') +
      '<button class="img" data-open="' + p.id + '" aria-label="' + esc(p.name) + ' বিস্তারিত দেখুন">' + (p.image ? '<img loading="lazy" decoding="async" src="' + esc(img(p.image)) + '" alt="' + esc(p.name) + '" width="300" height="300">' : '') + '</button>' +
      '<div class="body"><div class="br">' + esc([p.brand, p.size].filter(Boolean).join(' · ')) + '</div>' +
      '<button class="nm" data-open="' + p.id + '">' + esc(p.name) + '</button>' + priceHtml(p) +
      '<div class="st' + (p.in_stock ? ' ok' : '') + '">' + (p.in_stock ? '✓ স্টকে আছে' : 'স্টক জানতে মেসেজ দিন') + '</div>' +
      '<div class="two"><button class="add" data-add="' + p.id + '">কার্টে যোগ</button><button class="buy" data-buy="' + p.id + '">এখনই কিনুন</button></div></div></article>';
  }
  function render() {
    var cats = CATS.filter(function (c) { return items.some(function (p) { return p.cat === c[0]; }); });
    if (items.some(function (p) { return p.cat === 'other'; })) cats.push(['other', 'অন্যান্য']);
    var hasOffer = maxOff() > 0;
    $('cats').innerHTML = '<button data-quiz="1">✨ ত্বক পরীক্ষা</button><button data-cat="" class="' + (!F.cat && !F.favOnly ? 'on' : '') + '">সব</button>' +
      (hasOffer ? '<button data-cat="offer" class="' + (F.cat === 'offer' ? 'on' : '') + '">অফার <i class="hot">HOT</i></button>' : '') +
      cats.map(function (c) { return '<button data-cat="' + c[0] + '" class="' + (F.cat === c[0] ? 'on' : '') + '">' + c[1] + '</button>'; }).join('');
    var brands = {}; items.forEach(function (p) { if (p.brand) brands[p.brand] = (brands[p.brand] || 0) + 1; });
    var bl = Object.keys(brands).sort(function (a, b) { return a.localeCompare(b); });
    $('brands').innerHTML = bl.map(function (b) { return '<button data-brand="' + esc(b) + '" class="' + (F.brand === b ? 'on' : '') + '">' + esc(b) + ' <small>' + bn(brands[b]) + '</small></button>'; }).join('');
    var run = bl.map(function (b) { return '<span>' + esc(b) + '</span>'; }).join('');
    $('brandRun').innerHTML = run + run;
    $('sugg').innerHTML = items.map(function (p) { return '<option value="' + esc(p.name) + '">'; }).join('') + bl.map(function (b) { return '<option value="' + esc(b) + '">'; }).join('');
    var l = shown();
    var fc = filterCount(); $('fN').textContent = fc ? bn(fc) : '';
    $('listTitle').textContent = (F.favOnly ? 'পছন্দের পণ্য' : F.cat ? catName(F.cat) : F.brand ? F.brand : F.q ? 'খোঁজার ফল' : 'সব পণ্য') + ' (' + bn(l.length) + ')';
    $('grid').innerHTML = l.length ? l.slice(0, shownN).map(card).join('') : '<div class="empty">' + (items.length ? (F.favOnly ? 'পছন্দের তালিকা খালি। পণ্যের ♡ চাপুন।' : 'কিছু পাওয়া যায়নি') : 'লোড হচ্ছে…') + '</div>';
    $('more').hidden = l.length <= shownN;
    $('homeTop').hidden = !!(F.cat || F.brand || F.q || F.favOnly || fc);
    drawPick(); counts();
  }
  var dayNo = function () { return Math.floor((Date.now() + 6 * 36e5) / 864e5); }; // changes at midnight Bangladesh time
  function drawPick() {
    var day = dayNo();
    $('tip').textContent = S.tips.length ? '💡 আজকের ত্বকের টিপ: ' + S.tips[day % S.tips.length] : ''; $('tip').hidden = !S.tips.length;
    if (!items.length) { $('pick').innerHTML = ''; return; }
    var p = items[day % items.length];
    $('pick').innerHTML = '<div class="pick">' + (p.image ? '<img src="' + esc(img(p.image)) + '" alt="" loading="lazy">' : '') + '<div class="grow"><span class="tag">⭐ আজকের বাছাই</span>' +
      '<div class="muted">প্রতিদিন রাত ১২টায় নতুন পণ্য · পরেরটা আসবে <b class="cd" id="cd"></b></div>' +
      '<div style="font-weight:700;margin:4px 0">' + esc(p.name) + (p.size ? ' ' + esc(p.size) : '') + '</div>' + priceHtml(p) +
      '<div class="two"><button class="p" data-add="' + p.id + '">কার্টে যোগ করুন</button><button data-open="' + p.id + '">বিস্তারিত</button></div></div></div>';
    tick();
  }
  function tick() {
    var el = $('cd'); if (!el) return;
    var now = Date.now() + 6 * 36e5, left = 864e5 - (now % 864e5);
    var h = Math.floor(left / 36e5), m = Math.floor(left % 36e5 / 6e4), s = Math.floor(left % 6e4 / 1e3);
    var two = function (n) { return bn(String(n).padStart(2, '0')); };
    el.textContent = two(h) + ':' + two(m) + ':' + two(s);
  }
  function counts() {
    var n = 0; Object.keys(cart).forEach(function (k) { n += cart[k]; });
    $('cartN').textContent = bn(n); $('cartN2').textContent = bn(n); $('favN').textContent = bn(fav.length);
  }

  // ---------- banner, ticker, popup ----------
  var slideAt = 0, slideTimer;
  function drawBanner() {
    var mo = maxOff(), has = function (c) { return items.some(function (p) { return p.cat === c; }); };
    var B = [];
    if (S.banners && S.banners.length) {
      B = S.banners.map(function (b, i) { return [b.title, b.text || '', b.btn || 'দেখুন', b.go || 'cat:offer', 's' + (i % 4 + 1)]; });
    } else {
    if (mo) B.push(['মেগা সেল', 'সর্বোচ্চ ' + bn(mo) + '% পর্যন্ত ছাড়, আসল কোরিয়ান স্কিনকেয়ারে', 'অফার দেখুন', 'cat:offer', 's1']);
    if (has('sun')) B.push(['সানস্ক্রিন', 'রোদ থেকে ত্বক বাঁচাতে কোরিয়ান সানস্ক্রিন', 'সানস্ক্রিন দেখুন', 'cat:sun', 's2']);
    if (has('serum')) B.push(['সিরাম কালেকশন', 'দাগ, ব্রণ আর উজ্জ্বলতার জন্য সিরাম', 'সিরাম দেখুন', 'cat:serum', 's3']);
    B.push(['পাইকারি দাম', 'দোকানদার ও রিসেলারদের জন্য বেশি পরিমাণে কম দাম', 'হোয়াটসঅ্যাপে জানুন', 'wa', 's4']);
    if (!B.some(function (s) { return s[3] !== 'wa'; })) B.unshift(['ত্বক পরীক্ষা', '৫টা সহজ প্রশ্নে জেনে নিন আপনার ত্বকের রুটিন', 'শুরু করুন', 'quiz', 's3']);
    }
    $('slides').innerHTML = B.map(function (s, i) {
      return '<div class="slide ' + s[4] + '" aria-label="' + bn(i + 1) + ' / ' + bn(B.length) + '"><b>' + esc(s[0]) + '</b><p>' + esc(s[1]) + '</p>' +
        (s[3] === 'wa' ? '<a class="btn light" target="_blank" rel="noopener" href="' + waLink('আসসালামু আলাইকুম, আমি দোকানদার/রিসেলার। ' + S.shop_name + 'ের পাইকারি দামের তালিকা চাই।') + '">' + esc(s[2]) + '</a>'
          : '<button class="btn light" data-go="' + s[3] + '">' + esc(s[2]) + '</button>') + '</div>';
    }).join('');
    $('dots').innerHTML = B.map(function (s, i) { return '<button aria-label="ব্যানার ' + bn(i + 1) + '" data-dot="' + i + '"></button>'; }).join('');
    showSlide(0);
    clearInterval(slideTimer);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) slideTimer = setInterval(function () { showSlide(slideAt + 1); }, 4500);
  }
  function showSlide(i) {
    var s = $('slides'), n = s.children.length; if (!n) return;
    slideAt = (i + n) % n;
    s.style.transform = 'translateX(' + (-100 * slideAt) + '%)';
    Array.prototype.forEach.call($('dots').children, function (d, k) { d.classList.toggle('on', k === slideAt); });
  }
  function drawTicker() {
    var mo = maxOff();
    var t = S.ticker.slice(0, 1).concat(mo ? ['সর্বোচ্চ ' + bn(mo) + '% পর্যন্ত ছাড়'] : [], S.ticker.slice(1));
    $('ticker').parentNode.hidden = !t.length;
    var h = t.map(function (x) { return '<span>✦ ' + esc(x) + '</span>'; }).join('');
    $('ticker').innerHTML = h + h;
  }
  function popup() {
    var mo = maxOff(), today = dayNo();
    if (!mo || !S.popup || load(LS.pop, 0) === today) return;
    setTimeout(function () {
      if (!$('sheet').hidden) return;
      save(LS.pop, today);
      sheet('<div class="pop"><div class="muted">' + esc(S.shop_name) + '</div><b>মেগা সেল</b><p>সর্বোচ্চ <span>' + bn(mo) + '%</span> পর্যন্ত ছাড়</p><button class="p wide" data-go="cat:offer">অফার দেখুন</button></div>');
    }, 4000);
  }

  // ---------- cart ----------
  function add(id, n) {
    var p = byId(id); if (!p) return;
    cart[id] = Math.max(0, (cart[id] || 0) + (n || 1)); if (!cart[id]) delete cart[id];
    save(LS.cart, cart); counts();
  }
  function cartLines() { return Object.keys(cart).map(function (k) { return { p: byId(+k), q: cart[k] }; }).filter(function (x) { return x.p; }); }
  function total() { return cartLines().reduce(function (s, x) { return s + x.p.price * x.q; }, 0); }

  // ---------- sheets ----------
  function sheet(html, mount) {
    var bg = $('sheet'), s = bg.firstElementChild;
    s.innerHTML = '<button class="x" data-close="1" aria-label="বন্ধ করুন">✕</button>' + html;
    bg.hidden = false; document.body.style.overflow = 'hidden'; s.scrollTop = 0;
    if (mount) mount(s);
  }
  function close() { $('sheet').hidden = true; document.body.style.overflow = ''; }

  function detail(id) {
    var p = byId(id); if (!p) return;
    var q = 1;
    sheet((p.image ? '<img class="big" src="' + esc(img(p.image)) + '" alt="' + esc(p.name) + '">' : '') +
      '<h2>' + esc(p.name) + '</h2><div class="muted">' + esc([p.brand, p.size, catName(p.cat)].filter(Boolean).join(' · ')) + '</div>' +
      priceHtml(p, true) +
      '<div class="muted">' + (p.in_stock ? '✓ স্টকে আছে' : 'স্টক জানতে মেসেজ দিন') + '</div>' +
      (p.description ? '<p>' + esc(p.description) + '</p>' : '') +
      '<div class="qty" style="margin:10px 0"><button data-q="-1" aria-label="কমান">−</button><b id="dq">১</b><button data-q="1" aria-label="বাড়ান">+</button></div>' +
      '<div class="two"><button class="p" id="dAdd">কার্টে যোগ করুন</button><button class="buy" id="dBuy">এখনই কিনুন</button></div>' +
      '<a class="btn wa wide" style="display:block" target="_blank" rel="noopener" href="' + waLink('আসসালামু আলাইকুম, ' + p.name + (p.size ? ' (' + p.size + ')' : '') + ' সম্পর্কে জানতে চাই।') + '">WhatsApp-এ জিজ্ঞেস করুন</a>' +
      '<p class="muted">' + bn(S.wholesale_min) + ' পিস বা বেশি নিলে পাইকারি দাম, WhatsApp-এ জানুন।</p>', function (s) {
      s.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { q = Math.max(1, q + +b.dataset.q); $('dq').textContent = bn(q); }; });
      $('dAdd').onclick = function () { add(p.id, q); close(); toast('কার্টে যোগ হয়েছে'); };
      $('dBuy').onclick = function () { add(p.id, q); openCart(); };
    });
  }

  function orderText(L, name, phone, addr, pay, res) {
    return 'আসসালামু আলাইকুম, ' + S.shop_name + 'ে অর্ডার করেছি' + (res ? ' (অর্ডার নম্বর ' + res.id + ')' : '') + '।\n\n' +
      L.map(function (x, i) { return (i + 1) + '. ' + x.name + (x.size ? ' (' + x.size + ')' : '') + ' × ' + x.qty + ' = ' + Math.round(x.price * x.qty) + '৳'; }).join('\n') +
      (res && res.points_used ? '\nপয়েন্ট ছাড়: ' + Math.round(res.points_discount != null ? res.points_discount : res.points_used) + '৳' : '') +
      '\n\nমোট: ' + Math.round(res ? res.total : L.reduce(function (s, x) { return s + x.price * x.qty; }, 0)) + '৳ (ডেলিভারি চার্জ আলাদা)' +
      (L.some(function (x) { return x.qty >= S.wholesale_min; }) ? '\nপাইকারি দাম জানতে চাই।' : '') +
      '\n\nনাম: ' + name + '\nমোবাইল: ' + phone + '\nঠিকানা: ' + addr + '\nপেমেন্ট: ' + pay;
  }
  var ERR = {
    phone: 'সঠিক মোবাইল নম্বর লিখুন (01 দিয়ে শুরু, ১১ সংখ্যা)।', name_address: 'নাম আর ঠিকানা লিখুন।', items: 'কার্টের পণ্যগুলো এখন পাওয়া যাচ্ছে না। পাতা আবার খুলুন।',
    too_many: 'এই নম্বর থেকে এক ঘণ্টায় অনেক অর্ডার হয়েছে। একটু পরে চেষ্টা করুন, অথবা WhatsApp-এ পাঠান।', busy: 'এখন অনেক অর্ডার আসছে। একটু পরে চেষ্টা করুন, অথবা WhatsApp-এ পাঠান।',
    pin_format: 'পিন হবে ৪ সংখ্যার।', pin: 'পিন মেলেনি। পিন ঠিক করে লিখুন, অথবা পিনের ঘর খালি রেখে অর্ডার করুন।', locked: 'অনেকবার ভুল পিন হয়েছে। ১৫ মিনিট পরে চেষ্টা করুন, অথবা পিন ছাড়া অর্ডার করুন।'
  };
  function errText(e) { var m = String((e && e.message) || ''); for (var k in ERR) if (m === k) return ERR[k]; return null; }

  function openCart() {
    var lines = cartLines(), f = load(LS.form, {});
    if (!lines.length) { sheet('<h2>কার্ট</h2><div class="empty">কার্ট খালি। পণ্যের নিচে “কার্টে যোগ” চাপুন।</div><button class="p wide" data-close="1">পণ্য দেখুন</button>'); return; }
    var pts = acct && acct.points || 0;
    sheet('<h2>কার্ট</h2>' + lines.map(function (x) {
      return '<div class="cline">' + (x.p.image ? '<img src="' + esc(img(x.p.image)) + '" alt="">' : '') + '<div class="grow"><div style="font-weight:600;font-size:14px">' + esc(x.p.name) + '</div><div class="muted">' + money(x.p.price) + ' × ' + bn(x.q) + ' = <b>' + money(x.p.price * x.q) + '</b></div></div>' +
        '<div class="qty"><button data-cq="' + x.p.id + '" data-d="-1" aria-label="কমান">−</button><b>' + bn(x.q) + '</b><button data-cq="' + x.p.id + '" data-d="1" aria-label="বাড়ান">+</button></div></div>';
    }).join('') +
      '<p style="font-size:19px;margin:10px 0"><b>মোট: ' + money(total()) + '</b> <span class="muted">(ডেলিভারি চার্জ আলাদা, ফোনে জানানো হবে)</span></p>' +
      (lines.some(function (x) { return x.q >= S.wholesale_min; }) ? '<p class="muted">' + bn(S.wholesale_min) + ' পিস বা বেশি নিচ্ছেন, পাইকারি দামের কথা অর্ডারে লিখে দেওয়া হবে।</p>' : '') +
      '<h2 style="margin-top:12px">অর্ডারের তথ্য</h2>' +
      '<div class="f"><label for="on">আপনার নাম</label><input id="on" value="' + esc(f.name || (acct && acct.name) || '') + '" autocomplete="name"></div>' +
      '<div class="f"><label for="op">মোবাইল নম্বর</label><input id="op" inputmode="tel" value="' + esc(f.phone || (acct && acct.phone) || '') + '" placeholder="01XXXXXXXXX" autocomplete="tel"></div>' +
      '<div class="f"><label for="oa">পুরো ঠিকানা (জেলা, থানা সহ)</label><textarea id="oa" rows="2" autocomplete="street-address">' + esc(f.addr || (acct && acct.address) || '') + '</textarea></div>' +
      '<div class="f"><label>টাকা কীভাবে দেবেন</label><div class="seg" id="opay"><button data-v="ক্যাশ অন ডেলিভারি" class="on">ক্যাশ অন ডেলিভারি</button><button data-v="বিকাশ">বিকাশ</button><button data-v="নগদ">নগদ</button></div></div>' +
      '<div class="f acct-box"><label for="opin">অ্যাকাউন্টের পিন (ইচ্ছা হলে)</label><input id="opin" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="' + esc(acct && acct.pin || '') + '" placeholder="৪ সংখ্যা">' +
      '<div class="muted">প্রথমবার যেকোনো ৪ সংখ্যার পিন দিলে অ্যাকাউন্ট খুলে যাবে। তখন অর্ডারের ইতিহাস দেখা যাবে, আর প্রতি ' + bn(S.points_per_taka) + ' টাকায় ১ পয়েন্ট জমবে।</div>' +
      (pts ? '<label class="chk"><input type="checkbox" id="opts"> আমার ' + bn(pts) + ' পয়েন্ট দিয়ে ' + money(Math.min(pts * S.point_value, Math.floor(total()))) + ' ছাড় নিন</label>' : '') + '</div>' +
      '<p id="oe" class="err"></p>' +
      '<button class="p wide" id="oGo">অর্ডার করুন</button>' +
      '<p class="muted">অর্ডার করলে আমরা ফোন করে নিশ্চিত করব। টাকা দেবেন মাল হাতে পেয়ে, অথবা বিকাশ বা নগদে।</p>', function (s) {
      s.querySelectorAll('[data-cq]').forEach(function (b) { b.onclick = function () { add(+b.dataset.cq, +b.dataset.d); openCart(); }; });
      var pay = 'ক্যাশ অন ডেলিভারি';
      $('opay').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; pay = b.dataset.v; $('opay').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); };
      $('oGo').onclick = function () {
        var name = $('on').value.trim(), phone = phoneOf($('op').value), addr = $('oa').value.trim(), pin = digitsOf($('opin').value);
        if (!name || !addr) { $('oe').textContent = ERR.name_address; return; }
        if (!/^01[3-9]\d{8}$/.test(phone)) { $('oe').textContent = ERR.phone; return; }
        if (pin && pin.length !== 4) { $('oe').textContent = ERR.pin_format; return; }
        save(LS.form, { name: name, phone: phone, addr: addr });
        var L = cartLines(), btn = this; btn.disabled = true; btn.textContent = 'অর্ডার জমা হচ্ছে…'; $('oe').textContent = '';
        var usePts = $('opts') && $('opts').checked ? pts : 0;
        rpc('public_place_order', { p_name: name, p_phone: phone, p_address: addr, p_payment: pay, p_items: L.map(function (x) { return { id: x.p.id, qty: x.q }; }), p_pin: pin || null, p_use_points: usePts })
          .then(function (res) {
            if (res && res.error) throw new Error(res.error);
            if (pin) { acct = { phone: phone, pin: pin, name: name, address: addr, points: Math.max(0, (acct && acct.phone === phone ? acct.points || 0 : 0) - (res.points_used || 0)) }; save(LS.acct, acct); }
            var mine = load('lbs-orders', []); mine.unshift({ id: res.id, at: Date.now(), total: res.total }); save('lbs-orders', mine.slice(0, 30));
            cart = {}; save(LS.cart, cart); counts();
            sheet('<div class="done"><div class="ok-ic">✓</div><h2>অর্ডার জমা হয়েছে</h2><p>অর্ডার নম্বর <b>' + bn(res.id) + '</b> · মোট <b>' + money(res.total) + '</b>' + (res.points_used ? ' (' + bn(res.points_used) + ' পয়েন্টে ' + money(res.points_discount != null ? res.points_discount : res.points_used) + ' ছাড়)' : '') + '</p>' +
              '<p>আমরা শিগগির ' + esc(phone) + ' নম্বরে ফোন করে অর্ডার নিশ্চিত করব।</p>' +
              (res.new_account ? '<p class="muted">আপনার অ্যাকাউন্ট খোলা হয়েছে। “অ্যাকাউন্ট” থেকে মোবাইল নম্বর আর পিন দিয়ে অর্ডার আর পয়েন্ট দেখতে পারবেন।</p>' : '') +
              '<a class="btn wa wide" style="display:block" target="_blank" rel="noopener" href="' + waLink(orderText(res.items, name, phone, addr, pay, res)) + '">WhatsApp-এ জানিয়ে দিন (ইচ্ছা হলে)</a>' +
              '<button class="wide" data-close="1">আরও কেনাকাটা করুন</button></div>');
          })
          .catch(function (e) {
            btn.disabled = false; btn.textContent = 'অর্ডার করুন';
            var t = errText(e);
            if (t) { $('oe').textContent = t; if (e.message !== 'too_many' && e.message !== 'busy') return; }
            // no connection or the order book is busy: the order can still go by WhatsApp
            var link = waLink(orderText(L.map(function (x) { return { name: x.p.name, size: x.p.size, qty: x.q, price: x.p.price }; }), name, phone, addr, pay, null));
            $('oe').innerHTML = esc(t || 'অর্ডার জমা করা গেল না, নেট দেখুন।') + ' <a target="_blank" rel="noopener" href="' + link + '">WhatsApp-এ অর্ডার পাঠান</a>';
          });
      };
    });
  }

  // ---------- account ----------
  function account() {
    if (!acct || !acct.pin) return accountLogin();
    sheet('<h2>আমার অ্যাকাউন্ট</h2><div class="empty">লোড হচ্ছে…</div>');
    rpc('public_my_account', { p_phone: acct.phone, p_pin: acct.pin }).then(function (r) {
      if (!r.ok) { acct = null; save(LS.acct, null); return accountLogin(r.reason === 'pin' ? 'পিন মেলেনি, আবার লিখুন।' : 'এই নম্বরে অ্যাকাউন্ট পাওয়া যায়নি।'); }
      acct.points = r.points; acct.name = r.name; acct.address = r.address; save(LS.acct, acct);
      sheet('<h2>আমার অ্যাকাউন্ট</h2><p><b>' + esc(r.name || '') + '</b><br><span class="muted">' + esc(acct.phone) + '</span></p>' +
        '<div class="pts"><b>' + bn(r.points) + '</b> পয়েন্ট<small>১ পয়েন্টে ' + bn(S.point_value) + ' টাকা ছাড়, পরের অর্ডারে কার্ট থেকে নেওয়া যাবে</small></div>' +
        '<h3>আমার অর্ডার</h3>' + (r.orders.length ? r.orders.map(function (o) {
          return '<div class="oline"><div><b>#' + bn(o.id) + '</b> · ' + bn(new Date(o.at).toLocaleDateString('en-GB')) + '<div class="muted">' + esc(o.items.map(function (i) { return i.name + ' × ' + i.qty; }).join(', ')) + '</div></div><div class="r"><b>' + money(o.total) + '</b><span class="stt s-' + o.status + '">' + STATUS[o.status] + '</span></div></div>';
        }).join('') : '<p class="muted">এখনো কোনো অর্ডার নেই।</p>') +
        '<button class="wide" id="aOut">এই ফোন থেকে বের হন</button>', function () {
        $('aOut').onclick = function () { acct = null; save(LS.acct, null); close(); toast('বের হয়েছেন'); };
      });
    }).catch(function (e) {
      if (String(e.message) === 'locked') return accountLogin(ERR.locked);
      sheet('<h2>আমার অ্যাকাউন্ট</h2><p class="err">অ্যাকাউন্ট আনা গেল না, নেট দেখে আবার চেষ্টা করুন।</p>');
    });
  }
  function accountLogin(msg) {
    var f = load(LS.form, {});
    sheet('<h2>অ্যাকাউন্ট</h2><p class="muted">মোবাইল নম্বর আর ৪ সংখ্যার পিন দিয়ে অর্ডারের ইতিহাস আর পয়েন্ট দেখুন। অ্যাকাউন্ট নেই? প্রথম অর্ডারের সময় পিন দিলেই খুলে যাবে।</p>' +
      '<div class="f"><label for="lp">মোবাইল নম্বর</label><input id="lp" inputmode="tel" value="' + esc(f.phone || '') + '" placeholder="01XXXXXXXXX"></div>' +
      '<div class="f"><label for="lk">পিন</label><input id="lk" inputmode="numeric" maxlength="4" type="password" placeholder="৪ সংখ্যা"></div>' +
      '<p class="err" id="le">' + esc(msg || '') + '</p><button class="p wide" id="lgo">দেখুন</button>' +
      '<p class="muted">অ্যাকাউন্ট খুললে পাবেন: অর্ডারের ইতিহাস, পয়েন্ট, আর পরের বার নাম-নম্বর লিখতে হবে না।</p>', function () {
      $('lgo').onclick = function () {
        var p = phoneOf($('lp').value), k = digitsOf($('lk').value);
        if (!/^01[3-9]\d{8}$/.test(p) || k.length !== 4) { $('le').textContent = 'সঠিক মোবাইল নম্বর আর ৪ সংখ্যার পিন লিখুন।'; return; }
        acct = { phone: p, pin: k }; save(LS.acct, acct); account();
      };
    });
  }

  // ---------- filter ----------
  function filterSheet() {
    var brands = {}; items.forEach(function (p) { if (p.brand) brands[p.brand] = 1; });
    sheet('<h2>ফিল্টার</h2>' +
      '<div class="f"><label>দাম (টাকা)</label><div class="row2"><input id="fmin" inputmode="numeric" placeholder="কম" value="' + esc(F.min) + '"><input id="fmax" inputmode="numeric" placeholder="বেশি" value="' + esc(F.max) + '"></div></div>' +
      '<label class="chk"><input type="checkbox" id="fst"' + (F.stock ? ' checked' : '') + '> শুধু স্টকে আছে এমন পণ্য</label>' +
      '<div class="f"><label>ব্র্যান্ড</label><div class="checks">' + Object.keys(brands).sort().map(function (b) { return '<label class="chk"><input type="checkbox" value="' + esc(b) + '"' + (F.brands.indexOf(b) >= 0 ? ' checked' : '') + '> ' + esc(b) + '</label>'; }).join('') + '</div></div>' +
      '<div class="two"><button id="fclr">সব মুছুন</button><button class="p" id="fok">দেখুন</button></div>', function (s) {
      $('fok').onclick = function () {
        F.min = digitsOf($('fmin').value); F.max = digitsOf($('fmax').value); F.stock = $('fst').checked;
        F.brands = Array.prototype.map.call(s.querySelectorAll('.checks input:checked'), function (i) { return i.value; });
        shownN = PAGE; close(); render(); scrollList();
      };
      $('fclr').onclick = function () { F.min = ''; F.max = ''; F.stock = false; F.brands = []; shownN = PAGE; close(); render(); };
    });
  }
  function scrollList() { var h = document.querySelector('.list-head'); if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 140); }

  // ---------- help pages ----------
  var PAGE_TITLES = { how: 'কীভাবে অর্ডার করবেন', ret: 'রিটার্ন পলিসি', terms: 'শর্তাবলি', priv: 'প্রাইভেসি পলিসি', pts: 'পয়েন্ট পলিসি' };
  function pageText(k) {
    if (k === 'pts' && !S.pages.pts) return 'অ্যাকাউন্ট খুলে (অর্ডারের সময় ৪ সংখ্যার পিন দিয়ে) অর্ডার করলে পয়েন্ট জমা হয়।\n- প্রতি ' + bn(S.points_per_taka) + ' টাকার কেনাকাটায় ১ পয়েন্ট। মাল আপনার হাতে পৌঁছানোর পর পয়েন্ট যোগ হয়।\n- জমানো পয়েন্ট পরের অর্ডারে ছাড় হিসেবে ব্যবহার করা যাবে: ১ পয়েন্টে ' + bn(S.point_value) + ' টাকা।\n- বাতিল হওয়া অর্ডারে পয়েন্ট যোগ হয় না, আর সেই অর্ডারে ব্যবহার করা পয়েন্ট ফেরত আসে।';
    return S.pages[k];
  }
  function helpPage(k) { if (PAGE_TITLES[k]) sheet('<h2>' + PAGE_TITLES[k] + '</h2><div class="page">' + textHtml(pageText(k)) + '</div>'); }

  // ---------- skin quiz ----------
  var QUIZ = [
    ['মুখ ধোয়ার ২-৩ ঘণ্টা পর ত্বক কেমন লাগে?', [['তেলতেলে, চকচকে', 'oily'], ['টানটান, শুষ্ক', 'dry'], ['কপাল-নাক তেলতেলে, গাল ঠিক', 'combo'], ['স্বাভাবিক, আরাম লাগে', 'normal']]],
    ['ব্রণ কেমন হয়?', [['প্রায়ই হয়', 'acne2'], ['মাঝে মাঝে', 'acne1'], ['খুব কম', 'acne0']]],
    ['আপনার সবচেয়ে বড় চিন্তা কোনটা?', [['দাগ আর কালচে ভাব', 'spot'], ['ব্রণ', 'acne'], ['শুষ্কতা', 'dryness'], ['রোদে পোড়া', 'sun']]],
    ['নতুন কিছু লাগালে জ্বালা বা লাল হয়?', [['হ্যাঁ, প্রায়ই', 'sens'], ['মাঝে মাঝে', 'sens1'], ['না', 'sens0']]],
    ['দিনে কতক্ষণ রোদে থাকেন?', [['অনেকক্ষণ', 'sun2'], ['কিছুটা', 'sun1'], ['খুব কম', 'sun0']]]
  ];
  function quiz(step, ans) {
    step = step || 0; ans = ans || [];
    if (step >= QUIZ.length) return quizResult(ans);
    var q = QUIZ[step];
    sheet('<h2>ত্বক পরীক্ষা</h2><div class="muted">প্রশ্ন ' + bn(step + 1) + ' / ' + bn(QUIZ.length) + '</div><div class="bar"><i style="width:' + (step / QUIZ.length * 100) + '%"></i></div>' +
      '<p style="font-size:18px;font-weight:700">' + esc(q[0]) + '</p>' + q[1].map(function (o) { return '<button class="opt" data-a="' + o[1] + '">' + esc(o[0]) + '</button>'; }).join(''), function (s) {
      s.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { quiz(step + 1, ans.concat(b.dataset.a)); }; });
    });
  }
  function find(cat, words) {
    var l = items.filter(function (p) { return p.cat === cat; });
    for (var i = 0; i < (words || []).length; i++) { var w = words[i]; var hit = l.filter(function (p) { return w.test(p.name + ' ' + (p.description || '')); }); if (hit.length) return hit[0]; }
    return l[0] || null;
  }
  function quizResult(a) {
    var type = { oily: 'তৈলাক্ত', dry: 'শুষ্ক', combo: 'মিশ্র', normal: 'স্বাভাবিক' }[a[0]];
    var sens = a[3] === 'sens', acne = a[1] === 'acne2' || a[2] === 'acne';
    var concern = a[2];
    var serumWords = concern === 'spot' ? [/vitamin c|niacin|txa|bright/i] : concern === 'acne' || acne ? [/salicy|azelaic|bha|tea|cica/i] : concern === 'dryness' ? [/hyaluron|snail|essence/i] : [/niacin|vitamin/i];
    var steps = [
      ['১. মুখ ধোয়া (সকাল ও রাত)', find('wash', acne ? [/salicy|bha|low ph/i] : sens ? [/gentle|low ph|rice/i] : [/rice|low ph/i])],
      ['২. টোনার', find('toner', [/rice|heartleaf|cica/i])],
      ['৩. সিরাম', find('serum', serumWords)],
      ['৪. ময়েশ্চারাইজার ক্রিম', find('cream', a[0] === 'dry' || concern === 'dryness' ? [/ceramide|cream/i] : [/gel|light|cica/i])],
      ['৫. সানস্ক্রিন (সকালে)', find('sun', [/aqua|water|fit/i])]
    ];
    var note = (sens ? 'আপনার ত্বক সংবেদনশীল, তাই নতুন পণ্য আগে অল্প জায়গায় লাগিয়ে দেখুন। ' : '') +
      (a[4] === 'sun2' || concern === 'sun' ? 'রোদে বেশি থাকেন, তাই প্রতি ২-৩ ঘণ্টা পর সানস্ক্রিন আবার লাগান। ' : '') +
      (acne ? 'ব্রণে হাত দেবেন না, আর বালিশের কভার প্রায়ই বদলান। ' : '');
    var recs = steps.filter(function (s) { return s[1]; });
    sheet('<h2>আপনার ত্বক: ' + type + '</h2><p>' + esc(note || 'নিয়ম করে সকাল-রাত এই রুটিন মানুন।') + '</p>' +
      '<ol class="routine" style="padding-left:0;list-style:none">' + steps.map(function (s) {
        return '<li><b>' + s[0] + '</b>' + (s[1] ? '<div class="cline" style="border:0"><img src="' + esc(img(s[1].image)) + '" alt=""><div class="grow"><div style="font-size:14px">' + esc(s[1].name) + '</div><div class="muted">' + money(s[1].price) + '</div></div><button data-add="' + s[1].id + '">যোগ</button></div>' : '<div class="muted">এই ধাপের পণ্য এখন নেই, WhatsApp-এ জিজ্ঞেস করুন</div>') + '</li>';
      }).join('') + '</ol>' +
      (recs.length ? '<button class="p wide" id="addAll">সবগুলো কার্টে যোগ করুন</button>' : '') +
      '<p class="muted">এটা সাধারণ পরামর্শ। ত্বকে সমস্যা বেশি হলে চর্মরোগ বিশেষজ্ঞ দেখান।</p>', function () {
      var aa = $('addAll'); if (aa) aa.onclick = function () { recs.forEach(function (r) { add(r[1].id, 1); }); close(); toast('রুটিনের পণ্য কার্টে যোগ হয়েছে'); };
    });
  }

  // ---------- voice search ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    $('mic').hidden = false;
    $('mic').onclick = function () {
      var r = new SR(); r.lang = 'bn-BD'; r.interimResults = false; r.maxAlternatives = 1;
      $('mic').classList.add('on'); toast('বলুন, কী খুঁজছেন…');
      r.onresult = function (e) { var t = e.results[0][0].transcript; $('q').value = t; F.q = t.trim(); shownN = PAGE; render(); scrollList(); };
      r.onerror = function () { toast('শোনা গেল না, আবার চেষ্টা করুন'); };
      r.onend = function () { $('mic').classList.remove('on'); };
      try { r.start(); } catch (e) { $('mic').classList.remove('on'); }
    };
  }

  // ---------- events ----------
  function go(where) {
    close();
    if (where === 'quiz') return quiz();
    if (where.indexOf('cat:') === 0) { F.cat = where.slice(4); F.favOnly = false; F.brand = ''; shownN = PAGE; render(); scrollList(); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button,a'); if (!t) return;
    if (t.dataset.close) return close();
    if (t.dataset.add) { add(+t.dataset.add, 1); toast('কার্টে যোগ হয়েছে'); return; }
    if (t.dataset.buy) { add(+t.dataset.buy, 1); return openCart(); }
    if (t.dataset.open) return detail(+t.dataset.open);
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.dot != null) { showSlide(+t.dataset.dot); return; }
    if (t.dataset.page) return helpPage(t.dataset.page);
    if (t.dataset.fav) { var id = +t.dataset.fav, i = fav.indexOf(id); if (i >= 0) fav.splice(i, 1); else fav.push(id); save(LS.fav, fav); render(); return; }
    if (t.dataset.quiz) return quiz();
    if (t.dataset.cat != null && t.parentNode.id === 'cats') { F.cat = t.dataset.cat; F.favOnly = false; F.brand = ''; shownN = PAGE; render(); window.scrollTo(0, 0); return; }
    if (t.dataset.brand != null) { F.brand = F.brand === t.dataset.brand ? '' : t.dataset.brand; shownN = PAGE; render(); scrollList(); return; }
  });
  $('q').addEventListener('input', function (e) { F.q = e.target.value.trim(); shownN = PAGE; render(); });
  $('sort').onchange = function (e) { F.sort = e.target.value; render(); };
  $('more').onclick = function () { shownN += PAGE; render(); };
  $('openCart').onclick = $('bCart').onclick = openCart;
  $('quizCard').onclick = function () { quiz(); };
  $('filterBtn').onclick = $('bFilter').onclick = filterSheet;
  $('bAcct').onclick = account;
  $('aboutBtn').onclick = function () { var m = $('aboutMore'); m.hidden = !m.hidden; this.textContent = m.hidden ? 'আরও পড়ুন' : 'কম দেখুন'; };
  $('bFav').onclick = function () { F.favOnly = true; F.cat = ''; F.brand = ''; shownN = PAGE; render(); window.scrollTo(0, 0); };
  $('bHome').onclick = $('goHome').onclick = function (e) { if (e) e.preventDefault(); F = { cat: '', brand: '', q: '', sort: F.sort, favOnly: false, min: '', max: '', stock: false, brands: [] }; shownN = PAGE; $('q').value = ''; render(); window.scrollTo(0, 0); };
  $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  setInterval(tick, 1000);

  items.forEach(function (p) { p.cat = catOf(p); });
  applySettings(); workBar();
  render(); drawBanner(); drawTicker();
  fetchCatalog();
  window.__shop = { add: add, cart: function () { return cart; }, items: function () { return items; }, F: F };

  // the same helper the app uses: newest version on every open, and one reload when a newer version takes over
  if ('serviceWorker' in navigator) {
    var hadOld = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadOld && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register(ROOT + 'sw.js', { scope: ROOT, updateViaCache: 'none' }).then(function (r) { return r.update(); }).catch(function () {});
  }
})();
