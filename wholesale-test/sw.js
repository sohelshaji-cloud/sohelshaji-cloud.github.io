// app files: open instantly from the phone's copy, then update it quietly in the background
const V = 'kcw-test-v3'; // test copy: its own cache, leaves the live app's cache alone
const SHELL = ['./', 'index.html', 'css/app.css', 'lib/supabase.js', 'js/main.js', 'js/core.js',
  'js/views/home.js', 'js/views/shops.js', 'js/views/orders.js', 'js/views/products.js', 'js/views/staff.js', 'js/views/me.js',
  'js/views/accounts.js', 'js/views/whatsapp.js', 'js/views/send.js', 'js/views/assistant.js', 'js/views/shop-import.js', 'js/views/pricing.js', 'js/views/weborders.js',
  'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('kcw-test-') && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !fonts)) return;
  if (u.pathname.includes('/shop/')) return; // the public shop page loads on its own
  e.respondWith(caches.open(V).then(async (c) => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (await c.match('index.html'));
  }));
});
