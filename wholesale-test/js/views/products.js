import { confirmBox, sb, bn, num, money, esc, toast, errMsg, can, dt, modal, closeModal, SUPABASE_URL } from '../core.js';

const V = () => document.getElementById('view');
// a full link (e.g. photos kept with the app) is used as is; otherwise it is a file in Supabase storage
const media = (p) => !p ? '' : /^https?:\/\//.test(p) ? p : `${SUPABASE_URL}/storage/v1/object/public/product-media/${p}`;

// after a new buying price: automatic prices (only when the owner turned them on in "দাম ঠিক করা")
async function autoMsg(pid, cost) {
  if (!can('super_admin') || !(+cost > 0)) return '';
  try {
    const { autoPrice } = await import('./pricing.js');
    const np = await autoPrice(pid, +cost);
    return np ? `। নতুন দাম বসেছে: পাইকারি ${money(np.tiers[0].price)}, খুচরা ${money(np.retail)}` : '';
  } catch (e) { return '। দাম বসানো যায়নি: ' + errMsg(e); }
}

async function catalog() {
  const [{ data: p, error }, { data: t }, { data: st }, { data: br }, { data: inc }] = await Promise.all([
    sb.from('products').select('*').eq('active', true).order('name'),
    sb.from('product_price_tiers').select('*').order('min_qty'),
    sb.rpc('product_stock'),
    sb.from('brands').select('*'),
    sb.rpc('incoming_stock')
  ]);
  const IN = Object.fromEntries((inc || []).map((x) => [x.product_id, x]));
  if (error) throw error;
  const S = Object.fromEntries((st || []).map((x) => [x.product_id, x]));
  const B = Object.fromEntries((br || []).map((x) => [x.id, x.name]));
  return p.map((x) => ({ ...x, brand: B[x.brand_id] || '', tiers: (t || []).filter((y) => y.product_id === x.id), stock: S[x.id] || { available: 0, on_hand: 0, reserved: 0 }, incoming: IN[x.id] || null }));
}
export { catalog };

const tierText = (tiers) => tiers.map((t) => `${bn(t.min_qty)}${t.max_qty ? '–' + bn(t.max_qty) : '+'} পিস: ${money(t.price)}`).join(' · ') || 'দাম ঠিক করা নেই';

