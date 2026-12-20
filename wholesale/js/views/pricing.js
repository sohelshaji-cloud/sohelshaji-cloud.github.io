// automatic prices: from each product's buying price, the owner's rule makes the wholesale price steps and the retail price.
// The rule is kept in app_settings ('pricing'); prices change only when the owner presses "বসান".
import { sb, bn, money, esc, toast, errMsg, can, confirmBox } from '../core.js';

const V = () => document.getElementById('view');
const KEY = 'pricing';
export const DEFAULT_RULE = {
  tiers: [{ min: 1, max: 5, pct: 30 }, { min: 6, max: 20, pct: 25 }, { min: 21, max: null, pct: 20 }],
  retail_pct: 70,
  round: 10,
  costs: {}
};

export const roundTo = (v, step) => Math.round(v / step) * step;
// the prices the rule gives for one buying price
export function priceFor(cost, rule) {
  const step = Number(rule.round) || 1;
  return {
    tiers: rule.tiers.map((t) => ({ min_qty: +t.min, max_qty: t.max == null || t.max === '' ? null : +t.max, price: roundTo(cost * (1 + (+t.pct || 0) / 100), step) })),
    retail: roundTo(cost * (1 + (+rule.retail_pct || 0) / 100), step)
  };
}
const same = (a, b) => a.length === b.length && a.every((x, i) => +x.min_qty === +b[i].min_qty && (x.max_qty ?? null) === (b[i].max_qty ?? null) && +x.price === +b[i].price);
const pctOf = (price, cost) => cost ? Math.round((price / cost - 1) * 100) : 0;
const range = (t) => `${bn(t.min_qty ?? t.min)}${(t.max_qty ?? t.max) != null && (t.max_qty ?? t.max) !== '' ? '–' + bn(t.max_qty ?? t.max) : '+'} পিস`;

async function load() {
  const [{ data: p, error }, { data: t }, { data: ii }, { data: st }] = await Promise.all([
    sb.from('products').select('id,sku,name,size,retail_ref_price').eq('active', true).order('name'),
    sb.from('product_price_tiers').select('product_id,min_qty,max_qty,price').order('min_qty'),
    sb.from('import_items').select('id,product_id,landed_unit_cost_bdt,received_at').not('landed_unit_cost_bdt', 'is', null).order('id', { ascending: false }),
    sb.from('app_settings').select('value').eq('key', KEY).maybeSingle()
  ]);
  if (error) throw error;
  const rule = { ...DEFAULT_RULE, ...(st?.value || {}) };
  rule.costs = { ...(rule.costs || {}) };
  const lastCost = {};
  (ii || []).forEach((r) => { if (lastCost[r.product_id] == null) lastCost[r.product_id] = +r.landed_unit_cost_bdt; });
  const items = (p || []).map((x) => ({ ...x, tiers: (t || []).filter((y) => y.product_id === x.id), importCost: lastCost[x.id] ?? null }));
  return { rule, items, saved: !!st?.value };
}

