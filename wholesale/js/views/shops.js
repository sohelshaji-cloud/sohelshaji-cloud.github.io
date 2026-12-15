import { sb, state, bn, num, money, esc, toast, errMsg, can, L, loadGeo, geoName, normPhone, showPhone, getGPS, shrinkImage, uploadShopPhoto, photoUrl, queue, blobToDataURL, dt, dtt, orderChip, interestChip, modal, closeModal, toCSV, download } from '../core.js';

const V = () => document.getElementById('view');
const opt = (arr, sel, ph) => `${ph ? `<option value="">${ph}</option>` : ''}${arr.map((x) => `<option value="${x.id}" ${String(x.id) === String(sel) ? 'selected' : ''}>${esc(x.name_bn || x.name || x.full_name)}</option>`).join('')}`;

// ---------------- list ----------------
const F = { q: '', div: '', dis: '', upa: '', interest: '', cat: '', emp: '' };
export async function list() {
  const geo = await loadGeo();
  let emps = [];
  if (can('super_admin', 'manager')) emps = (await sb.from('profiles').select('id,full_name').eq('role', 'marketing').order('full_name')).data || [];
  V().innerHTML = `
  <div class="top"><h1>দোকান</h1>${can('super_admin') ? '<button id="imp">Excel থেকে আনুন</button><button id="exp">Excel-এ নামান</button>' : ''}</div>
  <div class="filters">
    <input id="q" placeholder="নাম বা নম্বর দিয়ে খুঁজুন" value="${esc(F.q)}">
    <select id="div">${opt(geo.div, F.div, 'সব বিভাগ')}</select>
    <select id="dis"></select>
    <select id="upa"></select>
    <select id="interest"><option value="">সব আগ্রহ</option>${Object.entries(L.interest).map(([k, v]) => `<option value="${k}" ${F.interest === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <select id="cat"><option value="">সব ধরন</option>${Object.entries(L.category).map(([k, v]) => `<option value="${k}" ${F.cat === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    ${emps.length ? `<select id="emp">${opt(emps, F.emp, 'সব কর্মচারী')}</select>` : ''}
  </div>
  <div id="cnt" class="muted small"></div>
  <div id="res" class="list"></div>
  ${can('super_admin', 'manager', 'marketing') ? '<a class="btn p fab" href="#/shops/new">+ নতুন দোকান</a>' : ''}`;
  const $ = (id) => document.getElementById(id);
  const fillDis = () => { $('dis').innerHTML = opt(geo.dis.filter((d) => !F.div || d.division_id == F.div), F.dis, 'সব জেলা'); };
  const fillUpa = () => { $('upa').innerHTML = opt(geo.upa.filter((u) => F.dis && u.district_id == F.dis), F.upa, 'সব উপজেলা'); };
  fillDis(); fillUpa();
  let t;
  const go = () => { clearTimeout(t); t = setTimeout(search, 250); };
  $('q').oninput = (e) => { F.q = e.target.value; go(); };
  $('div').onchange = (e) => { F.div = e.target.value; F.dis = ''; F.upa = ''; fillDis(); fillUpa(); go(); };
  $('dis').onchange = (e) => { F.dis = e.target.value; F.upa = ''; fillUpa(); go(); };
  $('upa').onchange = (e) => { F.upa = e.target.value; go(); };
  $('interest').onchange = (e) => { F.interest = e.target.value; go(); };
  $('cat').onchange = (e) => { F.cat = e.target.value; go(); };
  if ($('emp')) $('emp').onchange = (e) => { F.emp = e.target.value; go(); };
  if ($('exp')) $('exp').onclick = exportCSV;
  if ($('imp')) $('imp').onclick = () => import('./shop-import.js').then((m) => m.importModal(search));
  search();
}

function query(sel = 'id,shop_code,name,owner_name,whatsapp,district_id,upazila_id,interest_level,status,category,last_order_at,total_purchase,follow_up_date,markets(name)', count = true) {
  let q = sb.from('shops').select(sel, count ? { count: 'exact' } : undefined);
  if (F.q) {
    const ph = normPhone(F.q);
    q = ph ? q.eq('whatsapp', '+88' + ph) : q.or(`name.ilike.%${F.q.replace(/[%,()]/g, '')}%,owner_name.ilike.%${F.q.replace(/[%,()]/g, '')}%,shop_code.ilike.%${F.q.replace(/[%,()]/g, '')}%`);
  }
  if (F.div) q = q.eq('division_id', F.div);
  if (F.dis) q = q.eq('district_id', F.dis);
  if (F.upa) q = q.eq('upazila_id', F.upa);
  if (F.interest) q = q.eq('interest_level', F.interest);
  if (F.cat) q = q.eq('category', F.cat);
  if (F.emp) q = q.eq('assigned_employee', F.emp);
  return q;
}

async function search() {
  const res = document.getElementById('res'); if (!res) return;
  const { data, count, error } = await query().order('created_at', { ascending: false }).limit(200);
  if (error) { res.innerHTML = `<div class="err">${esc(errMsg(error))}</div>`; return; }
  document.getElementById('cnt').textContent = `${bn(count ?? data.length)}টি দোকান${(count || 0) > 200 ? ' (প্রথম ২০০টি দেখানো হচ্ছে)' : ''}`;
  const pending = queue.all().filter((j) => j.kind === 'shop');
  res.innerHTML = pending.map((j) => `<div class="item"><div class="grow"><div class="t">${esc(j.row.name)}</div><div class="s">${showPhone(j.row.whatsapp)}</div></div><span class="chip warn">নেট এলে সেভ হবে</span></div>`).join('') +
    (data.length ? data.map((s) => `<a class="item" href="#/shops/${s.id}"><div class="grow"><div class="t">${esc(s.name)}</div>
      <div class="s">${esc(s.owner_name || '')} · ${showPhone(s.whatsapp)} · ${esc([s.markets?.name, geoName('upa', s.upazila_id), geoName('dis', s.district_id)].filter(Boolean).join(', '))}</div></div>
      <div style="text-align:right">${interestChip(s.interest_level)}<div class="s" style="margin-top:4px">${L.category[s.category]}</div></div></a>`).join('')
      : '<div class="empty">কোনো দোকান পাওয়া যায়নি</div>');
}

async function exportCSV() {
  const { data, error } = await query('shop_code,name,owner_name,mobile,whatsapp,division_id,district_id,upazila_id,address,shop_type,product_interest,interest_level,status,category,total_orders,total_purchase,last_order_at,opted_out,created_at,markets(name),profiles!shops_assigned_employee_fkey(full_name)', false).order('created_at').limit(50000);
  if (error) return toast(errMsg(error));
  const csv = toCSV(data, [['shop_code', 'Shop ID'], ['name', 'দোকান'], ['owner_name', 'মালিক'], ['mobile', 'মোবাইল'], [(r) => showPhone(r.whatsapp).replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c)), 'WhatsApp'],
    [(r) => geoName('div', r.division_id), 'বিভাগ'], [(r) => geoName('dis', r.district_id), 'জেলা'], [(r) => geoName('upa', r.upazila_id), 'উপজেলা'], [(r) => r.markets?.name, 'বাজার'], ['address', 'ঠিকানা'],
    ['shop_type', 'ধরন'], [(r) => (r.product_interest || []).join('; '), 'আগ্রহের পণ্য'], [(r) => L.interest[r.interest_level], 'আগ্রহ'], [(r) => L.shopStatus[r.status], 'Status'], [(r) => L.category[r.category], 'Category'],
    ['total_orders', 'মোট অর্ডার'], ['total_purchase', 'মোট কেনা'], ['last_order_at', 'শেষ অর্ডার'], [(r) => r.opted_out ? 'হ্যাঁ' : '', 'Opt-out'], [(r) => r.profiles?.full_name, 'কর্মচারী'], ['created_at', 'যোগের তারিখ']]);
  download(`shops-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  toast(`${bn(data.length)}টি দোকান নামানো হয়েছে`);
}

// ---------------- add / edit ----------------
export async function form(id) {
  const geo = await loadGeo();
  let s = { interest_level: 'medium', product_interest: [], status: 'new_lead' };
  if (id) { const r = await sb.from('shops').select('*').eq('id', id).single(); if (r.error) throw r.error; s = r.data; }
  let emps = [];
  if (can('super_admin', 'manager')) emps = (await sb.from('profiles').select('id,full_name').in('role', ['marketing', 'manager', 'super_admin']).eq('active', true).order('full_name')).data || [];
  const dis0 = s.district_id ? geo.dis.find((d) => d.id === s.district_id) : null;
  const divSel = s.division_id || dis0?.division_id || '';
  V().innerHTML = `
  <div class="top"><h1>${id ? 'দোকান এডিট' : 'নতুন দোকান'}</h1></div>
  <form id="f" class="card" novalidate>
    <div class="fgrid">
      <div class="f"><label for="name">দোকানের নাম *</label><input id="name" required value="${esc(s.name)}"></div>
      <div class="f"><label for="owner">মালিকের নাম</label><input id="owner" value="${esc(s.owner_name)}"></div>
      <div class="f"><label for="wa">WhatsApp নম্বর *</label><input id="wa" inputmode="tel" placeholder="01XXXXXXXXX" required value="${esc(showPhone(s.whatsapp))}"><div id="dup"></div></div>
      <div class="f"><label for="mob">অন্য মোবাইল নম্বর</label><input id="mob" inputmode="tel" value="${esc(showPhone(s.mobile))}"></div>
      <div class="f"><label for="div">বিভাগ</label><select id="div">${opt(geo.div, divSel, 'বাছাই করুন')}</select></div>
      <div class="f"><label for="dis">জেলা</label><select id="dis"></select></div>
      <div class="f"><label for="upa">উপজেলা</label><select id="upa"></select></div>
      <div class="f"><label for="mkt">বাজার</label><select id="mkt"></select><input id="mktNew" placeholder="নতুন বাজারের নাম লিখুন" hidden style="margin-top:6px"></div>
    </div>
    <div class="f"><label for="addr">পুরো ঠিকানা</label><input id="addr" value="${esc(s.address)}"></div>
    <div class="fgrid">
      <div class="f"><label for="type">দোকানের ধরন</label><select id="type"><option value="">বাছাই করুন</option>${L.shopTypes.map((t) => `<option ${s.shop_type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="f"><label for="fu">Follow-up তারিখ</label><input id="fu" type="date" value="${esc(s.follow_up_date || '')}"></div>
    </div>
    <div class="f"><label>আগ্রহের মাত্রা</label><div class="seg" id="lvl">${Object.entries(L.interest).map(([k, v]) => `<button type="button" data-v="${k}" class="${s.interest_level === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
    <div class="f"><label>কোন পণ্যে আগ্রহ</label><div class="seg" id="pi">${L.interests.map((t) => `<button type="button" data-v="${t}" class="${(s.product_interest || []).includes(t) ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    ${id ? `<div class="f"><label for="st">Status</label><select id="st">${Object.entries(L.shopStatus).map(([k, v]) => `<option value="${k}" ${s.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>` : ''}
    ${emps.length ? `<div class="f"><label for="emp">দায়িত্বে থাকা কর্মচারী</label><select id="emp">${opt(emps, s.assigned_employee || state.user.id)}</select></div>` : ''}
    <div class="f"><label for="notes">নোট</label><textarea id="notes">${esc(s.notes)}</textarea></div>
    <div class="fgrid">
      <div class="f"><label>দোকানের লোকেশন (GPS)${id ? '' : ' *'}</label><button type="button" id="gpsb" class="wide">লোকেশন নিন</button><div id="gps" class="hint">${s.lat ? `আগে নেওয়া: ${bn(s.lat.toFixed(5))}, ${bn(s.lng.toFixed(5))}` : ''}</div></div>
      <div class="f"><label for="ph">দোকানের ছবি${id ? '' : ' *'}</label><input id="ph" type="file" accept="image/*" capture="environment"><img id="prev" class="photo" hidden alt=""></div>
    </div>
    <button class="p wide" id="save">${id ? 'পরিবর্তন সেভ করুন' : 'দোকান সেভ করুন'}</button>
    <p id="e" class="err"></p>
  </form>`;
  const $ = (i) => document.getElementById(i);
  let gps = s.lat ? { lat: s.lat, lng: s.lng } : null, photo = null, dupBad = false;
  let cur = { div: divSel, dis: s.district_id || '', upa: s.upazila_id || '', mkt: s.market_id || '' };
  const fillDis = () => { $('dis').innerHTML = opt(geo.dis.filter((d) => d.division_id == cur.div), cur.dis, 'বাছাই করুন'); };
  const fillUpa = () => { $('upa').innerHTML = opt(geo.upa.filter((u) => u.district_id == cur.dis), cur.upa, 'বাছাই করুন'); };
  const fillMkt = async () => {
    let m = [];
    if (cur.upa && navigator.onLine) m = (await sb.from('markets').select('id,name').eq('upazila_id', cur.upa).order('name')).data || [];
    $('mkt').innerHTML = opt(m, cur.mkt, cur.upa ? 'বাছাই করুন' : 'আগে উপজেলা বাছাই করুন') + (cur.upa ? '<option value="new">+ নতুন বাজার যোগ করুন</option>' : '');
    $('mktNew').hidden = true;
  };
  fillDis(); fillUpa(); fillMkt();
  $('div').onchange = (e) => { cur.div = e.target.value; cur.dis = cur.upa = cur.mkt = ''; fillDis(); fillUpa(); fillMkt(); };
  $('dis').onchange = (e) => { cur.dis = e.target.value; cur.upa = cur.mkt = ''; fillUpa(); fillMkt(); };
  $('upa').onchange = (e) => { cur.upa = e.target.value; cur.mkt = ''; fillMkt(); };
  $('mkt').onchange = (e) => { cur.mkt = e.target.value; $('mktNew').hidden = e.target.value !== 'new'; if (e.target.value === 'new') $('mktNew').focus(); };
  $('lvl').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $('lvl').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
  $('pi').onclick = (e) => { const b = e.target.closest('button'); if (b) b.classList.toggle('on'); };

  // live duplicate / wrong number check
  let dt0;
  $('wa').oninput = () => {
    clearTimeout(dt0); dupBad = false; $('dup').innerHTML = '';
    const v = $('wa').value.trim(); if (v.length < 6) return;
    dt0 = setTimeout(async () => {
      const p = normPhone(v);
      if (!p) { dupBad = true; $('dup').innerHTML = '<div class="dup bad">নম্বর ঠিক নেই — ১১ সংখ্যার 01XXXXXXXXX দিন</div>'; return; }
      if (id && '+88' + p === s.whatsapp) return;
      if (!navigator.onLine) { $('dup').innerHTML = '<div class="dup ok">নম্বর ঠিক আছে (নেট এলে Duplicate চেক হবে)</div>'; return; }
      const { data } = await sb.rpc('check_duplicate_shop', { p_whatsapp: p });
      const r = data?.[0];
      if (r?.phone_exists) { dupBad = true; $('dup').innerHTML = '<div class="dup bad">এই নম্বরে আগে থেকেই একটি দোকান আছে — আবার যোগ করা যাবে না</div>'; }
      else $('dup').innerHTML = '<div class="dup ok">নম্বর ঠিক আছে, নতুন দোকান</div>';
    }, 400);
  };
  const takeGPS = async () => {
    $('gps').textContent = 'লোকেশন নেওয়া হচ্ছে…';
    const g = await getGPS();
    if (g) { gps = g; $('gps').innerHTML = `<span class="okt">লোকেশন নেওয়া হয়েছে (±${bn(Math.round(g.acc))} মিটার)</span>`; }
    else $('gps').innerHTML = '<span class="err">লোকেশন পাওয়া যায়নি — ফোনের Location চালু করে আবার চাপুন</span>';
  };
  $('gpsb').onclick = takeGPS;
  if (!id) takeGPS();
  $('ph').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    photo = await shrinkImage(f); $('prev').src = URL.createObjectURL(photo); $('prev').hidden = false;
  };

  $('f').onsubmit = async (e) => {
    e.preventDefault(); $('e').textContent = '';
    const name = $('name').value.trim(), p = normPhone($('wa').value);
    const miss = [];
    if (!name) miss.push('দোকানের নাম');
    if (!p) miss.push('সঠিক WhatsApp নম্বর');
    if (!id && !gps) miss.push('GPS লোকেশন');
    if (!id && !photo) miss.push('দোকানের ছবি');
    if (miss.length) { $('e').textContent = 'দরকার: ' + miss.join(', '); return; }
    if (dupBad) { $('e').textContent = 'নম্বরটি ঠিক করুন'; return; }
    const btn = $('save'); btn.disabled = true;
    try {
      let market_id = cur.mkt && cur.mkt !== 'new' ? +cur.mkt : null;
      if (cur.mkt === 'new' && $('mktNew').value.trim() && navigator.onLine) {
        const nm = $('mktNew').value.trim();
        const r = await sb.from('markets').insert({ upazila_id: +cur.upa, name: nm }).select('id').single();
        market_id = r.data?.id || (await sb.from('markets').select('id').eq('upazila_id', cur.upa).eq('name', nm).single()).data?.id || null;
      }
      const row = {
        name, owner_name: $('owner').value.trim() || null, whatsapp: p, mobile: $('mob').value.trim() || null,
        division_id: cur.div ? +cur.div : null, district_id: cur.dis ? +cur.dis : null, upazila_id: cur.upa ? +cur.upa : null, market_id,
        address: $('addr').value.trim() || null, shop_type: $('type').value || null, follow_up_date: $('fu').value || null,
        interest_level: $('lvl').querySelector('.on')?.dataset.v || 'medium',
        product_interest: [...$('pi').querySelectorAll('.on')].map((b) => b.dataset.v), notes: $('notes').value.trim() || null,
        lat: gps?.lat ?? null, lng: gps?.lng ?? null
      };
      if (id && $('st')) row.status = $('st').value;
      if ($('emp')) row.assigned_employee = $('emp').value;
      else if (!id) row.assigned_employee = state.user.id;
      if (!id) row.source = 'manual';

      if (!id && !navigator.onLine) {
        queue.add({ kind: 'shop', row, photo: photo ? await blobToDataURL(photo) : null });
        toast('নেট নেই — দোকান ফোনে জমা রইল, নেট এলে নিজে থেকে সেভ হবে');
        location.hash = '#/shops'; return;
      }
      if (photo) row.photo_path = await uploadShopPhoto(photo);
      if (id) {
        const { error } = await sb.from('shops').update(row).eq('id', id); if (error) throw error;
        toast('সেভ হয়েছে'); location.hash = `#/shops/${id}`;
      } else {
        const { data, error } = await sb.from('shops').insert(row).select('id').single(); if (error) throw error;
        await sb.from('shop_interactions').insert({ shop_id: data.id, kind: 'visit', note: 'দোকান যোগ করা হয়েছে', lat: row.lat, lng: row.lng });
        toast('দোকান সেভ হয়েছে'); location.hash = `#/shops/${data.id}`;
      }
    } catch (x) { $('e').textContent = errMsg(x); btn.disabled = false; }
  };
}

// ---------------- detail ----------------
export async function detail(id) {
  await loadGeo();
  const [{ data: s, error }, { data: inter }, { data: ords }] = await Promise.all([
    sb.from('shops').select('*, markets(name), profiles!shops_assigned_employee_fkey(full_name)').eq('id', id).single(),
    sb.from('shop_interactions').select('*, profiles(full_name)').eq('shop_id', id).order('created_at', { ascending: false }).limit(30),
    sb.from('orders').select('id,order_no,status,total,created_at').eq('shop_id', id).order('created_at', { ascending: false }).limit(20)
  ]);
  if (error) throw error;
  const img = await photoUrl(s.photo_path);
  const wa = s.whatsapp.replace('+', '');
  const kindL = { visit: 'ভিজিট', call: 'কল', whatsapp: 'WhatsApp', note: 'নোট', status_change: 'Status', follow_up: 'Follow-up' };
  V().innerHTML = `
  <div class="top"><h1>${esc(s.name)}</h1><a class="btn" href="#/shops/${id}/edit">এডিট</a></div>
  <div class="grid g2">
    <div class="card stack">
      ${img ? `<img class="photo" src="${esc(img)}" alt="দোকানের ছবি">` : ''}
      <div class="row">${interestChip(s.interest_level)}<span class="chip">${L.shopStatus[s.status]}</span><span class="chip gray">${L.category[s.category]}</span>${s.opted_out ? '<span class="chip bad">Opt-out</span>' : ''}${s.whatsapp_state === 'invalid' ? '<span class="chip bad">ভুল নম্বর</span>' : ''}</div>
      <div><b>${esc(s.owner_name || '')}</b> <span class="muted small">${esc(s.shop_code || '')}</span><br>
        WhatsApp: ${showPhone(s.whatsapp)}${s.mobile ? ` · মোবাইল: ${showPhone(s.mobile)}` : ''}<br>
        ${esc([s.address, s.markets?.name, geoName('upa', s.upazila_id), geoName('dis', s.district_id), geoName('div', s.division_id)].filter(Boolean).join(', '))}<br>
        <span class="muted small">ধরন: ${esc(s.shop_type || '—')} · আগ্রহ: ${esc((s.product_interest || []).join(', ') || '—')}<br>
        কর্মচারী: ${esc(s.profiles?.full_name || '—')} · যোগ: ${dt(s.created_at)}${s.follow_up_date ? ` · Follow-up: ${dt(s.follow_up_date)}` : ''}</span></div>
      ${s.notes ? `<div class="muted">${esc(s.notes)}</div>` : ''}
      <div class="row">
        <a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn" href="tel:${esc(s.whatsapp)}">কল</a>
        ${s.lat ? `<a class="btn" href="https://maps.google.com/?q=${s.lat},${s.lng}" target="_blank" rel="noopener">ম্যাপ</a>` : ''}
        <a class="btn p" href="#/orders/new?shop=${id}">+ অর্ডার</a>
      </div>
    </div>
    <div class="card">
      <h3>কাজ লিখে রাখুন</h3>
      <div class="row" style="margin-bottom:8px"><button data-k="visit">ভিজিট (GPS সহ)</button><button data-k="call">কল করেছি</button><button data-k="note">নোট</button><button data-k="follow_up">Follow-up তারিখ</button></div>
      <h3 style="margin-top:12px">ইতিহাস</h3>
      ${inter?.length ? `<div class="list">${inter.map((i) => `<div class="item"><div class="grow"><div class="t">${kindL[i.kind] || i.kind}${i.lat ? ' 📍' : ''}</div><div class="s">${esc(i.note || '')}</div><div class="s">${esc(i.profiles?.full_name || '')} · ${dtt(i.created_at)}</div></div></div>`).join('')}</div>` : '<p class="muted">এখনো কিছু লেখা হয়নি</p>'}
    </div>
    <div class="card"><h3>অর্ডার</h3>
      <p class="muted small">মোট অর্ডার ${num(s.total_orders)} · মোট কেনা ${money(s.total_purchase)}${s.last_order_at ? ` · শেষ অর্ডার ${dt(s.last_order_at)}` : ''}</p>
      ${ords?.length ? `<div class="list">${ords.map((o) => `<a class="item" href="#/orders/${o.id}"><div class="grow"><div class="t">${esc(o.order_no)}</div><div class="s">${dt(o.created_at)} · ${money(o.total)}</div></div>${orderChip(o.status)}</a>`).join('')}</div>` : '<p class="muted">কোনো অর্ডার নেই</p>'}
    </div>
  </div>`;
  V().querySelectorAll('[data-k]').forEach((b) => b.onclick = () => logAction(id, b.dataset.k));
}

function logAction(shopId, kind) {
  const isFU = kind === 'follow_up';
  modal(`<h2>${{ visit: 'ভিজিট লিখুন', call: 'কল লিখুন', note: 'নোট লিখুন', follow_up: 'Follow-up তারিখ' }[kind]}</h2>
    ${isFU ? '<div class="f"><label for="d">তারিখ</label><input id="d" type="date"></div>' : ''}
    <div class="f"><label for="n">কী কথা হলো</label><textarea id="n"></textarea></div>
    ${kind === 'visit' ? '<p class="hint" id="g">লোকেশন নেওয়া হচ্ছে…</p>' : ''}
    <div class="row" style="justify-content:flex-end"><button id="c">বাতিল</button><button class="p" id="s">সেভ</button></div>`, async (m) => {
    let gps = null;
    if (kind === 'visit') getGPS().then((g) => { gps = g; const el = m.querySelector('#g'); if (el) el.textContent = g ? 'লোকেশন নেওয়া হয়েছে' : 'লোকেশন পাওয়া যায়নি'; });
    m.querySelector('#c').onclick = closeModal;
    m.querySelector('#s').onclick = async () => {
      const note = m.querySelector('#n').value.trim();
      const row = { shop_id: shopId, kind, note: note || null, lat: gps?.lat ?? null, lng: gps?.lng ?? null };
      try {
        if (isFU) {
          const d = m.querySelector('#d').value; if (!d) return toast('তারিখ দিন');
          const { error } = await sb.from('shops').update({ follow_up_date: d }).eq('id', shopId); if (error) throw error;
          row.note = `Follow-up: ${d}${note ? ' — ' + note : ''}`;
        }
        if (!navigator.onLine) { queue.add({ kind: 'interaction', row }); toast('নেট এলে সেভ হবে'); closeModal(); return; }
        const { error } = await sb.from('shop_interactions').insert(row); if (error) throw error;
        if (kind !== 'note') await sb.from('shops').update({ status: 'contacted' }).eq('id', shopId).eq('status', 'new_lead');
        closeModal(); toast('সেভ হয়েছে'); detail(shopId);
      } catch (x) { toast(errMsg(x)); }
    };
  });
}
