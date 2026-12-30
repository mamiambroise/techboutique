import assert from 'node:assert/strict'
import {client,makeData,asShop,reset} from './app/simulations.js'
import {apply,isolated} from './app/api/store/engine.js'
import {market,buyerAction} from './app/api/market/model.js'
import {grants} from './app/api/store/library.js'
reset()
const s='numerique', p=client(true).catalog.find(x=>x.sid===s&&x.kind==='Numérique'&&x.price)
const order=client(true,{op:'order',note:'Mialy',lines:[{pid:p.id,sid:s,qty:1,price:p.price}],checkout:[{sid:s,method:s+'0'}]}).orders[0]
assert.equal(order.files.length,0)
const pay={op:'demoPay',id:order.id,sid:s}
const paid=client(true,pay)
assert.equal(paid.orders[0].status,'Livrée')
assert.equal(paid.orders[0].files.length,3)
assert(!JSON.stringify(paid).includes('example0'))
assert.equal(paid.messages.filter(x=>x.kind==='Fichiers').length,1)
assert.throws(()=>client(true,pay))
assert.equal(asShop(s)().shops[0].log.filter(x=>x.order===order.id&&x.type==='Vente').length,1)
assert.equal(client(true,{op:'downloadLog',id:order.id,sid:s,index:1}).orders[0].downloads[1].length,24)
assert(!client(false).orders.length)
const d=makeData(),shop=d.shops.find(x=>x.id===s)
const owner={userId:shop.owner,email:'manager@demo.invalid'}
const operator={userId:shop.members[0].uid,email:shop.members[0].email}
const mutate=(u,op,a={})=>apply(d,u,{op,sid:s,...a,token:crypto.randomUUID()})
mutate(operator,'teamChat',{message:'OK'})
assert.equal(shop.biz.teamChat.at(-1).mail,operator.email)
mutate(owner,'staffProfile',{email:operator.email,name:'Rina',commission:5,schedule:'8 h'})
mutate(owner,'suspend',{email:operator.email})
assert.equal(isolated(d,operator).shops.length,0)
assert.throws(()=>mutate(operator,'teamChat',{message:'non'}))
mutate(owner,'suspend',{email:operator.email})
assert.equal(isolated(d,operator).shops.length,1)
const file={name:'Produit.pdf',key:crypto.randomUUID(),size:200}
owner.document=file
mutate(owner,'attachFile',{pid:p.id,media:file.key})
const customer={userId:'a',email:'user@demo.invalid'}
const act=(op,params)=>buyerAction(d,customer,{op,...params,token:crypto.randomUUID()})
act('order',{note:'livraison',lines:[{pid:p.id,sid:s,qty:1,price:p.price}],checkout:[{sid:s,method:'cash'}]})
const x=shop.orders[0]
mutate(owner,'cashWeb',{id:x.id,amount:1000})
assert.equal(grants(shop,x).length,0)
mutate(owner,'cashWeb',{id:x.id,amount:p.price-1000})
assert.equal(grants(shop,x).length,4)
mutate(owner,'archiveFile',{pid:p.id,key:file.key})
assert.equal(grants(shop,x).length,4)
assert.equal(market(d,operator).orders.length,0)
assert.equal(market(d,customer).orders[0].files.length,4)
x.refunded=true
assert.equal(grants(shop,x).length,0)
const tech=d.shops.find(x=>x.id==='techzone'),techId=tech.id
const item=tech.products.find(x=>x.name.includes('Caméra'))
act('order',{note:'Livraison',lines:[{pid:item.id,sid:techId,price:item.price,qty:1}]})
const driver={userId:'driver',email:'driver@demo.invalid'}
tech.members.push({role:'Livreur',email:driver.email,uid:driver.userId})
const o=tech.orders[0],args={sid:techId,id:o.id}
mutate(owner,'assignCourier',{...args,email:driver.email})
assert.equal(isolated(d,driver).shops[0].orders.length,1)
assert(!isolated(d,driver).shops[0].orders[0].pickupCode)
assert.throws(()=>mutate(driver,'confirmDrop',{...args,code:o.pickupCode}))
mutate(owner,'cashWeb',{...args,amount:o.total})
assert.throws(()=>mutate(driver,'confirmDrop',{...args,code:'0'}))
mutate(driver,'confirmDrop',{...args,code:o.pickupCode})
assert.equal(o.status,'Livrée')
assert.throws(()=>mutate(driver,'confirmDrop',{...args,code:o.pickupCode}))
console.log('OK • bibliothèque, livraison, acomptes, personnel, suspension, documents privés et code de remise')
