import { sb, bn, num, money, esc, toast, errMsg, can, dt, today, modal, closeModal, normPhone, showPhone, L } from '../core.js';

const V = () => document.getElementById('view');
let tab = 'pl';
const TABS = { pl: 'লাভ-ক্ষতি', cod: 'COD মিলানো', due: 'বাকির খাতা', exp: 'খরচ', com: 'কমিশন', imp: 'আমদানি' };
const EXP = { import: 'আমদানি', courier: 'Courier', marketing: 'মার্কেটিং', whatsapp: 'WhatsApp', salary: 'বেতন', commission: 'কমিশন', rent: 'ভাড়া', return_loss: 'ফেরতের ক্ষতি', other: 'অন্যান্য' };
const monthStart = () => today().slice(0, 8) + '01';

export async function accounts() {
  if (!can('super_admin', 'accountant')) return '<div class="card">এই অংশ শুধু মালিক ও হিসাবরক্ষকের জন্য</div>';
  const tabs = Object.entries(TABS).filter(([k]) => k !== 'imp' || can('super_admin'));
  V().innerHTML = `<div class="top"><h1>হিসাব</h1></div>
    <div class="seg" id="tabs" style="margin-bottom:12px">${tabs.map(([k, t]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div id="pane"><div class="empty">লোড হচ্ছে…</div></div>`;
  document.getElementById('tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; accounts(); } };
  try { await ({ pl, cod, due, exp, com, imp })[tab](document.getElementById('pane')); }
  catch (x) { document.getElementById('pane').innerHTML = `<div class="card err">${esc(errMsg(x))}</div>`; }
}

// ---------- profit & loss ----------
async function pl(P, from = monthStart(), to = today()) {
  const { data: s, error } = await sb.rpc('finance_summary', { p_from: from, p_to: to });
  if (error) throw error;
  const gross = s.sales - s.cogs, net = gross + s.delivery_income - s.courier_cost - s.commission - s.expenses_total;
  const line = (t, v, strong) => `<tr><td>${strong ? `<b>${t}</b>` : t}</td><td style="text-align:right">${strong ? `<b>${money(v)}</b>` : money(v)}</td></tr>`;
  P.innerHTML = `
  <div class="row" style="margin-bottom:12px"><label>থেকে <input type="date" id="f" value="${from}"></label><label>পর্যন্ত <input type="date" id="t" value="${to}"></label></div>
  <div class="kpis">
    <div class="kpi hot"><span>নিট লাভ</span><b>${money(net)}</b></div>
    <div class="kpi"><span>বিক্রি (Delivered)</span><b>${money(s.sales)}</b></div>
    <div class="kpi"><span>Gross লাভ</span><b>${money(gross)}</b></div>
    <div class="kpi"><span>Courier-এর কাছে পাওনা COD</span><b>${money(s.cod_outstanding)}</b></div>
    <div class="kpi"><span>দোকানের মোট বাকি</span><b>${money(s.shop_dues)}</b></div>
  </div>
  <div class="card" style="margin-top:12px"><table><tbody>
    ${line('বিক্রি (ছাড় বাদে)', s.sales)}${line('− পণ্যের খরচ (Landed Cost)', s.cogs)}${line('Gross লাভ', gross, 1)}
    ${line('+ ডেলিভারি চার্জ আদায়', s.delivery_income)}${line('− Courier খরচ', s.courier_cost)}${line('− কর্মচারীর কমিশন', s.commission)}
    ${Object.entries(s.expenses).map(([k, v]) => line('− ' + (EXP[k] || k), v)).join('')}
    ${line('নিট লাভ', net, 1)}</tbody></table>
    <p class="hint">${num(s.orders)}টি Delivered অর্ডার · ফেরত ${num(s.returns)}টি${s.cogs_unknown_lines ? ` · ${num(s.cogs_unknown_lines)}টি লাইনের কেনা দাম জানা নেই (আমদানি ছাড়া হাতে তোলা স্টক), তাই পণ্যের খরচ কম দেখাতে পারে` : ''}</p></div>`;
  const re = () => pl(P, P.querySelector('#f').value, P.querySelector('#t').value);
  P.querySelector('#f').onchange = re; P.querySelector('#t').onchange = re;
}

// ---------- COD settlement ----------
async function cod(P) {
  const [{ data: open }, { data: past }] = await Promise.all([
    sb.from('orders').select('id,order_no,cod_amount,delivered_at,shops(name),shipments(courier,consignment_id,delivery_charge)').eq('status', 'delivered').neq('payment_status', 'paid').order('delivered_at'),
    sb.from('cod_settlements').select('*, settlement_lines(matched)').order('settled_on', { ascending: false }).limit(20)
  ]);
  P.innerHTML = `
  <div class="card"><h3>Courier থেকে টাকা এলো</h3>
    <div class="fgrid"><div class="f"><label for="c">Courier</label><select id="c"><option value="steadfast">Steadfast</option><option value="pathao">Pathao</option><option value="redx">RedX</option><option value="other">অন্যান্য</option></select></div>
    <div class="f"><label for="d">তারিখ</label><input id="d" type="date" value="${today()}"></div>
    <div class="f"><label for="a">মোট যত টাকা এলো ৳</label><input id="a" type="number"></div>
    <div class="f"><label for="r">Statement/Invoice নম্বর</label><input id="r"></div></div>
    <p class="muted small">নিচে যে অর্ডারগুলোর টাকা এসেছে সেগুলোতে টিক দিন। আদায় আর চার্জ Courier-এর হিসাব অনুযায়ী ঠিক করুন। মিলে গেলে অর্ডার নিজে থেকে "টাকা পাওয়া গেছে" হবে, আর কমিশন বসবে।</p>
    ${open?.length ? `<div class="list">${open.map((o) => `<div class="card" data-o="${o.id}" data-cid="${esc(o.shipments?.[0]?.consignment_id || o.shipments?.consignment_id || '')}" style="padding:10px 12px">
      <label class="row" style="margin:0"><input type="checkbox" style="width:22px;min-height:22px"><span class="grow"><b>${esc(o.order_no)}</b> · ${esc(o.shops?.name || '')}<br><span class="small muted">COD ${money(o.cod_amount)} · ${dt(o.delivered_at)}</span></span></label>
      <div class="fgrid" style="margin-top:6px"><div><label class="small">আদায় ৳</label><input type="number" class="col" value="${o.cod_amount}"></div><div><label class="small">ডেলিভারি চার্জ ৳</label><input type="number" class="dc" value="${(o.shipments?.[0] || o.shipments || {}).delivery_charge || 0}"></div><div><label class="small">COD চার্জ ৳</label><input type="number" class="cc" value="0"></div></div></div>`).join('')}</div>` : '<p class="muted">টাকা বাকি এমন কোনো Delivered অর্ডার নেই</p>'}
    <div id="sum" class="small" style="margin:8px 0"></div>
    <button class="p" id="sv" ${open?.length ? '' : 'disabled'}>মিলিয়ে সেভ করুন</button></div>
  <div class="card" style="margin-top:12px"><h3>আগের Settlement</h3>
    ${past?.length ? `<div class="list">${past.map((s) => { const n = s.settlement_lines.length, m = s.settlement_lines.filter((x) => x.matched).length;
      return `<div class="item"><div class="grow"><div class="t">${esc(s.courier)} · ${dt(s.settled_on)}</div><div class="s">${esc(s.statement_ref || '')} · ${bn(n)}টি অর্ডার</div></div><b>${money(s.amount_received)}</b><span class="chip ${m === n ? 'ok' : 'bad'}">${m === n ? 'সব মিলেছে' : `${bn(n - m)}টি মেলেনি`}</span></div>`; }).join('')}</div>` : '<p class="muted">এখনো নেই</p>'}</div>`;
  const rows = () => [...P.querySelectorAll('[data-o]')].filter((r) => r.querySelector('input[type=checkbox]').checked);
  const upd = () => {
    const net = rows().reduce((a, r) => a + (+r.querySelector('.col').value) - (+r.querySelector('.dc').value) - (+r.querySelector('.cc').value), 0);
    const got = +P.querySelector('#a').value || 0;
    P.querySelector('#sum').innerHTML = `বাছাই ${bn(rows().length)}টি · হিসাবে নিট ${money(net)}${got ? ` · এসেছে ${money(got)} ${Math.round(got) === Math.round(net) ? '<span class="okt">— মিলেছে</span>' : `<span class="err">— পার্থক্য ${money(got - net)}</span>`}` : ''}`;
  };
  P.oninput = upd; P.onchange = upd;
  P.querySelector('#sv').onclick = async () => {
    const sel = rows(); if (!sel.length) return toast('অন্তত একটি অর্ডারে টিক দিন');
    const amount = +P.querySelector('#a').value; if (!amount) return toast('মোট টাকার অঙ্ক দিন');
    try {
      const { data: s, error } = await sb.from('cod_settlements').insert({ courier: P.querySelector('#c').value, settled_on: P.querySelector('#d').value, amount_received: amount, statement_ref: P.querySelector('#r').value || null }).select('id').single();
      if (error) throw error;
      const { error: e2 } = await sb.from('settlement_lines').insert(sel.map((r) => ({ settlement_id: s.id, order_id: +r.dataset.o, consignment_id: r.dataset.cid || null, collected: +r.querySelector('.col').value, delivery_charge: +r.querySelector('.dc').value, cod_charge: +r.querySelector('.cc').value })));
      if (e2) throw e2;
      toast('Settlement সেভ হয়েছে'); accounts();
    } catch (x) { toast(errMsg(x)); }
  };
}

// ---------- shop credit ledger ----------
async function due(P) {
  const { data, error } = await sb.rpc('shop_balances'); if (error) throw error;
  const total = (data || []).reduce((a, r) => a + Number(r.balance), 0);
  P.innerHTML = `<div class="row between" style="margin-bottom:12px"><div class="kpi"><span>মোট বাকি</span><b>${money(total)}</b></div><button class="p" id="add">+ বাকি / জমা লিখুন</button></div>
    ${data?.length ? `<div class="list">${data.map((r) => `<a class="item" href="#/shops/${r.shop_id}"><div class="grow"><div class="t">${esc(r.name)}</div><div class="s">${esc(r.owner_name || '')} · ${showPhone(r.whatsapp)} · শেষ লেনদেন ${dt(r.last_at)}</div></div><b class="${r.balance > 0 ? 'err' : 'okt'}">${money(r.balance)}</b></a>`).join('')}</div>` : '<div class="empty">কারো কাছে কোনো বাকি নেই</div>'}
    <p class="hint">COD অর্ডারের টাকা Courier দেয়, তাই সেগুলো এখানে আসে না। শুধু দোকানকে বাকিতে দেওয়া মাল আর পরে পাওয়া টাকা এখানে লিখুন।</p>`;
  P.querySelector('#add').onclick = () => modal(`<h2>বাকির খাতায় লিখুন</h2>
    <div class="f"><label for="q">দোকান (নাম বা নম্বর)</label><input id="q"><div id="r" class="list" style="margin-top:6px"></div></div>
    <div class="f"><label for="k">ধরন</label><select id="k"><option value="sale">বাকিতে মাল দিলাম (+)</option><option value="payment">টাকা পেলাম (−)</option><option value="adjustment">সমন্বয়</option></select></div>
    <div class="f"><label for="a">টাকা ৳</label><input id="a" type="number"></div><div class="f"><label for="n">নোট</label><input id="n"></div>
    <div class="row" style="justify-content:flex-end"><button id="c">বাতিল</button><button class="p" id="s">সেভ</button></div>`, (m) => {
    let shop = null, t;
    m.querySelector('#q').oninput = (e) => { clearTimeout(t); t = setTimeout(async () => {
      const v = e.target.value.trim(), ph = normPhone(v);
      let q = sb.from('shops').select('id,name,whatsapp').limit(6); q = ph ? q.eq('whatsapp', '+88' + ph) : q.ilike('name', `%${v.replace(/[%,]/g, '')}%`);
      const { data } = await q;
      m.querySelector('#r').innerHTML = (data || []).map((s) => `<button class="item" data-id="${s.id}">${esc(s.name)} · ${showPhone(s.whatsapp)}</button>`).join('');
      m.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => { shop = +b.dataset.id; m.querySelector('#q').value = b.textContent; m.querySelector('#r').innerHTML = ''; });
    }, 300); };
    m.querySelector('#c').onclick = closeModal;
    m.querySelector('#s').onclick = async () => {
      const a = Math.abs(+m.querySelector('#a').value), k = m.querySelector('#k').value;
      if (!shop || !a) return toast('দোকান আর টাকা দিন');
      const { error } = await sb.from('customer_ledger').insert({ shop_id: shop, kind: k, amount: k === 'payment' ? -a : a, note: m.querySelector('#n').value || null });
      if (error) return toast(errMsg(error));
      closeModal(); toast('সেভ হয়েছে'); accounts();
    };
  });
}

