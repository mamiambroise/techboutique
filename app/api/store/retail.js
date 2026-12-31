import {released,power,right} from './commerce.js'
import {track} from './catalogue.js'
import {check,plus,log,renew} from './office.js'
const uid=()=>crypto.randomUUID(),txt=(x,n=220)=>String(x??'').trim().slice(0,n)
const req=x=>{let v=txt(x);check(v,'Champ obligatoire');return v}
const num=(v,zero=false,decimal=false)=>{check(v!=null&&v!==''&&Number.isFinite(+v)&&(zero?+v>=0:v>0)&&v<=1e11&&(decimal?Math.abs(v*1000-Math.round(v*1000))<1e-6:Number.isInteger(+v)),'Quantité ou montant incorrect');return +v}
const date=v=>{check(/^20\d\d-\d\d-\d\d$/.test(v)&&!isNaN(Date.parse(v))&&plus(v,0)===v,'Date invalide');return v}
const get=(arr,k)=>{let x=arr.find(y=>y.id===k);check(x,'Élément introuvable');return x}
const allow=x=>check(x,'Accès refusé pour cette fonction')
export const modes=['Espèces','MVola','Orange Money','Airtel Money','Virement','Crédit']
export const stockable=track
function remaining(s,c){const p=s.products.find(y=>y.id===c.pid);return !p||p.unknown?0:track(p)?Math.floor(released(s,p)/c.qty):1e7}
export const available=(s,p)=>p.location?Math.max(0,p.location.qty??p.qty??0):p.kind==='Pack'?Math.min(...(p.parts||[]).map(c=>remaining(s,c)),1e7):stockable(p)?released(s,p):1e7
export function ensure(s){return s.biz??={settings:{payments:modes,modules:['Internet','Importations','Revendeurs','Dépôts','SAV','Marketing'],discount:0,prefix:'FAC'},places:[],history:[],quotes:[],purchases:[],returns:[],cases:[],plans:[],subscriptions:[],installs:[],coupons:[],jobs:[],categories:[],invitations:[],copies:[]}}
export function designate(d,mail,ownerEmail){
 const first=d.shops[0],e=txt(mail,254).toLowerCase()
 if(!first||d.designated||!e||!ownerEmail||e===ownerEmail.toLowerCase()||first.name.toUpperCase()!=='TECHZONE'||first.adminEmail||first.owner&&first.owner!==d.owner||d.office?.team.some(x=>x.email===e))return
 first.owner=null;first.adminEmail=e;d.designated=true
 log(d,{email:ownerEmail},'assignAdmin',first.name,'Désignation initiale')
}
export function extras(s,u){return s.members.find(x=>x.email===u.email.toLowerCase())?.extras||[]}
export function visibleBiz(s,u,admin,lead){
 let b=ensure(s),rights=extras(s,u),mine=x=>x.agent===u.email.toLowerCase()
 if(admin)return b
 return {teamChat:b.teamChat?.filter(x=>x.mail===u.email.toLowerCase()),inbox:lead||s.members.some(m=>m.email===u.email.toLowerCase()&&['Vendeuse','Commercial','Caissier'].includes(m.role))?b.inbox:[],settings:{payments:b.settings.payments,prefix:b.settings.prefix,discount:b.settings.discount,modules:b.settings.modules},quotes:lead?b.quotes:b.quotes.filter(mine),returns:lead?b.returns:b.returns.filter(mine),cases:rights.includes('SAV')?b.cases.filter(mine):[],installs:b.installs.filter(mine),purchases:rights.includes('Réceptions')?b.purchases.map(({id,name,qty,received})=>({id,name,qty,received})):[]}
}
export function expected(s,c){return c.opening+s.log.filter(m=>m.session===c.id&&!m.void).reduce((n,m)=>n+(m.cashDelta??(m.pay!=='Espèces'?0:['Vente','Versement','Recouvrement','Abonnement'].includes(m.type)?m.total:-m.total)),0)}
export function extraProduct(x,s){
 const sku=txt(x.sku,50)
 check(!sku||!s.products.some(p=>p.id!==x.id&&p.sku?.toLowerCase()===sku.toLowerCase()),'Référence déjà attribuée')
 if(x.supplier)get(s.contacts,x.supplier)
 return {sku,series:txt(x.series),variant:txt(x.variant),serial:txt(x.serial),warranty:txt(x.warranty),supplier:txt(x.supplier),duration:x.duration?num(x.duration):null,spec:txt(x.spec),resellerOnly:!!x.resellerOnly,bulkQty:x.bulkQty?num(x.bulkQty):null,bulkPrice:x.bulkPrice?num(x.bulkPrice):null}
}
const subtotal=ls=>ls.reduce((n,l)=>n+Math.round(l.price*l.qty),0)
export function receipt(s,a,ls,t,who,move,take,order){
 const web=order?.batch, b=ensure(s),base=subtotal(ls)+(order?.shipping||0),coupon=!web&&a.coupon&&b.coupons.find(x=>x.code===txt(a.coupon).toUpperCase()&&x.start<=t&&t<=x.end&&x.active)
 check(!a.coupon||coupon,'Coupon inconnu ou expiré')
 const discount=web?order.discount:coupon?Math.round(base*coupon.percent/100):0,total=num(base-discount,true),pay=a.pay,part=a.pay2?num(a.part):total
 check(web||total===0||b.settings.payments.includes(pay)&&(!a.pay2||b.settings.payments.includes(a.pay2)&&a.pay2!==pay&&part<total),'Vérifiez la répartition du paiement')
 let parts=[{pay,amount:part},...(a.pay2?[{pay:a.pay2,amount:total-part}]:[])],person=order?.email||txt(a.name)
 if(web){
 parts=order.payments.filter(x=>x.state==='Validé').map(x=>({pay:x.mode,amount:x.amount}))
 if(order.paid<total)parts.push({pay:'Crédit',amount:total-order.paid})
 if(!total)parts=[{pay:'Gratuit',amount:0}]
 }
 let due=parts.find(x=>x.pay==='Crédit')?.amount||0
 if(due){req(person);check(date(a.due)>=t,'Échéance dépassée')}
 let before=b.history.length;take(ls)
 const used=b.history.slice(0,b.history.length-before).map(x=>({pid:x.pid,qty:-x.change}))
 let no=b.settings.prefix+'-'+String(1+s.log.filter(x=>x.type==='Vente').length).padStart(5,'0')
 let m=move({type:'Vente',no,person,order:order?.id,lines:ls,used,total,base,discount,coupon:order?.coupon||coupon?.code,pay:web?(parts.length>1?'Mixte':parts[0].pay):a.pay2?'Mixte':pay,parts,cashDelta:web?0:parts.find(x=>x.pay==='Espèces')?.amount||0,due,deadline:due?a.due:'',reference:txt(a.reference)})
 if(order)order.status='Livrée'
 for(let l of ls){
 let item=get(s.products,l.pid)
 const tasks=item.kind==='Pack'?item.parts.map(c=>({p:get(s.products,c.pid),units:c.qty*l.qty})):[{p:item,units:l.qty}]
 for(let {p,units} of tasks){
 if(['Physique','Variantes','Pack'].includes(p.kind))continue
 let count=p.kind==='Ticket'?num(units):1;check(count<=100)
 const period=p.options?.period
 let valid=p.duration?plus(t,p.duration-1):''
 if(period==='Fin du mois')valid=new Date(Date.UTC(+t.slice(0,4),+t.slice(5,7),0)).toISOString().slice(0,10)
 if(['Mensuelle','Annuelle'].includes(period))valid=plus(renew(t,period==='Annuelle'?'Annuel':'Mensuel'),-1)
 for(let k=0;k<count;k++)b.jobs.unshift({id:uid(),sale:m.id,kind:p.kind,pid:p.id,name:p.kind==='Location'?l.name:p.name,qty:count>1?1:units,deposit:(p.options?.deposit||0)*units,until:p.options?.slot?.slice(0,10)||'',person,status:'À traiter',date:t,code:p.kind==='Ticket'?uid().slice(0,12):'',valid,periods:l.periods||1})
 }
 }
}
export function retail(ctx){
 const {s,a,admin,u,when:t,stock,move,cash,lines,take,offer,lead}=ctx
 let b=ensure(s),op=a.op,id=a.id,who=u.email.toLowerCase(),can=x=>admin||extras(s,u).includes(x)
 const module=x=>allow(b.settings.modules.includes(x)&&(!['Internet','Revendeurs','Dépôts','Importations'].includes(x)||offer.features.includes(x)))
 const add=(arr,v)=>{let x={id:uid(),date:t,agent:who,...v};arr.unshift(x);return x}
 const put=(arr,v)=>id?Object.assign(get(arr,id),v):add(arr,v)
 const amt=()=>num(a.amount),p=()=>get(s.products,a.pid)
 const cashOpen=()=>check(cash,'Ouvrez votre caisse')
 const paid=()=>{check(b.settings.payments.includes(a.pay)&&a.pay!=='Crédit','Mode de paiement non autorisé');if(a.pay==='Espèces')cashOpen();return a.pay}
 if(!['quote','caseOpen','caseUpdate','returnAsk','returnReview','receive','stage'].includes(op))allow(admin)
 switch(op){
 case 'shopSettings':{
 let payments=modes.filter(x=>a.payments.includes(x));check(payments.length,'Sélectionnez un mode de paiement')
 const discount=num(a.discount,true);check(discount<=100)
 b.settings={payments,discount,modules:['Internet','Importations','Revendeurs','Dépôts','SAV','Marketing'].filter(x=>a.modules.includes(x)),prefix:req(a.prefix).slice(0,10),phone:txt(a.phone),address:txt(a.address),description:txt(a.description),delivery:txt(a.delivery),instructions:txt(a.instructions),legal:txt(a.legal),points:a.points?num(a.points):0}
 break}
 case 'inviteLocal':case 'editLocal':{
 let email=req(a.email).toLowerCase()
 check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&who!==email&&!ctx.platformEmails.includes(email),'Adresse indisponible')
 let rights=['Devis','SAV','Réceptions',...power].filter(x=>a.extras?.includes(x))
 check(ctx.roles.includes(a.role))
 let item={email,role:a.role,extras:rights}
 if(op==='editLocal'){let m=s.members.find(x=>x.email===email);check(m);Object.assign(m,item);break}
 check(!s.members.some(x=>x.email===email)&&!b.invitations.some(x=>x.email===email),'Compte déjà affecté ou invité')
 check(!offer.staff||s.members.length+b.invitations.length<offer.staff,'Limite du forfait atteinte')
 add(b.invitations,item);break}
 case 'withdrawLocal':b.invitations=b.invitations.filter(x=>x.id!==id);break
 case 'category':check(!b.categories.some(x=>x.name.toLowerCase()===txt(a.name).toLowerCase()&&x.id!==id),'Catégorie existante');put(b.categories,{name:req(a.name),parent:txt(a.parent),attributes:txt(a.attributes)});break
 case 'quote':{
 allow(can('Devis')||lead||['Commercial','Stagiaire'].includes(ctx.r));let ls=lines(a.lines)
 add(b.quotes,{name:req(a.name),end:date(a.end),lines:ls.map(({cost,...l})=>l),total:subtotal(ls),note:txt(a.note),status:'Proposé'});break}
 case 'quoteState':{let q=get(b.quotes,id);check(q.status==='Proposé'&&['Accepté','Refusé'].includes(a.status));q.status=a.status;break}
 case 'quoteSale':{cashOpen();let q=get(b.quotes,id);check(q.status==='Accepté'&&q.end>=t,'Devis expiré ou non accepté');receipt(s,{...a,name:q.name},lines(q.lines.map(l=>l.periods?{...l,price:l.price/l.periods}:l)),t,who,move,take);q.status='Facturé';break}
 case 'collect':{let m=get(s.log,id),v=amt();check(m.due>=v&&!m.refunded);let pay=paid();m.due-=v
 if(m.order){
 const order=get(s.orders,m.order)
 if(order.batch){
 order.paid=order.total-m.due;order.changed=new Date().toISOString();order.points=Math.floor(order.paid/10000)
 order.payments.push({id:uid(),mode:pay,ref:txt(a.reference),date:t,by:who,state:'Validé',amount:v,at:order.changed})
 }
 }
 move({type:'Recouvrement',person:m.person,source:id,total:v,pay,reference:txt(a.reference)});break}
 case 'cashMove':{
 cashOpen();check(['Versement','Retrait','Transfert'].includes(a.type));let v=amt()
 check(a.type==='Versement'||expected(s,cash)>=v,'Solde insuffisant')
 let to=a.type==='Transfert'&&s.sessions.find(x=>x.id===a.to&&!x.closed&&x!==cash);check(a.type!=='Transfert'||to)
 let original=move({type:a.type,total:v,pay:'Espèces',person:req(a.name)})
 if(to)move({type:'Versement',total:v,pay:'Espèces',source:original.id,session:to.id,person:'Transfert de '+who})
 break}
 case 'reconcile':{let c=get(s.sessions,id);check(!c.closed);let exp=expected(s,c),actual=num(a.amount,true);Object.assign(c,{expected:exp,actual,diff:actual-exp,closed:t,by:who,reason:req(a.reason)});break}
 case 'outlay':if(paid()==='Espèces')check(expected(s,cash)>=amt(),'Solde insuffisant');move({type:'Dépense',total:amt(),pay:paid(),person:req(a.name),category:req(a.category),reference:req(a.reference)});break
 case 'returnAsk':{
 allow(lead||['Vendeuse','Caissier'].includes(ctx.r));let m=get(s.log,id)
 check(m.type==='Vente'&&!m.refunded&&!m.flag&&m.used&&!b.returns.some(x=>x.sale===id&&x.status==='En attente'),'Retour non disponible')
 allow(lead||m.uid===u.userId);check(!b.jobs.some(j=>j.sale===id&&j.status!=='À traiter')&&!b.installs.some(j=>j.sale===id),'Prestation engagée. Traitez le dossier dans le SAV.')
 add(b.returns,{sale:id,reason:req(a.reason),status:'En attente',total:m.total,person:m.person});break}
 case 'returnReview':{
 allow(right(ctx.r,extras(s,u),'Rembourser'));let x=get(b.returns,id),m=get(s.log,x.sale);check(x.status==='En attente'&&!m.refunded);check(who!==x.agent,'Une autre personne doit valider')
 x.note=req(a.reason);x.by=who
 if(a.yes===true){
 check(!b.jobs.some(j=>j.sale===m.id&&j.status!=='À traiter')&&!b.installs.some(j=>j.sale===m.id))
 let total=m.total-m.due,pay=total?paid():'Sans règlement'
 if(pay==='Espèces')check(expected(s,cash)>=total,'Fonds insuffisants')
 if(m.order){const o=get(s.orders,m.order);o.status='Retournée';o.delivery='Retournée';o.refunded=true;o.changed=new Date().toISOString()}
 for(let c of m.used)stock(get(s.products,c.pid),c.qty)
 for(let j of b.jobs.filter(j=>j.sale===m.id))j.status='Annulé'
 move({type:'Remboursement',source:m.id,total,pay,person:m.person,reason:x.note})
 m.refunded=t;m.due=0;x.status='Remboursé'
 }else x.status='Refusé'
 break}
 case 'contactEdit':Object.assign(get(s.contacts,id),{name:req(a.name),phone:req(a.phone),email:txt(a.email),address:txt(a.address),note:txt(a.note),url:txt(a.url),minimum:txt(a.minimum),referral:txt(a.referral)});break
 case 'dealerTerms':{
 module('Revendeurs');let x=get(s.dealers,id);check(['Accepté','Refusé','Suspendu'].includes(a.status))
 Object.assign(x,{status:a.status,ceiling:num(a.ceiling,true),commission:num(a.commission,true),terms:txt(a.terms),discount:num(a.discount,true)})
 check(x.commission<=100&&x.discount<=100);break}
 case 'coupon':{
 module('Marketing');let code=req(a.code).toUpperCase(),percent=amt()
 check(percent<100&&date(a.end)>=date(a.start)&&!b.coupons.some(c=>c.code===code&&c.id!==id));put(b.coupons,{code,percent,start:a.start,end:a.end,active:a.active===true});break}
 case 'caseOpen':allow(can('SAV'));module('SAV');add(b.cases,{name:req(a.name),item:req(a.item),serial:txt(a.serial),note:req(a.note),status:'Ouvert'});break
 case 'caseUpdate':{allow(can('SAV'));module('SAV');let x=get(b.cases,id);allow(admin||x.agent===who);x.status=req(a.status);x.report=req(a.report);x.cost=num(a.amount,true);break}
 case 'place':module('Dépôts');add(b.places,{name:req(a.name),address:txt(a.address),stock:{}});break
 case 'transfer':{
 module('Dépôts');let product=p(),qty=num(a.qty,false,true);check(stockable(product)&&a.from!==a.to)
 if(!['m','kg'].includes(product.unit))check(Number.isInteger(qty))
 function change(site,v){if(site==='main')return stock(product,v)
 const place=get(b.places,site)
 let n=+(Number(place.stock[product.id]||0)+v).toFixed(3);check(n>=0,'Stock insuffisant dans le dépôt')
 place.stock[product.id]=n;add(b.history,{pid:product.id,site:place.name,change:v,balance:n,reason:'transfer'})}
 change(a.from,-qty);change(a.to,qty);break}
 case 'purchase':{
 let c=get(s.contacts,a.vendor);check(c.type.startsWith('Fournisseur'));if(c.type==='Fournisseur Chine')module('Importations')
 let product=p(),qty=num(a.qty,false,true),rate=num(a.rate,false,true),pu=num(a.price,true,true)
 check(stockable(product)&&(['m','kg'].includes(product.unit)||Number.isInteger(qty)))
 let goods=num(Math.round(pu*rate*qty),true),freight=Math.round(num(a.volume,true,true)*num(a.freight,true,true)),fees=num(a.fees,true)+num(a.duty,true)+num(a.commission,true)+freight
 let total=num(goods+fees,true),deposit=num(a.deposit,true);check(deposit<=goods,'Acompte supérieur à la valeur fournisseur')
 add(b.purchases,{vendor:c.name,pid:product.id,name:product.name,qty,rate,price:pu,currency:req(a.currency),basis:txt(a.basis),volume:a.volume,freight,fees,total,goods,received:0,paid:deposit,paidLog:deposit?[{date:t,amount:deposit}]:[],cost:Math.round(total/qty)})
 break}
 case 'receive':{
 allow(can('Réceptions'));let x=get(b.purchases,id),q=num(a.qty,false,true),product=get(s.products,x.pid)
 check(q<=x.qty-x.received+1e-8,'Quantité supérieure au reliquat');stock(product,q);product.cost=x.cost
 const total=Math.round(x.total*(x.received+q)/x.qty)-Math.round(x.total*x.received/x.qty)
 x.received=+(x.received+q).toFixed(3)
 move({type:'Achat',person:x.vendor,pay:'Hors caisse',source:id,total,lines:[{pid:x.pid,name:x.name,qty:q,price:x.cost}]});break}
 case 'payVendor':{
 let x=get(b.purchases,id),v=amt();check(x.goods-x.paid>=v,'Montant supérieur à la dette');let pay=paid()
 if(pay==='Espèces')check(expected(s,cash)>=v,'Solde insuffisant')
 x.paid+=v;x.paidLog.push({date:t,amount:v,pay});move({type:'Fournisseur',source:id,total:v,pay,person:x.vendor});break}
 case 'netPlan':module('Internet');put(b.plans,{name:req(a.name),amount:amt(),period:req(a.period),devices:num(a.devices),volume:req(a.volume)});break
 case 'subscribe':case 'renewNet':{
 module('Internet');let plan=get(b.plans,a.plan),x=id&&get(b.subscriptions,id),start=x&&x.end>=t?plus(x.end,1):t
 let end=plan.period==='Fin du mois'?new Date(Date.UTC(+start.slice(0,4),+start.slice(5,7),0)).toISOString().slice(0,10):plus(start,num(plan.period)-1)
 const z=put(b.subscriptions,{plan:plan.id,name:plan.name,person:x?.person||req(a.name),start,end,equipment:txt(a.equipment)||x?.equipment||'',status:'Actif'})
 move({type:'Abonnement',source:z.id,person:z.person,total:plan.amount,pay:paid(),plan:plan.name,until:z.end});break}
 case 'toggleNet':{module('Internet');let x=get(b.subscriptions,id);x.status=x.status==='Actif'?'Suspendu':'Actif';break}
 case 'install':{
 module('Internet');let sale=a.sale&&get(s.log,a.sale),cable=p()
 check(cable.unit==='m','Choisissez un câble en mètres')
 if(sale)check(sale.type==='Vente'&&sale.used&&!sale.refunded&&!b.installs.some(x=>x.sale===sale.id),'Vente déjà rattachée ou non admissible')
 let included=sale?sale.used.filter(x=>x.pid===cable.id).reduce((v,x)=>v+x.qty,0):0
 add(b.installs,{sale:sale?.id,name:req(a.name),pid:cable.id,included,agent:txt(a.agent).toLowerCase(),scheduled:date(a.scheduled),note:req(a.note),status:'Étude'});break}
 case 'stage':{
 module('Internet');let x=get(b.installs,id)
 allow(admin||ctx.r==='Technicien'&&x.agent===who);check(x.status!=='Réceptionnée')
 if(x.status==='Étude'){x.study=req(a.report);x.status='Devis'}
 else if(x.status==='Devis'){allow(admin);x.agreement=req(a.report);x.status='À installer'}
 else{let used=num(a.qty,true,true),delta=+(used-x.included).toFixed(3)
 if(delta)stock(get(s.products,x.pid),-delta)
 Object.assign(x,{used,extra:Math.max(0,delta),serial:req(a.serial),speed:req(a.speed),report:req(a.report),status:'Réceptionnée',done:t})}
 break}
 case 'extraCable':{
 let x=get(b.installs,id);check(x.extra&&!x.billed)
 let cable=get(s.products,x.pid),v=num(a.price,true)
 move({type:'Vente',person:x.name,source:id,lines:[{pid:x.pid,name:cable.name,price:v,qty:x.extra,cost:cable.cost}],total:Math.round(v*x.extra),pay:paid()})
 x.billed=true;break}
 case 'job':{
 let x=get(b.jobs,id);check(!['Terminé','Annulé'].includes(x.status))
 if(x.kind==='Ticket')check(req(a.code)===x.code&&(!x.valid||t<=x.valid),'Billet invalide ou expiré')
 if(x.kind==='Location'&&a.status==='Terminé')stock(get(s.products,x.pid),x.qty)
 x.status=x.kind==='Ticket'?'Terminé':req(a.status);x.note=req(a.note);x.updated=t;x.until=txt(a.until);x.deposit=num(a.deposit||0,true)
 break}
 default:throw Error('Action inconnue')
 }
}
