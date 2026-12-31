// Tests boutique TECHZONE (simulation) : matériel, abonnements, pack, installation.
import assert from 'node:assert'
import fs from 'node:fs'
import {emptyTechDraft,validateTech,techPayload,publicTechzone,packMath,buildActivations,renewSubscription,duplicateTechDraft,techStepDone} from './app/techzone-studio.js'
import {reset,asShop,client,migrateData,SIM_VERSION} from './app/simulations.js'
import {available} from './app/api/store/retail.js'

const shopOf=view=>view.shops.find(s=>s.id==='techzone')

// 1. Matériel : caractéristiques structurées, aucun champ taille/couleur.
{
 const d=emptyTechDraft('materiel')
 Object.assign(d,{name:'Routeur test',brand:'Tenda',model:'F3',price:65000,cost:40000,qty:5,
  photos:['data:image/jpeg;base64,x'],specs:{debit:'300 Mbps',frequence:'2,4 GHz'}})
 assert.equal(validateTech(d).ready,true)
 const payload=techPayload(d,{products:[]},'2026-12-30')
 assert.equal(payload.kind,'Physique')
 assert.deepEqual(payload.techzone.specs,[['Débit Wi-Fi','300 Mbps'],['Fréquence','2,4 GHz']])
 assert.ok(!('sizes' in payload.techzone)&&!('colors' in payload.techzone),'pas de taille/couleur pour le matériel')
 assert.ok(!JSON.stringify(payload.options).toLowerCase().includes('taille'))
 const pub=publicTechzone({kind:'Physique',qty:5,cost:40000,techzone:payload.techzone},{products:[]})
 assert.equal(pub.stock,5)
 assert.ok(!JSON.stringify(pub).includes('40000'),'coût d’achat jamais public')
 assert.equal(duplicateTechDraft(d).name,'Routeur test (copie)')
}

// 2. Publication bloquée : photo, prix, stock, durée/appareils, composants.
{
 const d=emptyTechDraft('materiel');d.name='Routeur'
 let v=validateTech(d)
 assert.equal(v.ready,false)
 assert.ok(v.checks.find(c=>c.id==='photo'&&!c.ok))
 d.photos=['data:image/jpeg;base64,x'];d.specs={debit:'300 Mbps'}
 v=validateTech(d)
 assert.ok(v.checks.find(c=>c.id==='price'&&!c.ok))
 assert.ok(v.checks.find(c=>c.id==='stock'&&!c.ok),'stock bloquant pour le matériel')
 d.price=65000;d.qty=2
 assert.equal(validateTech(d).ready,true)

 const abo=emptyTechDraft('abonnement')
 Object.assign(abo,{name:'Illimité test',price:49000,photos:['data:image/jpeg;base64,x'],devices:0,days:0})
 v=validateTech(abo)
 assert.ok(v.checks.find(c=>c.id==='devices'&&!c.ok))
 assert.ok(v.checks.find(c=>c.id==='days'&&!c.ok))
 abo.devices=3;abo.days=30
 assert.equal(validateTech(abo).ready,true)
 assert.equal(techPayload(abo,{products:[]},'2026-12-30').options.period,'30 jours')

 const pack=emptyTechDraft('pack')
 Object.assign(pack,{name:'Pack test',price:100000,photos:['data:image/jpeg;base64,x']})
 v=validateTech(pack,[])
 assert.ok(v.checks.find(c=>c.id==='parts'&&!c.ok),'composants bloquants pour le pack')
}

