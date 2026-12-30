// Mode boutique — logique pure du parcours mode (simulation d'abord).
// Réutilisable côté serveur : aucune dépendance navigateur.
const txt=(x,n=160)=>String(x??'').trim().slice(0,n)
export const MODE_TEMPLATES=[
 {id:'vetement',label:'Vêtement',desc:'Robe, chemise, jean, polo… tailles XS à XXL',family:'Vêtements',unit:'pièce',cat:'Robes',sizes:['XS','S','M','L','XL','XXL']},
 {id:'chaussures',label:'Chaussures',desc:'Baskets, sandales, escarpins… pointures 36 à 45',family:'Chaussures',unit:'paire',cat:'Baskets',sizes:['36','37','38','39','40','41','42','43','44','45']},
 {id:'accessoire',label:'Accessoire mode',desc:'Sac, ceinture, chapeau, foulard… taille unique ou tailles',family:'Vêtements',unit:'pièce',cat:'Sacs',sizes:['Unique','S','M','L']}
]
export const AUDIENCES=['Femme','Homme','Enfant','Mixte']
export const MODE_CATEGORIES={
 vetement:['Robes','Chemises','Jeans','Polos','T-shirts','Pantalons','Jupes','Vestes','Ensembles'],
 chaussures:['Baskets','Sandales','Escarpins','Chaussures de ville','Bottes','Tongs'],
 accessoire:['Sacs','Ceintures','Chapeaux','Foulards','Bijoux','Lunettes']
}
export const MODE_COLORS=[
 {name:'Noir',hex:'#20242b'},{name:'Blanc',hex:'#f7f7f2'},{name:'Marine',hex:'#1d3557'},
 {name:'Rouge',hex:'#c0392b'},{name:'Rose',hex:'#ef8fb5'},{name:'Vert',hex:'#1e7a5a'},
 {name:'Beige',hex:'#d9c3a5'},{name:'Sable',hex:'#cbb59a'},{name:'Gris',hex:'#8a94a6'},
 {name:'Jaune',hex:'#f2c94c'},{name:'Bleu',hex:'#3a7bd5'},{name:'Violet',hex:'#7d5ba6'},
 {name:'Orange',hex:'#e67e22'},{name:'Marron',hex:'#7a4a2b'}
]
export const colorHex=name=>MODE_COLORS.find(c=>c.name===name)?.hex||'#8a94a6'
export const sizeLabel=(template,size)=>template==='chaussures'?'Pointure '+size:size==='Unique'?'Taille unique':'Taille '+size
export function emptyModeDraft(template='vetement'){
 const t=MODE_TEMPLATES.find(x=>x.id===template)||MODE_TEMPLATES[0]
 return {template:t.id,name:'',audience:'Femme',cat:t.cat,description:'',material:'',
  photos:[],sizes:template==='vetement'?['S','M','L']:template==='chaussures'?['38','39','40','41']:['Unique'],
  colors:['Noir'],stock:{},disabled:{},priceOverrides:{},
  price:'',promoPrice:'',cost:'',lowStock:2,
  delivery:{zones:'Centre-ville 3 000 Ar · Périphérie 6 000 Ar',delay:'24 à 48 h',pickup:true,exchange:true},
  visible:true}
}
export const variantKey=(size,color)=>size+'|'+color
export function buildVariants(d){
 const rows=[]
 for(const color of d.colors||[])for(const size of d.sizes||[]){
  const key=variantKey(size,color)
  rows.push({key,size,color,variant:color+' · '+sizeLabel(d.template,size),
   qty:Math.max(0,Math.floor(+d.stock?.[key])||0),
   price:d.priceOverrides?.[key]===''||d.priceOverrides?.[key]==null?null:Math.max(0,Math.floor(+d.priceOverrides[key])||0),
   disabled:!!d.disabled?.[key]})
 }
 return rows
}
export const activeVariants=d=>buildVariants(d).filter(r=>!r.disabled)
export const totalStock=d=>activeVariants(d).reduce((t,r)=>t+r.qty,0)
export function validateMode(d){
 const checks=[]
 const add=(id,label,ok,hint)=>checks.push({id,label,ok:!!ok,hint})
 add('name','Nom du produit',txt(d.name,90).length>=3,'Donnez un nom clair, ex. Robe fleurie été')
 add('photo','Au moins une photo',(d.photos||[]).length>0,'Ajoutez une photo depuis le téléphone')
 const rows=activeVariants(d)
 add('variant','Au moins une variante en stock',rows.some(r=>r.qty>0),'Choisissez tailles et couleurs, puis le stock')
 add('price','Prix en ariary',+d.price>0,'Indiquez le prix de vente')
 add('delivery','Livraison ou retrait',txt(d.delivery?.zones)||d.delivery?.pickup,'Précisez zones/frais ou retrait boutique')
 return {checks,ready:checks.every(c=>c.ok),done:checks.filter(c=>c.ok).length,total:checks.length}
}
export function modePayload(d,shop){
 const t=MODE_TEMPLATES.find(x=>x.id===d.template)||MODE_TEMPLATES[0]
 const rows=activeVariants(d).map((r,i)=>({variant:r.variant,
  sku:'MOD-'+String((shop?.products?.length||0)+1+i).padStart(4,'0'),
  qty:r.qty,price:r.price??+d.price}))
 const mode={template:d.template,audience:d.audience,description:txt(d.description,600),
  material:txt(d.material,80),photos:(d.photos||[]).slice(0,6),
  sizes:[...(d.sizes||[])],colors:[...(d.colors||[])],
  delivery:{zones:txt(d.delivery?.zones,160),delay:txt(d.delivery?.delay,60),
   pickup:!!d.delivery?.pickup,exchange:!!d.delivery?.exchange},
  lowStock:Math.max(0,Math.floor(+d.lowStock)||0)}
 return {name:txt(d.name,90),series:txt(d.name,90),kind:'Variantes',cat:d.cat,unit:t.unit,
  price:+d.price,promoPrice:+d.promoPrice>0&&+d.promoPrice<+d.price?+d.promoPrice:null,
  cost:+d.cost>0?+d.cost:0,limit:mode.lowStock,visible:!!d.visible,
  options:{family:t.family,material:mode.material},rows,mode}
}
// Résumé public : jamais le coût d'achat, jamais les données internes.
export function publicMode(product){
 const m=product?.mode;if(!m)return null
 const variant=String(product.variant||'')
 const color=(m.colors||[]).find(c=>variant.startsWith(c+' ·'))||''
 const size=(m.sizes||[]).find(s=>variant.endsWith(sizeLabel(m.template,s)))||''
 return {template:m.template,audience:m.audience,description:m.description||'',
  material:m.material||'',photos:(m.photos||[]).slice(0,6),
  sizes:[...(m.sizes||[])],colors:[...(m.colors||[])],size,color,
  colorHex:colorHex(color),stock:Math.max(0,Math.floor(+product.qty)||0),
  lowStock:Math.max(0,Math.floor(+m.lowStock)||0),
  delivery:{...(m.delivery||{})}}
}
export function sizeGuide(template){
 if(template==='chaussures')return [['36','22,5 cm'],['37','23,1 cm'],['38','23,7 cm'],['39','24,4 cm'],['40','25,0 cm'],['41','25,7 cm'],['42','26,4 cm'],['43','27,0 cm'],['44','27,7 cm'],['45','28,3 cm']]
 if(template==='accessoire')return [['Unique','Convient à la plupart'],['S','Petit'],['M','Moyen'],['L','Grand']]
 return [['XS','Tour de poitrine 80-84 cm'],['S','84-88 cm'],['M','88-92 cm'],['L','92-96 cm'],['XL','96-100 cm'],['XXL','100-106 cm']]
}
export const modeDraftKey=sid=>'tb.modeDraft.'+sid
export const serializeModeDraft=d=>JSON.stringify({v:1,draft:d})
export function parseModeDraft(raw){
 try{const x=JSON.parse(raw);if(x?.v===1&&x.draft?.template)return x.draft}catch{}
 return null
}
export function duplicateModeDraft(d){
 const copy=structuredClone(d)
 copy.name=(copy.name||'Produit mode')+' (copie)'
 return copy
}
// Placeholder élégant dessiné en SVG (simulation, aucune image externe).
export function modePlaceholder(name,color='#1e7a5a',label='Mode boutique'){
 const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#10223b"/></linearGradient></defs><rect width="600" height="750" fill="url(#g)"/><circle cx="510" cy="90" r="150" fill="rgba(255,255,255,.14)"/><circle cx="60" cy="700" r="130" fill="rgba(255,255,255,.12)"/><text x="48" y="90" font-family="sans-serif" font-size="30" font-weight="700" fill="rgba(255,255,255,.92)">${esc(label)}</text><text x="48" y="360" font-family="sans-serif" font-size="52" font-weight="800" fill="#fff">${esc(String(name||'').slice(0,26))}</text><text x="48" y="430" font-family="sans-serif" font-size="28" fill="rgba(255,255,255,.9)">Collection simulation</text></svg>`
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}

