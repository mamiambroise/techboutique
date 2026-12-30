import {chatType,chatFile} from '../store/conversation.js'
import {grants} from '../store/library.js'
import {discount} from '../store/commerce.js'
import {env} from 'cloudflare:workers'
import {getChatGPTUser,chatGPTSignInPath,chatGPTSignOutPath} from '../../chatgpt-auth'
import {market,buyerAction} from './model.js'
import {ownerSession} from '../store/owner-session.js'
import {nativeIdentity} from '../store/native-auth.js'
import {isOffice} from '../store/office.js'
export const dynamic='force-dynamic'
const out=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
async function handle(req,post){
 let raw=await getChatGPTUser()
 const url=new URL(req.url),anon=url.searchParams.has('visitor')
 const legacyHeaders=env.TECHBOUTIQUE_TRUST_LEGACY_HEADERS==='1'?req.headers:new Headers()
 let u=anon?null:ownerSession(raw,legacyHeaders,env.TECHBOUTIQUE_OWNER_EMAIL)
 // Compte TECHBOUTIQUE natif : source d'identité quand une session valide
 // existe (client du marché ; le raccord gestion /api/store suit).
 if(!anon&&!u){const native=await nativeIdentity(req,env);if(native)u={userId:native.id,email:native.email,native:true,nativeSuperadmin:native.platformRole==='superadmin',platformRole:native.platformRole,memberships:native.memberships}}
 const db=env.DB,row=await db.prepare('SELECT data,rev FROM records WHERE id=?').bind('pilot').first()
 if(!row){
 if(post||url.searchParams.has('media'))return out({error:'Marché en préparation'},503)
 return out({...market({shops:[],requests:[]},null),login:'/compte.html',logout:'/compte.html',preparing:true})
 }
 let d=JSON.parse(row.data)
 if(u?.verifiedOwner)u.userId=d.owner
 if(u&&!u.userId)u=null
 if(!post&&url.searchParams.has('discount'))return out({percent:u&&!isOffice(d,u)?discount(d,url.searchParams.get('sid'),url.searchParams.get('discount')):0})
 if(!post&&url.searchParams.has('download')){
 const s=d.shops.find(x=>x.id===url.searchParams.get('sid'))
 const o=s?.orders.find(x=>x.id===url.searchParams.get('order')&&x.user===u?.userId)
 if(!u||isOffice(d,u)||!o)return out({},403)
 const docs=grants(s,o)
 const doc=url.searchParams.has('index')?docs[Number(url.searchParams.get('index'))]:docs.find(x=>x.pid===url.searchParams.get('download'))
 if(!doc)return out({},403)
 const path=(doc.legacy?'media/':'library/'+s.id+'/')+doc.key
 const range=req.headers.get('range'),part=range&&/^bytes=\d+-\d*$/.test(range)
 const file=await env.BUCKET.get(path,part?{range:req.headers}:undefined)
 if(!file)return out({},404)
 const ext=doc.name.split('.').at(-1).toLowerCase()
 const mime=({pdf:'application/pdf',mp4:'video/mp4',mp3:'audio/mpeg',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',wav:'audio/wav'})[ext]
 const inline=mime&&url.searchParams.has('preview')
 const h={'Content-Type':inline?mime:'application/octet-stream','Content-Disposition':(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(doc.name).replace(/'/g,'%27'),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Security-Policy':"default-src 'none'; sandbox"}
 if(part&&file.range?.offset!=null){const {offset,length}=file.range;h['Content-Range']='bytes '+offset+'-'+(offset+length-1)+'/'+file.size;h['Content-Length']=String(length);return new Response(file.body,{status:206,headers:h})}
 return new Response(file.body,{headers:h})
 }
 if(!post&&url.searchParams.has('chat')){
 const key=url.searchParams.get('chat')
 if(!key||!u||isOffice(d,u)||!d.shops.some(s=>s.biz?.inbox?.some(x=>x.user===u.userId&&x.attachment===key)))return out({},403)
 return chatFile(env,key)
 }
 if(post){
 if(!u||isOffice(d,u)||req.headers.get('X-Boutique')!=='1')return out({error:'Compte client requis.'},403)
 if(req.headers.get('origin')&&new URL(req.headers.get('origin')).host!==url.host)return out({error:'Origine invalide.'},403)
 if(url.searchParams.has('proof')){
 let o=d.shops.find(s=>s.id===url.searchParams.get('sid'))?.orders.find(x=>x.id===url.searchParams.get('proof')&&x.user===u.userId&&x.status==='En attente'&&x.total>x.paid)
 if(!o||Number(req.headers.get('content-length'))>3000000)return out({error:'Commande incorrecte ou fichier supérieur à 3 Mo.'},400)
 let bytes=new Uint8Array(await req.arrayBuffer())
 let ext=bytes[0]===255&&bytes[1]===216?'jpg':bytes[0]===137&&bytes[1]===80?'png':new TextDecoder().decode(bytes.slice(0,5))==='%PDF-'?'pdf':''
 if(!ext||bytes.length>3000000)return out({error:'Formats acceptés JPG, PNG ou PDF.'},400)
 let key=crypto.randomUUID()+'.'+ext
 await env.BUCKET.put('proof/'+key,bytes,{customMetadata:{author:u.userId,order:o.id}})
 return out({key})
 }
 let body
 if(url.searchParams.has('message')){
 const n=Number(req.headers.get('content-length'))
 if(!n||n>5200000)return out({error:'Limite de 5 Mo par message'},400)
 const form=await req.formData(),attachment=form.get('attachment')
 if(!attachment?.size||attachment.size>5000000)return out({error:'Fichier invalide'},400)
 const bytes=new Uint8Array(await attachment.arrayBuffer()),ext=chatType(bytes)
 if(!ext)return out({error:'Joignez une photo, un PDF ou un fichier audio.'},400)
 const key=crypto.randomUUID()+'.'+ext
 const op={op:'message',sid:form.get('sid'),attachment:key,token:form.get('token'),message:form.get('message')||'Pièce jointe',quote:form.get('quote')}
 try{buyerAction(structuredClone(d),{...u,attachment:key},op)}catch{return out({error:'Message refusé'},400)}
 await env.BUCKET.put('media/'+key,bytes)
 u.attachment=key;body=JSON.stringify(op)
 }else body=await req.text()
 if(body.length>24000)return out({error:'Demande trop longue.'},413)
 try{let a=JSON.parse(body)
 if(a.proof&&/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(a.proof)){
 const f=await env.BUCKET.head('proof/'+a.proof)
 if(f?.customMetadata?.author===u.userId&&f.customMetadata.order===a.id)u.proof=a.proof
 }
 buyerAction(d,u,a)}catch(e){return out({error:e instanceof TypeError?'Données incorrectes':e.message},400)}
 let data=JSON.stringify(d)
 if(new TextEncoder().encode(data).length>1800000)return out({error:'Capacité du pilote atteinte.'},507)
 let z=await db.prepare('UPDATE records SET data=?,rev=rev+1 WHERE id=? AND rev=?').bind(data,'pilot',row.rev).run()
 if(!z.meta.changes)return out({error:'Données modifiées. Vérifiez puis réessayez.'},409)
 }
 let v=market(d,u)
 if(url.searchParams.has('media')){
 const k=url.searchParams.get('media')
 if(!/^[0-9a-f-]{36}\.(jpg|png|webp|mp4)$/.test(k)||(!v.ads.some(x=>x.media===k)&&!v.catalog.some(x=>x.photos.includes(k))))return out({},404)
 const f=await env.BUCKET.get('media/'+k)
 if(!f)return out({},404)
 return new Response(f.body,{headers:{'Content-Type':({jpg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4'})[k.split('.').pop()],'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'no-store'}})
 }
 return out({...v,login:'/compte.html',logout:'/compte.html'})
}
export function GET(req){return handle(req,false)}
export function POST(req){return handle(req,true)}
