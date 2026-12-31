// Mode diagnostic Superadmin (quatrième passe plantage persistant) :
// sas léger servi par le Worker avant le bundle, inventaire par
// taille sans parse, réparation bornée étape par étape, archive
// datée des clés énormes/illisibles, produits TEST et commandes
// préservés quand la clé est lisible, pas de boucle d'écriture.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {repairSimStorage,bootPage,superadminBoot,BOOT_VERSION} from './lib/superadmin-boot.mjs'

const fakeStorage=init=>{
 const map=new Map(Object.entries(init))
 return {
  get length(){return map.size},
  key:i=>[...map.keys()][i]??null,
  getItem:k=>map.has(k)?map.get(k):null,
  setItem:(k,v)=>{map.set(k,String(v))},
  removeItem:k=>{map.delete(k)},
  map,
 }
}
const run=async storage=>{
 const logs=[];let ticks=0
 const report=await repairSimStorage(storage,m=>logs.push(m),async()=>{ticks++})
 return {report,logs,ticks}
}

// 1. Clé catalogue énorme (> seuil dur) : jamais lue, archivée datée,
//    originale retirée, journal explicite.
{
 const huge='x'.repeat(4100000)
 const st=fakeStorage({'tb.shops.v9':huge,'tb.sim.orders.v1':JSON.stringify({shops:{}})})
 const {report,logs}=await run(st)
 assert.equal(st.getItem('tb.shops.v9'),null,'clé énorme retirée')
 assert.equal(report.archived.length,1)
 assert.match(report.archived[0],/^tb\.archive\.\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.tb\.shops\.v9$/)
 assert.equal(st.getItem(report.archived[0]).length,huge.length,'archive complète')
 assert.ok(logs.some(m=>m.includes('Inventaire avant réparation')))
 assert.ok(logs.some(m=>m.includes('trop grosse pour être lue sans risque')))
 assert.ok(logs.some(m=>m.includes('régénérée proprement')))
}

// 2. Clé corrompue et clé de mauvaise forme : archivées, pas de crash.
{
 const st=fakeStorage({'tb.shops.v9':'{pas du json','tb.sim.orders.v1':JSON.stringify({shops:[]})})
 const {report}=await run(st)
 assert.equal(report.archived.length,2)
 assert.equal(st.getItem('tb.shops.v9'),null)
 assert.equal(st.getItem('tb.sim.orders.v1'),null)
}

// 3. Catalogue lisible mais gonflé (journal, photos démo, commandes
//    embarquées, ancienne sauvegarde complète) : allégé, produits
//    TEST préservés, commandes extraites vers la clé dédiée.
{
 const catalog={simVersion:9,rev:7,shops:[{id:'numerique',name:'Kanto Digital',
   log:Array.from({length:5000},(_,i)=>({id:'l'+i,text:'x'.repeat(200)})),
   audit:[],orders:[{id:'order-test',total:1000,paid:1000,lines:[]}],
   biz:{inbox:[],subscriptions:[],installs:[],rentals:[]},
   products:[
    {id:'user-test-8',name:'Produit TEST 8',sku:'NUM-008',price:1000},
    {id:'p2',name:'Plat TEST',sku:'RESTO-0001',price:5000,
     resto:{photos:['data:image/svg+xml,'+'x'.repeat(50000),'data:image/png;base64,'+'y'.repeat(200000)]}},
   ]}],
  office:{seeded:true,audit:Array.from({length:3000},(_,i)=>({id:'a'+i,op:'x'})),
   history:[],notes:[],promos:[],bills:[],payments:[],ads:[],tickets:[],
   copies:[{id:'c1',name:'Ancienne',snap:{shops:[{id:'numerique'}],blob:'z'.repeat(100000)}}]},
  requests:[],seen:Array.from({length:5000},(_,i)=>'s'+i),buyers:[]}
 const raw=JSON.stringify(catalog)
 const st=fakeStorage({'tb.shops.v9':raw})
 const {report,logs}=await run(st)
 const after=JSON.parse(st.getItem('tb.shops.v9'))
 assert.ok(st.getItem('tb.shops.v9').length<raw.length/2,'catalogue nettement allégé')
 assert.equal(report.preserved.testProducts,2,'produits TEST préservés')
 assert.ok(after.shops[0].products.some(p=>p.name==='Produit TEST 8'))
 assert.equal(after.shops[0].orders.length,0,'commandes sorties du catalogue')
 const orders=JSON.parse(st.getItem('tb.sim.orders.v1'))
 assert.equal(orders.shops.numerique.orders[0].id,'order-test','commande préservée dans la clé dédiée')
 assert.equal(after.office.copies[0].snap,undefined,'ancienne sauvegarde complète retirée')
 assert.ok(logs.some(m=>m.includes('allégée')))
}

