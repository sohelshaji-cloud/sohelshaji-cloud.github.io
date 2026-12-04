/* কাগজের ব্যাগ: document photos and PDFs kept on this phone only (IndexedDB).
   In the Android app every file is also copied into the app's private folder so the HiKorea screen can attach it. */
(function () {
  const DB = 'visa-vault', ST = 'files';
  let dbp = null;
  function db() {
    dbp = dbp || new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { const s = r.result.createObjectStore(ST, { keyPath: 'id', autoIncrement: true }); s.createIndex('doc', 'doc'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  function tx(mode, fn) { return db().then(d => new Promise((res, rej) => { const t = d.transaction(ST, mode); const out = fn(t.objectStore(ST)); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); })); }

  /* phone photos are large: shrink to max 2000px JPEG so uploads stay small but readable */
  function shrink(file) {
    if (!/^image\//.test(file.type) || file.type === 'image/gif') return Promise.resolve(file);
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const sc = Math.min(1, 2000 / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src);
        c.toBlob(b => res(b || file), 'image/jpeg', 0.85);
      };
      im.onerror = () => res(file);
      im.src = URL.createObjectURL(file);
    });
  }
  function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  function safe(s) { return String(s).replace(/[\\/:*?"<>|()·]/g, '').replace(/\s+/g, '_').slice(0, 40); }

  const Cap = window.Capacitor, NATIVE = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const FS = NATIVE ? (Cap.Plugins && Cap.Plugins.Filesystem) : null;

  async function add(doc, file, koName, order) {
    const blob = await shrink(file);
    const ext = blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/png' ? 'png' : 'jpg';
    const n = (await list(doc)).length + 1;
    const name = `${String(order || 0).padStart(2, '0')}_${safe(koName || doc)}${n > 1 ? '_' + n : ''}.${ext}`;
    const rec = { doc, name, type: blob.type || 'application/octet-stream', size: blob.size, added: Date.now(), blob };
    const id = await tx('readwrite', s => s.add(rec));
    if (FS) { try { await FS.writeFile({ path: 'docs/' + name, data: b64(await blob.arrayBuffer()), directory: 'DATA', recursive: true }); } catch (e) { } }
    return id;
  }
  function list(doc) {
    return tx('readonly', s => doc ? s.index('doc').getAll(doc) : s.getAll());
  }
  async function del(id) {
    const all = await list();
    const r = all.find(x => x.id === id);
    await tx('readwrite', s => s.delete(id));
    if (r && FS) { try { await FS.deleteFile({ path: 'docs/' + r.name, directory: 'DATA' }); } catch (e) { } }
  }
  async function clear() {
    const all = await list();
    await tx('readwrite', s => s.clear());
    if (FS) for (const r of all) { try { await FS.deleteFile({ path: 'docs/' + r.name, directory: 'DATA' }); } catch (e) { } }
  }
  async function counts() { const m = {}; for (const r of await list()) m[r.doc] = (m[r.doc] || 0) + 1; return m; }
  async function dataUrl(r) { return 'data:' + r.type + ';base64,' + b64(await r.blob.arrayBuffer()); }

  window.Vault = { add, list, del, clear, counts, dataUrl, shrink };
})();
