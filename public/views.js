import {preferenceMatch} from './discovery.js'
export const escape = raw=>String(raw??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export const date=d=>d?new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):''
export const path=r=>'/restaurants/'+r.slug
export const dollars=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2})
export const tabs=(label,sections)=>`<div class="tabs" data-tabs><div class="choices" role="group" aria-label="${escape(label)}">${sections.map(([name],i)=>`<button type="button" data-choice="${escape(name)}" aria-pressed="${i===0}">${escape(name)}</button>`).join('')}</div>${sections.map(([name,html],i)=>`<div data-panel="${escape(name)}" ${i?'hidden':''}>${html}</div>`).join('')}</div>`
export const mark='<svg width="19" height="21" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 3h14v18l-7-5-7 5z"/></svg>'
export const save=(r,full=false)=>`<button type="button" class="save" data-save="${r.number}" aria-label="Save ${escape(r.name)}" aria-pressed="false">${mark}${full?'<span>Save</span>':''}</button>`
export const share='<button class="share" type="button"><svg width="20" height="21" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 10v11h16V10M12 16V2m-6 6 6-6 6 6"/></svg> Share</button><span class="share-status" role="status"></span>'
export const out=(url,label,cls='')=>url?`<a class="${cls}" href="${escape(url)}">${escape(label)} <svg width="12" height="12" aria-hidden="true" viewBox="0 0 16 16"><path d="M2 14 14 2M3 2h11v11"/></svg></a>`:''
export const tagline=r=>[r.area,r.cuisine].map(escape).join(' · ')
export const verdict=r=>r.dietType==='Not accommodated'?'Not accommodated':r.verdict||(r.dietType!=="Confirm preparation"&&r.dietType)||(r.verifiedDetails?.vegetarian?'Dietary notes':undefined)
export const booking=r=>r.schedule?.type==='walk_in'&&r.policy?out(r.policy,'Walk-in details','cta reserve'):r.book?out(r.book,r.book.startsWith('tel:')?'Call to reserve':r.platform==='Restaurant'?'Reservations':'Reserve on '+r.platform,'cta reserve'):r.website?out(r.website,'Restaurant website','cta reserve'):out(r.map,'Find on map','cta')
export const priceLine=r=>r.price?dollars(r.price)+' · '+escape(r.priceLabel):''
export const isTasting=r=>['Tasting menu','Omakase'].includes(r.format)||r.cuisine==='Omakase'||r.cuisine.includes('kaiseki')
export const heading=r=>isTasting(r)?(r.cuisine==='Omakase'?'The omakase':'The tasting menu'):'What to order'
export const fallbackBooking='Check the official booking page for current reservation details.'
export function needsReview(r,now=Date.now()){
  const verified=Date.parse(r.bookingVerified)
  return !Number.isFinite(verified)||now-verified>30*86400000
}
export function summary(r) {
  if(r.description)return r.description
  if(r.cuisine==='Omakase')return 'The chef sets the sequence. Check the seating time and dietary policy before booking.'
  if(isTasting(r))return 'The kitchen sets the menu. Check the current courses and any dietary restrictions before committing.'
  if(r.format==='Cocktail bar')return 'Check the current drinks list and seating policy before going.'
  if(r.menu)return 'Read the restaurant’s own '+(r.menuLabel||'menu').toLowerCase()+' before choosing a table.'
  if(r.book)return 'Use '+(r.platform==='Restaurant'?'the restaurant’s booking page':r.platform)+' for current dates, party sizes and seating options.'
  return 'Contact the restaurant directly about the current menu and seating.'
}
export function card(r,pref='',highlight,context){
  const dish=highlight||r.items.find(i=>preferenceMatch(i,pref))||(!pref||pref==='Everything'?r.items.find(i=>!['cocktail','mocktail','na_beer'].includes(i.category))||r.items[0]:null)
  return `<article class="card">${save(r)}<a class="card-body" href="${path(r)}${highlight?'#dish-'+highlight.id:''}"><small>${tagline(r)}</small><h3>${escape(r.name)}</h3><p>${escape(summary(r))}</p>
  ${dish?`<div class="pick"><i>On the menu</i> · ${escape(dish.name)}${dish.variant&&!dish.name.includes(dish.variant)?' · '+escape(dish.variant):''}</div>`:''}
  ${['Vegetarian','Mixed dining'].includes(pref)&&verdict(r)?`<div class="diet">Vegetarian · ${escape(verdict(r))}</div>`:''}
  ${r.price?`<div class="price" data-price="${r.key}">${priceLine(r)}</div>`:''}
  ${context?`<div class="diet">${escape(context)}</div>`:''}
  <span class="more">${r.ordered?'View orders':'Read more'} <span aria-hidden="true">→</span></span></a></article>`
}
export function family(r){
  if(r.family)return r.family
  if(/^(South |Punjabi )?Indian$/.test(r.cuisine))return 'Indian'
  if(/^Italian/.test(r.cuisine))return 'Italian'
  if(/^(New )?American/.test(r.cuisine)||r.cuisine==='Steakhouse')return 'American'
  if(/Mexican/.test(r.cuisine))return 'Mexican'
}
export function selection(group,all){
  const chosen=group.featured.map(id=>all.find(r=>r.key===id)).filter(Boolean)
  const other=all.filter(r=>family(r)===group.name&&!chosen.includes(r))
  return [...chosen,...other]
}
export function editPanel(group,list,pref=''){
  return list.length?`<div class="grid">${list.slice(0,3).map(r=>card(r,pref)).join('')}</div>
  ${list.length>3?`<a class="text-link see-all" href="/restaurants?cuisine=${encodeURIComponent(group.name)}">All ${escape(group.name)} restaurants →</a>`:''}`
  :`<div class="forthcoming"><p>${escape(group.name)} dining guide coming soon.</p><a class="text-link" href="/contact?topic=Restaurant%20recommendation">Suggest a restaurant →</a></div>`
}