// 4. Données saines et bornées : conservées, aucune archive, et une
//    deuxième passe ne réécrit rien (pas de boucle d'écriture).
{
 const catalog=JSON.stringify({simVersion:9,rev:3,shops:[{id:'mode',name:'Mode boutique',products:[],orders:[],log:[],audit:[]}],requests:[],seen:[]})
 const orders=JSON.stringify({v:1,rev:3,shops:{mode:{orders:[{id:'o1'}],inbox:[]}},seen:[]})
 const st=fakeStorage({'tb.shops.v9':catalog,'tb.sim.orders.v1':orders})
 const first=await run(st)
 assert.equal(first.report.archived.length,0)
 assert.equal(first.report.slimmed.length,0)
 assert.equal(st.getItem('tb.shops.v9'),catalog)
 const second=await run(st)
 assert.equal(second.report.slimmed.length,0,'deuxième passe sans réécriture')
 assert.equal(st.getItem('tb.shops.v9'),catalog)
 assert.ok(first.ticks>=4,'étapes asynchrones entre les traitements')
}

// 5. Brouillon énorme mis de côté ; petit brouillon conservé.
{
 const st=fakeStorage({'tb.restoDraft.x':'y'.repeat(500000),'tb.modeDraft.y':'petit',
  'tb.shops.v9':JSON.stringify({shops:[]}),'tb.sim.orders.v1':JSON.stringify({shops:{}})})
 const {report}=await run(st)
 assert.equal(st.getItem('tb.restoDraft.x'),null)
 assert.equal(st.getItem('tb.modeDraft.y'),'petit')
 assert.equal(report.archived.length,1)
}

// 6. Page sas : autonome, aucun asset externe, script syntaxiquement
//    valide, journal et lien d'ouverture présents.
for(const diagnostic of [true,false]){
 const html=bootPage(diagnostic)
 assert.ok(!/<script[^>]+src=/.test(html),'aucun script externe')
 assert.ok(!/<link[^>]+href=/.test(html),'aucune feuille externe')
 assert.ok(html.includes('id="log"')&&html.includes('id="bar"'))
 assert.ok(html.includes('/?demo=superadmin&pret=1&v='+BOOT_VERSION))
 const script=html.match(/<script>([\s\S]*)<\/script>/)[1]
 new Function(script) // syntaxe seulement, pas d'exécution
 assert.ok(html.includes(diagnostic?'Diagnostic Superadmin':'Ouverture du Superadmin'))
}

// 7. Garde Worker : aperçu uniquement, diagnostic et entrée normale
//    servis en no-store, pret=1 et autres routes laissés à l'app.
{
 const env={TECHBOUTIQUE_PREVIEW_DEMO:'1'}
 const diag=superadminBoot(new Request('https://apercu.example/?demo=superadmin&diagnostic=1'),env)
 assert.ok(diag instanceof Response&&diag.status===200)
 assert.match(diag.headers.get('cache-control'),/no-store/)
 assert.equal(diag.headers.get('x-techboutique-boot'),BOOT_VERSION)
 assert.ok((await diag.text()).includes('Diagnostic Superadmin'))
 const boot=superadminBoot(new Request('https://apercu.example/?demo=superadmin'),env)
 assert.ok(boot instanceof Response,'entrée normale par le sas')
 for(const url of ['https://apercu.example/?demo=superadmin&pret=1',
   'https://apercu.example/?demo=admin','https://apercu.example/?demo=admin&boutique=mode',
   'https://apercu.example/marche?demo=1','https://apercu.example/api/store'])
  assert.equal(superadminBoot(new Request(url),env),null,url+' laissé à l’application')
 assert.equal(superadminBoot(new Request('https://reel.example/?demo=superadmin&diagnostic=1'),{}),null,
  'Worker réel jamais concerné')
 assert.equal(superadminBoot(new Request('https://apercu.example/?demo=superadmin',
  {method:'POST'}),env),null)
}

// 8. Garde-fous source : ouverture progressive par étapes dans
//    l'application, pas de vérification périodique Superadmin
//    (boucle écriture → re-rendu), lien diagnostic visible,
//    interception Worker avant le handler applicatif.
{
 const page=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('Étape 1/4')&&page.includes('Étape 4/4'),'progression visible')
 assert.ok(page.includes('db.superadminDemo)return'),'pas de boucle de vérification Superadmin')
 assert.ok(page.includes('/?demo=superadmin&diagnostic=1'),'lien diagnostic')
 const worker=readFileSync(new URL('./worker/index.ts',import.meta.url),'utf8')
 assert.ok(worker.indexOf('superadminBoot(request, env)')<worker.indexOf('handler.fetch'),
  'sas servi avant le bundle applicatif')
 const sim=readFileSync(new URL('./app/simulations.js',import.meta.url),'utf8')
 assert.ok(sim.includes('c.snap.v!==4'),'anciennes sauvegardes complètes bornées')
}

console.log('OK diagnostic Superadmin : sas léger, archive datée, allègement borné, TEST préservés, pas de boucle')
