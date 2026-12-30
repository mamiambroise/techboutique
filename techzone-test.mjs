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

console.log('techzone-test OK')
