const pw=require('playwright-core'),fs=require('fs'),assert=require('assert/strict')
const {restaurants}=require('../data/edition.json')
const base=process.env.TEST_URL||'http://localhost:3101'
;(async()=>{
for(const engine of ['chromium','webkit','firefox']){
 const b=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']}:{})
 try{
 for(const width of [320,375,390,430,768,1440]){
  const errors=[]
  const context=await b.newContext({viewport:{width,height:840},isMobile:width<=430&&engine!=='firefox',hasTouch:width<=430,acceptDownloads:true})
  const p=await context.newPage()
  p.setDefaultTimeout(9000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{value:undefined,configurable:true})
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}},configurable:true})
  })
  const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),engine+' '+width+' overflow '+p.url())
  await p.goto(base+'/#home')
  await p.waitForSelector('#edit')
  await fit()
  await p.goto(base+'/restaurants')
  await p.waitForSelector('#total')
  const filters=await p.evaluate(()=>{
    const all=[...document.querySelectorAll('#filters select')]
    const counts={}
    for(const s of all){
     counts[s.name]={}
     for(const opt of [...s.options].slice(1)){
      s.value=opt.value
      s.dispatchEvent(new Event('change',{bubbles:true}))
      const n=Number.parseInt(document.querySelector('#total').textContent)
      if(n<=0||n>=100)throw Error(s.name+' '+opt.value+' '+n)
      counts[s.name][opt.value]=n
     }
     s.value=''
    }
    document.querySelector('#clear').click()
    return counts
  })
  for(const key of ['area','cuisine','diet','platform','format','cost'])assert(filters[key],key)
  await p.click('#additional')
  await p.selectOption('[name=diet]','Mixed dining')
  await p.selectOption('[name=area]','West Village')
  await p.fill('#query','Semma')
  assert.equal(await p.innerText('#total'),'1 restaurant')
  await p.press('#query','Escape')
  await p.locator('#results .card-body').first().click()
  await p.waitForSelector('#table')
  await p.goBack()
  await p.waitForSelector('#total')
  assert.equal(await p.inputValue('[name=diet]'),'Mixed dining')
  await p.click('#clear')
  assert.equal(await p.innerText('#total'),'100 restaurants')
  await p.goto(base+'/restaurants/the-polo-bar#table')
  await p.click('[data-party="6"]')
  await p.selectOption('#composition select','4')
  assert.equal(await p.inputValue('#pref'),'Mixed dining')
  await p.click('[data-rounds="2"]')
  await p.click('[data-diet="Meat & seafood"]')
  assert.equal(await p.getAttribute('[data-rounds="1"]','aria-pressed'),'true')
  await p.click('[data-rounds="2"]')
  await p.click('[data-party="4"]')
  assert.equal(await p.getAttribute('[data-rounds="1"]','aria-pressed'),'true')
  await p.click('#breakdown summary')
  await fit()
  await p.focus('#share-order')
  await p.keyboard.press('Enter')
  assert.match(await p.evaluate(()=>window.copied),/The Polo Bar.*4 guests[\s\S]+Estimated total[\s\S]+the-polo-bar#table/)
  await p.selectOption('#pref','Vegetarian')
  assert.equal(await p.locator('#drink-list .quantity').count(),0)
  assert.equal(await p.locator('#meal-list .quantity').count()>0,true)
  await p.reload()
  await p.waitForSelector('#meal-list .quantity')
  assert.equal(await p.inputValue('#pref'),'Vegetarian')
  if(width===390){
   await p.fill('.calendar input','2020-01-10')
   await p.click('.calendar button')
   assert.match(await p.innerText('.calendar [role=status]'),/passed/)
   const yr=new Date().getUTCFullYear()+1
   await p.fill('.calendar input',yr+'-03-31')
   await p.click('.calendar button')
   assert.match(await p.innerText('.calendar [role=status]'),/No matching/)
   await p.fill('.calendar input',yr+'-07-20')
   const [download]=await Promise.all([p.waitForEvent('download'),p.click('.calendar button')])
   const ics=fs.readFileSync(await download.path(),'utf8')
   assert(ics.includes('DTSTART:'+yr+'0620T140000Z')&&ics.includes('The Polo Bar')&&ics.includes('tel:+12122078562'))
  }
  await p.goto(base+'/restaurants/rubirosa#order')
  await p.waitForSelector('[data-panel="Vegetarian"] .dish')
  await p.click('#compact')
  await fit()
  await p.click('#compact')
  await p.selectOption('#pref','Everything')
  await p.goto(base+'/restaurants/4-charles-prime-rib')
  await p.click('[data-choice="Vegetarian"]')
  assert.equal(await p.locator('[data-panel="Vegetarian"] .dish').count(),restaurants[0].items.filter(i=>i.category==='vegetarian').length)
  assert(!(await p.isVisible('#meal-content')))
  await fit()
  assert.deepEqual(errors,[])
  if(engine==='chromium'&&width===320){fs.mkdirSync('private',{recursive:true});fs.writeFileSync('private/filters.json',JSON.stringify(filters,null,2))}
  console.log(engine,width,'pass',Object.values(filters).flatMap(x=>Object.keys(x)).length,'filter values, history, composition, round transitions, clipboard, diet, layout')
  await context.close()
 }
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
