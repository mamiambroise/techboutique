// Espace Superadmin : logique pure partagée entre l'interface
// (Console.jsx), la simulation (simulations.js) et les tests.
//
// Règle absolue de Mpividy : le Superadmin ne voit jamais les
// produits, fichiers privés, messages commerciaux ni la gestion
// interne des boutiques. Tout ce qui suit ne manipule que des
// métadonnées de boutiques (nom, ville, forfait, échéance, statut)
// et des totaux agrégés anonymes de la plateforme.
import {setup,plus,today as officeToday} from './api/store/office.js'
import {ensure} from './api/store/retail.js'

export const SHOP_TYPES=[
 ['numerique','Produits numériques','Livres, fichiers, formations et licences.'],
 ['mode','Mode','Vêtements, chaussures et accessoires avec variantes.'],
 ['techzone','Matériel et Internet','Matériel informatique, abonnements, installations.'],
 ['location','Location','Véhicules, matériel événementiel, salles, décoration.'],
 ['resto','Restauration','Plats, menus, boissons, livraison ou retrait.'],
 ['autre','Autre boutique','Boutique généraliste, à configurer par son Admin.']
]
export const shopTypeLabel=code=>SHOP_TYPES.find(([k])=>k===code)?.[1]||'Boutique'

// ------------------------------------------------------------------
// Données de démonstration de la plateforme (simulation uniquement).
// Idempotent : ne sème qu'une fois, ne touche jamais aux produits ni
// à la gestion interne des boutiques, seulement leurs métadonnées.
// ------------------------------------------------------------------
// Améliorations 3 à 7 : données de démonstration ajoutées aussi aux
// anciennes données déjà ensemencées, sans doublon ni perte.
export const DEFAULT_TEMPLATES=[
 {title:'Renouvellement abonnement',text:'Bonjour, votre abonnement arrive à échéance. Vous pouvez renouveler depuis votre espace boutique, rubrique Abonnement, puis déclarer le paiement avec sa référence. Nous vérifierons avant activation. Merci.'},
 {title:'Publicité en cours de validation',text:'Bonjour, votre publicité est bien reçue et en cours de validation. Nous vous répondrons ici dès la décision prise. Merci de votre patience.'},
 {title:'Demande de précision',text:'Bonjour, pour vous aider au mieux, pouvez-vous préciser votre question et, si besoin, joindre une capture ? Merci.'}]
