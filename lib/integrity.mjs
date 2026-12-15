// Fail a staged build before it can serve mixed releases.
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const read=name=>readFileSync('dist/'+name,'utf8')
const meta=JSON.parse(read('version.json'))
const edition=read('edition.json')
const {restaurants}=JSON.parse(edition)
const sha=value=>createHash('sha256').update(value).digest('hex')
assert.equal(sha(edition),meta.datasetSha256)
assert.equal(sha(readFileSync('data/edition.json')),meta.sourceSha256)
const files=readdirSync('dist',{recursive:true})
const html=new Map(files.filter(path=>path.endsWith('.html')&&path!=='404.html').map(path=>[path==='index.html'?'/':'/'+path.slice(0,-5),read(path)]))
const app='app-'+meta.version+'.js',style='style-'+meta.version+'.css'
assert(read(app).includes(JSON.stringify(restaurants).replaceAll('<','\\u003c')))
assert(read('sw.js').includes(app)&&read('sw.js').includes(style)&&read(style).length)
for(const r of restaurants){
 const profile=html.get('/restaurants/'+r.slug)
 assert(profile.includes('data-id="'+r.key+'"'))
 assert.equal(!!r.orders.length,profile.includes('id="table"'))
 for(const i of r.items)assert(profile.includes('id="dish-'+i.id+'"'),i.id)
}
for(const [path,body]of html){
 assert(body.includes('name="edition" content="'+meta.version+'"')&&body.includes('/'+app)&&body.includes('/'+style))
 for(const [,link]of body.matchAll(/<a\b[^>]+href="([/#][^"]*)"/g)){
  const {pathname,hash}=new URL(link,'https://guide.example'+path)
  const to=html.get(pathname)
  assert(to&&(!hash||to.includes('id="'+hash.slice(1)+'"')),path+' to '+link)
 }
}
assert(!files.some(path=>/\.xlsx|private|\.env|\.git/i.test(path)))
console.log('Release integrity passed',JSON.stringify({...meta,pages:html.size,restaurants:restaurants.length}))
