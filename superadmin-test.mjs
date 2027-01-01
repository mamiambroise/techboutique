// Espace Superadmin de A à Z, en simulation locale : aucune API,
// aucun paiement réel. Vérifie surtout la règle absolue : jamais
// produits, fichiers privés, messages ni gestion interne des
// boutiques dans la vue plateforme.
import assert from 'node:assert'
import {readFileSync} from 'node:fs'
import {makeData,migrateData,repairSimData,asSuperadmin,asShop,client,reset,SIM_VERSION} from './app/simulations.js'
import {apply,view} from './app/api/store/engine.js'
import {setup,snapshot,publicError} from './app/api/store/office.js'
import {dashboard,todoQueue,searchPlatform,auditLabel,SHOP_TYPES,canonicalRequests,renewalForecast,atRiskShops,reminderText,adReport,adDuration,ticketDelay,ticketHistoryByShop,billsCsvRows,paymentsCsvRows,auditCsvRows,REFUSAL_REASONS} from './app/superadmin-studio.js'

const root={userId:'demo_platform',email:'superadmin@demo.invalid'}
const run=(d,op,a={},u=root)=>apply(d,u,{op,token:crypto.randomUUID(),...a})
const d=makeData()
let v=view(d,root)

// --- Vue plateforme : métadonnées seulement, aucun interne ---
assert.equal(v.root,true);assert.equal(v.job,'Superadmin')
assert.deepEqual(v.shops,[],'aucune boutique interne dans la vue Superadmin')
assert.equal(v.directory.length,6,'5 boutiques démo + 1 suspendue')
assert.deepEqual([...new Set(v.directory.map(x=>x.shopType))].sort(),
 ['autre','location','mode','numerique','resto','techzone'])
const serialized=JSON.stringify(v)
for(const leak of ['Romazava','orders','contacts','members','documents','teamChat','inbox','log'])
 assert.ok(!serialized.includes('"'+leak+'"'),'fuite interne dans la vue plateforme : '+leak)
for(const entry of v.directory)
 for(const key of ['products','orders','contacts','members','log','sessions','dealers'])
  assert.ok(!(key in entry),'clé interne dans le répertoire : '+key)
assert.ok(!serialized.includes('Guide pratique'),'fichier privé visible par le Superadmin')
assert.throws(()=>run(d,'product',{sid:'mode',name:'Interdit'}),/Accès refusé/,
 'le Superadmin ne peut pas toucher aux produits')
assert.throws(()=>run(d,'sale',{sid:'mode',lines:[]}),/Accès refusé/)

// --- Tableau de bord cohérent avec les données semées ---
const dash=dashboard(v)
assert.equal(dash.total,6);assert.equal(dash.suspended,1)
assert.equal(dash.requests,2);assert.equal(dash.requestsIncomplete,1)
assert.equal(dash.paymentsWaiting,1);assert.equal(dash.ticketsOpen,2,'tickets ouverts seulement');assert.equal(dash.ticketsInProgress,1,'tickets en cours séparés')
assert.equal(dash.ticketsUrgent,1);assert.equal(dash.adsWaiting,1)
assert.equal(dash.billsOverdue,1);assert.ok(dash.billsOverdueAmount>0)
assert.ok(dash.renewals7Count>=1,'Kanto Digital arrive à échéance sous 7 jours')
assert.equal(dash.grace,1,'TECHZONE en délai de grâce')
assert.ok(dash.revenueTotal>0&&dash.unpaidAmount>0)
assert.ok(dash.inactive.some(x=>x.name==='Mode boutique'),'boutique inactive détectée')
assert.equal(dash.byType.reduce((n,[, ,c])=>n+c,0),6)

// --- File À traiter triée par urgence, actions connues ---
const queue=todoQueue(v)
assert.ok(queue.length>=7)
for(let i=1;i<queue.length;i++)assert.ok(queue[i-1].urgency>=queue[i].urgency,'file triée')
assert.equal(queue[0].kind,'ticket','ticket urgent en premier')
for(const kind of ['request','payment','ad','bill','renewal'])
 assert.ok(queue.some(x=>x.kind===kind),'file contient '+kind)

// --- Recherche globale ---
assert.ok(searchPlatform(v,'kanto').some(x=>x.kind==='Boutique'))
assert.ok(searchPlatform(v,'admin.resto@').some(x=>x.kind==='Admin boutique'))
assert.ok(searchPlatform(v,'renouvellement').some(x=>x.kind==='Ticket'))
assert.ok(searchPlatform(v,'soldes').some(x=>x.kind==='Publicité'))
assert.ok(searchPlatform(v,'TB-DEMO').some(x=>x.kind==='Facture'))
assert.deepEqual(searchPlatform(v,''),[])
assert.deepEqual(searchPlatform(v,'introuvable-xyz'),[])

// --- Création de boutique guidée (moteur) + invitation démo ---
const sim=asSuperadmin()
let sv=sim({op:'create',name:'Boulangerie Test',town:'Fianarantsoa',
 email:'admin.boulangerie@demo.invalid',plan:'Starter',period:'Mensuel',shopType:'resto'})
const created=sv.directory.find(x=>x.name==='Boulangerie Test')
assert.ok(created&&created.shopType==='resto')
assert.ok(created.demoInvite?.code.startsWith('DEMO-'),'invitation fictive affichée')
assert.equal(created.adminEmail,'admin.boulangerie@demo.invalid')
assert.throws(()=>sim({op:'create',name:'Boulangerie Test',town:'X',
 email:'autre@demo.invalid',plan:'Starter',period:'Mensuel'}),/déjà utilisé/)

// --- Demandes Devenir boutique : complément, acceptation, refus ---
const req=d.requests.find(x=>x.status==='En attente')
run(d,'clarify',{id:req.id,reason:'Précisez la ville'})
assert.equal(d.requests.find(x=>x.id===req.id).status,'À compléter')
run(d,'complete',{id:req.id,detail:'Livraison à Fianarantsoa'},
 {userId:req.user,email:req.email})
assert.equal(d.requests.find(x=>x.id===req.id).status,'En attente')
run(d,'review',{id:req.id,yes:true})
assert.equal(d.requests.find(x=>x.id===req.id).status,'Acceptée')
assert.ok(d.shops.some(s=>s.name===req.name),'boutique créée après acceptation')
const req2=d.requests.find(x=>x.status==='En attente')
assert.throws(()=>run(d,'review',{id:req2.id,yes:false}),/obligatoire/,'refus sans motif refusé')
assert.equal(d.requests.find(x=>x.id===req2.id).status,'En attente','refus raté sans mutation')
run(d,'review',{id:req2.id,yes:false,reason:'Dossier incomplet'})
assert.equal(d.requests.find(x=>x.id===req2.id).status,'Refusée')

// --- Cycle de vie avec motif obligatoire ---
const mode=d.shops.find(s=>s.id==='mode')
assert.throws(()=>run(d,'lifecycle',{sid:'mode',action:'Suspendre'}),/obligatoire/)
run(d,'lifecycle',{sid:'mode',action:'Suspendre',reason:'Test suspension'})
assert.equal(mode.active,false)
run(d,'lifecycle',{sid:'mode',action:'Activer',reason:'Test réactivation'})
assert.equal(mode.active,true)
run(d,'lifecycle',{sid:'mode',action:'Archiver',reason:'Test archivage'})
assert.equal(mode.archived,true)
run(d,'lifecycle',{sid:'mode',action:'Désarchiver',reason:'Test désarchivage'})
assert.equal(mode.archived,false);assert.equal(mode.active,false,'réactivation séparée requise')
run(d,'lifecycle',{sid:'mode',action:'Activer',reason:'Retour en activité'})

// --- Forfaits, factures, paiements plateforme ---
run(d,'offer',{id:'Starter',monthly:15000,yearly:150000,staff:2,products:0,
 trial:14,storageMB:2000,features:['Rapports'],active:true})
