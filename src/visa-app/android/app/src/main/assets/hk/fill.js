/* HiKorea autofill engine. Injected by the app into hikorea.go.kr pages ONLY.
   Fills ordinary form fields from the applicant's own data. It never touches password, certificate,
   verification-code, captcha or card/payment fields, never clicks buttons and never submits. */
(function () {
  'use strict';
  var D = window.__HK_DATA || {};
  var BLOCK = /비밀번호|패스워드|password|(^|[^a-z])pw([^a-z]|$)|인증번호|보안문자|자동입력|captcha|otp|카드|card|cvc|cvv|유효성|결제|계좌|account|pin([^a-z]|$)/i;

  function norm(s) { return String(s || '').replace(/[\s :：*※()（）\[\]]+/g, ' ').trim(); }
  function visible(el) {
    if (el.disabled) return false;
    var r = el.getBoundingClientRect(), cs = (el.ownerDocument.defaultView || window).getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && (r.width > 0 || r.height > 0);
  }
  function cellOf(el) { return el.closest('td,dd,li,.form-group,.input-group,.row,div'); }
  function labelOf(el) {
    var parts = [];
    if (el.id) { var l = el.ownerDocument.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (l) parts.push(l.textContent); }
    var wrap = el.closest('label'); if (wrap) parts.push(wrap.textContent);
    parts.push(el.getAttribute('aria-label') || '', el.getAttribute('title') || '', el.getAttribute('placeholder') || '');
    var td = el.closest('td,dd');
    if (td) {
      var prev = td.previousElementSibling;
      while (prev && !/^(TH|DT|TD)$/.test(prev.tagName)) prev = prev.previousElementSibling;
      if (prev && (prev.tagName === 'TH' || prev.tagName === 'DT' || prev.textContent.length < 40)) parts.push(prev.textContent);
      if (!prev) { var tr = td.parentElement; var th = tr && tr.querySelector('th'); if (th) parts.push(th.textContent); }
      if (td.tagName === 'DD') { var dt = td.previousElementSibling; if (dt && dt.tagName === 'DT') parts.push(dt.textContent); }
    }
    var p = el.previousElementSibling;
    if (p && /^(SPAN|STRONG|B|LABEL|P|EM)$/.test(p.tagName) && p.textContent.length < 40) parts.push(p.textContent);
    parts.push(el.name || '', el.id || '');
    return norm(parts.join(' | '));
  }
  function setVal(el, v) {
    var W = el.ownerDocument.defaultView || window;
    var proto = el.tagName === 'SELECT' ? W.HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement.prototype : W.HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    el.focus && el.focus();
    setter.call(el, v);
    ['input', 'change', 'keyup', 'blur'].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
    el.style.outline = '3px solid #f2b705'; el.style.backgroundColor = '#fff8db';
    el.setAttribute('data-hk-filled', '1');
  }
  function pickOption(sel, tests) {
    for (var i = 0; i < sel.options.length; i++) {
      var o = sel.options[i], t = norm(o.text + ' ' + o.value);
      for (var j = 0; j < tests.length; j++) if (tests[j].test(t)) { setVal(sel, o.value); return true; }
    }
    return false;
  }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function splitFill(fields, parts) {
    for (var i = 0; i < fields.length && i < parts.length; i++) {
      var f = fields[i];
      if (f.tagName === 'SELECT') { if (!pickOption(f, [new RegExp('^' + parts[i] + '\\b'), new RegExp('^0?' + (+parts[i]) + '\\b')])) return false; }
      else setVal(f, parts[i]);
    }
    return true;
  }

  var dob = /^(\d{4})-(\d{2})-(\d{2})$/.exec(D.dob || '') || [];
  var piss = /^(\d{4})-(\d{2})-(\d{2})$/.exec(D.piss || '') || [];
  var pexp = /^(\d{4})-(\d{2})-(\d{2})$/.exec(D.pexp || '') || [];
  var mob = (D.mob || '').replace(/[^\d]/g, '');
  var mobParts = mob.length === 11 ? [mob.slice(0, 3), mob.slice(3, 7), mob.slice(7)] : mob.length === 10 ? [mob.slice(0, 3), mob.slice(3, 6), mob.slice(6)] : [];
  var biz = digits(D.bizno), bizParts = biz.length === 10 ? [biz.slice(0, 3), biz.slice(3, 5), biz.slice(5)] : [];
  var arc = digits(D.arc), arcParts = arc.length === 13 ? [arc.slice(0, 6), arc.slice(6)] : [];
  var tel = digits(D.tel), ctel = digits(D.ctel);
  function phoneParts(d) { if (!d) return []; if (/^02/.test(d)) return [d.slice(0, 2), d.slice(2, d.length - 4), d.slice(-4)]; return [d.slice(0, 3), d.slice(3, d.length - 4), d.slice(-4)]; }
  function hy(d, p) { return p.length ? p.join('-') : d; }
  var em = (D.email || '').split('@');

  /* order matters: more specific rules first */
  var RULES = [
    { k: 'pexp', re: /여권.*(유효|만료|만기)|expir/i, v: D.pexp, parts: pexp.slice(1), date: 1 },
    { k: 'piss', re: /여권.*발급|발급\s*일|issue\s*date/i, v: D.piss, parts: piss.slice(1), date: 1 },
    { k: 'pno', re: /여권\s*번호|passport\s*no|passport\s*num/i, v: D.pno },
    { k: 'arc', re: /외국인\s*등록\s*번호|등록번호|registration\s*no|(^|[^a-z])arc([^a-z]|$)/i, no: /사업자/, v: hy(arc, arcParts), parts: arcParts },
    { k: 'bizno', re: /사업자\s*등록\s*번호|사업자번호|business\s*reg/i, v: hy(biz, bizParts), parts: bizParts },
    { k: 'ctel', re: /(근무처|직장|회사|업체).*(전화|연락)|work.*phone/i, v: hy(ctel, phoneParts(ctel)), parts: phoneParts(ctel) },
    { k: 'comp', re: /근무처|직장\s*명|회사\s*명|업체\s*명|workplace|company/i, no: /주소|전화|사업자|예정|신규|new/i, v: D.comp },
    { k: 'inc', re: /연\s*소득|소득\s*금액|annual\s*income/i, v: digits(D.inc) },
    { k: 'job', re: /직업|직종|occupation/i, v: D.job },
    { k: 'hometel', re: /본국.*(전화|연락)|home.*phone/i, v: D.hometel },
    { k: 'home', re: /본국.*주소|home\s*country.*address|address.*home/i, v: D.home },
    { k: 'mob', re: /휴대|핸드폰|cell|mobile/i, v: hy(mob, mobParts), parts: mobParts },
    { k: 'tel', re: /전화\s*번호|연락처|telephone|tel([^a-z]|$)/i, no: /휴대|본국|근무처|회사|직장/, v: hy(tel, phoneParts(tel)), parts: phoneParts(tel) },
    { k: 'email', re: /이메일|전자\s*우편|e-?mail/i, v: D.email, parts: em.length === 2 ? em : [] },
    { k: 'addrDetail', re: /상세\s*주소|나머지\s*주소|detail/i, no: /본국|home/i, v: D.addrDetail },
    { k: 'addr', re: /(대한민국|국내|체류지|현)\s*.*주소|address\s*in\s*korea|^주소/i, no: /본국|home|이메일|email|상세/i, v: D.addr },
    { k: 'sur', re: /(영문\s*)?성\s*\|?\s*surname|surname|family\s*name|^성(\s|\||$)/i, v: D.sur },
    { k: 'giv', re: /given\s*name|first\s*name|^명(\s|\||$)|영문\s*이름/i, v: D.giv },
    { k: 'name', re: /성명|full\s*name|^이름|(^|[^a-z])name/i, no: /회사|근무처|학교|업체|직장|school|company/i, v: [D.sur, D.giv].filter(Boolean).join(' ') },
    { k: 'dob', re: /생년\s*월일|출생|birth/i, v: D.dob, parts: dob.slice(1), date: 1 },
    { k: 'nat', re: /국적|nationality/i, v: D.nat, sel: [/방글라데시|bangladesh|^bgd/i] },
    { k: 'sex', re: /성별|^sex|gender/i, v: D.sex, sel: D.sex === 'M' ? [/^남|male|^m\b/i] : D.sex === 'F' ? [/^여|female|^f\b/i] : [] },
    { k: 'want', re: /희망.*(체류)?자격|변경.*(체류)?자격|신청\s*자격|status\s*to\s*apply/i, v: 'E-7-4', sel: [/E-?7-?4/i, /숙련\s*기능/] }
  ];

  var docs = [document];
  Array.prototype.forEach.call(document.querySelectorAll('iframe,frame'), function (f) { try { if (f.contentDocument) docs.push(f.contentDocument); } catch (e) {} });
  var all = [];
  docs.forEach(function (d) { all = all.concat(Array.prototype.slice.call(d.querySelectorAll('input,select,textarea'))); });
  all = all.filter(function (el) {
    var t = (el.type || '').toLowerCase();
    if (/^(password|hidden|file|submit|button|image|reset|checkbox)$/.test(t)) return false;
    if (el.readOnly && el.tagName !== 'SELECT') return false;
    return visible(el);
  });

  var done = {}, filled = [], used = new Set();
  all.forEach(function (el) {
    if (used.has(el)) return;
    var lab = labelOf(el);
    if (BLOCK.test(lab)) return;
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i];
      if (done[r.k] || !r.re.test(lab) || (r.no && r.no.test(lab))) continue;
      if (!r.v && !(r.parts && r.parts.length)) continue;
      var t = (el.type || '').toLowerCase();
      if (t === 'radio') {
        var grp = el.ownerDocument.querySelectorAll('input[type=radio][name="' + CSS.escape(el.name) + '"]'); var hit = false;
        Array.prototype.forEach.call(grp, function (g) { var gl = norm((g.closest('label') || {}).textContent || '') + ' ' + norm(g.value) + ' ' + labelOf(g); (r.sel || []).forEach(function (rx) { if (!hit && rx.test(gl)) { g.click(); hit = true; } }); used.add(g); });
        if (hit) { done[r.k] = 1; filled.push(r.k); }
        return;
      }
      if (el.tagName === 'SELECT' && r.sel) { if (pickOption(el, r.sel)) { done[r.k] = 1; filled.push(r.k); used.add(el); } return; }
      /* split fields: several inputs/selects inside the same cell */
      var cell = cellOf(el), sibs = cell ? Array.prototype.filter.call(cell.querySelectorAll('input,select'), function (x) { return all.indexOf(x) >= 0 && !used.has(x); }) : [el];
      if (r.parts && r.parts.length > 1 && sibs.length > 1 && sibs.length <= r.parts.length + 1) {
        var parts = r.parts;
        if (r.k === 'email' && sibs.length >= 2) { setVal(sibs[0], parts[0]); used.add(sibs[0]); var dom = sibs[1]; if (dom.tagName === 'SELECT') { if (!pickOption(dom, [new RegExp(parts[1].replace(/\./g, '\\.'), 'i')])) { pickOption(dom, [/직접/]); if (sibs[2]) { setVal(sibs[2], parts[1]); used.add(sibs[2]); } } } else setVal(dom, parts[1]); used.add(dom); }
        else { if (!splitFill(sibs.slice(0, parts.length), parts)) return; sibs.slice(0, parts.length).forEach(function (x) { used.add(x); }); }
        done[r.k] = 1; filled.push(r.k); return;
      }
      if (el.tagName === 'SELECT') return;
      var val = r.v;
      if (r.date && t === 'date') val = r.v;
      else if (r.date && r.parts && r.parts.length === 3) {
        var ml = +el.maxLength;
        val = ml === 8 ? r.parts.join('') : r.parts.join(ml === 10 && /\./.test(el.placeholder || '') ? '.' : '-');
      }
      if (!val) return;
      setVal(el, val); used.add(el); done[r.k] = 1; filled.push(r.k);
      return;
    }
  });
  if (done.name || !(done.sur || done.giv)) { done.sur = done.giv = 1; } if (done.sur && done.giv && !(D.sur && !filled.length)) done.name = done.name || (filled.indexOf('sur') >= 0 && filled.indexOf('giv') >= 0) ? 1 : 0;
  var want = ['sur', 'giv', 'name', 'dob', 'nat', 'arc', 'pno', 'piss', 'pexp', 'addr', 'mob', 'email', 'comp', 'bizno'];
  return JSON.stringify({ filled: filled, fields: all.length, missing: want.filter(function (k) { return !done[k] && (D[k] || (k === 'name' && D.sur)); }) });
})();
