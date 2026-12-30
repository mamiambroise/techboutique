// Studio produit numérique — modèle de données et logique pure (phase 1 : simulation).
// Ce module est volontairement sans dépendance navigateur/serveur pour être
// réutilisable tel quel côté serveur en phase 2 (voir docs/produit-numerique-studio.md).

export const TEMPLATES=[
 {id:'fichier',label:'Fichier à télécharger',recommended:true,desc:'Recommandé : vous téléversez vos fichiers (PDF, vidéo, Word…), accès contrôlé après paiement',cat:'Produits numériques',format:'PDF',contents:['file']},
 {id:'formation',label:'Formation vidéo',desc:'Vidéos ou liens de cours en ligne',cat:'Cours vidéo',format:'Formation en ligne',contents:['video']},
 {id:'acces',label:'Accès par lien',desc:'Groupe privé, Drive, plateforme externe',cat:'Accès en ligne',format:'Autre',contents:['link']},
 {id:'pack',label:'Pack numérique',desc:'Plusieurs fichiers et liens dans un seul produit',cat:'Packs numériques',format:'Archive ZIP',contents:['file','link']},
 {id:'licence',label:'Clé de licence',desc:'Stock de clés attribuées une par une',cat:'Logiciels',format:'Clé de licence',contents:['licence']}
]
export const CONTENT_TYPES={
 file:{label:'Fichier téléversé',add:'Ajouter un fichier',protection:'Le plus sûr : fichier privé dans TECHBOUTIQUE, accès contrôlé après paiement. Un fichier téléchargé peut ensuite être partagé par le client.',level:'La plus élevée'},
 video:{label:'Vidéo / formation',add:'Ajouter une vidéo',protection:'Un lien vidéo (YouTube non répertorié, Drive…) peut être partagé par le client.',level:'Faible'},
 link:{label:'Lien externe',add:'Ajouter un lien',protection:'Un lien externe peut être partagé ; ses permissions restent gérées par le service externe (ex. Google Drive).',level:'Faible'},
 licence:{label:'Clés de licence',add:'Ajouter des licences',protection:'Chaque clé est attribuée à un seul achat ; une clé communiquée peut être réutilisée hors TECHBOUTIQUE.',level:'Moyenne'},
 instructions:{label:'Instructions client',add:'Ajouter des instructions',protection:'Texte visible uniquement après paiement (ou avant, au choix).',level:'—'}
}
export const ACCESS_PRESETS=[
 {id:'vie',label:'Accès à vie',days:null,downloads:null},
 {id:'30j',label:'30 jours',days:30,downloads:null},
 {id:'3dl',label:'3 téléchargements',days:null,downloads:3},
 {id:'perso',label:'Personnalisé',days:null,downloads:null}
]
export const FILE_FORMATS=[
 {id:'pdf',label:'PDF',ext:['pdf']},
 {id:'word',label:'Word',ext:['doc','docx','odt','rtf','txt']},
 {id:'excel',label:'Excel',ext:['xls','xlsx','ods','csv']},
 {id:'powerpoint',label:'PowerPoint',ext:['ppt','pptx','odp']},
 {id:'video',label:'Vidéo MP4',ext:['mp4','mov','webm','mkv']},
 {id:'audio',label:'Audio',ext:['mp3','wav','m4a','ogg']},
 {id:'image',label:'Images',ext:['jpg','jpeg','png','webp','gif']},
 {id:'archive',label:'ZIP / archive',ext:['zip','rar','7z']},
 {id:'ebook',label:'Ebook',ext:['epub']}
]
// IMPORTANT Android/Chrome (constaté sur TECNO SPARK 20, 2026-12-30) :
// un seul champ fichier, même SANS attribut accept, ouvre le sélecteur
// média (Appareil photo / Photos et vidéos) sur certains appareils, et le
// PDF reste inchoisissable. De même, un accept mêlant documents et médias
// déclenche le sélecteur photo/vidéo. Solution : DEUX champs distincts.
// 1) Documents : accept limité aux MIME documents/archives/texte, plus les
//    extensions correspondantes (Android reconnaît parfois mieux
//    l'extension quand le MIME du fichier est inconnu du téléphone).
//    Aucun image/*, video/* ni audio/* ici : ce sont eux qui font basculer
//    Android vers le sélecteur média. Avec cet accept, Android ouvre le
//    gestionnaire de fichiers / sélecteur de documents.
// 2) Médias : accept video/audio/image, qui ouvre le sélecteur média,
//    adapté aux vidéos, audios et images.
// La validation finale reste isAcceptedFile() après sélection.
export const DOC_ACCEPT='application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.oasis.opendocument.text,application/vnd.oasis.opendocument.spreadsheet,application/vnd.oasis.opendocument.presentation,application/rtf,text/plain,text/csv,application/epub+zip,application/zip,application/x-rar-compressed,application/x-7z-compressed,.pdf,.doc,.docx,.odt,.rtf,.txt,.xls,.xlsx,.ods,.csv,.ppt,.pptx,.odp,.epub,.zip,.rar,.7z'
export const MEDIA_ACCEPT='video/*,audio/*,image/*'
export const ACCEPTED_EXTENSIONS=FILE_FORMATS.flatMap(f=>f.ext)
export function isAcceptedFile(name){
 const ext=String(name||'').split('.').at(-1)?.toLowerCase()
 return ACCEPTED_EXTENSIONS.includes(ext)
}
export function detectFileKind(name){
 const ext=String(name||'').split('.').at(-1)?.toLowerCase()
 return FILE_FORMATS.find(f=>f.ext.includes(ext))?.label||'Autre fichier'
}
export function formatSize(bytes){
 const n=+bytes||0
 if(!n)return ''
 if(n<1024)return n+' o'
 if(n<1e6)return Math.max(1,Math.round(n/1024))+' Ko'
 return (n/1e6).toFixed(2).replace('.',',')+' Mo'
}
export const plural=(n,singular,pluralForm)=>n+' '+(n>1?pluralForm:singular)
// Textes d'accès selon prix : un produit gratuit ne parle jamais de paiement.
export function deliveryWording({free=false,delivery='automatique'}={}){
 if(free)return 'Accès immédiat dès la commande gratuite, sans paiement'
 return delivery==='automatique'?'Livraison automatique après paiement intégral confirmé':'Activation par la boutique après paiement'
}
export function visibilityWording(visibility,free=false){
 if(visibility==='avant')return 'aperçu avant commande'
 return free?'disponible dès la commande gratuite':'après paiement'
}
export function libraryWording(free=false){
 return free?'Mes fichiers · dès la commande gratuite':'Mes fichiers · après paiement intégral'
}
// Format affiché : toujours déduit du fichier réel, jamais du modèle.
const FORMAT_BY_KIND={'PDF':'PDF','Word':'Word','Excel':'Excel','PowerPoint':'PowerPoint','Vidéo MP4':'Vidéo','Audio':'Audio','Images':'Images','ZIP / archive':'Archive ZIP'}
export function formatFromContents(contents,template){
 const file=(contents||[]).find(c=>c.type==='file'&&c.name)
 if(file)return FORMAT_BY_KIND[detectFileKind(file.name)]||'Autre'
 const t=TEMPLATES.find(x=>x.id===template)
 return t?.format||'Autre'
}
const CATEGORY_BY_KIND={'PDF':'Livres PDF','Word':'Documents','Excel':'Bureautique','PowerPoint':'Présentations','Vidéo MP4':'Cours vidéo','Audio':'Audio','Images':'Images','ZIP / archive':'Packs numériques'}
export function categoryForFile(name){return CATEGORY_BY_KIND[detectFileKind(name)]||'Produits numériques'}
// Anciennes données de simulation : une catégorie générique héritée d'un
// ancien modèle (ex. « Livres PDF » pour un fichier Word) est normalisée
// à l'affichage depuis le fichier réel. Une catégorie personnalisée par
// le vendeur n'est jamais écrasée.
const GENERIC_CATEGORIES=new Set([...Object.values(CATEGORY_BY_KIND),'Produits numériques'])
export function displayCategory(product){
 const file=(product?.digital?.contents||[]).find(c=>c.type==='file'&&c.name)
 if(file&&GENERIC_CATEGORIES.has(product.cat))return categoryForFile(file.name)
 return product?.cat||''
}
// Couverture automatique + extrait gratuit (simulation).
// Choix technique : pas de moteur PDF (pdfjs-dist + worker = plusieurs Mo
// à télécharger sur mobile, fragile hors-ligne). La couverture est donc
// DESSINÉE localement dans le navigateur (titre, format, couleur), sauf si
// le fichier choisi est une image : elle sert alors de couverture.
// En phase serveur, la vraie première page sera rendue et stockée côté
// serveur. L'image générée reste locale (data URL JPEG compressée).
export const COVER_COLORS={vert:['#0c816d','#12b58f'],bleu:['#2761bd','#4b9be0'],violet:['#6052cd','#9a7fe0'],orange:['#c96a12','#f0a04b'],rose:['#c23a6b','#ef7fa5']}
export const MAX_COVER_DATA_URL=260000
export const isCoverImage=x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(x)&&x.length<=MAX_COVER_DATA_URL
export function autoCoverFor(fileName,productName='',color='vert'){
 const kind=detectFileKind(fileName)
 return {source:kind==='Images'?'image':'auto',format:FORMAT_BY_KIND[kind]||kind,
  title:txt(productName,90)||txt(String(fileName||'').replace(/\.[^.]+$/,''),90)||'Produit numérique',
  color:COVER_COLORS[color]?color:'vert',fileName:txt(fileName,160)}
}
export const clampExcerptPages=(n,totalPages=0)=>Math.max(1,Math.min(10,Math.floor(+n)||3,+totalPages>0?Math.floor(+totalPages):10))
// Nombre de pages réel déjà connu, où qu'il ait été stocké : extrait,
// couverture, ou métadonnées du fichier livré. Les produits créés avant le
// bornage peuvent n'avoir le total que sur le contenu fichier (la couverture
// affichait « PDF · 1 page » pendant que l'extrait annonçait 5 pages).
export function excerptTotalPages(digital){
 const d=digital||{}
 const candidates=[d.excerpt?.totalPages,d.coverPages,d.pages,
  ...(d.contents||[]).filter(c=>c.type==='file'&&c.name).map(c=>c.pages),
  ...(d.contents||[]).filter(c=>c.type==='file').map(c=>c.pages)]
 for(const x of candidates){const n=Math.floor(+x)||0;if(n>0)return n}
 return 0
}
export function normalizeExcerpt(excerpt,free=false,fallbackTotalPages=0){
 const e=excerpt||{}
 const totalPages=Math.max(0,Math.floor(+e.totalPages)||0)||Math.max(0,Math.floor(+fallbackTotalPages)||0)
 return {enabled:!free&&e.enabled!==false,pages:clampExcerptPages(e.pages,totalPages),totalPages,
  fileName:txt(e.fileName,160),fileSize:+e.fileSize||0,
  image:isCoverImage(e.image)?e.image:''}
}
// Libellé d'extrait côté client : aucun nombre de pages annoncé si le total
// réel du document est inconnu (ancien produit) — ne jamais promettre plus
// de pages que le document n'en contient.
export function excerptLabel(excerpt){
 if(!excerpt)return ''
 const total=Math.floor(+excerpt.totalPages)||0
 if(total>0||excerpt.pagesKnown){
  const pages=clampExcerptPages(excerpt.pages,total)
  return 'Extrait gratuit · '+plural(pages,'page','pages')
 }
 return 'Extrait gratuit'
}
// Plan du lecteur d'extrait, même logique que le résumé public : borné au
// document réel si le total est connu ; si le total est inconnu (ancien
// produit), aucun total inventé et au plus 1 page d'exemple étiquetée.
export function excerptReaderPlan(excerpt){
 const e=excerpt||{}
 const total=Math.floor(+e.totalPages)||0
 const known=total>0||!!e.pagesKnown
 return {known,totalPages:total,pages:known?clampExcerptPages(e.pages,total):1,example:!known}
}
// Extrait public : jamais le fichier complet, jamais de contenu privé.
export function publicExcerpt(product){
 if(!product?.digital||+product.price===0)return null
 const totalPages=excerptTotalPages(product.digital)
 const e=normalizeExcerpt(product.digital.excerpt,false,totalPages)
 if(!e.enabled)return null
 const file=(product.digital.contents||[]).find(c=>c.type==='file'&&c.name)
 const out={pages:excerptReaderPlan({...e,totalPages}).pages,totalPages,pagesKnown:totalPages>0,fileName:e.fileName||'',image:e.image||'',
  format:file?FORMAT_BY_KIND[detectFileKind(file.name)]||detectFileKind(file.name):formatFromContents(product.digital.contents,product.digital.template)}
 out.label=excerptLabel(out)
 return out
}
// Libellé d'accès sur la fiche : un produit gratuit ne parle pas de paiement.
// Un produit Studio fichier ne parle pas de « lien envoyé » : l'accès se fait
// dans « Mes fichiers », en cohérence avec la ligne de livraison affichée.
export function sendAttribute(price,send,digital){
 if(+price===0)return ['Accès','Automatique dès la commande gratuite']
 if(digital){
  const hasLicence=(digital.contents||[]).some(c=>c.type==='licence')
  if(digital.delivery==='manuelle')return ['Accès après paiement','Activation par la boutique']
  if(hasLicence)return ['Remise après paiement','Code individuel dans Mes fichiers']
  return ['Accès après paiement','Automatique dans Mes fichiers après paiement intégral confirmé']
 }
 return ['Remise après paiement',send||'Lien envoyé au client']
}
// Disponibilité affichée : « Illimitée » seulement si l'accès est réellement
// sans limite. Le quota stocké reste 'Illimitée' pour le suivi de stock
// (track()), mais l'affichage reflète durée/téléchargements du Studio.
export function availabilityAttribute(product){
 const d=product?.digital
 if(!d)return null
 if((d.contents||[]).some(c=>c.type==='licence'))return ['Disponibilité','Stock de licences']
 const days=+d.access?.days||0,downloads=+d.access?.downloads||0
 if(days||downloads){
  const parts=[]
  if(days)parts.push('accès '+plural(days,'jour','jours'))
  if(downloads)parts.push(plural(downloads,'téléchargement','téléchargements'))
  return ['Disponibilité','Accès limité : '+parts.join(' · ')]
 }
 return ['Disponibilité','Illimitée']
}
// Un fichier numérique s'achète en un exemplaire : quantité limitée à 1
// (les licences gardent la quantité, chaque exemplaire = une clé).
export function quantityLimit(product){
 if(product?.kind!=='Numérique')return 999
 const contents=product.digital?.contents||[]
 if(contents.some(c=>c.type==='licence'))return 999
 return 1
}
const MOBILE_MONEY=['MVola','Orange Money','Airtel Money']
export function preferredPaymentMethod(accounts,items){
 const list=accounts||[]
 const digital=(items||[]).some(l=>l.kind==='Numérique'||l.digital)
 if(digital){
  const mobile=list.find(a=>MOBILE_MONEY.includes(a.mode)&&a.number!==undefined||MOBILE_MONEY.includes(a.mode))
  if(mobile)return mobile.id
 }
 return list[0]?.id||''
}
export function pendingAccessMessage(order){
 const names=[...new Set((order?.lines||[]).map(l=>l.name).filter(Boolean))]
 const label=names.length?'« '+names.join(' · ')+' »':'votre achat numérique'
 return 'Votre achat '+label+' attend la confirmation du paiement par la boutique. Il apparaîtra ici dès le paiement intégral confirmé ; un acompte partiel ne donne pas encore accès.'
}
export const LINK_KINDS={
 drive:{label:'Lien Google Drive',protection:'Pratique, mais le client peut repartager le lien ; les permissions restent gérées dans Google Drive, pas dans TECHBOUTIQUE.',level:'Faible'},
 youtube:{label:'Vidéo YouTube',protection:'Une vidéo non répertoriée reste accessible à toute personne ayant le lien, qui peut être repartagé.',level:'Faible'},
 vimeo:{label:'Vidéo Vimeo',protection:'Même limite que YouTube, sauf réglages de confidentialité Vimeo (domaine autorisé, mot de passe).',level:'Faible à moyenne'},
 direct:{label:'Lien direct de fichier',protection:'Le lien mène directement au fichier hébergé ailleurs : toute personne ayant le lien peut le télécharger et le repartager.',level:'Faible'},
 groupe:{label:'Groupe / canal (Telegram, WhatsApp, Facebook)',protection:'Le lien d’invitation peut être repartagé ; vous devrez retirer manuellement les personnes non autorisées du groupe.',level:'Faible'},
 personnalise:{label:'Lien personnalisé',protection:'Lien de votre choix : TECHBOUTIQUE ne contrôle ni son accès ni son repartage.',level:'Variable'}
}
export function detectLinkKind(url){
 const u=String(url||'').toLowerCase()
 if(/drive\.google\.|docs\.google\./.test(u))return 'drive'
 if(/youtube\.com|youtu\.be/.test(u))return 'youtube'
 if(/vimeo\.com/.test(u))return 'vimeo'
 if(/t\.me\/|telegram|chat\.whatsapp\.com|facebook\.com\/groups/.test(u))return 'groupe'
 if(/\.(pdf|docx?|xlsx?|pptx?|mp4|mp3|zip)(\?|$)/.test(u))return 'direct'
 return 'personnalise'
}
export function moveContent(contents,id,dir){
 const list=[...(contents||[])],i=list.findIndex(c=>c.id===id),j=i+dir
 if(i<0||j<0||j>=list.length)return list
 ;[list[i],list[j]]=[list[j],list[i]]
 return list
}
const uid=()=>globalThis.crypto?.randomUUID?crypto.randomUUID():'id-'+Math.random().toString(36).slice(2)+Date.now().toString(36)
const txt=(x,n=200)=>String(x??'').trim().slice(0,n)

