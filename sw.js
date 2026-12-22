const name26="admin26-v1",assets=["./","./index.html","./app.js","./portal.tpl","./192.png","./512.png","./app.webmanifest"]
self.oninstall=e=>e.waitUntil(caches.open(name26).then(c=>c.addAll(assets)))
self.onfetch=e=>{if(assets.some(x=>new URL(x,self.location).href===e.request.url))e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))}
