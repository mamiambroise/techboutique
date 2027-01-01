'use client'
import React,{useState,useEffect,useRef} from 'react'
import {dashboard,todoQueue,searchPlatform,auditLabel,SHOP_TYPES,shopTypeLabel,shopStatus,renewalForecast,atRiskShops,reminderText,adReport,adDuration,ticketDelay,ticketHistoryByShop,billsCsvRows,paymentsCsvRows,auditCsvRows,REFUSAL_REASONS} from './superadmin-studio.js'
import {Store,LayoutDashboard,ClipboardList,UserRoundCheck,Layers,CalendarDays,Wallet,ReceiptText,Megaphone,Tags,Bell,MessagesSquare,ChartColumn,Users,ShieldCheck,History,DatabaseBackup,Settings,UserRound,Plus,Clock3,Search,Check,Download,Building2,TriangleAlert} from 'lucide-react'
export const labels=['Tableau de bord','Boutiques','Demandes','Administrateurs','Offres et forfaits','Abonnements','Paiements','Facturation','Publicités','Promotions','Notifications','Assistance','Statistiques','Personnel','Sécurité','Journal des activités','Sauvegardes','Paramètres','Mon profil']
const translations={
 'English':['Dashboard','Shops','Applications','Administrators','Plans and pricing','Subscriptions','Payments','Invoices','Advertising','Promotions','Notifications','Support','Statistics','Staff','Security','Activity log','Backups','Settings','My profile','Overview','Subscriptions and revenue','Communication','Administration','Sign out','Search menus','Create shop','New listings','Needs attention','Shop directory','Upcoming renewals','Active','Expirations','Monthly revenue','Online','Save','Edit profile','Preferred language','Platform account','Account security','Security settings','Notifications','Support','Phone','Display name'],
 'Malagasy':['Topy maso','Boutique','Fangatahana','Mpitantana','Tolotra sy sarany','Famandrihana','Fandoavam-bola','Faktiora','Dokambarotra','Fihenam-bidy','Fampandrenesana','Fanampiana','Antontanisa','Mpiasa','Fiarovana','Tantaran’ny asa','Tahiry fiarovana','Fikirana','Mombamomba ahy','Fanaraha-maso','Famandrihana sy vola miditra','Fifandraisana','Fitantanana','Hivoaka','Hitady rubrika','Hamorona boutique','Boutique nisokatra','Mila dinihina','Lisitry ny boutique','Daty tokony harahina','Miasa','Fahataperana','Vola niditra isam-bolana','Mifandray','Hitahiry','Hanova ny mombamomba ahy','Fiteny ampiasaina','Kaontin’ny sehatra','Fiarovana ny kaonty','Fikirana fiarovana','Fampandrenesana','Fanampiana','Finday','Anarana aseho']
}
const strings=[...labels,'Pilotage','Abonnements et revenus','Communication','Administration','Déconnexion','Rechercher une rubrique','Créer une boutique','Ouvertures de boutiques','À traiter','Répertoire des boutiques','Échéances à surveiller','En activité','Échéances','Revenus du mois','En ligne','Enregistrer','Modifier mon profil','Langue préférée','Compte de la plateforme','Sécurité de mon compte','Paramètres de sécurité','Notifications','Assistance','Téléphone','Nom affiché']
export function translate(d,t){return translations[d.profile?.lang||d.config?.lang]?.[strings.indexOf(t)]||t}
export const ico=[LayoutDashboard,Store,ClipboardList,UserRoundCheck,Layers,CalendarDays,Wallet,ReceiptText,Megaphone,Tags,Bell,MessagesSquare,ChartColumn,Users,ShieldCheck,History,DatabaseBackup,Settings,UserRound]
export const navigation=d=>[['Pilotage',[0,1,2,3]],['Abonnements et revenus',[4,5,6,7]],['Communication',[8,9,10,11]],['Administration',[12,13,14,15,16,17,18]]].map(([k,v])=>[k,v.filter(i=>arr(d?.perms).includes(i)).map(i=>labels[i])])
// Défense en profondeur au rendu : même si une donnée ancienne ou
// partielle échappe à la normalisation serveur, aucun champ de
// mauvaise forme ne doit planter la Console (écran d'erreur générique).
const money=n=>n==null||!Number.isFinite(+n)?'À définir':(+n).toLocaleString('fr-FR')+' Ar'
const date=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d/.test(x)?x.slice(0,10).split('-').reverse().join('/'):'Sans échéance'
const stamp=(x,zone)=>{const d=new Date(x);return isNaN(d)?'Date inconnue':d.toLocaleString('fr-FR',{timeZone:zone,dateStyle:'short',timeStyle:'short'})}
const add=(x,n)=>{const t=Date.parse(x);return isNaN(t)?'':new Date(t+86400000*(Number(n)||0)).toISOString().slice(0,10)}
const arr=v=>Array.isArray(v)?v:[]
const plans=['Mensuel','Annuel'],langs=['Français','Malagasy','English'],priorities=['Normale','Haute','Urgente'],places=['En tête du marché','Sous le catalogue']
const yes=(k,t,v=true)=><label key={k} className="check"><input type="checkbox" name={k} defaultChecked={v}/>{t}</label>
const multi=(k,t,items,values=[])=>{items=arr(items);values=arr(values);return <fieldset><legend>{t}</legend>{items.map(x=>{let [v,l]=Array.isArray(x)?x:[x,x];return <label className="check" key={v}><input type="checkbox" name={k} value={v} defaultChecked={values.includes(v)}/>{l}</label>})}</fieldset>}
const area=(k,t,v='',req=true,n=1200)=><label>{t}<textarea name={k} defaultValue={v} maxLength={n} rows={4} required={req}/></label>
export const fileInput=(t,accept,existing)=><label>{t}<input type="hidden" name="media" value={existing||''}/><input name="attachment" type="file" accept={accept||'image/png,image/jpeg,image/webp,video/mp4'}/><small>8 Mo maximum {existing?'· Laissez vide pour conserver le fichier':''}</small></label>
const url=x=>'/api/store?media='+encodeURIComponent(x)
export function Media({src}){return typeof src!=='string'||!src?null:src.endsWith('.mp4')?<video controls preload="metadata" src={url(src)}/>:src.endsWith('.pdf')?<a href={url(src)} download>Télécharger le justificatif</a>:<a href={url(src)} target="_blank" rel="noreferrer"><img alt="Visuel joint" className="creative" src={url(src)}/></a>}
function csv(name,rows){const data=rows.map(row=>row.map(x=>{let t=String(x??'');return '"'+(/^[\s]*[+=@-]/.test(t)?"'":'')+t.replaceAll('"','""')+'"'}).join(';')).join('\r\n');download(name+'.csv',new Blob(['\ufeff',data],{type:'text/csv;charset=utf-8'}))}
function download(name,blob){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
// Compact PDF for single subscription invoices, using standard WinAnsi fonts.
function pdf(b,p){
 const kind=p?'Reçu de paiement':'Facture',clean=x=>String(x).replace(/[’‘]/g,"'").replace(/[\u202f\u00a0]/g,' ').replace(/[^\x20-\x7e\xa0-\xff]/g,' ').replace(/[\\()]/g,'\\$&')
 let stream='0.06 0.14 0.24 rg 0 725 595 120 re f\n'
 function line(y,x,size=13,color='0.08 0.17 0.29'){stream+=color+' rg BT /F1 '+size+' Tf 48 '+y+' Td ('+clean(x)+') Tj ET\n'}
 line(792,b.issuer,18,'1 1 1');line(750,kind+'   '+b.no,21,'1 1 1')
 let lines=['Émission du '+date(p?.checked||b.date),'Boutique   '+b.shop,'Forfait   '+b.plan+' / '+b.period,'Tarif   '+money(b.base),b.promo?'Réduction   '+b.promo+'   '+money(b.base-b.amount):'',p?'Mode   '+p.channel:'Échéance   '+date(b.due),p?'Référence   '+p.ref:'État   '+b.status]
 let y=667;for(let v of lines)for(let part of v.match(/.{1,65}/gu)||[]){line(y,part);y-=30}
 line(y-15,(p?'Montant reçu   ':'Total   ')+money(b.amount),21,'0 0.43 0.36')
 line(75,(b.contact||'Abonnement boutique').slice(0,80),11)
 let doc='%PDF-1.4\n',offsets=[]
 for(let x of ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream']){offsets.push(doc.length);doc+=offsets.length+' 0 obj\n'+x+'\nendobj\n'}
 const pos=doc.length;doc+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF'
 download((p?'Recu-':'Facture-')+b.no+'.pdf',new Blob([Uint8Array.from(doc,c=>c.charCodeAt(0))],{type:'application/pdf'}))
}
function pdfLines(title,lines){
 const clean=x=>String(x).replace(/[’‘]/g,"'").replace(/[\u202f\u00a0]/g,' ').replace(/[^\x20-\x7e\xa0-\xff]/g,' ').replace(/[\\()]/g,'\\$&')
 let stream='',y=760
 const line=(txt,size=11)=>{stream+='0.08 0.17 0.29 rg BT /F1 '+size+' Tf 48 '+y+' Td ('+clean(txt).slice(0,110)+') Tj ET\n';y-=size+7}
 line(title,17);line('TECHBOUTIQUE · Superadmin · '+new Date().toLocaleDateString('fr-FR'),11);y-=8
 for(const l of lines.slice(0,38)){if(y<60)break;line(l,10)}
 if(lines.length>38)line('… et '+(lines.length-38)+' '+(lines.length-38>1?'lignes':'ligne')+' dans l’export CSV.',10)
 let doc='%PDF-1.4\n',offsets=[]
 const obj=body=>{offsets.push(doc.length);doc+=offsets.length+' 0 obj\n'+body+'\nendobj\n'}
 obj('<< /Type /Catalog /Pages 2 0 R >>');obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
 obj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>')
 obj('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream')
 obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
 const pos=doc.length;doc+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF'
 download(title.replaceAll(' ','-')+'.pdf',new Blob([doc],{type:'application/pdf'}))
}
const auditNames=new Proxy({},{get:(_,op)=>auditLabel(op)})
const count=(n,singular,plural)=>n+' '+(n>1?plural:singular)
function badge(t,ok=true){return <span className={'chip '+(ok?'':'amber')}>{t}</span>}
function timeline(x,zone){return arr(x.messages).slice(-30).map((m,i)=><div className="message" key={i}><b>{typeof m?.side==='string'?m.side:'Assistance'}</b><small>{stamp(m?.at,zone)}</small><p>{typeof m?.text==='string'?m.text:''}</p></div>)}
function adFields(f,x,t,client=false){return <>{f('title','Titre','text',x.title)}{f('place','Emplacement',places,x.place)}{f('start','Début','date',x.start||t)}{f('end','Fin incluse','date',x.end||add(t,14))}{!client&&f('rate','Tarif publicitaire en Ar','number',x.rate||0)}{fileInput('Image ou vidéo',null,x.media)}{!client&&yes('active','Diffuser pendant cette période',x.active??true)}</>}
function transaction(f,b,channels){return <>{f('bill','Facture',b.map(x=>[x.id,x.no+' · '+x.shop+' · '+money(x.amount)]))}{f('amount','Montant exact en Ar','number',b.length===1?b[0].amount:'')}{f('channel','Moyen de paiement',channels)}{f('ref','Référence unique du paiement')}<p>Le paiement doit avoir été effectué séparément. Il sera vérifié avant le renouvellement.</p></>}
function trend(xs,month){
 const a=Array.from({length:6},(_,i)=>{let dt=new Date(month+'-01');dt.setUTCMonth(dt.getUTCMonth()-5+i);let k=dt.toISOString().slice(0,7);return [dt.toLocaleDateString('fr-FR',{month:'short',timeZone:'UTC'}),xs.filter(x=>typeof x.joined==='string'&&x.joined.startsWith(k)).length]})
 return <div className="spark">{a.map(([m,n])=><div key={m}><b>{n}</b><i style={{height:Math.max(3,n*104/Math.max(1,...a.map(x=>x[1])))}}/><small>{m}</small></div>)}</div>
}
const protection=<p>Utilisez un compte distinct. L’accès au site privé doit aussi être accordé à cette adresse. La désignation sera verrouillée dès son acceptation.</p>
export function Console({db:raw,active,api}){
 // Forme minimale garantie au rendu, quelle que soit la provenance
 // de la vue (anciennes données locales, plateforme partielle).
 const d={...raw,perms:arr(raw?.perms),config:raw?.config&&typeof raw.config==='object'?raw.config:{},
  today:typeof raw?.today==='string'&&raw.today?raw.today:'2000-01-01',
  directory:arr(raw?.directory),requests:arr(raw?.requests),offers:arr(raw?.offers),
  bills:arr(raw?.bills),payments:arr(raw?.payments),tickets:arr(raw?.tickets),ads:arr(raw?.ads),
  promos:arr(raw?.promos),notes:arr(raw?.notes),history:arr(raw?.history),audit:arr(raw?.audit),
  copies:arr(raw?.copies),releases:arr(raw?.releases),team:arr(raw?.team),plans:arr(raw?.plans),reminders:arr(raw?.reminders),templates:arr(raw?.templates),
  agents:arr(raw?.agents)}
 const {form,list,nav,search,match}=api
 const tr=t=>translate(d,t),f=(k,t,...rest)=>api.fld(k,tr(t),...rest),box=(t,...args)=>api.section(tr(t),...args),row=(t,...args)=>api.row(tr(t),...args),btn=(t,...args)=>api.btn(tr(t),...args),link=(t,...args)=>api.link(tr(t),...args),metrics=a=>api.metrics(a.map(([icon,label,...etc])=>[icon,tr(label),...etc]))
 const i=labels.indexOf(active),c=d.config,t=d.today,zone=c.zone,can=n=>d.perms.includes(n),stores=d.directory,shops=stores.map(x=>[x.id,x.name]),name=id=>stores.find(x=>x.id===id)?.name||'Plateforme',plansNow=d.plans||[],sec={devices:arr(d.security?.devices),events:arr(d.security?.events),mfa:d.security?.mfa,setupKey:d.security?.setupKey,recovery:d.security?.recovery,sessions:arr(d.security?.sessions),alerts:arr(d.security?.alerts),alertOnLogin:d.security?.alertOnLogin!==false}
 const [month,M]=useState(t.slice(0,7)),[filter,F]=useState('')
 const [selected,SEL]=useState([])
 useEffect(()=>{try{F(localStorage.getItem('tb.sa.filter.'+i)||'')}catch{}SEL([])},[i])
 const saveFilter=v=>{F(v);try{localStorage.setItem('tb.sa.filter.'+i,v)}catch{}}
 // Après une écriture (journal qui grandit / révision), la sélection
 // en lot repart à zéro : le compteur ne doit pas rester affiché
 // après une suspension ou une prolongation en lot réussie.
 useEffect(()=>{SEL([])},[d.audit.length,raw?.rev])
 // Ouvrir une fiche précise ne doit jamais hériter du filtre restauré
 // de la rubrique cible (ex. Active masquant une boutique suspendue).
 const goTo=(idx,q)=>{try{localStorage.removeItem('tb.sa.filter.'+idx)}catch{}F('');nav(labels[idx]);if(q!=null)api.Q(q)}
 const show=(title,body)=>form(title,'',body),act=(label,op,body,params={},style='ghost',submit='Enregistrer')=>btn(label,()=>form(label,op,body,params,undefined,submit),style)
 const create=(label,op,body)=>act(label,op,body,{},''),reason=area('reason','Motif','',true,600),target=x=>({sid:x.id}),key=x=>({id:x.id})
 const opt=(x={})=><>{f('plan','Forfait',[...new Set([x.plan,...plansNow].filter(Boolean))],x.plan)}{f('period','Fréquence',plans,x.period)}</>
 const sid=x=><label>Boutique<select name="sid" required defaultValue={shops.some(([id])=>id===x?.sid)?x.sid:(shops[0]?.[0]||'')}>{shops.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select><small>Vérifiez la boutique affichée : c’est elle qui sera enregistrée.</small></label>,admin=x=>f('email','E-mail du premier administrateur','email',x?.adminEmail)
 const addShop=can(1)&&btn('Créer une boutique',()=>show('Créer une boutique',<GuidedCreate plans={plansNow} offers={d.offers} demo={!!d.demo} run={api.run}/>),'')
 const status=x=>x.archived?'Archivée':!x.active?'Suspendue':x.expired?x.available?'Délai de grâce':'Expirée':x.trial?'Essai':'Active'
 const statusLabel=x=>status(x)==='Suspendue'&&!(x.expiry&&x.expiry<t)?'Suspendue · à activer':status(x)
 const statusNote=x=>status(x)!=='Suspendue'?null:x.expiry&&x.expiry<t?'Suspendue : abonnement expiré, en attente de renouvellement ou de réactivation par le Superadmin.':'Suspendue : demande acceptée ou boutique créée, en attente d’activation par le Superadmin ou de paiement de l’abonnement.'
 const assign=x=>can(3)&&!x.assigned&&!x.archived&&act(x.adminEmail?'Modifier la désignation':'Désigner l’admin','assignAdmin',<><h3>{x.name}</h3>{admin(x)}{protection}</>,target(x))
 const sub=x=>can(5)&&!x.archived&&act('Gérer l’abonnement','platform',<><h3>{x.name}</h3>{opt(x)}{f('expiry','Fin incluse, vide si illimité','date',x.expiry,false)}{f('grace','Délai de grâce en jours','number',x.grace)}{yes('trial','Période d’essai',x.trial)}{yes('active','Accès autorisé',x.active)}{area('reason','Note administrative','',false)}</>,target(x))
 // Rendu plafonné : jamais des milliers de cartes d'un coup
 // (plantage navigateur avec anciennes données accumulées).
 const RENDER_CAP=100
 const table=(title,a,fn,action,empty='Aucun résultat',options)=>{const filtered=a.filter(match)
  return box(title,<><div className="filters">{search}{options}</div>{list(filtered.slice(0,RENDER_CAP),fn,empty)}
  {filtered.length>RENDER_CAP&&<p><small>{RENDER_CAP} premiers résultats affichés sur {filtered.length}. Affinez la recherche ou le filtre pour voir les autres.</small></p>}</>,action)}
 const card=(title,desc,stat,buttons,extra)=><div className="storeline"><div className="heading"><h3>{title}</h3>{stat}</div><p>{desc}</p>{extra}<div className="toolbar">{buttons}</div></div>
 const tally=(a,k)=>a.filter(x=>x.status===k).length,pending=tally(d.requests,'En attente'),wait=tally(d.payments,'En attente'),tickets=d.tickets.filter(x=>['Ouvert','En cours'].includes(x.status))
 const paid=d.payments.filter(x=>x.status==='Validé'),sum=(a,k='amount')=>a.reduce((v,x)=>v+x[k],0),income=prefix=>sum(paid.filter(x=>String(x.checked||x.date||'').startsWith(prefix)))
 const unpaid=d.bills.filter(x=>x.status==='À payer'),soon=stores.filter(x=>x.active&&typeof x.expiry==='string'&&x.expiry&&x.expiry<=add(t,c.remind)&&!x.archived).sort((x,y)=>String(x.expiry).localeCompare(String(y.expiry)))
 const fin=can(6)||can(7),picker=<input aria-label="Mois" type="month" className="month" value={month} onChange={e=>M(e.target.value||t.slice(0,7))}/>
 const auditTarget=x=>{const raw=String(x.target||'');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw))return raw;const copy=d.copies.find(c=>c.id===raw);return copy?'« '+copy.name+' »':'Sauvegarde de la plateforme'}
 const follow=(n,label,count)=>can(n)&&<button className="taskrow" onClick={()=>nav(labels[n])}><span>{label}</span>{badge(count,count===0)}</button>
 const dash=dashboard(d),queue=todoQueue(d)
 const queueActions=item=>{
  if(item.kind==='request'){const x=d.requests.find(y=>y.id===item.id);if(!x)return null
   return <>{act('Accepter','review',<p>Créer {x.name} et attribuer la gestion à {x.email} ?</p>,{id:x.id,yes:true},'','Créer')}{act('Refuser','review',reason,{id:x.id,yes:false})}</>}
  if(item.kind==='payment'){const x=d.payments.find(y=>y.id===item.id);if(!x)return null
   return <>{act('Valider','verify',<><p>{x.no} · {x.channel} · {x.ref} · {money(x.amount)}</p><label className="check"><input type="checkbox" required/>Montant et référence vérifiés sur le relevé</label></>,{id:x.id,yes:true},'','Confirmer le paiement')}{act('Rejeter','verify',reason,{id:x.id,yes:false})}</>}
  if(item.kind==='ad'){const x=d.ads.find(y=>y.id===item.id);if(!x)return null
   return <>{act('Valider','moderate',f('rate','Tarif convenu en Ar','number',arr(c.adPlaces).find(p=>p.place===x.place)?.rate||0),{id:x.id,yes:true})}{act('Refuser','moderate',f('reason','Motif du refus',REFUSAL_REASONS),{id:x.id,yes:false})}</>}
  return link('Ouvrir',()=>goTo(labels.indexOf(item.nav),item.title.split(' : ').at(-1)))
 }
 const stats=metrics([[Building2,'Boutiques',stores.length,count(stores.filter(x=>typeof x.joined==='string'&&x.joined.startsWith(month)).length,'ouverture','ouvertures')+' ce mois'],[Check,'En activité',stores.filter(x=>x.available).length,(()=>{const n=stores.filter(x=>status(x)==='Suspendue').length;return n+(n>1?' suspendues':' suspendue')})()],[Clock3,'Échéances',soon.length,(()=>{const n=stores.filter(x=>status(x)==='Expirée').length;return n+(n>1?' expirées':' expirée')})()],fin?[Wallet,'Revenus du mois',money(income(month)).replace(' Ar',' '+c.currency),money(income(month.slice(0,4))).replace(' Ar',' '+c.currency)+' sur l’année']:[Layers,'Forfaits',d.plans.length,'Offres actives']])
 const bill=x=>act('Émettre une facture','bill',<>{sid(x)}{opt(x)}{f('due','Échéance','date',add(t,7))}{f('promo','Promotion',[['','Aucune'],...d.promos.filter(p=>p.active&&p.start<=t&&p.end>=t).map(p=>[p.id,p.title+' · '+p.discount+' %'])],'',false)}<p>Le montant est calculé selon les tarifs enregistrés. La validation du paiement active le forfait et prolonge la durée.</p></>,{},'','Émettre')
 const payment=b=>act('Saisir un paiement','pay',transaction(f,b,c.channels),{},'','Soumettre au contrôle')
 const exportMoney=()=>btn('Exporter tous les paiements (CSV)',()=>csv('Paiements',[['Date','Boutique','Facture','Moyen','Montant Ar','Référence','Statut','Vérification'],...d.payments.map(x=>[x.date,name(x.sid),x.no,x.channel,x.amount,x.ref,x.status,x.checked])]),'ghost')
 const exportBills=btn('Exporter toutes les factures (CSV)',()=>csv('Factures-plateforme',billsCsvRows(d)),'ghost')
 const exportPaymentsPdf=btn('Exporter tous les paiements (PDF)',()=>pdfLines('Paiements de la plateforme',paymentsCsvRows(d).slice(1).map(r=>r.join(' · '))),'ghost')
 const exportBillsPdf=btn('Exporter toutes les factures (PDF)',()=>pdfLines('Factures de la plateforme',billsCsvRows(d).slice(1).map(r=>r.join(' · '))),'ghost')
 const forecast=renewalForecast(d),risk=atRiskShops(d)
 const bulkBar=<div className="toolbar"><span>{count(selected.length,'boutique sélectionnée','boutiques sélectionnées')}</span>
  {selected.length>0&&can(5)&&act('Prolonger en lot','bulkExtend',<><p>Prolonger {selected.map(id=>name(id)).join(', ')}.</p>{f('days','Nombre de jours','number',30)}{reason}</>,{ids:selected},'','Confirmer la prolongation')}
  {selected.length>0&&can(1)&&act('Suspendre en lot','bulkSuspend',<><p className="warning">Suspendre {selected.map(id=>name(id)).join(', ')} ? Elles seront invisibles pour les clients. Leurs données internes ne sont ni lues ni modifiées.</p>{reason}</>,{ids:selected},'','Confirmer la suspension')}
  {selected.length>0&&link('Tout désélectionner',()=>SEL([]))}</div>
 const selectBox=x=><label className="check"><input type="checkbox" checked={selected.includes(x.id)} onChange={e=>SEL(e.target.checked?[...selected,x.id]:selected.filter(y=>y!==x.id))}/>Sélectionner</label>
 const dateRange=x=><>{f('title','Titre','text',x.title)}{f('start','Début','date',x.start||t)}{f('end','Fin incluse','date',x.end||add(t,7))}{yes('active','Activer la diffusion',x.active??true)}</>
 const when=x=>!x.active?'En pause':x.end<t?'Terminée':x.start>t?'Programmée':'En cours'
 const adState=x=>x.status==='Validée'?when(x):x.status
 const time=x=>date(x.start)+' – '+date(x.end)
 const choose=(arr)=><select aria-label="Filtrer" value={filter} onChange={e=>saveFilter(e.target.value)}><option value="">Tous les statuts</option>{arr.map(v=><option key={v}>{v}</option>)}</select>
 const banner=<p className="warning">{d.demo?'Simulation Superadmin : données fictives locales à ce navigateur, aucun paiement réel, aucun interne de boutique.':'Espace réel de la plateforme : métadonnées des boutiques seulement, jamais leur gestion interne.'}</p>
 const globalSearch=box('Recherche globale',<GlobalSearch db={d} go={(navLabel,q)=>goTo(labels.indexOf(navLabel),q)}/>)
 if(i===0||i===12)return <>{banner}{c.maintenance&&<p className="warning">Maintenance active. Les clients et boutiques ne peuvent pas utiliser le site. {can(17)&&link('Paramètres',()=>nav(labels[17]))}</p>}{stats}
 {i===0&&<>{globalSearch}{box('Raccourcis',<div className="toolbar">
 {link('À traiter',()=>nav(labels[0]))}{can(7)&&link('Relances impayés',()=>nav(labels[7]))}
 {can(8)&&link('Publicités',()=>nav(labels[8]))}{can(11)&&link('Assistance',()=>nav(labels[11]))}
 {can(14)&&link('Sécurité',()=>nav(labels[14]))}{can(15)&&link('Journal',()=>nav(labels[15]))}
 <button type="button" className="link" onClick={()=>{document.body.classList.toggle('night');try{localStorage.setItem('tb.night',document.body.classList.contains('night')?'1':'0')}catch{}}}>Mode sombre / clair</button>
 </div>)}<div className="tiles">
  <article><h3>Boutiques</h3><b>{dash.active}{' '}{dash.active>1?'actives':'active'}</b><small>{dash.requests}{' '}{dash.requests>1?'demandes':'demande'} en attente · {dash.suspended}{' '}{dash.suspended>1?'suspendues':'suspendue'} · {dash.grace} en délai de grâce</small><div className="toolbar">{link('Voir les boutiques',()=>nav(labels[1]))}{link('Voir les demandes',()=>nav(labels[2]))}</div></article>
  <article><h3>Renouvellements sous 7 jours</h3><b>{dash.renewals7Count}</b><small>{dash.renewals7.slice(0,10).map(x=>x.name+' · '+date(x.expiry)).join(' ; ')||'Aucune échéance proche'}</small><div className="toolbar">{link('Voir les abonnements',()=>nav(labels[5]))}</div></article>
  <article><h3>Paiements à vérifier</h3><b>{dash.paymentsWaiting}</b><small>{count(dash.billsOverdue,'facture échue','factures échues')+' · '+money(dash.billsOverdueAmount)}</small><div className="toolbar">{link('Vérifier les paiements',()=>nav(labels[6]))}</div></article>
  <article><h3>Assistance et publicité</h3><b>{count(dash.ticketsOpen,'ticket ouvert','tickets ouverts')}</b><small>{count(dash.ticketsInProgress||0,'en cours','en cours')+' · '+count(dash.ticketsUrgent,'urgent','urgents')+' · '+count(dash.adsWaiting,'publicité à valider','publicités à valider')}</small><div className="toolbar">{link('Ouvrir l’assistance',()=>nav(labels[11]))}{link('Valider les publicités',()=>nav(labels[8]))}</div></article>
 </div>
 {box('À traiter',<>{list(queue.slice(0,50),item=><div className="storeline"><div className="heading"><h3>{item.title}</h3>{badge(item.urgency>=85?'Urgent':item.urgency>=65?'Important':'À suivre',item.urgency<65)}</div><p>{item.detail}</p><div className="toolbar">{queueActions(item)}</div></div>,'Rien à traiter : tout est à jour.')}
 {queue.length>50&&<p><small>50 éléments les plus urgents affichés sur {queue.length} à traiter. Traitez-les ou ouvrez la rubrique concernée pour voir la suite.</small></p>}</>,addShop)}
 </>}
 <div className="columns">{box('Ouvertures de boutiques',<>{trend(stores,month)}<small>Sur six mois · {'Dates d’ouverture inconnues pour '+count(stores.filter(x=>!x.joined).length,'boutique','boutiques')+'.'}</small></>,picker)}{box('Santé de la plateforme',<>{row('Boutiques par type','Totaux anonymes seulement',dash.byType.map(([code,label,n])=>label+' : '+n).join(' · ')||'Aucune')}{row('Boutiques par forfait','',dash.byPlan.map(([p,n])=>p+' : '+n).join(' · ')||'Aucune')}{row('Publicités','Affichages et clics cumulés',dash.adViews+' affichages · '+dash.adClicks+' clics')}{row('Boutiques inactives','Sans activité depuis plus de 30 jours',dash.inactive.length?dash.inactive.slice(0,10).map(x=>x.name).join(', ')+(dash.inactive.length>10?'… et '+count(dash.inactive.length-10,'autre','autres'):''):'Aucune')}</>)}</div>
 {fin&&box('Revenus de la plateforme',<>{row('Ce mois-ci','Paiements validés',money(dash.revenueMonth))}{row('Cette année','',money(dash.revenueYear))}{row('Total validé','',money(dash.revenueTotal))}{row('À recouvrer',count(dash.unpaidCount,'facture en attente','factures en attente'),money(dash.unpaidAmount))}{row('Dont échues',count(dash.billsOverdue,'facture échue','factures échues'),money(dash.billsOverdueAmount))}</>,link('Voir les paiements',()=>nav(labels[6])))}
 {i===0&&box('Répertoire des boutiques',<>{list([...stores].sort((a,b)=>(status(a)==='Suspendue'?0:1)-(status(b)==='Suspendue'?0:1)).slice(0,5),x=>row(x.name,[x.town,shopTypeLabel(x.shopType),x.plan,x.period,status(x)==='Suspendue'&&x.suspensionReason?'motif : '+x.suspensionReason:''].filter(Boolean).join(' · '),badge(statusLabel(x),x.available),can(1)&&link('Fiche',()=>goTo(1,x.name))))}{stores.length>5&&<p><small>{count(5,'fiche affichée','fiches affichées')+' sur '+count(stores.length,'boutique','boutiques')+'. Boutiques suspendues affichées en premier.'}</small></p>}</>,link('Voir toutes les boutiques',()=>goTo(1,'')))}
 {i===12&&<div className="columns">{box('Répartition par forfait',list([...new Set(stores.map(x=>x.plan))],p=>row(p,'',stores.filter(x=>x.plan===p).length)),btn('Exporter les boutiques (CSV)',()=>csv('Boutiques',[['Boutique','Ville','Type','Formule','État','Fin'],...stores.map(x=>[x.name,x.town,shopTypeLabel(x.shopType),x.plan,status(x),x.expiry])]),'ghost'))}{fin&&box('Encaissements de '+month.slice(0,4),Array.from({length:12},(_,i)=>{let k=month.slice(0,5)+String(i+1).padStart(2,'0');return <div key={k}>{row(k,'',money(income(k)))}</div>}),link('Voir les paiements',()=>nav(labels[6])))}</div>}
 {box('Échéances à surveiller',list(soon.slice(0,50),x=>row(x.name,date(x.expiry),badge(status(x),x.available),sub(x)),'Aucun abonnement expiré ou à échéance dans les '+c.remind+' prochains jours.'))}</>
 if([1,3,5].includes(i))return <>{i===5&&<>{box('Prévision des renouvellements',<>{list(forecast,x=>row(x.label,count(x.count,'boutique','boutiques')+(x.shops.length?' · '+x.shops.slice(0,6).join(', '):''),money(x.amount)),'Aucune échéance prévue.')}
 <small>Estimation selon les tarifs des forfaits, hors promotions. Simulation : aucun paiement réel.</small></>)}
 {box('Boutiques à risque de non-renouvellement',list(risk.slice(0,50),x=>row(x.name,x.reasons.join(' · ')+' · échéance '+date(x.expiry),badge(x.status,x.score<35),link('Ouvrir',()=>goTo(5,x.name))),'Aucune boutique à risque détectée.'))}</>}
 {(i===1||i===5)&&box('Actions en lot',<>{bulkBar}<small>Cochez des boutiques dans la liste, puis prolongez ou suspendez en une fois, avec motif et confirmation.</small></>)}
 {table(i===1?'Répertoire des boutiques':i===3?'Comptes administrateurs':'Contrats et renouvellements',stores.filter(x=>!filter||status(x)===filter),x=>card(x.name,[x.town,shopTypeLabel(x.shopType),x.plan,x.period,date(x.expiry),x.lastActivity?'dernière activité '+date(x.lastActivity):'',((x.storageUsed||0)/1e6).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' Mo de fichiers'].filter(Boolean).join(' · '),badge(statusLabel(x),x.available),<>
 {(i===1||i===5)&&selectBox(x)}{i!==5&&assign(x)}{i!==3&&sub(x)}
 {i===1&&<>{act('Modifier la fiche','editStore',<>{f('name','Nom','text',x.name)}{f('town','Ville','text',x.town)}{f('address','Adresse','text',x.address,false)}{f('phone','Téléphone','tel',x.phone,false)}</>,target(x))}
 {(x.archived?['Désarchiver']:x.active?['Suspendre','Archiver']:['Activer','Archiver']).map(a=><React.Fragment key={a}>{act(a,'lifecycle',<><p>{x.name} · {a}. {a==='Désarchiver'?'Une réactivation sera ensuite nécessaire.':''}</p>{a==='Suspendre'&&<p className="warning">La boutique sera invisible pour les clients jusqu’à sa réactivation. Ses données internes ne sont ni lues ni modifiées.</p>}{a==='Archiver'&&<p className="warning">Archivage : la boutique ferme pour les clients. Vous pourrez la désarchiver, puis la réactiver.</p>}{reason}</>,{...target(x),action:a},'link','Confirmer')}</React.Fragment>)}</>}
 {i===5&&<>{!x.archived&&act('Prolonger','extend',<>{f('days','Nombre de jours','number',7)}{reason}</>,target(x))}{can(7)&&!x.archived&&bill({...x,sid:x.id})}{link('Historique',()=>show(x.name,list(d.history.filter(h=>h.sid===x.id).slice(0,100),h=>row(h.action,date(h.date)+' · '+h.by+' · '+h.reason,h.plan,date(h.expiry)),'Aucun changement enregistré depuis la version 4.')))}</>}
 </>,i!==5?<><b>{x.demoInvite?'Admin désigné, invitation en attente':x.assigned?'Admin confirmé':x.adminEmail?'En attente d’acceptation':'Admin à désigner'}</b>{statusNote(x)&&<small>{statusNote(x)}</small>}{x.suspensionReason&&status(x)==='Suspendue'&&<small>{'Motif de suspension : '+x.suspensionReason+(x.suspendedAt?' · le '+date(x.suspendedAt):'')}</small>}<small>{[x.adminEmail,x.phone,x.address].filter(Boolean).join(' · ')}</small>{x.demoInvite&&<small>{'Invitation de simulation pour '+x.demoInvite.email+' : code '+x.demoInvite.code+', expire le '+date(x.demoInvite.expires)+'. Aucun e-mail envoyé.'}</small>}</>:<small>{'Grâce de '+count(x.grace,'jour','jours')}</small>),i===1&&addShop,'Aucune boutique trouvée',choose(['Active','Essai','Suspendue','Archivée','Expirée','Délai de grâce']))}</>
 if(i===2)return table('Demandes d’ouverture',d.requests.slice().reverse().filter(x=>!filter||filter===x.status),x=>card(x.name,x.email+' · '+x.town+' · '+x.plan+' · '+x.period+' · '+date(x.date),badge(x.status,x.status==='Acceptée'),x.status==='En attente'&&<>{act('Accepter','review',<p>Créer {x.name} et attribuer la gestion à {x.email} ? Sans essai, la boutique restera suspendue jusqu’à son activation.</p>,{...key(x),yes:true},'','Créer')}{act('Demander un complément','clarify',reason,key(x))}{act('Refuser','review',reason,{...key(x),yes:false})}</>,<><p>{x.detail}</p><Media src={x.proof}/><small>{x.reason}</small></>),null,'Aucune demande',choose(['En attente','À compléter','Acceptée','Refusée']))
 if(i===4){
 const edit=x=>act(x.id?'Configurer':'Créer un forfait','offer',<>{x.id?<h3>{x.name}</h3>:f('name','Nom')}{f('monthly','Tarif mensuel en Ar','number',x.monthly)}{f('yearly','Tarif annuel en Ar','number',x.yearly)}{f('trial','Essai en jours','number',x.trial||0)}<small>Indiquez 0 pour un plafond illimité.</small>{f('storageMB','Stockage numérique en Mo','number',x.storageMB||({Starter:2000,Business:10000,Premium:50000}[x.name]||500))}{f('staff','Personnel','number',x.staff||0)}{f('products','Produits','number',x.products||0)}{multi('features','Options',['Revendeurs','Internet','Rapports','Dépôts','Importations'],x.features)}{yes('active','Ouvert aux nouvelles souscriptions',x.active??true)}</>,key(x),x.id?'ghost':'')
 return <>{box('Catalogue des offres',<p>Les plafonds s’appliquent aux nouveaux ajouts. Les tarifs restent à définir avant votre première facture.</p>,edit({}))}<div className="tiles">{list(d.offers,x=><article>{badge(x.active?'Disponible':'Retiré',x.active)}<h3>{x.name}</h3>{row('Mensuel','',money(x.monthly))}{row('Annuel','',money(x.yearly))}<p>{x.staff||'Illimité'} · Personnel<br/>{x.products||'Illimité'} · Produits<br/>{x.trial} jours d’essai</p><small>{arr(x.features).join(' · ')}</small><div className="toolbar">{edit(x)}</div></article>)}</div></>}
 if(i===6)return <>{box('Encaissements de la plateforme',<><p>{money(sum(paid))} validés · {wait} à vérifier</p><small>Contrôlez la référence sur le relevé de l’opérateur avant de valider. Cette saisie ne déclenche aucun transfert.</small><div className="toolbar">{unpaid.length>0&&payment(unpaid)}{exportMoney()}{exportPaymentsPdf}</div></>,act('Moyens de paiement','channels',<>{multi('channels','Modes acceptés',['MVola','Orange Money','Airtel Money','Virement','Espèces'],arr(c.channels))}{area('instructions','Coordonnées de règlement à afficher aux boutiques',c.instructions,false,900)}</>))}
 {table('Suivi des paiements',d.payments.filter(x=>!filter||x.status===filter),x=>card(x.no+' · '+name(x.sid),[x.ref,x.channel,date(x.date),x.by,x.agent,x.reason].filter(Boolean).join(' · '),badge(x.status,x.status==='Validé'),x.status==='En attente'?<>{act('Valider','verify',<><p>{x.no} · {x.channel} · {x.ref} · {money(x.amount)}</p><p>Je confirme la réception sur le relevé. Cette action activera la boutique et renouvellera son abonnement.</p><label className="check"><input type="checkbox" required/>Montant et référence vérifiés</label></>,{...key(x),yes:true},'','Confirmer le paiement')}{act('Rejeter','verify',reason,{...key(x),yes:false})}</>:x.status==='Validé'&&link('Ce reçu (PDF)',()=>pdf(d.bills.find(b=>b.id===x.bill),x)),<b>{money(x.amount)}</b>),null,'Aucun paiement',choose(['En attente','Validé','Rejeté']))}</>
 if(i===7)return <>{box('Solde à recouvrer',<><h2>{money(sum(unpaid))} · {count(unpaid.length,'facture en attente','factures en attente')}</h2>
 <div className="toolbar">{exportBills}{exportBillsPdf}
 {unpaid.length>0&&act('Relancer tous les impayés','bulkRemind',<><p>Préparer {count(unpaid.length,'relance','relances')} pour : {unpaid.map(x=>x.no+' · '+x.shop).join(', ')}.</p>{unpaid.some(x=>d.reminders.some(r=>r.bill===x.id))&&<><p className="warning">Relance déjà préparée pour : {unpaid.filter(x=>d.reminders.some(r=>r.bill===x.id)).map(x=>x.no).join(', ')}. Une nouvelle relance créera un doublon journalisé.</p><label className="check"><input type="checkbox" name="confirmDuplicate"/>Je confirme malgré l’avertissement ci-dessus</label></>}<p className="warning">Simulation : aucun e-mail ni message réel ne sera envoyé. Les textes seront journalisés et prêts à copier.</p></>,{ids:unpaid.map(x=>x.id)},'','Préparer les relances')}</div></>,bill())}
 {box('Relances préparées',list((()=>{const seen=new Map();for(const x of d.reminders){const k=x.bill||x.no;const cur=seen.get(k);if(cur){cur.count++;if(String(x.at)>=String(cur.at)){cur.text=x.text;cur.at=x.at}}else seen.set(k,{...x,count:1})}return [...seen.values()].slice(0,50)})(),x=>row(x.no+' · '+x.shop+(x.count>1?' · préparée ×'+x.count:''),x.text+(x.count>1?' (doublons anciens regroupés : un seul texte affiché, historique conservé au journal)':''),stamp(x.at,zone)),'Aucune relance préparée pour le moment.'))}
 {table('Factures',d.bills.filter(x=>!filter||filter===x.status),x=>card(x.no+' · '+x.shop,x.plan+' · '+x.period+' · Échéance '+date(x.due)+' · '+money(x.amount),badge(x.status==='À payer'&&x.due<t?'En retard':x.status,x.status==='Payée'),<>{btn(<><Download size={16}/> Cette facture (PDF)</>,()=>pdf(x),'ghost')}{x.paid&&link('Ce reçu (PDF)',()=>pdf(x,d.payments.find(y=>y.bill===x.id&&y.status==='Validé')))}{x.status==='À payer'&&<>{act('Relancer','remind',<><p>Texte prêt à envoyer, à copier ou à relire. Simulation : aucun envoi réel.</p>{d.reminders.some(r=>r.bill===x.id)&&<><p className="warning">Relance déjà préparée pour cette facture. Une nouvelle relance créera un doublon journalisé.</p><label className="check"><input type="checkbox" name="confirmDuplicate"/>Je confirme malgré l’avertissement ci-dessus</label></>}{area('text','Texte de relance',reminderText(x),false,900)}</>,key(x),'ghost','Préparer la relance')}{!d.payments.some(p=>p.bill===x.id&&p.status==='En attente')&&<>{can(6)&&payment([x])}{act('Annuler la facture','voidBill',reason,key(x))}</>}</>}</>),null,'Aucune facture',choose(['À payer','Payée','Annulée']))}</>
 if(i===8){
 let edit=x=>act(x.id?'Modifier':'Créer une campagne (en attente de validation)','campaign',<>{sid(x)}{adFields(f,x,t)}{!x.id&&<p>La campagne sera créée « En attente » : utilisez ensuite Valider ou Refuser avec un motif prêt, avant diffusion.</p>}</>,key(x),x.id?'ghost':'')
 const pricing=arr(c.adPlaces)
 return <>{box('Prix des emplacements',<>{list(pricing,p=>row(p.place,count(p.days,'jour','jours'),money(p.rate),
   act('Modifier le prix','adPricing',<><h3>{p.place}</h3>{f('rate','Prix en Ar','number',p.rate)}{f('days','Durée en jours','number',p.days)}</>,{place:p.place})),'Aucun emplacement tarifé.')}
  <small>Tarifs de démonstration en simulation. Le tarif convenu reste modifiable à la validation.</small></>)}
 {box('Rapport par boutique',list(adReport(d),x=>row(x.shop,count(x.ads,'publicité','publicités')+' · '+x.views+' affichages · '+x.clicks+' clics · taux de clic '+String(x.ctr).replace('.',',')+' %'+(x.refused?' · '+count(x.refused,'refus','refus'):''),money(x.rate)),'Aucune publicité pour le moment.'))}
 {table('Campagnes et sponsoring',d.ads.filter(x=>!filter||adState(x)===filter),x=>card(x.title,[name(x.sid),x.place,time(x),count(adDuration(x),'jour','jours'),money(x.rate),x.reason].filter(Boolean).join(' · '),badge(adState(x),adState(x)==='En cours'),
  x.status==='Validée'?<>{edit(x)}{act('Renouveler','renewAd',<><p>Prolonger « {x.title} » après le {date(x.end)}.</p>{f('days','Durée en jours','number',pricing.find(p=>p.place===x.place)?.days||14)}{f('rate','Tarif en Ar (prix actuel de l’emplacement)','number',pricing.find(p=>p.place===x.place)?.rate??x.rate??0)}{area('reason','Note','',false,600)}</>,key(x),'','Confirmer le renouvellement')}</>
  :x.status==='Refusée'?<>{act('Revalider','moderate',f('rate','Tarif convenu en Ar','number',pricing.find(p=>p.place===x.place)?.rate||0),{...key(x),yes:true})}</>
  :<>{act('Valider','moderate',f('rate','Tarif convenu en Ar','number',pricing.find(p=>p.place===x.place)?.rate||0),{...key(x),yes:true})}{act('Refuser','moderate',f('reason','Motif du refus',REFUSAL_REASONS),{...key(x),yes:false})}</>,
  <><Media src={x.media}/><small>{x.views||0} affichages · {x.clicks||0} clics{x.views?' · taux de clic '+String(Math.round(x.clicks/x.views*1000)/10).replace('.',',')+' %':''}</small>
  {arr(x.history).length>0&&<small>{'Historique : '+arr(x.history).map(h=>h.action+' le '+stamp(h.at,zone)+(h.reason?' — '+h.reason:'')).join(' ; ')}</small>}</>),
  edit({}),'Aucune campagne. Les demandes des boutiques apparaîtront également ici.',choose(['En attente','En cours','Programmée','En pause','Terminée','Refusée']))}</>}
 if(i===9||i===10){
 const promo=i===9,edit=x=>act(x.id?'Modifier':promo?'Créer une promotion':'Nouvelle annonce',promo?'promo':'note',promo?<>{dateRange(x)}{f('plan','Forfait',[['','Tous les forfaits'],...plansNow],x.plan,false)}{f('discount','Réduction en % (1 à 99)','number',x.discount)}</>:<NoteFields f={f} area={area} multi={multi} shops={shops} stores={stores} x={x} t={t} add={add}/>,key(x),x.id?'ghost':'',promo?'Enregistrer':'Publier l’annonce')
 return <>{!promo&&box('Rappels automatiques',<p>Affichage dans l’application {'à partir de '+count(c.remind,'jour','jours')+' avant l’échéance'}. Les dates utilisent le fuseau {zone}.</p>)}
 {table(promo?'Remises sur abonnement':'Annonces dans l’application',promo?d.promos:d.notes,x=>card(x.title,time(x)+' · '+(promo?(x.plan||'Tous les forfaits')+' · −'+x.discount+' %':x.kind+' · '+(x.targetType&&x.targetType!=='toutes'?'Type : '+shopTypeLabel(x.targetType)+' · ':'')+(arr(x.targets).map(name).join(', ')||'Tous')),badge(when(x),when(x)==='En cours'),edit(x),<p>{x.text}</p>),edit({}))}</>}
 if(i===11){
 const replyForm=(x,preset='')=><>{timeline(x,zone)}{area('text','Réponse',preset,false)}{f('priority','Priorité',priorities,x.priority)}{f('status','État',['Ouvert','En cours','Résolu','Fermé'],x.status)}{f('agent','Attribution',[['','Équipe assistance'],...d.agents],x.agent,false)}</>
 const delayLabel=x=>{const dl=ticketDelay(x);return dl.firstResponseHours!=null?'première réponse en '+String(dl.firstResponseHours).replace('.',',')+' h':'en attente depuis '+String(dl.waitingHours).replace('.',',')+' h'}
 return <>{box('Modèles de réponses',<>{list(d.templates,x=>row(x.title,x.text,'',
   <>{act('Modifier','template',<>{f('title','Titre','text',x.title)}{area('text','Texte du modèle',x.text)}</>,key(x))}
   {act('Supprimer','template',<p>Supprimer le modèle « {x.title} » ?</p>,{...key(x),remove:true},'link','Supprimer')}</>),
   'Aucun modèle pour le moment.')}
  <small>Utilisez le bouton « Modèle : … » de chaque ticket, puis relisez avant envoi. Simulation : aucun message réel.</small></>,
  create('Nouveau modèle','template',<>{f('title','Titre')}{area('text','Texte du modèle')}</>))}
 {box('Historique par boutique',list(ticketHistoryByShop(d),x=>row(x.shop,count(x.total,'ticket','tickets')+' au total · '+count(x.open,'ouvert','ouverts')+' · '+count(x.inProgress||0,'en cours','en cours')+' · '+count(x.resolved||0,'résolu','résolus')+(x.urgent?' · '+count(x.urgent,'urgent','urgents'):'')+(x.lastTitle?' · dernier : '+x.lastTitle+' ('+x.lastStatus+(x.lastAt?', '+stamp(x.lastAt,zone):'')+')':''),'',
   link('Voir',()=>{saveFilter('');api.Q(x.shop)})),'Aucun ticket pour le moment.'))}
 {table('Messages des boutiques et signalements',d.tickets.filter(x=>!filter||filter===x.status),
  x=>card(x.title,[name(x.sid),x.kind,x.priority,x.agent||'Non attribué',delayLabel(x)].join(' · '),badge(x.status,x.status==='Résolu'),
   <>{act('Traiter','reply',replyForm(x),key(x))}
   {d.templates.map(m=><React.Fragment key={m.id}>{act('Modèle : '+m.title,'reply',replyForm(x,m.text),key(x),'link','Envoyer la réponse')}</React.Fragment>)}</>),
  null,'Aucun ticket',choose(['Ouvert','En cours','Résolu','Fermé']))}</>}
 if(i===13){
 const jobs={'Responsable abonnements':[4,5,6,7],'Agent de validation':[1,2,3],'Comptable':[6,7,12],'Responsable publicitaire':[8,9,10],'Agent d’assistance':[11],'Administrateur technique':[1,10,11,12]}
 const edit=x=>act(x.id?'Modifier les droits':'Ajouter un agent','staff',<><p>Accès par rubrique. Chaque droit autorise la consultation et les actions correspondantes. Paiements et factures partagent leurs données.</p>{x.id?<b>{x.email}</b>:f('email','E-mail du compte privé','email')}<RoleFields jobs={jobs} x={x}/>{yes('active','Compte autorisé',x.active??true)}<small>L’ajout au site privé reste distinct de ces droits.</small></>,key(x),x.id?'ghost':'')
 return table('Personnel de la plateforme',d.team,x=>card(x.email,x.job+' · '+arr(x.rights).map(v=>labels[v]).filter(Boolean).join(', '),badge(!x.active?'Suspendu':Date.parse(x.until)>Date.now()?'Bloqué jusqu’au '+stamp(x.until,zone):'Actif',x.active&&!(Date.parse(x.until)>Date.now())),<>{edit(x)}{act('Blocage temporaire','block',f('hours','Durée en heures · 0 pour débloquer','number',1),key(x))}</>),edit({}),'Vous êtes le seul administrateur de la plateforme.')}
 if(i===14)return <>{box('Double authentification',<><p>{sec.mfa?'Activée pour ce compte.':'Ajoutez une vérification par application d’authentification.'}</p>
 {d.demo?<><ol><li>Installez une application d’authentification sur votre téléphone.</li>
 <li>Ajoutez un compte TECHBOUTIQUE Superadmin dans l’application.</li>
 <li>Saisissez le code à six chiffres affiché pour confirmer. Simulation : tout code à six chiffres est accepté, aucun secret réel n’est créé.</li></ol>
 <div className="toolbar">{sec.mfa
  ?act('Désactiver (simulation)','mfaSim',f('code','Code à six chiffres'),{yes:false},'','Désactiver')
  :act('Activer (simulation)','mfaSim',f('code','Code à six chiffres'),{yes:true},'','Activer')}</div></>
 :sec.setupKey?<><p>Ajoutez une clé manuelle de type temporel à votre application. Gardez cette clé privée.</p><code>{sec.setupKey}</code><div className="toolbar">{act('Vérifier le code','enable2',f('code','Code à six chiffres'))}</div></>:sec.mfa?act('Désactiver','disable2',f('code','Nouveau code de l’application')):act('Configurer','start2','Préparez votre application d’authentification.',{},'','Obtenir la clé')}
 {sec.recovery&&<div className="warning">Conservez ce code de secours hors du site. Il ne sera affiché qu’une fois et désactive la double authentification en cas de récupération.<p>{sec.recovery}</p></div>}</>)}
 {box('Sessions actives',<>{list((sec.sessions.length?sec.sessions:sec.devices).slice(0,50),x=>row(
   x.label||(x.current?'Cet appareil':x.revoked?'Révoqué':'Appareil reconnu'),
   [x.agent,x.current?'session actuelle':'',x.revoked?'révoquée':'active'].filter(Boolean).join(' · '),
   stamp(x.last||x.at||Date.now(),zone),
   d.demo&&x.id&&!x.current?act(x.revoked?'Réautoriser':'Révoquer','revokeSession',
     <p>{x.revoked?'Réautoriser':'Révoquer'} la session « {x.label} » ? {x.revoked?'':'Cet appareil devra se reconnecter.'} Simulation : aucun appareil réel n’est déconnecté.</p>,
     {id:x.id,yes:!x.revoked},'link','Confirmer')
   :!d.demo&&!x.current&&act(x.revoked?'Réautoriser':'Révoquer','device','Confirmer ce changement d’accès pour cet appareil ?',key(x))),
   'Aucune session enregistrée.')}
  <small>Révoquez toute session que vous ne reconnaissez pas.</small></>)}
 {box('Alertes de connexion',<><p>{sec.alertOnLogin?'Vous êtes alerté à chaque nouvelle connexion.':'Alertes de connexion désactivées.'}</p>
  <div className="toolbar">{act(sec.alertOnLogin?'Désactiver les alertes':'Activer les alertes','loginAlerts',
   <p>{sec.alertOnLogin?'Désactiver':'Activer'} les alertes de connexion ? Simulation : aucun e-mail réel ne sera envoyé.</p>,
   {active:!sec.alertOnLogin},'','Confirmer')}</div>
  {list(sec.alerts.slice(0,50),x=>row(x.text,x.read?'Lue':'Nouvelle',stamp(x.at,zone)),'Aucune alerte de connexion.')}
  {list(sec.events.slice(0,50),x=>row(x.action,x.agent,stamp(x.at,zone)))}</>)}
 {box('Journal des activités',<p>Qui a fait quoi, quand, en français simple. Exportable depuis la rubrique Journal.</p>,
  <div className="toolbar">{link('Ouvrir le journal',()=>nav(labels[15]))}</div>)}</>
 if(i===15)return table('Opérations de la plateforme',d.audit,x=>row(auditNames[x.op]||x.op,[x.email,auditTarget(x),x.reason].filter(Boolean).join(' · '),stamp(x.at,zone)),<><div className="toolbar">{btn('Exporter tout le journal (CSV)',()=>csv('Journal',auditCsvRows({...d,audit:d.audit.map(x=>({...x,target:auditTarget(x)}))})),'ghost')}{btn('Exporter tout le journal (PDF)',()=>pdfLines('Journal des activités',d.audit.map(x=>[stamp(x.at,zone),auditNames[x.op]||x.op,x.email,auditTarget(x),x.reason].filter(Boolean).join(' · '))),'ghost')}</div></>,'Les nouvelles actions seront enregistrées ici.')
 if(i===16)return <>{box('Sauvegarde administrative',<p>Inclut les fiches des boutiques, leurs contrats, les offres, les paramètres et les publications. Les fichiers restent sur le serveur. Les droits, les identités, les paiements, les tickets, les journaux et les données internes ne sont pas restaurés.</p>,create('Créer une sauvegarde','backup',f('name','Nom','text','Sauvegarde du '+date(t))))}
 {box('Points de restauration',list(d.copies,x=>card(x.name,stamp(x.at,zone),badge('Point de restauration'),<>{d.demo&&x.snap?btn('Télécharger le JSON',()=>download('sauvegarde-simulation.json',new Blob([JSON.stringify(x.snap,null,2)],{type:'application/json'})),'ghost'):<a href={'/api/store?copy='+x.id} download>Télécharger le JSON</a>}{act('Restaurer','restore',<><p>{'Cette restauration de « '+x.name+' » remplacera'} les paramètres et les échéances des boutiques existantes à cette date. Les boutiques créées depuis seront conservées. Vérifiez les paiements postérieurs à cette sauvegarde.</p><label className="check"><input type="checkbox" required/>Je confirme cette restauration</label></>,key(x),'ghost','Restaurer')}</>),'Aucune sauvegarde enregistrée.'))}</>
 if(i===17)return <>{box('Identité et préférences',<><Media src={c.logo}/>{row(c.name,c.support,c.zone)}{row('Langue et devise par défaut','Les contrats sont facturés en ariary.',c.lang,c.currency)}{row('Rappels','Avant l’échéance',c.remind+' jours')}{row('Disponibilité',c.notice,badge(c.maintenance?'Maintenance':'Ouvert',!c.maintenance))}<details><summary>Conditions et confidentialité</summary><p>{c.terms}</p><p>{c.privacy}</p></details></>,act('Modifier','config',<>{f('name','Nom','text',c.name)}{fileInput('Logo','image/png,image/jpeg,image/webp',c.logo)}{f('lang','Langue par défaut',langs,c.lang)}{f('currency','Devise des abonnements',['Ar','MGA'],c.currency)}{f('zone','Fuseau horaire',['Indian/Antananarivo','UTC','Europe/Paris','Indian/Reunion','Asia/Shanghai'],zone)}{f('support','Contact assistance','text',c.support,false)}{f('remind','Jours avant rappel','number',c.remind)}{area('terms','Conditions générales',c.terms,false,5000)}{area('privacy','Confidentialité',c.privacy,false,5000)}{yes('maintenance','Couper l’accès des boutiques et clients pour maintenance',c.maintenance)}{area('notice','Message de maintenance',c.notice,false,500)}</>))}
 {box('Versions · '+c.version,<><small>Registre des versions annoncées. Le déploiement du code est indépendant.</small>{list(d.releases,x=>row(x.version,x.text,date(x.date)),'Aucune annonce de version.')}</>,create('Annoncer une version','release',<>{f('version','Numéro de version')}{area('text','Nouveautés')}</>))}</>
 if(i===18)return box('Compte de la plateforme',<>{row(d.profile?.name||d.job,d.user,badge(d.job))}{row('Téléphone','',d.profile?.phone||'Non renseigné')}{row('Langue préférée','Navigation multilingue · Formulaires en français',d.profile?.lang||c.lang)}{can(14)&&link('Sécurité de mon compte',()=>nav(labels[14]))}<p><a href="/signout-with-chatgpt?return_to=/" target="_top">{tr('Déconnexion')}</a></p></>,act('Modifier mon profil','profile',<>{f('name','Nom affiché','text',d.profile?.name)}{f('phone','Téléphone','tel',d.profile?.phone,false)}{f('lang','Langue préférée',langs,d.profile?.lang||c.lang)}</>))
 return null
}
function RoleFields({jobs,x}){const [role,R]=useState(x.job||Object.keys(jobs)[0]);return <><label>Fonction<select name="job" value={role} onChange={e=>R(e.target.value)}>{Object.keys(jobs).map(j=><option key={j}>{j}</option>)}</select></label><div key={role}>{multi('rights','Accès autorisés',labels.slice(1,13).map((l,i)=>[i+1,l]),role===x.job?x.rights:jobs[role])}</div></>}
export function Campaigns({db,place,select}){
 const counted=useRef(new Set()),send=(id,click)=>fetch('/api/store'+(localStorage.getItem('tb.shop')?'?shop='+encodeURIComponent(localStorage.getItem('tb.shop')):''),{method:'POST',headers:{'X-Techboutique':'1','content-type':'application/json','x-csrf-token':document.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith('tb-csrf='))?.slice(8)||''},body:JSON.stringify({op:'countAd',id,click})}).catch(()=>{})
 const group=db.ads.filter(x=>x.place===place)
 useEffect(()=>{for(let x of group)if(!counted.current.has(x.id)){counted.current.add(x.id);send(x.id,false)}},[db,place])
 return group.map(x=><section key={x.id}><Media src={x.media}/><button className="banner" onClick={()=>{send(x.id,true);select(x.sid)}}>Sponsorisé · {x.title}</button></section>)
}
export function Portal({db:d,s,api}){
 const {fld:f,section:box,row,list,btn,link,form}=api,brand=d.brand,zone=brand.zone,t=d.today,own=a=>a.filter(x=>x.sid===s.id),act=(label,op,body,params={})=>btn(label,()=>form(label,op,body,params),'ghost')
 return <>{box('Mon abonnement · '+s.name,<>{row(s.plan,s.period,date(s.expiry),badge(s.active?'Ouvert':'Inactif',s.active))}<p>{brand.instructions}</p>{list(own(d.bills),b=><div className="storeline"><b>{b.no} · {money(b.amount)}</b><p>{b.status} · {date(b.due)}</p><div className="toolbar">{link('Facture PDF',()=>pdf(b))}{b.paid&&link('Reçu PDF',()=>pdf(b,d.payments.find(p=>p.bill===b.id&&p.status==='Validé')))}{b.status==='À payer'&&!d.payments.some(p=>p.bill===b.id&&p.status==='En attente')&&act('Déclarer un paiement','submitPay',transaction(f,[b],brand.channels))}</div></div>,'Aucune facture')}{own(d.payments).map(p=><div key={p.id}>{row(p.ref,p.reason,p.status)}</div>)}</>)}
 {box('Assistance',<><p>{brand.support}</p>{list(own(d.tickets),x=>row(x.title,x.status,x.priority,act('Répondre','answer',<>{timeline(x,zone)}{area('text','Message')}</>,{id:x.id})))}</>,act('Ouvrir un ticket','ask',<>{f('title','Objet')}{f('kind','Type',['Assistance','Réclamation','Signalement'])}{f('priority','Priorité',priorities)}{area('text','Message')}</>))}
 {box('Sponsoring',list(own(d.campaigns),x=>row(x.title,x.reason,x.status,money(x.rate))),act('Soumettre une publicité','submitAd',adFields(f,{},t,true)))}</>
}
export function Notices({db:d,s}){
 const uniq=(list,key)=>{const seen=new Set();return arr(list).filter(x=>{const k=key(x);if(seen.has(k))return false;seen.add(k);return true})}
 const notes=uniq(d.notes,x=>String(x.title||'')+'~'+String(x.text||''))
 const promos=uniq(d.promos,x=>String(x.title||'')+'~'+String(x.end||'')+'~'+String(x.discount||''))
 return <>{s?.role==='Admin boutique'&&s.expiry&&s.expiry<=add(d.today,d.brand.remind)&&<p className="warning">Abonnement de {s.name} · Échéance le {date(s.expiry)}. Consultez la rubrique « Mon abonnement ».</p>}{notes.map(x=><section key={x.id}><h3>{x.title}</h3><p>{x.text}</p></section>)}{promos.map(x=><p key={x.id} className="warning">{x.title} · −{x.discount} % sur l’abonnement {x.plan||'de votre boutique'} jusqu’au {date(x.end)}</p>)}</>}


