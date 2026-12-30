// Integration tests use an isolated in-memory database with the deployed schema.
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {initial} from './app/api/store/engine.js'
import seed from './app/api/store/seed.json' with {type:'json'}
const sql=new DatabaseSync(':memory:')
sql.exec(fs.readFileSync('drizzle/0000_zippy_night_thrasher.sql','utf8'))
const admin={userId:'shopUser',email:'admin@example.invalid'},root={userId:'owner',email:'owner@example.invalid'}
const data=initial(root,seed);data.shops[0].owner=root.userId
sql.prepare('INSERT INTO records VALUES (?, ?, 0)').run('pilot',JSON.stringify(data))
const items=new Map()
const DB={prepare(q){let st=sql.prepare(q);return {bind:(...params)=>({first:()=>st.get(...params),run:()=>({meta:st.run(...params)}),all:()=>({results:st.all(...params)})}),all:()=>({results:st.all()})}}}
const BUCKET={put(k,body,options){items.set(k,{body, ...options,json:async()=>JSON.parse(body)})},head:k=>items.get(k),get:k=>items.get(k)}
let route=fs.readFileSync('app/api/store/route.js','utf8').replace(/^import .*cloudflare:workers.*$/m,'const {env,user}=globalThis.testContext').replace(/^import .*chatgpt-auth.*$/m,'const getChatGPTUser=async()=>globalThis.testContext.user,chatGPTSignInPath=()=>"/"').replace("import seed from './seed.json'","const seed={}").replace("from '../market/model.js'","from '"+new URL('app/api/market/model.js',import.meta.url)+"'").replaceAll("from './","from '"+new URL('app/api/store/',import.meta.url))
globalThis.testContext={env:{DB,BUCKET,TECHBOUTIQUE_OWNER_EMAIL:root.email,TECHBOUTIQUE_TRUST_LEGACY_HEADERS:'1'}}
const api=await import('data:text/javascript;base64,'+Buffer.from(route).toString('base64'))
let cookie='',rev=0
async function call(who,p,query='',status=200){
 globalThis.testContext.user=who
 let req=new Request('https://example.invalid/api/store'+query,{method:p?'POST':'GET',headers:{'oai-authenticated-user-id':who.userId,'oai-authenticated-user-email':who.email,'X-Techboutique':'1',cookie},body:p instanceof Uint8Array?p:p?JSON.stringify({rev,token:crypto.randomUUID(),...p}):undefined})
 let res=await api[p?'POST':'GET'](req)
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 if(res.status!==status)throw Error('Unexpected '+p?.op+' '+res.status+' '+(await res.text()).slice(0,120))
 if(res.headers.get('content-type').startsWith('image/'))return res
 let x=await res.json();rev=x.rev??rev;return x
}
let v=await call(root),sid=v.directory[0].id
assert(v.security.devices[0].current)
assert(!JSON.stringify(v).includes('Tenda'))
await call(root,{sid,op:'assignAdmin',email:admin.email})
await call(admin,{sid,op:'acceptAdmin'})
await call(root,{sid,op:'member',email:'intrus@example.invalid'},'',403)
await call(root,{sid,op:'editStore',name:'Outdated',rev:0},'',409)
let snap=await call(root,{op:'backup',name:'TB'})
let copy=snap.copies[0]
assert.equal(copy.rev,2)
let obj=await call(root,null,'?copy='+copy.id)
assert(!JSON.stringify(obj).includes('Tenda'))
await call(root,{sid,op:'editStore',name:'Nouveau',town:'Fianarantsoa'})
await call(root,{op:'restore',id:copy.id})
assert.equal((await call(admin)).shops[0].name,'TECHZONE')
let file=await call(admin,new Uint8Array([137,80,78,71,13,10,26,10]),'?upload=1')
let sub=await call(admin,{op:'submitAd',sid,media:file.key,title:'Démo',place:'En tête du marché',start:v.today,end:v.today})
let id=sub.campaigns[0].id
await call(root,{op:'moderate',id,rate:0,yes:true})
await call(admin,null,'?media='+file.key)
await call(admin,{op:'countAd',id,click:false})
await call(admin,{op:'countAd',id,click:true})
let ad=(await call(root)).ads[0]
assert.equal(ad.views,1)
assert.equal(ad.clicks,1)
assert((await call(root,null,'?check=1')).user===root.email)
assert(!fs.readFileSync('app/page.jsx','utf8').includes('demo@example.invalid'))
console.log('OK • API privée, migration, isolation, révision, aperçu, stockage simulé, restauration, publicité, statistiques')
let source=fs.readFileSync('app/api/market/route.js','utf8')
 .replace(/^import .*cloudflare:workers.*$/m,'const {env}=globalThis.testContext')
 .replace(/^import .*chatgpt-auth.*$/m,'const getChatGPTUser=async()=>globalThis.testContext.user,chatGPTSignInPath=()=>"/signin",chatGPTSignOutPath=()=>"/signout"')
 .replaceAll("from './","from '"+new URL('app/api/market/',import.meta.url))
 .replaceAll("from '../store/","from '"+new URL('app/api/store/',import.meta.url))
