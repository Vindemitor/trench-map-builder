'use strict';
const prefix='trench-'+self.registration.scope+'-';
const cacheName=prefix+'1';
const files=['./','index.html','model.js','art.js','board.js','app.js','style.css',
  'app.webmanifest','icon.svg','icon-192.png','icon-512.png',
  ...['manrope','oswald'].flatMap(f=>['latin','cyrillic'].map(s=>'fonts/'+f+'-'+s+'.woff2'))];
const urls=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(files);await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!urls.has(req.url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const res=await fetch(req);
      if(res.ok && !res.redirected)await cache.put(req,res.clone());
      return res;
    }catch(err){
      const saved=await cache.match(req);
      if(saved)return saved;
      throw err;
    }
  })());
});
