// Boutique restauration « Saveurs Mada » — logique pure du parcours
// plats, menus et boissons, simulation d'abord. Aucune dépendance
// navigateur, réutilisable côté serveur.
const txt=(x,n=200)=>String(x??'').trim().slice(0,n)
const int=(x,min=0,max=1e9)=>{const v=Math.floor(+x);return Number.isFinite(v)?Math.max(min,Math.min(max,v)):min}

export const RESTO_TEMPLATES=[
 {id:'plat',label:'Plat',desc:'Romazava, ravitoto, grillades — ingrédients, accompagnement, cuisson',cat:'Plats malgaches'},
 {id:'menu',label:'Menu complet',desc:'Entrée + plat + boisson + dessert, prix menu avec économie',cat:'Menus'},
 {id:'boisson',label:'Boisson',desc:'Jus naturel, thé, café — taille du verre et sucre',cat:'Jus et boissons'},
 {id:'dessert',label:'Dessert',desc:'Mofo gasy, fruits, douceurs de fin de repas',cat:'Desserts'},
 {id:'snack',label:'Snack / Gourmandise',desc:'Brochettes, sambos, petites faims à emporter',cat:'Snacks et grillades'}
]
export const RESTO_CATEGORIES={
 plat:['Plats malgaches','Grillades','Soupes','Plats du jour'],
 menu:['Menus','Menus du jour'],
 boisson:['Jus et boissons','Boissons chaudes'],
 dessert:['Desserts','Douceurs malgaches'],
 snack:['Snacks et grillades','Petites faims']
}
export const SPICE_LEVELS=['Sans piment','Doux','Moyen','Fort','Très fort']
export const SERVICE_TIMES=['Déjeuner','Dîner','Déjeuner et dîner','Toute la journée']
// Options par défaut proposées à la création, modifiables par la boutique.
export const defaultSides=()=>[
 {id:'riz',label:'Riz blanc',price:0},
 {id:'frites',label:'Frites',price:2000},
 {id:'salade',label:'Salade',price:1500},
 {id:'sans',label:'Sans accompagnement',price:0}]
export const defaultExtras=()=>[
 {id:'oeuf',label:'Œuf en plus',price:1500},
 {id:'fromage',label:'Fromage',price:2500},
 {id:'sauce',label:'Sauce en plus',price:1000},
 {id:'viande',label:'Viande en plus',price:6000}]
export const defaultPortions=price=>[
 {id:'petit',label:'Petit',price:Math.max(0,Math.round(int(price)*0.75/100)*100)},
 {id:'normal',label:'Normal',price:int(price)},
 {id:'grand',label:'Grand',price:Math.round(int(price)*1.4/100)*100}]

export function emptyRestoDraft(template='plat'){
 const t=RESTO_TEMPLATES.find(x=>x.id===template)||RESTO_TEMPLATES[0]
 return {template:t.id,name:'',cat:t.cat,description:'',photos:[],
  ingredients:'',allergens:'',spice:template==='boisson'||template==='dessert'?'Sans piment':'Moyen',
  // Options du plat
  sides:template==='plat'||template==='snack'?defaultSides():[],
  sideRequired:template==='plat',
  extras:template==='plat'||template==='snack'?defaultExtras():[],
  cooking:template==='plat', // cuisson au choix (grillades, viandes)
  portions:[], // vide = portion unique au prix de base
  // Menu complet : composants choisis dans la carte
  components:[], // [{pid,name,price,qty,role}]
  // Prix et disponibilité
  price:'',promoPrice:'',cost:'',demoPrice:true,visible:true,
  portionsToday:20,unavailableToday:false,dishOfDay:false,
  service:'Déjeuner et dîner',prepMinutes:20,
  // Livraison et retrait
  deliveryZones:'Centre-ville 3 000 Ar · Périphérie 6 000 Ar',
  pickup:true,advanceOrder:true}
}
const cleanOptions=list=>(list||[]).filter(o=>txt(o.label,60))
 .map((o,i)=>({id:txt(o.id,30)||'opt'+i,label:txt(o.label,60),price:int(o.price)}))
