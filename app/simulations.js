import {discount} from './api/store/commerce.js'
// Sandbox data is built from explicit examples. No production seed or API calls.
import {apply,shop,view} from './api/store/engine.js'
import {ensure} from './api/store/retail.js'
import {defaults} from './api/store/catalogue.js'
import {today,plus,snapshot,publicError} from './api/store/office.js'
import {seedPlatform} from './superadmin-studio.js'
import {market,buyerAction} from './api/market/model.js'
import {grantContents,publicDigital,licenceStock,formatFromContents,displayCategory} from './digital-studio.js'
import {publicMode,modePlaceholder,colorHex,sizeLabel} from './mode-studio.js'
import {publicTechzone,techPlaceholder,buildActivations,orderNeedsTechzone,renewSubscription} from './techzone-studio.js'
import {publicLocation,rentPlaceholder,rentQuote,rentAvailability,unavailableDays,cancelQuote,addDays as rentAddDays} from './location-studio.js'
import {publicResto,restoPlaceholder,restoLinePrice,restoStageAfter,defaultSides,defaultExtras,defaultPortions} from './resto-studio.js'
const manager={userId:'demo_admin',email:'gestion@demo.invalid'}
const customer={userId:'demo_client',email:'mialy@demo.invalid'}
const key='tb.shops.v9'
// Version du catalogue/parcours de simulation. À incrémenter quand le
// catalogue démo change : les anciennes données locales sont migrées
// (voir migrateData) au lieu de masquer les corrections.
export const SIM_VERSION=9
const templates=[
 ['numerique','Kanto Digital','Antananarivo','Livres, fichiers, formations et licences numériques.'],
 ['location','Mada Location','Fianarantsoa','Location de véhicules, de matériel et de salles pour vos événements.'],
 ['mode','Mode boutique','Antsirabe','Vêtements, chaussures et accessoires mode : choisissez taille, pointure et couleur.'],
 ['techzone','TECHZONE','Fianarantsoa','Matériel, connexion Internet, installations et assistance.'],
 ['resto','Saveurs Mada','Fianarantsoa','Cuisine malgache maison : plats, menus, jus naturels, livraison ou retrait.']
]
export function makeData(){
 const d={simVersion:SIM_VERSION,rev:0,owner:'demo_platform',shops:[],requests:[],seen:[],ads:[],buyers:[{uid:customer.userId,profile:{name:'Mialy'}}]}
 const t=today(d)
 for(const [sid,title,town,description] of templates){
 const s=shop(manager.userId,title)
 Object.assign(s,{id:sid,town})
 d.shops.push(s)
 const b=ensure(s)
 Object.assign(b.settings,{description,delivery:sid==='numerique'?'Remise numérique après validation':'Retrait sur rendez-vous',prefix:sid.slice(0,3).toUpperCase()})
 s.contacts.push({id:'buyer',type:'Client',name:'Mialy Démo',phone:'—'},{id:'local',type:'Fournisseur local',name:'Partenaire démo',phone:'—'})
 b.accounts=['MVola','Orange Money','Airtel Money','Virement'].map((mode,i)=>({id:sid+i,mode,label:'Démo '+title,holder:title+' fictif',number:'TEST-'+sid.toUpperCase()+'-'+(i+1),active:true}))
 b.zones=[{id:'centre',label:'Centre-ville',amount:3000},{id:'autre',label:'Périphérie',amount:6000}]
 b.coupons=[{id:'demo',code:'DEMO10',percent:10,active:true,start:t,end:plus(t,365)}]
 const act=(op,data)=>apply(d,manager,{op,sid,...data,token:crypto.randomUUID()})
 const add=(name,kind,cat,price,qty,options={},extra={})=>{
 const sku=sid.slice(0,3).toUpperCase()+'-'+String(s.products.length+1).padStart(3,'0')
 act('product',{name,sku,kind,cat,unit:'unité',price,qty,visible:true,options:{...defaults(kind),...options},cost:Math.round(price*.58),...extra})
 return s.products.at(-1).id
 }
 if(sid==='numerique'){
 add('Créer sa première boutique','Numérique','Livres PDF',15000,0,{format:'PDF',send:'Envoi par e-mail'})
 add('Tableau de suivi des ventes','Numérique','Bureautique',25000,0,{format:'Archive ZIP',usage:'Commercial'})
 add('Photographie sur mobile','Numérique','Cours vidéo',45000,0,{format:'Formation en ligne',send:'Activation par la boutique'},{duration:90})
 add('Licence Studio Pro','Numérique','Logiciels',85000,12,{format:'Clé de licence',quota:'Stock de licences',send:'Code individuel',usage:'Commercial'},{duration:365,unit:'licence'})
 add('Bibliothèque de modèles','Abonnement','Abonnements',19000,0,{period:'Mensuelle',devices:2},{unit:'mois'})
 add('Atelier de création numérique','Ticket','Ateliers',35000,25,{event:'Atelier interactif',place:'En ligne',date:plus(t,21)},{unit:'billet'})
 }
 if(sid==='location'){
 // Tous les prix location sont de démonstration (demoPrice) et étiquetés
 // simulation côté client : Mpividy n'a pas donné de tarifs réels.
 const loc=(name,template,cat,price,unit,qty,z)=>{
  const id=add(name,'Location',cat,price,qty,
   {resource:{vehicule:'Véhicule',materiel:'Vidéoprojecteur',salle:'Salle',decoration:'Décoration'}[template],
    rate:unit==='heure'?'Heure':unit==='événement'?'Événement':'Jour',
    deposit:z.depositWaived?0:z.deposit,place:town,
    conditions:z.conditions||'Caution et état des lieux à la remise.',
    ...(template==='vehicule'?{seats:+String(z.specs?.[0]?.[1]||'5').replace(/\D/g,'')||5,driver:(z.specs||[]).find(([k])=>k==='Chauffeur')?.[1]||'Au choix'}:{}),
    ...(template==='materiel'?{lumens:3600,resolution:'1920 × 1080'}:{}),
    ...(template==='salle'?{capacity:+String(z.specs?.[0]?.[1]||'50').replace(/\D/g,'')||50}:{}),
    ...(template==='decoration'?{theme:'Ivoire et vert',items:'Lot de décoration',setup:'Inclus'}:{})},
   {unit})
  const prod=s.products.find(x=>x.id===id)
  prod.location={template,description:z.description||'',photos:[rentPlaceholder(name)],demoPrice:true,
   specs:z.specs||[],rateUnit:unit,priceDay:unit==='jour'?price:(z.priceDay||0),
   priceHour:unit==='heure'?price:(z.priceHour||0),priceEvent:unit==='événement'?price:0,
   discountDays:z.discountDays||0,discountPct:z.discountPct||0,
   deposit:z.depositWaived?0:z.deposit,depositWaived:!!z.depositWaived,
   depositTerms:z.depositTerms||'Caution remboursable à la restitution, après état des lieux.',
   acomptePct:z.acomptePct??30,deliveryFee:z.deliveryFee||0,
   deliveryZone:z.deliveryZone||town+' et environs',lateFee:z.lateFee||0,
   cancelDays:z.cancelDays??3,cancelRefundPct:z.cancelRefundPct??100,
   qty,blocks:z.blocks||[],leadDays:z.leadDays??1,minDuration:z.minDuration||1,
   maxDuration:z.maxDuration||30,
   requirements:{idDoc:true,licence:template==='vehicule',contract:true,etatLieux:true},
   conditions:z.conditions||''}
  return id
 }
 const citadine=loc('Voiture citadine','vehicule','Véhicules',80000,'jour',2,{deposit:300000,acomptePct:30,lateFee:20000,discountDays:5,discountPct:10,deliveryFee:10000,
  description:'Citadine économique pour vos déplacements en ville et aux alentours. Prix de démonstration en simulation.',
  specs:[['Places assises','5'],['Carburant','Essence'],['Boîte de vitesses','Manuelle'],['Climatisation','Oui'],['Chauffeur','Au choix'],['Kilométrage inclus','100 km par jour']],
  conditions:'Carburant à la charge du client, retour avec le même niveau. Permis de conduire et pièce d’identité requis.'})
 const minibus=loc('Minibus 15 places','vehicule','Véhicules',250000,'jour',1,{deposit:600000,acomptePct:40,lateFee:50000,deliveryFee:20000,
  description:'Minibus de cérémonie et de groupe, avec chauffeur. Prix de démonstration en simulation.',
  specs:[['Places assises','15'],['Carburant','Diesel'],['Boîte de vitesses','Manuelle'],['Climatisation','Oui'],['Chauffeur','Avec chauffeur'],['Kilométrage inclus','150 km par jour']],
  conditions:'Chauffeur inclus, carburant à la charge du client. Réservation au moins 2 jours avant.',
  leadDays:2,blocks:[{start:plus(t,14),end:plus(t,16),reason:'Maintenance'}]})
 const quatre=loc('4×4 tout-terrain','vehicule','Véhicules',220000,'jour',2,{deposit:500000,acomptePct:30,lateFee:40000,discountDays:7,discountPct:15,deliveryFee:20000,
  description:'4×4 pour les pistes et les longs trajets, avec chauffeur. Prix de démonstration en simulation.',
  specs:[['Places assises','7'],['Carburant','Diesel'],['Boîte de vitesses','Manuelle'],['Climatisation','Oui'],['Chauffeur','Avec chauffeur'],['Kilométrage inclus','100 km par jour']],
  conditions:'Carburant à la charge du client. Permis et pièce d’identité requis sans chauffeur.'})
 const projo=loc('Vidéoprojecteur HD','materiel','Matériel événementiel',65000,'jour',4,{deposit:150000,acomptePct:30,priceHour:15000,lateFee:15000,deliveryFee:5000,
  description:'Vidéoprojecteur HD pour formations, cultes et soirées. Prix de démonstration en simulation.',
  specs:[['Puissance / luminosité','3 600 lumens'],['Résolution / qualité','1920 × 1080'],['Accessoires fournis','Câble HDMI, housse et télécommande'],['Alimentation','Secteur 220 V']],
  conditions:'Écran non inclus, disponible en option via la messagerie.'})
 const sono=loc('Sono complète','materiel','Son et lumière',120000,'jour',2,{deposit:250000,acomptePct:40,lateFee:30000,deliveryFee:15000,
  description:'Sono complète pour mariage et événement : enceintes, table de mixage, micros. Prix de démonstration en simulation.',
  specs:[['Puissance / luminosité','2 × 500 W'],['Résolution / qualité','Son stéréo'],['Accessoires fournis','2 micros sans fil, câbles, pieds'],['Alimentation','Secteur 220 V']],
  conditions:'Installation et réglage par le technicien recommandés.'})
 const salle=loc('Salle Ravinala','salle','Salles',750000,'événement',1,{deposit:250000,acomptePct:50,cancelDays:7,lateFee:50000,deliveryFee:0,
  description:'Salle de réception pour mariage et grande fête. Prix de démonstration en simulation.',
  specs:[['Capacité (personnes)','150'],['Équipements inclus','Tables, chaises et espace traiteur'],['Horaires d’accès','De 8 h à 20 h'],['Parking','20 véhicules']],
  conditions:'Nettoyage à la charge du client ou en option. Caution restituée après état des lieux.'})
 const reunion=loc('Salle de réunion','salle','Salles',45000,'heure',1,{deposit:50000,acomptePct:50,lateFee:10000,minDuration:2,maxDuration:12,
  description:'Salle de réunion équipée, à l’heure. Prix de démonstration en simulation.',
  specs:[['Capacité (personnes)','25'],['Équipements inclus','Écran et tableau blanc'],['Horaires d’accès','De 7 h à 19 h'],['Parking','5 véhicules']],
  conditions:'Minimum 2 heures. Café en option via la messagerie.'})
 const deco=loc('Pack décoration mariage','decoration','Packs événement',350000,'événement',2,{deposit:100000,acomptePct:40,cancelDays:7,deliveryFee:20000,
  description:'Pack décoration mariage complet : arche, fleurs, voilages et centres de table. Prix de démonstration en simulation.',
  specs:[['Composition du lot','Arche, fleurs, voilages, 15 centres de table'],['Thème','Ivoire et vert'],['Montage','Inclus'],['Quantité par lot','Pour 150 invités']],
  conditions:'Montage et démontage inclus le jour de l’événement.'})
 const mobilier=loc('Tables et chaises (lot)','decoration','Mobilier événementiel',60000,'jour',10,{deposit:50000,acomptePct:30,lateFee:10000,deliveryFee:15000,
  description:'Lot de tables et chaises pour vos événements. Prix de démonstration en simulation.',
  specs:[['Composition du lot','5 tables et 50 chaises'],['Thème','Blanc'],['Montage','En option'],['Quantité par lot','50 places assises']],
  conditions:'Livraison et reprise selon la zone.'})
 add('Visite de la salle','Réservation','Rendez-vous',0,6,{place:'Salle Ravinala',slot:plus(t,7)+'T10:00',minutes:30,down:0},{unit:'place'})
 // Réservations de démonstration déjà confirmées : dates indisponibles
 // visibles au calendrier du client.
 b.rentals=[
  {id:'rent-demo-minibus',pid:minibus,name:'Minibus 15 places',order:null,user:'other_demo',person:'Fara Démo',
   start:plus(t,5),end:plus(t,7),qty:1,status:'Confirmée',total:750000,deposit:600000,acompte:300000,paid:750000,
   cancelDays:3,cancelRefundPct:100,lateFee:50000,created:t},
  {id:'rent-demo-salle',pid:salle,name:'Salle Ravinala',order:null,user:'other_demo',person:'Fara Démo',
   start:plus(t,12),end:plus(t,12),qty:1,status:'Confirmée',total:750000,deposit:250000,acompte:375000,paid:750000,
   cancelDays:7,cancelRefundPct:100,lateFee:50000,created:t},
  {id:'rent-demo-projo',pid:projo,name:'Vidéoprojecteur HD',order:null,user:'other_demo',person:'Fara Démo',
   start:plus(t,3),end:plus(t,4),qty:4,status:'Confirmée',total:520000,deposit:600000,acompte:156000,paid:520000,
   cancelDays:3,cancelRefundPct:100,lateFee:15000,created:t}
 ]
 }
 if(sid==='mode'){
 const modeAdd=(name,template,audience,cat,material,price,sizes,colors,stockFn,desc)=>{
  const family=template==='chaussures'?'Chaussures':'Vêtements'
  const mode={template,audience,description:desc,material,
   photos:[modePlaceholder(name,colorHex(colors[0]))],sizes,colors,lowStock:2,
   delivery:{zones:'Centre-ville 3 000 Ar · Périphérie 6 000 Ar',delay:'24 à 48 h',pickup:true,exchange:true}}
  for(const [i,size] of sizes.entries())for(const [j,color] of colors.entries()){
   const variant=color+' · '+sizeLabel(template,size)
   const id=add(name+' · '+variant,'Variantes',cat,price,stockFn(i,j),{family,material},
    {series:name,variant,unit:template==='chaussures'?'paire':'pièce',limit:2})
   const prod=s.products.find(x=>x.id===id);prod.mode=structuredClone(mode)
  }
 }
 modeAdd('Robe fleurie été','vetement','Femme','Robes','Viscose légère',65000,['S','M','L','XL'],['Rouge','Vert'],(i,j)=>i===1&&j===0?2:i===3&&j===1?0:4+i+j,'Robe fluide à fleurs, parfaite pour les journées ensoleillées. Échange de taille possible.')
 modeAdd('Chemise homme lin','vetement','Homme','Chemises','Lin',55000,['M','L','XL','XXL'],['Blanc','Marine'],(i,j)=>3+i,'Chemise en lin respirante, coupe droite.')
 modeAdd('Jean slim stretch','vetement','Mixte','Jeans','Denim stretch',72000,['S','M','L','XL'],['Marine','Noir'],(i,j)=>i===0&&j===1?0:5-i+j,'Jean slim confortable, légèrement élastique.')
 modeAdd('Polo Tsara','vetement','Homme','Polos','Coton',39000,['S','M','L'],['Marine','Blanc'],(i,j)=>3+2*i+j,'Polo coton brodé, classique du quotidien.')
 modeAdd('Baskets Tana','chaussures','Mixte','Baskets','Toile',89000,['38','39','40','41','42'],['Noir','Sable'],(i,j)=>i===2&&j===0?1:i===4?0:3+i,'Baskets toile légères, semelle confortable. Échange de pointure possible.')
 modeAdd('Sandales cuir','chaussures','Femme','Sandales','Cuir',48000,['36','37','38','39','40'],['Marron','Noir'],(i,j)=>2+i+j,'Sandales en cuir véritable, fabriquées à Madagascar.')
 modeAdd('Sac bandoulière','accessoire','Femme','Sacs','Similicuir',59000,['Unique'],['Noir','Beige','Rouge'],()=>6,'Sac bandoulière pratique, poche intérieure zippée.')
 add('T-shirt imprimé','Personnalisable','Impression',45000,0,{custom:'Taille, couleur, texte et motif',delay:3},{unit:'pièce'})
 add('Costume sur mesure','Sur commande','Cérémonie',250000,0,{origin:'Atelier local',delay:14,down:40},{unit:'pièce'})
 }
 if(sid==='techzone'){
 // Prix réels de Mpividy : pack 349 000 Ar, illimité 49 000 Ar (3 appareils)
 // et 65 000 Ar (5 appareils), routeur Tenda F3 65 000 Ar. Les autres prix
 // sont de démonstration (demoPrice) et étiquetés simulation côté client.
 const tz=(id,z)=>{const prod=s.products.find(x=>x.id===id);prod.techzone={delivery:{zones:'Centre-ville 3 000 Ar · Périphérie 6 000 Ar',delay:'24 à 48 h',pickup:true},lowStock:2,demoPrice:false,photos:[techPlaceholder(prod.name)],...z}}
 const cpe=add('Capteur KuWFi point à point 900 Mbps','Physique','Réseau',210000,12,{brand:'KuWFi',state:'Neuf'},{unit:'pièce',warranty:'6 mois'})
 tz(cpe,{template:'materiel',materielType:'Capteur / CPE',brand:'KuWFi',model:'',demoPrice:true,
  description:'Capteur KuWFi point à point 900 Mbps, 5,8 GHz, pour relier votre maison au réseau TECHZONE. Prix de démonstration en simulation.',
  specs:[['Débit','900 Mbps'],['Fréquence','5,8 GHz'],['Portée / liaison','Point à point longue distance'],['Alimentation','PoE']],
  warranty:'6 mois',warrantyTerms:'Garantie boutique 6 mois, hors surtension et mauvaise installation.'})
 const router=add('Routeur Tenda F3','Physique','Réseau',65000,15,{brand:'Tenda',model:'F3',state:'Neuf'},{unit:'pièce',warranty:'6 mois'})
 tz(router,{template:'materiel',materielType:'Routeur',brand:'Tenda',model:'F3',
  description:'Routeur Wi-Fi Tenda F3 pour partager la connexion dans la maison.',
  specs:[['Débit Wi-Fi','300 Mbps'],['Fréquence','2,4 GHz'],['Ports','4 ports LAN + 1 WAN']],
  warranty:'6 mois',warrantyTerms:'Garantie boutique 6 mois.'})
 const cable=add('Câble réseau RJ45','Physique','Câblage',1500,180,{state:'Neuf'},{unit:'m',limit:20})
 tz(cable,{template:'materiel',materielType:'Accessoire',brand:'',model:'RJ45 Cat 6',demoPrice:true,
  description:'Câble réseau RJ45 vendu au mètre. Prix de démonstration en simulation.',
  specs:[['Compatibilité','RJ45 Cat 6'],['Longueur / format','Au mètre']],warranty:'',warrantyTerms:''})
 const cam=add('Caméra 4 MP','Physique','Vidéosurveillance',100000,8,{state:'Neuf'},{unit:'pièce',warranty:'3 mois'})
 tz(cam,{template:'materiel',materielType:'Caméra',brand:'',model:'4 MP',demoPrice:true,
  description:'Caméra de surveillance 4 MP. Prix de démonstration en simulation.',
  specs:[['Résolution','4 MP'],['Vision nocturne','Infrarouge']],warranty:'3 mois',warrantyTerms:'Garantie boutique 3 mois.'})
 const ap=add('Point d’accès Wi-Fi','Physique','Réseau',85000,6,{state:'Neuf'},{unit:'pièce',warranty:'6 mois'})
 tz(ap,{template:'materiel',materielType:'Routeur',brand:'',model:'',demoPrice:true,
  description:'Point d’accès pour étendre le Wi-Fi dans une grande maison. Prix de démonstration en simulation.',
  specs:[['Débit Wi-Fi','1200 Mbps'],['Fréquence','2,4 et 5 GHz']],warranty:'6 mois',warrantyTerms:'Garantie boutique 6 mois.'})
 const sw=add('Switch réseau 8 ports','Physique','Réseau',45000,0,{state:'Neuf'},{unit:'pièce',warranty:'3 mois'})
 tz(sw,{template:'materiel',materielType:'Accessoire',brand:'',model:'8 ports',demoPrice:true,
  description:'Switch 8 ports pour brancher plusieurs appareils en câble. Prix de démonstration en simulation.',
  specs:[['Compatibilité','Ethernet 10/100/1000'],['Longueur / format','8 ports']],warranty:'3 mois',warrantyTerms:'Garantie boutique 3 mois.'})
 const eco=add('Internet illimité Écono','Abonnement','Internet',49000,0,{period:'30 jours',renew:'Sur demande',volume:'Illimité',devices:3},{unit:'mois'})
 tz(eco,{template:'abonnement',description:'Internet illimité Écono : jusqu’à 3 appareils, 30 jours.',
  volume:'Illimité',speed:'',devices:3,days:30,renew:'Sur demande',
  zones:'Fianarantsoa et environs',conditions:'Équipement TECHZONE requis (capteur + routeur). Couverture à vérifier avec la boutique avant activation.',
  activation:'automatique'})
 const prem=add('Internet illimité Premium','Abonnement','Internet',65000,0,{period:'30 jours',renew:'Sur demande',volume:'Illimité',devices:5},{unit:'mois'})
 tz(prem,{template:'abonnement',description:'Internet illimité Premium : jusqu’à 5 appareils, 30 jours.',
  volume:'Illimité',speed:'',devices:5,days:30,renew:'Sur demande',
  zones:'Fianarantsoa et environs',conditions:'Équipement TECHZONE requis (capteur + routeur). Couverture à vérifier avec la boutique avant activation.',
  activation:'automatique'})
 const install=add('Installation réseau','Service','Interventions',35000,0,{mode:'À domicile',minutes:120,place:town},{unit:'séance'})
 tz(install,{template:'service',description:'Installation et configuration du capteur, du routeur et du câble à domicile. Prix de démonstration en simulation ; offerte dans le Pack Connectivité.',
  mode:'À domicile',minutes:120,place:town+' et environs',install:true,demoPrice:true})
 const pack=add('Pack Connectivité','Pack','Packs',349000,0,{offer:'Installation gratuite incluse'},{unit:'pack',parts:[{pid:cpe,qty:1},{pid:router,qty:1},{pid:cable,qty:10},{pid:eco,qty:1},{pid:install,qty:1}]})
 tz(pack,{template:'pack',installFree:true,
  description:'Tout pour être connecté : capteur KuWFi point à point 900 Mbps, routeur Tenda F3, 10 m de câble RJ45, abonnement illimité Écono (30 jours) et installation gratuite.'})
 add('Recharge de 10 Go','Recharge','Internet',5000,0,{operator:'TECHZONE',credit:'10 Go',target:'Numéro de compte'},{unit:'forfait'})
 for(let devices of [3,5])b.plans.push({id:'plan'+devices,name:devices===3?'Écono':'Premium',devices,period:'30',volume:'Illimité',amount:devices===3?49000:65000})
 }
 if(sid==='resto'){
 // Tous les prix restauration sont de démonstration (demoPrice) et
 // étiquetés simulation côté client : Mpividy n'a pas donné de tarifs.
 const dish=(name,template,cat,price,portions,z={})=>{
  const id=add(name,template==='menu'?'Pack':'Physique',cat,price,portions,
   template==='menu'?{offer:'Menu complet'}:{brand:'Saveurs Mada',state:'Fait maison'},
   {unit:template==='menu'?'menu':'portion',...(z.parts?{parts:z.parts}:{})})
  const prod=s.products.find(x=>x.id===id)
  prod.resto={template,description:z.description||'',photos:[restoPlaceholder(name)],demoPrice:true,
   ingredients:z.ingredients||'',allergens:z.allergens||'',spice:z.spice||'Moyen',
   sides:z.sides??(template==='plat'||template==='snack'?defaultSides():[]),
   sideRequired:z.sideRequired??template==='plat',
   extras:z.extras??(template==='plat'||template==='snack'?defaultExtras():[]),
   cooking:!!z.cooking,portions:z.portions??[],
   components:z.components||[],price,promoPrice:z.promoPrice??null,
   portionsToday:portions,unavailableToday:!!z.unavailableToday,
   dishOfDay:!!z.dishOfDay,service:z.service||'Déjeuner et dîner',
   prepMinutes:z.prepMinutes||20,
   deliveryZones:'Centre-ville 3 000 Ar · Périphérie 6 000 Ar',
   pickup:true,advanceOrder:true}
  return id
 }
 const salade=dish('Salade de crudités','plat','Plats malgaches',6000,25,{spice:'Sans piment',sideRequired:false,sides:[],extras:defaultExtras().slice(0,2),
  description:'Crudités fraîches du marché, vinaigrette citron. Prix de démonstration en simulation.',
  ingredients:'Carotte, concombre, tomate, oignon, citron',allergens:'Aucun allergène majeur'})
 const romazava=dish('Romazava','plat','Plats malgaches',18000,30,{spice:'Moyen',dishOfDay:true,portions:defaultPortions(18000),
  description:'Le plat national : bœuf mijoté aux brèdes mafana, bouillon parfumé au gingembre. Prix de démonstration en simulation.',
  ingredients:'Bœuf, brèdes mafana, tomate, oignon, gingembre',allergens:'Aucun allergène majeur'})
 dish('Ravitoto','plat','Plats malgaches',16000,25,{spice:'Doux',
  description:'Feuilles de manioc pilées mijotées au porc, servies avec du riz. Prix de démonstration en simulation.',
  ingredients:'Feuilles de manioc, porc, lait de coco, ail',allergens:'Aucun allergène majeur'})
 dish("Vary amin'anana",'plat','Plats malgaches',12000,40,{spice:'Doux',service:'Déjeuner',
  description:'Riz mou aux brèdes et petits légumes, le petit-déjeuner et déjeuner des Hautes Terres. Prix de démonstration en simulation.',
  ingredients:'Riz, brèdes, carotte, haricot vert, viande hachée',allergens:'Aucun allergène majeur'})
 dish('Brochettes de zébu','snack','Snacks et grillades',10000,50,{spice:'Fort',cooking:true,sideRequired:false,
  description:'Brochettes de zébu grillées au feu de bois, marinade maison. Prix de démonstration en simulation.',
  ingredients:'Zébu, oignon, poivron, épices',allergens:'Aucun allergène majeur'})
 dish('Poulet rôti','plat','Grillades',22000,15,{spice:'Doux',cooking:true,portions:defaultPortions(22000),
  description:'Poulet fermier rôti aux herbes, peau dorée. Prix de démonstration en simulation.',
  ingredients:'Poulet fermier, ail, thym, citron',allergens:'Aucun allergène majeur'})
 dish('Poisson grillé','plat','Grillades',20000,0,{spice:'Moyen',cooking:true,unavailableToday:true,
  description:'Poisson du jour grillé entier. Rupture du jour en simulation. Prix de démonstration.',
  ingredients:'Poisson, citron, gingembre, herbes',allergens:'Poisson'})
 dish('Soupe chinoise','plat','Soupes',14000,20,{spice:'Doux',sideRequired:false,sides:[],
  description:'Soupe de nouilles au poulet et légumes, bouillon maison. Prix de démonstration en simulation.',
  ingredients:'Nouilles, poulet, chou, carotte, œuf',allergens:'Gluten, œuf'})
 const jus=dish('Jus naturel du jour','boisson','Jus et boissons',5000,60,{spice:'Sans piment',sideRequired:false,
  portions:[{id:'petit',label:'Petit verre',price:4000},{id:'normal',label:'Grand verre',price:5000}],
  extras:[{id:'sucre',label:'Sucre en plus',price:0},{id:'gingembre',label:'Gingembre frais',price:500}],
  description:'Jus de fruits frais pressés du matin, selon le marché. Prix de démonstration en simulation.',
  ingredients:'Fruits frais du jour, eau, sucre sur demande',allergens:'Aucun allergène majeur'})
 const mofo=dish('Mofo gasy','dessert','Douceurs malgaches',3000,80,{spice:'Sans piment',
  description:'Petits gâteaux de riz moelleux, cuits à la poêle en fonte. Prix de démonstration en simulation.',
  ingredients:'Farine de riz, sucre, lait de coco',allergens:'Aucun allergène majeur'})
 const menuParts=[{pid:salade,qty:1},{pid:romazava,qty:1},{pid:jus,qty:1},{pid:mofo,qty:1}]
 const menuNames={ [salade]:'Salade de crudités',[romazava]:'Romazava',[jus]:'Jus naturel du jour',[mofo]:'Mofo gasy'}
 const menuPrices={ [salade]:6000,[romazava]:18000,[jus]:5000,[mofo]:3000}
 dish('Menu du jour complet','menu','Menus du jour',26000,20,{dishOfDay:true,prepMinutes:30,
  parts:menuParts,
  components:menuParts.map((c,i)=>({pid:c.pid,name:menuNames[c.pid],price:menuPrices[c.pid],qty:1,
   role:['Entrée','Plat','Boisson','Dessert'][i]})),
  description:'Entrée + plat du jour + jus naturel + mofo gasy. Prix de démonstration en simulation.',
  ingredients:'Voir les composants du menu',allergens:'Selon les composants'})
 dish('Thé de bienvenue','boisson','Boissons chaudes',0,100,{spice:'Sans piment',sideRequired:false,extras:[],
  description:'Thé chaud offert avec tout repas sur place. Produit gratuit d’appel en simulation.',
  ingredients:'Thé, eau, sucre sur demande',allergens:'Aucun allergène majeur'})
 }
 const freebies={numerique:['Guide pour entreprendre','Numérique',{format:'PDF',send:'Envoi par e-mail'}],mode:['Emballage cadeau','Service',{mode:'Sur place',minutes:5}],techzone:['Diagnostic réseau','Service',{mode:'À distance',minutes:15}]}
 if(freebies[sid]){const [name,k,o]=freebies[sid];add(name,k,'Gratuit',0,0,o,{cost:0,freeLimit:1})}
 if(sid==='techzone'){const diag=s.products.find(x=>x.name==='Diagnostic réseau');if(diag)diag.techzone={template:'service',description:'Diagnostic réseau gratuit à distance (simulation).',photos:[techPlaceholder(diag.name)],demoPrice:false,delivery:{zones:'',delay:'',pickup:false},lowStock:0,mode:'À distance',minutes:15,place:'À distance',install:false}}
 s.members.push({email:'lova.'+sid+'@demo.invalid',role:'Vendeuse',name:'Lova',schedule:'Lun. au ven. · 8 h à 17 h',commission:2,extras:['Devis'],uid:'lova-'+sid})
 b.teamChat=[{id:crypto.randomUUID(),mail:s.members[0].email,admin:false,at:new Date().toISOString(),msg:'Bonjour, je suis disponible pour traiter les commandes.'}]
 if(sid==='numerique'){
 b.documents={}
 for(const p of s.products.filter(x=>x.kind==='Numérique'))b.documents[p.id]=['Guide pratique.txt','Budget.csv','Checklist.txt'].map((name,i)=>({name,key:'example'+i,size:0}))
 const seedDigital=(name,template,contents,access={preset:'vie',days:null,downloads:null})=>{
  const prod=s.products.find(x=>x.name===name);if(!prod)return
  prod.digital={template,description:'Produit de démonstration Kanto Digital.',cover:'vert',contents,delivery:'automatique',access,versionPolicy:'nouvelle',contentVersion:1}
 }
 const file=(title,name)=>({id:'seed-'+name,type:'file',title,visibility:'apres',version:1,name,size:0})
 const instr=text=>({id:'seed-instr-'+text.length,type:'instructions',title:'Instructions',visibility:'apres',version:1,text})
 seedDigital('Créer sa première boutique','fichier',[file('Guide pratique','Guide pratique.txt'),instr('Lisez le guide, puis remplissez le budget fourni.')])
 seedDigital('Photographie sur mobile','formation',[
  {id:'seed-video',type:'video',title:'Cours vidéo complet',visibility:'apres',version:1,url:'https://example.invalid/formation-photo'},
  instr('Regardez les modules dans l’ordre, puis faites les exercices.')],{preset:'perso',days:90,downloads:null})
 seedDigital('Licence Studio Pro','licence',[
  {id:'seed-licences',type:'licence',title:'Licence Studio Pro',visibility:'apres',version:1,
   keys:Array.from({length:12},(_,i)=>({code:'DEMO-STUDIO-'+String(i+1).padStart(4,'0'),status:'disponible',orderId:null,assignedAt:null}))},
  instr('Saisissez votre clé dans Studio Pro, menu Activation.')],{preset:'perso',days:365,downloads:null})
 seedDigital('Guide pour entreprendre','fichier',[file('Guide gratuit','Guide pratique.txt'),instr('Bonne lecture, et bon lancement !')])
 }
 if(sid==='techzone')b.inbox=[{id:crypto.randomUUID(),from:'Boutique',user:customer.userId,email:customer.email,at:new Date().toISOString(),kind:'Proposition',msg:'Bonjour Mialy, voici les deux caméras demandées. Retrait possible à Fianarantsoa.',pid:s.products.find(x=>x.name.includes('Caméra')).id,qty:2}]
 b.categories=[...new Set(s.products.map(x=>x.cat))].map((name,i)=>({id:'cat'+i,name,parent:'',attributes:''}))
 act('open',{amount:50000})
 const p=s.products[0]
 act('sale',{name:'Rija Démo',pay:'Espèces',lines:[{pid:p.id,qty:1,price:p.price}]})
 if(sid==='location'){Object.assign(b.jobs[0],{until:plus(t,2),status:'En cours',note:'Retour prévu dans deux jours'})}
 const q=s.products[1]
 apply(d,{userId:'other_demo',email:'fara@demo.invalid'},{token:crypto.randomUUID(),op:'order',sid,checkout:[{sid,method:sid+'0'}],note:'Commande fictive de Fara',lines:[{sid,pid:q.id,qty:1}]})
 if(s.orders[0].total){const o=s.orders[0];buyerAction(d,{userId:'other_demo',email:'fara@demo.invalid'},{op:'proof',sid,id:o.id,method:sid+'0',amount:o.total,ref:'DEMO'+sid,date:t+'T09:15',token:crypto.randomUUID()})}
 }
 // Plateforme Superadmin de démonstration : métadonnées des 5
 // boutiques, une boutique suspendue, abonnements, paiements,
 // publicités, tickets et demandes fictifs. Aucun interne boutique.
 seedPlatform(d)
 return d
}
// --- Studio produit numérique (simulation) ---
function attachDigital(s,a){
 if(!a?.digital)return
 const prod=a.id?s.products.find(x=>x.id===a.id):s.products.find(x=>x.name===a.name)
 if(!prod)return
 prod.digital=structuredClone(a.digital)
 prod.qty=licenceStock(prod.digital.contents).available||prod.qty||0
 // Les contenus fichier alimentent la bibliothèque existante (documents fictifs).
 const b=ensure(s);b.documents??={}
 const files=(prod.digital.contents||[]).filter(c=>c.type==='file'&&c.name)
 if(files.length)b.documents[prod.id]=files.map((c,i)=>({name:c.name,key:'studio-'+prod.id+'-'+c.id,size:c.size||0}))
}
function attachMode(s,a){
 if(!a?.mode)return
 for(const prod of s.products.filter(x=>x.series===a.series&&x.kind==='Variantes'))
  prod.mode=structuredClone(a.mode)
}
function attachTechzone(s,a){
 if(!a?.techzone)return
 const prod=a.id?s.products.find(x=>x.id===a.id):s.products.find(x=>x.name===a.name)
 if(prod)prod.techzone=structuredClone(a.techzone)
}
function attachLocation(s,a){
 if(!a?.location)return
 const prod=a.id?s.products.find(x=>x.id===a.id):s.products.find(x=>x.name===a.name)
 if(prod)prod.location=structuredClone(a.location)
}
function attachResto(s,a){
 if(!a?.resto)return
 const prod=a.id?s.products.find(x=>x.id===a.id):s.products.find(x=>x.name===a.name)
 if(prod)prod.resto=structuredClone(a.resto)
}
// Cuisine Saveurs Mada (simulation) : la préparation ne démarre
// qu'après paiement intégral confirmé. Un acompte partiel ou une
// simple preuve client laissent la commande en attente, sans
// préparation. Idempotent.
function settleResto(d){
 for(const s of d.shops)for(const o of s.orders){
  const hasResto=o.resto||(o.lines||[]).some(l=>s.products.find(p=>p.id===l.pid)?.resto)
  if(!hasResto)continue
  o.resto??={stage:'En attente de paiement',fulfillment:o.zone&&o.zone!=='Retrait ou remise directe'?'livraison':'retrait',
   wantedTime:'',prepMinutes:20,note:'',lines:(o.lines||[]).map(l=>({pid:l.pid,name:l.name,qty:l.qty,options:'',note:'',unitPrice:l.price,total:l.qty*l.price}))}
  if(o.refunded||o.status==='Annulée'){o.resto.stage='Annulée';continue}
  if(o.status==='Livrée'&&o.resto.stage!=='Terminée'&&!o.resto.stockTaken){
   // Remise validée par le chemin classique : stock déjà pris par
   // le reçu du moteur, ne pas décrémenter une deuxième fois.
   o.resto.stage='Terminée';o.resto.stockTaken=true;o.hold={}
  }
  const paidFull=o.total===0||o.paid>=o.total
  if(paidFull&&o.resto.stage==='En attente de paiement'){
   o.resto.stage='En préparation';o.stage='Préparation';o.delivery='Non préparée'
  }
  if(!paidFull&&o.resto.stage==='En préparation'&&!o.resto.advanced){
   o.resto.stage='En attente de paiement'
  }
  // Un seul suivi faisant foi : les champs génériques suivent
  // l'étape cuisine, jamais l'inverse.
  const sync={ 'En attente de paiement':['Nouvelle','Non préparée'],
   'En préparation':['Préparation','Non préparée'],'Prête':['Préparation','Prête'],
   'En livraison':['Livraison','Expédiée'],'À retirer':['Livraison','Prête'],
   'Terminée':['Terminée',o.resto.fulfillment==='livraison'?'Livrée':'Retirée']}[o.resto.stage]
  if(sync){o.stage=sync[0];o.delivery=sync[1]
   if(o.resto.stage==='Terminée'){o.status='Livrée';o.expires=null}}
  // Commande terminée : portions décrémentées une seule fois
  // (le moteur ne le fait qu'à la remise classique), réservation libérée.
  if(o.resto.stage==='Terminée'&&!o.resto.stockTaken){
   o.resto.stockTaken=true;o.hold={}
   for(const l of o.resto.lines||[]){
    const prod=s.products.find(p=>p.id===l.pid);if(!prod)continue
    prod.qty=Math.max(0,(prod.qty||0)-l.qty)
    for(const c of prod.parts||[]){
     const child=s.products.find(p=>p.id===c.pid)
     if(child)child.qty=Math.max(0,(child.qty||0)-c.qty*l.qty)
    }
   }
  }
 }
}
// Réservations Mada Location (simulation) : créées dès la commande,
// « En attente de confirmation » tant que le paiement intégral n'est
// pas confirmé par la boutique (un acompte ou une preuve ne bloque
// pas définitivement les dates), « Confirmée » après paiement
// intégral. Idempotent.
// Déduplication des réservations d'essai identiques (anciennes données :
// même commande/bien/dates/statut créées plusieurs fois). Les vraies
// réservations distinctes (dates, client ou commande différents) restent.
export function dedupeRentals(d){
 for(const s of d.shops){
  const b=ensure(s);if(!Array.isArray(b.rentals))continue
  const seen=new Map(),out=[]
  const norm=x=>String(x||'').trim().toLowerCase()
  for(const r of b.rentals){
   // Anciennes données : la même réservation a pu être réécrite avec
   // un pid, un total ou une caution différents. On fusionne quand
   // bien/client/dates/statut coïncident ET que la commande est la
   // même ou absente d'un côté ; deux commandes distinctes restent
   // deux réservations distinctes. Index par clé de base : linéaire
   // même avec des milliers de réservations accumulées (l'ancien
   // balayage de toute la table à chaque élément était quadratique).
   const base=[norm(r.name),norm(r.person||r.user),r.start,r.end,
    String(r.status||'').startsWith('En attente')?'En attente':r.status,r.qty||1].join('~')
   const bucket=seen.get(base)||[]
   let cur=null
   for(const v of bucket)if(!v.order||!r.order||v.order===r.order){cur=v;break}
   if(!cur){bucket.push(r);seen.set(base,bucket);out.push(r)}
   else if((r.paid||0)>(cur.paid||0)||(!cur.order&&r.order)){Object.assign(cur,structuredClone(r))}
  }
  b.rentals=out
 }
 return d
}
function settleLocation(d){
 dedupeRentals(d)
 for(const s of d.shops)for(const r of ensure(s).rentals||[]){
  if(r.refund!=null)r.refund=Math.min(r.refund,r.paid||0)
  if(r.start&&r.end)r.duration=Math.max(1,Math.round((Date.parse(r.end)-Date.parse(r.start))/86400000)+1)
 }
 for(const s of d.shops){
  const b=ensure(s);b.rentals??=[]
  for(const o of s.orders){
   const lines=(o.lines||[]).filter(l=>s.products.find(p=>p.id===l.pid)?.location)
   if(!lines.length)continue
   const paidFull=o.total===0||o.paid>=o.total
   for(const l of lines){
    const prod=s.products.find(p=>p.id===l.pid),z=prod.location
    const id='rent-'+o.id+'-'+l.pid
    let r=b.rentals.find(x=>x.id===id)
    const booking=(o.bookings||[]).find(x=>x.pid===l.pid)
    if(!r){
     r={id,pid:l.pid,name:prod.name,order:o.id,user:o.user,person:o.user===customer.userId?'Mialy Démo':'Fara Démo',
      start:booking?.start||today(d),end:booking?.end||booking?.start||today(d),
      qty:l.qty,status:'En attente de confirmation',
      total:booking?.total??Math.round(l.qty*l.price),deposit:booking?.deposit??(z.depositWaived?0:(z.deposit||0)*l.qty),
      acompte:booking?.acompte??Math.round(Math.round(l.qty*l.price)*(z.acomptePct??30)/100),acomptePct:z.acomptePct??30,
      paid:0,cancelDays:z.cancelDays??3,cancelRefundPct:z.cancelRefundPct??100,
      lateFee:z.lateFee||0,requirements:structuredClone(z.requirements||{}),
      depositTerms:z.depositTerms||'',created:today(d)}
     b.rentals.unshift(r)
    }
    r.paid=lines.length===1?o.paid:Math.min(r.total,Math.round(o.paid*(r.total/Math.max(1,o.total))))
    // Anciennes annulations : remboursement affiché jamais supérieur
    // au réellement payé, durée recalculée depuis les dates.
    if(r.refund!=null)r.refund=Math.min(r.refund,r.paid||0)
    if(r.start&&r.end)r.duration=Math.max(1,Math.round((Date.parse(r.end)-Date.parse(r.start))/86400000)+1)
    // Libellé de ligne recalculé après prolongation/annulation :
    // « 4 × 1 jour » et prix aligné sur le total de la réservation,
    // jamais l'ancien « 3 × 1 jour » d'avant prolongation.
    if(r.duration&&l.name.includes('·')){
     const unit=prod.location?.rateUnit||prod.unit||'jour'
     l.name=l.name.replace(/·.*$/,'· '+r.duration+' × 1 '+unit)
     if(lines.length===1&&r.total)l.price=Math.round(r.total/Math.max(1,l.qty))
    }
    if(o.refunded||o.status==='Annulée'){if(r.status!=='Annulée')r.status='Annulée'}
    else if(r.status!=='Annulée')
     // Une réservation déjà confirmée le reste même si une prolongation
     // crée un reste à régler : les dates restent bloquées, le dû s'affiche.
     r.status=paidFull||['Confirmée','En cours'].includes(r.status)?(r.status==='En cours'?'En cours':'Confirmée'):'En attente de confirmation'
   }
  }
 }
}
function rentalBookings(s,pid,exceptId){
 return (ensure(s).rentals||[]).filter(r=>r.pid===pid&&r.id!==exceptId)
}
// Activation TECHZONE (simulation) : abonnement actif et installation à
// planifier uniquement après paiement intégral confirmé. Un acompte
// partiel ou une simple preuve client ne créent rien. Idempotent.
function settleTechzone(d){
 for(const s of d.shops)for(const o of s.orders){
  if(o.refunded||o.techzoneSettled)continue
  if(!orderNeedsTechzone(o,s.products))continue
  const paidFull=o.total===0||o.paid>=o.total
  if(!paidFull)continue
  const b=ensure(s);b.subscriptions??=[];b.installs??=[];b.plans??=[]
  const {subs,installs}=buildActivations(o,s.products,today(d))
  o.techzoneSubs=subs.map((sub,i)=>({id:'sub-'+o.id+'-'+i,...sub}))
  o.techzoneInstalls=installs.map((inst,i)=>({id:'inst-'+o.id+'-'+i,...inst}))
  for(const sub of o.techzoneSubs){
   if(b.subscriptions.some(x=>x.subId===sub.id))continue
   let plan=b.plans.find(x=>x.devices===sub.devices&&x.amount>0)
   if(!plan){plan={id:'plan-sim-'+sub.devices,name:sub.name,devices:sub.devices,period:String(sub.days),volume:sub.volume,amount:0};b.plans.push(plan)}
   b.subscriptions.unshift({id:crypto.randomUUID(),date:today(d),agent:'simulation',plan:plan.id,
    name:sub.name,person:'Mialy Démo',start:sub.start,end:sub.end,equipment:'',
    status:sub.status==='Actif'?'Actif':'Suspendu',order:o.id,subId:sub.id})
  }
  for(const inst of o.techzoneInstalls){
   if(b.installs.some(x=>x.installId===inst.id))continue
   const cable=s.products.find(x=>x.unit==='m')
   b.installs.unshift({id:crypto.randomUUID(),date:today(d),agent:'',sale:null,
    name:'Mialy Démo',pid:cable?.id||inst.pid,included:inst.via?10:0,
    scheduled:today(d),note:'Installation '+(inst.free?'gratuite (pack) ':'')+'à planifier : créneau choisi par le client (simulation).',
    status:'À planifier',order:o.id,installId:inst.id})
  }
  o.techzoneSettled=true
  b.inbox??=[]
  if((subs.length||installs.length)&&!b.inbox.some(m=>m.order===o.id&&m.kind==='Abonnement'))
   b.inbox.push({id:crypto.randomUUID(),user:o.user,email:o.email,from:'Boutique',kind:'Abonnement',order:o.id,at:new Date().toISOString(),
    msg:'Paiement confirmé : votre abonnement TECHZONE est actif dans « Mes abonnements » et l’installation est à planifier (simulation).'})
 }
}
function settleDigital(d){
 for(const s of d.shops)for(const o of s.orders){
  if(o.refunded||o.digitalSettled)continue
  const paidFull=o.total===0||o.paid>=o.total
  if(!paidFull)continue
  const digitalLines=o.lines.filter(l=>s.products.find(p=>p.id===l.pid)?.digital)
  if(!digitalLines.length)continue
  o.digitalGrants??=[]
  for(const l of digitalLines){
   const prod=s.products.find(p=>p.id===l.pid)
   if(o.digitalGrants.some(g=>g.pid===prod.id))continue
   const {grants,contents}=grantContents(prod,o)
   prod.digital.contents=contents
   prod.qty=licenceStock(contents).available
   o.digitalGrants.push(...grants)
  }
  o.digitalSettled=true
  if(o.lines.every(l=>s.products.find(p=>p.id===l.pid)?.digital)){
   o.status='Livrée';o.delivery='Fichiers disponibles';o.stage='Terminée';o.expires=null
  }
  const b=ensure(s);b.inbox??=[]
  if(!b.inbox.some(m=>m.order===o.id&&m.kind==='Fichiers'))
   b.inbox.push({id:crypto.randomUUID(),user:o.user,email:o.email,from:'Boutique',kind:'Fichiers',order:o.id,at:new Date().toISOString(),msg:'Votre achat numérique est disponible dans Mes fichiers (simulation).'})
 }
}
function enrichClient(d,payload){
 for(const item of payload.catalog){
  const s=d.shops.find(x=>x.id===item.sid),prod=s?.products.find(p=>p.id===item.id)
  if(prod?.digital){
   item.digital=publicDigital(prod)
   item.cat=displayCategory(prod)
   const fmt=formatFromContents(prod.digital.contents,prod.digital.template)
   item.attributes=(item.attributes||[]).map(([k,v])=>k==='Format ou support'?[k,fmt]:[k,v])
   if(!(item.attributes||[]).some(([k])=>k==='Format ou support'))item.attributes=[...(item.attributes||[]),['Format ou support',fmt]]
   if(item.digital.licenceAvailable===0&&!(prod.digital.contents||[]).some(c=>c.type!=='licence'&&c.type!=='instructions'))item.inStock=false
  }
  if(prod?.mode){item.mode=publicMode(prod);item.stock=prod.qty;item.name=prod.series||item.name}
  if(prod?.techzone)item.techzone=publicTechzone(prod,s)
  if(prod?.resto){item.resto=publicResto(prod,s)
   item.inStock=!item.resto.unavailableToday&&item.resto.remaining>0}
  if(prod?.location){item.location=publicLocation(prod,s)
   const freeDays=60-unavailableDays(prod.location,item.location.bookings,today(d),60).length
   item.locationFreeDays=freeDays
   item.inStock=(prod.location.qty??prod.qty)>0&&freeDays>0}
 }
 for(const o of payload.orders){
  const s=d.shops.find(x=>x.id===o.sid),real=s?.orders.find(x=>x.id===o.id)
  if(real?.digitalGrants?.length&&!real.refunded)o.digitalGrants=structuredClone(real.digitalGrants)
  o.digitalPending=!!real&&!real.refunded&&real.lines.some(l=>s.products.find(p=>p.id===l.pid)?.digital)&&!real.digitalSettled
  if(real&&!real.refunded){
   if(real.techzoneSubs?.length)o.techzoneSubs=structuredClone(real.techzoneSubs)
   if(real.techzoneInstalls?.length)o.techzoneInstalls=structuredClone(real.techzoneInstalls)
   o.techzonePending=orderNeedsTechzone(real,s.products)&&!real.techzoneSettled
  }
  if(real){
   const rentals=(ensure(s).rentals||[]).filter(r=>r.order===real.id)
   if(rentals.length)o.locationRentals=structuredClone(rentals)
   o.locationPending=rentals.some(r=>r.status==='En attente de confirmation')
   if(real.resto){o.resto=structuredClone(real.resto)
    o.restoPending=real.resto.stage==='En attente de paiement'}
  }
 }
 return payload
}

