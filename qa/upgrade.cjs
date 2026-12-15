const {chromium}=require('playwright-core')
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const old=process.env.OLD_DIST||'private/previous/v3/dist'
let release=old
const version=dir=>JSON.parse(fs.readFileSync(dir+'/version.json')).version
const server=http.createServer((req,res)=>{
 const route=new URL(req.url,'http://localhost').pathname
 const file=route==='/'?'/index.html':route.includes('.')?route:route+'.html'
 const type={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',json:'application/json'}
 if(!/^\/[a-z0-9/.-]+$/.test(file)||file.includes('..')||!fs.existsSync(release+file)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':type[file.split('.').pop()]||'text/plain','Cache-Control':'no-cache'})
 res.end(fs.readFileSync(release+file))
})
;(async()=>{
 assert.notEqual(version(old),version('dist'))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:375,height:850}})
 const url='http://127.0.0.1:'+server.address().port
 p.setDefaultTimeout(18000)
 await p.goto(url+'/#home')
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
 await p.selectOption('#pref','Vegetarian')
 await p.goto(url+'/restaurants/rubirosa#order')
 await p.click('.profile .save')
 await p.context().setOffline(true)
 await p.reload()
 assert.equal(await p.getAttribute('meta[name=edition]','content'),version(old))
 release='dist'
 await p.context().setOffline(false)
 await p.waitForFunction(expected=>document.querySelector('meta[name=edition]')?.content===expected,version('dist'))
 await p.waitForSelector('#compact')
 assert.equal(await p.inputValue('#pref'),'Vegetarian')
 assert.equal(await p.getAttribute('.profile .save','aria-pressed'),'true')
 await p.waitForFunction(async v=>(await caches.keys()).filter(k=>k.startsWith('roys-reserve-')).join('')==='roys-reserve-'+v,version('dist'))
 await p.reload()
 await p.context().setOffline(true)
 await p.reload()
 await p.waitForSelector('#table')
 assert.equal(await p.getAttribute('meta[name=edition]','content'),version('dist'))
 console.log('Passed offline, reconnect and automatic upgrade',version(old),'to',version('dist'),'with saved and preference state, V4 offline repeat')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
