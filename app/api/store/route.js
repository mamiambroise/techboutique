import {chatType,chatFile} from './conversation.js'
import {env} from 'cloudflare:workers'
import {getChatGPTUser,chatGPTSignInPath} from '../../chatgpt-auth'
import {ownerSession,invitedSession} from './owner-session.js'
import {apply,isolated as view,scope,initial} from './engine.js'
import {designate,ensure} from './retail.js'
import {devices} from './second.js'
import {isOffice,root,setup,snapshot,check,staff,publicError} from './office.js'
import {mayManage} from '../market/model.js'
import {nativeIdentity,createD1AuthStore,verifyCsrf} from './native-auth.js'
import {nativeStoreUser,nativeShopChoices,syncNativeMemberships} from './native-access.js'
import seed from './seed.json'
export const dynamic='force-dynamic'
const out=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
async function handle(req,write){
 try{return await execute(req,write)}catch(e){return out({error:e.message?.startsWith('Accès refusé')?e.message:'Impossible de traiter cette demande. Actualisez la page.'},400)}
}
async function execute(req,write){
 let cookie=''
 const send=(x,status=200)=>{let res=out(x,status);if(cookie)res.headers.set('Set-Cookie',cookie);return res}
 const url=new URL(req.url)
 const db=env.DB
 if(!db)return out({error:'Base de données non branchée.'},503)
 // Session TECHBOUTIQUE native d'abord. Les en-têtes oai-* de l'ancien
 // hébergement ne sont lus que si le serveur les déclare dignes de
 // confiance (TECHBOUTIQUE_TRUST_LEGACY_HEADERS=1, passerelle Sites) :
 // par défaut, un en-tête forgé n'ouvre rien.
 const native=await nativeIdentity(req,env)
 const authStore=createD1AuthStore(db)
 const identity=await getChatGPTUser()
 const legacyHeaders=env.TECHBOUTIQUE_TRUST_LEGACY_HEADERS==='1'?req.headers:new Headers()
 let u=native?null:ownerSession(identity,legacyHeaders,env.TECHBOUTIQUE_OWNER_EMAIL)
 const denied=()=>out({error:'Votre session ne permet pas d’ouvrir cet espace privé.',signIn:native?'/compte.html':chatGPTSignInPath('/')},401)
 if(!native&&!u&&!legacyHeaders.get('oai-authenticated-user-email'))return denied()
 if(write&&req.headers.get('X-Techboutique')!=='1')return out({error:'Requête invalide'},403)
 if(native&&write&&!verifyCsrf(req))return out({error:'Requête refusée (protection CSRF). Rechargez la page.'},403)
 let row=await db.prepare('SELECT data, rev FROM records WHERE id=?').bind('pilot').first()
 if(!row){
 const founder=native?.platformRole==='superadmin'?{userId:native.id,email:native.email}:u
 if(!founder?.userId||native&&native.platformRole!=='superadmin'||!native&&!u?.verifiedOwner)return out({error:'Le propriétaire doit ouvrir cette boutique en premier.'},403)
 await db.prepare('INSERT OR IGNORE INTO records (id,data,rev) VALUES (?,?,0)').bind('pilot',JSON.stringify(initial(founder,seed))).run()
 row=await db.prepare('SELECT data, rev FROM records WHERE id=?').bind('pilot').first()
 }
 let d=JSON.parse(row.data),rev=row.rev
 if(!native)designate(d,env.TECHZONE_INITIAL_ADMIN,env.TECHBOUTIQUE_OWNER_EMAIL)
 d.platformEmail=env.TECHBOUTIQUE_OWNER_EMAIL?.toLowerCase()||(native?.platformRole==='superadmin'?native.email:d.platformEmail)
 if(native){
 // Boutique active demandée par l'interface, vérifiée contre les
 // appartenances à chaque requête (jamais crue sur parole).
 u=nativeStoreUser(d,native,url.searchParams.get('shop'))
 if(u?.denied)return out({error:'Accès refusé pour cette boutique'},403)
 if(!u)return out({error:'Compte client',market:true},403)
 if(u.storeScope){
 // Réconcilie l'affichage du personnel avec les appartenances natives
 // (source d'autorité) pour la boutique active uniquement.
 const shop=d.shops.find(s=>s.id===u.storeScope)
 if(shop){
 for(const m of await authStore.listShopMemberships(shop.id)){
 if(m.status!=='actif')continue
 const member=await authStore.getUserById(m.userId)
 if(!member)continue
 if(m.role==='Admin boutique'&&(!shop.owner||String(shop.owner).startsWith('invited:')))shop.owner=m.userId
 const existing=shop.members.find(x=>x.email===member.email)
 if(existing)Object.assign(existing,{role:m.role,suspended:false,uid:m.userId})
 else if(m.role!=='Admin boutique')shop.members.push({email:member.email,role:m.role,extras:[],uid:m.userId})
 }
 }
 }
 }else{
 const invited=invitedSession(legacyHeaders,d,env.TECHBOUTIQUE_OWNER_EMAIL)
 if(!u)u=invited
 const mail=legacyHeaders.get('oai-authenticated-user-email')?.toLowerCase()
 if(!u&&mail&&setup(d).team.some(x=>x.email===mail))u={userId:'team:'+mail,email:mail}
 if(!u&&mail){
 let staff=d.shops.flatMap(x=>[...x.members,...(x.biz?.invitations||[])]).find(x=>x.email===mail)
 if(staff)u={email:mail,userId:staff.uid||'employee:'+mail}
 }
 if(!u)return denied()
 if(u.verifiedOwner)u.userId=d.owner
 else if(d.shops.some(s=>s.adminEmail===u.email.toLowerCase()&&s.owner==='invited:'+s.adminEmail))u.userId='invited:'+u.email.toLowerCase()
 if(!u.userId)return out({error:'Session incomplète.'},401)
 }
 if(!mayManage(d,u))return out({error:'Compte client',market:true},403)
 scope(d,u)
 const office=isOffice(d,u),o=setup(d),boss=root(d,u)
 let security,upload,nativeInvites
 const file=write&&url.searchParams.has('upload')
 if(write&&Number(req.headers.get('content-length'))>(file?(url.searchParams.has('document')?90000000:8000000):1300000))return out({error:'Fichier trop volumineux.'},413)
 const a=write&&!file?await req.json():{}
 if(!office&&a.sid&&a.sid!==u.storeScope)return out({error:'Accès refusé'},403)
 if(!office&&a.op==='order')return out({error:'Utilisez le marché client'},403)
 const shopAdmin=!office&&(u.native?u.nativeRole==='Admin boutique':d.shops.some(x=>x.owner===u.userId||!x.owner&&x.adminEmail===u.email.toLowerCase()))
 if(office||shopAdmin||u.storeScope){
 let m=staff(d,u)
 if(office&&!boss&&(!m?.active||m.until>new Date().toISOString()))return out({error:'Compte plateforme suspendu.'},403)
 const guard=await devices(db,u,req,a,env)
 cookie=guard.cookie
 if(guard.denied)return send({error:guard.denied},403)
 if(guard.error)return send({error:guard.error},400)
 if(guard.locked)return send({locked:true,shops:[],rev})
 security=guard.security
 if(['unlock','enable2','disable2','start2','device'].includes(a.op))return send({...view(d,u),rev,security})
 }
 if(!write&&url.searchParams.has('check'))return send({user:u.email.toLowerCase(),rev,native:!!u.native,activeShopId:u.storeScope||null})
 if(!write&&url.searchParams.has('chat')){
 const key=url.searchParams.get('chat')
 if(office||!key||!view(d,u).shops.some(s=>s.biz?.inbox?.some(x=>x.attachment===key)))return send({},403)
 return chatFile(env,key)
 }
 if(file&&url.searchParams.has('document')){
 const sid=u.storeScope
 const store=view(d,u).shops.find(x=>x.id===sid&&x.role==='Admin boutique'&&x.active)
 if(!store||office)return send({},403)
 const size=Number(req.headers.get('content-length'))
 const name=(url.searchParams.get('name')||'').replace(/[^a-zA-Z0-9À-ÿ _().-]/g,'_').slice(0,110)
 if(!size||size<1||size>90000000||size+store.storageUsed>store.storageMB*1000000||!/[.](pdf|epub|mp4|mp3|wav|jpg|jpeg|webp|png|zip|rar|txt|csv|docx|xlsx|pptx)$/i.test(name))return send({error:'Format non pris en charge, quota ou limite de 90 Mo dépassé.'},400)
 const key=crypto.randomUUID()
 await env.BUCKET.put('library/'+sid+'/'+key,req.body,{customMetadata:{author:u.userId,name:encodeURIComponent(name)}})
 return send({key})
 }
 if(file){
 const bytes=new Uint8Array(await req.arrayBuffer()),magic=(...ns)=>ns.every((n,i)=>bytes[i]===n)
 const format=url.searchParams.has('chat')?chatType(bytes):magic(255,216,255)?'jpg':magic(137,80,78,71,13,10,26,10)?'png':magic(82,73,70,70)&&magicAt(8,'WEBP')?'webp':magicAt(4,'ftyp')?'mp4':magicAt(0,'%PDF-')?'pdf':''
 function magicAt(i,str){return new TextDecoder().decode(bytes.slice(i,i+str.length))===str}
 if(!format||bytes.length>8000000)return send({error:'Utilisez PNG, JPG, WebP, PDF ou MP4 de 8 Mo maximum.'},400)
 const key=crypto.randomUUID()+'.'+format
 await env.BUCKET.put('media/'+key,bytes,{customMetadata:{author:u.userId}})
 return send({key})
 }
 if(!write&&url.searchParams.has('proof')){
 const key=url.searchParams.get('proof')
 if(office||!key||!view(d,u).shops.some(s=>s.orders.some(o=>o.payments?.some(p=>p.proof===key))))return send({},403)
 const f=await env.BUCKET.get('proof/'+key)
 if(!f)return send({},404)
 return new Response(f.body,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="justificatif.'+key.split('.').at(-1)+'"','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff'}})
 }
 if(!write&&url.searchParams.has('media')){
 let key=url.searchParams.get('media'),data=view(d,u)
 const allowed=[data.config?.logo,data.brand?.logo,...[...data.ads,...(data.campaigns||[])].map(x=>x.media),...data.requests.map(x=>x.proof)]
 if(!key||!allowed.includes(key))return send({error:'Accès refusé'},403)
 let file=await env.BUCKET.get('media/'+key)
 if(!file)return send({error:'Fichier introuvable'},404)
 let ext=key.split('.').at(-1)
 return new Response(file.body,{headers:{'Content-Type':({jpg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',pdf:'application/pdf'})[ext],'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",...(ext==='pdf'?{'Content-Disposition':'attachment; filename="justificatif.pdf"'}:{})}})
 }
 if(!write&&url.searchParams.has('copy')&&boss){
 const x=o.copies.find(y=>y.id===url.searchParams.get('copy'));check(x)
 const blob=await env.BUCKET.get('archive/'+x.id)
 return new Response(blob.body,{headers:{'Cache-Control':'private,no-store','Content-Type':'application/json','Content-Disposition':'attachment; filename="TECHBOUTIQUE-'+x.at.slice(0,10)+'.json"'}})
 }
 const counts=async()=>Object.fromEntries((await db.prepare("SELECT id, data FROM records WHERE id LIKE 'ad:%'").all()).results.map(x=>[x.id.slice(3),JSON.parse(x.data)]))
 if(write&&a.op==='countAd'&&!office){
 check(view(d,u).ads.some(x=>x.id===a.id))
 const k=a.click?'clicks':'views'
 await db.prepare("INSERT INTO records (id,data,rev) VALUES (?,?,0) ON CONFLICT(id) DO UPDATE SET data=json_set(data, '$."+k+"',json_extract(data,'$."+k+"')+1)").bind('ad:'+a.id,JSON.stringify({views:a.click?0:1,clicks:a.click?1:0})).run()
 return send({ok:true})
 }
 if(write){
 if(a.rev!==rev)return send({error:'Une modification a eu lieu. Les données ont été actualisées, vérifiez avant de réessayer.'},409)
 if(a.op==='attachFile'&&!office&&/^[a-f0-9-]{36}$/.test(a.media)){
 const file=await env.BUCKET.head('library/'+u.storeScope+'/'+a.media)
 if(file?.customMetadata?.author===u.userId)u.document={key:a.media,name:decodeURIComponent(file.customMetadata.name),size:file.size}
 }
 if(a.media&&/^[a-f0-9-]{36}\.(png|jpg|webp|mp4|pdf|m4a|mp3|webm|ogg|wav)$/.test(a.media)){
 let head=await env.BUCKET.head('media/'+a.media)
 if(head?.customMetadata?.author===u.userId)u.upload=a.media
 }
 if(boss&&a.op==='backup'){
 const info={id:crypto.randomUUID(),at:new Date().toISOString(),name:String(a.name||'Sauvegarde').slice(0,100),rev}
 await env.BUCKET.put('archive/'+info.id,JSON.stringify(snapshot(d)));u.copy=info
 }
 if(boss&&a.op==='restore'){
 check(o.copies.some(x=>x.id===a.id))
 const archive=await env.BUCKET.get('archive/'+a.id);u.restore=await archive.json()
 }
 if(!office&&['shopCopy','shopRestore','import'].includes(a.op)){
 const shop=d.shops.find(x=>x.id===a.sid&&(x.owner===u.userId||u.native&&u.nativeRole==='Admin boutique'&&u.storeScope===x.id))
 if(!shop)return send({error:'Accès refusé'},403)
 const b=ensure(shop)
 if(a.op==='shopRestore'){
 check(b.copies.some(x=>x.id===a.id))
 const blob=await env.BUCKET.get('shops/'+shop.id+'/'+a.id)
 u.restoreShop=await blob.json()
 }
 u.copyShop={id:crypto.randomUUID(),name:a.op==='import'?'Avant import':a.op==='shopRestore'?'Avant restauration':String(a.name||'Sauvegarde').slice(0,100),at:new Date().toISOString()}
 let snap={...shop,biz:{...b,copies:[],invitations:[]},members:[],audit:[],adminEmail:undefined,owner:undefined}
 await env.BUCKET.put('shops/'+shop.id+'/'+u.copyShop.id,JSON.stringify(snap))
 }
 const beforeAccess=native?structuredClone({shops:d.shops}):null
 try{apply(d,u,a)}catch(e){return send({error:publicError(e)},String(e?.message||'').startsWith('Accès refusé')?403:400)}
 // Appartenances natives écrites avant le pilot : en cas d'échec, rien
 // n'est persisté (pas de boutique sans Admin natif). Voir native-access.js.
 if(native){
 try{nativeInvites=await syncNativeMemberships(authStore,beforeAccess,d)}
 catch{return send({error:'Accès boutique non enregistré. Réessayez.'},500)}
 }
 let data=JSON.stringify(d)
 if(new TextEncoder().encode(data).length>1800000)return out({error:'Capacité de la version pilote atteinte. Exportez vos données.'},400)
 let res=await db.prepare('UPDATE records SET data=?,rev=rev+1 WHERE id=? AND rev=?').bind(data,'pilot',rev).run()
 if(!res.meta.changes)return out({error:'Modification simultanée. Vérifiez les données actualisées.'},409)
 rev++
 }
 const payload=view(d,u)
 if(office&&payload.ads.length){let all=await counts();payload.ads=payload.ads.map(x=>({...x,...all[x.id]}))}
 return send({...payload,rev,security,
 ...(native?{native:true,activeShopId:u.storeScope||null,nativeShops:nativeShopChoices(d,native)}:{}),
 ...(nativeInvites?.length?{nativeInvites}:{})})
}
export function GET(req){return handle(req,false)}
export function POST(req){return handle(req,true)}