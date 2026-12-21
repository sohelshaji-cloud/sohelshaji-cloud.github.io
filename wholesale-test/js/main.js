import { telInput, sb, state, esc, toast, errMsg, queue, L, SUPABASE_URL, SUPABASE_KEY, normPhone, loadGeo } from './core.js';

const I = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  shop: '<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6"/>',
  order: '<path d="M6 3h12l1 18H5zM9 7v1a3 3 0 0 0 6 0V7"/>',
  box: '<path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/>',
  team: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6"/>',
  wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h9.7a1 1 0 0 0 1-.8L21 7H6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  ai: '<path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8zM19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'
};
const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;

function navFor(role) {
  const all = {
    home: ['#/', role === 'marketing' || role === 'warehouse' ? 'আজ' : 'হোম', 'home'],
    shops: ['#/shops', 'দোকান', 'shop'],
    orders: ['#/orders', 'অর্ডার', 'order'],
    web: ['#/web-orders', 'ওয়েব অর্ডার', 'cart'],
    set: ['#/settings', 'সেটিং', 'gear'],
    store: ['./', 'দোকানের পাতা', 'shop'],
    products: ['#/products', role === 'warehouse' ? 'স্টক' : 'পণ্য', 'box'],
    staff: ['#/staff', 'টিম', 'team'],
    wa: ['#/send', 'মেসেজ', 'wa'],
    acc: ['#/accounts', 'হিসাব', 'money'],
    ai: ['#/assistant', 'AI সহকারী', 'ai'],
    me: ['#/me', 'আমি', 'me']
  };
  const keys = {
    super_admin: ['home', 'shops', 'wa', 'orders', 'web', 'products', 'set', 'acc', 'ai', 'store', 'me'],
    manager: ['home', 'shops', 'orders', 'web', 'products', 'wa', 'ai', 'store', 'me'],
    marketing: ['home', 'shops', 'orders', 'products', 'store', 'me'],
    warehouse: ['home', 'orders', 'products', 'store', 'me'],
    accountant: ['home', 'orders', 'acc', 'store', 'me']
  }[role] || ['me'];
  return keys.map((k) => all[k]);
}

function layout(content) {
  const role = state.profile.role;
  const nav = navFor(role);
  const cur = '#/' + (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || '');
  const on = (h) => (h === '#/' ? cur === '#/' : cur.startsWith(h)) ? 'on' : '';
  // phone: up to 5 buttons; with more pages the 5th is "আরও", which opens every page
  const many = nav.length > 5;
  const byHref = Object.fromEntries(nav.map((n) => [n[0], n]));
  const tabs = many && byHref['#/send'] ? ['#/', '#/shops', '#/send', '#/orders'].map((h) => byHref[h]).filter(Boolean) : many ? nav.slice(0, 4) : nav;
  const moreOn = many && !tabs.some(([h]) => on(h));
  return `
  ${navigator.onLine ? '' : '<div class="offline">নেট নেই — নতুন দোকান ফোনে জমা থাকবে, নেট এলে সেভ হবে</div>'}
  <div class="shell">
    <aside class="side">
      <div class="brand"><svg class="lotus" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M32 8l3 6 6-4-2 7H25l-2-7 6 4z" fill="currentColor" stroke="none"/><path d="M32 22c4 5 4 12 0 17-4-5-4-12 0-17z"/><path d="M18 27c6 1 11 5 13 11-6 0-11-4-13-11zM46 27c-6 1-11 5-13 11 6 0 11-4 13-11z"/><path d="M10 42c7 7 14 10 22 10s15-3 22-10c-3 9-11 14-22 14S13 51 10 42z"/></svg><span>লাবণ্য<br><small style="font-size:10px;letter-spacing:2px;color:var(--mute)">LABONNO WHOLESALE</small></span></div>
      <nav class="nav">${nav.map(([h, t, ic, soon]) => `<a href="${h}" class="${on(h)}">${icon(ic)}${t}${soon ? '<span class="soon">শীঘ্রই</span>' : ''}</a>`).join('')}</nav>
    </aside>
    <main class="main" id="view">${content}</main>
  </div>
  <nav class="tabbar">${tabs.map(([h, t, ic]) => `<a href="${h}" class="${on(h)}">${icon(ic)}<span>${t}</span></a>`).join('')}${many ? `<a href="#" id="more" class="${moreOn ? 'on' : ''}">${icon('more')}<span>আরও</span></a>` : ''}</nav>`;
}

