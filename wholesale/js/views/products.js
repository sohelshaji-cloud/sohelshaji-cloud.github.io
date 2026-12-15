import { sb, bn, num, money, esc, toast, errMsg, can, dt, modal, closeModal, SUPABASE_URL } from '../core.js';

const V = () => document.getElementById('view');
// a full link (e.g. photos kept with the app) is used as is; otherwise it is a file in Supabase storage
const media = (p) => !p ? '' : /^https?:\/\//.test(p) ? p : `${SUPABASE_URL}/storage/v1/object/public/product-media/${p}`;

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

export async function list() {
  const items = await catalog();
  const admin = can('super_admin'), stockRole = can('super_admin', 'manager', 'warehouse');
  V().innerHTML = `
  <div class="top"><h1>${can('warehouse') ? 'স্টক' : 'পণ্য ও স্টক'}</h1>
    ${stockRole ? '<button id="sin">স্টক যোগ / সমন্বয়</button>' : ''}${admin ? '<a class="btn p" href="#/products/new">+ নতুন পণ্য</a>' : ''}</div>
  <div class="filters"><input id="q" placeholder="পণ্যের নাম, ব্র্যান্ড বা SKU"></div>
  <div id="res" class="list"></div>`;
  const draw = (q = '') => {
    const f = items.filter((x) => !q || `${x.name} ${x.brand} ${x.sku}`.toLowerCase().includes(q.toLowerCase()));
    document.getElementById('res').innerHTML = f.length ? f.map((x) => {
      const low = x.min_stock > 0 && x.stock.available < x.min_stock;
      return `<${admin ? `a href="#/products/${x.id}"` : 'div'} class="item">
        ${x.image_path ? `<img loading="lazy" decoding="async" src="${esc(media(x.image_path))}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px">` : ''}
        <div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${esc(x.brand)} ${esc(x.size || '')} · ${esc(x.sku)}</div><div class="s">${tierText(x.tiers)}</div></div>
        <div style="text-align:right"><span class="chip ${x.stock.available <= 0 ? 'bad' : low ? 'warn' : 'ok'}">স্টক ${num(x.stock.available)}</span>
        ${stockRole && x.stock.reserved ? `<div class="s">রিজার্ভ ${num(x.stock.reserved)}</div>` : ''}${x.stock.nearest_expiry ? `<div class="s">মেয়াদ ${dt(x.stock.nearest_expiry)}</div>` : ''}${x.incoming ? `<div style="margin-top:4px"><span class="chip warn">আসছে ${num(x.incoming.qty)}</span></div>` : ''}</div>
      </${admin ? 'a' : 'div'}>`;
    }).join('') : `<div class="empty">${items.length ? 'কিছু পাওয়া যায়নি' : 'এখনো কোনো পণ্য যোগ হয়নি'}</div>`;
  };
  draw();
  document.getElementById('q').oninput = (e) => draw(e.target.value);
  if (stockRole) document.getElementById('sin').onclick = () => stockModal(items);
}

async function stockModal(items) {
  const { data: wh } = await sb.from('warehouses').select('*').eq('active', true);
  modal(`<h2>স্টক যোগ / সমন্বয়</h2>
    <div class="f"><label for="k">কাজ</label><select id="k"><option value="stock_in">নতুন মাল ঢুকল (Stock In)</option><option value="return_in">ফেরত মাল ঢুকল</option><option value="damage">নষ্ট মাল বাদ</option><option value="adjust">গণনা সমন্বয় (+/-)</option></select></div>
    <div class="f"><label for="p">পণ্য</label><select id="p">${items.map((x) => `<option value="${x.id}">${esc(x.name)} (${esc(x.sku)})</option>`).join('')}</select></div>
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
        closeModal(); toast('স্টক আপডেট হয়েছে'); list();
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
      <div class="f"><label for="rr">খুচরা রেফারেন্স দাম</label><input id="rr" type="number" value="${esc(p.retail_ref_price)}"></div>
      <div class="f"><label for="ms">সর্বনিম্ন স্টক (এর নিচে গেলে Alert)</label><input id="ms" type="number" value="${esc(p.min_stock)}"></div>
    </div>
    <div class="f"><label for="desc">বিবরণ</label><textarea id="desc">${esc(p.description)}</textarea></div>
    <div class="f"><label for="img">ছবি</label><input id="img" type="file" accept="image/*">${p.image_path ? `<img class="photo" src="${esc(media(p.image_path))}" alt="" style="margin-top:6px">` : ''}</div>
    <h3>পরিমাণ অনুযায়ী পাইকারি দাম</h3>
    <div id="tiers">${tiers.map((t, i) => `<div class="row" style="margin-bottom:6px"><input data-a="${i}" type="number" value="${t.min_qty}" style="max-width:90px" aria-label="থেকে"> – <input data-b="${i}" type="number" value="${t.max_qty ?? ''}" placeholder="বেশি" style="max-width:90px" aria-label="পর্যন্ত"> পিস: <input data-p="${i}" type="number" value="${t.price ?? ''}" placeholder="দাম ৳" style="max-width:130px" aria-label="দাম"></div>`).join('')}</div>
    <p class="hint">শেষ ঘরের "পর্যন্ত" খালি রাখলে মানে তার বেশি সব পরিমাণ। কর্মচারী দাম বদলাতে পারবে না, এই দামই নিজে থেকে বসবে।</p>
    <label class="row" style="margin:10px 0"><input type="checkbox" id="act" style="width:auto;min-height:0" ${p.active ? 'checked' : ''}> বিক্রির তালিকায় দেখাবে</label>
    <button class="p wide" id="sv">সেভ করুন</button><p id="e" class="err"></p>
  </form>`;
  const $ = (i) => document.getElementById(i);
  $('f').onsubmit = async (e) => {
    e.preventDefault(); $('sv').disabled = true; $('e').textContent = '';
    try {
      let brand_id = null; const bn0 = $('brand').value.trim();
      if (bn0) {
        brand_id = (br || []).find((b) => b.name === bn0)?.id;
        if (!brand_id) { const r = await sb.from('brands').insert({ name: bn0 }).select('id').single(); if (r.error) throw r.error; brand_id = r.data.id; }
      }
      const row = { name: $('name').value.trim(), sku: $('sku').value.trim(), barcode: $('bc').value.trim() || null, brand_id, size: $('size').value.trim() || null,
        dgda_reg_no: $('dgda').value.trim() || null, retail_ref_price: $('rr').value || null, min_stock: +$('ms').value || 0, description: $('desc').value.trim() || null, active: $('act').checked };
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
      toast('পণ্য সেভ হয়েছে'); location.hash = '#/products';
    } catch (x) { $('e').textContent = errMsg(x); $('sv').disabled = false; }
  };
}