export const REFUSAL_REASONS=['Visuel illisible ou incomplet','Texte non conforme aux règles du marché','Prix ou promotion trompeur','Emplacement déjà réservé sur la période','Autre motif (préciser dans le journal)']
function seedExtras(d,o){
 const t=officeToday(d),id=()=>crypto.randomUUID()
 if(!o.templates.length)o.templates=DEFAULT_TEMPLATES.map(x=>({id:id(),...x}))
 if(!o.security.sessions.length)o.security.sessions=[
  {id:id(),label:'Ce téléphone (simulation)',agent:'Navigateur de démonstration',at:new Date().toISOString(),last:new Date().toISOString(),current:true,revoked:false},
  {id:id(),label:'Ordinateur du bureau (simulation)',agent:'Navigateur de démonstration',at:new Date(Date.now()-86400000).toISOString(),last:new Date(Date.now()-3600000).toISOString(),current:false,revoked:false},
  {id:id(),label:'Ancienne tablette (simulation)',agent:'Navigateur de démonstration',at:new Date(Date.now()-20*86400000).toISOString(),last:new Date(Date.now()-20*86400000).toISOString(),current:false,revoked:false}]
 if(!o.security.alerts.length)o.security.alerts=[
  {id:id(),at:new Date(Date.now()-3600000).toISOString(),text:'Connexion Superadmin depuis l’ordinateur du bureau (simulation).',read:false},
  {id:id(),at:new Date(Date.now()-20*86400000).toISOString(),text:'Connexion depuis un nouvel appareil : ancienne tablette (simulation).',read:true}]
 if(!o.ads.some(x=>x.status==='Refusée'))o.ads.push({id:id(),sid:'mode',title:'Ancienne promo Mode boutique (démo)',place:'Sous le catalogue',
  start:plus(t,-30),end:plus(t,-16),rate:0,status:'Refusée',active:false,media:'',views:0,clicks:0,reason:'Visuel illisible ou incomplet',
  history:[{at:new Date(Date.now()-30*86400000).toISOString(),action:'Refusée',reason:'Visuel illisible ou incomplet',rate:0,by:'superadmin@demo.invalid'}]})
 const overdue=o.bills.find(x=>x.status==='À payer'&&x.due<t)
 if(overdue&&!o.reminders.some(x=>x.bill===overdue.id))o.reminders.push({id:id(),bill:overdue.id,sid:overdue.sid,shop:overdue.shop,
  no:overdue.no,amount:overdue.amount,at:new Date(Date.now()-86400000).toISOString(),by:'superadmin@demo.invalid',
  channel:'Simulation — aucun envoi réel',text:'Relance de démonstration pour la facture '+overdue.no+' (aucun envoi réel).'})
}
export function seedPlatform(d){
 const o=setup(d)
 if(o.seeded){seedExtras(d,o);return d}
 if(!Array.isArray(d.shops))d.shops=[]
 if(!Array.isArray(d.requests))d.requests=[]
 // Ré-ensemencement après perte du drapeau seeded (anciennes données
 // partielles) : ne jamais dupliquer demandes, factures, paiements,
 // publicités, tickets ni personnel déjà présents.
 const has=(list,pred)=>list.some(pred)
 const t=officeToday(d),id=()=>crypto.randomUUID()
 const meta={
  numerique:{plan:'Business',period:'Mensuel',expiry:plus(t,5),grace:7,trial:false,joined:plus(t,-120),lastActivity:t,adminEmail:'admin.kanto@demo.invalid'},
  location:{plan:'Premium',period:'Annuel',expiry:plus(t,200),grace:7,trial:false,joined:plus(t,-90),lastActivity:plus(t,-2),adminEmail:'admin.location@demo.invalid'},
  mode:{plan:'Starter',period:'Mensuel',expiry:plus(t,25),grace:3,trial:false,joined:plus(t,-60),lastActivity:plus(t,-45),adminEmail:'admin.mode@demo.invalid'},
  techzone:{plan:'Premium',period:'Mensuel',expiry:plus(t,-2),grace:7,trial:false,joined:plus(t,-300),lastActivity:t,adminEmail:'admin.techzone@demo.invalid'},
  resto:{plan:'Business',period:'Mensuel',expiry:plus(t,12),grace:7,trial:false,joined:plus(t,-30),lastActivity:plus(t,-1),adminEmail:'admin.resto@demo.invalid'}
 }
 for(const s of d.shops){
  s.shopType=s.id
  Object.assign(s,meta[s.id]||{plan:'Starter',period:'Mensuel',expiry:plus(t,30),grace:7,trial:false,joined:t,lastActivity:t})
  s.phone=s.phone||'—';s.address=s.address||s.town
 }
 // Une boutique suspendue de démonstration, sans produit : invisible
 // côté client, visible seulement dans le répertoire Superadmin.
 if(!d.shops.some(s=>s.id==='suspendue')){
  const s={id:'suspendue',owner:'demo_admin',name:'Atelier Suspendu (démo)',town:'Antsirabe',
   plan:'Starter',period:'Mensuel',active:false,archived:false,expiry:plus(t,-10),grace:3,trial:false,
   joined:plus(t,-150),lastActivity:plus(t,-40),adminEmail:'admin.suspendu@demo.invalid',
   phone:'—',address:'Antsirabe',shopType:'autre',
   members:[],products:[],log:[],contacts:[],tasks:[],sessions:[],counts:[],batches:[],orders:[],dealers:[],audit:[]}
  ensure(s);d.shops.push(s)
 }
 // Tarifs de démonstration, étiquetés simulation dans l'interface.
 const prices={Starter:[15000,150000,14,2000],Business:[30000,300000,0,10000],Premium:[50000,500000,0,50000]}
 for(const p of o.offers){
  const [monthly,yearly,trial,storageMB]=prices[p.name]||[20000,200000,0,5000]
  Object.assign(p,{monthly,yearly,trial,storageMB})
 }
 Object.assign(o.config,{support:'assistance@demo.invalid',
  instructions:'Coordonnées de règlement de démonstration (simulation) : aucun paiement réel.',
  terms:'Conditions de démonstration (simulation).',privacy:'Confidentialité de démonstration (simulation).'})
 if(!has(o.profiles,x=>x.email==='superadmin@demo.invalid'))o.profiles.push({email:'superadmin@demo.invalid',name:'Superadmin (simulation)',phone:'',lang:'Français'})
 let billSeq=o.bills.length
 const bill=(sid,shop,plan,amount,due,status,paid)=>({id:id(),sid,shop,issuer:'TECHBOUTIQUE',
  contact:o.config.support,no:'TB-DEMO-'+String(++billSeq).padStart(4,'0'),
  date:plus(due,-7),due,plan,period:'Mensuel',amount,base:amount,promo:'',status,...(paid?{paid}:{})})
 const bKanto=bill('numerique','Kanto Digital','Business',30000,plus(t,3),'À payer')
 const bTech=bill('techzone','TECHZONE','Premium',50000,plus(t,-4),'À payer')
 const bResto=bill('resto','Saveurs Mada','Business',30000,plus(t,-20),'Payée',plus(t,-23))
 const bMode=bill('mode','Mode boutique','Starter',15000,plus(t,-15),'Payée',plus(t,-18))
 for(const b of [bKanto,bTech,bResto,bMode])if(!has(o.bills,x=>x.no===b.no||(x.sid===b.sid&&x.status===b.status&&x.amount===b.amount&&x.due===b.due)))o.bills.push(b)
 o.payments.push(
  {id:id(),sid:'numerique',bill:bKanto.id,no:bKanto.no,amount:30000,channel:'MVola',ref:'DEMO-KANTO-1',status:'En attente',date:t,by:'admin.kanto@demo.invalid'},
  {id:id(),sid:'resto',bill:bResto.id,no:bResto.no,amount:30000,channel:'MVola',ref:'DEMO-RESTO-1',status:'Validé',date:plus(t,-23),by:'admin.resto@demo.invalid',checked:plus(t,-23),agent:'superadmin@demo.invalid'},
  {id:id(),sid:'mode',bill:bMode.id,no:bMode.no,amount:15000,channel:'Orange Money',ref:'DEMO-MODE-1',status:'Validé',date:plus(t,-18),by:'admin.mode@demo.invalid',checked:plus(t,-18),agent:'superadmin@demo.invalid'})
 d.requests.push(
  {id:id(),user:'demo_demande_1',email:'boulangerie@demo.invalid',name:'Boulangerie Tsara (démo)',town:'Fianarantsoa',plan:'Starter',period:'Mensuel',status:'En attente',date:plus(t,-1),detail:'Pains et viennoiseries, retrait en boutique.'},
  {id:id(),user:'demo_demande_2',email:'librairie@demo.invalid',name:'Librairie Lumière (démo)',town:'Antananarivo',plan:'Business',period:'Annuel',status:'En attente',date:t,detail:'Livres et papeterie, livraison en ville.'},
  {id:id(),user:'demo_demande_3',email:'pharmacie@demo.invalid',name:'Parapharmacie Démo',town:'Mahajanga',plan:'Starter',period:'Mensuel',status:'À compléter',date:plus(t,-3),detail:'Produits de soin.',reason:'Précisez votre ville de livraison.'})
 o.ads.push(
  {id:id(),sid:'mode',title:'Soldes Mode boutique (démo)',place:'En tête du marché',start:t,end:plus(t,14),rate:0,status:'En attente',active:false,media:'',views:0,clicks:0,reason:''},
  {id:id(),sid:'techzone',title:'Internet illimité TECHZONE (démo)',place:'En tête du marché',start:plus(t,-10),end:plus(t,20),rate:50000,status:'Validée',active:true,media:'',views:1240,clicks:87,reason:''},
  {id:id(),sid:'resto',title:'Menu du jour Saveurs Mada (démo)',place:'Sous le catalogue',start:plus(t,7),end:plus(t,21),rate:20000,status:'Validée',active:true,media:'',views:0,clicks:0,reason:''})
 o.promos.push({id:id(),title:'Bienvenue −20 % (démo)',start:plus(t,-5),end:plus(t,25),plan:'Business',discount:20,active:true})
 o.notes.push({id:id(),title:'Bienvenue sur TECHBOUTIQUE (démo)',start:plus(t,-5),end:plus(t,25),kind:'Information',text:'Annonce de démonstration affichée aux boutiques.',targets:[],active:true})
 const ticket=(sid,title,priority,kind,status,age,text)=>({id:id(),sid,title,priority,kind,status,agent:'',
  messages:[{at:new Date(Date.now()-age*86400000).toISOString(),text,side:'Boutique'}]})
 o.tickets.push(
  ticket('techzone','Question sur le renouvellement (démo)','Urgente','Assistance','Ouvert',0,'Notre abonnement arrive à échéance, comment renouveler ?'),
  ticket('mode','Publicité en attente (démo)','Haute','Assistance','Ouvert',1,'Notre publicité attend validation.'),
  ticket('resto','Merci pour l’aide (démo)','Normale','Assistance','En cours',2,'Question sur les horaires de service.'))
 o.team.push(
  {id:id(),email:'assistance@demo.invalid',job:'Agent d’assistance',rights:[11],active:true},
  {id:id(),email:'comptable@demo.invalid',job:'Comptable',rights:[6,7,12],active:true})
 o.history.push(
  {id:id(),sid:'resto',action:'Ouverture',date:plus(t,-30),plan:'Business',period:'Mensuel',expiry:plus(t,12),active:true,by:'superadmin@demo.invalid',reason:'Démonstration'},
  {id:id(),sid:'suspendue',action:'Suspendre',date:plus(t,-40),plan:'Starter',period:'Mensuel',expiry:plus(t,-10),active:false,by:'superadmin@demo.invalid',reason:'Démonstration : boutique suspendue'})
 o.audit.push(
  {id:id(),op:'create',email:'superadmin@demo.invalid',at:new Date(Date.now()-30*86400000).toISOString(),target:'Saveurs Mada',reason:'Démonstration'},
  {id:id(),op:'verify',email:'superadmin@demo.invalid',at:new Date(Date.now()-23*86400000).toISOString(),target:bResto.no+' · Validé',reason:'Démonstration'})
 o.releases.push({id:id(),version:o.config.version,text:'Version de démonstration de la plateforme.',date:plus(t,-7)})
 // Déduplication finale par clé naturelle, quelle que soit la
 // provenance (ré-ensemencement, migration rejouée, fusion d'onglets).
 const dedupe=(list,key)=>{const seen=new Set();return list.filter(x=>{const k=key(x);if(!k)return true;if(seen.has(k))return false;seen.add(k);return true})}
 d.requests=dedupe(d.requests,x=>x.email?x.email+'~'+x.name:x.id)
 o.bills=dedupe(o.bills,x=>x.no||x.id)
 o.payments=dedupe(o.payments,x=>x.ref||x.id)
 o.ads=dedupe(o.ads,x=>x.title?(x.sid||'')+'~'+x.title:x.id)
 o.tickets=dedupe(o.tickets,x=>x.title?(x.sid||'')+'~'+x.title:x.id)
 o.team=dedupe(o.team,x=>x.email||x.id)
 o.profiles=dedupe(o.profiles,x=>x.email||x.id)
 o.promos=dedupe(o.promos,x=>x.title||x.id)
 o.notes=dedupe(o.notes,x=>x.title||x.id)
 seedExtras(d,o)
 o.seeded=true
 return d
}

