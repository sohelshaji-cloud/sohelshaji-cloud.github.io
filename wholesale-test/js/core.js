// shared client, state and helpers
export const SUPABASE_URL = 'https://hazdusgbfnvpsaxecmbw.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_at3nf6HEyBYtFFcV5NWsIQ_P14vaBfj';
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'kcw-auth' }
});

export const state = { user: null, profile: null, geo: null };

// ---------- text helpers ----------
const BN = '০১২৩৪৫৬৭৮৯';
export const bn = (v) => String(v ?? '').replace(/\d/g, (d) => BN[d]);
export const money = (v) => '৳' + bn(Math.round(Number(v || 0)).toLocaleString('en-IN'));
export const num = (v) => bn(Number(v || 0).toLocaleString('en-IN'));
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const dt = (s) => s ? bn(new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })) : '';
export const dtt = (s) => s ? bn(new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })) : '';

export function normPhone(p) {
  let d = String(p || '').replace(/[০-৯]/g, (c) => BN.indexOf(c)).replace(/\D/g, '');
  if (d.startsWith('880')) d = d.slice(2);
  if (d.length === 10 && d.startsWith('1')) d = '0' + d;
  return /^01[3-9]\d{8}$/.test(d) ? d : null;
}
// shown everywhere in international form so it can be saved from abroad: +880 1712-345678
export const showPhone = (p) => { const n = normPhone(p); return n ? `+880 ${n.slice(1, 5)}-${n.slice(5)}` : (p || ''); };
export const localPhone = (p) => normPhone(p) || '';
// phone input with a fixed Bangladesh country code in front
export const telInput = (id, value = '', extra = '') => `<div class="tel"><span>🇧🇩 +880</span><input id="${id}" inputmode="tel" autocomplete="tel" placeholder="1712-345678" value="${esc(localPhone(value) ? localPhone(value).slice(1) : '')}" ${extra}></div>`;

// ---------- labels ----------
export const L = {
  role: { super_admin: 'Super Admin', manager: 'Manager', marketing: 'মার্কেটিং কর্মচারী', warehouse: 'গুদাম', accountant: 'হিসাবরক্ষক' },
  shopStatus: { new_lead: 'New Lead', contacted: 'Contacted', interested: 'Interested', offer_sent: 'Offer Sent', order_received: 'Order Received', delivered: 'Delivered', repeat_customer: 'Repeat Customer' },
  category: { new: 'New', regular: 'Regular', vip: 'VIP', wholesale: 'Wholesale', inactive: 'Inactive' },
  interest: { high: 'বেশি আগ্রহী', medium: 'মাঝারি', low: 'কম' },
  order: { new: 'নতুন', verification: 'যাচাই', confirmed: 'Confirmed', packing: 'প্যাকিং', ready_to_ship: 'পাঠানোর জন্য প্রস্তুত', shipped: 'পাঠানো হয়েছে', delivered: 'Delivered', cancelled: 'বাতিল', returned: 'ফেরত', failed_delivery: 'ডেলিভারি ব্যর্থ' },
  pay: { unpaid: 'টাকা বাকি', partial: 'আংশিক', paid: 'টাকা পাওয়া গেছে' },
  shopTypes: ['কসমেটিকস দোকান', 'জেনারেল স্টোর', 'বিউটি পার্লার', 'পাইকারি বিক্রেতা', 'সুপার শপ', 'ফার্মেসি', 'অন্যান্য'],
  interests: ['স্কিন কেয়ার', 'ক্লিনজার', 'সানস্ক্রিন', 'মেকআপ', 'হেয়ার কেয়ার', 'বডি কেয়ার', 'ফেস মাস্ক', 'সিরাম']
};
export const orderChip = (s) => `<span class="chip ${s === 'delivered' ? 'ok' : ['cancelled', 'returned', 'failed_delivery'].includes(s) ? 'bad' : s === 'shipped' ? 'gray' : 'warn'}">${L.order[s] || s}</span>`;
export const interestChip = (s) => `<span class="chip ${s === 'high' ? 'ok' : s === 'low' ? 'gray' : ''}">${L.interest[s] || s}</span>`;

