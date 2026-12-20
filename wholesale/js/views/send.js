// Simple message sending: pick shops by district / upazila / one by one, write once,
// then send from the owner's own WhatsApp, one tap per shop. Progress is kept on this phone.
import { sb, bn, esc, toast, errMsg, can, loadGeo, geoName, showPhone, confirmBox } from '../core.js';

const V = () => document.getElementById('view');
const MAX = 250;
const KEY = 'kcw-send';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const save = (s) => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* ignore */ } };
const digits = (p) => String(p || '').replace(/\D/g, '');
const OPTOUT = 'আর মেসেজ না চাইলে STOP লিখে পাঠান।';
const SAFE_DAY = 50; // new numbers per day that is usually safe from one WhatsApp
const fill = (text, shop, optout) => text.replace(/\{নাম\}/g, shop.name || '').replace(/\{মালিক\}/g, shop.owner_name || shop.name || '') + (optout ? '\n\n' + OPTOUT : '');
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };
// shops messaged in the last N days, and how many were sent today
async function recentSends(days = 7) {
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const { data } = await sb.from('shop_interactions').select('shop_id,created_at').eq('kind', 'whatsapp').gte('created_at', since).limit(10000);
  const ids = new Set(), t0 = dayStart(); let today = 0;
  (data || []).forEach((r) => { ids.add(r.shop_id); if (r.created_at >= t0) today++; });
  return { ids, today };
}
const vcf = (list) => list.map((s) => `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:${(s.name || '').replace(/[,;\n]/g, ' ')} (দোকান)\r\nTEL;TYPE=CELL:+${digits(s.whatsapp)}\r\nEND:VCARD`).join('\r\n');

const TEMPLATES = [
  ['পরিচিতি', 'আসসালামু আলাইকুম {নাম}, লাবণ্য কসমেটিকস থেকে লিখছি। কোরিয়া থেকে সরাসরি আসল স্কিনকেয়ার পণ্য পাইকারি দামে দিচ্ছি। কোন পণ্য লাগবে জানালে দামের তালিকা পাঠিয়ে দেব ইনশাআল্লাহ।'],
  ['নতুন পণ্য', 'আসসালামু আলাইকুম {নাম}, নতুন কোরিয়ান স্কিনকেয়ার পণ্য এসেছে। পাইকারি দাম জানতে চাইলে এই নম্বরে মেসেজ দিন, তালিকা পাঠিয়ে দিচ্ছি।'],
  ['দামের তালিকা', 'আসসালামু আলাইকুম {নাম}, পাইকারি দামের নতুন তালিকা তৈরি। কোন পণ্যগুলোর দাম জানতে চান লিখুন, সাথে সাথে পাঠিয়ে দেব।'],
  ['ফলো-আপ', 'আসসালামু আলাইকুম {নাম}, আগের মেসেজের ব্যাপারে জানতে চাচ্ছিলাম — পণ্য লাগলে জানাবেন, আপনার জন্য আলাদা করে রাখতে পারব ইনশাআল্লাহ।'],
  ['অর্ডার নিশ্চিত', 'আসসালামু আলাইকুম {নাম}, আপনার অর্ডার নিশ্চিত হয়েছে। মাল পাঠানোর পর জানিয়ে দেব ইনশাআল্লাহ। ধন্যবাদ।']
];
let SEL = new Set();
let draftText = '';

export async function send() {
  if (!can('super_admin', 'manager')) { V().innerHTML = '<div class="card">অনুমতি নেই</div>'; return; }
  const job = load();
  if (job && job.idx < job.queue.length) return runner(job);
  await picker();
}

