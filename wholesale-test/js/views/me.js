import { sb, state, bn, esc, toast, errMsg, L, showPhone, queue } from '../core.js';

export async function me() {
  const p = state.profile, pend = queue.all().length;
  const v = document.getElementById('view');
  v.innerHTML = `
  <div class="top"><h1>আমার অ্যাকাউন্ট</h1></div>
  <div class="grid g2">
    <div class="card stack">
      <div><b>${esc(p.full_name)}</b><br><span class="muted">${L.role[p.role]} · ${showPhone(p.phone || state.user.email.split('@')[0])}</span></div>
      ${pend ? `<div class="dup bad">${bn(pend)}টি এন্ট্রি ফোনে জমা আছে, নেট এলে সেভ হবে <button id="sync">এখনই চেষ্টা</button></div>` : ''}
      <button id="lo" class="wide">লগআউট</button>
    </div>
    <div class="card"><h3>পাসওয়ার্ড বদলান</h3>
      <div class="f"><label for="pw">নতুন পাসওয়ার্ড</label><input id="pw" type="password" minlength="6"></div>
      <button id="sp" class="wide">বদলান</button></div>
    <div class="card"><h3>ফোনে অ্যাপ হিসেবে রাখুন</h3>
      <p><b>Android (Chrome):</b> উপরে ডানে ⋮ চাপুন → "Add to Home screen" বা "Install app"।</p>
      <p><b>iPhone (Safari):</b> নিচে Share বাটন চাপুন → "Add to Home Screen"।</p>
      <p class="muted small">এরপর Home Screen-এ "লাবণ্য" আইকন থেকে সরাসরি খুলবে।</p></div>
  </div>`;
  document.getElementById('lo').onclick = () => sb.auth.signOut();
  document.getElementById('sp').onclick = async () => {
    const pw = document.getElementById('pw').value; if (pw.length < 6) return toast('কমপক্ষে ৬ অক্ষর');
    const { error } = await sb.auth.updateUser({ password: pw }); toast(error ? errMsg(error) : 'পাসওয়ার্ড বদলানো হয়েছে');
  };
  const s = document.getElementById('sync'); if (s) s.onclick = async () => { await queue.flush(); me(); };
}
