import { sb, state, bn, esc, toast, errMsg, loadGeo, normPhone, modal, closeModal, download, toCSV, L } from '../core.js';

// header aliases -> field
const H = {
  name: ['name', 'shop', 'shop name', 'দোকান', 'দোকানের নাম'], owner: ['owner', 'owner name', 'মালিক', 'মালিকের নাম'],
  wa: ['whatsapp', 'whatsapp number', 'wa', 'নম্বর', 'whatsapp নম্বর', 'মোবাইল'], mobile: ['mobile', 'phone', 'অন্য নম্বর'],
  district: ['district', 'জেলা'], upazila: ['upazila', 'thana', 'উপজেলা', 'থানা'], market: ['market', 'বাজার'],
  address: ['address', 'ঠিকানা'], type: ['type', 'shop type', 'ধরন'], interest: ['interest', 'আগ্রহ'], notes: ['notes', 'note', 'নোট']
};
const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

async function readFile(f) {
  if (/\.xlsx?$/i.test(f.name)) {
    if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    const wb = window.XLSX.read(await f.arrayBuffer());
    return window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  }
  return parseCSV(await f.text());
}

export async function importModal(done) {
  const geo = await loadGeo();
  const { data: emps } = await sb.from('profiles').select('id,full_name').in('role', ['marketing', 'manager', 'super_admin']).eq('active', true).order('full_name');
  modal(`<h2>Excel থেকে দোকান আনুন</h2>
    <p class="small muted">কলাম: দোকান, মালিক, WhatsApp, জেলা, উপজেলা, বাজার, ঠিকানা, ধরন, নোট। জেলা/উপজেলা বাংলা বা ইংরেজিতে লেখা যাবে। একই নম্বর আগে থাকলে বা ভুল হলে সেই সারি বাদ পড়বে।</p>
    <button id="tpl">নমুনা ফাইল নামান</button>
    <div class="f" style="margin-top:10px"><label for="file">ফাইল (.xlsx বা .csv)</label><input id="file" type="file" accept=".csv,.xlsx,.xls"></div>
    <div class="f"><label for="emp">দোকানগুলো কার দায়িত্বে যাবে</label><select id="emp">${(emps || []).map((e) => `<option value="${e.id}" ${e.id === state.user.id ? 'selected' : ''}>${esc(e.full_name)}</option>`).join('')}</select></div>
    <div id="pv"></div>
    <div class="row" style="justify-content:flex-end"><button id="c">বন্ধ</button><button class="p" id="go" disabled>আনুন</button></div>`, (m) => {
    let good = [];
    m.querySelector('#c').onclick = closeModal;
    m.querySelector('#tpl').onclick = () => download('shop-import-template.csv', toCSV([{ a: 'রহিম কসমেটিকস', b: 'আব্দুর রহিম', c: '01712345678', d: 'ভোলা', e: 'ভোলা সদর', f: 'নতুন বাজার', g: 'দোকান নং ৫', h: 'কসমেটিকস দোকান', i: '' }],
      [['a', 'দোকান'], ['b', 'মালিক'], ['c', 'WhatsApp'], ['d', 'জেলা'], ['e', 'উপজেলা'], ['f', 'বাজার'], ['g', 'ঠিকানা'], ['h', 'ধরন'], ['i', 'নোট']]));
    m.querySelector('#file').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      let rows; try { rows = await readFile(f); } catch (x) { return toast('ফাইল পড়া যায়নি'); }
      const head = rows[0].map(norm), col = {};
      for (const [k, al] of Object.entries(H)) { const i = head.findIndex((h) => al.includes(h)); if (i >= 0) col[k] = i; }
      if (col.name == null || col.wa == null) { m.querySelector('#pv').innerHTML = '<p class="err">"দোকান" আর "WhatsApp" কলাম পাওয়া যায়নি</p>'; return; }
      const findDis = (v) => geo.dis.find((d) => norm(d.name_bn) === norm(v) || norm(d.name_en) === norm(v));
      const seen = new Set(), bad = []; good = [];
      rows.slice(1).forEach((r, i) => {
        const g = (k) => col[k] != null ? String(r[col[k]] ?? '').trim() : '';
        const ph = normPhone(g('wa'));
        if (!g('name') || !ph) return bad.push(`সারি ${bn(i + 2)}: ${!g('name') ? 'নাম নেই' : 'নম্বর ভুল'}`);
        if (seen.has(ph)) return bad.push(`সারি ${bn(i + 2)}: ফাইলে একই নম্বর দুবার`);
        seen.add(ph);
        const dis = g('district') ? findDis(g('district')) : null;
        const upa = dis && g('upazila') ? geo.upa.find((u) => u.district_id === dis.id && (norm(u.name_bn) === norm(g('upazila')) || norm(u.name_en) === norm(g('upazila')))) : null;
        good.push({ name: g('name'), owner_name: g('owner') || null, whatsapp: ph, mobile: g('mobile') || null, district_id: dis?.id || null, upazila_id: upa?.id || null,
          _market: g('market'), address: [g('address'), !dis && g('district') ? g('district') : '', !upa && g('upazila') ? g('upazila') : ''].filter(Boolean).join(', ') || null,
          shop_type: g('type') || null, notes: g('notes') || null, source: 'import' });
      });
      const unmatched = good.filter((x) => !x.district_id).length;
      m.querySelector('#pv').innerHTML = `<div class="card"><b>${bn(good.length)}টি দোকান আনা যাবে</b>${unmatched ? `<div class="small muted">${bn(unmatched)}টির জেলা মেলেনি — ঠিকানায় লেখা থাকবে, পরে ঠিক করবেন</div>` : ''}
        ${bad.length ? `<details><summary class="err">${bn(bad.length)}টি সারি বাদ পড়বে</summary><div class="small">${bad.slice(0, 50).map(esc).join('<br>')}</div></details>` : ''}</div>`;
      m.querySelector('#go').disabled = !good.length;
    };
    m.querySelector('#go').onclick = async () => {
      const btn = m.querySelector('#go'); btn.disabled = true;
      const emp = m.querySelector('#emp').value;
      try {
        // markets first
        const mk = new Map();
        for (const g of good) if (g._market && g.upazila_id) mk.set(`${g.upazila_id}|${g._market}`, { upazila_id: g.upazila_id, name: g._market });
        if (mk.size) {
          await sb.from('markets').upsert([...mk.values()], { onConflict: 'upazila_id,name', ignoreDuplicates: true });
          const { data } = await sb.from('markets').select('id,upazila_id,name').in('upazila_id', [...new Set([...mk.values()].map((x) => x.upazila_id))]);
          (data || []).forEach((x) => mk.set(`${x.upazila_id}|${x.name}`, x.id));
        }
        let added = 0;
        for (let i = 0; i < good.length; i += 200) {
          btn.textContent = `আনা হচ্ছে… ${bn(i)}/${bn(good.length)}`;
          const chunk = good.slice(i, i + 200).map(({ _market, ...r }) => ({ ...r, assigned_employee: emp, market_id: _market && r.upazila_id ? (typeof mk.get(`${r.upazila_id}|${_market}`) === 'number' ? mk.get(`${r.upazila_id}|${_market}`) : null) : null }));
          const { data, error } = await sb.from('shops').upsert(chunk, { onConflict: 'whatsapp', ignoreDuplicates: true }).select('id');
          if (error) throw error; added += data.length;
        }
        closeModal(); toast(`${bn(added)}টি নতুন দোকান যোগ হয়েছে, ${bn(good.length - added)}টি আগে থেকেই ছিল`); done && done();
      } catch (x) { toast(errMsg(x)); btn.disabled = false; btn.textContent = 'আনুন'; }
    };
  });
}