// --- Regroupement liste Admin / compteur client ---
export function groupModeCards(products){
 const out=[],seen=new Map()
 for(const p of products||[]){
  if(!p.mode){out.push({key:p.id,product:p,variants:[p],grouped:false});continue}
  const k=(p.sid||'')+'~'+(p.series||p.name)
  if(seen.has(k)){seen.get(k).variants.push(p);continue}
  const card={key:k,product:p,variants:[p],grouped:true}
  seen.set(k,card);out.push(card)
 }
 for(const c of out){
  c.name=c.grouped?(c.product.series||c.product.name):c.product.name
  c.variantCount=c.variants.length
  c.totalStock=c.variants.reduce((t,x)=>t+Math.max(0,+x.qty||0),0)
  c.outCount=c.variants.filter(x=>(+x.qty||0)<=0).length
  c.visible=c.variants.some(x=>x.visible)
  const prices=c.variants.map(x=>+x.price).filter(x=>x>0)
  c.minPrice=prices.length?Math.min(...prices):+c.product.price||0
  c.maxPrice=prices.length?Math.max(...prices):c.minPrice
 }
 return out
}
export const countDisplayedProducts=list=>groupModeCards(list).length

// État honnête de chaque étape du parcours création.
export function modeStepDone(d,i){
 const rows=activeVariants(d)
 switch(i){
  case 0:return txt(d.name,90).length>=3&&(d.photos||[]).length>0
  case 1:return rows.length>0&&rows.some(r=>r.qty>0)
  case 2:return +d.price>0
  case 3:return !!(txt(d.delivery?.zones)||d.delivery?.pickup)
  case 4:return modeStepDone(d,0)&&modeStepDone(d,1)&&modeStepDone(d,2)
  case 5:return validateMode(d).ready
  default:return false
 }
}

// Choix client : aucune pré-sélection, rupture par combinaison.
export function variantChoiceState(variants,chosen={}){
 const size=chosen.size||'',color=chosen.color||''
 const sizeState={},colorState={}
 for(const v of variants||[]){
  if(!(v.size in sizeState))sizeState[v.size]=color?variants.some(x=>x.size===v.size&&x.color===color&&x.inStock):variants.some(x=>x.size===v.size&&x.inStock)
  if(!(v.color in colorState))colorState[v.color]=size?variants.some(x=>x.color===v.color&&x.size===size&&x.inStock):variants.some(x=>x.color===v.color&&x.inStock)
 }
 const complete=!!(size&&color)
 const selected=complete?variants.find(x=>x.size===size&&x.color===color)||null:null
 return {size,color,sizeState,colorState,complete,selected,buyable:!!selected?.inStock}
}
