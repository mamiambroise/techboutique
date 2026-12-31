// Tests Mode boutique (simulation) : vêtements, chaussures, accessoires.
import assert from 'node:assert'
import fs from 'node:fs'
import {emptyModeDraft,buildVariants,activeVariants,totalStock,validateMode,modePayload,publicMode,sizeGuide,duplicateModeDraft,groupModeCards,countDisplayedProducts,modeStepDone,variantChoiceState} from './app/mode-studio.js'
import {reset,asShop,client,migrateData,SIM_VERSION} from './app/simulations.js'

// 1. Matrice taille × couleur générée, stock par variante, désactivation.
{
 const d=emptyModeDraft('vetement')
 d.name='Robe test';d.sizes=['S','M','L'];d.colors=['Rouge','Noir']
 d.stock={'M|Rouge':2,'S|Noir':0};d.disabled={'L|Noir':true}
 d.priceOverrides={'M|Rouge':70000}
 const rows=buildVariants(d)
 assert.equal(rows.length,6)
 assert.equal(rows.find(r=>r.key==='M|Rouge').variant,'Rouge · Taille M')
 assert.equal(activeVariants(d).length,5)
 assert.equal(totalStock(d),2)
 const payload=modePayload({...d,price:65000,cost:30000,photos:['data:image/jpeg;base64,x']},{products:[]})
 assert.equal(payload.rows.length,5)
 assert.equal(payload.rows.find(r=>r.variant==='Rouge · Taille M').price,70000)
 assert.equal(payload.kind,'Variantes')
 // Pointures chaussures.
 const sh=emptyModeDraft('chaussures')
 assert.ok(buildVariants(sh).every(r=>r.variant.includes('Pointure')))
 assert.ok(sizeGuide('chaussures').some(([s])=>s==='42'))
 assert.equal(duplicateModeDraft(d).name,'Robe test (copie)')
}

// 2. Publication bloquée sans photo, sans variante en stock, sans prix.
{
 const d=emptyModeDraft('vetement');d.name='Robe'
 assert.equal(validateMode(d).ready,false)
 assert.ok(validateMode(d).checks.find(c=>c.id==='photo'&&!c.ok))
 d.photos=['data:image/jpeg;base64,x']
 assert.ok(validateMode(d).checks.find(c=>c.id==='variant'&&!c.ok))
 d.stock={'M|Noir':3}
 assert.ok(validateMode(d).checks.find(c=>c.id==='price'&&!c.ok))
 d.price=65000
 assert.equal(validateMode(d).ready,true)
}

// 3. Coût d'achat jamais dans le résumé public.
{
 const d=emptyModeDraft('vetement')
 Object.assign(d,{name:'Robe',price:65000,cost:30000,photos:['data:image/jpeg;base64,x']})
 d.stock={'M|Noir':2}
 const payload=modePayload(d,{products:[]})
 const pub=publicMode({variant:'Noir · Taille M',qty:2,cost:30000,mode:payload.mode})
 assert.equal(pub.size,'M');assert.equal(pub.color,'Noir');assert.equal(pub.stock,2)
 assert.ok(!JSON.stringify(pub).includes('30000'))
 assert.ok(!('cost' in pub))
}

