import http from 'node:http'
import {readFileSync,appendFileSync} from 'node:fs'
import {receive} from './lib/notes.js'
http.createServer(async(req,res)=>{
 const route=req.url.split('?')[0]
 if(route==='/collections'){res.writeHead(308,{Location:'/guides'});return res.end()}
 if(route==='/api/notes')return receive(req,res,note=>{
   appendFileSync(process.env.LOCAL_INBOX||'inbox.jsonl',JSON.stringify(note)+'\n',{mode:0o600})
 })
 const file=route==='/'?'/index.html':route.includes('.')?route:route+'.html'
 const types={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',xml:'application/xml',css:'text/css',txt:'text/plain',svg:'image/svg+xml'}
 if(/^\/(?:[a-z0-9-]+\/)?[a-z0-9-]+\.[a-z]+$/.test(file)){
   try{
     const content=readFileSync('dist'+file)
     res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'Cache-Control':'no-cache'})
     return res.end(content)
   }catch{}
 }
 res.writeHead(404)
 res.end('Missing')
}).listen(process.env.PORT||3000,'0.0.0.0')
