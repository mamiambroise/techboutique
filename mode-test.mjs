// Tests Mode boutique (simulation) : vêtements, chaussures, accessoires.
import assert from 'node:assert'
import fs from 'node:fs'
import {emptyModeDraft,buildVariants,activeVariants,totalStock,validateMode,modePayload,publicMode,sizeGuide,duplicateModeDraft} from './app/mode-studio.js'
import {reset,asShop,client} from './app/simulations.js'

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
console.log('mode-test OK')
