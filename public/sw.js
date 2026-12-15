const namePrefix='roys-reserve-'
const release='__EDITION__'
const cacheName=namePrefix+release
const assets=__ASSETS__
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(assets.map(path=>new Request(path,{cache:'reload'})))
  for(const route of assets.filter(a=>!a.includes('.'))){
    const html=await (await cache.match(route)).text()
    if(!html.includes('name="edition" content="'+release+'"'))throw Error('Inconsistent offline edition')
  }
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim()
  for(const key of await caches.keys())if(key.startsWith(namePrefix)&&key!==cacheName)await caches.delete(key)
})()))
self.addEventListener('fetch',event=>{
  const {request}=event
  const url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==location.origin)return
  const route=url.pathname
  if(request.mode==='navigate'&&/^\/(?:restaurants|guides|saved|about|contact)?(?:\/[a-z0-9-]+)?$/.test(route)){
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName)
      try{
        const response=await fetch(request,{signal:AbortSignal.timeout(8500)})
        if(response.ok&&!response.redirected&&(await response.clone().text()).includes('name="edition" content="'+release+'"'))await cache.put(route,response.clone()).catch(()=>{})
        if(response.status<500)return response
      }catch{}
      const hit=await cache.match(route)
      if(hit)return hit
      return new Response('<meta name="viewport" content="width=device-width"><h1>Roy’s Reserve</h1><p>This page isn’t available offline. Reconnect to view it.</p><a href="/restaurants">Browse the restaurant index</a><script>addEventListener("online",()=>location.reload())</script>',{headers:{'Content-Type':'text/html; charset=utf-8'}})
    })())
  }else if(assets.includes(route)){
    event.respondWith(caches.open(cacheName).then(c=>c.match(route)).then(hit=>hit||fetch(request)))
  }
})
