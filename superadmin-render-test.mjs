// Rendu React réel de la Console Superadmin avec anciennes données
// locales : c'est ce rendu, pas la logique pure, qui plantait avec
// l'écran d'erreur générique (?demo=superadmin, plateforme
// ensemencée/partielle, produits TEST NUM-008 à NUM-011).
// Le JSX est bundlé avec esbuild (présent dans l'arbre installé),
// puis rendu côté serveur avec react-dom, rubrique par rubrique.
import assert from 'node:assert'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build} from 'esbuild'

const entry=`
import React from 'react'
import {renderToString} from 'react-dom/server'
import {Console,ConsoleBoundary,Notices,labels} from './app/Console.jsx'
import App from './app/page.jsx'
import {makeData,migrateData,repairSimData,asSuperadmin} from './app/simulations.js'
import {view} from './app/api/store/engine.js'
import {searchPlatform,todoQueue} from './app/superadmin-studio.js'

const fld=(k,t,type='text',val='',required=true)=>{let a=Array.isArray(type);return <label key={k}>{t}{a?<select name={k} required={required} defaultValue={val??''}>{type.map(i=>{let [x,y]=Array.isArray(i)?i:[i,i];return <option value={x} key={x}>{y}</option>})}</select>:<input type={type} name={k} defaultValue={val??''} required={required}/>}</label>}
const list=(a,fn,empty='Aucun')=>a.length?a.map((x,i)=><React.Fragment key={x.id||i}>{fn(x,i)}</React.Fragment>):<p>{empty}</p>
const row=(a,b,c,d)=><div className="row"><div><strong>{a}</strong><small>{b}</small></div><div>{c}{d}</div></div>
const section=(name,body,action)=><section><div><h2>{name}</h2>{action}</div>{body}</section>
const metrics=a=><div>{a.map(([Icon,l,x,h],i)=><section key={i}><div>{l}</div><b>{x}</b><small>{h}</small></section>)}</div>
const api={Q:()=>{},fld,form:()=>{},section,row,list,metrics,
 btn:(t,onClick,cls='')=><button type="button" className={cls}>{t}</button>,
 link:(t,fn)=><button type="button" className="link">{t}</button>,
 nav:()=>{},search:<div className="search"><input placeholder="Rechercher…"/></div>,
 match:x=>true,run:()=>{}}
const root={userId:'demo_platform',email:'superadmin@demo.invalid'}
const results=[]
const check=(name,fn)=>{try{fn();results.push(['OK',name])}catch(e){results.push(['CRASH',name,e.message])}}

// Anciennes données de forme historique : produits TEST NUM-008 à
// NUM-011, commande d'essai, plateforme ensemencée ou partielle.
function oldEra(version,mutate){
 const x=makeData();delete x.office
 x.shops=x.shops.filter(sh=>sh.id!=='suspendue')
 const k=x.shops.find(sh=>sh.id==='numerique')
 for(let n=8;n<=11;n++)k.products.push({id:'user-test-'+n,name:'Produit TEST '+n,sku:'NUM-0'+n,
  kind:'Numérique',cat:'Test',price:1000,qty:1,visible:true,options:{},
  digital:{template:'fichier',contents:[{id:'c'+n,type:'file',title:'F',name:'test.pdf',visibility:'apres',version:1}],
   delivery:'automatique',access:{preset:'vie'}}})
 k.orders.push({id:'order-test',user:'demo_client',email:'mialy@demo.invalid',date:'2026-12-30',
  lines:[{pid:'user-test-8',name:'Produit TEST 8',qty:1,price:1000}],total:1000,paid:1000,status:'En attente',payments:[]})
 x.simVersion=version;x.rev=42
 if(mutate)mutate(x)
 return x
}
function renderAll(name,data){
 const v={...view(data,root),demo:true}
 for(const tab of labels)check(name+' | '+tab,()=>{
  const html=renderToString(<Console db={v} active={tab} api={api}/>)
  if(!html.length)throw Error('rendu vide')
  if(tab==='Tableau de bord'&&!html.includes('Simulation Superadmin'))
   throw Error('bandeau simulation absent du tableau de bord')
 })
 return v
}

// Version courante déjà ensemencée, plateforme partielle/corrompue :
// chaque variante plantait le rendu avant correction.
const variants={
 'plateforme absente':null,
 'paiement validé sans date de vérification':x=>{x.office={seeded:true,payments:[{id:'p1',sid:'numerique',no:'TB-1',amount:30000,channel:'MVola',ref:'R1',status:'Validé',date:'2026-12-01'}]}},
 'ticket sans messages ni priorité':x=>{x.office={seeded:true,tickets:[{id:'t1',sid:'mode',title:'Ticket ancien',status:'Ouvert'}]}},
 'note sans cibles':x=>{x.office={seeded:true,notes:[{id:'n1',title:'Votre boutique est en ligne',start:'2026-01-01',end:'2027-12-31',kind:'Information',text:'Bienvenue',active:true}]}},
 'personnel sans droits':x=>{x.office={seeded:true,team:[{id:'m1',email:'a@demo.invalid',job:'Agent',active:true}]}},
 'joined numérique':x=>{x.office={seeded:true};for(const s of x.shops)s.joined=1735689600000},
 'expiry numérique':x=>{x.office={seeded:true};for(const s of x.shops){s.expiry=20270101;s.active=true}},
 'nom de boutique objet':x=>{x.office={seeded:true};x.shops[0].name={fr:'Kanto'}},
 'office vide':x=>{x.office={}},
 'office seeded seul':x=>{x.office={seeded:true}},
 'config remind null':x=>{x.office={seeded:true,config:{name:'TECHBOUTIQUE',remind:null,version:'5.0'}}},
 'facture sans échéance':x=>{x.office={seeded:true,bills:[{id:'b1',sid:'mode',shop:'Mode boutique',plan:'Starter',period:'Mensuel',amount:15000,status:'À payer'}]}},
 'publicité sans dates':x=>{x.office={seeded:true,ads:[{id:'a1',sid:'mode',title:'Pub ancienne',place:'En tête du marché',status:'Validée',active:true}]}},
 'demande sans date':x=>{x.requests=[{id:'r1',name:'Demande ancienne',email:'d@demo.invalid',town:'Fianarantsoa',plan:'Starter',period:'Mensuel',status:'En attente'}]},
}
for(const [name,mut] of Object.entries(variants)){
 const data=oldEra(9,mut);repairSimData(data)
 renderAll('v9 '+name,data)
 const k=data.shops.find(sh=>sh.id==='numerique')
 check('v9 '+name+' | produits TEST préservés',()=>{
  for(let n=8;n<=11;n++)if(!k.products.some(p=>p.sku==='NUM-0'+n))throw Error('NUM-0'+n+' perdu')
  if(!k.orders.some(o=>o.id==='order-test'))throw Error('commande TEST perdue')
 })
}
// Migration depuis une version antérieure, puis rendu complet.
for(const version of [2,5,8]){
 const data=migrateData(oldEra(version))
 renderAll('migration v'+version,data)
 check('migration v'+version+' | produits TEST préservés',()=>{
  const k=data.shops.find(sh=>sh.id==='numerique')
  for(let n=8;n<=11;n++)if(!k.products.some(p=>p.sku==='NUM-0'+n))throw Error('NUM-0'+n+' perdu')
 })
}
// File et recherche avec ticket incomplet : aucun plantage.
check('todoQueue/searchPlatform ticket incomplet',()=>{
 const v={today:'2027-01-01',directory:[],tickets:[{id:'t',sid:'mode',title:'Ancien',status:'Ouvert'}],
  bills:[],payments:[],requests:[],ads:[]}
 if(!todoQueue(v).length)throw Error('file vide')
 searchPlatform({...v,team:[],bills:[]},'ancien')
})
// Frontière d'erreur : exception simulée dans un sous-composant
// donnant l'écran clair, pas l'écran d'erreur générique.
// Le rendu serveur ne rend pas le repli d'une frontière d'erreur
// (il le réserve au navigateur) : on vérifie donc directement
// l'écran de repli produit par la frontière après une exception
// simulée dans un sous-composant.
check('frontière erreur écran clair',()=>{
 const Boom=()=>{throw Error('exception simulée')}
 let caught=null;try{Boom()}catch(e){caught=e}
 const boundary=new ConsoleBoundary({demo:true,reset:()=>{},children:<Boom/>})
 boundary.state=ConsoleBoundary.getDerivedStateFromError(caught)
 const html=renderToString(boundary.render())
 for(const t of ['momentanément indisponible','Réessayer','Réinitialiser les essais','Choisir un autre compte'])
  if(!html.includes(t))throw Error('texte absent : '+t)
})
check('frontière erreur laisse passer le contenu sain',()=>{
 const html=renderToString(<ConsoleBoundary demo={true}><p>Contenu sain</p></ConsoleBoundary>)
 if(!html.includes('Contenu sain'))throw Error('contenu sain bloqué')
})
// Annonce en double (anciennes données) affichée une seule fois.
check('Notices annonce dédupliquée',()=>{
 const note={id:'n1',title:'Votre boutique est en ligne',text:'Bienvenue'}
 const db={today:'2027-01-01',brand:{remind:7},notes:[note,{...note,id:'n2'}],promos:[]}
 const html=renderToString(<Notices db={db} s={null}/>)
 if(html.split('Votre boutique est en ligne').length!==2)throw Error('annonce encore en double')
})
// Gros volume accumulé : le tableau de bord ne doit pas rendre des
// milliers de cartes (cause mesurée de l'écran blanc navigateur).
check('gros volume tableau de bord plafonné',()=>{
 const data=makeData()
 for(let i=0;i<500;i++){
  data.requests.push({id:'req-'+i,user:'u'+i,email:'d'+i+'@demo.invalid',name:'Boutique essai '+i,
   town:'Fianarantsoa',plan:'Starter',period:'Mensuel',status:'En attente',date:'2026-12-30',detail:'x'.repeat(150)})
  data.office.bills.push({id:'bill-'+i,sid:'mode',shop:'Mode boutique',no:'TB-X-'+i,plan:'Starter',
   period:'Mensuel',amount:15000,base:15000,status:'À payer',date:'2026-12-01',due:'2020-01-08'})
  data.office.payments.push({id:'pay-'+i,sid:'mode',bill:'bill-'+i,no:'TB-X-'+i,amount:15000,channel:'MVola',
   ref:'REF-'+i,status:'En attente',date:'2026-12-02',checked:'2026-12-02'})
  data.office.tickets.push({id:'tick-'+i,sid:'mode',title:'Ticket essai '+i,kind:'Assistance',status:'Ouvert',
   priority:'Urgente',agent:'',messages:Array.from({length:60},(_,j)=>({at:new Date().toISOString(),
    text:'message '+j,side:'Boutique'}))})
  data.office.audit.push({id:'aud-'+i,op:'verify',email:'superadmin@demo.invalid',
   at:new Date().toISOString(),target:'TB-'+i,reason:'essai'})
 }
 repairSimData(data)
 const v={...view(data,root),demo:true}
 const t0=Date.now()
 const html=renderToString(<Console db={v} active="Tableau de bord" api={api}/>)
 const elapsed=Date.now()-t0
 if(elapsed>3000)throw Error('rendu tableau de bord trop lent : '+elapsed+' ms')
 if(html.length>200000)throw Error('rendu tableau de bord non plafonné : '+html.length+' octets')
 if(!html.includes('éléments les plus urgents affichés'))throw Error('mention de plafonnement absente')
 for(const tab of ['Demandes','Assistance','Journal des activités']){
  const h=renderToString(<Console db={v} active={tab} api={api}/>)
  if(h.length>300000)throw Error('rendu non plafonné : '+tab+' '+h.length+' octets')
 }
})

// Ouverture complète ?demo=superadmin&pret=1 : l'application entière
// (coquille page.jsx + tableau de bord Console) rendue avec la vraie
// vue asSuperadmin(), données fraîches puis anciennes. C'est ce
// rendu qui plantait dans le navigateur (badge Paiements lisant
// s.orders alors que la vue plateforme a shops: []), alors que la
// Console seule passait.
{
 const fakeLocal=init=>{const map=new Map(Object.entries(init||{}))
  return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),
   removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,get length(){return map.size},map}}
 const openApp=(name,storage)=>check(name,()=>{
  globalThis.localStorage=storage
  const db=asSuperadmin()()
  if(!db.root||db.shops.length)throw Error('vue plateforme inattendue')
  const html=renderToString(<App initialDb={db}/>)
  for(const t of ['Tableau de bord','Simulation Superadmin','À traiter','Boutiques','Paiements'])
   if(!html.includes(t))throw Error('texte absent du tableau de bord : '+t)
 })
 openApp('ouverture complète données fraîches',fakeLocal())
 const old=oldEra(9);delete old.office
 openApp('ouverture complète anciennes données',fakeLocal({
  'tb.shops.v9':JSON.stringify(old)}))
 const huge=oldEra(9);huge.office={seeded:true,
  audit:Array.from({length:3000},(_,i)=>({id:'a'+i,op:'verify',email:'superadmin@demo.invalid',at:new Date().toISOString(),target:'TB-'+i,reason:'essai'}))}
 openApp('ouverture complète anciennes données gonflées',fakeLocal({
  'tb.shops.v9':JSON.stringify(huge)}))
}

console.log(JSON.stringify(results))
`

