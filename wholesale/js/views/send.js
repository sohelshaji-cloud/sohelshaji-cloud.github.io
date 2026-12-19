// Simple message sending: pick shops by district / upazila / one by one, write once,
// then send from the owner's own WhatsApp, one tap per shop. Progress is kept on this phone.
import { sb, bn, esc, toast, errMsg, can, loadGeo, geoName, showPhone, confirmBox } from '../core.js';

const V = () => document.getElementById('view');
const MAX = 250;
const KEY = 'kcw-send';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const save = (s) => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* ignore */ } };
const digits = (p) => String(p || '').replace(/\D/g, '');
const fill = (text, shop) => text.replace(/\{নাম\}/g, shop.name || '').replace(/\{মালিক\}/g, shop.owner_name || shop.name || '');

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
  await loadGeo();
  V().innerHTML = `<div class="top"><h1>মেসেজ পাঠান</h1><a class="btn" href="#/whatsapp">উন্নত (Meta)</a></div><div class="empty">লোড হচ্ছে…</div>`;
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('shops').select('id,name,owner_name,whatsapp,district_id,upazila_id,opted_out,whatsapp_state,interest_level').is('deleted_at', null).order('name').range(from, from + 999);
    if (error) { V().innerHTML = `<div class="card err">${esc(errMsg(error))}</div>`; return; }
    all.push(...data); if (data.length < 1000) break;
  }
  const ok = all.filter((s) => !s.opted_out && s.whatsapp_state !== 'invalid' && s.whatsapp);
  const byId = new Map(ok.map((s) => [s.id, s]));
  SEL = new Set([...SEL].filter((id) => byId.has(id)));
  const G = {};
  for (const s of ok) {
    const d = (G[s.district_id || 0] ||= { name: geoName('dis', s.district_id) || 'জেলা দেওয়া নেই', upa: {} });
    (d.upa[s.upazila_id || 0] ||= { name: geoName('upa', s.upazila_id) || 'থানা দেওয়া নেই', shops: [] }).shops.push(s);
  }
  const dShops = (dk) => Object.values(G[dk].upa).flatMap((u) => u.shops);
  const state = (list) => { const n = list.filter((s) => SEL.has(s.id)).length; return n === 0 ? '' : n === list.length ? 'all' : 'some'; };
  const box = (st, attrs) => `<input type="checkbox" ${attrs} ${st === 'all' ? 'checked' : ''} ${st === 'some' ? 'data-some="1"' : ''} style="width:24px;min-height:24px;flex:none">`;
  const open = new Set();

  V().innerHTML = `<div class="top"><h1>মেসেজ পাঠান</h1><a class="btn" href="#/whatsapp">উন্নত (Meta)</a></div>
    <div class="card"><b>১. কাদের পাঠাবেন?</b>
      <p class="hint" style="margin:4px 0 8px">পুরো জেলা, পুরো থানা, বা আলাদা দোকানে টিক দিন। একবারে সর্বোচ্চ ${bn(MAX)} জন। যারা "STOP" বলেছে বা যাদের নম্বর ভুল, তারা আপনা থেকেই বাদ।</p>
      <div class="filters"><input id="q" placeholder="জেলা, থানা বা দোকানের নাম খুঁজুন"></div>
      <div class="row" style="gap:8px;margin:6px 0"><button type="button" id="all">সবাইকে বাছাই</button><button type="button" id="first50">প্রথম ৫০ জন</button><button type="button" id="hi">আগ্রহ বেশি</button><button type="button" id="clr">টিক তুলুন</button></div>
      <div id="tree"></div>
    </div>
    <div class="card"><b>২. মেসেজ বেছে নিন বা লিখুন</b>
      <div class="tpls">${TEMPLATES.map(([t], i) => `<button type="button" data-tpl="${i}">${t}</button>`).join('')}</div>
      <textarea id="msg" rows="6" style="width:100%;margin-top:8px" placeholder="যেমন: আসসালামু আলাইকুম {নাম}, নতুন কোরিয়ান রাইস ক্রিম এসেছে। পাইকারি দাম ৮৪০ টাকা থেকে। অর্ডার করতে এই নম্বরে মেসেজ দিন।">${esc(draftText)}</textarea>
      <p class="hint" style="margin:4px 0 0">{নাম} লিখলে প্রতিটি মেসেজে সেই দোকানের নাম বসে যাবে। <span id="chars"></span></p>
      <div class="row" style="gap:8px;margin-top:8px"><button type="button" id="copy">মেসেজ কপি করুন</button><button type="button" id="share">WhatsApp-এ শেয়ার করুন</button></div>
    </div>
    <div class="sendbar"><span id="cnt"></span><button class="p" id="go">পাঠানো শুরু করুন ›</button></div>`;

  const T = document.getElementById('tree');
  const draw = () => {
    const q = document.getElementById('q').value.trim().toLowerCase();
    const hit = (t) => !q || String(t).toLowerCase().includes(q);
    const ds = Object.entries(G).map(([dk, d]) => [dk, d, dShops(dk)]).sort((a, b) => b[2].length - a[2].length)
      .filter(([, d, list]) => hit(d.name) || Object.values(d.upa).some((u) => hit(u.name) || u.shops.some((s) => hit(s.name))));
    T.innerHTML = ds.length ? ds.map(([dk, d, list]) => {
      const dOpen = open.has('d' + dk) || !!q;
      return `<div style="border-top:1px solid var(--line,#ddd);padding:8px 0">
        <div class="row" style="gap:8px">${box(state(list), `data-d="${dk}" aria-label="${esc(d.name)} জেলার সব"`)}
          <button type="button" class="grow" data-open="d${dk}" style="text-align:left;background:none;border:0;padding:6px 0;font:inherit;color:inherit"><b>${esc(d.name)}</b> <span class="muted small">${bn(list.length)}টি দোকান ${dOpen ? '▾' : '▸'}</span></button></div>
        ${dOpen ? Object.entries(d.upa).sort((a, b) => b[1].shops.length - a[1].shops.length).filter(([, u]) => !q || hit(d.name) || hit(u.name) || u.shops.some((s) => hit(s.name))).map(([uk, u]) => {
          const uOpen = open.has(`u${dk}_${uk}`) || (!!q && !hit(d.name) && !hit(u.name));
          return `<div style="margin-left:22px;padding:4px 0">
            <div class="row" style="gap:8px">${box(state(u.shops), `data-u="${dk}_${uk}" aria-label="${esc(u.name)} থানার সব"`)}
              <button type="button" class="grow" data-open="u${dk}_${uk}" style="text-align:left;background:none;border:0;padding:6px 0;font:inherit;color:inherit">${esc(u.name)} <span class="muted small">${bn(u.shops.length)}টি ${uOpen ? '▾' : '▸'}</span></button></div>
            ${uOpen ? u.shops.filter((s) => !q || hit(d.name) || hit(u.name) || hit(s.name)).map((s) => `<label class="row" style="gap:8px;margin-left:22px;padding:4px 0">${box(SEL.has(s.id) ? 'all' : '', `data-s="${s.id}"`)}<span class="grow">${esc(s.name)} <span class="muted small">${showPhone(s.whatsapp)}</span></span>${s.interest_level === 'high' ? '<span class="chip ok">আগ্রহ বেশি</span>' : ''}</label>`).join('') : ''}
          </div>`;
        }).join('') : ''}
      </div>`;
    }).join('') : `<div class="empty">${ok.length ? 'কিছু পাওয়া যায়নি' : 'এখনো কোনো দোকান নেই'}</div>`;
    T.querySelectorAll('input[data-some]').forEach((i) => { i.indeterminate = true; });
    const n = SEL.size;
    document.getElementById('cnt').innerHTML = n > MAX ? `<span style="color:#c0392b">বাছাই ${bn(n)} জন, সর্বোচ্চ ${bn(MAX)}</span>` : `বাছাই: <b>${bn(n)}</b> জন`;
  };
  T.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]');
    if (o) { const k = o.dataset.open; open.has(k) ? open.delete(k) : open.add(k); draw(); }
  });
  T.addEventListener('change', (e) => {
    const i = e.target; let list = [];
    if (i.dataset.d) list = dShops(i.dataset.d);
    else if (i.dataset.u) { const [dk, uk] = i.dataset.u.split('_'); list = G[dk].upa[uk].shops; }
    else if (i.dataset.s) list = [byId.get(+i.dataset.s)];
    list.forEach((s) => (i.checked ? SEL.add(s.id) : SEL.delete(s.id)));
    draw();
  });
  document.getElementById('q').oninput = draw;
  document.getElementById('clr').onclick = () => { SEL.clear(); draw(); };
  document.getElementById('hi').onclick = () => { ok.filter((s) => s.interest_level === 'high').forEach((s) => SEL.add(s.id)); draw(); toast('আগ্রহ বেশি এমন দোকান বাছাই হয়েছে'); };
  const msgEl = document.getElementById('msg');
  const chars = () => { document.getElementById('chars').textContent = msgEl.value ? `(${bn(msgEl.value.length)} অক্ষর)` : ''; };
  msgEl.oninput = (e) => { draftText = e.target.value; chars(); }; chars();
  document.querySelectorAll('[data-tpl]').forEach((b) => b.onclick = () => { msgEl.value = TEMPLATES[+b.dataset.tpl][1]; draftText = msgEl.value; chars(); toast('তৈরি মেসেজ বসানো হয়েছে, চাইলে বদলে নিন'); });
  document.getElementById('all').onclick = () => { ok.slice(0, MAX).forEach((x) => SEL.add(x.id)); draw(); toast(ok.length > MAX ? `প্রথম ${bn(MAX)} জন বাছাই হয়েছে` : 'সবাই বাছাই হয়েছে'); };
  document.getElementById('first50').onclick = () => { SEL.clear(); ok.slice(0, 50).forEach((x) => SEL.add(x.id)); draw(); toast('প্রথম ৫০ জন বাছাই হয়েছে'); };
  document.getElementById('copy').onclick = async () => { const t = msgEl.value.trim(); if (!t) return toast('আগে মেসেজ লিখুন'); try { await navigator.clipboard.writeText(t); toast('মেসেজ কপি হয়েছে'); } catch { msgEl.select(); toast('মেসেজ সিলেক্ট করা হয়েছে, কপি চাপুন'); } };
  document.getElementById('share').onclick = async () => { const t = msgEl.value.trim(); if (!t) return toast('আগে মেসেজ লিখুন'); if (navigator.share) { try { await navigator.share({ text: t }); } catch {} } else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); };
  document.getElementById('go').onclick = async () => {
    const text = document.getElementById('msg').value.trim();
    if (!SEL.size) return toast('আগে কাদের পাঠাবেন বাছাই করুন');
    if (SEL.size > MAX) return toast(`একবারে সর্বোচ্চ ${bn(MAX)} জন। কিছু টিক তুলে দিন।`);
    if (!text) return toast('মেসেজ লিখুন');
    const queue = [...SEL].map((id) => byId.get(id)).map((s) => ({ id: s.id, name: s.name, owner_name: s.owner_name, wa: s.whatsapp }));
    if (!(await confirmBox(`${bn(queue.length)} জনকে মেসেজ পাঠাবেন। প্রতিটিতে একবার চাপ দিলে আপনার WhatsApp খুলবে, মেসেজ লেখা থাকবে, শুধু Send চাপবেন।`, 'শুরু করুন'))) return;
    const job = { text, queue, idx: 0, sent: [], started: new Date().toISOString() };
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
  const url = `https://wa.me/${digits(s.wa)}?text=${encodeURIComponent(fill(job.text, s))}`;
  V().innerHTML = `<div class="top"><h1>মেসেজ পাঠান</h1><span class="chip">${bn(job.idx + 1)} / ${bn(total)}</span></div>
    <div style="height:8px;background:var(--line,#ddd);border-radius:8px;overflow:hidden;margin-bottom:12px"><div style="height:100%;width:${Math.round(job.idx / total * 100)}%;background:var(--brand,#9d1d4f)"></div></div>
    <div class="card" style="text-align:center">
      <div class="muted small">এখন পাঠাবেন</div>
      <h2 style="margin:6px 0">${esc(s.name)}</h2><div>${showPhone(s.wa)}</div>
      <a class="btn wa-big" id="send" href="${url}" target="_blank" rel="noopener">WhatsApp-এ পাঠান ›</a>
      <a class="btn wide" href="tel:+${digits(s.wa)}" style="margin-top:8px">কল করুন</a>
      <p class="hint">WhatsApp খুললে Send চাপুন, তারপর এই অ্যাপে ফিরে আসুন। পরেরটা নিজে থেকে চলে আসবে।</p>
      <div class="row" style="gap:8px;justify-content:center;margin-top:8px"><button id="skip">এটা বাদ দিন</button><button id="stop">পরে করব</button><button id="cancel" style="color:#c0392b">পুরো বাতিল</button></div>
    </div>
    <div class="card"><b>মেসেজ</b><p style="white-space:pre-wrap;margin:6px 0 0">${esc(fill(job.text, s))}</p></div>
    <p class="hint">টিপস: যারা আপনাকে চেনে না, তাদের একদিনে খুব বেশি মেসেজ পাঠালে WhatsApp আপনার নম্বর সাময়িক বন্ধ করে দিতে পারে। নতুন দোকানদারদের দিনে ৫০ জনের মতো পাঠানো নিরাপদ।</p>`;
  const next = (sent) => { if (sent) job.sent.push(s.id); job.idx++; save(job); runner(job); };
  document.getElementById('send').onclick = () => setTimeout(() => next(true), 400);
  document.getElementById('skip').onclick = () => next(false);
  document.getElementById('stop').onclick = () => { toast('পরে "মেসেজ পাঠান" খুললে এখান থেকেই শুরু হবে'); location.hash = '#/'; };
  document.getElementById('cancel').onclick = async () => {
    if (!(await confirmBox(`বাকি ${bn(total - job.idx)} জনকে আর পাঠাবেন না?`, 'বাতিল করুন'))) return;
    save(null); logSent(job); picker();
  };
}

// note on each shop that a message went out (shows in the shop's history)
async function logSent(job) {
  if (!job.sent.length) return;
  const rows = job.sent.map((id) => ({ shop_id: id, kind: 'whatsapp', note: 'মেসেজ পাঠানো: ' + job.text.slice(0, 200) }));
  const { error } = await sb.from('shop_interactions').insert(rows);
  if (error) console.warn('log', error.message);
}
