const topics = new Set(['Dining question','Restaurant recommendation','Correction'])
// Best-effort burst protection scoped to this function instance. No addresses go into the inbox.
const counts=new Map()
function throttled(ip){
  if(!ip)return false
  const now=Date.now()
  if(counts.size>=1500)for(const [key,value] of counts)if(value.end<=now)counts.delete(key)
  if(counts.size>=1500&&!counts.has(ip))counts.delete(counts.keys().next().value)
  const record=counts.get(ip)
  if(!record || record.end<=now){counts.set(ip,{end:now+60000,count:1});return false}
  return ++record.count>5
}
export async function receive(req,res,save) {
  const send=(status,message)=>{
    res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Allow':'POST'})
    res.end(message)
  }
  if(req.method!=='POST') return send(405,'Please use the contact form.')
  if(req.headers['sec-fetch-site']==='cross-site') return send(403,'Use the guide to send a note.')
  if(req.headers['content-type']?.split(';')[0]!=='application/json') return send(415,'Expected JSON.')
  if(Number(req.headers['content-length'])>16000) return send(413,'Message too long.')
  let body
  try {
    if(req.body!==undefined) body=typeof req.body==='string'?JSON.parse(req.body):req.body
    else {
      let raw=''
      req.setEncoding('utf8')
      for await(const chunk of req){
        raw+=chunk
        if(raw.length>16000) return send(413,'Message too long.')
      }
      body=JSON.parse(raw)
    }
  } catch {return send(400,'Invalid request.')}
  const {email,topic,message,website}=body||{}
  if(website||!topics.has(topic)||typeof message!=='string'||!message.trim()||message.length>2500||
    typeof email!=='string'||email.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email))return send(400,'Check your email and message.')
  if(throttled(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress))return send(429,'Please wait a minute before sending another note.')
  try {
    await save({date:new Date().toISOString(),topic,email:email.trim(),message:message.trim()})
    return send(201,'Saved')
  }catch{return send(503,'Could not save your note. Please try again.')}
}
