export const fold=value=>String(value??'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/['’‘.]/g,'').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')
export const words=q=>fold(q).split(' ').filter(Boolean)
export function matches(q,...values){
 const names=values.flat().filter(Boolean).map(fold)
 return words(q).every(w=>names.some(name=>name.includes(w)))
}
export const dishMatches=(q,i,r)=>matches(q,i.name,r.cuisine,r.area,r.name)&&words(q).some(w=>fold(i.name).includes(w))
export function matchResult(q,r){
 if(!String(q).trim())return {rank:0}
 if(!fold(q))return
 const number=/^\d+$/.test(fold(q))
 if(matches(q,r.name))return {rank:fold(q)===fold(r.name)?0:1}
 if(!number&&matches(q,r.name,r.area,r.cuisine))return {rank:2}
 const item=r.items.find(i=>fold(i.name)===fold(q))||r.items.find(i=>dishMatches(q,i,r))
 if(item)return {rank:3,item}
}
export const relatedQuery=(q,r)=>!!matchResult(q,r)
export const compatible=i=>['as_served','modified'].includes(i?.vegetarian)
export const veg=r=>r.dietType!=='Not accommodated'&&(r.items.some(i=>i.category==='vegetarian'&&compatible(i))||['Exceptional','Excellent','Good','Limited'].includes(r.dietType))
export function dietFilters(r){
 if(!veg(r))return []
 return ['Any confirmed options',r.dietType,r.items.some(i=>compatible(i)&&i.main)?'Substantial main':'',r.mixed?'Mixed dining':''].filter(Boolean)
}
export const beverages=['cocktail','mocktail','wine','sake','champagne','beverage_pairing']
export const categoryNames={meat_seafood:'Meat & seafood',vegetarian:'Vegetarian',other:'Pasta & sides',cocktail:'Cocktails',mocktail:'Mocktails',dessert:'Desserts',wine:'Wine',sake:'Sake',champagne:'Champagne',beverage_pairing:'Pairings',tasting_menu:'Menu options'}
export function preferenceMatch(item,pref){
 if(pref==='Vegetarian')return compatible(item)&&['vegetarian','tasting_menu'].includes(item.category)
 if(pref==='Drinks')return beverages.includes(item.category)
 if(pref==='Mixed dining')return ['meat_seafood','vegetarian'].includes(item.category)
 return categoryNames[item.category]===pref
}
export function orderByPreference(list,preference,q=''){
 function score(r){
  const has=c=>r.items.some(x=>x.category===c)
  if(preference==='Vegetarian')return veg(r)?(has('vegetarian')?3:2):r.dietType==='Not accommodated'?-1:0
  if(preference==='Mixed dining')return Number(!!r.mixed)*4+Number(veg(r)&&has('meat_seafood'))+Number(r.ordered||false)
  return Number(r.items.some(i=>preferenceMatch(i,preference)))
 }
 const rank=x=>matchResult(q,x)?.rank??4
 return list.filter(r=>preference!=='Vegetarian'||r.dietType!=='Not accommodated').sort((a,b)=>rank(a)-rank(b)||score(b)-score(a))
}
