// Labanya public shop page: no login, one small database call, last copy shown at once from this phone.
(function () {
  'use strict';
  var API = 'https://hazdusgbfnvpsaxecmbw.supabase.co/rest/v1/rpc/public_catalog';
  var KEY = 'sb_publishable_at3nf6HEyBYtFFcV5NWsIQ_P14vaBfj'; // public key, only reads the open catalog
  var WA = '821021755690'; // the WhatsApp number shown on the old shop site
  var MEDIA = 'https://hazdusgbfnvpsaxecmbw.supabase.co/storage/v1/object/public/product-media/';
  var LS = { cat: 'lbs-test-catalog', cart: 'lbs-test-cart', fav: 'lbs-test-fav', form: 'lbs-test-form' };

  var BN = '০১২৩৪৫৬৭৮৯';
  var bn = function (v) { return String(v == null ? '' : v).replace(/\d/g, function (d) { return BN[d]; }); };
  var money = function (v) { return bn(Math.round(+v || 0).toLocaleString('en-IN')) + '৳'; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var load = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var save = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } };
  var waLink = function (text) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text); };
  var img = function (p) { return !p ? '' : /^https?:\/\//.test(p) ? p : MEDIA + p; };
  var tt;
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); }, 2200); }

  // category from the product name (the database keeps no category)
  var CATS = [
    ['serum', 'সিরাম ও এসেন্স', /serum|essence|ampoule|booster|shot/i],
    ['sun', 'সানস্ক্রিন', /sun|spf|uv/i],
    ['wash', 'ফেসওয়াশ', /cleans|foam|wash/i],
    ['toner', 'টোনার', /toner/i],
    ['cream', 'ক্রিম', /cream|moistur|lotion|gel/i]
  ];
  var catOf = function (p) { for (var i = 0; i < CATS.length; i++) if (CATS[i][2].test(p.name)) return CATS[i][0]; return 'other'; };
  var TIPS = ['ব্রণ খুঁটবেন না, দাগ গভীর হয়ে যায়।', 'রোদে বের হওয়ার ১৫ মিনিট আগে সানস্ক্রিন লাগান।', 'রাতে ঘুমানোর আগে মুখ পরিষ্কার করে নিন।', 'নতুন পণ্য আগে কানের পেছনে একটু লাগিয়ে দেখুন।', 'দিনে ৮ গ্লাস পানি ত্বকের জন্যও ভালো।', 'ভিটামিন সি সকালে, রেটিনল রাতে লাগানো ভালো।', 'বালিশের কভার সপ্তাহে একবার বদলান।'];

  var items = load(LS.cat, []), cart = load(LS.cart, {}), fav = load(LS.fav, []);
  var F = { cat: '', brand: '', q: '', sort: '', favOnly: false };

  // ---------- data ----------
  function fetchCatalog() {
    return fetch(API, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { items = (d || []).map(function (p) { p.cat = catOf(p); return p; }); save(LS.cat, items); render(); })
      .catch(function () { if (!items.length) $('grid').innerHTML = '<div class="empty">পণ্য আনা গেল না। নেট দেখে আবার খুলুন।</div>'; });
  }
  var byId = function (id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; };

  // ---------- list ----------
  function shown() {
    var q = F.q.toLowerCase();
    var l = items.filter(function (p) {
      return (!F.cat || p.cat === F.cat) && (!F.brand || p.brand === F.brand) && (!F.favOnly || fav.indexOf(p.id) >= 0) &&
        (!q || (p.name + ' ' + (p.brand || '') + ' ' + (p.description || '') + ' ' + catName(p.cat)).toLowerCase().indexOf(q) >= 0);
    });
    if (F.sort === 'lo') l.sort(function (a, b) { return a.price - b.price; });
    if (F.sort === 'hi') l.sort(function (a, b) { return b.price - a.price; });
    if (F.sort === 'az') l.sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (F.sort === 'stock') l.sort(function (a, b) { return (b.in_stock ? 1 : 0) - (a.in_stock ? 1 : 0); });
    return l;
  }
  function catName(k) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === k) return CATS[i][1]; return 'অন্যান্য'; }
  function card(p) {
    var on = fav.indexOf(p.id) >= 0;
    return '<article class="card"><button class="fav" data-fav="' + p.id + '" aria-label="পছন্দের তালিকায়">' + (on ? '♥' : '♡') + '</button>' +
      '<button class="img" data-open="' + p.id + '" aria-label="' + esc(p.name) + ' বিস্তারিত">' + (p.image ? '<img loading="lazy" decoding="async" src="' + esc(img(p.image)) + '" alt="' + esc(p.name) + '" width="300" height="300">' : '') + '</button>' +
      '<div class="body"><div class="br">' + esc([p.brand, p.size].filter(Boolean).join(' · ')) + '</div>' +
      '<button class="nm" data-open="' + p.id + '">' + esc(p.name) + '</button>' +
      '<div class="pr">' + money(p.price) + '</div>' +
      '<div class="st' + (p.in_stock ? ' ok' : '') + '">' + (p.in_stock ? '✓ স্টকে আছে' : 'স্টক জানতে মেসেজ দিন') + '</div>' +
      '<button class="add" data-add="' + p.id + '">কার্টে যোগ</button></div></article>';
  }
  function render() {
    var cats = CATS.filter(function (c) { return items.some(function (p) { return p.cat === c[0]; }); });
    if (items.some(function (p) { return p.cat === 'other'; })) cats.push(['other', 'অন্যান্য']);
    $('cats').innerHTML = '<button data-quiz="1">✨ ত্বক পরীক্ষা</button><button data-cat="" class="' + (!F.cat && !F.favOnly ? 'on' : '') + '">সব</button>' +
      cats.map(function (c) { return '<button data-cat="' + c[0] + '" class="' + (F.cat === c[0] ? 'on' : '') + '">' + c[1] + '</button>'; }).join('');
    var brands = {}; items.forEach(function (p) { if (p.brand) brands[p.brand] = (brands[p.brand] || 0) + 1; });
    $('brands').innerHTML = Object.keys(brands).sort().map(function (b) { return '<button data-brand="' + esc(b) + '" class="' + (F.brand === b ? 'on' : '') + '">' + esc(b) + ' ' + bn(brands[b]) + '</button>'; }).join('');
    var l = shown();
    $('listTitle').textContent = (F.favOnly ? 'পছন্দের পণ্য' : F.cat ? catName(F.cat) : F.brand ? F.brand : F.q ? 'খোঁজার ফল' : 'সব পণ্য') + ' (' + bn(l.length) + ')';
    $('grid').innerHTML = l.length ? l.map(card).join('') : '<div class="empty">' + (items.length ? (F.favOnly ? 'পছন্দের তালিকা খালি। পণ্যের ♡ চাপুন।' : 'কিছু পাওয়া যায়নি') : 'লোড হচ্ছে…') + '</div>';
    $('homeTop').hidden = !!(F.cat || F.brand || F.q || F.favOnly);
    drawPick(); counts();
  }
  function drawPick() {
    var day = Math.floor((Date.now() + 6 * 36e5) / 864e5); // changes at midnight Bangladesh time
    $('tip').textContent = '💡 আজকের টিপ: ' + TIPS[day % TIPS.length];
    if (!items.length) { $('pick').innerHTML = ''; return; }
    var p = items[day % items.length];
    $('pick').innerHTML = '<div class="pick">' + (p.image ? '<img src="' + esc(img(p.image)) + '" alt="" loading="lazy">' : '') + '<div><span class="tag">⭐ আজকের বাছাই</span><div style="font-weight:700;margin:4px 0">' + esc(p.name) + '</div><div class="pr" style="color:var(--brand);font-weight:700">' + money(p.price) + '</div><button class="p" data-add="' + p.id + '" style="margin-top:6px">কার্টে যোগ</button></div></div>';
  }
  function counts() {
    var n = 0; Object.keys(cart).forEach(function (k) { n += cart[k]; });
    $('cartN').textContent = bn(n); $('cartN2').textContent = bn(n); $('favN').textContent = bn(fav.length);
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
    s.innerHTML = '<button class="x" data-close="1" aria-label="বন্ধ">✕</button>' + html;
    bg.hidden = false; document.body.style.overflow = 'hidden';
    if (mount) mount(s);
  }
  function close() { $('sheet').hidden = true; document.body.style.overflow = ''; }

  function detail(id) {
    var p = byId(id); if (!p) return;
    var q = 1;
    sheet((p.image ? '<img class="big" src="' + esc(img(p.image)) + '" alt="' + esc(p.name) + '">' : '') +
      '<h2>' + esc(p.name) + '</h2><div class="muted">' + esc([p.brand, p.size, catName(p.cat)].filter(Boolean).join(' · ')) + '</div>' +
      '<div style="font-size:24px;font-weight:700;color:var(--brand);margin:6px 0">' + money(p.price) + '</div>' +
      '<div class="muted">' + (p.in_stock ? '✓ স্টকে আছে' : 'স্টক জানতে মেসেজ দিন') + '</div>' +
      (p.description ? '<p>' + esc(p.description) + '</p>' : '') +
      '<div class="qty" style="margin:10px 0"><button data-q="-1">−</button><b id="dq">১</b><button data-q="1">+</button></div>' +
      '<button class="p wide" id="dAdd">কার্টে যোগ করুন</button>' +
      '<a class="btn wa wide" style="display:block" target="_blank" rel="noopener" href="' + waLink('আসসালামু আলাইকুম, ' + p.name + ' (' + (p.size || '') + ') সম্পর্কে জানতে চাই।') + '">WhatsApp-এ জিজ্ঞেস করুন</a>' +
      '<p class="muted">৬ পিস বা বেশি নিলে পাইকারি দাম, WhatsApp-এ জানুন।</p>', function (s) {
      s.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { q = Math.max(1, q + +b.dataset.q); $('dq').textContent = bn(q); }; });
      $('dAdd').onclick = function () { add(p.id, q); close(); toast('কার্টে যোগ হয়েছে'); };
    });
  }

  function openCart() {
    var lines = cartLines(), f = load(LS.form, {});
    if (!lines.length) { sheet('<h2>কার্ট</h2><div class="empty">কার্ট খালি। পণ্যের নিচে “কার্টে যোগ” চাপুন।</div><button class="p wide" data-close="1">পণ্য দেখুন</button>'); return; }
    sheet('<h2>কার্ট</h2>' + lines.map(function (x) {
      return '<div class="cline">' + (x.p.image ? '<img src="' + esc(img(x.p.image)) + '" alt="">' : '') + '<div class="grow"><div style="font-weight:600;font-size:14px">' + esc(x.p.name) + '</div><div class="muted">' + money(x.p.price) + ' × ' + bn(x.q) + ' = <b>' + money(x.p.price * x.q) + '</b></div></div>' +
        '<div class="qty"><button data-cq="' + x.p.id + '" data-d="-1" aria-label="কমান">−</button><b>' + bn(x.q) + '</b><button data-cq="' + x.p.id + '" data-d="1" aria-label="বাড়ান">+</button></div></div>';
    }).join('') +
      '<p style="font-size:19px;margin:10px 0"><b>মোট: ' + money(total()) + '</b> <span class="muted">(ডেলিভারি চার্জ আলাদা)</span></p>' +
      (lines.some(function (x) { return x.q >= 6; }) ? '<p class="muted">৬ পিস বা বেশি নিচ্ছেন, পাইকারি দামের কথা অর্ডারে লিখে দেওয়া হবে।</p>' : '') +
      '<h2 style="margin-top:12px">অর্ডারের তথ্য</h2>' +
      '<div class="f"><label for="on">আপনার নাম</label><input id="on" value="' + esc(f.name || '') + '" autocomplete="name"></div>' +
      '<div class="f"><label for="op">মোবাইল নম্বর</label><input id="op" inputmode="tel" value="' + esc(f.phone || '') + '" placeholder="01XXXXXXXXX" autocomplete="tel"></div>' +
      '<div class="f"><label for="oa">পুরো ঠিকানা (জেলা, থানা সহ)</label><textarea id="oa" rows="2" autocomplete="street-address">' + esc(f.addr || '') + '</textarea></div>' +
      '<div class="f"><label>টাকা কীভাবে দেবেন</label><div class="seg" id="opay"><button data-v="ক্যাশ অন ডেলিভারি" class="on">ক্যাশ অন ডেলিভারি</button><button data-v="বিকাশ">বিকাশ</button><button data-v="নগদ">নগদ</button></div></div>' +
      '<p id="oe" style="color:#b3261e"></p>' +
      '<a class="btn wa wide" style="display:block" id="oGo" target="_blank" rel="noopener" href="#">WhatsApp-এ অর্ডার পাঠান</a>' +
      '<p class="muted">WhatsApp খুললে Send চাপুন। আমরা ফোন করে অর্ডার নিশ্চিত করব।</p>', function (s) {
      s.querySelectorAll('[data-cq]').forEach(function (b) { b.onclick = function () { add(+b.dataset.cq, +b.dataset.d); openCart(); }; });
      var pay = 'ক্যাশ অন ডেলিভারি';
      $('opay').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; pay = b.dataset.v; $('opay').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); };
      $('oGo').onclick = function (e) {
        var name = $('on').value.trim(), phone = $('op').value.trim(), addr = $('oa').value.trim();
        var digits = phone.replace(/[০-৯]/g, function (c) { return BN.indexOf(c); }).replace(/\D/g, '').replace(/^880/, '0');
        if (!name || !/^01[3-9]\d{8}$/.test(digits) || !addr) { e.preventDefault(); $('oe').textContent = 'নাম, সঠিক মোবাইল নম্বর (01 দিয়ে শুরু, ১১ সংখ্যা) আর ঠিকানা লিখুন।'; return; }
        save(LS.form, { name: name, phone: phone, addr: addr });
        var L = cartLines();
        var text = 'আসসালামু আলাইকুম, লাবণ্য কসমেটিকসে অর্ডার করতে চাই।\n\n' +
          L.map(function (x, i) { return (i + 1) + '. ' + x.p.name + (x.p.size ? ' (' + x.p.size + ')' : '') + ' × ' + x.q + ' = ' + Math.round(x.p.price * x.q) + '৳'; }).join('\n') +
          '\n\nমোট: ' + Math.round(total()) + '৳ (ডেলিভারি চার্জ আলাদা)' +
          (L.some(function (x) { return x.q >= 6; }) ? '\nপাইকারি দাম জানতে চাই।' : '') +
          '\n\nনাম: ' + name + '\nমোবাইল: ' + digits + '\nঠিকানা: ' + addr + '\nপেমেন্ট: ' + pay;
        this.href = waLink(text);
        setTimeout(function () { cart = {}; save(LS.cart, cart); counts(); close(); toast('WhatsApp-এ Send চাপুন'); }, 600);
      };
    });
  }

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
      '<p class="muted">এটা সাধারণ পরামর্শ। ত্বকে সমস্যা বেশি হলে চর্মরোগ বিশেষজ্ঞ দেখান।</p>', function (s) {
      var aa = $('addAll'); if (aa) aa.onclick = function () { recs.forEach(function (r) { add(r[1].id, 1); }); close(); toast('রুটিনের পণ্য কার্টে যোগ হয়েছে'); };
    });
  }

  // ---------- events ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button,a'); if (!t) { if (e.target === $('sheet')) close(); return; }
    if (t.dataset.close) return close();
    if (t.dataset.add) { add(+t.dataset.add, 1); toast('কার্টে যোগ হয়েছে'); return; }
    if (t.dataset.open) return detail(+t.dataset.open);
    if (t.dataset.fav) { var id = +t.dataset.fav, i = fav.indexOf(id); if (i >= 0) fav.splice(i, 1); else fav.push(id); save(LS.fav, fav); render(); return; }
    if (t.dataset.quiz) return quiz();
    if (t.dataset.cat != null && t.parentNode.id === 'cats') { F.cat = t.dataset.cat; F.favOnly = false; F.brand = ''; render(); window.scrollTo(0, 0); return; }
    if (t.dataset.brand != null) { F.brand = F.brand === t.dataset.brand ? '' : t.dataset.brand; render(); return; }
  });
  $('q').addEventListener('input', function (e) { F.q = e.target.value.trim(); render(); });
  $('sort').onchange = function (e) { F.sort = e.target.value; render(); };
  $('openCart').onclick = $('bCart').onclick = openCart;
  $('quizCard').onclick = $('bQuiz').onclick = function () { quiz(); };
  $('bFav').onclick = function () { F.favOnly = true; F.cat = ''; F.brand = ''; render(); window.scrollTo(0, 0); };
  $('bHome').onclick = $('goHome').onclick = function (e) { if (e) e.preventDefault(); F = { cat: '', brand: '', q: '', sort: F.sort, favOnly: false }; $('q').value = ''; render(); window.scrollTo(0, 0); };
  $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  $('waFloat').href = waLink('আসসালামু আলাইকুম, লাবণ্য কসমেটিকস সম্পর্কে জানতে চাই।');
  $('wsBtn').href = waLink('আসসালামু আলাইকুম, আমি দোকানদার/রিসেলার। লাবণ্য কসমেটিকসের পাইকারি দামের তালিকা চাই।');

  items.forEach(function (p) { p.cat = catOf(p); });
  render();
  fetchCatalog();
  window.__shop = { add: add, cart: function () { return cart; }, items: function () { return items; } };
})();
