// Tests boutique Mada Location (simulation) : véhicules, matériel
// événementiel, salles, décoration — réservation de A à Z.
import assert from 'node:assert'
import fs from 'node:fs'
import {emptyRentDraft,validateRent,rentPayload,publicLocation,rentQuote,
 rentAvailability,unavailableDays,cancelQuote,duplicateRentDraft,rentStepDone,addDays}
 from './app/location-studio.js'
import {reset,asShop,client,migrateData,dedupeRentals,SIM_VERSION} from './app/simulations.js'

const shopOf=view=>view.shops.find(s=>s.id==='location')
const todayStr=new Date(Date.now()+10800000).toISOString().slice(0,10)

// 1. Devis : durée × prix, dégressif, livraison, caution séparée, acompte.
{
 const d=emptyRentDraft('vehicule')
 Object.assign(d,{name:'Citadine test',priceDay:80000,priceHour:15000,
  discountDays:5,discountPct:10,deposit:300000,acomptePct:30,deliveryFee:10000,
  qty:2,photos:['data:image/jpeg;base64,x'],specs:{places:'5',carburant:'Essence'}})
 const q=rentQuote(d,{start:'2027-02-01',end:'2027-02-05',qty:1,delivery:true})
 assert.equal(q.duration,5)
 assert.equal(q.subtotal,400000)
 assert.equal(q.discount,40000,'dégressif 10 % dès 5 jours')
 assert.equal(q.total,370000,'400 000 - 40 000 + 10 000 livraison')
 assert.equal(q.deposit,300000,'caution séparée du total')
 assert.equal(q.acompte,111000,'acompte 30 %')
 assert.equal(q.reste,259000)
 const h=rentQuote(d,{start:'2027-02-01',end:'2027-02-01',hours:4,qty:1})
 assert.equal(h.unit,'heure');assert.equal(h.total,60000,'location horaire le même jour')
 const noDep=rentQuote({...d,depositWaived:true},{start:'2027-02-01',end:'2027-02-02'})
 assert.equal(noDep.deposit,0,'sans caution')
 assert.equal(duplicateRentDraft(d).name,'Citadine test (copie)')
}

// 2. Publication bloquée : photo, prix, caution, disponibilité.
{
 const d=emptyRentDraft('salle');d.name='Salle test'
 let v=validateRent(d)
 assert.equal(v.ready,false)
 assert.ok(v.checks.find(c=>c.id==='photo'&&!c.ok))
 assert.ok(v.checks.find(c=>c.id==='price'&&!c.ok))
 assert.ok(v.checks.find(c=>c.id==='deposit'&&!c.ok),'caution ou mention sans caution obligatoire')
 d.photos=['data:image/jpeg;base64,x'];d.rateUnit='événement';d.priceEvent=500000
 d.specs={capacite:'100'}
 assert.ok(validateRent(d).checks.find(c=>c.id==='deposit'&&!c.ok))
 d.depositWaived=true
 assert.equal(validateRent(d).ready,true,'sans caution explicite : publiable')
 d.depositWaived=false;d.deposit=200000;d.qty=0
 assert.ok(validateRent(d).checks.find(c=>c.id==='qty'&&!c.ok),'disponibilité bloquante')
 d.qty=1
 assert.equal(validateRent(d).ready,true)
 assert.equal(rentStepDone(d,6),true)
 const payload=rentPayload(d,{products:[]})
 assert.equal(payload.kind,'Location');assert.equal(payload.unit,'événement')
 assert.equal(payload.options.resource,'Salle');assert.equal(payload.options.capacity,100)
 assert.ok(payload.sku.startsWith('RENT-'),'SKU utilisateur distinct du catalogue démo')
 const pub=publicLocation({kind:'Location',qty:1,cost:123456,location:payload.location},{products:[],biz:{rentals:[]},orders:[]})
 assert.ok(!JSON.stringify(pub).includes('123456'),'coût interne jamais public')
}

