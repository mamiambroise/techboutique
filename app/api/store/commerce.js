import {check,open,today,plus} from './office.js'
import {track} from './catalogue.js'
const uid=()=>crypto.randomUUID(),stamp=()=>new Date().toISOString()
const text=(v,n=140)=>String(v??'').trim().slice(0,n)
const must=(v,n)=>{const x=text(v,n);check(x,'Champ obligatoire');return x}
const money=(x,min=0)=>{check(x!==''&&Number.isSafeInteger(+x)&&+x>=min&&+x<=1e11,'Montant invalide');return +x}
const ok=(v)=>check(v,'Accès refusé pour cette boutique')
const pick=(list,id)=>{const x=list?.find(z=>z.id===id);ok(x);return x}
export function offerPrice(p,client,t){
 const rate=client?p.wholesale??Math.round(p.price*(100-(client.discount||0))/100):p.price
 const deal=p.promoPrice!=null&&p.promoFrom<=t&&t<=p.promoUntil
 return Math.min(rate,deal?p.promoPrice:p.price)
}
export const electronic=['MVola','Orange Money','Airtel Money','Virement']
export const saleTeam=['Caissier','Vendeuse','Responsable de vente','Responsable boutique','Admin boutique']
export const power=['Vérifier mobile','Vérifier banque','Rembourser']
export function right(role,extras,mode){
 if(role==='Admin boutique')return true
 let manager=['Responsable de vente','Responsable boutique'].includes(role)
 if(mode==='Rembourser')return manager&&extras.includes(mode)
 if(mode==='Espèces')return saleTeam.includes(role)
 if(mode==='Virement')return manager&&extras.includes('Vérifier banque')
 return manager||role==='Vendeuse'&&extras.includes('Vérifier mobile')
}
export function choices(s){
 const b=s.biz
 return [...(b.settings.payments.includes('Espèces')?[{id:'cash',mode:'Espèces',label:'À la remise'}]:[]),...(b.accounts||[]).filter(x=>x.active&&b.settings.payments.includes(x.mode))]
}
export function terms(s,u){
 const accounts=choices(s).map(({id,mode,label})=>({id,mode,label}))
 if(u&&s.biz.creditList?.includes(u.email.toLowerCase())&&s.biz.settings.payments.includes('Crédit'))accounts.push({id:'credit',mode:'Crédit',label:'Sur autorisation'})
 return {accounts,zones:s.biz.zones||[],points:u?s.orders.filter(x=>x.user===u.userId&&x.status==='Livrée').reduce((n,x)=>n+(x.points||0),0):0}
}
export function expired(o){return o.status==='En attente'&&o.expires&&o.expires<=stamp()&&!o.paid&&!o.payments?.some(p=>p.state==='À vérifier')}
export const pending=o=>o.status==='En attente'&&!expired(o)
export function paymentState(o){
 if(o.refunded)return 'Remboursé'
 if(expired(o))return 'Expiré'
 if(!o.total)return 'Gratuit'
 if(o.paid===o.total)return 'Payé'
 if(o.payments?.some(p=>p.state==='À vérifier'))return 'À vérifier'
 if(o.payments?.at(-1)?.state==='À compléter')return 'À compléter'
 if(o.paid)return 'Partiellement payé'
 return o.payments?.at(-1)?.state||'Non payé'
}
export function released(s,p){
 let held=0
 for(const order of s.orders||[])if(pending(order))held+=order.hold?.[p.id]||0
 return Math.max(0,Math.round((p.qty-held)*1000)/1000)
}
export function prepare(s,o,a,t,batch){
 const option=a.checkout?.find(x=>x.sid===s.id)||{},b=s.biz
 const zone=option.zone?pick(b.zones,option.zone):null
 const coupon=option.coupon&&b.coupons.find(x=>x.active&&x.code===text(option.coupon).toUpperCase()&&x.start<=t&&x.end>=t)
 check(!option.coupon||coupon,'Coupon invalide pour '+s.name)
 const discount=coupon?Math.round(o.total*coupon.percent/100):0
 const total=o.total-discount+(zone?.amount||0)
 check(!zone||text(option.address),'Adresse de livraison manquante')
 check(option.expected==null||option.expected===total,'Total modifié. Actualisez le panier de '+s.name)
 let accounts=choices(s)
 if(b.creditList?.includes(o.email)&&b.settings.payments.includes('Crédit'))accounts.push({id:'credit',mode:'Crédit',label:'Crédit autorisé'})
 const method=total?pick(accounts,option.method||'cash'):{mode:'Gratuit',id:'free'}
 const hold={},bookings=[]
 const reserve=(p,q)=>{
 if(p.location)return // location Studio : disponibilité par dates, pas de stock global bloqué
 if(!track(p))return
 hold[p.id]=(hold[p.id]||0)+q
 check(released(s,p)>=hold[p.id],'Stock réservé ou insuffisant pour '+p.name)
 }
 for(const l of o.lines){
 const p=pick(s.products,l.pid)
 if(!l.price&&p.giftMinimum)check(o.total>=p.giftMinimum,'Minimum de '+p.giftMinimum+' Ar pour obtenir '+p.name)
 if(p.freeLimit&&!l.price){
 let got=s.orders.filter(x=>x.user===o.user&&(pending(x)||x.status==='Livrée')).flatMap(x=>x.lines).filter(x=>x.pid===p.id&&!x.price).reduce((v,x)=>v+x.qty,0)
 check(l.qty+got<=p.freeLimit,'Limite gratuite atteinte pour '+p.name)
 }
 if(p.kind==='Location'){
 const start=text(option.start||t,10)
 check(/^20\d\d-\d\d-\d\d$/.test(start)&&plus(start,0)===start&&start>=t,'Date de location incorrecte')
 const days=({'week-end':2,semaine:7,mois:30,heure:0})[p.unit]??1
 const end=plus(start,Math.max(1,days*l.periods||Math.ceil(l.periods/24))-1)
 bookings.push({name:p.name,start,end,deposit:(p.options?.deposit||0)*l.qty,qty:l.qty,pid:p.id})
 }
 reserve(p,l.qty)
 for(const part of p.parts||[])reserve(pick(s.products,part.pid),part.qty*l.qty)
 }
 const expires=new Date(Date.now()+(method.id==='cash'||!total?48:24)*3600000).toISOString()
 Object.assign(o,{batch,method,accounts,subtotal:o.total,total,discount,coupon:coupon?.code,shipping:zone?.amount||0,zone:zone?.label||'Retrait ou remise directe',address:text(option.address),hold,bookings,expires,delivery:'Non préparée',stage:'Nouvelle',payments:[],paid:0,changed:stamp()})
}
export function projection(o,staff=false){
 const {batch,subtotal,shipping,discount,coupon,method,accounts,delivery,stage,paid,zone,address,expires,points,review,bookings,changed,reason}=o
 const payments=o.payments?.map(({id,mode,ref,amount,state,reason,date})=>({id,mode,ref,amount,state,reason,date}))
 const status=expired(o)?'Expirée':o.status
 const common={status,payment:paymentState(o)}
 if(staff)return {...o,...common}
 return {...common,pickupCode:pending(o)?o.pickupCode:undefined,batch,subtotal,shipping,discount,coupon,method,accounts,delivery,stage,paid,zone,address,expires,points,review,bookings,changed,reason,payments}
}
export function buyerOp(d,u,a){
 const s=pick(d.shops,a.sid),b=s.biz
 if(a.op==='message'){
 ok(open(s,today(d))&&s.products.some(p=>p.visible))
 if(a.attachment)ok(u.attachment&&a.attachment===u.attachment)
 const msg=must(a.message,450)
 b.inbox??=[]
 check(b.inbox.filter(x=>x.user===u.userId&&x.from==='Client').length<100,'Limite atteinte')
 b.inbox.push({id:uid(),user:u.userId,email:u.email,from:'Client',attachment:a.attachment||undefined,kind:a.quote?'Devis':'Message',msg,at:stamp()})
 return
 }
 const o=pick(s.orders,a.id)
 ok(o.user===u.userId)
 if(a.op==='review'){
 ok(o.status==='Livrée'&&!o.review&&!o.refunded)
 check(Number.isInteger(+a.stars)&&+a.stars>=1&&+a.stars<=5)
 o.review={stars:+a.stars,comment:text(a.comment,240)}
 }else if(a.op==='cancel'){
 check(pending(o)&&!o.sentFiles&&!o.paid&&!o.payments?.some(p=>p.state==='À vérifier')&&!['Expédiée','Prête'].includes(o.delivery),'Annulation indisponible')
 o.status='Annulée'
 }else{
 check(pending(o)&&o.total>o.paid&&open(s,today(d)),'Commande non payable')
 const m=pick(o.accounts,a.method)
 ok(electronic.includes(m.mode))
 const ref=must(a.ref,70).toUpperCase().replace(/[\s-]/g,'')
 check(/^[A-Z0-9._/]{4,70}$/.test(ref),'Référence de transaction invalide')
 const amount=money(a.amount,1)
 check(amount<=o.total-o.paid,'Trop-perçu. Contactez la boutique avant validation.')
 check(!o.payments.some(p=>p.state==='À vérifier'),'Un règlement est déjà en vérification')
 check(!s.orders.some(x=>x.payments?.some(p=>p.mode===m.mode&&p.ref===ref&&['À vérifier','Validé'].includes(p.state))),'Référence déjà utilisée dans cette boutique')
 if(a.proof)ok(a.proof===u.proof)
 const date=must(a.date,16)
 check(/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(date)&&Number.isFinite(Date.parse(date)),'Date incorrecte')
 o.payments.push({id:uid(),account:m.id,mode:m.mode,ref,date,amount,phone:text(a.phone,25),proof:a.proof||'',state:'À vérifier',sent:stamp()})
 }
 o.changed=stamp()
}
function record(o,x,who,move){
 check(x.amount<=o.total-o.paid,'Montant supérieur au solde')
 Object.assign(x,{state:'Validé',by:who,at:stamp()})
 o.paid+=x.amount
 move({type:'Encaissement web',person:o.email,order:o.id,reference:x.ref,total:x.amount,pay:x.mode,cashDelta:x.mode==='Espèces'?x.amount:0})
}
export function finish(o,a,cash,who,move){
 check(pending(o),'Commande expirée ou déjà traitée')
 if(!o.batch)return
 const due=o.total-o.paid
 if(due){
 check(!o.payments.some(x=>x.state==='À vérifier'),'Vérifiez le paiement avant la remise')
 if(o.method.id==='cash'&&a.pay==='Espèces'){
 check(cash,'Ouvrez la caisse')
 let x={id:uid(),mode:'Espèces',amount:due,date:stamp()}
 record(o,x,who,move);o.payments.push(x)
 }else check(o.method.id==='credit','Le paiement doit être confirmé avant livraison')
 }
 o.changed=stamp();o.stage='Terminée';o.delivery='Livrée';o.points=Math.floor(o.paid/10000)
 o.hold={}
}
export function receiptsByMode(s,day){
 const totals={}
 for(const x of s.log){
 if(day&&day!==x.date||x.void||!['Encaissement web','Vente','Recouvrement','Remboursement','Dépense','Abonnement'].includes(x.type))continue
 if(x.type==='Vente'&&x.order&&s.orders.some(o=>o.id===x.order&&o.batch))continue
 for(const p of x.parts||[{pay:x.pay,amount:x.total}])if(p.pay&&p.pay!=='Crédit'&&p.pay!=='Gratuit')totals[p.pay]=(totals[p.pay]||0)+(['Remboursement','Dépense'].includes(x.type)?-1:1)*p.amount
 }
 return totals
}
export const ops8=['reconcileMode','accountAdd','accountToggle','zoneAdd','zoneRemove','verifyPayment','cashWeb','progressWeb','replyShop','creditList','asset','depositWeb','refundWeb']
export function operate(s,u,a,role,extras,cash,move){
 const b=s.biz,admin=role==='Admin boutique',agent=u.email
 if(a.op==='reconcileMode'){
 ok(admin&&electronic.includes(a.mode))
 const day=text(a.day,10)
 check(/^20\d\d-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&plus(day,0)===day&&day<=new Date(Date.now()+10800000).toISOString().slice(0,10),'Date incorrecte')
 const expected=receiptsByMode(s,day)[a.mode]||0,actual=Number(a.amount)
 check(a.amount!==''&&Number.isSafeInteger(actual)&&Math.abs(actual)<=1e12,'Montant invalide')
 b.reconciliations??=[]
 b.reconciliations.unshift({id:uid(),by:agent,at:stamp(),day,mode:a.mode,expected,actual,diff:actual-expected,note:text(a.note)})
 return
 }
 if(a.op==='accountAdd'){
 ok(admin&&electronic.includes(a.mode))
 b.accounts??=[]
 check(b.accounts.length<20)
 b.accounts.push({id:uid(),mode:a.mode,label:must(a.label,55),holder:must(a.holder,80),number:must(a.number,90),active:true})
 if(!b.settings.payments.includes(a.mode))b.settings.payments.push(a.mode)
 return
 }
 if(a.op==='accountToggle'){ok(admin);const x=pick(b.accounts,a.id);x.active=!x.active;return}
 if(a.op==='zoneAdd'){ok(admin);b.zones??=[];b.zones.push({id:uid(),label:must(a.label,70),amount:money(a.amount)});return}
 if(a.op==='zoneRemove'){ok(admin);b.zones=b.zones.filter(x=>x.id!==a.id);return}
 if(a.op==='creditList'){ok(admin);b.creditList=text(a.emails,1800).toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);return}
 if(a.op==='asset'){
 ok(admin&&a.media&&u.upload===a.media)
 const p=pick(s.products,a.pid)
 if(a.photo==='yes'){
 check(/\.(png|webp|jpg)$/.test(a.media),'Image requise')
 p.photos??=[];check(p.photos.length<8);p.photos.push(a.media)
 }else{check(p.kind==='Numérique');b.files??={};b.files[p.id]=a.media}
 return
 }
 if(a.op==='replyShop'){
 ok(saleTeam.includes(role)||role==='Commercial');let original=pick(b.inbox,a.id)
 if(a.media)ok(u.upload&&a.media===u.upload)
 const p=a.pid&&pick(s.products,a.pid)
 if(p)check(p.visible&&Number.isSafeInteger(+a.qty)&&+a.qty>0&&+a.qty<=999,'Vérifiez le produit et la quantité')
 b.inbox.push({id:uid(),user:original.user,email:original.email,from:'Boutique',attachment:a.media||undefined,pid:p?.id,qty:p?+a.qty:undefined,kind:p?'Proposition':original.kind,msg:must(a.message,450),at:stamp()});return
 }
 const o=pick(s.orders,a.id)
 o.changed=stamp()
 if(a.op==='depositWeb'){
 ok(admin&&o.bookings?.length&&['En attente','Livrée'].includes(o.status))
 check(['Reçue','Restituée','Retenue'].includes(a.state))
 check(a.state==='Reçue'?!o.deposit:o.deposit?.state==='Reçue','État de caution incompatible')
 o.deposit={state:a.state,amount:money(a.amount),reason:must(a.reason),by:agent,at:stamp()}
 return
 }
 check(pending(o),'Commande expirée ou déjà traitée')
 if(a.op==='progressWeb'){
 ok([...saleTeam,'Stagiaire'].includes(role))
 check(['Acceptée','En préparation','Prête','Expédiée'].includes(a.stage))
 if(role==='Stagiaire')ok(['En préparation','Prête'].includes(a.stage))
 if(a.stage==='Expédiée')check(o.total===o.paid||['cash','credit'].includes(o.method?.id),'Vérifiez le paiement avant envoi')
 o.stage=a.stage==='Acceptée'?'Acceptée':'En traitement'
 o.delivery=a.stage==='Acceptée'?'Non préparée':a.stage
 return
 }
 ok(o.batch)
 if(a.op==='refundWeb'){
 ok(right(role,extras,'Rembourser'))
 check(o.paid&&!o.payments.some(x=>x.state==='À vérifier')&&!o.refunded,'Remboursement indisponible')
 check(o.payments.every(x=>x.state!=='Validé'||x.mode!=='Espèces'),'Traitez le remboursement en caisse')
 o.reason=must(a.reason);o.refunded=true;o.status='Annulée'
 const parts=o.payments.filter(x=>x.state==='Validé').map(x=>({amount:x.amount,pay:x.mode}))
 move({type:'Remboursement',total:o.paid,parts,person:o.email,order:o.id,pay:parts.length===1?parts[0].pay:'Mixte',reference:must(a.ref),cashDelta:0})
 return
 }
 if(a.op==='cashWeb'){
 ok(right(role,extras,'Espèces'))
 check(cash&&b.settings.payments.includes('Espèces'),'Caisse ouverte et espèces requises')
 check(!o.payments.some(x=>x.state==='À vérifier'),'Vérification en cours')
 const x={id:uid(),mode:'Espèces',amount:money(a.amount,1),date:stamp()}
 record(o,x,agent,move);o.payments.push(x);return
 }
 const x=pick(o.payments,a.entry)
 ok(right(role,extras,x.mode))
 check(x.state==='À vérifier','Paiement déjà traité')
 if(a.decision==='Confirmer'){
 check(money(a.amount,1)===x.amount&&a.checked==='on','Vérifiez le montant reçu dans le compte de la boutique')
 record(o,x,agent,move)
 }else{
 check(['Refusé','À compléter'].includes(a.decision))
 x.state=a.decision;x.reason=must(a.reason);x.by=agent;x.at=stamp()
 o.expires=new Date(Date.now()+86400000).toISOString()
 }
}

export function discount(d,sid,code){
 const s=d.shops.find(x=>x.id===sid),t=today(d)
 if(!s||!open(s,t))return 0
 return s.biz?.coupons.find(x=>x.active&&x.code===text(code).toUpperCase()&&x.start<=t&&x.end>=t)?.percent||0
}