// ---------- expenses ----------
async function exp(P) {
  const { data } = await sb.from('expenses').select('*').order('spent_on', { ascending: false }).limit(100);
  P.innerHTML = `<div class="card"><h3>নতুন খরচ</h3><div class="fgrid">
    <div class="f"><label for="k">ধরন</label><select id="k">${Object.entries(EXP).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
    <div class="f"><label for="a">টাকা ৳</label><input id="a" type="number"></div><div class="f"><label for="d">তারিখ</label><input id="d" type="date" value="${today()}"></div>
    <div class="f"><label for="n">বিবরণ</label><input id="n"></div></div><button class="p" id="s">যোগ করুন</button></div>
    <div class="list" style="margin-top:12px">${(data || []).map((e) => `<div class="item"><div class="grow"><div class="t">${EXP[e.category]}</div><div class="s">${dt(e.spent_on)} · ${esc(e.note || '')}</div></div><b>${money(e.amount)}</b><button data-d="${e.id}" class="d" aria-label="মুছুন">✕</button></div>`).join('') || '<div class="empty">কোনো খরচ লেখা হয়নি</div>'}</div>`;
  P.querySelector('#s').onclick = async () => {
    const a = +P.querySelector('#a').value; if (!a) return toast('টাকা দিন');
    const { error } = await sb.from('expenses').insert({ category: P.querySelector('#k').value, amount: a, spent_on: P.querySelector('#d').value, note: P.querySelector('#n').value || null });
    if (error) return toast(errMsg(error)); toast('খরচ যোগ হয়েছে'); accounts();
  };
  P.querySelectorAll('[data-d]').forEach((b) => b.onclick = async () => { const { error } = await sb.from('expenses').delete().eq('id', b.dataset.d); if (error) return toast(errMsg(error)); accounts(); });
}

