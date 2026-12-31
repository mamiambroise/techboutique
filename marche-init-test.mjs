// Tests d'initialisation du marché client (simulation) : le marché doit
// s'ouvrir avec d'anciennes données locales, des données migrées, aucune
// donnée, et même des données corrompues — jamais rester bloqué sur
// « Ouverture du marché… ». Inclut le contrôle de syntaxe des scripts
// publics (une erreur de syntaxe dans marche.js avait figé le marché).
import assert from 'node:assert'
import fs from 'node:fs'
import vm from 'node:vm'
import {validSimData,SIM_VERSION} from './app/simulations.js'

// 1. Syntaxe de tous les scripts publics servis tels quels.
for(const f of fs.readdirSync(new URL('./public/',import.meta.url)).filter(x=>x.endsWith('.js'))){
 const code=fs.readFileSync(new URL('./public/'+f,import.meta.url),'utf8')
 assert.doesNotThrow(()=>new vm.Script(code,{filename:f}),'syntaxe '+f)
}
// Garde-fou secours dans la page.
const html=fs.readFileSync(new URL('./public/marche.html',import.meta.url),'utf8')
assert.ok(html.includes('Réinitialiser les essais'),'écran de secours présent')

// 2. Validation de forme des données de simulation.
assert.equal(validSimData(null),false)
assert.equal(validSimData({shops:[{},{},{},{}],buyers:[]}),false)
assert.equal(validSimData({simVersion:3,shops:[{id:'mode',products:[]},{id:'numerique',products:[]},{id:'location',products:[]},{id:'techzone',products:[]}]}),false,'boutiques incomplètes rejetées')

const simCode=fs.readFileSync(new URL('./public/simulation.js',import.meta.url),'utf8')
const marcheCode=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')

function boot(init={}){
 const intervals=[]
 const map=new Map(Object.entries(init))
 const storage={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}
 const els={main:{innerHTML:'<p>Ouverture du marché…</p>'}}
 const stub=()=>({innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){},contains:()=>false},dataset:{},style:{},insertAdjacentHTML(){}})
 const document={hidden:false,querySelector:s=>els[s]??(els[s]=stub()),addEventListener(){},body:{classList:{add(){},remove(){},toggle(){},contains:()=>false}}}
 const ctx={console,localStorage:storage,sessionStorage:storage,document,
  location:{pathname:'/marche',search:'?demo=1',hash:'',replace(){},reload(){}},
  history:{replaceState(){}},crypto:globalThis.crypto,URLSearchParams,structuredClone,
  setInterval:cb=>{intervals.push(cb);return intervals.length},setTimeout,clearTimeout,scrollTo(){},
  fetch:async()=>{throw Error('hors ligne')},AbortController,Blob,URL,Image:class{},CSS:{escape:s=>s}}
 ctx.window=ctx;ctx.globalThis=ctx;ctx.window.addEventListener=()=>{}
 vm.createContext(ctx)
 vm.runInContext(simCode,ctx,{filename:'simulation.js'})
 vm.runInContext(marcheCode,ctx,{filename:'marche.js'})
 return {ctx,main:els.main,storage,intervals,ev:s=>vm.runInContext(s,ctx)}
}
const opened=(label,r)=>{
 assert.ok(!r.main.innerHTML.includes('Ouverture du marché'),label+' : marché ouvert')
 assert.ok(r.main.innerHTML.includes('Mode boutique'),label+' : Mode boutique affichée')
 assert.ok(!r.main.innerHTML.includes('Maison Soa'),label+' : plus de Maison Soa')
}

// 3. Aucune donnée, puis données migrées relues.
const fresh=boot();opened('aucune donnée',fresh)
const v2=fresh.storage.getItem('tb.shops.v9')
assert.equal(JSON.parse(v2).simVersion,SIM_VERSION)
opened('données version courante',boot({'tb.shops.v9':v2}))