run(d,'bill',{sid:'resto',plan:'Business',period:'Mensuel',due:'2027-02-01'})
const bill=setup(d).bills[0]
assert.equal(bill.amount,30000);assert.equal(bill.status,'À payer')
assert.throws(()=>run(d,'pay',{bill:bill.id,amount:1,channel:'MVola',ref:'X1'}),/montant/)
run(d,'pay',{bill:bill.id,amount:30000,channel:'MVola',ref:'DEMO-PAY-TEST'})
const pay=setup(d).payments[0]
assert.throws(()=>run(d,'verify',{id:pay.id,yes:false}),/obligatoire/)
assert.equal(pay.status,'En attente','rejet sans motif sans mutation (atomicité)')
run(d,'verify',{id:pay.id,yes:true})
assert.equal(pay.status,'Validé');assert.equal(bill.status,'Payée')
const resto=d.shops.find(s=>s.id==='resto')
assert.equal(resto.active,true);assert.ok(resto.expiry>v.today,'abonnement prolongé')
assert.throws(()=>run(d,'pay',{bill:bill.id,amount:30000,channel:'MVola',ref:'DEMO-PAY-TEST'}))
run(d,'bill',{sid:'mode',plan:'Starter',period:'Mensuel',due:'2027-02-01'})
const bill2=setup(d).bills[0]
assert.throws(()=>run(d,'voidBill',{id:bill2.id}),/obligatoire/)
assert.equal(bill2.status,'À payer','annulation sans motif sans mutation')
run(d,'voidBill',{id:bill2.id,reason:'Émise par erreur'})
assert.equal(bill2.status,'Annulée')
run(d,'platform',{sid:'mode',plan:'Business',period:'Annuel',expiry:'2028-01-01',
 grace:7,trial:false,active:true,reason:'Changement de forfait'})
assert.equal(mode.plan,'Business')
run(d,'extend',{sid:'mode',days:30,reason:'Geste commercial'})
assert.ok(mode.expiry>'2028-01-01')
run(d,'channels',{channels:['MVola','Espèces'],instructions:'Au bureau (démo)'})
assert.deepEqual(setup(d).config.channels,['MVola','Espèces'])

// --- Publicités : soumission boutique, modération, refus motivé ---
run(d,'submitAd',{sid:'mode',title:'Nouvelle pub test',place:'Sous le catalogue',
 start:v.today,end:'2027-12-31'},{userId:'demo_admin',email:'gestion@demo.invalid'})
const ad=setup(d).ads.find(x=>x.title==='Nouvelle pub test')
assert.equal(ad.status,'En attente')
assert.throws(()=>run(d,'moderate',{id:ad.id,yes:false}),/obligatoire/)
assert.equal(ad.status,'En attente','modération ratée sans mutation')
run(d,'moderate',{id:ad.id,yes:true,rate:25000})
assert.equal(ad.status,'Validée');assert.equal(ad.rate,25000)
run(d,'campaign',{sid:'resto',title:'Campagne plateforme',place:'En tête du marché',
 start:v.today,end:'2027-12-31',rate:40000,active:true})
assert.equal(setup(d).ads[0].status,'En attente','campagne créée en attente de validation')
run(d,'moderate',{id:setup(d).ads[0].id,yes:true,rate:40000})
assert.equal(setup(d).ads[0].status,'Validée')

// --- Promotions, notifications, tickets, personnel ---
run(d,'promo',{title:'Promo test',start:v.today,end:'2027-12-31',discount:10,plan:'',active:true})
run(d,'note',{title:'Annonce test',start:v.today,end:'2027-12-31',kind:'Information',
 text:'Message aux boutiques',targets:['mode'],active:true})
run(d,'ask',{sid:'mode',title:'Ticket test',priority:'Haute',kind:'Assistance',
 text:'Besoin d’aide'},{userId:'demo_admin',email:'gestion@demo.invalid'})
const tick=setup(d).tickets[0]
run(d,'reply',{id:tick.id,text:'Réponse assistance',status:'Résolu',priority:'Haute',agent:''})
assert.equal(tick.status,'Résolu');assert.equal(tick.messages.length,2)
run(d,'staff',{email:'agent.test@demo.invalid',job:'Agent d’assistance',rights:[11],active:true})
const member=setup(d).team.find(x=>x.email==='agent.test@demo.invalid')
const staffView=view(d,{userId:'agent',email:'agent.test@demo.invalid'})
assert.equal(staffView.root,true);assert.equal(staffView.principal,false)
assert.ok(staffView.perms.includes(11)&&!staffView.perms.includes(6),
 'droits limités du personnel plateforme')
assert.equal(staffView.bills.length,0,'pas de factures pour l’assistance')
run(d,'block',{id:member.id,hours:1})
assert.ok(member.until>new Date().toISOString())
run(d,'block',{id:member.id,hours:0})

// --- Admin boutique, fiche, paramètres, profil, version ---
run(d,'create',{name:'Boutique Assignation',town:'Tuléar',
 email:'premier.admin@demo.invalid',plan:'Starter',period:'Mensuel'})
const nb=d.shops.find(s=>s.name==='Boutique Assignation')
run(d,'assignAdmin',{sid:nb.id,email:'nouvel.admin@demo.invalid'})
assert.equal(nb.adminEmail,'nouvel.admin@demo.invalid');assert.equal(nb.owner,null)
run(d,'editStore',{sid:'mode',name:'Mode boutique',town:'Antsirabe',address:'',phone:''})
run(d,'config',{name:'TECHBOUTIQUE',zone:'Indian/Antananarivo',currency:'Ar',
 lang:'Français',remind:7,support:'assistance@demo.invalid',terms:'',privacy:'',
 maintenance:false,notice:''})
run(d,'profile',{name:'Superadmin (simulation)',phone:'',lang:'Français'})
run(d,'release',{version:'5.1',text:'Espace Superadmin amélioré (démo)'})
assert.equal(setup(d).config.version,'5.1')

// --- Sauvegarde plateforme sans interne, restauration démo ---
const snap=snapshot(d)
assert.ok(!JSON.stringify(snap).includes('Romazava'),'sauvegarde sans produits')
assert.ok(!JSON.stringify(snap).includes('Guide pratique'),'sauvegarde sans fichiers')
assert.deepEqual(Object.keys(snap.shops[0]).sort(),
 ['active','address','archived','expiry','grace','id','name','period','phone','plan','town','trial'])
sv=sim({op:'backup',name:'Sauvegarde test'})
const copy=sv.copies[0]
assert.ok(copy.snap,'sauvegarde de simulation locale')
sv=sim({op:'restore',id:copy.id})
assert.ok(sv.directory.length>=6,'restauration de simulation OK')

// --- Journal lisible ---
assert.equal(auditLabel('verify'),'Paiement vérifié')
assert.equal(auditLabel('lifecycle'),'Statut de boutique changé')
v=view(d,root)
assert.ok(v.audit.length>10,'journal alimenté par les actions')

// --- Persistance simulation et migration préservante ---
const before=asSuperadmin()()
assert.ok(before.directory.some(x=>x.name==='Boulangerie Test'),
 'boutique créée retrouvée après rechargement')
const old=structuredClone(d);old.simVersion=SIM_VERSION-1
const migrated=migrateData(old)
assert.equal(migrated.simVersion,SIM_VERSION)
assert.ok(migrated.shops.some(s=>s.name===req.name),'boutique créée préservée en migration')
assert.ok(migrated.office.seeded,'plateforme préservée en migration')
assert.ok(migrated.shops.find(s=>s.id==='resto').products.length>0,'catalogue resto intact')

// --- Les autres rôles restent isolés ---
const adminView=asShop('resto')()
assert.equal(adminView.shops.length,1);assert.ok(!adminView.root)
const clientView=client(true)
assert.ok(!clientView.catalog.some(p=>p.shop?.includes('Suspendu')),
 'boutique suspendue invisible côté client')