let live=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
let anon=new Request('https://example.invalid/api/market')
globalThis.testContext.user=null
assert.equal((await api.GET(anon)).status,401)
assert.equal((await live.POST(anon)).status,403)
let v1=await (await live.GET(anon)).json()
assert(!v1.client&&!v1.manage&&!v1.orders.length&&!v1.email)
globalThis.testContext.user={userId:'onlyClient',email:'buyer@example.invalid'}
assert.equal((await api.GET(anon)).status,403)
assert.equal((await live.POST(anon)).status,403)
let v2=await (await live.GET(anon)).json()
assert(v2.client&&!v2.manage)
assert.deepEqual(await (await live.GET(new Request(anon.url+'?visitor=1'))).json(),v1)
assert.equal((await live.GET(new Request(anon.url+'?media=hidden.pdf'))).status,404)
console.log('OK • routes publiques et privées, média, profil et visiteur')
// Exercise the private shop document and conversation endpoints in an isolated database.
const {makeData}=await import('./app/simulations.js')
const demoDb=makeData()
const digital=demoDb.shops.find(s=>s.id==='numerique')
demoDb.owner=root.userId
digital.owner=admin.userId
digital.biz.documents={}
const buyer9={userId:'client9',email:'nine@example.invalid'}
const pid9=digital.products[0].id
const stage9=()=>sql.prepare("UPDATE records SET data=?,rev=rev+1 WHERE id='pilot'").run(JSON.stringify(demoDb))
stage9()
const request9=(user,link,body,fields={})=>{
 globalThis.testContext.user=user
 const store=link.startsWith('store')
 const url='https://example.invalid/api/'+link
 const req=new Request(url,body?{method:'POST',headers:{[store?'X-Techboutique':'X-Boutique']:'1',...fields},body}:undefined)
 return (store?api:live)[body?'POST':'GET'](req)
}
const upload9=await request9(admin,'store?upload=1&document=1&name=Guide.txt','hello',{'content-length':'5'})
assert.equal(upload9.status,200)
const uploaded=(await upload9.json()).key
const {apply:apply9}=await import('./app/api/store/engine.js')
const {buyerAction:buy9}=await import('./app/api/market/model.js')
const transact9=(op,props={})=>apply9(demoDb,{...admin,document:{key:uploaded,size:5,name:'Guide.txt'}},{op,sid:digital.id,...props,token:crypto.randomUUID()})
transact9('attachFile',{pid:pid9,media:uploaded})
buy9(demoDb,buyer9,{op:'order',token:crypto.randomUUID(),note:'test',lines:[{sid:digital.id,pid:pid9,qty:1,price:digital.products[0].price}]})
const purchase=digital.orders[0]
const url9='market?download='+pid9+'&sid=numerique&index=0&order='+purchase.id
stage9()
assert.equal((await request9(buyer9,url9)).status,403)
transact9('verifyPayment',{id:digital.orders[1].id,entry:digital.orders[1].payments[0].id,decision:'Confirmer',checked:'on',amount:digital.orders[1].total})
digital.sessions.unshift({uid:admin.userId,id:'mock',opening:0})
transact9('cashWeb',{id:purchase.id,amount:purchase.total})
stage9()
assert.equal(await (await request9(buyer9,url9)).text(),'hello')
for(const other of [null,root,admin,{email:'other@example.invalid',userId:'other'}])assert.equal((await request9(other,url9)).status,403)
const fm=new FormData()
fm.set('sid',digital.id);fm.set('attachment',new Blob(['%PDF-demo']),'file.pdf');fm.set('token',crypto.randomUUID())
const msgReply=await request9(buyer9,'market?message=1',fm,{'content-length':'1024'})
assert.equal(msgReply.status,200)
const msg9=(await msgReply.json()).messages.find(x=>x.attachment)
assert(msg9)
assert.equal((await request9(buyer9,'market?chat='+msg9.attachment)).status,200)
assert.equal((await request9(admin,'store?chat='+msg9.attachment)).status,200)
assert.equal((await request9(root,'store?chat='+msg9.attachment)).status,403)
assert.equal((await request9(null,'market?chat='+msg9.attachment)).status,403)
console.log('OK • téléchargement privé par acheteur, fichier bloqué avant paiement et droits des pièces jointes')