// 4. Ancien format v1 « Maison Soa », variantes sans mode, pointures 38-40.
const old=JSON.parse(v2);delete old.simVersion
const modeShop=old.shops.find(s=>s.id==='mode');modeShop.name='Maison Soa'
modeShop.products=modeShop.products.filter(p=>!p.mode||/Baskets Tana|Polo/.test(p.name))
 .map(p=>{const c={...p};delete c.mode;return c})
const migrated=boot({'tb.shops.v9':JSON.stringify(old)});opened('ancien format v1',migrated)
assert.equal(JSON.parse(migrated.storage.getItem('tb.shops.v9')).simVersion,SIM_VERSION,'migration enregistrée')

// 5. Données corrompues ou incompatibles : repartir proprement.
opened('JSON illisible',boot({'tb.shops.v9':'{pas du json'}))
opened('forme inattendue',boot({'tb.shops.v9':JSON.stringify({simVersion:3,shops:[{},{},{},{}],buyers:[]})}))
opened('boutiques vides v3',boot({'tb.shops.v9':JSON.stringify({simVersion:3,buyers:[],shops:['mode','numerique','location','techzone'].map(id=>({id,products:[]}))})}))

// 6. Parcours client sur données migrées : recherche, variante, panier, frise.
const r=migrated
assert.equal(r.ev(`search='Baskets';results9().match(/Résultats · (\\d+)/)?.[1]`),'1','recherche Baskets = 1 produit')
const key=r.ev(`(()=>{const p=d.catalog.find(p=>p.mode&&p.series==='Baskets Tana');return p.sid+'~'+p.id})()`)
r.ev(`go('detail','${key}')`)
assert.ok(!/Noir · Pointure \d+ en stock/.test(r.main.innerHTML),'aucune variante pré-sélectionnée')
assert.ok(r.main.innerHTML.includes('Choisissez'),'message de choix affiché')
await r.ev(`dispatch('modeColor','Noir')`)
assert.ok(/data-v="42" disabled/.test(r.main.innerHTML),'pointure 42 épuisée grisée pour Noir')
await r.ev(`dispatch('modeSize','41')`)
await r.ev(`dispatch('pick',selected)`)
r.ev(`go('cart')`)
assert.equal((r.main.innerHTML.match(/Total à régler/g)||[]).length,1,'un seul total au panier')
assert.ok(r.main.innerHTML.includes('Noir · Pointure 41'),'variante choisie au panier')
// Frise : paiement validé → « Paiement confirmé » coché.
const frise=r.ev(`orderSteps9({total:89000,paid:89000,payment:'Payé',payments:[{state:'Validé'}],status:'En attente',delivery:'',stage:''})`)
assert.ok(frise.includes('<li class="done"><span>✓</span>Paiement confirmé</li>'),'frise paiement confirmé coché')
const friseAttente=r.ev(`orderSteps9({total:89000,paid:0,payment:'À payer',payments:[],status:'En attente',delivery:'',stage:''})`)
assert.ok(!friseAttente.includes('✓</span>Paiement confirmé'),'frise non cochée avant paiement')
assert.ok(!friseAttente.includes('class="current"'),'frise : rien mis en avant avant paiement')
assert.ok(friseAttente.includes('Paiement à confirmer'),'frise honnête avant paiement')