export function emptyContent(type){
 const base={id:uid(),type,title:'',visibility:'apres',version:1}
 if(type==='file')return {...base,name:'',size:0}
 if(type==='video')return {...base,url:'',linkKind:'youtube'}
 if(type==='link')return {...base,url:'',linkKind:'drive'}
 if(type==='licence')return {...base,keys:[]}
 if(type==='instructions')return {...base,text:''}
 return base
}
export function emptyDraft(templateId='fichier'){
 const t=TEMPLATES.find(x=>x.id===templateId)||TEMPLATES[0]
 return {
  template:t.id,name:'',cat:t.cat,description:'',cover:'vert',coverImage:'',coverSource:'',excerpt:{enabled:true,pages:3,totalPages:0,fileName:'',fileSize:0,image:''},sku:'',
  contents:t.contents.map(emptyContent),
  price:'',free:false,delivery:'automatique',
  access:{preset:'vie',days:null,downloads:null},
  versionPolicy:'nouvelle',visible:true
 }
}
export function draftFromProduct(p){
 if(p?.digital){
  const d=structuredClone(p.digital)
  return {...emptyDraft(d.template),...d,cover:d.cover||'vert',coverImage:isCoverImage(d.coverImage)?d.coverImage:'',coverSource:d.coverSource||'',excerpt:normalizeExcerpt(d.excerpt,+p.price===0,excerptTotalPages(d)),name:p.name,cat:p.cat,sku:p.sku||'',price:p.price,free:+p.price===0,visible:!!p.visible}
 }
 // Ancien produit numérique sans modèle Studio : on reconstruit un brouillon minimal.
 const format=p?.options?.format||''
 const template=format==='Clé de licence'?'licence':format==='Formation en ligne'||format==='Vidéo'?'formation':'fichier'
 const d=emptyDraft(template)
 return {...d,name:p?.name||'',cat:p?.cat||d.cat,sku:p?.sku||'',price:p?.price??'',free:+p?.price===0,visible:!!p?.visible,
  access:{preset:p?.duration?'perso':'vie',days:p?.duration||null,downloads:null}}
}
export function parseLicenceKeys(text,existing=[]){
 const seen=new Set(existing.map(k=>k.code.toLowerCase()))
 const out=[]
 for(const line of String(text||'').split(/[\n,;]+/)){
  const code=line.trim().slice(0,120)
  if(!code||seen.has(code.toLowerCase()))continue
  seen.add(code.toLowerCase())
  out.push({code,status:'disponible',orderId:null,assignedAt:null})
 }
 return out
}
export const licenceContents=contents=>(contents||[]).filter(c=>c.type==='licence')
export function licenceStock(contents){
 let total=0,available=0,assigned=0
 for(const c of licenceContents(contents))for(const k of c.keys||[]){
  total++
  if(k.status==='disponible')available++;else assigned++
 }
 return {total,available,assigned}
}
export function contentReady(c){
 if(!c)return false
 if(c.type==='file')return !!txt(c.name)
 if(c.type==='video'||c.type==='link')return /^https?:\/\/\S+\.\S+/.test(txt(c.url))
 if(c.type==='licence')return (c.keys||[]).some(k=>k.status==='disponible')
 if(c.type==='instructions')return !!txt(c.text)
 return false
}
// Contenus qui constituent la livraison (les instructions seules ne suffisent pas).
export const deliverableContents=contents=>(contents||[]).filter(c=>c.type!=='instructions'&&contentReady(c))

