// Tests boutique restauration « Saveurs Mada » (simulation) :
// plats, menus, boissons — création, publication, commande avec options,
// gestion cuisine, de A à Z.
import assert from 'node:assert'
import fs from 'node:fs'
import {emptyRestoDraft,validateResto,restoPayload,publicResto,restoRemaining,restoLinePrice,
 menuSum,menuSaving,duplicateRestoDraft,restoStepDone,restoStageAfter}
 from './app/resto-studio.js'
import {reset,asShop,client,migrateData,SIM_VERSION} from './app/simulations.js'

const shopOf=view=>view.shops.find(s=>s.id==='resto')

// 1. Prix avec options : portion, accompagnement, suppléments, quantité.
{
 const z={price:18000,portions:[{id:'petit',label:'Petit',price:13500},
  {id:'normal',label:'Normal',price:18000},{id:'grand',label:'Grand',price:25200}],
  sides:[{id:'riz',label:'Riz blanc',price:0},{id:'frites',label:'Frites',price:2000}],
  extras:[{id:'oeuf',label:'Œuf en plus',price:1500},{id:'viande',label:'Viande en plus',price:6000}]}
 const line=restoLinePrice(z,{portion:'grand',side:'frites',cooking:'À point',extras:['oeuf'],qty:2})
 assert.equal(line.unit,28700,'25 200 + 2 000 frites + 1 500 œuf')
 assert.equal(line.total,57400)
 assert.ok(line.label.includes('Portion grand')&&line.label.includes('Frites'))
 const plain=restoLinePrice(z,{portion:'normal',side:'riz',extras:[],qty:1})
 assert.equal(plain.unit,18000,'accompagnement inclus : prix de base')
 assert.equal(restoStageAfter('En préparation','livraison'),'Prête')
 assert.equal(restoStageAfter('Prête','livraison'),'En livraison')
 assert.equal(restoStageAfter('Prête','retrait'),'À retirer')
 assert.equal(restoStageAfter('À retirer','retrait'),'Terminée')
}

// 2. Publication bloquée : photo, prix, catégorie, ingrédients / composants.
{
 const d=emptyRestoDraft('plat');d.name='Plat test'
 let v=validateResto(d)
 assert.equal(v.ready,false)
 assert.ok(v.checks.find(c=>c.id==='photo'&&!c.ok),'photo bloquante')
 assert.ok(v.checks.find(c=>c.id==='price'&&!c.ok),'prix bloquant')
 assert.ok(v.checks.find(c=>c.id==='ingredients'&&!c.ok),'ingrédients bloquants')
 d.photos=['data:image/jpeg;base64,x'];d.price=15000;d.ingredients='Bœuf, brèdes'
 assert.equal(validateResto(d).ready,true)
 d.price=0
 assert.equal(validateResto(d).ready,true,'produit gratuit d’appel à 0 Ar publiable')
 d.price=15000;d.portionsToday=''
 assert.ok(validateResto(d).checks.find(c=>c.id==='portions'&&!c.ok),'portions non indiquées bloquantes')
 d.portionsToday=0;d.unavailableToday=true
 assert.equal(validateResto(d).ready,true,'rupture du jour publiable, non commandable')
 assert.equal(restoStepDone(d,5),true)
 const payload=restoPayload(d,{products:[]})
 assert.equal(payload.kind,'Physique');assert.equal(payload.unit,'portion')
 assert.ok(payload.sku.startsWith('RESTO-'),'SKU utilisateur distinct du catalogue démo')
 assert.equal(duplicateRestoDraft(d).name,'Plat test (copie)')
 const pub=publicResto({kind:'Physique',qty:5,cost:987654,resto:payload.resto},{products:[],orders:[]})
 assert.ok(!JSON.stringify(pub).includes('987654'),'coût interne jamais public')
 // Menu : composants obligatoires, économie affichée.
 const menu=emptyRestoDraft('menu')
 Object.assign(menu,{name:'Menu test',photos:['data:image/jpeg;base64,x'],price:26000,
  components:[{pid:'a',name:'Salade',price:6000,qty:1,role:'Entrée'},
   {pid:'b',name:'Romazava',price:18000,qty:1,role:'Plat'},
   {pid:'c',name:'Jus',price:5000,qty:1,role:'Boisson'},
   {pid:'e',name:'Mofo gasy',price:3000,qty:1,role:'Dessert'}]})
 assert.equal(menuSum(menu),32000)
 assert.equal(menuSaving(menu),6000,'économie du menu')
 assert.equal(validateResto(menu).ready,true)
 menu.components=menu.components.slice(0,1)
 assert.ok(validateResto(menu).checks.find(c=>c.id==='components'&&!c.ok),'menu sans composants bloqué')
}