let memory,memoryDirty=false,lastPersistError=null
// Cache d'ouverture : si les deux clés locales n'ont pas changé
// depuis la dernière lecture (même onglet, vérification périodique),
// ne pas re-parser/re-fusionner plusieurs Mo à chaque appel. Un
// autre onglet qui écrit change les chaînes : le cache est invalidé.
let cacheCatalogRaw=null,cacheOrdersRaw=null
export const persistError=()=>lastPersistError
const STORAGE_FULL='Stockage du téléphone plein : impossible d’enregistrer. Libérez de l’espace ou réinitialisez les essais, puis réessayez. Rien n’a été enregistré.'
// Architecture de stockage de la simulation, séparée en deux clés :
// - tb.sim.orders.v1 : commandes, abonnements, installations, messages
//   d'essai. Petite, sans photo, écrite et relue en premier. Un ancien
//   onglet qui réécrit le catalogue ne peut pas l'effacer.
// - tb.shops.v9 : catalogue et gestion, régénérable, sans commandes,
//   sans visuels démo (régénérés à la lecture), photos utilisateur
//   plafonnées. Son échec d'écriture ne perd jamais une commande.
const ordersKey='tb.sim.orders.v1'
const PHOTO_BUDGET=150000,PHOTO_MAX=90000
function extractOrders(d){
 const shops={}
 for(const s of d.shops){const b=ensure(s)
  shops[s.id]={orders:s.orders||[],subscriptions:b.subscriptions||[],
   installs:b.installs||[],inbox:b.inbox||[],rentals:b.rentals||[]}}
 return {v:1,rev:d.rev||0,simVersion:d.simVersion||SIM_VERSION,shops,
  buyers:d.buyers||[],requests:d.requests||[],seen:d.seen||[]}
}
function readOrders(){
 try{const raw=localStorage.getItem(ordersKey);if(!raw)return null
  const p=JSON.parse(raw)
  return p&&p.shops&&typeof p.shops==='object'?p:null}catch{return null}
}
function applyOrders(d,payload){
 if(!payload)return d
 return mergeOrdersInto(d,{shops:Object.entries(payload.shops).map(([id,v])=>({
  id,orders:v.orders||[],biz:{subscriptions:v.subscriptions||[],
  installs:v.installs||[],inbox:v.inbox||[],rentals:v.rentals||[]}})),
  buyers:payload.buyers,requests:payload.requests,seen:payload.seen})
}
function stripCatalog(d){
 // Copie allégée avant clonage : commandes, messages et abonnements
 // vivent dans la clé dédiée, inutile de les cloner pour les jeter
 // (plusieurs Mo copiés à chaque écriture avec anciennes données).
 const light={...d,shops:d.shops.map(s=>({...s,orders:[],
  biz:s.biz?{...s.biz,subscriptions:[],installs:[],inbox:[],rentals:[]}:s.biz}))}
 const copy=structuredClone(light)
 let budget=PHOTO_BUDGET
 const seenSeries=new Set()
 const keepPhoto=x=>{
  if(typeof x!=='string')return false
  if(x.startsWith('data:image/svg'))return false // visuel démo régénérable
  if(x.length>PHOTO_MAX||x.length>budget)return false
  budget-=x.length;return true}
 for(const s of copy.shops){
  s.orders=[]
  const b=ensure(s);b.subscriptions=[];b.installs=[];b.inbox=[];b.rentals=[]
  for(const p of s.products){
   for(const z of [p.mode,p.techzone,p.location,p.resto])if(z?.photos){
    const k=s.id+'~'+(p.series||p.name)
    if(p.mode&&seenSeries.has(k))z.photos=[]
    else{z.photos=z.photos.filter(keepPhoto);if(p.mode)seenSeries.add(k)}}
   if(p.digital){
    if(p.digital.coverImage&&!keepPhoto(p.digital.coverImage))p.digital.coverImage=''
    if(p.digital.excerpt?.image&&!keepPhoto(p.digital.excerpt.image))p.digital.excerpt.image=''
   }
  }
 }
 return copy
}
function restorePruned(d){
 for(const s of d.shops){
  const bySeries=new Map()
  for(const p of s.products)if(p.mode?.photos?.length&&!bySeries.has(p.series))bySeries.set(p.series,p.mode.photos)
  for(const p of s.products){
   if(p.mode&&!p.mode.photos?.length)
    p.mode.photos=bySeries.has(p.series)?[...bySeries.get(p.series)]
     :[modePlaceholder(p.series||p.name,colorHex(p.mode.colors?.[0]))]
   if(p.techzone&&!p.techzone.photos?.length)p.techzone.photos=[techPlaceholder(p.name)]
   if(p.location&&!p.location.photos?.length)p.location.photos=[rentPlaceholder(p.name)]
   if(p.resto&&!p.resto.photos?.length)p.resto.photos=[restoPlaceholder(p.name)]
  }
 }
 return d
}
// Fusion anti-écrasement : une copie périmée (autre onglet, ancienne
// version du code encore ouverte, actualisation) ne doit jamais faire
// disparaître une commande, un abonnement, une installation ou un
// message déjà créés. Fusion par identifiant, version la plus avancée.
// Version la plus avancée d'une commande : paiement, puis étape
// cuisine (une commande Terminée ne doit jamais être remplacée par
// une copie périmée « À retirer », sinon les portions seraient
// décrémentées à chaque clic), puis horodatage.
const RESTO_RANK={'En attente de paiement':0,'En préparation':1,'Prête':2,'En livraison':3,'À retirer':3,'Terminée':4,'Annulée':5}
function orderScore(o){return [o.paid||0,RESTO_RANK[o.resto?.stage]??-1,
 o.resto?.stockTaken?1:0,o.status==='Livrée'?1:0,String(o.changed||''),JSON.stringify(o).length]}