// ---------- ui ----------
let tt;
export function toast(msg) {
  const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200);
}
export function errMsg(e) {
  const m = e?.message || String(e);
  if (/duplicate key.*whatsapp/i.test(m)) return 'এই WhatsApp নম্বর আগে থেকেই আছে';
  if (/row-level security|permission denied/i.test(m)) return 'এই কাজের অনুমতি নেই';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'নেট সংযোগ নেই';
  if (/Invalid login/i.test(m)) return 'নম্বর বা পাসওয়ার্ড ভুল';
  return m;
}
export function modal(html, onMount) {
  const m = document.getElementById('modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  m.onclick = (e) => { if (e.target === m) closeModal(); };
  onMount && onMount(m.firstElementChild);
}
export function closeModal() { const m = document.getElementById('modal'); m.hidden = true; m.innerHTML = ''; }
export function confirmBox(text, okText = 'হ্যাঁ') {
  return new Promise((res) => {
    modal(`<p>${esc(text)}</p><div class="row" style="justify-content:flex-end"><button id="cx">না</button><button class="p" id="cy">${esc(okText)}</button></div>`, (s) => {
      s.querySelector('#cx').onclick = () => { closeModal(); res(false); };
      s.querySelector('#cy').onclick = () => { closeModal(); res(true); };
    });
  });
}
export const can = (...roles) => roles.includes(state.profile?.role);

// ---------- geo cache ----------
export async function loadGeo() {
  if (state.geo) return state.geo;
  try { const c = JSON.parse(localStorage.getItem('kcw-geo') || 'null'); if (c?.v === 2) { state.geo = c; return c; } } catch {}
  const [d1, d2, d3] = await Promise.all([
    sb.from('divisions').select('id,name_bn,name_en').order('name_en'),
    sb.from('districts').select('id,division_id,name_bn,name_en').order('name_en'),
    sb.from('upazilas').select('id,district_id,name_bn,name_en').order('name_en')
  ]);
  if (d1.error) throw d1.error;
  state.geo = { v: 2, div: d1.data, dis: d2.data, upa: d3.data };
  try { localStorage.setItem('kcw-geo', JSON.stringify(state.geo)); } catch {}
  return state.geo;
}
export const geoName = (kind, id) => state.geo?.[kind]?.find((x) => x.id === id)?.name_bn || '';

// ---------- GPS + photo ----------
export function getGPS() {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      () => res(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
}
export async function shrinkImage(file, max = 1280) {
  const img = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.78));
}
export async function uploadShopPhoto(blob) {
  const path = `${state.user.id}/${Date.now()}.jpg`;
  const { error } = await sb.storage.from('shop-photos').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
export async function photoUrl(path) {
  if (!path) return null;
  const { data } = await sb.storage.from('shop-photos').createSignedUrl(path, 3600);
  return data?.signedUrl || null;
}

// ---------- offline queue (new shops / visits saved while offline) ----------
const QK = 'kcw-queue';
export const queue = {
  all() { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch { return []; } },
  save(a) { localStorage.setItem(QK, JSON.stringify(a)); },
  add(job) { const a = queue.all(); a.push({ ...job, at: new Date().toISOString(), id: crypto.randomUUID() }); queue.save(a); },
  async flush() {
    if (!navigator.onLine) return 0;
    const a = queue.all(); if (!a.length) return 0;
    const left = []; let done = 0;
    for (const j of a) {
      try {
        if (j.kind === 'shop') {
          if (j.photo) { const b = await (await fetch(j.photo)).blob(); j.row.photo_path = await uploadShopPhoto(b); }
          const { error } = await sb.from('shops').insert(j.row);
          if (error && !/duplicate/i.test(error.message)) throw error;
          if (error) toast(`"${j.row.name}" সেভ হয়নি: নম্বর আগে থেকেই আছে`);
        } else if (j.kind === 'interaction') {
          const { error } = await sb.from('shop_interactions').insert(j.row); if (error) throw error;
        }
        done++;
      } catch (e) { left.push(j); }
    }
    queue.save(left);
    if (done) toast(`${bn(done)}টি জমা থাকা এন্ট্রি সেভ হয়েছে`);
    return done;
  }
};
const blobToDataURL = (b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
export { blobToDataURL };

// ---------- csv ----------
export function toCSV(rows, cols) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '﻿' + [cols.map((c) => q(c[1])).join(','), ...rows.map((r) => cols.map((c) => q(typeof c[0] === 'function' ? c[0](r) : r[c[0]])).join(','))].join('\n');
}
export function download(name, text, type = 'text/csv') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
