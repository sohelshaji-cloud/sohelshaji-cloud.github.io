import { sb, state, bn, num, money, esc, toast, errMsg, can, dt, dtt, L, loadGeo, showPhone, modal, closeModal, confirmBox, SUPABASE_URL, SUPABASE_KEY } from '../core.js';

const V = () => document.getElementById('view');
let tab = 'camp';
export async function callFn(name, body) {
  const { data } = await sb.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'ত্রুটি'); return j;
}
const CS = { draft: ['খসড়া', 'gray'], scheduled: ['সময় ঠিক করা', 'warn'], sending: ['পাঠানো হচ্ছে', 'warn'], paused: ['থামানো', 'gray'], completed: ['শেষ', 'ok'], cancelled: ['বাতিল', 'bad'] };

export async function whatsapp() {
  if (!can('super_admin', 'manager')) return '<div class="card">অনুমতি নেই</div>';
  const st = await callFn('wa', { action: 'status' }).catch(() => ({ configured: false }));
  const [{ count: unread }, { count: drafts }] = await Promise.all([
    sb.from('conversations').select('id', { count: 'exact', head: true }).gt('unread', 0),
    sb.from('ai_order_drafts').select('id', { count: 'exact', head: true }).eq('status', 'pending')
  ]);
  const T = { camp: 'Campaign', inbox: `Inbox${unread ? ` (${bn(unread)})` : ''}`, drafts: `AI অর্ডার${drafts ? ` (${bn(drafts)})` : ''}`, tpl: 'Template', set: 'সংযোগ' };
  V().innerHTML = `<div class="top"><h1>WhatsApp</h1>${st.configured ? '<span class="chip ok">সংযুক্ত</span>' : '<span class="chip warn">এখনো সংযুক্ত নয়</span>'}</div>
    <div class="seg" id="tabs" style="margin-bottom:12px">${Object.entries(T).map(([k, t]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div><div id="pane"></div>`;
  document.getElementById('tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; whatsapp(); } };
  const P = document.getElementById('pane');
  try { await ({ camp, inbox, drafts: draftsView, tpl, set })[tab](P, st); } catch (x) { P.innerHTML = `<div class="card err">${esc(errMsg(x))}</div>`; }
}

// ---------------- campaigns ----------------
async function camp(P, st) {
  const { data } = await sb.from('campaigns').select('*, wa_templates(name)').order('created_at', { ascending: false }).limit(50);
  P.innerHTML = `<div class="row" style="margin-bottom:12px"><button class="p" id="new">+ নতুন Campaign</button>${st.configured ? '' : '<span class="hint">Campaign বানানো আর Preview দেখা এখনই যাবে; আসলে পাঠানো যাবে WhatsApp সংযুক্ত হলে।</span>'}</div>
    <div class="list">${(data || []).map((c) => `<button class="item" data-c="${c.id}" style="text-align:left"><div class="grow"><div class="t">${esc(c.name)}</div><div class="s">${esc(c.wa_templates?.name || '')} · ${dt(c.created_at)}${c.scheduled_at ? ' · ' + dtt(c.scheduled_at) : ''}</div></div><span class="chip ${CS[c.status][1]}">${CS[c.status][0]}</span></button>`).join('') || '<div class="empty">এখনো কোনো Campaign নেই</div>'}</div>`;
  P.querySelector('#new').onclick = () => builder(P);
  P.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => campDetail(P, +b.dataset.c, st));
}

function multi(id, items, label) {
  return `<details class="f"><summary><b>${label}</b> <span class="muted small" id="${id}-n"></span></summary>
    <input placeholder="খুঁজুন" data-s="${id}" style="margin:6px 0"><div id="${id}" style="max-height:200px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:2px 8px">
    ${items.map((x) => `<label class="small" style="display:flex;gap:6px;align-items:center;font-weight:400;margin:0"><input type="checkbox" value="${x.id}" style="width:18px;min-height:18px">${esc(x.name)}</label>`).join('')}</div></details>`;
}
const picked = (P, id) => [...P.querySelectorAll(`#${id} input:checked`)].map((i) => i.value);

