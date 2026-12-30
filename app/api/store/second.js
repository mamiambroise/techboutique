// Device controls are an additional check after the hosting gateway.
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('')
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function encode(bytes){let digits=Array.from(bytes,b=>b.toString(2).padStart(8,'0')).join('');return digits.match(/.{5}/g).map(piece=>alphabet[parseInt(piece,2)]).join('')}
export async function totp(secret,step){
 const buf=new ArrayBuffer(8)
 new DataView(buf).setBigUint64(0,BigInt(step))
 const key=await crypto.subtle.importKey('raw',new Uint8Array(secret),{name:'HMAC',hash:'SHA-1'},false,['sign'])
 let tag=new Uint8Array(await crypto.subtle.sign('HMAC',key,buf))
 return String((new DataView(tag.buffer).getUint32(tag[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
}
export async function devices(db,u,req,a){
 let key='guard:'+u.email.toLowerCase(),time=Date.now(),at=new Date(time).toISOString()
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-tb=([a-f0-9-]{36})(?:;|$)/)?.[1],fresh=token||crypto.randomUUID(),finger=await hash(fresh)
 const row=await db.prepare('SELECT data, rev FROM records WHERE id=?').bind(key).first()
 let g=row?JSON.parse(row.data):{events:[],list:[],fails:0},changed=false
 const save=async()=>{
  if(!changed)return
  const data=JSON.stringify(g)
  let res=row?await db.prepare('UPDATE records SET data=?,rev=rev+1 WHERE id=? AND rev=?').bind(data,key,row.rev).run():await db.prepare('INSERT OR IGNORE INTO records (id,data,rev) VALUES (?,?,0)').bind(key,data).run()
  if(!res.meta.changes)throw Error('Actualisez la session.')
 }
 let device=g.list.find(x=>x.finger===finger),event=action=>{changed=true;g.events.unshift({action,at,agent:req.headers.get('user-agent')?.slice(0,150)});g.events=g.events.slice(0,100)}
 const cookie=token?'':'__Host-tb='+fresh+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000'
 if(device?.revoked)return {denied:'Accès de cet appareil révoqué. Contactez le titulaire du compte.'}
 if(!device){
 device={id:crypto.randomUUID(),agent:req.headers.get('user-agent')?.slice(0,150),finger,at}
 g.list.unshift(device);g.list=g.list.slice(0,50);event('Nouvel appareil')
 }
 const locked=!!g.secret&&!(device.verified>time)
 if(locked&&a.op!=='unlock'){await save();return {locked:true,cookie}}
 let result={}
 if(['unlock','enable2','disable2'].includes(a.op)){
 if(g.until>time)return {error:'Trop de tentatives. Réessayez dans 15 minutes.'}
 let secret=a.op==='enable2'&&!g.secret&&g.pending?.finger===finger&&g.pending.until>time?g.pending.secret:g.secret
 if(!secret||a.op==='enable2'&&g.secret)return {error:'Recommencez la configuration.'}
 let valid=0,step=Math.floor(time/30000)
 for(let i=step-1;i<=step+1;i++)if(i>(g.last||0)&&await totp(secret,i)===a.code)valid=i
 let recovery=a.op==='unlock'&&g.recovery&&await hash(String(a.code))===g.recovery
 if(!valid&&!recovery){
 event('Code refusé');if(++g.fails>=5){g.until=time+900000;g.fails=0;event('Blocage de 15 minutes')}
 await save();return {error:'Code incorrect ou déjà utilisé. Attendez le code suivant.'}
 }
 g.fails=0;g.last=valid;device.verified=time+43200000
 if(a.op==='enable2'){
 g.secret=secret;delete g.pending;for(let x of g.list)if(x!==device)x.verified=0
 result.recovery=crypto.randomUUID();g.recovery=await hash(result.recovery);event('Double authentification activée')
 }else if(a.op==='disable2'||recovery){delete g.secret;delete g.recovery;delete g.last;event(recovery?'Récupération du compte':'Double authentification désactivée')}
 else event('Code accepté')
 }else if(a.op==='start2'&&!g.secret){
 let secret=Array.from(crypto.getRandomValues(new Uint8Array(20)))
 g.pending={secret,until:time+600000,finger};result.setupKey=encode(secret);event('Configuration lancée')
 }else if(a.op==='device'){
 let other=g.list.find(x=>x.id===a.id&&x!==device)
 if(!other)return {error:'Appareil introuvable'}
 other.revoked=!other.revoked;other.verified=0;event(other.revoked?'Appareil révoqué':'Appareil réautorisé')
 }
 if(!device.last||time-device.last>300000){changed=true;device.last=time}
 await save()
 return {cookie,security:{...result,mfa:!!g.secret,events:g.events,devices:g.list.map(x=>({id:x.id,current:x===device,agent:x.agent,last:x.last,revoked:x.revoked}))}}
}