// ---------- step 1 + 2: who and what ----------
async function picker() {
  const geo = await loadGeo();
  V().innerHTML = `<div class="top"><h1>মেসেজ পাঠান</h1><a class="btn" href="#/whatsapp">উন্নত (Meta)</a></div><div class="empty">লোড হচ্ছে…</div>`;
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('shops')
      .select('id,name,owner_name,whatsapp,division_id,district_id,upazila_id,market_id,address,opted_out,whatsapp_state,interest_level,markets(name)')
      .is('deleted_at', null).order('name').range(from, from + 999);
    if (error) { V().innerHTML = `<div class="card err">${esc(errMsg(error))}</div>`; return; }
    all.push(...data); if (data.length < 1000) break;
  }
  const ok = all.filter((s) => !s.opted_out && s.whatsapp_state !== 'invalid' && s.whatsapp);
  const recent = await recentSends(7);
  ok.forEach((s) => { s._div = s.division_id || geo.dis.find((d) => d.id === s.district_id)?.division_id || null; });
  const byId = new Map(ok.map((s) => [s.id, s]));
  SEL = new Set([...SEL].filter((id) => byId.has(id)));
  const F = { div: '', dis: '', upa: '', mkt: '', interest: '', q: '', fresh: true };
  const place = (s) => [s.markets?.name, s.address, geoName('upa', s.upazila_id), geoName('dis', s.district_id)].filter(Boolean).join(', ');
  const filtered = () => ok.filter((s) =>
    (!F.div || String(s._div || '') === F.div) &&
    (!F.dis || String(s.district_id || '') === F.dis) &&
    (!F.upa || String(s.upazila_id || '') === F.upa) &&
    (!F.mkt || String(s.market_id || '') === F.mkt) &&
    (!F.interest || s.interest_level === F.interest) &&
    (!F.fresh || !recent.ids.has(s.id)) &&
    (!F.q || (s.name + ' ' + (s.owner_name || '') + ' ' + place(s)).toLowerCase().includes(F.q)));
  // options only for places that actually have shops, with counts
  const opts = (key, rows, label) => {
    const counts = {};
    rows.forEach((s) => { const v = s[key]; if (v) counts[v] = (counts[v] || 0) + 1; });
    return Object.entries(counts).map(([v, n]) => ({ v, n, name: label(+v) || 'নাম নেই' }))
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  };
  const mktOpts = (rows) => {
    const m = {};
    rows.forEach((s) => { if (s.market_id) (m[s.market_id] ||= { v: String(s.market_id), n: 0, name: s.markets?.name || 'নাম নেই' }).n++; });
    return Object.values(m).sort((a, b) => b.n - a.n);
  };
  const selHtml = (id, label, list, cur, allLabel) =>
    `<div class="f"><label for="${id}">${label}</label><select id="${id}"><option value="">${allLabel}</option>` +
    list.map((o) => `<option value="${o.v}" ${String(cur) === String(o.v) ? 'selected' : ''}>${esc(o.name)} (${bn(o.n)})</option>`).join('') + '</select></div>';

  V().innerHTML = `<div class="top"><h1>মেসেজ পাঠান</h1><a class="btn" href="#/whatsapp">উন্নত (Meta)</a></div>
    <div class="card"><b>১. কাদের পাঠাবেন?</b>
      <p class="hint" style="margin:4px 0 8px">বিভাগ → জেলা → থানা → গ্রাম/বাজার বেছে নিন, তারপর ৫০ বা ১০০ জন বাছাই করুন। যারা STOP বলেছে বা নম্বর ভুল, তারা নিজে থেকেই বাদ।</p>
      <div class="dup ${recent.today >= SAFE_DAY ? 'bad' : 'ok'}" id="todayInfo">আজ পাঠিয়েছেন ${bn(recent.today)} জনকে। নতুন দোকানদারদের দিনে ${bn(SAFE_DAY)} জনের মতো পাঠানো নিরাপদ।</div>
      <div class="fgrid" id="geoFilters"></div>
      <div class="filters"><input id="q" placeholder="দোকান, মালিক, গ্রাম বা বাজারের নাম খুঁজুন"></div>
      <div class="row" style="gap:8px;margin:6px 0">
        <button type="button" id="first50" class="p">৫০ জন বাছাই</button>
        <button type="button" id="first100">১০০ জন বাছাই</button>
        <button type="button" id="selArea">এই এলাকার সবাই</button>
        <button type="button" id="clr">টিক তুলুন</button>
      </div>
      <label class="row" style="gap:8px;margin:4px 0"><input type="checkbox" id="fresh" ${F.fresh ? 'checked' : ''} style="width:22px;min-height:22px;flex:none"><span>গত ৭ দিনে যাদের পাঠিয়েছেন, তাদের বাদ রাখুন (${bn(recent.ids.size)} জন)</span></label>
      <p class="hint" id="areaInfo"></p>
      <div id="list"></div>
    </div>
    <div class="card"><b>২. মেসেজ বেছে নিন বা লিখুন</b>
      <div class="tpls">${TEMPLATES.map(([t], i) => `<button type="button" data-tpl="${i}">${t}</button>`).join('')}</div>
      <textarea id="msg" rows="6" style="width:100%;margin-top:8px" placeholder="যেমন: আসসালামু আলাইকুম {নাম}, নতুন কোরিয়ান রাইস ক্রিম এসেছে। অর্ডার করতে এই নম্বরে মেসেজ দিন।">${esc(draftText)}</textarea>
      <p class="hint" style="margin:4px 0 0">{নাম} লিখলে প্রতিটি মেসেজে সেই দোকানের নাম বসে যাবে। <span id="chars"></span></p>
      <label class="row" style="gap:8px;margin-top:8px"><input type="checkbox" id="optout" checked style="width:22px;min-height:22px;flex:none"><span>শেষে লিখে দিন: “${OPTOUT}”</span></label>
      <div class="row" style="gap:8px;margin-top:8px"><button type="button" id="copy">মেসেজ কপি করুন</button><button type="button" id="share">WhatsApp-এ শেয়ার করুন</button></div>
      <p class="hint">নিরাপদ নিয়ম: অপরিচিত দোকানদারদের দিনে ৫০ জনের বেশি পাঠাবেন না, নইলে WhatsApp নম্বর সাময়িক বন্ধ করতে পারে। কেউ STOP লিখলে তার পাতায় গিয়ে বা পাঠানোর সময় “STOP বলেছে” চাপুন, আর কখনো পাঠানো হবে না।</p>
    </div>
    <div class="card"><b>অন্য উপায়: WhatsApp Business-এর Broadcast</b>
      <p class="hint" style="margin:4px 0 8px">বাছাই করা নম্বরগুলো একটা ফাইলে নামিয়ে ফোনের Contacts-এ সেভ করুন। তারপর WhatsApp Business-এ Broadcast list (একবারে ২৫৬ জন) বানিয়ে এক চাপে সবাইকে পাঠাতে পারবেন। মনে রাখবেন, Broadcast শুধু তারাই পায় যারা আপনার নম্বরও সেভ করেছে।</p>
      <button type="button" id="vcf">বাছাই করা নম্বরের Contacts ফাইল (.vcf)</button>
    </div>
    <div class="sendbar"><span id="cnt"></span><button class="p" id="go">পাঠানো শুরু করুন ›</button></div>`;

  const drawFilters = () => {
    const cnt = (key, rows) => { const c = {}; rows.forEach((s) => { if (s[key]) c[s[key]] = (c[s[key]] || 0) + 1; }); return c; };
    const cDiv = cnt('_div', ok), cDis = cnt('district_id', ok), cUpa = cnt('upazila_id', ok);
    const geoOpts = (rows, counts) => rows.map((r) => ({ v: r.id, n: counts[r.id] || 0, name: r.name_bn || r.name_en }))
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    const disRows = geo.dis.filter((d) => !F.div || String(d.division_id) === F.div);
    const upaRows = geo.upa.filter((u) => !F.dis || String(u.district_id) === F.dis);
    const inUpa = ok.filter((s) => (!F.div || String(s._div || '') === F.div) && (!F.dis || String(s.district_id || '') === F.dis) && (!F.upa || String(s.upazila_id || '') === F.upa));
    document.getElementById('geoFilters').innerHTML =
      selHtml('fDiv', 'বিভাগ', geoOpts(geo.div, cDiv), F.div, 'সব বিভাগ') +
      selHtml('fDis', 'জেলা', geoOpts(disRows, cDis), F.dis, 'সব জেলা') +
      selHtml('fUpa', 'থানা / উপজেলা', geoOpts(upaRows, cUpa), F.upa, 'সব থানা') +
      selHtml('fMkt', 'গ্রাম / বাজার', mktOpts(inUpa), F.mkt, 'সব গ্রাম/বাজার') +
      `<div class="f"><label for="fInt">আগ্রহ</label><select id="fInt">
        <option value="">সবাই</option>
        <option value="high" ${F.interest === 'high' ? 'selected' : ''}>আগ্রহ বেশি</option>
        <option value="medium" ${F.interest === 'medium' ? 'selected' : ''}>আগ্রহ মাঝারি</option>
        <option value="low" ${F.interest === 'low' ? 'selected' : ''}>আগ্রহ কম</option>
      </select></div>`;
    const bind = (id, key, reset) => {
      document.getElementById(id).onchange = (e) => { F[key] = e.target.value; reset.forEach((k) => F[k] = ''); draw(); };
    };
    bind('fDiv', 'div', ['dis', 'upa', 'mkt']);
    bind('fDis', 'dis', ['upa', 'mkt']);
    bind('fUpa', 'upa', ['mkt']);
    bind('fMkt', 'mkt', []);
    bind('fInt', 'interest', []);
  };

  const draw = () => {
    drawFilters();
    const list = filtered();
    const area = [F.mkt && list[0]?.markets?.name, F.upa && geoName('upa', +F.upa), F.dis && geoName('dis', +F.dis), F.div && geoName('div', +F.div)].filter(Boolean).join(', ');
    document.getElementById('areaInfo').innerHTML =
      `${area ? esc(area) + ' — ' : 'সব এলাকা — '}মোট <b>${bn(list.length)}</b>টি দোকান${list.length > 300 ? ' (প্রথম ৩০০টি দেখানো হচ্ছে, বাছাই সবার উপরেই হবে)' : ''}`;
    document.getElementById('list').innerHTML = list.length ? list.slice(0, 300).map((s) =>
      `<label class="row" style="gap:8px;padding:7px 0;border-top:1px solid var(--line)">
        <input type="checkbox" data-s="${s.id}" ${SEL.has(s.id) ? 'checked' : ''} style="width:24px;min-height:24px;flex:none">
        <span class="grow"><b>${esc(s.name)}</b> <span class="muted small">${showPhone(s.whatsapp)}</span><br>
        <span class="muted small">${esc(place(s))}</span></span>
        ${s.interest_level === 'high' ? '<span class="chip ok">আগ্রহ বেশি</span>' : ''}
      </label>`).join('')
      : `<div class="empty">${ok.length ? 'এই এলাকায় কোনো দোকান নেই' : 'এখনো কোনো দোকান নেই'}</div>`;
    const n = SEL.size;
    document.getElementById('cnt').innerHTML = n > MAX
      ? `<span style="color:#c0392b">বাছাই ${bn(n)} জন, সর্বোচ্চ ${bn(MAX)}</span>`
      : recent.today + n > SAFE_DAY ? `বাছাই: <b>${bn(n)}</b> জন <span style="color:#c0392b">(আজ মোট ${bn(recent.today + n)} হবে)</span>` : `বাছাই: <b>${bn(n)}</b> জন`;
  };

  document.getElementById('list').addEventListener('change', (e) => {
    const i = e.target; if (!i.dataset.s) return;
    i.checked ? SEL.add(+i.dataset.s) : SEL.delete(+i.dataset.s);
    draw();
  });
  document.getElementById('q').oninput = (e) => { F.q = e.target.value.trim().toLowerCase(); draw(); };
  document.getElementById('selArea').onclick = () => {
    const list = filtered();
    if (!list.length) return toast('এই এলাকায় কোনো দোকান নেই');
    SEL.clear(); list.slice(0, MAX).forEach((s) => SEL.add(s.id)); draw();
    toast(list.length > MAX ? `প্রথম ${bn(MAX)} জন বাছাই হয়েছে` : `${bn(list.length)} জন বাছাই হয়েছে`);
  };
  const pickN = (n) => {
    const list = filtered(); if (!list.length) return toast('এই এলাকায় পাঠানোর মতো দোকান নেই');
    SEL.clear(); list.slice(0, n).forEach((s) => SEL.add(s.id)); draw();
    toast(`${bn(Math.min(n, list.length))} জন বাছাই হয়েছে`);
  };
  document.getElementById('first50').onclick = () => pickN(50);
  document.getElementById('first100').onclick = () => pickN(100);
  document.getElementById('fresh').onchange = (e) => { F.fresh = e.target.checked; draw(); };
  document.getElementById('vcf').onclick = () => {
    if (!SEL.size) return toast('আগে নম্বর বাছাই করুন');
    const list = [...SEL].map((id) => byId.get(id)).filter(Boolean);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([vcf(list)], { type: 'text/vcard' }));
    a.download = `labonno-shops-${bn(list.length)}.vcf`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(`${bn(list.length)}টি নম্বরের ফাইল নামানো হয়েছে। খুললে Contacts-এ সেভ হবে।`);
  };
  document.getElementById('clr').onclick = () => { SEL.clear(); draw(); };
  const msgEl = document.getElementById('msg');
  const chars = () => { document.getElementById('chars').textContent = msgEl.value ? `(${bn(msgEl.value.length)} অক্ষর)` : ''; };
  msgEl.oninput = (e) => { draftText = e.target.value; chars(); }; chars();
  document.querySelectorAll('[data-tpl]').forEach((b) => b.onclick = () => { msgEl.value = TEMPLATES[+b.dataset.tpl][1]; draftText = msgEl.value; chars(); toast('তৈরি মেসেজ বসানো হয়েছে, চাইলে বদলে নিন'); });
  document.getElementById('copy').onclick = async () => { const t = msgEl.value.trim(); if (!t) return toast('আগে মেসেজ লিখুন'); try { await navigator.clipboard.writeText(t); toast('মেসেজ কপি হয়েছে'); } catch { msgEl.select(); toast('মেসেজ সিলেক্ট করা হয়েছে, কপি চাপুন'); } };
  document.getElementById('share').onclick = async () => { const t = msgEl.value.trim(); if (!t) return toast('আগে মেসেজ লিখুন'); if (navigator.share) { try { await navigator.share({ text: t }); } catch {} } else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); };
  document.getElementById('go').onclick = async () => {
    const text = msgEl.value.trim();
    if (!SEL.size) return toast('আগে কাদের পাঠাবেন বাছাই করুন');
    if (SEL.size > MAX) return toast(`একবারে সর্বোচ্চ ${bn(MAX)} জন। কিছু টিক তুলে দিন।`);
    if (!text) return toast('মেসেজ লিখুন');
    const queue = [...SEL].map((id) => byId.get(id)).map((s) => ({ id: s.id, name: s.name, owner_name: s.owner_name, wa: s.whatsapp }));
    const optout = document.getElementById('optout').checked;
    const warn = recent.today + queue.length > SAFE_DAY ? ` সাবধান: আজ মোট ${bn(recent.today + queue.length)} জন হবে। যারা আপনার নম্বর সেভ করেনি, তাদের বেশি পাঠালে WhatsApp নম্বর সাময়িক বন্ধ করতে পারে। চাইলে আজ ৫০ জন, কাল বাকিদের পাঠান।` : '';
    if (!(await confirmBox(`${bn(queue.length)} জনকে মেসেজ পাঠাবেন। প্রতিটিতে একবার চাপ দিলে আপনার WhatsApp খুলবে, মেসেজ লেখা থাকবে, শুধু Send চাপবেন।${warn}`, 'শুরু করুন'))) return;
    const job = { text, optout, queue, idx: 0, sent: [], started: new Date().toISOString() };
    save(job); SEL.clear(); draftText = '';
    runner(job);
  };
  draw();
}