export function validateStudio(d){
 const contents=d.contents||[]
 const deliverable=deliverableContents(contents)
 const stock=licenceStock(contents)
 const hasLicence=licenceContents(contents).length>0
 const priceOk=d.free||(d.price!==''&&Number.isSafeInteger(+d.price)&&+d.price>=0)
 const accessOk=d.access?.preset!=='perso'||((!d.access.days||+d.access.days>0)&&(!d.access.downloads||+d.access.downloads>0))
 const checks=[
  {key:'presentation',label:'Présentation',ok:!!txt(d.name)&&!!txt(d.cat),detail:txt(d.name)&&txt(d.cat)?'Nom et catégorie renseignés':'Indiquez le nom et la catégorie du produit.'},
  {key:'contenu',label:'Contenu livré',ok:deliverable.length>0,detail:deliverable.length?plural(deliverable.length,'contenu prêt','contenus prêts')+' à livrer':'Ajoutez au moins un contenu prêt : fichier, vidéo, lien ou licences disponibles.'},
  ...(hasLicence?[{key:'licences',label:'Stock de licences',ok:stock.available>0,detail:stock.available?plural(stock.available,'clé disponible','clés disponibles')+' sur '+stock.total:'Aucune clé disponible : importez des clés, une par ligne.'}]:[]),
  {key:'prix',label:'Prix et accès',ok:priceOk&&accessOk,detail:!priceOk?'Indiquez un prix en ariary, ou cochez Gratuit (0 Ar).':!accessOk?'Vérifiez la durée d’accès et la limite de téléchargements.':d.free?'Gratuit · 0 Ar':'Prix en ariary renseigné'},
  {key:'publication',label:'Publication',ok:d.delivery!=='automatique'||deliverable.length>0,detail:d.delivery==='automatique'?(deliverable.length?'Livraison automatique possible':'Livraison automatique impossible sans contenu : ajoutez un contenu ou choisissez la livraison manuelle.'):'Livraison manuelle par la boutique'}
 ]
 const ready=checks.filter(c=>c.ok).length
 return {checks,ready,total:checks.length,canPublish:ready===checks.length,stock,deliverable:deliverable.length}
}