// 3. Catalogue démo Saveurs Mada, rupture du jour non commandable.
reset()
{
 const mk=client(true)
 assert.ok(mk.directory.some(s=>s.id==='resto'&&s.name==='Saveurs Mada'),'5e boutique de simulation')
 const resto=mk.catalog.filter(p=>p.sid==='resto')
 assert.equal(resto.length,12)
 for(const name of ['Romazava','Ravitoto',"Vary amin'anana",'Brochettes de zébu','Poulet rôti',
  'Poisson grillé','Soupe chinoise','Jus naturel du jour','Mofo gasy','Salade de crudités',
  'Menu du jour complet','Thé de bienvenue'])
  assert.ok(resto.some(p=>p.name===name),name+' à la carte')
 assert.ok(resto.every(p=>p.resto?.demoPrice),'prix étiquetés démonstration')
 const poisson=resto.find(p=>p.name==='Poisson grillé')
 assert.equal(poisson.inStock,false,'rupture du jour visible mais non commandable')
 assert.throws(()=>client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:poisson.id,qty:1,price:poisson.price}],
  resto:[{sid:'resto',pid:poisson.id,qty:1,side:'riz',fulfillment:'retrait'}],
  checkout:[{sid:'resto',method:'resto0'}]}),/rupture/i)
 const menu=resto.find(p=>p.name==='Menu du jour complet')
 assert.equal(menu.resto.menuSum,32000)
 assert.equal(menu.price,26000)
 const the=resto.find(p=>p.name==='Thé de bienvenue')
 assert.equal(the.price,0,'produit gratuit d’appel')
}