// ---------- step 3: one tap per shop ----------
function runner(job) {
  const total = job.queue.length;
  if (job.idx >= total) {
    save(null);
    V().innerHTML = `<div class="top"><h1>মেসেজ পাঠান</h1></div>
      <div class="card" style="text-align:center"><h2>✅ শেষ!</h2><p>${bn(job.sent.length)} জনকে পাঠানো হয়েছে${total - job.sent.length ? `, ${bn(total - job.sent.length)} জন বাদ দিয়েছেন` : ''}।</p>
      <button class="p" id="again">আবার নতুন মেসেজ</button></div>`;
    document.getElementById('again').onclick = () => picker();
    logSent(job);
    return;
  }
  const s = job.queue[job.idx];
  const url = `https://wa.me/${digits(s.wa)}?text=${encodeURIComponent(fill(job.text, s, job.optout))}`;
  V().innerHTML = `<div class="top"><h1>মেসেজ পাঠান</h1><span class="chip">${bn(job.idx + 1)} / ${bn(total)}</span></div>
    <div style="height:8px;background:var(--line,#ddd);border-radius:8px;overflow:hidden;margin-bottom:12px"><div style="height:100%;width:${Math.round(job.idx / total * 100)}%;background:var(--brand,#9d1d4f)"></div></div>
    <div class="card" style="text-align:center">
      <div class="muted small">এখন পাঠাবেন</div>
      <h2 style="margin:6px 0">${esc(s.name)}</h2><div>${showPhone(s.wa)}</div>
      <a class="btn wa-big" id="send" href="${url}" target="_blank" rel="noopener">WhatsApp-এ পাঠান ›</a>
      <a class="btn wide" href="tel:+${digits(s.wa)}" style="margin-top:8px">কল করুন</a>
      <p class="hint">WhatsApp খুললে Send চাপুন, তারপর এই অ্যাপে ফিরে আসুন। পরেরটা নিজে থেকে চলে আসবে।</p>
      <div class="row" style="gap:8px;justify-content:center;margin-top:8px"><button id="skip">এটা বাদ দিন</button><button id="optOut">STOP বলেছে</button><button id="stop">পরে করব</button><button id="cancel" style="color:#c0392b">পুরো বাতিল</button></div>
    </div>
    <div class="card"><b>মেসেজ</b><p style="white-space:pre-wrap;margin:6px 0 0">${esc(fill(job.text, s, job.optout))}</p></div>
    <p class="hint">টিপস: যারা আপনাকে চেনে না, তাদের একদিনে খুব বেশি মেসেজ পাঠালে WhatsApp আপনার নম্বর সাময়িক বন্ধ করে দিতে পারে। নতুন দোকানদারদের দিনে ৫০ জনের মতো পাঠানো নিরাপদ।</p>`;
  const next = (sent) => {
    if (sent) { job.sent.push(s.id); job.logged = (job.logged || 0) + 1; logOne(s.id, job.text); }
    job.idx++; save(job); runner(job);
  };
  document.getElementById('optOut').onclick = async () => {
    if (!(await confirmBox(`${s.name} আর মেসেজ চান না? এই দোকানকে আর কখনো মেসেজ পাঠানোর তালিকায় দেখাবে না।`, 'হ্যাঁ, আর পাঠাব না'))) return;
    const { error } = await sb.from('shops').update({ opted_out: true, opted_out_at: new Date().toISOString() }).eq('id', s.id);
    if (error) return toast(errMsg(error));
    toast('এই দোকানকে আর পাঠানো হবে না'); next(false);
  };
  document.getElementById('send').onclick = () => setTimeout(() => next(true), 400);
  document.getElementById('skip').onclick = () => next(false);
  document.getElementById('stop').onclick = () => { toast('পরে "মেসেজ পাঠান" খুললে এখান থেকেই শুরু হবে'); location.hash = '#/'; };
  document.getElementById('cancel').onclick = async () => {
    if (!(await confirmBox(`বাকি ${bn(total - job.idx)} জনকে আর পাঠাবেন না?`, 'বাতিল করুন'))) return;
    save(null); logSent(job); picker();
  };
}

// note on each shop that a message went out (shows in the shop's history); written right after each send
async function logOne(id, text) {
  const { error } = await sb.from('shop_interactions').insert({ shop_id: id, kind: 'whatsapp', note: 'মেসেজ পাঠানো: ' + text.slice(0, 200) });
  if (error) console.warn('log', error.message);
}
// older jobs (saved before this version) kept their list and logged at the end
async function logSent(job) {
  const left = job.sent.slice(job.logged || 0);
  if (!left.length || job.logged != null) return;
  const { error } = await sb.from('shop_interactions').insert(left.map((id) => ({ shop_id: id, kind: 'whatsapp', note: 'মেসেজ পাঠানো: ' + job.text.slice(0, 200) })));
  if (error) console.warn('log', error.message);
}