// ------------------------------------------------------------------
// Calculs du tableau de bord, à partir de la vue plateforme
// (officeView) : métadonnées et totaux seulement.
// ------------------------------------------------------------------
export const shopStatus=(x,t)=>x.archived?'Archivée':!x.active?'Suspendue':
 x.expiry&&x.expiry<t?(x.available?'Délai de grâce':'Expirée'):x.trial?'Essai':'Active'

const objs=a=>(Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object')
// Demandes canoniques : un doublon ancien (même e-mail + même nom)
// déjà traité ne doit plus réapparaître « en attente » dans le
// tableau de bord ni dans la file À traiter.
export function canonicalRequests(list){
 const rank=s=>s==='Acceptée'||s==='Refusée'?3:s==='À compléter'?2:1,byKey=new Map(),out=[]
 for(const x of objs(list)){
  const k=x.email&&x.name?String(x.email).toLowerCase()+'~'+String(x.name).toLowerCase():null
  if(!k){out.push(x);continue}
  const cur=byKey.get(k)
  if(!cur){byKey.set(k,x);out.push(x)}
  else if(rank(x.status)>rank(cur.status)){out[out.indexOf(cur)]=x;byKey.set(k,x)}
 }
 return out
}
const dat=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d/.test(x)?x:''
export function dashboard(v){
 const t=dat(v.today)||'2000-01-01',stores=objs(v.directory)
 const soon=stores.filter(x=>x.active&&!x.archived&&dat(x.expiry)&&x.expiry>=t&&x.expiry<=plus(t,7))
  .sort((a,b)=>String(a.expiry).localeCompare(String(b.expiry)))
 const overdue=objs(v.bills).filter(x=>x.status==='À payer'&&x.due<t)
 const unpaid=objs(v.bills).filter(x=>x.status==='À payer')
 const paid=objs(v.payments).filter(x=>x.status==='Validé')
 const sum=a=>a.reduce((n,x)=>n+(Number(x.amount)||0),0)
 // Totaux exacts fournis par la vue plafonnée, sinon calcul direct.
 const tot=v.totals&&typeof v.totals==='object'?v.totals:null
 // Cohérence file/tableau de bord : quand la liste fournie est
 // complète (non plafonnée), elle fait foi plutôt qu'un total
 // ancien ; les totaux ne servent que pour les listes plafonnées.
 const complete=(key,list)=>!tot?.listSizes||tot.listSizes[key]===list.length
 const reqs=canonicalRequests(v.requests),pays=objs(v.payments),ticks=objs(v.tickets),adsList=objs(v.ads),billsList=objs(v.bills)
 const pick=(key,list,totalValue,computed)=>tot&&!complete(key,list)?totalValue:computed
 return {
  total:stores.length,
  active:stores.filter(x=>shopStatus(x,t)==='Active'||shopStatus(x,t)==='Essai').length,
  suspended:stores.filter(x=>shopStatus(x,t)==='Suspendue').length,
  archived:stores.filter(x=>x.archived).length,
  grace:stores.filter(x=>shopStatus(x,t)==='Délai de grâce').length,
  expired:stores.filter(x=>shopStatus(x,t)==='Expirée').length,
  requests:pick('requests',objs(v.requests),tot?.requestsWaiting,reqs.filter(x=>x.status==='En attente').length),
  requestsIncomplete:pick('requests',objs(v.requests),tot?.requestsIncomplete,reqs.filter(x=>x.status==='À compléter').length),
  renewals7:soon,renewals7Count:soon.length,
  paymentsWaiting:pick('payments',pays,tot?.paymentsWaiting,pays.filter(x=>x.status==='En attente').length),
  ticketsOpen:pick('tickets',ticks,tot?.ticketsOpen,ticks.filter(x=>x.status==='Ouvert').length),
  ticketsInProgress:pick('tickets',ticks,tot?.ticketsInProgress,ticks.filter(x=>x.status==='En cours').length),
  ticketsUrgent:pick('tickets',ticks,tot?.ticketsUrgent,ticks.filter(x=>['Ouvert','En cours'].includes(x.status)&&x.priority==='Urgente').length),
  adsWaiting:pick('ads',adsList,tot?.adsWaiting,adsList.filter(x=>x.status==='En attente').length),
  billsOverdue:pick('bills',billsList,tot?.billsOverdue,overdue.length),billsOverdueAmount:pick('bills',billsList,tot?.billsOverdueAmount,sum(overdue)),
  unpaidCount:pick('bills',billsList,tot?.unpaidCount,unpaid.length),unpaidAmount:pick('bills',billsList,tot?.unpaidAmount,sum(unpaid)),
  revenueMonth:pick('payments',pays,tot?.revenueMonth,sum(paid.filter(x=>(x.checked||'').startsWith(t.slice(0,7))))),
  revenueYear:pick('payments',pays,tot?.revenueYear,sum(paid.filter(x=>(x.checked||'').startsWith(t.slice(0,4))))),
  revenueTotal:pick('payments',pays,tot?.revenueTotal,sum(paid)),
  byType:SHOP_TYPES.map(([code,label])=>[code,label,stores.filter(x=>(x.shopType||'autre')===code).length])
   .filter(([, ,n])=>n>0),
  byPlan:[...new Set(stores.map(x=>x.plan))].map(p=>[p,stores.filter(x=>x.plan===p).length]),
  inactive:stores.filter(x=>x.active&&!x.archived&&dat(x.lastActivity)&&x.lastActivity<plus(t,-30))
   .sort((a,b)=>String(a.lastActivity).localeCompare(String(b.lastActivity))),
  adViews:objs(v.ads).reduce((n,x)=>n+(Number(x.views)||0),0),
  adClicks:objs(v.ads).reduce((n,x)=>n+(Number(x.clicks)||0),0)
 }
}

// File unique « À traiter », triée par urgence décroissante.
// Chaque élément sait vers quelle rubrique il mène.
export function todoQueue(v){
 const t=dat(v.today)||'2000-01-01',names=new Map(objs(v.directory).map(x=>[x.id,x.name])),name=id=>names.get(id)||'Plateforme'
 const items=[]
 for(const x of objs(v.tickets))if(['Ouvert','En cours'].includes(x.status))
  items.push({kind:'ticket',id:x.id,urgency:x.priority==='Urgente'?100:x.priority==='Haute'?80:50,
   title:'Ticket : '+String(x.title||'Sans titre'),detail:name(x.sid)+' · priorité '+String(x.priority||'Normale').toLowerCase(),nav:'Assistance'})
 for(const x of objs(v.bills))if(x.status==='À payer'&&x.due<t)
  items.push({kind:'bill',id:x.id,urgency:90,title:'Facture échue '+x.no,
   detail:x.shop+' · échéance dépassée',nav:'Facturation'})
 for(const x of objs(v.payments))if(x.status==='En attente')
  items.push({kind:'payment',id:x.id,urgency:85,title:'Paiement à vérifier '+x.no,
   detail:name(x.sid)+' · '+x.channel+' · réf. '+x.ref,nav:'Paiements'})
 for(const x of canonicalRequests(v.requests))if(x.status==='En attente')
  items.push({kind:'request',id:x.id,urgency:75,title:'Demande de boutique : '+x.name,
   detail:x.town+' · forfait '+x.plan,nav:'Demandes'})
 for(const x of objs(v.ads))if(x.status==='En attente')
  items.push({kind:'ad',id:x.id,urgency:60,title:'Publicité à valider : '+x.title,
   detail:name(x.sid)+' · '+x.place,nav:'Publicités'})
 for(const x of objs(v.directory)){
  if(x.active&&!x.archived&&x.expiry&&x.expiry<t&&x.available)
   items.push({kind:'renewal',id:x.id,urgency:88,title:'Renouvellement urgent : '+x.name,
    detail:'Délai de grâce en cours',nav:'Abonnements'})
  else if(x.active&&!x.archived&&x.expiry&&x.expiry>=t&&x.expiry<=plus(t,7))
   items.push({kind:'renewal',id:x.id,urgency:55,title:'Échéance proche : '+x.name,
    detail:'Fin le '+String(x.expiry||'').split('-').reverse().join('/'),nav:'Abonnements'})
  if(!x.archived&&!x.assigned&&!x.adminEmail)
   items.push({kind:'admin',id:x.id,urgency:65,title:'Admin à désigner : '+x.name,
    detail:x.town,nav:'Administrateurs'})
 }
 return items.sort((a,b)=>b.urgency-a.urgency||String(a.title).localeCompare(String(b.title)))
}

// Recherche globale : boutiques, Admins, demandes, tickets, publicités,
// factures. Métadonnées seulement.
export function searchPlatform(v,q){
 const needle=String(q||'').trim().toLowerCase()
 if(!needle)return []
 const hit=(...parts)=>parts.filter(x=>typeof x==='string'||typeof x==='number').join(' ').toLowerCase().includes(needle)
 const out=[]
 for(const x of objs(v.directory)){
  if(hit(x.name,x.town,x.plan,shopTypeLabel(x.shopType)))
   out.push({kind:'Boutique',title:x.name,detail:[x.town,shopTypeLabel(x.shopType),x.plan].join(' · '),nav:'Boutiques',query:x.name})
  if(x.adminEmail&&hit(x.adminEmail))
   out.push({kind:'Admin boutique',title:x.adminEmail,detail:x.name,nav:'Administrateurs',query:x.name})
 }
 if(out.length>=30)return out.slice(0,30)
 for(const x of objs(v.requests))if(hit(x.name,x.email,x.town))
  out.push({kind:'Demande',title:x.name,detail:x.status+' · '+x.town,nav:'Demandes',query:x.name})
 if(out.length>=30)return out.slice(0,30)
 for(const x of objs(v.tickets))if(hit(x.title,x.kind,x.priority))
  out.push({kind:'Ticket',title:x.title,detail:String(x.status||'')+' · priorité '+String(x.priority||'Normale').toLowerCase(),nav:'Assistance',query:x.title})
 if(out.length>=30)return out.slice(0,30)
 for(const x of objs(v.ads))if(hit(x.title,x.place))
  out.push({kind:'Publicité',title:x.title,detail:x.status+' · '+x.place,nav:'Publicités',query:x.title})
 if(out.length>=30)return out.slice(0,30)
 for(const x of objs(v.bills))if(hit(x.no,x.shop))
  out.push({kind:'Facture',title:x.no,detail:x.shop+' · '+x.status,nav:'Facturation',query:x.no})
 if(out.length>=30)return out.slice(0,30)
 for(const x of objs(v.team))if(hit(x.email,x.job))
  out.push({kind:'Personnel plateforme',title:x.email,detail:x.job,nav:'Personnel',query:x.email})
 return out.slice(0,30)
}

// Journal lisible en français simple.
const AUDIT_LABELS={create:'Boutique créée',acceptAdmin:'Admin entré en fonction',
 editStore:'Fiche boutique modifiée',lifecycle:'Statut de boutique changé',
 assignAdmin:'Admin désigné',review:'Demande de boutique décidée',
 clarify:'Complément demandé à une boutique',complete:'Complément reçu d’une boutique',
 platform:'Abonnement boutique modifié',extend:'Abonnement prolongé',offer:'Forfait modifié',
 channels:'Moyens de paiement plateforme modifiés',bill:'Facture émise',voidBill:'Facture annulée',
 submitPay:'Paiement déclaré par une boutique',pay:'Paiement saisi',verify:'Paiement vérifié',
 campaign:'Publicité créée',submitAd:'Publicité soumise par une boutique',moderate:'Publicité modérée',
 promo:'Promotion modifiée',note:'Annonce modifiée',reply:'Réponse assistance',
 answer:'Réponse d’une boutique',ask:'Ticket ouvert',staff:'Personnel plateforme modifié',
 block:'Agent bloqué ou débloqué',profile:'Profil modifié',config:'Paramètres modifiés',
 backup:'Sauvegarde créée',restore:'Sauvegarde restaurée',release:'Version annoncée',
 remind:'Relance impayé préparée',bulkRemind:'Relances impayés en lot',bulkExtend:'Prolongation en lot',
 bulkSuspend:'Suspension en lot',template:'Modèle de réponse modifié',adPricing:'Prix des emplacements publicitaires',
 renewAd:'Publicité renouvelée',revokeSession:'Session modifiée',loginAlerts:'Alertes de connexion modifiées',
 mfaSim:'Double authentification (simulation)'}
export const auditLabel=op=>AUDIT_LABELS[op]||op

// ------------------------------------------------------------------
// Améliorations 3 à 7 : calculs purs, métadonnées seulement.
// ------------------------------------------------------------------
export function renewalForecast(v,months=6){
 const t=dat(v.today)||'2000-01-01',offers=new Map(objs(v.offers).map(o=>[o.name,o])),out=[]
 for(let i=0;i<months;i++){
  const base=new Date(Date.UTC(+t.slice(0,4),+t.slice(5,7)-1+i,1)),key=base.toISOString().slice(0,7)
  const due=objs(v.directory).filter(x=>!x.archived&&dat(x.expiry)&&x.expiry.startsWith(key))
  const amount=due.reduce((n,x)=>{const o=offers.get(x.plan);return n+(Number(x.period==='Annuel'?o?.yearly:o?.monthly)||0)},0)
  out.push({month:key,label:base.toLocaleDateString('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'}),
   count:due.length,amount,shops:due.map(x=>x.name)})
 }
 return out
}
export function atRiskShops(v){
 const t=dat(v.today)||'2000-01-01',overdue=new Set(objs(v.bills).filter(x=>x.status==='À payer'&&x.due<t).map(x=>x.sid))
 const out=[]
 for(const x of objs(v.directory)){
  if(x.archived)continue
  const reasons=[];let score=0
  if(overdue.has(x.id)){reasons.push('facture échue');score+=40}
  const st=shopStatus(x,t)
  if(st==='Expirée'){reasons.push('abonnement expiré');score+=40}
  else if(st==='Délai de grâce'){reasons.push('délai de grâce en cours');score+=35}
  else if(dat(x.expiry)&&x.expiry>=t&&x.expiry<=plus(t,14)){reasons.push('échéance sous 14 jours');score+=20}
  if(dat(x.lastActivity)&&x.lastActivity<plus(t,-30)){reasons.push('inactive depuis plus de 30 jours');score+=15}
  if(st==='Suspendue'){reasons.push('suspendue');score+=10}
  if(score)out.push({id:x.id,name:x.name,plan:x.plan,expiry:x.expiry,status:st,score,reasons})
 }
 return out.sort((a,b)=>b.score-a.score||String(a.expiry).localeCompare(String(b.expiry)))
}
export const reminderText=(b,shop)=>'Bonjour '+(shop||b.shop||'')+', votre facture '+b.no+' de '+
 (Number(b.amount)||0).toLocaleString('fr-FR')+' Ar arrive à échéance le '+
 String(b.due||'').split('-').reverse().join('/')+
 '. Merci de régler depuis votre espace boutique ou de nous contacter. — TECHBOUTIQUE (simulation, aucun envoi réel)'
