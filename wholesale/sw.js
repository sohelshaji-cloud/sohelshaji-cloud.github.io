// app shell cache: the app opens without internet; data calls always go to the network
const V = 'kcw-v4';
const SHELL = ['./', 'index.html', 'css/app.css', 'lib/supabase.js', 'js/main.js', 'js/core.js',
  'js/views/home.js', 'js/views/shops.js', 'js/views/orders.js', 'js/views/products.js', 'js/views/staff.js', 'js/views/me.js', 'js/views/accounts.js', 'js/views/whatsapp.js', 'js/views/assistant.js', 'js/views/shop-import.js',
  'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first so updates arrive at once; cache when offline
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