// 4. Catalogue démo Mode boutique + parcours complet création → achat.
{
 reset()
 const admin=asShop('mode')
 const view=admin()
 const shop=view.shops.find(s=>s.id==='mode')
 assert.equal(shop.name,'Mode boutique')
 const series=[...new Set(shop.products.filter(p=>p.mode).map(p=>p.series))]
 for(const name of ['Robe fleurie été','Chemise homme lin','Jean slim stretch','Baskets Tana','Sandales cuir','Sac bandoulière'])
  assert.ok(series.includes(name),'catalogue démo : '+name)
 assert.ok(shop.products.some(p=>p.mode&&p.qty===0),'au moins une variante en rupture')
 // Création A-Z d'un produit chaussures par l'Admin, publication.
 const d=emptyModeDraft('chaussures')
 Object.assign(d,{name:'Escarpins soirée',audience:'Femme',cat:'Escarpins',price:95000,cost:50000,
  description:'Escarpins élégants pour cérémonie.',photos:['data:image/jpeg;base64,photo']})
 d.sizes=['38','39','40'];d.colors=['Rouge','Noir']
 d.stock={'39|Rouge':2,'38|Noir':0,'40|Noir':5}
 assert.equal(validateMode(d).ready,true)
 admin({op:'product',sid:'mode',...modePayload(d,shop)})
 // Client Mialy : produit visible, variante rupture non achetable, achat variante choisie.
 let market=client(true)
 const items=market.catalog.filter(x=>x.series==='Escarpins soirée')
 assert.equal(items.length,6)
 assert.ok(items.every(x=>x.mode&&x.shop==='Mode boutique'))
 const rupture=items.find(x=>x.variant==='Noir · Pointure 38')
 assert.equal(rupture.inStock,false)
 assert.throws(()=>client(true,{op:'order',sid:'mode',note:'Mialy · simulation',
  lines:[{sid:'mode',pid:rupture.id,qty:1,price:rupture.price}],
  checkout:[{sid:'mode',method:'mode0'}]}))
 const chosen=items.find(x=>x.variant==='Rouge · Pointure 39')
 assert.equal(chosen.mode.stock,2)
 market=client(true,{op:'order',sid:'mode',note:'Mialy · simulation',
  lines:[{sid:'mode',pid:chosen.id,qty:1,price:chosen.price}],
  checkout:[{sid:'mode',method:'mode0'}]})
 const order=market.orders.find(o=>o.lines.some(l=>l.pid===chosen.id))
 assert.ok(order,'commande créée')
 assert.ok(order.lines[0].name.includes('Rouge · Pointure 39'),'variante dans la commande/panier')
 assert.ok(items.every(x=>!('cost' in x)&&!JSON.stringify(x.mode).includes('50000')),'coût jamais public')
}