// ---------- auth screens ----------
async function fnCall(body, auth) {
  const headers = { 'Content-Type': 'application/json', apikey: SUPABASE_KEY };
  if (auth) { const { data } = await sb.auth.getSession(); headers.Authorization = 'Bearer ' + data.session.access_token; }
  const r = await fetch(SUPABASE_URL + '/functions/v1/staff', { method: 'POST', headers, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'ত্রুটি'); return j;
}
export { fnCall };

function authShell(inner) {
  return `<div class="auth"><div class="card"><div class="logo"><svg class="lotus" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="width:56px;height:56px;color:var(--brand)"><path d="M32 8l3 6 6-4-2 7H25l-2-7 6 4z" fill="currentColor" stroke="none"/><path d="M32 22c4 5 4 12 0 17-4-5-4-12 0-17z"/><path d="M18 27c6 1 11 5 13 11-6 0-11-4-13-11zM46 27c-6 1-11 5-13 11 6 0 11-4 13-11z"/><path d="M10 42c7 7 14 10 22 10s15-3 22-10c-3 9-11 14-22 14S13 51 10 42z"/></svg><div><h1 style="margin:0">লাবণ্য</h1><div class="muted small" style="letter-spacing:2px">LABONNO WHOLESALE</div></div></div>${inner}</div></div>`;
}

// forgot password: a one-time code (given by the app's helper) lets the person type a new password themselves
function showReset() {
  const app = document.getElementById('app');
  app.innerHTML = authShell(`
    <h2>নতুন পাসওয়ার্ড</h2>
    <p class="muted small">আপনাকে দেওয়া এককালীন কোড দিয়ে নিজেই নতুন পাসওয়ার্ড বসান। কোড একবারই কাজ করে।</p>
    <form id="rf">
      <div class="f"><label for="rp">মোবাইল নম্বর</label>${telInput('rp', '', 'autocomplete="username" required')}</div>
      <div class="f"><label for="rc">এককালীন কোড</label><input id="rc" autocomplete="one-time-code" autocapitalize="characters" required></div>
      <div class="f"><label for="rw">নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)</label><input id="rw" type="password" minlength="8" autocomplete="new-password" required></div>
      <div class="f"><label for="rw2">নতুন পাসওয়ার্ড আবার</label><input id="rw2" type="password" minlength="8" autocomplete="new-password" required></div>
      <button class="p wide">পাসওয়ার্ড বসান আর লগইন করুন</button><p id="re" class="err small"></p>
      <p class="small" style="text-align:center"><a href="#" id="back">← লগইনে ফিরুন</a></p>
    </form>`);
  document.getElementById('back').onclick = (e) => { e.preventDefault(); showLogin(false); };
  document.getElementById('rf').onsubmit = async (e) => {
    e.preventDefault(); const b = e.submitter; b.disabled = true;
    const $ = (id) => document.getElementById(id), phone = normPhone($('rp').value), pw = $('rw').value;
    try {
      if (!phone) throw new Error('সঠিক মোবাইল নম্বর দিন');
      if (pw !== $('rw2').value) throw new Error('দুইবার একই পাসওয়ার্ড লিখুন');
      const { data, error } = await sb.rpc('reset_password_with_code', { p_phone: phone, p_code: $('rc').value, p_password: pw });
      if (error) throw error;
      if (data?.error === 'short') throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন');
      if (data?.error === 'locked') throw new Error('অনেকবার ভুল কোড দেওয়া হয়েছে। নতুন কোড লাগবে।');
      if (data?.error) throw new Error('নম্বর বা কোড মেলেনি, অথবা কোডের সময় শেষ');
      const r = await sb.auth.signInWithPassword({ email: `${phone}@staff.kcw`, password: pw });
      if (r.error) throw r.error;
    } catch (x) { $('re').textContent = errMsg(x); b.disabled = false; }
  };
}

async function showLogin(setup) {
  const app = document.getElementById('app');
  // show the login form at once; only if the owner account was never made, switch to setup
  if (setup === undefined) fnCall({ action: 'bootstrap_status' }).then((r) => { if (r.needs_setup && !state.user) showLogin(true); }).catch(() => {});
  const needsSetup = !!setup;
  if (needsSetup) {
    app.innerHTML = authShell(`
      <h2>প্রথমবার সেটআপ</h2>
      <p class="muted small">এখনো কোনো Super Admin নেই। আপনার নম্বর আর পাসওয়ার্ড দিয়ে মালিকের অ্যাকাউন্ট তৈরি করুন। এটা শুধু একবারই করা যায়।</p>
      <form id="f">
        <div class="f"><label for="n">আপনার নাম</label><input id="n" required></div>
        <div class="f"><label for="p">মোবাইল নম্বর (লগইন)</label>${telInput('p', '', 'required')}</div>
        <div class="f"><label for="w">পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)</label><input id="w" type="password" minlength="8" required></div>
        <button class="p wide">মালিকের অ্যাকাউন্ট তৈরি করুন</button><p id="e" class="err small"></p>
      </form>`);
    document.getElementById('f').onsubmit = async (e) => {
      e.preventDefault(); const b = e.submitter; b.disabled = true;
      const phone = normPhone(document.getElementById('p').value);
      try {
        if (!phone) throw new Error('সঠিক মোবাইল নম্বর দিন');
        await fnCall({ action: 'bootstrap', phone, password: document.getElementById('w').value, full_name: document.getElementById('n').value });
        const { error } = await sb.auth.signInWithPassword({ email: `${phone}@staff.kcw`, password: document.getElementById('w').value });
        if (error) throw error;
      } catch (x) { document.getElementById('e').textContent = errMsg(x); b.disabled = false; }
    };
    return;
  }
  app.innerHTML = authShell(`
    <form id="f">
      <div class="f"><label for="p">মোবাইল নম্বর</label>${telInput('p', '', 'autocomplete="username" required')}</div>
      <div class="f"><label for="w">পাসওয়ার্ড</label><input id="w" type="password" autocomplete="current-password" required></div>
      <button class="p wide">লগইন</button><p id="e" class="err small"></p>
      <p class="muted small">অ্যাকাউন্ট নেই? মালিকের কাছ থেকে নম্বর আর পাসওয়ার্ড নিন।</p>
      <p class="small" style="text-align:center"><a href="#" id="forgot">পাসওয়ার্ড ভুলে গেছি</a></p>
      <p class="small" style="text-align:center"><a href="shop/">← কাস্টমারদের দোকানের পাতা</a></p>
    </form>`);
  document.getElementById('forgot').onclick = (e) => { e.preventDefault(); showReset(); };
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault(); const b = e.submitter; b.disabled = true;
    const phone = normPhone(document.getElementById('p').value);
    const { error } = await sb.auth.signInWithPassword({ email: `${phone}@staff.kcw`, password: document.getElementById('w').value });
    if (error) { document.getElementById('e').textContent = phone ? errMsg(error) : 'সঠিক মোবাইল নম্বর দিন'; b.disabled = false; }
  };
}