// Frontière d'erreur de l'espace Superadmin : si un sous-composant
// plante malgré la normalisation, afficher un message clair avec
// Réessayer (rechargement conservant ?demo=superadmin) plutôt que
// l'écran d'erreur générique du navigateur/framework.
export class ConsoleBoundary extends React.Component{
 constructor(props){super(props);this.state={error:null}}
 static getDerivedStateFromError(error){return {error}}
 componentDidCatch(error){this.setState({error})}
 render(){
  if(!this.state.error)return this.props.children
  const demo=this.props.demo
  return <section><h2>{demo?'Espace Superadmin (simulation) momentanément indisponible':'Espace Superadmin momentanément indisponible'}</h2>
  <p>Une donnée ancienne ou incomplète a empêché l’affichage de cette rubrique. Vos boutiques et vos essais ne sont pas perdus.</p>
  <div className="toolbar">
   <button type="button" onClick={()=>location.reload()}>Réessayer</button>
   {demo&&this.props.reset&&<button type="button" className="ghost" onClick={()=>{try{this.props.reset()}catch{}location.reload()}}>Réinitialiser les essais</button>}
   <a className="link" href="/?demo=admin">Choisir un autre compte de simulation</a>
  </div>
  {demo&&<p>Réinitialiser ne touche que les données fictives de simulation de ce navigateur, aucun compte réel. Réessayer conserve l’adresse Superadmin.</p>}
  </section>
 }
}

