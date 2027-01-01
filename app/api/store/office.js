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
// Message d'erreur affichable : les messages métier sont déjà en
// français simple ; toute erreur technique (TypeError, lecture de
// propriété d'un objet absent, JSON…) est remplacée par un message
// clair, jamais affichée brute à l'utilisateur.
export function publicError(e){
 const m=String(e?.message||'')
 if(!m||/Cannot read|Cannot set|is not a function|is not defined|undefined|Unexpected|TypeError|ReferenceError|SyntaxError|JSON|Failed to fetch|NetworkError|structuredClone/i.test(m))
  return 'Cette action n’a pas pu être enregistrée. Vérifiez les informations saisies, puis réessayez.'
 return m
}
export const root=(d,u)=>u.nativeSuperadmin===true||u.verifiedOwner===true||u.userId===d.owner
// Plateforme éventuellement partielle (anciennes données locales,
// écriture interrompue, migration incomplète, plateforme ensemencée
// par une version antérieure) : chaque champ absent ou de mauvaise
// forme est réparé avec sa valeur par défaut, jamais d'exception à
// l'ouverture ni au rendu de l'espace Superadmin. Cause du plantage
// observé avec anciennes données : la Console supposait des entrées
// complètes (paiement validé sans date de vérification, ticket sans
// priorité, note sans cibles, personnel sans droits…) et React
// affichait l'écran d'erreur générique. La normalisation ci-dessous
// garantit la forme de tout ce que la Console rend ; les données
// présentes et valides sont conservées telles quelles.
const str=(v,fallback='')=>typeof v==='string'?v:(typeof v==='number'||typeof v==='boolean')&&Number.isFinite(Number(v))?String(v):fallback
const num=(v,fallback=0)=>Number.isFinite(Number(v))&&v!==''&&v!=null?Number(v):fallback
const dateStr=v=>typeof v==='string'&&/^20\d\d-\d\d-\d\d/.test(v)&&!isNaN(Date.parse(v.slice(0,10)))?v.slice(0,10):''
const strList=v=>Array.isArray(v)?v.map(x=>str(x)).filter(Boolean):[]
export function setup(d){
 const defaults={config:{name:'TECHBOUTIQUE',currency:'Ar',lang:'Français',zone:'Indian/Antananarivo',remind:7,version:'5.0',channels:['MVola','Orange Money','Airtel Money','Virement','Espèces'],adPlaces:[{place:'En tête du marché',rate:50000,days:14},{place:'Sous le catalogue',rate:20000,days:14}]},offers:['Starter','Business','Premium'].map((name,i)=>({id:name,name,active:true,staff:[2,10,0][i],products:0,trial:0,monthly:null,yearly:null,features:['Revendeurs','Internet','Rapports']})),team:[],profiles:[],bills:[],payments:[],tickets:[],ads:[],promos:[],notes:[],history:[],audit:[],copies:[],releases:[],reminders:[],templates:[],security:{sessions:[],alerts:[],mfa:false,alertOnLogin:true}}
 if(!d.office||typeof d.office!=='object'||Array.isArray(d.office))d.office=defaults
 const o=d.office
 o.config={...defaults.config,...(o.config&&typeof o.config==='object'&&!Array.isArray(o.config)?o.config:{})}
 const c=o.config
 c.name=str(c.name,'TECHBOUTIQUE')||'TECHBOUTIQUE';c.currency=str(c.currency,'Ar')||'Ar'
 c.lang=str(c.lang,'Français')||'Français';c.logo=str(c.logo);c.support=str(c.support)
 c.terms=str(c.terms);c.privacy=str(c.privacy);c.notice=str(c.notice);c.instructions=str(c.instructions)
 c.maintenance=c.maintenance===true
 c.remind=Math.min(90,Math.max(0,Math.round(num(c.remind,7))))
 if(!['Indian/Antananarivo','UTC','Europe/Paris','Indian/Reunion','Asia/Shanghai'].includes(c.zone))c.zone='Indian/Antananarivo'
 c.channels=strList(c.channels);if(!c.channels.length)c.channels=[...defaults.config.channels]
 c.adPlaces=(Array.isArray(c.adPlaces)?c.adPlaces:[]).filter(x=>x&&typeof x==='object'&&str(x.place)).map(x=>({place:str(x.place),rate:num(x.rate),days:Math.min(365,Math.max(1,Math.round(num(x.days,14))))}))
 if(!c.adPlaces.length)c.adPlaces=structuredClone(defaults.config.adPlaces)
 if(typeof c.version!=='string'||!c.version||c.version==='4.0')c.version='5.0'
 if(!Array.isArray(o.offers)||!o.offers.length)o.offers=defaults.offers
 o.offers=o.offers.filter(x=>x&&typeof x==='object'&&typeof x.name==='string'&&x.name)
 if(!o.offers.length)o.offers=defaults.offers
 for(const key of ['team','profiles','bills','payments','tickets','ads','promos','notes','history','audit','copies','releases','reminders','templates']){
  if(!Array.isArray(o[key]))o[key]=[]
  o[key]=o[key].filter(x=>x&&typeof x==='object'&&!Array.isArray(x))
 }
 for(let p of o.offers){
  p.id=str(p.id,p.name);p.active=p.active!==false
  p.monthly=p.monthly==null?null:num(p.monthly);p.yearly=p.yearly==null?null:num(p.yearly)
  p.trial=num(p.trial);p.staff=num(p.staff);p.products=num(p.products);p.storageMB=num(p.storageMB)
  p.features=strList(p.features);if(!p.features.length)p.features=['Revendeurs','Internet','Rapports']
  if(!p.v5){
   p.features=[...new Set([...p.features,...(p.name==='Premium'?['Dépôts','Importations']:p.name==='Business'?['Importations']:[])])];p.v5=true
  }
 }
 for(const x of o.team){x.id=str(x.id,x.email);x.email=str(x.email);x.job=str(x.job,'Agent plateforme')
  x.rights=Array.isArray(x.rights)?x.rights.map(n=>Number(n)).filter(n=>Number.isInteger(n)&&n>=1&&n<=18):[]
  x.active=x.active!==false;x.until=str(x.until)}
 for(const x of o.profiles){x.email=str(x.email);x.name=str(x.name);x.phone=str(x.phone);x.lang=str(x.lang,'Français')||'Français'}
 for(const x of o.bills){for(const k of ['id','sid','shop','issuer','contact','no','plan','period','promo','status'])x[k]=str(x[k])
  x.date=dateStr(x.date);x.due=dateStr(x.due);x.paid=dateStr(x.paid);x.amount=num(x.amount);x.base=num(x.base,x.amount)}
 for(const x of o.payments){for(const k of ['id','sid','bill','no','channel','ref','status','by','agent','reason'])x[k]=str(x[k])
  x.amount=num(x.amount);x.date=dateStr(x.date);x.checked=dateStr(x.checked)||x.date}
 for(const x of o.tickets){for(const k of ['id','sid','title','kind','status','agent'])x[k]=str(x[k])
  x.title=x.title||'Ticket sans titre';x.kind=x.kind||'Assistance';x.status=x.status||'Ouvert'
  if(!['Normale','Haute','Urgente'].includes(x.priority))x.priority='Normale'
  x.messages=(Array.isArray(x.messages)?x.messages:[]).filter(m=>m&&typeof m==='object')
   .map(m=>({at:str(m.at),text:str(m.text),side:str(m.side,'Assistance')}))}
 for(const x of o.ads){for(const k of ['id','sid','title','place','media','status','reason'])x[k]=str(x[k])
  x.start=dateStr(x.start);x.end=dateStr(x.end);x.rate=num(x.rate);x.views=num(x.views);x.clicks=num(x.clicks);x.active=x.active===true;x.history=(Array.isArray(x.history)?x.history:[]).filter(h=>h&&typeof h==='object').map(h=>({at:str(h.at),action:str(h.action),reason:str(h.reason),rate:num(h.rate),by:str(h.by)}))}
 for(const x of o.promos){x.id=str(x.id);x.title=str(x.title);x.plan=str(x.plan)
  x.start=dateStr(x.start);x.end=dateStr(x.end);x.discount=num(x.discount);x.active=x.active===true}
 for(const x of o.notes){x.id=str(x.id);x.title=str(x.title);x.kind=str(x.kind,'Information');x.text=str(x.text)
  x.start=dateStr(x.start);x.end=dateStr(x.end);x.targets=strList(x.targets);x.targetType=str(x.targetType);x.active=x.active===true}
 for(const x of o.history){for(const k of ['id','sid','action','plan','period','by','reason'])x[k]=str(x[k])
  x.date=dateStr(x.date);x.expiry=dateStr(x.expiry);x.active=x.active===true}
 for(const x of o.audit){for(const k of ['id','op','email','at','target','reason'])x[k]=str(x[k])}
 for(const x of o.copies){x.id=str(x.id);x.name=str(x.name,'Sauvegarde');x.at=str(x.at);x.rev=num(x.rev)}
 // Références de factures uniques : d'anciennes données pouvaient
 // répéter le même numéro (TB-DEMO-0001) sur plusieurs factures et
 // paiements. Renuméroter les doublons en gardant le préfixe, puis
 // resynchroniser le numéro porté par chaque paiement.
 {const used=new Set(),nextNo=no=>{const m=String(no||'').match(/^(.*?)(\d+)$/),prefix=m?m[1]:'TB-',width=m?m[2].length:4
   let n=m?Number(m[2])+1:1,candidate=prefix+String(n).padStart(width,'0')
   while(used.has(candidate)){n++;candidate=prefix+String(n).padStart(width,'0')}
   return candidate}
  for(const b of o.bills){if(!b.no||used.has(b.no))b.no=nextNo(b.no);used.add(b.no)}
  const byId=new Map(o.bills.map(b=>[b.id,b])),payUsed=new Set()
  for(const p of o.payments){const b=byId.get(p.bill)
   if(b)p.no=b.no
   else if(!p.no||payUsed.has(p.no)){let candidate=p.no||'TB-0001'
    const m=candidate.match(/^(.*?)(\d+)$/);let n=m?Number(m[2])+1:1
    candidate=(m?m[1]:'TB-')+String(n).padStart(m?m[2].length:4,'0')
    while(payUsed.has(candidate)||used.has(candidate)){n++;candidate=(m?m[1]:'TB-')+String(n).padStart(m?m[2].length:4,'0')}
    p.no=candidate}
   payUsed.add(p.no)}}
 for(const x of o.reminders){for(const k of ['id','bill','sid','shop','no','at','by','text','channel'])x[k]=str(x[k]);x.amount=num(x.amount)}
 // Relances anciennes strictement identiques (même identifiant, ou
 // même facture + même texte + même instant) : un seul exemplaire.
 // Une relance confirmée plus tard a un instant différent : elle
 // est conservée et regroupée à l'affichage avec explication.
 {const seen=new Set();o.reminders=o.reminders.filter(x=>{const keys=[x.id,[x.bill,x.text,x.at].join('~')].filter(Boolean);if(keys.some(k=>seen.has(k)))return false;keys.forEach(k=>seen.add(k));return true})}
 for(const x of o.templates){x.id=str(x.id);x.title=str(x.title);x.text=str(x.text)}
 if(!o.security||typeof o.security!=='object'||Array.isArray(o.security))o.security={sessions:[],alerts:[],mfa:false,alertOnLogin:true}
 o.security.sessions=(Array.isArray(o.security.sessions)?o.security.sessions:[]).filter(x=>x&&typeof x==='object')
  .map(x=>({id:str(x.id),label:str(x.label,'Appareil'),agent:str(x.agent),at:str(x.at),last:str(x.last),current:x.current===true,revoked:x.revoked===true}))
 o.security.alerts=(Array.isArray(o.security.alerts)?o.security.alerts:[]).filter(x=>x&&typeof x==='object')
  .map(x=>({id:str(x.id),at:str(x.at),text:str(x.text),read:x.read===true}))
 o.security.mfa=o.security.mfa===true;o.security.alertOnLogin=o.security.alertOnLogin!==false
 for(const x of o.releases){x.id=str(x.id);x.version=str(x.version);x.text=str(x.text);x.date=dateStr(x.date)}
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
export const open=(s,t)=>!s.archived&&s.active&&(!dateStr(s.expiry)||plus(dateStr(s.expiry),num(s.grace))>=t)
function entry(d,s,t){const expiry=dateStr(s.expiry)
 const invite=s.demoInvite&&typeof s.demoInvite==='object'?{email:str(s.demoInvite.email),code:str(s.demoInvite.code),expires:dateStr(s.demoInvite.expires)}:null
 return {storageUsed:Object.values(s.biz?.documents&&typeof s.biz.documents==='object'?s.biz.documents:{}).flat().reduce((n,f)=>n+(Number(f?.size)||0),0),
 id:str(s.id),name:str(s.name,'Boutique')||'Boutique',town:str(s.town),plan:str(s.plan),period:str(s.period),
 expiry,active:s.active===true,expired:!!expiry&&expiry<t,adminEmail:str(s.adminEmail),
 assigned:!!s.owner&&s.owner!==d.owner,joined:dateStr(s.joined),archived:s.archived===true,
 grace:num(s.grace),trial:s.trial===true,phone:str(s.phone),address:str(s.address),
 available:open(s,t),shopType:str(s.shopType,'autre')||'autre',lastActivity:dateStr(s.lastActivity),demoInvite:invite,
 suspensionReason:str(s.suspensionReason),suspendedAt:dateStr(s.suspendedAt)}}
const projectRequest=x=>({id:str(x.id),name:str(x.name),town:str(x.town),plan:str(x.plan),period:str(x.period),
 email:str(x.email),status:str(x.status,'En attente'),date:dateStr(x.date),reason:str(x.reason),proof:str(x.proof),detail:str(x.detail)})
// Listes de la vue plateforme plafonnées : avec des milliers
// d'éléments accumulés, rendre toutes les cartes plantait le
// navigateur (écran blanc). Les éléments à traiter passent d'abord,
// puis les plus récents ; les totaux exacts voyagent à part pour
// que le tableau de bord reste juste.
const VIEW_CAP=300
function capList(list,priority,cap=VIEW_CAP){
 if(!Array.isArray(list)||list.length<=cap)return list||[]
 const first=[],rest=[]
 for(const x of list)(priority&&priority(x)?first:rest).push(x)
 return [...first,...rest].slice(0,cap)
}
export function officeView(d,u){
 const o=setup(d),t=today(d),perms=rights(d,u),can=i=>perms.includes(i),boss=root(d,u)
 const directory=d.shops.map(s=>entry(d,s,t)),fin=can(6)||can(7)
 const rawRequests=(Array.isArray(d.requests)?d.requests:[]).filter(x=>x&&typeof x==='object')
 // Demandes canoniques : un doublon déjà traité (même e-mail + même
 // nom) ne compte plus comme en attente, ni dans les totaux ni
 // dans la liste affichée.
 const allRequests=(()=>{const rank=s=>s==='Acceptée'||s==='Refusée'?3:s==='À compléter'?2:1,byKey=new Map(),out=[]
  for(const x of rawRequests){const k=x.email&&x.name?String(x.email).toLowerCase()+'~'+String(x.name).toLowerCase():null
   if(!k){out.push(x);continue}
   const cur=byKey.get(k)
   if(!cur){byKey.set(k,x);out.push(x)}
   else if(rank(x.status)>rank(cur.status)){out[out.indexOf(cur)]=x;byKey.set(k,x)}}
  return out})()
 // Totaux exacts en une passe, avant plafonnement des listes.
 const totals={requestsWaiting:0,requestsIncomplete:0,paymentsWaiting:0,
  ticketsOpen:0,ticketsInProgress:0,ticketsUrgent:0,adsWaiting:0,billsOverdue:0,billsOverdueAmount:0,
  unpaidCount:0,unpaidAmount:0,revenueMonth:0,revenueYear:0,revenueTotal:0,
  listSizes:{requests:allRequests.length,bills:o.bills.length,payments:o.payments.length,
   tickets:o.tickets.length,ads:o.ads.length,audit:o.audit.length,history:o.history.length,
   notes:o.notes.length,promos:o.promos.length,copies:o.copies.length,team:o.team.length,reminders:o.reminders.length,templates:o.templates.length}}
 for(const x of allRequests){if(x.status==='En attente')totals.requestsWaiting++
  else if(x.status==='À compléter')totals.requestsIncomplete++}
 for(const x of o.payments){if(x.status==='En attente')totals.paymentsWaiting++
  if(x.status==='Validé'){const amt=num(x.amount);totals.revenueTotal+=amt
   if(String(x.checked||'').startsWith(t.slice(0,4)))totals.revenueYear+=amt
   if(String(x.checked||'').startsWith(t.slice(0,7)))totals.revenueMonth+=amt}}
 for(const x of o.bills)if(x.status==='À payer'){totals.unpaidCount++;totals.unpaidAmount+=num(x.amount)
  if(x.due&&x.due<t){totals.billsOverdue++;totals.billsOverdueAmount+=num(x.amount)}}
 for(const x of o.tickets)if(['Ouvert','En cours'].includes(x.status)){if(x.status==='Ouvert')totals.ticketsOpen++;else totals.ticketsInProgress++
  if(x.priority==='Urgente')totals.ticketsUrgent++}
 for(const x of o.ads)if(x.status==='En attente')totals.adsWaiting++
 let r={user:email(u),root:true,principal:boss,job:boss?'Superadmin':staff(d,u).job,shops:[],perms,today:t,totals,profile:o.profiles.find(p=>p.email===email(u)),plans:o.offers.filter(x=>x.active).map(x=>x.name),
 directory:directory.map(x=>can(1)||can(3)?x:{...x,adminEmail:undefined,phone:undefined,address:undefined}),
 config:can(17)||fin?o.config:{name:o.config.name,logo:o.config.logo,lang:o.config.lang,zone:o.config.zone,currency:o.config.currency,remind:o.config.remind,version:o.config.version},
 requests:can(2)?capList(allRequests,x=>x.status==='En attente'||x.status==='À compléter').map(projectRequest):[],offers:can(4)||can(5)||fin||can(1)?o.offers:[]}
 const capped={
  team:capList(o.team,null,200),releases:capList(o.releases,null,100),
  bills:capList(o.bills,x=>x.status==='À payer'),
  payments:capList(o.payments,x=>x.status==='En attente'),
  // Messages de ticket bornés dans la vue : la conversation complète
  // reste dans les données, l'écran montre les derniers échanges.
  tickets:capList(o.tickets,x=>['Ouvert','En cours'].includes(x.status))
   .map(x=>x.messages.length>50?{...x,messages:x.messages.slice(-50),messagesTotal:x.messages.length}:x),
  ads:capList(o.ads,x=>x.status==='En attente'),
  promos:capList(o.promos,x=>x.active,200),notes:capList(o.notes,x=>x.active,200),
  history:capList(o.history),audit:capList(o.audit),
  // Contenu de sauvegarde jamais dans la vue réelle (poids et
  // confidentialité) ; la simulation le garde pour le téléchargement.
  copies:capList(o.copies,null,20).map(x=>u.includeCopySnap?x:{id:x.id,name:x.name,at:x.at,rev:x.rev}),
  reminders:capList(o.reminders,null,200),templates:capList(o.templates,null,100)}
 for(const [key,allow] of Object.entries({team:can(13),releases:can(17),bills:fin,payments:fin,tickets:can(11),ads:can(8),promos:can(9)||fin,notes:can(10),history:can(5),audit:can(15),copies:can(16),reminders:fin,templates:can(11)}))r[key]=allow?capped[key]:[]
 if(can(14)||boss)r.security=o.security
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
export const ops={create:1,editStore:1,lifecycle:1,review:2,clarify:2,assignAdmin:3,offer:4,platform:5,extend:5,bill:7,voidBill:7,pay:6,verify:6,channels:6,campaign:8,moderate:8,promo:9,note:10,reply:11,staff:13,block:13,backup:16,restore:16,config:17,release:17,profile:18,remind:7,bulkRemind:7,bulkExtend:5,bulkSuspend:1,template:11,adPricing:8,renewAd:8,revokeSession:14,loginAlerts:14,mfaSim:14}
const client=['ask','answer','submitPay','submitAd','complete']
export const handled=op=>Object.hasOwn(ops,op)||client.includes(op)
const asset=(a,u,previous)=>{let v=txt(a.media,130);if(v&&v!==previous)need(v===u.upload);return v}
export function snapshot(d){
 let o=setup(d)
 return {v:4,config:o.config,offers:o.offers,notes:o.notes,promos:o.promos,ads:o.ads,releases:o.releases,shops:d.shops.map(s=>({id:str(s.id),name:str(s.name),town:str(s.town),phone:str(s.phone),address:str(s.address),plan:str(s.plan),period:str(s.period),active:s.active===true,archived:s.archived===true,expiry:dateStr(s.expiry),grace:num(s.grace),trial:s.trial===true}))}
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
 s.archived=a.action==='Archiver';s.active=a.action==='Activer'
 if(a.action==='Suspendre'||a.action==='Archiver'){s.suspensionReason=r;s.suspendedAt=t}
 if(a.action==='Activer'){s.suspensionReason='';s.suspendedAt=''}
 track(s,a.action);target=s.name+' · '+a.action;break
 case 'complete':case 'clarify':case 'review':{
 let q=find(d.requests,a.id);target=q.name
 if(op==='complete'){need(q.user===u.userId&&q.status==='À compléter');q.detail=required(a.detail,700);q.proof=asset(a,u,q.proof)||q.proof;q.status='En attente';break}
 check(q.status==='En attente');const motif=op==='review'&&a.yes===true?r:required(r)
 if(op==='clarify'){q.reason=motif;q.status='À compléter'}
 else if(a.yes===true){need(q.user&&q.user!==d.owner);add(q,q.user);q.reason=motif;q.status='Acceptée'}
 else{q.reason=motif;q.status='Refusée'}
  // Doublons anciens de la même demande : même décision partout,
  // pour qu'aucune copie ne reste « en attente » après traitement.
  for(const dup of d.requests)if(dup!==q&&dup.email&&q.email&&
   String(dup.email).toLowerCase()===String(q.email).toLowerCase()&&
   String(dup.name).toLowerCase()===String(q.name).toLowerCase()&&dup.status==='En attente'){
   dup.status=q.status;dup.reason=q.reason}
 target+=' · '+q.status;break}
 case 'offer':{
 const old=a.id&&find(o.offers,a.id),name=old?old.name:required(a.name,45)
 check(old||!o.offers.some(z=>z.name.toLowerCase()===name.toLowerCase()),'Nom déjà utilisé')
 const offerValues={v5:true,storageMB:a.storageMB?amount(a.storageMB,10000000):undefined,name,monthly:amount(a.monthly),yearly:amount(a.yearly),staff:amount(a.staff),products:amount(a.products),trial:amount(a.trial,365),features:['Internet','Rapports','Revendeurs','Dépôts','Importations'].filter(x=>a.features?.includes(x)),active:a.active===true}
 check(offerValues.active||o.offers.some(x=>x!==old&&x.active),'Gardez au moins une offre active')
 save('offers',offerValues);target=name;break}
 case 'platform':need(s&&!s.archived);check(!a.trial||a.expiry,'Renseignez la fin de l’essai');plan(a.plan);Object.assign(s,{plan:a.plan,period:period(),expiry:a.expiry?date(a.expiry):'',grace:amount(a.grace??0,90),trial:a.trial===true,active:a.active===true});track(s,'Abonnement');break
 case 'extend':need(s&&!s.archived);check(+a.days>0);s.expiry=plus(s.expiry>=t?s.expiry:t,amount(a.days,3650));track(s,'Prolongation');break
 case 'channels':{const modes=['MVola','Orange Money','Airtel Money','Virement','Espèces'].filter(x=>Array.isArray(a.channels)&&a.channels.includes(x));check(modes.length,'Choisissez au moins un moyen de paiement');o.config.channels=modes;o.config.instructions=txt(a.instructions,900);break}
 case 'bill':{
 need(s&&!s.archived);let p=plan(a.plan),freq=period(),base=freq==='Mensuel'?p.monthly:p.yearly
 check(base!=null,'Définissez d’abord les tarifs du forfait')
 let promo=a.promo&&find(o.promos,a.promo);if(promo)check(live(promo,t)&&(!promo.plan||promo.plan===p.name),'Promotion indisponible')
 const net=Math.round(base*(100-(promo?.discount||0))/100)
 check(net>0,'Pour une gratuité, utilisez la période d’essai.')
  const seq=o.bills.reduce((m,b)=>{const mm=String(b.no||'').match(/(\d+)$/);return Math.max(m,mm?Number(mm[1]):0)},0)+1
  let no='TB-'+t.slice(0,4)+'-'+String(seq).padStart(5,'0')
  while(o.bills.some(b=>b.no===no))no='TB-'+t.slice(0,4)+'-'+String(Number(no.slice(-5))+1).padStart(5,'0')
 o.bills.unshift({id:id(),sid:s.id,shop:s.name,issuer:o.config.name,contact:o.config.support,no,date:t,due:date(a.due),plan:p.name,period:freq,amount:net,base,promo:promo?.title||'',status:'À payer'});target=no;break}
 case 'voidBill':{let b=find(o.bills,a.id);check(b.status==='À payer'&&!o.payments.some(x=>x.bill===b.id&&x.status==='En attente'));b.reason=required(r);b.status='Annulée';target=b.no;break}
 case 'submitPay':case 'pay':{
 let b=find(o.bills,a.bill);if(op==='submitPay')need(b.sid===s.id)
 check(b.status==='À payer'&&o.config.channels.includes(a.channel)&&amount(a.amount)===b.amount,'Vérifiez le montant et le mode de paiement')
 let ref=required(a.ref,100).toUpperCase()
 check(!o.payments.some(x=>x.status!=='Rejeté'&&(x.ref===ref||x.bill===b.id)),'Référence déjà utilisée ou paiement en attente')
 o.payments.unshift({id:id(),sid:b.sid,bill:b.id,no:b.no,amount:b.amount,channel:a.channel,ref,status:'En attente',date:t,by:who});target=b.no;break}
 case 'verify':{
 let p=find(o.payments,a.id),b=find(o.bills,p.bill),y=find(d.shops,b.sid)
 check(p.status==='En attente'&&b.status==='À payer','Ce paiement a déjà été traité')
 const motif=a.yes===true?r:required(r)
 if(a.yes===true)check(!y.archived,'Désarchivez la boutique avant validation.')
 p.reason=motif;p.status=a.yes===true?'Validé':'Rejeté';p.checked=t;p.agent=who;target=b.no+' · '+p.status
 if(a.yes===true){b.status='Payée';b.paid=t
 Object.assign(y,{active:true,trial:false,period:b.period,plan:b.plan,expiry:renew(y.expiry>t?y.expiry:t,b.period)});track(y,'Paiement '+b.no)}break}
 case 'campaign':case 'submitAd':{
 need(s);let old=a.id&&find(o.ads,a.id);if(op==='submitAd')need(!old)
 let media=asset(a,u,old?.media);check(!media||!media.endsWith('.pdf'))
 // Une campagne nouvellement créée (par le Superadmin comme par une
 // boutique) commence « En attente » : la validation et le refus
 // avec motif prêt restent accessibles avant diffusion. Modifier
 // une campagne existante conserve son statut.
 save('ads',{...windowed(),media,sid:s.id,place:required(a.place),rate:op==='campaign'?amount(a.rate):0,
  active:old?a.active===true:false,status:old?old.status:'En attente',reason:old?.reason||''});break}
 case 'moderate':{let x=find(o.ads,a.id);const motif=a.yes?r:required(r),tarif=a.yes?amount(a.rate||0):x.rate;x.reason=motif;x.status=a.yes?'Validée':'Refusée';x.active=!!a.yes;x.rate=tarif;x.history=[...(x.history||[]),{at:now(),action:x.status,reason:motif,rate:tarif,by:who}];target=x.title+' · '+x.status;break}
 case 'promo':check(+a.discount>=1);save('promos',{...windowed(),plan:a.plan?plan(a.plan).name:'',discount:amount(a.discount,99)});break
 case 'note':{const type=txt(a.targetType,40);let targets
 if(type&&type!=='toutes'){check(['numerique','mode','techzone','location','resto','autre'].includes(type),'Type de boutique inconnu');targets=d.shops.filter(y=>(y.shopType||'autre')===type).map(y=>y.id)}
 else{check(Array.isArray(a.targets));targets=a.targets.map(i=>find(d.shops,i).id)}
 save('notes',{...windowed(),text:required(a.text,1200),kind:required(a.kind),targets,targetType:type});break}
 case 'ask':o.tickets.unshift({id:id(),sid:s.id,title:required(a.title),priority:required(a.priority),kind:required(a.kind),status:'Ouvert',messages:[{at:now(),text:required(a.text,1500),side:'Boutique'}]});break
 case 'reply':case 'answer':{
 let x=find(o.tickets,a.id);target=x.title
 if(op==='answer'){need(x.sid===s.id);required(a.text);x.status='Ouvert'}
 else{check(['En cours','Résolu','Fermé','Ouvert'].includes(a.status),'État du ticket non valide');const prio=required(a.priority),agent=txt(a.agent,254)
  if(agent)check(o.team.some(y=>y.active&&y.email===agent&&Array.isArray(y.rights)&&y.rights.includes(11)),'Cet agent ne peut pas traiter les tickets')
  x.status=a.status;x.priority=prio;x.agent=agent}
 if(txt(a.text))x.messages.push({at:now(),text:txt(a.text,1500),side:op==='answer'?'Boutique':'Assistance'});break}
 case 'staff':{
 need(boss);let old=a.id&&find(o.team,a.id),e=old?old.email:admin(a.email)
 check(!d.shops.some(y=>y.adminEmail===e||(Array.isArray(y.members)&&y.members.some(m=>m?.email===e))),'Ce compte est déjà associé à une boutique')
 check(Array.isArray(a.rights)&&a.rights.every(n=>Number.isInteger(n)&&n>=1&&n<=12),'Droits non valides')
 save('team',{email:e,job:required(a.job),rights:a.rights,active:a.active===true});target=e;break}
 case 'block':{need(boss);let m=find(o.team,a.id);m.until=new Date(Date.now()+amount(a.hours,8760)*3600000).toISOString();target=m.email;break}
 case 'profile':{let p=o.profiles.find(x=>x.email===who);if(!p){p={email:who};o.profiles.push(p)}Object.assign(p,{name:required(a.name),phone:txt(a.phone),lang:required(a.lang)});target=who;break}
 case 'config':{
 need(boss);check(['Indian/Antananarivo','UTC','Europe/Paris','Indian/Reunion','Asia/Shanghai'].includes(a.zone));let media=asset(a,u,o.config.logo);check(!media||/\.(png|jpg|webp)$/.test(media))
 Object.assign(o.config,{name:required(a.name,40),logo:media,zone:a.zone,currency:required(a.currency,5),lang:required(a.lang),remind:amount(a.remind,90),support:txt(a.support),terms:txt(a.terms,5000),privacy:txt(a.privacy,5000),maintenance:a.maintenance===true,notice:txt(a.notice,500)});break}
 case 'release':o.config.version=required(a.version,40);o.releases.unshift({id:id(),version:o.config.version,text:required(a.text,800),date:t});break
 case 'backup':need(boss&&u.copy);o.copies.unshift(u.copy);target='« '+(u.copy.name||'Sauvegarde')+' »';break
 case 'restore':{
 need(boss&&u.restore?.v===4);let z=u.restore
 check(Array.isArray(z.shops)&&Array.isArray(z.offers),'Sauvegarde illisible')
 const restored=z.shops.map(x=>({y:find(d.shops,x.id),x}))
 const plansAfter=new Map(d.shops.map(y=>[y.id,y.plan]));for(const {y,x} of restored)plansAfter.set(y.id,x.plan)
 const namesAfter=new Map(d.shops.map(y=>[y.id,String(y.name||'').toLowerCase()]));for(const {y,x} of restored)namesAfter.set(y.id,String(x.name||'').toLowerCase())
 check([...plansAfter.values()].every(plan=>z.offers.some(p=>p.name===plan))&&new Set(namesAfter.values()).size===d.shops.length,'Restauration incompatible avec les boutiques actuelles')
 for(let k of ['config','offers','notes','promos','ads','releases'])o[k]=z[k]
 for(const {y,x} of restored){Object.assign(y,x);track(y,'Restauration')}
  // Journal lisible : le nom de la sauvegarde, jamais son identifiant.
  const copy=o.copies.find(c=>c.id===a.id)
  target='« '+(copy?.name||u.restoreName||'Sauvegarde de la plateforme')+' »'
 break}
 case 'remind':case 'bulkRemind':{
  const ids=op==='remind'?[a.id]:(Array.isArray(a.ids)?a.ids:[])
  check(ids.length>=1&&ids.length<=100,'Choisissez au moins une facture à relancer')
  const bills=ids.map(i=>find(o.bills,i))
  for(const b of bills)check(b.status==='À payer','Seules les factures à payer peuvent être relancées : '+b.no)
  // Doublon de relance : avertir et exiger une confirmation
  // explicite au lieu d'empiler silencieusement les mêmes textes.
  const already=bills.filter(b=>o.reminders.some(x=>x.bill===b.id))
  if(already.length&&!a.confirmDuplicate)check(false,'Relance déjà préparée pour '+already.map(b=>b.no).join(', ')+'. Cochez la confirmation pour préparer une nouvelle relance.')
  for(const b of bills)o.reminders.unshift({id:id(),bill:b.id,sid:b.sid,shop:b.shop,no:b.no,amount:b.amount,at:now(),by:who,
   channel:'Simulation — aucun envoi réel',text:txt(a.text,900)||('Bonjour '+b.shop+', votre facture '+b.no+' de '+b.amount.toLocaleString('fr-FR')+' Ar arrive à échéance le '+b.due.split('-').reverse().join('/')+'. Merci de régler depuis votre espace boutique ou de nous contacter. — TECHBOUTIQUE (simulation, aucun envoi réel)')})
  target=bills.map(b=>b.no).join(', ');break}
 case 'bulkExtend':case 'bulkSuspend':{
  const ids=Array.isArray(a.ids)?a.ids:[]
  check(ids.length>=1&&ids.length<=100,'Choisissez au moins une boutique')
  const shops=ids.map(i=>find(d.shops,i)),motif=required(r)
  if(op==='bulkExtend'){const days=amount(a.days,3650);check(days>0,'Nombre de jours incorrect')
   for(const y of shops)check(!y.archived,'Boutique archivée dans la sélection : '+y.name)
   for(const y of shops){y.expiry=plus(y.expiry>=t?y.expiry:t,days);track(y,'Prolongation en lot')}
   target=shops.length+' '+(shops.length>1?'boutiques prolongées':'boutique prolongée')+' de '+days+' jours'}
  else{for(const y of shops)check(y.active&&!y.archived,'Seules les boutiques actives peuvent être suspendues en lot : '+y.name)
   for(const y of shops){y.active=false;y.suspensionReason=motif;y.suspendedAt=t;track(y,'Suspendre en lot')}
   target=shops.length+' '+(shops.length>1?'boutiques suspendues':'boutique suspendue')}
  break}
 case 'template':{
  if(a.remove){const x=find(o.templates,a.id);o.templates=o.templates.filter(y=>y.id!==x.id);target='Modèle supprimé : '+x.title}
  else{const title=required(a.title,120),text=required(a.text,1500);save('templates',{title,text});target='Modèle : '+title}
  break}
 case 'adPricing':{
  const place=required(a.place,80),rate=amount(a.rate),days=amount(a.days,365);check(days>=1,'Durée incorrecte')
  const cur=o.config.adPlaces.find(x=>x.place===place)
  if(cur)Object.assign(cur,{rate,days});else o.config.adPlaces.push({place,rate,days})
  target=place+' · '+rate.toLocaleString('fr-FR')+' Ar / '+days+' jours';break}
 case 'renewAd':{
  let x=find(o.ads,a.id);const days=amount(a.days,365);check(days>=1,'Durée incorrecte')
  const tarif=a.rate==null||a.rate===''?x.rate:amount(a.rate)
  x.end=plus(x.end>=t?x.end:t,days);x.rate=tarif;x.status='Validée';x.active=true;x.reason=''
  x.history=[...(x.history||[]),{at:now(),action:'Renouvelée',reason:r,rate:tarif,by:who}]
  target=x.title+' · renouvelée jusqu’au '+x.end.split('-').reverse().join('/');break}
 case 'revokeSession':{
  need(boss);const x=find(o.security.sessions,a.id);check(!x.current,'La session actuelle ne peut pas être révoquée ici')
  x.revoked=a.yes!==false;target=(x.revoked?'Session révoquée : ':'Session réautorisée : ')+x.label;break}
 case 'loginAlerts':need(boss);o.security.alertOnLogin=a.active===true;target='Alertes de connexion '+(o.security.alertOnLogin?'activées':'désactivées');break
 case 'mfaSim':{
  need(boss&&u.demoSim===true);check(/^\d{6}$/.test(String(a.code||'')),'Saisissez le code à six chiffres de votre application (simulation)')
  o.security.mfa=a.yes!==false;target='Double authentification (simulation) '+(o.security.mfa?'activée':'désactivée');break}
 default:need(false)
 }
 log(d,u,op,target,r)
}
