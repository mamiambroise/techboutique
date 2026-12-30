import {deliver,fileOp,staffAction,quota,used} from './library.js'
import {offerPrice,prepare,projection,ops8,operate,finish,right,released,pending} from './commerce.js'
import {units,kinds,expand,cleanProduct} from './catalogue.js'
import {retail,ensure,extras,visibleBiz,expected,stockable,available,extraProduct,receipt} from './retail.js'
import {setup,root as owner,isOffice,open as live,officeView,publicInfo,today,handled,manage,log as record} from './office.js'
export const types=Object.keys(kinds)
const fail=(msg)=>{throw Error(msg)},check=(v,msg='Vérifiez les champs')=>v||fail(msg),str=(v,max=120)=>String(v??'').trim().slice(0,max),price=x=>{check(x!==null&&x!==''&&Number.isSafeInteger(+x)&&+x>=0&&+x<=1e11,'Montant incorrect');return +x},nullable=x=>x==null||x===''?null:price(x),qty=x=>{check(+x>0&&+x<=1e7&&Math.abs(x*1000-Math.round(x*1000))<1e-6,'Quantité incorrecte');return +x},id=()=>crypto.randomUUID(),day=()=>new Date(Date.now()+10800000).toISOString().slice(0,10),round=x=>Math.round(x*1000)/1000
const plans=['Starter','Business','Premium'],roles=['Vendeuse','Responsable de vente','Stagiaire','Technicien','Magasinier','Comptable','Responsable boutique','Caissier','Commercial','Livreur','Personnalisé']
export function shop(owner,name,plan='Premium',period='Annuel'){return {id:id(),owner,name,plan,period,active:true,members:[],products:[],log:[],contacts:[],tasks:[],sessions:[],counts:[],batches:[],orders:[],dealers:[],audit:[],expiry:'',town:''}}
export function initial(u,seed){let s=shop(null,'TECHZONE');Object.assign(s,structuredClone(seed),{town:'Fianarantsoa'});return {owner:u.userId,shops:[s],requests:[],ads:[],seen:[]}}
const role=(s,u)=>u.native?(u.nativeSuperadmin?undefined:(u.memberships||[]).find(m=>m.shopId===s.id&&m.status==='actif')?.role):s.owner===u.userId?'Admin boutique':s.members.find(m=>!m.suspended&&m.email===u.email.toLowerCase())?.role
const elevated=r=>['Admin boutique','Responsable boutique','Responsable de vente'].includes(r),finance=r=>['Admin boutique','Comptable'].includes(r),sales=r=>elevated(r)||['Vendeuse','Caissier'].includes(r)

