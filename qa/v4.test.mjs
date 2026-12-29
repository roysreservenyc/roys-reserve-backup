import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {matchResult,dishMatches,fold,compatible,dietFilters,orderByPreference} from '../public/discovery.js'
import {checkCost,releaseInstant,budgetBand,pricingCurrent} from '../public/logic.js'
const {restaurants:all,rates,refresh}=JSON.parse(readFileSync('data/edition.json'))
const asOf=Date.parse(refresh)
const results=[]
test('dinner preparations, substantial mixed meals and published booking rules',()=>{
 const venue=n=>all.find(r=>r.number===n)
 const nakazawa=venue(63)
 assert.equal(nakazawa.book,'https://resy.com/cities/new-york-ny/venues/sushi-nakazawa')
 assert.equal(nakazawa.site,'https://www.sushinakazawa.com/new-york')
 assert.equal(nakazawa.dietType,'Not accommodated')
 const au=venue(56)
 assert.equal(au.book,'https://resy.com/cities/new-york-ny/venues/au-cheval-nyc')
 assert.equal(au.policy,'https://www.auchevaldiner.com/nyc/res')
 assert.equal(au.maxParty,6)
 assert.equal(releaseInstant('2027-03-22',au.schedule).toISOString(),'2027-03-01T14:00:00.000Z')
 const una=venue(42)
 assert.equal(una.book,'https://www.opentable.com/booking/restref/availability?rid=1283803')
 assert.equal(releaseInstant('2027-07-16',una.schedule).toISOString(),'2027-07-02T13:00:00.000Z')
 assert.equal(nakazawa.schedule.days,14)
 assert.equal(nakazawa.schedule.hour,12)
 assert.equal(releaseInstant('2027-07-20',nakazawa.schedule).toISOString(),'2027-07-06T16:00:00.000Z')
 assert.equal(venue(90).items.find(i=>i.name==='Baba au rhum').vegetarian,'as_served')
 assert(!venue(90).items.some(i=>i.name.includes('Aubergine')))
 assert(venue(34).items.some(i=>i.vegan==='modified'))
 assert.equal(venue(60).orders.length,15)
 for(const n of [16,60])for(const order of venue(n).orders){
  const capacity=venue(n).items.filter(i=>i.main&&compatible(i)).reduce((sum,i)=>sum+(order.lines[i.id]||0),0)
  assert.equal(capacity,order.veg)
  if(order.veg===order.size)assert(venue(n).items.filter(i=>order.lines[i.id]).every(compatible))
 }
 assert.equal(venue(16).items.filter(i=>i.name==='Moqueca').length,2)
 assert(!venue(16).priced)
 for(const n of [2,3]){
  const r=venue(n)
  const beers=r.items.filter(i=>i.category==='na_beer')
  assert.equal(beers.length,3)
  assert(!matchResult('mocktail',r))
  assert(r.items.filter(i=>i.category==='other').every(i=>!compatible(i)))
  for(const o of r.orders){
   const cost=checkCost(r.items,o.lines,o.size,rates,o,asOf)
   assert.equal(cost.credit,5000*o.size)
   assert.equal(cost.due,cost.total-cost.credit)
   const added=checkCost(r.items,{...o.lines,[beers[0].id]:1},o.size,rates,o,asOf)
   assert.equal(added.drinks-cost.drinks,n===2?1000:900)
   if(n===2)assert.equal(cost.subtotal,{2:19300,4:44200,6:72900}[o.size])
  }
 }
 const dough=venue(2).items.find(i=>i.name==='Charred Pizza Dough with Clams')
 assert.equal(dough.basis,'Per person')
 assert.equal(dough.price,23)
 assert.equal(checkCost([dough],{[dough.id]:2},4,rates,{},asOf),null)
 assert.equal(venue(1).items.filter(i=>i.category==='vegetarian'&&compatible(i)).length,7)
})
test('full edition, literal and punctuation-normalized search, diets and scenario integrity',()=>{
 assert.equal(all.length,100)
 assert.equal(new Set(all.map(r=>r.slug)).size,all.length)
 for(const r of all){
  const variants=[r.name,r.name.toLowerCase(),r.name.toUpperCase(),r.name.substring(0,Math.max(2,r.name.length>>1)),'  '+r.name.replaceAll(' ','  ')+' ',r.name.replace(/[’']/g,'').replace(/[-.,]/g,' '),r.name.normalize('NFD').replace(/\p{M}/gu,'')]
  for(const q of variants)assert(matchResult(q,r)?.rank<=1,q)
  const seen=new Set()
  for(const i of r.items){
   assert(!seen.has(i.id));seen.add(i.id)
   assert.match(i.id,new RegExp('^'+r.key+'-'))
   assert(dishMatches(i.name,i,r),i.name)
   const hit=matchResult(i.name,r)
   assert(hit&& (hit.rank<3||fold(hit.item.name)===fold(i.name)),i.name)
   for(const flag of ['vegetarian','vegan'])assert(['as_served','modified','unknown','no'].includes(i[flag]))
   if(i.category==='vegetarian')assert(compatible(i)&&dietFilters(r).length)
   if(i.main)assert(compatible(i))
   assert(Number.isInteger(i.rank)&&i.rank>0)
  }
  if(r.dietType==='Not accommodated')assert(!dietFilters(r).length&&!orderByPreference([r],'Vegetarian').length)
  if(r.dietType==='Limited')assert(dietFilters(r).includes('Limited'))
  if(!r.dietType)assert(!dietFilters(r).length)
  const scenarios=[]
  for(const size of [2,4,6])for(let n=0;n<=size;n++){
   const orders=r.orders.filter(o=>o.size===size&&o.veg===n)
   assert(orders.length<=1)
   const o=orders[0]
   const row={size,veg:n,standard:[0,size/2,size].includes(n),present:!!o,rounds:0}
   scenarios.push(row)
   if(!o)continue
   const lines=Object.entries(o.lines).map(([id,q])=>[r.items.find(i=>i.id===id),q])
   assert(lines.length>0&&lines.every(([i,q])=>i&&Number.isInteger(q)&&q>=1&&q<=99))
   if(n===size)assert(lines.every(([i])=>compatible(i)))
   if(n>0)assert(lines.some(([i])=>compatible(i)&&i.main))
   if(n<size)assert(lines.some(([i])=>i.category==='meat_seafood'))
   if(size>r.maxParty)assert.fail('party limit')
   for(const round of [0,1,2]){
    if(round&&!lines.some(([i])=>['cocktail','mocktail','na_beer'].includes(i.category)))continue
    const counts=Object.fromEntries(lines.map(([i,q])=>[i.id,q*(['cocktail','mocktail','na_beer'].includes(i.category)?round:1)]))
    const result=checkCost(r.items,counts,size,rates,o,asOf)
    row.rounds++
    if(!pricingCurrent(r,asOf)){assert.equal(result,null);continue}
    // Independent reference in hundredths, using integer rational half-up rounding.
    const base=lines.reduce((s,[i])=>s+Math.round(i.price*100)*counts[i.id]*(i.basis==='Per person'?size:1),0)
    const service=Math.floor((base*Math.round(o.service*100)+50)/100)
    const fees=Math.round((o.fixed+o.booking*size)*100)
    const tax=Math.floor(((base+(o.serviceTaxable?service:0)+(o.feeTaxable?fees:0))*8875+50000)/100000)
    const tip=o.included?0:Math.floor((base+2)/5)
    const total=Math.max(base+service+fees+tax+tip,o.deposit.nonrefundable?o.deposit.amount*100:0)
    assert.deepEqual([result.subtotal,result.service,result.fees,result.tax,result.tip,result.total,result.perGuest],[base,service,fees,tax,tip,total,Math.round(total/size)],r.name)
   }
  }
  results.push({id:r.key,searchVariants:variants.length,items:seen.size,filters:dietFilters(r),budget:budgetBand(r,rates,asOf),scenarios})
 }
 for(const q of ['4','63','550','4 Charles','Polo','Rubirosa','Carbone','Gunpowder Dosa','martini','pizza','tiramisu','West Village','Italian','zzzzzz','']){
  const matches=all.filter(r=>matchResult(q,r))
  if(/^\d+$/.test(q))for(const r of matches)assert(r.name.includes(q)||matchResult(q,r).item?.name.includes(q))
  if(q==='zzzzzz')assert.equal(matches.length,0)
  else if(!q)assert.equal(matches.length,100)
  else assert(matches.length,q)
 }
 mkdirSync('private',{recursive:true})
 writeFileSync('private/scenarios.json',JSON.stringify(results,null,2))
})
test('service, payment and freshness boundary cases',()=>{
 const i={id:'a',price:100,basis:'Per person',verifiedAt:refresh}
 const cost=p=>checkCost([i],{a:1},2,rates,p,asOf)
 const c=cost({service:.1,fixed:3,booking:2,serviceTaxable:false,feeTaxable:true,deposit:{amount:10,treatment:'Credited'},prepayment:{amount:5,treatment:'Credited'}})
 assert.equal(c.tax,1837)
 assert.equal(c.tip,4000)
 assert.equal(c.credit,1500)
 assert.equal(c.due,c.total-1500)
 assert.equal(cost({included:true}).tip,0)
 assert.equal(cost({service:.2,tipBasis:'Subtotal and fees'}).tip,4800)
 assert.equal(checkCost([i],{a:2},2,rates,{},asOf),null)
 assert.equal(checkCost([i],{a:1},2,rates,{},asOf+31*86400000),null)
 assert.equal(checkCost([{...i,basis:'Per ounce'}],{a:3},2,rates,{},asOf).subtotal,30000)
})
test('batch, weekly, leap days, year boundaries and DST',()=>{
 const rolling={type:'rolling',hour:10,days:1}
 assert.equal(releaseInstant('2028-03-01',rolling).toISOString(),'2028-02-29T15:00:00.000Z')
 assert.equal(releaseInstant('2027-01-01',rolling).getUTCFullYear(),2026)
 assert.equal(releaseInstant('2027-03-15',{...rolling,hour:2}),null)
 assert.equal(releaseInstant('2027-11-08',{...rolling,hour:1}),null)
 assert.equal(releaseInstant('2027-01-02',{type:'monthly_batch',batch:'1',monthOffset:1,hour:12}).toISOString(),'2026-12-01T17:00:00.000Z')
 assert.equal(releaseInstant('2027-07-29',{type:'weekly',weekday:1,days:7,hour:9}).toISOString(),'2027-07-19T13:00:00.000Z')
 for(const s of [{type:'phone'},{type:'irregular'},{type:'weekly'},{type:'monthly_batch'},{...rolling,hour:25}])assert.equal(releaseInstant('2027-03-04',s),null)
})
test('every priced experience uses one per-person multiplier, including pairings',()=>{
 for(const r of all)for(const i of r.items.filter(i=>i.basis==='Per person'&&r.priced)){
  for(const size of [2,4,6].filter(n=>n<=(r.maxParty||6))){
   assert.equal(checkCost(r.items,{[i.id]:1},size,rates,{},asOf).subtotal,Math.round(i.price*100)*size)
   assert.equal(checkCost(r.items,{[i.id]:size},size,rates,{},asOf),null)
  }
 }
})

import {orderFragment,readOrder,compareMeal} from '../public/logic.js'
test('shared drafts round-trip all approved combinations and reprice from the receiver’s menu',()=>{
 let count=0
 for(const r of all)for(const o of r.orders){
  const draft={...o.lines}
  const ids=Object.keys(draft)
  const perGuest=id=>r.items.find(i=>i.id===id).basis==='Per person'
  for(const fixed of ids.filter(perGuest)){
   assert.equal(draft[fixed],1)
   const invalid=orderFragment(r,o,{...draft,[fixed]:2},rates,asOf)
   assert(readOrder(invalid,r,rates,asOf).issue)
  }
  const id=ids.find(key=>!perGuest(key))??ids[0]
  if(!perGuest(id))draft[id]++
  const link=orderFragment(r,o,draft,rates,asOf)
  assert(link.length<=2400)
  const result=readOrder(link,r,rates,asOf)
  assert.equal(result.order,o)
  assert.deepEqual(result.draft,draft)
  assert(!readOrder(link,all.find(t=>t.key!==r.key),rates,asOf).order)
  const parts=link.split('/')
  const first=parts.at(-1).split('.')[0]
  for(const value of ['RR-999-I-INVALID~1','__proto__~1',id+'~0',id+'~100',id+'~-1',id+'~1.25',first+'.'+first,'a'.repeat(2500)]){
   const bad=parts.slice(0,-1).concat(value).join('/')
   assert(readOrder(bad,r,rates,asOf).issue)
  }
  if(o.veg===o.size){
   const bad=r.items.find(i=>!compatible(i))
   if(bad){
    const result=readOrder(link+'.'+bad.id+'~1',r,rates,asOf)
    assert(!result.draft[bad.id])
    assert.match(result.message,/left out/)
   }
  }
  const updated=structuredClone(r)
  updated.items=updated.items.filter(i=>i.id!==id)
  const removed=readOrder(link,updated,rates,asOf)
  assert(removed.issue||removed.message.includes('left out'))
  if(pricingCurrent(r,asOf)){
   const menu=structuredClone(r)
   menu.items.find(i=>i.id===id).price+=1
   assert.match(readOrder(link,menu,rates,asOf).message,/estimate has changed/)
   assert.match(readOrder(link,r,rates,asOf+32*86400000).message,/unavailable/)
  }
  count++
 }
 assert(count>0)
 console.log('Shared order checks',count)
})
test('budget comparisons respect diet, time, and the actual number of drinks',()=>{
 const venue=n=>all.find(x=>x.number===n)
 for(const r of all)for(const diners of [0,1,2])for(const rounds of [0,1,2]){
  const o=r.orders.find(o=>o.size===2&&o.veg===diners)
  const actual=compareMeal(r,rates,asOf,diners,rounds)
  if(!o||!pricingCurrent(r,asOf)){assert.equal(actual,null);continue}
  let drinks=0,food=0,items=0
  for(const [id,n]of Object.entries(o.lines)){
    const item=r.items.find(x=>x.id===id)
    const price=Math.round(item.price*100)*n*(item.basis==='Per person'?2:1)
    if(['cocktail','mocktail','na_beer'].includes(item.category)){items+=n;drinks+=price*rounds}
    else if(item.category!=='dessert')food+=price
  }
  if(rounds&&items!==2)assert.equal(actual,null)
  else assert.deepEqual([actual.food,actual.dessert,actual.drinks,actual.subtotal],[food,0,drinks,food+drinks])
 }
 for(const q of ['4charles','Four Charles'])assert(matchResult(q,venue(1)))
 assert.equal(matchResult('6 guests',venue(44)),undefined)
 assert(matchResult('2 guests',venue(44)))
 assert(matchResult('vegetarian',venue(44)))
 assert(!matchResult('vegetarian',venue(8)))
 assert(matchResult('Open Table',venue(4)))
 assert(matchResult('zero proof',venue(9)))
})
