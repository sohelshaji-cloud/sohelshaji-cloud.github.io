import { confirmBox, telInput, sb, state, bn, num, money, esc, toast, errMsg, can, L, loadGeo, geoName, normPhone, showPhone, getGPS, shrinkImage, uploadShopPhoto, photoUrl, queue, blobToDataURL, dt, dtt, orderChip, interestChip, modal, closeModal, toCSV, download } from '../core.js';

const V = () => document.getElementById('view');
const LAST_AREA = 'kcw-last-area';
const opt = (arr, sel, ph) => `${ph ? `<option value="">${ph}</option>` : ''}${arr.map((x) => `<option value="${x.id}" ${String(x.id) === String(sel) ? 'selected' : ''}>${esc(x.name_bn || x.name || x.full_name)}</option>`).join('')}`;

// ---------------- list ----------------
let selecting = false; const SEL = new Set();
const F = { q: '', div: '', dis: '', upa: '', interest: '', cat: '', emp: '' };
export async function list() {
  const geo = await loadGeo();
  let emps = [];
  if (can('super_admin', 'manager')) emps = (await sb.from('profiles').select('id,full_name').eq('role', 'marketing').order('full_name')).data || [];
  V().innerHTML = `
  <div class="top"><h1>দোকান</h1><a class="btn" href="#/shops/areas">এলাকা অনুযায়ী নম্বর</a>${can('super_admin') ? '<button id="imp">Excel থেকে আনুন</button><button id="exp">Excel-এ নামান</button><button id="selm">বাছাই করে মুছুন</button>' : ''}</div>
  <div id="selbar" class="card row" style="display:none;justify-content:space-between;position:sticky;top:0;z-index:5"><span id="selc">০টি বাছাই করা</span><span class="row" style="gap:8px"><button id="selx">বাতিল</button><button class="p" id="seld" style="background:#c0392b;border-color:var(--bad)">মুছুন</button></span></div>
  <div class="filters">
    <input id="q" placeholder="নাম বা নম্বর দিয়ে খুঁজুন" value="${esc(F.q)}">
    <select id="div">${opt(geo.div, F.div, 'সব বিভাগ')}</select>
    <select id="dis"></select>
    <select id="upa"></select>
    <select id="interest"><option value="">সব আগ্রহ</option>${Object.entries(L.interest).map(([k, v]) => `<option value="${k}" ${F.interest === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <select id="cat"><option value="">সব ধরন</option>${Object.entries(L.category).map(([k, v]) => `<option value="${k}" ${F.cat === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    ${emps.length ? `<select id="emp">${opt(emps, F.emp, 'টিমের সবাই')}</select>` : ''}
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
  if ($('selm')) {
    const bar = $('selbar'), cnt = () => { $('selc').textContent = `${bn(SEL.size)}টি বাছাই করা`; };
    $('selm').onclick = () => { selecting = true; SEL.clear(); cnt(); bar.style.display = 'flex'; search(); };
    $('selx').onclick = () => { selecting = false; SEL.clear(); bar.style.display = 'none'; search(); };
    $('res').addEventListener('click', (e) => {
      if (!selecting) return; const a = e.target.closest('[data-sid]'); if (!a) return;
      e.preventDefault(); const id = +a.dataset.sid; SEL.has(id) ? SEL.delete(id) : SEL.add(id);
      a.classList.toggle('sel', SEL.has(id)); a.querySelector('input').checked = SEL.has(id); cnt();
    });
    $('seld').onclick = async () => {
      if (!SEL.size) return toast('আগে দোকান বাছাই করুন');
      if (!(await removeShops([...SEL]))) return;
      selecting = false; SEL.clear(); bar.style.display = 'none'; search();
    };
  }
  if ($('imp')) $('imp').onclick = () => import('./shop-import.js').then((m) => m.importModal(search));
  search();
}

function query(sel = 'id,shop_code,name,owner_name,whatsapp,district_id,upazila_id,interest_level,status,category,last_order_at,total_purchase,follow_up_date,markets(name)', count = true) {
  let q = sb.from('shops').select(sel, count ? { count: 'exact' } : undefined).is('deleted_at', null);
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
    (data.length ? data.map((s) => `<a class="item${SEL.has(s.id) ? ' sel' : ''}" href="#/shops/${s.id}" data-sid="${s.id}">${selecting ? `<input type="checkbox" tabindex="-1" style="width:22px;min-height:22px;flex:none" ${SEL.has(s.id) ? 'checked' : ''} aria-label="বাছাই">` : ''}<div class="grow"><div class="t">${esc(s.name)}</div>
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
    ['total_orders', 'মোট অর্ডার'], ['total_purchase', 'মোট কেনা'], ['last_order_at', 'শেষ অর্ডার'], [(r) => r.opted_out ? 'হ্যাঁ' : '', 'Opt-out'], [(r) => r.profiles?.full_name, 'টিম সদস্য'], ['created_at', 'যোগের তারিখ']]);
  download(`shops-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  toast(`${bn(data.length)}টি দোকান নামানো হয়েছে`);
}

// ---------------- add / edit ----------------
// how many shops this person added today (saved ones plus ones waiting on the phone for the net)
async function todayCount() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const waiting = queue.all().filter((j) => j.kind === 'shop').length;
  if (!navigator.onLine) return waiting;
  const { count, error } = await sb.from('shops').select('id', { count: 'exact', head: true }).eq('created_by', state.user.id).is('deleted_at', null).gte('created_at', d.toISOString());
  return error ? null : (count || 0) + waiting;
}
export async function form(id) {
  const geo = await loadGeo();
  let s = { interest_level: 'medium', product_interest: [], status: 'new_lead' };
  if (id) { const r = await sb.from('shops').select('*').eq('id', id).single(); if (r.error) throw r.error; s = r.data; }
  let emps = [];
  if (can('super_admin', 'manager')) emps = (await sb.from('profiles').select('id,full_name').in('role', ['marketing', 'manager', 'super_admin']).eq('active', true).order('full_name')).data || [];
  // a new shop starts in the same area as the last one saved on this phone (field staff add many shops in one market)
  let last = {}; if (!id) { try { last = JSON.parse(localStorage.getItem(LAST_AREA) || '{}') || {}; } catch {} }
  if (!id && last.dis) Object.assign(s, { division_id: last.div ? +last.div : null, district_id: +last.dis, upazila_id: last.upa ? +last.upa : null, market_id: last.mkt && last.mkt !== 'new' ? +last.mkt : null });
  const dis0 = s.district_id ? geo.dis.find((d) => d.id === s.district_id) : null;
  const divSel = s.division_id || dis0?.division_id || '';
  // the owner may add a shop from abroad (from a list), so only field staff must take the photo and GPS
  const mustProof = !id && !can('super_admin');
  V().innerHTML = `
  <div class="top"><h1>${id ? 'দোকান এডিট' : 'নতুন দোকান'}</h1></div>
  ${id ? '' : '<div id="todayN" class="dup ok" style="margin-bottom:10px" hidden></div>'}
  <form id="f" class="card" novalidate>
    <div class="f"><label for="ph" class="big">১. দোকানের ছবি${mustProof ? ' *' : ''}</label><input id="ph" type="file" accept="image/*" capture="environment"><img id="prev" class="photo" hidden alt="">
      <div id="gps" class="hint">${s.lat ? 'লোকেশন নেওয়া আছে' : ''}</div><button type="button" id="gpsb" class="small" hidden>আবার লোকেশন নিন</button></div>
    <div class="f"><label for="name" class="big">২. দোকানের নাম *</label><input id="name" required value="${esc(s.name)}"></div>
    <div class="f"><label for="wa" class="big">৩. WhatsApp নম্বর *</label>${telInput('wa', s.whatsapp, 'required')}<div id="dup"></div></div>
    <div class="f"><label for="mob">দোকানের আরেকটি নম্বর (থাকলে)</label>${telInput('mob', s.mobile)}</div>
    <div class="f"><label class="big">৪. এলাকা</label>${!id && last.dis ? '<p class="hint" style="margin:0 0 6px">আগের দোকানের এলাকাই বসানো আছে।</p>' : ''}
      <div class="fgrid">
        <select id="dis" aria-label="জেলা"></select>
        <select id="upa" aria-label="থানা"></select>
        <select id="mkt" aria-label="বাজার"></select>
      </div>
      <input id="mktNew" placeholder="নতুন বাজারের নাম লিখুন" hidden style="margin-top:6px">
      <input id="addr" value="${esc(s.address)}" placeholder="ঠিকানা: রাস্তা বা পাশে কী আছে (থাকলে)" style="margin-top:8px" aria-label="ঠিকানা"></div>
    <details class="more-stats" ${id ? 'open' : ''}><summary>আরও তথ্য (দরকার নেই, চাইলে)</summary>
      <div class="f"><label for="owner">মালিকের নাম</label><input id="owner" value="${esc(s.owner_name)}"></div>
      <div class="f"><label>আগ্রহ</label><div class="seg" id="lvl">${Object.entries(L.interest).map(([k, v]) => `<button type="button" data-v="${k}" class="${s.interest_level === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <div class="f"><label>কোন পণ্যে আগ্রহ</label><div class="seg" id="pi">${L.interests.map((t) => `<button type="button" data-v="${t}" class="${(s.product_interest || []).includes(t) ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="fgrid">
        <div class="f"><label for="type">দোকানের ধরন</label><select id="type"><option value="">বাছাই করুন</option>${L.shopTypes.map((t) => `<option ${s.shop_type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="f"><label for="fu">আবার যোগাযোগের তারিখ</label><input id="fu" type="date" value="${esc(s.follow_up_date || '')}"></div>
      </div>
      ${id ? `<div class="f"><label for="st">অবস্থা</label><select id="st">${Object.entries(L.shopStatus).map(([k, v]) => `<option value="${k}" ${s.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>` : ''}
      ${emps.length ? `<div class="f"><label for="emp">দায়িত্বে থাকা টিম সদস্য</label><select id="emp">${opt(emps, s.assigned_employee || state.user.id)}</select></div>` : ''}
      <div class="f"><label for="notes">নোট</label><textarea id="notes">${esc(s.notes)}</textarea></div>
    </details>
    <button class="p wide bigbtn" id="save" ${id ? '' : 'data-next="1"'}>${id ? 'সেভ করুন' : 'সেভ করুন, পরের দোকান ›'}</button>
    <p id="e" class="err"></p>
  </form>`;
  const $ = (i) => document.getElementById(i);
  let gps = s.lat ? { lat: s.lat, lng: s.lng } : null, photo = null, dupBad = false;
  let cur = { div: divSel, dis: s.district_id || '', upa: s.upazila_id || '', mkt: s.market_id || '' };
  const byBn = (a, b) => (a.name_bn || '').localeCompare(b.name_bn || '', 'bn');
  const fillDis = () => { $('dis').innerHTML = opt([...geo.dis].sort(byBn), cur.dis, 'জেলা বাছাই করুন'); };
  const fillUpa = () => { $('upa').innerHTML = opt(geo.upa.filter((u) => u.district_id == cur.dis).sort(byBn), cur.upa, cur.dis ? 'থানা বাছাই করুন' : 'আগে জেলা'); };
  const fillMkt = async () => {
    let m = [];
    if (cur.upa && navigator.onLine) m = (await sb.from('markets').select('id,name').eq('upazila_id', cur.upa).order('name')).data || [];
    $('mkt').innerHTML = opt(m, cur.mkt, cur.upa ? 'বাজার বাছাই করুন' : 'আগে থানা') + (cur.upa ? '<option value="new">+ নতুন বাজার যোগ করুন</option>' : '');
    $('mktNew').hidden = true;
  };
  fillDis(); fillUpa(); fillMkt();
  if (!id) todayCount().then((n) => { const el = $('todayN'); if (el && n != null) { el.innerHTML = n ? `আজ আপনি <b>${bn(n)}</b>টি দোকান যোগ করেছেন` : 'আজ এখনো কোনো দোকান যোগ হয়নি'; el.hidden = false; } });
  $('dis').onchange = (e) => { cur.dis = e.target.value; cur.div = String(geo.dis.find((d) => String(d.id) === cur.dis)?.division_id || ''); cur.upa = cur.mkt = ''; fillUpa(); fillMkt(); };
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
      if (!p) { dupBad = true; $('dup').innerHTML = '<div class="dup bad">নম্বর ঠিক নেই — +880-এর পরে ১০ সংখ্যা দিন (যেমন 1712345678), অথবা 01712345678</div>'; return; }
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
    if (g) { gps = g; $('gps').innerHTML = '<span class="okt">✓ লোকেশন নেওয়া হয়েছে</span>'; $('gpsb').hidden = true; }
    else { $('gps').innerHTML = '<span class="err">লোকেশন পাওয়া যায়নি। ফোনের Location চালু করে নিচের বোতাম চাপুন।</span>'; $('gpsb').hidden = false; }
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
    if (mustProof && !gps) miss.push('লোকেশন (ফোনের Location চালু করুন)');
    if (mustProof && !photo) miss.push('দোকানের ছবি');
    if (miss.length) { $('e').textContent = 'দরকার: ' + miss.join(', '); return; }
    if (dupBad) { $('e').textContent = 'নম্বরটি ঠিক করুন'; return; }
    const btn = e.submitter || $('save'); const goNext = !id && btn?.dataset.next === '1';
    btn.disabled = true;
    const again = () => { toast('দোকান সেভ হয়েছে — এবার পরের দোকান'); form(); };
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

      if (!id) { try { localStorage.setItem(LAST_AREA, JSON.stringify({ div: cur.div, dis: cur.dis, upa: cur.upa, mkt: market_id ? String(market_id) : '' })); } catch {} }
      if (!id && !navigator.onLine) {
        queue.add({ kind: 'shop', row, photo: photo ? await blobToDataURL(photo) : null });
        toast('নেট নেই — দোকান ফোনে জমা রইল, নেট এলে নিজে থেকে সেভ হবে');
        if (goNext) { form(); return; }
        location.hash = '#/shops'; return;
      }
      if (photo) row.photo_path = await uploadShopPhoto(photo);
      if (id) {
        const { error } = await sb.from('shops').update(row).eq('id', id); if (error) throw error;
        toast('সেভ হয়েছে'); location.hash = `#/shops/${id}`;
      } else {
        const { data, error } = await sb.from('shops').insert(row).select('id').single(); if (error) throw error;
        await sb.from('shop_interactions').insert({ shop_id: data.id, kind: 'visit', note: 'দোকান যোগ করা হয়েছে', lat: row.lat, lng: row.lng });
        if (goNext) { again(); return; }
        toast('দোকান সেভ হয়েছে'); location.hash = `#/shops/${data.id}`;
      }
    } catch (x) { $('e').textContent = errMsg(x); btn.disabled = false; }
  };
  window.scrollTo(0, 0);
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
  <div class="top"><h1>${esc(s.name)}</h1><a class="btn" href="#/shops/${id}/edit">এডিট</a>${can('super_admin') ? (s.deleted_at ? '<button id="rst">ফিরিয়ে আনুন</button>' : '<button id="del" style="color:var(--bad)">মুছুন</button>') : ''}</div>
  ${s.deleted_at ? `<div class="card" style="border-color:var(--bad)">এই দোকান ${dt(s.deleted_at)} তারিখে মুছে লুকানো হয়েছে। পুরোনো অর্ডারের হিসাব ঠিক রাখতে তথ্য রাখা আছে।</div>` : ''}
  <div class="grid g2">
    <div class="card stack">
      ${img ? `<img class="photo" src="${esc(img)}" alt="দোকানের ছবি">` : ''}
      <div class="row">${interestChip(s.interest_level)}<span class="chip">${L.shopStatus[s.status]}</span><span class="chip gray">${L.category[s.category]}</span>${s.opted_out ? '<span class="chip bad">STOP বলেছে</span>' : ''}${s.whatsapp_state === 'invalid' ? '<span class="chip bad">ভুল নম্বর</span>' : ''}</div>
      <div><b>${esc(s.owner_name || '')}</b> <span class="muted small">${esc(s.shop_code || '')}</span><br>
        WhatsApp: ${showPhone(s.whatsapp)}${s.mobile ? ` · মোবাইল: ${showPhone(s.mobile)}` : ''}<br>
        ${esc([s.address, s.markets?.name, geoName('upa', s.upazila_id), geoName('dis', s.district_id), geoName('div', s.division_id)].filter(Boolean).join(', '))}<br>
        <span class="muted small">ধরন: ${esc(s.shop_type || '—')} · আগ্রহ: ${esc((s.product_interest || []).join(', ') || '—')}<br>
        টিম সদস্য: ${esc(s.profiles?.full_name || '—')} · যোগ: ${dt(s.created_at)}${s.follow_up_date ? ` · Follow-up: ${dt(s.follow_up_date)}` : ''}</span></div>
      ${s.notes ? `<div class="muted">${esc(s.notes)}</div>` : ''}
      <div class="row">
        <a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn" href="tel:${esc(s.whatsapp)}">কল</a>
        ${s.lat ? `<a class="btn" href="https://maps.google.com/?q=${s.lat},${s.lng}" target="_blank" rel="noopener">ম্যাপ</a>` : ''}
        <a class="btn p" href="#/orders/new?shop=${id}">+ অর্ডার</a>
        ${can('super_admin', 'manager') ? `<button id="optx">${s.opted_out ? 'আবার মেসেজ পাঠানো যাবে' : 'STOP বলেছে (আর মেসেজ নয়)'}</button>` : ''}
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
  const optx = document.getElementById('optx');
  if (optx) optx.onclick = async () => {
    const off = !s.opted_out;
    if (!(await confirmBox(off ? 'এই দোকানকে আর বাল্ক মেসেজ পাঠানো হবে না। ঠিক আছে?' : 'এই দোকান আবার মেসেজ পাঠানোর তালিকায় আসবে। ঠিক আছে?', 'হ্যাঁ'))) return;
    const { error: e } = await sb.from('shops').update({ opted_out: off, opted_out_at: off ? new Date().toISOString() : null }).eq('id', id);
    if (e) return toast(errMsg(e)); toast(off ? 'আর মেসেজ পাঠানো হবে না' : 'আবার মেসেজ পাঠানো যাবে'); detail(id);
  };
  const del = document.getElementById('del'), rst = document.getElementById('rst');
  if (del) del.onclick = async () => { if (await removeShops([id], s.name)) location.hash = '#/shops'; };
  if (rst) rst.onclick = async () => { const { error: e } = await sb.rpc('restore_shop', { p_id: id }); if (e) return toast(errMsg(e)); toast('দোকান ফিরিয়ে আনা হয়েছে'); detail(id); };
}

// owner only: shops with no orders are removed for good; shops with orders/dues are hidden so old accounts stay correct
async function removeShops(ids, name) {
  const msg = ids.length === 1 && name ? `"${name}" দোকানটি মুছবেন?` : `বাছাই করা ${bn(ids.length)}টি দোকান মুছবেন?`;
  if (!(await confirmBox(msg + ' যে দোকানের কোনো অর্ডার নেই সেটি পুরো মুছে যাবে। অর্ডার বা বাকির হিসাব থাকলে দোকানটি তালিকা থেকে লুকানো হবে, হিসাব ঠিক থাকবে, আর তাকে WhatsApp পাঠানো বন্ধ হবে।', 'মুছুন'))) return false;
  let del = 0, hid = 0;
  for (const id of ids) {
    const { data, error } = await sb.rpc('delete_shop', { p_id: id });
    if (error) { toast(errMsg(error)); break; }
    data === 'deleted' ? del++ : hid++;
  }
  toast([del ? `${bn(del)}টি মুছে গেছে` : '', hid ? `${bn(hid)}টি লুকানো হয়েছে (অর্ডার ছিল)` : ''].filter(Boolean).join(', '));
  return del + hid > 0;
}

// ---------------- numbers grouped by area ----------------
export async function areas() {
  await loadGeo();
  V().innerHTML = `<div class="top"><h1>এলাকা অনুযায়ী নম্বর</h1><a class="btn" href="#/shops">দোকানের তালিকা</a></div>
    <div class="filters"><input id="aq" placeholder="জেলা বা উপজেলার নাম লিখুন"></div><div id="ares"><div class="empty">লোড হচ্ছে…</div></div>`;
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('shops').select('id,name,owner_name,whatsapp,division_id,district_id,upazila_id,opted_out,markets(name)').is('deleted_at', null).order('name').range(from, from + 999);
    if (error) { document.getElementById('ares').innerHTML = `<div class="err">${esc(errMsg(error))}</div>`; return; }
    all.push(...data); if (data.length < 1000) break;
  }
  const G = {};
  for (const s of all) {
    const dk = s.district_id || 0, uk = s.upazila_id || 0;
    const d = (G[dk] ||= { name: geoName('dis', dk) || 'জেলা দেওয়া নেই', div: geoName('div', s.division_id) || '', upa: {}, n: 0 });
    (d.upa[uk] ||= { name: geoName('upa', uk) || 'উপজেলা দেওয়া নেই', shops: [] }).shops.push(s); d.n++;
  }
  const nums = (list) => list.filter((s) => !s.opted_out).map((s) => showPhone(s.whatsapp).replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[ -]/g, ''));
  const copy = async (list, label) => {
    const t = nums(list).join('\n');
    try { await navigator.clipboard.writeText(t); toast(`${label}: ${bn(nums(list).length)}টি নম্বর কপি হয়েছে`); }
    catch { modal(`<h2>${esc(label)}</h2><textarea style="min-height:240px">${esc(t)}</textarea><div class="row" style="justify-content:flex-end"><button id="cl">বন্ধ</button></div>`, (m) => { m.querySelector('#cl').onclick = closeModal; }); }
  };
  const csv = (list, label) => download(`numbers-${label}.csv`, toCSV(list, [['name', 'দোকান'], ['owner_name', 'মালিক'], [(r) => nums([r])[0] || '', 'WhatsApp'], [(r) => geoName('dis', r.district_id), 'জেলা'], [(r) => geoName('upa', r.upazila_id), 'উপজেলা'], [(r) => r.markets?.name, 'বাজার']]));
  const draw = (q = '') => {
    const ds = Object.entries(G).sort((a, b) => b[1].n - a[1].n).filter(([, d]) => !q || d.name.includes(q) || Object.values(d.upa).some((u) => u.name.includes(q)));
    document.getElementById('ares').innerHTML = `<p class="muted small">মোট ${bn(all.length)}টি দোকান, ${bn(Object.keys(G).length)}টি জেলায়। "নম্বর কপি" চাপলে Opt-out করা নম্বর বাদে সব নম্বর একসাথে কপি হবে।</p>` + (ds.length ? ds.map(([dk, d]) => `
      <details class="card" style="margin-bottom:8px" ${q ? 'open' : ''}><summary class="row" style="justify-content:space-between;cursor:pointer"><b>${esc(d.name)} <span class="muted small">${esc(d.div)}</span></b><span class="chip">${bn(d.n)}টি</span></summary>
        <div class="row" style="gap:8px;margin:8px 0"><button data-c="d${dk}">পুরো জেলার নম্বর কপি</button><button data-x="d${dk}">Excel</button></div>
        ${Object.entries(d.upa).sort((a, b) => b[1].shops.length - a[1].shops.length).map(([uk, u]) => `
          <details style="margin:6px 0 6px 6px"><summary class="row" style="justify-content:space-between;cursor:pointer"><span>${esc(u.name)}</span><span class="muted small">${bn(u.shops.length)}টি</span></summary>
            <div class="row" style="gap:8px;margin:6px 0"><button data-c="u${dk}_${uk}">নম্বর কপি</button><button data-x="u${dk}_${uk}">Excel</button></div>
            <div class="list">${u.shops.map((s) => `<div class="item"><div class="grow"><a href="#/shops/${s.id}" class="t">${esc(s.name)}</a><div class="s">${esc([s.owner_name, s.markets?.name].filter(Boolean).join(' · '))}</div></div><a class="btn" href="https://wa.me/${s.whatsapp.replace('+', '')}" target="_blank" rel="noopener">${showPhone(s.whatsapp)}</a>${s.opted_out ? '<span class="chip bad">STOP বলেছে</span>' : ''}</div>`).join('')}</div>
          </details>`).join('')}
      </details>`).join('') : '<div class="empty">কোনো দোকান পাওয়া যায়নি</div>');
    const pick = (k) => { if (k[0] === 'd') { const d = G[k.slice(1)]; return [Object.values(d.upa).flatMap((u) => u.shops), d.name]; } const [dk, uk] = k.slice(1).split('_'); const u = G[dk].upa[uk]; return [u.shops, u.name]; };
    document.querySelectorAll('#ares [data-c]').forEach((b) => b.onclick = () => copy(...pick(b.dataset.c)));
    document.querySelectorAll('#ares [data-x]').forEach((b) => b.onclick = () => csv(...pick(b.dataset.x)));
  };
  draw();
  document.getElementById('aq').oninput = (e) => draw(e.target.value.trim());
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
