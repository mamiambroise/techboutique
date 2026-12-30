import assert from 'node:assert/strict'
import {playground} from './app/demo.js'
import {designate,expected} from './app/api/store/retail.js'
import {initial,view,apply} from './app/api/store/engine.js'
const test=playground(),act=(op,a={})=>test({op,...a}).shops[0],day=test().today
const name='Client exemple',pay='Espèces',pid='P002',amount=50000
let s=act('open',{amount})
let lines=[{pid:'P003',qty:1,price:120000}]
s=act('sale',{name,lines,pay,pay2:'Crédit',part:20000,due:day})
let sale=s.log[0]
assert.equal(sale.due,100000)
assert.equal(expected(s,s.sessions[0]),70000)
assert.equal(s.products[1].qty,140)
s=act('collect',{amount:100000,id:sale.id,pay:'MVola'})
assert.equal(expected(s,s.sessions[0]),70000)
s=act('install',{name,sale:sale.id,pid,scheduled:day,note:'Adresse'})
let id=s.biz.installs[0].id
assert.equal(s.biz.installs[0].included,10)
act('stage',{id,report:'Test'})
act('stage',{id,report:'Accord'})
s=act('stage',{id,qty:14,report:'OK',serial:'REF',speed:'8 Mbps'})
assert.equal(s.products[1].qty,136)
assert.equal(s.biz.installs[0].extra,4)
s=act('extraCable',{id,price:1500,pay})
assert.equal(s.log[0].total,6000)
assert.equal(s.products[1].qty,136)
assert.throws(()=>act('extraCable',{id,price:1500,pay}))
s=act('close',{amount:76000})
assert.equal(s.sessions[0].diff,0)
s=act('purchase',{vendor:'B',pid,price:10,qty:20,currency:'CNY',rate:600,basis:'kg',volume:2,freight:1000,duty:8000,commission:0,fees:0,deposit:20000})
id=s.biz.purchases[0].id
s=act('receive',{id,qty:8})
assert.equal(s.products[1].cost,6500)
assert.equal(s.products[1].qty,144)
assert.throws(()=>act('receive',{id,qty:14}))
s=act('place',{name:'Dépôt 2'})
s=act('transfer',{pid,from:'main',to:s.biz.places[0].id,qty:10})
assert.equal(s.products[1].qty,134)
s=act('subscribe',{name,plan:'test',pay:'MVola'})
assert.equal(s.biz.subscriptions.length,1)
s=act('quote',{name,lines,end:day})
id=s.biz.quotes[0].id
act('quoteState',{id,status:'Accepté'})
act('open',{amount:0})
s=act('quoteSale',{id,pay})
assert.equal(s.biz.quotes[0].status,'Facturé')
assert.throws(()=>act('quoteSale',{id,pay}))
console.log('OK • kit 14 m, facture de 4 m sans double déduction, mixte, créance, caisse, réception, dépôt, Internet, devis')
let root={userId:'1',email:'owner@example.invalid'},u={userId:'2',email:'admin@example.invalid'},e={userId:'3',email:'staff@example.invalid'}
let d=initial(root,{}),sid=d.shops[0].id
designate(d,u.email,root.email)
const send=(who,op,a={})=>apply(d,who,{op,sid,token:crypto.randomUUID(),...a})
assert.equal(view(d,u).invitations.length,1)
assert.throws(()=>send(e,'acceptAdmin'))
send(u,'acceptAdmin')
designate(d,e.email,root.email)
assert.equal(view(d,e).invitations.length,0)
send(u,'inviteLocal',{role:'Vendeuse',email:e.email})
assert.equal(view(d,e).shops.length,0)
send(e,'acceptLocal')
assert.equal(view(d,e).shops.length,1)
assert(!view(d,e).shops[0].biz.copies)
for(let op of ['shopCopy','shopRestore','purchase','stage','place','cashMove','receive','outlay','inviteLocal','shopSettings']){
 assert.throws(()=>send(root,op))
 assert.throws(()=>send(e,op))
}
send(u,'member',{email:e.email,role:''})
assert.equal(view(d,e).shops.length,0)
console.log('OK • accès initial, acceptation, refus Superadmin et personnel, révocation')
