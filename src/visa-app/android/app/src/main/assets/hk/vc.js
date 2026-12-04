/* Visa check on HiKorea's official 체류만료일조회 page.
   Fills passport number, nationality and date of birth from the applicant's own data,
   leaves the 4-digit picture code (입력확인) to the person, and reads the result.
   Returns JSON: {type:'filled'|'waiting'|'result'|'notfound'|'other', date?, excerpt?} */
(function () {
  'use strict';
  var D = window.__HK_DATA || {};
  var NAT = { BANGLADESH: '방글라데시', NEPAL: '네팔', 'SRI LANKA': '스리랑카', VIETNAM: '베트남', INDONESIA: '인도네시아', PHILIPPINES: '필리핀', THAILAND: '타이', CAMBODIA: '캄보디아', MYANMAR: '미얀마', UZBEKISTAN: '우즈베키스탄', MONGOLIA: '몽골', PAKISTAN: '파키스탄', KYRGYZSTAN: '키르기스스탄', 'TIMOR-LESTE': '동티모르', LAOS: '라오스', CHINA: '중국', INDIA: '인도' };
  function setv(el, v) {
    var W = el.ownerDocument.defaultView;
    var proto = el.tagName === 'SELECT' ? W.HTMLSelectElement.prototype : W.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    ['input', 'change', 'keyup'].forEach(function (e) { el.dispatchEvent(new Event(e, { bubbles: true })); });
    el.style.outline = '3px solid #f2b705'; el.style.backgroundColor = '#fff8db';
  }
  function iso(s) {
    var m = String(s).match(/((?:19|20)\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/);
    if (!m) return null;
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  }
  var t = (document.body && document.body.innerText) || '';

  /* 0. site message box (jQuery UI dialog used by gfn_alert, not a real alert) */
  var box = Array.prototype.filter.call(document.querySelectorAll('.alert_con, .ui-dialog-content'), function (d) { return d.offsetParent && (d.innerText || '').trim(); })[0];
  if (box) {
    var m = box.innerText.replace(/\s+/g, ' ').trim();
    var dlg = box.closest('.ui-dialog');
    var ok = dlg && Array.prototype.filter.call(dlg.querySelectorAll('button,a'), function (b) { return /확인|닫기|close/i.test(b.innerText || b.title || ''); })[0];
    try { if (ok) ok.click(); else if (window.jQuery) window.jQuery(box).dialog('close'); } catch (e) { }
    var kind = /입력\s*번호|입력\s*확인|보안/.test(m) ? 'badcode' : /여권/.test(m) ? 'badpno' : /생년월일/.test(m) ? 'baddob' : /국가|국적/.test(m) ? 'badnat' : /일치|없습니다|존재/.test(m) ? 'notfound' : 'msg';
    return JSON.stringify({ type: kind === 'notfound' ? 'notfound' : 'error', kind: kind, msg: m.slice(0, 120) });
  }
  /* 1. result on the page */
  var hit = t.match(/체류\s*(?:기간\s*)?만료\s*일\s*(?:은|는|:|：)?[^0-9\n]{0,15}((?:19|20)\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2})/);
  if (hit && iso(hit[1])) {
    var i = t.indexOf(hit[0]);
    return JSON.stringify({ type: 'result', date: iso(hit[1]), excerpt: t.slice(Math.max(0, i - 40), i + 80).replace(/\s+/g, ' ') });
  }
  if (/조회\s*결과|결과\s*조회/.test(t) && /체류\s*만료/.test(t)) {
    var all = (t.match(/(?:19|20)\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}/g) || []).map(iso).filter(function (d) { return d && d !== D.dob && d > '2000-01-01'; });
    if (all.length) { all.sort(); return JSON.stringify({ type: 'result', date: all[all.length - 1], excerpt: '조회 결과' }); }
  }
  if (/일치하는\s*(?:정보|자료|내역)|조회된?\s*(?:결과|정보|내역)가?\s*없|존재하지\s*않/.test(t)) return JSON.stringify({ type: 'notfound' });

  /* 2. the lookup form */
  var pn = document.getElementById('oPassNo') || document.querySelector('input[name=passNo]');
  if (!pn) return JSON.stringify({ type: 'other' });
  if (!pn.getAttribute('data-hk-filled')) {
    if (D.pno) setv(pn, String(D.pno).toUpperCase());
    var kn = NAT[String(D.nat || '').toUpperCase().trim()] || '';
    if (kn) {
      var done = false;
      Array.prototype.forEach.call(document.querySelectorAll('input[name=natCd]'), function (r) {
        var lab = (r.closest('label') || {}).textContent || '';
        var l2 = r.id ? (document.querySelector('label[for="' + r.id + '"]') || {}).textContent || '' : '';
        if (!done && (lab + ' ' + l2).indexOf(kn) >= 0) { r.click(); done = true; }
      });
      if (!done) {
        var etc = document.getElementById('natCd_9999') || document.querySelector('input[name=natCd][value="-1"]');
        if (etc) etc.click();
        var sel = document.getElementById('natCdEtc') || document.querySelector('select[name=natCdEtc]');
        if (sel) { sel.disabled = false; for (var k = 0; k < sel.options.length; k++) if (sel.options[k].text.trim() === kn) { setv(sel, sel.options[k].value); break; } }
      }
    }
    var bd = document.getElementById('oBirthYmd') || document.querySelector('input[name=birthYmd]');
    if (bd && /^\d{4}-\d{2}-\d{2}$/.test(D.dob || '')) { setv(bd, D.dob.replace(/-/g, '')); bd.dispatchEvent(new Event('blur')); if (!bd.value) setv(bd, D.dob); }
    pn.setAttribute('data-hk-filled', '1');
    var cf = document.getElementById('confNum') || document.querySelector('input[name=confNum]');
    if (cf) { cf.style.outline = '4px solid #b3261e'; cf.scrollIntoView({ block: 'center' }); }
    return JSON.stringify({ type: 'filled', nat: !!kn, pno: !!D.pno, dob: !!D.dob });
  }
  return JSON.stringify({ type: 'waiting' });
})();
