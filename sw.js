// Dietfg sin conexión. La página va primero a la red (versión nueva al abrir) y usa la caché si no hay red.
const V='dietfg-v1',EXT='dietfg-ext';
const BASE=['./','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
const EXT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==EXT).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
function red(req,ms){return new Promise((ok,ko)=>{const t=setTimeout(()=>ko(new Error('lenta')),ms);fetch(req).then(r=>{clearTimeout(t);ok(r)},x=>{clearTimeout(t);ko(x)})})}
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin===location.origin){
  const raiz=new URL('./',self.registration.scope).pathname;
  if(u.pathname===raiz||u.pathname===raiz+'index.html'){
   e.respondWith(red(r,5000).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put('./',c))}return res})
    .catch(()=>caches.match('./',{ignoreSearch:true}).then(m=>m||fetch(r))));return}
  if(r.mode==='navigate')return;
  e.respondWith(caches.match(r).then(m=>{const n=fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res});return m||n}));return}
 if(EXT_HOSTS.includes(u.hostname)){
  e.respondWith(caches.open(EXT).then(c=>c.match(r).then(m=>{const n=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>m);return m||n})))}
});
