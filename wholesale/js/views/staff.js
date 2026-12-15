import { sb, state, bn, esc, toast, errMsg, can, L, normPhone, showPhone, modal, closeModal, confirmBox, loadGeo } from '../core.js';
import { fnCall } from '../main.js';

const V = () => document.getElementById('view');

export async function list() {
  if (!can('super_admin')) return '<div class="card">শুধু Super Admin কর্মচারী দেখতে পারবেন</div>';
  const [{ data: ps, error }, { data: tg }, { data: tr }] = await Promise.all([
    sb.from('profiles').select('*').order('created_at'),
    sb.from('employee_targets').select('*'),
    sb.from('employee_territories').select('*, districts(name_bn)')
  ]);
  if (error) throw error;
  V().innerHTML = `
  <div class="top"><h1>কর্মচারী</h1><button class="p" id="add">+ নতুন কর্মচারী</button></div>
  <div class="list">${ps.map((p) => {
    const t = tg?.find((x) => x.employee_id === p.id), terr = tr?.filter((x) => x.employee_id === p.id).map((x) => x.districts?.name_bn).join(', ');
    return `<div class="item"><div class="grow"><div class="t">${esc(p.full_name || '(নাম নেই)')} ${p.id === state.user.id ? '<span class="chip">আপনি</span>' : ''}</div>
      <div class="s">${L.role[p.role]} · ${showPhone(p.phone)}${terr ? ' · এলাকা: ' + esc(terr) : ''}</div>
      ${t ? `<div class="s">টার্গেট: দিনে ${bn(t.daily_new_shops)} নতুন দোকান, ${bn(t.daily_visits)} ভিজিট</div>` : ''}</div>
      <span class="chip ${p.active ? 'ok' : 'gray'}">${p.active ? 'চালু' : 'বন্ধ'}</span>
      ${p.id !== state.user.id ? `<button data-e="${p.id}">পরিবর্তন</button>` : ''}</div>`;
  }).join('')}</div>`;
  document.getElementById('add').onclick = addModal;
  V().querySelectorAll('[data-e]').forEach((b) => b.onclick = () => editModal(ps.find((p) => p.id === b.dataset.e), tg?.find((x) => x.employee_id === b.dataset.e), tr?.filter((x) => x.employee_id === b.dataset.e), ps));
}

