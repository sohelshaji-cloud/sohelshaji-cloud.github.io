(function () {
  if (window.__ajRec) return;
  window.__ajRec = true;
  window.__ajMarkSubmit = false;

  function esc(s) {
    return (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/([^a-zA-Z0-9_-])/g, '\\$1');
  }
  function q(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"'); }
  function uniqueId(el) {
    return el.id && document.querySelectorAll('#' + esc(el.id)).length === 1;
  }
  function selectorOf(el) {
    if (uniqueId(el)) return '#' + esc(el.id);
    var tag = el.tagName.toLowerCase();
    if ((tag === 'input' || tag === 'select' || tag === 'textarea') && el.name) {
      var s = tag + '[name="' + q(el.name) + '"]';
      if (el.type === 'radio' || el.type === 'checkbox') s += '[value="' + q(el.value || '') + '"]';
      if (document.querySelectorAll(s).length === 1) return s;
    }
    var parts = [];
    var cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement) {
      if (uniqueId(cur)) { parts.unshift('#' + esc(cur.id)); break; }
      var i = 1, p = cur;
      while ((p = p.previousElementSibling)) if (p.tagName === cur.tagName) i++;
      parts.unshift(cur.tagName.toLowerCase() + ':nth-of-type(' + i + ')');
      cur = cur.parentElement;
    }
    if (!parts.length || parts[0].charAt(0) !== '#') parts.unshift('body');
    return parts.join('>');
  }
  function labelOf(el) {
    var t = '';
    if (el.labels && el.labels.length) t = el.labels[0].innerText;
    if (!t) t = el.innerText || el.value || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || '';
    t = String(t).replace(/\s+/g, ' ').trim();
    return t.length > 60 ? t.slice(0, 60) : t;
  }
  function norm(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function visible(el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  // which "아니오" is this? (1st, 2nd, 3rd ... among all same-text elements) — survives layout changes
  function occurrence(el, text) {
    var c = document.querySelectorAll('button,a,label,input,[role=button],[onclick],span,div,li,td,p');
    var hits = [];
    for (var i = 0; i < c.length; i++) if (norm(c[i].innerText || c[i].value) === text && visible(c[i])) hits.push(c[i]);
    var leaves = hits.filter(function (a) { return !hits.some(function (b) { return b !== a && a.contains(b); }); });
    for (var j = 0; j < leaves.length; j++) if (leaves[j] === el || el.contains(leaves[j]) || leaves[j].contains(el)) return { occ: j, total: leaves.length };
    return { occ: -1, total: leaves.length };
  }
  function send(o) { try { AJ.record(JSON.stringify(o)); } catch (e) {} }

  document.addEventListener('click', function (e) {
    if (window.__ajPaused && !window.__ajMarkSubmit) return;
    var el = e.target.closest ? e.target.closest('input,button,a,select,textarea,label,[role=button],[onclick]') : null;
    if (!el) el = e.target;
    var tag = el.tagName.toLowerCase();
    // label clicks fire a second click on the real input; record only that one
    if (tag === 'label' && el.control && !window.__ajMarkSubmit) return;
    if (tag === 'select' || tag === 'textarea') return;
    if (tag === 'input' && !/^(radio|checkbox|button|submit|image|reset)$/.test(el.type || 'text')) return;
    var info = { kind: 'click', sel: selectorOf(el), text: labelOf(el) };
    var oc = occurrence(el, info.text);
    info.occ = oc.occ; info.total = oc.total;
    if (window.__ajMarkSubmit) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.__ajMarkSubmit = false;
      info.submit = true;
    }
    send(info);
  }, true);

  document.addEventListener('change', function (e) {
    if (window.__ajPaused) return;
    var el = e.target, tag = el.tagName.toLowerCase();
    if (tag === 'input' && /^(password|file|radio|checkbox|button|submit|hidden)$/.test(el.type)) return;
    if (tag === 'select' || tag === 'textarea' || tag === 'input') {
      send({ kind: 'input', sel: selectorOf(el), text: labelOf(el), value: el.value });
    }
  }, true);
})();