// 3. Disponibilité : confirmées et blocages comptent, attente non.
{
 const d={qty:1,blocks:[{start:'2027-03-10',end:'2027-03-11',reason:'Maintenance'}]}
 const bookings=[
  {start:'2027-03-01',end:'2027-03-03',qty:1,status:'Confirmée'},
  {start:'2027-03-05',end:'2027-03-06',qty:1,status:'En attente de confirmation'}]
 assert.equal(rentAvailability(d,bookings,{start:'2027-03-02',end:'2027-03-02'}).ok,false,'confirmée bloque')
 assert.equal(rentAvailability(d,bookings,{start:'2027-03-05',end:'2027-03-06'}).ok,true,
  'en attente ne bloque pas définitivement')
 assert.equal(rentAvailability(d,bookings,{start:'2027-03-10',end:'2027-03-10'}).ok,false,'blocage maintenance')
 const out=unavailableDays(d,bookings,'2027-03-01',12)
 assert.deepEqual(out,['2027-03-01','2027-03-02','2027-03-03','2027-03-10','2027-03-11'])
 const two={qty:2,blocks:[]}
 assert.equal(rentAvailability(two,bookings,{start:'2027-03-02',end:'2027-03-02',qty:1}).ok,true,
  'quantité prise en compte : 2 exemplaires, 1 pris')
 assert.equal(rentAvailability(two,bookings,{start:'2027-03-02',end:'2027-03-02',qty:2}).ok,false)
}

// 4. Annulation selon délai.
{
 const r={start:'2027-04-10',paid:100000,cancelDays:3,cancelRefundPct:100}
 assert.deepEqual(cancelQuote(r,'2027-04-01'),{daysLeft:9,inTime:true,refundPct:100,refund:100000})
 const late=cancelQuote(r,'2027-04-09')
 assert.equal(late.inTime,false);assert.equal(late.refund,0,'trop tard : aucun remboursement')
}

// 5. Catalogue démo Mada Location + réservations créant des dates pleines.
reset()
{
 const shop=shopOf(asShop('location')())
 const names=shop.products.map(p=>p.name)
 for(const n of ['Voiture citadine','Minibus 15 places','4×4 tout-terrain','Vidéoprojecteur HD',
  'Sono complète','Salle Ravinala','Salle de réunion','Pack décoration mariage','Tables et chaises (lot)'])
  assert.ok(names.includes(n),'catalogue démo : '+n)
 assert.ok(shop.products.filter(p=>p.location).every(p=>p.location.demoPrice),
  'tous les prix location étiquetés démonstration')
 assert.ok(shop.biz.rentals.some(r=>r.status==='Confirmée'),'réservations démo confirmées')
 const mk=client(true)
 const minibus=mk.catalog.find(p=>p.name==='Minibus 15 places')
 assert.equal(minibus.location.demoPrice,true)
 assert.ok(minibus.location.bookings.length>=1,'dates indisponibles exposées sans nom de client')
 assert.ok(!JSON.stringify(minibus.location).includes('Fara'),'aucun nom de client dans le résumé public')
 assert.ok(minibus.location.blocks.length>=1,'blocage maintenance exposé')
 assert.equal(minibus.attributes.find(([k])=>k==='Chauffeur')?.[1],'Avec chauffeur',
  'Minibus : chauffeur cohérent entre caractéristiques et attributs')
 assert.equal(minibus.location.specs.find(([k])=>k==='Chauffeur')?.[1],'Avec chauffeur')
}

