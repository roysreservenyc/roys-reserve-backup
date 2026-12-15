// Monetary results are integer cents. Treat payment credits as payments, never as discounts.
const cents=x=>Math.round(x*100)
const rateCents=(c,rate)=>Math.floor((c*Math.round(rate*1000000)+500000)/1000000)
const validPrice=(i,now)=>Number.isFinite(i.price)&&i.price>=0&&now-Date.parse(i.verifiedAt)>=0&&now-Date.parse(i.verifiedAt)<31*86400000
export function checkCost(items,counts,size,rates,policy={},now=Date.now()){
 if(!Number.isInteger(size)||size<1)return null
 const money={food:0,dessert:0,drinks:0}
 for(const [key,n] of Object.entries(counts)){
  if(n===0)continue
  const i=items.find(i=>i.id===key)
  if(!i||!Number.isInteger(n)||n<1||n>99||!Number.isFinite(i.price)||i.price<0)return null
  if('verifiedAt' in i&&!validPrice(i,now))return null
  if(!['Per glass','Per item','Per listed item','Per shared order','Per person','Per bottle','Per pizza','Per ounce'].includes(i.basis))return null
  if(i.basis==='Per pizza'&&!i.variant||i.basis==='Per person'&&n!==1)return null
  const group=['cocktail','mocktail','wine','champagne','sake','beverage_pairing'].includes(i.category)?'drinks':i.category==='dessert'?'dessert':'food'
  money[group]+=cents(i.price)*n*(i.basis==='Per person'?size:1)
 }
 const subtotal=money.food+money.dessert+money.drinks
 const rate=policy.service??0
 if(!subtotal||![rate,rates.tax,rates.tip].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return null
 const service=rateCents(subtotal,rate)
 const fixed=policy.fixed??0,booking=policy.booking??0
 if(![fixed,booking].every(x=>Number.isFinite(x)&&x>=0))return null
 let fees=cents(fixed)+cents(booking)*size,credit=0,minimum=0
 for(const charge of [policy.deposit,policy.prepayment].filter(Boolean)){
  if(!Number.isFinite(charge.amount)||charge.amount<0)return null
  if(charge.treatment==='Credited'){
   credit+=cents(charge.amount)
   if(charge.nonrefundable)minimum+=cents(charge.amount)
  }
  else if(charge.treatment==='Additional')fees+=cents(charge.amount)
  else if(charge.treatment!=='None'||charge.amount)return null
 }
 const tax=rateCents(subtotal+(policy.serviceTaxable===false?0:service)+(policy.feeTaxable===false?0:fees),rates.tax)
 const base=policy.tipBasis==='Food only'?subtotal-money.drinks:policy.tipBasis==='Subtotal and fees'?subtotal+service+fees:subtotal
 const tip=policy.included||policy.additionalTip==='None'?0:rateCents(base,rates.tip)
 const bill=subtotal+tax+service+fees+tip
 const total=Math.max(bill,minimum)
 if(!Number.isSafeInteger(total))return null
 return {...money,subtotal,perPerson:Math.round(subtotal/size),tax,tip,service,fees,credit,unused:total-bill,due:Math.max(0,total-credit),total,perGuest:Math.round(total/size)}
}
export function budgetBand(r,rates,now=Date.now()){
 if(!pricingCurrent(r,now))return ''
 const o=r.orders.find(o=>o.size===2&&!o.veg)
 if(!o)return ''
 const basket={}
 let drinks=0
 for(const [id,n] of Object.entries(o.lines)){
  const item=r.items.find(i=>i.id===id)
  if(!item)return ''
  if(item.category==='dessert')continue
  if(['cocktail','mocktail'].includes(item.category))drinks+=n
  basket[id]=n
 }
 const value=drinks===2&&checkCost(r.items,basket,2,rates,o,now)?.perGuest
 return !value?'':value<10000?'Under $100':value<15000?'$100–149':value<20000?'$150–199':'$200+'
}
export function releaseInstant(iso,s){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)||!Number.isInteger(s?.hour)||s.hour<0||s.hour>23)return null
 const target=new Date(iso+'T12:00:00Z')
 if(!Number.isFinite(+target)||target.toISOString().slice(0,10)!==iso)return null
 if(s.type==='rolling'&&Number.isInteger(s.days)&&s.days>0)target.setUTCDate(target.getUTCDate()-s.days)
 else if(s.type==='matching_month'){
  const d=target.getUTCDate()
  target.setUTCMonth(target.getUTCMonth()-1)
  if(target.getUTCDate()!==d)return null
 }else if(s.type==='monthly_batch'&&Number.isInteger(s.monthOffset)&&s.monthOffset>=1&&/^(?:[1-9]|[12]\d|3[01])$/.test(s.batch)){
  target.setUTCMonth(target.getUTCMonth()-s.monthOffset,+s.batch)
  if(target.getUTCDate()!==+s.batch)return null
 }else if(s.type==='weekly'&&Number.isInteger(s.days)&&s.days>0&&Number.isInteger(s.weekday)&&s.weekday>=0&&s.weekday<=6){
  target.setUTCDate(target.getUTCDate()-s.days)
  target.setUTCDate(target.getUTCDate()-(target.getUTCDay()-s.weekday+7)%7)
 }else return null
 // Only one possible local time is acceptable. Skip missing or ambiguous DST hours.
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'})
 const expected=target.toISOString().slice(0,10)+' '+String(s.hour).padStart(2,'0')
 const times=[4,5].map(offset=>new Date(+target+(s.hour+offset-12)*3600000)).filter(d=>fmt.format(d)===expected)
 return times.length===1?times[0]:null
}
export function pricingCurrent(r,now=Date.now()){
 return !!r.priced&&r.items.length>0&&r.items.every(i=>validPrice(i,now))
}
export function expirePricing(r){
 if(!r.priced||pricingCurrent(r))return false
 r.priced=false
 delete r.price
 delete r.priceLabel
 for(const item of r.items)delete item.price
 return true
}
