import {grants} from '../store/library.js'
import {offerPrice,buyerOp,projection,terms} from '../store/commerce.js'
import {attributes} from '../store/catalogue.js'
import {apply} from '../store/engine.js'
import {setup,open,today,isOffice,check} from '../store/office.js'
import {ensure,available} from '../store/retail.js'

export function mayManage(d,u){
 if(!u)return false
 if(u.native)return u.nativeSuperadmin===true||(u.memberships||[]).some(m=>m.status==='actif'&&d.shops.some(s=>s.id===m.shopId&&!s.archived))
 let email=u.email.toLowerCase()
 return isOffice(d,u)||d.shops.some(s=>s.owner===u.userId||s.adminEmail===email||s.members.some(x=>!x.suspended&&x.email===email)||s.biz?.invitations?.some(x=>x.email===email))
}
const clean=(x,n=90)=>String(x??'').trim().slice(0,n)
const visible=(x,t)=>x.active&&x.start<=t&&x.end>=t
export function market(d,u){
 const office=u&&isOffice(d,u),client=!!u&&!office,me=client?u.userId:null
 const o=setup(d),t=today(d),c=o.config
 const directory=[],catalog=[],orders=[]
 const payload={name:c.name,client,office:!!office,manage:mayManage(d,u),email:client?u.email:'',directory,catalog,orders,messages:[],ads:[],plans:o.offers.filter(x=>x.active).map(x=>x.name),requests:[],profile:{},maintenance:c.maintenance?c.notice||'Maintenance en cours':''}
 if(payload.maintenance||office)return payload
 if(client){
 payload.profile=d.buyers?.find(x=>x.uid===me)?.profile||{}
 payload.requests=d.requests.filter(x=>x.user===me).map(({id,name,status,reason,date})=>({id,name,status,reason,date}))
 }
 for(const s of d.shops){
 if(client)payload.messages.push(...(s.biz?.inbox||[]).filter(x=>x.user===me).map(({id,from,kind,msg,at,order,pid,qty,attachment})=>({id,from,kind,msg,at,order,pid,qty,attachment,sid:s.id,shop:s.name})))
 if(client)for(let m of s.orders.filter(x=>x.user===me)){
 const {id,status,total,date,note}=m
 const files=grants(s,m).map(({pid,name,title,size},index)=>({pid,name,title,size,index}))
 orders.push({downloads:m.downloads,files,id,sid:s.id,shop:s.name,total,date,note,...projection(m),lines:m.lines.map(({name,price,qty,pid})=>({name,price,qty,pid,download:!!s.biz?.files?.[pid]&&status==='Livrée'&&!m.refunded&&!s.log.find(z=>z.order===m.id&&z.type==='Vente')?.due}))})
 }
 if(!open(s,t))continue
 const b=ensure(s),dealer=client&&s.dealers.find(x=>x.user===me),valid=dealer?.status==='Accepté'&&b.settings.modules.includes('Revendeurs')&&o.offers.find(x=>x.name===s.plan)?.features.includes('Revendeurs')
 const {description,phone,address,delivery}=b.settings
 let count=0
 for(let p of s.products){
 if(p.visible!==true||p.price==null||p.resellerOnly&&!valid)continue
 let {id,name,cat,unit,kind,warranty,variant,series}=p
 const price=offerPrice(p,valid?dealer:null,t)
 catalog.push({promoUntil:p.promoPrice===price&&p.promoFrom<=t&&t<=p.promoUntil?p.promoUntil:null,giftMinimum:!price?p.giftMinimum:null,freeLimit:!price?p.freeLimit:null,photos:p.photos||[],reviews:s.orders.filter(x=>x.status==='Livrée'&&x.review&&x.lines.some(l=>l.pid===p.id)).map(x=>x.review).slice(0,10),attributes:attributes(p,s),sid:s.id,shop:s.name,id,name,cat,unit,kind,warranty,variant,series,price,inStock:!p.unknown&&(p.location?(p.location.qty??p.qty)>0:available(s,p)>0),bulkQty:p.bulkQty,bulkPrice:p.bulkPrice})
 count++
 }
 if(count||description)directory.push({...terms(s,client?u:null),id:s.id,name:s.name,town:s.town,description,phone,address,delivery,count,dealer:dealer?.status,resellers:b.settings.modules.includes('Revendeurs')&&o.offers.find(x=>x.name===s.plan)?.features.includes('Revendeurs')})
 }
 payload.ads=o.ads.filter(x=>x.status==='Validée'&&visible(x,t)&&directory.some(s=>s.id===x.sid)).map(({id,sid,title,media,place})=>({id,sid,title,media,place}))
 return payload
}
export function buyerAction(d,u,a){
 check(u&&!isOffice(d,u),'Compte client requis')
 check(!setup(d).config.maintenance,'Maintenance en cours')
 check(/^[a-zA-Z0-9-]{12,50}$/.test(a.token),'Référence invalide')
 const tag='buyer:'+u.userId+':'+clean(a.token,60)
 check(typeof a.token==='string'&&a.token.length>=12)
 if(d.seen.includes(tag))return
 const data=market(d,u),op=a.op
 if(op==='downloadLog'){
 const s=d.shops.find(x=>x.id===a.sid),o=s?.orders.find(z=>z.id===a.id&&z.user===u.userId)
 check(o&&grants(s,o)[a.index]);o.downloads??={};o.downloads[a.index]=new Date().toISOString()
 }else if(op==='profile'){
 d.buyers??=[]
 let x=d.buyers.find(y=>y.uid===u.userId)
 if(!x){x={uid:u.userId};d.buyers.push(x)}
 x.profile={name:clean(a.name,50),phone:clean(a.phone,30),address:clean(a.address,110),favorites:Array.isArray(a.favorites)?[...new Set(a.favorites.filter(k=>data.catalog.some(p=>k===p.sid+'~'+p.id)))].slice(0,100):[]}
 }else if(['cancel','message','review','proof'].includes(op)){
 buyerOp(d,u,a)
 }else{
 check(['order','dealer','request','complete'].includes(op),'Opération non autorisée')
 let input={op,token:'market-'+clean(a.token,50),sid:clean(a.sid)}
 if(op==='order'){
 check(Array.isArray(a.lines)&&a.lines.length&&a.lines.length<=40,'Panier invalide')
 let seen=new Set()
 input.lines=a.lines.map(x=>{
 const p=data.catalog.find(y=>x.sid===y.sid&&x.pid===y.id)
 const k=x.sid+'~'+x.pid
 check(p?.inStock&&!seen.has(k),'Article indisponible ou en double')
 seen.add(k)
 const periods=p.kind==='Location'?Number(x.periods??1):1
 check(Number.isInteger(periods)&&periods>=1&&periods<=365,'Durée de location invalide')
 const price=(p.bulkQty&&p.bulkPrice!=null&&+x.qty>=p.bulkQty?Math.min(p.price,p.bulkPrice):p.price)*periods
 check(price===x.price&&Number.isSafeInteger(+x.qty)&&+x.qty>0&&+x.qty<=999,'Tarif ou quantité modifié. Actualisez le panier.')
 return {sid:p.sid,pid:p.id,qty:+x.qty,periods}
 })
 input.sid=input.lines[0].sid
 input.checkout=Array.isArray(a.checkout)?a.checkout.slice(0,40):[]
 input.note=clean(a.note,120)
 check(input.note,'Indiquez les coordonnées de réception')
 check(data.orders.filter(x=>x.status==='En attente').length+new Set(input.lines.map(x=>x.sid)).size<=30,'Trop de commandes en attente.')
 }else if(op==='request'){
 check(data.requests.filter(x=>['En attente','À compléter'].includes(x.status)).length<3,'Une demande est déjà en cours.')
 Object.assign(input,{name:clean(a.name),town:clean(a.town),plan:clean(a.plan),period:clean(a.period),detail:clean(a.detail,400)})
 check(input.name&&input.town)
 }else if(op==='complete'){input.id=clean(a.id);input.detail=clean(a.detail,400)}
 else check(data.directory.some(x=>x.id===a.sid&&x.resellers),'Non disponible')
 apply(d,u,input)
 }
 d.seen.push(tag)
}