// tab 'in' = products with stock in the warehouse; tab 'other' = everything else (incoming or not stocked yet)
export async function list(tab = 'in') {
  const items = await catalog();
  const admin = can('super_admin'), stockRole = can('super_admin', 'manager', 'warehouse');
  const inStock = items.filter((x) => x.stock.on_hand > 0), others = items.filter((x) => !(x.stock.on_hand > 0));
  const shown = tab === 'other' ? others : inStock;
  V().innerHTML = `
  <div class="top"><h1>${can('warehouse') ? 'স্টক' : 'পণ্য ও স্টক'}</h1>
    ${stockRole ? '<button id="sin">+ নতুন মাল / Batch</button>' : ''}${admin ? '<a class="btn" href="shop/" target="_blank" rel="noopener">দোকানের পাতা</a><a class="btn" href="#/pricing">দাম ঠিক করা</a><button id="selm">বাছাই করে মুছুন</button><a class="btn p" href="#/products/new">+ নতুন পণ্য</a>' : ''}</div>
  <div id="selbar" class="card row" style="display:none;justify-content:space-between;position:sticky;top:0;z-index:5"><span id="selc">০টি বাছাই করা</span><span class="row" style="gap:8px"><button id="selx">বাতিল</button><button class="p" id="seld" style="background:#c0392b;border-color:var(--bad)">মুছুন</button></span></div>
  <div class="seg" style="margin-bottom:10px">
    <a href="#/products" class="${tab !== 'other' ? 'on' : ''}">স্টকে আছে (${bn(inStock.length)})</a>
    <a href="#/products/other" class="${tab === 'other' ? 'on' : ''}">অন্যান্য পণ্য (${bn(others.length)})</a>
  </div>
  ${tab === 'other' ? (stockRole ? '<p class="hint">যেসব পণ্যের মাল এখন গুদামে নেই। পণ্যে চাপ দিলে "আসছে মাল" যোগ, বদল বা মুছতে পারবেন, আর মাল এলে "এসে গেছে" চাপলেই স্টকে উঠবে।</p>' : '<p class="hint">যেসব পণ্যের মাল এখন গুদামে নেই।</p>') : stockRole ? '<p class="hint">পণ্যে চাপ দিলে স্টক বাড়ানো-কমানো আর আসছে মাল দেখা যাবে।</p>' : ''}
  <div class="filters"><input id="q" placeholder="পণ্যের নাম, ব্র্যান্ড বা SKU"></div>
  <div id="res" class="list"></div>`;
  let selecting = false; const SEL = new Set();
  const draw = (q = '') => {
    const f = shown.filter((x) => !q || `${x.name} ${x.brand} ${x.sku}`.toLowerCase().includes(q.toLowerCase()));
    const tap = stockRole || admin;
    document.getElementById('res').innerHTML = f.length ? f.map((x) => {
      const low = x.min_stock > 0 && x.stock.available < x.min_stock;
      return `<${tap ? `button type="button" data-id="${x.id}"` : 'div'} class="item${SEL.has(x.id) ? ' sel' : ''}"${tap ? ' style="width:100%;text-align:left;font:inherit;color:inherit"' : ''}>
        ${selecting ? `<input type="checkbox" tabindex="-1" style="width:22px;min-height:22px;flex:none" ${SEL.has(x.id) ? 'checked' : ''} aria-label="বাছাই">` : ''}
        ${x.image_path ? `<img loading="lazy" decoding="async" src="${esc(media(x.image_path))}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px">` : ''}
        <div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${esc(x.brand)} ${esc(x.size || '')} · ${esc(x.sku)}</div><div class="s">${tierText(x.tiers)}</div></div>
        <div style="text-align:right"><span class="chip ${x.stock.available <= 0 ? 'bad' : low ? 'warn' : 'ok'}">স্টক ${num(x.stock.available)}</span>
        ${stockRole && x.stock.reserved ? `<div class="s">রিজার্ভ ${num(x.stock.reserved)}</div>` : ''}${x.stock.nearest_expiry ? `<div class="s">মেয়াদ ${dt(x.stock.nearest_expiry)}</div>` : ''}${x.incoming ? `<div style="margin-top:4px"><span class="chip warn">আসছে ${num(x.incoming.qty)}</span></div>` : ''}</div>
      </${tap ? 'button' : 'div'}>`;
    }).join('') : `<div class="empty">${shown.length ? 'কিছু পাওয়া যায়নি' : tab === 'other' ? 'সব পণ্যই স্টকে আছে' : 'এখন কোনো পণ্যের স্টক নেই'}</div>`;
    document.querySelectorAll('#res [data-id]').forEach((el) => {
      el.onclick = () => {
        if (selecting) { const id = +el.dataset.id; SEL.has(id) ? SEL.delete(id) : SEL.add(id); el.classList.toggle('sel', SEL.has(id)); el.querySelector('input').checked = SEL.has(id); document.getElementById('selc').textContent = `${bn(SEL.size)}টি বাছাই করা`; return; }
        const x = items.find((i) => i.id === +el.dataset.id); stockRole ? productSheet(x, items, tab) : (location.hash = `#/products/${x.id}`); };
    });
  };
  draw();
  document.getElementById('q').oninput = (e) => draw(e.target.value);
  if (admin) {
    const $ = (i) => document.getElementById(i), bar = $('selbar');
    $('selm').onclick = () => { selecting = true; SEL.clear(); $('selc').textContent = '০টি বাছাই করা'; bar.style.display = 'flex'; draw($('q').value); };
    $('selx').onclick = () => { selecting = false; SEL.clear(); bar.style.display = 'none'; draw($('q').value); };
    $('seld').onclick = async () => { if (!SEL.size) return toast('আগে পণ্য বাছাই করুন'); if (await removeProducts(items.filter((x) => SEL.has(x.id)))) list(tab); };
  }
  if (stockRole) document.getElementById('sin').onclick = () => stockModal(items, null, tab);
}