export function productPayload(d,existing={}){
 const t=TEMPLATES.find(x=>x.id===d.template)||TEMPLATES[0]
 const stock=licenceStock(d.contents)
 const hasLicence=licenceContents(d.contents).length>0
 return {
  ...existing,
  id:existing.id,name:txt(d.name,120),cat:txt(d.cat,80),kind:'Numérique',unit:'licence',
  sku:txt(d.sku,50),price:d.free?0:+d.price,qty:hasLicence?stock.available:0,
  visible:!!d.visible,freeLimit:d.free?1:existing.freeLimit||null,
  duration:d.access?.days?+d.access.days:null,
  options:{
   format:formatFromContents(d.contents,d.template),
   send:d.free?'Accès immédiat dès la commande gratuite':d.delivery==='automatique'?(hasLicence?'Code individuel':'Lien envoyé au client'):'Activation par la boutique',
   usage:existing.options?.usage||'Personnel',
   // Le stock réel est porté par les clés ; 'Illimitée' évite un double décompte
   // avec le stock générique tant que l'attribution serveur n'existe pas (phase 2).
   quota:'Illimitée'
  },
  digital:{
   template:d.template,description:txt(d.description,600),cover:COVER_COLORS[d.cover]?d.cover:'vert',coverImage:isCoverImage(d.coverImage)?d.coverImage:'',coverSource:['auto','image','custom'].includes(d.coverSource)?d.coverSource:'',excerpt:normalizeExcerpt(d.excerpt,d.free,excerptTotalPages(d)),
   contents:structuredClone(d.contents||[]),delivery:d.delivery,
   access:{preset:d.access?.preset||'vie',days:d.access?.days?+d.access.days:null,downloads:d.access?.downloads?+d.access.downloads:null},
   versionPolicy:d.versionPolicy||'nouvelle',
   contentVersion:existing.digital?.contentVersion||1
  }
 }
}