export function adReport(v){
 const names=new Map(objs(v.directory).map(x=>[x.id,x.name])),byShop=new Map()
 for(const x of objs(v.ads)){
  const cur=byShop.get(x.sid)||{sid:x.sid,shop:names.get(x.sid)||'Plateforme',ads:0,views:0,clicks:0,rate:0,refused:0}
  cur.ads++;cur.views+=Number(x.views)||0;cur.clicks+=Number(x.clicks)||0
  if(x.status==='Validée')cur.rate+=Number(x.rate)||0
  if(x.status==='Refusée')cur.refused++
  byShop.set(x.sid,cur)
 }
 return [...byShop.values()].map(x=>({...x,ctr:x.views?Math.round(x.clicks/x.views*1000)/10:0}))
  .sort((a,b)=>b.views-a.views)
}
export const adDuration=x=>dat(x.start)&&dat(x.end)?
 Math.max(0,Math.round((Date.parse(x.end)-Date.parse(x.start))/86400000)+1):0
export function ticketDelay(x,nowMs=Date.now()){
 const msgs=objs(x.messages).filter(m=>m.at),first=msgs[0]
 if(!first)return {waitingHours:0,firstResponseHours:null}
 const start=Date.parse(first.at),reply=msgs.find(m=>m.side!=='Boutique')
 return {waitingHours:Math.max(0,Math.round((nowMs-start)/360000)/10),
  firstResponseHours:reply?Math.max(0,Math.round((Date.parse(reply.at)-start)/360000)/10):null}
}
export function ticketHistoryByShop(v){
 const names=new Map(objs(v.directory).map(x=>[x.id,x.name])),by=new Map()
 for(const x of objs(v.tickets)){
  const cur=by.get(x.sid)||{sid:x.sid,shop:names.get(x.sid)||'Plateforme',total:0,open:0,inProgress:0,resolved:0,urgent:0,lastAt:'',lastTitle:'',lastStatus:''}
  cur.total++;if(x.status==='Ouvert')cur.open++;if(x.status==='En cours')cur.inProgress++
  if(['Résolu','Fermé'].includes(x.status))cur.resolved++
  if(x.priority==='Urgente'&&['Ouvert','En cours'].includes(x.status))cur.urgent++
  const lastAt=objs(x.messages).map(m=>String(m.at||'')).sort().at(-1)||''
  if(lastAt>=cur.lastAt){cur.lastAt=lastAt;cur.lastTitle=String(x.title||'');cur.lastStatus=String(x.status||'')}
  by.set(x.sid,cur)
 }
 return [...by.values()].sort((a,b)=>b.open-a.open||b.total-a.total)
}
export const billsCsvRows=v=>[['Facture','Boutique','Forfait','Période','Émise le','Échéance','Montant Ar','Statut'],
 ...objs(v.bills).map(x=>[x.no,x.shop,x.plan,x.period,x.date,x.due,x.amount,x.status])]
export const paymentsCsvRows=v=>{const names=new Map(objs(v.directory).map(x=>[x.id,x.name]))
 return [['Date','Boutique','Facture','Moyen','Montant Ar','Référence','Statut','Vérification'],
 ...objs(v.payments).map(x=>[x.date,names.get(x.sid)||x.sid,x.no,x.channel,x.amount,x.ref,x.status,x.checked||''])]}
export const auditCsvRows=v=>[['Date','Compte','Opération','Cible','Motif'],
 ...objs(v.audit).map(x=>[x.at,x.email,auditLabel(x.op),x.target,x.reason])]
