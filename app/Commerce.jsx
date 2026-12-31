'use client'
import React,{useState} from 'react'
import {right,electronic,receiptsByMode} from './api/store/commerce.js'
const money=n=>Number(n||0).toLocaleString('fr-FR')+' Ar'
const short=id=>id?.slice(0,8).toUpperCase()
const dateFr=x=>x?String(x).slice(0,10).split('-').reverse().join('/'):'—'
export function Commerce({s,db,api,active}){
 const {btn,form,fld:f,match,search,section,row,list,nav}=api
 const [filter,set]=useState('Toutes'),[room,choose]=useState('')
 const b=s.biz,admin=s.role==='Admin boutique',courier=s.role==='Livreur',trainee=s.role==='Stagiaire'||courier
 const action=(title,op,body,params={},style='ghost')=>btn(title,()=>form(title,op,body,params),style)
 const how=(o,x)=>o.accounts?.find(y=>y.id===x.account)
 const actOrder=(o)=>{let due=o.total-(o.paid||0),pay=o.payment,can=o.status==='En attente',credit=o.method?.id==='credit',cash=o.method?.id==='cash'
 return <section key={o.id} className="order8">
 <div className="heading"><h3>N° {short(o.id)}</h3><b className="chip">{money(o.total)}</b></div>
 <small>{dateFr(o.date)} · {o.email} · Groupe {short(o.batch)}</small>
 <p>{o.lines.map(l=>l.qty+' × '+l.name).join(', ')}</p>
 <div className="states8"><span>Commande<b>{can?o.stage||o.status:o.status}</b></span><span>Paiement<b>{pay}</b></span><span>Livraison<b>{o.delivery||'À préparer'}</b></span></div>
 <p>{[o.zone,o.address,o.note].filter(Boolean).join(' · ')}</p>
 {o.resto&&<p>Cuisine : {o.resto.stage} · {o.resto.fulfillment==='livraison'?'Livraison':'Retrait au restaurant'}{o.resto.wantedTime?' · heure souhaitée '+o.resto.wantedTime:''}{o.resto.lines?.some(l=>l.note)?' · Note pour la cuisine : '+[...new Set(o.resto.lines.map(l=>l.note).filter(Boolean))].join(' ; '):''}</p>}
 {o.bookings?.map(x=><p key={x.pid}>{x.name} · {dateFr(x.start)} au {dateFr(x.end)} · Caution {money(x.deposit)}</p>)}
 {!trainee&&<><b>{o.method?.mode} {o.method?.label} · Solde {money(due)}</b>
 {o.payments?.map(x=><div key={x.id} className="settle">
 <b>{x.mode} · {money(x.amount)} · {x.state}</b>
 <small>{[dateFr(x.date),x.ref,x.phone,how(o,x)?.number||x.destination,x.by,x.reason].filter(Boolean).join(' · ')}</small>
 {x.proof&&<a href={'/api/store?proof='+encodeURIComponent(x.proof)} download>Télécharger le justificatif</a>}
 {x.state==='À vérifier'&&right(s.role,s.extras,x.mode)&&<div className="toolbar">
 {action('Vérifier','verifyPayment',<><p>{o.email} · {x.mode} · {x.ref}</p><b>{money(x.amount)}</b><p>Consultez le relevé du compte destinataire. Une capture seule ne confirme pas la réception.</p>{f('amount','Montant réellement reçu (Ar)','number')}<label className="check"><input type="checkbox" name="checked" required/>Référence, compte et montant vérifiés</label></>,{id:o.id,entry:x.id,decision:'Confirmer'},'')}
 {action('Signaler un problème','verifyPayment',<>{f('decision','Décision',['À compléter','Refusé'])}{f('reason','Motif envoyé au client')}</>,{id:o.id,entry:x.id})}</div>}
 </div>)}</>}
 {o.review&&<p>Avis vérifié · {o.review.stars}/5 · {o.review.comment}</p>}
 <div className="toolbar">
 {o.courier&&<small>Livraison · {o.courier}</small>}
 {can&&admin&&s.members.some(x=>x.role==='Livreur'&&!x.suspended)&&action('Affecter un livreur','assignCourier',f('email','Livreur',s.members.filter(x=>x.role==='Livreur'&&!x.suspended).map(x=>[x.email,x.name||x.email])),{id:o.id})}
 {can&&courier&&(due?<p>En attente du règlement de la commande</p>:action('Confirmer la livraison','confirmDrop',f('code','Code du client à six chiffres'),{id:o.id}))}
 {can&&!courier&&action('Préparation','progressWeb',f('stage','Étape',trainee?['En préparation','Prête']:['Acceptée','En préparation','Prête','Expédiée']),{id:o.id})}
 {can&&!trainee&&<>
 {o.batch&&due>0&&pay!=='À vérifier'&&b.settings.payments.includes('Espèces')&&action('Encaisser en espèces','cashWeb',<><p>Enregistrez uniquement le montant reçu. Solde {money(due)}.</p>{f('amount','Montant reçu (Ar)','number',due)}</>,{id:o.id})}
 {(!o.batch||!due||credit||cash&&pay!=='À vérifier')&&action(!o.batch?'Livrer et encaisser':due&&cash?'Encaisser et livrer':'Valider la remise','fulfill',!o.batch?f('pay','Mode de paiement',b.settings.payments):<><p>{cash&&due?'Réception en espèces de '+money(due)+' et remise au client.':'Confirmez la remise des articles au client.'}</p>{credit&&due>0&&f('due','Échéance du crédit','date',db.today)}</>,{id:o.id,...(o.batch?{pay:cash?'Espèces':o.method.mode}:{})},'')}
 {!o.paid&&pay!=='À vérifier'&&s.role!=='Vendeuse'&&action('Refuser','decline',f('reason','Motif'),{id:o.id})}
 {!!o.paid&&right(s.role,s.extras,'Rembourser')&&action('Enregistrer un remboursement','refundWeb',<><p>Cette action consigne un remboursement déjà effectué hors caisse de {money(o.paid)}.</p>{f('ref','Référence de restitution')}{f('reason','Motif')}</>,{id:o.id})}
 </>}
 {admin&&!!o.bookings?.length&&['En attente','Livrée'].includes(o.status)&&(!o.deposit||o.deposit.state==='Reçue')&&action('Caution','depositWeb',<>{f('state','État',o.deposit?['Restituée','Retenue']:['Reçue'])}{f('amount','Montant (Ar)','number',o.deposit?.amount||o.bookings.reduce((n,x)=>n+x.deposit,0))}{f('reason','Référence ou note')}</>,{id:o.id})}
 {o.deposit&&<small>Caution {o.deposit.state} · {money(o.deposit.amount)}</small>}
 </div></section>}
 if(active==='Règlements')return <>
 {section('Comptes de réception',<><p>Papi · intégration de test isolée, sans encaissement réel. Le paiement manuel reste actif.</p><p>Chaque règlement est vérifié manuellement dans le compte de cette boutique. Les coordonnées sont communiquées au client après sa commande.</p>{list(b.accounts||[],x=>row(x.mode+' · '+x.label,x.holder+' · '+x.number,x.active?'Actif':'Inactif',action(x.active?'Désactiver':'Activer','accountToggle','Modifier la disponibilité pour les nouvelles commandes ?',{id:x.id})))}
 <p>Pour les espèces et le crédit, activez les modes souhaités dans Paramètres.</p>{btn('Paramètres',()=>nav('Paramètres'),'ghost')}</>,action('Ajouter un compte','accountAdd',<>{f('mode','Mode',electronic)}{f('label','Libellé public ou banque')}{f('holder','Titulaire')}{f('number','Numéro ou coordonnées bancaires')}<p>Ne renseignez aucun code secret.</p></>,{},''))}
 {section('Livraison et retrait',<><p>Retrait ou remise directe gratuite</p>{list(b.zones||[],x=>row(x.label,'Zone de livraison',money(x.amount),action('Retirer','zoneRemove','Retirer cette zone ?',{id:x.id})))}</>,action('Ajouter une zone','zoneAdd',<>{f('label','Zone')}{f('amount','Tarif (Ar)','number')}</>))}
 {section('Crédit client',<p>{b.creditList?.join(', ')||'Aucun client autorisé'}</p>,action('Autorisations','creditList',f('emails','E-mails séparés par des virgules','text',b.creditList?.join(', '),false)))}</>
 const timeline=(messages,own)=> <div className="dialog9">{messages.map((x,i)=><div key={x.id||i} className={own(x)?'mine9':''}><b>{x.kind||x.side||((x.admin?'Admin':'Personnel'))}</b><p>{x.msg||x.text}</p>{x.attachment&&(/\.(ogg|m4a|wav|webm|mp3)$/.test(x.attachment)?<audio controls preload="none" src={'/api/store?chat='+encodeURIComponent(x.attachment)}/>:<a style={{color:'inherit'}} href={'/api/store?chat='+encodeURIComponent(x.attachment)} download>Télécharger la pièce jointe</a>)}<small>{new Date(x.at).toLocaleString('fr-FR',{timeZone:'Indian/Antananarivo'})}</small></div>)}</div>
 if(active==='Support plateforme')return section('Messages au Superadmin',<><p>Seuls les messages envoyés ici sont partagés avec l’assistance de la plateforme.</p>{list(db.tickets||[],t=><div className="line8"><h3>{t.title} · {t.status}</h3>{timeline(t.messages,x=>x.side==='Boutique')}{action('Répondre','answer',f('text','Message'),{id:t.id})}</div>)}</>,action('Nouveau message','ask',<>{f('title','Objet')}{f('kind','Sujet',['Abonnement','Assistance','Signalement','Autre'])}{f('priority','Priorité',['Normale','Haute'])}{f('text','Message')}</>))
 if(active==='Discussion interne'){
 const email=admin?(s.members.find(x=>x.email===room)?.email||s.members[0]?.email):db.user.toLowerCase()
 return section('Discussion interne',<>{admin&&<div className="toolbar">{s.members.map(m=><React.Fragment key={m.email}>{btn(m.name||m.email,()=>choose(m.email),email===m.email?'':'ghost')}</React.Fragment>)}</div>}
 {email?<><p>{admin?email:'Admin de '+s.name}</p>{timeline((b.teamChat||[]).filter(x=>x.mail===email),x=>x.admin===admin)}{action('Écrire','teamChat',f('message','Message'),{email})}</>:<p>Invitez une personne depuis Équipe pour commencer.</p>}</>)
 }
 if(active==='Messagerie'){
 const messages=b.inbox||[]
 const people=Array.from(new Map([...messages].reverse().filter(match).map(x=>[x.user,x])).values())
 const who=people.find(x=>x.user===room)||people[0]
 const thread=messages.filter(x=>x.user===who?.user)
 return section('Conversations clients',<>{search}<div className="toolbar">{people.map(x=><React.Fragment key={x.user}>{btn(x.email,()=>choose(x.user),who===x?'':'ghost')}</React.Fragment>)}</div>
 {who?<><h3>{who.email}</h3>{timeline(thread,x=>x.from==='Boutique')}<div className="toolbar">{action('Répondre','replyShop',<>{f('message','Votre réponse')}{!db.demo&&<label>Image, audio ou PDF · 8 Mo<input name="attachment" type="file" accept="image/jpeg,image/png,image/webp,application/pdf,audio/*"/></label>}</>,{id:who.id})}
 {action('Proposer un article','replyShop',<>{f('pid','Article',s.products.filter(x=>x.visible).map(x=>[x.id,x.name]))}{f('qty','Quantité','number',1)}{f('message','Message','text','Voici ma proposition au tarif du catalogue.')}</>,{id:who.id})}
 {action('Réponse rapide','replyShop',f('message','Réponse',['Bonjour, comment puis-je vous aider ?','Votre commande est prête.','Merci pour votre achat !']),{id:who.id})}</div></>:<p>Les messages et demandes de devis de vos clients apparaîtront ici.</p>}</>)
 }
 if(active==='Planning')return section('Locations et cautions',<>{search}{list([...new Map(s.orders.flatMap(o=>(o.bookings||[]).map(x=>({...x,id:o.id+'-'+x.pid,o}))).filter(x=>['En attente','Livrée'].includes(x.o.status)&&match(x)).map(x=>[x.o.id+'~'+x.pid+'~'+x.start+'~'+x.end,x])).values()].sort((a,b)=>a.start.localeCompare(b.start)),x=>row(dateFr(x.start)+' au '+dateFr(x.end),x.name+' · '+x.o.email+' · '+x.o.status,money(x.deposit),x.o.deposit?.state||'Caution à suivre'))}</>,btn('Voir les commandes',()=>nav('Commandes')) )
 if(active==='Fichiers et photos')return section('Fichiers et photos',<>
 <p>{(s.storageUsed/1e6).toFixed(2)} Mo utilisés sur {s.storageMB} Mo · fichiers numériques privés</p>
 <progress value={s.storageUsed||0} max={s.storageMB*1000000}/><p>Les clients accèdent à tous les fichiers actifs après règlement complet. L’archivage conserve les achats antérieurs. {db.demo?'Les transferts sont désactivés dans la démo.':''}</p>
 {search}{list(s.products.filter(match),p=><div className="line8"><h3>{p.name}</h3><small>{p.photos?.length||0} photo(s) {b.files?.[p.id]?' · ancien fichier conservé':''}</small>
 {(b.documents?.[p.id]||[]).map(x=><div key={x.key} className="row"><span>{x.name} · {(x.size/1e6).toFixed(2)} Mo {x.archived?' · archivé':''}</span>{action(x.archived?'Réactiver':'Archiver','archiveFile','Modifier la disponibilité pour les prochains clients ?',{pid:p.id,key:x.key})}</div>)}
 {!db.demo&&<div className="toolbar">{action('Photo publique','asset',<label>Photo · 8 Mo maximum<input type="file" name="attachment" accept="image/png,image/jpeg,image/webp" required/></label>,{pid:p.id,photo:'yes'})}
 {p.kind==='Numérique'&&action('Ajouter un fichier privé','attachFile',<label>Fichier numérique · 90 Mo maximum<input type="file" name="attachment" accept=".pdf,.epub,.mp4,.mp3,.wav,.jpg,.jpeg,.webp,.png,.zip,.rar,.txt,.csv,.docx,.xlsx,.pptx" required/></label>,{pid:p.id})}</div>}</div>)}</>)
 const checks=s.orders.filter(o=>o.payment==='À vérifier').length
 const result=s.orders.filter(x=>match(x)&&(filter==='Toutes'||filter===x.payment||filter===x.status))
 const totals=receiptsByMode(s)
  return <>{active==='Paiements'&&<section><h2>Encaissements nets par moyen</h2><small>Journal disponible · hors crédits en attente</small><div className="states8">{Object.entries(totals).map(([k,v])=><span key={k}>{k}<b>{money(v)}</b></span>)}</div>{admin&&<><div className="toolbar">{btn('Configurer les comptes',()=>nav('Règlements'),'ghost')}{action('Comparer au relevé','reconcileMode',<><p>Comparez les encaissements nets de la journée au relevé de l’opérateur, hors frais. Ce contrôle ne modifie aucun règlement.</p>{f('day','Journée','date',db.today)}{f('mode','Moyen',electronic)}<label>Montant net du relevé (Ar)<input name="amount" type="number" required/></label>{f('note','Commentaire','text','',false)}</>)}</div>
 {!!b.reconciliations?.length&&<details><summary>Historique des rapprochements</summary>{b.reconciliations.map(x=><div className="settle" key={x.id}><b>{x.day} · {x.mode} · Écart {money(x.diff)}</b><small>Journal {money(x.expected)} · Relevé {money(x.actual)} · {x.by} {x.note}</small></div>)}</details>}</>}</section>}
 <div className="filters">{search}<select aria-label="Statut" value={filter} onChange={e=>set(e.target.value)}>{['Toutes','En attente','À vérifier','À compléter','Refusé','Partiellement payé','Payé','Gratuit','Livrée','Expirée','Refusée','Annulée','Remboursé'].map(x=><option key={x}>{x}</option>)}</select>{btn(checks+' à vérifier',()=>set('À vérifier'),'ghost')}</div>
 {result.length?result.map(actOrder):<p>Aucune commande pour cette sélection.</p>}</>
}
