const CACHE='vars-city-v44-credits-version';
const ASSETS=['./','./index.html','./assets/loading-street.webp','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png','./manifest.webmanifest','./privacy.html','./purchase-terms.html'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('vars-city-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 if(u.pathname.startsWith(new URL('./reborn-preview/',self.registration.scope).pathname)||u.pathname.startsWith(new URL('./3d/',self.registration.scope).pathname)||u.pathname.startsWith(new URL('./3d-reborn/',self.registration.scope).pathname))return;
 e.respondWith(fetch(e.request).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{});}return res;}).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await caches.match('./index.html'):Response.error())||Response.error()));
});