// 3. Pack : composants, économie, stock limité par le plus faible.
{
 const products=[
  {id:'a',name:'Capteur',kind:'Physique',unit:'pièce',price:210000,qty:4},
  {id:'b',name:'Routeur',kind:'Physique',unit:'pièce',price:65000,qty:10},
  {id:'c',name:'Câble',kind:'Physique',unit:'m',price:1500,qty:25},
  {id:'e',name:'Écono',kind:'Abonnement',unit:'mois',price:49000,qty:0},
  {id:'i',name:'Installation',kind:'Service',unit:'séance',price:35000,qty:0}]
 const d=emptyTechDraft('pack')
 Object.assign(d,{name:'Pack Connectivité',price:349000,photos:['data:image/jpeg;base64,x'],
  parts:[{pid:'a',qty:1},{pid:'b',qty:1},{pid:'c',qty:10},{pid:'e',qty:1},{pid:'i',qty:1}]})
 const m=packMath(d,products)
 assert.equal(m.sum,374000)
 assert.equal(m.saving,25000,'économie affichée')
 assert.equal(m.available,2,'stock limité par le câble (25 m / 10)')
 assert.equal(validateTech(d,products).ready,true)
 const payload=techPayload(d,{products},'2026-12-30')
 assert.equal(payload.kind,'Pack');assert.equal(payload.parts.length,5)
 const pub=publicTechzone({price:349000,parts:payload.parts,cost:200000,techzone:payload.techzone},{products})
 assert.equal(pub.saving,25000);assert.equal(pub.available,2)
 assert.ok(!JSON.stringify(pub).includes('200000'),'coût jamais public')
 // Composant en rupture : publication bloquée.
 products[0].qty=0
 assert.equal(packMath(d,products).available,0)
 assert.ok(validateTech(d,products).checks.find(c=>c.id==='packStock'&&!c.ok))
}

// 4. Activation pure : abonnement + installation, renouvellement prolonge.
{
 const products=[
  {id:'e',name:'Écono',kind:'Abonnement',techzone:{template:'abonnement',devices:3,days:30,volume:'Illimité',activation:'automatique'}},
  {id:'i',name:'Installation',kind:'Service',price:35000,techzone:{template:'service',install:true}},
  {id:'p',name:'Pack',kind:'Pack',parts:[{pid:'e',qty:1},{pid:'i',qty:1}],techzone:{template:'pack',installFree:true}}]
 const {subs,installs}=buildActivations({lines:[{pid:'p',qty:1}]},products,'2026-12-30')
 assert.equal(subs.length,1);assert.equal(subs[0].status,'Actif')
 assert.equal(subs[0].end,'2027-01-28')
 assert.equal(installs.length,1);assert.equal(installs[0].free,true)
 assert.equal(installs[0].status,'À planifier')
 const renewed=renewSubscription(subs[0],'2027-01-10')
 assert.equal(renewed.start,'2027-01-29','renouvellement après la fin en cours')
 assert.equal(renewed.end,'2027-02-27')
 assert.equal(renewed.renewals,1)
 assert.deepEqual(renewed.history,[{start:'2026-12-30',end:'2027-01-28'}],'période actuelle conservée dans l’historique')
 const late=renewSubscription(subs[0],'2027-03-01')
 assert.equal(late.start,'2027-03-01','abonnement expiré : repart d’aujourd’hui')
}

// 5. Catalogue démo TECHZONE : prix réels de Mpividy, démo étiquetée.
{
 reset()
 const shop=shopOf(asShop('techzone')())
 const byName=n=>shop.products.find(p=>p.name===n)
 assert.equal(byName('Pack Connectivité').price,349000)
 assert.equal(byName('Internet illimité Écono').price,49000)
 assert.equal(byName('Internet illimité Écono').techzone.devices,3)
 assert.equal(byName('Internet illimité Premium').price,65000)
 assert.equal(byName('Internet illimité Premium').techzone.devices,5)
 assert.equal(byName('Routeur Tenda F3').price,65000)
 const capteur=byName('Capteur KuWFi point à point 900 Mbps')
 assert.ok(capteur.techzone.specs.some(([k,v])=>v==='900 Mbps'))
 assert.ok(capteur.techzone.specs.some(([k,v])=>v==='5,8 GHz'))
 assert.equal(capteur.techzone.model,'','sans référence modèle inventée')
 assert.equal(capteur.techzone.demoPrice,true,'prix non réel étiqueté simulation')
 assert.equal(byName('Pack Connectivité').techzone.demoPrice,false)
 assert.equal(byName('Pack Connectivité').parts.length,5)
 assert.ok(available(shop,byName('Pack Connectivité'))>0)
 assert.ok(shop.products.some(p=>p.techzone?.template==='materiel'&&p.qty===0),'matériel en rupture démo')
 const mk=client(true)
 const packItem=mk.catalog.find(x=>x.name==='Pack Connectivité')
 assert.equal(packItem.techzone.saving,25000)
 assert.equal(packItem.techzone.components.length,5)
 assert.ok(mk.catalog.filter(x=>x.sid==='techzone').every(x=>!('cost' in x)))
}

