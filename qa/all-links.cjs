const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const base=process.env.TEST_URL||'http://localhost:3101'
const restaurants=require('../data/edition.json').restaurants
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  for(const width of [360,1440]){
   const context=await browser.newContext({viewport:{width,height:860},isMobile:width<600,hasTouch:width<600})
   const pages=await Promise.all([context.newPage(),context.newPage()])
   const errors=[]
   await Promise.all(pages.map(async(p,i)=>{
    p.on('pageerror',e=>errors.push(e.message))
    for(const r of restaurants.filter((_,index)=>index%pages.length===i)){
     const url=base+'/restaurants/'+r.slug
     const response=await p.goto(url,{waitUntil:'load'})
     assert.equal(response.status(),200,url)
     const result=await p.evaluate(()=>{
       const urls=sel=>Array.from(document.querySelectorAll(sel),a=>a.getAttribute('href'))
       return {title:document.querySelector('h1').textContent,nav:urls('nav a'),footer:urls('footer a'),links:urls('.intro a'),sticky:urls('.mobile-book a'),width:document.documentElement.scrollWidth}
     })
     assert.equal(result.title,r.name,url)
     assert(result.width<=width,url+' has horizontal overflow')
     assert.deepEqual(result.nav,['/','/restaurants','/guides','/saved','/about'])
     for(const link of ['/contact?topic=Correction','https://tally.so/r/VpzdLJ','/about#privacy'])assert(result.footer.includes(link),url)
     assert(result.links.includes(r.schedule.type==='walk_in'&&r.policy||r.book||r.website||r.map),url)
     if(r.menu)assert(result.links.includes(r.menu),url)
     if(r.book)assert.deepEqual(result.sticky,[r.schedule.type==='walk_in'&&r.policy||r.book],url)
     await p.locator('.intro a').first().click({trial:true,timeout:3500})
    }
   }))
   assert.deepEqual(errors,[])
   console.log(width,restaurants.length,'profiles passed navigation, contact, layout and booking control checks')
   await context.close()
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
