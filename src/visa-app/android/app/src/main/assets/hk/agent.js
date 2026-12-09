/* Generic autopilot hands for any government site (홈택스, TOPIK, HiKorea signup …).
   Input: window.__AG = {cmd:'outline'|'seen'|'click'|'choose'|'text', i, value}
   Output: JSON string. The page outline holds only button texts and field labels, never typed values or passwords.
   Never clicks payment, logout or delete items. */
(function () {
  'use strict';
  var A = window.__AG || {};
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
  function textOf(el) { return norm(el.innerText || el.value || el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt') || (el.querySelector && el.querySelector('img') ? el.querySelector('img').alt : '')).slice(0, 80); }
  function labelNear(el) {
    var t = [];
    var lab = el.id && el.ownerDocument.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (lab) t.push(lab.textContent);
    var wrap = el.closest('label'); if (wrap) t.push(wrap.textContent);
    var tr = el.closest('tr'); if (tr) { var th = tr.querySelector('th'); if (th) t.push(th.textContent); }
    var td = el.closest('td,dd,li,div'); if (td) { var p = td.previousElementSibling; if (p) t.push(p.textContent); }
    if (!norm(t.join(' '))) {
      /* no label next to it: climb a few boxes up and take the first <label> there, but only while that box holds no other field */
      for (var p2 = el.parentElement, k2 = 0; p2 && k2 < 6; p2 = p2.parentElement, k2++) {
        var others = Array.prototype.filter.call(p2.querySelectorAll('input,select,textarea,ng-select'), function (x) { return x !== el && !el.contains(x) && !x.contains(el) && x.type !== 'hidden'; });
        if (others.length) break;
        var lb = Array.prototype.filter.call(p2.querySelectorAll('label,legend,.label,.form-label'), function (x) { return !x.contains(el) && norm(x.textContent); })[0];
        if (lb) { t.push(lb.textContent); break; }
      }
    }
    t.push(el.getAttribute('title') || '', el.getAttribute('placeholder') || '', el.name || '');
    if (isCombo(el)) { var ph = el.querySelector('.ng-placeholder'); if (ph) t.push(ph.textContent); }
    return norm(t.join(' ')).slice(0, 80);
  }
  /* Angular "ng-select" drop-downs (epassport.gov.bd and many new sites): one field, options appear only when it is opened */
  function isCombo(el) { return !!el && el.nodeType === 1 && (el.tagName === 'NG-SELECT' || (el.classList && el.classList.contains('ng-select') && !el.closest('ng-select:not(.ng-select)'))); }
  function comboOf(el) { var c = el.closest && el.closest('ng-select'); return c || null; }
  function comboValue(c) { return norm(Array.prototype.map.call(c.querySelectorAll('.ng-value-label,.ng-value'), function (x) { return x.innerText; }).slice(0, 1).join('')); }
  function comboDisabled(c) { return c.classList.contains('ng-select-disabled') || !!(c.querySelector('input') && c.querySelector('input').disabled); }
  function comboOpen(c) {
    var box = c.querySelector('.ng-select-container') || c;
    box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    var panel = c.querySelector('ng-dropdown-panel') || c.ownerDocument.querySelector('ng-dropdown-panel');
    return panel ? Array.prototype.filter.call(panel.querySelectorAll('.ng-option'), function (o) { return !o.classList.contains('ng-option-disabled'); }) : [];
  }
  function comboClose(c) {
    var inp = c.querySelector('input'); var t = inp || c;
    t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
  }
  /* which option is meant? exact name, known other names (South Korea = "KOREA, REPUBLIC OF"), then whole words. -2 = more than one fits */
  var ALIAS = [
    [/^(south korea|republic of korea|korea|korea south|rok|s korea|대한민국|한국|দক্ষিণ কোরিয়া|কোরিয়া)$/, /^(korea,? republic of|republic of korea|korea \(south\)|south korea)/i],
    [/^(bangladesh|বাংলাদেশ|bd)$/, /^bangladesh$/i],
    [/^(male|m|পুরুষ|ছেলে)$/, /^male$/i], [/^(female|f|মহিলা|নারী)$/, /^female$/i],
    [/^(islam|muslim|ইসলাম|মুসলিম)$/, /^islam$/i]
  ];
  function nk(s) { return norm(s).toLowerCase().replace(/[^a-z0-9\u0980-\u09ff\uac00-\ud7a3+ ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function bestOption(texts, value) {
    var v = nk(value); if (!v) return -1;
    for (var a = 0; a < ALIAS.length; a++) if (ALIAS[a][0].test(v)) { for (var q = 0; q < texts.length; q++) if (ALIAS[a][1].test(norm(texts[q]))) return q; }
    for (var e = 0; e < texts.length; e++) if (nk(texts[e]) === v) return e;
    var vt = v.split(' '), c1 = [];
    texts.forEach(function (o, i) { var ot = nk(o).split(' '); if (vt.every(function (t) { return ot.indexOf(t) >= 0; })) c1.push(i); });
    if (c1.length === 1) return c1[0];
    if (c1.length > 1) { c1.sort(function (x, y) { return texts[x].length - texts[y].length; }); return texts[c1[0]].length < texts[c1[1]].length ? c1[0] : -2; }
    var c2 = [];
    texts.forEach(function (o, i) { var ot = nk(o).split(' ').filter(Boolean); if (ot.length && ot.every(function (t) { return vt.indexOf(t) >= 0; })) c2.push(i); });
    if (c2.length === 1) return c2[0];
    return c2.length > 1 ? -2 : -1;
  }
  var FORBID = /로그아웃|logout|삭제|탈퇴|결제|카드\s*번호|납부하기/i;
  /* is this element really tappable right now (not hidden under a dark layer / pop-up sheet)? */
  function onTop(el) {
    var r = el.getBoundingClientRect(), W = el.ownerDocument.defaultView;
    if (r.bottom <= 0 || r.top >= W.innerHeight || r.right <= 0 || r.left >= W.innerWidth) return null; /* off screen: unknown */
    var x = Math.min(Math.max(r.left + r.width / 2, 1), W.innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), W.innerHeight - 1);
    var hit = el.ownerDocument.elementFromPoint(x, y);
    return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
  }
  function pointer(el) { try { return el.ownerDocument.defaultView.getComputedStyle(el).cursor === 'pointer'; } catch (e) { return false; } }
  /* buttons, links, and also plain boxes that the site made tappable with code (icons on 홈택스, WebSquare …) */
  function clickables() {
    var seen = [], r = [];
    var SEL = 'a[href],a[onclick],button,input[type=button],input[type=submit],input[type=image],[onclick],[role=button],[role=tab],[role=menuitem],[role=link],[role=option],[tabindex],li,label,div,span,img';
    all(SEL).forEach(function (el) {
      if (seen.indexOf(el) >= 0 || !visible(el)) return;
      var tag = el.tagName, plain = /^(LI|LABEL|DIV|SPAN|IMG)$/.test(tag) && !el.hasAttribute('onclick') && !el.hasAttribute('role') && !el.hasAttribute('tabindex');
      if (plain) {
        if (!pointer(el)) return;
        /* keep only the outermost tappable box, not every piece inside it */
        var par = el.parentElement; if (par && pointer(par) && (par.innerText || '').trim().length <= 40) return;
        if ((el.innerText || '').trim().length > 40) return;
      }
      var t = textOf(el); if (!t) return;
      seen.push(el);
      var top = onTop(el);
      r.push({ el: el, t: t, rank: top === true ? 0 : top === null ? 1 : 2 });
    });
    /* drop items inside another item with the same text (a > span …) */
    r = r.filter(function (c) { return !r.some(function (o) { return o !== c && o.el.contains(c.el) && o.t === c.t; }); });
    /* covered items (rank 2) only if nothing is on top at all */
    var anyTop = r.some(function (c) { return c.rank === 0; });
    if (anyTop) r = r.filter(function (c) { return c.rank !== 2; });
    r.sort(function (a, b) { return a.rank - b.rank; });
    return r;
  }
  function tap(el) {
    try { el.scrollIntoView({ block: 'center' }); } catch (e) { }
    var r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, view: el.ownerDocument.defaultView, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    try { el.dispatchEvent(new PointerEvent('pointerdown', o)); } catch (e) { }
    el.dispatchEvent(new MouseEvent('mousedown', o));
    try { el.dispatchEvent(new PointerEvent('pointerup', o)); } catch (e) { }
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.click();
  }
  function fields() {
    var out = [];
    all('input,select,textarea,ng-select').forEach(function (i) {
      if (i.tagName === 'NG-SELECT') { if (visible(i) && out.indexOf(i) < 0) out.push(i); return; }
      if (comboOf(i)) return;
      if (visible(i) && !/^(hidden|password|file|button|submit|image)$/i.test(i.type)) out.push(i);
    });
    return out;
  }
  function out(o) { return JSON.stringify(o); }

  if (A.cmd === 'outline') {
    var cl = clickables().slice(0, 150);
    var fs = fields().slice(0, 60).map(function (f, i) {
      if (isCombo(f)) {
        var oc = { i: i, tag: 'select', type: 'combo', label: labelNear(f), filled: !!comboValue(f), disabled: comboDisabled(f) };
        if (!oc.filled && !oc.disabled) { var op0 = comboOpen(f).map(function (x) { return norm(x.innerText).slice(0, 30); }); comboClose(f); oc.options = op0.slice(0, 15); if (op0.length > 15) oc.options.push('… ' + op0.length + ' options'); }
        return oc;
      }
      var o = { i: i, tag: f.tagName.toLowerCase(), type: f.type || '', label: labelNear(f) };
      if (f.tagName === 'SELECT') o.options = Array.prototype.slice.call(f.options, 0, 15).map(function (x) { return norm(x.text).slice(0, 30); });
      if (/radio|checkbox/.test(f.type)) { o.checked = !!f.checked; o.label = norm(((f.closest('label') || {}).textContent || '') + ' ' + labelNear(f)).slice(0, 80); }
      else o.filled = !!f.value;
      return o;
    });
    var body = docs().map(function (d) { return d.body ? d.body.innerText : ''; }).join('\n');
    return out({ outline: { host: location.hostname, path: location.pathname, title: document.title.slice(0, 80),
      headings: all('h1,h2,h3,h4,.title,.tit').filter(visible).slice(0, 15).map(textOf),
      text: norm(body).slice(0, 600),
      links: cl.map(function (c, i) { return { i: i, tag: c.el.tagName.toLowerCase(), t: c.t }; }), inputs: fs,
      hasPassword: all('input[type=password]').some(visible) } });
  }
  /* J4 — a report must explain itself. A compact, safe picture of the page at the moment the app
     stops: field labels + types, button texts, and the site's own visible error lines. A typed value
     is NEVER read: passwords are not listed at all, and e-mail addresses / long digit runs are masked
     even inside a label or an error line. */
  function scrub(s) {
    return norm(s)
      .replace(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>')
      .replace(/\b\d{6,}\b/g, '<num>')
      .slice(0, 160);
  }
  if (A.cmd === 'seen') {
    var sfields = fields().slice(0, 60).map(function (f) {
      if (isCombo(f)) return { tag: 'ng-select', type: 'combo', label: scrub(labelNear(f)), disabled: comboDisabled(f) };
      return { tag: f.tagName.toLowerCase(), type: (f.type || ''), label: scrub(labelNear(f)), filled: !!f.value };
    });
    var sbuttons = [];
    clickables().slice(0, 80).forEach(function (c) { var t = scrub(c.t); if (t && sbuttons.indexOf(t) < 0) sbuttons.push(t); });
    var serrors = [];
    all('[role=alert],[aria-live=polite],[aria-live=assertive],.error,.error-message,.error-msg,.invalid-feedback,.text-danger,.alert,.alert-danger,.alert-warning,.help-block,mat-error,.ng-invalid-feedback,.form-error,.field-error,small.error,span.error').forEach(function (e) {
      if (!visible(e)) return;
      var t = scrub(e.innerText || e.textContent || '');
      if (t.length > 2 && t.length < 160 && serrors.indexOf(t) < 0) serrors.push(t);
    });
    /* many portals (Angular reactive forms included) show the error as plain text, not in an .error box —
       keep any short visible line that reads like the site complaining, so the reason is never lost */
    var ETXT = /invalid|already|exist|required|must\s|error|not\s+(match|valid|found|available)|failed|wrong|incorrect|cannot|unable|re-?enter|try\s+again|too\s+(short|long)|at\s+least|ভুল|নয়|আগেই|আছে|ব্যর্থ|সঠিক/i;
    docs().map(function (d) { return d.body ? d.body.innerText : ''; }).join('\n').split('\n').forEach(function (line) {
      var t = scrub(line);
      if (t.length > 4 && t.length < 160 && ETXT.test(t) && serrors.indexOf(t) < 0) serrors.push(t);
    });
    return out({ seen: {
      host: location.hostname, path: location.pathname, title: document.title.slice(0, 80),
      fields: sfields, buttons: sbuttons, errors: serrors.slice(0, 12),
      hasPassword: all('input[type=password]').some(visible)
    } });
  }
  /* identity check (간편인증): the person chooses the app; the app only shows the choices and fills the form */
  function bodyText() { return docs().map(function (d) { return d.body ? d.body.innerText : ''; }).join('\n'); }
  var APP_RE = /^(카카오\s*톡|카카오톡|통신사\s*PASS|PASS|네이버|NAVER|토스|toss|삼성\s*패스|페이코|PAYCO|국민\s*인증서|KB\s*국민|신한\s*인증서|하나\s*인증서|우리\s*인증서|NH\s*인증서|IBK\s*인증서|카카오\s*뱅크|뱅크\s*샐러드|드림\s*인증|농협|신한|하나|우리|KB|Kakao\s*Talk|금융\s*인증서|공동\s*인증서)$/i;
  if (A.cmd === 'authapps') {
    if (!/민간\s*인증서|간편\s*인증|인증\s*수단|인증서\s*선택/.test(bodyText())) return out({ ok: false });
    var names = [];
    clickables().forEach(function (c) { if (c.rank !== 2 && APP_RE.test(c.t) && names.indexOf(c.t) < 0) names.push(c.t); });
    return out({ ok: names.length >= 2, apps: names });
  }
  if (A.cmd === 'pickapp') {
    var hit = clickables().filter(function (c) { return c.rank !== 2 && c.t === A.value; })[0];
    if (!hit) return out({ ok: false });
    tap(hit.el); return out({ ok: true, t: hit.t });
  }
  function inputsBy(re) { return fields().filter(function (f) { return !isCombo(f) && !/radio|checkbox/.test(f.type) && f.tagName !== 'SELECT' && re.test(labelNear(f)); }); }
  var REQ_RE = /^(인증\s*요청(하기)?|요청\s*하기|인증\s*하기|간편\s*인증\s*요청|확인\s*요청|인증\s*요청\s*보내기)$/;
  var DONE_RE = /^(인증\s*완료|완료|확인|다음|로그인)$/;
  if (A.cmd === 'authform') {
    var n = inputsBy(/이름|성명|name/i).length, b = inputsBy(/생년\s*월일|birth/i).length, ph = inputsBy(/휴대\s*(폰|전화)|전화\s*번호|phone/i).length;
    var req = clickables().filter(function (c) { return c.rank !== 2 && REQ_RE.test(c.t); })[0];
    return out({ ok: (n + b + ph) >= 2 && !!req, name: n > 0, birth: b > 0, phone: ph > 0 });
  }
  function setv(el, v) {
    var W = el.ownerDocument.defaultView, proto = el.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement.prototype : W.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    ['input', 'change', 'keyup', 'blur'].forEach(function (e) { el.dispatchEvent(new Event(e, { bubbles: true })); });
  }
  if (A.cmd === 'authsubmit') {
    var v = A.value || {}, mob = String(v.mob || '').replace(/\D/g, ''), dob = String(v.dob || '').replace(/\D/g, '');
    inputsBy(/이름|성명|name/i).forEach(function (i) { setv(i, v.name || ''); });
    inputsBy(/생년\s*월일|birth/i).forEach(function (i) { setv(i, +i.maxLength === 6 ? dob.slice(2) : dob); });
    var phs = inputsBy(/휴대\s*(폰|전화)|전화\s*번호|phone/i);
    if (phs.length === 1) setv(phs[0], mob);
    else if (phs.length >= 3 && mob.length === 11) { setv(phs[0], mob.slice(0, 3)); setv(phs[1], mob.slice(3, 7)); setv(phs[2], mob.slice(7)); }
    else if (phs.length === 2 && mob.length === 11) { setv(phs[0], mob.slice(3, 7)); setv(phs[1], mob.slice(7)); }
    fields().filter(function (f) { return f.tagName === 'SELECT' && /휴대|전화|phone/.test(labelNear(f)); }).forEach(function (s0) { for (var k = 0; k < s0.options.length; k++) if (s0.options[k].text.trim() === mob.slice(0, 3)) { s0.value = s0.options[k].value; s0.dispatchEvent(new Event('change', { bubbles: true })); } });
    /* terms: tick "전체 동의" or every required agreement box */
    var boxes = all('input[type=checkbox]').filter(function (c) { return !c.disabled; });
    var allBox = boxes.filter(function (c) { return /전체|모두/.test(labelNear(c)); })[0];
    if (allBox && !allBox.checked) allBox.click();
    boxes.forEach(function (c) { if (!c.checked && /동의|약관|개인정보|이용/.test(labelNear(c)) && !/미동의|선택\s*\)/.test(labelNear(c))) c.click(); });
    var rq = clickables().filter(function (c) { return c.rank !== 2 && REQ_RE.test(c.t); })[0];
    if (!rq) return out({ ok: false });
    tap(rq.el); return out({ ok: true, t: rq.t });
  }
  if (A.cmd === 'authdone') {
    var dn = clickables().filter(function (c) { return c.rank !== 2 && /^(인증\s*완료|인증\s*확인|확인\s*완료)$/.test(c.t); })[0]
          || clickables().filter(function (c) { return c.rank !== 2 && DONE_RE.test(c.t); })[0];
    if (!dn) return out({ ok: false });
    tap(dn.el); return out({ ok: true, t: dn.t });
  }
  /* the form the site is asking for, so the app can ask the same questions on its own Bengali screen */
  if (A.cmd === 'formfields') {
    var fs2 = fields().map(function (f, i) {
      if (isCombo(f)) {
        var lc = []; labelNear(f).split(' ').forEach(function (w) { if (w && lc.indexOf(w) < 0) lc.push(w); });
        var oc2 = { i: i, tag: 'select', type: 'combo', label: lc.join(' '), max: 0, filled: !!comboValue(f) || comboDisabled(f) };
        if (!oc2.filled) { oc2.options = comboOpen(f).slice(0, 300).map(function (x) { return norm(x.innerText).slice(0, 60); }); comboClose(f); oc2.sel = -1; }
        return oc2;
      }
      var lw = []; labelNear(f).split(' ').forEach(function (w) { if (w && lw.indexOf(w) < 0) lw.push(w); });
      var o = { i: i, tag: f.tagName.toLowerCase(), type: (f.type || '').toLowerCase(), label: lw.join(' '), max: f.maxLength > 0 ? f.maxLength : 0 };
      if (f.tagName === 'SELECT') { o.options = Array.prototype.slice.call(f.options, 0, 40).map(function (x) { return norm(x.text).slice(0, 40); }); o.sel = f.selectedIndex; o.filled = f.selectedIndex > 0 && !/선택|select/i.test(norm((f.options[f.selectedIndex] || {}).text)); }
      else if (/radio|checkbox/.test(o.type)) { o.checked = !!f.checked; o.name = f.name || ''; o.filled = true; }
      else o.filled = !!String(f.value || '').trim();
      return o;
    });
    return out({ fields: fs2, host: location.hostname });
  }
  /* "I don't know": follow the site's own 'find it' link (수험번호 찾기, 아이디 찾기 …) */
  if (A.cmd === 'findlink') {
    var fl = clickables().filter(function (c) { return c.rank !== 2 && /찾기|확인\s*방법|모르|분실/.test(c.t) && !/비밀번호/.test(c.t); })[0];
    if (!fl) return out({ ok: false });
    tap(fl.el); return out({ ok: true, t: fl.t });
  }
  if (A.cmd === 'click') {
    var c = clickables()[A.i];
    if (!c) return out({ ok: false, why: 'missing' });
    if (FORBID.test(c.t)) return out({ ok: false, why: 'forbidden', t: c.t });
    tap(c.el);
    return out({ ok: true, t: c.t });
  }
  if (A.cmd === 'choose') {
    var f = fields()[A.i]; if (!f) return out({ ok: false });
    var v = norm(A.value);
    if (isCombo(f)) return out(chooseCombo(f, v));
    if (f.tagName === 'SELECT') {
      var st = Array.prototype.map.call(f.options, function (x) { return norm(x.text); });
      var k = bestOption(st, v);
      if (k >= 0) { f.value = f.options[k].value; f.dispatchEvent(new Event('change', { bubbles: true })); return out({ ok: true, t: st[k] }); }
      return out({ ok: false, why: k === -2 ? 'ambiguous' : 'nomatch' });
    }
    if (/radio|checkbox/.test(f.type)) { if (!f.checked) f.click(); return out({ ok: true }); }
    return out({ ok: false });
  }
  /* plan: [{radio:re} | {choose:labelRe, value} | {text:labelRe, value} | {click:textRe}] — every step is skipped if already done; stops at the first one that cannot be done yet */
  function fieldByLabel(re) { var R = new RegExp(re, 'i'); return fields().filter(function (f) { return !/radio|checkbox/.test(f.type || '') && R.test(labelNear(f)); })[0]; }
  if (A.cmd === 'plan') {
    var res = [], ops = A.ops || [];
    for (var pi = 0; pi < ops.length; pi++) {
      var op = ops[pi];
      if (op.radio) {
        var RR = new RegExp(op.radio, 'i');
        var rb = fields().filter(function (f) { return /radio|checkbox/.test(f.type || '') && RR.test(norm(((f.closest('label') || {}).textContent || '') + ' ' + labelNear(f))); })[0];
        if (!rb) return out({ ok: false, at: pi, why: 'no radio', res: res });
        if (!rb.checked) rb.click(); res.push('radio'); continue;
      }
      if (op.choose) {
        var cf = fieldByLabel(op.choose); if (!cf) return out({ ok: false, at: pi, why: 'no field', res: res });
        if (isCombo(cf)) { if (comboValue(cf)) { res.push('had'); continue; } var cr = chooseCombo(cf, op.value); if (!cr.ok) return out({ ok: false, at: pi, why: cr.why, res: res }); res.push(cr.t); continue; }
        if (cf.tagName === 'SELECT') { var sto = Array.prototype.map.call(cf.options, function (x) { return norm(x.text); }), sk = bestOption(sto, op.value); if (sk < 0) return out({ ok: false, at: pi, why: 'nomatch', res: res }); cf.value = cf.options[sk].value; cf.dispatchEvent(new Event('change', { bubbles: true })); res.push(sto[sk]); continue; }
        return out({ ok: false, at: pi, why: 'not a list', res: res });
      }
      if (op.text) {
        var tf0 = fieldByLabel(op.text); if (!tf0 || isCombo(tf0)) return out({ ok: false, at: pi, why: 'no box', res: res });
        if (!String(tf0.value || '').trim()) { if (!op.value) return out({ ok: false, at: pi, why: 'no value', res: res }); setv(tf0, String(op.value)); }
        res.push('text'); continue;
      }
      if (op.click) {
        var RC = new RegExp(op.click, 'i'), ck = clickables().filter(function (c) { return c.rank !== 2 && RC.test(c.t); })[0];
        if (!ck || FORBID.test(ck.t)) return out({ ok: false, at: pi, why: 'no button', res: res });
        tap(ck.el); res.push('click ' + ck.t); continue;
      }
    }
    return out({ ok: true, res: res });
  }
  function chooseCombo(c, v) {
    if (comboDisabled(c)) return { ok: false, why: 'disabled' };
    var opts = comboOpen(c), texts = opts.map(function (x) { return norm(x.innerText); });
    var k = bestOption(texts, v);
    if (k < 0) { comboClose(c); return { ok: false, why: k === -2 ? 'ambiguous' : (texts.length ? 'nomatch' : 'nooptions'), options: texts.slice(0, 20) }; }
    opts[k].click();
    if (!comboValue(c)) { comboClose(c); return { ok: false, why: 'notset' }; }
    return { ok: true, t: texts[k] };
  }
  if (A.cmd === 'text') {
    var tf = fields()[A.i];
    if (tf && isCombo(tf)) return out(chooseCombo(tf, norm(A.value)));
    if (!tf || /radio|checkbox/.test(tf.type) || tf.tagName === 'SELECT') return out({ ok: false });
    var W = tf.ownerDocument.defaultView, proto = tf.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement.prototype : W.HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    var v = String(A.value || '');
    try { tf.focus(); } catch (e) { }
    setter.call(tf, '');
    /* type it one character at a time: masks and per-keystroke validators only see real typing */
    for (var n = 0; n < v.length; n++) {
      setter.call(tf, v.slice(0, n + 1));
      try { tf.dispatchEvent(new KeyboardEvent('keydown', { key: v.charAt(n), bubbles: true })); } catch (e) { }
      tf.dispatchEvent(new Event('input', { bubbles: true }));
      try { tf.dispatchEvent(new KeyboardEvent('keyup', { key: v.charAt(n), bubbles: true })); } catch (e) { }
    }
    setter.call(tf, v);
    /* blur LAST: an Angular reactive form with updateOn:'blur' commits the value only then, and without
       it the site keeps saying the box is empty/invalid while the value looks fine on screen */
    ['input', 'change', 'keyup', 'blur'].forEach(function (e) { tf.dispatchEvent(new Event(e, { bubbles: true })); });
    return out({ ok: true, got: String(tf.value || '') });
  }
  return out({ ok: false });
})();
