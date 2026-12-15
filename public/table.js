if($('#table')){
 const restaurant=current
 const drink=i=>beverages.includes(i.category)
 let size=2, vegCount=0, order, draft={},rounds=1
 const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%100?2:0}).format(n/100)
 const label=i=>[i.name,i.variant&&!i.name.includes(i.variant)?i.variant:''].filter(Boolean).join(' · ')
 const allowed=i=>vegCount!==size||!['meat_seafood','other'].includes(i.category)
 function quantity(i){
   const n=draft[i.id]||0
   return `<div class="quantity"><span>${escape(label(i))}${i.byRequest&&vegCount?' <small>· request vegan</small>':''}${restaurant.priced&&i.price!=null?' <small>'+dollars(i.price)+'</small>':''}</span><div>
   <button data-item="${i.id}" data-qty="-1" aria-label="Remove one ${escape(label(i))}" ${n?'':'disabled'}>−</button>
   <span>${n}</span><button data-item="${i.id}" data-qty="1" aria-label="Add one ${escape(label(i))}" ${n>=99?'disabled':''}>+</button></div></div>`
 }
 function setDrinks(n){
   rounds=n
   for(const i of restaurant.items.filter(drink))draft[i.id]=(order.lines[i.id]||0)*n
 }
 function selectOrder(count,keepDrinks=false){
   const prior=order&&order.size===size&&keepDrinks?draft:null
   vegCount=count
   order=restaurant.orders.find(o=>o.size===size&&o.veg===count)
   draft=order?{...order.lines}:{}
   if(prior&&order)for(const i of restaurant.items.filter(drink))draft[i.id]=prior[i.id]||0
   else rounds=1
   $('#add-status').textContent=''
   draw()
 }
 function followPreference(keepDrinks=false){
   selectOrder(pref.value==='Vegetarian'?size:pref.value==='Mixed dining'?size/2:0,keepDrinks)
 }
 function draw(){
   const options=restaurant.orders.filter(o=>o.size===size)
   const names=['Meat & seafood','Mixed dining','Vegetarian']
   const count=value=>[0,size/2,size][names.indexOf(value)]
   for(const b of $$('[data-party]'))b.setAttribute('aria-pressed',+b.dataset.party===size)
   for(const b of $$('[data-diet]')){
     const value=count(b.dataset.diet)
     b.disabled=!options.some(o=>o.veg===value)
     b.setAttribute('aria-pressed',value===vegCount)
   }
   for(const b of $$('[data-add]')){
     const i=restaurant.items.find(i=>i.id===b.dataset.add)
     b.hidden=!order||!allowed(i)
     b.disabled=draft[i.id]>=99
   }
   const composition=$('#composition')
   composition.innerHTML=''
   if(options.some(o=>o.veg>0&&o.veg<size&&o.veg!==size/2)){
     composition.innerHTML='<label>Vegetarian guests <select>'+options.map(o=>`<option ${vegCount===o.veg?'selected':''}>${o.veg}</option>`).join('')+'</select></label>'
     composition.querySelector('select').onchange=e=>selectOrder(+e.target.value,true)
   }else if(vegCount&&vegCount<size)composition.textContent=vegCount+' vegetarian · '+(size-vegCount)+' meat & seafood'
   $('#meal-content').hidden=!order
   $('#meal-note').textContent=order?order.note:'We don’t have a verified meal for this combination. Choose another table preference.'
   if(!order)return
   if(options.length===1)$('#meal-note').textContent+=' Only the meat and seafood order has been verified.'
   const lines=restaurant.items.filter(i=>draft[i.id]>0)
   const food=lines.filter(i=>!drink(i))
   $('#meal-list').innerHTML=food.map(quantity).join('')||'<p>Add a dish or reset your order.</p>'
   $('#drink-list').innerHTML=lines.filter(drink).map(quantity).join('')||'<p class="fine">No drinks selected.</p>'
   for(const button of $$('[data-rounds]'))button.setAttribute('aria-pressed',+button.dataset.rounds===rounds)
   const groups=restaurant.items.filter(allowed).reduce((groups,i)=>{(groups[i.course||categoryNames[i.category]]??=[]).push(i);return groups},Object.create(null))
   $('#adjust').innerHTML=Object.entries(groups).map(([name,list])=>`<h4>${escape(name)}</h4>${list.map(quantity).join('')}`).join('')
   const cost=restaurant.priced&&food.length&&checkCost(restaurant.items,draft,size,rates,order)
   $('#breakdown').hidden=!cost
   if(!cost){
     $('#bill').innerHTML=restaurant.priced?'':'<p class="fine">For current prices, use the restaurant’s menu. We don’t have a complete set of dine-in prices.</p>'
     return
   }
   $('#bill').innerHTML=`<h3>Estimated dining cost</h3><p>${money(cost.subtotal)} for ${['','','two','','four','','six'][size]} · ${money(cost.perPerson)} per person</p><span class="fine">Before tax, gratuity and fees.</span>`
   const rows=[['Food & dessert',cost.food],['Drinks',cost.drinks],['Subtotal',cost.subtotal],['Mandatory service',cost.service],['Estimated tax · '+rates.tax*100+'%',cost.tax],['Suggested gratuity · '+rates.tip*100+'%',cost.tip],['Estimated total',cost.total],['Per person',cost.perGuest]]
   $('#breakdown div').innerHTML=rows.filter(([,n])=>n).map(([name,n])=>`<div class="line"><span>${escape(name)}</span><span>${money(n)}</span></div>`).join('')
 }
 $('#table').hidden=false
 $('.profile').addEventListener('click',event=>{
   const b=event.target.closest('button')
   if(!b)return
   const {party,diet,qty,item,add,rounds:round}=b.dataset
   if(party){size=+party;followPreference();return}
   if(diet){changePreference(diet);return}
   if(!order)return
   if(b.id==='restore'){selectOrder(vegCount);return}
   if(round!=null)setDrinks(+round)
   else if(qty||add){
     const key=add||item
     const selected=restaurant.items.find(i=>i.id===key)
     if(!selected||!allowed(selected))return
     draft[key]=Math.max(0,Math.min(99,(draft[key]||0)+Number(qty||1)))
     if(drink(selected))rounds=-1
     if(add)$('#add-status').innerHTML=`${escape(label(selected))} · ${draft[key]} <a href="#table">View order ↓</a>`
   }else return
   const list=b.closest('#adjust')?'#adjust':b.closest('#drink-list')?'#drink-list':'#meal-list'
   draw()
   if(qty)($(list+' [data-item="'+item+'"][data-qty="'+qty+'"]:enabled')||$(list+' [data-item="'+item+'"]:enabled')||$('#custom summary')).focus({preventScroll:true})
 })
 window.addEventListener('preference',()=>followPreference(true))
 followPreference()
 if(location.hash==='#table')$('#table').scrollIntoView()
}
