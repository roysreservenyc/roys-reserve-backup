if(current&&!$('#table')&&location.hash.startsWith('#table/')){
 const notice=document.createElement('p')
 notice.textContent='This shared order is no longer available. See the current menu below.'
 $('#order').prepend(notice)
 notice.scrollIntoView()
}
if($('#table')){
 const restaurant=current
 const drink=i=>beverages.includes(i.category)
 let desserts={},changing=null,size=2, vegCount=0, order, draft={},rounds=1
 const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%100?2:0}).format(n/100)
 const label=i=>[i.name,i.variant&&!i.name.includes(i.variant)?i.variant:''].filter(Boolean).join(' · ')
 const allowed=i=>vegCount!==size||compatible(i)
 function quantity(i){
   const n=draft[i.id]||0
   return `<div class="quantity"><span>${escape(label(i))}${i.byRequest&&vegCount>0?' <small>· request '+(i.vegan==='modified'?'vegan':'vegetarian')+'</small>':''}${restaurant.priced&&i.price!=null?' <small>'+dollars(i.price)+(i.basis==='Per person'?' per guest · '+money(Math.round(i.price*100)*size)+' for the table':'')+'</small>':''}</span><div>
   <button data-item="${i.id}" data-qty="-1" aria-label="Remove one ${escape(label(i))}" ${n?'':'disabled'}>−</button>
   <span>${n}</span><button data-item="${i.id}" data-qty="1" aria-label="Add one ${escape(label(i))}" ${n>=(i.basis==='Per person'?1:99)?'disabled':''}>+</button></div></div>`
 }
 function setDrinks(n){
   rounds=n
   for(const i of restaurant.items.filter(drink))draft[i.id]=(order.lines[i.id]||0)*n
 }
 function selectOrder(count,keepDrinks=false){
   const prior=order&&order.size===size&&keepDrinks?draft:null
   desserts={}
   $('#link-feedback').hidden=true
   vegCount=count
   order=restaurant.orders.find(o=>o.size===size&&o.veg===count)
   draft=order?{...order.lines}:{}
   const drinks=restaurant.items.filter(i=>drink(i)&&allowed(i))
   const wasCustom=prior&&order&&rounds===-1
   if(prior&&order&&drinks.length&&(wasCustom||rounds===0)&&restaurant.items.some(i=>drink(i)&&prior[i.id]!=null)){
     for(const i of drinks)draft[i.id]=prior[i.id]||0
   }
   rounds=[0,1,2].find(n=>drinks.every(i=>(draft[i.id]||0)===(order?.lines[i.id]||0)*n))??-1
   $('#add-status').textContent=''
   draw()
 }
 function followPreference(keepDrinks=false){
   const options=restaurant.orders.filter(o=>o.size===size)
   const standard=options.find(o=>!o.veg)||options[0]
   selectOrder(changing??(pref.value==='Vegetarian'?size:pref.value==='Mixed dining'?size/2:pref.value==='Meat & seafood'?0:standard?.veg??0),keepDrinks)
 }
 function draw(){
   const options=restaurant.orders.filter(o=>o.size===size).sort((a,b)=>a.veg-b.veg)
   $('#shared-order').replaceChildren()
   const names=['Meat & seafood','Mixed dining','Vegetarian']
   const count=value=>[0,size/2,size][names.indexOf(value)]
   for(const b of $$('[data-party]')){
     b.setAttribute('aria-pressed',+b.dataset.party===size)
     b.disabled=!restaurant.orders.some(o=>o.size===+b.dataset.party)
   }
   for(const b of $$('[data-diet]')){
     const value=count(b.dataset.diet)
     b.disabled=!options.some(o=>o.veg===value)
     b.setAttribute('aria-pressed',value===vegCount||value===size/2&&vegCount>0&&vegCount<size)
   }
   for(const b of $$('[data-add]')){
     const i=restaurant.items.find(i=>i.id===b.dataset.add)
     b.hidden=!order||!allowed(i)
     b.disabled=draft[i.id]>=(i.basis==='Per person'?1:99)
   }
   const composition=$('#composition')
   composition.innerHTML=''
   if(options.some(o=>o.veg>0&&o.veg<size&&o.veg!==size/2)){
     composition.innerHTML='<label>Vegetarian guests <select>'+options.map(o=>`<option ${vegCount===o.veg?'selected':''}>${o.veg}</option>`).join('')+'</select></label>'
     composition.querySelector('select').onchange=e=>{
       const n=+e.target.value
       const name=n===size?'Vegetarian':n===0?'Meat & seafood':'Mixed dining'
       changing=n
       changePreference(name)
       changing=null
       composition.querySelector('select')?.focus({preventScroll:true})
     }
   }else if(vegCount&&vegCount<size)composition.textContent=vegCount+' vegetarian · '+(size-vegCount)+' meat & seafood'
   $('#meal-content').hidden=!order
   $('#meal-note').textContent=order?order.note:'We don’t have a verified meal for this combination. Choose another table preference.'
   if(!order){
     for(const id of ['meal-list','drink-list','dessert-list','bill','adjust','breakdown div'])$('#'+id).replaceChildren()
     return
   }
   if(options.length===1)$('#meal-note').textContent+=vegCount===size?' Only the vegetarian order is listed.':' Only the meat and seafood order has been verified.'
   if(restaurant.maxParty<6)$('#meal-note').textContent+=' Parties are limited to '+restaurant.maxParty+'.'
   const lines=restaurant.items.filter(i=>draft[i.id]>0)
   const food=lines.filter(i=>!drink(i)&&i.category!=='dessert')
   const sweets=lines.filter(i=>i.category==='dessert')
   const toggle=$('#sweet-toggle')
   const eligible=restaurant.items.filter(i=>allowed(i)&&i.category==='dessert')
   toggle.hidden=!eligible.length
   toggle.textContent=sweets.length?'Skip dessert':Object.keys(desserts).length?'Restore dessert':'Include dessert'
   toggle.onclick=()=>{
     if(sweets.length){
       desserts=Object.fromEntries(sweets.map(i=>[i.id,draft[i.id]]))
       for(const i of sweets)draft[i.id]=0
     }else{
       const suggested=eligible.filter(i=>order.lines[i.id])
       if(Object.keys(desserts).length)Object.assign(draft,desserts)
       else if(suggested.length)for(const i of suggested)draft[i.id]=order.lines[i.id]
       else draft[eligible[0].id]=1
       desserts={}
     }
     draw()
   }
   $('#dessert-list').innerHTML=sweets.length?'<h3>Dessert</h3>'+sweets.map(quantity).join(''):''
   $('#share-order').disabled=!lines.length
   const haveDrinks=restaurant.items.some(i=>allowed(i)&&drink(i)&&order.lines[i.id])
   $('[data-rounds]').parentElement.hidden=!haveDrinks
   $('#meal-list').innerHTML=food.map(quantity).join('')||'<p>Add a dish or reset your order.</p>'
   const drinkChoices=restaurant.items.filter(i=>allowed(i)&&drink(i))
   const explanation=haveDrinks?'No drinks selected.':drinkChoices.length?'Choose a drink below.':vegCount===size?'This order includes only items with a verified vegetarian preparation.':'This order covers food only.'
   $('#drink-list').innerHTML=lines.filter(drink).map(quantity).join('')||'<p class="fine">'+explanation+'</p>'
   for(const button of $$('[data-rounds]'))button.setAttribute('aria-pressed',+button.dataset.rounds===rounds)
   const groups=restaurant.items.filter(allowed).reduce((groups,i)=>{(groups[i.course||categoryNames[i.category]]??=[]).push(i);return groups},Object.create(null))
   $('#adjust').innerHTML=Object.entries(groups).map(([name,list])=>`<h4>${escape(name)}</h4>${list.map(quantity).join('')}`).join('')
   const cost=pricingCurrent(restaurant)&&(food.length+sweets.length)&&checkCost(restaurant.items,draft,size,rates,order)
   $('#breakdown').hidden=!cost
   if(!cost){
     $('#breakdown div').replaceChildren()
     $('#bill').innerHTML=restaurant.priced?'':'<p class="fine">For current prices, use the restaurant’s menu. We don’t have a complete set of dine-in prices.</p>'
     return
   }
   $('#bill').innerHTML=`<h3>Estimated dining cost</h3><p>${money(cost.subtotal)} for ${['','','two','','four','','six'][size]} · ${money(cost.perPerson)} per guest</p><span class="fine">Before tax, gratuity and fees.${cost.unused?' The deposit exceeds the estimated bill. See the breakdown.':''}</span>`
   const rows=[['Food',cost.food],['Dessert',cost.dessert],['Drinks',cost.drinks],['Subtotal',cost.subtotal],[order.included?'Included gratuity':'Mandatory service',cost.service],['Booking fees',Math.round(order.booking*100)*size],['Other mandatory fees',cost.fees-Math.round(order.booking*100)*size],['Estimated tax · '+rates.tax*100+'%',cost.tax],['Suggested gratuity · '+rates.tip*100+'%',cost.tip],['Unspent nonrefundable deposit',cost.unused],['Estimated total',cost.total],['Per guest',cost.perGuest],['Deposit or prepayment credit',cost.credit],['Balance',cost.credit?cost.due:0]]
   const checked=[...new Set(lines.map(i=>i.verifiedAt))].sort()
   $('#breakdown div').innerHTML=rows.filter(([label,n])=>n||label==='Balance'&&cost.credit).map(([name,n])=>`<div class="line"><span>${escape(name)}</span><span>${money(n)}</span></div>`).join('')+`<p class="fine">Menu prices checked ${date(checked[0])}${checked.length>1?' – '+date(checked.at(-1)):''}.</p>`
 }
 $('#share-order').onclick=async()=>{
   const lines=restaurant.items.filter(i=>draft[i.id]>0&&allowed(i))
   if(!order||!lines.length)return
   const parts=[restaurant.name+' · '+size+' guests',vegCount+' vegetarian · '+(size-vegCount)+' meat & seafood']
   for(const [title,group] of [['Food',lines.filter(i=>!drink(i)&&i.category!=='dessert')],['Dessert',lines.filter(i=>i.category==='dessert')],['Drinks',lines.filter(drink)]]){
     if(group.length)parts.push(title,...group.map(i=>(i.basis==='Per person'?size+' guests × ':draft[i.id]+' × ')+label(i)+(i.byRequest&&vegCount>0?(i.vegan==='modified'?' (request vegan)':' (request vegetarian)'):'')))
   }
   const cost=pricingCurrent(restaurant)&&lines.some(i=>!drink(i))&&checkCost(restaurant.items,draft,size,rates,order)
   if(cost)parts.push('Before tax, tip and fees · '+money(cost.subtotal),'Estimated total · '+money(cost.total)+' · '+money(cost.perGuest)+' per guest')
   const url=location.origin+path(restaurant)+orderFragment(restaurant,order,draft,rates)
   const text=parts.join('\n'),status=$('#shared-order')
   if(navigator.share){
     try{await navigator.share({title:restaurant.name,text,url});return}
     catch(error){if(error.name==='AbortError')return}
   }
   try{await navigator.clipboard.writeText(text+'\n'+url);status.textContent='Order copied.'}
   catch{
     const copy=document.createElement('textarea')
     copy.readOnly=true
     copy.setAttribute('aria-label','Copy this order')
     copy.value=text+'\n'+url
     status.replaceChildren(copy)
     copy.select()
   }
 }
 $('#table').hidden=false
 $('.profile').addEventListener('click',event=>{
   const b=event.target.closest('button')
   if(!b)return
   const {party,diet,qty,item,add,rounds:round}=b.dataset
   if(party){if(size!==+party){size=+party;followPreference()}return}
   if(diet){changePreference(diet);return}
   if(!order)return
   if(b.id==='restore'){selectOrder(vegCount);return}
   if(round!=null)setDrinks(+round)
   else if(qty||add){
     const key=add||item
     const selected=restaurant.items.find(i=>i.id===key)
     if(!selected||!allowed(selected))return
     draft[key]=Math.max(0,Math.min(selected.basis==='Per person'?1:99,(draft[key]||0)+Number(qty||1)))
     if(drink(selected))rounds=[0,1,2].find(n=>restaurant.items.filter(drink).every(i=>(draft[i.id]||0)===(order.lines[i.id]||0)*n))??-1
     if(add)$('#add-status').innerHTML=`${escape(label(selected))} · ${draft[key]} <a href="#table">View order ↓</a>`
   }else return
   const list=b.closest('#adjust')?'#adjust':b.closest('#dessert-list')?'#dessert-list':b.closest('#drink-list')?'#drink-list':'#meal-list'
   draw()
   if(qty)($(list+' [data-item="'+item+'"][data-qty="'+qty+'"]:enabled')||$(list+' [data-item="'+item+'"]:enabled')||$('#custom summary')).focus({preventScroll:true})
 })
 window.addEventListener('preference',()=>followPreference(true))
 window.addEventListener('price-expiry',draw)
 function restoreLink(){
   const shared=readOrder(location.hash,restaurant,rates)
   if(!shared)return false
   if(shared.order){
     const o=shared.order
     localMeal=true
     pref.value=!o.veg?'Meat & seafood':o.veg===o.size?'Vegetarian':'Mixed dining'
     applyPreference()
     size=o.size
     selectOrder(o.veg)
     draft=shared.draft
     rounds=[0,1,2].find(n=>restaurant.items.filter(drink).every(i=>(draft[i.id]||0)===(o.lines[i.id]||0)*n))??-1
     draw()
   }else followPreference()
   const message=$('#link-feedback')
   message.textContent=shared.issue||shared.message
   message.hidden=false
   $('#table').scrollIntoView()
   return true
 }
 if(!restoreLink()){
   followPreference()
   if(location.hash==='#table')$('#table').scrollIntoView()
 }
 window.addEventListener('hashchange',restoreLink)
}