// owner only: a product never stocked or ordered is removed; otherwise it is taken off the list and history is kept
async function removeProducts(ps) {
  const stocked = ps.filter((x) => x.stock.on_hand > 0);
  const msg = (ps.length === 1 ? `"${ps[0].name}" পণ্যটি মুছবেন?` : `বাছাই করা ${bn(ps.length)}টি পণ্য মুছবেন?`) +
    (stocked.length ? ` সাবধান: ${stocked.map((x) => `${x.name} (${bn(x.stock.on_hand)} পিস)`).join(', ')} এখনো গুদামে আছে, মুছলে আর বিক্রির তালিকায় দেখাবে না।` : '') +
    ' যে পণ্যের কোনো অর্ডার বা স্টকের হিসাব নেই সেটি পুরো মুছে যাবে, বাকিগুলো তালিকা থেকে সরানো হবে কিন্তু পুরোনো হিসাব থাকবে।';
  if (!(await confirmBox(msg, 'মুছুন'))) return false;
  let del = 0, hid = 0;
  for (const x of ps) {
    const { data, error } = await sb.rpc('delete_product', { p_id: x.id });
    if (error) { toast(errMsg(error)); break; }
    data === 'deleted' ? del++ : hid++;
  }
  toast([del ? `${bn(del)}টি মুছে গেছে` : '', hid ? `${bn(hid)}টি তালিকা থেকে সরানো হয়েছে` : ''].filter(Boolean).join(', '));
  return del + hid > 0;
}

