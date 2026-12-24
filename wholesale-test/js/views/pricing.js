// automatic prices: the owner gives two numbers (wholesale % and retail % over the buying price);
// the app works out every product's prices. Kept in app_settings ('pricing'); prices change only on "সব দাম বসান".
import { sb, bn, money, esc, toast, errMsg, can, confirmBox } from '../core.js';

const V = () => document.getElementById('view');
const KEY = 'pricing';
const STEP = 10; // prices are rounded to 10 taka
export const DEFAULT_RULE = { w_pct: 30, r_pct: 70, costs: {}, auto: true };

// the saved rule; saved=false means the owner never saved one (defaults shown)
export async function loadRule() {
  const { data } = await sb.from('app_settings').select('value').eq('key', KEY).maybeSingle();
  const v = data?.value || {};
  return { w_pct: v.w_pct ?? DEFAULT_RULE.w_pct, r_pct: v.r_pct ?? DEFAULT_RULE.r_pct, costs: { ...(v.costs || {}) }, auto: v.auto ?? DEFAULT_RULE.auto, saved: v.set === true };
}
const ruleValue = (r) => ({ w_pct: r.w_pct, r_pct: r.r_pct, costs: r.costs, auto: r.auto, set: !!r.saved }); // set: the owner saved this rule himself
// write one product's prices from its buying price
export async function writePrices(pid, cost, rule) {
  const np = priceFor(cost, rule);
  const r1 = await sb.from('product_price_tiers').delete().eq('product_id', pid); if (r1.error) throw r1.error;
  const r2 = await sb.from('product_price_tiers').insert(np.tiers.map((t) => ({ product_id: pid, ...t }))); if (r2.error) throw r2.error;
  const r3 = await sb.from('products').update({ retail_ref_price: np.retail }).eq('id', pid); if (r3.error) throw r3.error;
  return np;
}
// new buying price came in (new stock): set the prices by the saved rule, if the owner turned automatic prices on
export async function autoPrice(pid, cost) {
  if (!(+cost > 0)) return null;
  const rule = await loadRule();
  if (!rule.saved || !rule.auto) return null;
  if (rule.costs[pid] != null) { delete rule.costs[pid]; await sb.from('app_settings').upsert({ key: KEY, value: ruleValue(rule) }); }
  return writePrices(pid, +cost, rule);
}
// remember a buying price typed by hand for a product (used by the price page)
export async function rememberCost(pid, cost) {
  const rule = await loadRule();
  if (+rule.costs[pid] === +cost) return;
  rule.costs[pid] = +cost;
  const { error } = await sb.from('app_settings').upsert({ key: KEY, value: ruleValue(rule) }); if (error) throw error;
}

export const roundTo = (v, step) => Math.round(v / step) * step;
// 1–5 pieces get the wholesale %, 6–20 pieces 5% less, 21 or more 10% less
export function priceFor(cost, rule) {
  const w = +rule.w_pct || 0;
  const t = [[1, 5, w], [6, 20, Math.max(0, w - 5)], [21, null, Math.max(0, w - 10)]];
  return {
    tiers: t.map(([min_qty, max_qty, pct]) => ({ min_qty, max_qty, price: roundTo(cost * (1 + pct / 100), STEP) })),
    retail: roundTo(cost * (1 + (+rule.r_pct || 0) / 100), STEP)
  };
}
const same = (a, b) => a.length === b.length && a.every((x, i) => +x.min_qty === +b[i].min_qty && (x.max_qty ?? null) === (b[i].max_qty ?? null) && +x.price === +b[i].price);