// ---------- commissions ----------
async function com(P) {
  const [{ data: c }, { data: rule }] = await Promise.all([
    sb.from('commissions').select('*, profiles(full_name), orders(order_no)').order('created_at', { ascending: false }).limit(200),
    sb.from('commission_rules').select('*').is('employee_id', null).order('active_from', { ascending: false }).limit(1)
  ]);
  const by = {}; (c || []).forEach((x) => { const k = x.profiles?.full_name || '—'; by[k] = by[k] || { pending: 0, approved: 0, paid: 0 }; by[k][x.status] += Number(x.amount); });
  P.innerHTML = `${can('super_admin') ? `<div class="card row"><label for="pc" style="margin:0">ডিফল্ট কমিশন %</label><input id="pc" type="number" step="0.1" value="${rule?.[0]?.percent ?? 2}" style="max-width:100px"><button id="sp">বদলান</button><span class="hint">শুধু Delivered আর টাকা পাওয়া অর্ডারে হিসাব হয়</span></div>` : ''}
    <div class="card" style="margin-top:12px"><h3>কর্মচারী অনুযায়ী</h3><div class="scroll"><table><thead><tr><th>নাম</th><th>নতুন</th><th>অনুমোদিত</th><th>দেওয়া হয়েছে</th></tr></thead><tbody>
    ${Object.entries(by).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${money(v.pending)}</td><td>${money(v.approved)}</td><td>${money(v.paid)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">এখনো কোনো কমিশন নেই</td></tr>'}</tbody></table></div></div>
    <div class="list" style="margin-top:12px">${(c || []).filter((x) => x.status !== 'paid').map((x) => `<div class="item"><div class="grow"><div class="t">${esc(x.profiles?.full_name || '')} · ${money(x.amount)}</div><div class="s">${esc(x.orders?.order_no || '')} · ${bn(x.percent)}% · ${dt(x.created_at)}</div></div>
      <button data-id="${x.id}" data-s="${x.status === 'pending' ? 'approved' : 'paid'}" class="p">${x.status === 'pending' ? 'অনুমোদন' : 'টাকা দিলাম'}</button></div>`).join('')}</div>`;
  P.querySelectorAll('[data-s]').forEach((b) => b.onclick = async () => {
    const { error } = await sb.from('commissions').update({ status: b.dataset.s }).eq('id', b.dataset.id); if (error) return toast(errMsg(error));
    toast('আপডেট হয়েছে'); accounts();
  });
  const sp = P.querySelector('#sp'); if (sp) sp.onclick = async () => {
    const { error } = await sb.from('commission_rules').insert({ percent: +P.querySelector('#pc').value, employee_id: null }); toast(error ? errMsg(error) : 'নতুন হার আজ থেকে চালু');
  };
}