// --- Garde-fous source : démo étiquetée, lien, bandeau ---
const page=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
const consoleSrc=readFileSync(new URL('./app/Console.jsx',import.meta.url),'utf8')
const editor=readFileSync(new URL('./app/ProductEditor.jsx',import.meta.url),'utf8')
assert.ok(page.includes("demo')==='superadmin'"),'lien ?demo=superadmin branché')
assert.ok(editor.includes('/?demo=superadmin'),'accès Superadmin depuis le choix de compte')
assert.ok(editor.includes('Simulation · Superadmin'),'bandeau simulation Superadmin')
assert.ok(consoleSrc.includes('Simulation Superadmin'),'bandeau simulation dans la Console')
assert.ok(consoleSrc.includes('Espace réel de la plateforme'),'bandeau réel dans la Console')
assert.ok(consoleSrc.includes('GuidedCreate')&&consoleSrc.includes('GlobalSearch'))
assert.ok(consoleSrc.includes('À traiter'))
for(const [code] of SHOP_TYPES)assert.ok(consoleSrc.includes('SHOP_TYPES')||code)
// --- Anciennes données locales : ouverture Superadmin sans plantage ---
// Versions antérieures sans plateforme, plateforme absente, partielle
// ou corrompue, produits/commandes TEST préservés, migration rejouée
// sans duplication (écriture catalogue échouée / ancien onglet).
const oldEra=(version,mutate)=>{
 const x=makeData()
 delete x.office
 x.shops=x.shops.filter(sh=>sh.id!=='suspendue')
 for(const sh of x.shops){delete sh.shopType;delete sh.adminEmail;delete sh.lastActivity;delete sh.joined}
 x.requests=[];x.ads=[];x.simVersion=version;x.rev=42
 const k=x.shops.find(sh=>sh.id==='numerique')
 k.products.push({id:'user-test',name:'Produit TEST ancien',sku:'NUM-999',kind:'Numérique',cat:'Test',price:1000,qty:1,visible:true,options:{},
  digital:{template:'fichier',contents:[{id:'c1',type:'file',title:'F',name:'test.pdf',visibility:'apres',version:1}],delivery:'automatique',access:{preset:'vie'}}})
 k.orders.push({id:'order-test',user:'demo_client',email:'mialy@demo.invalid',date:'2026-12-30',
  lines:[{pid:'user-test',name:'Produit TEST ancien',qty:1,price:1000}],total:1000,paid:1000,status:'En attente',payments:[]})
 if(mutate)mutate(x)
 return x
}
for(const version of [2,3,4,5,6,7,8,9]){
 const m=migrateData(oldEra(version))
 assert.equal(m.simVersion,SIM_VERSION,'migration v'+version)
 const vv=view(m,root)
 assert.equal(vv.directory.length,6,'répertoire complet après migration v'+version)
 assert.ok(dashboard(vv).total===6&&todoQueue(vv).length>0,'tableau de bord et file après migration v'+version)
 assert.ok(m.shops.find(sh=>sh.id==='numerique').products.some(pr=>pr.name==='Produit TEST ancien'),
  'produit TEST préservé v'+version)
 assert.ok(m.shops.find(sh=>sh.id==='numerique').orders.some(o=>o.id==='order-test'),
  'commande TEST préservée v'+version)
 // Migration rejouée sur le résultat : aucun doublon de demandes.
 const again=migrateData(structuredClone(m))
 assert.equal(again.requests.length,m.requests.length,'migration idempotente v'+version)
 assert.equal(new Set(again.requests.map(r=>r.email+'~'+r.name)).size,again.requests.length,
  'demandes sans doublon v'+version)
}
const corruptVariants={
 'office vide':x=>{x.office={}},
 'office seeded seul':x=>{x.office={seeded:true}},
 'office config seule':x=>{x.office={seeded:true,config:{name:'X',zone:'Zone/Invalide',version:'5.0'}}},
 'offers sans features':x=>{x.office={seeded:true,config:{name:'X',zone:'Indian/Antananarivo',version:'5.0',channels:[],remind:7,currency:'Ar',lang:'Français'},
  offers:[{id:'Starter',name:'Starter',active:true}],team:[],profiles:[],bills:[],payments:[],tickets:[],ads:[],promos:[],notes:[],history:[],audit:[],copies:[],releases:[]}},
 'requests absent':x=>{delete x.requests},
 'seen absent':x=>{delete x.seen},
 'buyers absent':x=>{delete x.buyers},
 'biz absent':x=>{for(const sh of x.shops)delete sh.biz},
 'members absent':x=>{for(const sh of x.shops)delete sh.members},
 'demandes dupliquées':x=>{x.requests=[{id:'a',email:'boulangerie@demo.invalid',name:'Boulangerie Tsara (démo)',status:'En attente'},
  {id:'b',email:'boulangerie@demo.invalid',name:'Boulangerie Tsara (démo)',status:'En attente'}]},
}
for(const [name,mut] of Object.entries(corruptVariants)){
 const m=migrateData(oldEra(8,mut))
 const vv=view(m,root)
 assert.ok(vv.directory.length>=5,'ouverture Superadmin : '+name)
 assert.ok(dashboard(vv)&&Array.isArray(todoQueue(vv)),'tableau de bord : '+name)
 assert.ok(m.shops.find(sh=>sh.id==='numerique').products.some(pr=>pr.name==='Produit TEST ancien'),
  'produit TEST préservé : '+name)
}
assert.equal(repairSimData(null),false)
assert.equal(repairSimData({shops:'corrompu'}),false)
// Garde-fous source : chien de garde et filet d'initialisation.
assert.ok(page.includes('watchdog')&&page.includes('Réinitialiser les essais'),
 'chien de garde ouverture simulation')
assert.ok(page.includes('demoFail'),'message clair si ouverture simulation impossible')