// 4. Parcours complet : création Admin → publication → commande client avec
// options → acompte sans préparation → paiement intégral → cuisine →
// portions décrémentées → gestion Admin.
{
 const draft=emptyRestoDraft('plat')
 Object.assign(draft,{name:'Plat TEST du chef',cat:'Plats malgaches',
  description:'Plat créé pendant le test.',ingredients:'Zébu, légumes, épices douces',
  allergens:'Aucun allergène majeur',spice:'Doux',price:20000,portionsToday:10,
  photos:['data:image/jpeg;base64,plat-test'],demoPrice:true})
 draft.portions=[{id:'normal',label:'Normal',price:20000},{id:'grand',label:'Grand',price:28000}]
 let adm=asShop('resto')()
 adm=asShop('resto')({op:'product',sid:'resto',...restoPayload(draft,shopOf(adm))})
 const created=shopOf(adm).products.find(p=>p.name==='Plat TEST du chef')
 assert.ok(created&&created.visible,'plat publié côté Admin')
 let mk=client(true)
 const item=mk.catalog.find(p=>p.id===created.id&&p.sid==='resto')
 assert.ok(item&&item.resto.remaining===10,'visible chez Mialy, 10 portions')
 assert.ok(!JSON.stringify(item).includes('cost'),'aucun coût interne chez le client')
 // Accompagnement obligatoire refusé sans choix.
 assert.throws(()=>client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:item.id,qty:1,price:item.price}],
  resto:[{sid:'resto',pid:item.id,qty:1,fulfillment:'retrait'}],
  checkout:[{sid:'resto',method:'resto0'}]}),/accompagnement/i)
 // Commande 2 portions grand + frites + œuf, livraison centre (3 000 Ar).
 mk=client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:item.id,qty:2,price:item.price}],
  resto:[{sid:'resto',pid:item.id,qty:2,portion:'grand',side:'frites',cooking:'À point',
   extras:['oeuf'],note:'sans piment',fulfillment:'livraison',wantedTime:'12:30'}],
  checkout:[{sid:'resto',method:'resto0',zone:'centre',address:'Anjoma'}]})
 let order=mk.orders.find(o=>o.resto&&o.lines.some(l=>l.pid===item.id))
 assert.ok(order,'commande resto créée')
 assert.equal(order.total,2*(28000+2000+1500)+3000,'options + livraison dans le total')
 assert.equal(order.resto.stage,'En attente de paiement')
 assert.equal(order.resto.wantedTime,'12:30')
 assert.equal(order.resto.lines[0].note,'sans piment')
 // Acompte partiel : cuisine toujours en attente, avancement refusé.
 mk=client(true,{op:'demoPartial',sid:'resto',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.ok(order.paid>0&&order.paid<order.total)
 assert.equal(order.resto.stage,'En attente de paiement','acompte : pas de préparation')
 assert.throws(()=>client(true,{op:'demoRestoAdvance',sid:'resto',id:order.id}),/paiement intégral/i)
 // Paiement intégral confirmé : préparation lancée, suivi en étapes.
 mk=client(true,{op:'demoPay',sid:'resto',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.resto.stage,'En préparation','paiement intégral : cuisine lancée')
 mk=client(true,{op:'demoRestoAdvance',sid:'resto',id:order.id})
 assert.equal(mk.orders.find(o=>o.id===order.id).resto.stage,'Prête')
 // Avancement côté Admin (gestion cuisine).
 adm=asShop('resto')({op:'demoRestoAdvance',sid:'resto',id:order.id})
 const admOrder=shopOf(adm).orders.find(o=>o.id===order.id)
 assert.equal(admOrder.resto.stage,'En livraison','Admin avance la cuisine')
 mk=client(true,{op:'demoRestoAdvance',sid:'resto',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.resto.stage,'Terminée')
 assert.equal(order.status,'Livrée')
 // Portions décrémentées : 10 - 2 = 8 restantes.
 const after=mk.catalog.find(p=>p.id===created.id&&p.sid==='resto')
 assert.equal(after.resto.remaining,8,'portions restantes après commande')
 // Recommande : les identifiants d’options sont conservés sur la commande.
 assert.equal(order.resto.lines[0].portion,'grand')
 assert.deepEqual(order.resto.lines[0].extras,['oeuf'])
}

// 5. Produit gratuit : commande à 0 Ar, préparation immédiate.
{
 let mk=client(true)
 const the=mk.catalog.find(p=>p.name==='Thé de bienvenue')
 mk=client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:the.id,qty:1,price:0}],
  resto:[{sid:'resto',pid:the.id,qty:1,fulfillment:'retrait'}],
  checkout:[{sid:'resto',method:'resto0'}]})
 const order=mk.orders.find(o=>o.resto&&o.total===0)
 assert.ok(order,'commande gratuite créée')
 assert.equal(order.resto.stage,'En préparation','gratuit : préparation sans paiement')
}

