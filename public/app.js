const $=q=>document.querySelector(q)
function readSaved(){
  try {
    const legacy=JSON.parse(localStorage.getItem('tables')||'[]')
    const ids=JSON.parse(localStorage.getItem('rr-saved')||'[]')
    const values=new Set(Array.isArray(ids)?ids:[])
    for(const r of all) if(Array.isArray(legacy)&&legacy.includes(r.legacy)) values.add(r.number)
    return values
  }catch{return new Set()}
}
let saved=readSaved()
function toggle(number){
  if(saved.has(number))saved.delete(number)
  else saved.add(number)
  try {
    localStorage.setItem('rr-saved',JSON.stringify([...saved]))
    localStorage.removeItem('tables')
  }catch{}
}

const $$=q=>[...document.querySelectorAll(q)]
function checkPriceDates(){
 let expired=false
 for(const r of all)if(expirePricing(r)){
  expired=true
  for(const i of r.items)document.getElementById('dish-'+i.id)?.querySelector('.item-tools span,.unit-price')?.remove()
  for(const el of $$('[data-price="'+r.key+'"]'))el.remove()
 }
 if(expired)dispatchEvent(new Event('price-expiry'))
}
checkPriceDates()
const params=new URLSearchParams(location.search)
const oldRoutes={restaurants:'/restaurants',collections:'/guides',contact:'/contact',search:'/restaurants?search=1',drops:'/restaurants',planner:'/restaurants',saved:'/saved'}
const old=location.hash.slice(1).split('/')
if(location.pathname==='/'){
 const oldRestaurant=all.find(r=>r.legacy===old[1])
 if(old[0]==='table'&&oldRestaurant)location.replace(path(oldRestaurant))
 else if(Object.hasOwn(oldRoutes,old[0]))location.replace(oldRoutes[old[0]])
}
for(const link of $$('nav a'))if(location.pathname===link.pathname||link.pathname!=='/'&&location.pathname.startsWith(link.pathname+'/'))link.setAttribute('aria-current','page')
const pref=$('#pref')
try{pref.value=localStorage.getItem('dining-preference')||'Everything'}catch{}
if(!pref.value)pref.selectedIndex=0
function showChoice(box,name){
 if(!box.querySelector('[data-choice="'+name+'"]'))return
 for(const b of box.querySelectorAll('[data-choice]'))b.setAttribute('aria-pressed',b.dataset.choice===name)
 for(const p of box.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==name
}

const current=all.find(r=>r.key===$('.profile')?.dataset.id)
const menuBox=$('#order [data-tabs]')
let localMeal=false
function changePreference(value){
 localMeal=false
 pref.value=value
 try{localStorage.setItem('dining-preference',value)}catch{}
 applyPreference()
 dispatchEvent(new Event('preference'))
}
function applyPreference(){
 if(!menuBox)return
 const essentials=current.items.filter(i=>i.essential&&['meat_seafood','vegetarian'].includes(i.category)&&(['Everything','Mixed dining'].includes(pref.value)||preferenceMatch(i,pref.value))).slice(0,3)
 const quick=$('#essentials')
 quick.hidden=essentials.length<2
 quick.innerHTML='<i>The essentials</i> · '+essentials.map(i=>`<a href="#dish-${i.id}">${escape(i.name)}</a>`).join(' · ')
 const wanted=pref.value
 const choices=[...menuBox.querySelectorAll('[data-choice]')].map(b=>b.dataset.choice)
 const note=$('.preference-note')
 note.hidden=true
 let active=[choices[0]]
 if(wanted==='Mixed dining')active=choices.filter(c=>['Meat & seafood','Vegetarian'].includes(c))
 else if(wanted==='Drinks')active=choices.filter(c=>beverages.some(k=>categoryNames[k]===c)).slice(0,1)
 else if(wanted!=='Everything')active=choices.filter(c=>c===wanted)
 if(wanted==='Mixed dining'&&active.length<2||!active.length){
  note.hidden=false
  note.textContent=wanted==='Drinks'?'There’s no drinks selection here yet.':wanted==='Meat & seafood'?'No separate meat or seafood selection is listed.':current.dietType==='Not accommodated'?current.diet||'This menu cannot accommodate vegetarian diners.':current.diet||'For vegetarian choices beyond these highlights, see the restaurant’s current menu.'
  // Keep the fixed menu visible alongside the dietary limitation.
  if(choices.includes('Menu options')&&(!active.length||isTasting(current)||veg(current)))active=['Menu options']
  else if(!active.length&&wanted==='Drinks')active=[choices[0]]
 }
 for(const b of menuBox.querySelectorAll('[data-choice]'))b.setAttribute('aria-pressed',active.includes(b.dataset.choice))
 for(const panel of menuBox.querySelectorAll('[data-panel]'))panel.hidden=!active.includes(panel.dataset.panel)
}
for(const b of $$('[data-choice]'))b.onclick=()=>{
 const box=b.closest('[data-tabs]')
 if(box===menuBox){
  if(['Vegetarian','Meat & seafood'].includes(b.dataset.choice))return changePreference(b.dataset.choice)
  $('.preference-note').hidden=true
 }
 showChoice(box,b.dataset.choice)
}
pref.onchange=()=>changePreference(pref.value)
applyPreference()
window.addEventListener('pageshow',()=>{
 try{
  if(localMeal)return
  const value=localStorage.getItem('dining-preference')||'Everything'
  if(pref.value!==value&&[...pref.options].some(o=>o.value===value))changePreference(value)
 }catch{}
})
function syncSaved(){
 if($('#saved')){
   const list=all.filter(r=>saved.has(r.number))
   $('#saved').innerHTML=list.length?'<div class="grid">'+list.map(r=>card(r,pref.value)).join('')+'</div>':'<p>Your saved tables will appear here on this device.</p><a class="cta" href="/restaurants">Explore restaurants →</a>'
 }
 for(const el of $$('[data-save]')){
   const on=saved.has(Number(el.dataset.save))
   el.setAttribute('aria-pressed',on)
   if(el.querySelector('span'))el.querySelector('span').textContent=on?'Saved':'Save'
 }
}
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-save]')
 if(el){toggle(Number(el.dataset.save));syncSaved()}
})
window.addEventListener('preference',syncSaved)
window.addEventListener('storage',event=>{
 if(!event.key||event.key==='rr-saved'){saved=readSaved();syncSaved()}
})
syncSaved()
window.addEventListener('pageshow',()=>{saved=readSaved();syncSaved()})
if($('form:not(.calendar,.search)')){
 if(['Correction','Restaurant recommendation'].includes(params.get('topic')))$('[name=topic]').value=params.get('topic')
 $('form:not(.calendar,.search) button').disabled=false
 $('form:not(.calendar,.search)').onsubmit=async e=>{
 e.preventDefault()
 const f=e.target
 f.querySelector('button').disabled=true
 f.querySelector('[role=status]').textContent='Sending…'
 try{
 const res=await fetch('/api/notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))})
 if(res.status===429){f.querySelector('[role=status]').textContent='Please wait a minute, then try sending your note again.';return}
 if(res.status!==201)throw Error()
 f.reset()
 f.querySelector('[role=status]').textContent='Thank you. Your note is in the guide’s inbox.'
 }catch{f.querySelector('[role=status]').textContent='Your note wasn’t sent. Check your connection and details, then try again.'}
 finally{f.querySelector('button').disabled=false}
 }
}
// Keep the last good page visible during an outage or while a reader is writing.
const edition=$('meta[name=edition]').content
let checking=false,pending=false
const editing=()=>!!$('textarea')?.value||!!$('input[type=email]')?.value||!!$('input:focus')||!!$('input[type=date]')?.value
async function checkEdition(){
  checkPriceDates()
  checkBooking()
  if(checking||document.hidden||!navigator.onLine)return
  checking=true
  try{
    const response=await fetch('/version.json',{cache:'no-store',signal:AbortSignal.timeout(9000)})
    if(!response.ok)return
    const {version}=await response.json()
    pending=/^[a-f0-9]{20}$/.test(version)&&version!==edition
    if(!pending||editing())return
    const next=await fetch(location.pathname,{cache:'reload',signal:AbortSignal.timeout(9000)})
    if(!next.ok||!(await next.text()).includes('name="edition" content="'+version+'"')||editing())return
    await navigator.serviceWorker?.getRegistration().then(reg=>reg?.update()).catch(()=>{})
    if(!editing())location.reload()
  }catch{}finally{checking=false}
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{})
setTimeout(checkEdition,4500)
window.addEventListener('online',checkEdition)
window.addEventListener('pageshow',e=>{if(e.persisted)checkEdition()})
document.addEventListener('visibilitychange',checkEdition)
setInterval(checkEdition,300000)
function checkBooking(){
 const el=$('[data-booking]')
 if(el&&el.dataset.booking&&needsReview({bookingVerified:el.dataset.booking}))el.innerHTML='<p>'+fallbackBooking+'</p>'
}
checkBooking()
const compact=$('#compact')
if(compact)compact.onclick=()=>{
 const on=document.body.classList.toggle('at-table')
 compact.setAttribute('aria-pressed',on)
 compact.textContent=on?'Full guide':'At the table'
 $('.profile').scrollIntoView()
}
const calendar=$('.calendar')
if(calendar)calendar.onsubmit=event=>{
 event.preventDefault()
 const input=calendar.querySelector('input')
 const status=calendar.querySelector('[role=status]')
 const booking=current
 const day=releaseInstant(input.value,booking.schedule)
 if(!day){status.textContent='No matching release date. Call the restaurant for its policy.';return}
 if(day<=new Date()||needsReview(booking)){status.textContent='That release has passed or needs reconfirmation.';return}
 const format=d=>d.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Roys Reserve//NYC//EN','BEGIN:VEVENT','UID:'+booking.key+input.value+'@roys-reservevercelapp.vercel.app','DTSTAMP:'+format(new Date()),'DTSTART:'+format(day),'DTEND:'+format(new Date(+day+900000)),'SUMMARY:Check '+booking.name+' for '+input.value,'DESCRIPTION:'+booking.book,'URL:'+booking.book,'END:VEVENT','END:VCALENDAR',''].join('\r\n')
 const anchor=document.createElement('a')
 anchor.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}))
 anchor.download=booking.slug+'.ics'
 anchor.click()
 setTimeout(()=>URL.revokeObjectURL(anchor.href),3000)
 status.textContent='Release reminder for '+day.toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric'})+'. Availability isn’t guaranteed.'
}
for(const b of $$('.share'))b.onclick=async()=>{
 const url=$('link[rel=canonical]').href
 try{
   if(navigator.share)await navigator.share({title:document.title,url})
   else {await navigator.clipboard.writeText(url);b.nextElementSibling.textContent='Link copied'}
 }catch(err){if(err.name!=='AbortError')b.nextElementSibling.textContent=url}
}
if($('.mobile-book')&&'IntersectionObserver'in window){
 const watch=new IntersectionObserver(([entry])=>$('.mobile-book').classList.toggle('visible',entry.boundingClientRect.bottom<0))
 watch.observe($('.intro .reserve'))
}
const query=$('#query')
const suggest=$('#suggestions')
const directory=$('#results')
let amount=Math.floor(Number(params.get('show')))||12
const cuisine=r=>[r.cuisine,family(r)]
const budgetVeg=()=>pref.value==='Vegetarian'?2:pref.value==='Mixed dining'?1:0
let comparisonRounds=['0','1','2'].includes(params.get('drinks'))?Number(params.get('drinks')):budgetVeg()===2?0:1
const bandFor=r=>budgetBand(r,rates,Date.now(),budgetVeg(),comparisonRounds)
function directoryMatch(q,r){
 const cap=/^under \$(\d{1,4})$/i.exec(q.trim())
 if(!cap)return matchResult(q,r)
 const estimate=compareMeal(r,rates,Date.now(),budgetVeg(),comparisonRounds)
 if(estimate&&estimate.perGuest<Number(cap[1])*100)return {rank:2,reason:dollars(estimate.perGuest/100)+' per guest'}
}
const filterMap={
 area:['Neighborhood',r=>r.area],
 cuisine:['Cuisine',cuisine],
 diet:['Vegetarian experience',dietFilters],
 cost:['Meal per guest',bandFor],
 party:['Suggested order',r=>r.orders.map(o=>o.size+' guests')],
 format:['Dining format',r=>r.format],
 platform:['Booking platform',r=>r.platform],
 occasion:['Occasion',r=>r.occasions]
}
function filterMarkup([key,[title,fn]]){
 const choices=[...new Set(all.flatMap(fn).filter(Boolean))].sort()
 if(!choices.length&&key!=='cost')return ''
 return `<label>${escape(title)}<select name="${key}"><option value="">All</option>${choices.map(val=>`<option ${params.get(key)===val?'selected':''}>${escape(val)}</option>`).join('')}</select></label>`
}
function activeFilters(r){
 return $$('#filters select').every(el=>{
   const option=filterMap[el.name][1](r)
   return !el.value|| (Array.isArray(option)?option.includes(el.value):option===el.value)
 })
}
function renderDirectory(sync=false){
 const selectors=$$('#filters select')
 const q=query.value.trim()
 const budget=$('#filters [name=cost]')
 const label=['meat & seafood','mixed dining','vegetarian'][budgetVeg()]
 $('#basis').textContent='For two · '+label+' · '+(comparisonRounds?comparisonRounds+' drink'+(comparisonRounds>1?'s':'')+' each':'food only')+'. Includes tax, tip and known fees. Excludes dessert.'
 const last=budget.value
 const available=[...new Set(all.map(bandFor).filter(Boolean))]
 if(last&&!available.includes(last))available.push(last)
 budget.innerHTML='<option value="">All</option>'+available.sort((a,b)=>['Under $100','$100–149','$150–199','$200+'].indexOf(a)-['Under $100','$100–149','$150–199','$200+'].indexOf(b)).map(v=>`<option ${v===last?'selected':''}>${escape(v)}</option>`).join('')
 for(const b of $$('[data-compare]'))b.setAttribute('aria-pressed',Number(b.dataset.compare)===comparisonRounds)
 const restaurants=orderByPreference(all.filter(r=>directoryMatch(q,r)&&activeFilters(r)),pref.value,q)
 const active=selectors.some(el=>el.value)||q
 const limit=Math.min(amount,restaurants.length)
 const resultCount=restaurants.length+' restaurant'+(restaurants.length===1?'':'s')
 $('#total').textContent=resultCount
 $('#clear').hidden=!active
 $('#additional').textContent='More filters'+(selectors.slice(2).some(el=>el.value)?' · active':'')
 directory.innerHTML=(restaurants.length?`<div class="grid">${restaurants.slice(0,limit).map(r=>{
   const found=directoryMatch(q,r)
   const estimate=(budget.value||/^under \$\d+$/i.test(q))&&compareMeal(r,rates,Date.now(),budgetVeg(),comparisonRounds)
   return card(r,pref.value,found?.item,estimate?dollars(estimate.perGuest/100)+' per guest':found?.reason)
 }).join('')}</div>${limit<restaurants.length?'<button class="cta" id="more">Show more restaurants</button>':''}`:'<p>No results found.</p>')
 if($('#more'))$('#more').onclick=()=>{
   const y=scrollY
   amount+=12
   renderDirectory(true)
   scrollTo(0,y)
   $$('.card-body')[limit]?.focus({preventScroll:true})
 }
 syncSaved()
 if(sync){
  const u=new URL(location.href)
  for(const [k,v] of [['q',q],['drinks',String(comparisonRounds)],['show',amount>12?String(amount):''],...selectors.map(el=>[el.name,el.value])]){
   if(v)u.searchParams.set(k,v)
   else u.searchParams.delete(k)
  }
  u.searchParams.delete('search')
  history.replaceState(null,'',u)
 }
}
window.addEventListener('price-expiry',()=>{if(directory)renderDirectory()})
if(directory){
 query.value=params.get('q')||''
 amount=Math.max(12,Math.min(amount,all.length))
 const fields=Object.entries(filterMap)
 $('#filters').innerHTML=`<div class="filter-head">${fields.slice(0,2).map(filterMarkup).join('')}</div><details ${fields.slice(2).some(([k])=>params.has(k))?'open':''}><summary id="additional">More filters</summary><div class="more-filters">${fields.slice(2).map(filterMarkup).join('')}</div><div class="choices" role="group" aria-label="Compare drinks per guest">${['Food only','One drink','Two drinks'].map((l,n)=>`<button type="button" data-compare="${n}">${l}</button>`).join('')}</div><p id="basis" class="fine"></p></details><div class="result-count"><span id="total" role="status"></span><button class="text-link" id="clear">Clear filters</button></div>`
 for(const b of $$('[data-compare]'))b.onclick=()=>{comparisonRounds=Number(b.dataset.compare);amount=12;renderDirectory(true)}
 $('#filters').onchange=()=>{amount=12;renderDirectory(true)}
 $('#clear').onclick=()=>{
   query.value=''
   for(const el of $$('#filters select'))el.value=''
   amount=12
   renderDirectory(true)
   $('#filters details').open=false
   query.focus()
 }
 renderDirectory()
 if(params.has('search'))query.focus()
 window.addEventListener('preference',()=>{comparisonRounds=budgetVeg()===2?0:1;renderDirectory(true)})
}
if($('#edit')){
 const update=()=>{
   for(const [idx,panel] of $$('#edit [data-panel]').entries()){
     const group=edit[idx]
     panel.innerHTML=editPanel(group,orderByPreference(selection(group,all),pref.value),pref.value)
   }
   syncSaved()
 }
 if(pref.value!=='Everything')update()
 window.addEventListener('preference',update)
}
if(query){
 let highlight=-1
 const close=()=>{
  suggest.hidden=true
  query.setAttribute('aria-expanded','false')
  query.removeAttribute('aria-activedescendant')
  highlight=-1
 }
 const update=()=>{
   close()
   const q=query.value.trim()
   if(!q)return
   const ranked=orderByPreference(directory?all.filter(activeFilters):all,pref.value,q)
   const groups={'Restaurants':[],'Dishes':[],'Drinks':[],}
   for(const r of ranked){
     const match=directoryMatch(q,r)
     if(!match)continue
     if(match.rank<3)groups.Restaurants.push([path(r),r.name+' · '+(match.reason||r.area)])
     for(const item of r.items)if(fold(q)&&(match.item===item||dishMatches(q,item,r))){
       groups[beverages.includes(item.category)?'Drinks':'Dishes'].push([path(r)+'#dish-'+item.id,[item.name,item.variant,r.name].filter(Boolean).join(' · ')])
     }
   }

   let idx=0
   suggest.innerHTML=Object.entries(groups).filter(([,links])=>links.length).map(([title,links])=>`<div role="group" aria-label="${title}"><small>${title}</small>${links.slice(0,4).map(([url,n])=>`<a role="option" tabindex="-1" id="opt${idx++}" aria-selected="false" href="${url}">${escape(n)}</a>`).join('')}</div>`).join('')||'<p>No results found.</p>'
   query.setAttribute('aria-expanded','true')
   suggest.hidden=false
 }
 query.oninput=()=>{
   if(directory){amount=12;renderDirectory(true)}
   update()
 }
 query.onfocus=update
 query.onkeydown=event=>{
   if(event.key==='Escape'){event.preventDefault();close();return}
   const options=$$('#suggestions a')
   if(suggest.hidden||!options.length)return
   if(event.key==='Enter'&&highlight!==-1){event.preventDefault();options[highlight].click()}
   if(!['ArrowDown','ArrowUp'].includes(event.key))return
   event.preventDefault()
   highlight=event.key==='ArrowDown'?(highlight+1)%options.length:highlight<=0?options.length-1:highlight-1
   options.forEach((a,i)=>a.setAttribute('aria-selected',i===highlight))
   options[highlight].scrollIntoView({block:'nearest'})
   query.setAttribute('aria-activedescendant',options[highlight].id)
 }
 document.addEventListener('pointerdown',event=>{if(!event.target.closest('.search'))close()})
 document.addEventListener('focusin',event=>{if(event.target!==query)close()})
 if(directory)query.form.onsubmit=event=>{event.preventDefault();close();query.blur();renderDirectory(true)}
}
if(location.hash.startsWith('#order-')){
 const box=$('#order [data-tabs]')
 if(box){
   const category=Object.values(categoryNames).find(n=>encodeURIComponent(n)===location.hash.slice(7))
   if(category)showChoice(box,category)
   else if(location.hash==='#order-Drinks')showChoice(box,'Cocktails')
   $('#order').scrollIntoView()
 }
}

// Preserve a filtered return link as well as the browser's native history.
if(directory)directory.addEventListener('click',event=>{
 const link=event.target.closest('.card-body')
 if(link)try{sessionStorage.setItem('directoryReturn',JSON.stringify([link.pathname,location.search]))}catch{}
})
if($('.profile .back'))try{
 const [destination,search]=JSON.parse(sessionStorage.getItem('directoryReturn')||'[]')
 if(destination===location.pathname&&search.startsWith('?'))$('.profile .back').href='/restaurants'+search
}catch{}

function showDish(){
 const dish=document.getElementById(location.hash.slice(1))
 const panel=dish?.closest('#order [data-panel]')
 if(!panel)return
 if(['Vegetarian','Meat & seafood'].includes(panel.dataset.panel))changePreference(panel.dataset.panel)
 $('.preference-note').hidden=true
 showChoice(panel.closest('[data-tabs]'),panel.dataset.panel)
 dish.closest('.dish').scrollIntoView({block:'start'})
}
if(location.hash.startsWith('#dish-'))showDish()
window.addEventListener('hashchange',showDish)
