const C='visa-v5.0.0';
const CORE=['./','index.html','js/form34.js','manifest.webmanifest','icons/icon-192.png','assets/form34.png','js/vault.js','js/bag.js','js/cred.js','js/track.js','js/gather.js','js/chat.js','js/recipes/e74.js','js/recipes/epassport.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(e.request);const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>hit);
  return /\.(wasm\.js|gz|ttf|pdf|js)$/.test(u.pathname)&&hit?hit:(await net)||hit}))});
