// Isolated sample orders only. Never reads/writes the shop ledger or "pilot".
import {check,sandbox} from './papi.js'
const samples=[
  ['Bienvenue.txt','Bienvenue dans votre bibliothèque TECHBOUTIQUE. Document fictif.'],
  ['Catalogue.csv','Produit,Prix (Ar)\nExemple fictif,15000\n']
]
const response=(text,status=200,extra={})=>new Response(text,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer', ...extra}})
const hidden=()=>response('Indisponible',404)
const page=body=>response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>TECHBOUTIQUE · Essai</title><style>body{font:17px/1.55 system-ui;color:#102944;background:#eff5fa;margin:0}main{max-width:500px;margin:5vh auto;padding:24px;background:#fff;border-radius:18px}strong{color:#076857}a,button{display:block;background:#006855;border-radius:10px;padding:12px;color:white;margin:12px 0;text-decoration:none;text-align:center;font:inherit;border:0;cursor:pointer}small{color:#35526b}</style><main><strong>TECHBOUTIQUE · TEST</strong><h1>Mes fichiers</h1><small>Commande fictive · 2 fichiers · 15 000 Ar</small>${body}</main></html>`,200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
export async function lab(req, env, getUser, http){
  if(env.PAPI_SANDBOX_CONFIRMED!=='yes'||!env.PAPI_SANDBOX_KEY||!env.PAPI_SANDBOX_SIGNING_SECRET||!env.PAPI_SANDBOX_SHOP||!env.PAPI_SANDBOX_TESTER_ID||!env.PAPI_SANDBOX_ORIGIN)return hidden()
  const url=new URL(req.url), q=url.searchParams
  if(url.origin!==env.PAPI_SANDBOX_ORIGIN)return hidden()
  const sid=env.PAPI_SANDBOX_SHOP
  const api=sandbox({origin:url.origin,sid,apiKey:env.PAPI_SANDBOX_KEY,signingSecret:env.PAPI_SANDBOX_SIGNING_SECRET,sandboxConfirmed:true},http)
  const callback=req.method==='POST' && q.get('notification')==='1'
  const user=callback?null:await getUser()
  if(!callback && user?.userId!==env.PAPI_SANDBOX_TESTER_ID)return hidden()
  const db=env.DB
  const id=ref=>'papi-sandbox:'+sid+':'+ref
  const key=(ref,n)=>'sandbox/'+ref+'/'+n
  let note,ref=q.get('ref')
  if(callback){
    try{note=await api.notification(req)}catch{return response('Notification invalide',403)}
    ref=note.merchantPaymentReference
  }else if(req.method==='POST'){
    if(req.headers.get('origin')!==url.origin)return hidden()
    const data=await req.formData()
    const uid=data.get('nonce')
    check(typeof uid==='string' && /^[a-f0-9]{32}$/.test(uid))
    ref='TBTEST-'+uid
    const o={ref,sid,user:user.userId,state:'PENDING',amount:15000}
    await db.prepare('INSERT OR IGNORE INTO records (id,data,rev) VALUES (?,?,0)').bind(id(ref),JSON.stringify(o)).run()
  }else if(!ref){
    return page('<p>Essai réservé à une application Papi configurée en sandbox.</p><form method="post"><input type="hidden" name="nonce" value="'+crypto.randomUUID().replaceAll('-','')+'"><button>Créer le paiement test</button></form>')
  }
  if(typeof ref!=='string'||!/^TBTEST-[0-9a-f]{32}$/.test(ref))return hidden()
  const load=async()=>{const row=await db.prepare('SELECT data,rev FROM records WHERE id=?').bind(id(ref)).first()
    if(!row)return null
    const o=JSON.parse(row.data)
    if(o.sid!==sid||o.ref!==ref||o.user!==env.PAPI_SANDBOX_TESTER_ID)return null
    return {o,rev:row.rev}
  }
  const save=async(o,rev)=>(await db.prepare('UPDATE records SET data=?,rev=rev+1 WHERE id=? AND rev=?').bind(JSON.stringify(o),id(ref),rev).run()).meta.changes===1
  const row=await load()
  if(!row)return hidden()
  let {o,rev}=row
  if(callback&&(!o.token||o.token!==note.notificationToken))return response('Notification invalide',403)
  if(req.method==='GET'&&q.has('file')){
    if(!o.delivered||o.state!=='SUCCESS'||!['0','1'].includes(q.get('file')))return hidden()
    const n=Number(q.get('file'))
    const file=await env.BUCKET.get(key(ref,n))
    if(!file)return hidden()
    return response(file.body,200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+samples[n][0]+'"'})
  }
  if(!callback&&req.method==='POST'){
    if(!o.token){
      await Promise.all(samples.map((x,n)=>env.BUCKET.put(key(ref,n),x[1])))
      Object.assign(o,await api.create(o))
      if(!await save(o,rev))o=(await load()).o
    }
    return response(null,303,{Location:o.delivered?'?ref='+ref:o.url})
  }
  if(!o.token)return hidden()
  if(!o.delivered){
    const result=await api.status(o)
    Object.assign(o,result)
    if(result.state==='SUCCESS')o.delivered=new Date().toISOString()
    if(!await save(o,rev)){
      o=(await load()).o
      if(!o.delivered && result.state==='SUCCESS')return response('Réessayer',503)
    }
  }
  if(callback)return response('OK')
  if(o.delivered)return page('<p>Paiement test confirmé. Vos deux fichiers sont disponibles.</p>'+samples.map(([name],i)=>'<a href="?ref='+ref+'&amp;file='+i+'">'+name+'</a>').join(''))
  return page('<p>'+(o.state==='FAILED'?'Paiement refusé.':'Paiement en attente.')+'</p><a href="?ref='+ref+'">Actualiser le statut</a>')
}