export async function pricing() {
  if (!can('super_admin')) { V().innerHTML = '<div class="card">দামের নিয়ম শুধু মালিক বদলাতে পারবেন।</div>'; return; }
  const { rule, items, saved } = await load();
  const costOf = (x) => rule.costs[x.id] != null && rule.costs[x.id] !== '' ? +rule.costs[x.id] : x.importCost;

  V().innerHTML = `
  <div class="top"><h1>দাম ঠিক করা</h1><a class="btn" href="#/products">পণ্য ও স্টক</a></div>
  <div class="card">
    <h3>দামের নিয়ম</h3>
    <p class="hint" style="margin-top:0">কেনা দামের ওপর কত % লাভ রাখবেন, সেটা লিখুন। অ্যাপ নিজে পাইকারি আর খুচরা দাম হিসাব করবে। আপনি "বসান" না চাপা পর্যন্ত কোনো দাম বদলাবে না।${saved ? '' : ' এখনকার % গুলো শুরুর জন্য বসানো, আপনার মতো বদলে নিন।'}</p>
    <div id="ruleRows"></div>
    <div class="fgrid">
      <div class="f"><label for="rp">খুচরা দাম: কেনা দামের ওপর লাভ %</label><input id="rp" type="number" inputmode="numeric" value="${esc(rule.retail_pct)}"></div>
      <div class="f"><label for="rd">দাম গোল করা</label><select id="rd">${[1, 5, 10, 50].map((n) => `<option value="${n}" ${+rule.round === n ? 'selected' : ''}>${n === 1 ? 'গোল করবেন না' : `${bn(n)} টাকার ঘরে`}</option>`).join('')}</select></div>
    </div>
    <div class="row" style="gap:8px"><button type="button" id="addT">+ আরেকটা ধাপ</button><button type="button" class="p" id="saveR">নিয়ম সেভ করুন</button></div>
  </div>
  <div class="card row" style="justify-content:space-between;align-items:center;gap:8px;position:sticky;top:0;z-index:5">
    <span id="sumTxt" class="grow"></span><button type="button" class="p" id="applyAll">সব পণ্যে নতুন দাম বসান</button>
  </div>
  <div id="plist"></div>`;

  const $ = (i) => document.getElementById(i);
  const drawRule = () => {
    $('ruleRows').innerHTML = rule.tiers.map((t, i) => `<div class="row" style="gap:6px;align-items:end;margin-bottom:8px;flex-wrap:wrap" data-t="${i}">
      <div class="f" style="margin:0"><label>পাইকারি ধাপ ${bn(i + 1)}: পিস থেকে</label><input data-k="min" type="number" inputmode="numeric" value="${esc(t.min)}" style="max-width:90px"></div>
      <div class="f" style="margin:0"><label>পর্যন্ত</label><input data-k="max" type="number" inputmode="numeric" value="${esc(t.max ?? '')}" placeholder="বেশি" style="max-width:90px"></div>
      <div class="f" style="margin:0"><label>লাভ %</label><input data-k="pct" type="number" inputmode="numeric" value="${esc(t.pct)}" style="max-width:90px"></div>
      ${rule.tiers.length > 1 ? `<button type="button" data-del="${i}" aria-label="ধাপ মুছুন" style="color:#c0392b">মুছুন</button>` : ''}
    </div>`).join('');
  };
  const readRule = () => {
    rule.tiers = [...$('ruleRows').querySelectorAll('[data-t]')].map((r) => ({
      min: +r.querySelector('[data-k="min"]').value || 1,
      max: r.querySelector('[data-k="max"]').value === '' ? null : +r.querySelector('[data-k="max"]').value,
      pct: +r.querySelector('[data-k="pct"]').value || 0
    })).sort((a, b) => a.min - b.min);
    rule.retail_pct = +$('rp').value || 0;
    rule.round = +$('rd').value || 1;
  };

  const card = (x) => {
    const cost = costOf(x);
    const own = rule.costs[x.id] != null && rule.costs[x.id] !== '';
    if (!cost) return `<div class="card" data-p="${x.id}"><b>${esc(x.name)}</b> <span class="muted small">${esc(x.size || '')}</span>
      <div class="f" style="margin-top:8px"><label>কেনা দাম ৳ (প্রতি পিস)</label><input class="cost" type="number" inputmode="decimal" placeholder="কেনা দাম লিখুন" style="max-width:160px"></div>
      <p class="hint">কেনা দাম জানা নেই, তাই দাম হিসাব হয়নি।</p></div>`;
    const np = priceFor(cost, rule);
    const changed = !same(np.tiers, x.tiers) || +np.retail !== +(x.retail_ref_price || 0);
    const rows = np.tiers.map((t, i) => {
      const old = x.tiers.find((o) => +o.min_qty === +t.min_qty) || x.tiers[i];
      return `<tr><td>${range(t)}</td><td>${old ? money(old.price) : '—'}</td><td><b>${money(t.price)}</b> <span class="muted small">(+${bn(pctOf(t.price, cost))}%)</span></td></tr>`;
    }).join('');
    return `<div class="card" data-p="${x.id}">
      <div class="row" style="justify-content:space-between;gap:8px"><div><b>${esc(x.name)}</b> <span class="muted small">${esc(x.size || '')} · ${esc(x.sku)}</span></div>
      ${changed ? '<span class="chip warn">দাম বদলাতে হবে</span>' : '<span class="chip ok">নিয়ম মতো আছে</span>'}</div>
      <div class="f" style="margin-top:8px"><label>কেনা দাম ৳ (প্রতি পিস)</label><input class="cost" type="number" inputmode="decimal" value="${esc(cost)}" style="max-width:160px">
        <span class="hint">${own ? 'আপনার লেখা দাম' : 'শেষ কেনার হিসাব থেকে নেওয়া'}</span></div>
      <div class="scroll"><table><thead><tr><th>পাইকারি</th><th>এখন</th><th>নতুন</th></tr></thead><tbody>${rows}
        <tr><td>খুচরা দাম</td><td>${x.retail_ref_price ? money(x.retail_ref_price) : '—'}</td><td><b>${money(np.retail)}</b> <span class="muted small">(+${bn(pctOf(np.retail, cost))}%)</span></td></tr></tbody></table></div>
      <p class="hint">সবচেয়ে কম পাইকারি দামে প্রতি পিসে লাভ ${money(Math.min(...np.tiers.map((t) => t.price)) - cost)}</p>
      ${changed ? '<button type="button" class="p apply">এই দাম বসান</button>' : ''}
    </div>`;
  };
  const changedItems = () => items.filter((x) => { const c = costOf(x); if (!c) return false; const np = priceFor(c, rule); return !same(np.tiers, x.tiers) || +np.retail !== +(x.retail_ref_price || 0); });
  const draw = () => {
    $('plist').innerHTML = items.length ? items.map(card).join('') : '<div class="empty">কোনো চালু পণ্য নেই</div>';
    const n = changedItems().length, noCost = items.filter((x) => !costOf(x)).length;
    $('sumTxt').innerHTML = `${n ? `<b>${bn(n)}</b>টি পণ্যের দাম নিয়মের সাথে মেলে না` : 'সব পণ্যের দাম নিয়ম মতো আছে'}${noCost ? ` · ${bn(noCost)}টির কেনা দাম নেই` : ''}`;
    $('applyAll').disabled = !n;
  };
  const saveRule = async (quiet) => {
    const { error } = await sb.from('app_settings').upsert({ key: KEY, value: rule });
    if (error) { toast(errMsg(error)); return false; }
    if (!quiet) toast('নিয়ম সেভ হয়েছে'); return true;
  };
  async function applyOne(x) {
    const np = priceFor(costOf(x), rule);
    const { error: e1 } = await sb.from('product_price_tiers').delete().eq('product_id', x.id); if (e1) throw e1;
    const { error: e2 } = await sb.from('product_price_tiers').insert(np.tiers.map((t) => ({ product_id: x.id, ...t }))); if (e2) throw e2;
    const { error: e3 } = await sb.from('products').update({ retail_ref_price: np.retail }).eq('id', x.id); if (e3) throw e3;
    x.tiers = np.tiers.map((t) => ({ product_id: x.id, ...t })); x.retail_ref_price = np.retail;
  }

  drawRule(); draw();
  $('ruleRows').oninput = () => { readRule(); draw(); };
  $('ruleRows').onclick = (e) => { const b = e.target.closest('[data-del]'); if (!b) return; readRule(); const i = +b.dataset.del; rule.tiers.splice(i, 1); if (i === rule.tiers.length) rule.tiers[i - 1].max = null; drawRule(); draw(); };
  $('rp').oninput = $('rd').onchange = () => { readRule(); draw(); };
  $('addT').onclick = () => {
    readRule(); const l = rule.tiers[rule.tiers.length - 1];
    if (l.max == null) l.max = l.min + 19; // the old last step gets an end, the new one is "and more"
    rule.tiers.push({ min: l.max + 1, max: null, pct: Math.max(0, l.pct - 5) }); drawRule(); draw();
  };
  $('saveR').onclick = async () => { readRule(); await saveRule(); };
  $('plist').addEventListener('change', (e) => {
    if (!e.target.classList.contains('cost')) return;
    const id = +e.target.closest('[data-p]').dataset.p, v = e.target.value.trim();
    const x = items.find((i) => i.id === id);
    if (v === '' || +v === x.importCost) delete rule.costs[id]; else rule.costs[id] = +v;
    draw();
  });
  $('plist').addEventListener('click', async (e) => {
    const b = e.target.closest('.apply'); if (!b) return;
    const x = items.find((i) => i.id === +b.closest('[data-p]').dataset.p);
    const np = priceFor(costOf(x), rule);
    if (!(await confirmBox(`${x.name}: পাইকারি ${np.tiers.map((t) => `${range(t)} ${money(t.price)}`).join(', ')}, খুচরা ${money(np.retail)}। এই দাম বসাবেন?`, 'বসান'))) return;
    b.disabled = true;
    try { readRule(); if (!(await saveRule(true))) { b.disabled = false; return; } await applyOne(x); toast('দাম বসানো হয়েছে'); draw(); }
    catch (x2) { toast(errMsg(x2)); b.disabled = false; }
  });
  $('applyAll').onclick = async () => {
    readRule(); const list = changedItems(); if (!list.length) return;
    if (!(await confirmBox(`${bn(list.length)}টি পণ্যের পাইকারি আর খুচরা দাম নিয়ম অনুযায়ী বদলে যাবে। নতুন অর্ডারে নতুন দাম বসবে, আগের অর্ডার বদলাবে না। বসাবেন?`, 'সব বসান'))) return;
    $('applyAll').disabled = true;
    if (!(await saveRule(true))) { $('applyAll').disabled = false; return; }
    let ok = 0;
    for (const x of list) { try { await applyOne(x); ok++; } catch (x2) { toast(`${x.name}: ${errMsg(x2)}`); break; } }
    toast(`${bn(ok)}টি পণ্যের দাম বসানো হয়েছে`); draw();
  };
}