// 6. Parcours complet : création Admin → publication → réservation
// client → acompte sans confirmation → paiement intégral confirme et
// bloque → prolongation → gestion Admin → persistance.
reset()
{
 const admin=asShop('location')
 const draft=emptyRentDraft('materiel')
 Object.assign(draft,{name:'Écran LED test',priceDay:90000,priceHour:20000,deposit:200000,
  acomptePct:30,deliveryFee:5000,qty:1,photos:['data:image/jpeg;base64,x'],
  specs:{puissance:'P3.9',resolution:'Full HD'},description:'Écran LED de test (simulation).'})
 assert.equal(validateRent(draft).ready,true)
 const view=admin({op:'product',sid:'location',...rentPayload(draft,shopOf(admin()))})
 const created=shopOf(view).products.find(p=>p.name==='Écran LED test')
 assert.ok(created?.location,'produit location créé avec son objet location')
 assert.equal(created.visible,true,'publié')

 let mk=client(true)
 const item=mk.catalog.find(p=>p.id===created.id)
 assert.ok(item?.location,'visible côté client Mialy')
 const start=addDays(todayStr,10),end=addDays(todayStr,12)
 mk=client(true,{op:'order',sid:'location',note:'Mialy · simulation',
  lines:[{sid:'location',pid:item.id,qty:1,price:item.price*3,periods:3}],
  checkout:[{sid:'location',method:'location0',start}],
  rentals:[{sid:'location',pid:item.id,start,end,hours:0,qty:1,delivery:true}]})
 let order=mk.orders.find(o=>o.lines.some(l=>l.pid===item.id))
 assert.ok(order,'commande location créée')
 assert.equal(order.total,275000,'3 jours × 90 000 + 5 000 livraison')
 assert.equal(order.locationRentals.length,1)
 assert.equal(order.locationRentals[0].status,'En attente de confirmation')
 assert.equal(order.locationRentals[0].deposit,200000,'caution séparée')
 assert.equal(order.locationPending,true)
 // Acompte partiel : toujours pas confirmé, dates pas bloquées.
 mk=client(true,{op:'demoPartial',sid:'location',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.paid,82500,'acompte simulé = acompte prévu au devis (30 % de 275 000), pas 50 %')
 assert.equal(order.locationRentals[0].acompte,82500)
 assert.equal(order.locationRentals[0].status,'En attente de confirmation',
  'acompte seul : pas de confirmation définitive')
 // Paiement intégral confirmé : réservation confirmée, dates bloquées.
 mk=client(true,{op:'demoPay',sid:'location',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.locationRentals[0].status,'Confirmée')
 assert.equal(order.locationPending,false)
 mk=client(true)
 const after=mk.catalog.find(p=>p.id===created.id)
 assert.ok(after.location.bookings.some(b=>b.start===start&&b.end===end),
  'dates bloquées au calendrier après confirmation')
 assert.equal(after.inStock,true,'liste/recherche : pas Épuisé global, disponibilité par dates')
 assert.ok(after.locationFreeDays>0&&after.locationFreeDays<60)
 // Double réservation refusée sur les mêmes dates (1 seul exemplaire).
 assert.throws(()=>client(true,{op:'order',sid:'location',note:'Mialy · simulation',
  lines:[{sid:'location',pid:item.id,qty:1,price:item.price,periods:1}],
  checkout:[{sid:'location',method:'location0',start}],
  rentals:[{sid:'location',pid:item.id,start,end:start,hours:0,qty:1,delivery:false}]}),
  /Dates indisponibles/,'double réservation refusée')
 // Prolongation d’un jour si libre.
 const rentalId=order.locationRentals[0].id
 mk=client(true,{op:'demoExtendRental',sid:'location',id:order.id,rentalId})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.locationRentals[0].end,addDays(end,1),'prolongation +1 jour')
 assert.equal(order.total,275000+90000,'prolongation facturée')
 assert.equal(order.paid,275000,'prolongation non auto-payée : reste dû')
 assert.equal(order.total-order.paid,90000,'jour ajouté à régler')
 assert.equal(order.locationRentals[0].acompte,109500,'acompte prévu recalculé sur le nouveau total')
 assert.equal(order.payment,'Partiellement payé','statut honnête, pas payé intégralement')
 // Gestion Admin : réservation visible.
 const shop2=shopOf(admin())
 assert.ok(shop2.biz.rentals.some(r=>r.id===rentalId&&r.status==='Confirmée'),
  'réservation visible en gestion Admin')
 // Persistance après rechargement (nouvelle lecture complète).
 mk=client(true);order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.locationRentals[0].status,'Confirmée','persistance après rechargement')
 assert.equal(order.locationRentals[0].end,addDays(end,1))
 // Annulation selon conditions : remboursement simulé, dates libérées.
 mk=client(true,{op:'demoCancelRental',sid:'location',id:order.id,rentalId})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.locationRentals[0].status,'Annulée')
 assert.equal(order.status,'Annulée')
 assert.ok(order.locationRentals[0].refund<=275000,'remboursement plafonné au réellement payé')
 assert.equal(order.locationRentals[0].refund,275000,'remboursement = payé, jamais le total prolongé')
 mk=client(true)
 const freed=mk.catalog.find(p=>p.id===created.id)
 assert.ok(!freed.location.bookings.some(b=>b.start===start),'dates libérées après annulation')
}

