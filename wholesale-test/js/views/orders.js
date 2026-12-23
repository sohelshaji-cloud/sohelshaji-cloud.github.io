import { sb, state, bn, num, money, esc, toast, errMsg, can, dt, dtt, L, orderChip, showPhone, normPhone, modal, closeModal, confirmBox } from '../core.js';
import { catalog } from './products.js';

const V = () => document.getElementById('view');
let tab = 'open';
const TABS = { open: ['চলমান', ['new', 'verification', 'confirmed', 'packing', 'ready_to_ship']], shipped: ['পথে', ['shipped', 'failed_delivery']], done: ['Delivered', ['delivered']], closed: ['বাতিল/ফেরত', ['cancelled', 'returned']] };

export async function list() {
  V().innerHTML = `
  <div class="top"><h1>অর্ডার</h1>${can('super_admin', 'manager', 'marketing') ? '<a class="btn p" href="#/orders/new">+ নতুন অর্ডার</a>' : ''}</div>
  <div class="seg" id="tabs" style="margin-bottom:12px">${Object.entries(TABS).map(([k, [t]]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
  <div id="res" class="list"><div class="empty">লোড হচ্ছে…</div></div>`;
  document.getElementById('tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; list(); };
  const { data, error } = await sb.from('orders').select('id,order_no,status,payment_status,total,created_at,shops(name,owner_name)').in('status', TABS[tab][1]).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  document.getElementById('res').innerHTML = data.length ? data.map((o) => `<a class="item" href="#/orders/${o.id}"><div class="grow"><div class="t">${esc(o.shops?.name || '')}</div><div class="s">${esc(o.order_no)} · ${dt(o.created_at)} · ${money(o.total)}${o.status === 'delivered' ? ' · ' + L.pay[o.payment_status] : ''}</div></div>${orderChip(o.status)}</a>`).join('') : '<div class="empty">এই তালিকায় কোনো অর্ডার নেই</div>';
}

const priceFor = (tiers, q) => tiers.filter((t) => q >= t.min_qty && (t.max_qty == null || q <= t.max_qty)).sort((a, b) => b.min_qty - a.min_qty)[0]?.price ?? null;

export async function create() {
  const pre = new URLSearchParams(location.hash.split('?')[1] || '').get('shop');
  const items = await catalog();
  const cart = new Map();
  let shop = null;
  if (pre) shop = (await sb.from('shops').select('id,name,owner_name,whatsapp,total_orders').eq('id', pre).single()).data;
  const admin = can('super_admin', 'manager');
  V().innerHTML = `
  <div class="top"><h1>নতুন অর্ডার</h1></div>
  <div class="grid g2">
    <div class="card">
      <h3>দোকান</h3><div id="shop"></div>
      <h3 style="margin-top:12px">পণ্য</h3>
      <input id="pq" placeholder="পণ্য খুঁজুন">
      <div id="plist" class="list" style="margin-top:8px;max-height:420px;overflow:auto"></div>
    </div>
    <div class="card"><h3>অর্ডারের সারাংশ</h3><div id="sum"></div>
      ${admin ? `<div class="fgrid" style="margin-top:8px"><div class="f"><label for="disc">ছাড় ৳</label><input id="disc" type="number" value="0"></div><div class="f"><label for="dc">ডেলিভারি চার্জ ৳</label><input id="dc" type="number" value="0"></div><div class="f"><label for="adv">অগ্রিম পাওয়া ৳</label><input id="adv" type="number" value="0"></div></div>` : ''}
      <div class="f"><label for="note">নোট</label><input id="note" placeholder="যেমন: বিকেলে ডেলিভারি দিতে বলেছে"></div>
      <button class="p wide" id="go" disabled>অর্ডার জমা দিন</button><p id="e" class="err small"></p>
      <p class="hint">${admin ? 'জমা দেওয়ার পর অর্ডার পাতায় Confirm করলে স্টক আলাদা হয়ে যাবে।' : 'জমা দেওয়ার পর মালিক/Manager যাচাই করে Confirm করবেন।'}</p>
    </div>
  </div>`;
  const $ = (i) => document.getElementById(i);
  const drawShop = () => {
    $('shop').innerHTML = shop ? `<div class="item"><div class="grow"><div class="t">${esc(shop.name)}</div><div class="s">${esc(shop.owner_name || '')} · ${showPhone(shop.whatsapp)}</div></div><button id="chg">বদলান</button></div>`
      : `<input id="sq" placeholder="দোকানের নাম বা WhatsApp নম্বর লিখুন"><div id="sres" class="list" style="margin-top:6px"></div>`;
    if (shop) $('chg').onclick = () => { shop = null; drawShop(); check(); };
    else {
      let t; $('sq').oninput = (e) => { clearTimeout(t); t = setTimeout(async () => {
        const v = e.target.value.trim(); if (v.length < 2) { $('sres').innerHTML = ''; return; }
        const ph = normPhone(v);
        let q = sb.from('shops').select('id,name,owner_name,whatsapp,total_orders').limit(8);
        q = ph ? q.eq('whatsapp', '+88' + ph) : q.ilike('name', `%${v.replace(/[%,]/g, '')}%`);
        const { data } = await q;
        $('sres').innerHTML = (data || []).map((s) => `<button class="item" data-id="${s.id}" style="text-align:left"><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(s.owner_name || '')} · ${showPhone(s.whatsapp)}</div></div></button>`).join('') || '<p class="muted small">পাওয়া যায়নি</p>';
        $('sres').querySelectorAll('[data-id]').forEach((b) => b.onclick = () => { shop = data.find((x) => x.id == b.dataset.id); drawShop(); check(); });
      }, 300); };
    }
  };
  const drawProducts = (q = '') => {
    const f = items.filter((x) => !q || `${x.name} ${x.brand} ${x.sku}`.toLowerCase().includes(q.toLowerCase()));
    $('plist').innerHTML = f.map((x) => {
      const n = cart.get(x.id) || 0;
      return `<div class="item"><div class="grow"><div class="t">${esc(x.name)}</div><div class="s">স্টক ${num(x.stock.available)}${x.incoming ? ` (আসছে ${num(x.incoming.qty)})` : ''} · ${x.tiers.map((t) => `${bn(t.min_qty)}+ ${money(t.price)}`).join(', ') || 'দাম নেই'}</div></div>
        <div class="qty"><button data-m="${x.id}" aria-label="কমান">−</button><input data-q="${x.id}" type="number" inputmode="numeric" value="${n || ''}" placeholder="০"><button data-p="${x.id}" aria-label="বাড়ান">+</button></div></div>`;
    }).join('') || '<div class="empty">কোনো পণ্য নেই</div>';
  };
  const set = (id, n) => { n = Math.max(0, n | 0); n ? cart.set(id, n) : cart.delete(id); const i = $('plist').querySelector(`[data-q="${id}"]`); if (i) i.value = n || ''; drawSum(); };
  $('plist').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const id = +(b.dataset.m || b.dataset.p); set(id, (cart.get(id) || 0) + (b.dataset.p ? 1 : -1)); };
  $('plist').oninput = (e) => { if (e.target.dataset.q) set(+e.target.dataset.q, parseInt(e.target.value, 10) || 0); };
  let total = 0, problems = [];
  const drawSum = () => {
    total = 0; problems = [];
    const rows = [...cart].map(([id, q]) => {
      const x = items.find((i) => i.id === id), p = priceFor(x.tiers, q);
      if (p == null) problems.push(`${x.name}: দাম ঠিক করা নেই`);
      if (q > x.stock.available) problems.push(`${x.name}: স্টক আছে ${bn(x.stock.available)}`);
      total += (p || 0) * q;
      return `<tr><td>${esc(x.name)}</td><td>${bn(q)} × ${money(p)}</td><td>${money((p || 0) * q)}</td></tr>`;
    });
    const disc = +($('disc')?.value || 0), dc = +($('dc')?.value || 0), adv = +($('adv')?.value || 0);
    $('sum').innerHTML = rows.length ? `<table><tbody>${rows.join('')}</tbody></table>
      <p style="margin:8px 0 0"><b>মোট: ${money(total - disc + dc)}</b>${adv ? ` · COD: ${money(Math.max(0, total - disc + dc - adv))}` : ''}</p>
      ${problems.length ? `<p class="err small">${problems.map(esc).join('<br>')}</p>` : ''}` : '<p class="muted">পণ্য বাছাই করুন</p>';
    check();
  };
  const check = () => { $('go').disabled = !(shop && cart.size); };
  ['disc', 'dc', 'adv'].forEach((i) => $(i) && ($(i).oninput = drawSum));
  $('pq').oninput = (e) => drawProducts(e.target.value);
  drawShop(); drawProducts(); drawSum();
  $('go').onclick = async () => {
    if (problems.some((p) => p.includes('দাম'))) { $('e').textContent = 'যে পণ্যের দাম নেই সেটা বাদ দিন'; return; }
    $('go').disabled = true;
    try {
      const row = { shop_id: shop.id, source: admin ? 'admin' : 'employee', notes: $('note').value || null };
      const risk = [];
      if (!shop.total_orders && total > 20000) risk.push('নতুন দোকান, বড় অঙ্ক');
      if (problems.length) risk.push('স্টক কম');
      if (risk.length) { row.risk_notes = risk; row.risk_score = risk.length; }
      if (admin) Object.assign(row, { discount: +$('disc').value || 0, delivery_charge: +$('dc').value || 0, advance_paid: +$('adv').value || 0 });
      const { data: o, error } = await sb.from('orders').insert(row).select('id').single(); if (error) throw error;
      const { error: e2 } = await sb.from('order_items').insert([...cart].map(([product_id, qty]) => ({ order_id: o.id, product_id, qty })));
      if (e2) throw e2;
      await sb.from('shops').update({ status: 'order_received' }).eq('id', shop.id).in('status', ['new_lead', 'contacted', 'interested', 'offer_sent']);
      toast('অর্ডার জমা হয়েছে'); location.hash = `#/orders/${o.id}`;
    } catch (x) { $('e').textContent = errMsg(x); $('go').disabled = false; }
  };
}