async function builder(P) {
  const geo = await loadGeo();
  const [{ data: tpls }, { data: emps }, { data: cfg }] = await Promise.all([
    sb.from('wa_templates').select('*').order('name'), sb.from('profiles').select('id,full_name').eq('role', 'marketing'), sb.from('app_settings').select('value').eq('key', 'whatsapp').maybeSingle()
  ]);
  const cost = Number(cfg?.value?.cost_per_marketing_msg_bdt || 0);
  P.innerHTML = `<div class="card"><h2>নতুন Campaign</h2>
    <div class="fgrid"><div class="f"><label for="n">Campaign-এর নাম</label><input id="n" placeholder="যেমন: ঈদ অফার — বরিশাল"></div>
    <div class="f"><label for="t">Template</label><select id="t">${(tpls || []).map((t) => `<option value="${t.id}">${esc(t.name)}${t.status !== 'approved' ? ' (অনুমোদন বাকি)' : ''}</option>`).join('')}</select>${tpls?.length ? '' : '<div class="hint err">আগে "Template" ট্যাবে একটি Template বানান</div>'}</div>
    <div class="f"><label for="m">ছবি/ভিডিও (Template-এ থাকলে)</label><input id="m" type="file" accept="image/*,video/mp4"></div></div>
    <h3>কাদের পাঠাবেন</h3><p class="hint">কিছু না বাছলে সব দোকান। একাধিক ঘর বাছলে সবগুলো শর্ত একসঙ্গে মিলতে হবে।</p>
    ${multi('fdiv', geo.div.map((d) => ({ id: d.id, name: d.name_bn })), 'বিভাগ')}
    ${multi('fdis', geo.dis.map((d) => ({ id: d.id, name: d.name_bn })), 'জেলা')}
    <div id="upaBox"></div>
    ${multi('fcat', Object.entries(L.category).map(([k, v]) => ({ id: k, name: v })), 'কাস্টমারের ধরন (VIP, Regular…)')}
    ${multi('flvl', Object.entries(L.interest).map(([k, v]) => ({ id: k, name: v })), 'আগ্রহের মাত্রা')}
    ${multi('fpi', L.interests.map((v) => ({ id: v, name: v })), 'যে পণ্যে আগ্রহ')}
    ${emps?.length ? multi('femp', emps.map((e) => ({ id: e.id, name: e.full_name })), 'টিমের কার দোকান') : ''}
    <div class="f"><label for="codes">নির্দিষ্ট দোকান (Shop ID, কমা দিয়ে — যেমন SHP-000012, SHP-000031)</label><input id="codes"></div>
    <div class="card" id="pv" style="background:var(--bg)"></div>
    <div class="row" style="margin-top:12px"><button id="x">বাতিল</button><button class="p" id="save">খসড়া হিসেবে সেভ</button></div></div>`;
  P.querySelectorAll('[data-s]').forEach((i) => i.oninput = () => { const q = i.value.trim(); P.querySelectorAll(`#${i.dataset.s} label`).forEach((l) => l.hidden = q && !l.textContent.includes(q)); });
  let filters = {};
  const build = async () => {
    filters = {};
    const put = (k, v, num) => { if (v.length) filters[k] = num ? v.map(Number) : v; };
    put('division_ids', picked(P, 'fdiv'), 1); put('district_ids', picked(P, 'fdis'), 1); if (P.querySelector('#fupa')) put('upazila_ids', picked(P, 'fupa'), 1);
    put('categories', picked(P, 'fcat')); put('interest_levels', picked(P, 'flvl')); put('product_interest', picked(P, 'fpi')); if (P.querySelector('#femp')) put('employee_ids', picked(P, 'femp'));
    const codes = P.querySelector('#codes').value.split(/[,\s]+/).filter(Boolean);
    if (codes.length) { const { data } = await sb.from('shops').select('id').in('shop_code', codes.map((c) => c.toUpperCase())); filters.shop_ids = (data || []).map((x) => x.id); }
    ['fdiv', 'fdis', 'fupa', 'fcat', 'flvl', 'fpi', 'femp'].forEach((k) => { const n = P.querySelector(`#${k}-n`); if (n) n.textContent = picked(P, k).length ? `(${bn(picked(P, k).length)}টি)` : ''; });
    const { data, error } = await sb.rpc('campaign_preview', { f: filters, cost_per_msg_bdt: cost });
    if (error) { P.querySelector('#pv').innerHTML = `<span class="err">${esc(errMsg(error))}</span>`; return; }
    const r = data[0];
    P.querySelector('#pv').innerHTML = `<h3>Preview</h3><div class="kpis"><div class="kpi"><span>বাছাই করা দোকান</span><b>${num(r.selected)}</b></div><div class="kpi hot"><span>পাঠানো যাবে</span><b>${num(r.sendable)}</b></div><div class="kpi"><span>Opt-out করেছে</span><b>${num(r.opted_out)}</b></div><div class="kpi"><span>ভুল নম্বর</span><b>${num(r.invalid_number)}</b></div><div class="kpi"><span>আনুমানিক খরচ</span><b>${cost ? money(r.estimated_cost_bdt) : '—'}</b></div></div>
      <p class="hint">Duplicate নম্বর Database-এ ঢুকতেই পারে না, তাই এখানে শূন্য। ${cost ? '' : 'প্রতি মেসেজের খরচ "সংযোগ" ট্যাবে দিলে আনুমানিক খরচ দেখাবে।'}</p>`;
  };
  let t; const go = () => { clearTimeout(t); t = setTimeout(build, 300); };
  P.onchange = (e) => {
    if (e.target.closest('#fdis')) {
      const ds = picked(P, 'fdis').map(Number);
      P.querySelector('#upaBox').innerHTML = ds.length ? multi('fupa', geo.upa.filter((u) => ds.includes(u.district_id)).map((u) => ({ id: u.id, name: u.name_bn })), 'উপজেলা') : '';
      P.querySelectorAll('[data-s="fupa"]').forEach((i) => i.oninput = () => { const q = i.value.trim(); P.querySelectorAll('#fupa label').forEach((l) => l.hidden = q && !l.textContent.includes(q)); });
    }
    go();
  };
  P.querySelector('#codes').oninput = go;
  build();
  P.querySelector('#x').onclick = () => whatsapp();
  P.querySelector('#save').onclick = async () => {
    if (!P.querySelector('#n').value.trim() || !P.querySelector('#t').value) return toast('নাম আর Template দিন');
    await build();
    let media_path = null; const f = P.querySelector('#m').files[0];
    if (f) { media_path = `wa/${Date.now()}-${f.name.replace(/[^\w.]/g, '')}`; const up = await sb.storage.from('product-media').upload(media_path, f, { contentType: f.type }); if (up.error) return toast(errMsg(up.error)); }
    const { data, error } = await sb.from('campaigns').insert({ name: P.querySelector('#n').value.trim(), template_id: +P.querySelector('#t').value, filters, media_path }).select('id').single();
    if (error) return toast(errMsg(error));
    toast('Campaign খসড়া সেভ হয়েছে'); campDetail(P, data.id, {});
  };
}

