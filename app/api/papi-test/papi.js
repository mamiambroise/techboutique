// Server-only hosted checkout adapter. The application in the merchant dashboard
// must be Sandbox. The URL alone does not distinguish a live application.
const endpoint = 'https://app.papi.mg/engine/api/payment-links'
const bytes = new TextEncoder()
export function check(value) {
  if (!value) throw new Error('Vérification du paiement impossible')
}
export async function signed(raw, header, secret, now = Date.now()) {
  if (!secret || !header || header.length > 512) return false
  const parts = header.split(',').map(p => p.trim())
  const times = parts.filter(p => p.startsWith('t='))
  if (times.length !== 1 || !/^t=\d{10}$/.test(times[0])) return false
  const t = times[0].slice(2)
  if (Math.abs(Math.floor(now/1000)-Number(t)) > 300) return false
  const prefix = bytes.encode(t+'.')
  const input = new Uint8Array(prefix.length + raw.length)
  input.set(prefix)
  input.set(raw,prefix.length)
  const key = await crypto.subtle.importKey('raw',bytes.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
  for(const part of parts) {
    if(!/^v1=[a-f0-9]{64}$/.test(part)) continue
    const signature = new Uint8Array(part.slice(3).match(/../g).map(x=>parseInt(x,16)))
    if(await crypto.subtle.verify('HMAC',key,signature,input)) return true
  }
  return false
}
export function sandbox(config, http) {
  check(config?.sandboxConfirmed===true && config.apiKey && config.signingSecret && config.sid)
  const origin = new URL(config.origin)
  check(origin.protocol==='https:' && origin.origin===config.origin)
  const target = origin.origin+'/api/papi-test'
  async function call(suffix, data) {
    const res = await http(endpoint+suffix,{
      method:data?'POST':'GET',redirect:'error',cache:'no-store',
      headers:{Token:config.apiKey,Accept:'application/json','Content-Type':'application/json'},
      body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(7500)
    })
    check(res.ok)
    const json=await res.json()
    check(json?.data)
    return json.data
  }
  function match(o){
    check(o.sid===config.sid && Number.isSafeInteger(o.amount) && o.amount>=300 && /^TBTEST-[0-9a-f]{32}$/.test(o.ref))
  }
  return {
    async create(o) {
      match(o)
      const back=target+'?ref='+o.ref
      const v = await call('',{amount:o.amount,reference:o.ref,description:'Essai TECHBOUTIQUE '+o.sid,
        clientName:'Client test',lang:'fr',successUrl:back,failureUrl:back,
        notificationUrl:target+'?notification=1',validDuration:1})
      check(v.paymentReference===o.ref && v.currency==='MGA' && v.amount===o.amount && typeof v.notificationToken==='string' && v.notificationToken)
      const link=new URL(v.paymentLink)
      check(link.origin==='https://payment-form.papi.mg' && !link.username && !link.password)
      return {url:link.href,token:v.notificationToken}
    },
    async notification(req){
      check(Number(req.headers.get('content-length')||0)<32768)
      const raw=new Uint8Array(await req.arrayBuffer())
      check(raw.length<32768 && await signed(raw,req.headers.get('X-Papi-Signature'),config.signingSecret))
      const note=JSON.parse(new TextDecoder().decode(raw))
      check(typeof note.notificationToken==='string' && note.notificationToken)
      return note
    },
    async status(o){
      match(o)
      const v=await call('/'+o.ref)
      check(o.token && v.notificationToken===o.token && v.merchantPaymentReference===o.ref && v.amount===o.amount && v.currency==='MGA')
      if(v.paymentStatus==='SUCCESS'){
        check(v.papiPaymentReference && v.linkStatus==='PAID')
        return {state:'SUCCESS',transaction:v.papiPaymentReference,method:v.paymentMethod}
      }
      return {state:v.paymentStatus==='FAILED'?'FAILED':'PENDING'}
    }
  }
}
