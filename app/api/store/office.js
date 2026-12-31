const id=()=>crypto.randomUUID(), now=()=>new Date().toISOString(), txt=(v,n=180)=>String(v??'').trim().slice(0,n)
export function check(v,msg='Vérifiez les champs'){if(!v)throw Error(msg)}
const need=v=>check(v,'Accès refusé pour ce rôle ou cette boutique')
function amount(v,max=1e11){check(v!==''&&v!=null&&Number.isSafeInteger(+v)&&+v>=0&&+v<=max,'Valeur numérique incorrecte');return +v}
function required(v,n){let t=txt(v,n);check(t,'Champ obligatoire');return t}
function date(v){check(/^20\d\d-\d\d-\d\d$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'Date incorrecte');return v}
export function plus(v,n){return new Date(Date.parse(v)+n*86400000).toISOString().slice(0,10)}
export function renew(v,period){
 const dt=new Date(v),day=dt.getUTCDate()
 dt.setUTCDate(1);dt.setUTCMonth(dt.getUTCMonth()+(period==='Annuel'?12:1))
 const last=new Date(dt);last.setUTCMonth(dt.getUTCMonth()+1,0)
 dt.setUTCDate(Math.min(day,last.getUTCDate()));return dt.toISOString().slice(0,10)
}
const email=u=>u.email.toLowerCase().trim()
const find=(a,i)=>{let v=a.find(x=>x.id===i);check(v,'Élément introuvable');return v}
export const root=(d,u)=>u.nativeSuperadmin===true||u.verifiedOwner===true||u.userId===d.owner
// Plateforme éventuellement partielle (anciennes données locales,
// écriture interrompue, migration incomplète) : chaque champ absent
// ou de mauvaise forme est réparé avec sa valeur par défaut, jamais
// d'exception à l'ouverture de l'espace Superadmin. Les données
// présentes et valides sont conservées telles quelles.
export function setup(d){
 const defaults={config:{name:'TECHBOUTIQUE',currency:'Ar',lang:'Français',zone:'Indian/Antananarivo',remind:7,version:'5.0',channels:['MVola','Orange Money','Airtel Money','Virement','Espèces']},offers:['Starter','Business','Premium'].map((name,i)=>({id:name,name,active:true,staff:[2,10,0][i],products:0,trial:0,monthly:null,yearly:null,features:['Revendeurs','Internet','Rapports']})),team:[],profiles:[],bills:[],payments:[],tickets:[],ads:[],promos:[],notes:[],history:[],audit:[],copies:[],releases:[]}
 if(!d.office||typeof d.office!=='object'||Array.isArray(d.office))d.office=defaults
 const o=d.office
 o.config={...defaults.config,...(o.config&&typeof o.config==='object'&&!Array.isArray(o.config)?o.config:{})}
 if(!['Indian/Antananarivo','UTC','Europe/Paris','Indian/Reunion','Asia/Shanghai'].includes(o.config.zone))o.config.zone='Indian/Antananarivo'
 if(!Array.isArray(o.config.channels)||!o.config.channels.length)o.config.channels=[...defaults.config.channels]
 if(typeof o.config.version!=='string'||!o.config.version||o.config.version==='4.0')o.config.version='5.0'
 if(!Array.isArray(o.offers)||!o.offers.length)o.offers=defaults.offers
 o.offers=o.offers.filter(x=>x&&typeof x==='object'&&typeof x.name==='string'&&x.name)
 if(!o.offers.length)o.offers=defaults.offers
 for(const key of ['team','profiles','bills','payments','tickets','ads','promos','notes','history','audit','copies','releases']){
  if(!Array.isArray(o[key]))o[key]=[]
  o[key]=o[key].filter(x=>x&&typeof x==='object')
 }
 for(let p of o.offers){
  if(!Array.isArray(p.features))p.features=['Revendeurs','Internet','Rapports']
  if(!p.v5){
   p.features=[...new Set([...p.features,...(p.name==='Premium'?['Dépôts','Importations']:p.name==='Business'?['Importations']:[])])];p.v5=true
  }
 }
 return o
}
export const staff=(d,u)=>setup(d).team.find(x=>x.email===email(u))
// Identité native : seule la plateforme Superadmin ouvre le bureau ; un
// e-mail présent dans l'équipe historique ne promeut jamais un compte natif.
export const isOffice=(d,u)=>u.native?root(d,u):root(d,u)||!!staff(d,u)
function rights(d,u){
 if(root(d,u))return Array.from({length:19},(_,i)=>i)
 let m=staff(d,u);need(m?.active&&!(m.until>now()))
 return [0,14,18,...(Array.isArray(m.rights)?m.rights:[])]
}
export const today=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:setup(d).config.zone}).format(new Date())
export const open=(s,t)=>!s.archived&&s.active&&(!s.expiry||plus(s.expiry,s.grace||0)>=t)
function entry(d,s,t){return {storageUsed:Object.values(s.biz?.documents||{}).flat().reduce((n,f)=>n+(Number(f?.size)||0),0),id:s.id,name:s.name,town:s.town,plan:s.plan,period:s.period,expiry:s.expiry,active:s.active,expired:!!s.expiry&&s.expiry<t,adminEmail:s.adminEmail||'',assigned:!!s.owner&&s.owner!==d.owner,joined:s.joined,archived:!!s.archived,grace:s.grace||0,trial:s.trial,phone:s.phone,address:s.address,available:open(s,t),shopType:s.shopType||'autre',lastActivity:s.lastActivity||'',demoInvite:s.demoInvite||null}}
const projectRequest=({id,name,town,plan,period,email,status,date,reason,proof,detail})=>({id,name,town,plan,period,email,status,date,reason,proof,detail})
export function officeView(d,u){
 const o=setup(d),t=today(d),perms=rights(d,u),can=i=>perms.includes(i),boss=root(d,u)
 const directory=d.shops.map(s=>entry(d,s,t)),fin=can(6)||can(7)
 let r={user:email(u),root:true,principal:boss,job:boss?'Superadmin':staff(d,u).job,shops:[],perms,today:t,profile:o.profiles.find(p=>p.email===email(u)),plans:o.offers.filter(x=>x.active).map(x=>x.name),
 directory:directory.map(x=>can(1)||can(3)?x:{...x,adminEmail:undefined,phone:undefined,address:undefined}),
 config:can(17)||fin?o.config:{name:o.config.name,logo:o.config.logo,lang:o.config.lang,zone:o.config.zone,currency:o.config.currency,remind:o.config.remind,version:o.config.version},
 requests:can(2)?(Array.isArray(d.requests)?d.requests:[]).filter(x=>x&&typeof x==='object').map(projectRequest):[],offers:can(4)||can(5)||fin||can(1)?o.offers:[]}
 for(const [key,allow] of Object.entries({team:can(13),releases:can(17),bills:fin,payments:fin,tickets:can(11),ads:can(8),promos:can(9)||fin,notes:can(10),history:can(5),audit:can(15),copies:can(16)}))r[key]=allow?o[key]:[]
 if(can(11))r.agents=o.team.filter(m=>m.active&&Array.isArray(m.rights)&&m.rights.includes(11)).map(x=>x.email)
 return r
}
function live(x,t){return x.active&&x.start<=t&&x.end>=t}
export function publicInfo(d,u){
 const o=setup(d),t=today(d),owned=d.shops.filter(x=>x.owner===u.userId).map(x=>x.id)
 const mine=x=>owned.includes(x.sid),active=x=>d.shops.some(s=>s.id===x.sid&&open(s,t))
 let {name,logo,support,terms,privacy,version,zone,maintenance,notice,lang,currency,channels,instructions,remind}=o.config
 return {today:t,plans:o.offers.filter(x=>x.active).map(x=>x.name),brand:{name,logo,support,terms,privacy,version,zone,maintenance,notice,lang,currency,channels,instructions,remind},
 notes:o.notes.filter(x=>live(x,t)&&(!x.targets.length||x.targets.some(i=>owned.includes(i)))).map(({targets,...x})=>x),
 promos:o.promos.filter(x=>live(x,t)),ads:o.ads.filter(x=>live(x,t)&&active(x)&&x.status==='Validée').map(({id,sid,title,media,place,end})=>({id,sid,title,media,place,end,visible:true})),
 bills:o.bills.filter(mine),payments:o.payments.filter(mine),tickets:o.tickets.filter(mine),campaigns:o.ads.filter(mine)}
}
export const ops={create:1,editStore:1,lifecycle:1,review:2,clarify:2,assignAdmin:3,offer:4,platform:5,extend:5,bill:7,voidBill:7,pay:6,verify:6,channels:6,campaign:8,moderate:8,promo:9,note:10,reply:11,staff:13,block:13,backup:16,restore:16,config:17,release:17,profile:18}
const client=['ask','answer','submitPay','submitAd','complete']
export const handled=op=>Object.hasOwn(ops,op)||client.includes(op)
const asset=(a,u,previous)=>{let v=txt(a.media,130);if(v&&v!==previous)need(v===u.upload);return v}
export function snapshot(d){
 let o=setup(d)
 return {v:4,config:o.config,offers:o.offers,notes:o.notes,promos:o.promos,ads:o.ads,releases:o.releases,shops:d.shops.map(({id,name,town,phone,address,plan,period,active,archived,expiry,grace,trial})=>({id,name,town,phone,address,plan,period,active,archived,expiry,grace,trial}))}
}
export function log(d,u,op,target,reason){
 const o=setup(d);o.audit.unshift({id:id(),op,email:email(u),at:now(),target:txt(target),reason:txt(reason,400)});o.audit.length=Math.min(1200,o.audit.length)
}
export function manage(d,u,a,makeShop){
 const o=setup(d),t=today(d),op=a.op,who=email(u),boss=root(d,u),s=d.shops.find(x=>x.id===a.sid),r=txt(a.reason,600)
 if(client.includes(op))need(!isOffice(d,u)&&(op==='complete'||s&&(s.owner===u.userId||u.native&&(u.memberships||[]).some(m=>m.shopId===s.id&&m.role==='Admin boutique'&&m.status==='actif'))))
 else need(rights(d,u).includes(ops[op]))
 const period=()=>{check(['Mensuel','Annuel'].includes(a.period));return a.period}
 function plan(name){let p=o.offers.find(x=>x.name===name);check(p&&(p.active||s?.plan===name),'Forfait indisponible');return p}
 function admin(raw){let e=required(raw,254).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)&&e!==who&&e!==d.platformEmail&&!o.team.some(m=>m.email===e),'Utilisez une adresse distincte des comptes de la plateforme');return e}
 function unique(name,except){check(!d.shops.some(x=>x.id!==except&&x.name.toLowerCase()===name.toLowerCase())&&!d.requests.some(x=>x.id!==except&&['En attente','À compléter'].includes(x.status)&&x.name.toLowerCase()===name.toLowerCase()),'Ce nom est déjà utilisé')}
 let target=s?.name||a.name||a.title||a.id||a.email
 function track(x,action){o.history.unshift({id:id(),sid:x.id,action,date:t,plan:x.plan,period:x.period,expiry:x.expiry,active:x.active,by:who,reason:r})}
 function add(x,owner){
 const name=required(x.name,120);unique(name,owner?x.id:undefined)
 check(o.offers.some(p=>p.active&&p.name===x.plan),'Forfait indisponible');let p=plan(x.plan),y=makeShop(owner,name,x.plan,x.period)
 Object.assign(y,{adminEmail:admin(x.email),town:required(x.town),joined:t,active:!owner||!!p.trial,expiry:p.trial?plus(t,p.trial-1):'',trial:p.trial>0})
 d.shops.push(y);track(y,'Ouverture');target=name
 }
 function save(key,v){let list=o[key];if(a.id)Object.assign(find(list,a.id),v);else list.unshift({id:id(),...v})}
 function windowed(){let start=date(a.start),end=date(a.end);check(end>=start,'La fin précède le début');return {title:required(a.title),start,end,active:a.active===true}}
 switch(op){
 case 'create':period();add(a,null);break
 case 'assignAdmin':need(s&&(!s.owner||s.owner===d.owner)&&!s.archived);s.adminEmail=admin(a.email);s.owner=null;break
 case 'editStore':{need(s);let name=required(a.name,120);unique(name,s.id);Object.assign(s,{name,town:required(a.town),address:txt(a.address),phone:txt(a.phone)});break}
 case 'lifecycle':need(s);check(['Activer','Suspendre','Archiver','Désarchiver'].includes(a.action));required(r)
 s.archived=a.action==='Archiver';s.active=a.action==='Activer';track(s,a.action);target=s.name+' · '+a.action;break
 case 'complete':case 'clarify':case 'review':{
 let q=find(d.requests,a.id);target=q.name
 if(op==='complete'){need(q.user===u.userId&&q.status==='À compléter');q.detail=required(a.detail,700);q.proof=asset(a,u,q.proof)||q.proof;q.status='En attente';break}
 check(q.status==='En attente');q.reason=op==='review'&&a.yes===true?r:required(r)
 if(op==='clarify')q.status='À compléter'
 else if(a.yes===true){need(q.user&&q.user!==d.owner);add(q,q.user);q.status='Acceptée'}else q.status='Refusée'
 target+=' · '+q.status;break}
 case 'offer':{
 const old=a.id&&find(o.offers,a.id),name=old?old.name:required(a.name,45)
 check(old||!o.offers.some(z=>z.name.toLowerCase()===name.toLowerCase()),'Nom déjà utilisé')
 save('offers',{v5:true,storageMB:a.storageMB?amount(a.storageMB,10000000):undefined,name,monthly:amount(a.monthly),yearly:amount(a.yearly),staff:amount(a.staff),products:amount(a.products),trial:amount(a.trial,365),features:['Internet','Rapports','Revendeurs','Dépôts','Importations'].filter(x=>a.features?.includes(x)),active:a.active===true})
 check(o.offers.some(x=>x.active),'Gardez au moins une offre active');target=name;break}
 case 'platform':need(s&&!s.archived);check(!a.trial||a.expiry,'Renseignez la fin de l’essai');plan(a.plan);Object.assign(s,{plan:a.plan,period:period(),expiry:a.expiry?date(a.expiry):'',grace:amount(a.grace??0,90),trial:a.trial===true,active:a.active===true});track(s,'Abonnement');break
 case 'extend':need(s&&!s.archived);check(+a.days>0);s.expiry=plus(s.expiry>=t?s.expiry:t,amount(a.days,3650));track(s,'Prolongation');break
 case 'channels':o.config.channels=['MVola','Orange Money','Airtel Money','Virement','Espèces'].filter(x=>a.channels.includes(x));check(o.config.channels.length);o.config.instructions=txt(a.instructions,900);break
 case 'bill':{
 need(s&&!s.archived);let p=plan(a.plan),freq=period(),base=freq==='Mensuel'?p.monthly:p.yearly
 check(base!=null,'Définissez d’abord les tarifs du forfait')
 let promo=a.promo&&find(o.promos,a.promo);if(promo)check(live(promo,t)&&(!promo.plan||promo.plan===p.name),'Promotion indisponible')
 const net=Math.round(base*(100-(promo?.discount||0))/100)
 check(net>0,'Pour une gratuité, utilisez la période d’essai.')
 let no='TB-'+t.slice(0,4)+'-'+String(o.bills.length+1).padStart(5,'0')
 o.bills.unshift({id:id(),sid:s.id,shop:s.name,issuer:o.config.name,contact:o.config.support,no,date:t,due:date(a.due),plan:p.name,period:freq,amount:net,base,promo:promo?.title||'',status:'À payer'});target=no;break}
 case 'voidBill':{let b=find(o.bills,a.id);check(b.status==='À payer'&&!o.payments.some(x=>x.bill===b.id&&x.status==='En attente'));b.reason=required(r);b.status='Annulée';target=b.no;break}
 case 'submitPay':case 'pay':{
 let b=find(o.bills,a.bill);if(op==='submitPay')need(b.sid===s.id)
 check(b.status==='À payer'&&o.config.channels.includes(a.channel)&&amount(a.amount)===b.amount,'Vérifiez le montant et le mode de paiement')
 let ref=required(a.ref,100).toUpperCase()
 check(!o.payments.some(x=>x.status!=='Rejeté'&&(x.ref===ref||x.bill===b.id)),'Référence déjà utilisée ou paiement en attente')
 o.payments.unshift({id:id(),sid:b.sid,bill:b.id,no:b.no,amount:b.amount,channel:a.channel,ref,status:'En attente',date:t,by:who});target=b.no;break}
 case 'verify':{
 let p=find(o.payments,a.id),b=find(o.bills,p.bill),y=find(d.shops,b.sid);check(p.status==='En attente'&&b.status==='À payer')
 p.reason=a.yes===true?r:required(r);if(a.yes===true)check(!y.archived,'Désarchivez la boutique avant validation.');p.status=a.yes===true?'Validé':'Rejeté';p.checked=t;p.agent=who;target=b.no+' · '+p.status
 if(a.yes===true){b.status='Payée';b.paid=t
 Object.assign(y,{active:true,trial:false,period:b.period,plan:b.plan,expiry:renew(y.expiry>t?y.expiry:t,b.period)});track(y,'Paiement '+b.no)}break}
 case 'campaign':case 'submitAd':{
 need(s);let old=a.id&&find(o.ads,a.id);if(op==='submitAd')need(!old)
 let media=asset(a,u,old?.media);check(!media||!media.endsWith('.pdf'))
 save('ads',{...windowed(),media,sid:s.id,place:required(a.place),rate:op==='campaign'?amount(a.rate):0,status:op==='campaign'?'Validée':'En attente',reason:''});break}
 case 'moderate':{let x=find(o.ads,a.id);x.reason=a.yes?r:required(r);x.status=a.yes?'Validée':'Refusée';x.active=!!a.yes;x.rate=amount(a.rate||0);target=x.title;break}
 case 'promo':check(+a.discount>=1);save('promos',{...windowed(),plan:a.plan?plan(a.plan).name:'',discount:amount(a.discount,99)});break
 case 'note':{check(Array.isArray(a.targets));save('notes',{...windowed(),text:required(a.text,1200),kind:required(a.kind),targets:a.targets.map(i=>find(d.shops,i).id)});break}
 case 'ask':o.tickets.unshift({id:id(),sid:s.id,title:required(a.title),priority:required(a.priority),kind:required(a.kind),status:'Ouvert',messages:[{at:now(),text:required(a.text,1500),side:'Boutique'}]});break
 case 'reply':case 'answer':{
 let x=find(o.tickets,a.id);target=x.title
 if(op==='answer'){need(x.sid===s.id);required(a.text);x.status='Ouvert'}
 else{check(['En cours','Résolu','Fermé','Ouvert'].includes(a.status));x.status=a.status;x.priority=required(a.priority);x.agent=txt(a.agent,254);if(x.agent)check(o.team.some(y=>y.active&&y.email===x.agent&&y.rights.includes(11)))}
 if(txt(a.text))x.messages.push({at:now(),text:txt(a.text,1500),side:op==='answer'?'Boutique':'Assistance'});break}
 case 'staff':{
 need(boss);let old=a.id&&find(o.team,a.id),e=old?old.email:admin(a.email)
 check(!d.shops.some(y=>y.adminEmail===e||y.members.some(m=>m.email===e)),'Ce compte est déjà associé à une boutique')
 check(Array.isArray(a.rights)&&a.rights.every(n=>Number.isInteger(n)&&n>=1&&n<=12),'Droits non valides')
 save('team',{email:e,job:required(a.job),rights:a.rights,active:a.active===true});target=e;break}
 case 'block':{need(boss);let m=find(o.team,a.id);m.until=new Date(Date.now()+amount(a.hours,8760)*3600000).toISOString();target=m.email;break}
 case 'profile':{let p=o.profiles.find(x=>x.email===who);if(!p){p={email:who};o.profiles.push(p)}Object.assign(p,{name:required(a.name),phone:txt(a.phone),lang:required(a.lang)});target=who;break}
 case 'config':{
 need(boss);check(['Indian/Antananarivo','UTC','Europe/Paris','Indian/Reunion','Asia/Shanghai'].includes(a.zone));let media=asset(a,u,o.config.logo);check(!media||/\.(png|jpg|webp)$/.test(media))
 Object.assign(o.config,{name:required(a.name,40),logo:media,zone:a.zone,currency:required(a.currency,5),lang:required(a.lang),remind:amount(a.remind,90),support:txt(a.support),terms:txt(a.terms,5000),privacy:txt(a.privacy,5000),maintenance:a.maintenance===true,notice:txt(a.notice,500)});break}
 case 'release':o.config.version=required(a.version,40);o.releases.unshift({id:id(),version:o.config.version,text:required(a.text,800),date:t});break
 case 'backup':need(boss&&u.copy);o.copies.unshift(u.copy);break
 case 'restore':{
 need(boss&&u.restore?.v===4);let z=u.restore
 for(let k of ['config','offers','notes','promos','ads','releases'])o[k]=z[k]
 for(let x of z.shops){let y=find(d.shops,x.id);Object.assign(y,x);track(y,'Restauration')}
 check(d.shops.every(y=>o.offers.some(p=>p.name===y.plan))&&new Set(d.shops.map(x=>x.name.toLowerCase())).size===d.shops.length,'Restauration incompatible avec les boutiques actuelles')
 break}
 default:need(false)
 }
 log(d,u,op,target,r)
}