export async function detail(id) {
  const [{ data: o, error }, { data: it }, { data: h }, { data: sh }] = await Promise.all([
    sb.from('orders').select('*, shops(id,name,owner_name,whatsapp,total_orders)').eq('id', id).single(),
    sb.from('order_items').select('*, products(name,size)').eq('order_id', id),
    sb.from('order_status_history').select('*').eq('order_id', id).order('created_at'),
    can('super_admin', 'manager', 'warehouse', 'accountant') ? sb.from('shipments').select('*').eq('order_id', id).maybeSingle() : Promise.resolve({ data: null })
  ]);
  if (error) throw error;
  const admin = can('super_admin', 'manager'), wh = can('warehouse') || admin;
  const acts = [];
  const s = o.status;
  if (admin && s === 'new') acts.push(['verification', 'যাচাইয়ে রাখুন'], ['confirmed', 'Confirm করুন', 'p']);
  if (admin && s === 'verification') acts.push(['confirmed', 'Confirm করুন', 'p']);
  if (wh && s === 'confirmed') acts.push(['packing', 'প্যাকিং শুরু', 'p']);
  if (wh && s === 'packing') acts.push(['ready_to_ship', 'প্যাক শেষ', 'p']);
  if (wh && s === 'ready_to_ship') acts.push(['ship', 'Courier-এ দিন', 'p']);
  if (admin && ['shipped', 'failed_delivery'].includes(s)) acts.push(['delivered', 'Delivered', 'p'], ['failed_delivery', 'ডেলিভারি ব্যর্থ'], ['returned', 'ফেরত এসেছে']);
  if (admin && ['new', 'verification', 'confirmed', 'packing', 'ready_to_ship'].includes(s)) acts.push(['cancelled', 'বাতিল', 'd']);
  if (can('super_admin', 'accountant') && s === 'delivered' && o.payment_status !== 'paid') acts.push(['paid', 'টাকা পাওয়া গেছে', 'p']);
  V().innerHTML = `
  <div class="top"><h1>${esc(o.order_no || 'অর্ডার')}</h1>${orderChip(s)}${can('super_admin') ? '<button id="odel" style="color:var(--bad)">অর্ডার মুছুন</button>' : ''}</div>
  <div class="grid g2">
    <div class="card stack">
      <div><a href="#/shops/${o.shops?.id}"><b>${esc(o.shops?.name || '')}</b></a><br><span class="muted small">${esc(o.shops?.owner_name || '')} · ${showPhone(o.shops?.whatsapp)}</span></div>
      <div class="small">ঠিকানা: ${esc(o.delivery_address || '')}</div>
      ${o.risk_notes?.length ? `<div class="dup bad">সতর্কতা: ${o.risk_notes.map(esc).join(', ')}</div>` : ''}
      <div class="list">${(it || []).map((i) => `<div class="item"><div class="grow"><div class="t">${esc(i.products?.name || i.sku)}</div><div class="s">${bn(i.qty)} পিস × ${money(i.unit_price)}</div></div><b>${money(i.line_total)}</b></div>`).join('')}</div>
      <div class="small">উপমোট ${money(o.subtotal)} · ছাড় ${money(o.discount)} · ডেলিভারি ${money(o.delivery_charge)} · অগ্রিম ${money(o.advance_paid)}</div>
      <div><b>মোট ${money(o.total)} · COD ${money(o.cod_amount)}</b> · ${L.pay[o.payment_status]}</div>
      ${o.notes ? `<div class="muted small">নোট: ${esc(o.notes)}</div>` : ''}
      ${sh ? `<div class="small">Courier: ${esc(sh.courier)} · Consignment: ${esc(sh.consignment_id || '—')} ${sh.tracking_code ? '· Tracking: ' + esc(sh.tracking_code) : ''}</div>` : ''}
      <div class="row">${acts.map(([k, t, c]) => `<button data-a="${k}" class="${c || ''}">${t}</button>`).join('')}</div>
    </div>
    <div class="card"><h3>অবস্থার ইতিহাস</h3><div class="list">${(h || []).map((x) => `<div class="item"><div class="grow">${L.order[x.to_status]}</div><span class="s">${dtt(x.created_at)}</span></div>`).join('')}</div></div>
  </div>`;
  const odel = document.getElementById('odel');
  if (odel) odel.onclick = async () => {
    if (!(await confirmBox(`${o.order_no || 'এই অর্ডার'} পুরোপুরি মুছবেন? মনে হবে অর্ডারটি কখনো হয়নি: বিক্রির হিসাব থেকে বাদ যাবে, আটকানো বা পাঠানো মাল স্টকে ফেরত আসবে, এর কমিশন আর COD-এর হিসাবও মুছে যাবে। আর ফেরত আনা যাবে না।`, 'মুছে ফেলুন'))) return;
    odel.disabled = true;
    const { error } = await sb.rpc('delete_order', { p_id: o.id });
    if (error) { odel.disabled = false; return toast(errMsg(error)); }
    toast('অর্ডার মুছে ফেলা হয়েছে'); location.hash = '#/orders';
  };
  V().querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === 'ship') return shipModal(o);
    if (a === 'cancelled' && !(await confirmBox('অর্ডারটি বাতিল করবেন? রিজার্ভ করা স্টক ফেরত যাবে।', 'বাতিল করুন'))) return;
    b.disabled = true;
    const patch = a === 'paid' ? { payment_status: 'paid' } : { status: a };
    const { error } = await sb.from('orders').update(patch).eq('id', id);
    if (error) { toast(errMsg(error)); b.disabled = false; return; }
    if (a === 'paid') await sb.from('customer_ledger').insert({ shop_id: o.shop_id, order_id: id, kind: 'payment', amount: -o.cod_amount, note: 'COD পাওয়া গেছে' });
    toast('আপডেট হয়েছে'); detail(id);
  });
}