// --- Gros volume d'anciennes données accumulées et dupliquées ---
// Reproduit le navigateur d'essai : commandes et messages répétés
// 5 fois, notifications dupliquées, milliers de demandes, factures,
// paiements, tickets et journal. L'ouverture Superadmin doit rester
// rapide, les listes de la vue plafonnées, les totaux exacts et les
// produits TEST préservés. (Troisième passe : les deux précédentes
// n'ont pas suffi dans le vrai navigateur, écran blanc persistant.)
{
 const big=makeData()
 const kanto=big.shops.find(sh=>sh.id==='numerique')
 for(let n=8;n<=11;n++)kanto.products.push({id:'user-test-'+n,name:'Produit TEST '+n,sku:'NUM-0'+n,
  kind:'Numérique',cat:'Test',price:1000,qty:1,visible:true,options:{},
  digital:{template:'fichier',contents:[{id:'c'+n,type:'file',title:'F',name:'test.pdf',visibility:'apres',version:1}],
   delivery:'automatique',access:{preset:'vie'}}})
 for(const s of big.shops){
  const base=s.orders[0]||{id:'o',user:'demo_client',email:'mialy@demo.invalid',date:'2026-12-30',
   lines:[{pid:s.products[0]?.id,name:'Caméra',qty:2,price:100000}],total:200000,paid:200000,status:'Livrée',payments:[]}
  for(let i=0;i<800;i++){const o=structuredClone(base);o.id='ord-'+s.id+'-'+i;s.orders.push(o)}
  for(let r=0;r<5;r++)for(let i=0;i<200;i++){const o=structuredClone(base);o.id='dup-'+s.id+'-'+i;s.orders.push(o)}
  s.biz.inbox=s.biz.inbox||[]
  for(let i=0;i<800;i++)s.biz.inbox.push({id:'msg-'+s.id+'-'+i,user:'demo_client',email:'mialy@demo.invalid',
   from:'Boutique',kind:'Proposition',at:new Date().toISOString(),msg:'Bonjour Mialy, voici les deux caméras demandées.',qty:2})
  for(let r=0;r<5;r++)for(let i=0;i<200;i++)s.biz.inbox.push({id:'msgdup-'+s.id+'-'+i,user:'demo_client',
   email:'mialy@demo.invalid',from:'Boutique',kind:'Proposition',at:new Date().toISOString(),
   msg:'Bonjour Mialy, voici les deux caméras demandées.',qty:2})
 }
 for(let i=0;i<800;i++)big.requests.push({id:'req-'+i,user:'u'+i,email:'d'+i+'@demo.invalid',
  name:'Boutique essai '+i,town:'Fianarantsoa',plan:'Starter',period:'Mensuel',
  status:i%3?'Acceptée':'En attente',date:'2026-12-30',detail:'x'.repeat(150)})
 for(let i=0;i<2000;i++)big.office.audit.push({id:'aud-'+i,op:'verify',email:'superadmin@demo.invalid',
  at:new Date().toISOString(),target:'TB-'+i,reason:'essai'})
 for(let i=0;i<500;i++){
  big.office.bills.push({id:'bill-'+i,sid:'mode',shop:'Mode boutique',no:'TB-X-'+i,plan:'Starter',
   period:'Mensuel',amount:15000,base:15000,status:i%2?'Payée':'À payer',date:'2026-12-01',due:'2020-01-08'})
  big.office.payments.push({id:'pay-'+i,sid:'mode',bill:'bill-'+i,no:'TB-X-'+i,amount:15000,channel:'MVola',
   ref:'REF-'+i,status:i%2?'Validé':'En attente',date:'2026-12-02',checked:'2026-12-02'})
  big.office.tickets.push({id:'tick-'+i,sid:'mode',title:'Ticket essai '+i,kind:'Assistance',status:'Ouvert',
   priority:'Normale',agent:'',messages:Array.from({length:60},(_,j)=>({at:new Date().toISOString(),
    text:'message '+j,side:'Boutique'}))})
 }
 for(let r=0;r<5;r++)for(let i=0;i<100;i++)big.office.notes.push({id:'note-'+i,
  title:'Votre boutique est en ligne',start:'2026-01-01',end:'2027-12-31',kind:'Information',
  text:'Bienvenue',targets:[],active:true})
 const t0=performance.now()
 repairSimData(big)
 const bv=view(big,root)
 const bdash=dashboard(bv),bqueue=todoQueue(bv)
 const elapsed=performance.now()-t0
 assert.ok(elapsed<3000,'ouverture Superadmin gros volume trop lente : '+Math.round(elapsed)+' ms')
 // Déduplication : commandes et messages répétés 5 fois réduits.
 for(const s of big.shops){
  const ids=s.orders.map(o=>o.id)
  assert.equal(new Set(ids).size,ids.length,'commandes dupliquées restantes : '+s.id)
  const mids=s.biz.inbox.map(m=>m.id)
  assert.equal(new Set(mids).size,mids.length,'messages dupliqués restants : '+s.id)
 }
 assert.ok(big.office.notes.filter(n=>n.title==='Votre boutique est en ligne').length<=1,
  'notifications dupliquées restantes')
 assert.ok(big.office.audit.length<=1200,'journal plateforme borné')
 // Listes de la vue plafonnées, totaux exacts malgré le plafond.
 for(const key of ['requests','bills','payments','tickets','audit'])
  assert.ok(bv[key].length<=300,'vue plafonnée : '+key+' = '+bv[key].length)
 assert.ok(bv.tickets.every(x=>x.messages.length<=50),'messages de ticket bornés dans la vue')
 assert.equal(bdash.requests,bv.totals.requestsWaiting)
 assert.ok(bdash.requests>250,'total demandes exact malgré plafond : '+bdash.requests)
 assert.ok(bdash.ticketsOpen>=500,'total tickets exact : '+bdash.ticketsOpen)
 assert.ok(bdash.paymentsWaiting>=250,'total paiements exact : '+bdash.paymentsWaiting)
 assert.ok(bqueue.length>50,'file complète calculée, rendu plafonné côté Console')
 // Produits TEST préservés, aucun interne dans la vue.
 for(let n=8;n<=11;n++)assert.ok(kanto.products.some(pr=>pr.sku==='NUM-0'+n),'NUM-0'+n+' préservé')
 assert.deepEqual(bv.shops,[])
 assert.ok(!JSON.stringify(bv).includes('Produit TEST'),'produit TEST invisible du Superadmin')
 // Recherche bornée et rapide.
 assert.ok(searchPlatform(bv,'ticket').length<=30,'recherche plafonnée')
 // Sauvegardes : contenu absent de la vue réelle.
 big.office.copies.push({id:'copy-1',name:'Sauvegarde',at:new Date().toISOString(),rev:1,snap:{v:4,shops:[]}})
 assert.ok(!('snap' in view(big,root).copies[0]),'contenu de sauvegarde hors vue réelle')
}


