// Gør appen brugbar uden net. Nyeste udgave hentes først, ellers bruges den gemte
const C='traening-5',F=['./','index.html','fb.js','manifest.webmanifest','ikon-180.png','ikon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  const egen=u.origin===location.origin,skrift=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);if(!egen&&!skrift)return;
  e.respondWith((async()=>{const c=await caches.open(C),gemt=await c.match(e.request,{ignoreSearch:egen});
    if(skrift&&gemt)return gemt;
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(!gemt)return net;
    return Promise.race([net.catch(()=>gemt),new Promise(r=>setTimeout(()=>r(gemt),3000))])})())});
