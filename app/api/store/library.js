import {check} from './office.js'
export const quota=(plan,offer)=>Number(offer?.storageMB||({Découverte:500,Starter:2000,Business:10000,Premium:50000}[plan]||2000))
export const used=s=>Object.values(s.biz?.documents||{}).flat().reduce((n,f)=>n+f.size,0)
export function documents(s,pid){
 const legacy=s.biz?.files?.[pid]
 return [...(legacy?[{key:legacy,name:'Achat.'+legacy.split('.').at(-1),size:0,legacy:true}]:[]),...(s.biz?.documents?.[pid]||[]).filter(x=>!x.archived)]
}
export function grants(s,o){
 if(o.refunded||!['Livrée','En attente'].includes(o.status))return []
 if(o.batch?o.paid!==o.total:o.status!=='Livrée'||s.log.find(x=>x.type==='Vente'&&x.order===o.id)?.due)return []
 const result=[]
 for(const l of o.lines){
 const product=s.products.find(p=>p.id===l.pid)
 const parts=product?.kind==='Pack'?product.parts.map(x=>x.pid):[l.pid]
 for(const pid of parts){
 const files=documents(s,pid)
 const saved=o.fileKeys?.[pid]
 const versions=saved?saved.map(key=>[...files,...(s.biz?.documents?.[pid]||[])].find(x=>x.key===key)).filter(Boolean):files
 for(const f of versions)result.push({...f,pid,title:product?.name||l.name})
 }
 }
 return result
}
export function deliver(s,o){
 if(!o?.batch||o.sentFiles||o.refunded||o.paid!==o.total)return
 const files=grants(s,o)
 if(!files.length)return
 o.fileKeys={}
 for(const f of files)(o.fileKeys[f.pid]??=[]).push(f.key)
 o.sentFiles=new Date().toISOString()
 if(o.lines.every(l=>s.products.find(p=>p.id===l.pid)?.kind==='Numérique'&&o.fileKeys[l.pid]?.length)){
 o.delivery='Fichiers disponibles'
 o.expires=null
 }
 const b=s.biz
 b.inbox??=[]
 b.inbox.push({id:crypto.randomUUID(),user:o.user,email:o.email,from:'Boutique',kind:'Fichiers',order:o.id,at:o.sentFiles,msg:'Votre achat est disponible dans Mes fichiers. '+files.length+' fichier(s) · '+o.id.slice(0,8).toUpperCase()})
}
export function fileOp(s,a,u,offer){
 const p=s.products.find(x=>x.id===a.pid)
 check(p?.kind==='Numérique','Choisissez un produit numérique')
 const files=((s.biz.documents??={})[p.id]??=[])
 if(a.op==='archiveFile'){
 const f=files.find(x=>x.key===a.key);check(f);f.archived=!f.archived;return
 }
 const item=u.document
 check(item&&item.key===a.media&&item.size>0&&item.size<=90000000,'Fichier privé manquant')
 check(!files.find(x=>x.key===item.key)&&files.length<100,'Fichier déjà ajouté ou limite atteinte')
 check(used(s)+item.size<=quota(s.plan,offer)*1000000,'Quota insuffisant')
 files.push({...item,at:new Date().toISOString()})
}
export function staffAction(s,u,a,admin){
 const b=s.biz,mail=u.email.toLowerCase()
 const to=admin?s.members.find(x=>x.email===a.email)?.email:mail
 check(to,'Employé inconnu')
 if(a.op==='teamChat'){
 const msg=String(a.message||'').trim().slice(0,1200);check(msg)
 b.teamChat??=[]
 b.teamChat.push({id:crypto.randomUUID(),mail:to,admin,msg,at:new Date().toISOString()})
 return
 }
 check(admin,'Accès refusé')
 const member=s.members.find(x=>x.email===to)
 if(a.op==='suspend'){
 check(member.suspended||!s.sessions.some(x=>x.uid===member.uid&&!x.closed),'Clôturez la caisse avant suspension')
 member.suspended=!member.suspended
 }else{
 const commission=Number(a.commission||0)
 check(Number.isFinite(commission)&&commission>=0&&commission<=100,'Commission invalide')
 Object.assign(member,{name:String(a.name||'').trim().slice(0,80),phone:String(a.phone||'').slice(0,35),schedule:String(a.schedule||'').slice(0,160),commission})
 }
}