async function campDetail(P, id, st) {
  if (!('configured' in st)) st = await callFn('wa', { action: 'status' }).catch(() => ({ configured: false }));
  const [{ data: c }, { data: s }] = await Promise.all([sb.from('campaigns').select('*, wa_templates(*)').eq('id', id).single(), sb.rpc('campaign_stats', { p_campaign: id })]);
  const approved = !!c.approved_by, sa = can('super_admin');
  const acts = [];
  if (!approved && sa && c.status === 'draft') acts.push(['approve', 'অনুমোদন ও তালিকা চূড়ান্ত', 'p']);
  if (approved && ['draft', 'paused', 'scheduled'].includes(c.status)) acts.push(['send', 'এখনই পাঠান', 'p'], ['schedule', 'সময় ঠিক করুন']);
  if (c.status === 'sending') acts.push(['pause', 'থামান']);
  if (!['completed', 'cancelled'].includes(c.status)) acts.push(['cancel', 'বাতিল', 'd']);
  const k = (t, v) => `<div class="kpi"><span>${t}</span><b>${num(v)}</b></div>`;
  P.innerHTML = `<div class="card stack"><div class="row between"><h2 style="margin:0">${esc(c.name)}</h2><span class="chip ${CS[c.status][1]}">${CS[c.status][0]}</span></div>
    <div class="small muted">Template: ${esc(c.wa_templates?.name)} · তৈরি ${dtt(c.created_at)}${c.scheduled_at ? ' · পাঠানোর সময় ' + dtt(c.scheduled_at) : ''}</div>
    <div class="card" style="background:var(--bg);white-space:pre-wrap">${esc(c.wa_templates?.body || '')}${c.wa_templates?.footer ? '\n\n' + esc(c.wa_templates.footer) : ''}</div>
    ${approved ? '' : '<p class="hint">অনুমোদন দিলে এই মুহূর্তের বাছাই অনুযায়ী প্রাপকের তালিকা স্থির হবে; Opt-out আর ভুল নম্বর নিজে থেকে বাদ যাবে।</p>'}
    <div class="kpis">${k('মোট প্রাপক', s.total)}${k('অপেক্ষায়', s.queued)}${k('পাঠানো', s.sent)}${k('পৌঁছেছে', s.delivered)}${k('পড়েছে', s.read)}${k('ব্যর্থ', s.failed)}${k('বাদ', s.skipped)}${k('রিপ্লাই দিয়েছে', s.replies)}${k('অর্ডার এসেছে', s.orders)}<div class="kpi"><span>বিক্রি</span><b>${money(s.sales)}</b></div></div>
    <p class="hint">রিপ্লাই, অর্ডার আর বিক্রি গোনা হয় Campaign-এর পরের ৭ দিনে এই দোকানগুলো থেকে।${st.configured ? '' : ' WhatsApp সংযুক্ত না হওয়া পর্যন্ত পাঠানো যাবে না।'}</p>
    <div class="row">${acts.map(([a, t, cl]) => `<button data-a="${a}" class="${cl || ''}">${t}</button>`).join('')}<button id="back">তালিকায় ফিরুন</button></div><div id="prog" class="small"></div></div>`;
  P.querySelector('#back').onclick = () => whatsapp();
  P.querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => {
    const a = b.dataset.a;
    try {
      if (a === 'approve') {
        if (!(await confirmBox('তালিকা চূড়ান্ত করে Campaign অনুমোদন দেবেন?', 'অনুমোদন'))) return;
        const { data, error } = await sb.rpc('campaign_build_recipients', { p_campaign: id }); if (error) throw error;
        toast(`${bn(data)} জন প্রাপক চূড়ান্ত হয়েছে`);
      } else if (a === 'send') {
        if (!st.configured) return toast('WhatsApp এখনো সংযুক্ত হয়নি');
        if (c.wa_templates?.status !== 'approved') return toast('Template এখনো Meta-তে অনুমোদিত হিসেবে চিহ্নিত নয়');
        if (!(await confirmBox(`${bn(s.queued)} জনকে এখনই পাঠাবেন?`, 'পাঠান'))) return;
        await sb.from('campaigns').update({ status: 'sending' }).eq('id', id);
        toast('পাঠানো শুরু হয়েছে — পাতা বন্ধ করলেও প্রতি মিনিটে নিজে থেকে চলবে');
        try { const r = await callFn('wa', { action: 'send_batch', campaign_id: id }); P.querySelector('#prog').textContent = `প্রথম ধাপে ${bn(r.sent)}টি গেছে, বাকি ${bn(r.left)}`; } catch (x) { toast(errMsg(x)); }
      } else if (a === 'schedule') {
        modal(`<h2>কখন পাঠাবেন</h2><div class="f"><input id="w" type="datetime-local"></div><p class="hint">আপনার ফোনের সময় অনুযায়ী</p><div class="row" style="justify-content:flex-end"><button id="c">বাতিল</button><button class="p" id="s">ঠিক আছে</button></div>`, (m) => {
          m.querySelector('#c').onclick = closeModal;
          m.querySelector('#s').onclick = async () => { const v = m.querySelector('#w').value; if (!v) return; const { error } = await sb.from('campaigns').update({ status: 'scheduled', scheduled_at: new Date(v).toISOString() }).eq('id', id); if (error) return toast(errMsg(error)); closeModal(); toast('সময় ঠিক হয়েছে'); campDetail(P, id, st); };
        }); return;
      } else if (a === 'pause') { await sb.from('campaigns').update({ status: 'paused' }).eq('id', id); }
      else if (a === 'cancel') { if (!(await confirmBox('Campaign বাতিল করবেন?', 'বাতিল'))) return; await sb.from('campaigns').update({ status: 'cancelled' }).eq('id', id); }
      campDetail(P, id, st);
    } catch (x) { toast(errMsg(x)); }
  });
}