// 7. Persistance des commandes : création, cycles d'actualisation
// périodique (9 s), écrivain périmé qui écrase le stockage, puis
// acompte → solde → activation, sans rechargement manuel.
{
 const r=boot();opened('persistance',r)
 const before=r.storage.getItem('tb.shops.v9')
 const packId=r.ev(`d.catalog.find(p=>p.name==='Pack Connectivité').id`)
 const packPrice=r.ev(`d.catalog.find(p=>p.name==='Pack Connectivité').price`)
 r.ev(`d=SimShop.client(true,{op:'order',sid:'techzone',note:'Mialy · simulation',lines:[{sid:'techzone',pid:'${packId}',qty:1,price:${packPrice}}],checkout:[{sid:'techzone',method:'techzone0'}]});go('orders')`)
 assert.ok(r.main.innerHTML.includes('Pack Connectivité'),'commande affichée dans Achats')
 assert.ok(!r.main.innerHTML.includes('Aucune commande'),'Achats non vide après création')
 const oid=r.ev(`d.orders[0].id`)
 // Cycles d'actualisation périodique : la commande reste.
 for(let i=0;i<3;i++)await r.intervals.at(-1)()
 r.ev(`go('orders')`)
 assert.ok(r.main.innerHTML.includes('Pack Connectivité'),'commande persistée après actualisations')
 // Écrivain périmé (autre onglet/ancienne version) : le stockage
 // repart sur l'instantané d'avant la commande.
 r.storage.setItem('tb.shops.v9',before)
 await r.intervals.at(-1)()
 r.ev(`go('orders')`)
 assert.ok(r.main.innerHTML.includes('Pack Connectivité'),'commande jamais effacée par un écrivain périmé')
 assert.ok(JSON.parse(r.storage.getItem('tb.sim.orders.v1')).shops.techzone.orders.some(o=>o.id===oid),
  'commande restaurée dans la clé dédiée aux commandes')
 assert.ok(!JSON.parse(r.storage.getItem('tb.shops.v9')).shops.find(s=>s.id==='techzone').orders.length,
  'catalogue sans commandes embarquées')
 // Acompte partiel sans activation, puis solde et activation.
 await r.ev(`dispatch('demoPartial','${oid}')`)
 assert.equal(r.ev(`d.orders.find(o=>o.id==='${oid}').techzoneSubs?.length||0`),0,'acompte : pas d’activation')
 await r.intervals.at(-1)()
 await r.ev(`dispatch('demoPay','${oid}')`)
 assert.equal(r.ev(`d.orders.find(o=>o.id==='${oid}').paid`),packPrice,'solde payé sans rechargement')
 assert.equal(r.ev(`d.orders.find(o=>o.id==='${oid}').techzoneSubs.length`),1,'abonnement activé')
 assert.equal(r.ev(`d.orders.find(o=>o.id==='${oid}').techzoneInstalls.length`),1,'installation à planifier')
 // Rechargement complet : tout persiste.
 const again=boot({'tb.shops.v9':r.storage.getItem('tb.shops.v9'),'tb.sim.orders.v1':r.storage.getItem('tb.sim.orders.v1')})
 again.ev(`go('orders')`)
 assert.ok(again.main.innerHTML.includes('Pack Connectivité'),'commande persistée après rechargement')
 assert.equal(again.ev(`d.orders.find(o=>o.id==='${oid}').techzoneSubs.length`),1,'abonnement persisté')
}

