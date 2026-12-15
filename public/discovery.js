export const fold=value=>String(value??'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replaceAll('’',"'").trim().replace(/\s+/g,' ')
export const words=q=>fold(q).split(' ').filter(Boolean)
export function matches(q,...values){
 const names=values.flat().filter(Boolean).map(fold)
 return words(q).every(w=>names.some(name=>name.includes(w)))
}
export const dishMatches=(q,i,r)=>matches(q,i.name,r.cuisine,r.area,r.name)&&words(q).some(w=>fold(i.name).includes(w))
export function matchResult(q,r){
 if(!fold(q))return {rank:0}
 const number=/^\d+$/.test(fold(q))
 if(matches(q,r.name))return {rank:fold(q)===fold(r.name)?0:1}
 if(!number&&matches(q,r.name,r.area,r.cuisine))return {rank:2}
 const item=r.items.find(i=>dishMatches(q,i,r))
 if(item)return {rank:3,item}
}
export const relatedQuery=(q,r)=>!!matchResult(q,r)
export const veg=r=>r.dietType!=='Not accommodated'&&(r.items.some(i=>i.category==='vegetarian')||['Vegetarian with modifications','Plant-based menu','Vegetarian menu choices'].includes(r.dietType))
export const beverages=['cocktail','mocktail','wine','sake','champagne','beverage_pairing']
export const categoryNames={meat_seafood:'Meat & seafood',vegetarian:'Vegetarian',other:'Pasta & sides',cocktail:'Cocktails',mocktail:'Mocktails',dessert:'Desserts',wine:'Wine',sake:'Sake',champagne:'Champagne',beverage_pairing:'Pairings',tasting_menu:'Menu options'}
export function preferenceMatch(item,pref){
 if(pref==='Drinks')return beverages.includes(item.category)
 if(pref==='Mixed dining')return ['meat_seafood','vegetarian'].includes(item.category)
 return categoryNames[item.category]===pref
}
export function orderByPreference(list,preference,q=''){
 function score(r){
  const has=c=>r.items.some(x=>x.category===c)
  if(preference==='Vegetarian')return veg(r)?(has('vegetarian')?3:2):r.dietType==='Not accommodated'?-1:0
  if(preference==='Mixed dining')return Number(veg(r)&&has('meat_seafood'))*2+Number(r.ordered||false)
  return Number(r.items.some(i=>preferenceMatch(i,preference)))
 }
 const rank=x=>matchResult(q,x)?.rank??4
 return [...list].sort((a,b)=>rank(a)-rank(b)||score(b)-score(a))
}
export const priceRange=r=>!r.price?'':r.price<100?'Under $100':r.price<200?'$100–199':r.price<300?'$200–299':'$300+'