// 6. Parcours complet : création pack Admin → publication → achat client,
// acompte sans activation, paiement intégral = abonnement actif,
// renouvellement, créneau d’installation, gestion Admin alimentée.
{
 reset()
 const admin=asShop('techzone')
 const shop=shopOf(admin())
 const d=emptyTechDraft('pack')
 const eco=shop.products.find(p=>p.name==='Internet illimité Écono')
 const router=shop.products.find(p=>p.name==='Routeur Tenda F3')
 const install=shop.products.find(p=>p.name==='Installation réseau')
 Object.assign(d,{name:'Pack Bureau TEST',price:120000,cost:80000,
  description:'Routeur + abonnement + installation pour bureau.',
  photos:['data:image/jpeg;base64,photo'],
  parts:[{pid:router.id,qty:1},{pid:eco.id,qty:1},{pid:install.id,qty:1}]})
 assert.equal(validateTech(d,shop.products).ready,true)
 assert.equal(techStepDone(d,5,shop.products),true)
 admin({op:'product',sid:'techzone',...techPayload(d,shop,'2026-12-30')})
 let mk=client(true)
 const item=mk.catalog.find(x=>x.name==='Pack Bureau TEST')
 assert.ok(item?.techzone,'pack publié visible client')
 assert.equal(item.techzone.saving,29000)
 // Panier mixte : pack + matériel + abonnement.
 const cam=mk.catalog.find(x=>x.name==='Caméra 4 MP')
 const prem=mk.catalog.find(x=>x.name==='Internet illimité Premium')
 mk=client(true,{op:'order',sid:'techzone',note:'Mialy · simulation',
  lines:[{sid:'techzone',pid:item.id,qty:1,price:item.price},
         {sid:'techzone',pid:cam.id,qty:1,price:cam.price},
         {sid:'techzone',pid:prem.id,qty:1,price:prem.price}],
  checkout:[{sid:'techzone',method:'techzone0'}]})
 let order=mk.orders.find(o=>o.lines.some(l=>l.pid===item.id))
 assert.ok(order,'commande mixte créée')
 assert.equal(order.techzonePending,true)
 assert.ok(!order.techzoneSubs,'aucun abonnement avant paiement')
 // Acompte partiel : aucune activation.
 mk=client(true,{op:'demoPartial',sid:'techzone',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.ok(order.paid>0&&order.paid<order.total)
 assert.ok(!order.techzoneSubs?.length,'acompte partiel : aucun abonnement actif')
 assert.equal(order.techzonePending,true,'message d’attente')
 // Paiement intégral confirmé : abonnements actifs + installation.
 mk=client(true,{op:'demoPay',sid:'techzone',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.techzoneSubs.length,2,'abonnement du pack + abonnement Premium')
 assert.ok(order.techzoneSubs.every(x=>x.status==='Actif'&&x.end>order.date))
 assert.equal(order.techzoneInstalls.length,1)
 assert.equal(order.techzoneInstalls[0].status,'À planifier')
 assert.equal(order.techzonePending,false)
 // Idempotence : recharger ne duplique pas.
 mk=client(true);order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.techzoneSubs.length,2)
 // Gestion Admin : abonnements vendus + installation à planifier.
 const shop2=shopOf(admin())
 assert.equal(shop2.biz.subscriptions.filter(x=>x.order===order.id).length,2)
 assert.equal(shop2.biz.installs.filter(x=>x.order===order.id).length,1)
 // Renouvellement prolonge la date de fin.
 const sub=order.techzoneSubs[0],before=sub.end
 mk=client(true,{op:'demoRenew',sid:'techzone',id:order.id,subId:sub.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.ok(order.techzoneSubs[0].end>before,'renouvellement prolonge')
 assert.equal(order.techzoneSubs[0].renewals,1)
 // Choix de créneau d’installation.
 mk=client(true,{op:'demoInstallSlot',sid:'techzone',id:order.id,
  installId:order.techzoneInstalls[0].id,slot:'2027-01-05T09:00'})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.techzoneInstalls[0].slot,'2027-01-05T09:00')
 assert.ok(order.techzoneInstalls[0].status.includes('Planifiée'))
}

// 7. Migration v2 → v3 : ancien catalogue TECHZONE remplacé,
// produit TECHZONE créé par l’utilisateur préservé.
{
 const old={simVersion:2,shops:[
  {id:'numerique',name:'Kanto Digital',products:[]},
  {id:'location',name:'Mada Location',products:[]},
  {id:'mode',name:'Mode boutique',products:[]},
  {id:'techzone',name:'TECHZONE',products:[
   {id:'old1',name:'Kit Internet complet',kind:'Pack',price:349000,qty:0,visible:true},
   {id:'old2',name:'Routeur Tenda F3 2G',kind:'Physique',price:70000,qty:15,visible:true},
   {id:'user1',name:'Mon routeur bureau',kind:'Physique',price:90000,qty:2,visible:true,
    techzone:{template:'materiel',photos:[],specs:[]}}
  ]}
 ]}
 const migrated=migrateData(structuredClone(old))
 assert.equal(migrated.simVersion,SIM_VERSION)
 const shop=migrated.shops.find(x=>x.id==='techzone')
 assert.ok(shop.products.some(p=>p.name==='Pack Connectivité'),'nouveau pack')
 assert.ok(!shop.products.some(p=>p.name==='Kit Internet complet'),'ancien kit écarté')
 assert.ok(!shop.products.some(p=>p.name==='Routeur Tenda F3 2G'),'ancien routeur écarté')
 assert.ok(shop.products.some(p=>p.name==='Mon routeur bureau'),'produit utilisateur préservé')
 assert.equal(migrateData(migrated),migrated,'idempotence')
}

// 8. Garde-fous source : entrée directe, client, remarques Mode corrigées.
{
 const editor=fs.readFileSync(new URL('./app/ProductEditor.jsx',import.meta.url),'utf8')
 assert.ok(editor.includes('TechStudio')&&editor.includes("s.id==='techzone'"))
 const studio=fs.readFileSync(new URL('./app/TechStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes('accept="image/*"')&&studio.includes('Publier maintenant'))
 assert.ok(studio.includes('Composants du pack')&&studio.includes('Nombre d’appareils'))
 assert.ok(!studio.includes('Pointures')&&!studio.includes('Couleurs'))
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('techDetail9')&&marche.includes('subscriptions9'))
 assert.ok(marche.includes('Mes abonnements')&&marche.includes('demoRenew')&&marche.includes('demoInstallSlot'))
 assert.ok(marche.includes('Vérifier ma zone couverte'))
 assert.ok(marche.includes("sel.color?size+' épuisé pour la couleur choisie':size+' épuisé'"),
  'remarque Mode : texte épuisé seulement après choix de couleur')
 assert.ok(marche.includes('const solo=included.length===1&&!ship&&!rebate'),
  'remarque Mode : prix de ligne masqué quand il répète le total')
 const page=fs.readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('Abonnements Internet')&&page.includes('Installations à planifier'))
}

// 9. Migration v3 → v4 : ancien catalogue TECHZONE d'une itération
// intermédiaire (Illimité Essentiel/Plus, Antenne 4G, Box, Dépannage,
// Remise en service) écarté même avec objet techzone ; produits
// utilisateur (TZ-####, REF-####, numérique NUM-###) préservés.
{
 const old={simVersion:3,shops:[
  {id:'numerique',name:'Kanto Digital',products:[
   {id:'u-num',name:'Mon ebook perso',kind:'Numérique',price:9000,qty:0,visible:true,sku:'NUM-042',
    digital:{template:'fichier',contents:[]}}]},
  {id:'location',name:'Mada Location',products:[
   {id:'old-loc',name:'Vidéoprojecteur HD',kind:'Location',price:65000,qty:4,visible:true,sku:'LOC-001'}]},
  {id:'mode',name:'Mode boutique',products:[]},
  {id:'techzone',name:'TECHZONE',products:[
   {id:'o1',name:'Illimité Essentiel',kind:'Abonnement',price:39000,qty:0,visible:true,sku:'TEC-001',
    techzone:{template:'abonnement',devices:2,days:30}},
   {id:'o2',name:'Illimité Plus',kind:'Abonnement',price:59000,qty:0,visible:true,sku:'TEC-002'},
   {id:'o3',name:'Antenne 4G',kind:'Physique',price:150000,qty:5,visible:true,sku:'TEC-003'},
   {id:'o4',name:'Box Wifi 4G',kind:'Physique',price:80000,qty:5,visible:true,sku:'TEC-004'},
   {id:'o5',name:'Dépannage à domicile',kind:'Service',price:20000,qty:0,visible:true,sku:'TEC-005'},
   {id:'o6',name:'Remise en service',kind:'Service',price:10000,qty:0,visible:true,sku:'TEC-006'},
   {id:'o7',name:'Pack Connectivité',kind:'Pack',price:349000,qty:0,visible:true,sku:'TEC-007',
    parts:[{pid:'o4',qty:1},{pid:'o1',qty:1}]},
   {id:'u1',name:'Mon routeur bureau',kind:'Physique',price:90000,qty:2,visible:true,sku:'TZ-0007',
    techzone:{template:'materiel',photos:[],specs:[]}},
   {id:'u2',name:'Accessoire perso',kind:'Physique',price:5000,qty:3,visible:true,sku:'REF-0012'}
  ]}
 ]}
 const migrated=migrateData(structuredClone(old))
 assert.equal(migrated.simVersion,SIM_VERSION)
 const shop=migrated.shops.find(x=>x.id==='techzone')
 const names=shop.products.map(p=>p.name)
 for(const gone of ['Illimité Essentiel','Illimité Plus','Antenne 4G','Box Wifi 4G','Dépannage à domicile','Remise en service'])
  assert.ok(!names.includes(gone),'ancien produit écarté : '+gone)
 const eco=shop.products.find(p=>p.name==='Internet illimité Écono')
 assert.equal(eco.price,49000);assert.equal(eco.techzone.devices,3)
 const prem=shop.products.find(p=>p.name==='Internet illimité Premium')
 assert.equal(prem.price,65000);assert.equal(prem.techzone.devices,5)
 const pack=shop.products.find(p=>p.name==='Pack Connectivité')
 assert.equal(pack.parts.length,5,'pack actuel, pas l’ancien')
 assert.ok(names.includes('Capteur KuWFi point à point 900 Mbps'))
 assert.ok(names.includes('Routeur Tenda F3'))
 assert.ok(names.includes('Mon routeur bureau'),'produit utilisateur TZ préservé')
 assert.ok(names.includes('Accessoire perso'),'produit utilisateur REF préservé')
 assert.ok(migrated.shops.find(x=>x.id==='numerique').products.some(p=>p.name==='Mon ebook perso'),
  'produit numérique utilisateur NUM préservé')
 assert.equal(migrated.shops.find(x=>x.id==='location').products.filter(p=>p.name==='Vidéoprojecteur HD').length,1,
  'ancien produit location remplacé, pas doublé')
}

// 10. Persistance malgré quota localStorage : brouillons lourds +
// écriture qui échoue au-delà d'un plafond. Commande, acompte, solde,
// abonnement, créneau et rechargement doivent rester cohérents
// (avant : « Commande non payable / introuvable / Accès refusé »).
{
 const backing=new Map()
 const QUOTA=150000
 globalThis.localStorage={
  getItem:k=>backing.has(k)?backing.get(k):null,
  setItem:(k,v)=>{v=String(v)
   const total=[...backing.entries()].reduce((n,[kk,vv])=>n+(kk===k?0:vv.length),0)+v.length
   if(total>QUOTA)throw Error('QuotaExceededError')
   backing.set(k,v)},
  removeItem:k=>backing.delete(k)}
 Object.defineProperty(globalThis.localStorage,'length',{get:()=>backing.size})
 globalThis.localStorage.key=i=>[...backing.keys()][i]
 // Object.keys(localStorage) doit voir les clés : on les expose.
 const syncKeys=()=>{for(const k of Object.keys(globalThis.localStorage))
   if(!['getItem','setItem','removeItem','key','length'].includes(k))delete globalThis.localStorage[k]
  for(const k of backing.keys())globalThis.localStorage[k]=backing.get(k)}
 const rawSet=globalThis.localStorage.setItem.bind(globalThis.localStorage)
 globalThis.localStorage.setItem=(k,v)=>{rawSet(k,v);syncKeys()}
 const rawRemove=globalThis.localStorage.removeItem.bind(globalThis.localStorage)
 globalThis.localStorage.removeItem=k=>{rawRemove(k);syncKeys()}
 backing.set('tb.techDraft.techzone','x'.repeat(120000));syncKeys()
 reset()
 let mk=client(true)
 const pack=mk.catalog.find(x=>x.name==='Pack Connectivité')
 assert.ok(pack?.techzone,'catalogue actuel après reset')
 mk=client(true,{op:'order',sid:'techzone',note:'Mialy · simulation',
  lines:[{sid:'techzone',pid:pack.id,qty:1,price:pack.price}],
  checkout:[{sid:'techzone',method:'techzone0'}]})
 let order=mk.orders.find(o=>o.lines.some(l=>l.pid===pack.id))
 assert.ok(order,'commande créée malgré le quota')
 mk=client(true,{op:'demoPartial',sid:'techzone',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.ok(order.paid>0&&order.paid<order.total,'acompte enregistré')
 assert.ok(!order.techzoneSubs?.length,'acompte : pas encore d’abonnement')
 // Rechargement simulé : la commande partiellement payée persiste.
 mk=client(true);order=mk.orders.find(o=>o.id===order.id)
 assert.ok(order&&order.paid>0,'commande persistée après rechargement')
 mk=client(true,{op:'demoPay',sid:'techzone',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.paid,order.total,'solde payé après acompte')
 assert.equal(order.techzoneSubs.length,1,'abonnement activé')
 assert.equal(order.techzoneInstalls.length,1,'installation à planifier')
 mk=client(true,{op:'demoInstallSlot',sid:'techzone',id:order.id,
  installId:order.techzoneInstalls[0].id,slot:'2027-01-05T09:00'})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.techzoneInstalls[0].slot,'2027-01-05T09:00','créneau confirmé')
 const subBefore=order.techzoneSubs[0]
 mk=client(true,{op:'demoRenew',sid:'techzone',id:order.id,subId:subBefore.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.deepEqual(order.techzoneSubs[0].history,[{start:subBefore.start,end:subBefore.end}],
  'renouvellement : période actuelle conservée')
 assert.ok(order.techzoneSubs[0].end>subBefore.end,'renouvellement prolonge')
 mk=client(true);order=mk.orders.find(o=>o.id===order.id)
 assert.ok(order?.techzoneSubs?.length,'abonnement persisté après rechargement')
 delete globalThis.localStorage
 reset()
}

// 11. Garde-fous source des redondances corrigées.
{
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes("(p.techzone?.demoPrice||p.location?.demoPrice||p.resto?.demoPrice)?'<div class=\"excerptBadgeRow9\">"),
  'étiquette prix de démonstration sur les cartes client')
 assert.ok(marche.includes('Période actuelle')&&marche.includes('Renouvellement : du'),
  'période actuelle + renouvellement affichés')
 assert.ok(!marche.includes("'<details '+(x.method.number?'open':'')"),
  'formulaire de déclaration replié')
 assert.ok(marche.includes('Paiement à confirmer'),'frise honnête avant paiement')
 assert.ok(marche.includes('<summary>Composants du pack'),'fiche pack allégée')
 const page=fs.readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('(x.techzone?.demoPrice||x.location?.demoPrice||x.resto?.demoPrice)&&<small>Prix de démonstration'),
  'étiquette prix de démonstration sur les cartes Admin')
 const studio=fs.readFileSync(new URL('./app/TechStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes("'À voir'"),'étape non affichée pas marquée Fait')
}

// 12. Persistance : migration préservant les commandes, ancien
// catalogue TECHZONE écarté (Starlink jamais validé), produit
// utilisateur préservé, étiquettes prix de démonstration cohérentes.
{
 const old={simVersion:4,rev:7,buyers:[{uid:'demo_client',profile:{name:'Mialy'}}],requests:[],seen:[],shops:[
  {id:'numerique',name:'Kanto Digital',products:[],orders:[],members:[]},
  {id:'location',name:'Mada Location',products:[],orders:[],members:[]},
  {id:'mode',name:'Mode boutique',products:[],orders:[],members:[]},
  {id:'techzone',name:'TECHZONE',members:[],products:[
   {id:'s1',name:'Starlink Illimité Écono',kind:'Abonnement',price:49000,qty:0,visible:true,sku:'TEC-008',
    techzone:{template:'abonnement',devices:3,days:30}},
   {id:'s2',name:'Starlink Illimité Premium',kind:'Abonnement',price:65000,qty:0,visible:true,sku:'TEC-009',
    techzone:{template:'abonnement',devices:5,days:30}},
   {id:'s3',name:'Antenne extérieure',kind:'Physique',price:180000,qty:4,visible:true,sku:'TEC-010',
    techzone:{template:'materiel',photos:[],specs:[]}},
   {id:'s4',name:'Installation à domicile',kind:'Service',price:35000,qty:0,visible:true,sku:'TEC-011',
    techzone:{template:'service',photos:[]}},
   {id:'u9',name:'Routeur TEST',kind:'Physique',price:70000,qty:3,visible:true,sku:'TZ-0012',
    techzone:{template:'materiel',photos:[],specs:[]}}
  ],orders:[
   {id:'order-old-1',user:'demo_client',email:'mialy@demo.invalid',date:'2026-12-30',status:'En attente',
    total:349000,paid:100000,note:'Mialy',lines:[{pid:'s1',name:'Starlink Illimité Écono',qty:1,price:49000}]}
  ],biz:{subscriptions:[{id:'sub-old',subId:'sub-old-1',name:'Écono',status:'Actif'}],
        installs:[{id:'inst-old',installId:'inst-old-1',pid:'s3',status:'Étude'}],
        inbox:[{id:'msg-old',user:'demo_client',from:'Boutique',msg:'Bonjour'}]}}
 ]}
 const migrated=migrateData(structuredClone(old))
 const shop=migrated.shops.find(x=>x.id==='techzone')
 const names=shop.products.map(p=>p.name)
 assert.ok(!names.some(n=>/Starlink/i.test(n)),'Starlink retiré : jamais validé par Mpividy')
 assert.ok(!names.includes('Antenne extérieure'),'antenne extérieure ancien catalogue écartée')
 assert.ok(!names.includes('Installation à domicile'),'installation à domicile ancien catalogue écartée')
 assert.ok(names.includes('Routeur TEST'),'produit utilisateur préservé')
 const kept=shop.orders.find(o=>o.id==='order-old-1')
 assert.ok(kept,'commande préservée par la migration')
 assert.equal(kept.paid,100000,'acompte préservé')
 assert.ok(shop.biz.subscriptions.some(x=>x.subId==='sub-old-1'),'abonnement préservé')
 assert.ok(shop.biz.installs.some(x=>x.installId==='inst-old-1'),'installation préservée')
 assert.ok(shop.biz.inbox.some(x=>x.id==='msg-old'),'message préservé')
 // Étiquettes : seuls les prix inventés sont « de démonstration ».
 const byName=n=>shop.products.find(p=>p.name===n)
 for(const real of ['Internet illimité Écono','Internet illimité Premium','Routeur Tenda F3','Pack Connectivité'])
  assert.equal(byName(real).techzone.demoPrice,false,real+' : prix réel, pas d’étiquette')
 for(const demo of ['Capteur KuWFi point à point 900 Mbps','Câble réseau RJ45','Caméra 4 MP','Point d’accès Wi-Fi','Switch réseau 8 ports','Installation réseau'])
  assert.equal(byName(demo).techzone.demoPrice,true,demo+' : prix de démonstration étiqueté')
}

console.log('techzone-test OK')