// ---------------- inbox ----------------
async function inbox(P, st) {
  const { data } = await sb.from('conversations').select('*, shops(name,owner_name)').order('last_message_at', { ascending: false }).limit(100);
  P.innerHTML = `<div class="list">${(data || []).map((c) => `<button class="item" data-c="${c.id}" style="text-align:left"><div class="grow"><div class="t">${esc(c.shops?.name || 'অজানা নম্বর')}</div><div class="s">${showPhone(c.whatsapp)} · ${dtt(c.last_message_at)}</div></div>${c.unread ? `<span class="chip">${bn(c.unread)} নতুন</span>` : ''}</button>`).join('') || `<div class="empty">কোনো মেসেজ নেই${st.configured ? '' : ' — WhatsApp সংযুক্ত হলে দোকানদারদের রিপ্লাই এখানে আসবে'}</div>`}</div>`;
  P.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => chat(P, +b.dataset.c, st));
}
async function chat(P, id, st) {
  await sb.from('conversations').update({ unread: 0 }).eq('id', id);
  const [{ data: c }, { data: msgs }] = await Promise.all([sb.from('conversations').select('*, shops(id,name)').eq('id', id).single(), sb.from('messages').select('*').eq('conversation_id', id).order('created_at').limit(200)]);
  P.innerHTML = `<div class="card"><div class="row between"><b>${esc(c.shops?.name || showPhone(c.whatsapp))}</b>${c.shops ? `<a href="#/shops/${c.shops.id}">দোকান দেখুন</a>` : ''}</div>
    <div style="display:flex;flex-direction:column;gap:6px;margin:12px 0;max-height:55vh;overflow:auto">${(msgs || []).map((m) => `<div style="align-self:${m.direction === 'in' ? 'flex-start' : 'flex-end'};max-width:80%;background:${m.direction === 'in' ? 'var(--bg)' : 'var(--soft)'};padding:8px 12px;border-radius:12px"><div>${esc(m.body)}</div><div class="s muted small">${dtt(m.created_at)}${m.status ? ' · ' + esc(m.status) : ''}</div></div>`).join('')}</div>
    <div class="row"><input id="r" placeholder="উত্তর লিখুন" style="flex:1"><button class="p" id="s">পাঠান</button></div><p class="hint">দোকানদারের শেষ মেসেজের ২৪ ঘণ্টার মধ্যে যেকোনো উত্তর দেওয়া যায়।</p><button id="b">ফিরুন</button></div>`;
  P.querySelector('#b').onclick = () => inbox(P, st);
  P.querySelector('#s').onclick = async () => {
    const t = P.querySelector('#r').value.trim(); if (!t) return;
    try { await callFn('wa', { action: 'reply', conversation_id: id, text: t }); chat(P, id, st); } catch (x) { toast(errMsg(x)); }
  };
}