const roleOpts = (sel) => Object.entries(L.role).map(([k, v]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${v}</option>`).join('');

function addModal() {
  modal(`<h2>নতুন কর্মচারী</h2>
    <div class="f"><label for="n">নাম</label><input id="n"></div>
    <div class="f"><label for="p">মোবাইল নম্বর (এটা দিয়ে লগইন করবে)</label><input id="p" inputmode="tel" placeholder="01XXXXXXXXX"></div>
    <div class="f"><label for="r">দায়িত্ব</label><select id="r">${roleOpts('marketing')}</select></div>
    <div class="f"><label for="w">পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label><input id="w" value="${Math.random().toString(36).slice(2, 10)}"></div>
    <p class="hint">নম্বর আর পাসওয়ার্ড কর্মচারীকে জানিয়ে দিন। অ্যাপের লিংক: ${esc(location.origin + location.pathname)}</p>
    <div class="row" style="justify-content:flex-end"><button id="c">বাতিল</button><button class="p" id="s">তৈরি করুন</button></div><p id="e" class="err small"></p>`, (m) => {
    const $ = (i) => m.querySelector('#' + i);
    $('c').onclick = closeModal;
    $('s').onclick = async () => {
      const phone = normPhone($('p').value);
      if (!phone || !$('n').value.trim()) { $('e').textContent = 'নাম আর সঠিক নম্বর দিন'; return; }
      $('s').disabled = true;
      try {
        await fnCall({ action: 'create', phone, full_name: $('n').value.trim(), role: $('r').value, password: $('w').value }, true);
        const txt = `লাবণ্য পাইকারি অ্যাপ\nলিংক: ${location.origin + location.pathname}\nনম্বর: ${phone}\nপাসওয়ার্ড: ${$('w').value}`;
        m.innerHTML = `<h2>অ্যাকাউন্ট তৈরি হয়েছে</h2><p>নিচের তথ্য কর্মচারীকে WhatsApp-এ পাঠিয়ে দিন:</p><pre style="white-space:pre-wrap;background:var(--bg);padding:12px;border-radius:10px">${esc(txt)}</pre>
          <div class="row" style="justify-content:flex-end"><a class="btn" href="https://wa.me/88${phone}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">WhatsApp-এ পাঠান</a><button class="p" id="ok">ঠিক আছে</button></div>`;
        m.querySelector('#ok').onclick = () => { closeModal(); list(); };
      } catch (x) { $('e').textContent = errMsg(x); $('s').disabled = false; }
    };
  });
}

async function editModal(p, t = {}, terr = [], all) {
  const geo = await loadGeo();
  const others = all.filter((x) => x.id !== p.id && x.active && ['marketing', 'manager', 'super_admin'].includes(x.role));
  modal(`<h2>${esc(p.full_name)}</h2>
    <div class="f"><label for="n">নাম</label><input id="n" value="${esc(p.full_name)}"></div>
    <div class="f"><label for="r">দায়িত্ব</label><select id="r">${roleOpts(p.role)}</select></div>
    <label class="row f"><input type="checkbox" id="a" style="width:auto;min-height:0" ${p.active ? 'checked' : ''}> অ্যাকাউন্ট চালু (বন্ধ করলে আর লগইন করতে পারবে না)</label>
    <h3>দৈনিক টার্গেট</h3>
    <div class="fgrid"><div class="f"><label for="ts">নতুন দোকান</label><input id="ts" type="number" value="${t?.daily_new_shops ?? 0}"></div>
    <div class="f"><label for="tv">ভিজিট</label><input id="tv" type="number" value="${t?.daily_visits ?? 0}"></div>
    <div class="f"><label for="tm">মাসিক বিক্রি ৳</label><input id="tm" type="number" value="${t?.monthly_sales_bdt ?? 0}"></div></div>
    <div class="f"><label for="dz">কাজের জেলা (Territory)</label><select id="dz" multiple size="5">${geo.dis.map((d) => `<option value="${d.id}" ${terr.some((x) => x.district_id === d.id) ? 'selected' : ''}>${esc(d.name_bn)}</option>`).join('')}</select><div class="hint">একাধিক বাছাই করতে Ctrl/লম্বা চাপ</div></div>
    <div class="row" style="justify-content:flex-end;margin-top:8px"><button id="c">বাতিল</button><button class="p" id="s">সেভ</button></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:16px 0">
    <div class="f"><label for="pw">নতুন পাসওয়ার্ড দিন</label><div class="row"><input id="pw" style="flex:1"><button id="sp">বদলান</button></div></div>
    ${others.length ? `<div class="f"><label for="to">এর সব দোকান অন্য কর্মচারীকে দিন</label><div class="row"><select id="to" style="flex:1">${others.map((o) => `<option value="${o.id}">${esc(o.full_name)}</option>`).join('')}</select><button id="tr">Transfer</button></div></div>` : ''}`, (m) => {
    const $ = (i) => m.querySelector('#' + i);
    $('c').onclick = closeModal;
    $('s').onclick = async () => {
      try {
        let r = await sb.from('profiles').update({ full_name: $('n').value.trim(), role: $('r').value, active: $('a').checked }).eq('id', p.id); if (r.error) throw r.error;
        r = await sb.from('employee_targets').upsert({ employee_id: p.id, daily_new_shops: +$('ts').value || 0, daily_visits: +$('tv').value || 0, monthly_sales_bdt: +$('tm').value || 0 }); if (r.error) throw r.error;
        await sb.from('employee_territories').delete().eq('employee_id', p.id);
        const sel = [...$('dz').selectedOptions].map((o) => ({ employee_id: p.id, district_id: +o.value }));
        if (sel.length) { r = await sb.from('employee_territories').insert(sel); if (r.error) throw r.error; }
        closeModal(); toast('সেভ হয়েছে'); list();
      } catch (x) { toast(errMsg(x)); }
    };
    $('sp').onclick = async () => {
      if ($('pw').value.length < 6) return toast('কমপক্ষে ৬ অক্ষর');
      try { await fnCall({ action: 'set_password', user_id: p.id, password: $('pw').value }, true); toast('পাসওয়ার্ড বদলানো হয়েছে'); } catch (x) { toast(errMsg(x)); }
    };
    if ($('tr')) $('tr').onclick = async () => {
      const to = $('to').value;
      if (!(await confirmBox(`${p.full_name}-এর সব দোকান অন্যজনকে দেবেন?`, 'Transfer'))) return;
      const { data, error } = await sb.rpc('transfer_shops', { p_from: p.id, p_to: to });
      if (error) return toast(errMsg(error));
      toast(`${bn(data)}টি দোকান সরানো হয়েছে`); list();
    };
  });
}
