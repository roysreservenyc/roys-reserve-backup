import {test} from 'node:test'
import assert from 'node:assert/strict'
import {needsReview} from '../public/views.js'
import {receive} from '../lib/notes.js'
import fs from 'node:fs'
test('review after day 30 or absent verification',()=>{
 const r={bookingVerified:'2026-12-14'}
 assert(!needsReview(r,Date.parse('2027-01-13')))
 assert(needsReview(r,Date.parse('2027-01-14')))
 assert(needsReview({}))
})
test('edition excludes private fields and references only built images',()=>{
 const html=fs.readFileSync('dist/index.html','utf8')
 assert(!html.includes('"sources":')&&!html.includes('"history":')&&!html.includes('BLOB_STORE_ID'))
 assert(html.includes(JSON.parse(fs.readFileSync('dist/version.json')).version))
 for(const img of html.matchAll(/"image":"([^"]+)"/g))assert(fs.existsSync('dist'+img[1]))
})
test('notes require valid content and confirmed persistence',async()=>{
 const req={method:'POST',headers:{'content-type':'application/json'},body:{}}
 const res={writeHead(code){this.status=code},end(){}}
 let stored=0
 const save=()=>{stored++}
 await receive(req,res,save)
 assert.equal(res.status,400)
 assert.equal(stored,0)
 req.body={email:'test@example.test',topic:'Dining question',message:'Test'}
 await receive(req,res,()=>{throw Error()})
 assert.equal(res.status,503)
 await receive(req,res,save)
 assert.equal(res.status,201)
 assert.equal(stored,1)
})