function mergeOrdersInto(d,other){
 if(!other?.shops)return d
 // Fusion linéaire par index (Map) : l'ancienne recherche linéaire
 // par élément rendait l'ouverture quadratique avec des milliers de
 // commandes/messages accumulés dans le navigateur d'essai.
 for(const shopOther of other.shops){
  const shop=d.shops.find(x=>x.id===shopOther.id);if(!shop)continue
  shop.orders??=[]
  const byId=new Map()
  for(const o of shop.orders)if(o?.id&&!byId.has(o.id))byId.set(o.id,o)
  for(const o of shopOther.orders||[]){
   if(!o||typeof o!=='object')continue
   const cur=o.id?byId.get(o.id):null
   if(!cur){const copy=structuredClone(o);shop.orders.push(copy);if(copy.id)byId.set(copy.id,copy)}
   else{const a=orderScore(o),b=orderScore(cur)
    let newer=false
    for(let i=0;i<a.length;i++){if(a[i]!==b[i]){newer=a[i]>b[i];break}}
    if(newer)Object.assign(cur,structuredClone(o))}}
  const b=ensure(shop),bo=shopOther.biz||{}
  for(const field of ['subscriptions','installs','inbox','rentals']){
   b[field]??=[]
   const keyOf=x=>x.id||x.subId||x.installId
   const index=new Map()
   for(const x of b[field]){const k=keyOf(x);if(k&&!index.has(k))index.set(k,x)
    if(x.subId&&!index.has(x.subId))index.set(x.subId,x)
    if(x.installId&&!index.has(x.installId))index.set(x.installId,x)}
   for(const item of bo[field]||[]){
    if(!item||typeof item!=='object')continue
    const cur=index.get(keyOf(item))||(item.subId&&index.get(item.subId))||
     (item.installId&&index.get(item.installId))
    if(!cur){const copy=structuredClone(item);b[field].push(copy)
     const k=keyOf(copy);if(k)index.set(k,copy)
     if(copy.subId)index.set(copy.subId,copy)
     if(copy.installId)index.set(copy.installId,copy)}
    else if(String(item.end||item.scheduled||'')>String(cur.end||cur.scheduled||'')||
     (field==='rentals'&&((item.paid||0)>(cur.paid||0)||
      ['Confirmée','Annulée'].includes(item.status)&&cur.status==='En attente de confirmation')))
     Object.assign(cur,structuredClone(item))}}
 }
 for(const field of ['buyers','requests']){
  if(!Array.isArray(d[field]))d[field]=[]
  const keys=new Set(),naturals=new Set()
  for(const x of d[field]){const k=x?.uid||x?.id;if(k)keys.add(k)
   if(field==='requests'&&x?.email)naturals.add(x.email+'~'+x.name)}
  for(const item of Array.isArray(other[field])?other[field]:[]){
   if(!item||typeof item!=='object')continue
   // Clé naturelle en plus de l'id : une migration rejouée (écriture
   // du catalogue échouée, ancien onglet) régénère des ids, elle ne
   // doit jamais dupliquer les demandes de boutique à chaque ouverture.
   const k=item.uid||item.id
   const natural=field==='requests'&&item.email?item.email+'~'+item.name:null
   if(k&&!keys.has(k)&&(!natural||!naturals.has(natural))){
    d[field].push(structuredClone(item));if(k)keys.add(k);if(natural)naturals.add(natural)}
  }
 }
 if(Array.isArray(other.seen))d.seen=[...new Set([...(Array.isArray(d.seen)?d.seen:[]),...other.seen])].slice(-1000)
 return d
}
function readStored(){
 try{const raw=localStorage.getItem(key);if(raw===null)return null
  const parsed=JSON.parse(raw);return validSimData(parsed)?parsed:null}catch{return null}
}
function tryWrite(k,value){
 try{localStorage.setItem(k,value)
  const back=localStorage.getItem(k)
  return back!=null&&back.length===value.length}catch{return false}
}
function freeSpace(){
 try{for(const k of Object.keys(localStorage))
  if(k.startsWith('tb.studioDraft.')||k.startsWith('tb.modeDraft.')||
     k.startsWith('tb.techDraft.')||k.startsWith('tb.rentDraft.')||k.startsWith('tb.restoDraft.')||k.startsWith('tb.pending.')||
     k==='tb.demoBag9'||(k.startsWith('tb.shops.')&&k!==key))
   localStorage.removeItem(k)}catch{}
}
// Écrit les commandes d'abord, vérifiées par relecture. En cas
// d'échec : libérer les anciennes données d'essai non essentielles,
// réessayer, puis sacrifier le catalogue régénérable. Retourne false
// si même la petite clé commandes ne tient pas : l'appelant affiche
// alors un message visible au lieu de prétendre que c'est enregistré.
function store(d,known){
 if(typeof localStorage==='undefined'){memory=d;memoryDirty=false;return true}
 const existing=known?known.existing:readStored(),payload=known?known.payload:readOrders()
 const newerCatalog=existing&&(existing.simVersion||0)>(d.simVersion||0)
 if(!known?.merged){
  if(existing&&!newerCatalog&&(existing.rev||0)>(d.rev||0))mergeOrdersInto(d,existing)
  if(payload)applyOrders(d,payload)}
 d.rev=Math.max(d.rev||0,existing?.rev||0,payload?.rev||0)+1
 memory=d
 const ordersJson=JSON.stringify(extractOrders(d))
 let ok=tryWrite(ordersKey,ordersJson)
 if(!ok){freeSpace();ok=tryWrite(ordersKey,ordersJson)}
 if(!ok){try{localStorage.removeItem(key)}catch{};ok=tryWrite(ordersKey,ordersJson)}
 if(!ok){memoryDirty=true;lastPersistError=STORAGE_FULL;return false}
 memoryDirty=false;lastPersistError=null
 cacheOrdersRaw=ordersJson
 if(!newerCatalog){
  const catalogJson=JSON.stringify(stripCatalog(d))
  if(!tryWrite(key,catalogJson)){freeSpace()
   if(!tryWrite(key,catalogJson)){
    const minimal=stripCatalog(d)
    for(const s of minimal.shops)for(const p of s.products){
     if(p.mode)p.mode.photos=[];if(p.techzone)p.techzone.photos=[];if(p.location)p.location.photos=[];if(p.resto)p.resto.photos=[]
     if(p.digital){p.digital.coverImage='';if(p.digital.excerpt)p.digital.excerpt.image=''}}
    tryWrite(key,JSON.stringify(minimal))}}
  try{cacheCatalogRaw=localStorage.getItem(key)}catch{cacheCatalogRaw=null}
 }
 return true
}
function mustStore(d){if(!store(d))throw Error(STORAGE_FULL)}
// Migration des anciennes données locales de simulation : le catalogue
// démo actuel remplace l'ancien (ex. « Maison Soa » et ses variantes
// sans mode), tout en préservant les produits créés par l'utilisateur
// pendant ses essais (Studio numérique / Mode boutique ou produit
// hors catalogue démo). Commandes et panier d'essai repartent à neuf.
const OLD_SEED_PREFIXES=['Polo','Baskets Tana','Robe','Chemise','Jean','Sandales','Sac','T-shirt','Costume','Emballage cadeau',
 'Créer sa première boutique','Tableau de suivi','Photographie sur mobile','Licence Studio','Bibliothèque de modèles','Atelier de création','Guide pour entreprendre',
 'Vidéoprojecteur','4×4','Minibus','Salle','Arche de mariage','Décoration de table','Visite de la salle','Voiture citadine','Sono complète','Pack décoration mariage','Tables et chaises',
 'Capteur KuWFi','Routeur Tenda','Câble réseau','Caméra','Point d’accès','Switch réseau','Internet illimité','Installation réseau','Kit Internet','Pack Connectivité','Recharge de','Diagnostic réseau',
 // Ancien catalogue TECHZONE vu dans un navigateur ayant des données
 // d'une itération intermédiaire (même version, jamais migrées) :
 'Illimité Essentiel','Illimité Plus','Antenne','Dépannage','Remise en service','Box Wifi','Box 4G','Forfait illimité',
 // Itération TECHZONE suivante, jamais validée par Mpividy :
 // « Starlink » n'a jamais été son offre, ni ces anciens articles.
 'Starlink','Antenne extérieure','Installation à domicile','Caméra IP','Point d’accès extérieur','Switch 8 ports',
 'Romazava','Ravitoto',"Vary amin'anana",'Brochettes de zébu','Poulet rôti','Poisson grillé','Soupe chinoise','Jus naturel du jour','Mofo gasy','Salade de crudités','Menu du jour complet','Thé de bienvenue']