// ---------- imports from Korea ----------
async function imp(P) {
  const [{ data: sh }, { data: prods }, { data: wh }] = await Promise.all([
    sb.from('import_shipments').select('*, import_items(*, products(name))').order('created_at', { ascending: false }).limit(30),
    sb.from('products').select('id,name,sku').eq('active', true).order('name'),
    sb.from('warehouses').select('*').eq('active', true)
  ]);
  P.innerHTML = `<div class="row" style="margin-bottom:12px"><button class="p" id="new">+ নতুন চালান</button><span class="hint">কোরিয়া থেকে আনা প্রতিটি চালানের খরচ দিলে প্রতিটি পণ্যের আসল খরচ (Landed Cost) হিসাব হবে, আর লাভ সঠিক দেখাবে।</span></div>
    <div class="list">${(sh || []).map((s) => {
      const tot = s.import_items.reduce((a, i) => a + i.qty * i.unit_cost_krw, 0);
      return `<div class="card"><div class="row between"><div><b>${esc(s.reference)}</b> <span class="muted small">${dt(s.shipped_on)}</span></div>${s.received ? '<span class="chip ok">গুদামে তোলা হয়েছে</span>' : `<span class="row"><select data-w="${s.id}">${wh.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select><button class="p" data-r="${s.id}">গুদামে তুলুন</button></span>`}</div>
      <div class="small muted">পণ্যের দাম ₩${num(tot)} · রেট ${bn(s.krw_to_bdt)} · শিপিং ${money(s.shipping_cost_bdt)} · শুল্ক ${money(s.customs_cost_bdt)} · অন্যান্য ${money(s.other_cost_bdt)}</div>
      <div class="list" style="margin-top:6px">${s.import_items.map((i) => `<div class="item"><div class="grow">${esc(i.products?.name || '')}<div class="s">${bn(i.qty)} পিস × ₩${num(i.unit_cost_krw)}</div></div>${i.landed_unit_cost_bdt ? `<b>${money(i.landed_unit_cost_bdt)}/পিস</b>` : ''}</div>`).join('')}</div></div>`;
    }).join('') || '<div class="empty">এখনো কোনো চালান নেই</div>'}</div>`;
  P.querySelectorAll('[data-r]').forEach((b) => b.onclick = async () => {
    const { data, error } = await sb.rpc('receive_import', { p_shipment: +b.dataset.r, p_warehouse: +P.querySelector(`[data-w="${b.dataset.r}"]`).value });
    if (error) return toast(errMsg(error)); toast(`${bn(data)}টি পণ্য গুদামে তোলা হয়েছে`); accounts();
  });
  P.querySelector('#new').onclick = () => {
    const row = () => `<div class="row irow" style="margin-bottom:6px"><select class="ip" style="flex:2 1 180px">${prods.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><input class="iq" type="number" placeholder="পিস" style="flex:1 1 70px"><input class="ic" type="number" placeholder="দাম ₩/পিস" style="flex:1 1 100px"><input class="ib" placeholder="Batch" style="flex:1 1 90px"><input class="ie" type="date" style="flex:1 1 130px" aria-label="মেয়াদ"></div>`;
    modal(`<h2>নতুন আমদানি চালান</h2>
      <div class="fgrid"><div class="f"><label for="ref">চালানের নাম/নম্বর</label><input id="ref" placeholder="KR-2026-12"></div><div class="f"><label for="sd">পাঠানোর তারিখ</label><input id="sd" type="date" value="${today()}"></div>
      <div class="f"><label for="fx">১ ₩ = কত ৳</label><input id="fx" type="number" step="0.0001" value="0.09"></div><div class="f"><label for="sc">শিপিং খরচ ৳</label><input id="sc" type="number" value="0"></div>
      <div class="f"><label for="cc">শুল্ক/কাস্টমস ৳</label><input id="cc" type="number" value="0"></div><div class="f"><label for="oc">অন্যান্য খরচ ৳</label><input id="oc" type="number" value="0"></div></div>
      <h3>পণ্য</h3><div id="items">${row()}</div><button id="more">+ আরেকটি পণ্য</button>
      ${prods.length ? '' : '<p class="err">আগে "পণ্য" পাতায় পণ্য যোগ করুন</p>'}
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button id="c">বাতিল</button><button class="p" id="s">সেভ</button></div>`, (m) => {
      m.querySelector('#more').onclick = () => m.querySelector('#items').insertAdjacentHTML('beforeend', row());
      m.querySelector('#c').onclick = closeModal;
      m.querySelector('#s').onclick = async () => {
        const items = [...m.querySelectorAll('.irow')].map((r) => ({ product_id: +r.querySelector('.ip').value, qty: +r.querySelector('.iq').value, unit_cost_krw: +r.querySelector('.ic').value, batch_no: r.querySelector('.ib').value || null, expiry_date: r.querySelector('.ie').value || null })).filter((i) => i.qty && i.unit_cost_krw);
        if (!m.querySelector('#ref').value || !items.length) return toast('চালানের নাম আর অন্তত একটি পণ্য দিন');
        const { data: s, error } = await sb.from('import_shipments').insert({ reference: m.querySelector('#ref').value, shipped_on: m.querySelector('#sd').value, krw_to_bdt: +m.querySelector('#fx').value, shipping_cost_bdt: +m.querySelector('#sc').value, customs_cost_bdt: +m.querySelector('#cc').value, other_cost_bdt: +m.querySelector('#oc').value }).select('id').single();
        if (error) return toast(errMsg(error));
        const { error: e2 } = await sb.from('import_items').insert(items.map((i) => ({ ...i, shipment_id: s.id }))); if (e2) return toast(errMsg(e2));
        await sb.rpc('recalc_landed_cost', { p_shipment: s.id });
        closeModal(); toast('চালান সেভ হয়েছে'); accounts();
      };
    });
  };
}
