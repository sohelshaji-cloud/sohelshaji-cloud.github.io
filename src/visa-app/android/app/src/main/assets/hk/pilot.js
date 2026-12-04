/* HiKorea autopilot brain. The app injects this into hikorea.go.kr pages together with:
     window.__PILOT_IN = { state: {...}, cmd: 'step' | {type:'login',id,pw} | {type:'ai',action} | {type:'submit'} | {type:'outline'} },
     window.__PILOT_CFG = { hasCreds: bool, nav: [...], goal: '...' }
   It looks at the page, does at most ONE safe action, and returns what it did (JSON string).
   Hard rules (never changed by AI): it never types into verification / captcha / card fields,
   never pays, and never presses the final submit button unless the applicant confirmed (cmd submit). */
(function () {
  'use strict';
  var IN = window.__PILOT_IN || {}, CFG = window.__PILOT_CFG || {};
  var S = IN.state || {}; S.steps = (S.steps || 0) + 1; S.seen = S.seen || {}; S.done = S.done || {};
  var cmd = IN.cmd || 'step';
  var path = location.pathname + location.search.replace(/[?&](_|t|time|rnd)=\d+/g, '');

  var FORBID = /로그아웃|logout|탈퇴|삭제|취소|결제|신청하기|제출|접수하기|인증|비밀번호|회원\s*정보\s*수정|개인정보\s*수정|다운로드|인쇄|출력/i;
  var SUBMIT = /^(신청하기|신청서\s*제출|제출하기|제출|최종\s*신청|신청\s*완료|접수하기|민원\s*신청하기)$/;
  var NEXT = /^(다음|다음\s*단계|다음으로|next)$/i;

  function out(o) { o.state = S; return JSON.stringify(o); }
  function docs() {
    var d = [document];
    Array.prototype.forEach.call(document.querySelectorAll('iframe,frame'), function (f) { try { if (f.contentDocument && f.contentDocument.body) d.push(f.contentDocument); } catch (e) { } });
    return d;
  }
  function visible(el) {
    if (!el || el.disabled) return false;
    var w = el.ownerDocument.defaultView || window, cs = w.getComputedStyle(el), r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity !== 0 && r.width > 1 && r.height > 1;
  }
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function textOf(el) {
    var t = norm(el.innerText || el.textContent);
    if (!t && el.tagName === 'INPUT') t = norm(el.value);
    if (!t) t = norm(el.getAttribute('aria-label') || el.getAttribute('title') || '');
    if (!t) { var im = el.querySelector && el.querySelector('img[alt]'); if (im) t = norm(im.alt); }
    return t.slice(0, 80);
  }
  function pageText() { return docs().map(function (d) { return d.body ? d.body.innerText || '' : ''; }).join('\n'); }
  function all(sel) { var r = []; docs().forEach(function (d) { r = r.concat(Array.prototype.slice.call(d.querySelectorAll(sel))); }); return r; }
  function clickables() {
    var seen = new Set(), r = [];
    all('a[href],button,input[type=button],input[type=submit],input[type=image],[onclick],[role=button],[role=tab],[role=menuitem]').forEach(function (el) {
      if (seen.has(el) || !visible(el)) return;
      var t = textOf(el); if (!t) return;
      seen.add(el); r.push({ el: el, t: t });
    });
    return r;
  }
  function external(el) {
    if (el.tagName !== 'A') return false;
    var h = el.getAttribute('href') || '';
    if (/^(javascript:|#)/i.test(h) || !h) return false;
    try { var u = new URL(h, location.href); return !/(^|\.)hikorea\.go\.kr$/.test(u.hostname); } catch (e) { return false; }
  }
  function mark(el, color) { try { el.style.outline = '4px solid ' + (color || '#f2b705'); el.style.outlineOffset = '2px'; el.scrollIntoView({ block: 'center' }); } catch (e) { } }
  function click(el) { mark(el); try { el.focus(); } catch (e) { } el.click(); }
  function seenCount(k) { return S.seen[path + '|' + k] || 0; }
  function seenAdd(k) { S.seen[path + '|' + k] = seenCount(k) + 1; }
  function labelNear(el) {
    var t = [];
    var lab = el.id && el.ownerDocument.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (lab) t.push(lab.textContent);
    var wrap = el.closest('label'); if (wrap) t.push(wrap.textContent);
    var td = el.closest('td,dd,li,div'); if (td) { var p = td.previousElementSibling; if (p) t.push(p.textContent); t.push((td.textContent || '').slice(0, 80)); }
    var tr = el.closest('tr'); if (tr) { var th = tr.querySelector('th'); if (th) t.push(th.textContent); }
    t.push(el.getAttribute('title') || '', el.name || '', el.id || '');
    return norm(t.join(' '));
  }

  S.ack = S.ack || {};
  function waitU(kind, msg) { var k = path + '#' + kind; if (S.ack[k]) return null; return out({ type: 'wait_user', ack: k, msg_bn: msg }); }
  var formLabels = [], isForm = false;
  function detectForm() {
    formLabels = all('input,select').filter(function (i) { return visible(i) && !/^(hidden|button|submit|checkbox|radio|file)$/i.test(i.type); })
      .map(labelNear).filter(function (l) { return /성명|여권|외국인\s*등록|생년\s*월일|국적|휴대|주소|근무처|이메일|전자\s*우편/.test(l); });
    isForm = formLabels.length >= 3;
  }

  if (S.steps > 80) return out({ type: 'stop', msg_bn: 'অনেকগুলো ধাপ হয়ে গেল, তাই অটো-পাইলট থামল। এখন থেকে নিজে চালিয়ে যান, বা আবার শুরু করুন।' });

  var txt = pageText();
  var pw = all('input[type=password]').filter(visible);

  /* ---------- commands from the app ---------- */
  if (cmd && cmd.type === 'login') {
    if (!pw.length) return out({ type: 'noop', msg_bn: 'লগইনের ঘর পাওয়া যায়নি।' });
    var form = pw[0].form || pw[0].closest('form,div,table') || pw[0].ownerDocument.body;
    var ids = Array.prototype.filter.call(form.querySelectorAll('input'), function (i) { var t = (i.type || 'text').toLowerCase(); return visible(i) && /^(text|email|tel)$/.test(t); });
    var idf = ids.filter(function (i) { return /아이디|(^|[^a-z])id([^a-z]|$)|user|login/i.test(labelNear(i) + ' ' + (i.placeholder || '')); })[0] || ids[0];
    if (!idf) return out({ type: 'wait_user', msg_bn: 'আইডির ঘর খুঁজে পাইনি। নিজে লগইন করে "চালিয়ে যাও" চাপুন।' });
    function setv(el, v) { var W = el.ownerDocument.defaultView; var st = Object.getOwnPropertyDescriptor(W.HTMLInputElement.prototype, 'value').set; el.focus(); st.call(el, v); ['input', 'change', 'keyup'].forEach(function (e) { el.dispatchEvent(new Event(e, { bubbles: true })); }); }
    setv(idf, cmd.id); setv(pw[0], cmd.pw);
    S.loginTried = true;
    var btn = Array.prototype.filter.call(form.querySelectorAll('button,input[type=submit],input[type=button],a,[role=button]'), function (b) { return visible(b) && /^로그인$|^login$|로그인\s*하기/i.test(textOf(b)); })[0];
    if (!btn) btn = clickables().filter(function (c) { return /^로그인$|^login$/i.test(c.t); }).map(function (c) { return c.el; })[0];
    if (btn) btn.click(); else if (pw[0].form) pw[0].form.submit();
    else return out({ type: 'wait_user', msg_bn: 'আইডি আর পাসওয়ার্ড বসানো হয়েছে। "로그인" বোতাম চাপুন, তারপর "চালিয়ে যাও"।' });
    return out({ type: 'clicked', msg_bn: 'লগইন হচ্ছে…' });
  }
  if (cmd && cmd.type === 'submit') {
    var sb = clickables().filter(function (c) { return SUBMIT.test(c.t); })[0];
    if (!sb) return out({ type: 'wait_user', msg_bn: 'জমার বোতাম পাওয়া যায়নি। নিজে "신청하기" চাপুন।' });
    S.submitted = true; click(sb.el);
    return out({ type: 'clicked', msg_bn: 'জমা দেওয়া হচ্ছে…' });
  }
  if (cmd && cmd.type === 'outline') {
    var cl = clickables().filter(function (c) { return !external(c.el); }).slice(0, 120);
    var inputs = all('input,select,textarea').filter(function (i) { return visible(i) && !/^(hidden|password)$/i.test(i.type); }).slice(0, 60).map(function (i) { return { tag: i.tagName.toLowerCase(), type: i.type || '', label: labelNear(i).slice(0, 60) }; });
    return out({ type: 'outline', outline: { path: location.pathname, title: document.title.slice(0, 80), headings: all('h1,h2,h3,h4,.title,.tit').filter(visible).slice(0, 15).map(textOf), links: cl.map(function (c, i) { return { i: i, tag: c.el.tagName.toLowerCase(), t: c.t }; }), inputs: inputs } });
  }
  if (cmd && cmd.type === 'ai') {
    var a = cmd.action || {};
    if (a.do === 'wait_user') return out({ type: 'wait_user', msg_bn: a.reason_bn || 'এখানে আপনার কাজ আছে। শেষ করে "চালিয়ে যাও" চাপুন।' });
    if (a.do === 'click') {
      var list = clickables().filter(function (c) { return !external(c.el); });
      var c = list[a.i];
      if (!c) return out({ type: 'stop', msg_bn: 'AI যে বোতাম বলেছে সেটা পাওয়া যায়নি।' });
      if (FORBID.test(c.t)) return out({ type: 'wait_user', msg_bn: 'AI "' + c.t + '" চাপতে বলেছে, কিন্তু এটা অ্যাপ নিজে চাপে না। ঠিক মনে হলে নিজে চাপুন, তারপর "চালিয়ে যাও"।' });
      if (seenCount('ai:' + c.t) >= 2) return out({ type: 'stop', msg_bn: 'একই জায়গায় ঘুরছে, তাই থামলাম। নিজে এগিয়ে "চালিয়ে যাও" চাপুন।' });
      seenAdd('ai:' + c.t); click(c.el);
      return out({ type: 'clicked', msg_bn: '"' + c.t + '" চাপা হলো (AI)।' });
    }
    return out({ type: 'stop', msg_bn: 'AI পরের ধাপ বুঝতে পারেনি। নিজে এগিয়ে "চালিয়ে যাও" চাপুন।' });
  }

  /* ---------- 1. login page ---------- */
  var loginPage = pw.length > 0 && /로그인|login/i.test(txt);
  if (loginPage) {
    if (S.loginTried) {
      if (/(비밀번호|아이디).{0,20}(일치하지|틀|오류|잘못)|입력하신.{0,20}(확인|일치)|잠금/i.test(txt) || seenCount('login-after') >= 1)
        return out({ type: 'wait_user', msg_bn: 'লগইন হয়নি। আইডি বা পাসওয়ার্ড ভুল হতে পারে। অ্যাকাউন্ট আটকে যাওয়া এড়াতে অ্যাপ আর চেষ্টা করবে না। নিজে লগইন করে "চালিয়ে যাও" চাপুন, আর অ্যাপে পাসওয়ার্ড ঠিক করে নিন।', badLogin: true });
      seenAdd('login-after');
      return out({ type: 'wait', msg_bn: 'লগইনের ফল দেখছি…' });
    }
    if (CFG.hasCreds) return out({ type: 'need_login', msg_bn: 'আপনার আইডি দিয়ে লগইন করছি…' });
    return out({ type: 'wait_user', ack: path + '#login', msg_bn: 'নিজে লগইন করুন (অ্যাপে পাসওয়ার্ড রাখা নেই), তারপর "চালিয়ে যাও" চাপুন।' });
  }

  /* ---------- 1b. real-site rules ---------- */
  if (/^\/mobile\//.test(location.pathname) && CFG.desktop) return out({ type: 'need_desktop', msg_bn: 'E-7-4 শুধু হাইকোরিয়ার PC পাতায় হয়। PC পাতা খুলছি…' });
  if (/전자\s*민원\s*:?\s*평일\s*0?7:00\s*부터\s*22:00/.test(txt) && !/^\/cvlappl\/CvlapplStep[2-9]/.test(location.pathname)) {
    var kst = new Date(Date.now() + (new Date().getTimezoneOffset() + 540) * 60000), wd = kst.getDay(), hr = kst.getHours();
    if (wd === 0 || wd === 6 || hr < 7 || hr >= 22) return out({ type: 'stop', msg_bn: 'হাইকোরিয়ার অনলাইন আবেদন শুধু সোম–শুক্র সকাল ৭টা থেকে রাত ১০টা (সরকারি ছুটি বাদে)। এখন বন্ধ, তাই অটো-পাইলট থামল। খোলার সময়ে আবার চালু করুন।' });
    var okb = clickables().filter(function (c) { return /^확인$/.test(c.t); })[0];
    if (okb && seenCount('hours-ok') < 1) { seenAdd('hours-ok'); click(okb.el); return out({ type: 'acted', msg_bn: 'সময়ের নোটিশ বন্ধ করা হলো।' }); }
  }
  if (CFG.reach && new RegExp(CFG.reach).test(location.pathname)) S.reached = 1;
  if (!S.reached && CFG.startUrl && (S.jump || 0) < 3) {
    S.jump = (S.jump || 0) + 1;
    location.href = CFG.startUrl;
    return out({ type: 'clicked', msg_bn: 'অনলাইন আবেদনের (전자민원) পাতায় যাচ্ছি…' });
  }

  /* ---------- 2. fill the form first, then pages that only the applicant may handle ---------- */
  detectForm();
  if (isForm && !S.done['fill:' + path]) { S.done['fill:' + path] = 1; return out({ type: 'run_fill', msg_bn: 'আপনার তথ্য দিয়ে ঘর পূরণ করছি…' }); }
  function hasVisible(re) { return clickables().some(function (c) { return re.test(c.t); }) || all('input').some(function (i) { return visible(i) && re.test(labelNear(i) + ' ' + (i.placeholder || '')); }); }
  var w;
  if (/보안\s*문자|자동\s*입력\s*방지|captcha/i.test(txt) && hasVisible(/보안\s*문자|자동\s*입력|captcha/i) && (w = waitU('captcha', 'ছবির অক্ষর (보안문자) দেখে নিজে টাইপ করুন, তারপর "চালিয়ে যাও"।'))) return w;
  if (/본인\s*인증|간편\s*인증|휴대폰\s*인증|공동\s*인증서|인증서\s*선택|인증\s*번호|PASS/i.test(txt) && hasVisible(/인증|PASS/i) && (w = waitU('verify', 'এখন পরিচয় যাচাই (본인인증) আপনাকে নিজে করতে হবে: OTP, PASS বা কাকাও। শেষ হলে "চালিয়ে যাও" চাপুন।'))) return w;
  if (/결제|카드\s*번호|수수료\s*(납부|결제)/i.test(txt) && hasVisible(/결제|카드|납부/) && (w = waitU('pay', 'এখন ফি দেওয়ার পাতা। কার্ড বা মোবাইলে নিজে টাকা দিন। শেষ হলে "চালিয়ে যাও" চাপুন।'))) return w;

  /* ---------- 3. finished? ---------- */
  if (S.submitted && /(신청|접수|제출)[^\n]{0,15}(완료|되었습니다|성공)/.test(txt))
    return out({ type: 'done', msg_bn: '✓ আবেদন জমা হয়েছে। হাইকোরিয়ার 마이페이지-তে অবস্থা দেখা যাবে।' });

  /* ---------- 4. agreement page ---------- */
  var agreeBoxes = all('input[type=checkbox],input[type=radio]').filter(function (i) {
    if (i.checked) return false;
    var l = labelNear(i);
    if (!/동의/.test(l) || /동의\s*하지\s*않|미동의|비동의|거부/.test(l)) return false;
    if (i.type === 'radio' && !/동의\s*(함|합니다)|^동의$/.test(norm((i.closest('label') || {}).textContent || '') + ' ' + i.value + ' ' + l)) return false;
    return visible(i) || visible(i.closest('label') || i);
  });
  if (agreeBoxes.length && seenCount('agree') < 2) {
    seenAdd('agree');
    agreeBoxes.forEach(function (i) { (visible(i) ? i : (i.closest('label') || i)).click(); mark(i.closest('label') || i); });
    return out({ type: 'acted', msg_bn: 'সম্মতির ঘরে (동의) টিক দেওয়া হলো।' });
  }

  /* ---------- 5. application form ---------- */
  var attach = clickables().filter(function (c) { return /파일\s*(첨부|찾기|선택|추가|등록)|^첨부$|서류\s*(첨부|등록)|찾아보기/.test(c.t); }).map(function (c) { return c.el; })
    .concat(all('input[type=file]').filter(function (i) { return visible(i) || visible(i.closest('label') || i.parentElement); }));
  if (attach.length && !S.done['attach:' + path]) {
    S.done['attach:' + path] = 1;
    attach.forEach(function (el) { mark(el.closest('label') || el, '#f2b705'); });
    return out({ type: 'attach_hint', ack: path + '#attach', count: attach.length, msg_bn: 'হলুদ দাগের "파일첨부" বোতামগুলো একে একে চাপুন। অ্যাপ নিজে ঠিক কাগজ বেছে দেবে। সব শেষে "চালিয়ে যাও" চাপুন।' });
  }

  var submitBtn = clickables().filter(function (c) { return SUBMIT.test(c.t); })[0];
  if (submitBtn && (isForm || S.done['attach:' + path] || S.done['fill:' + path])) {
    mark(submitBtn.el, '#b3261e');
    return out({ type: 'review', label: submitBtn.t, msg_bn: 'সব পূরণ হয়েছে। জমার আগে একবার মিলিয়ে দেখুন।' });
  }
  var nextBtn = clickables().filter(function (c) { return NEXT.test(c.t); })[0];
  if (nextBtn && (isForm || /동의/.test(txt)) && seenCount('next') < 2) { seenAdd('next'); click(nextBtn.el); return out({ type: 'clicked', msg_bn: '"다음" চাপা হলো।' }); }

  /* ---------- 6. navigate towards the application ---------- */
  var nav = CFG.nav || [];
  var cl = clickables().filter(function (c) { return !external(c.el) && !FORBID.test(c.t); });
  for (var n = 0; n < nav.length; n++) {
    var re = new RegExp(nav[n]);
    var hit = cl.filter(function (c) { return re.test(c.t); }).sort(function (x, y) { return x.t.length - y.t.length; })[0];
    if (hit && seenCount('nav:' + nav[n]) < 2) { seenAdd('nav:' + nav[n]); click(hit.el); return out({ type: 'clicked', msg_bn: '"' + hit.t + '" চাপা হলো।' }); }
  }
  var menu = cl.filter(function (c) { return /^(전체\s*메뉴|메뉴|메뉴\s*열기|menu|≡|☰)$/i.test(c.t); })[0];
  if (menu && seenCount('menu') < 2) { seenAdd('menu'); click(menu.el); return out({ type: 'clicked', msg_bn: 'মেনু খোলা হলো।' }); }

  /* ---------- 7. not sure: ask the AI ---------- */
  if (seenCount('ai-ask') >= 3) return out({ type: 'wait_user', msg_bn: 'এই পাতায় পরের ধাপ বোঝা যাচ্ছে না। নিজে এগিয়ে "চালিয়ে যাও" চাপুন।' });
  seenAdd('ai-ask');
  return out({ type: 'need_ai', msg_bn: 'পরের ধাপ খুঁজছি (AI)…' });
})();