// ---------- router ----------
const routes = [
  [/^$/, () => import('./views/home.js').then((m) => m.home())],
  [/^shops$/, () => import('./views/shops.js').then((m) => m.list())],
  [/^shops\/areas$/, () => import('./views/shops.js').then((m) => m.areas())],
  [/^shops\/new$/, () => import('./views/shops.js').then((m) => m.form())],
  [/^shops\/(\d+)\/edit$/, (id) => import('./views/shops.js').then((m) => m.form(+id))],
  [/^shops\/(\d+)$/, (id) => import('./views/shops.js').then((m) => m.detail(+id))],
  [/^orders$/, () => import('./views/orders.js').then((m) => m.list())],
  [/^orders\/new$/, () => import('./views/orders.js').then((m) => m.create())],
  [/^orders\/(\d+)$/, (id) => import('./views/orders.js').then((m) => m.detail(+id))],
  [/^products$/, () => import('./views/products.js').then((m) => m.list())],
  [/^products\/other$/, () => import('./views/products.js').then((m) => m.list('other'))],
  [/^products\/new$/, () => import('./views/products.js').then((m) => m.form())],
  [/^products\/(\d+)$/, (id) => import('./views/products.js').then((m) => m.form(+id))],
  [/^staff$/, () => import('./views/staff.js').then((m) => m.list())],
  [/^me$/, () => import('./views/me.js').then((m) => m.me())],
  [/^accounts$/, () => import('./views/accounts.js').then((m) => m.accounts())],
  [/^whatsapp$/, () => import('./views/whatsapp.js').then((m) => m.whatsapp())],
  [/^send$/, () => import('./views/send.js').then((m) => m.send())],
  [/^assistant$/, () => import('./views/assistant.js').then((m) => m.assistant())],
  [/^pricing$/, () => import('./views/pricing.js').then((m) => m.pricing())],
  [/^web-orders$/, () => import('./views/weborders.js').then((m) => m.weborders())],
  [/^settings$/, () => import('./views/settings.js').then((m) => m.settings())],
  [/^(start|login)$/, () => import('./views/home.js').then((m) => m.home())]
];