// 6. Migration : anciennes données 4 boutiques → 5, produit resto
// utilisateur (RESTO-####) préservé, ancien catalogue écarté.
{
 const old={simVersion:7,shops:[
  {id:'numerique',name:'Kanto Digital',products:[]},
  {id:'location',name:'Mada Location',products:[]},
  {id:'mode',name:'Mode boutique',products:[]},
  {id:'techzone',name:'TECHZONE',products:[]},
  {id:'resto',name:'Saveurs Mada',products:[
   {id:'old1',name:'Romazava',kind:'Physique',price:18000,qty:30,visible:true,sku:'RES-002'},
   {id:'user1',name:'Mon plat perso',kind:'Physique',price:21000,qty:5,visible:true,
    sku:'RESTO-0003',resto:{template:'plat',photos:[],sides:[],extras:[],portions:[]}}]}]}
 const migrated=migrateData(structuredClone(old))
 assert.equal(migrated.simVersion,SIM_VERSION)
 assert.equal(migrated.shops.length,6,'cinq boutiques démo + boutique suspendue Superadmin après migration')
 const shop=migrated.shops.find(x=>x.id==='resto')
 assert.ok(shop.products.some(p=>p.name==='Menu du jour complet'),'nouvelle carte Saveurs Mada')
 assert.ok(shop.products.some(p=>p.name==='Mon plat perso'),'produit utilisateur préservé')
 assert.equal(shop.products.filter(p=>p.name==='Romazava').length,1,'pas de doublon catalogue')
}

// 7. Persistance après rechargement (nouveau module, même stockage).
{
 const backing=new Map()
 const ls={getItem:k=>backing.has(k)?backing.get(k):null,
  setItem:(k,v)=>{backing.set(k,String(v));sync()},
  removeItem:k=>{backing.delete(k);sync()},
  key:i=>[...backing.keys()][i]??null}
 Object.defineProperty(ls,'length',{get:()=>backing.size})
 const sync=()=>{for(const k of Object.keys(ls))
   if(!['getItem','setItem','removeItem','key','length'].includes(k))delete ls[k]
  for(const k of backing.keys())ls[k]=backing.get(k)}
 globalThis.localStorage=ls
 const sim1=await import('./app/simulations.js?resto=1')
 sim1.reset()
 let mk=sim1.client(true)
 const rom=mk.catalog.find(p=>p.name==='Romazava')
 mk=sim1.client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:rom.id,qty:1,price:rom.price}],
  resto:[{sid:'resto',pid:rom.id,qty:1,side:'riz',note:'sans piment',fulfillment:'retrait'}],
  checkout:[{sid:'resto',method:'resto0'}]})
 const oid=mk.orders.find(o=>o.resto).id
 const sim2=await import('./app/simulations.js?resto=2')
 mk=sim2.client(true)
 const reloaded=mk.orders.find(o=>o.id===oid)
 assert.ok(reloaded&&reloaded.resto,'commande resto persistante après rechargement')
 assert.equal(reloaded.resto.lines[0].note,'sans piment')
 delete globalThis.localStorage
 reset()
}

// 8. Libellé Location recalculé : ancienne commande prolongée/annulée
// « 3 × 1 jour » devient « 4 × 1 jour » après prolongation.
{
 reset()
 let mk=client(true)
 const car=mk.catalog.find(p=>p.sid==='location'&&p.location?.template==='vehicule'&&p.inStock)
 const start=new Date(Date.now()+7*86400000).toISOString().slice(0,10)
 const end=new Date(Date.now()+9*86400000).toISOString().slice(0,10)
 mk=client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'location',pid:car.id,qty:1,periods:3,price:car.price*3}],
  rentals:[{sid:'location',pid:car.id,start,end,qty:1,delivery:false}],
  checkout:[{sid:'location',method:'location0'}]})
 let order=mk.orders.find(o=>o.locationRentals?.length)
 assert.ok(order,'réservation location créée')
 mk=client(true,{op:'demoPay',sid:'location',id:order.id})
 order=mk.orders.find(o=>o.id===order.id)
 const rentalId=order.locationRentals[0].id
 mk=client(true,{op:'demoExtendRental',sid:'location',id:order.id,rentalId})
 order=mk.orders.find(o=>o.id===order.id)
 assert.equal(order.locationRentals[0].duration,4,'prolongation : 4 jours')
 assert.ok(order.lines.some(l=>l.name.includes('4 × 1 jour')),
  'libellé recalculé après prolongation : '+order.lines.map(l=>l.name).join(' | '))
}