// ---------------- AI order drafts ----------------
async function draftsView(P) {
  const [{ data }, { data: prods }] = await Promise.all([
    sb.from('ai_order_drafts').select('*, shops(name,owner_name,whatsapp), messages(body,created_at)').eq('status', 'pending').order('created_at', { ascending: false }),
    sb.from('products').select('id,name')
  ]);
  const pn = (id) => prods?.find((p) => p.id === id)?.name || `পণ্য #${id}`;
  P.innerHTML = `<p class="hint">দোকানদারের WhatsApp মেসেজ পড়ে AI যে অর্ডার বুঝেছে তা এখানে আসে। আপনি দেখে নিশ্চিত করলেই অর্ডার তৈরি হবে — AI নিজে কোনো অর্ডার Confirm করে না।</p>
    <div class="list">${(data || []).map((d) => `<div class="card"><div class="row between"><b>${esc(d.shops?.name || '')}</b><span class="chip ${d.needs_human ? 'warn' : 'ok'}">${d.needs_human ? 'যাচাই দরকার' : 'পরিষ্কার'} · ${bn(Math.round((d.confidence || 0) * 100))}%</span></div>
      <div class="small muted">"${esc(d.messages?.body || '')}" · ${dtt(d.created_at)}</div>
      <ul>${(d.items || []).map((i) => `<li>${esc(pn(i.product_id))} — ${bn(i.qty)} পিস</li>`).join('')}</ul>${d.reason ? `<div class="err small">${esc(d.reason)}</div>` : ''}
      <div class="row"><button class="p" data-ok="${d.id}">অর্ডার বানান</button><button class="d" data-no="${d.id}">বাতিল</button></div></div>`).join('') || '<div class="empty">যাচাইয়ের অপেক্ষায় কোনো খসড়া নেই</div>'}</div>`;
  P.querySelectorAll('[data-ok]').forEach((b) => b.onclick = async () => {
    const d = data.find((x) => x.id == b.dataset.ok); b.disabled = true;
    try {
      const { data: o, error } = await sb.from('orders').insert({ shop_id: d.shop_id, source: 'whatsapp_ai', notes: 'WhatsApp: ' + (d.messages?.body || '') }).select('id').single(); if (error) throw error;
      const { error: e2 } = await sb.from('order_items').insert(d.items.map((i) => ({ order_id: o.id, product_id: i.product_id, qty: i.qty }))); if (e2) throw e2;
      await sb.from('ai_order_drafts').update({ status: 'accepted', order_id: o.id }).eq('id', d.id);
      toast('অর্ডার তৈরি হয়েছে'); location.hash = `#/orders/${o.id}`;
    } catch (x) { toast(errMsg(x)); b.disabled = false; }
  });
  P.querySelectorAll('[data-no]').forEach((b) => b.onclick = async () => { await sb.from('ai_order_drafts').update({ status: 'rejected' }).eq('id', b.dataset.no); draftsView(P); });
}