// SKU du catalogue démo : préfixe boutique + 3 chiffres (TEC-001…).
// Les produits créés par l'utilisateur ont d'autres références :
// REF-#### (éditeur générique), TZ-#### (Studio TECHZONE),
// MOD-#### (Studio Mode). Seul le Studio numérique partage NUM-###
// avec le démo : on s'appuie alors sur le nom, pas sur le SKU.
const SEED_SKU=/^(NUM|LOC|MOD|TEC|RES)-\d{3}$/
export function migrateData(old){
 if(!old?.shops?.length)return makeData()
 repairSimData(old)
 if((old.simVersion||0)>=SIM_VERSION)return old
 const fresh=makeData()
 fresh.rev=old.rev||0
 for(const shopFresh of fresh.shops){
  const shopOld=old.shops.find(x=>x.id===shopFresh.id)
  if(!shopOld)continue
  const idMap=new Map()
  const seedNames=new Set(shopFresh.products.map(x=>x.name))
  const seedSeries=new Set(shopFresh.products.map(x=>x.series).filter(Boolean))
  for(const prod of shopOld.products||[]){
   const match=shopFresh.products.find(x=>x.name===prod.name)||
    (prod.sku&&shopFresh.products.find(x=>x.sku===prod.sku&&!prod.digital))
   if(match)idMap.set(prod.id,match.id)
   const created=!!(prod.digital||prod.mode||prod.techzone||prod.location||prod.resto)
   const seedSku=SEED_SKU.test(prod.sku||'')&&!prod.digital
   const userSku=/^(TZ|REF|RENT|RESTO)-/.test(prod.sku||'')
   const oldSeed=OLD_SEED_PREFIXES.some(pre=>prod.name===pre||prod.name.startsWith(pre+' ')||prod.name.startsWith(pre+' ·'))
   // Ancien catalogue démo écarté même avec objet techzone/mode,
   // sauf produit créé par l'utilisateur (SKU TZ-/REF-) : celui-ci
   // est préservé, mais étiqueté prix de démonstration si son nom
   // reprend un ancien article, et « Starlink » est retiré du nom.
   const seedLike=seedNames.has(prod.name)||(prod.series&&seedSeries.has(prod.series))||seedSku||
    (shopFresh.id==='techzone'&&oldSeed&&!userSku)||((!created||seedSku)&&oldSeed)
   if(seedLike)continue
   const copy=structuredClone(prod)
   if(oldSeed&&copy.techzone)copy.techzone.demoPrice=true
   if(/^Starlink\s+/i.test(copy.name))copy.name=copy.name.replace(/^Starlink\s+/i,'')
   if(shopFresh.products.some(x=>x.id===copy.id))copy.id='user-'+crypto.randomUUID()
   if(copy.sku&&shopFresh.products.some(x=>x.sku===copy.sku))copy.sku=copy.sku+'-ESSAI'
   shopFresh.products.push(copy)
   idMap.set(prod.id,copy.id)
   const docs=shopOld.office?.documents?.[prod.id]||shopOld.documents?.[prod.id]
   if(docs){const b=ensure(shopFresh);b.documents??={};b.documents[copy.id]=structuredClone(docs)}
  }
  // Commandes, abonnements, installations et messages d'essai sont
  // préservés lors d'une migration : une commande créée ne doit
  // jamais disparaître sans action de l'utilisateur. Les lignes
  // sont remappées vers les produits du nouveau catalogue.
  const remap=pid=>idMap.get(pid)||pid
  const seedOrders=shopFresh.orders||[]
  shopFresh.orders=(shopOld.orders||[]).map(o=>{
   const copy=structuredClone(o)
   copy.lines=(copy.lines||[]).map(l=>({...l,pid:remap(l.pid)}))
   if(copy.hold)copy.hold=Object.fromEntries(Object.entries(copy.hold)
    .map(([pid,q])=>[remap(pid),q]))
   if(copy.resto?.lines)copy.resto={...copy.resto,
    lines:copy.resto.lines.map(l=>({...l,pid:remap(l.pid)}))}
   if(copy.bookings)copy.bookings=copy.bookings.map(x=>x.pid?{...x,pid:remap(x.pid)}:x)
   if(copy.digitalGrants)copy.digitalGrants=copy.digitalGrants.map(g=>({...g,pid:remap(g.pid)}))
   return copy
  })
  for(const o of seedOrders)if(!shopFresh.orders.some(x=>x.id===o.id))shopFresh.orders.push(o)
  const b=ensure(shopFresh),bo=shopOld.biz||{}
  for(const field of ['subscriptions','installs','inbox','rentals']){
   if(Array.isArray(bo[field])&&bo[field].length)
    b[field]=structuredClone(bo[field]).map(x=>x.pid?{...x,pid:remap(x.pid)}:x)
  }
 }
 mergeOrdersInto(fresh,{shops:[],buyers:old.buyers,requests:old.requests,seen:old.seen})
 // Plateforme Superadmin et boutiques créées pendant les essais :
 // préservées telles quelles lors d'une migration de catalogue.
 if(old.office?.seeded){fresh.office=structuredClone(old.office);repairSimData(fresh)}
 for(const extra of old.shops)if(!fresh.shops.some(x=>x.id===extra.id))
  fresh.shops.push(structuredClone(extra))
 return dedupeRentals(fresh)
}
// Réparation des anciennes données locales, quelle que soit leur
// version : champs absents ou de mauvaise forme complétés, listes
// dédupliquées, plateforme Superadmin ensemencée si elle manque.
// Ne supprime ni produits ni commandes d'essai valides. Retourne
// vrai si quelque chose a été réparé (réécriture nécessaire).
export function repairSimData(d){
 if(!d||typeof d!=='object'||!Array.isArray(d.shops))return false
 let changed=false
 for(const field of ['requests','seen','ads','buyers']){
  if(!Array.isArray(d[field])){d[field]=[];changed=true}
 }
 if(d.seen.length>1000){d.seen=d.seen.slice(-1000);changed=true}
 const dedupe=(list,key)=>{
  const seenKeys=new Set(),out=[]
  for(const x of list){
   if(!x||typeof x!=='object'){changed=true;continue}
   const k=key(x)
   if(k&&seenKeys.has(k)){changed=true;continue}
   if(k)seenKeys.add(k);out.push(x)
  }
  return out
 }
 const reqBefore=d.requests.length
 // Doublon de demande déjà traité : garder la version décidée,
 // jamais la copie restée « en attente » (Pixel Express).
 {const rank=s=>s==='Acceptée'||s==='Refusée'?3:s==='À compléter'?2:1,byKey=new Map(),out=[]
  for(const x of d.requests){if(!x||typeof x!=='object'){changed=true;continue}
   const k=x.email&&x.name?String(x.email).toLowerCase()+'~'+String(x.name).toLowerCase():null
   if(!k){out.push(x);continue}
   const cur=byKey.get(k)
   if(!cur){byKey.set(k,x);out.push(x)}
   else{changed=true;if(rank(x.status)>rank(cur.status)){out[out.indexOf(cur)]=x;byKey.set(k,x)}}}
  d.requests=out}
 if(d.requests.length!==reqBefore)changed=true
 d.buyers=dedupe(d.buyers,x=>x.uid||x.id)
 for(const shop of d.shops){
  if(!shop||typeof shop!=='object')continue
  for(const field of ['products','orders','members','contacts','log','tasks','sessions','counts','batches','dealers','audit']){
   if(!Array.isArray(shop[field])){shop[field]=[];changed=true}
  }
  shop.products=shop.products.filter(x=>x&&typeof x==='object'&&typeof x.name==='string')
  shop.orders=shop.orders.filter(x=>x&&typeof x==='object')
  // Commandes dupliquées par les anciennes versions (même id répété
  // plusieurs fois dans le navigateur d'essai) : garder la version
  // la plus avancée, une seule fois. Les commandes distinctes et
  // les produits TEST ne sont jamais supprimés.
  {const byId=new Map(),out=[]
   for(const o of shop.orders){
    if(!o.id){out.push(o);continue}
    const cur=byId.get(o.id)
    if(!cur){byId.set(o.id,o);out.push(o)}
    else{changed=true;const a=orderScore(o),b=orderScore(cur)
     let newer=false;for(let i=0;i<a.length;i++){if(a[i]!==b[i]){newer=a[i]>b[i];break}}
     if(newer)Object.assign(cur,structuredClone(o))}}
   shop.orders=out}
  // Journal des opérations : borné, les plus récentes d'abord.
  if(shop.log.length>2000){shop.log=shop.log.slice(0,2000);changed=true}
  if(shop.audit.length>1000){shop.audit=shop.audit.slice(0,1000);changed=true}
  if(!shop.biz||typeof shop.biz!=='object'||Array.isArray(shop.biz)){delete shop.biz;changed=true}
  const biz=ensure(shop)
  if(!biz.settings||typeof biz.settings!=='object'||Array.isArray(biz.settings)){
   biz.settings={payments:['Espèces','MVola','Orange Money','Airtel Money','Virement'],modules:[],discount:0,prefix:'FAC'};changed=true}
  if(!Array.isArray(biz.settings.modules)){biz.settings.modules=[];changed=true}
  if(!Array.isArray(biz.settings.payments)){biz.settings.payments=['Espèces','MVola'];changed=true}
  for(const field of ['places','history','quotes','purchases','returns','cases','plans','subscriptions','installs','coupons','jobs','categories','invitations','copies','inbox','rentals','accounts','zones']){
   if(biz[field]!=null&&!Array.isArray(biz[field])){biz[field]=[];changed=true}
  }
  // Messages dupliqués (même message répété 5 fois vu dans le
  // navigateur d'essai) : un seul exemplaire par id, ou par contenu
  // exact quand l'id a été régénéré. Abonnements/installations/
  // réservations : un seul exemplaire par identifiant.
  if(Array.isArray(biz.inbox)){
   const before=biz.inbox.length
   biz.inbox=dedupe(biz.inbox,x=>x.id||[x.user||x.email||'',x.kind||'',x.msg||'',x.pid||'',x.order||''].join('~'))
   if(biz.inbox.length!==before)changed=true
  }
  for(const field of ['subscriptions','installs','rentals']){
   if(Array.isArray(biz[field])){
    const before=biz[field].length
    biz[field]=dedupe(biz[field],x=>x.id||x.subId||x.installId)
    if(biz[field].length!==before)changed=true
   }
  }
  if(Array.isArray(biz.history)&&biz.history.length>2000){biz.history=biz.history.slice(0,2000);changed=true}
 }
 // Annonces/promotions ensemencées deux fois par une version
 // antérieure : ne garder qu'un exemplaire exact de chacune.
 if(d.office&&typeof d.office==='object'){
  // Notifications, factures, paiements, publicités et tickets
  // dupliqués par un ré-ensemencement ou une fusion d'onglets :
  // un seul exemplaire par clé naturelle, même si seeded est déjà vrai.
  for(const [field,key] of [['notes',x=>String(x.title||'')+'~'+String(x.text||'')],
   ['promos',x=>String(x.title||'')+'~'+String(x.end||'')+'~'+String(x.discount||'')],
   // Factures : ne pas dédupliquer par numéro (d'anciens doublons
   // TB-DEMO-0001 feraient disparaître des factures) ; setup()
   // renumérote les numéros répétés et resynchronise les paiements.
   ['payments',x=>x.ref||x.id],
   ['ads',x=>x.title?(x.sid||'')+'~'+x.title+'~'+(x.start||'')+'~'+(x.end||''):x.id],
   ['tickets',x=>x.title?(x.sid||'')+'~'+x.title+'~'+(Array.isArray(x.messages)?x.messages.map(m=>m?.text||'').join('|'):''):x.id],
   ['reminders',x=>[x.bill||'',x.text||'',x.at||''].join('~')],
   ['team',x=>x.email||x.id],['profiles',x=>x.email||x.id]]){
   if(Array.isArray(d.office[field])){
    const before=d.office[field].length
    d.office[field]=dedupe(d.office[field],key)
    if(d.office[field].length!==before)changed=true
   }
  }
  // Journal plateforme et historique bornés (plus récents d'abord) :
  // ils ne doivent pas grossir sans limite dans le navigateur.
  if(Array.isArray(d.office.audit)&&d.office.audit.length>1200){d.office.audit=d.office.audit.slice(0,1200);changed=true}
  if(Array.isArray(d.office.history)&&d.office.history.length>1000){d.office.history=d.office.history.slice(0,1000);changed=true}
  if(Array.isArray(d.office.copies)&&d.office.copies.length>20){d.office.copies=d.office.copies.slice(0,20);changed=true}
  // Anciennes sauvegardes au format complet (snap sans version 4) :
  // métadonnées seulement. Leur contenu énorme ne doit ni rester
  // stocké ni traverser la vue Superadmin à chaque ouverture.
  if(Array.isArray(d.office.copies))for(const c of d.office.copies)
   if(c&&c.snap&&c.snap.v!==4){delete c.snap;changed=true}
  if(Array.isArray(d.office.releases)&&d.office.releases.length>100){d.office.releases=d.office.releases.slice(0,100);changed=true}
  // Journal : remplacer un identifiant de sauvegarde par son nom.
  if(Array.isArray(d.office.audit)&&Array.isArray(d.office.copies))
   for(const entry of d.office.audit){
    const copy=d.office.copies.find(c=>c&&c.id===entry?.target)
    if(copy&&copy.name){entry.target='« '+copy.name+' »';changed=true}}
 }
 const seededBefore=!!d.office?.seeded
 seedPlatform(d)
 if(!seededBefore&&d.office?.seeded)changed=true
 return changed
}
// Forme minimale attendue des données de simulation. Toute donnée
// locale corrompue ou incompatible repart sur un catalogue démo propre
// plutôt que de bloquer l'ouverture du marché ou de la gestion.
export function validSimData(d){
 return !!d&&Array.isArray(d.shops)&&d.shops.length>=4&&d.shops.length<=14&&Array.isArray(d.buyers)&&
  d.shops.every(s=>s&&typeof s.id==='string'&&typeof s.name==='string'&&
   Array.isArray(s.products)&&Array.isArray(s.orders)&&Array.isArray(s.members))
}
function data(shared=false){
 // Écriture locale impossible (quota) : la session en cours fait foi.
 if(memoryDirty&&validSimData(memory))return shared?memory:structuredClone(memory)
 // Cache : clés locales inchangées depuis la dernière lecture,
 // la copie mémoire fait foi (pas de re-parse de plusieurs Mo).
 if(validSimData(memory)&&cacheCatalogRaw!=null){
  try{
   if(localStorage.getItem(key)===cacheCatalogRaw&&
      localStorage.getItem(ordersKey)===cacheOrdersRaw)
    return shared?memory:structuredClone(memory)
  }catch{}
 }
 const existing=readStored(),payload=readOrders()
 let d,dirty=false
 if(existing&&(existing.simVersion||0)>SIM_VERSION){
  // Catalogue d'une version plus récente (autre onglet à jour) :
  // ne jamais rétrograder ; les commandes sont superposées.
  d=existing;dirty=repairSimData(d)
 }else if(existing&&existing.simVersion===SIM_VERSION){
  d=existing;dirty=repairSimData(d)
  // Catalogue écrit par un ancien code (commandes embarquées,
  // visuels démo stockés) : réécrire au format séparé et allégé.
  if(existing.shops.some(s=>(s.orders||[]).length||
   (s.biz?.subscriptions||[]).length||(s.biz?.installs||[]).length||
   s.products.some(p=>[p.mode,p.techzone].some(z=>(z?.photos||[])
    .some(x=>typeof x==='string'&&x.startsWith('data:image/svg'))))))dirty=true
  // Plateforme absente/partielle ou listes dupliquées : réparées
  // ci-dessus par repairSimData, réécrites au format propre.
 }else if(existing){
  // Filet d'initialisation : une migration qui échoue ne doit jamais
  // planter l'ouverture. Catalogue démo régénéré, commandes d'essai
  // de la clé dédiée superposées ensuite, message visible.
  try{d=migrateData(existing)}catch{
   d=makeData();d.rev=existing.rev||0
   lastPersistError='Anciennes données de simulation illisibles : catalogue de démonstration régénéré, vos commandes d’essai sont conservées.'
  }
  dirty=true
  try{localStorage.removeItem('tb.demoBag9')}catch{}
 }else{
  // Catalogue absent, illisible ou sacrifié pour libérer de la
  // place : il est régénérable, les commandes vivent ailleurs.
  d=validSimData(memory)?structuredClone(memory):makeData();dirty=true
 }
 // Les commandes de la clé dédiée font foi, quoi qu'ait écrit un
 // ancien onglet dans le catalogue.
 applyOrders(d,payload)
 if(repairSimData(d))dirty=true
 if(validSimData(memory)&&(memory.rev||0)>(d.rev||0)){mergeOrdersInto(d,memory);dirty=true}
 restorePruned(d)
 if(dirty)store(d,{existing,payload,merged:true})
 else{memory=d
  try{cacheCatalogRaw=localStorage.getItem(key);cacheOrdersRaw=localStorage.getItem(ordersKey)}catch{}}
 // Lecture partagée (vue Superadmin, métadonnées seulement) : pas
 // de clonage complet des boutiques, la vue projette et plafonne.
 return shared?d:structuredClone(d)
}
export function reset(){
 try{localStorage.removeItem(ordersKey)}catch{}
 freeSpace();memory=null;memoryDirty=false;cacheCatalogRaw=null;cacheOrdersRaw=null
 mustStore(makeData())
}
function settleAll(d){
 const before=JSON.stringify(d.shops.map(s=>[s.orders.map(o=>[o.digitalSettled,o.techzoneSettled,o.paid,o.status,o.resto?.stage]),ensure(s).subscriptions?.length,ensure(s).installs?.length,(ensure(s).rentals||[]).map(r=>[r.id,r.status,r.end])]))
 settleDigital(d);settleTechzone(d);settleLocation(d);settleResto(d)
 const after=JSON.stringify(d.shops.map(s=>[s.orders.map(o=>[o.digitalSettled,o.techzoneSettled,o.paid,o.status,o.resto?.stage]),ensure(s).subscriptions?.length,ensure(s).installs?.length,(ensure(s).rentals||[]).map(r=>[r.id,r.status,r.end])]))
 return before!==after
}
export function admin(a){
 let d=data()
 if(a){apply(d,manager,{...a,token:crypto.randomUUID()});if(a.op==='product'){attachDigital(d.shops.find(x=>x.id===a.sid),a);attachMode(d.shops.find(x=>x.id===a.sid),a);attachTechzone(d.shops.find(x=>x.id===a.sid),a);attachLocation(d.shops.find(x=>x.id===a.sid),a);attachResto(d.shops.find(x=>x.id===a.sid),a)}settleAll(d);mustStore(d)}
 else if(settleAll(d))store(d)
 return {...view(d,manager),demo:true,rev:d.rev||0,storageWarning:lastPersistError}
}
export function client(auth,action){
 let d=data()
 if(action){
 if((action.op==='demoCancelRental'||action.op==='demoExtendRental')&&auth){
 settleAll(d)
 const s=d.shops.find(x=>x.id===action.sid),o=s?.orders.find(x=>x.id===action.id&&x.user===customer.userId)
 if(!o||o.refunded)throw Error('Commande introuvable')
 const b=ensure(s),r=(b.rentals||[]).find(x=>x.id===action.rentalId&&x.order===o.id)
 if(!r||r.status==='Annulée')throw Error('Réservation introuvable')
 if(action.op==='demoCancelRental'){
  const q=cancelQuote({...r,paid:Math.min(o.paid||0,r.total||o.paid||0)},today(d))
  r.status='Annulée';r.cancelledAt=today(d);r.refund=q.refund;r.refundPct=q.refundPct
  const mine=(b.rentals||[]).filter(x=>x.order===o.id)
  if(mine.every(x=>x.status==='Annulée')){
   o.status='Annulée';o.reason='Réservation annulée en simulation'+(q.refund?' · remboursement simulé de '+q.refund.toLocaleString('fr-FR')+' Ar ('+q.refundPct+' %)':' · aucun remboursement selon les conditions')
   o.hold={}
  }
 }else{
  const prod=s.products.find(x=>x.id===r.pid)
  if(!prod?.location)throw Error('Bien à louer introuvable')
  const newEnd=rentAddDays(r.end,1)
  const avail=rentAvailability(prod.location,rentalBookings(s,r.pid,r.id),
   {start:newEnd,end:newEnd,qty:r.qty})
  if(!avail.ok)throw Error('Prolongation impossible : le lendemain est déjà réservé ou bloqué.')
  const extra=(prod.location.rateUnit==='heure'?prod.location.priceHour:prod.location.priceDay||prod.price)*r.qty
  // Prolongation facturée, jamais auto-payée : le jour ajouté crée un
  // reste à régler, payé ensuite en simulation ou affiché comme dû.
  r.end=newEnd;r.total+=extra;r.extended=(r.extended||0)+1
  r.acompte=Math.round(r.total*(r.acomptePct??prod.location.acomptePct??30)/100)
  r.extensionDue=(r.extensionDue||0)+extra
  o.total+=extra;o.subtotal=(o.subtotal||o.total-extra)+extra
  if(o.status==='Livrée')o.status='En attente'
  const booking=(o.bookings||[]).find(x=>x.pid===r.pid);if(booking)booking.end=newEnd
 }
 }else if((action.op==='demoRenew'||action.op==='demoInstallSlot')&&auth){
 // Simulation uniquement : renouvellement et choix de créneau d'installation.
 settleAll(d)
 const s=d.shops.find(x=>x.id===action.sid),o=s?.orders.find(x=>x.id===action.id&&x.user===customer.userId)
 if(!o||o.refunded)throw Error('Commande introuvable')
 const b=ensure(s)
 if(action.op==='demoRenew'){
  const i=(o.techzoneSubs||[]).findIndex(x=>x.id===action.subId)
  if(i<0)throw Error('Abonnement introuvable')
  o.techzoneSubs[i]=renewSubscription(o.techzoneSubs[i],today(d))
  const rec=(b.subscriptions||[]).find(x=>x.subId===action.subId)
  if(rec){rec.history=structuredClone(o.techzoneSubs[i].history||[]);rec.start=o.techzoneSubs[i].start;rec.end=o.techzoneSubs[i].end;rec.status=o.techzoneSubs[i].status==='Actif'?'Actif':rec.status}
 }else{
  const inst=(o.techzoneInstalls||[]).find(x=>x.id===action.installId)
  if(!inst)throw Error('Installation introuvable')
  if(!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(action.slot||''))throw Error('Créneau invalide')
  inst.slot=action.slot;inst.status='Planifiée (simulation)'
  const rec=(b.installs||[]).find(x=>x.installId===action.installId)
  if(rec){rec.scheduled=action.slot.slice(0,10);rec.status='Planifiée';rec.note='Créneau choisi par le client : '+action.slot.replace('T',' à ')+' (simulation).'}
 }
 }else if((action.op==='demoPartial'||action.op==='demoPay')&&auth){
 // Simulation uniquement : on joue déclaration client + vérification boutique,
 // même si le moyen choisi est Espèces (sans numéro) ou si une preuve attend déjà.
 const s=d.shops.find(x=>x.id===action.sid),o=s.orders.find(x=>x.id===action.id&&x.user===customer.userId)
 if(!o||o.status!=='En attente'||o.total<=o.paid)throw Error('Commande non payable')
 const b=ensure(s)
 if(action.op==='demoPay'){
  // Double réservation impossible : avant de confirmer par le paiement
  // intégral, les dates doivent encore être libres pour l'exemplaire.
  settleLocation(d)
  for(const r of (b.rentals||[]).filter(x=>x.order===o.id&&x.status!=='Annulée')){
   const prod=s.products.find(x=>x.id===r.pid)
   if(prod?.location&&!rentAvailability(prod.location,rentalBookings(s,r.pid,r.id),r).ok)
    throw Error('Dates déjà réservées pour '+r.name+' : choisissez d’autres dates ou contactez la boutique.')
  }
 }
 // Compte pris dans l'instantané de la commande (o.accounts) : la
 // déclaration de preuve refuse tout compte absent de cet instantané
 // (« Accès refusé pour cette boutique »). Repli boutique ajouté à
 // l'instantané si besoin.
 o.accounts??=[]
 const account=(o.method?.number&&o.accounts.some(x=>x.id===o.method.id)?o.method:null)||
  o.accounts.find(x=>x.number)||(b.accounts||[]).find(x=>x.active&&x.number)
  if(account){if(!o.accounts.some(x=>x.id===account.id))o.accounts.push({id:account.id,mode:account.mode,label:account.label,holder:account.holder,number:account.number})
  o.method={id:account.id,mode:account.mode,label:account.label,holder:account.holder,number:account.number}}
 if(!account)throw Error('Aucun compte de démonstration disponible')
 settleLocation(d)
 // Acompte prévu au devis : celui affiché sur le bouton, issu des
 // réservations dédupliquées ou, à défaut (anciennes données sans
 // réservation rattachée), des bookings de la commande. Jamais la
 // moitié du total quand un acompte de location est prévu.
 const orderRentals=(ensure(s).rentals||[]).filter(r=>r.order===o.id&&r.status!=='Annulée')
 const rentalAcompte=orderRentals.reduce((n,r)=>n+(r.acompte||Math.round((r.total||0)*(r.acomptePct??30)/100)),0)
 const bookingAcompte=(o.bookings||[]).reduce((n,x)=>n+(x.acompte||0),0)
 const acomptePrev=Math.min(o.total,Math.max(rentalAcompte,bookingAcompte))
 const target=action.op==='demoPay'?o.total
  :acomptePrev>o.paid?acomptePrev
  :o.paid+Math.max(1,Math.floor((o.total-o.paid)/2))
 const verify=(entry,amount)=>apply(d,manager,{op:'verifyPayment',sid:s.id,id:o.id,entry,amount,decision:'Confirmer',checked:'on',token:crypto.randomUUID()})
 const pendingEntry=(o.payments||[]).find(x=>x.state==='À vérifier')
 if(pendingEntry&&o.paid<target)verify(pendingEntry.id,Math.min(pendingEntry.amount,target-o.paid))
 if(o.paid<target){
  const amount=target-o.paid
  buyerAction(d,customer,{op:'proof',sid:s.id,id:o.id,ref:'SIM'+crypto.randomUUID(),amount,date:today(d)+'T10:00',method:account.id,token:crypto.randomUUID()})
  verify(o.payments.at(-1).id,amount)
 }
 }else if(action.op==='demoRestoAdvance'&&auth){
 // Simulation uniquement : la cuisine avance d'une étape, seulement
 // si le paiement intégral est confirmé (préparation déjà lancée).
 settleAll(d)
 const s=d.shops.find(x=>x.id===action.sid),o=s?.orders.find(x=>x.id===action.id&&x.user===customer.userId)
 if(!o?.resto||o.refunded)throw Error('Commande restauration introuvable')
 if(o.resto.stage==='En attente de paiement')
  throw Error('Préparation non lancée : paiement intégral confirmé requis. Un acompte partiel ne lance pas la cuisine.')
 // Idempotent : avancer une commande déjà terminée ne change rien
 // et ne décrémente pas les portions une deuxième fois.
 if(o.resto.stage!=='Terminée'){
 o.resto.stage=restoStageAfter(o.resto.stage,o.resto.fulfillment)
 o.resto.advanced=true;o.changed=new Date().toISOString()}
 if(o.resto.stage==='Prête'){o.delivery='Prête';o.stage='Préparation'}
 if(o.resto.stage==='En livraison'){o.delivery='Expédiée';o.stage='Livraison'}
 if(o.resto.stage==='À retirer'){o.delivery='Prête';o.stage='Livraison'}
 if(o.resto.stage==='Terminée'){o.status='Livrée';o.delivery=o.resto.fulfillment==='livraison'?'Livrée':'Retirée';o.stage='Terminée';o.expires=null}
 }else if(action.op==='order'&&auth&&Array.isArray(action.resto)&&action.resto.length){
 // Commande restauration (simulation) : options du plat (portion,
 // accompagnement obligatoire, cuisson, suppléments), notes cuisine,
 // livraison ou retrait et heure souhaitée. Le prix exact est
 // recalculé ici ; les portions sont réservées par le stock.
 const before=new Set(d.shops.flatMap(x=>x.orders.map(o=>o.id)))
 const priced=new Map()
 for(const sel of action.resto){
  const s=d.shops.find(x=>x.id===sel.sid),prod=s?.products.find(x=>x.id===sel.pid)
  if(!prod?.resto)throw Error('Plat introuvable')
  const pub=publicResto(prod,s)
  if(pub.unavailableToday)throw Error(prod.name+' : rupture du jour, plat indisponible aujourd’hui.')
  if(prod.resto.sideRequired&&!sel.side)
   throw Error('Choisissez un accompagnement pour '+prod.name+'.')
  if(sel.qty>pub.remaining)
   throw Error('Portions insuffisantes pour '+prod.name+' : plus que '+pub.remaining+' portion(s) aujourd’hui.')
  priced.set(sel.sid+'~'+sel.pid,{sel,line:restoLinePrice(prod.resto,sel)})
 }
 buyerAction(d,customer,{...action,resto:undefined,rentals:undefined,
  checkout:(action.checkout||[]).map(c=>({...c,expected:undefined})),token:crypto.randomUUID()})
 for(const s of d.shops)for(const o of s.orders){
  if(before.has(o.id)||o.user!==customer.userId)continue
  let delta=0;const restoLines=[]
  for(const l of o.lines){
   const found=priced.get(s.id+'~'+l.pid);if(!found)continue
   const {sel,line}=found,prod=s.products.find(x=>x.id===l.pid)
   delta+=line.total-Math.round(l.qty*l.price)
   l.price=line.unit
   if(line.label)l.name=prod.name+' · '+line.label
   restoLines.push({pid:l.pid,name:prod.name,qty:l.qty,options:line.label,
    note:String(sel.note||'').slice(0,160),unitPrice:line.unit,total:line.total,
    portion:sel.portion||'',side:sel.side||'',cooking:sel.cooking||'',extras:[...(sel.extras||[])]})
  }
  if(delta){o.subtotal=(o.subtotal||o.total)+delta;o.total+=delta}
  if(restoLines.length){
   const sel0=action.resto.find(x=>x.sid===s.id)||{}
   o.resto={stage:'En attente de paiement',
    fulfillment:sel0.fulfillment==='livraison'?'livraison':'retrait',
    wantedTime:String(sel0.wantedTime||'').slice(0,20),
    prepMinutes:Math.max(...restoLines.map(l=>s.products.find(x=>x.id===l.pid)?.resto?.prepMinutes||20)),
    note:String(sel0.note||'').slice(0,200),lines:restoLines}
  }
 }
 }else if(action.op==='order'&&auth&&Array.isArray(action.rentals)&&action.rentals.length){
 // Commande location (simulation) : dates choisies au calendrier,
 // devis exact (dégressif, livraison, caution séparée) et contrôle
 // anti-double-réservation avant création.
 const before=new Set(d.shops.flatMap(x=>x.orders.map(o=>o.id)))
 const quotes=new Map()
 for(const sel of action.rentals){
  const s=d.shops.find(x=>x.id===sel.sid),prod=s?.products.find(x=>x.id===sel.pid)
  if(!prod?.location)throw Error('Bien à louer introuvable')
  const avail=rentAvailability(prod.location,rentalBookings(s,sel.pid),sel)
  if(!avail.ok)throw Error('Dates indisponibles pour '+prod.name+' : '+(avail.reason||'choisissez d’autres dates'))
  quotes.set(sel.sid+'~'+sel.pid,{sel,quote:rentQuote(prod.location,sel)})
 }
 buyerAction(d,customer,{...action,rentals:undefined,checkout:(action.checkout||[]).map(c=>({...c,expected:undefined})),token:crypto.randomUUID()})
 for(const s of d.shops)for(const o of s.orders){
  if(before.has(o.id)||o.user!==customer.userId)continue
  let delta=0
  for(const l of o.lines){
   const found=quotes.get(s.id+'~'+l.pid);if(!found)continue
   const {sel,quote}=found
   const lineTotal=quote.subtotal-quote.discount
   delta+=lineTotal-Math.round(l.qty*l.price)+quote.deliveryFee
   o.shipping=(o.shipping||0)+quote.deliveryFee
   l.price=Math.round(lineTotal/l.qty);l.periods=quote.duration
   l.name=l.name.replace(/·.*$/,'· '+quote.duration+' × 1 '+quote.unit)
   o.bookings=(o.bookings||[]).filter(x=>x.pid!==l.pid)
   o.bookings.push({name:s.products.find(x=>x.id===l.pid).name,start:sel.start,end:sel.end,
    deposit:quote.deposit,qty:l.qty,pid:l.pid,acompte:quote.acompte,total:quote.total})
  }
  if(delta){o.subtotal=(o.subtotal||o.total)+delta;o.total+=delta}
 }
 }else buyerAction(d,auth?customer:null,{...action,token:crypto.randomUUID()})
 settleAll(d)
 mustStore(d)
 }else if(settleAll(d))store(d)
 const payload=enrichClient(d,market(d,auth?customer:null))
 if(lastPersistError)payload.storageWarning=lastPersistError
 return payload
}