// 7. Migration : ancien catalogue location remplacé, produit location
// créé par l’utilisateur (RENT-####) préservé.
{
 const old={simVersion:5,shops:[
  {id:'numerique',name:'Kanto Digital',products:[]},
  {id:'location',name:'Mada Location',products:[
   {id:'old1',name:'Arche de mariage',kind:'Location',price:120000,qty:3,visible:true,sku:'LOC-006'},
   {id:'user1',name:'Mon vidéoprojecteur perso',kind:'Location',price:70000,qty:1,visible:true,
    sku:'RENT-0007',location:{template:'materiel',photos:[],specs:[]}}]},
  {id:'mode',name:'Mode boutique',products:[]},
  {id:'techzone',name:'TECHZONE',products:[]}]}
 const migrated=migrateData(structuredClone(old))
 assert.equal(migrated.simVersion,SIM_VERSION)
 const shop=migrated.shops.find(x=>x.id==='location')
 assert.ok(shop.products.some(p=>p.name==='Minibus 15 places'),'nouveau catalogue location')
 assert.ok(!shop.products.some(p=>p.name==='Arche de mariage'),'ancien catalogue écarté')
 assert.ok(shop.products.some(p=>p.name==='Mon vidéoprojecteur perso'),'produit utilisateur préservé')
}

// 7b. Déduplication des réservations identiques + remboursement plafonné.
{
 const dup={id:'r1',pid:'p1',name:'Voiture',order:'o1',person:'Mialy Démo',start:'2027-05-01',end:'2027-05-03',qty:1,status:'En attente de confirmation',total:300000,deposit:400000,acompte:90000,paid:90000}
 const d={shops:[{id:'location',products:[],orders:[],members:[],biz:{rentals:[
  dup,{...dup,id:'r2'},{...dup,id:'r3'},
  {...dup,id:'r4',start:'2027-06-01',end:'2027-06-02'},
  {...dup,id:'r5',order:'o2'}]}}]}
 dedupeRentals(d)
 assert.equal(d.shops[0].biz.rentals.length,3,'3 identiques fusionnées, distinctes préservées')
 const q=cancelQuote({start:'2027-04-10',paid:300000,total:400000,cancelDays:3,cancelRefundPct:100},'2027-04-01')
 assert.equal(q.refund,300000,'annulation : jamais plus que le payé')
}

// 7c. Anciennes réservations dupliquées avec champs cachés différents
// (pid/total/caution), même commande ou commande absente : fusionnées.
// Deux commandes distinctes ou des dates distinctes : préservées.
{
 const base={name:'Minibus 15 places',person:'Fara Démo',start:'2026-12-31',end:'2027-01-02',
  qty:1,status:'En attente de confirmation',acompte:90000,paid:0}
 const d={shops:[{id:'location',products:[],orders:[],members:[],biz:{rentals:[
  {...base,id:'a',pid:'old1',order:'o1',total:300000,deposit:400000},
  {...base,id:'b',pid:'old2',order:'o1',total:240000,deposit:600000},
  {...base,id:'c',pid:'old3',total:300000,deposit:400000},
  {...base,id:'d',pid:'old1',order:'o2',total:300000,deposit:400000},
  {...base,id:'e',pid:'old1',order:'o3',start:'2027-02-01',end:'2027-02-02',total:300000,deposit:400000}]}}]}
 dedupeRentals(d)
 assert.equal(d.shops[0].biz.rentals.length,3,
  'doublons anciennes données fusionnés, commandes/dates distinctes préservées')
}