// quick stock change for one product: every batch gets − / + and an exact count box
async function productSheet(x, items, tab) {
  const admin = can('super_admin');
  const [{ data: bs, error }, { data: inc }] = await Promise.all([
    sb.from('batch_stock').select('*').eq('product_id', x.id).order('expiry_date', { ascending: true, nullsFirst: false }),
    sb.rpc('incoming_items', { p_product: x.id })]);
  if (error) return toast(errMsg(error));
  const editInc = can('super_admin', 'manager');
  const batches = (bs || []).filter((b) => b.on_hand !== 0 || b.reserved !== 0);
  const all = bs || [];
  const rows = (batches.length ? batches : all.slice(-1));
  modal(`<div class="row" style="gap:12px;align-items:center">
      ${x.image_path ? `<img src="${esc(media(x.image_path))}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:12px">` : ''}
      <div class="grow"><h2 style="margin:0">${esc(x.name)}</h2><div class="s">${esc(x.sku)} · হাতে ${num(x.stock.on_hand)} · বিক্রিযোগ্য ${num(x.stock.available)}${x.stock.reserved ? ` · রিজার্ভ ${num(x.stock.reserved)}` : ''}</div></div>
    </div>
    ${rows.length ? rows.map((b) => `<div class="card" style="margin:10px 0;padding:10px" data-b="${b.batch_id}">
      <div class="s">Batch <b>${esc(b.batch_no)}</b>${b.expiry_date ? ` · মেয়াদ ${dt(b.expiry_date)}` : ''}${b.reserved ? ` · অর্ডারে আটকানো ${num(b.reserved)}` : ''}</div>
      <div class="row" style="gap:8px;margin-top:8px;align-items:center">
        <button type="button" class="step" data-d="-1" aria-label="কমান" style="min-width:48px;font-size:22px">−</button>
        <input type="number" inputmode="numeric" class="cnt" value="${b.on_hand}" data-old="${b.on_hand}" data-min="${b.reserved}" aria-label="হাতে মোট পিস" style="max-width:110px;text-align:center;font-size:18px">
        <button type="button" class="step" data-d="1" aria-label="বাড়ান" style="min-width:48px;font-size:22px">+</button>
        <span class="chg s"></span>
      </div></div>`).join('') : '<p class="hint">এই পণ্যের মাল এখনো গুদামে নেই।</p>'}
    ${rows.length ? `<div class="f"><label for="why">কারণ</label><select id="why">
      <option value="auto">নিজে থেকে (বাড়লে নতুন মাল, কমলে গণনা সমন্বয়)</option>
      <option value="stock_in">নতুন মাল ঢুকল</option><option value="return_in">ফেরত মাল ঢুকল</option>
      <option value="damage">নষ্ট / হারানো মাল বাদ</option><option value="adjust">গণনা সমন্বয়</option></select></div>
    <div class="f"><label for="nt">নোট (ইচ্ছা হলে)</label><input id="nt"></div>` : ''}
    <div class="card" style="margin:12px 0;padding:10px;border-style:dashed">
      <div class="row" style="justify-content:space-between"><b>আসছে মাল</b>${editInc ? '<button type="button" id="ia">+ আসছে যোগ করুন</button>' : ''}</div>
      ${(inc || []).length ? inc.map((r) => `<div class="row" style="justify-content:space-between;gap:6px;margin-top:8px;flex-wrap:wrap" data-i="${r.item_id}" data-q="${r.qty}" data-c="${r.cost_bdt ?? ''}" data-r="${esc(r.reference)}">
        <span>${bn(r.qty)} পিস · ${esc(r.reference)}${r.cost_bdt ? ` · ক্রয় ৳${bn(r.cost_bdt)}/পিস` : ''}</span>
        <span class="row" style="gap:6px"><button type="button" class="p" data-act="rcv">এসে গেছে</button>${editInc ? '<button type="button" data-act="ed">বদলান</button><button type="button" data-act="del" style="color:var(--bad)">মুছুন</button>' : ''}</span></div>`).join('') : '<p class="hint" style="margin:6px 0 0">এই পণ্যের কোনো মাল আসার পথে নেই।</p>'}
      <div id="incf"></div>
    </div>
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
      <div class="row" style="gap:8px"><button id="nb" type="button">+ নতুন মাল / Batch</button>${admin ? `<a class="btn" href="#/products/${x.id}">এডিট / দাম</a><button id="dp" type="button" style="color:var(--bad)">মুছুন</button>` : ''}</div>
      <div class="row" style="gap:8px"><button id="c" type="button">বন্ধ</button>${rows.length ? '<button class="p" id="s" type="button">সেভ</button>' : ''}</div>
    </div>`, (m) => {
    const upd = (card) => {
      const i = card.querySelector('.cnt'), d = (parseInt(i.value, 10) || 0) - +i.dataset.old;
      card.querySelector('.chg').textContent = d ? (d > 0 ? `+${bn(d)}` : `−${bn(-d)}`) : '';
      card.querySelector('.chg').style.color = d > 0 ? 'var(--ok, #1a7f37)' : 'var(--bad, #c0392b)';
    };
    m.querySelectorAll('[data-b]').forEach((card) => {
      card.querySelectorAll('.step').forEach((btn) => btn.onclick = () => {
        const i = card.querySelector('.cnt'); i.value = Math.max(0, (parseInt(i.value, 10) || 0) + +btn.dataset.d); upd(card);
      });
      card.querySelector('.cnt').oninput = () => upd(card);
    });
    m.querySelector('#c').onclick = closeModal;
    m.querySelector('#nb').onclick = () => { closeModal(); stockModal(items, x.id, tab); };
    m.querySelector('a.btn')?.addEventListener('click', closeModal);
    const dp = m.querySelector('#dp'); if (dp) dp.onclick = async () => { closeModal(); if (await removeProducts([x])) list(tab); };
    // incoming goods: add / change / delete / arrived
    const F = m.querySelector('#incf');
    const done = (msg) => { closeModal(); toast(msg); list(tab); };
    const form = (title, fields, onOk) => {
      F.innerHTML = `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line,#ddd)"><b>${title}</b>${fields}
        <div class="row" style="gap:8px;justify-content:flex-end;margin-top:8px"><button type="button" id="ix">বাতিল</button><button type="button" class="p" id="ik">ঠিক আছে</button></div></div>`;
      F.querySelector('#ix').onclick = () => { F.innerHTML = ''; };
      F.querySelector('#ik').onclick = async () => { const b = F.querySelector('#ik'); b.disabled = true; const e = await onOk(); if (e) { b.disabled = false; toast(errMsg(e)); } };
      F.querySelector('input')?.focus();
    };
    const fld = (id, label, val = '', type = 'number', extra = '') => `<div class="f" style="margin:8px 0 0"><label for="${id}">${label}</label><input id="${id}" type="${type}" ${type === 'number' ? 'inputmode="numeric"' : ''} value="${esc(String(val))}" ${extra}></div>`;
    const v = (id) => F.querySelector('#' + id).value.trim();
    const ia = m.querySelector('#ia');
    if (ia) ia.onclick = () => form('নতুন আসছে মাল', fld('iq', 'কত পিস আসছে') + fld('ic', 'ক্রয়মূল্য প্রতি পিস ৳ (জানা থাকলে)') + fld('ir', 'অর্ডারের নাম (যেমন ORD-03)', '', 'text'), async () => {
      if (!(+v('iq') > 0)) return { message: 'কত পিস আসছে লিখুন' };
      const { error: e } = await sb.rpc('save_incoming', { p_item: null, p_product: x.id, p_qty: +v('iq'), p_cost_bdt: v('ic') ? +v('ic') : null, p_ref: v('ir') || null });
      if (!e) done('আসছে মাল যোগ হয়েছে' + await autoMsg(x.id, v('ic'))); return e;
    });
    m.querySelectorAll('[data-i] [data-act]').forEach((b) => b.onclick = async () => {
      const row = b.closest('[data-i]'), id = +row.dataset.i, q = +row.dataset.q;
      if (b.dataset.act === 'ed') form('আসছে মাল বদলান', fld('iq', 'কত পিস আসছে', q) + fld('ic', 'ক্রয়মূল্য প্রতি পিস ৳', row.dataset.c), async () => {
        if (!(+v('iq') > 0)) return { message: 'পরিমাণ লিখুন' };
        const { error: e } = await sb.rpc('save_incoming', { p_item: id, p_product: x.id, p_qty: +v('iq'), p_cost_bdt: v('ic') ? +v('ic') : null, p_ref: null });
        if (!e) done('বদলানো হয়েছে' + (+v('ic') !== +row.dataset.c ? await autoMsg(x.id, v('ic')) : '')); return e;
      });
      if (b.dataset.act === 'rcv') form('মাল এসে গেছে, স্টকে তুলুন', fld('iq', 'আসলে কত পিস পেয়েছেন', q) + fld('ie', 'মেয়াদ শেষের তারিখ (জানা থাকলে)', '', 'date'), async () => {
        if (v('iq') === '' || +v('iq') < 0) return { message: 'কত পিস পেয়েছেন লিখুন' };
        const { error: e } = await sb.rpc('receive_incoming', { p_item: id, p_qty: +v('iq'), p_expiry: v('ie') || null });
        if (!e) done(`${bn(+v('iq'))} পিস স্টকে উঠেছে`); return e;
      });
      if (b.dataset.act === 'del') form(`${bn(q)} পিস আসছে মাল মুছবেন? (অর্ডার বাতিল হলে)`, '', async () => {
        const { error: e } = await sb.rpc('delete_incoming', { p_item: id });
        if (!e) done('আসছে মাল মুছে ফেলা হয়েছে'); return e;
      });
    });
    const sv = m.querySelector('#s');
    if (sv) sv.onclick = async () => {
      const why = m.querySelector('#why').value, note = m.querySelector('#nt').value.trim() || null, ins = [];
      for (const card of m.querySelectorAll('[data-b]')) {
        const i = card.querySelector('.cnt'), nv = parseInt(i.value, 10);
        if (!Number.isFinite(nv) || nv < 0) return toast('পরিমাণ ০ বা তার বেশি দিন');
        const d = nv - +i.dataset.old; if (!d) continue;
        if (nv < +i.dataset.min) return toast(`এই Batch-এর ${bn(+i.dataset.min)} পিস অর্ডারে আটকানো, এর নিচে নামানো যাবে না`);
        let kind = why === 'auto' ? (d > 0 ? 'stock_in' : 'adjust') : why;
        if ((kind === 'stock_in' || kind === 'return_in') && d < 0) return toast('"নতুন মাল" বা "ফেরত" বাছলে শুধু বাড়ানো যায়');
        if (kind === 'damage' && d > 0) return toast('"নষ্ট মাল" বাছলে শুধু কমানো যায়');
        ins.push({ batch_id: +card.dataset.b, kind, on_hand_delta: d, note });
      }
      if (!ins.length) return toast('কিছু বদলানো হয়নি');
      sv.disabled = true;
      const { error: e } = await sb.from('stock_movements').insert(ins);
      if (e) { sv.disabled = false; return toast(errMsg(e)); }
      closeModal(); toast('স্টক আপডেট হয়েছে'); list(tab);
    };
  });
}