// Création de boutique guidée, téléphone d'abord : type, boutique et
// Admin, forfait, puis aperçu de l'invitation avant création.
export function NoteFields({f,area,multi,shops,stores,x,t,add}){
 const [type,setType]=useState(x.targetType||'toutes'),[title,setTitle]=useState(x.title||''),[text,setText]=useState(x.text||'')
 const targets=type==='toutes'?stores:stores.filter(s=>(s.shopType||'autre')===type)
 return <><label>Titre<input name="title" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={180}/></label>
  {f('start','Début','date',x.start||t)}{f('end','Fin incluse','date',x.end||add(t,7))}
  <label className="check"><input type="checkbox" name="active" defaultChecked={x.active??true}/>Activer la diffusion</label>
  {f('kind','Nature',['Information','Maintenance','Nouvelle fonctionnalité','Rappel'],x.kind)}
  <label>Message<textarea name="text" value={text} onChange={e=>setText(e.target.value)} maxLength={1200} rows={4} required/></label>
  <label>Ciblage par type de boutique<select name="targetType" value={type} onChange={e=>setType(e.target.value)}>
   <option value="toutes">Toutes les boutiques</option>
   {SHOP_TYPES.map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
  <section className="box"><h3>Aperçu avant envoi</h3><b>{title||'Titre de l’annonce'}</b><p>{text||'Le message apparaîtra ici.'}</p>
  <small>{targets.length} {targets.length>1?'boutiques concernées':'boutique concernée'}{type!=='toutes'?' · type '+shopTypeLabel(type):''} : {targets.slice(0,8).map(s=>s.name).join(', ')||'aucune pour le moment'}. Simulation : aucun envoi réel.</small></section>
  {type==='toutes'&&multi('targets','Ou boutiques précises · vide pour toutes',shops,x.targets)}</>
}
export function GuidedCreate({plans,offers,demo,run}){
 const [step,setStep]=useState(1)
 const [v,setV]=useState({shopType:'numerique',name:'',town:'Fianarantsoa',email:'',plan:plans[1]||plans[0]||'Business',period:'Mensuel'})
 const set=(k,val)=>setV({...v,[k]:val})
 const offer=(offers||[]).find(o=>o.name===v.plan)
 const price=offer?(v.period==='Annuel'?offer.yearly:offer.monthly):null
 const valid2=v.name.trim().length>=2&&v.town.trim()&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())
 return <div onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}>
  <p>Étape {step} sur 3 · {['Type de boutique','Boutique et Admin','Forfait et invitation'][step-1]}</p>
  {step===1&&<>{SHOP_TYPES.map(([code,label,desc])=><label key={code} className="check">
   <input type="radio" name="shopType" checked={v.shopType===code} onChange={()=>set('shopType',code)}/>
   <b>{label}</b><small>{desc}</small></label>)}
   <div className="toolbar"><button type="button" onClick={()=>setStep(2)}>Continuer</button></div></>}
  {step===2&&<><label>Nom commercial<input value={v.name} onChange={e=>set('name',e.target.value)} placeholder="Ex. Boulangerie Tsara"/></label>
   <label>Ville<input value={v.town} onChange={e=>set('town',e.target.value)}/></label>
   <label>E-mail du premier Admin boutique<input type="email" value={v.email} onChange={e=>set('email',e.target.value)} placeholder="admin@exemple.mg"/></label>
   <p>L’Admin gérera uniquement sa boutique. Le Superadmin ne verra jamais ses produits, fichiers ni messages.</p>
   <div className="toolbar"><button type="button" className="ghost" onClick={()=>setStep(1)}>Retour</button>
   <button type="button" disabled={!valid2} onClick={()=>setStep(3)}>Continuer</button></div></>}
  {step===3&&<><label>Forfait<select value={v.plan} onChange={e=>set('plan',e.target.value)}>{plans.map(p=><option key={p}>{p}</option>)}</select></label>
   <label>Fréquence<select value={v.period} onChange={e=>set('period',e.target.value)}><option>Mensuel</option><option>Annuel</option></select></label>
   <p>{price==null?'Tarif du forfait à définir avant la première facture.':'Tarif : '+money(price)+' / '+(v.period==='Annuel'?'an':'mois')+(demo?' (prix de démonstration, simulation)':'')+(offer?.trial?' · essai de '+offer.trial+' jours':'')}</p>
   <h3>Aperçu de l’invitation Admin</h3>
   <p>« Bienvenue sur TECHBOUTIQUE. Vous êtes l’Admin de <b>{v.name||'votre boutique'}</b> ({shopTypeLabel(v.shopType)}, {v.town}). Connectez-vous avec <b>{v.email||'votre e-mail'}</b> pour prendre en main votre boutique. »</p>
   <small>{demo?'Simulation : aucun e-mail envoyé, un code d’invitation fictif s’affichera sur la fiche boutique.':'L’invitation à usage unique sera affichée après création, à transmettre à l’Admin.'}</small>
   <div className="toolbar"><button type="button" className="ghost" onClick={()=>setStep(2)}>Retour</button>
   <button type="button" disabled={!valid2} onClick={()=>run('create',{name:v.name.trim(),town:v.town.trim(),email:v.email.trim().toLowerCase(),plan:v.plan,period:v.period,shopType:v.shopType},'Boutiques')}>Créer la boutique</button></div></>}
 </div>
}

// Recherche globale plateforme : boutiques, Admins, demandes,
// tickets, publicités, factures, personnel. Métadonnées seulement.
export function GlobalSearch({db,go}){
 const [q,setQ]=useState('')
 const results=searchPlatform(db,q)
 return <><div className="search"><Search size={18}/>
  <input placeholder="Boutique, Admin, ticket, publicité, facture…" value={q} onChange={e=>setQ(e.target.value)}/></div>
  {q.trim()&&(results.length?results.map((r,i)=><div className="row" key={i}><div><strong>{r.kind} · {r.title}</strong><small>{r.detail}</small></div>
   <div className="end"><button type="button" className="link" onClick={()=>go(r.nav,r.query)}>Ouvrir</button></div></div>)
   :<p className="nothing">Aucun résultat pour cette recherche.</p>)}</>
}
