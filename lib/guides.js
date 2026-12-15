import {escape as e,date,card,share,path,out} from '../public/views.js'
import {dish} from './profile.js'
export function guides(source,all){
 const mixed=all.filter(r=>r.mixed&&r.ordered)
 const limited=all.filter(r=>r.dietType==='Limited'&&r.items.some(i=>i.category==='vegetarian'))
 const sets=[
  ['mixed-tables-for-four-and-six','Dinner for a mixed table','A dinner plan for four or six, with a main for everyone.','Begin with the number of people eating vegetarian. A shared starter is easy. The real test is what arrives with the mains.','Use the party controls to see the portions for your group. The drinks can be changed separately.',mixed],
  ['vegetarian-choices','A vegetarian seat at the table','Where a single main can make a difference, and where the choice stops at sides.','There’s a difference between a full dinner and something to share over a drink. These kitchens have a short list of confirmed options.','For a longer dinner, look for the substantial main filter in Restaurants.',limited]
 ].map(([slug,title,description,intro,closing,list])=>({slug,title,description,intro,closing,date:'2026-12-15',updated:'2026-12-15',section:'At the table',approved:true,minimum:3,entries:list.map(r=>({id:r.key}))}))
 return [...sets,...source].filter(g=>g.approved===true).map(g=>{
  const entries=g.entries.filter(entry=>{
    const r=all.find(r=>r.key===entry.id)
    return r&&(!entry.item||r.items.some(i=>i.id===entry.item))
  })
  return {...g,entries}
 }).filter(g=>g.entries.length>=(g.minimum||2)&&g.intro&&g.closing&&g.description)
}
export const guideList=list=>list.map(g=>`<a class="story" href="/guides/${g.slug}"><small>${e(g.section)}</small><div><h3>${e(g.title)}</h3><p>${e(g.description)}</p></div><span aria-hidden="true">→</span></a>`).join('')
export function guide(g,all,articles){
 return `<article class="article"><a class="back" href="/guides">← Guides</a>
 <div class="read"><small class="label">${e(g.section)}</small><h1>${e(g.title)}</h1>
 <p>${e(g.description)}</p><div class="byline">Roy’s Reserve · Published ${date(g.date)} · Updated ${date(g.updated)} ${share}</div>
 <p>${e(g.intro)}</p>
 ${g.entries.map(entry=>{
   const r=all.find(r=>r.key===entry.id)
   const item=r.items.find(i=>i.id===entry.item)
   return `<section><small>${e(r.area)} · ${e(r.cuisine)}</small><h2><a href="${path(r)}">${e(r.name)}</a></h2>
   ${entry.text?'<p>'+e(entry.text)+'</p>':''}
   ${item?dish(item):''}
   ${g.section==='The dinner bill'&&r.price?`<p data-price="${r.key}"><strong>$${r.price}</strong> · ${e(r.priceLabel)}.</p>`:''}
   ${g.section==='At the table'&&r.diet?'<p>'+e(r.diet)+'</p>':''}
   <div class="links"><a href="${path(r)}${item?'#dish-'+item.id:''}">Read the restaurant guide →</a>${out(r.policy||r.menu||r.site,'Official source')}</div></section>`
 }).join('')}
 <p>${e(g.closing)}</p></div></article>
 <section><h2>Related guides</h2>${guideList(articles.filter(a=>a!==g).slice(0,2))}</section>`
}
export function homeSections(all,articles){
 return '<section><h2>Latest dining guides</h2>'+guideList(articles.slice(0,3))+'</section>'+
 '<section><h2>Recently updated</h2>'+all.filter(r=>r.orders.length).map(r=>`<a class="update" href="${path(r)}#table"><span>${e(r.name)} →</span><small>${e(r.cuisine)} · ${e(r.area)}</small></a>`).join('')+'</section>'
}