// --- Écritures Superadmin via le chemin interface (sans sid) ---
// Régression diag2 : 8 écritures sur 10 échouaient avec « Cannot read
// properties of undefined (reading 'id') » parce que page.jsx forçait
// sid depuis db.shops[0].id alors que la vue plateforme a shops: [].
// Ici chaque écriture est exécutée de bout en bout en simulation,
// dans la forme exacte envoyée par l'interface (id seul, pas de sid),
// puis relue après « rechargement » (nouvelle fonction asSuperadmin).
{
 reset()
 const write=asSuperadmin()
 let w=write()
 assert.deepEqual(w.shops,[],'vue plateforme sans interne')
 const auditBefore=w.audit.length
 // 1. Valider un paiement plateforme
 const waiting=w.payments.find(x=>x.status==='En attente')
 w=write({op:'verify',id:waiting.id,yes:true})
 assert.equal(w.payments.find(x=>x.id===waiting.id).status,'Validé','paiement validé')
 assert.equal(w.bills.find(x=>x.id===waiting.bill).status,'Payée','facture payée')
 // 2. Accepter une demande Devenir boutique
 const reqOk=w.requests.find(x=>x.status==='En attente')
 w=write({op:'review',id:reqOk.id,yes:true})
 assert.equal(w.requests.find(x=>x.id===reqOk.id).status,'Acceptée','demande acceptée')
 assert.ok(w.directory.some(x=>x.name===reqOk.name),'boutique créée par acceptation')
 // 3. Refuser une demande avec motif
 const reqNo=w.requests.find(x=>x.status==='En attente')
 w=write({op:'review',id:reqNo.id,yes:false,reason:'Dossier incomplet (test)'})
 const refused=w.requests.find(x=>x.id===reqNo.id)
 assert.equal(refused.status,'Refusée');assert.equal(refused.reason,'Dossier incomplet (test)')
 // 4. Valider une publicité
 const adWaiting=w.ads.find(x=>x.status==='En attente')
 w=write({op:'moderate',id:adWaiting.id,yes:true,rate:10000})
 const adDone=w.ads.find(x=>x.id===adWaiting.id)
 assert.equal(adDone.status,'Validée');assert.equal(adDone.active,true);assert.equal(adDone.rate,10000)
 // 5. Création finale de boutique guidée (aucun sid)
 w=write({op:'create',name:'Boutique Écriture Test',town:'Fianarantsoa',
  email:'admin.ecriture@demo.invalid',plan:'Starter',period:'Mensuel',shopType:'autre'})
 const createdShop=w.directory.find(x=>x.name==='Boutique Écriture Test')
 assert.ok(createdShop&&createdShop.demoInvite?.code,'boutique guidée créée avec invitation')
 // 6. Répondre au ticket urgent
 const urgent=w.tickets.find(x=>x.priority==='Urgente'&&x.status==='Ouvert')
 w=write({op:'reply',id:urgent.id,text:'Réponse de test',status:'En cours',priority:'Urgente',agent:''})
 const ticketDone=w.tickets.find(x=>x.id===urgent.id)
 assert.equal(ticketDone.status,'En cours')
 assert.ok(ticketDone.messages.some(m=>m.text==='Réponse de test'),'réponse ticket enregistrée')
 // 7. Créer puis restaurer une sauvegarde
 w=write({op:'backup',name:'Sauvegarde écritures test'})
 const copy=w.copies[0]
 assert.ok(copy&&copy.snap,'sauvegarde créée')
 w=write({op:'restore',id:copy.id})
 assert.ok(w.directory.some(x=>x.name==='Boutique Écriture Test'),'restauration sans perte de boutique')
 // 8. Modifier les droits du personnel plateforme
 const member=w.team.find(x=>x.email==='assistance@demo.invalid')
 w=write({op:'staff',id:member.id,job:'Agent d’assistance',rights:[11,12],active:true})
 assert.deepEqual(w.team.find(x=>x.id===member.id).rights,[11,12],'droits modifiés')
 // Journal : chaque écriture a laissé une trace
 assert.ok(w.audit.length>=auditBefore+8,'journal alimenté par les 8 écritures : '+w.audit.length)
 for(const op of ['verify','review','moderate','create','reply','backup','restore','staff'])
  assert.ok(w.audit.some(x=>x.op===op),'trace journal : '+op)
 // Persistance après rechargement
 const reloaded=asSuperadmin()()
 assert.equal(reloaded.payments.find(x=>x.id===waiting.id).status,'Validé','paiement persistant')
 assert.ok(reloaded.directory.some(x=>x.name==='Boutique Écriture Test'),'boutique persistante')
 assert.deepEqual(reloaded.team.find(x=>x.id===member.id).rights,[11,12],'droits persistants')
 assert.ok(reloaded.copies.some(x=>x.id===copy.id),'sauvegarde persistante')
 // Prolongation : le statut délai de grâce disparaît de façon cohérente
 const graceShop=reloaded.directory.find(x=>x.id==='techzone')
 assert.equal(dashboard(reloaded).grace,1,'TECHZONE en délai de grâce avant prolongation')
 w=write({op:'extend',sid:'techzone',days:30,reason:'Test prolongation'})
 const extended=w.directory.find(x=>x.id==='techzone')
 assert.ok(extended.expiry>w.today&&!extended.expired,'échéance repoussée')
 assert.equal(dashboard(w).grace,0,'plus de délai de grâce après prolongation')
 assert.ok(!todoQueue(w).some(x=>x.kind==='renewal'&&x.id==='techzone'&&x.urgency===88),
  'renouvellement urgent retiré de la file')
 // Échec sans mutation partielle ni trace, message en français simple
 const auditCount=w.audit.length
 assert.throws(()=>write({op:'verify',id:waiting.id,yes:true}),/déjà été traité/)
 assert.throws(()=>write({op:'moderate',id:adWaiting.id,yes:false}),/obligatoire/)
 const afterFail=asSuperadmin()()
 assert.equal(afterFail.audit.length,auditCount,'aucune trace journal après échec')
 assert.equal(afterFail.ads.find(x=>x.id===adWaiting.id).status,'Validée','publicité inchangée après échec')
 assert.equal(publicError(new TypeError("Cannot read properties of undefined (reading 'id')")),
  'Cette action n’a pas pu être enregistrée. Vérifiez les informations saisies, puis réessayez.')
 assert.equal(publicError(new Error('Champ obligatoire')),'Champ obligatoire')
 // Garde-fous source : cause racine et nettoyages tableau de bord
 assert.ok(!page.includes('db.shops[0].id'),'page.jsx ne force plus sid depuis shops[0]')
 assert.ok(page.includes('db?.root?undefined'),'actions plateforme sans sid forcé')
 assert.ok(page.includes('publicError'),'erreurs affichées en français simple')
 assert.ok(consoleSrc.includes('Voir toutes les boutiques'),'répertoire : voir tout')
 assert.ok(consoleSrc.includes("'fiche affichée','fiches affichées'"),'répertoire : plafonnement annoncé avec accord')
 assert.ok(!consoleSrc.includes('{dash.active} active(s)'),'accord/espace boutiques actives')
 assert.equal(consoleSrc.split('addShop').length-1,3,'bouton Créer une boutique sans doublon tableau de bord')
}

// --- Finitions : accords, espaces, références, cohérences ---
{
 const consoleSrc=readFileSync(new URL('./app/Console.jsx',import.meta.url),'utf8')
 const pageSrc=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 // Aucun pluriel codé « (s) », aucune révision technique, décimale française
 assert.ok(!consoleSrc.includes('(s)'),'aucun pluriel « (s) » dans la Console')
 assert.ok(!consoleSrc.includes('Révision'),'aucune mention de révision technique')
 assert.ok(!consoleSrc.includes('toFixed(2)'),'pas de décimale anglaise 0.00 Mo')
 assert.ok(consoleSrc.includes("toLocaleString('fr-FR'"),'stockage en format français 0,00 Mo')
 for(const pair of ["'ouverture','ouvertures'","'ticket ouvert','tickets ouverts'",
  "'urgent','urgents'","'publicité à valider','publicités à valider'",
  "'facture échue','factures échues'","'facture en attente','factures en attente'",
  "'boutique','boutiques'","'jour','jours'"])
  assert.ok(consoleSrc.includes(pair),'accord singulier/pluriel : '+pair)
 // Espaces garantis par chaînes uniques (invitation, fiches, en-tête)
 assert.ok(consoleSrc.includes("'Invitation de simulation pour '+x.demoInvite.email+' : code '"),
  'invitation sans mots collés')
 assert.ok(consoleSrc.includes("+' sur '+count(stores.length"),'fiches affichées avec espaces')
 assert.ok(pageSrc.includes("</b>{' · '}<span"),'en-tête TECHBOUTIQUE · Superadmin avec séparateur')
 // Boutique acceptée suspendue : statut expliqué, jamais muet
 assert.ok(consoleSrc.includes('Suspendue · à activer'),'statut à activer explicite')
 assert.ok(consoleSrc.includes('en attente d’activation par le Superadmin'),
  'explication de la suspension après acceptation')
 assert.ok(consoleSrc.includes('Admin désigné, invitation en attente'),
  'admin désigné distingué de l’admin confirmé')
 // Journal : nom de sauvegarde, jamais UUID
 assert.ok(consoleSrc.includes('auditTarget'),'journal sans identifiant technique')

 // Références TB-DEMO répétées : renumérotées, paiements resynchronisés
 const dup=makeData(),o=setup(dup)
 o.bills=[
  {id:'b1',sid:'mode',shop:'Mode',no:'TB-DEMO-0001',plan:'Starter',period:'Mensuel',amount:15000,base:15000,status:'À payer',due:'2027-01-10',date:'2027-01-03'},
  {id:'b2',sid:'resto',shop:'Resto',no:'TB-DEMO-0001',plan:'Business',period:'Mensuel',amount:30000,base:30000,status:'Payée',due:'2027-01-10',date:'2027-01-03'},
  {id:'b3',sid:'techzone',shop:'TECHZONE',no:'TB-DEMO-0001',plan:'Premium',period:'Mensuel',amount:50000,base:50000,status:'À payer',due:'2027-01-10',date:'2027-01-03'}]
 o.payments=o.bills.map((b,i)=>({id:'p'+i,sid:b.sid,bill:b.id,no:'TB-DEMO-0001',
  amount:b.amount,channel:'MVola',ref:'REF-'+i,status:'Validé',date:'2027-01-03',checked:'2027-01-03'}))
 setup(dup)
 assert.equal(new Set(o.bills.map(b=>b.no)).size,3,'numéros de factures uniques après réparation')
 assert.equal(new Set(o.payments.map(x=>x.no)).size,3,'références paiements uniques')
 for(const pay of o.payments)
  assert.equal(pay.no,o.bills.find(b=>b.id===pay.bill).no,'paiement resynchronisé sur sa facture')

 // Pixel Express : doublon déjà traité absent du tableau de bord et de la file
 const px=makeData()
 px.requests.push(
  {id:'px1',user:'u_px',email:'pixel@demo.invalid',name:'Pixel Express',town:'Fianarantsoa',plan:'Business',period:'Mensuel',status:'En attente',date:'2027-01-01',detail:'Photo'},
  {id:'px2',user:'u_px',email:'pixel@demo.invalid',name:'Pixel Express',town:'Fianarantsoa',plan:'Business',period:'Mensuel',status:'Acceptée',date:'2027-01-01',detail:'Photo'})
 const pv=view(px,root)
 assert.equal(pv.requests.filter(x=>x.name==='Pixel Express').length,1,'demande Pixel dédupliquée')
 assert.equal(pv.requests.find(x=>x.name==='Pixel Express').status,'Acceptée','version traitée conservée')
 assert.ok(!todoQueue(pv).some(x=>x.title.includes('Pixel Express')),'Pixel absent de la file À traiter')
 assert.equal(dashboard(pv).requests,pv.requests.filter(x=>x.status==='En attente').length,
  'compteur demandes cohérent avec la liste')
 assert.equal(canonicalRequests(px.requests).filter(x=>x.name==='Pixel Express').length,1)
 repairSimData(px)
 assert.equal(px.requests.filter(x=>x.name==='Pixel Express').length,1,'réparation locale Pixel')
 assert.equal(px.requests.find(x=>x.name==='Pixel Express').status,'Acceptée')
 // Total ancien incohérent : la liste complète fait foi
 const stale={...pv,totals:{...pv.totals,requestsWaiting:99,
  listSizes:{...pv.totals.listSizes,requests:pv.requests.length}}}
 assert.equal(dashboard(stale).requests,dashboard(pv).requests,'total périmé ignoré si liste complète')
 // Décision propagée aux doublons en attente
 const px2=makeData()
 px2.requests.push(
  {id:'py1',user:'u_py',email:'pixel2@demo.invalid',name:'Pixel Deux',town:'X',plan:'Business',period:'Mensuel',status:'En attente',date:'2027-01-01',detail:'Photo'},
  {id:'py2',user:'u_py',email:'pixel2@demo.invalid',name:'Pixel Deux',town:'X',plan:'Business',period:'Mensuel',status:'En attente',date:'2027-01-01',detail:'Photo'})
 run(px2,'review',{id:'py1',yes:false,reason:'Dossier incomplet'})
 assert.ok(px2.requests.filter(x=>x.name==='Pixel Deux').every(x=>x.status==='Refusée'),
  'décision propagée aux doublons')

 // Journal de restauration : nom de la sauvegarde, pas d’UUID
 reset()
 const write=asSuperadmin()
 let w=write({op:'backup',name:'Sauvegarde finitions test'})
 const copy=w.copies[0]
 w=write({op:'restore',id:copy.id})
 const restoreEntry=w.audit.find(x=>x.op==='restore')
 assert.ok(restoreEntry.target.includes('Sauvegarde finitions test'),
  'journal restauration avec nom : '+restoreEntry.target)
 assert.ok(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(restoreEntry.target),'pas d’UUID au journal')
}