const dealer=(s,u)=>s.dealers.find(d=>d.user===u.userId)
function publicProduct(p,s,u,t){
 const client=dealer(s,u),wholesale=client?.status==='Accepté'&&ensure(s).settings.modules.includes('Revendeurs')
 return {id:p.id,cat:p.cat,shop:s.name,sid:s.id,name:p.name,unit:p.unit,kind:p.kind,available:p.unknown?0:available(s,p),price:offerPrice(p,wholesale?client:null,t),warranty:p.warranty,variant:p.variant}
}
export function view(d,u){
 if(isOffice(d,u))return officeView(d,u)
 const o=setup(d),info=publicInfo(d,u),open=s=>live(s,info.today),unassigned=(d,s)=>!s.owner||s.owner===d.owner
 if(o.config.maintenance)return {user:u.email,shops:[],root:false,...info,orders:[],directory:[],catalog:[],requests:[],ads:[],invitations:[],types,roles}
 let root=false,shops=[]
 const invitations=u.native?[]:d.shops.filter(s=>unassigned(d,s)&&s.adminEmail===u.email.trim().toLowerCase()).map(s=>({id:s.id,name:s.name,town:s.town}))
 let staffInvites=[]
 for(let s of d.shops){
 let invitation=u.native?null:ensure(s).invitations.find(i=>i.email===u.email.toLowerCase())
 if(invitation&&open(s))staffInvites.push({id:s.id,name:s.name,role:invitation.role})
 let r=role(s,u);if(!r||!open(s)&&r!=='Admin boutique')continue
 let admin=r==='Admin boutique',lead=elevated(r),f=finance(r)
 let log=s.log.filter(m=>lead||f||m.uid===u.userId).filter(m=>f||m.type!=='Achat').map(m=>f?m:{...m,original:undefined,lines:m.lines?.map(({cost,...line})=>line)})
 shops.push({...s,storageMB:admin?quota(s.plan,o.offers.find(p=>p.name===s.plan)):undefined,storageUsed:admin?used(s):undefined,biz:visibleBiz(s,u,admin,lead),extras:extras(s,u),features:o.offers.find(p=>p.name===s.plan)?.features,role:r,active:open(s),owner:undefined,adminEmail:undefined,products:s.products.map(p=>f?p:{...p,cost:undefined,wholesale:undefined}),members:admin?s.members:[],log,contacts:s.contacts.filter(c=>admin||f||sales(r)&&c.type==='Client'),audit:admin?s.audit:[],batches:s.batches.filter(x=>lead||x.uid===u.userId).map(({cost,...x})=>x),counts:lead?s.counts:s.counts.filter(x=>x.uid===u.userId),tasks:s.tasks.filter(x=>lead||r==='Technicien'&&x.agent===u.email.toLowerCase()),orders:sales(r)||['Stagiaire','Livreur'].includes(r)?s.orders.filter(o=>r!=='Livreur'||o.courier===u.email.toLowerCase()).map(o=>{
 let v=projection(o,true)
 if(!admin){delete v.fileKeys;delete v.pickupCode;delete v.accounts;v.method=o.method?{id:o.method.id,mode:o.method.mode}:undefined;v.payments=o.payments?.map(x=>right(r,extras(s,u),x.mode)?{...x,destination:o.accounts?.find(y=>y.id===x.account)?.number}:{amount:x.amount,mode:x.mode,state:x.state})}
 return v
 }):[],sessions:s.sessions.filter(x=>lead||f||x.uid===u.userId).map(x=>({...x,mine:x.uid===u.userId})),dealers:admin?s.dealers:[]})
 }
 return {user:u.email,root,shops,staffInvites,invitations,types,roles,...info,requests:d.requests.filter(r=>root||r.user===u.userId),directory:d.shops.filter(s=>root||open(s)).map(s=>({name:s.name,id:s.id,town:s.town,publicProfile:(({phone,address,description,delivery,instructions})=>({phone,address,description,delivery,instructions}))(ensure(s).settings),active:s.active,plan:s.plan,period:s.period,expiry:s.expiry,dealer:dealer(s,u)?.status})),catalog:d.shops.filter(open).flatMap(s=>s.products.filter(p=>p.visible&&p.price!=null&&(!p.resellerOnly||dealer(s,u)?.status==='Accepté'&&s.biz.settings.modules.includes('Revendeurs'))).map(p=>publicProduct(p,s,u,info.today))),orders:d.shops.flatMap(s=>s.orders.filter(x=>x.user===u.userId).map(x=>({...x,shop:s.name})))}
}
export function apply(d,u,a){
 let {op}=a,s=d.shops.find(x=>x.id===a.sid),root=isOffice(d,u),r=!root&&s&&role(s,u),uid=u.userId,email=u.email.toLowerCase(),admin=r==='Admin boutique',lead=elevated(r),when=today(d),open=s=>live(s,when),o=setup(d),unassigned=(d,s)=>!s.owner||s.owner===d.owner
 if(owner(d,u))d.platformEmail=email
 if(!root)check(!o.config.maintenance,'Maintenance en cours')
 check(!root||handled(op),'Accès refusé pour ce rôle ou cette boutique')
 if(!root&&u.storeScope&&a.sid)check(a.sid===u.storeScope,'Accès refusé pour cette boutique')
 let token=uid+':'+str(a.token,64);check(a.token);if(d.seen.includes(token))return
 if(handled(op)){
 manage(d,u,a,shop)
 d.seen.push(token);return
 }
 const need=(v)=>check(v,'Accès refusé pour ce rôle ou cette boutique'),get=(arr,k)=>arr.find(i=>i.id===k)||fail('Élément introuvable')
 const move=(x)=>{let session=s.sessions.find(y=>y.uid===uid&&!y.closed);let m={id:id(),date:when,uid,agent:email,session:session?.id,...x};s.log.unshift(m);return m}
 function stock(p,q){if(p.unit!=='m'&&p.unit!=='kg')check(Number.isInteger(q),'Quantité entière requise');check(!p.unknown,'Confirmez le stock initial');check(q>=0||released(s,p)+q>=-0.00001,'Stock insuffisant pour '+p.name);p.qty=round(p.qty+q);ensure(s).history.unshift({id:id(),date:when,pid:p.id,change:q,balance:p.qty,reason:op,site:'Principal',agent:email})}
 function lines(arr,web=false){check(Array.isArray(arr)&&arr.length&&arr.length<=80,'Panier vide ou trop long');return arr.map(l=>{let p=get(s.products,l.pid),q=qty(l.qty);if(web)check(p.visible&&p.price!=null&&(!p.resellerOnly||dealer(s,u)?.status==='Accepté'&&ensure(s).settings.modules.includes('Revendeurs')),'Produit indisponible');let pu=price(web?publicProduct(p,s,u,when).price:l.price);if(!web&&!lead)check(pu>=Math.ceil(p.price*(100-ensure(s).settings.discount)/100)&&pu<=p.price,'Prix modifié sans autorisation');if(p.bulkQty&&p.bulkPrice!=null&&q>=p.bulkQty)pu=Math.min(pu,p.bulkPrice);check(!p.unknown&&available(s,p)>=q,'Stock indisponible pour '+p.name);if(!['m','kg'].includes(p.unit))check(Number.isInteger(q));let periods=p.kind==='Location'?Number(l.periods??1):1
 check(Number.isInteger(periods)&&periods>=1&&periods<=365,'Durée de location invalide')
 if(p.kind==='Location')return {pid:p.id,name:p.name+' · '+periods+' × 1 '+p.unit,price:price(pu*periods),qty:q,periods,cost:p.cost==null?null:p.cost*periods}
 return {pid:p.id,name:p.name,price:pu,qty:q,cost:p.cost}})}
 const total=ls=>ls.reduce((v,l)=>v+Math.round(l.qty*l.price),0)
 const take=ls=>{for(let l of ls){let p=get(s.products,l.pid);if(stockable(p))stock(p,-l.qty);for(let c of p.parts||[]){let part=get(s.products,c.pid);if(stockable(part))stock(part,-c.qty*l.qty)}}}
 function deliverOrder(o){
 if(!o)return
 deliver(s,o)
 if(o.status!=='En attente'||!o.sentFiles||o.delivery!=='Fichiers disponibles')return
 finish(o,{},null,'Automatique',move)
 const lines=o.lines.map(l=>({...l,cost:get(s.products,l.pid).cost??null}))
 const autoMove=x=>move({...x,uid:'auto',session:null,agent:'Livraison numérique'})
 receipt(s,{},lines,when,'Automatique',autoMove,take,o)
 }
 if(op==='acceptLocal'){
 need(s&&open(s)&&!r)
 let b=ensure(s),invite=b.invitations.find(x=>x.email===email);need(invite)
 let offer=o.offers.find(x=>x.name===s.plan)
 check(!offer.staff||s.members.length<offer.staff,'Limite du forfait atteinte')
 s.members.push({email,role:invite.role,extras:invite.extras,uid,joined:when})
 b.invitations=b.invitations.filter(x=>x.email!==email)
 s.audit.unshift({op,email,at:new Date().toISOString()})
 }else if(op==='acceptAdmin'){
  need(!root&&s&&!s.archived&&unassigned(d,s)&&s.adminEmail&&s.adminEmail===email)
  s.owner=uid
  s.members=s.members.filter(m=>m.email!==email)
  record(d,u,op,s.name)
 }else if(op==='request'){
 check(str(a.name)&&o.offers.some(p=>p.active&&p.name===a.plan)&&['Mensuel','Annuel'].includes(a.period))
 if(a.media)need(a.media===u.upload)
 let request={id:id(),user:uid,email,name:str(a.name),town:str(a.town),plan:a.plan,period:a.period,status:'En attente',date:when,proof:a.media,detail:str(a.detail,700)}
 check(!d.shops.some(x=>x.name.toLowerCase()===request.name.toLowerCase())&&!d.requests.some(x=>['En attente','À compléter'].includes(x.status)&&x.name.toLowerCase()===request.name.toLowerCase()),'Nom déjà utilisé')
 d.requests.push(request)
 }
 else{
 need(s&&open(s));ensure(s);let offer=o.offers.find(x=>x.name===s.plan)
 if(['dealer','approve'].includes(op))check(offer.features.includes('Revendeurs')&&s.biz.settings.modules.includes('Revendeurs'),'Option revendeurs indisponible')
 if(op==='task')check(offer.features.includes('Internet'),'Option Internet indisponible')
 if(op==='dealer'){check(!dealer(s,u),'Demande déjà déposée');s.dealers.push({id:id(),user:uid,email,status:'En attente'})}
 else if(op==='order'){check(a.lines?.length);const batch=id();for(let sid of new Set(a.lines.map(x=>x.sid))){s=get(d.shops,sid);need(open(s));let ls=lines(a.lines.filter(x=>x.sid===sid),true).map(({cost,...x})=>x);let order={id:id(),date:when,user:uid,email,lines:ls,total:total(ls),status:'En attente',note:str(a.note)};prepare(s,order,a,when,batch);s.orders.unshift(order);deliverOrder(order)}}
 else{
 need(r);let cash=s.sessions.find(x=>x.uid===uid&&!x.closed)
 if(op==='assignCourier'){
 need(lead)
 const order=get(s.orders,a.id)
 check(pending(order)&&s.members.some(x=>x.role==='Livreur'&&!x.suspended&&x.email===a.email),'Livreur indisponible')
 order.courier=a.email;order.pickupCode=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);order.changed=new Date().toISOString()
 }
 else if(op==='confirmDrop'){
 const order=get(s.orders,a.id)
 need(r==='Livreur'&&order.courier===email)
 check(order.pickupCode&&order.pickupCode===String(a.code)&&order.total===order.paid&&pending(order),'Code incorrect ou paiement en attente')
 finish(order,{},null,email,move)
 receipt(s,{},order.lines.map(l=>({...l,cost:get(s.products,l.pid).cost??null})),when,email,move,take,order)
 }
 else if(['attachFile','archiveFile'].includes(op)){need(admin);fileOp(s,a,u,offer)}
 else if(['staffProfile','suspend','teamChat'].includes(op))staffAction(s,u,a,admin)
 else if(ops8.includes(op))operate(s,u,a,r,extras(s,u),cash,move)
 else if(op==='shopCopy'||op==='shopRestore'){
 need(admin&&u.copyShop)
 s.biz.copies.unshift(u.copyShop)
 if(op==='shopRestore'){
 need(u.restoreShop?.id===s.id)
 const old=u.restoreShop
 check(!s.sessions.some(x=>!x.closed)&&!s.batches.some(x=>!x.closed)&&!old.sessions.some(x=>!x.closed)&&!old.batches.some(x=>!x.closed),'Fermez les sessions et les lots avant de restaurer.')
 const {invitations,copies}=s.biz
 for(let k of ['biz','products','contacts','counts','log','tasks','sessions','batches','orders','dealers'])s[k]=old[k]
 Object.assign(s.biz,{copies,invitations})
 }
 }
 else if(op==='cost'){need(admin);let m=get(s.log,a.id);check(m.type==='Vente'&&m.lines.length===1&&m.lines[0].cost==null);m.lines[0].cost=price(a.cost)}
 else if(op==='member'){need(admin);let e=str(a.email).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)&&e!==email,'Adresse incorrecte');check(!a.role||e!==d.platformEmail&&!o.team.some(x=>x.email===e),'Compte réservé à la plateforme');s.members=s.members.filter(x=>x.email!==e);if(a.role){check(roles.includes(a.role));check(!offer.staff||s.members.length<offer.staff,'Limite du forfait atteinte');s.members.push({email:e,role:a.role})}}
 else if(op==='approve'){need(admin);get(s.dealers,a.id).status=a.yes?'Accepté':'Refusé'}
 else if(op==='product'||op==='import'){
 need(admin);if(op==='import'&&u.copyShop)s.biz.copies.unshift(u.copyShop);let batch=op==='product'?expand(a):a.products;check(Array.isArray(batch)&&batch.length>0&&batch.length<=200)
 for(let b of batch){
 let old=op==='product'&&b.id?get(s.products,b.id):null
 check(types.includes(b.kind)&&str(b.name)&&str(b.cat)&&units.includes(b.unit))
 let options=cleanProduct(b,old)
 if(!old&&!stockable({...b,options}))b.qty=0
 if(options&&b.kind==='Location')check(b.unit===options.rate.toLowerCase(),'Unité et période de location incompatibles')
 check(b.qty!==''&&+b.qty<=1e7||old&&!old.unknown,'Stock initial incorrect')
 check(!s.products.some(y=>y!==old&&y.name.toLowerCase()===str(b.name).toLowerCase()),'Désignation déjà utilisée')
 let q=old&&!old.unknown?old.qty:Number(b.qty);check(Number.isFinite(q)&&q>=0&&(['m','kg'].includes(b.unit)||Number.isInteger(q)),'Quantité de départ incorrecte')
 if(old?.unknown){let delta=old.qty;q+=delta;check(q>=0,'Départ inférieur aux sorties déjà enregistrées')}
 let pid=old?.id||'P'+String(s.products.length+1).padStart(3,'0')
 let p={freeLimit:b.freeLimit?qty(b.freeLimit):null,...extraProduct({...b,id:old?.id},s),options,id:pid,name:str(b.name),kind:b.kind,cat:str(b.cat),qty:q,base:old&&!old.unknown?old.base:+b.qty,unit:b.unit,price:price(b.price),cost:nullable(b.cost),limit:nullable(b.limit),wholesale:nullable(b.wholesale),visible:!!b.visible,unknown:false,detail:str(b.detail,400)}
 p.giftMinimum=nullable(b.giftMinimum)
 p.promoPrice=nullable(b.promoPrice)
 p.promoFrom=str(b.promoFrom,10);p.promoUntil=str(b.promoUntil,10)
 if(p.promoPrice!=null){
 const valid=v=>/^20\d\d-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
 check(valid(p.promoFrom)&&valid(p.promoUntil)&&p.promoFrom<=p.promoUntil&&p.promoPrice<p.price,'Vérifiez les dates et le tarif réduit de votre promotion.')
 }
 if(p.kind==='Pack'){check(Array.isArray(b.parts)&&b.parts.length&&b.parts.length<=40,'Indiquez les composants');check(new Set(b.parts.map(x=>x.pid)).size===b.parts.length,'Composant en double');p.parts=b.parts.map(c=>{let child=get(s.products,c.pid);check(!['Pack','Location','Réservation','Ticket'].includes(child.kind)&&child.id!==pid&&!child.unknown,'Composant indisponible');check(['m','kg'].includes(child.unit)||Number.isInteger(+c.qty),'Quantité entière requise');return {pid:child.id,qty:qty(c.qty)}})}
 if(old)Object.assign(old,p,{parts:p.parts||[]});else{check(!offer.products||s.products.length<offer.products,'Plafond de produits atteint');check(!s.products.some(y=>y.name.toLowerCase()===p.name.toLowerCase()),'Produit déjà présent • '+p.name);s.products.push(p)}
 }}
 else if(op==='open'){need(sales(r));check(!cash,'Caisse déjà ouverte');s.sessions.unshift({id:id(),uid,email,opening:price(a.amount),date:when})}
 else if(op==='close'){need(cash);let exp=expected(s,cash);Object.assign(cash,{expected:exp,actual:price(a.amount),closed:when,diff:+a.amount-exp})}
 else if(op==='expense'){need(sales(r)&&cash);check(str(a.name)&&expected(s,cash)>=price(a.amount),'Motif requis ou solde insuffisant');move({type:'Dépense',person:str(a.name),pay:'Espèces',total:price(a.amount)})}
 else if(op==='buy'){need(admin);let p=get(s.products,a.pid),q=qty(a.qty),pu=price(a.price);check(stockable(p),'Cette offre est sans stock');stock(p,q);p.cost=pu;move({type:'Achat',person:str(a.name),pay:'Hors caisse',lines:[{pid:p.id,name:p.name,qty:q,price:pu}],total:Math.round(q*pu)})}
 else if(op==='sale'||op==='fulfill'){
 need(sales(r));check(cash,'Ouvrez votre caisse avant de vendre');let o=op==='fulfill'?get(s.orders,a.id):null
 if(o)finish(o,a,cash,email,move);let ls=o?o.lines.map(l=>({...l,cost:get(s.products,l.pid).cost==null?null:get(s.products,l.pid).cost*(l.periods||1)})):lines(a.lines)
 receipt(s,a,ls,when,email,move,take,o)

 }
 else if(op==='decline'){need(lead);let o=get(s.orders,a.id);check(pending(o)&&!o.paid&&!o.payments?.some(x=>x.state==='À vérifier'),'Traitez le paiement avant le refus');o.status='Refusée';o.changed=new Date().toISOString();o.reason=str(a.reason)}
 else if(op==='count'){need(lead||['Magasinier','Stagiaire'].includes(r));let p=get(s.products,a.pid);check(stockable(p)&&!p.unknown&&a.qty!==''&&Number.isFinite(+a.qty)&&+a.qty>=0);s.counts.unshift({id:id(),date:when,uid,email,pid:p.id,name:p.name,actual:+a.qty,expected:p.qty,state:+a.qty===p.qty?'Conforme':'À vérifier'})}
 else if(op==='adjust'){need(lead);let c=get(s.counts,a.id),p=get(s.products,c.pid);check(c.state==='À vérifier'&&str(a.reason),'Motif requis');if(a.yes){check(c.uid!==uid,'Un autre responsable doit valider');check(p.qty===c.expected,'Stock modifié, recomptez');stock(p,c.actual-c.expected)}c.state=a.yes?'Ajusté':'Classé';c.reason=str(a.reason);c.validator=email}
 else if(op==='contact'){need(admin||sales(r)&&a.type==='Client');check(str(a.name)&&['Client','Fournisseur local','Fournisseur Chine','Revendeur'].includes(a.type));s.contacts.unshift({id:id(),name:str(a.name),type:a.type,phone:str(a.phone),note:str(a.note)})}
 else if(op==='task'){need(lead);check(str(a.name)&&str(a.date)&&['Installation','Abonnement Internet'].includes(a.type));s.tasks.unshift({id:id(),name:str(a.name),type:a.type,date:str(a.date),note:str(a.note),agent:str(a.agent).toLowerCase(),amount:price(a.amount),state:'Planifié'})}
 else if(op==='progress'){let t=get(s.tasks,a.id);need(lead||r==='Technicien'&&t.agent===email);t.state=t.state==='Planifié'?'En cours':'Terminé'}
 else if(op==='reserve'){
 need(sales(r));let p=get(s.products,a.pid),q=qty(a.qty);check(p.kind==='Physique'&&p.price>0&&p.unit==='pièce','Utilisez un article physique à la pièce avec prix renseigné');stock(p,-q)
 s.batches.unshift({id:id(),uid,email,date:when,pid:p.id,name:p.name,qty:q,price:p.price,cost:p.cost,closed:false})
 }
 else if(op==='sync'){let b=get(s.batches,a.id);need(sales(r)&&b.uid===uid);check(!b.closed,'Lot déjà clôturé');let q=price(a.sold);check(q<=b.qty);let p=get(s.products,b.pid);stock(p,b.qty-q);b.closed=true;b.sold=q;if(q)move({type:'Vente',person:'Lot Android '+b.id.slice(0,6),lines:[{pid:b.pid,name:b.name,price:b.price,qty:q,cost:b.cost}],total:b.price*q,pay:'Espèces',session:null,offline:true})}
 else if(op==='resolve'){need(admin);let m=get(s.log,a.id);check(m.flag&&str(a.reason));m.original=JSON.stringify(m);if(m.type==='Incomplet'&&a.yes){let p=get(s.products,'P051'),q=qty(a.qty);stock(p,-q);m.lines=[{name:p.name,pid:p.id,qty:q,price:price(a.price),cost:p.cost}];m.type='Vente';m.total=total(m.lines)}else if(m.type==='Incomplet')m.type='Classé';else if(a.yes)m.total=total(m.lines);m.reason=str(a.reason);m.flag=''}
 else retail({s,u,a,admin,when,stock,move,cash,lines,take,offer,roles,lead,r,platformEmails:[d.platformEmail,...o.team.map(x=>x.email)]})
 }}
 if(s&&r&&['verifyPayment','cashWeb','fulfill','collect'].includes(op)){const oid=op==='collect'?s.log.find(x=>x.id===a.id)?.order:a.id;deliverOrder(s.orders.find(x=>x.id===oid))}
 if(root)for(const legacy of d.shops){if(legacy.owner===d.owner)legacy.owner=null}
 if(s&&r&&op!=='order'&&op!=='dealer')s.audit.unshift({op,email,at:new Date().toISOString(),target:str(a.id||a.pid||a.name||a.email),reason:str(a.reason)})
 d.seen.push(token)
}
export function scope(d,u){
 if(isOffice(d,u))return
 if(u.native){
 // Boutique active déjà vérifiée contre shop_memberships (native-access) ;
 // ne jamais élargir le périmètre depuis les données pilot.
 if(!u.storeScope||!(u.memberships||[]).some(m=>m.shopId===u.storeScope&&m.status==='actif'))u.storeScope=undefined
 return
 }
 const mail=u.email.toLowerCase()
 u.storeScope=(d.shops.find(s=>s.owner===u.userId&&!s.archived)||d.shops.find(s=>!s.owner&&s.adminEmail===mail&&!s.archived)||d.shops.find(s=>role(s,u)&&!s.archived)||d.shops.find(s=>s.biz?.invitations?.some(x=>x.email===mail)))?.id
}
export function isolated(d,u){
 scope(d,u)
 if(isOffice(d,u))return view(d,u)
 const copy={...d,shops:d.shops.filter(s=>s.id===u.storeScope)}
 return view(copy,u)
}
