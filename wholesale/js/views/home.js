import { sb, state, bn, money, num, esc, can, dt, orderChip, showPhone } from '../core.js';

const V = () => document.getElementById('view');
const LOTUS = '<svg class="lotus" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M32 8l3 6 6-4-2 7H25l-2-7 6 4z" fill="currentColor" stroke="none"/><path d="M32 22c4 5 4 12 0 17-4-5-4-12 0-17z"/><path d="M18 27c6 1 11 5 13 11-6 0-11-4-13-11zM46 27c-6 1-11 5-13 11 6 0 11-4 13-11z"/><path d="M10 42c7 7 14 10 22 10s15-3 22-10c-3 9-11 14-22 14S13 51 10 42z"/></svg>';
const brandHead = (sub) => `<div class="home-brand">${LOTUS}<div class="grow"><h1>লাবণ্য</h1><div class="sub">Labonno Wholesale</div><span class="who">${sub}</span></div><span class="gold-pill">♛ পাইকারি</span></div>`;

export async function home() {
  if (can('super_admin', 'manager', 'accountant')) return admin();
  if (can('marketing')) return employee();
  if (can('warehouse')) return warehouse();
  return '<div class="card">স্বাগতম</div>';
}

function bars(rows, key = 'c') {
  const max = Math.max(1, ...rows.map((r) => Number(r[key])));
  return `<div class="bars">${rows.map((r) => `<div class="row"><span>${esc(r.name)}</span><div class="bar"><i style="width:${(Number(r[key]) / max) * 100}%"></i></div><em>${num(r[key])}</em></div>`).join('')}</div>`;
}