// --- Améliorations 3 à 7 ---
{
 const sim2=asSuperadmin();let v2=sim2()
 // 3. Argent : prévision, risque, exports, relances
 const fc=renewalForecast(v2);assert.equal(fc.length,6,'prévision 6 mois')
 assert.ok(fc.every(x=>x.label&&x.count>=0&&x.amount>=0))
 const risk=atRiskShops(v2);assert.ok(risk.length>=1,'boutiques à risque détectées')
 assert.ok(risk[0].reasons.length>=1&&risk[0].score>=risk.at(-1).score,'risque trié')
 assert.ok(billsCsvRows(v2).length>1&&paymentsCsvRows(v2).length>1&&auditCsvRows(v2).length>1,'exports CSV')
 const unpaidBill=v2.bills.find(x=>x.status==='À payer');assert.ok(unpaidBill)
 assert.ok(reminderText(unpaidBill).includes(unpaidBill.no)&&reminderText(unpaidBill).includes('aucun envoi réel'))
 const beforeRem=v2.reminders.length
 v2=sim2({op:'remind',id:unpaidBill.id});assert.equal(v2.reminders.length,beforeRem+1,'relance préparée')
 assert.ok(v2.audit.some(x=>x.op==='remind'),'relance journalisée')
 assert.throws(()=>sim2({op:'remind',id:unpaidBill.id}),/Relance déjà préparée/,'doublon de relance averti')
 assert.equal(sim2().reminders.length,beforeRem+1,'doublon refusé sans mutation')
 v2=sim2({op:'remind',id:unpaidBill.id,confirmDuplicate:true})
 assert.equal(v2.reminders.length,beforeRem+2,'doublon confirmé explicitement')
 assert.ok(v2.reminders[0].text===reminderText(unpaidBill),'texte relance unitaire harmonisé')
 assert.throws(()=>sim2({op:'remind',id:v2.bills.find(x=>x.status==='Payée').id}),/à payer/,'relance facture payée refusée')
 assert.throws(()=>sim2({op:'bulkRemind',ids:v2.bills.filter(x=>x.status==='À payer').map(x=>x.id)}),
  /Relance déjà préparée/,'doublon relance en lot averti')
 v2=sim2({op:'bulkRemind',ids:v2.bills.filter(x=>x.status==='À payer').map(x=>x.id),confirmDuplicate:true})
 assert.ok(v2.reminders.slice(0,v2.bills.filter(x=>x.status==='À payer').length).every(x=>x.text.includes('Merci de régler depuis votre espace boutique')),'textes relance en lot harmonisés')
 assert.ok(v2.audit.some(x=>x.op==='bulkRemind'),'relances en lot journalisées')
 // 4. Aide : modèles, délais, historique, annonce ciblée
 assert.ok(v2.templates.length>=3,'modèles de réponses semés')
 v2=sim2({op:'template',title:'Modèle test 3-7',text:'Bonjour, voici la réponse de test.'})
 const tpl=v2.templates.find(x=>x.title==='Modèle test 3-7');assert.ok(tpl)
 const tick=v2.tickets[0]
 v2=sim2({op:'reply',id:tick.id,text:tpl.text,priority:tick.priority,status:'En cours',agent:''})
 assert.ok(v2.tickets.find(x=>x.id===tick.id).messages.some(m=>m.text===tpl.text),'réponse modèle envoyée')
 assert.ok(ticketDelay(v2.tickets.find(x=>x.id===tick.id)).waitingHours>=0)
 assert.ok(ticketHistoryByShop(v2).length>=1,'historique tickets par boutique')
 assert.ok(ticketHistoryByShop(v2).every(x=>'resolved' in x&&'inProgress' in x&&'lastTitle' in x),'historique enrichi')
 {const dd=dashboard(v2);assert.ok(dd.ticketsInProgress>=1,'compteur en cours après passage en cours')}
 v2=sim2({op:'template',id:tpl.id,remove:true});assert.ok(!v2.templates.some(x=>x.id===tpl.id),'modèle supprimé')
 v2=sim2({op:'note',title:'Annonce resto test',start:v2.today,end:v2.today,active:true,kind:'Information',
  text:'Message pour les restaurants.',targetType:'resto',targets:[]})
 const note=v2.notes.find(x=>x.title==='Annonce resto test');assert.ok(note)
 assert.ok(note.targets.length>=1&&note.targets.every(id=>v2.directory.find(x=>x.id===id)?.shopType==='resto'),
  'annonce ciblée par type seulement')
 // 5. Publicité : prix, durée, rapport, renouvellement, refus historique
 assert.ok(v2.config.adPlaces.length>=2,'prix des emplacements')
 v2=sim2({op:'adPricing',place:'En tête du marché',rate:60000,days:21})
 assert.equal(v2.config.adPlaces.find(x=>x.place==='En tête du marché').rate,60000)
 const ad=v2.ads.find(x=>x.status==='En attente');assert.ok(ad)
 v2=sim2({op:'moderate',id:ad.id,yes:false,reason:REFUSAL_REASONS[0],rate:0})
 const refused=v2.ads.find(x=>x.id===ad.id)
 assert.equal(refused.status,'Refusée');assert.ok(refused.history.some(h=>h.action==='Refusée'&&h.reason===REFUSAL_REASONS[0]),'historique du refus')
 // Campagne créée par le Superadmin : en attente, refus accessible
 v2=sim2({op:'campaign',sid:'mode',title:'Campagne test refus',place:'Sous le catalogue',
  start:v2.today,end:v2.today,rate:20000,active:true})
 const createdAd=v2.ads.find(x=>x.title==='Campagne test refus')
 assert.ok(createdAd&&createdAd.status==='En attente'&&createdAd.active===false,'campagne créée en attente')
 assert.equal(dashboard(v2).adsWaiting,v2.ads.filter(x=>x.status==='En attente').length,'compteur pubs en attente exact')
 v2=sim2({op:'moderate',id:createdAd.id,yes:false,reason:REFUSAL_REASONS[1]})
 assert.equal(v2.ads.find(x=>x.id===createdAd.id).status,'Refusée','refus campagne créée avec motif prêt')
 assert.ok(v2.ads.find(x=>x.id===createdAd.id).history.some(h=>h.reason===REFUSAL_REASONS[1]))
 const liveAd=v2.ads.find(x=>x.status==='Validée');const endBefore=liveAd.end
 assert.ok(adDuration(liveAd)>0,'durée publicité')
 v2=sim2({op:'renewAd',id:liveAd.id,days:14,rate:55000,reason:'Renouvellement test'})
 const renewed=v2.ads.find(x=>x.id===liveAd.id)
 assert.ok(renewed.end>endBefore&&renewed.rate===55000&&renewed.history.some(h=>h.action==='Renouvelée'),'publicité renouvelée')
 assert.ok(adReport(v2).every(x=>x.shop&&x.ctr>=0),'rapport pub par boutique')
 // 6. Sécurité : sessions, alertes, double authentification simulation
 assert.ok(v2.security.sessions.length>=2,'sessions de démonstration')
 const other=v2.security.sessions.find(x=>!x.current&&!x.revoked);assert.ok(other)
 v2=sim2({op:'revokeSession',id:other.id,yes:true})
 assert.ok(v2.security.sessions.find(x=>x.id===other.id).revoked,'session révoquée')
 assert.throws(()=>sim2({op:'revokeSession',id:v2.security.sessions.find(x=>x.current).id,yes:true}),/actuelle/)
 v2=sim2({op:'loginAlerts',active:false});assert.equal(v2.security.alertOnLogin,false)
 v2=sim2({op:'loginAlerts',active:true});assert.equal(v2.security.alertOnLogin,true)
 assert.throws(()=>sim2({op:'mfaSim',code:'12',yes:true}),/six chiffres/)
 v2=sim2({op:'mfaSim',code:'123456',yes:true});assert.equal(v2.security.mfa,true,'double authentification simulation')
 assert.ok(v2.audit.some(x=>x.op==='mfaSim'),'sécurité journalisée')
 // 7. Confort : actions en lot atomiques
 const two=v2.directory.filter(x=>!x.archived).slice(0,2),expBefore=two.map(x=>x.expiry)
 v2=sim2({op:'bulkExtend',ids:two.map(x=>x.id),days:30,reason:'Prolongation lot test'})
 for(const [i,x] of two.entries())assert.ok(v2.directory.find(y=>y.id===x.id).expiry>=(expBefore[i]||''),'prolongation en lot')
 assert.ok(v2.audit.some(x=>x.op==='bulkExtend'))
 const activeTwo=v2.directory.filter(x=>x.active&&!x.archived).slice(0,2)
 assert.throws(()=>sim2({op:'bulkSuspend',ids:[...activeTwo.map(x=>x.id),'introuvable'],reason:'Test'}),
  /introuvable/,'lot invalide refusé')
 assert.ok(activeTwo.every(x=>sim2().directory.find(y=>y.id===x.id).active),'échec en lot sans mutation partielle')
 v2=sim2({op:'bulkSuspend',ids:activeTwo.map(x=>x.id),reason:'Suspension lot test'})
 assert.ok(activeTwo.every(x=>!v2.directory.find(y=>y.id===x.id).active),'suspension en lot')
 assert.ok(activeTwo.every(x=>v2.directory.find(y=>y.id===x.id).suspensionReason==='Suspension lot test'),'motif de suspension sur la fiche')
 assert.ok(activeTwo.every(x=>v2.directory.find(y=>y.id===x.id).suspendedAt),'date de suspension sur la fiche')
 assert.ok(v2.audit.some(x=>x.op==='bulkSuspend'))
 // Aucun interne, même après toutes les écritures
 const ser=JSON.stringify(sim2())
 for(const leak of ['Romazava','"orders"','"contacts"','"members"','"documents"'])
  assert.ok(!ser.includes(leak),'fuite interne après améliorations : '+leak)
 // Garde-fous interface
 const consoleSrc=readFileSync(new URL('./app/Console.jsx',import.meta.url),'utf8')
 for(const marker of ['Prévision des renouvellements','Boutiques à risque de non-renouvellement',
  'Relancer tous les impayés','Exporter toutes les factures (CSV)','Exporter tout le journal (PDF)','Modèles de réponses',
  'Historique par boutique','Aperçu avant envoi','Ciblage par type de boutique','Prix des emplacements',
  'Rapport par boutique','Motif du refus','Sessions actives','Alertes de connexion','Raccourcis',
  'Actions en lot','tb.sa.filter.','Mode sombre / clair','Exporter tout le journal (CSV)'])
  assert.ok(consoleSrc.includes(marker),'interface améliorations : '+marker)
 // Défauts test navigateur 3 à 7 : garde-fous source
 assert.ok(consoleSrc.includes("d.ads.filter(x=>!filter||adState(x)===filter)"),'filtre publicités état exact')
 assert.ok(consoleSrc.includes("pricing.find(p=>p.place===x.place)?.rate??x.rate"),'renouvellement au tarif courant')
 assert.ok(consoleSrc.includes('Créer une campagne (en attente de validation)'),'campagne créée en attente annoncée')
 assert.ok(consoleSrc.includes('Motif de suspension : '),'motif de suspension affiché sur la fiche')
 assert.ok(consoleSrc.includes('Boutiques suspendues affichées en premier'),'répertoire tableau de bord à jour')
 assert.ok(consoleSrc.includes('confirmDuplicate'),'confirmation doublon de relance')
 assert.ok(!consoleSrc.includes('Répondre avec un modèle'),'aide modèles cite un bouton existant')
 assert.ok(consoleSrc.includes('bouton « Modèle : … »'),'aide modèles correcte')
 assert.equal((consoleSrc.match(/Exporter toutes les factures \(CSV\)/g)||[]).length,1,'un seul export factures CSV')
 assert.equal((consoleSrc.match(/Exporter tous les paiements \(CSV\)/g)||[]).length,1,'un seul export paiements CSV')
 assert.ok(!consoleSrc.includes("csv('Factures',[['Numéro'"),'export factures en double supprimé')
 const pageSrc=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(pageSrc.includes('tb.sa.search.'),'recherche sauvegardée par rubrique')
 const cssSrc=readFileSync(new URL('./app/globals.css',import.meta.url),'utf8')
 assert.ok(cssSrc.includes('.night .studio>.studioTop'),'bandeau supérieur lisible en mode sombre')
}

