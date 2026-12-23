// app files: always ask the server first (a quick check), so every open shows the newest version;
// the phone's copy is used only when there is no net or the net is very slow
const V = 'kcw-test-v11'; // test copy: its own cache, leaves the live app's cache alone
const SHELL = ['./', 'index.html', 'css/app.css', 'lib/supabase.js', 'js/main.js', 'js/core.js',
  'js/views/home.js', 'js/views/shops.js', 'js/views/orders.js', 'js/views/products.js', 'js/views/staff.js', 'js/views/me.js',
  'js/views/accounts.js', 'js/views/whatsapp.js', 'js/views/send.js', 'js/views/assistant.js', 'js/views/shop-import.js', 'js/views/pricing.js', 'js/views/weborders.js', 'js/views/settings.js',
  'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => {
  // 'reload' skips the browser's own short-term cache, so the saved copy is the newest
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('kcw-test-') && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !fonts)) return;
  e.respondWith(caches.open(V).then(async (c) => {
    // fonts never change: phone copy first
    if (fonts) { const hit = await c.match(e.request); if (hit) return hit; }
    // our own files: ask the server; 'no-cache' means "check it is still the newest", which is quick when nothing changed
    const net = fetch(e.request, { cache: fonts ? 'default' : 'no-cache' }).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; });
    e.waitUntil(net.catch(() => {}));
    const slow = new Promise((res) => setTimeout(res, 5000, null));
    try {
      const r = await Promise.race([net, slow]);
      if (r) return r;
    } catch (err) { /* no net */ }
    const hit = await c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
    if (hit) return hit;
    try { return await net; } catch (err) { return (await c.match('index.html')) || Response.error(); }
  }));
});