const out=join(mkdtempSync(join(tmpdir(),'tb-superadmin-render-')),'bundle.cjs')
await build({stdin:{contents:entry,resolveDir:new URL('.',import.meta.url).pathname,
 loader:'jsx',sourcefile:'superadmin-render-entry.jsx'},
 bundle:true,platform:'node',format:'cjs',outfile:out,logLevel:'error'})
const stdout=execFileSync(process.execPath,[out],{encoding:'utf8',stdio:['ignore','pipe','pipe']})
const results=JSON.parse(stdout.trim().split('\n').at(-1))
const crashes=results.filter(r=>r[0]!=='OK')
assert.deepEqual(crashes,[],'rendus Superadmin en échec : '+JSON.stringify(crashes))
assert.ok(results.length>250,'couverture de rendu insuffisante : '+results.length)

// Garde-fous source : frontière branchée, repli racine citant le
// Superadmin, fil client sans produit répété entre sections.
const page=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
const marche=readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
assert.ok(page.includes('<ConsoleBoundary'),'frontière d’erreur branchée dans page.jsx')
assert.ok(page.includes('Ouvrir le Superadmin (simulation)'),'repli racine citant le Superadmin')
assert.ok(marche.includes('recentShown'),'fil client sans produit répété entre sections')
const consoleSrc=readFileSync(new URL('./app/Console.jsx',import.meta.url),'utf8')
assert.ok(consoleSrc.includes('queue.slice(0,50)'),'file À traiter plafonnée au rendu')
assert.ok(consoleSrc.includes('RENDER_CAP'),'tableaux Console plafonnés au rendu')
assert.ok(page.includes('yieldPaint'),'ouverture progressive avant chargement des anciennes données')
assert.ok(page.includes("t==='Paiements'&&s&&"),'badge Paiements protégé sans boutique (vue plateforme)')
assert.ok(page.includes('fresh.rev!==db.rev'),'vérification périodique par révision, sans sérialisation géante')

console.log('OK • Superadmin rendu React : '+results.length+' rendus (19 rubriques × anciennes données v9 partielles/corrompues et migrations, ouverture complète app+tableau de bord données fraîches et anciennes), produits TEST NUM-008 à NUM-011 préservés, frontière d’erreur claire, annonce dédupliquée')