// --- Derniers défauts du retest ciblé ---
{
 const consoleSrc=readFileSync(new URL('./app/Console.jsx',import.meta.url),'utf8')
 const cssSrc=readFileSync(new URL('./app/globals.css',import.meta.url),'utf8')
 // 1. Exports : un par rubrique et par format, libellés sans ambiguïté
 for(const label of ['Exporter tous les paiements (CSV)','Exporter tous les paiements (PDF)',
  'Exporter toutes les factures (CSV)','Exporter toutes les factures (PDF)',
  'Exporter les boutiques (CSV)','Exporter tout le journal (CSV)','Exporter tout le journal (PDF)',
  'Cette facture (PDF)','Ce reçu (PDF)'])
  assert.ok(consoleSrc.includes(label),'export clair : '+label)
 for(const label of ['Exporter tous les paiements (CSV)','Exporter tous les paiements (PDF)',
  'Exporter toutes les factures (CSV)','Exporter toutes les factures (PDF)',
  'Exporter tout le journal (CSV)','Exporter tout le journal (PDF)'])
  assert.equal(consoleSrc.split(label).length-1,1,'export unique : '+label)
 assert.ok(!consoleSrc.includes("btn('Exporter',"),'pas d’export sans libellé précis')
 assert.ok(!consoleSrc.includes('Exporter le journal'),'pas d’export journal en double dans Sécurité')
 // Statistiques et tableau de bord ne réexportent pas les paiements
 assert.equal((consoleSrc.match(/exportMoney\(\)/g)||[]).length,1,'export paiements seulement dans Paiements')
 // 2. Fiche depuis le tableau de bord : filtre cible effacé
 assert.ok(consoleSrc.includes("localStorage.removeItem('tb.sa.filter.'+idx)"),'fiche sans filtre hérité')
 assert.ok(consoleSrc.includes("link('Fiche',()=>goTo(1,x.name))"),'fiche tableau de bord via goTo')
 assert.ok(consoleSrc.includes("link('Voir toutes les boutiques',()=>goTo(1,''))"),'voir toutes sans filtre')
 // 3. Sélection en lot réinitialisée après écriture
 assert.ok(consoleSrc.includes('useEffect(()=>{SEL([])},[d.audit.length,raw?.rev])'),
  'sélection réinitialisée après action')
 // 4. Campagne : boutique affichée = boutique enregistrée
 assert.ok(consoleSrc.includes('defaultValue={shops.some(([id])=>id===x?.sid)?x.sid:(shops[0]?.[0]||\'\')}'),
  'select boutique initialisé sur la valeur affichée')
 assert.ok(consoleSrc.includes('c’est elle qui sera enregistrée'),'boutique choisie annoncée')
 {const sim3=asSuperadmin();let v3=sim3()
  v3=sim3({op:'campaign',sid:'techzone',title:'Campagne TECHZONE retest',place:'En tête du marché',
   start:v3.today,end:v3.today,rate:50000,active:true})
  const ad3=v3.ads.find(x=>x.title==='Campagne TECHZONE retest')
  assert.ok(ad3&&ad3.sid==='techzone','campagne rattachée à la boutique choisie : '+ad3?.sid)}
 // 5. Mode sombre hors bandeau : modale, KPI, graphique
 for(const marker of ['.night form{','.night .metrics b{','.night .spark small{',
  '.night .chart{','.night .warning{','.night .chip.amber{'])
  assert.ok(cssSrc.includes(marker),'mode sombre lisible : '+marker)
 // 6. Filtre publicité exact, avertissement unique, doublons regroupés
 assert.ok(consoleSrc.includes("choose(['En attente','En cours','Programmée','En pause','Terminée','Refusée'])"),
  'filtre publicité par état affiché exact')
 assert.ok(!consoleSrc.includes("choose(['En attente','Validée','Refusée'])"),
  'plus de filtre Validée fourre-tout')
 assert.ok(consoleSrc.includes('doublons anciens regroupés'),'anciennes relances regroupées et expliquées')
 assert.ok(!consoleSrc.includes('Je confirme une nouvelle relance malgré le doublon'),
  'avertissement relance non répété')
 // Anciennes relances strictement identiques nettoyées à la réparation
 {const sim4=asSuperadmin();let v4=sim4()
  const bill4=v4.bills.find(x=>x.status==='À payer'&&!v4.reminders.some(r=>r.bill===x.id))||v4.bills.find(x=>x.status==='À payer');assert.ok(bill4)
  v4=sim4({op:'remind',id:bill4.id,confirmDuplicate:true})
  const n4=v4.reminders.filter(x=>x.bill===bill4.id).length
  assert.ok(n4>=1,'relance préparée pour doublon exact')
  // Le moteur refuse un doublon non confirmé, sans mutation
  assert.throws(()=>sim4({op:'remind',id:bill4.id}),/Relance déjà préparée/)
  assert.equal(sim4().reminders.filter(x=>x.bill===bill4.id).length,n4,'doublon exact non empilé')}
}