export function menuSum(d){return (d.components||[]).reduce((n,c)=>n+int(c.price)*Math.max(1,int(c.qty,1,99)),0)}
export function menuSaving(d){return Math.max(0,menuSum(d)-int(d.price))}
// Prix d'une ligne commandée : portion choisie (ou prix de base) +
// accompagnement + suppléments, × quantité.
export function restoLinePrice(z,sel={}){
 const portion=(z.portions||[]).find(p=>p.id===sel.portion)
 const base=portion?int(portion.price):int(z.price)
 const side=(z.sides||[]).find(s=>s.id===sel.side)
 const extras=(sel.extras||[]).map(id=>(z.extras||[]).find(e=>e.id===id)).filter(Boolean)
 const unit=base+(side?int(side.price):0)+extras.reduce((n,e)=>n+int(e.price),0)
 const qty=Math.max(1,int(sel.qty,1,999))
 return {unit,qty,total:unit*qty,
  label:[portion&&z.portions.length>1?'Portion '+portion.label.toLowerCase():'',
   side?side.label:'',sel.cooking?'Cuisson : '+sel.cooking:'',
   ...extras.map(e=>'+ '+e.label)].filter(Boolean).join(' · ')}
}
export function validateResto(d){
 const checks=[]
 const add=(id,label,ok,hint)=>checks.push({id,label,ok:!!ok,hint})
 add('name','Nom du plat',txt(d.name,90).length>=3,'Donnez un nom clair, ex. Romazava')
 add('photo','Au moins une photo',(d.photos||[]).length>0,'Ajoutez une photo depuis le téléphone, ou un visuel de démonstration')
 add('cat','Catégorie',!!txt(d.cat,60),'Choisissez une catégorie de la carte')
 add('price','Prix',int(d.price)>0||int(d.price)===0&&d.price!==''&&d.price!=null,
  'Indiquez le prix en ariary (0 Ar pour un produit gratuit d’appel)')
 if(d.template==='menu')
  add('components','Composants du menu',(d.components||[]).length>=2,
   'Choisissez au moins 2 composants dans la carte (entrée, plat, boisson, dessert)')
 else
  add('ingredients','Ingrédients',txt(d.ingredients,300).length>=3,
   'Listez les ingrédients : le client doit savoir ce qu’il mange')
 add('portions','Portions du jour',int(d.portionsToday)>=0&&d.portionsToday!=='',
  'Indiquez les portions disponibles aujourd’hui (0 = rupture du jour)')
 add('service','Horaires de service',SERVICE_TIMES.includes(d.service),
  'Précisez déjeuner, dîner ou toute la journée')
 return {checks,ready:checks.every(c=>c.ok),done:checks.filter(c=>c.ok).length,total:checks.length}
}
export function restoStepDone(d,i){
 const v=validateResto(d),ok=id=>!!v.checks.find(c=>c.id===id)?.ok
 switch(i){
  case 0:return ok('name')&&ok('photo')&&ok('cat')
  case 1:return d.template==='menu'?ok('components'):ok('ingredients')
  case 2:return ok('price')&&ok('portions')
  case 3:return ok('service')
  case 4:return restoStepDone(d,0)&&restoStepDone(d,2)
  case 5:return v.ready
  default:return false
 }
}
export function restoPayload(d,shop){
 const t=RESTO_TEMPLATES.find(x=>x.id===d.template)||RESTO_TEMPLATES[0]
 const price=int(d.price)
 const resto={template:d.template,description:txt(d.description,600),
  photos:(d.photos||[]).slice(0,6),demoPrice:!!d.demoPrice,
  ingredients:txt(d.ingredients,300),allergens:txt(d.allergens,200),
  spice:SPICE_LEVELS.includes(d.spice)?d.spice:'Moyen',
  sides:cleanOptions(d.sides),sideRequired:!!d.sideRequired&&cleanOptions(d.sides).length>0,
  extras:cleanOptions(d.extras),cooking:!!d.cooking,
  portions:cleanOptions(d.portions),
  components:(d.components||[]).filter(c=>c.pid).map(c=>({pid:c.pid,name:txt(c.name,90),
   price:int(c.price),qty:Math.max(1,int(c.qty,1,99)),role:txt(c.role,30)})),
  price,promoPrice:d.promoPrice===''||d.promoPrice==null?null:int(d.promoPrice),
  portionsToday:int(d.portionsToday),unavailableToday:!!d.unavailableToday,
  dishOfDay:!!d.dishOfDay,service:SERVICE_TIMES.includes(d.service)?d.service:'Déjeuner et dîner',
  prepMinutes:Math.max(1,int(d.prepMinutes,1,600)),
  deliveryZones:txt(d.deliveryZones,160),pickup:!!d.pickup,advanceOrder:!!d.advanceOrder}
 const isMenu=d.template==='menu'
 return {name:txt(d.name,90),kind:isMenu?'Pack':'Physique',cat:d.cat||t.cat,
  unit:isMenu?'menu':'portion',price,cost:int(d.cost),
  qty:resto.portionsToday,visible:!!d.visible,
  sku:'RESTO-'+String((shop?.products?.length||0)+1).padStart(4,'0'),
  options:isMenu?{offer:'Menu complet : '+resto.components.map(c=>c.name).join(' + ')}
   :{brand:'Saveurs Mada',state:'Fait maison'},
  ...(isMenu?{parts:resto.components.map(c=>({pid:c.pid,qty:c.qty}))}:{}),
  resto}
}
// Portions restantes : UN seul compteur faisant foi, utilisé à
// l'identique côté client (publicResto) et côté Admin (page.jsx).
// qty = portions pas encore consommées (décrémentées une seule fois
// à la commande Terminée) ; on soustrait les réservations en cours
// (hold) des commandes encore actives. Une commande impayée expirée
// (même règle que le moteur commerce : expires dépassé, rien payé,
// aucune preuve en vérification), annulée ou remboursée libère ses
// portions des deux côtés. Un acompte ou le paiement intégral ne
// changent ni qty ni hold : le compteur ne remonte jamais pendant
// la commande, il baisse à la réservation puis reste stable
// jusqu'à Terminée (qty-1 et hold libéré en même temps).
export function restoRemaining(product,shop,now=Date.now()){
 if(!product)return 0
 const reserving=o=>o.status==='En attente'&&!o.refunded&&
  !['Annulée','Terminée'].includes(o.resto?.stage)&&
  !(o.expires&&Date.parse(o.expires)<=now&&!o.paid&&
    !o.payments?.some(p=>p.state==='À vérifier'))
 const held=id=>(shop?.orders||[]).reduce((n,o)=>
  reserving(o)?n+(o.hold?.[id]||0):n,0)
 const own=Math.max(0,(product.qty||0)-held(product.id))
 // Menu : portions limitées à la fois par les portions propres du menu
 // et par chaque composant — même chiffre côté Admin et côté client.
 if(product.kind!=='Pack')return own
 return Math.min(own,...(product.parts||[]).map(c=>{
   const child=shop?.products.find(x=>x.id===c.pid)
   return child?Math.floor(Math.max(0,(child.qty||0)-held(child.id))/Math.max(1,c.qty)):0}),999)
}
// Résumé public : jamais le coût interne. Portions restantes exposées
// pour afficher « Plus que X portions » et la rupture du jour.
export function publicResto(product,shop){
 const z=product?.resto;if(!z)return null
 const remaining=restoRemaining(product,shop)
 return {template:z.template,description:z.description||'',
  photos:(z.photos||[]).slice(0,6),demoPrice:!!z.demoPrice,
  ingredients:z.ingredients||'',allergens:z.allergens||'',spice:z.spice||'Moyen',
  sides:structuredClone(z.sides||[]),sideRequired:!!z.sideRequired,
  extras:structuredClone(z.extras||[]),cooking:!!z.cooking,
  portions:structuredClone(z.portions||[]),
  components:structuredClone(z.components||[]),
  menuSum:(z.components||[]).reduce((n,c)=>n+int(c.price)*Math.max(1,int(c.qty,1,99)),0),
  menuSaving:Math.max(0,(z.components||[]).reduce((n,c)=>n+int(c.price)*Math.max(1,int(c.qty,1,99)),0)-int(z.price)),
  price:int(z.price),promoPrice:z.promoPrice??null,
  portionsToday:int(z.portionsToday),remaining:Math.max(0,remaining),
  unavailableToday:!!z.unavailableToday||remaining<=0,
  dishOfDay:!!z.dishOfDay,service:z.service||'Déjeuner et dîner',
  prepMinutes:int(z.prepMinutes,1,600)||20,
  deliveryZones:z.deliveryZones||'',pickup:!!z.pickup,advanceOrder:!!z.advanceOrder}
}
// Étapes cuisine d'une commande restauration (simulation) : la
// préparation ne démarre qu'après paiement intégral confirmé.
export const RESTO_STAGES=['En attente de paiement','En préparation','Prête','En livraison','À retirer','Terminée']
export function restoStageAfter(stage,fulfillment){
 if(stage==='En préparation')return 'Prête'
 if(stage==='Prête')return fulfillment==='livraison'?'En livraison':'À retirer'
 if(stage==='En livraison'||stage==='À retirer')return 'Terminée'
 return stage
}
export const restoDraftKey=sid=>'tb.restoDraft.'+sid
export const serializeRestoDraft=d=>JSON.stringify({v:1,draft:d})
export function parseRestoDraft(raw){
 try{const x=JSON.parse(raw);if(x?.v===1&&x.draft?.template)return x.draft}catch{}
 return null
}
export function duplicateRestoDraft(d){
 const copy=structuredClone(d)
 copy.name=(copy.name||'Plat')+' (copie)'
 return copy
}
// Visuel de démonstration dessiné en SVG (simulation, aucune image externe).
export function restoPlaceholder(name,label='SAVEURS MADA',color='#a83c0b'){
 const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const words=String(name||'Saveurs Mada').split(' ')
 const l1=words.slice(0,3).join(' '),l2=words.slice(3,6).join(' ')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#4a1c05"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="330" r="150" fill="rgba(255,255,255,.16)"/><circle cx="300" cy="330" r="105" fill="rgba(255,255,255,.20)"/><text x="44" y="84" font-family="sans-serif" font-size="30" font-weight="700" fill="rgba(255,255,255,.92)">${esc(label)}</text><text x="44" y="170" font-family="sans-serif" font-size="46" font-weight="800" fill="#fff">${esc(l1.slice(0,24))}</text>${l2?`<text x="44" y="226" font-family="sans-serif" font-size="46" font-weight="800" fill="#fff">${esc(l2.slice(0,24))}</text>`:''}<text x="44" y="540" font-family="sans-serif" font-size="26" fill="rgba(255,255,255,.9)">Visuel de démonstration</text></svg>`
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}
