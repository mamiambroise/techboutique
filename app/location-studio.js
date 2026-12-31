// Boutique Mada Location — logique pure du parcours location
// (véhicules, matériel événementiel, salles, décoration), simulation
// d'abord. Aucune dépendance navigateur, réutilisable côté serveur.
const txt=(x,n=200)=>String(x??'').trim().slice(0,n)
const int=(x,min=0,max=1e9)=>{const v=Math.floor(+x);return Number.isFinite(v)?Math.max(min,Math.min(max,v)):min}
const dayMs=86400000
export const addDays=(dateStr,n)=>new Date(Date.parse(dateStr+'T00:00:00Z')+n*dayMs).toISOString().slice(0,10)
export const daysBetween=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/dayMs)
export const isDate=x=>/^20\d\d-\d\d-\d\d$/.test(x||'')&&addDays(x,0)===x

export const RENT_TEMPLATES=[
 {id:'vehicule',label:'Véhicule',desc:'Citadine, minibus, 4×4 — places, carburant, chauffeur, caution',cat:'Véhicules',resource:'Véhicule'},
 {id:'materiel',label:'Matériel événementiel',desc:'Vidéoprojecteur, sono, éclairage — puissance et accessoires',cat:'Matériel événementiel',resource:'Vidéoprojecteur'},
 {id:'salle',label:'Salle',desc:'Salle de réception ou de réunion — capacité et équipements',cat:'Salles',resource:'Salle'},
 {id:'decoration',label:'Décoration / Pack événement',desc:'Arche, tables, chaises, pack mariage — composition du lot',cat:'Décoration',resource:'Décoration'}
]
export const RENT_CATEGORIES={
 vehicule:['Véhicules','Transport de cérémonie'],
 materiel:['Matériel événementiel','Son et lumière','Projection'],
 salle:['Salles','Réception'],
 decoration:['Décoration','Mobilier événementiel','Packs événement']
}
// Caractéristiques structurées selon le modèle. Aucun champ taille/couleur.
export const RENT_SPECS={
 vehicule:[['places','Places assises','Ex. 5'],['carburant','Carburant','Ex. Essence'],['boite','Boîte de vitesses','Ex. Manuelle'],['climatisation','Climatisation','Ex. Oui'],['chauffeur','Chauffeur','Avec chauffeur / Sans chauffeur / Au choix'],['km','Kilométrage inclus','Ex. 100 km par jour']],
 materiel:[['puissance','Puissance / luminosité','Ex. 3 600 lumens'],['resolution','Résolution / qualité','Ex. 1920 × 1080'],['accessoires','Accessoires fournis','Ex. Câble HDMI, housse, télécommande'],['alimentation','Alimentation','Ex. Secteur 220 V']],
 salle:[['capacite','Capacité (personnes)','Ex. 150'],['equipements','Équipements inclus','Ex. Tables, chaises, espace traiteur'],['horaires','Horaires d’accès','Ex. De 8 h à 20 h'],['parking','Parking','Ex. 20 véhicules']],
 decoration:[['composition','Composition du lot','Ex. Arche, fleurs, voilages'],['theme','Thème','Ex. Ivoire et vert'],['montage','Montage','Inclus / En option / Non inclus'],['quantiteLot','Quantité par lot','Ex. 10 tables et 100 chaises']]
}
export function emptyRentDraft(template='vehicule'){
 const t=RENT_TEMPLATES.find(x=>x.id===template)||RENT_TEMPLATES[0]
 return {template:t.id,name:'',cat:t.cat,description:'',photos:[],specs:{},
  // Tarification : prix par jour et/ou par heure (événement = forfait)
  rateUnit:template==='salle'?'jour':'jour',priceDay:'',priceHour:'',priceEvent:'',
  discountDays:0,discountPct:0,
  deposit:'',depositWaived:false,depositTerms:'Caution remboursable à la restitution, après état des lieux.',
  acomptePct:30,deliveryFee:0,deliveryZone:'Fianarantsoa et environs',lateFee:0,
  cancelDays:3,cancelRefundPct:100,
  // Disponibilité
  qty:1,blocks:[],leadDays:1,minDuration:1,maxDuration:30,
  // Conditions
  requirements:{idDoc:true,licence:template==='vehicule',contract:true,etatLieux:true},
  conditions:'',
  cost:'',demoPrice:true,visible:true}
}
export const primaryPrice=d=>int(d.rateUnit==='heure'?d.priceHour:d.rateUnit==='événement'?d.priceEvent:d.priceDay)
// Devis de location : durée × prix, dégressif plusieurs jours, livraison,
// caution affichée séparément, acompte à payer maintenant et reste.
export function rentQuote(d,{start,end,hours=0,qty=1,delivery=false}={}){
 const q=Math.max(1,int(qty,1,999))
 let duration=1,unit=d.rateUnit||'jour',base=0
 if(unit==='heure'){duration=Math.max(1,int(hours,1,24*30));base=int(d.priceHour)*duration}
 else if(unit==='événement'){duration=1;base=int(d.priceEvent||d.priceDay)}
 else{
  duration=isDate(start)&&isDate(end)?Math.max(1,daysBetween(start,end)+1):1
  // Location horaire le même jour si un prix par heure est proposé.
  if(hours>0&&int(d.priceHour)>0&&duration===1){unit='heure';duration=Math.max(1,int(hours,1,24));base=int(d.priceHour)*duration}
  else base=int(d.priceDay)*duration
 }
 const subtotal=base*q
 const discount=(unit==='jour'&&int(d.discountDays)>0&&duration>=int(d.discountDays)&&int(d.discountPct)>0)
  ?Math.round(subtotal*Math.min(90,int(d.discountPct))/100):0
 const deliveryFee=delivery?int(d.deliveryFee):0
 const total=subtotal-discount+deliveryFee
 const deposit=d.depositWaived?0:int(d.deposit)*q
 const acomptePct=Math.max(0,Math.min(100,int(d.acomptePct)))
 const acompte=acomptePct>=100?total:Math.round(total*acomptePct/100)
 return {duration,unit,qty:q,subtotal,discount,deliveryFee,total,deposit,
  acompte,reste:total-acompte,acomptePct}
}
// Dates indisponibles : réservations confirmées/en cours + blocages
// (maintenance). Une réservation en attente (acompte seul) ne bloque
// pas définitivement les dates.
export const CONFIRMED_STATES=['Confirmée','En cours','Confirmée (simulation)']
export function overlapQty(bookings,start,end){
 let n=0
 for(const b of bookings||[]){
  if(!CONFIRMED_STATES.includes(b.status))continue
  if(b.start<=end&&start<=b.end)n+=Math.max(1,int(b.qty,1,999))
 }
 return n
}
export function blockedOn(blocks,start,end){
 return (blocks||[]).some(b=>b.start<=end&&start<=b.end)
}
export function rentAvailability(d,bookings,{start,end,qty=1}={}){
 const total=Math.max(0,int(d.qty))
 if(!isDate(start)||!isDate(end)||end<start)return {ok:false,reason:'Dates invalides',free:0}
 if(blockedOn(d.blocks,start,end))return {ok:false,reason:'Période bloquée par la boutique (maintenance ou indisponible)',free:0}
 const taken=overlapQty(bookings,start,end)
 const free=Math.max(0,total-taken)
 return {ok:free>=Math.max(1,int(qty,1,999)),free,taken,
  reason:free>0?'':'Tous les exemplaires sont déjà réservés sur ces dates'}
}
// Calendrier simple : jours indisponibles sur une fenêtre, pour griser
// les dates côté client.
export function unavailableDays(d,bookings,from,days=60){
 const out=[]
 for(let i=0;i<days;i++){
  const day=addDays(from,i)
  if(blockedOn(d.blocks,day,day)||overlapQty(bookings,day,day)>=Math.max(1,int(d.qty)))out.push(day)
 }
 return out
}
// Annulation selon les conditions : remboursement de l'acompte si
// l'annulation arrive au moins cancelDays avant le début.
export function cancelQuote(rental,todayStr){
 const daysLeft=isDate(rental.start)?daysBetween(todayStr,rental.start):0
 const inTime=daysLeft>=int(rental.cancelDays)
 const refundPct=inTime?Math.max(0,Math.min(100,int(rental.cancelRefundPct))):0
 const paid=Math.min(int(rental.paid),int(rental.total)||int(rental.paid))
 return {daysLeft,inTime,refundPct,refund:Math.min(paid,Math.round(paid*refundPct/100))}
}
export function validateRent(d){
 const checks=[]
 const add=(id,label,ok,hint)=>checks.push({id,label,ok:!!ok,hint})
 add('name','Nom du bien à louer',txt(d.name,90).length>=3,'Donnez un nom clair, ex. Minibus 15 places')
 add('photo','Au moins une photo',(d.photos||[]).length>0,'Ajoutez une photo depuis le téléphone, ou un visuel de démonstration')
 add('price','Prix de location',primaryPrice(d)>0,'Indiquez le prix par '+(d.rateUnit||'jour'))
 const specs=Object.values(d.specs||{}).filter(v=>txt(v))
 add('specs','Caractéristiques',specs.length>0,'Renseignez au moins une caractéristique (places, capacité, puissance…)')
 add('deposit','Caution précisée',!!d.depositWaived||int(d.deposit)>0,
  'Indiquez le montant de la caution, ou cochez « Sans caution »')
 add('qty','Exemplaires disponibles',int(d.qty)>=1,'Indiquez combien d’exemplaires peuvent être loués en même temps')
 add('duration','Durée min/max',int(d.minDuration)>=1&&int(d.maxDuration)>=int(d.minDuration),
  'Vérifiez la durée minimum et maximum')
 add('cancel','Conditions d’annulation',int(d.cancelDays)>=0&&int(d.cancelRefundPct)>=0,
  'Précisez le délai d’annulation et le remboursement')
 return {checks,ready:checks.every(c=>c.ok),done:checks.filter(c=>c.ok).length,total:checks.length}
}
export function rentStepDone(d,i){
 const v=validateRent(d),ok=id=>!!v.checks.find(c=>c.id===id)?.ok
 switch(i){
  case 0:return ok('name')&&ok('photo')
  case 1:return ok('specs')
  case 2:return ok('price')&&ok('deposit')
  case 3:return ok('qty')&&ok('duration')
  case 4:return ok('cancel')
  case 5:return rentStepDone(d,0)&&rentStepDone(d,2)&&rentStepDone(d,3)
  case 6:return v.ready
  default:return false
 }
}
function specsList(d){
 const fields=RENT_SPECS[d.template]||[]
 return fields.map(([key,label])=>[label,txt(d.specs?.[key],120)]).filter(([,v])=>v)
}
export function rentPayload(d,shop){
 const t=RENT_TEMPLATES.find(x=>x.id===d.template)||RENT_TEMPLATES[0]
 const unit=d.rateUnit==='heure'?'heure':d.rateUnit==='événement'?'événement':'jour'
 const location={template:d.template,description:txt(d.description,600),
  photos:(d.photos||[]).slice(0,6),demoPrice:!!d.demoPrice,specs:specsList(d),
  rateUnit:unit,priceDay:int(d.priceDay),priceHour:int(d.priceHour),priceEvent:int(d.priceEvent),
  discountDays:int(d.discountDays),discountPct:int(d.discountPct),
  deposit:d.depositWaived?0:int(d.deposit),depositWaived:!!d.depositWaived,
  depositTerms:txt(d.depositTerms,240),acomptePct:Math.max(0,Math.min(100,int(d.acomptePct))),
  deliveryFee:int(d.deliveryFee),deliveryZone:txt(d.deliveryZone,160),lateFee:int(d.lateFee),
  cancelDays:int(d.cancelDays),cancelRefundPct:Math.max(0,Math.min(100,int(d.cancelRefundPct))),
  qty:int(d.qty,1,999),blocks:(d.blocks||[]).filter(b=>isDate(b.start)&&isDate(b.end)&&b.end>=b.start)
   .map(b=>({start:b.start,end:b.end,reason:txt(b.reason,120)})),
  leadDays:int(d.leadDays),minDuration:int(d.minDuration,1),maxDuration:int(d.maxDuration,1),
  requirements:{idDoc:!!d.requirements?.idDoc,licence:!!d.requirements?.licence,
   contract:!!d.requirements?.contract,etatLieux:!!d.requirements?.etatLieux},
  conditions:txt(d.conditions,400)}
 const rate=unit==='heure'?'Heure':unit==='événement'?'Événement':'Jour'
 const options={resource:t.resource,rate,deposit:location.deposit,
  place:location.deliveryZone||'Fianarantsoa',
  conditions:location.conditions||location.depositTerms||'Caution et état des lieux à la remise.'}
 // Champs structurés historiques selon la ressource.
 const spec=Object.fromEntries(specsList(d))
 if(t.resource==='Véhicule')Object.assign(options,{
  seats:int(spec['Places assises'],1,100)||5,
  driver:['Avec chauffeur','Sans chauffeur','Au choix'].includes(spec['Chauffeur'])?spec['Chauffeur']:'Au choix',
  ...(spec['Kilométrage inclus']?{km:spec['Kilométrage inclus']}:{})})
 if(t.resource==='Vidéoprojecteur')Object.assign(options,{
  lumens:int(String(spec['Puissance / luminosité']||'').replace(/\D/g,''),1,100000)||1000,
  resolution:spec['Résolution / qualité']||'HD',
  ...(spec['Accessoires fournis']?{accessories:spec['Accessoires fournis']}:{})})
 if(t.resource==='Salle')Object.assign(options,{
  capacity:int(spec['Capacité (personnes)'],1,100000)||50,
  ...(spec['Équipements inclus']?{furniture:spec['Équipements inclus']}:{})})
 if(t.resource==='Décoration')Object.assign(options,{
  theme:spec['Thème']||'À définir',items:spec['Composition du lot']||'Lot de décoration',
  setup:['Inclus','En option','Non inclus'].includes(spec['Montage'])?spec['Montage']:'En option'})
 return {name:txt(d.name,90),kind:'Location',cat:d.cat||t.cat,unit,
  price:primaryPrice(d),cost:int(d.cost),qty:location.qty,visible:!!d.visible,
  sku:'RENT-'+String((shop?.products?.length||0)+1).padStart(4,'0'),
  options,location}
}
// Résumé public : jamais le coût interne. Les réservations confirmées
// et blocages sont exposés en dates seulement (aucun nom de client).
export function publicLocation(product,shop){
 const z=product?.location;if(!z)return null
 const bookings=[]
 for(const r of shop?.biz?.rentals||[])
  if(r.pid===product.id&&CONFIRMED_STATES.includes(r.status))
   bookings.push({start:r.start,end:r.end,qty:r.qty||1,status:r.status})
 for(const o of shop?.orders||[]){
  if(o.refunded||o.status==='Annulée')continue
  const confirmed=o.total===0||o.paid>=o.total
  if(!confirmed)continue
  for(const b of o.bookings||[])
   if(b.pid===product.id&&!bookings.some(x=>x.start===b.start&&x.end===b.end))
    bookings.push({start:b.start,end:b.end,qty:b.qty||1,status:'Confirmée'})
 }
 return {template:z.template,description:z.description||'',
  photos:(z.photos||[]).slice(0,6),demoPrice:!!z.demoPrice,specs:(z.specs||[]).map(([k,v])=>[k,v]),
  rateUnit:z.rateUnit,priceDay:int(z.priceDay),priceHour:int(z.priceHour),priceEvent:int(z.priceEvent),
  discountDays:int(z.discountDays),discountPct:int(z.discountPct),
  deposit:int(z.deposit),depositWaived:!!z.depositWaived,depositTerms:z.depositTerms||'',
  acomptePct:int(z.acomptePct),deliveryFee:int(z.deliveryFee),deliveryZone:z.deliveryZone||'',
  lateFee:int(z.lateFee),cancelDays:int(z.cancelDays),cancelRefundPct:int(z.cancelRefundPct),
  qty:int(z.qty,1,999),blocks:structuredClone(z.blocks||[]),
  leadDays:int(z.leadDays),minDuration:int(z.minDuration,1),maxDuration:int(z.maxDuration,1),
  requirements:{...(z.requirements||{})},conditions:z.conditions||'',bookings}
}
export const rentDraftKey=sid=>'tb.rentDraft.'+sid
export const serializeRentDraft=d=>JSON.stringify({v:1,draft:d})
export function parseRentDraft(raw){
 try{const x=JSON.parse(raw);if(x?.v===1&&x.draft?.template)return x.draft}catch{}
 return null
}
export function duplicateRentDraft(d){
 const copy=structuredClone(d)
 copy.name=(copy.name||'Bien à louer')+' (copie)'
 return copy
}
// Visuel de démonstration dessiné en SVG (simulation, aucune image externe).
export function rentPlaceholder(name,label='MADA LOCATION',color='#8a4b0b'){
 const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const words=String(name||'Mada Location').split(' ')
 const l1=words.slice(0,3).join(' '),l2=words.slice(3,6).join(' ')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#3f2205"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="520" cy="80" r="140" fill="rgba(255,255,255,.13)"/><circle cx="40" cy="560" r="120" fill="rgba(255,255,255,.10)"/><text x="44" y="84" font-family="sans-serif" font-size="30" font-weight="700" fill="rgba(255,255,255,.92)">${esc(label)}</text><text x="44" y="300" font-family="sans-serif" font-size="46" font-weight="800" fill="#fff">${esc(l1.slice(0,24))}</text>${l2?`<text x="44" y="356" font-family="sans-serif" font-size="46" font-weight="800" fill="#fff">${esc(l2.slice(0,24))}</text>`:''}<text x="44" y="430" font-family="sans-serif" font-size="26" fill="rgba(255,255,255,.9)">Visuel de démonstration</text></svg>`
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}
