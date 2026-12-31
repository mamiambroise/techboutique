// Mode diagnostic Superadmin (quatrième passe plantage persistant) :
// sas léger servi par le Worker avant le bundle, inventaire par
// taille sans parse, réparation bornée étape par étape, archive
// datée des clés énormes/illisibles, produits TEST et commandes
// préservés quand la clé est lisible, pas de boucle d'écriture.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {repairSimStorageSource,bootPage,superadminBoot,BOOT_VERSION} from './lib/superadmin-boot.mjs'
import {transform} from 'esbuild'
import vm from 'node:vm'
// La réparation n'existe qu'en chaîne verbatim (voir le module) :
// les tests évaluent exactement le texte servi dans la page sas.
const repairSimStorage=new Function('return ('+repairSimStorageSource+')')()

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
 assert.ok(!script.includes('__name'),'aucun helper de bundler dans le script servi')
 assert.ok(script.includes('Inventaire avant réparation'),'réparation verbatim dans la page')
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


// 9. Script du sas EXÉCUTÉ tel que servi, y compris après le
//    re-bundle Wrangler/esbuild keepNames qui produisait
//    « __name is not defined » dans le vrai navigateur : le module
//    est transformé avec keepNames + minify, bootPage est appelée
//    depuis le code transformé, puis le script inline extrait est
//    exécuté dans une fausse page (document/localStorage simulés).
{
 const source=readFileSync(new URL('./lib/superadmin-boot.mjs',import.meta.url),'utf8')
 // Wrangler re-bundle sans minifier : l'helper keepNames reste
 // littéralement __name dans le code du Worker.
 const {code}=await transform(source,{loader:'js',format:'esm',keepNames:true,minify:false,target:'es2022'})
 const mod=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
 assert.equal(mod.BOOT_VERSION,BOOT_VERSION)
 const runServedPage=async(html,storage)=>{
  const script=html.match(/<script>([\s\S]*)<\/script>/)[1]
  const logs=[];let statusText='',openHidden=true,redirect=null
  const elements={
   log:{appendChild:li=>logs.push(li.textContent)},
   bar:{style:{}},
   status:{set textContent(v){statusText=v},get textContent(){return statusText}},
   open:{set hidden(v){openHidden=v},get hidden(){return openHidden},href:''},
  }
  const sandbox={
   document:{getElementById:id=>elements[id],
    createElement:()=>({textContent:'',scrollIntoView(){}})},
   localStorage:storage,
   requestAnimationFrame:fn=>fn(),
   setTimeout:(fn,ms)=>ms>=700?(redirect=fn,0):setTimeout(fn,ms),
   location:{replace:url=>{sandbox.__redirected=url}},
   console,
  }
  vm.createContext(sandbox)
  vm.runInContext(script,sandbox)
  // Laisser la réparation asynchrone se terminer.
  for(let i=0;i<200&&openHidden;i++)await new Promise(r=>setTimeout(r,5))
  return {logs,statusText,openHidden,redirected:sandbox.__redirected||null,
   openHref:elements.open.href}
 }
 // Données anciennes lisibles : inventaire avec tailles réelles,
 // produits TEST et commandes préservés, un seul état final.
 const catalog=JSON.stringify({simVersion:9,rev:5,shops:[{id:'numerique',
  name:'Kanto Digital',products:[{id:'t1',name:'Produit TEST 8',sku:'NUM-008'}],
  orders:[{id:'order-test',total:1000}],log:[],audit:[],biz:{inbox:[]}}],
  office:{seeded:true},requests:[],seen:[],buyers:[]})
 const orders=JSON.stringify({v:1,rev:5,shops:{numerique:{orders:[{id:'order-test'}],inbox:[]}},seen:[]})
 const st=fakeStorage({'tb.shops.v9':catalog,'tb.sim.orders.v1':orders})
 const diag=await runServedPage(mod.bootPage(true),st)
 assert.ok(!diag.logs.some(m=>m.includes('__name')),'plus de __name dans le journal')
 assert.ok(diag.logs.some(m=>m.includes('Inventaire avant réparation')&&m.includes('2 clé(s)')),
  'inventaire listé : '+diag.logs.join(' | '))
 assert.ok(diag.logs.some(m=>m.startsWith('• tb.shops.v9 — '+catalog.length.toLocaleString('fr-FR')+' caractères')),
  'taille réelle du catalogue listée')
 assert.ok(diag.logs.some(m=>m.startsWith('• tb.sim.orders.v1 — ')),'taille réelle des commandes listée')
 assert.ok(diag.logs.some(m=>m.includes('1 produit(s) TEST/utilisateur, 1 commande(s)')),
  'TEST et commandes préservés mentionnés')
 assert.match(diag.statusText,/^Réparation terminée/,'un seul état final : terminée')
 assert.ok(!diag.logs.some(m=>m.includes('interrompue')),'aucune mention contradictoire')
 assert.equal(diag.openHidden,false,'bouton Ouvrir visible')
 assert.ok(diag.openHref.includes('pret=1'),'lien d’ouverture prêt')
 assert.equal(diag.redirected,null,'diagnostic sans redirection automatique')
 // Navigateur sans anciennes données : inventaire vide honnête,
 // réparation terminée, redirection automatique en mode normal.
 const fresh=await runServedPage(mod.bootPage(false),fakeStorage({}))
 assert.ok(fresh.logs.some(m=>m.includes('0 clé(s)')),'inventaire vide sur données fraîches')
 assert.match(fresh.statusText,/^Réparation terminée, données bornées/)
 assert.equal(fresh.openHidden,false)
 // Clé énorme : archive mentionnée, état final unique, pas de
 // redirection automatique (l’utilisateur lit le journal).
 const huge=fakeStorage({'tb.shops.v9':'x'.repeat(4100000)})
 const archived=await runServedPage(mod.bootPage(false),huge)
 assert.ok(archived.logs.some(m=>m.includes('Clé mise de côté')),'archive mentionnée')
 assert.match(archived.statusText,/^Réparation terminée\. Une clé a été mise de côté/)
 assert.equal(archived.redirected,null,'pas de redirection après archive')
}

console.log('OK diagnostic Superadmin : sas léger exécuté tel que servi après keepNames (plus de __name), inventaire avec tailles, journal à état final unique, archive datée, allègement borné, TEST préservés, pas de boucle')