async function admin() {
  const [{ data: s, error }, { data: notes }, { count: webNew }] = await Promise.all([
    sb.rpc('dashboard_stats'),
    sb.from('notifications').select('*').is('read_at', null).order('created_at', { ascending: false }).limit(6),
    can('super_admin', 'manager') ? sb.from('web_orders').select('id', { count: 'exact', head: true }).eq('status', 'new') : Promise.resolve({ count: 0 })
  ]);
  if (error) throw error;
  const max = Math.max(1, ...s.sales_14d.map((d) => Number(d.amount)));
  const hello = state.profile.full_name ? `${esc(state.profile.full_name)}, ` : '';
  V().innerHTML = `
  ${brandHead(`${hello}আজ ${dt(new Date())}`)}
  <div class="hero-gold"><span class="tag">কোরিয়ান কসমেটিকস</span><h2>কসমেটিকস পাইকারি<br><em>দোকানের স্টক</em></h2><p>যাচাইকৃত দোকানে অর্ডার ও মেসেজ পাঠান এক জায়গা থেকে</p><a class="btn p" href="#/products">পণ্য দেখুন ›</a><div class="hero-imgs"><img src="img/products/TFS-RICE-CLN-100.jpg" alt=""><img src="img/products/ARENCIA-VITC-30.jpg" alt=""><img src="img/products/ANUA-NIA-TXA-10.jpg" alt=""></div></div>
  <div class="sec-head"><h3>ক্যাটাগরি</h3><a href="#/products">সব দেখুন ›</a></div>
  <div class="cat-row">
    <a class="cat" href="#/products"><img src="img/products/TFS-RICE-CRM-50.jpg" alt="">স্কিনকেয়ার</a>
    <a class="cat" href="#/products"><img src="img/products/COSRX-SAL-CLN-50.jpg" alt="">ক্লিনজার</a>
    <a class="cat" href="#/products"><img src="img/products/ARENCIA-VITC-30.jpg" alt="">সিরাম</a>
    <a class="cat" href="#/shops"><span class="cic">⌂</span>দোকান</a>
    <a class="cat" href="#/orders"><span class="cic">▦</span>অর্ডার</a>
    <a class="cat" href="#/send"><span class="cic">✆</span>মেসেজ</a>
  </div>
  ${can('super_admin', 'manager') ? `
  ${webNew ? `<a class="card webnew" href="#/web-orders"><span><b>🛒 দোকানের পাতা থেকে নতুন অর্ডার: ${num(webNew)}টি</b><br><small class="muted">ফোন করে নিশ্চিত করুন</small></span><span>›</span></a>` : ''}
  <a class="hero-wa" href="#/send"><span class="hero-ic">✆</span><span class="grow"><b>WhatsApp-এ মেসেজ পাঠান</b><small>জেলা / থানা / দোকান বেছে, তৈরি মেসেজে এক চাপে পাঠান</small></span><span class="hero-go">›</span></a>
  ${(notes?.length || s.low_stock || s.pending) ? `<div class="notice-board"><h3>📢 নোটিশ বোর্ড</h3>
    ${s.pending ? `<a href="#/orders">অপেক্ষমাণ অর্ডার: ${num(s.pending)}টি</a>` : ''}
    ${s.low_stock ? `<a href="#/products">কম স্টকের পণ্য: ${num(s.low_stock)}টি</a>` : ''}
    ${(notes||[]).map((n) => `<div class="notice-line"><span class="grow"><b>${esc(n.title)}</b>${n.body ? ` · ${esc(n.body)}` : ''}</span><button data-n="${n.id}" class="small">দেখেছি</button></div>`).join('')}
  </div>` : ''}
  <div class="quick4">
    <a href="#/shops/new"><b>+</b>নতুন দোকান</a>
    <a href="#/orders/new"><b>🛍</b>নতুন অর্ডার</a>
    <a href="#/products"><b>▦</b>স্টক</a>
    <a href="#/accounts"><b>৳</b>হিসাব</a>
  </div>` : ''}
  <div class="kpis k4">
    <div class="kpi hot"><span>মোট দোকান</span><b>${num(s.shops_total)}</b></div>
    <div class="kpi"><span>বেশি আগ্রহী দোকান</span><b>${num(s.shops_high_interest)}</b></div>
    <div class="kpi"><span>অপেক্ষমাণ অর্ডার</span><b>${num(s.pending)}</b></div>
    <div class="kpi"><span>আজকের অর্ডার</span><b>${num(s.orders_today)}</b></div>
  </div>
  <details class="more-stats"><summary>আরও হিসাব দেখুন</summary><div class="kpis" style="margin-top:10px">
    <div class="kpi"><span>আজকের বিক্রি</span><b>${money(s.sales_today)}</b></div>
    <div class="kpi"><span>আজ নতুন দোকান</span><b>${num(s.shops_today)}</b></div>
    <div class="kpi"><span>WhatsApp নম্বর আছে</span><b>${num(s.wa_contacts)}</b></div>
    <div class="kpi"><span>বেশি আগ্রহী দোকান</span><b>${num(s.shops_high_interest)}</b></div>
    <div class="kpi"><span>পথে আছে</span><b>${num(s.shipped)}</b></div>
    <div class="kpi"><span>পৌঁছেছে</span><b>${num(s.delivered)}</b></div>
    <div class="kpi"><span>ফেরত</span><b>${num(s.returned)}</b></div>
    <div class="kpi"><span>মোট বিক্রি (পৌঁছেছে)</span><b>${money(s.sales_total)}</b></div>
    <div class="kpi"><span>মোট স্টক (পিস)</span><b>${num(s.stock_units)}</b></div>
    <div class="kpi"><span>কম স্টকের পণ্য</span><b style="color:${s.low_stock ? 'var(--bad)' : 'inherit'}">${num(s.low_stock)}</b></div>
    <div class="kpi"><span>মার্কেটিং টিম</span><b>${num(s.employees)}</b></div>
  </div></details>
  <div class="grid g2" style="margin-top:12px">
    <div class="card"><h3>গত ১৪ দিনের বিক্রি</h3>
      <div class="spark">${s.sales_14d.map((d) => `<div title="${esc(d.day)}: ${money(d.amount)}" style="height:${(Number(d.amount) / max) * 100}%"></div>`).join('')}</div>
      <div class="spark-x"><span>${dt(s.sales_14d[0]?.day)}</span><span>আজ</span></div></div>
    <div class="card"><h3>বিভাগ অনুযায়ী দোকান</h3>${bars(s.by_division)}</div>
    <div class="card"><h3>সবচেয়ে বেশি দোকানের ১০ জেলা</h3>${s.by_district.length ? bars(s.by_district) : '<p class="muted">এখনো কোনো দোকান যোগ হয়নি</p>'}</div>
    <div class="card"><h3>টিমের কাজের হিসাব</h3>
      ${s.employee_perf.length ? `<div class="scroll"><table class="stack"><thead><tr><th>নাম</th><th>দোকান</th><th>আজ</th><th>অর্ডার</th><th>বিক্রি</th></tr></thead><tbody>
      ${s.employee_perf.map((e) => `<tr><td>${esc(e.name)}</td><td>${num(e.shops)}</td><td>${num(e.shops_today)}</td><td>${num(e.orders)}</td><td>${money(e.sales)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">টিমে এখনো কেউ নেই। "টিম" পাতা থেকে যোগ করুন।</p>'}</div>
    <div class="card"><h3>WhatsApp প্রচার</h3><div id="wac"><p class="muted">লোড হচ্ছে…</p></div><a href="#/whatsapp">সব প্রচার</a></div>
  </div>`;
  campaignsCard();
  V().querySelectorAll('[data-n]').forEach((b) => b.onclick = async () => {
    await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', b.dataset.n); b.closest('.notice-line')?.remove();
  });
}

async function employee() {
  const [{ data: d, error }, { data: fu }] = await Promise.all([
    sb.rpc('my_day'),
    sb.from('shops').select('id,name,owner_name,whatsapp,follow_up_date,interest_level').lte('follow_up_date', new Date().toISOString().slice(0, 10)).order('follow_up_date').limit(20)
  ]);
  if (error) throw error;
  const t = d.target || {};
  V().innerHTML = `
  ${brandHead(esc(state.profile.full_name))}<div class="top"><h1>আজকের কাজ</h1></div>
  <div class="kpis">
    <div class="kpi hot"><span>আজ নতুন দোকান${t.daily_new_shops ? ` (টার্গেট ${bn(t.daily_new_shops)})` : ''}</span><b>${num(d.shops_today)}</b></div>
    <div class="kpi"><span>আজ ভিজিট${t.daily_visits ? ` (টার্গেট ${bn(t.daily_visits)})` : ''}</span><b>${num(d.visits_today)}</b></div>
    <div class="kpi"><span>আমার মোট দোকান</span><b>${num(d.shops_total)}</b></div>
    <div class="kpi"><span>Follow-up বাকি</span><b>${num(d.followups_due)}</b></div>
    <div class="kpi"><span>এ মাসের অর্ডার</span><b>${num(d.orders_month)}</b></div>
    <div class="kpi"><span>এ মাসের বিক্রি</span><b>${money(d.sales_month)}</b></div>
    <div class="kpi"><span>পাওনা কমিশন</span><b>${money(d.commission_pending)}</b></div>
  </div>
  <div class="row" style="margin:16px 0"><a class="btn p" href="#/shops/new">+ নতুন দোকান</a><a class="btn" href="#/orders/new">+ নতুন অর্ডার</a></div>
  <div class="card"><h3>আজ যাদের Follow-up করতে হবে</h3>
  ${fu?.length ? `<div class="list">${fu.map((s) => `<a class="item" href="#/shops/${s.id}"><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(s.owner_name || '')} · ${showPhone(s.whatsapp)} · ${dt(s.follow_up_date)}</div></div></a>`).join('')}</div>` : '<p class="muted">আজ কোনো Follow-up নেই</p>'}</div>`;
}

async function warehouse() {
  const { data: o, error } = await sb.from('orders').select('id,order_no,status,created_at,total,shops(name)').in('status', ['confirmed', 'packing', 'ready_to_ship']).order('created_at');
  if (error) throw error;
  V().innerHTML = `
  ${brandHead('')}<div class="top"><h1>প্যাকিংয়ের তালিকা</h1></div>
  ${o.length ? `<div class="list">${o.map((x) => `<a class="item" href="#/orders/${x.id}"><div class="grow"><div class="t">${esc(x.order_no)} · ${esc(x.shops?.name || '')}</div><div class="s">${dt(x.created_at)}</div></div>${orderChip(x.status)}</a>`).join('')}</div>` : '<div class="empty">এখন প্যাক করার মতো কোনো অর্ডার নেই</div>'}`;
}

async function campaignsCard() {
  const el = document.getElementById('wac'); if (!el) return;
  if (!can('super_admin', 'manager')) { el.innerHTML = ''; return; }
  const { data: cs } = await sb.from('campaigns').select('id,name,status,created_at').order('created_at', { ascending: false }).limit(3);
  if (!cs?.length) { el.innerHTML = '<p class="muted">এখনো কোনো প্রচার হয়নি</p>'; return; }
  const st = await Promise.all(cs.map((c) => sb.rpc('campaign_stats', { p_campaign: c.id }).then((r) => r.data || {})));
  el.innerHTML = `<div class="scroll"><table><thead><tr><th>প্রচার</th><th>পাঠানো</th><th>পৌঁছেছে</th><th>রিপ্লাই</th><th>অর্ডার</th><th>বিক্রি</th></tr></thead><tbody>${cs.map((c, i) => `<tr><td>${esc(c.name)}</td><td>${num(st[i].sent)}</td><td>${num(st[i].delivered)}</td><td>${num(st[i].replies)}</td><td>${num(st[i].orders)}</td><td>${money(st[i].sales)}</td></tr>`).join('')}</tbody></table></div>`;
}
