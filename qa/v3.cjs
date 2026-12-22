const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const base=process.env.TEST_URL||'http://localhost:3101'
const {restaurants}=require('../data/edition.json')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  for(const width of [320,375,390,430,768,1440]){
   const ctx=await browser.newContext({viewport:{width,height:850},isMobile:width<760,hasTouch:width<760})
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.shared=data}}))
   const p=await ctx.newPage(), errors=[]
   p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(12000)
   async function check(){
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&!Array.from(document.images).some(i=>!i.src.includes('logo'))),width+' layout or photo '+p.url())
    assert.doesNotMatch(await p.innerText('body'),/\bNaN\b|\bundefined\b|\bnull\b|Confirm preparation|Research pending|Candidate —|\$0\b/)
   }
   await p.goto(base+'/restaurants')
   for(const [q,pattern] of [['4',/^4 Charles Prime Rib$/],[' 4 Charles ',/^4 Charles Prime Rib$/],['Polo',/^The Polo Bar$/],['Rubirosa',/^Rubirosa$/],['rubirosa',/^Rubirosa$/],['gunpowder dosa',/Semma/],['zzzzzz',/^$/]]){
    await p.fill('#query',q)
    assert.match((await p.locator('#results .card h3').allTextContents()).join('|'),pattern)
    if(q==='zzzzzz')assert.match(await p.innerText('body'),/No results found\./)
    if(q==='gunpowder dosa')assert.match(await p.innerText('#results'),/Gunpowder Dosa/i)
   }
   await p.fill('#query','')
   assert.equal(await p.innerText('#total'),'100 restaurants')
   await p.selectOption('[name=area]','West Village')
   await p.fill('#query','Rubirosa')
   assert.equal(await p.locator('#results h3').count(),0)
   await check()
   await p.selectOption('#pref','Meat & seafood')
   await p.goto(base+'/restaurants/the-four-horsemen#order')
   assert.equal(await p.inputValue('#pref'),'Meat & seafood')
   for(const pref of ['Meat & seafood','Vegetarian','Mixed dining','Drinks','Everything']){
    await p.selectOption('#pref',pref)
    assert(await p.locator('#order [data-panel="Menu options"] .dish').first().isVisible())
    await check()
   }
   await p.goto(base+'/restaurants/rubirosa#order')
   await p.reload()
   await p.waitForSelector('#table')
   for(const name of ['Cocktails','Mocktails','Desserts','Vegetarian','Meat & seafood']){
    await p.locator('#order [data-choice="'+name+'"]').click()
    assert(await p.locator('#order [data-panel="'+name+'"] .dish').first().isVisible())
    await check()
   }
   await p.selectOption('#pref','Vegetarian')
   await p.reload()
   assert.equal(await p.inputValue('#pref'),'Vegetarian')
   assert(await p.isVisible('[data-panel="Vegetarian"]'))
   assert(!await p.isVisible('[data-panel="Meat & seafood"]'))
   await p.selectOption('#pref','Mixed dining')
   assert(await p.isVisible('[data-panel="Vegetarian"]')&&await p.isVisible('[data-panel="Meat & seafood"]'))
   let tests=0
   for(const r of restaurants.filter(r=>r.orders.length)){
    await p.goto(base+'/restaurants/'+r.slug+'#table')
    await p.waitForSelector('#table')
    await p.selectOption('#pref','Meat & seafood')
    tests+=await p.evaluate(r=>{
     const $=s=>document.querySelector(s)
     function ok(x,message){if(!x)throw Error(r.name+' '+message)}
     const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%100?2:0}).format(n/100)
     const qty=id=>Number($('[data-item="'+id+'"]').nextElementSibling.textContent)
     let n=0
     for(const o of r.orders){
      $('[data-party="'+o.size+'"]').click()
      const diet=o.veg===0?'Meat & seafood':o.size===o.veg?'Vegetarian':'Mixed dining'
      $('[data-diet="'+diet+'"]').click()
      if(o.veg&&o.veg!==o.size&&o.veg!==o.size/2){
        const select=$('#composition select')
        select.value=String(o.veg)
        select.dispatchEvent(new Event('change'))
      }
      ok($('#pref').value===diet&& !$('#meal-content').hidden,'preference mismatch')
      $('#restore').click()
      window.shared=null
      $('#share-order').click()
      ok(window.shared?.text.includes(r.name)&&window.shared.text.includes(o.veg+' vegetarian')&&window.shared.url.includes('/'+r.slug+'#table/v1/'+r.key+'/'),'share detail')
      for(const id of Object.keys(o.lines))ok(window.shared.text.includes(r.items.find(i=>i.id===id).name),'missing shared item')
      ok(!!r.priced===window.shared.text.includes('Estimated total'),'share price')
      for(const rounds of (Object.keys(o.lines).some(id=>['cocktail','mocktail','na_beer'].includes(r.items.find(i=>i.id===id).category))?[0,1,2]:[0])){
       $('[data-rounds="'+rounds+'"]').click()
       let subtotal=0
       const actual=[...document.querySelectorAll('#meal-list [data-qty="-1"],#dessert-list [data-qty="-1"],#drink-list [data-qty="-1"]')].map(b=>b.dataset.item)
       const expected=[]
       for(const [id,q] of Object.entries(o.lines)){
        const i=r.items.find(i=>i.id===id)
        const count=['cocktail','mocktail','na_beer'].includes(i.category)?q*rounds:q
        if(!count)continue
        expected.push(id)
        ok(qty(id)===count,'wrong quantity '+id)
        if(o.veg===o.size)ok(['as_served','modified'].includes(i.vegetarian),'diet')
        if(r.priced)subtotal+=Math.round(i.price*100)*count*(i.basis==='Per person'?o.size:1)
       }
       ok(actual.sort().join()===expected.sort().join(),'wrong items')
       const bill=$('#bill').innerText
       ok(r.priced?bill.includes(money(subtotal)+' for')&&bill.includes(money(Math.round(subtotal/o.size))+' per guest'):!bill.includes('$'),'bill '+bill)
       ok(document.documentElement.scrollWidth<=innerWidth,'overflow')
       n++
      }
      $('#restore').click()
      const add=$('#meal-list [data-qty="1"]'), id=add.dataset.item
      const old=$('#bill').innerText
      add.click()
      ok(qty(id)===o.lines[id]+1&&(!r.priced||old!==$('#bill').innerText),'add and reprice')
      for(let t=0;t<=o.lines[id];t++)$('#meal-list [data-item="'+id+'"][data-qty="-1"]').click()
      ok(!$('#meal-list [data-item="'+id+'"]'),'remove')
      $('#restore').click()
      ok(qty(id)===o.lines[id]&&old===$('#bill').innerText,'reset')
      $('[data-rounds="0"]').click()
      for(const cat of ['cocktail','mocktail','na_beer']){
       const drink=r.items.find(i=>i.category===cat)
       if(!drink)continue
       if(o.veg===o.size&&!['as_served','modified'].includes(drink.vegetarian)){
        ok(!$('#adjust [data-item="'+drink.id+'"]'),'unverified drink')
        continue
       }
       $('#adjust [data-item="'+drink.id+'"][data-qty="1"]').click()
       ok(qty(drink.id)===1,'drink add')
       $('#drink-list [data-item="'+drink.id+'"][data-qty="-1"]').click()
       ok(!$('#drink-list [data-item="'+drink.id+'"]'),'drink remove')
      }
     }
     return n
    },r)
    await p.click('#restore');await p.click('#custom summary');await check()
    if(r.priced){await p.click('#breakdown summary');await check()}
    await p.click('#compact')
    assert(!(await p.isVisible('#booking'))&&await p.isVisible('#table'))
    await p.click('#compact')
    assert(await p.isVisible('#booking'))
    if(r.slug==='don-angie'){
     await p.selectOption('#pref','Vegetarian')
     assert(!await p.isVisible('#meal-content'))
     assert.match(await p.innerText('#meal-note'),/verified meal/)
    }
   }
   await p.goto(base+'/restaurants/atomix')
   assert.match(await p.innerText('.profile'),/vegetarian or vegan/)
   assert.equal(await p.locator('#table').count(),0)
   await check()
   await p.goto(base+'/restaurants/the-polo-bar')
   assert.equal(await p.getAttribute('.intro .reserve','href'),'tel:+12122078562')
   assert.match(await p.innerText('#booking'),/One calendar month ahead · 10 am ET/i)
   await check()
   assert.deepEqual(errors,[])
   console.log(width,'px passed',tests,'meal/round combinations, search, preference, quantities, billing, reset, deep links, phone and layout')
   await ctx.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
