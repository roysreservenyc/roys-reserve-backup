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
  const group=['cocktail','mocktail','na_beer','wine','champagne','sake','beverage_pairing'].includes(i.category)?'drinks':i.category==='dessert'?'dessert':'food'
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
// One consistent comparison meal, excluding dessert. A missing drink or
// incompatible table never falls back to a different diet or to food alone.
export function compareMeal(r,rates,now=Date.now(),vegetarians=0,rounds=1){
 if(!pricingCurrent(r,now)||![0,1,2].includes(rounds))return null
 const o=r.orders.find(o=>o.size===2&&o.veg===vegetarians)
 if(!o)return null
 const basket={}
 let drinks=0
 for(const [id,n] of Object.entries(o.lines)){
  const item=r.items.find(i=>i.id===id)
  if(!item)return null
  if(item.category==='dessert')continue
  const beverage=['cocktail','mocktail','na_beer','sake','wine','champagne','beverage_pairing'].includes(item.category)
  if(beverage)drinks+=n
  basket[id]=beverage?n*rounds:n
 }
 if(rounds&&drinks!==2)return null
 return checkCost(r.items,basket,2,rates,o,now)
}
export function budgetBand(r,rates,now=Date.now(),vegetarians=0,rounds=1){
 const value=compareMeal(r,rates,now,vegetarians,rounds)?.perGuest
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

// Only public identifiers and quantities travel in the fragment. Hashes are
// change notices, never price inputs or proof that a sender is trusted.
function mealDigest(input){
 let hash=2166136261
 for(const c of JSON.stringify(input))hash=Math.imul(hash^c.charCodeAt(0),16777619)
 return (hash>>>0).toString(36)
}
function mealStamp(r,o,draft,rates,now){
 const rows=r.items.filter(i=>draft[i.id]).sort((a,b)=>a.id.localeCompare(b.id))
 const cost=pricingCurrent(r,now)&&checkCost(r.items,draft,o.size,rates,o,now)
 return [mealDigest(rows.map(i=>[i.id,i.name,i.variant,i.basis,i.byRequest,i.vegetarian,i.category])),
  cost?mealDigest([rows.map(i=>[i.id,i.price]),cost]):'na']
}
export function orderFragment(r,o,draft,rates,now=Date.now()){
 const entries=Object.keys(draft).filter(id=>draft[id]).sort().map(id=>id+'~'+draft[id])
 return ['#table','v1',r.key,o.size,o.veg,...mealStamp(r,o,draft,rates,now),entries.join('.')].join('/')
}
export function readOrder(hash,r,rates,now=Date.now()){
 if(!hash.startsWith('#table/'))return null
 const bad={issue:'This link doesn’t match a current order here. Showing the regular guide.'}
 if(hash.length>2400)return bad
 const fields=hash.split('/')
 const [,v,key,size,count,menu,bill,items]=fields
 if(fields.length!==8||v!=='v1'||key!==r.key||!(/^[246]$/.test(size)&&/^[0-6]$/.test(count))||![menu,bill].every(x=>/^[0-9a-z]{1,7}$/.test(x)))return bad
 const o=r.orders.find(o=>o.size===+size&&o.veg===+count)
 if(!o)return {issue:'That table combination is no longer listed. Choose another order below.'}
 const draft={},seen=new Set()
 let removed=false
 for(const row of items.split('.')){
  const match=/^(RR-\d{3}-I-[A-Z0-9]{1,32})~([1-9]\d?)$/.exec(row)
  if(!match||!match[1].startsWith(key+'-I-')||seen.has(match[1]))return bad
  const [,id,n]=match
  seen.add(id)
  const i=r.items.find(i=>i.id===id)
  if(!i||o.size===o.veg&&!['as_served','modified'].includes(i.vegetarian)){removed=true;continue}
  if(i.basis==='Per person'&&+n!==1)return bad
  draft[id]=+n
 }
 if(!Object.keys(draft).length)return {issue:'Those choices are no longer available. Showing the regular guide.'}
 const [m,b]=mealStamp(r,o,draft,rates,now)
 const notes=['Shared order for '+size+'. You can adjust it here.']
 if(removed)notes.push('Unavailable or incompatible items were left out. Review the remaining quantities.')
 else if(m!==menu)notes.push('Menu details have changed. Check the dishes and portions.')
 if(b!==bill)notes.push(b==='na'?'A current estimate is unavailable.':'The estimate has changed. Amounts use current prices and fees.')
 return {order:o,draft,message:notes.join(' ')}
}
