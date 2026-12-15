import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync,renameSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {escape as e,path,needsReview,summary} from './public/views.js'
import {home,about,contact,directory,methodology} from './lib/pages.js'
import {guides,guideList,guide,homeSections} from './lib/guides.js'
import {execFileSync} from 'node:child_process'
import {compatible} from './public/discovery.js'
import {expirePricing} from './public/logic.js'
import {profile} from './lib/profile.js'
const root='https://roys-reservevercelapp.vercel.app'
const source=file=>readFileSync('public/'+file,'utf8')
const read=file=>JSON.parse(readFileSync('data/'+file+'.json'))
const digest=content=>createHash('sha256').update(content).digest('hex').slice(0,20)
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c')
const {restaurants:all,rates,refresh}=read('edition')
const refreshed=new Date(refresh+'T12:00Z').toLocaleString('en-US',{year:'numeric',month:'long',timeZone:'UTC'})
const edit=read('edit')
const articles=guides(read('guides'),all)
const report=process.argv.includes('--review')
for(const r of all){
  expirePricing(r)
  assert(new Set(r.items.map(i=>i.id)).size===r.items.length)
  for(const o of r.orders){
    assert(Object.keys(o.lines).length>0)
    for(const [id,n] of Object.entries(o.lines)){
      const item=r.items.find(i=>i.id===id)
      assert(item&&Number.isInteger(n)&&n>0)
      assert(o.veg!==o.size||compatible(item))
    }
  }
  assert(/^RR-\d{3,}$/.test(r.key)&&/^[a-z0-9-]+$/.test(r.slug))
  assert(r.items&&r.name&&r.cuisine&&r.area)
  if(report && (needsReview(r)||!r.menu))console.log(r.key,r.name,needsReview(r)?'Check booking guidance':'',r.menu?'':'Check menu')
  if(r.dietType==='Not accommodated')assert(!r.items.some(i=>i.category==='vegetarian'))
  for(const url of [r.menu,r.book,r.policy,r.map,r.website,r.site,r.extraSource,r.phone,...r.links||[]].filter(Boolean)){
    assert(new URL(url).protocol==='https:'||/^tel:\+\d+$/.test(url),'Unsafe link '+r.name)
  }
}
if(report)process.exit()
const pages=new Map()
function page(route,title,description,html,extra,section=''){
  assert(!pages.has(route),'Duplicate route '+route)
  const url=root+route
  const full=title+' | Roy’s Reserve'
  let chain=[['Home','/']]
  if(section)chain.push([section,'/'+section.toLowerCase()])
  if(route!=='/')chain.push([extra?.name||title,route])
  const schema={'@context':'https://schema.org','@graph':[
    {'@type':'BreadcrumbList',itemListElement:chain.map(([name,p],i)=>({'@type':'ListItem',position:i+1,name,item:root+p}))},
    extra?{...extra,url}:{'@type':'WebPage',name:full,url,description}
  ]}

  const head=`<title>${e(full)}</title>
<link rel="canonical" href="${url}"><meta name="description" content="${e(description)}">
<meta property="og:url" content="${url}"><meta property="og:site_name" content="Roy’s Reserve">
<meta property="og:type" content="${section==='Guides'?'article':'website'}"><meta property="og:title" content="${e(full)}">
<meta property="og:description" content="${e(description)}"><meta property="og:image" content="${root}/brand.png">
<meta property="og:image:alt" content="Roy’s Reserve"><meta name="twitter:card" content="summary">
<script type="application/ld+json">${json(schema)}</script>`
  pages.set(route,source('index.html').replace('__REFRESH__',refreshed).replace('__HEAD__',()=>head).replace('__PAGE__',()=>html))
}
page('/','New York’s best tables. Know what to order.','An independent guide to where to dine, how to get in and what makes each restaurant worth visiting.',home(all,edit)+homeSections(all,articles))
page('/restaurants','New York restaurants','Find a New York restaurant by neighborhood, cuisine, menu format and booking platform.',directory(all))
page('/about','About the guide','How Roy’s Reserve selects restaurants, checks sources and handles your information.',about)
page('/sources','Research & sources','How the guide checks menus, prices and booking details.',methodology)
page('/contact','A note to Roy','Send a dining question, restaurant suggestion or correction to Roy’s Reserve.',contact)
page('/saved','Saved tables','Revisit the restaurants you’ve saved on this device.','<section><h1>Saved tables</h1><h2 class="sr">Your restaurants</h2><div id="saved"></div></section>')
page('/guides','Dining guides','Read independent New York dining guides.','<section><small class="label">The journal</small><h1>Dining guides</h1><h2 class="sr">Latest articles</h2>'+guideList(articles)+'</section>')
for(const g of articles){
 assert(/^[a-z0-9-]+$/.test(g.slug))
 page('/guides/'+g.slug,g.title,g.description,guide(g,all,articles),{
  '@type':'Article',headline:g.title,name:g.title,description:g.description,datePublished:g.date,dateModified:g.updated,
  author:{'@type':'Organization',name:'Roy’s Reserve',url:root+'/about'},image:root+'/brand.png'
 },'Guides')
}
for(const r of all){
  const title=r.name+' — '+(r.orders.length||r.items.some(i=>i.category==='tasting_menu')?'What to order and how to book':'Dining guide and reservations')
  const desc=r.name+' in '+r.area+', NYC. '+summary(r)
  page(path(r),title,desc,profile(r,all.filter(a=>a!==r&&a.area===r.area).slice(0,3)),{
    '@type':'Restaurant',name:r.name,servesCuisine:r.cuisine,description:desc,hasMenu:r.menu,
    address:{'@type':'PostalAddress',addressLocality:'New York',addressRegion:'NY',addressCountry:'US'}
  },'Restaurants')
}
const app='const rates='+json(rates)+',all='+json(all)+', articles='+json(articles)+',edit='+json(edit)+';\n'+source('logic.js')+'\n'+source('views.js').replace(/^import .*$/gm,'')+'\n'+source('discovery.js')+'\n'+source('app.js')+'\n'+source('table.js')
const css=source('style.css')
const version=digest(app+css+source('sw.js')+[...pages.values()].join('')+digest(readFileSync('public/logo.webp')))
const output='dist'
if(existsSync('dist/version.json')){
  mkdirSync('private/builds',{recursive:true})
  renameSync('dist','private/builds/'+Date.now())
}
mkdirSync(output,{recursive:true})
const records=[]
const emit=(name,data)=>{
  if(name.includes('/'))mkdirSync(output+'/'+name.slice(0,name.lastIndexOf('/')),{recursive:true})
  writeFileSync(output+'/'+name,data)
  records.push(name)
}
const js='/app-'+version+'.js', style='/style-'+version+'.css'
emit(js.slice(1),app)
emit(style.slice(1),css)
for(const [route,html] of pages){
  const dest=(route==='/'?'index':route.slice(1))+'.html'
  emit(dest,html.replace('__EDITION__',version).replace('/app.js',js).replace('/style.css',style))
}

