// সেটিং: the owner's one place to change the shop page and reach every other setting.
// Saved in app_settings ('shop'); the shop page reads it through public_shop().
import { sb, esc, toast, errMsg, can, SUPABASE_URL } from '../core.js';

const V = () => document.getElementById('view');
const KEY = 'shop';
const media = (p) => !p ? '' : /^https?:\/\//.test(p) ? p : `${SUPABASE_URL}/storage/v1/object/public/product-media/${p}`;

// the same words the shop page shows when nothing is saved yet
export const DEFAULTS = {
  shop_name: 'লাবণ্য কসমেটিকস',
  tagline: 'আসল কোরিয়ান স্কিনকেয়ার, খুচরা ও পাইকারি।',
  logo: '',
  wa: '821021755690',
  wa_show: '+82 10-2175-5690',
  ship_from: 'নারায়ণগঞ্জ, ঢাকা ও চট্টগ্রাম',
  wholesale_min: 6,
  ticker: ['আসল কোরিয়ান স্কিনকেয়ার', 'ক্যাশ অন ডেলিভারি', 'মাল পাঠানো হয় নারায়ণগঞ্জ, ঢাকা ও চট্টগ্রাম থেকে', 'পাইকারি অর্ডার নেওয়া হয়', 'হোয়াটসঅ্যাপ: +82 10-2175-5690'],
  tips: ['ব্রণ খুঁটবেন না, দাগ গভীর হয়ে যায়।', 'রোদে বের হওয়ার ১৫ মিনিট আগে সানস্ক্রিন লাগান।', 'রাতে ঘুমানোর আগে মুখ পরিষ্কার করে নিন।', 'নতুন পণ্য আগে কানের পেছনে একটু লাগিয়ে দেখুন।', 'দিনে ৮ গ্লাস পানি ত্বকের জন্যও ভালো।', 'ভিটামিন সি সকালে, রেটিনল রাতে লাগানো ভালো।', 'বালিশের কভার সপ্তাহে একবার বদলান।'],
  banners: [],
  popup: true,
  points_per_taka: 100,
  point_value: 1,
  about: 'লাবণ্য কসমেটিকস আসল কোরিয়ান স্কিনকেয়ার খুচরা ও পাইকারি বিক্রি করে। সিরাম, ময়েশ্চারাইজার, সানস্ক্রিন আর ফেসওয়াশ, সবই বিশ্বস্ত আমদানিকারকের কাছ থেকে কেনা।\nদোকানদার ও রিসেলাররা বেশি পরিমাণে নিলে পাইকারি দাম পাবেন। মাল পাঠানো হয় নারায়ণগঞ্জ, ঢাকা ও চট্টগ্রাম থেকে, সারা বাংলাদেশে। ক্যাশ অন ডেলিভারি ও বিকাশ/নগদে পেমেন্ট করা যায়।',
  pages: {
    how: '- পণ্যের নিচে “কার্টে যোগ” অথবা “এখনই কিনুন” চাপুন।\n- কার্ট খুলে নাম, মোবাইল নম্বর আর পুরো ঠিকানা লিখুন।\n- টাকা কীভাবে দেবেন বেছে নিন: ক্যাশ অন ডেলিভারি, বিকাশ বা নগদ।\n- “অর্ডার করুন” চাপুন। অর্ডার নম্বর দেখাবে।\n- আমরা ফোন করে দাম আর ডেলিভারি চার্জ নিশ্চিত করব, তারপর মাল পাঠাব।\nপাইকারি (৬ পিস বা বেশি) অর্ডারের জন্য হোয়াটসঅ্যাপে মেসেজ দিন: +82 10-2175-5690',
    ret: 'প্রোডাক্ট হাতে পেয়ে ডেলিভারিম্যানের সামনেই প্যাকেট খুলে দেখে নিন।\n# যে ক্ষেত্রে বদলে দেওয়া হবে\n- ভুল প্রোডাক্ট এসেছে\n- প্রোডাক্ট ভাঙা বা লিক হয়ে এসেছে\nএমন হলে ছবি তুলে দ্রুত হোয়াটসঅ্যাপে জানান: +82 10-2175-5690\n# যে ক্ষেত্রে ফেরত নেওয়া হবে না\n- প্যাকেট বা সিল খোলা ও ব্যবহৃত প্রোডাক্ট\n- ত্বকে না মানানো (ব্যবহারের আগে প্যাচ টেস্ট করে নিন)',
    terms: '- অর্ডার কনফার্ম হয় ফোনে বা হোয়াটসঅ্যাপে দাম ও ডেলিভারি চার্জ নিশ্চিত করার পর।\n- স্টক শেষ হয়ে গেলে অর্ডার বাতিল হতে পারে, সেক্ষেত্রে আপনাকে জানানো হবে।\n- ছবি আর প্রোডাক্টের প্যাকেট কখনো কখনো একটু আলাদা হতে পারে, কারণ ব্র্যান্ড প্যাকেট বদলায়।\n- প্রোডাক্টের বিবরণ প্যাকেটে লেখা তথ্য অনুযায়ী। এটা চিকিৎসা পরামর্শ নয়।',
    priv: 'অর্ডারের সময় আপনি যে নাম, মোবাইল নম্বর আর ঠিকানা দেন, সেগুলো আমাদের অর্ডার খাতায় জমা থাকে এবং শুধু আপনার অর্ডার পৌঁছানো ও যোগাযোগের জন্য ব্যবহার হয়।\nএই তথ্য কুরিয়ার ছাড়া অন্য কাউকে দেওয়া হয় না।\nআপনার পিন আমরা দেখতে পাই না, শুধু মিলিয়ে দেখা হয়। আপনার কার্ট আর পছন্দের তালিকা শুধু আপনার নিজের ফোনে থাকে।',
    pts: ''
  }
};
const PAGE_NAMES = [['how', 'কীভাবে অর্ডার করবেন'], ['ret', 'রিটার্ন পলিসি'], ['terms', 'শর্তাবলি'], ['priv', 'প্রাইভেসি পলিসি'], ['pts', 'পয়েন্ট পলিসি (খালি রাখলে পয়েন্টের নিয়ম থেকে নিজে লেখা হবে)']];
const GO = [['cat:offer', 'অফারের পণ্য'], ['cat:sun', 'সানস্ক্রিন'], ['cat:serum', 'সিরাম'], ['cat:cream', 'ক্রিম'], ['cat:wash', 'ফেসওয়াশ'], ['quiz', 'ত্বক পরীক্ষা'], ['wa', 'WhatsApp-এ মেসেজ']];

