// Tests d'initialisation du marché client (simulation) : le marché doit
// s'ouvrir avec d'anciennes données locales, des données migrées, aucune
// donnée, et même des données corrompues — jamais rester bloqué sur
// « Ouverture du marché… ». Inclut le contrôle de syntaxe des scripts
// publics (une erreur de syntaxe dans marche.js avait figé le marché).
import assert from 'node:assert'
import fs from 'node:fs'
import vm from 'node:vm'
import {validSimData} from './app/simulations.js'

// 1. Syntaxe de tous les scripts publics servis tels quels.
for(const f of fs.readdirSync(new URL('./public/',import.meta.url)).filter(x=>x.endsWith('.js'))){
 const code=fs.readFileSync(new URL('./public/'+f,import.meta.url),'utf8')
 assert.doesNotThrow(()=>new vm.Script(code,{filename:f}),'syntaxe '+f)
}
// Garde-fou secours dans la page.
const html=fs.readFileSync(new URL('./public/marche.html',import.meta.url),'utf8')
assert.ok(html.includes('Réinitialiser les essais'),'écran de secours présent')

// 2. Validation de forme des données de simulation.
assert.equal(validSimData(null),false)
assert.equal(validSimData({shops:[{},{},{},{}],buyers:[]}),false)
assert.equal(validSimData({simVersion:3,shops:[{id:'mode',products:[]},{id:'numerique',products:[]},{id:'location',products:[]},{id:'techzone',products:[]}]}),false,'boutiques incomplètes rejetées')

const simCode=fs.readFileSync(new URL('./public/simulation.js',import.meta.url),'utf8')
const marcheCode=fs.readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')

function boot(init={}){
 const map=new Map(Object.entries(init))
 const storage={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}
 const els={main:{innerHTML:'<p>Ouverture du marché…</p>'}}
 const stub=()=>({innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){},contains:()=>false},dataset:{},style:{},insertAdjacentHTML(){}})
 const document={querySelector:s=>els[s]??(els[s]=stub()),addEventListener(){},body:{classList:{add(){},remove(){},toggle(){},contains:()=>false}}}
 const ctx={console,localStorage:storage,sessionStorage:storage,document,
  location:{pathname:'/marche',search:'?demo=1',hash:'',replace(){},reload(){}},
  history:{replaceState(){}},crypto:globalThis.crypto,URLSearchParams,structuredClone,
  setInterval:()=>0,setTimeout,clearTimeout,scrollTo(){},
  fetch:async()=>{throw Error('hors ligne')},AbortController,Blob,URL,Image:class{},CSS:{escape:s=>s}}
 ctx.window=ctx;ctx.globalThis=ctx;ctx.window.addEventListener=()=>{}
 vm.createContext(ctx)
 vm.runInContext(simCode,ctx,{filename:'simulation.js'})
 vm.runInContext(marcheCode,ctx,{filename:'marche.js'})
 return {ctx,main:els.main,storage,ev:s=>vm.runInContext(s,ctx)}
}
const opened=(label,r)=>{
 assert.ok(!r.main.innerHTML.includes('Ouverture du marché'),label+' : marché ouvert')
 assert.ok(r.main.innerHTML.includes('Mode boutique'),label+' : Mode boutique affichée')
 assert.ok(!r.main.innerHTML.includes('Maison Soa'),label+' : plus de Maison Soa')
}

// 3. Aucune donnée, puis données migrées relues.
const fresh=boot();opened('aucune donnée',fresh)
const v2=fresh.storage.getItem('tb.shops.v9')
assert.equal(JSON.parse(v2).simVersion,4)
opened('données v4',boot({'tb.shops.v9':v2}))

// 4. Ancien format v1 « Maison Soa », variantes sans mode, pointures 38-40.
const old=JSON.parse(v2);delete old.simVersion
const modeShop=old.shops.find(s=>s.id==='mode');modeShop.name='Maison Soa'
modeShop.products=modeShop.products.filter(p=>!p.mode||/Baskets Tana|Polo/.test(p.name))
 .map(p=>{const c={...p};delete c.mode;return c})
const migrated=boot({'tb.shops.v9':JSON.stringify(old)});opened('ancien format v1',migrated)
assert.equal(JSON.parse(migrated.storage.getItem('tb.shops.v9')).simVersion,4,'migration enregistrée')

// 5. Données corrompues ou incompatibles : repartir proprement.
opened('JSON illisible',boot({'tb.shops.v9':'{pas du json'}))
opened('forme inattendue',boot({'tb.shops.v9':JSON.stringify({simVersion:3,shops:[{},{},{},{}],buyers:[]})}))
opened('boutiques vides v3',boot({'tb.shops.v9':JSON.stringify({simVersion:3,buyers:[],shops:['mode','numerique','location','techzone'].map(id=>({id,products:[]}))})}))

// 6. Parcours client sur données migrées : recherche, variante, panier, frise.
const r=migrated
assert.equal(r.ev(`search='Baskets';results9().match(/Résultats · (\\d+)/)?.[1]`),'1','recherche Baskets = 1 produit')
const key=r.ev(`(()=>{const p=d.catalog.find(p=>p.mode&&p.series==='Baskets Tana');return p.sid+'~'+p.id})()`)
r.ev(`go('detail','${key}')`)
assert.ok(!/Noir · Pointure \d+ en stock/.test(r.main.innerHTML),'aucune variante pré-sélectionnée')
assert.ok(r.main.innerHTML.includes('Choisissez'),'message de choix affiché')
await r.ev(`dispatch('modeColor','Noir')`)
assert.ok(/data-v="42" disabled/.test(r.main.innerHTML),'pointure 42 épuisée grisée pour Noir')
await r.ev(`dispatch('modeSize','41')`)
await r.ev(`dispatch('pick',selected)`)
r.ev(`go('cart')`)
assert.equal((r.main.innerHTML.match(/Total à régler/g)||[]).length,1,'un seul total au panier')
assert.ok(r.main.innerHTML.includes('Noir · Pointure 41'),'variante choisie au panier')
// Frise : paiement validé → « Paiement confirmé » coché.
const frise=r.ev(`orderSteps9({total:89000,paid:89000,payment:'Payé',payments:[{state:'Validé'}],status:'En attente',delivery:'',stage:''})`)
assert.ok(frise.includes('<li class="done"><span>✓</span>Paiement confirmé</li>'),'frise paiement confirmé coché')
const friseAttente=r.ev(`orderSteps9({total:89000,paid:0,payment:'À payer',payments:[],status:'En attente',delivery:'',stage:''})`)
assert.ok(!friseAttente.includes('✓</span>Paiement confirmé'),'frise non cochée avant paiement')
assert.ok(!friseAttente.includes('class="current"'),'frise : rien mis en avant avant paiement')
assert.ok(friseAttente.includes('Paiement à confirmer'),'frise honnête avant paiement')

console.log('marche-init-test OK')