// 9. Garde-fous source : studio direct, fiche client, suivi, recommande.
{
 const editor=fs.readFileSync(new URL('./app/ProductEditor.jsx',import.meta.url),'utf8')
 assert.ok(editor.includes("s.id==='resto'"),'entrée directe Studio restauration')
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 for(const needle of ['restoDetail9','Mes commandes resto','restoReorder','demoRestoAdvance',
  'Rupture du jour','sans piment'])
  assert.ok(marche.includes(needle),'marché : '+needle)
 const page=fs.readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('Cuisine Saveurs Mada'),'gestion cuisine Admin')
}


// 10. Défauts du test navigateur : Terminée atteignable et idempotente,
// portions décrémentées une seule fois, menu rupture cohérente,
// statuts génériques synchronisés sur l'étape cuisine.
{
 reset()
 let mk=client(true)
 const rom=mk.catalog.find(p=>p.name==='Romazava')
 const before=rom.resto.remaining
 mk=client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:rom.id,qty:2,price:rom.price}],
  resto:[{sid:'resto',pid:rom.id,qty:2,side:'riz',note:'sans piment',fulfillment:'retrait'}],
  checkout:[{sid:'resto',method:'resto0'}]})
 let order=mk.orders.find(o=>o.resto)
 mk=client(true,{op:'demoPay',sid:'resto',id:order.id})
 const stages=[]
 for(let i=0;i<5;i++){
  mk=client(true,{op:'demoRestoAdvance',sid:'resto',id:order.id})
  order=mk.orders.find(o=>o.id===order.id);stages.push(order.resto.stage)
 }
 assert.deepEqual(stages,['Prête','À retirer','Terminée','Terminée','Terminée'],
  'Terminée atteignable, avancement idempotent : '+stages.join(' → '))
 assert.equal(order.status,'Livrée');assert.equal(order.stage,'Terminée')
 assert.equal(order.delivery,'Retirée','statuts génériques synchronisés')
 const after=mk.catalog.find(p=>p.id===rom.id&&p.sid==='resto')
 assert.equal(after.resto.remaining,before-2,'portions décrémentées une seule fois')
 // Menu : portions propres à 0 = rupture aussi côté client, économie exposée.
 const menuShop={products:[{id:'a',qty:10},{id:'b',qty:2}],orders:[]}
 const menuProd={kind:'Pack',qty:0,price:26000,parts:[{pid:'a',qty:1},{pid:'b',qty:1}],
  resto:{template:'menu',components:[{pid:'a',name:'A',price:6000,qty:1},{pid:'b',name:'B',price:26000,qty:1}],
   sides:[],extras:[],portions:[],photos:[],price:26000,portionsToday:0}}
 let pub=publicResto(menuProd,menuShop)
 assert.equal(pub.remaining,0,'menu 0 portion propre : rupture client comme Admin')
 assert.equal(pub.unavailableToday,true)
 assert.equal(pub.menuSaving,6000,'économie du menu exposée')
 menuProd.qty=5;pub=publicResto(menuProd,menuShop)
 assert.equal(pub.remaining,2,'menu limité par le composant le plus faible')
 // Garde-fous source marché/Admin.
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('Note pour la cuisine :'),'note visible dès la confirmation')
 assert.ok(marche.includes("x.resto?'':orderSteps9(x)"),'un seul suivi cuisine')
 assert.ok(marche.includes('restoreView9'),'vue restaurée après rechargement')
 assert.ok(!marche.includes("p.resto?'<small>Rupture du jour</small>'"),'rupture non dupliquée sur la carte')
 const page=fs.readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('restoSaving')&&page.includes('restoLeft'),'Admin : économie et portions menu cohérentes')
}