export async function settings() {
  if (!can('super_admin')) { V().innerHTML = '<div class="card">সেটিং শুধু মালিক খুলতে পারবেন।</div>'; return; }
  const { data, error } = await sb.from('app_settings').select('value').eq('key', KEY).maybeSingle();
  if (error) throw error;
  const s = { ...DEFAULTS, ...(data?.value || {}), pages: { ...DEFAULTS.pages, ...(data?.value?.pages || {}) } };
  const banners = [0, 1, 2, 3].map((i) => s.banners[i] || { title: '', text: '', btn: '', go: 'cat:offer' });
  const lines = (a) => esc((a || []).join('\n'));
  V().innerHTML = `
  <div class="top"><h1>সেটিং</h1><a class="btn" href="./" target="_blank" rel="noopener">দোকানের পাতা দেখুন</a></div>
  <p class="muted small">এই পাতা শুধু আপনি দেখতে পান। এখানে যা বদলাবেন, “সেভ করুন” চাপলে দোকানের পাতায় দেখাবে।</p>

  <div class="card set-links">
    <a href="#/staff" class="set-l"><b>👥 টিম ও লগইন</b><small>টিম লিডার আর টিম সদস্যদের আইডি-পাসওয়ার্ড বানান, বদলান বা বন্ধ করুন। এটা শুধু আপনি পারবেন।</small></a>
    <a href="#/pricing" class="set-l"><b>🏷️ দাম ঠিক করা</b><small>কেনা দামের ওপর পাইকারি আর খুচরা কত %।</small></a>
    <a href="#/products" class="set-l"><b>📦 পণ্য, ছবি আর গায়ের দাম</b><small>নতুন পণ্য, ছবি, খুচরা দাম আর MRP।</small></a>
    <a href="#/web-orders" class="set-l"><b>🛒 ওয়েব অর্ডার</b><small>দোকানের পাতা থেকে আসা অর্ডার।</small></a>
  </div>

  <form id="sf">
  <div class="card"><h3>দোকানের নাম আর যোগাযোগ</h3>
    <div class="f"><label for="sn">দোকানের নাম</label><input id="sn" value="${esc(s.shop_name)}"></div>
    <div class="f"><label for="tg">ছোট পরিচিতি</label><input id="tg" value="${esc(s.tagline)}"></div>
    <div class="f"><label for="lg">লোগো (ছবি)</label>${s.logo ? `<img src="${esc(media(s.logo))}" alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover;display:block;margin-bottom:6px">` : ''}<input id="lg" type="file" accept="image/*"><div class="hint">খালি রাখলে আগের লোগো থাকবে।</div></div>
    <div class="f"><label for="wa">WhatsApp নম্বর (দেশের কোড সহ, শুধু সংখ্যা)</label><input id="wa" inputmode="numeric" value="${esc(s.wa)}"><div class="hint">যেমন কোরিয়ার নম্বর 821021755690, বাংলাদেশের নম্বর 8801712345678। কাস্টমারের অর্ডার আর মেসেজ এই নম্বরে যাবে।</div></div>
    <div class="f"><label for="ws">পাতায় দেখানোর নম্বর</label><input id="ws" value="${esc(s.wa_show)}"></div>
    <div class="f"><label for="sf2">কোথা থেকে মাল পাঠানো হয়</label><input id="sf2" value="${esc(s.ship_from)}"></div>
    <div class="f"><label for="wm">কত পিস থেকে পাইকারি দাম</label><input id="wm" type="number" min="1" value="${esc(s.wholesale_min)}"></div>
  </div>

  <div class="card"><h3>ঘোষণা আর টিপ</h3>
    <div class="f"><label for="tk">উপরের চলমান ঘোষণা (প্রতি লাইনে একটা)</label><textarea id="tk" rows="5">${lines(s.ticker)}</textarea><div class="hint">ছাড় থাকলে “সর্বোচ্চ ..% পর্যন্ত ছাড়” নিজে থেকে যোগ হয়।</div></div>
    <div class="f"><label for="tp">আজকের ত্বকের টিপ (প্রতি লাইনে একটা, প্রতিদিন একটা দেখাবে)</label><textarea id="tp" rows="5">${lines(s.tips)}</textarea></div>
    <label class="row f"><input type="checkbox" id="pp" style="width:auto;min-height:0" ${s.popup ? 'checked' : ''}> ছাড় থাকলে দিনে একবার “মেগা সেল” পপআপ দেখাবে</label>
  </div>

  <div class="card"><h3>অফার ব্যানার</h3>
    <p class="hint">সব ঘর খালি রাখলে ব্যানার নিজে থেকে বানানো হবে। একটা লিখলে শুধু আপনার লেখা ব্যানারগুলো দেখাবে।</p>
    ${banners.map((b, i) => `<div class="bn-row"><b>ব্যানার ${i + 1}</b>
      <input data-bt="${i}" placeholder="বড় লেখা, যেমন: মেগা সেল" value="${esc(b.title)}">
      <input data-bx="${i}" placeholder="ছোট লেখা" value="${esc(b.text)}">
      <div class="row" style="gap:6px"><input data-bb="${i}" placeholder="বোতামের লেখা" value="${esc(b.btn)}" style="flex:1"><select data-bg="${i}">${GO.map(([v, t]) => `<option value="${v}" ${b.go === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>`).join('')}
  </div>

  <div class="card"><h3>পয়েন্টের নিয়ম</h3>
    <div class="fgrid"><div class="f"><label for="pt">প্রতি কত টাকার কেনায় ১ পয়েন্ট</label><input id="pt" type="number" min="1" value="${esc(s.points_per_taka)}"></div>
    <div class="f"><label for="pv">১ পয়েন্টে কত টাকা ছাড়</label><input id="pv" type="number" min="0.01" step="0.01" value="${esc(s.point_value)}"></div></div>
    <p class="hint">মাল পৌঁছানোর পর (ওয়েব অর্ডারে “পৌঁছেছে” করলে) পয়েন্ট যোগ হয়।</p>
  </div>

  <div class="card"><h3>দোকান সম্পর্কে আর নিয়মের পাতা</h3>
    <p class="hint">প্রতি লাইন আলাদা অনুচ্ছেদ। লাইনের শুরুতে "- " দিলে তালিকা, "# " দিলে ছোট শিরোনাম।</p>
    <div class="f"><label for="ab">দোকান সম্পর্কে</label><textarea id="ab" rows="4">${esc(s.about)}</textarea></div>
    ${PAGE_NAMES.map(([k, t]) => `<div class="f"><label for="pg-${k}">${t}</label><textarea id="pg-${k}" rows="5">${esc(s.pages[k])}</textarea></div>`).join('')}
  </div>
  <p id="se" class="err small"></p>
  <button class="p wide" id="ssv">সেভ করুন</button>
  </form>`;

  const $ = (id) => document.getElementById(id);
  const toLines = (v) => v.split('\n').map((x) => x.trim()).filter(Boolean);
  $('sf').onsubmit = async (e) => {
    e.preventDefault(); $('ssv').disabled = true; $('se').textContent = '';
    try {
      const wa = $('wa').value.replace(/\D/g, '');
      if (wa.length < 8) throw new Error('সঠিক WhatsApp নম্বর দিন, দেশের কোড সহ');
      const pt = +$('pt').value, pv = +$('pv').value;
      if (!(pt >= 1) || !(pv > 0)) throw new Error('পয়েন্টের ঘরে সঠিক সংখ্যা দিন');
      const v = {
        shop_name: $('sn').value.trim() || DEFAULTS.shop_name, tagline: $('tg').value.trim(), logo: s.logo || '',
        wa, wa_show: $('ws').value.trim(), ship_from: $('sf2').value.trim(), wholesale_min: Math.max(1, Math.round(+$('wm').value || 6)),
        ticker: toLines($('tk').value), tips: toLines($('tp').value), popup: $('pp').checked,
        banners: [0, 1, 2, 3].map((i) => ({ title: document.querySelector(`[data-bt="${i}"]`).value.trim(), text: document.querySelector(`[data-bx="${i}"]`).value.trim(), btn: document.querySelector(`[data-bb="${i}"]`).value.trim(), go: document.querySelector(`[data-bg="${i}"]`).value })).filter((b) => b.title),
        points_per_taka: pt, point_value: pv, about: $('ab').value.trim(),
        pages: Object.fromEntries(PAGE_NAMES.map(([k]) => [k, $('pg-' + k).value.trim()]))
      };
      const f = $('lg').files[0];
      if (f) {
        const path = `shop/logo-${Date.now()}-${f.name.replace(/[^\w.]/g, '')}`;
        const up = await sb.storage.from('product-media').upload(path, f, { contentType: f.type }); if (up.error) throw up.error;
        v.logo = path;
      }
      const { error: e2 } = await sb.from('app_settings').upsert({ key: KEY, value: v });
      if (e2) throw e2;
      toast('সেভ হয়েছে, দোকানের পাতায় দেখাবে'); settings();
    } catch (x) { $('se').textContent = errMsg(x); $('ssv').disabled = false; }
  };
}
