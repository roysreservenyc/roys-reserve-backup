import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {checkCost,releaseInstant,pricingCurrent} from '../public/logic.js'
import {matchResult,veg,orderByPreference} from '../public/discovery.js'
const {restaurants:rs,rates}=JSON.parse(fs.readFileSync('data/edition.json'))
const venue=id=>rs.find(r=>r.number===id)
const search=q=>rs.filter(r=>matchResult(q,r)).map(r=>r.name)
test('literal search uses allowed public fields only',()=>{
 assert.deepEqual(search('4'),['4 Charles Prime Rib'])
 assert.deepEqual(search(' 4 Charles  '),search('4'))
 assert.deepEqual(search('Polo'),['The Polo Bar'])
 assert.deepEqual(search('RuBiRoSa'),['Rubirosa'])
 assert.deepEqual(search('rezdora'),['Rezdôra'])
 assert.deepEqual(search('zzzzzz'),[])
 assert.deepEqual(search('RR-040'),[])
 assert.deepEqual(search('dosa zzzzzz'),[])
 assert.equal(search('').length,rs.length)
 assert.equal(matchResult('gunpowder dosa',venue(9)).item.name,'Gunpowder Dosa')
 assert.equal(matchResult('espresso martini',venue(40)).item.category,'cocktail')
 assert.equal(search('West Village').length,rs.filter(r=>r.area==='West Village').length)
 assert(veg(orderByPreference(rs,'Vegetarian')[0]))
})
test('all restaurant, item, order and price references are internally consistent',()=>{
 assert.equal(rs.length,100)
 assert.equal(new Set(rs.map(r=>r.key)).size,rs.length)
 const ids=new Set()
 for(const r of rs){
  if(r.format!=='Cocktail bar'&&r.items.length)assert(r.items.some(i=>!['cocktail','mocktail','beverage_pairing','champagne','wine','sake'].includes(i.category)))
  for(const i of r.items){
   assert(!ids.has(i.id));ids.add(i.id)
   assert.equal('price' in i,!!r.priced)
   assert(!Object.hasOwn(i,'sources'))
  }
  for(const o of r.orders){
   const cats=Object.entries(o.lines).map(([id,q])=>{
    assert(Number.isInteger(q)&&q>0)
    return r.items.find(i=>i.id===id).category
   })
   if(o.veg===o.size)assert(!cats.includes('meat_seafood')&&!cats.includes('other'))
   if(o.veg)assert(cats.includes('vegetarian'))
   if(o.veg<o.size)assert(cats.includes('meat_seafood'))
   assert.equal(!!checkCost(r.items,o.lines,o.size,rates,o),r.priced)
  }
 }
})
test('mandatory restaurant regressions',()=>{
 for(const n of [7,9,40]){
  const r=venue(n)
  assert.equal(r.orders.length,9)
  for(const size of [2,4,6])for(const v of [0,size/2,size])assert(r.orders.some(o=>o.size===size&&o.veg===v))
  for(const c of ['cocktail','mocktail','vegetarian','meat_seafood'])assert(r.items.some(i=>i.category===c))
 }
 assert.equal(venue(40).items.filter(i=>i.category==='dessert').length,2)
 assert(!venue(40).priced)
 assert.equal(new Set(venue(40).items.filter(i=>i.name==='Classic').map(i=>i.variant)).size,2)
 assert(venue(40).items.filter(i=>i.category==='vegetarian').every(i=>i.byRequest))
 assert.equal(venue(9).items.find(i=>i.name==='Gunpowder Dosa').price,21)
 assert.equal(venue(9).items.filter(i=>i.category==='dessert').length,0)
 assert(!veg(venue(8))&&veg(venue(1))&&venue(1).dietType==='Limited')
 assert.equal(venue(8).items.find(i=>i.name.includes('Counter')).price,425)
 assert(venue(8).items.every(i=>i.basis==='Per person'))
 assert.match(venue(1).how,/six/)
 assert.match(venue(1).items.find(i=>i.category==='meat_seafood').name,/Cheeseburger/)
 const lasagna=venue(4).items.find(i=>i.name.includes('Lasagna'))
 assert.equal(lasagna.category,'meat_seafood')
 assert.equal(venue(4).orders.find(o=>o.size===6).lines[lasagna.id],2)
 assert.equal(venue(4).items.filter(i=>i.category==='mocktail').length,1)
 assert(venue(4).orders.every(o=>!o.veg))
 assert(venue(10).diet.includes('consommé'))
 assert(!veg(venue(84)))
 assert(venue(11).bookingVerified&&venue(11).schedule.type==='irregular')
})
test('Polo Bar uses matching calendar days and local time across DST',()=>{
 const r=venue(6)
 assert.equal(r.book,'tel:+12122078562')
 assert.equal(r.schedule.type,'matching_month')
 assert.equal(releaseInstant('2027-01-20',r.schedule).toISOString(),'2026-12-20T15:00:00.000Z')
 assert.equal(releaseInstant('2027-07-20',r.schedule).toISOString(),'2027-06-20T14:00:00.000Z')
 assert.equal(releaseInstant('2027-03-31',r.schedule),null)
 assert.equal(releaseInstant('2027-03-32',r.schedule),null)
 assert.equal(releaseInstant('2027-07-21',venue(1).schedule).toISOString(),'2027-06-30T13:00:00.000Z')
 assert.equal(releaseInstant('2027-07-21',venue(40).schedule).toISOString(),'2027-07-14T04:00:00.000Z')
 assert.equal(releaseInstant('2027-07-21',venue(11).schedule),null)
})
test('price publication expires as a set',()=>{
 const r=venue(9),when=Date.parse(r.items[0].verifiedAt)
 assert(pricingCurrent(r,when))
 assert(!pricingCurrent(r,when+31*86400000))
 assert(!pricingCurrent(venue(40),when))
})
test('shared units, zero, incomplete menus, variants, service, tax and gratuity',()=>{
 const items=[{id:'pie',price:30,basis:'Per pizza',variant:'14 inch'},{id:'large',price:40,basis:'Per pizza',variant:'18 inch'},{id:'drink',category:'mocktail',price:15,basis:'Per glass'},{id:'sweet',price:10,basis:'Per item',category:'dessert'},{id:'free',price:0,basis:'Per item'},{id:'unknown',price:null,basis:'Per item'},{id:'fish',price:10,basis:'Market price'},{id:'size',price:10,basis:'Per pizza'}]
 const cost=(q,p)=>checkCost(items,q,2,rates,p)
 for(const key of ['free','unknown','fish','size','bad'])assert.equal(cost({[key]:1}),null)
 assert.equal(cost({large:1,unknown:1}),null)
 assert.equal(cost({large:1,free:1}).subtotal,4000)
 assert.equal(cost({pie:2}).subtotal,6000)
 const lines={pie:1,large:1,drink:2,sweet:1}
 assert.deepEqual(cost(lines),{food:7000,dessert:1000,credit:0,unused:0,due:14176,fees:0,drinks:3000,subtotal:11000,perPerson:5500,service:0,tax:976,tip:2200,total:14176,perGuest:7088})
 assert.equal(cost(lines,{service:0.2}).tip,2200)
 assert.equal(cost(lines,{service:0.2}).tax,1172)
 assert.equal(cost(lines,{service:0.2,serviceTaxable:false}).tax,976)
 assert.equal(cost(lines,{included:true}).tip,0)
 const counter=venue(8).items.find(i=>i.price===425)
 assert.equal(checkCost([counter],{[counter.id]:1},4,rates).subtotal,170000)
})

test('cocktail bars keep menu pricing separate from dinner estimates and dietary claims',()=>{
 for(const id of [73,74]){
  const r=venue(id)
  assert.equal(r.format,'Cocktail bar')
  assert(r.priced && r.items.every(i=>Number.isFinite(i.price)&&i.verifiedAt))
  assert.equal(r.orders.length,0)
  assert.equal(r.items.filter(i=>i.category==='mocktail').length,3)
 }
 assert.equal(venue(74).items.find(i=>i.name==='Celeriac Crumpet').vegetarian,'unknown')
 assert.equal(venue(73).items.find(i=>i.name==='Cookie Plate').vegan,'as_served')
 const coop=venue(38)
 assert(!coop.priced)
 assert.equal(coop.orders.length,15)
 for(const order of coop.orders){
  const count=cat=>coop.items.filter(i=>i.category===cat).reduce((sum,i)=>sum+(order.lines[i.id]||0),0)
  assert.equal(count('vegetarian'),order.veg)
  const sandwiches=coop.items.filter(i=>i.name.endsWith('Fried Chicken'))
  assert.equal(sandwiches.reduce((sum,i)=>sum+(order.lines[i.id]||0),0),order.size-order.veg)
  assert.equal(order.booking,2.5)
 }
})
