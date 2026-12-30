import {strict as assert} from 'node:assert'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHmac} from 'node:crypto'
import {lab} from './app/api/papi-test/lab.js'
import {sandbox} from './app/api/papi-test/papi.js'
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0000_zippy_night_thrasher.sql','utf8'))
const DB={prepare(q){const st=sql.prepare(q);return {bind:(...args)=>({first:()=>st.get(...args),run:()=>({meta:st.run(...args)})})}}}
const files=new Map()
const BUCKET={put:(k,b)=>files.set(k,{body:b}),get:k=>files.get(k)}
const origin='https://shop.example.invalid',path=origin+'/api/papi-test',secret=crypto.randomUUID()
const env={PAPI_SANDBOX_SHOP:'test-only',PAPI_SANDBOX_SIGNING_SECRET:secret,PAPI_SANDBOX_KEY:crypto.randomUUID(),PAPI_SANDBOX_TESTER_ID:'tester',PAPI_SANDBOX_ORIGIN:origin,PAPI_SANDBOX_CONFIRMED:'yes',DB,BUCKET}
const nonce=crypto.randomUUID().replaceAll('-',''),ref='TBTEST-'+nonce
const entry='?ref='+ref
const status={paymentStatus:'PENDING',merchantPaymentReference:ref,amount:15000,currency:'MGA',notificationToken:crypto.randomUUID(),papiPaymentReference:crypto.randomUUID(),paymentMethod:'MVOLA'}
let posts=0,reads=0
async function mock(url,options){
 assert.equal(options.headers.Token,env.PAPI_SANDBOX_KEY)
 const endpoint='https://app.papi.mg/engine/api/payment-links'
 if(options.method==='POST'){
   posts++
   assert.equal(url,endpoint)
   const data=JSON.parse(options.body)
   assert.equal(data.reference,ref)
   assert.equal(data.notificationUrl,path+'?notification=1')
   assert.equal(data.amount,15000)
   return Response.json({data:{paymentReference:ref,amount:15000,currency:'MGA',paymentLink:'https://payment-form.papi.mg/test/payments/example',notificationToken:status.notificationToken}})
 }
 reads++
 assert.equal(url,endpoint+'/'+ref)
 return Response.json({data:status})
}
const request=(suffix='',options={},userId='tester',opts=env)=>lab(new Request(path+suffix,options),opts,async()=>({userId}),mock)
assert.equal((await request('',{},'tester',{})).status,404)
assert.equal((await request('',{},'someone')).status,404)
const start=()=>request('',{method:'POST',headers:{origin},body:new URLSearchParams({nonce})})
assert.equal((await start()).status,303)
await start()
assert.equal(posts,1)
assert.equal(files.size,2)
const file=n=>entry+'&file='+n
assert.equal((await request(file(0))).status,404)
const notify=({extra={},signedAt=Math.floor(Date.now()/1000),signing=secret}={})=>{
 const body=JSON.stringify({merchantPaymentReference:ref,notificationToken:status.notificationToken,paymentStatus:'SUCCESS',...extra})
 const h=createHmac('sha256',signing).update(signedAt+'.'+body).digest('hex')
 return request('?notification=1',{method:'POST',headers:{'X-Papi-Signature':'t='+signedAt+',v1='+h},body},null)
}
assert.equal((await notify({signing:'wrong'})).status,403)
assert.equal((await notify({signedAt:1700000000})).status,403)
assert.equal((await notify({extra:{notificationToken:'wrong'}})).status,403)
assert.equal(reads,0)
await notify()
assert.equal((await request(file(0))).status,404)
status.paymentStatus='FAILED'
assert.match(await (await request(entry)).text(),/refusé/)
assert.equal((await request(file(1))).status,404)
status.paymentStatus='SUCCESS'
status.linkStatus='PAID'
for(const [key,bad] of Object.entries({amount:100,currency:'EUR',merchantPaymentReference:'OTHER'})){
 const original=status[key]
 status[key]=bad
 await assert.rejects(notify())
 status[key]=original
 assert.equal((await request(file(0))).status,404)
}
assert.equal((await notify()).status,200)
const version=()=>sql.prepare('SELECT rev FROM records').get().rev
const first=version()
await notify()
assert.equal(version(),first)
assert.match(await (await request(entry)).text(),/deux fichiers/)
for(let i=0;i<2;i++){
 assert.equal((await request(file(i),{},'outsider')).status,404)
 assert.equal((await request(file(i),{},'tester',{...env,PAPI_SANDBOX_SHOP:'other'})).status,404)
 assert.equal(await (await request(file(i))).text(),files.get('sandbox/'+ref+'/'+i).body)
}
assert.equal((await request(file(2))).status,404)
assert.equal(sql.prepare("SELECT count(*) as n FROM records WHERE id='pilot'").get().n,0)
const mockOnly=sandbox({sandboxConfirmed:true,origin,sid:'A',apiKey:'test',signingSecret:secret},mock)
await assert.rejects(mockOnly.create({sid:'B',ref,amount:15000}))
await assert.rejects(mockOnly.create({sid:'A',ref,amount:0}))
console.log('OK • simulation locale Papi, notification, contrôle du statut, isolation, livraison des deux fichiers et doublon')
