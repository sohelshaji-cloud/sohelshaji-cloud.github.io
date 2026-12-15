import { esc, toast, errMsg, can } from '../core.js';
import { callFn } from './whatsapp.js';

const hist = [];
const EX = ['আজকে কত টাকার বিক্রি হয়েছে?', 'ভোলা জেলায় কতটি দোকান আছে?', 'কোন কর্মচারী এ মাসে সবচেয়ে বেশি বিক্রি করেছে?', 'কোন পণ্যের স্টক কম?', 'কোন কাস্টমার ৩০ দিন ধরে অর্ডার করেনি?', 'আজকে কাদের Follow-up করা দরকার?', 'কোন জেলায় নতুন কাস্টমার কম?'];

export async function assistant() {
  if (!can('super_admin', 'manager')) return '<div class="card">অনুমতি নেই</div>';
  const st = await callFn('ai', { action: 'status' }).catch(() => ({ ai: false }));
  const v = document.getElementById('view');
  v.innerHTML = `<div class="top"><h1>AI সহকারী</h1>${st.ai ? '<span class="chip ok">চালু</span>' : '<span class="chip warn">চালু নয়</span>'}</div>
    ${st.ai ? '' : '<div class="card" style="margin-bottom:12px">AI চালু করতে Anthropic-এর একটি API key লাগবে। key পেলে আমি সেটিংয়ে বসিয়ে দেব; তার আগে প্রশ্ন পাঠালে উত্তর আসবে না।</div>'}
    <div class="card"><div id="log" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px"></div>
      <div class="seg" id="ex" style="margin-bottom:8px">${EX.map((q) => `<button>${esc(q)}</button>`).join('')}</div>
      <div class="row"><input id="q" placeholder="বাংলায় প্রশ্ন লিখুন" style="flex:1"><button class="p" id="go">জিজ্ঞেস করুন</button></div>
      <p class="hint">AI শুধু তথ্য দেখে উত্তর আর পরামর্শ দেয়; দাম, অর্ডার বা Campaign নিজে বদলায় না।</p></div>`;
  const log = v.querySelector('#log');
  const draw = () => { log.innerHTML = hist.map((m) => `<div style="align-self:${m.role === 'user' ? 'flex-end' : 'flex-start'};max-width:90%;background:${m.role === 'user' ? 'var(--soft)' : 'var(--bg)'};padding:10px 12px;border-radius:12px;white-space:pre-wrap">${esc(m.content)}</div>`).join(''); };
  draw();
  const ask = async (q) => {
    if (!q.trim()) return;
    hist.push({ role: 'user', content: q }); draw(); v.querySelector('#q').value = '';
    const b = v.querySelector('#go'); b.disabled = true; b.textContent = 'ভাবছে…';
    try { const r = await callFn('ai', { question: q, history: hist.slice(0, -1) }); hist.push({ role: 'assistant', content: r.answer }); }
    catch (x) { hist.pop(); toast(errMsg(x)); }
    b.disabled = false; b.textContent = 'জিজ্ঞেস করুন'; draw();
  };
  v.querySelector('#go').onclick = () => ask(v.querySelector('#q').value);
  v.querySelector('#q').onkeydown = (e) => { if (e.key === 'Enter') ask(e.target.value); };
  v.querySelector('#ex').onclick = (e) => { const b = e.target.closest('button'); if (b) ask(b.textContent); };
}