async function stockModal(items, pid = null, tab = 'in') {
  const { data: wh } = await sb.from('warehouses').select('*').eq('active', true);
  modal(`<h2>নতুন মাল / Batch যোগ</h2>
    <div class="f"><label for="k">কাজ</label><select id="k"><option value="stock_in">নতুন মাল ঢুকল (Stock In)</option><option value="return_in">ফেরত মাল ঢুকল</option><option value="damage">নষ্ট মাল বাদ</option><option value="adjust">গণনা সমন্বয় (+/-)</option></select></div>
    <div class="f"><label for="p">পণ্য</label><select id="p">${items.map((x) => `<option value="${x.id}"${x.id === pid ? ' selected' : ''}>${esc(x.name)} (${esc(x.sku)})</option>`).join('')}</select></div>
    <div class="fgrid">
      <div class="f"><label for="w">গুদাম</label><select id="w">${(wh || []).map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></div>
      <div class="f"><label for="b">Batch নম্বর</label><input id="b" list="bl" placeholder="যেমন B2027-01"><datalist id="bl"></datalist></div>
      <div class="f"><label for="x">মেয়াদ শেষের তারিখ</label><input id="x" type="date"></div>
      <div class="f"><label for="q">পরিমাণ (পিস)</label><input id="q" type="number" inputmode="numeric"></div>
    </div>
    <div class="f"><label for="n">নোট</label><input id="n"></div>
    <div class="row" style="justify-content:flex-end"><button id="c">বাতিল</button><button class="p" id="s">সেভ</button></div>`, (m) => {
    const $ = (i) => m.querySelector('#' + i);
    const loadBatches = async () => {
      const { data } = await sb.from('stock_batches').select('batch_no,expiry_date').eq('product_id', $('p').value);
      $('bl').innerHTML = (data || []).map((b) => `<option value="${esc(b.batch_no)}">`).join('');
      m._b = data || [];
    };
    loadBatches(); $('p').onchange = loadBatches;
    $('b').onchange = () => { const b = (m._b || []).find((x) => x.batch_no === $('b').value); if (b?.expiry_date) $('x').value = b.expiry_date; };
    $('c').onclick = closeModal;
    $('s').onclick = async () => {
      const kind = $('k').value, q = parseInt($('q').value, 10), batch = $('b').value.trim();
      if (!batch || !q) return toast('Batch আর পরিমাণ দিন');
      try {
        let { data: b } = await sb.from('stock_batches').select('id').eq('product_id', $('p').value).eq('warehouse_id', $('w').value).eq('batch_no', batch).maybeSingle();
        if (!b) {
          if (kind !== 'stock_in') return toast('এই Batch গুদামে নেই');
          const r = await sb.from('stock_batches').insert({ product_id: +$('p').value, warehouse_id: +$('w').value, batch_no: batch, expiry_date: $('x').value || null }).select('id').single();
          if (r.error) throw r.error; b = r.data;
        }
        const delta = kind === 'damage' ? -Math.abs(q) : kind === 'adjust' ? q : Math.abs(q);
        const { error } = await sb.from('stock_movements').insert({ batch_id: b.id, kind, on_hand_delta: delta, note: $('n').value || null });
        if (error) throw error;
        closeModal(); toast('স্টক আপডেট হয়েছে'); list(tab);
      } catch (x) { toast(errMsg(x)); }
    };
  });
}

