// Persistance fidèle des commandes simulées : quota presque plein
// (photos/brouillons/panier accumulés), ancien écrivain qui écrase le
// catalogue, rechargement complet (nouveau module = nouvelle page),
// visibilité Admin, échec visible si le stockage est vraiment plein.
import assert from 'node:assert/strict'

let seq=0
const fresh=()=>import('./app/simulations.js?reload='+(++seq))

function mockStorage(quota){
 const backing=new Map()
 const ls={
  getItem:k=>backing.has(k)?backing.get(k):null,
  setItem:(k,v)=>{v=String(v)
   const total=[...backing.entries()].reduce((n,[kk,vv])=>n+(kk===k?0:vv.length),0)+v.length
   if(total>quota)throw Error('QuotaExceededError')
   backing.set(k,v);sync()},
  removeItem:k=>{backing.delete(k);sync()},
  key:i=>[...backing.keys()][i]??null}
 Object.defineProperty(ls,'length',{get:()=>backing.size})
 const sync=()=>{for(const k of Object.keys(ls))
   if(!['getItem','setItem','removeItem','key','length'].includes(k))delete ls[k]
  for(const k of backing.keys())ls[k]=backing.get(k)}
 globalThis.localStorage=ls
 return backing
}

// 1. Quota presque plein de vieilles données d'essai non essentielles.
{
 const backing=mockStorage(300000)
 backing.set('tb.pending.mialy@demo.invalid','x'.repeat(120000))
 backing.set('tb.demoBag9','x'.repeat(90000))
 backing.set('tb.modeDraft.mode','x'.repeat(50000))
 backing.set('tb.studioDraft.numerique','x'.repeat(20000))
 let sim=await fresh()
 sim.reset()
 let mk=sim.client(true)
 const pack=mk.catalog.find(x=>x.name==='Pack Connectivité')
 assert.ok(pack,'pack au catalogue')
 mk=sim.client(true,{op:'order',sid:'techzone',note:'Mialy · simulation',
  lines:[{sid:'techzone',pid:pack.id,qty:1,price:pack.price}],
  checkout:[{sid:'techzone',method:'techzone0'}]})
 let order=mk.orders.find(o=>o.lines.some(l=>l.pid===pack.id))
 assert.ok(order,'commande Pack créée malgré le quota')
 const oid=order.id
 mk=sim.client(true,{op:'demoPartial',sid:'techzone',id:oid})
 order=mk.orders.find(o=>o.id===oid)
 assert.ok(order.paid>0&&order.paid<order.total,'acompte enregistré')
 assert.ok(!order.techzoneSubs?.length,'acompte : pas d’abonnement')

 // Rechargement complet de la page (nouveau module, mémoire vide).
 sim=await fresh()
 mk=sim.client(true);order=mk.orders.find(o=>o.id===oid)
 assert.ok(order,'commande retrouvée après rechargement complet')
 assert.ok(order.paid>0,'acompte retrouvé après rechargement')

 mk=sim.client(true,{op:'demoPay',sid:'techzone',id:oid})
 order=mk.orders.find(o=>o.id===oid)
 assert.equal(order.paid,order.total,'solde payé')
 assert.equal(order.techzoneSubs.length,1,'abonnement activé')
 assert.equal(order.techzoneInstalls.length,1,'installation à planifier')
 mk=sim.client(true,{op:'demoInstallSlot',sid:'techzone',id:oid,
  installId:order.techzoneInstalls[0].id,slot:'2027-01-05T09:00'})
 order=mk.orders.find(o=>o.id===oid)
 assert.equal(order.techzoneInstalls[0].slot,'2027-01-05T09:00','créneau confirmé')
 const sub=order.techzoneSubs[0]
 mk=sim.client(true,{op:'demoRenew',sid:'techzone',id:oid,subId:sub.id})
 order=mk.orders.find(o=>o.id===oid)
 assert.ok(order.techzoneSubs[0].end>sub.end,'renouvellement prolonge')

 // Ancien onglet sur ancien code : il réécrit tout le catalogue sans
 // la commande. La commande ne doit pas disparaître.
 const oldCatalog=sim.makeData()
 backing.set('tb.shops.v9',JSON.stringify(oldCatalog))
 sim=await fresh()
 mk=sim.client(true);order=mk.orders.find(o=>o.id===oid)
 assert.ok(order,'commande survivante après écrasement par un ancien onglet')
 assert.equal(order.paid,order.total,'paiement survivant')
 assert.ok(order.techzoneSubs?.length,'abonnement survivant')

 // Actualiser / relecture répétée : toujours là, côté Admin aussi.
 mk=sim.client(true);assert.ok(mk.orders.some(o=>o.id===oid),'toujours là après actualisation')
 const adminView=sim.asShop('techzone')()
 const adminOrders=adminView.shops?.[0]?.orders||adminView.orders||[]
 assert.ok(adminOrders.some(o=>o.id===oid),'commande Mialy visible côté Admin TECHZONE')
 // Les commandes vivent dans une clé dédiée, petite, sans photos.
 const ordersRaw=[...backing.entries()].find(([k])=>k.includes('orders'))
 assert.ok(ordersRaw,'clé dédiée aux commandes présente')
 assert.ok(ordersRaw[1].length<60000,'clé commandes petite : '+ordersRaw[1].length)
 assert.ok(!ordersRaw[1].includes('data:image'),'aucune photo dans la clé commandes')
 const catalogRaw=backing.get('tb.shops.v9')||''
 assert.ok(!catalogRaw.includes('data:image/svg'),'visuels démo régénérables non stockés')
}

// 2. Stockage vraiment plein (données hors de notre contrôle) :
// échec visible, jamais un faux enregistrement silencieux.
{
 const backing=mockStorage(120000)
 backing.set('autre-application','x'.repeat(119000))
 const sim=await fresh()
 assert.throws(()=>{sim.reset()
  const mk=sim.client(true)
  const pack=mk.catalog.find(x=>x.name==='Pack Connectivité')
  sim.client(true,{op:'order',sid:'techzone',
   lines:[{sid:'techzone',pid:pack.id,qty:1,price:pack.price}],
   checkout:[{sid:'techzone',method:'techzone0'}]})},
  /plein|stockage/i,'échec visible quand rien ne peut être enregistré')
}
delete globalThis.localStorage
console.log('persistence-test OK')