export function duplicateDraft(d){
 const copy=structuredClone(d)
 copy.name=(txt(d.name,110)||'Produit')+' (copie)'
 copy.sku=''
 // Les clés déjà attribuées ou en stock ne sont jamais dupliquées :
 // la copie repart sans clés, à réimporter par le vendeur.
 for(const c of copy.contents||[])if(c.type==='licence')c.keys=[]
 return copy
}

// Attribution des contenus à une commande payée intégralement (ou gratuite).
// Idempotent par commande : un second appel ne réattribue ni ne redécrémente.
// Retourne {grants, contents} ; contents est une copie à persister sur le produit.
export function grantContents(product,order,now=new Date()){
 const digital=product?.digital
 if(!digital||!order)return {grants:[],contents:digital?.contents||[]}
 const existing=(order.digitalGrants||[]).filter(g=>g.pid===product.id)
 if(existing.length)return {grants:existing,contents:digital.contents}
 const contents=structuredClone(digital.contents||[])
 const grants=[]
 const qty=Math.max(1,order.lines?.find(l=>l.pid===product.id)?.qty||1)
 for(const c of contents){
  if(!contentReady(c)&&c.type!=='licence')continue
  const grant={id:uid(),pid:product.id,contentId:c.id,type:c.type,title:c.title||CONTENT_TYPES[c.type]?.label||c.type,
   visibility:c.visibility||'apres',version:c.version||1,grantedAt:now.toISOString(),
   access:{...(digital.access||{})},downloadsUsed:0}
  if(c.type==='file'){grant.name=c.name;grant.size=c.size||0}
  if(c.type==='video'||c.type==='link'){grant.url=c.url;grant.linkKind=c.linkKind||detectLinkKind(c.url)}
  if(c.type==='instructions')grant.text=c.text
  if(c.type==='licence'){
   grant.licences=[]
   for(let i=0;i<qty;i++){
    const key=(c.keys||[]).find(k=>k.status==='disponible')
    if(!key)break
    key.status='attribuée';key.orderId=order.id;key.assignedAt=now.toISOString()
    grant.licences.push(key.code)
   }
   grant.licencePending=grant.licences.length<qty
  }
  grants.push(grant)
 }
 return {grants,contents}
}

