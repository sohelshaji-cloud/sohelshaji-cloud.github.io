/* Generic autopilot hands for any government site (홈택스, TOPIK, HiKorea signup …).
   Input: window.__AG = {cmd:'outline'|'click'|'choose'|'text', i, value}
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
    t.push(el.getAttribute('title') || '', el.getAttribute('placeholder') || '', el.name || '');
    return norm(t.join(' ')).slice(0, 80);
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
    return all('input,select,textarea').filter(function (i) { return visible(i) && !/^(hidden|password|file|button|submit|image)$/i.test(i.type); });
  }
  function out(o) { return JSON.stringify(o); }

  if (A.cmd === 'outline') {
    var cl = clickables().slice(0, 150);
    var fs = fields().slice(0, 60).map(function (f, i) {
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
  /* identity check (간편인증): the PERSON chooses the app; the app only shows the choices and fills the form */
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
  function inputsBy(re) { return fields().filter(function (f) { return !/radio|checkbox/.test(f.type) && f.tagName !== 'SELECT' && re.test(labelNear(f)); }); }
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
    if (f.tagName === 'SELECT') {
      for (var k = 0; k < f.options.length; k++) if (norm(f.options[k].text) === v || norm(f.options[k].text).indexOf(v) >= 0) { f.value = f.options[k].value; f.dispatchEvent(new Event('change', { bubbles: true })); return out({ ok: true }); }
      return out({ ok: false });
    }
    if (/radio|checkbox/.test(f.type)) { if (!f.checked) f.click(); return out({ ok: true }); }
    return out({ ok: false });
  }
  if (A.cmd === 'text') {
    var tf = fields()[A.i]; if (!tf || /radio|checkbox/.test(tf.type) || tf.tagName === 'SELECT') return out({ ok: false });
    var W = tf.ownerDocument.defaultView, proto = tf.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement.prototype : W.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(tf, String(A.value || ''));
    ['input', 'change', 'keyup'].forEach(function (e) { tf.dispatchEvent(new Event(e, { bubbles: true })); });
    return out({ ok: true });
  }
  return out({ ok: false });
})();
