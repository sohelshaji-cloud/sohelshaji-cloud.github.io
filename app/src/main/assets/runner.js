(function (s) {
  function visible(el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function norm(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function bySel() { try { return document.querySelector(s.sel); } catch (e) { return null; } }
  function textLeaves(text) {
    var c = document.querySelectorAll('button,a,label,input,[role=button],[onclick],span,div,li,td,p');
    var hits = [];
    for (var i = 0; i < c.length; i++) if (norm(c[i].innerText || c[i].value) === text && visible(c[i])) hits.push(c[i]);
    // a div and its own span with the same text count once (keep the innermost)
    return hits.filter(function (a) { return !hits.some(function (b) { return b !== a && a.contains(b); }); });
  }

  var el = null;
  // 1) stable selectors (unique id, or form field name + value) are trusted first
  var stable = s.sel && (s.sel.charAt(0) === '#' && s.sel.indexOf('>') < 0 || s.sel.indexOf('[name=') >= 0);
  if (stable) el = bySel();

  // 2) clicks with a visible label: find by text + which one it was ("the 2nd 아니오")
  if (!el && s.kind === 'click' && s.text) {
    var leaves = textLeaves(s.text);
    if (leaves.length === 1 && (!s.total || s.total === 1)) el = leaves[0];
    else if (leaves.length > 1 && s.total === leaves.length && s.occ >= 0) el = leaves[s.occ];
    else if (leaves.length > 0) return 'ambiguous';   // count changed -> never guess
  }

  // 3) last resort: the recorded position on the page (only when nothing has a label)
  if (!el && (!s.text || s.kind === 'input')) el = bySel();

  if (!el) return 'missing';
  try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
  if (s.kind === 'input') {
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype :
                el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(proto, 'value');
    if (d && d.set) d.set.call(el, s.value); else el.value = s.value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  } else {
    if (el.type === 'checkbox' && el.checked) return 'ok';
    el.click();
  }
  return 'ok';
})(__STEP__)
