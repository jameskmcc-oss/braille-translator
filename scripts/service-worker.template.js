/* Static application assets only. User text, documents and exports are never cached. */
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    try { await cache.addAll(PRECACHE.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'}))); }
    catch(error) { await caches.delete(CACHE_NAME);throw error; }
    // Do not skipWaiting: existing tabs keep their old engine/table version.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()) if(name.startsWith('braille-app-')&&name!==CACHE_NAME)await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    // These responses are fixed, same-origin build assets, including when a module request adds Origin.
    const cached=await cache.match(request,{ignoreSearch:request.mode==='navigate',ignoreVary:true});
    if(cached)return cached;
    return fetch(request);
  })());
});
