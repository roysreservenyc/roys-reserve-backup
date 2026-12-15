import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {pricingCurrent} from '../public/logic.js'
import {needsReview} from '../public/views.js'
const {restaurants}=JSON.parse(readFileSync('data/edition.json'))
const now=Date.now()
const audit=restaurants.map(r=>{
 const until=days=>pricingCurrent(r,now+days*86400000)
 const stale=!!r.priced&&!until(0)
 return {id:r.key,name:r.name,bookingDue:needsReview(r,now),bookingDueSoon:needsReview(r,now+7*86400000),unpriced:!r.priced,expired:stale,within7:r.priced&&!stale&&!until(7)||false,within14:r.priced&&!stale&&!until(14)||false,missingMenu:!r.menu,primaryOrders:r.orders.filter(o=>[0,o.size/2,o.size].includes(o.veg)).length}
})
mkdirSync('private',{recursive:true})
writeFileSync('private/health.json',JSON.stringify(audit,null,2))
for(const key of ['expired','within7','within14','bookingDue','bookingDueSoon','missingMenu','unpriced']){
 const pending=audit.filter(r=>r[key])
 console.log(key,pending.length,pending.map(r=>r.id).join(' '))
}
if(audit.some(r=>r.expired||r.within7)||restaurants.some(r=>r.bookingVerified&&needsReview(r)))process.exitCode=1
