const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url=process.env.TEST_URL||'http://localhost:3101'
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850}})
  p.setDefaultTimeout(10000)
  await p.addInitScript(()=>{
    localStorage.setItem('rr-saved','[1,4]')
    const observer=new MutationObserver(()=>{
     const el=document.querySelector('meta[name=edition]')
     if(!el||sessionStorage.seen)return
     el.content='00000000000000000000'
     sessionStorage.seen='1'
     observer.disconnect()
    })
    observer.observe(document,{childList:true,subtree:true})
  })
  await p.goto(url+'/contact')
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await p.fill('textarea','Unsent message')
  const simulate=()=>p.evaluate(()=>dispatchEvent(new Event('online')))
  await Promise.all([p.waitForResponse('**/version.json'),simulate()])
  assert.equal(await p.inputValue('textarea'),'Unsent message')
  await p.fill('textarea','')
  await simulate()
  await p.waitForFunction(()=>document.querySelector('meta[name=edition]')?.content!=='00000000000000000000')
  await p.waitForSelector('form textarea')
  await p.click('nav a[href="/saved"]')
  await p.waitForSelector('#saved .card')
  assert.equal(await p.locator('#saved .card').count(),2)
  await p.context().setOffline(true)
  await p.click('nav a[href="/restaurants"]')
  await p.waitForSelector('#total')
  assert.equal(await p.innerText('#total'),'100 restaurants')
  await p.context().setOffline(false)
  await p.goto(url+'/restaurants/naks#table')
  await p.waitForSelector('#table')
  await p.selectOption('#pref','Vegetarian')
  const add=p.locator('#meal-list [data-qty="1"]').first()
  await add.click()
  const order=await p.locator('#meal-list [data-qty="-1"] + span').allTextContents()
  assert.match(await p.innerText('#bill'),/Estimated dining cost/i)
  await p.context().setOffline(true)
  await p.evaluate(()=>{
    const future=Date.now()+32*86400000
    Date.now=()=>future
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.doesNotMatch(await p.innerText('#bill'),/\$/)
  assert.equal(await p.locator('#order .item-tools span').count(),0)
  assert.deepEqual(await p.locator('#meal-list [data-qty="-1"] + span').allTextContents(),order)
  assert(!await p.isVisible('#breakdown'))
  console.log(width,'offline price expiry preserves edited vegetarian quantities')
  console.log(width,'automatic updates, draft protection, saved tables and offline index passed')
  await p.close()
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
