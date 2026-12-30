'use client'
import {Commerce} from './Commerce.jsx'
import ProductEditor,{ProductIcon,DemoLogin,DemoBar,Specifics} from './ProductEditor.jsx'
import {Retail,icons as extraIcons,shopNav,doc,paymentFields} from './Retail.jsx'
import {available,expected,stockable} from './api/store/retail.js'
import {displayCategory,plural} from './digital-studio.js'
import {translate,Console,Portal,Notices,Campaigns,labels,ico,navigation,fileInput} from './Console.jsx'
import React,{useState as state,useEffect as effect} from 'react'
import {Store,LayoutDashboard,ShoppingBag,Package,Users,Settings,Wallet,Plus,Menu,X,RefreshCw,ShieldCheck,ClipboardCheck,Globe,ArrowDownToLine,Wifi,ClipboardList,Boxes,ChartColumn,TriangleAlert,Smartphone,ReceiptText,Search,CalendarDays,ShoppingCart,Layers,Check,Radio,ChartNoAxesCombined,Coins,ChevronDown,Landmark,UserRound,Truck,History,CreditCard,Percent,MonitorSmartphone,Tags} from 'lucide-react'
const money=v=>v==null?'Non défini':Number(v).toLocaleString('fr-FR')+' Ar',date=x=>x?.slice(0,10).split('-').reverse().join('/'),today=()=>new Date(Date.now()+10800000).toISOString().slice(0,10),sum=(a,f)=>a.reduce((v,x)=>v+Number(f(x)||0),0),pay=['Espèces','MVola','Orange Money','Airtel Money','Virement','Crédit']
const icons={'Accueil':LayoutDashboard,'Ventes':ReceiptText,'Produits':Package,'Inventaire':ClipboardCheck,'Caisse':Wallet,'Contacts':Users,'Services':Radio,'Rapports':ChartColumn,'Équipe':ShieldCheck,'Données':ArrowDownToLine,'Android':Smartphone,'Marché':ShoppingBag,'Plateforme':Layers,'Commandes':ClipboardList}
function download(name,obj){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([typeof obj==='string'?obj:JSON.stringify(obj,null,2)],{type:typeof obj==='string'?'text/csv':'application/json'}));a.download=name;a.href=u;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function fld(k,t,type='text',val='',required=true){let a=Array.isArray(type);return <label key={k}>{t}{a?<select name={k} required={required} defaultValue={val??''}>{type.map(i=>{let [x,y]=Array.isArray(i)?i:[i,i];return <option value={x} key={x}>{y}</option>})}</select>:<input type={type} name={k} step="any" min={type==='number'?0:undefined} defaultValue={val??''} required={required}/>}</label>}
function list(a,fn,empty='Aucun élément à afficher'){return a.length?a.map((x,i)=><React.Fragment key={x.id||i}>{fn(x,i)}</React.Fragment>):<p className="nothing">{empty}</p>}
function row(a,b,c,d){return <div className="row"><div><strong>{a}</strong><small>{b}</small></div><div className="end">{c}{d}</div></div>}
function section(name,body,action){return <section><div className="heading"><h2>{name}</h2>{action}</div>{body}</section>}
function metrics(a){return <div className="metrics">{a.map(([Icon,l,x,h],i)=><section key={i}><div><span className="ico"><Icon size={19}/></span>{l}</div><b>{x}</b><small>{h}</small></section>)}</div>}
export default function App(){
 const [accounts,selectDemo]=state(null)
 const demo=React.useRef(null),restart=React.useRef(null)
 const [typeFilter,filterType]=state('')
 const [navFilter,NF]=state(''),[signIn,SI]=state(''),[db,D]=state(),[page,setPage]=state('Accueil'),[sid,S]=state(''),[query,Q]=state(''),[modal,F]=state(null),[busy,B]=state(false),[err,E]=state(''),[menu,U]=state(false),[cat,C]=state(''),[cart,K]=state([]),[month,T]=state(''),[notice,N]=state(''),[product,P]=state(''),[kind,H]=state(''),[selection,L]=state('')
 const toast=t=>{N(t);setTimeout(()=>N(''),3500)}
 async function run(op,a={},to){
 if(busy)return;if(new URLSearchParams(location.search).get('demo')==='admin'&&!demo.current){location.reload();return}B(true);E('')
 try{
 if(demo.current){
 D(demo.current(op?{...a,op,sid:a.sid||sid||db.shops[0].id}:null));if(op){K([]);F(null);if(to)nav(to);toast(op==='product'?(a.visible?'Produit publié en simulation':'Produit enregistré en simulation'):'Simulation enregistrée sur ce navigateur')}return
 }
 let res=await fetch('/api/store',op?{method:'POST',headers:{'content-type':'application/json','X-Techboutique':'1'},body:JSON.stringify({...a,op,rev:db.rev,sid:a.sid||db?.shops?.find(x=>x.id===sid)?.id||db?.shops?.[0]?.id,token:crypto.randomUUID()})}:{cache:'no-store'}),x=await res.json()
 if(!res.ok){if(x.market||res.status===401&&!new URLSearchParams(location.search).has('gestion')){location.replace('/marche.html');return}if(res.status===403){D(undefined);K([]);F(null)}if(res.status===401){SI(x.signIn||'');D(undefined);F(null);K([])}if(res.status===409){let y=await (await fetch('/api/store')).json();if(y.shops){F(null);K([]);D(y)}}throw Error(x.error)}
 SI('');D(x);if(x.root&&!db?.root)setPage(labels[0]);else if(db?.locked&&x.shops?.length)setPage('Accueil');else if(!x.root&&!db&&!x.shops.length)setPage('Marché');if(op){F(null);K([]);if(to)nav(to);toast('Enregistré')}
 }catch(e){E(e.message.includes('JSON')?'Serveur indisponible. Actualisez la page.':e.message)}finally{B(false)}
 }
 effect(()=>{
 document.body.classList.toggle('night',localStorage.getItem('tb.night')==='1')
 const params=new URLSearchParams(location.search)
 if(params.get('demo')==='admin'){
 import('./simulations.js').then(m=>{
 restart.current=m.reset
 const code=params.get('boutique')
 if(!m.logins.some(x=>x[0]===code)){selectDemo(m.logins);return}
 demo.current=m.asShop(code)
 const data=demo.current()
 S(code)
 setPage('Produits');D(data)
 }).catch(e=>E('Simulation indisponible. '+e.message));return
 }
 if(params.get('boutique')){setPage('Marché');P(params.get('boutique'))}
 run()
 },[])
 effect(()=>{
 if(!db||db.locked||!db.demo&&!db.security&&!db.shops?.length)return
 let stopped=false
 async function verify(){
 if(document.hidden)return
 try{
 if(db.demo){if(modal||busy||cart.length)return;const fresh=demo.current();if(JSON.stringify(fresh.shops)!==JSON.stringify(db.shops))D(fresh);return}
 let response=await fetch('/api/store?check=1',{cache:'no-store'}),v=await response.json()
 if(stopped)return
 if(!modal&&!busy&&!cart.length&&response.ok&&!v.locked&&v.user===db.user&&v.rev!==undefined&&db.rev!==v.rev){await run();return}
 if(response.status===401||response.status===403||v.locked||v.user&&v.user!==db.user){D(v.locked?v:undefined);F(null);K([]);E(v.error||'Votre session a changé.')}
 }catch{}
 }
 const timer=setInterval(verify,['Messagerie','Discussion interne','Support plateforme','Assistance'].includes(page)?6000:20000)
 document.addEventListener('visibilitychange',verify)
 return ()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',verify)}
 },[db,modal,busy,cart,page])
 function nav(t){filterType('');NF('');setPage(t);Q('');C('');K([]);P('');F(null);U(false);E('');window.scrollTo(0,0)}
 if(accounts)return <DemoLogin options={accounts} reset={restart.current}/>
 if(!db)return <main className="gate"><section><span className="ico"><Store size={23}/></span><h1>TECHBOUTIQUE</h1>{err?<><p>{err}</p>{<a className="signin" href="/compte.html">Se connecter à TECHBOUTIQUE</a>}<button className="ghost" disabled={busy} onClick={()=>run()}>Réessayer</button><p>Sur Android, si la connexion se bloque dans l’application, copiez le lien et ouvrez-le dans Chrome, puis connectez-vous avec votre compte TECHBOUTIQUE.</p><button className="link" onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+'/');E('Lien copié. Ouvrez Chrome et collez-le dans la barre d’adresse.')}catch{E(location.origin+'/')}}}>Copier le lien de la boutique</button></>:<p>Ouverture de votre espace…</p>}</section></main>
 if(db.locked)return <main className="gate"><form onSubmit={e=>{e.preventDefault();run('unlock',{code:e.currentTarget.code.value.trim()})}}><ShieldCheck/><h2>Vérification du compte</h2>{fld('code','Code temporaire ou de secours')}<p>{err}</p><button disabled={busy}>Vérifier</button></form></main>
 if(db.brand?.maintenance)return <main className="gate"><section><h2>Maintenance en cours</h2><p>{db.brand.notice||'Merci de revenir dans quelques instants.'}</p><button onClick={()=>run()}>Actualiser</button></section></main>
 const s=db.shops.find(x=>x.id===sid)||db.shops[0],role=s?.role,admin=role==='Admin boutique',lead=admin||['Responsable boutique','Responsable de vente'].includes(role),seller=lead||['Vendeuse','Caissier'].includes(role),finance=admin||role==='Comptable',ps=s?.products||[],log=s?.log||[],sales=log.filter(x=>x.type==='Vente'&&!x.refunded),cash=s?.sessions.find(x=>x.mine&&!x.closed),cur=month||sales[0]?.date.slice(0,7)||today().slice(0,7),during=xs=>xs.filter(m=>m.date.startsWith(cur)),ms=during(sales),ca=sum(ms,x=>x.total),alerts=ps.filter(p=>stockable(p)&&(p.unknown||p.qty<=(p.limit??0))),flags=log.filter(x=>x.flag),unpriced=ms.filter(m=>m.lines.some(l=>l.cost==null)),prod=ps.filter(stockable).map(p=>[p.id,p.name+' · '+p.id]),members=s?.members||[],plans=[fld('plan','Formule',db.plans,'Business'),fld('period','Fréquence',['Mensuel','Annuel'])],num=(k,t,n='',r=true)=>fld(k,t,'number',n,r),txt=(k,t,n='',r=true)=>fld(k,t,'text',n,r),amt=num('amount','Montant en ariary'),note=txt('note','Note ou précision','',false)
 const groups=db.root?navigation(db):[...(s?.active?shopNav(s,admin,lead,seller,finance):[]),['Espaces',[...(!s?['Marché']:[]),...(admin?['Mon abonnement',...(!s.active?['Données','Sécurité']:[])]:[])]]]
 function btn(t,onClick,cls=''){return <button type="button" className={cls} onClick={onClick} disabled={busy}>{t}</button>}
 const link=(t,fn)=>btn(t,fn,'link'),go=t=>link('Tout voir',()=>nav(t)),form=(title,op,body,params={},after,submit='Enregistrer')=>{E('');F({title,op,body,params,after,submit})}
 async function send(e){e.preventDefault();let fd=new FormData(e.currentTarget),a=Object.fromEntries(fd);try{
 if(a.attachment?.size){
 if(db.demo){E('Les envois de fichiers sont désactivés en démonstration.');return}
 if(modal.op!=='attachFile'&&a.attachment.size>8000000){E('Le fichier dépasse 8 Mo.');return}
 B(true)
 const doc=modal.op==='attachFile'
 if(doc&&a.attachment.size>90000000){B(false);E('Fichier supérieur à 90 Mo.');return}
 let res=await fetch('/api/store?upload=1'+(modal.op==='replyShop'?'&chat=1':'')+(doc?'&document=1&name='+encodeURIComponent(a.attachment.name):''),{method:'POST',headers:{'X-Techboutique':'1'},body:a.attachment}),up=await res.json()
 B(false);if(!res.ok){E(up.error);return}a.media=up.key
 }
 delete a.attachment
 for(let k of ['active','trial','maintenance'])a[k]=fd.has(k)
 for(let k of ['features','channels','targets','rights','modules','payments','extras'])a[k]=fd.getAll(k).map(x=>k==='rights'?Number(x):x)
 if(modal.op==='quote'&&!modal.params.lines){
 let p=ps.find(p=>p.id===a.pid);a.lines=[{pid:p.id,qty:a.qty,price:p.price}]
 }
 if(modal.op==='resolve')a.yes=a.decision==='1';await run(modal.op,{...a,...modal.params},modal.after)}catch(e){B(false);E('Vérifiez les valeurs saisies.')}}
 function edit(p={}){E('');F({op:'product',product:p})}
 function ticket(m){if(m.type==='Vente'&&!m.flag)return form('Vente','',doc(s,m));form('Opération '+m.id.slice(0,8),m.flag&&admin?'resolve':'',<>{row(m.type,date(m.date)+' · '+(m.person||m.agent),money(m.total))}{m.lines?.map((x,i)=><div key={i}>{row(x.name,(x.qty??'?')+' × '+money(x.price),money(x.qty*x.price))}</div>)}{m.flag&&<p className="warning">{m.flag}</p>}{m.flag&&admin&&<>{fld('decision','Décision',m.type==='Incomplet'?[['0','Classer sans vente'],['1','Compléter la vente de câble']]:[['0','Conserver les 48 000 Ar'],['1','Recalculer à 62 500 Ar']])}{m.type==='Incomplet'&&<>{num('qty','Longueur en m','',false)}{num('price','Prix unitaire','',false)}</>}{txt('reason','Justification')}</>}{admin&&m.type==='Vente'&&m.lines.length===1&&m.lines[0].cost==null&&action('Préciser le coût','cost',num('cost','Coût unitaire historique en Ar'),{id:m.id},'ghost')}<p>{m.reason}</p></>,{id:m.id})}
 function recent(a){return list(a,m=>row(m.lines?.map(x=>x.name).join(', ')||m.person||m.type,date(m.date)+' · '+(m.flag||m.pay||m.type),money(m.total),link('Détail',()=>ticket(m))))}
 const search=<div className="search"><Search size={18}/><input placeholder="Rechercher…" value={query} onChange={e=>Q(e.target.value)}/></div>,match=x=>JSON.stringify(x).toLowerCase().includes(query.toLowerCase())
 const picker=<input className="month" type="month" value={cur} onChange={e=>T(e.target.value)}/>
 function home(){
 let days=Array.from({length:new Date(+cur.slice(0,4),+cur.slice(5),0).getDate()},(_,i)=>sum(ms.filter(x=>+x.date.slice(8)===i+1),m=>m.total))
 let max=Math.max(...days,1),rank={};for(let m of ms)for(let l of m.lines)rank[l.name]=(rank[l.name]||0)+l.qty
 return <>{metrics([[Coins,'Ventes du mois',money(ca),ms.length+' opérations'],[Boxes,'Catalogue',ps.length+' produits',ps.filter(p=>p.visible).length+' en ligne'],[Wallet,'Ma caisse',cash?'Ouverte':'Fermée',cash?'Depuis le '+date(cash.date):'Aucune session active'],[TriangleAlert,'À contrôler',alerts.length+flags.length,alerts.length+' stocks · '+flags.length+' écritures']])}
 <div className="columns">{section('Ventes par jour',<><small>Montants en ariary · {date(cur+'-01').slice(3)}</small><div className="chart">{days.map((v,i)=><button key={i} title={money(v)} onClick={()=>L((i+1)+'/'+cur.slice(5)+' · '+money(v))}><i style={{height:v?Math.max(3,100*v/max)+'%':'2px',opacity:v?1:.18}}/>{i%5===0&&<small>{i+1}</small>}</button>)}</div><small>{selection||'Sélectionnez une journée pour voir son total.'}</small></>,picker)}
 {section('Points de vigilance',<>{list([...flags,...alerts].slice(0,5),x=>row(x.name||x.flag,x.name?x.unknown?'Départ à renseigner':x.qty===0?'Rupture de stock':'Seuil atteint':date(x.date),link('Voir',()=>x.name?showProduct(x):ticket(x))),'Tout est à jour')}</>)} </div>
 <div className="columns">{section('Dernières opérations',recent(log.slice(0,5)),seller||finance?go('Ventes'):null)}{section('Quantités vendues',list(Object.entries(rank).sort((a,b)=>b[1]-a[1]).slice(0,5),([k,z])=>row(k,'',z+' '+(ps.find(x=>x.name===k)?.unit||''))))}</div></>
 }
 function showProduct(p){form(p.name,'',<>{row(p.id+' · '+p.kind,p.cat,p.unknown?'Départ inconnu':p.kind==='Pack'&&available(s,p)>=1e7?'Sur demande':stockable(p)||p.kind==='Pack'?available(s,p)+' '+(p.kind==='Location'?'bien(s)':p.unit):'Sur demande')}{row('Prix public',p.visible?'Publié':'Interne',money(p.price))}{finance&&row('Coût unitaire','',money(p.cost))}<Specifics p={p} s={s}/><p>{[p.sku,p.series,p.variant,p.warranty,p.serial,p.detail,p.spec].filter(Boolean).join(' · ')}</p>{admin&&btn('Modifier la fiche',()=>edit(p))}<h3>Mouvements</h3>{recent(log.filter(m=>m.lines?.some(l=>l.pid===p.id)))}</>)}
 function products(web=false){
 let a=web?db.catalog:ps,arr=a.filter(x=>match(x)&&(!typeFilter||typeFilter===x.kind)&&(!cat||cat===x.cat)&&(!web||!product||x.sid===product))
 return <>{!web&&admin&&<div className="toolbar">{btn(<><Plus size={18}/>Ajouter un produit</>,()=>edit())}{!db.demo&&<a className="testShop" href="/marche">Marché public</a>}{btn('Réception fournisseur',()=>form('Entrée de stock','buy',[fld('pid','Produit',prod),txt('name','Fournisseur'),num('qty','Quantité'),num('price','Coût unitaire (Ar)')]),'ghost')}</div>}<div className="filters">{search}<select aria-label="Filtrer par type" value={typeFilter} onChange={e=>filterType(e.target.value)}><option value="">Tous les types</option>{[...new Set(a.map(p=>p.kind))].map(k=><option key={k}>{k}</option>)}</select><select aria-label="Filtrer par catégorie" value={cat} onChange={e=>C(e.target.value)}><option value="">Toutes catégories</option>{[...new Set(a.map(p=>p.cat))].map(c=><option key={c}>{c}</option>)}</select></div>
 <div className="tiles">{list(arr,x=><article>{x.digital?.coverImage&&<img src={x.digital.coverImage} alt="" style={{width:'100%',height:170,objectFit:'contain',objectPosition:'center',background:'#eef4f8',borderRadius:12}}/>}<div className="heading"><ProductIcon kind={x.kind}/><small>{web?x.shop:x.sku||x.id}</small></div><h3>{x.name}</h3><small>{displayCategory(x)} · {x.kind}</small><b>{+x.price===0?'Gratuit':money(x.price)}{x.kind==='Location'?' / '+x.unit:''}</b><div className="heading"><span className="chip">{x.unknown?'À vérifier':x.kind==='Numérique'&&x.digital?.contents?.length?(()=>{const files=x.digital.contents.filter(c=>c.type==='file'&&c.name).length;return files?plural(files,'fichier','fichiers'):plural(x.digital.contents.filter(c=>c.type!=='instructions').length,'contenu','contenus')})():(!stockable(x)&&x.kind!=='Pack'||x.kind==='Pack'&&(web?x.available:available(s,x))>=1e7)?'Sur demande':(web?x.available:available(s,x))+' '+(x.kind==='Location'?'bien(s)':x.unit)}</span>{web?btn('Ajouter',()=>add(x,true),'link'):link('Fiche',()=>showProduct(x))}</div></article>,web?'Aucun produit publié ici. L’Admin boutique peut publier depuis la fiche produit.':'Aucun produit trouvé.')}</div></>
 }
 function add(p,web=false){
 if(p.price==null||p.unknown||(web?p.available:available(s,p))<=0)return toast('Prix ou stock à vérifier')
 
 let i=cart.find(x=>x.pid===p.id&&x.sid===p.sid);if(i)K(cart.map(x=>x===i?{...x,qty:+x.qty+1}:x));else K([...cart,{pid:p.id,qty:1,name:p.name,price:p.price,rental:p.kind==='Location'?p.unit:'',periods:1,sid:p.sid,shop:p.shop}])
 }
 function checkout(web=false){let total=sum(cart,x=>Math.round(x.price*x.qty*(x.periods||1)))
 return section('Panier'+(web&&cart.length?' · '+new Set(cart.map(c=>c.sid)).size+' boutique(s)':''),<>{list(cart,(x,i)=><div className="row"><div>{x.name}{web&&<small>{x.shop}</small>}{x.rental&&<label>Périodes de 1 {x.rental}<input type="number" min={1} max={365} value={x.periods} onChange={e=>K(cart.map(l=>l===x?{...l,periods:Math.max(1,Math.min(365,Math.floor(+e.target.value)))}:l))}/><small>Nombre de biens et tarif par période</small></label>}<div className="inline"><input aria-label="Quantité" type="number" value={x.qty} min="0" onChange={e=>K(cart.map(l=>l===x?{...l,qty:e.target.value}:l))}/>{!web&&(lead||s.biz.settings.discount>0)?<input aria-label="Prix de vente" type="number" value={x.price} onChange={e=>K(cart.map(l=>l===x?{...l,price:e.target.value}:l))}/>:money(x.price)}</div></div>{link('Retirer',()=>K(cart.filter(y=>y!==x)))}</div>,'Sélectionnez un article pour commencer.')}{row('Total avant remise','',money(total))}{!web&&cart.length>0&&(lead||s.extras.includes('Devis'))&&btn('Devis',()=>form('Créer un devis','quote',[txt('name','Client'),fld('end','Fin de validité','date',db.today),note],{lines:cart},'Devis'),'ghost')}{cart.length>0&&btn(web?'Passer commande':'Encaisser',()=>form(web?'Commande à confirmer':'Vente de '+money(total),web?'order':'sale',web?<>{note}<p>Une commande par boutique. Règlement direct auprès de chaque vendeur. Le stock sera confirmé à la remise.</p></>:<><label>Nom du client<input list="buyers" name="name"/></label><datalist id="buyers">{s.contacts.filter(c=>c.type==='Client').map(c=><option key={c.id} value={c.name}/>)}</datalist>{paymentFields(fld,s,db.today)}{txt('coupon','Coupon de remise','',false)}<p>Confirmez le paiement reçu avant de valider.</p></>,{lines:cart,...(web?{sid:cart[0].sid}:{})},web?'Marché':'Ventes','Confirmer'))}</>)}
 function vente(){return <>{seller&&!cash&&<div className="warning">Ouvrez votre caisse pour encaisser une vente. {link('Ouvrir la caisse',()=>nav('Caisse'))}</div>}{seller&&cash&&<div className="columns">{section('Nouvelle vente',<>{search}<div className="scroll">{list(ps.filter(match),p=>row(p.name,(stockable(p)||p.kind==='Pack'?available(s,p)+' '+(p.kind==='Location'?'bien(s)':p.unit):'Sur demande'),money(p.price),link('Ajouter',()=>add(p))))}</div></>)}{checkout()}</div>}{section('Journal des opérations',recent(log))}</>}

 function action(title,op,body,params={},style=''){return btn(title,()=>form(title,op,body,params),style)}
 function stock(){return <>{section('Comptages',list(s.counts,c=>row(c.name,date(c.date)+' · '+c.email+' · '+c.state,c.actual+' / '+c.expected,c.state==='À vérifier'&&lead&&<>{action('Valider','adjust',txt('reason','Motif'),{id:c.id,yes:true},'link')}{action('Classer','adjust',txt('reason','Motif'),{id:c.id,yes:false},'link')}</>)),action('Compter','count',[fld('pid','Produit',prod),num('qty','Quantité physique')]))}{section('Stock théorique',list(ps.filter(stockable),p=>row(p.name,p.cat,p.unknown?'Inconnu':p.qty+' '+(p.kind==='Location'?'bien(s)':p.unit),link('Détail',()=>showProduct(p)))))}</>}
 function caisse(){let net=cash?expected(s,cash):0
 return <>{section('Ma session',cash?<>{row('Fonds initial',date(cash.date),money(cash.opening))}{row('Espèces attendues','',money(net))}<div className="toolbar">{btn('Vendre',()=>nav('Ventes'))}{action('Dépense','expense',[txt('name','Motif'),amt],{},'ghost')}{action('Clôturer','close',num('amount','Espèces comptées'),{},'ghost')}</div></>:action('Ouvrir ma caisse','open',num('amount','Fonds initial',0)))}{section('Sessions',list(s.sessions,x=>row(x.email,date(x.date),x.closed?'Écart '+money(x.diff):'En cours')))}{section('Dépenses en espèces',recent(log.filter(m=>m.type==='Dépense')))}</>}
 function contacts(){return section('Répertoire',<>{search}{list(s.contacts.filter(match),x=>row(x.name,x.type+' · '+x.note,x.phone))}</>,(admin||seller)&&action('Ajouter','contact',[fld('type','Profil',admin?['Client','Fournisseur local','Fournisseur Chine','Revendeur']:['Client']),txt('name','Nom'),txt('phone','Téléphone ou contact'),note]))}
 function services(){return section('Abonnements et interventions',list(s.tasks,x=>row(x.name,x.type+' · '+date(x.date)+' · '+x.agent+' · '+x.note,money(x.amount),x.state==='Terminé'?'Terminé':link(x.state==='Planifié'?'Démarrer':'Terminer',()=>run('progress',{id:x.id})))),lead&&action('Planifier','task',[fld('type','Type',['Installation','Abonnement Internet']),txt('name','Client'),fld('date','Intervention ou échéance','date',today()),fld('agent','E-mail du technicien','email','',false),amt,note]))}
 function report(){return <>{section('Bilan mensuel',<>{row('Chiffre d’affaires',ms.length+' ventes',money(ca))}{finance&&row('Marge sur ventes',unpriced.length+' lignes sans coût',unpriced.length?'Indisponible':money(ca-sum(ms,x=>sum(x.lines,y=>y.qty*y.cost))))}{finance&&row('Achats','Hors caisse',money(sum(during(log).filter(x=>x.type==='Achat'),x=>x.total)))}{row('Dépenses','Espèces',money(sum(during(log).filter(x=>x.type==='Dépense'),x=>x.total)))}</>,picker)}{section('Moyens de paiement',pay.map(k=><div key={k}>{row(k,'',money(sum(ms.filter(m=>m.pay===k),m=>m.total)))}</div>))}</>}
 function team(){return <>{section('Personnel',<p>Indiquez l’adresse du compte autorisé. L’accès au site privé doit également être accordé séparément.</p>,action('Affecter un rôle','member',[fld('email','E-mail du compte','email'),fld('role','Fonction',db.roles)]))}
 {section('Affectations',list(members,x=>row(x.email,x.role,action('Retirer','member','Retirer cet accès à la boutique ?',{email:x.email,role:''},'link'))))}
 {section('Agrément des revendeurs',list(s.dealers,x=>row(x.email,x.status,link('Accepter',()=>run('approve',{id:x.id,yes:true})),link('Refuser',()=>run('approve',{id:x.id,yes:false})))))}
 {section('Historique',list(s.audit.slice(0,60),x=>row(x.email,x.target+' '+x.reason,date(x.at),x.op)))}</>}
 function orders(){return section('Commandes clients',list(s.orders,o=>row(o.email,o.lines.map(l=>l.qty+' × '+l.name).join(', ')+' · '+o.note+' · '+o.status,money(o.total),o.status==='En attente'&&<>{action('Livrer et encaisser','fulfill',paymentFields(fld,s,db.today),{id:o.id},'link')}{lead&&action('Refuser','decline','Refuser cette commande ?',{id:o.id},'link')}</>)))}
 const requestFields=[txt('name','Nom de la boutique'),txt('town','Ville'),...plans,txt('detail','Présentation de la boutique','',false),fileInput('Justificatif facultatif','image/jpeg,image/png,application/pdf')]
 function market(){return <><div className="toolbar">{action('Devenir boutique','request',requestFields)}{btn('Mes commandes · '+db.orders.length,()=>form('Mes commandes','',list(db.orders,m=>row(m.shop,m.status+' · '+date(m.date),money(m.total)))),'ghost')}</div>
 <Campaigns db={db} place="En tête du marché" select={P}/>
 <div className="columns"><div><select value={product} onChange={e=>P(e.target.value)}><option value="">Toutes les boutiques</option>{db.directory.filter(z=>z.active).map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select>{db.directory.filter(x=>x.id===product).map(x=><section key={x.id}><h3>{x.name}</h3><p>{Object.values(x.publicProfile||{}).filter(Boolean).join(' · ')}</p></section>)}{products(true)}<Campaigns db={db} place="Sous le catalogue" select={P}/></div><div>{checkout(true)}{section('Devenir revendeur',list(db.directory.filter(z=>z.active),z=>row(z.name,z.town,z.dealer||link('Demander',()=>run('dealer',{sid:z.id})))))}{section('Mes demandes',list(db.requests.filter(x=>x.email===db.user.toLowerCase()),x=>row(x.name,x.reason,x.status,x.status==='À compléter'&&action('Compléter','complete',<>{txt('detail','Informations complémentaires')}{fileInput('Justificatif','image/jpeg,image/png,application/pdf')}</>,{id:x.id}))))}</div></div><details><summary>Conditions et confidentialité · {db.brand.name}</summary><p>{db.brand.terms}</p><p>{db.brand.privacy}</p><p>{db.brand.support}</p></details></>}
 async function file(e,android){try{
 let input=e.target,f=input.files[0];if(!f)return;input.value='';let z=JSON.parse(await f.text())
 if(android){let b=s.batches.find(x=>x.id===z.id&&!x.closed);if(!b||!Number.isInteger(z.sold)||z.sold<0||z.sold>b.qty)throw Error();form('Clôture du lot Android','sync',<>{row(b.name,z.sold+' vendus sur '+b.qty,money(z.sold*b.price))}<p>Le solde revient au stock et les espèces sont comptabilisées hors de votre session web.</p></>,{id:b.id,sold:z.sold})}
 else {let a=z.products||z; if(!Array.isArray(a)||!a.length||a.length>200)throw Error();form('Importer '+a.length+' nouveaux produits','import',<><p>Ajout au stock interne. Les noms déjà présents annulent tout le lot.</p>{list(a,x=>row(String(x.name),String(x.kind),String(x.qty)))}</>,{products:a.map(x=>({...x,visible:false}))})}
 }catch{E('Format ou lot invalide. Vérifiez le fichier JSON.')}}
 function data(){let csv=[['Date','Type','Montant','Paiement','Tiers','Agent'],...log.map(m=>[m.date,m.type,m.total,m.pay,m.person,m.agent])].map(l=>l.map(c=>'"'+String(c??'').replace(/^[\s]*[=+\-@]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n')
 return section('Données de '+s.name,<><p>Les exports contiennent des informations internes. Conservez-les en lieu sûr.</p><div className="toolbar">{btn('Export boutique JSON',()=>download('boutique.json',s))}{btn('Journal CSV',()=>download('ventes.csv','\ufeff'+csv),'ghost')}{btn('Modèle produits',()=>download('produits.json',{products:[{name:'Article exemple',cat:'Accessoires',price:1000,qty:5,kind:'Physique',unit:'pièce'}]}),'ghost')}</div><label>Importer de nouveaux produits JSON<input type="file" onChange={e=>file(e,false)}/></label><p>L’import concerne le catalogue uniquement. Il ne restaure pas les comptes ni les transactions.</p></>)}
 function android(){return <>{section('Vente hors connexion',<><p>Réservez un lot à la pièce avant la coupure. Téléchargez-le sur un seul téléphone puis ouvrez-le dans l’APK TECHBOUTIQUE. Vendez en espèces et exportez le bilan final depuis le téléphone.</p><label>Renvoyer le bilan final JSON<input type="file" onChange={e=>file(e,true)}/></label></>,action('Réserver un lot','reserve',[fld('pid','Article',ps.filter(p=>p.kind==='Physique'&&p.unit==='pièce'&&!p.unknown&&p.qty>0&&p.price>0).map(x=>[x.id,x.name+' · '+x.qty])),num('qty','Quantité')]))}
 {section('Lots réservés',list(s.batches,x=>row(x.name,x.qty+' pièces · '+x.email,x.closed?x.sold+' vendues':x.email===db.user.toLowerCase()?<>{link('Télécharger',()=>download('lot-'+x.id.slice(0,6)+'.json',{id:x.id,pid:x.pid,name:x.name,qty:x.qty,price:x.price,shop:s.name}))}{action('Saisir le bilan','sync',num('sold','Ventes en espèces sur '+x.qty+' pièces. Zéro libère le lot.'),{id:x.id},'link')}</>:'En cours')))}</>}
 const api={Q,fld,form,section,row,list,metrics,btn,link,nav,search,match}
 const trade=Object.fromEntries(['Support plateforme','Discussion interne','Paiements','Commandes','Règlements','Planning','Messagerie','Fichiers et photos'].map(key=>[key,()=><Commerce key={key} s={s} active={key} db={db} api={api}/>]))
 const pages={'Mon abonnement':()=> <Portal db={db} s={s} api={api}/>,Accueil:home,Ventes:vente,Produits:products,Inventaire:stock,Caisse:caisse,Contacts:contacts,Services:services,Rapports:report,Équipe:team,Marché:market,...trade,Données:data,Android:android}
 let active=groups.some(([k,items])=>items.includes(page))?page:db.root?labels[0]:'Marché'
 const brand=db.config||db.brand,tr=t=>db.root?translate(db,t):t
 return <div className={db.root||s?'console':''}><div className={menu?'shade':''} onClick={()=>U(false)}/><aside className={menu?'shown':''}><div className="brand"><span>{brand.logo?<img src={'/api/store?media='+brand.logo} alt=""/>:<Store size={22}/>}</span>{brand.name==='TECHBOUTIQUE'?<>TECH<span>BOUTIQUE</span></>:brand.name}</div>{s&&<b className="ownShop">{s.name}</b>}
 {(db.root||admin)&&<input className="navSearch" type="search" placeholder={tr('Rechercher une rubrique')} value={navFilter} onChange={e=>NF(e.target.value)}/>}
 {groups.map(([k,items])=>[k,items.filter(t=>tr(t).toLowerCase().includes(navFilter.toLowerCase()))]).map(([k,items])=>items.length?<div key={k}><h4>{tr(k)}</h4>{items.map(t=>{let Icon=db.root?ico[labels.indexOf(t)]:icons[t]||extraIcons[t]||CreditCard;return <button key={t} className={active===t?'chosen':''} onClick={()=>nav(t)}><Icon size={18}/>{tr(t)}{t==='Commandes'&&<b>{s.orders.filter(o=>o.status==='En attente').length}</b>}{t==='Paiements'&&<b>{s.orders.filter(o=>o.payment==='À vérifier').length}</b>}</button>})}</div>:null)}
 <div className="profile">{db.root?db.profile?.name||db.job:role||'Client'}<small>{db.user}</small>{db.demo?<a href="/marche">Quitter la simulation</a>:<a href="/signout-with-chatgpt?return_to=/" target="_top">{tr("Déconnexion")}</a>}</div></aside>
 <main>{db.demo&&<DemoBar s={s}/>}<header><button className="burger" aria-label="Menu" onClick={()=>U(true)}><Menu/></button><div><b>{s?.name||brand.name}</b> <span className="sub">{db.root?db.job:active==='Marché'?'Client':role}</span></div><div className="right"><button className="ghost" aria-label="Thème clair ou sombre" onClick={()=>{document.body.classList.toggle('night');localStorage.setItem('tb.night',document.body.classList.contains('night')?'1':'0')}}>◐</button><span className="chip">{busy?'Mise à jour':db.demo?'Démo':tr('En ligne')}</span>{btn(<RefreshCw aria-label="Actualiser" size={17}/>,()=>run(),'ghost')}</div></header>
 <div className="content"><div className="heading"><div><h1>{active==='Accueil'?'Vue d’ensemble':active==='Marché'?'Marché en ligne':tr(active)}</h1>{db.root&&<small>{[db.job,db.today.split('-').reverse().join('/'), 'v'+db.config.version].join(' · ')}</small>}{active==='Accueil'&&<small>{s.town} · {s.name} · Formule {s.plan}</small>}</div>{active==='Accueil'&&seller&&btn(<><Plus size={18}/>Nouvelle vente</>,()=>nav('Ventes'))}</div>
 {!db.root&&db.staffInvites?.map(x=><section key={x.id}><h2>{x.name} · {x.role}</h2>{btn('Accepter l’affectation',()=>{S(x.id);run('acceptLocal',{sid:x.id},'Accueil')})}</section>)}{err&&!modal&&<p className="warning">{err}</p>}{!db.root&&db.invitations?.map(x=><section key={x.id}><h2>Administration de {x.name}</h2><p>Votre compte a été désigné pour gérer cette boutique à {x.town}.</p>{btn('Accepter la gestion',()=>{S(x.id);run('acceptAdmin',{sid:x.id},'Accueil')})}</section>)}{db.root?<Console key={active} active={active} db={db} api={api}/>:<><Notices db={db} s={s}/>{active==='Marché'?market():<Retail active={active} key={s.id+active} s={s} db={db} api={api}>{pages[active]?.()}</Retail>}</>}</div></main>
 {modal?.op==='product'&&admin?<ProductEditor shop={s} product={modal.product} demo={db.demo} close={()=>{F(null);E('')}} onSave={data=>run('product',data,'Produits')} busy={busy} error={err}/>:modal&&<div className="overlay"><form onSubmit={send}><div className="heading"><h2>{modal.title}</h2><button type="button" className="ghost" onClick={()=>{F(null);E('')}}><X size={18}/></button></div>{modal.body}{err&&<p className="warning">{err}</p>}{modal.op&&<button type="submit" className="save" disabled={busy}>{tr(modal.submit)}</button>}</form></div>}{notice&&<div className="toast">{notice}</div>}</div>
}