async function load() {
  const [{ data: p, error }, { data: t }, { data: ii }, { data: st }] = await Promise.all([
    sb.from('products').select('id,sku,name,size,retail_ref_price').eq('active', true).order('name'),
    sb.from('product_price_tiers').select('product_id,min_qty,max_qty,price').order('min_qty'),
    sb.from('import_items').select('id,product_id,landed_unit_cost_bdt').not('landed_unit_cost_bdt', 'is', null).order('id', { ascending: false }),
    sb.from('app_settings').select('value').eq('key', KEY).maybeSingle()
  ]);
  if (error) throw error;
  const v = st?.value || {};
  const rule = { w_pct: v.w_pct ?? DEFAULT_RULE.w_pct, r_pct: v.r_pct ?? DEFAULT_RULE.r_pct, costs: { ...(v.costs || {}) }, auto: v.auto ?? DEFAULT_RULE.auto, saved: v.set === true };
  const lastCost = {};
  (ii || []).forEach((r) => { if (lastCost[r.product_id] == null) lastCost[r.product_id] = +r.landed_unit_cost_bdt; });
  return { rule, items: (p || []).map((x) => ({ ...x, tiers: (t || []).filter((y) => y.product_id === x.id), importCost: lastCost[x.id] ?? null })) };
}

