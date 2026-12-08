const C='flashfind-2';
const F=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n==='ff-v54').map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 const font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
 if(r.method!=='GET'||(u.origin!==location.origin&&!font))return;
 e.respondWith(caches.open(C).then(async c=>{
  const hit=await c.match(r,{ignoreSearch:!font})||(r.mode==='navigate'?await c.match('index.html'):undefined);
  const net=fetch(font?r:new Request(r.url,{cache:'no-cache'})).then(async res=>{if(res.ok||res.type==='opaque')await c.put(r,res.clone());return res;});
  if(hit){e.waitUntil(net.catch(()=>{}));return hit;}
  return net;
 }));
});
