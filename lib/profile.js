import {escape as e,dollars,out,tabs,save,share,booking,heading,summary,isTasting,needsReview,fallbackBooking,card} from '../public/views.js'
import {categoryNames} from '../public/discovery.js'

const para=value=>value?`<p>${e(value)}</p>`:''
export function dish(item,interactive=false){
 const basis={'Per person':' per guest','Per glass':'','Per bottle':' per bottle','Per ounce':' per oz'}
 const price=item.price!=null?dollars(item.price)+(basis[item.basis]||''):''
 const label=[item.name,item.variant&&!item.name.includes(item.variant)?item.variant:''].filter(Boolean).join(' · ')
 return `<article class="dish" id="dish-${e(item.id)}">
 <div><h3>${e(label)}</h3>${para(item.description)}
 ${item.byRequest&&!/vegan|request/i.test(item.description||'')?'<p class="fine">Request the meatless preparation.</p>':''}</div>
 <div class="item-tools">${price?`<span>${price}</span>`:''}${interactive?`<button type="button" data-add="${e(item.id)}" aria-label="Add ${e(label)} to the order">+</button>`:''}</div>
 </article>`
}
function menuItems(group,interactive){
 const rendered=new Set()
 return group.map(item=>{
   if(rendered.has(item.id))return ''
   const variants=item.variant?group.filter(i=>i.name===item.name&&i.variant&&i.description===item.description):[]
   if(variants.length<2)return dish(item,interactive)
   for(const i of variants)rendered.add(i.id)
   return `<article class="dish portions"><div><h3>${e(item.name)}</h3>${para(item.description)}
   <div class="sizes">${variants.map(i=>`<span id="dish-${e(i.id)}">${interactive?`<button data-add="${e(i.id)}" aria-label="Add ${e(item.name)}, ${e(i.variant)} to the order">+ ${e(i.variant)}</button>`:e(i.variant)}${i.price!=null?`<span class="unit-price"> ${dollars(i.price)}</span>`:''}</span>`).join('')}</div></div></article>`
 }).join('')
}

