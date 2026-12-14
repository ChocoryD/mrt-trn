// core files must cache or the install fails (the browser retries later); extras are best effort. Station and line icons cache on first view; offline, a missing one shows its code as text.
const C="trn-v5",CORE=["./","trn.html","names.json","schedule.json"],EXTRA=["manifest.json","icon-180.png","icon-192.png","icon-512.png","fonts/LTAIdentity-Medium.ttf"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all([c.addAll(CORE),...EXTRA.map(u=>c.add(u).catch(()=>0))])));});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
// network-first so a newly pushed schedule wins; cache is the offline fallback. Google font files are cached too.
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||(u.origin!==location.origin&&!/fonts\.(googleapis|gstatic)\.com$/.test(u.host)))return;
e.respondWith(fetch(e.request).then(n=>{if(n.ok||n.type==="opaque"){const k=n.clone();caches.open(C).then(c=>c.put(e.request,k));}return n;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
