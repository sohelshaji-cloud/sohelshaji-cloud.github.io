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
    /* a <label> written just before the box inside the same block (div > label + input), as Angular forms do */
    var sib = el.previousElementSibling, hops = 0;
    while (sib && hops < 3) { if (/^(LABEL|SPAN|P|STRONG|B)$/.test(sib.tagName)) { t.push(sib.textContent); break; } sib = sib.previousElementSibling; hops++; }
    t.push(el.getAttribute('aria-label') || '', el.getAttribute('formcontrolname') || '');
    t.push(el.getAttribute('title') || '', el.getAttribute('placeholder') || '', el.name || '', el.id || '');
    return norm(t.join(' ')).slice(0, 200);
  }
  /* only the box's own words (its label, hint, name), without the words of the block before it,
     so "Surname" is not read as "Given name" when the Given-name block stands just above it */
  function ownLabel(el) {
    var t = [];
    var wl = el.closest('label'); if (wl) t.push(wl.textContent);
    var lab = el.id && el.ownerDocument.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (lab) t.push(lab.textContent);
    var sib = el.previousElementSibling, hops = 0;
    while (sib && hops < 3) { if (/^(LABEL|SPAN|P|STRONG|B)$/.test(sib.tagName)) { t.push(sib.textContent); break; } sib = sib.previousElementSibling; hops++; }
    t.push(el.getAttribute('aria-label') || '', el.getAttribute('formcontrolname') || '', el.getAttribute('placeholder') || '', el.name || '', el.id || '');
    return norm(t.join(' ')).slice(0, 200);
  }
  function setv(el, v) {
    var W = el.ownerDocument.defaultView;
    Object.getOwnPropertyDescriptor(W.HTMLInputElement.prototype, 'value').set.call(el, v);
    ['input', 'change', 'keyup'].forEach(function (e) { el.dispatchEvent(new Event(e, { bubbles: true })); });
  }
  function out(o) { return JSON.stringify(o); }
  var CAP = /보안\s*문자|자동\s*입력\s*방지|입력\s*확인|captcha|security|নিরাপত্তা\s*(কোড|সংখ্যা|অক্ষর)|ছবির\s*(অক্ষর|কোড|সংখ্যা)|যাচাই\s*কোড|কোডটি\s*লিখুন/i;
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
  var OTP = /인증\s*번호|승인\s*번호|otp|one[-\s]?time|verification|verify\s*code|sms\s*code|mobile\s*code|যাচাই\s*(নম্বর|কোড)|ভেরিফিকেশন\s*(কোড|নম্বর)|ওটিপি|এসএমএস\s*কোড|কোডটি\s*লিখুন/i;
  function otpInput() { return all('input').filter(function (i) { return visible(i) && isText(i) && OTP.test(labelNear(i)); })[0]; }
  function btnNear(el, re) {
    var scope = el ? (el.closest('tr,div,form,table') || el.ownerDocument.body) : document.body;
    var list = Array.prototype.filter.call(scope.querySelectorAll('a,button,input[type=button],input[type=submit]'), function (b) { return visible(b) && re.test(norm(b.innerText || b.value || '')); });
    if (!list.length) list = all('a,button,input[type=button],input[type=submit]').filter(function (b) { return visible(b) && re.test(norm(b.innerText || b.value || '')); });
    return list[0];
  }
  if (A.cmd === 'otp_state') {
    var oi = otpInput();
    var req = btnNear(oi, /인증\s*번호\s*(요청|받기|발송|전송)|인증\s*요청|문자\s*발송|send\s*(the\s*)?(code|otp|sms)|get\s*(the\s*)?code|request\s*(code|otp)|resend|কোড\s*(পাঠান|পাঠাও|নিন|আসবে)|ওটিপি\s*(পাঠান|পাঠাও)|নম্বরটা\s*পাঠান/i);
    var phone = all('input').filter(function (i) { return visible(i) && isPhoneInput(i) && !OTP.test(labelNear(i)); });
    return out({ otp: !!oi, request: !!req, phone: phone.length });
  }
  if (A.cmd === 'otp_request') {
    var mob = String(D.mob || '').replace(/\D/g, ''), parts = mob.length === 11 ? [mob.slice(0, 3), mob.slice(3, 7), mob.slice(7)] : [];
    var phs = all('input').filter(function (i) { return visible(i) && isPhoneInput(i) && !OTP.test(labelNear(i)); });
    if (phs.length === 1) setv(phs[0], mob);
    else if (phs.length >= 3 && parts.length) phs.slice(0, 3).forEach(function (p, i) { setv(p, parts[i]); });
    else if (phs.length === 2 && parts.length) { setv(phs[0], parts[1]); setv(phs[1], parts[2]); }
    all('select').forEach(function (s) { if (/휴대|전화|phone/.test(labelNear(s)) && parts.length) for (var i = 0; i < s.options.length; i++) if (s.options[i].text.trim() === parts[0]) { s.value = s.options[i].value; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    var rb = btnNear(otpInput(), /인증\s*번호\s*(요청|받기|발송|전송)|인증\s*요청|문자\s*발송|send\s*(the\s*)?(code|otp|sms)|get\s*(the\s*)?code|request\s*(code|otp)|resend|কোড\s*(পাঠান|পাঠাও|নিন|আসবে)|ওটিপি\s*(পাঠান|পাঠাও)|নম্বরটা\s*পাঠান/i);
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

  /* ---- any site: sign in / sign up with the saved login, and read the picture code and SMS code ---- */
  function formOf(el) { try { return el.closest('form') || el.ownerDocument.body; } catch (e) { return el.ownerDocument.body; } }
  function pwFields() { return all('input[type=password]').filter(function (i) { return visible(i) && !i.disabled && !i.readOnly; }); }
  function isUserInput(i) {
    if (!visible(i) || i.disabled || i.readOnly) return false;
    var t = (i.type || 'text').toLowerCase();
    if (t !== 'text' && t !== 'email' && t !== 'tel' && t !== 'number' && t !== '') return false;
    var L = labelNear(i);
    if (OTP.test(L) || CAP.test(L)) return false;
    return /아이디|이메일|메일|user|login|email|e-mail|phone|mobile|মোবাইল|ফোন|ইমেইল|ইউজার|আইডি/i.test(L);
  }
  function isPhoneInput(i) {
    if (!isUserInput(i)) return false;
    var L = labelNear(i);
    if (/아이디|user\s*id|login\s*id|이메일|email|e-mail|ইমেইল|ইউজার|আইডি/i.test(L)) return false;
    return /휴대|전화|phone|mobile|cell|মোবাইল|ফোন|হ্যান্ডফোন/i.test(L);
  }
  /* one page can hold more than one form (a sign-in box plus a sign-up box). Work only inside the form
     that fits what we are doing: for a new account the one with the most password boxes (it has a
     "repeat password"), otherwise the first one with a password box. */
  function credScope() {
    var pws = pwFields();
    if (!pws.length) return null;
    if (A.kind !== 'signup') return formOf(pws[0]);
    var forms = [], seen = [];
    pws.forEach(function (p) { var f = formOf(p); if (seen.indexOf(f) < 0) { seen.push(f); forms.push(f); } });
    /* a form that still has an EMPTY password box is the one we have not used yet */
    var live = forms.filter(function (f) {
      return pws.some(function (p) { return formOf(p) === f && !String(p.value || ''); });
    });
    if (live.length) forms = live;
    var best = forms[forms.length - 1], bestN = -1;
    forms.forEach(function (f) {
      var n = pws.filter(function (p) { return formOf(p) === f; }).length;
      if (n > bestN) { bestN = n; best = f; }
    });
    return best;
  }
  function inScope(f, sel) {
    if (!f) return [];
    return Array.prototype.filter.call(f.querySelectorAll(sel), function (i) { return visible(i) && !i.disabled && !i.readOnly; });
  }
  function isEmailBox(i) { return (i.type || '') === 'email' || /e-?mail|이메일|ইমেইল/i.test(ownLabel(i)); }
  /* the form asks an e-mail (even one already filled or locked by the site): then the e-mail is the login id,
     and the phone box is only a contact box, filled later with the phone number */
  function formHasEmail(f) {
    return Array.prototype.some.call(f.querySelectorAll('input'), function (i) { return visible(i) && isText(i) && isEmailBox(i); });
  }
  function scopedUser(f) {
    var u = inScope(f, 'input').filter(isUserInput);
    if (formHasEmail(f)) u = u.filter(function (i) { return !isPhoneInput(i); });
    var idFirst = u.filter(function (i) { return !isPhoneInput(i); });
    return idFirst.concat(u.filter(function (i) { return idFirst.indexOf(i) < 0; }));
  }
  function scopedPw(f) { return inScope(f, 'input[type=password]'); }
  function scopedConfirm(f, pws) {
    if (pws.length >= 2) return pws[1];
    return inScope(f, 'input').filter(function (i) {
      return (i.type || '') !== 'password' && /(re[-\s]?type|confirm|again|repeat|재입력|확인\s*비밀번호|আবার\s*লিখুন|পুনরায়)/i.test(labelNear(i));
    })[0] || null;
  }
  if (A.cmd === 'cred_form') {
    var f0 = credScope(); if (!f0) return out({ ok: false, pw: 0 });
    var u0 = scopedUser(f0), p0 = scopedPw(f0);
    return out({ ok: true, users: u0.length, pw: p0.length, confirm: !!scopedConfirm(f0, p0),
      userLabel: u0.length ? labelNear(u0[0]).slice(0, 60) : '', phoneId: u0.length ? isPhoneInput(u0[0]) : false });
  }
  if (A.cmd === 'cred_fill') {
    var f1 = credScope(); if (!f1) return out({ ok: false, filled: 0 });
    var n = 0, pws1 = scopedPw(f1), us1 = scopedUser(f1);
    var id = String(A.id || ''), pw = String(A.pw || '');
    if (us1.length && id) { setv(us1[0], id); n++; }
    if (pws1.length && pw) { setv(pws1[0], pw); n++; }
    var cf1 = scopedConfirm(f1, pws1);
    if (cf1 && pw) { setv(cf1, pw); n++; }
    /* phone country code (ng-select "Contact code"): Korean 010 numbers → +82, Bangladeshi 013–019 → +880 */
    if (A.phone) {
      var ph0 = String(A.phone).replace(/\D/g, ''), cc = /^010\d{8}$/.test(ph0) ? 'KR' : /^01[3-9]\d{8}$/.test(ph0) ? 'BD' : '';
      if (cc) Array.prototype.forEach.call(f1.querySelectorAll('ng-select'), function (c) {
        if (!/contact\s*code|phone\s*code|country\s*code|calling\s*code|code/i.test(ownLabel(c) + ' ' + (c.getAttribute('formcontrolname') || '') + ' ' + labelNear(c.querySelector('input') || c) + ' ' + ((c.parentElement && c.parentElement.parentElement && c.parentElement.parentElement.innerText) || '').slice(0, 60))) return;
        if (c.querySelector('.ng-value')) return;
        var box = c.querySelector('.ng-select-container') || c;
        box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        var re = cc === 'KR' ? /\+\s*82\b|korea,?\s*republic|republic\s*of\s*korea|south\s*korea/i : /\+\s*880\b|^bangladesh/i;
        /* the list can open inside the box or be moved to the end of the page (appendTo="body") */
        var opts = Array.prototype.slice.call(c.querySelectorAll('.ng-option'));
        if (!opts.length) Array.prototype.forEach.call(c.ownerDocument.querySelectorAll('ng-dropdown-panel'), function (pn) { opts = opts.concat(Array.prototype.slice.call(pn.querySelectorAll('.ng-option'))); });
        var o = opts.filter(function (x) { return re.test(norm(x.innerText)) && !/democratic|north/i.test(x.innerText); })[0];
        if (o) { o.click(); n++; } else { var ci = c.querySelector('input'); if (ci) ci.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true })); }
      });
    }
    /* a sign-up form also asks e-mail (often twice), phone and name: fill the empty ones from the person's data */
    if (A.email || A.phone || A.name) {
      inScope(f1, 'input').forEach(function (i) {
        if (i.closest && i.closest('ng-select')) return;
        var pre = String(i.value || '');
        var L = ownLabel(i) || labelNear(i);
        var isPh = /mobile|phone|휴대|전화|মোবাইল|ফোন/i.test(L) || i.type === 'tel';
        if ((pre && !(isPh && /^\+?\d{1,4}$/.test(pre))) || /^(hidden|password|checkbox|radio|file|submit|button)$/i.test(i.type || '')) return;
        if (OTP.test(labelNear(i)) || CAP.test(labelNear(i))) return;
        var v = '';
        if (/e-?mail|이메일|ইমেইল/i.test(L) || i.type === 'email') v = String(A.email || '').replace(/[\s\u200B-\u200D\uFEFF]/g, '').toLowerCase();
        else if (isPh) { v = String(A.phone || '').replace(/\D/g, ''); if (/^\+/.test(pre) && v) v = pre + v.replace(/^0/, ''); }
        else if (/given[\s_-]*names?|first[\s_-]*name|^\s*given\b/i.test(L)) v = A.giv;
        else if (/surname|last[\s_-]*name|family[\s_-]*name/i.test(L)) v = A.sur;
        else if (/full[\s_-]*name|^\s*name\b|이름|성명|নাম/i.test(L)) v = A.name;
        if (v) { setv(i, String(v)); n++; }
      });
    }
    inScope(f1, 'input[type=checkbox]').forEach(function (c) {
      var L = labelNear(c);
      if (!c.checked && /동의|약관|agree|accept|terms|সম্মত|শর্ত|স্বীকার/i.test(L) && !/미동의|하지\s*않|do\s*not/i.test(L)) { c.click(); n++; }
    });
    return out({ ok: n > 0, filled: n });
  }
  if (A.cmd === 'cred_send') {
    var f2 = credScope();
    var scope2 = f2 || document.body;
    var re = A.kind === 'signup'
      ? /^(가입하기|회원가입|가입\s*완료|확인|다음|완료|sign\s*up|signup|sign-up|register|create\s*account|join|submit|continue)$/i
      : /^(로그인|확인|다음|전송|sign\s*in|signin|log\s*in|login|submit|continue)$/i;
    /* Bengali button words carry a verb ("নিবন্ধন করুন"), so match them anywhere in the label */
    var bn = A.kind === 'signup'
      ? /নিবন্ধন|রেজিস্টার|সদস্য\s*হন|অ্যাকাউন্ট\s*(খুলুন|তৈরি)|জমা\s*দিন|শুরু\s*করুন/i
      : /লগ\s*ইন|লগইন|প্রবেশ|সাইন\s*ইন|জমা\s*দিন/i;
    function hit(x) { var L = norm(x.innerText || x.value || ''); return visible(x) && (re.test(L) || bn.test(L)); }
    var list = Array.prototype.filter.call(scope2.querySelectorAll('button,input[type=submit],input[type=button],a'), hit);
    if (!list.length) list = all('button,input[type=submit],input[type=button],a').filter(hit);
    if (!list.length) return out({ ok: false });
    var b = list[0], L2 = norm(b.innerText || b.value || '');
    if (/결제|삭제|탈퇴|payment|delete|withdraw|মুছুন|বাতিল|cancel/i.test(L2)) return out({ ok: false, blocked: true });
    b.click(); return out({ ok: true, label: L2.slice(0, 40) });
  }

  /* identity check pages on any site (본인인증 popups): fill name, birth date, phone; report what still needs the person */
  function inputsBy(re, notRe) { return all('input').filter(function (i) { return visible(i) && !/^(hidden|button|submit|checkbox|radio|file|password)$/i.test(i.type) && re.test(labelNear(i)) && !(notRe && notRe.test(labelNear(i))); }); }
  if (A.cmd === 'page_kind') {
    var tx = docs().map(function (d) { return d.body ? d.body.innerText : ''; }).join('\n');
    return out({
      captcha: !!captchaInput(),
      otp: !!otpInput(),
      pay: /카드\s*번호|결제\s*수단|결제하기|신용\s*카드|간편\s*결제|휴대폰\s*결제/.test(tx) || (/card\s*number|cvv|cvc|name\s*on\s*card/i.test(tx) && all('input').some(function (i) { return visible(i) && /card|cvv|cvc/i.test(labelNear(i)); })),
      push: /PASS\s*앱|앱에서\s*(인증|승인)|푸시|push/i.test(tx) && !otpInput(),
      idform: inputsBy(/이름|성명|name/i).length + inputsBy(/생년\s*월일|birth/i).length + inputsBy(/휴대\s*(폰|전화)|전화\s*번호|phone/i, OTP).length,
      carrier: all('input[type=radio],select,button,a').some(function (e) { return visible(e) && /SKT|KT|LG\s*U\+?|알뜰폰|통신사/.test(norm(e.innerText || e.value || '') + ' ' + labelNear(e)); }),
      done: /인증\s*(이\s*)?(완료|성공)|인증되었습니다/.test(tx),
      mailpending: /activate\s*your\s*account\s*using\s*(the\s*)?link/i.test(tx),
      existing: /already\s*(is\s*)?an?\s*account\s*using\s*this\s*e-?mail|user\s*with\s*this\s*e-?mail\s*already\s*exists/i.test(tx),
      mailverify: /activat(e|ion)\s*(link|your)|verify\s*your\s*e-?mail|verification\s*(link|e-?mail)|check\s*your\s*(e-?mail|inbox)|confirmation\s*(link|e-?mail)|link\s*has\s*been\s*sent|ইমেইলে.*(লিংক|যাচাই)/i.test(tx),
      widget: !!document.querySelector('.g-recaptcha,.h-captcha,.cf-turnstile,iframe[src*="recaptcha/api2/anchor"],iframe[src*="hcaptcha"],iframe[src*="turnstile"],iframe[src*="challenges.cloudflare.com"]'),
      widgetDone: (function () { var t = document.querySelector('textarea[name="g-recaptcha-response"],textarea[name="h-captcha-response"],input[name="cf-turnstile-response"]'); return !!(t && String(t.value || '').length > 20); })(),
      hasPassword: all('input[type=password]').some(function (i) { return visible(i); }),
      pwCount: all('input[type=password]').filter(function (i) { return visible(i); }).length,
      /* Sign-in or sign-up is decided by the FORM itself (how many password boxes) and by the page's own
         heading and submit button — never by the whole page text. A sign-in page that merely offers a
         "Create an account" LINK must still count as sign-in, or the app would try to open a new account
         for someone who already has one. */
      login: (function () {
        var pws = all('input[type=password]').filter(visible);
        if (!pws.length || pws.length >= 2) return false;
        var head = norm(((document.querySelector('h1,h2,h3,legend,caption') || {}).textContent || '') + ' ' + (document.title || ''));
        var btn = all('button,input[type=submit]').filter(visible).map(function (b) { return norm(b.innerText || b.value || ''); }).join(' | ');
        return /로그인|sign\s*in|log\s*in|login|লগ\s*ইন|প্রবেশ\s*করুন/i.test(head + ' ' + btn);
      })(),
      signup: (function () {
        var pws = all('input[type=password]').filter(visible);
        if (pws.length >= 2) return true;   /* password + confirm = an account form, whatever it is called */
        var head = norm(((document.querySelector('h1,h2,h3,legend,caption') || {}).textContent || '') + ' ' + (document.title || ''));
        var btn = all('button,input[type=submit]').filter(visible).map(function (b) { return norm(b.innerText || b.value || ''); }).join(' | ');
        var t = head + ' | ' + btn;
        if (/complete|confirm|success|done|thank|সফল|সম্পন্ন|ধন্যবাদ/i.test(head)) return false;  /* a "registration complete" page is not the form */
        return /회원\s*가입|sign\s*up|signup|sign-up|register|create\s*(an\s*)?account|join\s*now|নতুন\s*নিবন্ধন|নিবন্ধন\s*করুন|রেজিস্টার|অ্যাকাউন্ট\s*(খুলুন|তৈরি)|সদস্য\s*হন/i.test(t);
      })()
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