export async function pricing() {
  if (!can('super_admin')) { V().innerHTML = '<div class="card">দাম শুধু মালিক বদলাতে পারবেন।</div>'; return; }
  const { rule, items } = await load();
  const costOf = (x) => rule.costs[x.id] != null && rule.costs[x.id] !== '' ? +rule.costs[x.id] : x.importCost;
  const differs = (x) => { const c = costOf(x); if (!c) return false; const np = priceFor(c, rule); return !same(np.tiers, x.tiers) || +np.retail !== +(x.retail_ref_price || 0); };

  V().innerHTML = `
  <div class="top"><h1>দাম ঠিক করা</h1></div>
  <div class="card">
    <b class="big">কেনা দামের ওপর কত % লাভ রাখবেন?</b>
    <div class="fgrid" style="margin-top:8px">
      <div class="f"><label for="wp" class="big">পাইকারি %</label><input id="wp" type="number" inputmode="numeric" value="${esc(rule.w_pct)}" style="font-size:22px"></div>
      <div class="f"><label for="rp" class="big">খুচরা %</label><input id="rp" type="number" inputmode="numeric" value="${esc(rule.r_pct)}" style="font-size:22px"></div>
    </div>
    <p class="hint" style="margin:0">৬ পিস বা বেশি নিলে ৫% কম, ২১ পিস বা বেশি নিলে ১০% কম লাভ ধরা হয়। দাম ১০ টাকার ঘরে গোল হয়।</p>
    <label class="row" style="gap:8px;margin-top:10px"><input type="checkbox" id="auto" style="width:22px;min-height:22px;flex:none" ${rule.auto ? 'checked' : ''}> <span><b>অটো দাম</b>: নতুন মালের কেনা দাম দিলে সেই পণ্যের দাম নিজে থেকে বসবে</span></label>
    ${rule.saved ? '' : '<p class="hint" style="color:var(--warn,#e0a800)">এই নিয়ম এখনো সেভ হয়নি। "সব দাম বসান" চাপলে সেভ হবে, তখন থেকে অটো দাম চালু হবে।</p>'}
  </div>
  <div id="plist"></div>
  <div class="sendbar"><span id="sumTxt"></span><button class="p" id="applyAll">সব দাম বসান</button></div>`;

  const $ = (i) => document.getElementById(i);
  const card = (x) => {
    const cost = costOf(x);
    const costBox = `<div class="row" style="gap:8px;align-items:center;margin-top:6px"><span>কেনা দাম ৳</span><input class="cost" type="number" inputmode="decimal" value="${cost ?? ''}" placeholder="লিখুন" style="max-width:120px"></div>`;
    if (!cost) return `<div class="card" data-p="${x.id}"><b>${esc(x.name)}</b> <span class="muted small">${esc(x.size || '')}</span>${costBox}<p class="hint">কেনা দাম লিখলে দাম হিসাব হবে।</p></div>`;
    const np = priceFor(cost, rule), old1 = x.tiers.find((o) => +o.min_qty === 1)?.price;
    return `<div class="card" data-p="${x.id}">
      <b>${esc(x.name)}</b> <span class="muted small">${esc(x.size || '')}</span>${costBox}
      <div class="row" style="gap:16px;margin-top:10px">
        <div><div class="muted small">পাইকারি (১–৫ পিস)</div><div class="price-big">${money(np.tiers[0].price)}</div></div>
        <div><div class="muted small">খুচরা</div><div class="price-big">${money(np.retail)}</div></div>
      </div>
      <div class="hint">৬+ পিস ${money(np.tiers[1].price)} · ২১+ পিস ${money(np.tiers[2].price)}</div>
      ${differs(x) ? `<div class="hint">এখন আছে: পাইকারি ${old1 ? money(old1) : '—'}, খুচরা ${x.retail_ref_price ? money(x.retail_ref_price) : '—'}</div>` : '<div class="hint okt">✓ এই দামই বসানো আছে</div>'}
    </div>`;
  };
  const draw = () => {
    $('plist').innerHTML = items.length ? items.map(card).join('') : '<div class="empty">কোনো পণ্য নেই</div>';
    const n = items.filter(differs).length;
    $('sumTxt').innerHTML = n ? `<b>${bn(n)}</b>টি পণ্যের দাম বদলাবে` : 'সব দাম বসানো আছে';
    $('applyAll').disabled = !n && rule.saved;
  };
  const readRule = () => { rule.w_pct = +$('wp').value || 0; rule.r_pct = +$('rp').value || 0; };
  draw();
  $('wp').oninput = $('rp').oninput = () => { readRule(); draw(); };
  $('auto').onchange = async (e) => {
    rule.auto = e.target.checked;
    if (!rule.saved) return toast(rule.auto ? '"সব দাম বসান" চাপলে অটো দাম চালু হবে' : 'অটো দাম বন্ধ থাকবে');
    const { error } = await sb.from('app_settings').upsert({ key: KEY, value: ruleValue(rule) });
    if (error) { toast(errMsg(error)); e.target.checked = !rule.auto; rule.auto = !rule.auto; return; }
    toast(rule.auto ? 'অটো দাম চালু হয়েছে' : 'অটো দাম বন্ধ হয়েছে');
  };
  $('plist').addEventListener('change', (e) => {
    if (!e.target.classList.contains('cost')) return;
    const x = items.find((i) => i.id === +e.target.closest('[data-p]').dataset.p), v = e.target.value.trim();
    if (v === '' || +v === x.importCost) delete rule.costs[x.id]; else rule.costs[x.id] = +v;
    draw();
  });
  $('applyAll').onclick = async () => {
    readRule(); const list = items.filter(differs); if (!list.length && rule.saved) return;
    if (list.length && !(await confirmBox(`${bn(list.length)}টি পণ্যের দাম নতুন হিসাবে বদলাবে। নতুন অর্ডারে নতুন দাম বসবে, আগের অর্ডার বদলাবে না। বসাবেন?`, 'বসান'))) return;
    $('applyAll').disabled = true;
    const { error } = await sb.from('app_settings').upsert({ key: KEY, value: ruleValue({ ...rule, saved: true }) });
    if (error) { toast(errMsg(error)); $('applyAll').disabled = false; return; }
    let ok = 0;
    for (const x of list) {
      try {
        const np = await writePrices(x.id, costOf(x), rule);
        x.tiers = np.tiers.map((t) => ({ product_id: x.id, ...t })); x.retail_ref_price = np.retail; ok++;
      } catch (e2) { toast(`${x.name}: ${errMsg(e2)}`); break; }
    }
    rule.saved = true;
    toast(list.length ? `${bn(ok)}টি পণ্যের দাম বসানো হয়েছে, অটো দাম চালু` : 'নিয়ম সেভ হয়েছে, অটো দাম চালু'); draw();
  };
}
