import assert from 'node:assert/strict'
import {initial,shop,view} from './app/api/store/engine.js'
import {ensure} from './app/api/store/retail.js'
import {setup,snapshot} from './app/api/store/office.js'
import {buyerAction,market,mayManage} from './app/api/market/model.js'
const [owner,admin,a,b]=['root','shop','alice','bob'].map(userId=>({userId,email:userId+'@example.invalid'}))
const d=initial(owner,{}),s=d.shops[0]
s.owner=admin.userId
const prod={id:'p',name:'Caméra',price:100000,cost:71234,qty:7,visible:true,kind:'Physique',wholesale:84000,unit:'pièce',cat:'Vidéo'}
s.products=[prod,{...prod,id:'r',resellerOnly:true,name:'Réservé'},{...prod,id:'x',visible:false,name:'Privé'}]
d.shops.push({...shop('z','Autre'),active:false,products:[prod]})
ensure(s)
let v=market(d,null)
assert.equal(v.catalog.length,1)
assert.equal(v.directory.length,1)
assert.equal(mayManage(d,a),false)
assert(mayManage(d,admin)&&mayManage(d,owner))
assert(!mayManage(d,null))
assert.equal(market(d,owner).catalog.length,0)
assert(!/71234|84000|Privé|Réservé|@|qty|members|sessions|cost/.test(JSON.stringify(v)))
const doOp=(u,op,x)=>buyerAction(d,u,{op,token:crypto.randomUUID(),...x})
const lines=[{sid:s.id,pid:'p',qty:1,price:100000}],note='contact fictif'
const z={lines,note,token:crypto.randomUUID()}
for(let user of [owner,null])assert.throws(()=>doOp(user,'order',z))
for(let change of [{pid:'r'},{pid:'x'},{price:1},{qty:-1},{qty:8},{sid:d.shops[1].id}])assert.throws(()=>doOp(a,'order',{lines:[{...lines[0],...change}],note}))
assert.throws(()=>doOp(a,'sale',z))
doOp(a,'profile',{name:'Mialy',phone:'000',favorites:[s.id+'~p','x']})
doOp(a,'order',z);doOp(a,'order',z)
assert.equal(s.orders.length,1)
assert.equal(view(d,admin).shops[0].orders[0].total,100000)
assert.equal(market(d,a).orders.length,1)
assert.equal(market(d,a).profile.favorites.length,1)
for(let user of [null,b,owner])assert(!/Mialy|contact fictif/.test(JSON.stringify(market(d,user))))
assert(!/Mialy|contact fictif/.test(JSON.stringify(snapshot(d))))
const ref={sid:s.id,id:s.orders[0].id}
assert.throws(()=>doOp(b,'cancel',ref))
doOp(a,'cancel',ref)
assert.equal(s.orders[0].status,'Annulée')
doOp(a,'request',{name:'Ma boutique',town:'Ville',plan:'Premium',period:'Mensuel'})
assert.equal(market(d,b).requests.length,0)
doOp(a,'dealer',{sid:s.id})
s.dealers[0].status='Accepté'
assert.equal(market(d,a).catalog[1].price,84000)
assert.equal(market(d,b).catalog.length,1)
setup(d).config.maintenance=true
assert.equal(market(d,a).catalog.length,0)
assert.throws(()=>doOp(a,'order',z))
console.log('OK • marché, confidentialité, droits, prix, doublons, commande, annulation, demandes, revendeurs')