export function accessState(grant,now=new Date()){
 if(!grant)return {active:false,reason:'Aucun accès'}
 const days=grant.access?.days,limit=grant.access?.downloads
 let expiresAt=null
 if(days){
  expiresAt=new Date(new Date(grant.grantedAt).getTime()+days*86400000)
  if(now>expiresAt)return {active:false,reason:'Accès expiré',expiresAt:expiresAt.toISOString(),downloadsLeft:limit==null?null:Math.max(0,limit-(grant.downloadsUsed||0))}
 }
 const downloadsLeft=limit==null?null:Math.max(0,limit-(grant.downloadsUsed||0))
 if(downloadsLeft===0)return {active:false,reason:'Limite de téléchargements atteinte',expiresAt:expiresAt?.toISOString()||null,downloadsLeft}
 return {active:true,expiresAt:expiresAt?.toISOString()||null,downloadsLeft}
}

// Résumé public d'un produit Studio : jamais de clé, d'URL ni d'instructions « après paiement ».
export function publicDigital(product){
 const d=product?.digital
 if(!d)return null
 const stock=licenceStock(d.contents)
 return {
  template:d.template,description:d.description||'',cover:d.cover||'vert',coverImage:isCoverImage(d.coverImage)?d.coverImage:'',coverSource:d.coverSource||'',excerpt:publicExcerpt(product),delivery:d.delivery,format:formatFromContents(d.contents,d.template),
  access:d.access,licenceAvailable:licenceContents(d.contents).length?stock.available:null,
  contents:(d.contents||[]).map(c=>({type:c.type,title:c.title||CONTENT_TYPES[c.type]?.label||c.type,visibility:c.visibility||'apres',...(c.type==='file'&&c.name?{fileKind:detectFileKind(c.name)}:{}),
   ...(c.visibility==='avant'&&c.type==='instructions'?{text:c.text}:{})}))
 }
}

export const draftKey=sid=>'tb.studioDraft.'+sid
export function serializeDraft(d){return JSON.stringify({v:1,savedAt:new Date().toISOString(),draft:d})}
export function parseDraft(raw){
 try{
  const x=JSON.parse(raw)
  if(x?.v!==1||!x.draft||!Array.isArray(x.draft.contents))return null
  return x
 }catch{return null}
}