function menu(r){
 if(!r.items.length)return para(r.tip)+'<p class="soon">Ordering guide coming soon.</p>'
 const names={...categoryNames}
 const sections=[]
 const list=isTasting(r)?['tasting_menu',...Object.keys(names).filter(k=>k!=='tasting_menu')]:Object.keys(names)
 for(const cat of list){
  const group=r.items.filter(i=>i.category===cat)
  if(!group.length)continue
  const label=cat==='other'?group[0].course:names[cat]
  sections.push([label,menuItems(group,r.orders.length>0)])
 }
 return `<div class="order-heading">${r.orders.length?'<a class="text-link" href="#table">The ideal order ↓</a>':''}
 ${!r.priced&&r.menu?out(r.menu,'Menu & pricing','text-link'):''}</div>
 <p id="essentials" hidden></p><p class="preference-note" role="status" hidden></p>${tabs('Menu sections',sections)}<p id="add-status" role="status"></p>`
}
function table(r){
 if(!r.orders.length)return ''
 return `<section id="table" hidden><h2>The ideal order</h2><p class="fine" role="status" id="link-feedback" hidden></p>
 <div class="choices" role="group" aria-label="Party size">${[2,4,6].map(n=>`<button data-party="${n}">${n} people</button>`).join('')}</div>
 <div class="choices" role="group" aria-label="Table preferences">${['Meat & seafood','Vegetarian','Mixed dining'].map(n=>`<button data-diet="${e(n)}">${e(n)}</button>`).join('')}</div>
 <div id="composition"></div><p id="meal-note"></p>
 <div id="meal-content">
 <div id="meal-list"></div><button type="button" class="text-link" id="sweet-toggle" hidden>Include dessert</button><div id="dessert-list"></div>
 <h3>Drinks</h3><div class="choices" role="group" aria-label="Drinks per guest">${['Food only','One each','Two each'].map((t,n)=>`<button data-rounds="${n}">${t}</button>`).join('')}</div>
 <div id="drink-list"></div>
 <details id="custom"><summary>Add dishes or drinks</summary><div id="adjust"></div></details>
 <div id="bill" role="status" aria-live="polite"></div>
 <details id="breakdown"><summary>See the breakdown</summary><div></div></details>
 <div class="order-actions"><button class="text-link" id="restore">Reset order</button><button class="text-link" id="share-order">Share order</button></div>
 <div role="status" id="shared-order"></div></div></section>`
}
function reservations(r){
 const s=r.schedule
 const hour=s.hour===0?'Midnight':s.hour===12?'Noon':s.hour>12?(s.hour-12)+' pm':s.hour+' AM'
 let timing=''
 if(s.type==='rolling'&&s.days)timing=[r.platform,s.days+' days ahead',s.hour!=null?hour+' ET':''].filter(Boolean).join(' · ')
 if(s.type==='matching_month')timing='By phone · One calendar month ahead · '+hour+' ET'
 const calendar=(timing||s.type==='monthly_batch'&&s.monthOffset&&s.batch||s.type==='weekly'&&s.days&&s.weekday!=null)&&s.hour!=null?`<form class="calendar"><label>Dinner date<input type="date" required></label><button class="text-link">Save release to calendar</button><span role="status"></span></form>`:''
 const current=needsReview(r)?'':(timing?`<p class="timing">${e(timing)}</p>`:'')+para(r.how)+calendar
 return `<section id="booking"><h2>How to get a table</h2>
 <div data-booking="${e(r.bookingVerified)}">${current||para(fallbackBooking)}</div>
 <div class="links">${out(r.book,r.platform==='Phone'?'Call to reserve':r.platform==='Restaurant'?'Reservations':r.platform)}${out(r.policy!==r.book?r.policy:null,'Booking policy')}${out(r.phone!==r.book?r.phone:null,'Call restaurant')}${out([r.website,r.site].find(u=>u&&![r.book,r.menu,r.policy].includes(u)),'Restaurant website')}</div></section>`
}
export function profile(r,related=[]){
 const rotatingNote=!r.items.length&&r.tip
 const menuTitle=rotatingNote?'What to look for':r.items.length&&!r.orders.length&&!isTasting(r)?(r.format==='Cocktail bar'?'At the bar':'Menu highlights'):heading(r)
 const tasting=isTasting(r)
 return `<article class="profile" data-id="${r.key}">
 <a class="back" href="/restaurants">← Restaurants</a>${r.items.length?'<button id="compact" class="text-link" aria-pressed="false">At the table</button>':''}
 <div class="intro"><h1>${e(r.name)}</h1><small>${[r.cuisine,r.area,r.format].filter(Boolean).map(e).join(' · ')}</small>
 ${para(summary(r))}<div class="actions">${booking(r)}${out(r.menu,r.menuLabel||'Official menu','text-link')}${save(r,true)}${share}</div>
 <div class="jump">${r.orders.length?'<a href="#table">Ideal order ↓</a>':''}${r.items.length||rotatingNote?`<a href="#order">${menuTitle} ↓</a>`:''}<a href="#booking">How to get a table ↓</a></div></div>
 <div class="columns"><div><section id="order"><h2>${menuTitle}</h2>
 ${r.dietType?`<div class="verdict"><b>Vegetarian · ${e(r.dietType)}</b>${para(r.diet)}</div>`:''}
 ${tasting?para('The kitchen sets the courses for each sitting.'):''}${r.personal?'<h3>Roy’s Pick</h3>'+para(r.personal):''}${menu(r)}</section>
 ${table(r)}</div>
 <aside>${reservations(r)}
 ${(!r.dietType&&r.diet)||(!rotatingNote&&r.tip)?`<section class="dietary"><h2>Good to know</h2>${!r.dietType?para(r.diet):''}${rotatingNote?'':para(r.tip)}</section>`:''}</aside></div>
 ${related.length?`<section><h2>Nearby in ${e(r.area)}</h2><div class="grid">${related.map(a=>card(a)).join('')}</div></section>`:''}</article>
 ${r.book?`<div class="mobile-book">${booking(r)}</div>`:''}`
}