// 8. Garde-fous source : entrée directe, client, libellés TECHZONE.
{
 const editor=fs.readFileSync(new URL('./app/ProductEditor.jsx',import.meta.url),'utf8')
 assert.ok(editor.includes('LocationStudio')&&editor.includes("s.id==='location'"))
 const studio=fs.readFileSync(new URL('./app/LocationStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes('accept="image/*"')&&studio.includes('Publier maintenant'))
 assert.ok(studio.includes('Caution remboursable')&&studio.includes('Sans caution'))
 assert.ok(!studio.includes('Pointures')&&!studio.includes('Couleurs'),
  'aucun champ taille/couleur pour la location')
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('locationDetail9')&&marche.includes('rentals9'))
 assert.ok(marche.includes('Mes locations')&&marche.includes('demoCancelRental')&&marche.includes('demoExtendRental'))
 assert.ok(marche.includes('Acompte de réservation à payer maintenant')&&marche.includes('Caution séparée à la remise'),
  'panier : acompte, reste et caution distingués')
 assert.ok(!marche.includes("kind==='Location')?'<label>Début de location'"),
  'panier : plus de champ Début redondant quand les dates sont choisies')
 assert.ok(marche.includes('Début (JJ/MM/AAAA)'),'dates en français JJ/MM/AAAA')
 assert.ok(marche.includes('Complet sur les 60 prochains jours'),'liste : disponibilité par dates')
 assert.ok(marche.includes("btn('rentals',icon('Car')+' Mes locations','primary')"),'onglet Mes locations actif')
 const sims2=fs.readFileSync(new URL('./app/simulations.js',import.meta.url),'utf8')
 assert.ok(!sims2.includes('SIM-PROLONGATION'),'prolongation jamais auto-payée')
 assert.ok(marche.includes("inst.slot?'Installation planifiée':'Installation à planifier'"),
  'libellé TECHZONE : titre installation selon créneau')
 const retail=fs.readFileSync(new URL('./app/Retail.jsx',import.meta.url),'utf8')
 assert.ok(retail.includes('Période actuelle')&&retail.includes('Renouvellement'),
  'libellé TECHZONE : Admin abonnement période actuelle + renouvellement')
 const sims=fs.readFileSync(new URL('./app/simulations.js',import.meta.url),'utf8')
 assert.ok(sims.includes("status:'À planifier',order:o.id,installId:inst.id}"),
  'libellé TECHZONE : installation plus étiquetée Étude')
 const page=fs.readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('Réservations Mada Location')&&page.includes('Cautions en attente'))
 assert.ok(page.includes('seenRent')&&page.includes('r.count>1'),
  'résumé Admin : lignes identiques dédupliquées avec compteur')
 assert.ok(!marche.includes('type="date"'),'marché : plus de champ date natif MM/JJ/AAAA')
 assert.ok(marche.includes('parseFrDate9')&&marche.includes('rentDay'),
  'saisie JJ/MM/AAAA + calendrier cliquable')
 assert.ok(marche.includes('dateFr9(x.date)'),'date de commande en JJ/MM/AAAA')
 const commerce=fs.readFileSync(new URL('./app/Commerce.jsx',import.meta.url),'utf8')
 assert.ok(commerce.includes('dateFr(x.start)')&&commerce.includes('dateFr(o.date)'),
  'Admin Planning/commandes : dates JJ/MM/AAAA')
}
console.log('OK • Mada Location : devis, disponibilité, double réservation refusée, acompte sans confirmation, paiement intégral confirme, prolongation, annulation, persistance, migration')
