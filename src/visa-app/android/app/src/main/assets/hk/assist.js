/* Helpers that let the app keep HiKorea hidden: it shows only a picture code or an SMS-code box
   inside its own screen, and attaches files without showing the page.
   Input: window.__AS = {cmd:'captcha'|'set_captcha'|'otp_state'|'otp_request'|'set_otp'|'attach_list'|'attach_arm'|'attach_reset', value, i}
   Output: JSON string. Never solves a picture code by itself — it only shows it to the person. */
(function () {
  'use strict';
  var A = window.__AS || {}, D = window.__HK_DATA || {};
  function docs() {
    var d = [document];
    Array.prototype.forEach.call(document.querySelectorAll('iframe,frame'), function (f) { try { if (f.contentDocument && f.contentDocument.body) d.push(f.contentDocument); } catch (e) { } });
    return d;
  }
  function all(sel) { var r = []; docs().forEach(function (d) { r = r.concat(Array.prototype.slice.call(d.querySelectorAll(sel))); }); return r; }
  function visible(el) {
    if (!el) return false;
    var w = el.ownerDocument.defaultView, cs = w.getComputedStyle(el), r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 1 && r.height > 1;
  }
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function isText(i) { return !/^(hidden|button|submit|checkbox|radio|file|password|image|reset)$/i.test(i.type || 'text'); }
  function labelNear(el) {
    var t = [];
    var wl = el.closest('label'); if (wl) t.push(wl.textContent);
    var lab = el.id && el.ownerDocument.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (lab) t.push(lab.textContent);
    var tr = el.closest('tr'); if (tr) { var th = tr.querySelector('th'); if (th) t.push(th.textContent); t.push(tr.textContent); }
    var td = el.closest('td,dd,li,div'); if (td) { var p = td.previousElementSibling; if (p) t.push(p.textContent); }
    t.push(el.getAttribute('title') || '', el.getAttribute('placeholder') || '', el.name || '', el.id || '');
    return norm(t.join(' ')).slice(0, 200);
  }
  function setv(el, v) {
    var W = el.ownerDocument.defaultView;
    Object.getOwnPropertyDescriptor(W.HTMLInputElement.prototype, 'value').set.call(el, v);
    ['input', 'change', 'keyup'].forEach(function (e) { el.dispatchEvent(new Event(e, { bubbles: true })); });
  }
  function out(o) { return JSON.stringify(o); }
  var CAP = /보안\s*문자|자동\s*입력\s*방지|입력\s*확인|captcha|security/i;
  function captchaInput() { return all('input[type=text],input[type=tel],input[type=number],input:not([type])').filter(function (i) { return visible(i) && CAP.test(labelNear(i)); })[0]; }

  if (A.cmd === 'captcha') {
    var ci = captchaInput();
    if (!ci) return out({ ok: false });
    var box = ci.closest('td,div,li') || ci.parentElement, tries = [box, box.parentElement, ci.closest('tr,table,form')];
    var imgs = [];
    for (var k = 0; k < tries.length && !imgs.length; k++) if (tries[k]) imgs = Array.prototype.filter.call(tries[k].querySelectorAll('img,canvas'), function (i) { return visible(i) && (i.tagName === 'CANVAS' || (i.complete && i.naturalWidth > 0)); });
    if (!imgs.length) return out({ ok: false, input: true });
    var w = 0, h = 0;
    imgs.forEach(function (i) { var iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height; w += iw; h = Math.max(h, ih); });
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    var o = 0; imgs.forEach(function (i) { x.drawImage(i, o, 0); o += (i.naturalWidth || i.width); });
    try { return out({ ok: true, img: c.toDataURL('image/png'), len: +ci.maxLength > 0 && +ci.maxLength < 12 ? +ci.maxLength : 0 }); } catch (e) { return out({ ok: false, input: true }); }
  }
  if (A.cmd === 'set_captcha') {
    var ci2 = captchaInput(); if (!ci2) return out({ ok: false });
    setv(ci2, String(A.value || '')); return out({ ok: true });
  }

  /* SMS code (인증번호) */
  var OTP = /인증\s*번호|승인\s*번호|otp|verification\s*code/i;
  function otpInput() { return all('input').filter(function (i) { return visible(i) && isText(i) && OTP.test(labelNear(i)); })[0]; }
  function btnNear(el, re) {
    var scope = el ? (el.closest('tr,div,form,table') || el.ownerDocument.body) : document.body;
    var list = Array.prototype.filter.call(scope.querySelectorAll('a,button,input[type=button],input[type=submit]'), function (b) { return visible(b) && re.test(norm(b.innerText || b.value || '')); });
    if (!list.length) list = all('a,button,input[type=button],input[type=submit]').filter(function (b) { return visible(b) && re.test(norm(b.innerText || b.value || '')); });
    return list[0];
  }
  if (A.cmd === 'otp_state') {
    var oi = otpInput();
    var req = btnNear(oi, /인증\s*번호\s*(요청|받기|발송|전송)|인증\s*요청|문자\s*발송/);
    var phone = all('input').filter(function (i) { return visible(i) && isText(i) && /휴대\s*(폰|전화)|전화\s*번호|phone|mobile/i.test(labelNear(i)) && !OTP.test(labelNear(i)); });
    return out({ otp: !!oi, request: !!req, phone: phone.length });
  }
  if (A.cmd === 'otp_request') {
    var mob = String(D.mob || '').replace(/\D/g, ''), parts = mob.length === 11 ? [mob.slice(0, 3), mob.slice(3, 7), mob.slice(7)] : [];
    var phs = all('input').filter(function (i) { return visible(i) && isText(i) && /휴대\s*(폰|전화)|전화\s*번호|phone|mobile/i.test(labelNear(i)) && !OTP.test(labelNear(i)); });
    if (phs.length === 1) setv(phs[0], mob);
    else if (phs.length >= 3 && parts.length) phs.slice(0, 3).forEach(function (p, i) { setv(p, parts[i]); });
    else if (phs.length === 2 && parts.length) { setv(phs[0], parts[1]); setv(phs[1], parts[2]); }
    all('select').forEach(function (s) { if (/휴대|전화|phone/.test(labelNear(s)) && parts.length) for (var i = 0; i < s.options.length; i++) if (s.options[i].text.trim() === parts[0]) { s.value = s.options[i].value; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    var rb = btnNear(otpInput(), /인증\s*번호\s*(요청|받기|발송|전송)|인증\s*요청|문자\s*발송/);
    if (!rb) return out({ ok: false });
    rb.click(); return out({ ok: true, filledPhone: phs.length > 0 && !!mob });
  }
  if (A.cmd === 'set_otp') {
    var oi2 = otpInput(); if (!oi2) return out({ ok: false });
    setv(oi2, String(A.value || ''));
    var cb = btnNear(oi2, /^(확인|인증\s*확인|인증하기|완료|다음)$/);
    if (cb) cb.click();
    return out({ ok: true, clicked: !!cb });
  }

  /* identity check pages on any site (본인인증 popups): fill name, birth date, phone; report what still needs the person */
  function inputsBy(re, notRe) { return all('input').filter(function (i) { return visible(i) && !/^(hidden|button|submit|checkbox|radio|file|password)$/i.test(i.type) && re.test(labelNear(i)) && !(notRe && notRe.test(labelNear(i))); }); }
  if (A.cmd === 'page_kind') {
    var tx = docs().map(function (d) { return d.body ? d.body.innerText : ''; }).join('\n');
    return out({
      captcha: !!captchaInput(),
      otp: !!otpInput(),
      pay: /카드\s*번호|결제\s*수단|결제하기|신용\s*카드|간편\s*결제|휴대폰\s*결제/.test(tx),
      push: /PASS\s*앱|앱에서\s*(인증|승인)|푸시|push/i.test(tx) && !otpInput(),
      idform: inputsBy(/이름|성명|name/i).length + inputsBy(/생년\s*월일|birth/i).length + inputsBy(/휴대\s*(폰|전화)|전화\s*번호|phone/i, OTP).length,
      carrier: all('input[type=radio],select,button,a').some(function (e) { return visible(e) && /SKT|KT|LG\s*U\+?|알뜰폰|통신사/.test(norm(e.innerText || e.value || '') + ' ' + labelNear(e)); }),
      done: /인증\s*(이\s*)?(완료|성공)|인증되었습니다/.test(tx)
    });
  }
  if (A.cmd === 'id_fill') {
    var name = [D.sur, D.giv].filter(Boolean).join(' '), dob = String(D.dob || '').replace(/-/g, ''), mob = String(D.mob || '').replace(/\D/g, '');
    var n = 0;
    inputsBy(/이름|성명|name/i).forEach(function (i) { if (!i.value && name) { setv(i, name); n++; } });
    inputsBy(/생년\s*월일|birth/i).forEach(function (i) { if (!i.value && dob) { setv(i, +i.maxLength === 6 ? dob.slice(2) : dob); n++; } });
    inputsBy(/휴대\s*(폰|전화)|전화\s*번호|phone/i, OTP).forEach(function (i) { if (!i.value && mob) { setv(i, mob); n++; } });
    all('input[type=radio]').forEach(function (r) { var l = labelNear(r); if (!r.checked && /내국인|외국인/.test(l) && /외국인/.test(norm((r.closest('label') || {}).textContent || r.value))) { r.click(); n++; } });
    all('input[type=radio]').forEach(function (r) { var l = norm((r.closest('label') || {}).textContent || '') + ' ' + r.value; if (!r.checked && D.sex && ((D.sex === 'M' && /^(남|남자|male|M|1)$/i.test(norm(l))) || (D.sex === 'F' && /^(여|여자|female|F|2)$/i.test(norm(l))))) { r.click(); n++; } });
    all('input[type=checkbox]').forEach(function (c) { var l = labelNear(c); if (!c.checked && /동의|전체/.test(l) && !/미동의|동의\s*하지/.test(l)) { c.click(); n++; } });
    var opts = [];
    all('input[type=radio],button,a').forEach(function (e) { var t = norm(e.innerText || ((e.closest('label') || {}).textContent) || e.value || ''); if (visible(e.closest('label') || e) && /^(SKT|KT|LG\s*U\+?|LGU\+|알뜰폰.*|SK\s*텔레콤|KT\s*알뜰폰|SKT\s*알뜰폰|LG\s*U\+\s*알뜰폰)$/i.test(t) && opts.indexOf(t) < 0) opts.push(t); });
    all('select').forEach(function (s) { if (/통신사/.test(labelNear(s))) Array.prototype.forEach.call(s.options, function (o) { if (o.value && opts.indexOf(norm(o.text)) < 0) opts.push(norm(o.text)); }); });
    return out({ filled: n, carriers: opts });
  }
  if (A.cmd === 'set_carrier') {
    var v = String(A.value || ''), hit = false;
    all('input[type=radio],button,a').forEach(function (e) { var t = norm(e.innerText || ((e.closest('label') || {}).textContent) || e.value || ''); if (!hit && t === v) { e.click(); hit = true; } });
    all('select').forEach(function (s) { if (!hit && /통신사/.test(labelNear(s))) Array.prototype.forEach.call(s.options, function (o) { if (!hit && norm(o.text) === v) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); hit = true; } }); });
    return out({ ok: hit });
  }
  if (A.cmd === 'click_verify') {
    var vb = all('a,button,input[type=button]').filter(function (b) { return visible(b) && /^(휴대폰\s*(본인\s*)?인증|본인\s*인증(\s*하기)?|인증하기|휴대폰\s*인증하기|문자\s*인증)$/.test(norm(b.innerText || b.value || '')); })[0];
    if (!vb) return out({ ok: false });
    vb.click(); return out({ ok: true, label: norm(vb.innerText || vb.value) });
  }

  /* attachments without showing the page: the app taps the middle of the screen,
     so the chosen upload control is stretched over the whole page for that one tap */
  function attachTargets() {
    var t = all('input[type=file]');
    var btns = all('a,button,input[type=button],label').filter(function (b) { return visible(b) && /파일\s*(첨부|찾기|선택|추가|등록)|^첨부$|서류\s*(첨부|등록)|찾아보기/.test(norm(b.innerText || b.value || '')); });
    btns.forEach(function (b) { var f = b.tagName === 'LABEL' ? (b.control || b.querySelector('input[type=file]')) : null; if (!f || t.indexOf(f) < 0) t.push(b); });
    var seen = [];
    return t.filter(function (el) {
      var row = el.closest('tr,li') || el.parentElement;
      if (seen.indexOf(row) >= 0) return false; seen.push(row); return true;
    });
  }
  if (A.cmd === 'attach_list') {
    return out({ items: attachTargets().map(function (el) { return { label: labelNear(el), has: el.type === 'file' && el.files && el.files.length > 0 }; }) });
  }
  if (A.cmd === 'attach_arm') {
    var el = attachTargets()[A.i]; if (!el) return out({ ok: false });
    window.__hkArm = { el: el, style: el.getAttribute('style') };
    el.setAttribute('style', 'position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;opacity:0.01!important;z-index:2147483647!important;display:block!important;visibility:visible!important;margin:0!important');
    return out({ ok: true, label: labelNear(el) });
  }
  if (A.cmd === 'attach_reset') {
    var a = window.__hkArm; if (a) { if (a.style === null) a.el.removeAttribute('style'); else a.el.setAttribute('style', a.style); window.__hkArm = null; }
    return out({ ok: true });
  }
  return out({ ok: false });
})();
