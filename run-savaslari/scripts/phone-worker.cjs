module.exports=(cacheName,prefix)=>`'use strict';
const CACHE=${JSON.stringify(cacheName)},PREFIX=${JSON.stringify(prefix)};
const FILES=['./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-180.png'];
const absolute=path=>new URL(path,self.registration.scope).href;
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(absolute))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),navigation=request.mode==='navigate';
  const cached=await cache.match(navigation?absolute('./index.html'):request,{ignoreSearch:true});
  const network=fetch(request).then(response=>{
   if(response.ok){const key=navigation?absolute('./index.html'):request;return cache.put(key,response.clone()).then(()=>response);}
   return response;
  });
  // Cached app opens immediately, including offline. Refresh its next-launch copy in the background.
  event.waitUntil(network.then(()=>{},()=>{}));
  if(cached)return cached;
  return network.catch(()=>Response.error());
 })());
});
`;