// 5. Garde-fous source : entrée directe, sélecteurs client, rupture grisée.
{
 const editor=fs.readFileSync(new URL('./app/ProductEditor.jsx',import.meta.url),'utf8')
 assert.ok(editor.includes('ModeStudio')&&editor.includes("s.id==='mode'"))
 const studio=fs.readFileSync(new URL('./app/ModeStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes('accept="image/*"'))
 assert.ok(studio.includes('Publier maintenant')&&studio.includes('Dupliquer'))
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('modeDetail9')&&marche.includes('Guide des tailles'))
 assert.ok(marche.includes('Plus que')&&marche.includes('modeOut9'))
 assert.ok(marche.includes('Échange de taille/pointure possible')||marche.includes('exchange'))
}

// 6. Corrections test navigateur : regroupement, compteur, choix forcé,
// rupture par combinaison, étapes honnêtes, panier/paiement cohérents.
{
 // Regroupement liste Admin + compteur recherche client.
 const prods=[
  {id:'a1',sid:'mode',series:'Baskets TEST',name:'Baskets TEST',mode:{},qty:5,price:95000,visible:true},
  {id:'a2',sid:'mode',series:'Baskets TEST',name:'Baskets TEST',mode:{},qty:0,price:95000,visible:true},
  {id:'a3',sid:'mode',series:'Baskets TEST',name:'Baskets TEST',mode:{},qty:3,price:99000,visible:true},
  {id:'b1',sid:'mode',name:'Sac',qty:2,price:40000,visible:true}]
 const cards=groupModeCards(prods)
 assert.equal(cards.length,2,'une carte par produit mode')
 assert.equal(cards[0].variantCount,3);assert.equal(cards[0].totalStock,8)
 assert.equal(cards[0].outCount,1);assert.equal(cards[0].visible,true)
 assert.equal(cards[0].minPrice,95000);assert.equal(cards[0].maxPrice,99000)
 assert.equal(countDisplayedProducts(prods.slice(0,3)),1,'compteur = produits affichés, pas variantes')
 // Aucune pré-sélection ; couleur seule ne suffit pas ; rupture par combinaison.
 const vars=[
  {size:'40',color:'Noir',inStock:true},{size:'41',color:'Noir',inStock:true},{size:'42',color:'Noir',inStock:false},
  {size:'40',color:'Blanc',inStock:true},{size:'41',color:'Blanc',inStock:true},{size:'42',color:'Blanc',inStock:true}]
 let st=variantChoiceState(vars,{})
 assert.equal(st.complete,false);assert.equal(st.buyable,false)
 st=variantChoiceState(vars,{color:'Noir'})
 assert.equal(st.complete,false,'couleur seule : pointure non pré-sélectionnée')
 assert.equal(st.sizeState['42'],false,'Noir 42 épuisé grisé')
 assert.equal(st.sizeState['41'],true)
 st=variantChoiceState(vars,{size:'42'})
 assert.equal(st.colorState['Noir'],false,'Noir épuisé pour 42')
 assert.equal(st.colorState['Blanc'],true)
 st=variantChoiceState(vars,{size:'41',color:'Noir'})
 assert.equal(st.complete,true);assert.equal(st.buyable,true)
 // Étapes honnêtes.
 const d=emptyModeDraft('chaussures')
 assert.equal(modeStepDone(d,0),false);assert.equal(modeStepDone(d,2),false)
 d.name='Baskets TEST';d.photos=['data:image/jpeg;base64,x']
 assert.equal(modeStepDone(d,0),true);assert.equal(modeStepDone(d,1),false)
 d.stock={'40|Noir':5};assert.equal(modeStepDone(d,1),true)
 d.price=95000;assert.equal(modeStepDone(d,2),true);assert.equal(modeStepDone(d,5),true)
 // Paiement simulé : la commande porte le moyen réellement simulé.
 reset()
 const admin2=asShop('mode');const shop2=admin2().shops.find(x=>x.id==='mode')
 const dd=emptyModeDraft('chaussures')
 Object.assign(dd,{name:'Baskets paiement',price:95000,photos:['data:image/jpeg;base64,x']})
 dd.sizes=['41'];dd.colors=['Noir'];dd.stock={'41|Noir':3}
 admin2({op:'product',sid:'mode',...modePayload(dd,shop2)})
 let mk=client(true)
 const item=mk.catalog.find(x=>x.series==='Baskets paiement')
 mk=client(true,{op:'order',sid:'mode',note:'Mialy · simulation',
  lines:[{sid:'mode',pid:item.id,qty:1,price:item.price}],
  checkout:[{sid:'mode',method:'cash'}]})
 let ord=mk.orders.find(o=>o.lines.some(l=>l.pid===item.id))
 assert.equal(ord.method.mode,'Espèces')
 mk=client(true,{op:'demoPay',sid:'mode',id:ord.id})
 ord=mk.orders.find(o=>o.id===ord.id)
 assert.notEqual(ord.method.mode,'Espèces','moyen affiché = moyen simulé')
 assert.ok(ord.payments.some(t=>t.state==='Validé'&&t.mode===ord.method.mode))
 // Garde-fous source client/Admin.
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('modeSel')&&marche.includes('countShown9'))
 assert.ok(marche.includes('disabled aria-disabled')&&marche.includes('épuisé pour la couleur choisie'))
 assert.ok(marche.includes('Sous-total')&&marche.includes('count>1'))
 assert.ok(marche.includes('orderSteps9')&&marche.includes('Paiement : '))
 assert.ok(!marche.includes("modeChosen"))
 const page=fs.readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('groupModeCards(a)')&&page.includes('variante(s) en rupture'))
 const studio=fs.readFileSync(new URL('./app/ModeStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes('maxStep')&&studio.includes('modeStepDone'))
 assert.ok(studio.includes('Récapitulatif du stock par variante'))
 assert.ok(studio.includes('FileReader'),'repli photo Android')
}

// 7. Anciennes données locales : migration versionnée, frise, panier.
{
 // Ancien format stocké : « Maison Soa », variantes sans mode, pointures 38-40.
 const old={shops:[
  {id:'numerique',name:'Kanto Digital',products:[]},
  {id:'location',name:'Mada Location',products:[]},
  {id:'mode',name:'Maison Soa',products:[
   ...['38','39','40'].flatMap(size=>['Noir','Sable'].map(color=>({id:'old-'+size+color,name:'Baskets Tana · '+color+' · Pointure '+size,kind:'Variantes',price:89000,qty:3,visible:true}))),
   ...['S','M','L'].flatMap(size=>['Marine','Blanc'].map(color=>({id:'oldp-'+size+color,name:'Polo · '+color+' · Taille '+size,kind:'Variantes',price:39000,qty:4,visible:true}))),
   // Produit créé par l'utilisateur pendant ses essais : à préserver.
   {id:'user1',name:'Robe wax unique · Rouge · Taille M',series:'Robe wax unique',kind:'Variantes',price:75000,qty:2,visible:true,mode:{template:'vetement',sizes:['M'],colors:['Rouge'],photos:[]}},
   {id:'user2',name:'Mon guide personnel',kind:'Numérique',price:10000,qty:0,visible:true,digital:{template:'fichier',contents:[]}}
  ]},
  {id:'techzone',name:'TECHZONE',products:[]}
 ]}
 const migrated=migrateData(structuredClone(old))
 assert.equal(migrated.simVersion,SIM_VERSION)
 const mode=migrated.shops.find(x=>x.id==='mode')
 assert.equal(mode.name,'Mode boutique','ancien nom Maison Soa remplacé')
 assert.ok(!JSON.stringify(migrated).includes('Maison Soa'))
 const baskets=mode.products.filter(x=>x.series==='Baskets Tana')
 assert.equal(baskets.length,10,'pointures 38-42 × 2 couleurs')
 assert.ok(baskets.every(x=>x.mode),'variantes migrées avec mode (regroupement)')
 assert.ok(baskets.some(x=>x.variant.includes('Pointure 41')&&x.qty>0),'41 disponible')
 assert.ok(baskets.some(x=>x.variant.includes('Pointure 42')&&x.qty===0),'42 en rupture testable')
 assert.ok(!mode.products.some(x=>x.name.startsWith('Polo ·')),'anciennes variantes Polo écartées')
 assert.ok(mode.products.some(x=>x.series==='Robe wax unique'),'produit utilisateur préservé')
 assert.ok(mode.products.some(x=>x.name==='Mon guide personnel'),'produit numérique utilisateur préservé')
 assert.equal(groupModeCards(mode.products.filter(x=>x.visible!==false)).filter(c=>c.name==='Baskets Tana').length,1,'une carte regroupée Baskets')
 assert.equal(countDisplayedProducts(baskets),1,'compteur recherche = 1 produit')
 // Idempotence : données à jour inchangées.
 assert.equal(migrateData(migrated),migrated)
 // Garde-fous source : panier versionné, frise paiement coché, total unique.
 const marche=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes("bag.v===2")&&marche.includes("{v:2,cart,fav,periods,rentCart,restoCart}"),'ancien panier écarté')
 assert.ok(marche.includes("x.payment==='Payé'")&&marche.includes('cur=2'),'paiement confirmé coché')
 assert.ok(marche.includes('Total à régler</b>')&&marche.includes('ne sont pas comptés'),'un seul total clair')
 const sim=fs.readFileSync(new URL('./app/simulations.js',import.meta.url),'utf8')
 assert.ok(sim.includes('SIM_VERSION')&&sim.includes('migrateData(existing)'),'migration au chargement')
}

console.log('mode-test OK')
