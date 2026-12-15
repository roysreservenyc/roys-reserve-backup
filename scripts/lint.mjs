import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const files=dir=>readdirSync(dir,{recursive:true}).map(f=>dir+'/'+f)
for (const f of ['build.mjs','server.mjs',...['lib','api','scripts','public','qa','dist'].flatMap(files)].filter(f=>/\.[cm]?js$/.test(f)))execFileSync(process.execPath,['--check',f])
const canonical=new Set(),titles=new Set(),descriptions=new Set()
const sitemap=readFileSync('dist/sitemap.xml','utf8')
for(const file of files('dist')){
 assert(!/research\.xlsx|private\/|editorial\.json|approvals|\.env|normalized\.json/.test(file))
 if(!/\.(html|js)$/.test(file))continue
 const html=readFileSync(file,'utf8')
 assert(!/Hold — research pending|New evidence URLs|[Rr]esearch batch|BLOB_STORE_ID|Evidence confidence|Conflicting feedback|original source only/i.test(html),file)
 if(!file.endsWith('.html')||file.endsWith('/404.html'))continue
 assert.equal((html.match(/<h1>/g)||[]).length,1,file)
 assert(html.includes('personal taste and editorial judgment'))
 assert(html.includes('property="og:image"'))
 JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/s)[1])
 const url=html.match(/rel="canonical" href="([^"]+)"/)[1]
 const title=html.match(/<title>(.+?)<\/title>/)[1]
 const description=html.match(/name="description" content="([^"]+)"/)[1]
 for(const [set,str] of [[canonical,url],[titles,title],[descriptions,description]]){
   assert(!set.has(str),str+' duplicate');set.add(str)
 }
 assert(url.endsWith('/saved')||sitemap.includes(url),url)
 for(const [,to] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(to.startsWith('#'))continue
  if(!to.startsWith('/')){assert(['https:','tel:'].includes(new URL(to).protocol),to);continue}
  const p=to.split(/[?#]/)[0]
  assert(existsSync('dist'+(p==='/'?'/index.html':p.includes('.')?p:p+'.html')),to+' missing from '+file)
 }
}
console.log('Syntax, metadata, sitemap, internal links and privacy checks passed for',canonical.size,'pages')