function shipModal(o) {
  modal(`<h2>Courier-এ দিন</h2>
    <div class="f"><label for="c">Courier</label><select id="c"><option value="steadfast">Steadfast</option><option value="pathao">Pathao</option><option value="redx">RedX</option><option value="other">অন্যান্য</option></select></div>
    <div class="f"><label for="n">Consignment ID</label><input id="n"></div>
    <div class="f"><label for="t">Tracking কোড</label><input id="t"></div>
    <div class="f"><label for="d">Courier ডেলিভারি চার্জ ৳</label><input id="d" type="number" value="0"></div>
    <p class="hint">Courier API সংযুক্ত হলে এগুলো নিজে থেকে আসবে।</p>
    <div class="row" style="justify-content:flex-end"><button id="x">বাতিল</button><button class="p" id="s">পাঠানো হয়েছে</button></div>`, (m) => {
    m.querySelector('#x').onclick = closeModal;
    m.querySelector('#s').onclick = async () => {
      const row = { order_id: o.id, courier: m.querySelector('#c').value, consignment_id: m.querySelector('#n').value || null, tracking_code: m.querySelector('#t').value || null, delivery_charge: +m.querySelector('#d').value || 0, cod_amount: o.cod_amount };
      const r1 = await sb.from('shipments').upsert(row, { onConflict: 'order_id' }); if (r1.error) return toast(errMsg(r1.error));
      const r2 = await sb.from('orders').update({ status: 'shipped' }).eq('id', o.id); if (r2.error) return toast(errMsg(r2.error));
      closeModal(); toast('পাঠানো হয়েছে, স্টক কমানো হয়েছে'); detail(o.id);
    };
  });
}