// 8. Bouton acompte location : le vrai code du bouton dans le marché
// paie l'acompte prévu au devis, pas la moitié du total.
{
 const r=boot();opened('acompte location',r)
 const pid=r.ev(`d.catalog.find(p=>p.name==='Voiture citadine').id`)
 const price=r.ev(`d.catalog.find(p=>p.name==='Voiture citadine').price`)
 const start=r.ev(`rentAdd9(rentToday9(),10)`),end=r.ev(`rentAdd9(rentToday9(),12)`)
 r.ev(`d=SimShop.client(true,{op:'order',sid:'location',note:'Mialy · simulation',lines:[{sid:'location',pid:'${pid}',qty:1,price:${price}*3,periods:3}],checkout:[{sid:'location',method:'location0',start:'${start}'}],rentals:[{sid:'location',pid:'${pid}',start:'${start}',end:'${end}',hours:0,qty:1,delivery:false}]});go('orders')`)
 const oid=r.ev(`d.orders.find(o=>o.locationRentals?.length).id`)
 const acompte=r.ev(`d.orders.find(o=>o.id==='${oid}').locationRentals[0].acompte`)
 const total=r.ev(`d.orders.find(o=>o.id==='${oid}').total`)
 assert.ok(acompte>0&&acompte!==Math.floor(total/2),'acompte devis distinct de la moitié')
 assert.ok(r.main.innerHTML.includes('Simuler l’acompte de réservation'),'bouton acompte affiché')
 await r.ev(`dispatch('demoPartial','${oid}')`)
 assert.equal(r.ev(`d.orders.find(o=>o.id==='${oid}').paid`),acompte,
  'bouton acompte : montant du devis payé, pas 50 %')
 // Anciennes données : réservation non rattachée / produit disparu,
 // seul le booking de la commande porte l'acompte prévu (90 000).
 const ordersPayload=JSON.parse(r.storage.getItem('tb.sim.orders.v1'))
 const loc=ordersPayload.shops.location
 loc.rentals=[]
 const oo=loc.orders.find(o=>o.id===oid)
 oo.paid=0;oo.payments=[];oo.total=300000
 oo.lines=oo.lines.map(l=>({...l,pid:'ancien-pid-disparu'}))
 oo.bookings=[{name:'Minibus 15 places',pid:'ancien-pid-disparu',start,end,deposit:400000,qty:1,acompte:90000,total:300000}]
 const r2=boot({'tb.shops.v9':r.storage.getItem('tb.shops.v9'),
  'tb.sim.orders.v1':JSON.stringify(ordersPayload)})
 r2.ev(`go('orders')`)
 await r2.ev(`dispatch('demoPartial','${oid}')`)
 assert.equal(r2.ev(`d.orders.find(o=>o.id==='${oid}').paid`),90000,
  'anciennes données : acompte du booking payé (90 000), pas 150 000')
 // Dates françaises : saisie JJ/MM/AAAA + calendrier cliquable.
 const r3=boot();opened('dates françaises',r3)
 const cit=r3.ev(`(()=>{const p=d.catalog.find(p=>p.name==='Voiture citadine');return p.sid+'~'+p.id})()`)
 r3.ev(`go('detail','${cit}')`)
 assert.ok(!r3.main.innerHTML.includes('type="date"'),'fiche location : pas de champ date natif')
 assert.ok(/data-rent="start" value="\d{2}\/\d{2}\/\d{4}"/.test(r3.main.innerHTML),
  'début saisi en JJ/MM/AAAA')
 assert.equal(r3.ev(`parseFrDate9('15/01/2027')`),'2027-01-15')
 assert.equal(r3.ev(`parseFrDate9('31/02/2027')`),null,'date impossible refusée')
 assert.equal(r3.ev(`parseFrDate9('01/15/2027')`),null,'format MM/JJ refusé')
 const day=r3.ev(`rentAdd9(rentToday9(),20)`)
 await r3.ev(`dispatch('rentDay','${day}')`)
 assert.equal(r3.ev(`rentSelFor9(product(selected)).start`),day,'calendrier : début choisi')
 const day2=r3.ev(`rentAdd9(rentToday9(),23)`)
 await r3.ev(`dispatch('rentDay','${day2}')`)
 assert.equal(r3.ev(`rentSelFor9(product(selected)).end`),day2,'calendrier : fin choisie')
 // Ancienne annulation : remboursement plafonné au payé, durée
 // recalculée (15→18/01 = 4 jours, pas 3).
 r3.ev(`d.orders=[{id:'oldcancel',sid:'location',shop:'Mada Location',date:'2026-12-31',total:400000,paid:300000,status:'Annulée',payment:'Partiellement payé',lines:[],locationRentals:[{id:'r-old',name:'Minibus 15 places',start:'2027-01-15',end:'2027-01-18',qty:1,status:'Annulée',total:400000,deposit:400000,acompte:120000,paid:300000,refund:400000,refundPct:100}]}];go('rentals')`)
 assert.ok(r3.main.innerHTML.includes('4 jour(s)'),'durée recalculée depuis les dates')
 assert.ok(/remboursement simulé 300/.test(r3.main.innerHTML)&&!/remboursement simulé 400/.test(r3.main.innerHTML),
  'remboursement affiché plafonné au payé')
 r3.ev(`go('orders')`)
 assert.ok(r3.main.innerHTML.includes('31/12/2026'),'date de commande JJ/MM/AAAA')
 assert.ok(!r3.main.innerHTML.includes('2026-12-31'),'plus de date ISO affichée')
}

console.log('marche-init-test OK')
