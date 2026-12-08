/* Finds any in-page pop-up box on any website (jQuery UI, Bootstrap, SweetAlert, layer pop-ups, custom boxes),
   so the app can show its message on the app's own screen and press its button.
   In:  window.__PW = {cmd:'scan'} | {cmd:'press', i:<button index>} | {cmd:'press', role:'ok'|'cancel'|'close'} | {cmd:'sweep'} | {cmd:'isad'}
   sweep: closes every advert / notice box on the page (ticks "오늘 하루 보지 않기" first), hides leftovers and dark backdrops.
   isad: is this whole page (a pop-up window) just an advert / notice?
   Out: JSON {found:false} | {found:true, kind:'alert'|'confirm'|'notice', text, buttons:[label...]} | {pressed:true} */
(function () {
  'use strict';
  var IN = window.__PW || { cmd: 'scan' };
  var OK = /^(확인|예|네|OK|Ok|ok|Yes|YES|동의|계속|확인하기|닫고 계속)$/;
  var CANCEL = /^(취소|아니오|아니요|No|NO|Cancel|CANCEL)$/;
  var CLOSE = /^(닫기|창닫기|Close|CLOSE|close|×|✕|X|x)$/;
  var NOTICE = /오늘\s*하루|다시\s*(보지|열지)|열지\s*않|보지\s*않기|일주일간|팝업\s*닫기|하루\s*동안|그만\s*보기/;
  var CLOSEISH = /close|clse|btn_?x|btnx|닫기|창닫기|hide|layer_?off|pop_?off/i;
  var IDENTITY = /본인\s*인증|휴대폰\s*인증|인증번호|간편\s*인증|공동\s*인증|금융\s*인증|PASS|아이핀|i-?PIN|로그인|비밀번호|약관|동의/i;

  function docs() {
    var out = [document];
    try {
      Array.prototype.forEach.call(document.querySelectorAll('iframe,frame'), function (f) {
        try { if (f.contentDocument && f.contentDocument.body) out.push(f.contentDocument); } catch (e) { }
      });
    } catch (e) { }
    return out;
  }
  function visible(e, small) {
    if (!e || !e.getBoundingClientRect) return false;
    var r = e.getBoundingClientRect();
    if (small ? (r.width < 4 || r.height < 4) : (r.width < 60 || r.height < 30)) return false;
    var w = e.ownerDocument.defaultView, s = w.getComputedStyle(e);
    if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false;
    var p = e;
    while (p && p.nodeType === 1) { var ps = w.getComputedStyle(p); if (ps.display === 'none' || ps.visibility === 'hidden') return false; p = p.parentElement; }
    return r.bottom > 0 && r.right > 0;
  }
  function closeish(b) {
    var img = b.tagName === 'IMG' ? b : b.querySelector && b.querySelector('img');
    var bits = [b.className, b.id, b.getAttribute('onclick'), b.getAttribute('href'), b.title, b.getAttribute('aria-label'), img && img.alt, img && img.getAttribute('src')].join(' ');
    return CLOSEISH.test(String(bits));
  }
  function label(b) {
    var l = ((b.innerText || b.value || b.title || b.getAttribute('aria-label') || '') + '').replace(/\s+/g, ' ').trim();
    if (!l && b.tagName === 'IMG') l = (b.alt || '').trim();
    if (!l && b.querySelector) { var im = b.querySelector('img'); if (im) l = (im.alt || '').trim(); }
    if (!l && closeish(b)) l = '닫기';
    return l;
  }
  function buttonsOf(box) {
    return Array.prototype.filter.call(box.querySelectorAll('button,a,input[type=button],input[type=submit],input[type=image],[role=button],.btn,span[onclick],img[onclick],div[onclick],i[onclick],[class*=close],[id*=close],[class*=Close],[id*=Close]'), function (b) {
      if (!visible(b, true)) return false;
      var l = label(b);
      return l.length > 0 && l.length <= 20;
    });
  }
  var SEL = '[role=dialog],[role=alertdialog],[aria-modal=true],.ui-dialog,.modal,.swal2-popup,.sweet-alert,.layer_pop,.layerPop,.layer-pop,.layer_popup,.layerPopup,.layer-popup,.pop_wrap,.popWrap,.pop-wrap,.popup,.popLayer,.pop_layer,.alert_wrap,.alertWrap,.dialog,.lay_pop,.layer,.mPop,.modal-dialog,.bpopup,#popup,[id*=popup],[id*=Popup],[id*=layer],[class*=Popup],[class*=popup_]';
  function candidates(d) {
    var list = [];
    try { list = Array.prototype.slice.call(d.querySelectorAll(SEL)); } catch (e) { }
    /* plain boxes: fixed/absolute, high z-index, near the middle of the screen */
    var W = d.defaultView;
    if (d.elementFromPoint) {
      for (var gx = 1; gx <= 3; gx++) for (var gy = 1; gy <= 4; gy++) {
        var pt = d.elementFromPoint(W.innerWidth * gx / 4, W.innerHeight * gy / 5);
        for (var p = pt; p && p !== d.body && p.nodeType === 1; p = p.parentElement) {
          var s = W.getComputedStyle(p);
          if ((s.position === 'fixed' || s.position === 'absolute') && (+s.zIndex || 0) >= 50) { if (list.indexOf(p) < 0) list.push(p); break; }
        }
      }
    }
    return list.filter(function (e) {
      if (!visible(e) || e === d.body || e === d.documentElement) return false;
      var t = (e.innerText || '').replace(/\s+/g, ' ').trim();
      var isNotice = NOTICE.test(t) || buttonsOf(e).some(function (b) { return NOTICE.test(label(b)) || closeish(b); });
      if (t.length > 900 && !isNotice) return false;
      if (t.length < 2 && !isNotice && !e.querySelector('img')) return false;
      var r = e.getBoundingClientRect();
      if (r.height > W.innerHeight * 1.6) return false;
      return buttonsOf(e).length > 0 || (NOTICE.test(t) && !IDENTITY.test(t));
    });
  }
  function find() {
    var best = null;
    docs().forEach(function (d) {
      candidates(d).forEach(function (e) {
        /* prefer the innermost box that still holds the buttons, topmost by z-index */
        var z = 0; for (var p = e; p && p.nodeType === 1; p = p.parentElement) { var zz = +d.defaultView.getComputedStyle(p).zIndex || 0; if (zz > z) z = zz; }
        var len = (e.innerText || '').length;
        if (!best || z > best.z || (z === best.z && len < best.len && best.el.contains(e))) best = { el: e, z: z, len: len };
      });
    });
    return best && best.el;
  }
  function describe(box) {
    var bs = buttonsOf(box), labels = bs.map(function (b) { return label(b) || b.alt || ''; });
    var text = '';
    try {
      var cl = box.cloneNode(true);
      Array.prototype.forEach.call(cl.querySelectorAll('button,a,input,[role=button],.btn,label,script,style'), function (x) { x.remove(); });
      box.appendChild(cl); cl.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:visible';
      text = cl.innerText || cl.textContent || ''; cl.remove();
    } catch (e) { text = box.innerText || ''; }
    text = text.replace(/\s+/g, ' ').trim();
    text = text.replace(/\s+/g, ' ').replace(/^(HIKOREA|하이코리아|알림|안내|Alert|Notice)\s*/i, '').trim();
    var hasOk = labels.some(function (l) { return OK.test(l); }), hasCancel = labels.some(function (l) { return CANCEL.test(l); });
    var adv = NOTICE.test(box.innerText || '') || labels.some(function (l) { return NOTICE.test(l); }) || (!hasOk && !hasCancel && bs.some(closeish) && !IDENTITY.test(box.innerText || ''));
    var kind = adv ? 'notice' : hasOk && hasCancel ? 'confirm' : 'alert';
    return { bs: bs, labels: labels, text: text.slice(0, 400), kind: kind };
  }
  function press(box, role, i) {
    var d = describe(box), b = null;
    if (d.kind === 'notice') { var c0 = Array.prototype.filter.call(box.querySelectorAll('input[type=checkbox]'), function (c) { var l = ((c.closest('label') || c.parentElement || {}).innerText || '') + ' ' + (c.nextSibling && c.nextSibling.textContent || ''); return NOTICE.test(l); })[0]; if (c0 && !c0.checked) c0.click(); }
    if (typeof i === 'number') b = d.bs[i];
    if (!b && role === 'cancel') b = d.bs.filter(function (x) { return CANCEL.test(label(x)); })[0];
    if (!b && (role === 'close' || role === 'cancel')) {
      if (d.kind === 'notice') {
        var chk = Array.prototype.filter.call(box.querySelectorAll('input[type=checkbox]'), function (c) { var l = (c.closest('label') || c.parentElement || {}).innerText || ''; return NOTICE.test(l); })[0];
        if (chk && !chk.checked) chk.click();
      }
      b = d.bs.filter(function (x) { return NOTICE.test(label(x)); })[0] || d.bs.filter(function (x) { return CLOSE.test(label(x)) || closeish(x); })[0];
    }
    if (!b && role !== 'cancel') b = d.bs.filter(function (x) { return OK.test(label(x)); })[0] || d.bs.filter(function (x) { return CLOSE.test(label(x)); })[0];
    if (!b) b = d.bs[d.bs.length - 1];
    if (!b) return false;
    b.click();
    return true;
  }

  function hideBackdrops() {
    var n = 0;
    docs().forEach(function (d) {
      var W = d.defaultView;
      Array.prototype.forEach.call(d.querySelectorAll('.dim,.dimmed,.mask,.overlay,.modal-backdrop,.layer_bg,.layerBg,.bg_layer,.pop_bg,.popBg,[class*=dimm],[id*=dimm],[class*=mask],[id*=mask]'), function (e) {
        var s = W.getComputedStyle(e), r = e.getBoundingClientRect();
        if ((s.position === 'fixed' || s.position === 'absolute') && r.width >= W.innerWidth * 0.8 && r.height >= W.innerHeight * 0.6 && (e.innerText || '').trim().length < 20) { e.style.setProperty('display', 'none', 'important'); n++; }
      });
    });
    return n;
  }
  if (IN.cmd === 'sweep') {
    var closed = 0, hidden = 0, done = [];
    for (var round = 0; round < 3; round++) {
      var acted = false;
      docs().forEach(function (d) {
        candidates(d).forEach(function (k) {
          if (done.indexOf(k) >= 0 || !visible(k)) return;
          if (describe(k).kind !== 'notice') return;
          done.push(k); acted = true;
          if (press(k, 'close')) closed++;
          if (visible(k)) { k.style.setProperty('display', 'none', 'important'); hidden++; }
        });
      });
      if (!acted) break;
    }
    if (closed || hidden) hidden += hideBackdrops();
    return JSON.stringify({ closed: closed, hidden: hidden });
  }
  if (IN.cmd === 'isad') {
    var body = docs().map(function (d) { return d.body ? d.body.innerText : ''; }).join(' ').replace(/\s+/g, ' ').trim();
    var forms = 0; docs().forEach(function (d) { forms += Array.prototype.filter.call(d.querySelectorAll('input[type=text],input[type=tel],input[type=password],input:not([type]),select'), function (i) { return visible(i, true); }).length; });
    var imgs = 0; docs().forEach(function (d) { imgs += Array.prototype.filter.call(d.querySelectorAll('img'), function (i) { return visible(i); }).length; });
    var ad = !IDENTITY.test(body) && forms === 0 && (NOTICE.test(body) || /팝업|공지|안내|이벤트|알림|홍보|event|notice|popup/i.test(document.title + ' ' + location.href) || (body.length < 400 && imgs > 0));
    if (ad) { var cb = Array.prototype.filter.call(document.querySelectorAll('input[type=checkbox]'), function (c) { return NOTICE.test(((c.closest('label') || c.parentElement || {}).innerText || '') + ' ' + (c.nextSibling && c.nextSibling.textContent || '')); })[0]; if (cb && !cb.checked) cb.click(); }
    return JSON.stringify({ ad: ad, len: body.length, forms: forms });
  }
  var box = find();
  if (IN.cmd === 'press') {
    if (!box) return JSON.stringify({ pressed: false });
    return JSON.stringify({ pressed: press(box, IN.role, IN.i) });
  }
  if (!box) return JSON.stringify({ found: false });
  var info = describe(box);
  if (info.kind === 'notice') { press(box, 'close'); return JSON.stringify({ found: true, kind: 'notice', text: info.text, closed: true }); }
  return JSON.stringify({ found: true, kind: info.kind, text: info.text, buttons: info.labels });
})();
