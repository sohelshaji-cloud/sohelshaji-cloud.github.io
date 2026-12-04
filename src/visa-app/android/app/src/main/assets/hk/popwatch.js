/* Finds any in-page pop-up box on any website (jQuery UI, Bootstrap, SweetAlert, layer pop-ups, custom boxes),
   so the app can show its message on the app's own screen and press its button.
   In:  window.__PW = {cmd:'scan'} | {cmd:'press', i:<button index>} | {cmd:'press', role:'ok'|'cancel'|'close'}
   Out: JSON {found:false} | {found:true, kind:'alert'|'confirm'|'notice', text, buttons:[label...]} | {pressed:true} */
(function () {
  'use strict';
  var IN = window.__PW || { cmd: 'scan' };
  var OK = /^(확인|예|네|OK|Ok|ok|Yes|YES|동의|계속|확인하기|닫고 계속)$/;
  var CANCEL = /^(취소|아니오|아니요|No|NO|Cancel|CANCEL)$/;
  var CLOSE = /^(닫기|창닫기|Close|CLOSE|close|×|✕|X|x)$/;
  var NOTICE = /오늘\s*하루|다시\s*(보지|열지)|열지\s*않|보지\s*않기|일주일간|팝업\s*닫기/;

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
  function label(b) { return ((b.innerText || b.value || b.title || b.getAttribute('aria-label') || '') + '').replace(/\s+/g, ' ').trim(); }
  function buttonsOf(box) {
    return Array.prototype.filter.call(box.querySelectorAll('button,a,input[type=button],input[type=submit],[role=button],.btn,span[onclick],img[onclick]'), function (b) {
      if (!visible(b, true)) return false;
      var l = label(b) || (b.tagName === 'IMG' ? (b.alt || '') : '');
      return l.length > 0 && l.length <= 14;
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
      if (t.length < 2 || t.length > 900) return false;
      var r = e.getBoundingClientRect();
      if (r.height > W.innerHeight * 1.6) return false;
      return buttonsOf(e).length > 0;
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
    var kind = NOTICE.test(box.innerText || '') ? 'notice' : hasOk && hasCancel ? 'confirm' : 'alert';
    return { bs: bs, labels: labels, text: text.slice(0, 400), kind: kind };
  }
  function press(box, role, i) {
    var d = describe(box), b = null;
    if (typeof i === 'number') b = d.bs[i];
    if (!b && role === 'cancel') b = d.bs.filter(function (x) { return CANCEL.test(label(x)); })[0];
    if (!b && (role === 'close' || role === 'cancel')) {
      if (d.kind === 'notice') {
        var chk = Array.prototype.filter.call(box.querySelectorAll('input[type=checkbox]'), function (c) { var l = (c.closest('label') || c.parentElement || {}).innerText || ''; return NOTICE.test(l); })[0];
        if (chk && !chk.checked) chk.click();
      }
      b = d.bs.filter(function (x) { return CLOSE.test(label(x)) || /close|닫기/i.test(x.className + ' ' + (x.alt || '')); })[0];
    }
    if (!b && role !== 'cancel') b = d.bs.filter(function (x) { return OK.test(label(x)); })[0] || d.bs.filter(function (x) { return CLOSE.test(label(x)); })[0];
    if (!b) b = d.bs[d.bs.length - 1];
    if (!b) return false;
    b.click();
    return true;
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