export async function form(id) {
  if (!can('super_admin')) return '<div class="card">শুধু Super Admin পণ্য বদলাতে পারবেন</div>';
  let p = { country_of_origin: 'South Korea', min_stock: 0, active: true }, tiers = [{ min_qty: 1, max_qty: 5 }, { min_qty: 6, max_qty: 20 }, { min_qty: 21, max_qty: 50 }, { min_qty: 51, max_qty: null }];
  if (id) {
    const r = await sb.from('products').select('*').eq('id', id).single(); if (r.error) throw r.error; p = r.data;
    const t = (await sb.from('product_price_tiers').select('*').eq('product_id', id).order('min_qty')).data;
    if (t?.length) tiers = t;
  }
  const { data: br } = await sb.from('brands').select('*').order('name');
  const PR = await import('./pricing.js');
  const rule = await PR.loadRule();
  let cost0 = id ? rule.costs[id] : null;
  if (id && cost0 == null) cost0 = (await sb.from('import_items').select('landed_unit_cost_bdt').eq('product_id', id).not('landed_unit_cost_bdt', 'is', null).order('id', { ascending: false }).limit(1)).data?.[0]?.landed_unit_cost_bdt ?? null;
  const tierRow = (t, i) => `<div class="row" style="margin-bottom:6px"><input data-a="${i}" type="number" value="${t.min_qty}" style="max-width:90px" aria-label="থেকে"> – <input data-b="${i}" type="number" value="${t.max_qty ?? ''}" placeholder="বেশি" style="max-width:90px" aria-label="পর্যন্ত"> পিস: <input data-p="${i}" type="number" value="${t.price ?? ''}" placeholder="দাম ৳" style="max-width:130px" aria-label="দাম"></div>`;
  V().innerHTML = `
  <div class="top"><h1>${id ? 'পণ্য এডিট' : 'নতুন পণ্য'}</h1></div>
  <form id="f" class="card">
    <div class="fgrid">
      <div class="f"><label for="name">পণ্যের নাম *</label><input id="name" required value="${esc(p.name)}"></div>
      <div class="f"><label for="brand">ব্র্যান্ড</label><input id="brand" list="brl" value="${esc((br || []).find((b) => b.id === p.brand_id)?.name || '')}"><datalist id="brl">${(br || []).map((b) => `<option value="${esc(b.name)}">`).join('')}</datalist></div>
      <div class="f"><label for="sku">SKU *</label><input id="sku" required value="${esc(p.sku)}"></div>
      <div class="f"><label for="bc">Barcode</label><input id="bc" value="${esc(p.barcode)}"></div>
      <div class="f"><label for="size">সাইজ</label><input id="size" placeholder="150ml" value="${esc(p.size)}"></div>
      <div class="f"><label for="dgda">DGDA রেজিস্ট্রেশন নম্বর</label><input id="dgda" value="${esc(p.dgda_reg_no)}"></div>
      <div class="f"><label for="rr">খুচরা দাম (দোকানের পাতায় এই দাম)</label><input id="rr" type="number" value="${esc(p.retail_ref_price)}"></div>
      <div class="f"><label for="mrp">গায়ের দাম / MRP (থাকলে)</label><input id="mrp" type="number" value="${esc(p.mrp ?? '')}"><p class="hint">খুচরা দামের চেয়ে বেশি হলে দোকানের পাতায় কাটা দাম আর "% ছাড়" দেখাবে।</p></div>
      <div class="f"><label for="ms">সর্বনিম্ন স্টক (এর নিচে গেলে Alert)</label><input id="ms" type="number" value="${esc(p.min_stock)}"></div>
    </div>
    <div class="f"><label for="desc">বিবরণ</label><textarea id="desc">${esc(p.description)}</textarea></div>
    <div class="f"><label for="img">ছবি</label><input id="img" type="file" accept="image/*">${p.image_path ? `<img class="photo" src="${esc(media(p.image_path))}" alt="" style="margin-top:6px">` : ''}</div>
    <h3>পরিমাণ অনুযায়ী পাইকারি দাম</h3>
    <div class="f"><label for="cost" class="big">কেনা দাম প্রতি পিস ৳</label><input id="cost" type="number" inputmode="decimal" value="${esc(cost0 ?? '')}" placeholder="লিখলে নিচের দাম নিজে বসবে" style="max-width:200px">
      <p class="hint" id="ruleTxt">পাইকারি ${bn(rule.w_pct)}%, খুচরা ${bn(rule.r_pct)}% লাভ ধরে দাম বসে। % বদলাতে <a href="#/pricing">দাম ঠিক করা</a> পাতায় যান। নিচের দাম হাতে বদলানোও যায়।</p></div>
    <div id="tiers">${tiers.map(tierRow).join('')}</div>
    <p class="hint">শেষ ঘরের "পর্যন্ত" খালি রাখলে মানে তার বেশি সব পরিমাণ। টিম সদস্যরা দাম বদলাতে পারবে না, এই দামই নিজে থেকে বসবে।</p>
    <label class="row" style="margin:10px 0"><input type="checkbox" id="act" style="width:auto;min-height:0" ${p.active ? 'checked' : ''}> বিক্রির তালিকায় দেখাবে</label>
    <button class="p wide" id="sv">সেভ করুন</button><p id="e" class="err"></p>
    ${id ? '<button type="button" class="wide" id="dl" style="margin-top:8px;color:var(--bad)">এই পণ্য মুছুন</button>' : ''}
  </form>`;
  const $ = (i) => document.getElementById(i);
  $('cost').oninput = () => {
    const c = +$('cost').value; if (!(c > 0)) return;
    const np = PR.priceFor(c, rule);
    $('tiers').innerHTML = np.tiers.map(tierRow).join('');
    $('rr').value = np.retail;
  };
  if ($('dl')) $('dl').onclick = async () => {
    const it = (await catalog()).find((x) => x.id === id) || { id, name: p.name, stock: { on_hand: 0 } };
    if (await removeProducts([it])) location.hash = '#/products';
  };
  $('f').onsubmit = async (e) => {
    e.preventDefault(); $('sv').disabled = true; $('e').textContent = '';
    try {
      let brand_id = null; const bn0 = $('brand').value.trim();
      if (bn0) {
        brand_id = (br || []).find((b) => b.name === bn0)?.id;
        if (!brand_id) { const r = await sb.from('brands').insert({ name: bn0 }).select('id').single(); if (r.error) throw r.error; brand_id = r.data.id; }
      }
      const row = { name: $('name').value.trim(), sku: $('sku').value.trim(), barcode: $('bc').value.trim() || null, brand_id, size: $('size').value.trim() || null,
        dgda_reg_no: $('dgda').value.trim() || null, retail_ref_price: $('rr').value || null, mrp: +$('mrp').value > 0 ? +$('mrp').value : null, min_stock: +$('ms').value || 0, description: $('desc').value.trim() || null, active: $('act').checked };
      const f = $('img').files[0];
      if (f) {
        const path = `p/${Date.now()}-${f.name.replace(/[^\w.]/g, '')}`;
        const up = await sb.storage.from('product-media').upload(path, f, { contentType: f.type }); if (up.error) throw up.error;
        row.image_path = path;
      }
      let pid = id;
      if (id) { const { error } = await sb.from('products').update(row).eq('id', id); if (error) throw error; }
      else { const r = await sb.from('products').insert(row).select('id').single(); if (r.error) throw r.error; pid = r.data.id; }
      const T = [...$('tiers').children].map((_, i) => ({ product_id: pid, min_qty: +$('tiers').querySelector(`[data-a="${i}"]`).value, max_qty: $('tiers').querySelector(`[data-b="${i}"]`).value ? +$('tiers').querySelector(`[data-b="${i}"]`).value : null, price: $('tiers').querySelector(`[data-p="${i}"]`).value })).filter((t) => t.min_qty && t.price !== '');
      await sb.from('product_price_tiers').delete().eq('product_id', pid);
      if (T.length) { const { error } = await sb.from('product_price_tiers').insert(T); if (error) throw error; }
      const c = +$('cost').value;
      if (c > 0 && String(c) !== String(+cost0 || '')) { try { await PR.rememberCost(pid, c); } catch (x2) { console.warn(x2); } }
      toast('পণ্য সেভ হয়েছে'); location.hash = '#/products';
    } catch (x) { $('e').textContent = errMsg(x); $('sv').disabled = false; }
  };
}