// ---------------- templates ----------------
async function tpl(P) {
  const { data } = await sb.from('wa_templates').select('*').order('created_at', { ascending: false });
  const TS = { draft: ['খসড়া', 'gray'], submitted: ['Meta-তে জমা', 'warn'], approved: ['অনুমোদিত', 'ok'], rejected: ['বাতিল হয়েছে', 'bad'] };
  P.innerHTML = `<div class="card"><h3>নতুন Template</h3>
    <p class="hint">Meta আগে অনুমোদন না দিলে অফারের মেসেজ পাঠানো যায় না। এখানে লিখে একই লেখা Meta WhatsApp Manager-এ জমা দিন; অনুমোদন পেলে নিচে "অনুমোদিত" চাপুন। নাম শুধু ছোট ইংরেজি অক্ষর আর _ (যেমন eid_offer_2027)। দোকানের নাম বসাতে {{1}} লিখুন।</p>
    <div class="fgrid"><div class="f"><label for="nm">নাম</label><input id="nm" placeholder="new_product_offer"></div>
    <div class="f"><label for="hd">উপরে ছবি/ভিডিও</label><select id="hd"><option value="none">নেই</option><option value="image">ছবি</option><option value="video">ভিডিও</option></select></div>
    <div class="f"><label for="lg">ভাষা</label><select id="lg"><option value="bn">বাংলা</option><option value="en">English</option></select></div></div>
    <div class="f"><label for="bd">মেসেজ</label><textarea id="bd">আসসালামু আলাইকুম {{1}}, কোরিয়া থেকে নতুন চালান এসেছে! পাইকারি দামে অর্ডার করতে এই মেসেজে রিপ্লাই দিন।</textarea></div>
    <button class="p" id="sv">সেভ</button></div>
    <div class="list" style="margin-top:12px">${(data || []).map((t) => `<div class="item"><div class="grow"><div class="t">${esc(t.name)} <span class="chip ${TS[t.status][1]}">${TS[t.status][0]}</span></div><div class="s">${esc(t.body)}</div></div>
      <select data-t="${t.id}" style="max-width:150px">${Object.entries(TS).map(([k, [v]]) => `<option value="${k}" ${t.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}</div>`;
  P.querySelector('#sv').onclick = async () => {
    const name = P.querySelector('#nm').value.trim();
    if (!/^[a-z0-9_]+$/.test(name)) return toast('নাম শুধু ছোট ইংরেজি অক্ষর, সংখ্যা আর _');
    const { error } = await sb.from('wa_templates').insert({ name, body: P.querySelector('#bd').value, header_type: P.querySelector('#hd').value, language: P.querySelector('#lg').value });
    if (error) return toast(errMsg(error)); toast('Template সেভ হয়েছে'); tpl(P);
  };
  P.querySelectorAll('[data-t]').forEach((s) => s.onchange = async () => { await sb.from('wa_templates').update({ status: s.value }).eq('id', s.dataset.t); toast('আপডেট হয়েছে'); });
}

// ---------------- connection ----------------
async function set(P, st) {
  const sa = can('super_admin');
  const [{ data: cfg }, info] = await Promise.all([
    sb.from('app_settings').select('value').eq('key', 'whatsapp').maybeSingle(),
    sa ? sb.rpc('wa_setup_info').then((r) => r.data || {}) : Promise.resolve({})
  ]);
  const has = (k) => !!info.set?.[k];
  const hook = st.webhook || SUPABASE_URL + '/functions/v1/wa?hook=1';
  const ok = (k) => has(k) ? '<span class="chip ok">বসানো আছে</span>' : '<span class="chip warn">দেওয়া হয়নি</span>';
  const copyBox = (id, v) => `<div class="row" style="gap:6px"><input id="${id}" readonly value="${esc(v)}" style="flex:1;font-size:13px"><button type="button" data-copy="${id}">কপি</button></div>`;
  P.innerHTML = `<div class="card stack">
    <div class="row"><span class="chip ${st.configured ? 'ok' : 'warn'}">WhatsApp: ${st.configured ? 'চাবি বসানো আছে' : 'সংযুক্ত নয়'}</span><span class="chip ${st.ai ? 'ok' : 'warn'}">AI: ${st.ai ? 'চালু' : 'চালু নয়'}</span></div>
    ${st.configured ? '<button id="tst" class="p">সংযোগ পরীক্ষা করুন</button><div id="tres"></div>' : ''}
    ${sa ? `
    <h3>ধাপ ১: Meta-তে কাজ (একবারই)</h3>
    <ol class="small">
      <li>কম্পিউটার বা ফোনের ব্রাউজারে <b>business.facebook.com</b> খুলে আপনার Facebook দিয়ে Business অ্যাকাউন্ট বানান (ব্যবসার নাম: লাবণ্য কসমেটিকস)।</li>
      <li><b>developers.facebook.com</b> → My Apps → Create App → "Business" ধরন → তারপর WhatsApp যোগ করুন।</li>
      <li>WhatsApp → API Setup পাতায় "Add phone number" দিয়ে ব্যবসার জন্য <b>আলাদা একটা নম্বর</b> যোগ করুন (যে নম্বরে এখন সাধারণ WhatsApp চলছে সেটা হবে না)। SMS-এ আসা কোড দিয়ে যাচাই করুন।</li>
      <li>ওই পাতাতেই <b>Phone number ID</b> আর <b>WhatsApp Business Account ID</b> লেখা থাকে, কপি করে নিচে বসান।</li>
      <li>স্থায়ী Token: Business Settings → Users → System users → Add (Admin) → Generate token → আপনার App বাছুন, Expire: Never, অনুমতি <code>whatsapp_business_messaging</code> আর <code>whatsapp_business_management</code> → Token কপি করে নিচে বসান।</li>
      <li>App Secret: App-এর Settings → Basic → App secret → Show → কপি।</li>
    </ol>
    <h3>ধাপ ২: চাবিগুলো এখানে বসান</h3>
    <p class="hint">সেভ করার পর চাবিগুলো আর কেউ দেখতে পারবে না, আপনিও না; শুধু সার্ভার ব্যবহার করবে। বদলাতে চাইলে নতুনটা বসিয়ে আবার সেভ করুন। খালি রাখা ঘর আগের মতোই থাকবে।</p>
    <div class="f"><label for="k1">Phone number ID ${ok('WA_PHONE_ID')}</label><input id="k1" inputmode="numeric" placeholder="${info.phone_id ? esc(info.phone_id) : 'যেমন 1234567890123'}" autocomplete="off"></div>
    <div class="f"><label for="k2">Access Token (স্থায়ী) ${ok('WA_TOKEN')}</label><input id="k2" type="password" placeholder="EAA… দিয়ে শুরু" autocomplete="off"></div>
    <div class="f"><label for="k3">App Secret ${ok('WA_APP_SECRET')}</label><input id="k3" type="password" autocomplete="off"></div>
    <div class="f"><label for="k4">WhatsApp Business Account ID ${ok('WA_WABA_ID')}</label><input id="k4" inputmode="numeric" autocomplete="off"></div>
    <div class="f"><label for="k5">AI চাবি (Anthropic API key, ইচ্ছা হলে) ${ok('ANTHROPIC_API_KEY')}</label><input id="k5" type="password" placeholder="sk-ant-…" autocomplete="off"></div>
    <button class="p" id="sk">চাবি সেভ করুন</button>
    <h3>ধাপ ৩: Meta-কে আমাদের ঠিকানা দিন</h3>
    <p class="small">App → WhatsApp → Configuration → Webhook → Edit। নিচের দুটো কপি করে বসান, তারপর Verify and save। এরপর "Webhook fields"-এ <b>messages</b> Subscribe করুন।</p>
    <label class="small">Callback URL</label>${copyBox('cu', hook)}
    <label class="small">Verify token</label>${copyBox('vt', info.verify_token || '')}
    <h3>ধাপ ৪: Template</h3>
    <p class="small">দোকানদারকে প্রথম মেসেজ পাঠাতে Meta-র অনুমোদিত Template লাগে। WhatsApp Manager → Message templates-এ বানিয়ে জমা দিন, অনুমোদন হলে এখানকার "Template" ট্যাবে একই নাম দিয়ে যোগ করে "অনুমোদিত" করুন।</p>
    ` : '<p class="hint">সংযোগের চাবি শুধু মালিক বসাতে পারবেন।</p>'}
    ${sa ? `<div class="f"><label for="c">প্রতি Marketing মেসেজের খরচ (৳, Preview-এর হিসাবের জন্য)</label><div class="row"><input id="c" type="number" step="0.01" value="${cfg?.value?.cost_per_marketing_msg_bdt ?? 0}" style="max-width:140px"><button id="sc">সেভ</button></div></div>` : ''}
  </div>`;
  P.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => {
    const i = P.querySelector('#' + b.dataset.copy);
    try { await navigator.clipboard.writeText(i.value); } catch { i.select(); document.execCommand('copy'); }
    toast('কপি হয়েছে');
  });
  const sc = P.querySelector('#sc'); if (sc) sc.onclick = async () => {
    const { error } = await sb.from('app_settings').upsert({ key: 'whatsapp', value: { ...(cfg?.value || {}), cost_per_marketing_msg_bdt: +P.querySelector('#c').value } }); toast(error ? errMsg(error) : 'সেভ হয়েছে');
  };
  const sk = P.querySelector('#sk'); if (sk) sk.onclick = async () => {
    const v = (i) => P.querySelector('#' + i).value.trim();
    if (v('k1') && !/^\d{6,}$/.test(v('k1'))) return toast('Phone number ID শুধু সংখ্যা হয়');
    if (v('k4') && !/^\d{6,}$/.test(v('k4'))) return toast('Business Account ID শুধু সংখ্যা হয়');
    const p = { WA_PHONE_ID: v('k1'), WA_TOKEN: v('k2'), WA_APP_SECRET: v('k3'), WA_WABA_ID: v('k4'), ANTHROPIC_API_KEY: v('k5') };
    if (!Object.values(p).some(Boolean)) return toast('কোনো ঘরে কিছু লেখা হয়নি');
    sk.disabled = true;
    const { error } = await sb.rpc('set_private_settings', { p });
    sk.disabled = false;
    if (error) return toast(errMsg(error));
    toast('চাবি সেভ হয়েছে');
    const ns = await callFn('wa', { action: 'status' }).catch(() => st);
    set(P, ns);
  };
  const tst = P.querySelector('#tst'); if (tst) tst.onclick = async () => {
    const out = P.querySelector('#tres'); tst.disabled = true; out.innerHTML = '<p class="hint">Meta-র সাথে কথা বলা হচ্ছে…</p>';
    const r = await callFn('wa', { action: 'test' }).catch((x) => ({ ok: false, error: errMsg(x) }));
    tst.disabled = false;
    out.innerHTML = r.ok
      ? `<div class="card" style="border-color:var(--ok)">✅ সংযোগ ঠিক আছে। নম্বর: <b>${esc(r.number || '')}</b>${r.name ? ` · নাম: ${esc(r.name)}` : ''}${r.quality ? ` · মান: ${esc(r.quality)}` : ''}</div>`
      : `<div class="card" style="border-color:var(--bad)">❌ সংযোগ হয়নি: ${esc(r.error || 'অজানা সমস্যা')}<br><span class="small">Token বা Phone number ID ভুল হতে পারে, বা Token-এর মেয়াদ শেষ।</span></div>`;
  };
}
