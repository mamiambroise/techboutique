import {check} from './office.js'
import {sendAttribute,availabilityAttribute} from '../../digital-studio.js'
const f=(key,label,options='text',optional=false)=>({key,label,options,optional})
const period=f('period','Validité',['Fin du mois','7 jours','30 jours','Mensuelle','Annuelle','Personnalisée'])
const devices=f('devices','Nombre d’appareils','number',true)
const at=f('place','Lieu ou zone desservie')
const delay=f('delay','Délai en jours','number')
const down=f('down','Acompte indicatif (%)','percent',true)
export const kinds={
 'Physique':['Produit physique','Matériel, pièces et consommables',[f('brand','Marque','text',true),f('model','Modèle','text',true),f('state','État',['Neuf','Occasion','Reconditionné','Fait maison'])]],
 'Numérique':['Produit numérique','Fichier, formation, licence ou accès',[f('format','Format ou support',['PDF','Word','Excel','PowerPoint','Vidéo','Audio','Images','Archive ZIP','Logiciel','Clé de licence','Formation en ligne','Autre']),f('send','Remise après paiement',['Lien envoyé au client','Envoi par e-mail','Code individuel','Activation par la boutique','Accès immédiat dès la commande gratuite']),f('usage','Droit d’utilisation',['Personnel','Commercial','Équipe']),f('quota','Disponibilité',['Illimitée','Stock de licences'])]],
 'Service':['Service','Prestation ponctuelle ou installation',[f('mode','Intervention',['Sur place','À domicile','À distance','En atelier']),f('minutes','Durée prévue (min)','number'),{...at,optional:true}]],
 'Pack':['Pack de produits','Articles et prestations réunis',[f('offer','Avantage inclus','text',true)]],
 'Abonnement':['Abonnement','Internet et services récurrents',[period,f('renew','Renouvellement',['Sur demande','À échéance']),f('volume','Volume ou forfait','text',true),devices,f('speed','Débit annoncé','text',true),f('startFee','Frais initiaux indicatifs (Ar)','money',true)]],
 'Variantes':['Produit avec gamme','Taille, pointure, couleur ou capacité',[f('family','Mode de déclinaison',['Vêtements','Chaussures','Électronique','Autre']),f('material','Matière ou finition','text',true)]],
 'Location':['Location','Véhicule, équipement, salle ou décoration',[f('resource','Bien à louer',['Véhicule','Vidéoprojecteur','Salle','Décoration','Autre']),f('rate','Tarif par',['Jour','Heure','Week-end','Événement','Semaine','Mois']),f('deposit','Caution par unité (Ar)','money'),at,f('conditions','Conditions de location','text',true)]],
 'Personnalisable':['Produit personnalisable','Impression, cadeaux et décoration',[f('custom','Éléments à personnaliser'),f('proof','Validation',['Aperçu à valider','Sans aperçu']),delay]],
 'Sur commande':['Sur commande','Précommande ou importation',[f('origin','Provenance'),delay,down]],
 'Recharge':['Recharge','Crédit, énergie et données',[f('operator','Opérateur ou réseau'),f('credit','Crédit ou volume délivré'),f('target','Identifiant à demander',['Téléphone','Compteur','Numéro de compte','Autre'])]],
 'Réservation':['Réservation','Créneau, atelier et rendez-vous',[at,f('slot','Date et heure locale','datetime-local'),f('minutes','Durée (min)','number'),down]],
 'Ticket':['Billet ou ticket','Entrée, événement ou accès',[f('event','Événement ou accès'),at,f('ticket','Catégorie du billet',['Standard','VIP','Enfant','Groupe','Autre']),f('date','Date de l’événement','date',true)]]
}
export const units=['pièce','m','kg','unité','mois','jour','heure','séance','licence','place','billet','pack','forfait','lot','paire','événement','week-end','semaine','an','portion','menu']
export const track=p=>['Physique','Variantes','Location','Ticket','Réservation'].includes(p.kind)||p.kind==='Numérique'&&p.options?.quota!=='Illimitée'
export function fields(kind,o={}){
 let fs=kinds[kind]?.[2]||[]
 if(kind==='Location')return [...fs,...({
 'Véhicule':[f('seats','Places assises','number'),f('driver','Chauffeur',['Avec chauffeur','Sans chauffeur','Au choix']),f('km','Kilométrage inclus','text',true)],
 'Vidéoprojecteur':[f('lumens','Luminosité (lumens)','number'),f('resolution','Résolution'),f('accessories','Accessoires fournis','text',true)],
 'Salle':[f('capacity','Capacité (personnes)','number'),f('furniture','Équipements inclus','text',true)],
 'Décoration':[f('theme','Thème ou coloris'),f('items','Composition du lot'),f('setup','Montage',['Inclus','En option','Non inclus'])]
 }[o.resource]||[])]
 if(kind==='Abonnement'&&o.period==='Personnalisée')return [...fs,f('days','Durée en jours','number')]
 return fs
}
export function defaults(k){
 return Object.fromEntries(fields(k).filter(x=>Array.isArray(x.options)).map(x=>[x.key,x.options[0]]))
}
export function parseOptions(k,o){
 const out={}
 for(const {key,label,options:t,optional} of fields(k,o)){
 let v=String(o[key]??'').trim()
 if(!v&&optional)continue
 check(v&&v.length<=150,'Vérifiez le champ « '+label+' »')
 if(Array.isArray(t))check(t.includes(v),'Option non reconnue pour '+label)
 else if(['number','percent','money'].includes(t)){
 check(Number.isSafeInteger(+v)&&+v>=(t==='number'?1:0)&&+v<=(t==='percent'?100:t==='money'?1e11:1000000),'Valeur incorrecte pour '+label)
 v=+v
 }else if(t==='date'||t==='datetime-local'){
 check((t==='date'?/^\d{4}-\d\d-\d\d$/:/^\d{4}-\d\d-\d\dT\d\d:\d\d$/).test(v)&&Number.isFinite(Date.parse(v))&&new Date(v.slice(0,10)).toISOString().slice(0,10)===v.slice(0,10),'Date incorrecte')
 }
 out[key]=v
 }
 return out
}
export function attributes(p,s){
 const a=[]
 for(const f of fields(p.kind,p.options)){
 const v=p.options?.[f.key]
 // Produit numérique gratuit : « Accès », jamais « Remise après paiement ».
 // Produit Studio : remise = accès Mes fichiers (pas « lien envoyé »),
 // disponibilité selon les limites d'accès réelles (pas « Illimitée » à tort).
 if(f.key==='send'&&p.kind==='Numérique'&&(+p.price===0||p.digital)){a.push(sendAttribute(p.price,v,p.digital));continue}
 if(f.key==='quota'&&p.digital){a.push(availabilityAttribute(p));continue}
 if(v!==undefined&&v!==''&&['string','number'].includes(typeof v))a.push([f.label,f.options==='money'?Number(v).toLocaleString('fr-FR')+' Ar':f.options==='percent'?v+' %':String(v).replace(/^(\d{4})-(\d\d)-(\d\d)(T|$)/,'$3/$2/$1 ')])
 }
 if(p.kind==='Pack'&&s){
 const items=p.parts?.map(c=>[c,s.products.find(z=>z.id===c.pid)])
 if(items?.length)a.push(['Composition',items.map(([c,x])=>x?.visible&&!x.resellerOnly?c.qty+' '+x.unit+' · '+x.name:'Composant inclus').join(' / ')])
 }
 if(p.duration)a.push(['Validité en jours',String(p.duration)])
 return a
}
export function expand(a){
 if(!a.rows)return [a]
 check(!a.id&&a.kind==='Variantes'&&Array.isArray(a.rows)&&a.rows.length>0&&a.rows.length<=60,'Sélectionnez entre 1 et 60 variantes')
 return a.rows.map(r=>{
 const label=String(r.variant||'').trim(),name=String(a.name||'').trim()+' · '+label
 check(label&&a.name?.trim()&&name.length<=120,'Nom ou variante trop long')
 return {...a,rows:undefined,name,variant:label,sku:r.sku,price:r.price,qty:r.qty,series:a.series||a.name}
 })
}
export function cleanProduct(b,old){
 const options=b.options?parseOptions(b.kind,b.options):old?.options
 if(old){
 check(old.kind===b.kind,'Créez une nouvelle fiche pour changer le type')
 check(old.unit===b.unit,'L’unité de stock ne peut plus être modifiée')
 check(track(old)===track({...b,options}),'Créez une autre référence pour changer le suivi de stock')
 }
 if(options){
 if(b.kind==='Variantes')check(b.variant?.trim()&&b.series?.trim(),'Gamme et variante requises')
 if(b.kind==='Abonnement')b.duration=options.days||({'7 jours':7,'30 jours':30}[options.period]||null)
 check(!!b.bulkQty===!!b.bulkPrice,'Complétez les deux champs du tarif de gros')
 if(b.bulkQty)check(+b.bulkPrice<=+b.price,'Le prix de gros dépasse le prix public')
 }
 return options
}