function soon(k) {
  const t = k === 'whatsapp'
    ? ['WhatsApp Marketing', 'এই অংশে Campaign, Audience বাছাই, Preview আর Inbox থাকবে। মেটার WhatsApp Business অ্যাকাউন্ট যাচাই হলে চালু করা হবে। Database-এ এর সব টেবিল আর Audience হিসাবের নিয়ম তৈরি হয়ে আছে।']
    : ['হিসাব (Accounting)', 'এই অংশে খরচ, Courier COD মিলানো, বাকির খাতা, কমিশন আর লাভ-ক্ষতি থাকবে। Database-এ এর টেবিল তৈরি হয়ে আছে; স্ক্রিন পরের ধাপে আসবে।'];
  return `<div class="top"><h1>${t[0]}</h1></div><div class="card"><span class="chip warn">শীঘ্রই আসছে</span><p>${t[1]}</p></div>`;
}

// ---- speed: keep the frame, show the last copy of a page at once, then refresh it ----
const pageKey = (path) => `kcw-test-page:${state.user?.id}:${path}`;
let renderNo = 0, shownPath = null;
function savePage() {
  const v = document.getElementById('view');
  if (v && shownPath != null && !v.classList.contains('stale')) { try { localStorage.setItem(pageKey(shownPath), v.innerHTML); } catch {} }
}
function bindMore() {
  const mb = document.getElementById('more');
  if (mb) mb.onclick = (e) => {
    e.preventDefault();
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="sheet"><h2>সব পাতা</h2><div class="list">${navFor(state.profile.role).map(([h, t, ic]) => `<a class="item" href="${h}">${icon(ic)}<span class="grow t">${t}</span></a>`).join('')}</div></div>`;
    m.hidden = false; m.onclick = (ev) => { if (ev.target === m || ev.target.closest('a')) { m.hidden = true; m.innerHTML = ''; } };
  };
}
export async function render() {
  if (!state.profile) return;
  const no = ++renderNo;
  const path = location.hash.replace(/^#\/?/, '').split('?')[0];
  savePage();
  // frame: build once; afterwards only move the highlighted menu item
  if (!document.getElementById('view') || document.body.dataset.role !== state.profile.role || document.body.dataset.online !== String(navigator.onLine)) {
    document.getElementById('app').innerHTML = layout('');
    document.body.dataset.role = state.profile.role; document.body.dataset.online = String(navigator.onLine);
    bindMore();
  } else {
    const cur = '#/' + (path.split('/')[0] || '');
    document.querySelectorAll('.nav a, .tabbar a[href^="#/"]').forEach((a) => { const h = a.getAttribute('href'); a.classList.toggle('on', h === '#/' ? cur === '#/' : cur.startsWith(h)); });
  }
  const view = document.getElementById('view');
  let cached = null; try { cached = localStorage.getItem(pageKey(path)); } catch {}
  view.innerHTML = cached || '<div class="empty">লোড হচ্ছে…</div>';
  view.classList.toggle('stale', !!cached);
  shownPath = null;
  window.scrollTo(0, 0);
  for (const [re, fn] of routes) {
    const m = path.match(re);
    if (m) {
      // views write into #view themselves; a newer navigation wins
      try {
        const html = await fn(...m.slice(1));
        if (no !== renderNo) return;
        if (typeof html === 'string') view.innerHTML = html;
      } catch (e) { if (no !== renderNo) return; console.error(e); view.innerHTML = `<div class="card err">${esc(errMsg(e))}</div>`; }
      view.classList.remove('stale'); shownPath = path;
      return;
    }
  }
  view.classList.remove('stale');
  view.innerHTML = '<div class="empty">পাতা পাওয়া যায়নি</div>';
}

async function boot() {
  const { data } = await sb.auth.getSession();
  await onSession(data.session);
  sb.auth.onAuthStateChange((_e, s) => { if ((s?.user?.id || null) !== (state.user?.id || null)) onSession(s); });
}
async function onSession(session) {
  state.user = session?.user || null; state.profile = null;
  if (!state.user) {
    try { Object.keys(localStorage).filter((k) => k.startsWith('kcw-page:') || k.startsWith('kcw-test-page:') || k.startsWith('kcw-prof:')).forEach((k) => localStorage.removeItem(k)); } catch {}
    return showLogin();
  }
  // open at once with the profile saved last time, then check it in the background
  const pk = 'kcw-prof:' + state.user.id;
  let saved = null; try { saved = JSON.parse(localStorage.getItem(pk) || 'null'); } catch {}
  if (saved?.active) { state.profile = saved; render(); }
  const { data: p, error } = await sb.from('profiles').select('*').eq('id', state.user.id).single();
  if (error && saved?.active && /fetch|network/i.test(error.message || '')) { queue.flush(); return; } // offline: keep going
  if (error || !p) { state.profile = null; document.getElementById('app').innerHTML = authShell(`<p class="err">${esc(errMsg(error || 'প্রোফাইল পাওয়া যায়নি'))}</p><button id="lo" class="wide">লগআউট</button>`); document.getElementById('lo').onclick = () => sb.auth.signOut(); return; }
  if (!p.active) { state.profile = null; try { localStorage.removeItem(pk); } catch {} document.getElementById('app').innerHTML = authShell(`<p>আপনার অ্যাকাউন্ট এখনো চালু করা হয়নি। মালিককে জানান।</p><button id="lo" class="wide">লগআউট</button>`); document.getElementById('lo').onclick = () => sb.auth.signOut(); return; }
  try { localStorage.setItem(pk, JSON.stringify(p)); } catch {}
  if (/^#\/(login|start)?$/.test(location.hash) && location.hash !== '#/') { location.replace(location.pathname + location.search); return; }
  const changed = !saved || saved.role !== p.role || saved.full_name !== p.full_name;
  state.profile = p;
  loadGeo().catch(() => {});
  queue.flush();
  if (changed) render();
  // fetch every page's code in the background so later taps open without waiting
  const warm = () => ['home', 'shops', 'orders', 'products', 'me', ...(['super_admin', 'manager', 'accountant'].includes(p.role) ? ['accounts', 'send', 'staff', 'assistant', 'pricing', 'weborders', 'settings'] : [])].forEach((v) => import(`./views/${v}.js`).catch(() => {}));
  if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 3000 }); else setTimeout(warm, 1500);
}

window.addEventListener('hashchange', render);
window.addEventListener('online', () => { queue.flush(); render(); });
window.addEventListener('offline', render);
if ('serviceWorker' in navigator) {
  // when a newer version takes over, reload once so the whole page is the new version (never half old, half new)
  const hadOld = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadOld && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
}
boot();
