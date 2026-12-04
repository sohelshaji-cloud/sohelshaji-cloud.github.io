/* Describes the form on the current page WITHOUT any typed values, so the fill rules can be improved. */
(function () {
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 50); }
  var docs = [document];
  Array.prototype.forEach.call(document.querySelectorAll('iframe,frame'), function (f) { try { if (f.contentDocument) docs.push(f.contentDocument); } catch (e) {} });
  var out = [];
  docs.forEach(function (d, di) {
    Array.prototype.forEach.call(d.querySelectorAll('input,select,textarea'), function (el) {
      var t = (el.type || el.tagName).toLowerCase();
      if (t === 'hidden') return;
      var td = el.closest('td,dd'), th = '';
      if (td) { var p = td.previousElementSibling; if (p) th = p.textContent; else { var tr = td.parentElement, h = tr && tr.querySelector('th'); if (h) th = h.textContent; } }
      out.push([di, el.tagName.toLowerCase(), t, el.name || '', el.id || '', norm(th), norm(el.getAttribute('placeholder')), el.maxLength > 0 && el.maxLength < 100 ? el.maxLength : '', el.readOnly ? 'ro' : '', el.tagName === 'SELECT' ? el.options.length + 'opt' : '', el.getAttribute('data-hk-filled') ? 'filled' : ''].join('|'));
    });
  });
  return 'HK-FORM ' + location.pathname + ' ' + norm(document.title) + '\n' + out.join('\n');
})();
