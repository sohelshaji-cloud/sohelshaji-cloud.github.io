// orders that customers place on the shop page; the owner calls, confirms and moves each one along
import { sb, bn, money, esc, toast, errMsg, can, dtt } from '../core.js';

const V = () => document.getElementById('view');
const ST = [['new', 'নতুন'], ['confirmed', 'নিশ্চিত'], ['shipped', 'পাঠানো'], ['delivered', 'পৌঁছেছে'], ['cancelled', 'বাতিল']];
const NAME = Object.fromEntries(ST);
const NEXT = { new: 'confirmed', confirmed: 'shipped', shipped: 'delivered' };
let tab = 'new';

export async function weborders() {
  if (!can('super_admin', 'manager')) { V().innerHTML = '<div class="card">এই পাতা শুধু মালিক আর ম্যানেজার দেখতে পারবেন।</div>'; return; }
  const { data, error } = await sb.from('web_orders').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  const rows = data || [];
  const n = (s) => rows.filter((r) => r.status === s).length;
  const list = rows.filter((r) => tab === 'all' || r.status === tab);
  V().innerHTML = `
  <div class="top"><h1>ওয়েব অর্ডার</h1><a class="btn" href="shop/" target="_blank" rel="noopener">দোকানের পাতা</a></div>
  <p class="muted small">দোকানের পাতা থেকে কাস্টমাররা যে অর্ডার দেয়, সেগুলো এখানে আসে। ফোন করে নিশ্চিত করুন, তারপর ধাপ বদলান। "পৌঁছেছে" করলে কাস্টমারের পয়েন্ট যোগ হয় (প্রতি ১০০ টাকায় ১)।</p>
  <div class="chips">${[...ST, ['all', 'সব']].map(([k, t]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${t}${k !== 'all' ? ' ' + bn(n(k)) : ''}</button>`).join('')}</div>
  ${list.length ? list.map(card).join('') : '<div class="card muted">এখানে কোনো অর্ডার নেই।</div>'}`;
  V().querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; weborders(); }; });
  V().querySelectorAll('[data-st]').forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      const { error: e } = await sb.from('web_orders').update({ status: b.dataset.st, updated_at: new Date().toISOString() }).eq('id', +b.dataset.id);
      if (e) { toast(errMsg(e)); b.disabled = false; return; }
      toast('“' + NAME[b.dataset.st] + '” করা হয়েছে'); weborders();
    };
  });
}

function card(o) {
  const wa = 'https://wa.me/88' + o.phone + '?text=' + encodeURIComponent('আসসালামু আলাইকুম ' + o.name + ', লাবণ্য কসমেটিকস থেকে বলছি। আপনার অর্ডার নম্বর ' + o.id + ' পেয়েছি।');
  return `<div class="card wo">
    <div class="row" style="justify-content:space-between;gap:8px"><b>#${bn(o.id)} · ${esc(o.name)}</b><span class="chip s-${o.status}">${NAME[o.status]}</span></div>
    <div class="muted small">${dtt(o.created_at)} · ${esc(o.payment)}</div>
    <div>${esc(o.address)}</div>
    <ul class="small" style="margin:6px 0;padding-left:18px">${(o.items || []).map((i) => `<li>${esc(i.name)}${i.size ? ' (' + esc(i.size) + ')' : ''} × ${bn(i.qty)} = ${money(i.line ?? i.price * i.qty)}</li>`).join('')}</ul>
    <div><b>মোট ${money(o.total)}</b>${o.points_used ? ` <span class="muted small">(${bn(o.points_used)} পয়েন্ট ছাড়)</span>` : ''} <span class="muted small">ডেলিভারি চার্জ আলাদা</span></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
      <a class="btn" href="tel:${esc(o.phone)}">ফোন ${esc(o.phone)}</a>
      <a class="btn" href="${wa}" target="_blank" rel="noopener">WhatsApp</a>
      ${NEXT[o.status] ? `<button class="p" data-st="${NEXT[o.status]}" data-id="${o.id}">${NAME[NEXT[o.status]]} করুন</button>` : ''}
      ${o.status !== 'cancelled' && o.status !== 'delivered' ? `<button data-st="cancelled" data-id="${o.id}">বাতিল</button>` : ''}
    </div>
  </div>`;
}