export const logins=templates.map(([id,name])=>[id,name])
export function asShop(sid){
 if(!templates.some(x=>x[0]===sid))throw Error('Compte inconnu')
 return a=>{
 const d=data(),s=d.shops.find(x=>x.id===sid),u={...manager,email:sid+'@demo.invalid',storeScope:sid}
 if(a?.op==='demoRestoAdvance'){
  settleAll(d)
  const o=s.orders.find(x=>x.id===a.id)
  if(!o?.resto||o.refunded)throw Error('Commande restauration introuvable')
  if(o.resto.stage==='En attente de paiement')
   throw Error('Préparation non lancée : paiement intégral confirmé requis.')
  if(o.resto.stage!=='Terminée'){
   o.resto.stage=restoStageAfter(o.resto.stage,o.resto.fulfillment);o.resto.advanced=true;o.changed=new Date().toISOString()
   if(o.resto.stage==='Prête'){o.delivery='Prête';o.stage='Préparation'}
   if(o.resto.stage==='En livraison'){o.delivery='Expédiée';o.stage='Livraison'}
   if(o.resto.stage==='À retirer'){o.delivery='Prête';o.stage='Livraison'}
   if(o.resto.stage==='Terminée'){o.status='Livrée';o.delivery=o.resto.fulfillment==='livraison'?'Livrée':'Retirée';o.stage='Terminée';o.expires=null}
  }
  settleAll(d);mustStore(d)
  return {...view({...d,shops:[s]},u),demo:true,rev:d.rev||0,storageWarning:lastPersistError}
 }
 if(a){if(a.sid!==sid||a.op==='order')throw Error('Boutique non autorisée');apply(d,u,{...a,token:crypto.randomUUID()});if(a.op==='product'){attachDigital(s,a);attachMode(s,a);attachTechzone(s,a);attachLocation(s,a);attachResto(s,a)}settleAll(d);mustStore(d)}
 else if(settleAll(d))store(d)
 return {...view({...d,shops:[s]},u),demo:true,rev:d.rev||0,storageWarning:lastPersistError}
 }
}