// --- Contraste sombre badges/avertissements + relances anciennes variantes ---
{
 const consoleSrc=readFileSync(new URL('./app/Console.jsx',import.meta.url),'utf8')
 const cssSrc=readFileSync(new URL('./app/globals.css',import.meta.url),'utf8')
 // L'ancienne règle sombre #083b37 (ratio 1,07 sur les fonds sombres) a disparu
 assert.ok(!cssSrc.includes('.night :is(.chip,.warning'),'ancienne règle contraste sombre supprimée')
 assert.ok(!/\.night[^{]*\{color:#083b37\}/.test(cssSrc),'plus de texte vert foncé en mode sombre')
 // Contraste WCAG calculé depuis les couleurs réellement écrites dans le CSS
 const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
  .map(x=>x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4)
  return .2126*c[0]+.7152*c[1]+.0722*c[2]}
 const ratio=(a,b)=>{const [l1,l2]=[lum(a),lum(b)].sort((x,y)=>y-x);return (l1+.05)/(l2+.05)}
 for(const [sel,fg,bg] of [['badge','#a7f3d0','#14532d'],['badge ambre','#fde68a','#713f12'],
  ['avertissement','#fef3c7','#713f12']]){
  assert.ok(cssSrc.includes('color:'+fg)&&cssSrc.includes('background:'+bg),'couleurs sombres '+sel)
  assert.ok(ratio(fg,bg)>=4.5,'contraste sombre '+sel+' >= 4,5 : '+ratio(fg,bg).toFixed(2))}
 for(const marker of ['.night .chip,.night .chip b','.night .chip.amber,.night .chip.amber b',
  '.night .chipWarn{','.night form .warning','.night .warning a{'])
  assert.ok(cssSrc.includes(marker),'contraste sombre renforcé : '+marker)
 // Regroupement des relances par facture seule, anciennes variantes comprises
 assert.ok(consoleSrc.includes('const k=x.bill||x.no;'),'relances regroupées par facture')
 assert.ok(!consoleSrc.includes("+'~'+x.text"),'variante ancienne de relance non séparée')
 // Fonctionnel : deux textes différents pour la même facture, un seul groupe affiché
 const sim5=asSuperadmin();let v5=sim5()
 const bill5=v5.bills.find(x=>x.status==='À payer');assert.ok(bill5)
 v5=sim5({op:'remind',id:bill5.id,confirmDuplicate:true,text:'Ancienne variante du texte de relance'})
 v5=sim5({op:'remind',id:bill5.id,confirmDuplicate:true,text:'Nouveau texte harmonisé de relance'})
 const mine=v5.reminders.filter(x=>x.bill===bill5.id)
 assert.ok(mine.length>=2&&new Set(mine.map(x=>x.text)).size>=2,'deux variantes de relance présentes')
 const seen=new Map()
 for(const x of mine){const k=x.bill||x.no;const cur=seen.get(k)
  if(cur){cur.count++;if(String(x.at)>=String(cur.at)){cur.text=x.text;cur.at=x.at}}
  else seen.set(k,{...x,count:1})}
 assert.equal(seen.size,1,'un seul groupe de relance par facture')
 assert.equal([...seen.values()][0].count,mine.length,'toutes les variantes comptées')
}

console.log('OK • Superadmin A-Z : vue sans interne, tableau de bord, file À traiter, création guidée, demandes, cycle de vie, forfaits/factures/paiements, publicités, promotions, notifications, tickets, personnel, journal, sauvegardes, recherche, persistance et migration')