emit('brand.png',readFileSync('public/logo.png'))
emit('logo.webp',readFileSync('public/logo.webp'))
let commit=process.env.RELEASE_SHA||process.env.VERCEL_GIT_COMMIT_SHA||null
if(!commit&&existsSync('.git/HEAD'))commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const dataset=JSON.stringify({restaurants:all,rates,refresh})
const hash=value=>createHash('sha256').update(value).digest('hex')
const manifest={version,commit,datasetSha256:hash(dataset),sourceSha256:hash(readFileSync('data/edition.json')),refresh,deployment:process.env.VERCEL_DEPLOYMENT_ID||process.env.VERCEL_URL||null}
emit('edition.json',dataset)
emit('version.json',json(manifest))
emit('sw.js',source('sw.js').replace('__EDITION__',version).replace('__ASSETS__',json(['/','/restaurants','/guides','/saved','/about','/logo.webp',js,style])))
emit('404.html','<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page unavailable | Roy’s Reserve</title><link rel="stylesheet" href="'+style+'"><main class="read"><h1>Page unavailable</h1><p>That page may have moved. You can find the current guide by restaurant name.</p><a class="cta" href="/restaurants">Explore restaurants</a></main></html>')
emit('robots.txt','User-agent: *\nAllow: /\nSitemap: '+root+'/sitemap.xml\n')
emit('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...pages.keys()].filter(p=>p!=='/saved').map(route=>'<url><loc>'+root+route+'</loc></url>').join('')+'</urlset>')
console.log('Built',pages.size,'pages, edition',version)
