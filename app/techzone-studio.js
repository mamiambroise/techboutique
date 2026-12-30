// Boutique TECHZONE — logique pure du parcours matériel / abonnements /
// pack / installation (simulation d'abord). Aucune dépendance navigateur,
// réutilisable côté serveur.
const txt=(x,n=160)=>String(x??'').trim().slice(0,n)
const int=(x,min=0,max=1e9)=>{const v=Math.floor(+x);return Number.isFinite(v)?Math.max(min,Math.min(max,v)):min}

export const TECH_TEMPLATES=[
 {id:'materiel',label:'Matériel',desc:'Routeur, capteur, caméra, accessoire — caractéristiques techniques, sans taille ni couleur',kind:'Physique',unit:'pièce',cat:'Réseau'},
 {id:'abonnement',label:'Abonnement Internet',desc:'Illimité ou forfait, appareils, durée, zones couvertes',kind:'Abonnement',unit:'mois',cat:'Internet'},
 {id:'pack',label:'Pack connectivité',desc:'Matériel + abonnement + installation réunis, économie affichée',kind:'Pack',unit:'pack',cat:'Packs'},
 {id:'service',label:'Service / Installation',desc:'Installation, dépannage, assistance — créneau à planifier',kind:'Service',unit:'séance',cat:'Interventions'}
]
export const TECH_CATEGORIES={
 materiel:['Réseau','Câblage','Vidéosurveillance','Énergie','Accessoires'],
 abonnement:['Internet'],
 pack:['Packs'],
 service:['Interventions','Assistance']
}
// Sous-types matériel et leurs caractéristiques structurées.
export const MATERIEL_TYPES={
 'Routeur':[['debit','Débit Wi-Fi','Ex. 300 Mbps'],['frequence','Fréquence','Ex. 2,4 GHz'],['ports','Ports','Ex. 4 ports LAN + 1 WAN'],['portee','Portée','Ex. Maison entière'],['alimentation','Alimentation','Ex. Adaptateur 9 V']],
 'Capteur / CPE':[['debit','Débit','Ex. 900 Mbps'],['frequence','Fréquence','Ex. 5,8 GHz'],['portee','Portée / liaison','Ex. Point à point longue distance'],['ports','Ports','Ex. 1 port Ethernet'],['alimentation','Alimentation','Ex. PoE']],
 'Caméra':[['resolution','Résolution','Ex. 4 MP'],['vision','Vision nocturne','Ex. Infrarouge 20 m'],['stockage','Stockage','Ex. Carte microSD'],['alimentation','Alimentation','Ex. 12 V ou PoE']],
 'Accessoire':[['compatibilite','Compatibilité','Ex. Câble RJ45 Cat 6'],['longueur','Longueur / format','Ex. Au mètre'],['alimentation','Alimentation','Si applicable']]
}
export const ACTIVATIONS=['automatique','manuelle']
export function emptyTechDraft(template='materiel'){
 const t=TECH_TEMPLATES.find(x=>x.id===template)||TECH_TEMPLATES[0]
 return {template:t.id,name:'',cat:t.cat,description:'',photos:[],
  // Matériel
  materielType:'Routeur',brand:'',model:'',specs:{},state:'Neuf',
  warranty:'',warrantyTerms:'',
  // Abonnement
  volume:'Illimité',speed:'',devices:3,days:30,renew:'Sur demande',
  zones:'Fianarantsoa et environs',conditions:'Équipement TECHZONE requis ; couverture à vérifier avant activation.',
  activation:'automatique',
  // Pack : composants du catalogue de la boutique [{pid,qty}]
  parts:[],installFree:true,
  // Service
  mode:'À domicile',minutes:120,place:'Fianarantsoa et environs',install:true,
  // Commun
  price:'',promoPrice:'',cost:'',qty:0,lowStock:2,
  delivery:{zones:'Centre-ville 3 000 Ar · Périphérie 6 000 Ar',delay:'24 à 48 h',pickup:true},
  demoPrice:false,visible:true}
}
const tracked=p=>['Physique','Variantes','Location','Ticket','Réservation'].includes(p?.kind)
// Composants du pack résolus contre le catalogue de la boutique :
// somme des prix séparés, économie, stock limité par le composant le
// plus faible (les abonnements/services n'ont pas de stock).
export function packMath(d,products){
 const byId=new Map((products||[]).map(p=>[p.id,p]))
 const lines=[]
 let sum=0,available=null
 for(const part of d.parts||[]){
  const p=byId.get(part.pid);if(!p)continue
  const qty=Math.max(0,+part.qty||0);if(!qty)continue
  const total=Math.round((+p.price||0)*qty);sum+=total
  let can=null
  if(tracked(p)){can=Math.floor(Math.max(0,+p.qty||0)/qty);available=available==null?can:Math.min(available,can)}
  lines.push({pid:p.id,name:p.name,kind:p.kind,qty,unit:p.unit,price:+p.price||0,total,
   stock:tracked(p)?Math.max(0,+p.qty||0):null,can})
 }
 const price=int(d.price)
 const saving=sum>price&&price>0?sum-price:0
 return {lines,sum,saving,savingPct:sum>0&&saving?Math.round(saving/sum*100):0,available}
}
export function validateTech(d,products=[]){
 const checks=[]
 const add=(id,label,ok,hint)=>checks.push({id,label,ok:!!ok,hint})
 add('name','Nom du produit',txt(d.name,90).length>=3,'Donnez un nom clair, ex. Routeur Tenda F3')
 add('photo','Au moins une photo',(d.photos||[]).length>0,'Ajoutez une photo depuis le téléphone, ou un visuel de démonstration')
 add('price','Prix en ariary',+d.price>0||+d.price===0&&d.template==='service','Indiquez le prix de vente')
 if(d.template==='materiel'){
  add('stock','Stock disponible',int(d.qty)>0,'Indiquez le stock initial (au moins 1)')
  const specs=Object.values(d.specs||{}).filter(v=>txt(v))
  add('specs','Caractéristiques techniques',specs.length>0||txt(d.brand)||txt(d.model),'Renseignez au moins une caractéristique (débit, portée…)')
 }
 if(d.template==='abonnement'){
  add('devices','Nombre d’appareils',int(d.devices)>=1,'Indiquez combien d’appareils sont couverts')
  add('days','Durée de l’abonnement',int(d.days)>=1,'Indiquez la durée en jours (ex. 30)')
  add('zones','Zones couvertes',txt(d.zones).length>0,'Précisez où l’offre est disponible')
 }
 if(d.template==='pack'){
  const m=packMath(d,products)
  add('parts','Composants du pack',m.lines.length>=2,'Choisissez au moins deux composants dans le catalogue')
  add('packStock','Stock des composants',m.lines.length>0&&(m.available==null||m.available>0),
   m.available===0?'Un composant est en rupture : le pack ne peut pas être vendu':'Vérifiez le stock des composants')
 }
 if(d.template==='service'){
  add('minutes','Durée prévue',int(d.minutes)>0,'Indiquez la durée prévue en minutes')
  add('place','Zone d’intervention',txt(d.place).length>0,'Précisez où le service est proposé')
 }
 add('delivery','Livraison ou retrait',txt(d.delivery?.zones)||d.delivery?.pickup||d.template==='abonnement',
  'Précisez zones/frais ou retrait boutique')
 return {checks,ready:checks.every(c=>c.ok),done:checks.filter(c=>c.ok).length,total:checks.length}
}
export function techStepDone(d,i,products=[]){
 const v=validateTech(d,products),ok=id=>!!v.checks.find(c=>c.id===id)?.ok
 switch(i){
  case 0:return ok('name')&&ok('photo')
  case 1:return d.template==='materiel'?ok('specs'):d.template==='abonnement'?ok('devices')&&ok('days'):
   d.template==='pack'?ok('parts'):ok('minutes')&&ok('place')
  case 2:return ok('price')&&(d.template!=='materiel'||ok('stock'))&&(d.template!=='pack'||ok('packStock'))
  case 3:return ok('delivery')
  case 4:return techStepDone(d,0,products)&&techStepDone(d,1,products)&&techStepDone(d,2,products)
  case 5:return v.ready
  default:return false
 }
}
function specsList(d){
 const fields=MATERIEL_TYPES[d.materielType]||[]
 return fields.map(([key,label])=>[label,txt(d.specs?.[key],90)]).filter(([,v])=>v)
}
export function techPayload(d,shop,todayStr){
 const t=TECH_TEMPLATES.find(x=>x.id===d.template)||TECH_TEMPLATES[0]
 const price=int(d.price),promo=int(d.promoPrice)
 const techzone={template:d.template,description:txt(d.description,600),
  photos:(d.photos||[]).slice(0,6),demoPrice:!!d.demoPrice,
  delivery:{zones:txt(d.delivery?.zones,160),delay:txt(d.delivery?.delay,60),pickup:!!d.delivery?.pickup},
  lowStock:int(d.lowStock)}
 let options={},parts,unit=t.unit,qty=0
 if(d.template==='materiel'){
  Object.assign(techzone,{materielType:d.materielType,brand:txt(d.brand,60),model:txt(d.model,60),
   specs:specsList(d),warranty:txt(d.warranty,60),warrantyTerms:txt(d.warrantyTerms,200)})
  options={brand:techzone.brand||undefined,model:techzone.model||undefined,state:d.state||'Neuf'}
  qty=int(d.qty)
 }else if(d.template==='abonnement'){
  const days=int(d.days,1,3650)
  Object.assign(techzone,{volume:txt(d.volume,60)||'Illimité',speed:txt(d.speed,60),
   devices:int(d.devices,1,100),days,renew:d.renew||'Sur demande',
   zones:txt(d.zones,160),conditions:txt(d.conditions,300),
   activation:ACTIVATIONS.includes(d.activation)?d.activation:'automatique'})
  options={period:days===7?'7 jours':days===30?'30 jours':'Personnalisée',
   ...(days!==7&&days!==30?{days}:{}),renew:techzone.renew,
   volume:techzone.volume,devices:techzone.devices,
   ...(techzone.speed?{speed:techzone.speed}:{})}
 }else if(d.template==='pack'){
  const m=packMath(d,shop?.products||[])
  Object.assign(techzone,{installFree:!!d.installFree})
  options={offer:d.installFree?'Installation gratuite incluse':'Installation en option'}
  parts=m.lines.map(l=>({pid:l.pid,qty:l.qty}))
 }else{
  Object.assign(techzone,{mode:d.mode||'À domicile',minutes:int(d.minutes,1,10000),
   place:txt(d.place,120),install:!!d.install})
  options={mode:techzone.mode,minutes:techzone.minutes,place:techzone.place}
 }
 const payload={name:txt(d.name,90),kind:t.kind,cat:d.cat||t.cat,unit,price,
  cost:int(d.cost),qty,visible:!!d.visible,limit:techzone.lowStock,
  warranty:d.template==='materiel'?txt(d.warranty,60):'',
  sku:'TZ-'+String((shop?.products?.length||0)+1).padStart(4,'0'),
  options,techzone}
 if(parts)payload.parts=parts
 if(promo>0&&promo<price&&todayStr){
  payload.promoPrice=promo;payload.promoFrom=todayStr
  const end=new Date(todayStr+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+30)
  payload.promoUntil=end.toISOString().slice(0,10)
 }
 return payload
}
// Résumé public : jamais le coût d'achat, jamais les données internes.
export function publicTechzone(product,shop){
 const z=product?.techzone;if(!z)return null
 const out={template:z.template,description:z.description||'',
  photos:(z.photos||[]).slice(0,6),demoPrice:!!z.demoPrice,
  delivery:{...(z.delivery||{})},lowStock:int(z.lowStock),
  stock:tracked(product)?Math.max(0,+product.qty||0):null}
 if(z.template==='materiel')Object.assign(out,{materielType:z.materielType||'',
  brand:z.brand||'',model:z.model||'',specs:(z.specs||[]).map(([k,v])=>[k,v]),
  warranty:z.warranty||product.warranty||'',warrantyTerms:z.warrantyTerms||''})
 if(z.template==='abonnement')Object.assign(out,{volume:z.volume||'Illimité',
  speed:z.speed||'',devices:int(z.devices,1,100),days:int(z.days,1,3650),
  renew:z.renew||'Sur demande',zones:z.zones||'',conditions:z.conditions||'',
  activation:z.activation==='manuelle'?'manuelle':'automatique'})
 if(z.template==='service')Object.assign(out,{mode:z.mode||'',minutes:int(z.minutes),
  place:z.place||'',install:!!z.install})
 if(z.template==='pack'){
  const m=packMath({parts:product.parts||[],price:product.price},shop?.products||[])
  Object.assign(out,{installFree:!!z.installFree,components:m.lines,
   sum:m.sum,saving:m.saving,savingPct:m.savingPct,available:m.available})
 }
 return out
}
// --- Activation après paiement intégral confirmé (simulation) ---
const dayMs=86400000
export const addDays=(dateStr,n)=>new Date(Date.parse(dateStr+'T00:00:00Z')+n*dayMs).toISOString().slice(0,10)
// Construit abonnements et installations à créer pour une commande payée
// intégralement. Pur : l'appelant persiste et garantit l'idempotence.
export function buildActivations(order,products,todayStr){
 const byId=new Map((products||[]).map(p=>[p.id,p]))
 const subs=[],installs=[]
 const pushSub=(p,via)=>{
  const z=p.techzone||{}
  const days=int(z.days,1,3650)||30
  subs.push({pid:p.id,name:p.name,via:via||'',devices:int(z.devices,1,100)||1,
   days,volume:z.volume||'Illimité',zones:z.zones||'',
   start:todayStr,end:addDays(todayStr,days-1),
   status:z.activation==='manuelle'?'À activer par la boutique':'Actif',renewals:0})
 }
 const pushInstall=(p,via,free)=>{
  installs.push({pid:p.id,name:p.name,via:via||'',free:!!free,
   status:'À planifier',slot:'',place:p.techzone?.place||''})
 }
 for(const line of order.lines||[]){
  const p=byId.get(line.pid);if(!p?.techzone)continue
  const qty=Math.max(1,int(line.qty,1,20))
  if(p.techzone.template==='abonnement')for(let i=0;i<qty;i++)pushSub(p,'')
  else if(p.techzone.template==='service'&&p.techzone.install)for(let i=0;i<qty;i++)pushInstall(p,'',+p.price===0)
  else if(p.techzone.template==='pack'){
   for(let i=0;i<qty;i++)for(const part of p.parts||[]){
    const c=byId.get(part.pid);if(!c?.techzone)continue
    if(c.techzone.template==='abonnement')pushSub(c,p.name)
    if(c.techzone.template==='service'&&c.techzone.install)pushInstall(c,p.name,!!p.techzone.installFree)
   }
  }
 }
 return {subs,installs}
}
export const orderNeedsTechzone=(order,products)=>{
 const byId=new Map((products||[]).map(p=>[p.id,p]))
 return (order.lines||[]).some(l=>{
  const p=byId.get(l.pid)
  return p?.techzone&&['abonnement','pack'].includes(p.techzone.template)||
   p?.techzone?.template==='service'&&p.techzone.install
 })
}
// Renouvellement : prolonge après la fin en cours si l'abonnement est
// encore actif, sinon repart d'aujourd'hui. Ne raccourcit jamais.
export function renewSubscription(sub,todayStr){
 const days=int(sub.days,1,3650)||30
 const start=sub.end&&sub.end>=todayStr?addDays(sub.end,1):todayStr
 // La période en cours reste visible : elle part dans l'historique,
 // la nouvelle période s'affiche comme renouvellement à côté.
 return {...sub,start,end:addDays(start,days-1),
  history:[...(sub.history||[]),{start:sub.start,end:sub.end}],
  status:sub.status==='À activer par la boutique'?sub.status:'Actif',
  renewals:int(sub.renewals)+1}
}
export const techDraftKey=sid=>'tb.techDraft.'+sid
export const serializeTechDraft=d=>JSON.stringify({v:1,draft:d})
export function parseTechDraft(raw){
 try{const x=JSON.parse(raw);if(x?.v===1&&x.draft?.template)return x.draft}catch{}
 return null
}
export function duplicateTechDraft(d){
 const copy=structuredClone(d)
 copy.name=(copy.name||'Produit TECHZONE')+' (copie)'
 return copy
}
// Visuel de démonstration dessiné en SVG (simulation, aucune image externe).
export function techPlaceholder(name,label='TECHZONE',color='#0b4f8a'){
 const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const words=String(name||'TECHZONE').split(' ')
 const l1=words.slice(0,3).join(' '),l2=words.slice(3,6).join(' ')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#06263f"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="520" cy="80" r="140" fill="rgba(255,255,255,.13)"/><circle cx="40" cy="560" r="120" fill="rgba(255,255,255,.10)"/><text x="44" y="84" font-family="sans-serif" font-size="30" font-weight="700" fill="rgba(255,255,255,.92)">${esc(label)}</text><text x="44" y="300" font-family="sans-serif" font-size="46" font-weight="800" fill="#fff">${esc(l1.slice(0,24))}</text>${l2?`<text x="44" y="356" font-family="sans-serif" font-size="46" font-weight="800" fill="#fff">${esc(l2.slice(0,24))}</text>`:''}<text x="44" y="430" font-family="sans-serif" font-size="26" fill="rgba(255,255,255,.9)">Visuel de démonstration</text></svg>`
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}
