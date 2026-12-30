// Appareils de gestion et double authentification TOTP.
//
// Raccord comptes natifs : pour une session TECHBOUTIQUE native, l'état
// TOTP/appareils est rattaché à l'identifiant du compte (guard:native:<id>),
// pas à l'e-mail ; l'ancien rattachement par e-mail ne sert qu'à l'ancien
// hébergement. Le TOTP s'ajoute à la session native, il ne la remplace pas.
//
// Secret TOTP au repos : chiffré AES-GCM avec la clé serveur
// TECHBOUTIQUE_TOTP_KEY (32 octets en base64, définie uniquement dans les
// réglages Cloudflare, jamais dans le code ni le chat) dès qu'elle est
// présente. Un secret historique en clair est chiffré à la première
// écriture suivante. Sans clé, l'ancien comportement en clair subsiste
// pour l'ancien hébergement ; le déploiement réel doit définir la clé
// avant d'activer le TOTP (voir docs/comptes-techboutique.md). Un secret
// chiffré illisible (clé absente ou changée) bloque proprement au lieu de
// contourner la vérification.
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
const b64=bytes=>btoa(String.fromCharCode(...bytes))
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function totpKey(env){
 const raw=env?.TECHBOUTIQUE_TOTP_KEY
 if(!raw)return null
 let bytes
 try{bytes=unb64(String(raw).trim())}catch{return null}
 if(bytes.length!==32)return null
 return crypto.subtle.importKey('raw',bytes,{name:'AES-GCM'},false,['encrypt','decrypt'])
}
const isEncrypted=v=>!!v&&typeof v==='object'&&typeof v.enc==='string'&&typeof v.iv==='string'
async function encryptSecret(env,secret){
 const key=await totpKey(env)
 if(!key)return secret
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new Uint8Array(secret)))
 return {enc:b64(cipher),iv:b64(iv)}
}
async function decryptSecret(env,stored){
 if(!stored)return null
 if(Array.isArray(stored))return stored
 if(!isEncrypted(stored))return null
 const key=await totpKey(env)
 if(!key)return null
 try{
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(stored.iv)},key,unb64(stored.enc))
  return Array.from(new Uint8Array(plain))
 }catch{return null}
}
export async function devices(db,u,req,a,env={}){
 let key=u.native?'guard:native:'+u.userId:'guard:'+u.email.toLowerCase(),time=Date.now(),at=new Date(time).toISOString()
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-tb=([a-f0-9-]{36})(?:;|$)/)?.[1],fresh=token||crypto.randomUUID(),finger=await hash(fresh)
 const row=await db.prepare('SELECT data, rev FROM records WHERE id=?').bind(key).first()
 let g=row?JSON.parse(row.data):{events:[],list:[],fails:0},changed=false
 // Déchiffrement en mémoire uniquement ; la persistance ré-encode chiffré
 // dès qu'une clé serveur est présente (migration douce du clair historique).
 const plainSecret=await decryptSecret(env,g.secret)
 const plainPending=g.pending?await decryptSecret(env,g.pending.secret):null
 const secretUnreadable=(!!g.secret&&!plainSecret)||(!!g.pending?.secret&&!plainPending)
 const save=async()=>{
  const keyReady=await totpKey(env)
  if(keyReady){
   if(plainSecret&&!isEncrypted(g.secret)){g.secret=await encryptSecret(env,plainSecret);changed=true}
   if(g.pending&&plainPending&&!isEncrypted(g.pending.secret)){g.pending.secret=await encryptSecret(env,plainPending);changed=true}
  }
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
 if(secretUnreadable){
  await save()
  return {error:'Double authentification illisible sur le serveur. Contactez la plateforme.',cookie}
 }
 const locked=!!g.secret&&!(device.verified>time)
 if(locked&&a.op!=='unlock'){await save();return {locked:true,cookie}}
 let result={}
 if(['unlock','enable2','disable2'].includes(a.op)){
 if(g.until>time)return {error:'Trop de tentatives. Réessayez dans 15 minutes.'}
 let secret=a.op==='enable2'&&!g.secret&&g.pending?.finger===finger&&g.pending.until>time?plainPending:plainSecret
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
 g.secret=await encryptSecret(env,secret);delete g.pending;for(let x of g.list)if(x!==device)x.verified=0
 result.recovery=crypto.randomUUID();g.recovery=await hash(result.recovery);event('Double authentification activée')
 }else if(a.op==='disable2'||recovery){delete g.secret;delete g.recovery;delete g.last;event(recovery?'Récupération du compte':'Double authentification désactivée')}
 else event('Code accepté')
 }else if(a.op==='start2'&&!g.secret){
 let secret=Array.from(crypto.getRandomValues(new Uint8Array(20)))
 g.pending={secret:await encryptSecret(env,secret),until:time+600000,finger};result.setupKey=encode(secret);event('Configuration lancée')
 }else if(a.op==='device'){
 let other=g.list.find(x=>x.id===a.id&&x!==device)
 if(!other)return {error:'Appareil introuvable'}
 other.revoked=!other.revoked;other.verified=0;event(other.revoked?'Appareil révoqué':'Appareil réautorisé')
 }
 if(!device.last||time-device.last>300000){changed=true;device.last=time}
 await save()
 return {cookie,security:{...result,mfa:!!g.secret,events:g.events,devices:g.list.map(x=>({id:x.id,current:x===device,agent:x.agent,last:x.last,revoked:x.revoked}))}}
}