export const percent=(sid,code)=>discount(data(),sid,code)

// --- Espace Superadmin (simulation) ---
// Compte fictif propriétaire de la plateforme démo : la vue renvoyée
// est la vraie vue plateforme du moteur (shops: [], métadonnées
// seulement), jamais l'interne des boutiques. Aucune API appelée.
export const superadminUser={userId:'demo_platform',email:'superadmin@demo.invalid'}
export function asSuperadmin(){
 return a=>{
  // Sans action : lecture partagée, aucun clonage des boutiques.
  // La vue plateforme ne projette que des métadonnées plafonnées.
  const d=data(!a)
  if(a){
   const u={...superadminUser,demoSim:true}
   // Sauvegarde/restauration de démonstration : comme la route
   // réelle, le contenu est fourni au moteur par l'appelant.
   // Ici il reste local au navigateur, sans aucun fichier interne.
   if(a.op==='backup')u.copy={id:crypto.randomUUID(),
    name:String(a.name||'Sauvegarde de démonstration').slice(0,100),
    at:new Date().toISOString(),rev:d.rev||0,snap:snapshot(d)}
   if(a.op==='restore'){
    const copy=(d.office?.copies||[]).find(x=>x.id===a.id)
    if(!copy?.snap)throw Error('Sauvegarde de démonstration introuvable')
    u.restore=structuredClone(copy.snap)
   }
   const before=new Set(d.shops.map(x=>x.id))
   // data() a renvoyé un clone : si l'action échoue, rien n'est
   // persisté (mustStore n'est pas atteint) et le clone partiel
   // est jeté. L'erreur affichée est toujours en français simple.
   try{apply(d,u,{...a,token:crypto.randomUUID()})}
   catch(e){throw Error(publicError(e))}
   // Création guidée : type de boutique et invitation fictive de
   // l'Admin, affichée une fois dans l'interface de simulation.
   if(a.op==='create'){
    const created=d.shops.find(x=>!before.has(x.id))
    if(created){created.shopType=a.shopType||'autre';created.lastActivity=today(d)
     created.demoInvite={email:created.adminEmail,
      code:'DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase(),
      expires:plus(today(d),7)}}
   }
   mustStore(d)
  }
  return {...view(d,{...superadminUser,includeCopySnap:true}),demo:true,superadminDemo:true,
   rev:d.rev||0,storageWarning:lastPersistError}
 }
}
