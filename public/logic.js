// Work in integer cents. Each line is priced in the canonical menu unit.
export function checkCost(items,counts,size,rates,policy={}){
 if(!Number.isInteger(size)||size<1)return null
 const money={food:0,drinks:0}
 for(const [key,n] of Object.entries(counts)){
  if(n===0)continue
  const i=items.find(i=>i.id===key)
  if(!i||!Number.isInteger(n)||n<1||!Number.isFinite(i.price)||i.price<0)return null
  if(!['Per glass','Per item','Per listed item','Per shared order','Per person','Per bottle','Per pizza'].includes(i.basis))return null
  if(i.basis==='Per pizza'&&!i.variant)return null
  const group=['cocktail','mocktail','wine','champagne','sake','beverage_pairing'].includes(i.category)?'drinks':'food'
  money[group]+=Math.round(i.price*100)*n*(i.basis==='Per person'?size:1)
 }
 const subtotal=money.food+money.drinks
 const fee=policy.service??0
 if(!subtotal||![fee,rates.tax,rates.tip].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return null
 const service=Math.round(subtotal*fee)
 const tax=Math.round((subtotal+(policy.serviceTaxable===false?0:service))*rates.tax)
 const tip=fee>0||policy.included?0:Math.round(subtotal*rates.tip)
 const total=subtotal+tax+service+tip
 return {...money,subtotal,perPerson:Math.round(subtotal/size),tax,tip,service,total,perGuest:Math.round(total/size)}
}
export function releaseInstant(iso,schedule){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)||!Number.isInteger(schedule.hour))return null
 const target=new Date(iso+'T12:00:00Z')
 if(!Number.isFinite(+target)||target.toISOString().slice(0,10)!==iso)return null
 if(schedule.type==='rolling'&&Number.isInteger(schedule.days))target.setUTCDate(target.getUTCDate()-schedule.days)
 else if(schedule.type==='matching_month'){
   const d=target.getUTCDate()
   target.setUTCMonth(target.getUTCMonth()-1)
   if(target.getUTCDate()!==d)return null
 }else return null
 const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',hour:'2-digit'})
 const hour=schedule.hour
 target.setUTCHours(hour+5)
 target.setUTCHours(target.getUTCHours()+((hour-Number(zone.format(target))+36)%24-12))
 return Number(zone.format(target))===hour?target:null
}

// Treat an entire selection as one price set. A missing date expires all units.
export function pricingCurrent(r,now=Date.now()){
 return !!r.priced&&r.items.length>0&&r.items.every(i=>{
   const age=now-Date.parse(i.verifiedAt)
   return Number.isFinite(i.price)&&i.price>=0&&age>=0&&age<31*86400000
 })
}
export function expirePricing(r){
 if(!r.priced||pricingCurrent(r))return false
 r.priced=false
 delete r.price
 delete r.priceLabel
 for(const item of r.items)delete item.price
 return true
}
