/* 통합신청서 (별지 제34호서식) layout — coordinates in PDF points, measured from the TOP-LEFT of an A4 page (595 x 841).
   Signature, photo and official-use boxes are deliberately absent: the applicant signs, the office fills its own boxes. */
(function (root) {
  const H = 841;
  const ARC_X = [186, 207, 227, 247, 267, 287, 307, 325, 343, 360, 378, 396, 413, 431];

  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function ymdParts(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? [m[1], m[2], m[3]] : null; }
  function dot(s) { const p = ymdParts(s); return p ? p.join('.') : (s || ''); }
  function today() { const d = new Date(); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}.${z(d.getMonth() + 1)}.${z(d.getDate())}`; }

  /* Returns a list of draw operations. t:text {x,base,w,s,align}, chk:{x,y} (top-left of the bracket) */
  function layout(f, opt) {
    opt = opt || {};
    const ops = [];
    const T = (text, x, base, w, size, align) => { if (text) ops.push({ k: 't', text: String(text), x, base, w, size: size || 8.5, align: align || 'l' }); };
    // application type: 체류자격 변경허가, 희망 자격 E-7-4
    ops.push({ k: 'chk', x: 62.5, y: 221 });
    T('E-7-4', 189.5, 228.5, 21, 6.5, 'c');
    T('E-7-4', 151, 251, 35, 7, 'c');
    // name
    T(f.sur, 129, 314.5, 136, 9);
    T(f.giv, 270, 314.5, 158, 9);
    // birth date
    const b = ymdParts(f.dob);
    if (b) { T(b[0], 146, 341, 81, 9, 'c'); T(b[1], 227, 341, 40, 9, 'c'); T(b[2], 267, 341, 40, 9, 'c'); }
    // sex
    if (f.sex === 'M') ops.push({ k: 'chk', x: 363, y: 322.5 });
    if (f.sex === 'F') ops.push({ k: 'chk', x: 363, y: 332.5 });
    // nationality
    T(f.nat, 482, 352, 56, 8, 'c');
    // ARC number, one digit per cell
    const a = digits(f.arc);
    if (a.length === 13) for (let i = 0; i < 13; i++) T(a[i], ARC_X[i], 359, ARC_X[i + 1] - ARC_X[i], 10, 'c');
    // passport
    T(f.pno, 129, 380.5, 96, 9);
    T(dot(f.piss), 307, 380.5, 90, 9, 'c');
    T(dot(f.pexp), 480, 380.5, 59, 8.5, 'c');
    // address in Korea
    T(f.addr, 129, 401.5, 408, 9);
    // phones
    T(f.tel, 187, 418.3, 108, 8.5);
    T(f.mob, 420, 418.3, 117, 8.5);
    // home country address
    T(f.home, 187, 436, 228, 8.5);
    T(f.hometel, 485, 436, 52, 7.5);
    // current workplace
    T(f.comp, 209, 499.5, 49, 8);
    T(f.bizno, 357, 499.5, 58, 7.5, 'c');
    T(f.ctel, 484, 499.5, 54, 7.5);
    // annual income (만원) and occupation
    T(digits(f.inc), 209, 538, 42, 8.5, 'r');
    T(f.job, 484, 538, 54, 8);
    // e-mail
    T(f.email, 358, 551, 179, 8);
    // date of application (signature box stays empty)
    if (opt.date !== false) T(opt.date || today(), 207, 586.3, 87, 8.5, 'c');
    return ops;
  }

  /* fit: shrink font so the text fits inside width w, never below 5pt */
  function fit(widthOf, text, size, w) { let s = size; while (s > 5 && widthOf(text, s) > w - 1) s -= 0.25; return s; }

  async function makePdf(f, pdfBytes, fontBytes, PDFLib, fontkit, opt) {
    const doc = await PDFLib.PDFDocument.load(pdfBytes);
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(fontBytes, { subset: (opt&&opt.subset!==undefined)?opt.subset:false });
    const page = doc.getPages()[0];
    const ink = PDFLib.rgb(0.05, 0.1, 0.35);
    for (const o of layout(f, opt)) {
      if (o.k === 'chk') {
        const x = o.x, y = H - o.y;
        page.drawLine({ start: { x: x + 1.5, y: y - 4.5 }, end: { x: x + 3.8, y: y - 7.2 }, thickness: 1.1, color: ink });
        page.drawLine({ start: { x: x + 3.8, y: y - 7.2 }, end: { x: x + 8.5, y: y - 1 }, thickness: 1.1, color: ink });
        continue;
      }
      const s = fit((t, z) => font.widthOfTextAtSize(t, z), o.text, o.size, o.w);
      const tw = font.widthOfTextAtSize(o.text, s);
      const x = o.align === 'c' ? o.x + (o.w - tw) / 2 : o.align === 'r' ? o.x + o.w - tw - 1 : o.x;
      page.drawText(o.text, { x, y: H - o.base, size: s, font, color: ink });
    }
    doc.setTitle('통합신청서 (신고서)');
    doc.setProducer('Labonno Visa Helper');
    return await doc.save();
  }

  /* canvas preview: background image of the blank form + the same text layout */
  function drawPreview(canvas, img, f, opt) {
    const sc = canvas.width / 595;
    const c = canvas.getContext('2d');
    canvas.height = Math.round(841 * sc);
    c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    c.fillStyle = c.strokeStyle = '#0d1a59';
    const fam = '"Noto Sans KR","Noto Sans CJK KR",sans-serif';
    for (const o of layout(f, opt)) {
      if (o.k === 'chk') {
        c.lineWidth = 1.1 * sc; c.beginPath(); c.moveTo((o.x + 1.5) * sc, (o.y + 4.5) * sc); c.lineTo((o.x + 3.8) * sc, (o.y + 7.2) * sc); c.lineTo((o.x + 8.5) * sc, (o.y + 1) * sc); c.stroke();
        continue;
      }
      const wOf = (t, z) => { c.font = `${z * sc}px ${fam}`; return c.measureText(t).width / sc; };
      const s = fit(wOf, o.text, o.size, o.w);
      c.font = `${s * sc}px ${fam}`;
      const tw = c.measureText(o.text).width / sc;
      const x = o.align === 'c' ? o.x + (o.w - tw) / 2 : o.align === 'r' ? o.x + o.w - tw - 1 : o.x;
      c.fillText(o.text, x * sc, o.base * sc);
    }
  }

  root.Form34 = { layout, makePdf, drawPreview };
  if (typeof module !== 'undefined') module.exports = root.Form34;
})(typeof window !== 'undefined' ? window : globalThis);