// 11. Compteur de portions unique client/Admin (défaut du retest :
// 22 côté client, 24 côté Admin, hausse après paiement). Même
// chiffre avant, pendant et après commande, acompte, paiement
// intégral et Terminée ; anciennes commandes expirées libérées
// des deux côtés ; persistance après rechargement.
{
 reset()
 const both=pid=>{
  const mk=client(true)
  const item=mk.catalog.find(p=>p.id===pid&&p.sid==='resto')
  const adm=shopOf(asShop('resto')())
  const prod=adm.products.find(p=>p.id===pid)
  return {client:item.resto.remaining,admin:restoRemaining(prod,adm),mk}
 }
 let mk=client(true)
 const rom=mk.catalog.find(p=>p.name==='Romazava')
 let at=both(rom.id)
 assert.equal(at.client,at.admin,'avant commande : client = Admin ('+at.client+')')
 const start=at.client
 mk=client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:rom.id,qty:2,price:rom.price}],
  resto:[{sid:'resto',pid:rom.id,qty:2,side:'riz',note:'sans piment',fulfillment:'retrait'}],
  checkout:[{sid:'resto',method:'resto0'}]})
 const oid=mk.orders.find(o=>o.resto&&o.lines.some(l=>l.pid===rom.id)).id
 at=both(rom.id)
 assert.equal(at.client,at.admin,'commande créée : client = Admin')
 assert.equal(at.client,start-2,'réservation soustraite dès la commande')
 mk=client(true,{op:'demoPartial',sid:'resto',id:oid});at=both(rom.id)
 assert.equal(at.client,at.admin,'acompte : client = Admin')
 assert.equal(at.client,start-2,'acompte : compteur inchangé, pas de hausse')
 mk=client(true,{op:'demoPay',sid:'resto',id:oid});at=both(rom.id)
 assert.equal(at.client,at.admin,'paiement intégral : client = Admin')
 assert.equal(at.client,start-2,'paiement intégral : pas de hausse')
 for(let i=0;i<3;i++){mk=client(true,{op:'demoRestoAdvance',sid:'resto',id:oid});at=both(rom.id)
  assert.equal(at.client,at.admin,'avancement '+(i+1)+' : client = Admin')
  assert.equal(at.client,start-2,'avancement '+(i+1)+' : compteur stable')}
 assert.equal(mk.orders.find(o=>o.id===oid).resto.stage,'Terminée')
 // Menu : même compteur des deux côtés aussi.
 const menu=mk.catalog.find(p=>p.name==='Menu du jour complet')
 at=both(menu.id)
 assert.equal(at.client,at.admin,'menu : client = Admin')
 // Ancienne commande impayée expirée : portions libérées des deux
 // côtés ; preuve en vérification ou acompte : toujours réservées.
 const now=Date.now(),past=new Date(now-3600000).toISOString()
 const prod={id:'x',kind:'Physique',qty:10,resto:{template:'plat'}}
 const mkShop=orders=>({products:[prod],orders})
 const expired={status:'En attente',expires:past,paid:0,payments:[],hold:{x:3}}
 assert.equal(restoRemaining(prod,mkShop([expired]),now),10,'expirée impayée : libérée')
 assert.equal(restoRemaining(prod,mkShop([{...expired,paid:100}]),now),7,'acompte versé : réservée')
 assert.equal(restoRemaining(prod,mkShop([{...expired,
  payments:[{state:'À vérifier'}]}]),now),7,'preuve en vérification : réservée')
 assert.equal(restoRemaining(prod,mkShop([{...expired,status:'Annulée'}]),now),10,'annulée : libérée')
 assert.equal(restoRemaining(prod,mkShop([{...expired,refunded:true}]),now),10,'remboursée : libérée')
 // Migration anciennes données : hold et lignes resto remappés,
 // les portions réservées ne remontent pas après migration.
 const old={simVersion:7,shops:[{id:'resto',name:'Saveurs Mada',
  products:[{id:'old-rom',name:'Romazava',kind:'Physique',price:18000,qty:30,visible:true,sku:'RES-002'}],
  orders:[{id:'o-old',status:'En attente',total:18000,paid:0,hold:{'old-rom':2},
   lines:[{pid:'old-rom',qty:2,price:18000,name:'Romazava'}],
   resto:{stage:'En attente de paiement',fulfillment:'retrait',
    lines:[{pid:'old-rom',name:'Romazava',qty:2,note:'sans piment'}]}}]}]}
 const migrated=migrateData(structuredClone(old))
 const mshop=migrated.shops.find(x=>x.id==='resto')
 const mrom=mshop.products.find(p=>p.name==='Romazava')
 const mord=mshop.orders.find(o=>o.id==='o-old')
 assert.equal(mord.hold[mrom.id],2,'migration : réservation remappée sur le nouvel id')
 assert.equal(mord.resto.lines[0].pid,mrom.id,'migration : ligne resto remappée')
 assert.equal(restoRemaining(mrom,mshop),mrom.qty-3,'migration : pas de hausse (2 réservées + 1 commande d’essai Fara)')
 // Persistance : rechargement (nouveau module, même stockage),
 // compteur identique client/Admin après commande payée.
 const backing=new Map()
 const ls={getItem:k=>backing.has(k)?backing.get(k):null,
  setItem:(k,v)=>{backing.set(k,String(v));sync()},
  removeItem:k=>{backing.delete(k);sync()},
  key:i=>[...backing.keys()][i]??null}
 Object.defineProperty(ls,'length',{get:()=>backing.size})
 const sync=()=>{for(const k of Object.keys(ls))
   if(!['getItem','setItem','removeItem','key','length'].includes(k))delete ls[k]
  for(const k of backing.keys())ls[k]=backing.get(k)}
 globalThis.localStorage=ls
 const simA=await import('./app/simulations.js?resto-portions=1')
 simA.reset()
 let mkA=simA.client(true)
 const romA=mkA.catalog.find(p=>p.name==='Romazava')
 const startA=romA.resto.remaining
 mkA=simA.client(true,{op:'order',note:'Mialy · simulation',
  lines:[{sid:'resto',pid:romA.id,qty:1,price:romA.price}],
  resto:[{sid:'resto',pid:romA.id,qty:1,side:'riz',note:'sans piment',fulfillment:'retrait'}],
  checkout:[{sid:'resto',method:'resto0'}]})
 const oidA=mkA.orders.find(o=>o.resto).id
 mkA=simA.client(true,{op:'demoPay',sid:'resto',id:oidA})
 const simB=await import('./app/simulations.js?resto-portions=2')
 const mkB=simB.client(true)
 const itemB=mkB.catalog.find(p=>p.id===romA.id&&p.sid==='resto')
 const admB=shopOf(simB.asShop('resto')())
 assert.equal(itemB.resto.remaining,startA-1,'après rechargement : compteur client conservé')
 assert.equal(restoRemaining(admB.products.find(p=>p.id===romA.id),admB),
  itemB.resto.remaining,'après rechargement : Admin = client')
 delete globalThis.localStorage
 reset()
 // Garde-fous source : compteur unique, coquille menu, note Admin.
 const page=fs.readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('restoRemaining(x,s)'),'Admin utilise le compteur unique')
 assert.ok(!page.includes("x.resto?.template==='menu'?Math.min(x.qty"),'Admin ne lit plus le qty brut')
 const commerce=fs.readFileSync(new URL('./app/Commerce.jsx',import.meta.url),'utf8')
 assert.ok(commerce.includes('Note pour la cuisine'),'note cuisine dans Commandes Admin')
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('</b>&nbsp;avec le menu'),'espace économie menu : plus de « Aravec »')
}

console.log('OK • restauration Saveurs Mada : options et suppléments, menu et économie, rupture du jour, portions, acompte sans préparation, paiement intégral et suivi cuisine, coût interne privé, publication bloquée, parcours complet, persistance, migration, libellé Location recalculé, compteur de portions unique client/Admin')
