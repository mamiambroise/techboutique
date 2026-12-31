'use strict'
const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const icon=i=>'<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#i'+i+'"/></svg>'
const btn=(act,title,cls='',v='',aria='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" data-v="'+esc(v)+'" '+(aria?'aria-label="'+esc(aria)+'"':'')+'>'+title+'</button>'
const link=(url,title,cls='primary')=>'<a target="_self" class="'+cls+'" href="'+esc(url)+'">'+title+'</a>'
const currency=v=>Number(v).toLocaleString('fr-FR')+' Ar',key=p=>p.sid+'~'+p.id
const apk=location.pathname.startsWith('/apk'),params=new URLSearchParams(location.search),clientLink=params.has('client')
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem('tb.'+k))??f}catch{return f}}
const save=(k,v)=>{try{localStorage.setItem('tb.'+k,JSON.stringify(v))}catch{}}
const empty=()=>({catalog:[],directory:[],profile:{},orders:[],requests:[],plans:[],ads:[]})
let d=empty(),demo=false,busy=false,offline=false,tab='home',selected='',category='',shop='',search='',cart={},periods={},fav=[],timer,prior='home',ready=false
const id=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const toast=t=>{clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',3900)}
const tabs=[['home','Store','Accueil'],['inbox','Chat','Messages'],['cart','ShoppingCart','Panier'],['orders','ShoppingBag','Achats'],['account','UserRound','Compte']]
const art='<svg class="art" viewBox="0 0 190 200" aria-hidden="true"><circle cx="100" cy="100" r="76" fill="#ffffff0c"/><circle cx="100" cy="100" r="89" stroke="#ffffff22" stroke-dasharray="5 6" fill="none"/><g transform="rotate(9 99 108)"><path d="M63 76V55a34 34 0 0 1 68 0v21" fill="none" stroke="#fff" stroke-width="9"/><path d="M32 62H148L163 168H22Z" fill="#52d8ae"/><path d="M32 62H129L142 168H22Z" fill="#b4f6db"/><path d="M53 87c3 48 56 48 59 0" fill="none" stroke="#097863" stroke-width="9" stroke-linecap="round"/><path d="m118 119 37-9 23 18-37 11z" fill="#ffdd83"/><path d="m118 119 23 20v43l-23-21" fill="#e99737"/><path d="m141 139 37-11v43l-37 11" fill="#ffc457"/><path d="m136 114 23 19v14" fill="none" stroke="#fff3cc" stroke-width="8"/></g><path d="M158 25l5 14 13 4-13 5-5 13-5-13-13-5 13-4zM24 29l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#ffc85c"/></svg>'
let deep9=false,excerpt9=''
const glyphs={
 Chat:'<path d="M21 11a9 9 0 0 1-13 8l-6 2 2-5a9 9 0 1 1 17-5"/><path d="M8 10h8M8 14h5"/>',
 Bell:'<path d="M18 9a6 6 0 0 0-12 0c0 6-3 7-3 8h18c0-1-3-2-3-8M10 21h4"/>',
 Mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 1 0 14 0M12 17v5"/>',
 Send:'<path d="m21 3-7 18-4-7-7-4zM10 14 21 3"/>'
}
$('#symbols svg').insertAdjacentHTML('beforeend',Object.entries(glyphs).map(([k,v])=>'<symbol id="i'+k+'" viewBox="0 0 24 24">'+v+'</symbol>').join(''))
let visualHits9=null,sort9='',city9='',compare9=[],saving=read('lite',false),mg=read('mg',false),fileSearch=''
const labels9={Accueil:'Fandraisana',Messages:'Hafatra',Panier:'Harona',Achats:'Vidy',Compte:'Kaonty',Boutiques:'Fivarotana',Favoris:'Ankafiziko','À découvrir':'Hojerena','Mes fichiers':'Rakitra',Tout:'Rehetra',Gratuit:'Maimaimpoana','Rechercher un produit':'Mitadiava entana','Voir le kit':'Jereo ny kit','Devenir boutique':'Manokatra fivarotana'}
const tr9=w=>mg&&labels9[w]||w
const pref9=key=>(demo?'demo.':'market.')+(d.email||'guest')+'.'+key
const list9=k=>read(pref9(k),[])
const remember9=(k,v)=>save(pref9(k),v)
const shots=['caméra','baskets','guide|boutique|bibliothèque','vidéoprojecteur','routeur','polo','4×4','salle|visite','tableau|licence|atelier','photographie','arche|décoration|emballage','capteur','câble','shirt|costume','minibus','internet|diagnostic|recharge|installation']
async function byPicture9(file){
 if(!file||file.size>10000000)throw Error('Choisissez une image de moins de 10 Mo.')
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=12
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 async function sample(url,tile=-1){
 const im=new Image()
 im.src=url;await im.decode()
 const w=im.width/(tile<0?1:4),h=im.height/(tile<0?1:4)
 ctx.fillStyle='#fff';ctx.fillRect(0,0,12,12)
 ctx.drawImage(im,tile<0?0:(tile%4)*w,tile<0?0:Math.floor(tile/4)*h,w,h,0,0,12,12)
 return ctx.getImageData(0,0,12,12).data
 }
 const src=URL.createObjectURL(file)
 let target
 try{target=await sample(src)}finally{URL.revokeObjectURL(src)}
 const cache=new Map(),hits=[]
 for(const p of d.catalog){
 const crop=demo?shots.findIndex(pattern=>RegExp(pattern,'i').test(p.name)):-1
 const url=crop>=0?'/selection.webp':p.photos?.length?'/api/market?media='+encodeURIComponent(p.photos[0]):''
 if(!url)continue
 const id=url+'#'+crop
 if(!cache.has(id)){
 if(cache.size>=80)continue
 try{const pixels=await sample(url,crop);cache.set(id,pixels.reduce((n,v,i)=>n+Math.abs(v-target[i]),0))}catch{continue}
 }
 hits.push([key(p),cache.get(id)])
 }
 if(!hits.length)throw Error('Aucune photo de produit à comparer.')
 visualHits9=hits.sort((a,b)=>a[1]-b[1]).slice(0,8).map(x=>x[0])
 category=shop=search=city9=sort9=''
 go('home')
}
function visual9(p){
 if(saving)return ''
 if(demo&&/pack connectivité|kit internet/i.test(p.name)&&!p.techzone?.photos?.length)return '<div class="artwork kit9"></div>'
 const n=shots.findIndex(pattern=>RegExp(pattern,'i').test(p.name))
 return demo&&n>=0?'<div class="artwork photo9" style="background-position:'+((n%4)*100/3)+'% '+(Math.floor(n/4)*100/3)+'%"></div>':''
}
const read9=sid=>remember9('seen.'+sid,(d.messages||[]).filter(m=>m.sid===sid).at(-1)?.id||'')
const unread9=sid=>{
 const last=(d.messages||[]).filter(m=>m.sid===sid).at(-1)
 return !!last&&last.from==='Boutique'&&last.id!==read(pref9('seen.'+sid),'')
}
const recent9=()=>list9('recent').map(product).filter(Boolean)
function heading9(title,cta=''){return '<div class="between bar9"><h2>'+esc(title)+'</h2>'+cta+'</div>'}
function section9(title,a){return a.length?heading9(title)+grid(a):''}
function productButtons9(p){
 return '<div class="row flow">'+btn('compare',compare9.includes(key(p))?'Retirer du comparatif':'Comparer','alt',key(p))+btn('share','Partager','alt',key(p))+btn('watch',list9('watch').some(x=>x.k===key(p))?'Désactiver l’alerte':'Alerte prix / stock','alt',key(p))+'</div>'+(compare9.length?btn('comparison','Comparer ma sélection ('+compare9.length+')','text'):'')
}
function home9(){
 if(d.maintenance)return emptyBox('Wrench','Marché en pause',d.maintenance,btn('reload','Actualiser','text'))
 if(d.office)return invite()
 if(offline&&!demo)return emptyBox('Wifi','Marché indisponible','Vérifiez votre connexion ou testez la démo.',btn('reload','Réessayer','primary')+btn('demo','Essayer la démo','alt'))
 const kit=demo&&d.catalog.find(x=>/pack connectivité|kit internet/i.test(x.name))
 const shown=d.catalog.filter(p=>!shop||p.sid===shop)
 const categories=[...new Set(shown.map(p=>p.cat).filter(k=>k&&k!=='Gratuit'))]
 const towns=[...new Set(d.directory.map(s=>s.town).filter(Boolean))]
 let out='<div class="search">'+icon('Search')+'<input type="search" aria-label="Rechercher" id="q" value="'+esc(search)+'" placeholder="'+tr9('Rechercher un produit')+'">'+'<label class="camera9" title="Rechercher par ressemblance visuelle">'+icon('Camera')+'<input id="byPic9" type="file" accept="image/*" aria-label="Recherche par photo"></label>'+btn('voice',icon('Mic'),'','', 'Recherche vocale')+'</div>'
 if(!visualHits9&&!shop&&!category&&!search&&!city9&&!sort9){
 if(kit||!d.catalog.length)out+='<section class="banner9 '+(kit?'':'welcome9')+'"><small>'+(demo?'TECHZONE · DÉMO':'TECHBOUTIQUE · MADAGASCAR')+'</small><h1>'+(kit?kit.name:'Le marché des boutiques')+'</h1><b>'+(kit?currency(kit.price):'Explorez nos boutiques de démonstration')+'</b>'+(kit?btn('detail','Voir le pack','light',key(kit)):btn('demo','Essayer le marché','light'))+'</section>'
 if(!d.catalog.length)return out+heading9('Espace visiteur')+'<div class="box stack"><p>Les boutiques préparent leurs offres. Les achats d’essai restent sur votre appareil.</p>'+login()+btn('request',tr9('Devenir boutique'),'alt')+link('/?gestion=1','Accès boutique','text')+'</div>'
 out+=d.ads.map(x=>'<div class="ad box"><small>Sponsorisé</small>'+(x.media?(/mp4$/.test(x.media)?'<video controls preload="none"':'<img alt="" loading="lazy"')+' src="/api/market?media='+encodeURIComponent(x.media)+'">'+(/mp4$/.test(x.media)?'</video>':''):'')+btn('shop',esc(x.title),'text',x.sid)+'</div>').join('')
 if(demo)out+='<div class="quick9">'+[['techzone','Laptop','Tech'],['mode','Shirt','Mode'],['location','Car','Location'],['numerique','FileDown','Numérique'],['resto','Utensils','Resto']].map(([k,i,n])=>btn('shop',icon(i)+n,'',k)).join('')+'</div>'
 }
 out+='<div class="between flow tools9">'+btn('shops',icon('Store')+tr9('Boutiques'),'text')+'<div class="row"><select aria-label="Ville" id="city9"><option value="">Toute ville</option>'+towns.map(t=>'<option '+(t===city9?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select><select aria-label="Tri" id="sort9">'+['','Prix croissant','Prix décroissant','Nouveautés','En stock','Promotions','Boutiques suivies'].map(x=>'<option value="'+x+'" '+(sort9===x?'selected':'')+'>'+(x||'Trier')+'</option>').join('')+'</select></div></div>'
 out+='<div class="chips">'+['',...(shown.some(p=>!p.price)?['Gratuit']:[]),...categories].map(x=>btn('cat',esc(tr9(x||'Tout')),'chip '+(category===x?'on':''),x)).join('')+'</div>'
 return out+'<div id="results">'+results9()+'</div>'+heading9('Vendre sur TECHBOUTIQUE',btn('request',tr9('Devenir boutique'),'alt'))
}
function results9(){
 const s=d.directory.find(x=>x.id===shop)
 let list=d.catalog.filter(p=>(!category||(category==='Gratuit'?p.price===0:p.cat===category))&&(!shop||p.sid===shop)&&(!city9||d.directory.some(x=>x.id===p.sid&&x.town===city9)))
 const norm=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 list=list.filter(p=>norm(search).trim().split(/\s+/).every(w=>norm([p.name,p.shop,p.cat,p.kind,p.variant].join(' ')).includes(w)))
 if(sort9==='Prix croissant')list.sort((a,b)=>a.price-b.price)
 if(sort9==='Prix décroissant')list.sort((a,b)=>b.price-a.price)
 if(sort9==='Nouveautés')list.reverse()
 if(sort9==='En stock')list=list.filter(p=>p.inStock)
 if(sort9==='Promotions')list=list.filter(p=>p.promoUntil)
 if(sort9==='Boutiques suivies')list=list.filter(p=>list9('follow').includes(p.sid))
 if(visualHits9)return heading9('Photos similaires',btn('reset','Effacer','text'))+'<p>Comparaison des couleurs et des formes sur cet appareil.</p>'+grid(visualHits9.map(product).filter(p=>list.includes(p)))
 const home=!shop&&!category&&!city9&&!sort9&&!search
 const header=s?'<div class="box space stack">'+heading9(s.name,btn('shop',icon('X'),'round','','Toutes les boutiques'))+'<p>'+esc([s.town,s.address,s.phone,s.description,s.delivery].filter(Boolean).join(' · '))+'</p><div class="row flow">'+btn('chat',icon('Chat')+' Message','primary',s.id)+btn('follow',list9('follow').includes(s.id)?'Ne plus suivre':'Suivre','alt',s.id)+(s.resellers&&d.client?(s.dealer?'<b>Revendeur · '+esc(s.dealer)+'</b>':btn('dealer','Devenir revendeur','alt',s.id)):'')+'</div></div>':''
 if(!list.length)return header+emptyBox('Search','Aucun résultat','Modifiez la recherche ou les filtres.',browse())
 if(!home)return header+heading9('Résultats · '+countShown9(list),btn('reset','Tout voir','text'))+grid(list)
 const featured=demo?['Caméra','Baskets','Créer sa','Vidéoprojecteur','Polo','4×4','Routeur','Salle Ravinala'].map(n=>list.find(x=>x.name.startsWith(n))).filter(Boolean):list.slice(0,8)
 const seen=recent9()
 const similar=list.filter(x=>seen.some(z=>z.cat===x.cat)&&!seen.includes(x)&&!featured.includes(x)).slice(0,4)
 // Aucun produit répété d'une section à l'autre du fil client.
 const recentShown=seen.filter(x=>!featured.includes(x)&&!similar.includes(x)).slice(0,4)
 const more=list.filter(x=>!featured.includes(x)&&!similar.includes(x)&&!recentShown.includes(x))
 return heading9(tr9('À découvrir'),btn('fav',icon('Heart')+tr9('Favoris'),'text'))+grid(featured)+section9('D’après vos visites',similar)+section9('Récemment consultés',recentShown)+section9('Autres articles',more)
}
function messages9(){
 if(!d.client)return invite()
 const list=d.directory.map(s=>({...s,last:d.messages?.filter(m=>m.sid===s.id).at(-1)})).sort((a,b)=>(b.last?.at||'').localeCompare(a.last?.at||''))
 return '<div class="box stack">'+list.map(s=>btn('chat','<span class="avatar9">'+icon('Store')+'</span><span><b>'+esc(s.name)+'</b><small>'+esc(s.last?.msg||'Démarrer une conversation')+'</small></span>'+(unread9(s.id)?'<i></i>':icon('ChevronRight')),'contact9',s.id)).join('')+(list.length?'':'Aucune boutique disponible.')+'</div>'
}
function thread9(){
 if(!d.client)return invite()
 const s=d.directory.find(x=>x.id===selected),messages=(d.messages||[]).filter(m=>m.sid===selected)
 read9(selected)
 return '<div class="box stack chat9">'+heading9(s?.name||'Conversation',btn('inbox','Messages','text'))+messages.map(m=>{
 const p=m.pid&&product(m.sid+'~'+m.pid)
 return '<div class="bubble9 '+(m.from==='Client'?'mine9':'')+'">'+(m.kind==='Devis'?'<strong>Demande de devis</strong><br>':'')+esc(m.msg)+(m.attachment?(/\.(ogg|m4a|wav|webm|mp3)$/.test(m.attachment)?'<audio controls preload="none" src="/api/market?chat='+encodeURIComponent(m.attachment)+'"></audio>':'<a href="/api/market?chat='+encodeURIComponent(m.attachment)+'" download>Télécharger la pièce jointe</a>'):'')+(m.kind==='Fichiers'?btn('library','Mes fichiers','alt'):'')+(p?btn('proposal',esc(m.qty+' × '+p.name)+' · '+currency(cost(p,m.qty)*m.qty)+' · Voir l’offre','alt',m.id):'')+'<small>'+esc(new Date(m.at).toLocaleString('fr-FR',{timeZone:'Indian/Antananarivo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))+'</small></div>'
 }).join('')+(!messages.length?'<p>Discutez avec la boutique, demandez une disponibilité ou un devis.</p>':'')+(s?'<form id="message" class="stack"><input type="hidden" name="sid" value="'+esc(s.id)+'"><label class="check8"><input name="quote" type="checkbox">Demander un devis</label>'+(demo?'':'<details><summary>Joindre une photo, un PDF ou un audio</summary><label>5 Mo maximum<input name="attachment" type="file" accept="image/jpeg,image/png,image/webp,application/pdf,audio/*"></label></details>')+'<div class="row"><input aria-label="Message" placeholder="Votre message" name="message" value="'+esc(thread)+'" maxlength="450" required><button aria-label="Envoyer" class="primary">'+icon('Send')+'</button></div></form>':'')+'</div>'
}
const sample9=['TECHBOUTIQUE • Guide de démarrage\n1. Choisissez vos produits.\n2. Calculez vos coûts et vos prix.\n3. Publiez votre première offre.\n4. Suivez les commandes et les encaissements.','Poste,Montant (Ar)\nStock,300000\nTransport,50000\nCommunication,20000\nTotal,370000','Checklist de lancement\n□ Préparer le catalogue\n□ Photographier les articles\n□ Configurer la livraison\n□ Vérifier les règlements']
const fileUrl9=(o,f)=>'/api/market?sid='+encodeURIComponent(o.sid)+'&order='+encodeURIComponent(o.id)+'&download='+encodeURIComponent(f.pid)+'&index='+f.index
async function fetch9(o,f){
 if(demo)return new Blob([sample9[f.index%3]],{type:'text/plain;charset=utf-8'})
 const res=await fetch(fileUrl9(o,f))
 if(!res.ok)throw Error('Fichier indisponible. Contactez la boutique.')
 return await res.blob()
}
function download9(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function grantCard9(o,g,fileIndex){
 const labels={file:'Fichier',video:'Vidéo / formation',link:'Lien externe',licence:'Licence',instructions:'Instructions'}
 const expires=g.access?.days?new Date(new Date(g.grantedAt).getTime()+g.access.days*86400000):null
 const expired=expires&&Date.now()>expires.getTime()
 const left=g.access?.downloads==null?null:Math.max(0,g.access.downloads-(g.downloadsUsed||0))
 const ext=g.type==='file'?(g.name||'').split('.').at(-1).toUpperCase():(labels[g.type]||g.type).slice(0,4).toUpperCase()
 let body=''
 if(g.type==='licence')body=g.licences?.length?g.licences.map(code=>'<div class="between"><code>'+esc(code)+'</code>'+btn('copyLicence','Copier','alt',code)+'</div>').join(''):'<small>Licence en attente : stock épuisé, contactez la boutique.</small>'
 else if(g.type==='instructions')body='<p>'+esc(g.text||'')+'</p>'
 else if(g.type==='video'||g.type==='link')body=expired?'<small>Accès expiré.</small>':'<a class="alt" target="_blank" rel="noopener" href="'+esc(g.url||'#')+'">Ouvrir</a>'
 const base=g.type==='file'?(g.name||'').replace(/\.[^.]+$/,''):''
 const derived=g.type==='file'&&g.name&&(!g.title||g.title===g.name||g.title.toLowerCase()===base.toLowerCase())
 const heading=derived?g.name:(g.title||labels[g.type]||g.type)
 const meta=[labels[g.type]||g.type,g.type==='file'&&g.name&&!derived?g.name:'',g.size?size9(g.size):'',demo&&g.type==='file'?'exemple de démonstration':'',expired?'Expiré':expires?'Expire le '+expires.toLocaleDateString('fr-FR'):'Accès sans expiration',left!=null?plural9(left,'téléchargement restant','téléchargements restants'):''].filter(Boolean).join(' · ')
 const action=g.type==='file'&&fileIndex!=null&&!expired?btn('download',icon('FileDown')+' Télécharger','alt',o.id+'~'+fileIndex):''
 return '<div class="file9"><b>'+esc(ext)+'</b><span>'+esc(heading)+'<small>'+esc(meta)+'</small>'+body+action+'</span></div>'
}
function library9(){
 if(!d.client)return invite()
 const orders=d.orders.filter(x=>x.files?.length||x.digitalGrants?.length)
 const pending=d.orders.filter(x=>x.digitalPending)
 const pendingHtml=pending.length?'<section class="box stack"><h2>Accès en attente</h2>'+pending.map(o=>{
  const names=[...new Set(o.lines.map(l=>l.name).filter(Boolean))]
  return '<p>Votre achat '+(names.length?'« '+esc(names.join(' · '))+' » ':'')+'attend la confirmation du paiement par la boutique. Il apparaîtra ici dès le paiement intégral confirmé ; un acompte partiel ne donne pas encore accès.</p>'
 }).join('')+(demo?'<small>Simulation : utilisez « Simuler un paiement réussi » dans Achats pour tester l’accès.</small>':'')+'</section>':''
 if(!orders.length)return pendingHtml||emptyBox('FileDown','Votre bibliothèque','Vos fichiers seront disponibles dès le paiement intégral confirmé. Les articles numériques gratuits sont accessibles dès la commande.',demo?btn('shop','Découvrir Kanto Digital','primary','numerique'):browse())
 return pendingHtml+orders.map(o=>{
  const grants=o.digitalGrants||[]
  const grantNames=new Set(grants.filter(g=>g.type==='file').map(g=>g.name))
  const extraFiles=(o.files||[]).map((f,index)=>({f,index})).filter(({f})=>!grantNames.has(f.name))
  const count=grants.length+extraFiles.length
  const pids=new Set([...grants.map(g=>g.pid),...extraFiles.map(({f})=>f.pid)].filter(Boolean))
  const bought=[...new Set(o.lines.filter(l=>!pids.size||pids.has(l.pid)).map(l=>l.name).filter(Boolean))]
  const title=(bought.length?bought:[...new Set([...grants.map(g=>g.title),...extraFiles.map(({f})=>f.title||f.name)])]).join(' · ')
  return '<section class="box stack"><small>'+esc(o.shop)+' · '+dateFr9(o.date)+'</small><div class="success9">'+icon('CircleCheck')+(o.total?'Paiement confirmé':'Achat gratuit')+' · '+plural9(count,'contenu','contenus')+'</div><h2>'+esc(title)+'</h2>'+
  grants.map(g=>grantCard9(o,g,g.type==='file'?(o.files||[]).findIndex(f=>f.name===g.name):null)).join('')+
  extraFiles.map(({f,index})=>{
   const ext=f.name.split('.').at(-1).toUpperCase(),k=o.id+'~'+index
   return '<div class="file9"><b>'+esc(ext)+'</b><span>'+esc(f.name)+'<small>'+esc([demo?'Exemple de démonstration':'',size9(f.size),o.downloads?.[index]?'Téléchargement demandé':''].filter(Boolean).join(' · '))+'</small></span>'+btn('download',icon('FileDown'),'round',k,'Télécharger '+f.name)+'</div>'
  }).join('')+((o.files?.length>1&&o.files.reduce((n,f)=>n+f.size,0)<60000000)?btn('zip',icon('FileDown')+' Tout télécharger (.zip)','primary',o.id):'')+btn('chat','Contacter la boutique','alt',o.sid)+'</section>'
 }).join('')
}
function alerts9(){
 let a=list9('watch').map(x=>({...x,p:product(x.k)})).filter(x=>x.p)
 return '<div class="box stack">'+heading9('Activité récente')+(d.messages||[]).filter(x=>x.from==='Boutique').slice(-6).reverse().map(x=>btn('chat',esc(x.shop+' · '+x.msg),'alt',x.sid)).join('')+d.orders.slice(0,5).map(o=>btn('orders',esc(o.shop+' · '+o.payment+' · '+o.status),'alt')).join('')+heading9('Alertes de prix et de stock')+(a.length?a.map(x=>btn('detail',esc(x.p.name+' · '+(x.p.price<x.price?'Prix en baisse · ':!x.stock&&x.p.inStock?'De retour · ':'')+currency(x.p.price)),'alt',x.k)).join(''):'<p>Activez les alertes depuis une fiche article.</p>')+'</div>'
}

function demoData(client){return SimShop.client(client)}
function hydrate(x){
 d=x;ready=true
 const list=d.catalog.map(key)
 cart={};periods={};fav=[];rentCart={};restoCart={}
 const restore=o=>{
 if(!o)return
 for(let k of list)if(Number.isInteger(o.cart?.[k])&&o.cart[k]>0&&o.cart[k]<=999){cart[k]=o.cart[k];if(Number.isInteger(o.periods?.[k])&&o.periods[k]>=1&&o.periods[k]<=365)periods[k]=o.periods[k]}
 if(Array.isArray(o.fav))fav=[...new Set([...fav,...o.fav.filter(k=>list.includes(k))])]
 }
 if(demo){const bag=read('demoBag9',{});if(bag&&bag.v===2){restore(bag);if(bag.rentCart)for(const k of list)if(bag.rentCart[k])rentCart[k]=bag.rentCart[k];if(bag.restoCart)for(const k of list)if(bag.restoCart[k])restoCart[k]=bag.restoCart[k]}}
 else if(!d.client)restore(read('guest',{}))
 if(d.client)restore({fav:d.profile.favorites})
 if(!demo&&!apk)try{
 if(location.hash.length>1&&clientLink){
 let value=JSON.parse(decodeURIComponent(location.hash.slice(1)));restore(value);sessionStorage.setItem('transfer',JSON.stringify({cart,fav,periods}));history.replaceState({},'',location.pathname+location.search)
 }
 if(d.client){restore(JSON.parse(sessionStorage.getItem('bag.'+d.email)));restore(JSON.parse(sessionStorage.getItem('transfer')));sessionStorage.removeItem('transfer')}
 }catch{}
 if(!d.directory.some(s=>s.id===shop))shop=''
 if(!deep9&&params.get('article')&&product(params.get('article'))){deep9=true;tab='detail';selected=params.get('article')}
 persist()
}
function persist(){
 if(demo)save('demoBag9',{v:2,cart,fav,periods,rentCart,restoCart})
 else if(!d.client)save('guest',{cart,fav,periods})
 else try{sessionStorage.setItem('bag.'+d.email,JSON.stringify({cart,periods}))}catch{}
}
function saveView9(){try{sessionStorage.setItem('tb.view9',JSON.stringify({tab,selected,shop,category,search}))}catch{}}
function restoreView9(){try{const v=JSON.parse(sessionStorage.getItem('tb.view9'));if(!v)return false
 const ok=['home','orders','restoOrders','library','subs','rentals','cart','account','inbox','fav','alerts','shops','detail']
 if(!ok.includes(v.tab))return false
 if(v.tab==='detail'&&!product(v.selected))return false
 if(['orders','restoOrders','library','subs','rentals'].includes(v.tab)&&!d.client)return false
 tab=v.tab;selected=v.selected||'';shop=v.shop||'';category=v.category||'';search=v.search||'';return true}catch{return false}}
function go(t,v=''){if(t==='detail')prior=tab;tab=t;selected=v;saveView9();render();scrollTo(0,0)}
function demoSecours(){
 $('main').innerHTML='<div class="box center stack"><h2>Le marché de démonstration n’a pas pu s’ouvrir</h2><p>Les données d’essai enregistrées sur cet appareil sont illisibles. Réinitialisez les essais pour repartir sur la démonstration propre ; aucune donnée réelle n’est concernée.</p>'+btn('resetDemo','Réinitialiser les essais et rouvrir','primary')+'</div>'
}
function startDemo(logged){
 draft={};except.clear();contact='';demo=true;offline=false;shop=category=search=''
 const attempt=()=>{
  hydrate(demoData(logged))
  if(d.directory.some(x=>x.id===params.get('boutique')))shop=params.get('boutique')
  if(deep9&&tab==='detail')render();else if(restoreView9())render();else go('home')
 }
 try{attempt()}
 catch{
  // Données locales de simulation corrompues : repartir proprement.
  try{localStorage.removeItem('tb.shops.v9');localStorage.removeItem('tb.sim.orders.v1');localStorage.removeItem('tb.demoBag9')}catch{}
  try{attempt();setTimeout(()=>toast('Données de simulation réinitialisées'),50)}
  catch{demoSecours()}
 }
}
async function live(){
 demo=false;offline=false;busy=true
 if(apk&&!ready){$('main').innerHTML='<div class="hero">'+art+'<small>Madagascar · Ar</small><h1>TECHBOUTIQUE</h1><p>Connexion au marché…</p>'+btn('demo','Essayer la démo','light')+'</div>'}
 let ctrl=new AbortController(),alarm=setTimeout(()=>ctrl.abort(),10000)
 try{
 const res=await fetch('/api/market'+(apk?'?visitor=1':''),{cache:'no-store',signal:ctrl.signal})
 if(demo)return
 if(!res.ok)throw Error()
 const x=await res.json()
 if(!Array.isArray(x.catalog))throw Error()
 hydrate(x)
 }catch{if(demo)return;offline=true;if(!ready){d=empty();ready=true}}
 finally{clearTimeout(alarm);busy=false}
 if(tab==='home')restoreView9()
 if(clientLink&&!apk&&tab==='home'&&!d.client)tab='account'
 if(clientLink&&d.client&&Object.keys(cart).length&&tab==='home')tab='cart'
 render()
}
function login(light=false){
 if(demo)return btn('demoLogin','Utiliser le compte Mialy',light?'light':'primary')
 if(d.office)return link('/?gestion=1','Espace de gestion',light?'light':'primary')
 const href=apk?'/marche.html?client=1#'+encodeURIComponent(JSON.stringify({cart,fav,periods})):d.login
 return href?link(href,apk?'Ouvrir mon compte client':'Se connecter à TECHBOUTIQUE',light?'light':'primary'):''
}
function invite(){
 return '<div class="box stack"><h2>'+ (d.office?'Compte plateforme':'Compte client')+'</h2><p>'+(d.office?'Pour passer une commande, utilisez un compte client distinct.':demo?'Testez une commande fictive, sans inscription.':apk?'Pour vous connecter et commander, poursuivez dans votre navigateur avec votre panier.':'Connectez-vous pour envoyer une commande et suivre son traitement.')+'</p>'+login()+(d.office&&d.logout?link(d.logout,'Se déconnecter','alt'):'')+'</div>'
}
function emptyBox(ic,h,t,action=''){return '<div class="box center stack">'+icon(ic)+'<h2>'+h+'</h2><p>'+esc(t)+'</p>'+action+'</div>'}
const browse=()=>btn('reset','Parcourir le marché','primary')
const coverTone9=p=>({vert:'#0c816d',bleu:'#2761bd',violet:'#6052cd',orange:'#c96a12',rose:'#c23a6b'}[p.digital?.cover]||'#0c816d')
function artFor(p){
 if(!saving&&p.digital?.coverImage&&/^data:image\//.test(p.digital.coverImage)){const tone=coverTone9(p);return '<img loading="lazy" alt="Couverture de '+esc(p.name)+'" class="artwork fit8 cover9" style="background:'+tone+'" src="'+esc(p.digital.coverImage)+'">'}
 if(p.mode?.photos?.[0]&&/^data:image\//.test(p.mode.photos[0]))return '<img loading="lazy" alt="Photo de '+esc(p.name)+'" class="artwork fit8 cover9" src="'+esc(p.mode.photos[0])+'">'
 if(p.techzone?.photos?.[0]&&/^data:image\//.test(p.techzone.photos[0]))return '<img loading="lazy" alt="Photo de '+esc(p.name)+'" class="artwork fit8 cover9" src="'+esc(p.techzone.photos[0])+'">'
 if(p.location?.photos?.[0]&&/^data:image\//.test(p.location.photos[0]))return '<img loading="lazy" alt="Photo de '+esc(p.name)+'" class="artwork fit8 cover9" src="'+esc(p.location.photos[0])+'">'
 if(p.resto?.photos?.[0]&&/^data:image\//.test(p.resto.photos[0]))return '<img loading="lazy" alt="Photo de '+esc(p.name)+'" class="artwork fit8 cover9" src="'+esc(p.resto.photos[0])+'">'
 if(visual9(p))return visual9(p)
 if(!saving&&p.photos?.length)return '<img loading="lazy" alt="" class="artwork fit8" src="/api/market?media='+encodeURIComponent(p.photos[0])+'">'
 const n=p.name.toLowerCase(),i=/vidéoprojecteur/.test(n)?'Projector':/minibus|4×4/.test(n)?'Car':/salle/.test(n)?'Building2':/arche|décoration/.test(n)?'Flower2':/baskets/.test(n)?'Footprints':/polo|t-shirt|costume/.test(n)?'Shirt':p.kind==='Numérique'?'FileDown':p.kind==='Ticket'?'Ticket':p.kind==='Recharge'?'Smartphone':/caméra|camera/.test(n)?'Camera':/routeur|router/.test(n)?'Router':/écouteur|casque/.test(n)?'Headphones':/portable|ordinateur/.test(n)?'Laptop':/forfait|internet/.test(n)?'Wifi':/installation/.test(n)?'Wrench':/kit/.test(n)?'Boxes':/téléphone/.test(n)?'Smartphone':'Package'
 let tone=['#e1eefc','#dbf5ec','#ffeaca','#ebe5ff','#fbe3e8','#def0f2'][d.catalog.indexOf(p)%6]
 return '<div class="artwork" style="--tone:'+tone+'">'+icon(i)+'</div>'
}
const favBtn=p=>btn('heart',icon('Heart'),'fav '+(fav.includes(key(p))?'on':''),key(p),fav.includes(key(p))?'Retirer des favoris':'Ajouter aux favoris')
function grid(a){const seenMode=new Set();a=a.filter(p=>{if(!p.mode)return true;const k=p.sid+'~'+p.series;if(seenMode.has(k))return false;seenMode.add(k);return true});return '<div class="grid">'+a.map(p=>'<article class="card">'+btn('detail',artFor(p)+'<small>'+esc(p.shop)+'</small><b>'+esc(p.name)+'</b>','show',key(p))+favBtn(p)+excerptBadge9(p)+((p.techzone?.demoPrice||p.location?.demoPrice||p.resto?.demoPrice)?'<div class="excerptBadgeRow9"><span class="tag excerptTag9">Prix de démonstration</span></div>':'')+((p.resto?.dishOfDay)?'<div class="excerptBadgeRow9"><span class="tag excerptTag9">Plat du jour</span></div>':'')+((p.resto&&!p.inStock)?'<div class="excerptBadgeRow9"><span class="tag excerptTag9">Rupture du jour</span></div>':'')+'<div class="between"><strong>'+priceLabel(p.price)+(p.kind==='Location'||p.kind==='Abonnement'?'<small>par '+esc(p.unit)+'</small>':'')+'</strong>'+(p.inStock?btn('detail',icon('Plus'),'add',key(p),'Ajouter '+p.name+' au panier'):p.location?'<small>Complet sur les 60 prochains jours</small>':p.resto?'<small>Revenez demain</small>':'<small>Épuisé</small>')+'</div></article>').join('')+'</div>'}
const countShown9=a=>{const seen=new Set();let n=0;for(const p of a){if(p.mode){const k=p.sid+'~'+p.series;if(seen.has(k))continue;seen.add(k)}n++}return n}
const product=k=>d.catalog.find(x=>key(x)===k)
function features(p){
 if(p.location||p.resto)return ''
 const group=!p.mode&&p.series&&p.kind==='Variantes'?d.catalog.filter(x=>x.kind===p.kind&&x.sid===p.sid&&x.series===p.series):[]
 return (group.length>1?'<div class="chips">'+group.map(x=>btn('variant',esc(x.variant||x.name),'chip '+(key(x)===key(p)?'on':''),key(x))).join('')+'</div>':'')+
 (p.attributes||[]).map(([name,val])=>'<div class="between prop"><small>'+esc(name)+'</small><b>'+esc(val)+'</b></div>').join('')+
 (p.kind==='Location'?'<p>Ajustez la durée dans le panier et indiquez vos dates. La boutique les confirmera. La caution est séparée du prix de location.</p>':'')
}
function digitalDetail9(p){
 if(!p.digital)return ''
 const labels={file:'Fichier à télécharger',video:'Formation vidéo',link:'Accès par lien',licence:'Clé de licence',instructions:'Instructions'}
 const free=+p.price===0
 const access=p.digital.access?.days?'Accès '+p.digital.access.days+' jours':p.digital.access?.downloads?plural9(p.digital.access.downloads,'téléchargement','téléchargements'):'Accès à vie'
 const delivery=free?'Accès immédiat dès la commande gratuite, sans paiement':p.digital.delivery==='automatique'?'Livraison automatique après paiement intégral confirmé':'Activation par la boutique après paiement'
 return '<div class="box stack"><h2>Contenu numérique</h2>'+(p.digital.description?'<p>'+esc(p.digital.description)+'</p>':'')+
 '<p>'+esc(access)+' · '+esc(delivery)+'</p>'+
 (p.digital.contents||[]).map(c=>'<div class="between prop"><small>'+esc(c.type==='file'&&c.fileKind?c.fileKind:labels[c.type]||c.type)+'</small><b>'+esc(c.title)+(c.visibility==='avant'?' · aperçu':free?' · dès la commande gratuite':' · après paiement')+'</b>'+(c.text?'<p>'+esc(c.text)+'</p>':'')+'</div>').join('')+
 (+p.price>0&&p.digital.excerpt?btn('excerpt',icon('FileDown')+' Lire l’extrait gratuit'+(excerptPages9(p)?' · '+plural9(excerptPages9(p),'page','pages'):''),'alt',key(p)):'')+
 (p.digital.licenceAvailable!=null?'<small>'+plural9(p.digital.licenceAvailable,'licence disponible','licences disponibles')+'</small>':'')+'</div>'
}

function excerptReader9(){
 const p=product(excerpt9)
 if(!p||+p.price===0||!p.digital?.excerpt)return ''
 const ex=p.digital.excerpt,total=+ex.totalPages||0,known=total>0||ex.pagesKnown
 // Même logique que le résumé public : borné si le total réel est connu ;
 // inconnu (ancien produit) = aucun total inventé, 1 page d'exemple au plus.
 const pages=known?Math.max(1,Math.min(10,+ex.pages||3,total||10)):1
 let body=''
 if(ex.image&&/^data:image\//.test(ex.image)){
  body='<div class="excerptPage9"><img alt="Extrait de '+esc(p.name)+'" src="'+esc(ex.image)+'"><small>'+(known?'Extrait fourni par la boutique':'Extrait d’exemple — simulation')+'</small></div>'
 }else{
  for(let i=1;i<=pages;i++){
   body+='<div class="excerptPage9">'+(i===1&&p.digital.coverImage?'<img alt="Couverture de '+esc(p.name)+'" style="background:'+coverTone9(p)+'" src="'+esc(p.digital.coverImage)+'">':'')+
   '<small>'+(known?'Page '+i+'/'+pages+' · Extrait gratuit':'Extrait d’exemple — simulation')+'</small><h3>'+esc(p.name)+'</h3>'+
   '<p>'+esc(i===1?(p.digital.description||'Découvrez le début de ce produit numérique.'):'La suite de l’extrait se lira ici. En simulation, les pages sont un aperçu étiqueté : le fichier complet reste réservé aux acheteurs.')+'</p>'+
   '<p><small>Format : '+esc(ex.format||p.digital.format||'Numérique')+(ex.fileName?' · Extrait : '+esc(ex.fileName):'')+'</small></p></div>'
  }
 }
 const head=known?'Extrait gratuit · simulation ('+plural9(pages,'page','pages')+')':'Extrait d’exemple — simulation'
 const intro=known?'Cet aperçu montre uniquement l’extrait offert par la boutique. Le fichier complet est disponible dans « Mes fichiers » après paiement intégral confirmé.':'Le nombre de pages de ce document n’est pas encore connu : cet aperçu d’exemple ne promet aucun total. Le vrai extrait sera généré côté serveur ; le fichier complet reste réservé aux acheteurs, dans « Mes fichiers » après paiement intégral confirmé.'
 return '<div class="excerptOverlay9" role="dialog" aria-label="Extrait gratuit de '+esc(p.name)+'"><div class="excerptBox9 stack">'+
 '<div class="between"><div><small>'+head+'</small><h2>'+esc(p.name)+'</h2></div>'+btn('closeExcerpt','Fermer','alt')+'</div>'+
 '<p>'+intro+'</p>'+
 body+btn('closeExcerpt','Fermer l’extrait','primary')+'</div></div>'
}
let modeSel={series:'',size:'',color:''}
let rentSel={},rentCart={}
let restoSel={},restoCart={}
const rentToday9=()=>new Date(Date.now()+10800000).toISOString().slice(0,10)
const dateFr9=x=>x?String(x).slice(0,10).split('-').reverse().join('/'):'—'
// Saisie française JJ/MM/AAAA (les champs date natifs s'affichent en
// MM/JJ/AAAA sur certains téléphones) : retourne l'ISO ou null.
const parseFrDate9=v=>{const m=String(v||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(!m)return null
 const iso=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')
 const dt=new Date(iso+'T00:00:00Z')
 return !isNaN(dt)&&dt.toISOString().slice(0,10)===iso?iso:null}
const rentAdd9=(x,n)=>new Date(Date.parse(x+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
const rentDays9=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)
function rentQuote9(p,sel){
 const z=p.location,q=Math.max(1,sel.qty||1)
 let duration=1,unit=z.rateUnit,base=0
 if(unit==='heure'){duration=Math.max(1,sel.hours||2);base=z.priceHour*duration}
 else if(unit==='événement'){duration=1;base=z.priceEvent||z.priceDay}
 else{duration=Math.max(1,rentDays9(sel.start,sel.end)+1)
  if(sel.hours>0&&z.priceHour>0&&duration===1){unit='heure';duration=Math.max(1,sel.hours);base=z.priceHour*duration}
  else base=z.priceDay*duration}
 const subtotal=base*q
 const discount=(unit==='jour'&&z.discountDays>0&&duration>=z.discountDays&&z.discountPct>0)?Math.round(subtotal*Math.min(90,z.discountPct)/100):0
 const deliveryFee=sel.delivery?z.deliveryFee:0
 const total=subtotal-discount+deliveryFee
 const deposit=z.depositWaived?0:z.deposit*q
 const acompte=Math.round(total*(z.acomptePct??30)/100)
 return {duration,unit,qty:q,subtotal,discount,deliveryFee,total,deposit,acompte,reste:total-acompte}
}
function rentTaken9(p,start,end){
 let n=0
 for(const b of p.location.bookings||[])if(b.start<=end&&start<=b.end)n+=b.qty||1
 return n
}
const rentBlocked9=(p,start,end)=>(p.location.blocks||[]).some(b=>b.start<=end&&start<=b.end)
function rentAvail9(p,sel){
 if(!sel.start||!sel.end||sel.end<sel.start)return {ok:false,reason:'Choisissez des dates valides.'}
 if(sel.start<rentAdd9(rentToday9(),p.location.leadDays||0))return {ok:false,reason:'Réservation au moins '+(p.location.leadDays||0)+' jour(s) à l’avance.'}
 if(rentBlocked9(p,sel.start,sel.end))return {ok:false,reason:'Période bloquée par la boutique (maintenance ou indisponible).'}
 const free=Math.max(0,p.location.qty-rentTaken9(p,sel.start,sel.end))
 return {ok:free>=(sel.qty||1),free,reason:free>0?'':'Tous les exemplaires sont déjà réservés sur ces dates.'}
}
function rentSelFor9(p){
 const k=key(p)
 if(!rentSel[k]){
  const start=rentAdd9(rentToday9(),Math.max(1,p.location.leadDays||1))
  rentSel[k]={start,end:p.location.rateUnit==='événement'?start:rentAdd9(start,1),hours:p.location.rateUnit==='heure'?4:0,qty:1,delivery:false}
 }
 return rentSel[k]
}
function locationDetail9(p){
 if(!p.location)return ''
 const z=p.location,sel=rentSelFor9(p),quote=rentQuote9(p,sel),avail=rentAvail9(p,sel)
 const prop=(k,v)=>v?'<div class="between prop"><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>':''
 const req=[z.requirements?.idDoc?'Pièce d’identité requise':'',z.requirements?.licence?'Permis de conduire requis':'',z.requirements?.contract?'Contrat de location à signer':'',z.requirements?.etatLieux?'État des lieux au départ et au retour':''].filter(Boolean)
 let cal='<div class="chips" aria-label="Calendrier de disponibilité (28 prochains jours)">'
 for(let i=0;i<28;i++){
  const day=rentAdd9(rentToday9(),i)
  const out=rentBlocked9(p,day,day)||rentTaken9(p,day,day)>=z.qty
  const inSel=day>=sel.start&&day<=sel.end
  cal+='<button type="button" class="chip modeChip9 '+(inSel?'on':'')+(out?' modeOut9':'')+'" data-act="rentDay" data-v="'+day+'"'+(out?' disabled aria-disabled="true"':'')+' aria-label="'+dateFr9(day)+(out?' indisponible':' choisir cette date')+'">'+day.slice(8)+'/'+day.slice(5,7)+(out?' · complet':'')+'</button>'
 }
 cal+='</div>'
 return '<div class="box stack rentBox9"><h2>Location — choisissez vos dates</h2>'+
 (z.description?'<p>'+esc(z.description)+'</p>':'')+
 (z.demoPrice?'<p><small>Prix de démonstration (simulation) : ce prix n’est pas un tarif réel Mada Location.</small></p>':'')+
 (z.specs||[]).map(([k,v])=>prop(k,v)).join('')+
 prop('Tarif',(z.priceDay?currency(z.priceDay)+' / jour':'')+(z.priceDay&&z.priceHour?' · ':'')+(z.priceHour?currency(z.priceHour)+' / heure':'')+(z.priceEvent?currency(z.priceEvent)+' / événement':'')+(z.discountDays&&z.discountPct?' · -'+z.discountPct+' % dès '+z.discountDays+' jours':''))+
 prop('Caution',z.depositWaived?'Sans caution':currency(z.deposit)+' remboursable par exemplaire, séparée du prix')+
 (z.depositTerms&&!z.depositWaived?'<p><small>'+esc(z.depositTerms)+'</small></p>':'')+
 prop('Zone',z.deliveryZone)+
 prop('Acompte de réservation',(z.acomptePct??30)+' % à payer pour demander la réservation')+
 prop('Annulation','Jusqu’à '+z.cancelDays+' jour(s) avant : remboursement '+z.cancelRefundPct+' % de l’acompte')+
 (z.lateFee?prop('Retard',currency(z.lateFee)+' par jour/heure de retard'):'')+
 (req.length?'<p><small>'+esc(req.join(' · '))+'</small></p>':'')+
 (z.conditions?'<p><small>'+esc(z.conditions)+'</small></p>':'')+
 '<h3>Disponibilité</h3>'+cal+
 '<div class="duo"><label>Début (JJ/MM/AAAA)<input type="text" inputmode="numeric" autocomplete="off" placeholder="JJ/MM/AAAA" data-rent="start" value="'+dateFr9(sel.start)+'"></label>'+
 '<label>Fin (JJ/MM/AAAA)<input type="text" inputmode="numeric" autocomplete="off" placeholder="JJ/MM/AAAA" data-rent="end" value="'+dateFr9(sel.end)+'"></label>'+
 (z.priceHour?'<label>Heures (location horaire le même jour, 0 = journée)<input type="number" min="0" max="24" data-rent="hours" value="'+sel.hours+'"></label>':'')+
 '<label>Exemplaires<input type="number" min="1" max="'+z.qty+'" data-rent="qty" value="'+sel.qty+'"></label></div>'+
 (z.deliveryFee?'<label class="check8"><input type="checkbox" data-rent="delivery" '+(sel.delivery?'checked':'')+'>Livraison / installation ('+currency(z.deliveryFee)+' · '+esc(z.deliveryZone)+')</label>':'')+
 '<div class="between"><span>Durée</span><b>'+quote.duration+' '+esc(quote.unit)+(quote.duration>1?'s':'')+' × '+quote.qty+' exemplaire(s)</b></div>'+
 (quote.discount?'<div class="between"><span>Remise dégressive</span><b>-'+currency(quote.discount)+'</b></div>':'')+
 (quote.deliveryFee?'<div class="between"><span>Livraison / installation</span><b>'+currency(quote.deliveryFee)+'</b></div>':'')+
 '<div class="between"><span>Total location</span><b class="big">'+currency(quote.total)+'</b></div>'+
 '<div class="between"><span>Acompte à payer maintenant ('+(z.acomptePct??30)+' %)</span><b>'+currency(quote.acompte)+'</b></div>'+
 '<div class="between"><span>Reste à régler</span><b>'+currency(quote.reste)+'</b></div>'+
 (quote.deposit?'<div class="between"><span>Caution à la remise (séparée, remboursable)</span><b>'+currency(quote.deposit)+'</b></div>':'')+
 (avail.ok?'<p><small>Dates disponibles. L’acompte met la réservation en attente ; elle n’est confirmée et les dates bloquées qu’après paiement intégral vérifié par la boutique. Une preuve de paiement ne confirme pas la réservation.</small></p>'
  :'<p class="warning">'+esc(avail.reason)+'</p>')+
 (avail.ok?btn('rentAdd',icon('ShoppingCart')+' Réserver ces dates','primary',key(p)):'')+
 '</div>'
}
function rentals9(){
 if(!d.client)return invite()
 const items=[]
 for(const o of d.orders)for(const r of o.locationRentals||[])items.push({o,r})
 const bar='<div class="between flow bar9">'+btn('library',icon('FileDown')+' '+tr9('Mes fichiers'),'alt')+btn('subs',icon('Wifi')+' Mes abonnements','alt')+btn('rentals',icon('Car')+' Mes locations','primary')+btn('restoOrders',icon('Utensils')+' Mes commandes resto','alt')+btn('reload',icon('RefreshCw')+' Actualiser','text')+'</div>'
 if(!items.length)return bar+emptyBox('Car','Mes locations','Vos réservations de véhicules, matériel, salles et décoration apparaîtront ici.',demo?btn('shop','Découvrir Mada Location','primary','location'):browse())
 return bar+items.sort((a,b)=>a.r.start.localeCompare(b.r.start)).map(({o,r})=>{
  const due=o.total-(o.paid||0)
  return '<section class="box stack"><small>'+esc(o.shop)+' · Commande N° '+code(o.id)+'</small>'+
  '<div class="success9">'+icon('CircleCheck')+esc(r.status)+'</div><h2>'+esc(r.name)+'</h2>'+
  '<p>Du <b>'+dateFr9(r.start)+'</b> au <b>'+dateFr9(r.end)+'</b> · '+(Math.max(1,rentDays9(r.start,r.end)+1))+' jour(s) · '+r.qty+' exemplaire(s)'+(r.extended?' · prolongée '+r.extended+' fois':'')+'</p>'+
  '<p>Total '+currency(r.total)+' · acompte prévu '+currency(r.acompte)+(due>0?' · reste à régler sur la commande '+currency(due):' · payé intégralement')+'</p>'+
  (r.deposit?'<p>Caution séparée à la remise : <b>'+currency(r.deposit)+'</b> (remboursable après état des lieux)</p>':'<p>Sans caution.</p>')+
  (r.status==='En attente de confirmation'?'<p><small>En attente de confirmation : les dates ne sont bloquées définitivement qu’après paiement intégral vérifié par la boutique. Un acompte partiel ou une preuve ne confirme pas la réservation.</small></p>':'')+
  (r.status==='Confirmée'?'<p><small>Réservation confirmée, dates bloquées. Pensez à la caution et aux pièces demandées à la remise'+(r.requirements?.licence?', permis de conduire inclus':'')+'.</small></p>':'')+
  (r.status==='Annulée'?(()=>{const refund=Math.min(r.refund||0,o.paid||r.paid||0);return '<p><small>Annulée'+(refund?' · remboursement simulé '+currency(refund)+(r.refundPct?' ('+r.refundPct+' %)':''):' · aucun remboursement selon les conditions')+'</small></p>'})():'')+
  (demo&&due>0&&r.status!=='Annulée'?btn('demoPay','Payer le reste en simulation · '+currency(due),'primary',o.id):'')+
  (demo&&r.status!=='Annulée'?'<div class="row flow">'+btn('demoExtendRental','Prolonger d’un jour (simulation, jour ajouté à régler)','alt',o.id+'~'+r.id)+btn('demoCancelRental','Annuler la réservation (simulation)','danger',o.id+'~'+r.id)+'</div>':'')+
  btn('orders','Voir la commande','text')+'</section>'
 }).join('')
}

const modeComplete9=p=>!!(p.mode&&modeSel.series===p.series&&modeSel.size&&modeSel.color)
function modeDetail9(p){
 if(!p.mode)return ''
 const group=d.catalog.filter(x=>x.sid===p.sid&&x.series===p.series&&x.mode)
 const sizes=[...new Set(group.map(x=>x.mode.size).filter(Boolean))]
 const colors=[...new Set(group.map(x=>x.mode.color).filter(Boolean))]
 const sel=modeSel.series===p.series?modeSel:{size:'',color:''}
 const sizeOk=size=>sel.color?group.some(x=>x.mode.size===size&&x.mode.color===sel.color&&x.inStock):group.some(x=>x.mode.size===size&&x.inStock)
 const colorOk=color=>sel.size?group.some(x=>x.mode.color===color&&x.mode.size===sel.size&&x.inStock):group.some(x=>x.mode.color===color&&x.inStock)
 const dis=ok=>ok?'':' disabled aria-disabled="true"'
 const sizeBtn=size=>{const ok=sizeOk(size);return '<button type="button" class="chip modeChip9 '+(sel.size===size?'on':'')+(ok?'':' modeOut9')+'" data-act="modeSize" data-v="'+esc(size)+'"'+dis(ok)+' aria-label="'+esc(ok?'Choisir '+(p.mode.template==='chaussures'?'pointure ':'taille ')+size:sel.color?size+' épuisé pour la couleur choisie':size+' épuisé')+'">'+esc(size)+(ok?'':' · épuisé')+'</button>'}
 const colorBtn=color=>{const ok=colorOk(color);return '<button type="button" class="chip modeChip9 '+(sel.color===color?'on':'')+(ok?'':' modeOut9')+'" data-act="modeColor" data-v="'+esc(color)+'"'+dis(ok)+' aria-label="'+esc(ok?'Choisir couleur '+color:sel.size?color+' épuisé pour la taille choisie':color+' épuisé')+'"><i class="modeDot9" style="background:'+esc(group.find(x=>x.mode.color===color)?.mode.colorHex||'#999')+'"></i>'+esc(color)+(ok?'':' · épuisé')+'</button>'}
 const guide=p.mode.template==='chaussures'?[['36','22,5 cm'],['38','23,7 cm'],['40','25,0 cm'],['42','26,4 cm'],['44','27,7 cm']]:p.mode.template==='accessoire'?[['Unique','Convient à la plupart']]:[['S','84-88 cm'],['M','88-92 cm'],['L','92-96 cm'],['XL','96-100 cm']]
 const complete=modeComplete9(p)
 const low=complete&&p.inStock&&p.mode.stock>0&&p.mode.stock<=Math.max(2,p.mode.lowStock||0)
 const missing=!sel.color&&!sel.size?'Choisissez la couleur et '+(p.mode.template==='chaussures'?'la pointure':'la taille')+' pour ajouter au panier.':!sel.color?'Choisissez encore la couleur pour ajouter au panier.':'Choisissez encore '+(p.mode.template==='chaussures'?'la pointure':'la taille')+' pour ajouter au panier.'
 return '<div class="box stack modeBox9"><h2>'+(p.mode.template==='chaussures'?'Pointure et couleur':'Taille et couleur')+'</h2>'+
 (p.mode.description?'<p>'+esc(p.mode.description)+'</p>':'')+
 '<div><b>Couleur</b><div class="chips">'+colors.map(colorBtn).join('')+'</div></div>'+
 '<div><b>'+(p.mode.template==='chaussures'?'Pointure':'Taille')+'</b><div class="chips">'+sizes.map(sizeBtn).join('')+'</div></div>'+
 (complete?'<p><b>Choisi : '+esc(p.variant||'')+'</b>'+(low?' · <span class="modeLow9">Plus que '+p.mode.stock+' !</span>':'')+'</p>':'<p><small>'+missing+' Les variantes épuisées sont grisées.</small></p>')+
 '<details><summary>Guide des tailles</summary>'+guide.map(([a,b])=>'<div class="between prop"><small>'+esc(a)+'</small><b>'+esc(b)+'</b></div>').join('')+'</details>'+
 '<p><small>'+esc([p.mode.delivery?.zones,p.mode.delivery?.pickup?'Retrait boutique possible':'',p.mode.delivery?.delay?'Délai '+p.mode.delivery.delay:'',p.mode.delivery?.exchange?'Échange de taille/pointure possible':''].filter(Boolean).join(' · '))+'</small></p></div>'
}

function techDetail9(p){
 if(!p.techzone)return ''
 const z=p.techzone
 const prop=(k,v)=>v?'<div class="between prop"><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>':''
 let out='<div class="box stack techBox9"><h2>'+({materiel:'Caractéristiques techniques',abonnement:'Abonnement Internet',pack:'Contenu du pack',service:'Prestation'}[z.template]||'TECHZONE')+'</h2>'
 if(z.description)out+='<p>'+esc(z.description)+'</p>'
 if(z.demoPrice)out+='<p><small>Prix de démonstration (simulation) : ce prix n’est pas un tarif réel TECHZONE.</small></p>'
 if(z.template==='materiel'){
  out+=prop('Marque / modèle',[z.brand,z.model].filter(Boolean).join(' '))
  out+=(z.specs||[]).map(([k,v])=>prop(k,v)).join('')
  out+=prop('Garantie',z.warranty)
  if(z.warrantyTerms)out+='<p><small>'+esc(z.warrantyTerms)+'</small></p>'
  out+=prop('Stock',z.stock==null?'':z.stock>0?(z.stock<=Math.max(2,z.lowStock||0)?'Plus que '+z.stock+' !':z.stock+' en stock'):'Rupture de stock')
 }
 if(z.template==='abonnement'){
  out+=prop('Volume',z.volume)+prop('Débit annoncé',z.speed)
  out+=prop('Appareils','Jusqu’à '+z.devices+' appareil(s)')
  out+=prop('Durée',z.days+' jours')
  out+=prop('Zones couvertes',z.zones)
  out+=prop('Renouvellement',z.renew)
  if(z.conditions)out+='<p><small>'+esc(z.conditions)+'</small></p>'
  out+='<p>Après paiement intégral confirmé par la boutique'+(z.activation==='manuelle'?' et activation par la boutique':'')+', votre abonnement devient actif dans « Mes abonnements » avec sa date de fin. Un acompte partiel ou une simple preuve de paiement ne l’active pas.</p>'
 }
 if(z.template==='pack'){
  out+='<details><summary>Composants du pack ('+(z.components||[]).length+') · somme séparée '+currency(z.sum)+'</summary>'+
   (z.components||[]).map(c=>'<div class="between prop"><small>'+esc(c.qty+' '+c.unit+' · '+c.name)+'</small><b>'+currency(c.total)+'</b></div>').join('')+'</details>'
  if(z.saving>0)out+='<p>Économie avec le pack : <b>'+currency(z.saving)+(z.savingPct?' ('+z.savingPct+' %)':'')+'</b></p>'
  out+=prop('Installation',z.installFree?'Gratuite, incluse dans le pack':'En option')
  out+=prop('Disponibilité',z.available==null?'Selon composants':z.available>0?z.available+' pack(s) possible(s)':'Rupture d’un composant')
  out+='<p>Après paiement intégral confirmé, l’abonnement inclus devient actif dans « Mes abonnements » et l’installation est à planifier avec un créneau. Vérifiez d’abord que votre zone est couverte, via la messagerie de la boutique.</p>'
  out+=btn('chat','Vérifier ma zone couverte','alt',p.sid)
 }
 if(z.template==='service'){
  out+=prop('Intervention',z.mode)+prop('Durée prévue',z.minutes?z.minutes+' minutes':'')+prop('Zone',z.place)
  if(z.install)out+='<p>Après paiement intégral confirmé, vous choisirez un créneau d’installation dans « Mes abonnements ».</p>'
 }
 if(z.delivery&&(z.delivery.zones||z.delivery.pickup))out+='<p><small>'+esc([z.delivery.zones,z.delivery.pickup?'Retrait boutique possible':'',z.delivery.delay?'Délai '+z.delivery.delay:''].filter(Boolean).join(' · '))+'</small></p>'
 return out+'</div>'
}
function subscriptions9(){
 if(!d.client)return invite()
 const subs=[],installs=[],pending=[]
 for(const o of d.orders){
  for(const sub of o.techzoneSubs||[])subs.push({o,sub})
  for(const inst of o.techzoneInstalls||[])installs.push({o,inst})
  if(o.techzonePending)pending.push(o)
 }
 const slotChoices=()=>{
  const out=[];const base=new Date(Date.now()+10800000)
  for(const add of [1,2,3]){const day=new Date(base.getTime()+add*86400000).toISOString().slice(0,10)
   for(const hour of ['09:00','14:00'])out.push(day+'T'+hour)}
  return out
 }
 let out=''
 if(pending.length)out+='<section class="box stack"><h2>Activation en attente</h2>'+pending.map(o=>'<p>Votre commande '+esc(o.shop)+' attend la confirmation du paiement intégral par la boutique. L’abonnement et l’installation apparaîtront ici dès le paiement confirmé ; un acompte partiel ne les active pas encore.</p>').join('')+(demo?'<small>Simulation : utilisez « Simuler un paiement réussi » dans Achats pour tester l’activation.</small>':'')+'</section>'
 if(!subs.length&&!installs.length)return out+emptyBox('Wifi','Mes abonnements','Vos abonnements Internet et installations TECHZONE apparaîtront ici après paiement intégral confirmé.',demo?btn('shop','Découvrir TECHZONE','primary','techzone'):browse())
 out+=subs.map(({o,sub})=>'<section class="box stack"><small>'+esc(o.shop)+' · Commande N° '+code(o.id)+'</small>'+
  '<div class="success9">'+icon('CircleCheck')+esc(sub.status)+'</div><h2>'+esc(sub.name)+'</h2>'+
  '<p>'+esc(sub.volume)+' · jusqu’à '+sub.devices+' appareil(s)'+(sub.via?' · inclus dans '+esc(sub.via):'')+'</p>'+
  (sub.history?.length?sub.history.map((h,i)=>'<p>'+(i===sub.history.length-1?'Période actuelle':'Période précédente')+' : du '+dateFr9(h.start)+' au <b>'+dateFr9(h.end)+'</b></p>').join('')+
   '<p>Renouvellement : du '+dateFr9(sub.start)+' au <b>'+dateFr9(sub.end)+'</b> ('+sub.days+' jours) · renouvelé '+sub.renewals+' fois</p>'
  :'<p>Du '+dateFr9(sub.start)+' au <b>'+dateFr9(sub.end)+'</b> ('+sub.days+' jours)</p>')+
  (sub.zones?'<p><small>Zones : '+esc(sub.zones)+'</small></p>':'')+
  (demo?btn('demoRenew','Renouveler en simulation (+'+sub.days+' jours)','primary',o.id+'~'+sub.id)+'<small>Simulation uniquement — aucun transfert réel, aucune coupure réelle.</small>':btn('chat','Renouveler avec la boutique','alt',o.sid))+
  '</section>').join('')
 out+=installs.map(({o,inst})=>'<section class="box stack"><small>'+esc(o.shop)+' · Commande N° '+code(o.id)+'</small>'+
  '<h2>'+(inst.slot?'Installation planifiée':'Installation à planifier')+'</h2><p>'+esc(inst.name)+(inst.via?' · incluse dans '+esc(inst.via):'')+(inst.free?' · <b>gratuite</b>':'')+'</p>'+
  (inst.slot?'<p>Créneau choisi : <b>'+dateFr9(inst.slot)+' à '+esc(inst.slot.slice(11))+'</b> · '+esc(inst.status)+'</p>':'<p>Choisissez un créneau :</p>')+
  (demo?'<div class="chips">'+slotChoices().map(slot=>btn('demoInstallSlot',dateFr9(slot)+' · '+slot.slice(11),'chip '+(inst.slot===slot?'on':''),o.id+'~'+inst.id+'~'+slot)).join('')+'</div><small>Simulation uniquement — aucun technicien n’est réellement envoyé.</small>':btn('chat','Planifier avec la boutique','alt',o.sid))+
  '</section>').join('')
 return out
}

// --- Saveurs Mada : fiche plat, options, suivi cuisine (simulation) ---
function restoSelFor9(p){
 const k=key(p)
 if(!restoSel[k])restoSel[k]={portion:(p.resto.portions||[]).find(x=>x.id==='normal')?.id||p.resto.portions?.[0]?.id||'',
  side:'',cooking:'',extras:[],note:'',fulfillment:'retrait',wantedTime:''}
 return restoSel[k]
}
function restoUnit9(p,sel){
 const z=p.resto
 const portion=(z.portions||[]).find(x=>x.id===sel.portion)
 const side=(z.sides||[]).find(x=>x.id===sel.side)
 const extras=(sel.extras||[]).map(id=>(z.extras||[]).find(e=>e.id===id)).filter(Boolean)
 return (portion?portion.price:p.price)+(side?side.price:0)+extras.reduce((n,e)=>n+e.price,0)
}
function restoLabel9(p,sel){
 const z=p.resto
 const portion=(z.portions||[]).find(x=>x.id===sel.portion)
 const side=(z.sides||[]).find(x=>x.id===sel.side)
 const extras=(sel.extras||[]).map(id=>(z.extras||[]).find(e=>e.id===id)).filter(Boolean)
 return [portion&&z.portions.length>1?'Portion '+portion.label.toLowerCase():'',
  side?side.label:'',sel.cooking?'Cuisson : '+sel.cooking:'',
  ...extras.map(e=>'+ '+e.label)].filter(Boolean).join(' · ')
}
function restoDetail9(p){
 if(!p.resto)return ''
 const z=p.resto,sel=restoSelFor9(p),unit=restoUnit9(p,sel)
 const prop=(k,v)=>v?'<div class="between prop"><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>':''
 const chip=(act,v,label,on)=>'<button type="button" class="chip modeChip9 '+(on?'on':'')+'" data-act="'+act+'" data-v="'+esc(v)+'">'+esc(label)+'</button>'
 let out='<div class="box stack restoBox9"><h2>'+(z.template==='menu'?'Menu complet — composez votre repas':'Votre plat, vos options')+'</h2>'
 if(z.dishOfDay)out+='<p><span class="tag excerptTag9">Plat du jour</span></p>'
 if(z.description)out+='<p>'+esc(z.description)+'</p>'
 if(z.demoPrice)out+='<p><small>Prix de démonstration (simulation) : ce prix n’est pas un tarif réel Saveurs Mada.</small></p>'
 out+=prop('Ingrédients',z.ingredients)+prop('Allergènes',z.allergens)+prop('Piment',z.spice)
 out+=prop('Service',z.service+' · préparation environ '+z.prepMinutes+' min')
 out+=prop('Disponibilité',z.unavailableToday?'Rupture du jour — revenez demain':z.remaining+' portion(s) restante(s) aujourd’hui')
 if(z.template==='menu'&&z.components?.length){
  out+='<h3>Composition du menu</h3>'+z.components.map(c=>prop(c.role+' · '+c.name,currency(c.price))).join('')
  out+=prop('Somme des composants',currency(z.menuSum))
  if(z.menuSum>p.price)out+='<p><b>Vous économisez '+currency(z.menuSum-p.price)+'</b>&nbsp;avec le menu.</p>'
 }
 if(z.portions?.length>1)out+='<div><b>Portion</b><div class="chips">'+
  z.portions.map(x=>chip('restoPortion',x.id,x.label+' · '+currency(x.price),sel.portion===x.id)).join('')+'</div></div>'
 if(z.sides?.length)out+='<div><b>Accompagnement'+(z.sideRequired?' (obligatoire)':'')+'</b><div class="chips">'+
  z.sides.map(x=>chip('restoSide',x.id,x.label+(x.price?' +'+currency(x.price):''),sel.side===x.id)).join('')+'</div></div>'
 if(z.cooking)out+='<div><b>Cuisson</b><div class="chips">'+
  ['Saignant','À point','Bien cuit'].map(x=>chip('restoCooking',x,x,sel.cooking===x)).join('')+'</div></div>'
 if(z.extras?.length)out+='<div><b>Suppléments</b><div class="chips">'+
  z.extras.map(x=>chip('restoExtra',x.id,x.label+(x.price?' +'+currency(x.price):' offert'),(sel.extras||[]).includes(x.id))).join('')+'</div></div>'
 out+='<label>Note pour la cuisine (sans piment, allergies…)<input type="text" maxlength="160" data-resto="note" value="'+esc(sel.note||'')+'" placeholder="Ex. sans piment, allergie aux arachides"></label>'
 out+='<div><b>Livraison ou retrait</b><div class="chips">'+
  chip('restoFulfill','retrait','Retrait au restaurant',sel.fulfillment==='retrait')+
  chip('restoFulfill','livraison','Livraison ('+esc(z.deliveryZones)+')',sel.fulfillment==='livraison')+'</div></div>'
 if(z.advanceOrder)out+='<label>Heure souhaitée (commande à l’avance, facultatif)<input type="text" inputmode="numeric" maxlength="5" placeholder="Ex. 12:30" data-resto="wantedTime" value="'+esc(sel.wantedTime||'')+'"></label>'
 out+='<div class="between flow"><b>Quantité</b>'+qtyInput(units)+'</div>'
 out+='<div class="between"><span>Sous-total</span><b class="big">'+priceLabel(unit*units)+'</b></div>'
 if(restoLabel9(p,sel))out+='<p><small>'+esc(restoLabel9(p,sel))+'</small></p>'
 if(z.unavailableToday)out+='<p class="warning">Rupture du jour : ce plat n’est plus commandable aujourd’hui.</p>'
 else if(z.sideRequired&&!sel.side)out+='<p><small>Choisissez d’abord un accompagnement pour ajouter au panier.</small></p>'
 else out+=btn('restoAdd',icon('ShoppingCart')+' Ajouter au panier','primary',key(p))
 out+='<p><small>La préparation ne démarre qu’après paiement intégral confirmé par la boutique. Un acompte partiel ou une preuve de paiement ne lancent pas la cuisine.</small></p>'
 return out+'</div>'
}
const restoSteps9=['Commande reçue','En préparation','Prête','En livraison / À retirer','Terminée']
function restoProgress9(o){
 const stage=o.resto?.stage||'En attente de paiement'
 if(stage==='Annulée')return '<p><small>Commande annulée</small></p>'
 let cur=1
 if(stage==='En préparation')cur=2
 if(stage==='Prête')cur=3
 if(stage==='En livraison'||stage==='À retirer')cur=4
 if(stage==='Terminée')cur=5
 return '<ol class="orderSteps9" aria-label="Suivi cuisine">'+restoSteps9.map((t,i)=>
  '<li class="'+(i<cur?'done':i===cur?'current':'')+'"><span>'+(i<cur?'✓':i+1)+'</span>'+
  (i===1&&cur===1?'Préparation après paiement confirmé':t)+'</li>').join('')+'</ol>'
}
function restoOrders9(){
 if(!d.client)return invite()
 const items=d.orders.filter(o=>o.resto)
 const bar='<div class="between flow bar9">'+btn('library',icon('FileDown')+' '+tr9('Mes fichiers'),'alt')+btn('subs',icon('Wifi')+' Mes abonnements','alt')+btn('rentals',icon('Car')+' Mes locations','alt')+btn('restoOrders',icon('Utensils')+' Mes commandes resto','primary')+btn('reload',icon('RefreshCw')+' Actualiser','text')+'</div>'
 if(!items.length)return bar+emptyBox('Utensils','Mes commandes resto','Vos commandes Saveurs Mada apparaîtront ici, avec le suivi de préparation.',demo?btn('shop','Découvrir Saveurs Mada','primary','resto'):browse())
 return bar+[...items].sort((a,b)=>(b.changed||b.date).localeCompare(a.changed||a.date)).map(o=>{
  const due=o.total-(o.paid||0)
  return '<section class="box stack"><small>'+esc(o.shop)+' · Commande N° '+code(o.id)+' · '+dateFr9(o.date)+'</small>'+
  '<div class="success9">'+icon('CircleCheck')+esc(o.resto.stage)+'</div>'+
  o.resto.lines.map(l=>'<p><b>'+l.qty+' × '+esc(l.name)+'</b>'+(l.options?' · '+esc(l.options):'')+(l.note?' · note : '+esc(l.note):'')+' · '+currency(l.total)+'</p>').join('')+
  '<p>'+(o.resto.fulfillment==='livraison'?'Livraison':'Retrait au restaurant')+(o.resto.wantedTime?' · heure souhaitée '+esc(o.resto.wantedTime):'')+' · préparation environ '+o.resto.prepMinutes+' min</p>'+
  '<p>Total '+currency(o.total)+(due>0?' · reste à régler '+currency(due):' · payé intégralement')+'</p>'+
  restoProgress9(o)+
  (o.resto.stage==='En attente de paiement'?'<p><small>En attente de paiement : la cuisine ne prépare pas encore. Un acompte partiel ou une preuve ne lancent pas la préparation ; seul le paiement intégral confirmé la démarre.</small></p>':'')+
  (demo&&due>0&&o.status==='En attente'?(!(o.paid>0)?btn('demoPartial','Simuler un acompte partiel','alt',o.id):'')+btn('demoPay','Simuler un paiement réussi · '+currency(due),'primary',o.id):'')+
  (demo&&!['En attente de paiement','Terminée','Annulée'].includes(o.resto.stage)?btn('demoRestoAdvance','Avancer la préparation (simulation)','alt',o.id):'')+
  btn('restoReorder',icon('RefreshCw')+' Recommander la même chose','primary',o.id)+
  btn('orders','Voir la commande','text')+'</section>'
 }).join('')
}

function detail(){
 const p=product(selected)
 if(!p)return emptyBox('Package','Article indisponible','',browse())
 const coverFrame=p.digital?.coverImage&&/^data:image\//.test(p.digital.coverImage)?'<div class="card coverCard9" style="background:'+coverTone9(p)+'">':'<div class="card">'
 return '<div class="box stack">'+coverFrame+artFor(p)+favBtn(p)+'</div><div><small>'+[p.cat,p.kind].filter(Boolean).map(esc).join(' · ')+'</small><h1>'+esc(p.name)+'</h1></div><b class="big">'+priceLabel(p.price)+(p.unit?' / '+esc(p.unit):'')+'</b>'+(saving?[]:[...(p.mode?.photos||[]).slice(1),...(p.techzone?.photos||[]).slice(1),...(p.location?.photos||[]).slice(1),...(p.resto?.photos||[]).slice(1)]).map(x=>'<img loading="lazy" alt="Photo de '+esc(p.name)+'" class="artwork fit8" src="'+esc(x)+'">').join('')+(saving||p.mode?[]:p.photos||[]).slice(1).map(x=>'<img loading="lazy" alt="" class="artwork fit8" src="/api/market?media='+encodeURIComponent(x)+'">').join('')+features(p)+'<p>'+[p.series,p.mode&&!modeComplete9(p)?'':p.variant,p.warranty?'Garantie '+p.warranty:'',p.bulkQty&&p.bulkPrice!=null?'Dès '+p.bulkQty+' unités, '+currency(Math.min(p.price,p.bulkPrice))+' par unité':''].filter(Boolean).map(esc).join(' · ')+'</p>'+btn('shop',icon('Store')+esc(p.shop)+icon('ChevronRight'),'alt',p.sid)+modeDetail9(p)+digitalDetail9(p)+techDetail9(p)+locationDetail9(p)+restoDetail9(p)+(p.location||p.resto?'':p.mode&&!modeComplete9(p)?'<p><small>Choisissez d’abord couleur et '+(p.mode.template==='chaussures'?'pointure':'taille')+' ci-dessus pour ajouter au panier.</small></p>':p.inStock?controls(p):(p.resto?'<p>Rupture du jour</p>':'<p>Indisponible</p>'))+productButtons9(p)+btn('cart','Voir le panier','text')+btn('chat','Contacter le vendeur ou demander un devis','alt',p.sid)+(p.reviews||[]).map(x=>'<small>Achat vérifié · '+x.stars+'/5 · '+esc(x.comment)+'</small>').join('')+'</div>'
}
const lines=()=>Object.entries(cart).filter(([k])=>product(k)).map(([k,qty])=>{let p=product(k);qty=Math.min(qty,qtyLimit9(p));let n=p.kind==='Location'?(rentCart[k]?rentQuote9(p,rentCart[k]).duration:(periods[k]||1)):1;return {pid:p.id,sid:p.sid,qty,periods:n,price:n*(p.bulkQty&&p.bulkPrice!=null&&qty>=p.bulkQty?Math.min(p.price,p.bulkPrice):p.price)}})
const total=ls=>ls.reduce((t,l)=>t+l.qty*l.price,0)
const field=(name,label,value='',max=50,req=false)=>'<label>'+label+'<input name="'+name+'" value="'+esc(value)+'" maxlength="'+max+'" '+(req?'required':'')+'></label>'
const submit=t=>'<button class="primary" type="submit">'+t+'</button>'
let draft={},except=new Set(),units=1,contact='',only='',thread=''
const code=x=>esc(x?.slice(0,8).toUpperCase())
const priceLabel=n=>+n===0?'Gratuit · 0 Ar':currency(n)
const plural9=(n,a,b)=>n+' '+(n>1?b:a)
const size9=n=>!n?'':n<1024?n+' o':n<1e6?Math.max(1,Math.round(n/1024))+' Ko':(n/1e6).toFixed(2).replace('.',',')+' Mo'
const isDigitalFile9=p=>p?.kind==='Numérique'&&!(p.digital?.contents||[]).some(c=>c.type==='licence')
// Extrait : nombre de pages annoncé seulement si le total réel est connu
// (pagesKnown/totalPages) ; sinon aucun nombre inventé, badge comme fiche.
const excerptPages9=p=>{const ex=p?.digital?.excerpt;if(!ex||+p.price===0)return 0;const total=+ex.totalPages||0;return total>0||ex.pagesKnown?Math.max(1,Math.min(10,+ex.pages||3,total||10)):0}
const excerptLabel9=p=>{const n=excerptPages9(p);return n?'Extrait gratuit · '+plural9(n,'page','pages'):'Extrait gratuit'}
const excerptBadge9=p=>(+p.price>0&&p.digital?.excerpt?'<div class="excerptBadgeRow9"><span class="tag excerptTag9">'+esc(excerptLabel9(p))+'</span></div>':'')
const qtyLimit9=p=>isDigitalFile9(p)?1:999
const qtyInput=(n,k='')=>'<div class="row adjust">'+btn(k?'less':'down',icon('Minus'),'round',k,'Diminuer')+'<input aria-label="Quantité" data-qty="'+esc(k)+'" type="number" min="1" max="999" value="'+n+'">'+btn(k?'more':'up',icon('Plus'),'round',k,'Augmenter')+'</div>'
const cost=(p,n)=>p.bulkQty&&p.bulkPrice!=null&&n>=p.bulkQty?Math.min(p.price,p.bulkPrice):p.price
const controls=p=>(qtyLimit9(p)===1?'<p><small>Produit numérique : un seul exemplaire par achat.</small></p>':'<div class="between flow"><b>Quantité</b>'+qtyInput(units)+'</div>')+'<div class="between"><span>Sous-total</span><b class="big" id="qtyTotal">'+priceLabel(cost(p,qtyLimit9(p)===1?1:units)*(qtyLimit9(p)===1?1:units))+'</b></div>'+(p.promoUntil?'<small>Promotion jusqu’au '+dateFr9(p.promoUntil)+'</small>':'')+(p.giftMinimum?'<small>Offert dès '+currency(p.giftMinimum)+' d’achat dans cette boutique, avant remise.</small>':'')+(p.freeLimit?'<small>Limite par client · '+p.freeLimit+'</small>':'')+btn('pick',icon('ShoppingCart')+' Ajouter au panier','primary',key(p))+btn('now','Acheter maintenant','alt',key(p))
const input=(k,n,v='',type='text')=>'<input type="'+type+'" data-shop="'+esc(k)+'" data-key="'+n+'" value="'+esc(v)+'">'
const select=(k,n,opts,val)=>'<select data-shop="'+esc(k)+'" data-key="'+n+'">'+opts.map(([id,t])=>'<option value="'+esc(id)+'" '+(id===val?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>'
const chosen=()=>lines().filter(l=>!except.has(l.sid+'~'+l.pid))
function groups(){
 return d.directory.map(s=>{
 let items=lines().filter(l=>l.sid===s.id)
 let included=chosen().filter(l=>l.sid===s.id)
 const a=draft[s.id]??={zone:'',coupon:'',address:d.profile.address||'',start:new Date(Date.now()+10800000).toISOString().slice(0,10)}
 if(!included.some(l=>!['Numérique','Recharge','Ticket','Abonnement','Service'].includes(product(s.id+'~'+l.pid).kind))){a.zone='';a.address=''}
 const ship=s.zones?.find(x=>x.id===a.zone),amount=total(included),rebate=Math.round(amount*(a.percent||0)/100)
 let expected=amount-rebate+(ship?.amount||0)
 const rentIncluded=included.filter(l=>product(s.id+'~'+l.pid)?.location&&rentCart[s.id+'~'+l.pid])
 if(rentIncluded.length)expected=expected-rentIncluded.reduce((v,l)=>v+l.qty*l.price,0)
  +rentIncluded.reduce((v,l)=>v+rentQuote9(product(s.id+'~'+l.pid),rentCart[s.id+'~'+l.pid]).total,0)
 const restoIncluded=included.filter(l=>product(s.id+'~'+l.pid)?.resto&&restoCart[s.id+'~'+l.pid])
 if(restoIncluded.length)expected=expected-restoIncluded.reduce((v,l)=>v+l.qty*l.price,0)
  +restoIncluded.reduce((v,l)=>v+l.qty*restoUnit9(product(s.id+'~'+l.pid),restoCart[s.id+'~'+l.pid]),0)
 const digitalIncluded=included.some(l=>{const q=product(s.id+'~'+l.pid);return q?.kind==='Numérique'||!!q?.techzone})
 const mobile=(s.accounts||[]).find(x=>['MVola','Orange Money','Airtel Money'].includes(x.mode))
 if(!s.accounts?.some(x=>x.id===a.method)||(digitalIncluded&&mobile&&!a.methodChosen))a.method=(digitalIncluded&&mobile?mobile.id:s.accounts?.[0]?.id)||''
 return {s,a,items,included,expected,rebate,ship,amount}
 }).filter(g=>g.items.length)
}
function basket(){
 if(!lines().length)return emptyBox('ShoppingCart','Votre panier est vide','Ajoutez un article pour commencer.',browse())
 const gs=groups()
 const panels=gs.map(({s,a,items,included,expected,rebate,ship,amount})=>{
 const sid=s.id,options=s.accounts||[]
 return '<section class="box stack"><h2>'+esc(s.name)+'</h2>'+items.map(l=>{
 let k=l.sid+'~'+l.pid,p=product(k)
 return '<div class="line stack"><div class="between"><label class="check8"><input type="checkbox" data-cart="'+esc(k)+'" '+(except.has(k)?'':'checked')+'>'+esc(p.name)+(p.mode&&p.variant?'<small>'+esc(p.variant)+'</small>':'')+'</label>'+btn('remove',icon('Trash2'),'round danger',k,'Retirer du panier')+'</div>'+
 (p.location&&rentCart[k]?(()=>{const q=rentQuote9(p,rentCart[k]);return '<small>Du '+dateFr9(rentCart[k].start)+' au '+dateFr9(rentCart[k].end)+' · '+q.duration+' '+esc(q.unit)+(q.duration>1?'s':'')+(q.discount?' · remise -'+currency(q.discount):'')+(q.deliveryFee?' · livraison '+currency(q.deliveryFee):'')+'</small><small>Acompte '+currency(q.acompte)+' · reste '+currency(q.reste)+(q.deposit?' · caution séparée '+currency(q.deposit):' · sans caution')+'</small>'})()
  :p.resto&&restoCart[k]?'<small>'+esc(restoLabel9(p,restoCart[k])||'Sans option')+(restoCart[k].note?' · note cuisine : '+esc(restoCart[k].note):'')+'</small><small>'+(restoCart[k].fulfillment==='livraison'?'Livraison':'Retrait au restaurant')+(restoCart[k].wantedTime?' · heure souhaitée '+esc(restoCart[k].wantedTime):'')+' · préparation environ '+p.resto.prepMinutes+' min après paiement confirmé</small>'
  :p.kind==='Location'?'<div class="between"><small>Périodes de 1 '+esc(p.unit)+'</small><div class="row">'+btn('short',icon('Minus'),'round',k,'Réduire la durée')+l.periods+btn('long',icon('Plus'),'round',k,'Allonger la durée')+'</div></div><small>Nombre de biens</small>':'')+
 (()=>{const solo=included.length===1&&!ship&&!rebate;return p.resto&&restoCart[k]?'<div class="between flow">'+qtyInput(l.qty,k)+'<b>'+priceLabel(l.qty*restoUnit9(p,restoCart[k]))+'</b></div></div>':p.location&&rentCart[k]?'<div class="between flow"><small>'+l.qty+' exemplaire(s)</small><b>'+currency(rentQuote9(p,rentCart[k]).total)+'</b></div></div>':qtyLimit9(p)===1?'<div class="between flow"><small>1 exemplaire · produit numérique</small>'+(solo?'':'<b>'+priceLabel(l.price)+'</b>')+'</div></div>':'<div class="between flow">'+qtyInput(l.qty,k)+(solo?'<small>'+priceLabel(l.price)+' / '+esc(p.unit||'unité')+'</small>':'<b>'+priceLabel(l.qty*l.price)+'</b>')+'</div></div>'})()
 }).join('')+(!included.length?'<small>Aucun article sélectionné</small>':
 (included.some(x=>product(sid+'~'+x.pid).kind==='Location'&&!rentCart[sid+'~'+x.pid])?'<label>Début de location (JJ/MM/AAAA)<input type="text" inputmode="numeric" autocomplete="off" placeholder="JJ/MM/AAAA" data-shop="'+esc(sid)+'" data-key="start" value="'+dateFr9(a.start)+'"></label>':'')+
 (included.some(l=>!['Numérique','Recharge','Ticket','Abonnement','Service'].includes(product(sid+'~'+l.pid).kind))?'<label>Retrait ou livraison'+select(sid,'zone',[['','Retrait ou remise directe · 0 Ar'],...(s.zones||[]).map(x=>[x.id,x.label+' · '+currency(x.amount)])],a.zone)+'</label>':'<small>Sans livraison physique : activation après paiement intégral confirmé</small>')+
 (ship?'<label>Adresse de livraison'+input(sid,'address',a.address)+'</label>':'')+
 (d.client&&total(included)>0?'<div class="row"><label class="wide">Coupon'+input(sid,'coupon',a.coupon)+'</label>'+btn('coupon','Appliquer','text',sid)+'</div>'+(demo?'<small>Essayez le code DEMO10.</small>':''):'')+
 (rebate?'<small>Remise de '+currency(rebate)+'</small>':'')+
 (expected?(options.length?'<label>Paiement à '+esc(s.name)+select(sid,'method',options.map(x=>[x.id,x.mode+' · '+x.label]),a.method)+'</label>':'<p>La boutique doit configurer un moyen de paiement.</p>'):'<p>Aucun règlement nécessaire.</p>')+
 ((rebate||ship)?'<div class="between"><span>Sous-total</span><span>'+currency(amount-rebate)+'</span></div>'+(ship?'<div class="between"><span>Livraison</span><span>'+currency(ship.amount)+'</span></div>':''):'')+
 (()=>{const rq=included.filter(l=>product(sid+'~'+l.pid)?.location&&rentCart[sid+'~'+l.pid]).map(l=>rentQuote9(product(sid+'~'+l.pid),rentCart[sid+'~'+l.pid]));if(!rq.length)return '';const ac=rq.reduce((n,q)=>n+q.acompte,0),dep=rq.reduce((n,q)=>n+q.deposit,0);return '<div class="between"><span>Acompte de réservation à payer maintenant</span><b>'+currency(ac)+'</b></div><div class="between"><span>Reste à régler ensuite</span><b>'+currency(Math.max(0,expected-ac))+'</b></div>'+(dep?'<div class="between"><span>Caution séparée à la remise (remboursable, hors total)</span><b>'+currency(dep)+'</b></div>':'<div class="between"><span>Caution</span><b>Sans caution</b></div>')})()+
 '<div class="between"><b>Total à régler</b><b class="big">'+currency(expected)+'</b></div>'+(items.length>included.length?'<small>Les articles décochés ne sont pas comptés dans ce total.</small>':'')+'</section>')
 }).join('')
 const count=gs.filter(g=>g.included.length).length
 return panels+(count?(count>1?'<div class="box between"><b>Total · '+count+' boutique(s)</b><b class="big">'+currency(gs.reduce((v,g)=>v+(g.included.length?g.expected:0),0))+'</b></div>':'')+
 (d.client?'<form class="box stack" id="order">'+field('note','Nom, téléphone et instructions',contact||(demo?'Mialy · simulation':[d.profile.name,d.profile.phone].filter(Boolean).join(' ')),120,true)+'<p>'+(demo?'Simulation sans transfert d’argent.':'Un règlement par boutique. Chaque vendeur sélectionné reçoit vos coordonnées. Les justificatifs se déposent après validation du panier.')+'</p>'+submit(demo?'Simuler la commande':'Confirmer les commandes')+'</form>':invite()):'<p>Sélectionnez un article.</p>')
}
const refs=x=>'<input type="hidden" name="sid" value="'+esc(x.sid)+'"><input type="hidden" name="id" value="'+esc(x.id)+'">'
function proofForm(x){
 let accounts=(x.accounts||[]).filter(z=>z.number)
 let due=x.total-(x.paid||0)
 if(!accounts.length||due<=0||x.payment==='À vérifier'||x.status!=='En attente'||x.method.id==='credit')return ''
 return '<details><summary>Déclarer un règlement ou un acompte</summary><form id="proof-'+esc(x.id)+'" data-op="proof" class="stack space">'+refs(x)+
 '<label>Compte destinataire<select name="method">'+accounts.map(z=>'<option '+(x.method.id===z.id?'selected':'')+' value="'+esc(z.id)+'">'+esc(z.mode+' · '+z.label)+'</option>').join('')+'</select></label><div class="settle8">'+accounts.filter(z=>z.id===(x.method.number?x.method.id:accounts[0].id)).map(z=>esc(z.holder+' · '+z.number)).join('')+'</div>'+
 '<label>Montant envoyé (Ar)<input type="number" name="amount" min="1" max="'+due+'" required value="'+due+'"></label>'+field('ref','Référence de transaction','',70,true)+field('phone','Numéro expéditeur si nécessaire','',25)+
 '<label>Date et heure à Madagascar<input name="date" type="datetime-local" required value="'+new Date(Date.now()+10800000).toISOString().slice(0,16)+'"></label>'+
 (demo?'<small>Utilisez une référence inventée, par exemple TEST8123.</small>':'<label>Justificatif facultatif · 3 Mo maximum<input type="file" name="proofFile" accept="application/pdf,image/png,image/jpeg"></label>')+
 '<p>Ne saisissez jamais de code PIN ou de code secret. La boutique vérifiera la réception.</p>'+submit('Envoyer pour vérification')+'</form></details>'
}
function orderSteps9(x){
 const paidFull=(x.paid||0)>=x.total&&x.total>0||x.total===0
 const steps=['Commande reçue','Paiement confirmé','Préparation','Livraison / Retrait','Terminée']
 let cur=1
 if(x.status==='Annulée')return '<p><small>Commande annulée'+(x.reason?' · '+esc(x.reason):'')+'</small></p>'
 if(paidFull||x.payment==='Payé'||(x.payments||[]).some(t=>t.state==='Validé')&&(x.paid||0)>=x.total&&x.total>0)cur=2
 if(['Prête','Expédiée'].includes(x.delivery)||x.stage==='Préparation')cur=Math.max(cur,2)
 if(x.delivery==='Expédiée'||x.stage==='Livraison')cur=3
 if(x.status==='Livrée')cur=5
 // Avant paiement, « Paiement confirmé » n'est pas mis en avant :
 // seule « Commande reçue » est cochée, le reste attend.
 const current=cur>1?cur:-1
 return '<ol class="orderSteps9" aria-label="Suivi de commande">'+steps.map((t,i)=>'<li class="'+(i<cur?'done':i===current?'current':'')+'"><span>'+(i<cur?'✓':i+1)+'</span>'+(i===1&&cur===1?'Paiement à confirmer':t)+'</li>').join('')+'</ol>'+(x.changed?'<small>Dernière mise à jour : '+dateFr9(x.changed)+(String(x.changed).length>10?' à '+esc(String(x.changed).slice(11,16)):'')+'</small>':'')
}
function orders(){
 if(!d.client)return invite()
 return '<div class="between flow bar9">'+btn('library',icon('FileDown')+' '+tr9('Mes fichiers'),'alt')+btn('subs',icon('Wifi')+' Mes abonnements','alt')+btn('rentals',icon('Car')+' Mes locations','alt')+btn('restoOrders',icon('Utensils')+' Mes commandes resto','alt')+btn('reload',icon('RefreshCw')+' Actualiser','text')+'</div>'+(d.orders.length?[...d.orders].sort((a,b)=>(b.changed||b.date).localeCompare(a.changed||a.date)).map(x=>{
 let due=x.total-(x.paid||0)
 return '<section class="box stack invoice" data-order="'+esc(x.id)+'"><div class="between"><h3>'+esc(x.shop)+'</h3><span class="tag">'+esc(x.payment)+'</span></div><small>'+dateFr9(x.date)+' · N° '+code(x.id)+(x.batch?' · Groupe '+code(x.batch):'')+'</small><p>'+esc(x.resto?['Cuisine : '+x.resto.stage,x.resto.fulfillment==='livraison'?'Livraison':'Retrait au restaurant'].join(' · '):[x.status==='En attente'?x.stage||x.status:x.status,x.delivery,x.zone].filter(Boolean).join(' · '))+'</p>'+
 x.lines.map(l=>{const rl=(x.resto?.lines||[]).find(z=>z.pid===l.pid);return '<div><div class="between"><span>'+l.qty+' × '+esc(l.name)+'</span><b>'+currency(l.qty*l.price)+'</b></div>'+(rl?.note?'<small>Note pour la cuisine : '+esc(rl.note)+'</small>':'')+(l.download?link('/api/market?sid='+encodeURIComponent(x.sid)+'&order='+encodeURIComponent(x.id)+'&download='+encodeURIComponent(l.pid),'Télécharger mon achat','alt'):'')+'</div>'}).join('')+
 (x.bookings||[]).map(r=>'<small>Du '+dateFr9(r.start)+' au '+dateFr9(r.end)+' · Caution séparée '+currency(r.deposit)+'</small>').join('')+
 (x.discount?'<small>Remise · '+currency(x.discount)+'</small>':'')+(x.shipping?'<small>Livraison · '+currency(x.shipping)+'</small>':'')+
 '<b>Total · '+priceLabel(x.total)+'</b><p>'+esc([x.note,x.reason].filter(Boolean).join(' · '))+'</p>'+
 (()=>{const paid=(x.payments||[]).filter(t=>t.state==='Validé');const last=paid.at(-1);const modes=[...new Set(paid.map(t=>t.mode))];return last?'<b>Paiement : '+esc(modes.join(', '))+'</b>':x.method?'<b>Moyen choisi : '+esc(x.method.mode)+' · '+esc(x.method.label)+'</b>':''})()+(x.resto?'':orderSteps9(x))+
 (x.payments||[]).map(t=>'<div class="settle8">'+esc([t.mode,currency(t.amount),t.ref,t.state,t.reason].filter(Boolean).join(' · '))+'</div>').join('')+
 ((x.status==='En attente'||x.status==='Livrée'&&x.batch)&&due>0?'<b>Reste à régler · '+currency(due)+'</b>':'')+
 (x.status==='En attente'&&x.expires&&!x.paid&&x.payment!=='À vérifier'?'<small>Réservation jusqu’au '+esc(new Date(x.expires).toLocaleString('fr-FR',{timeZone:'Indian/Antananarivo'}))+' (Madagascar)</small>':'')+
 (x.pickupCode?'<div class="settle8">Code de remise · <b>'+esc(x.pickupCode)+'</b><br>Donnez ce code au livreur uniquement à la réception.</div>':'')+
 ((x.files?.length||x.digitalGrants?.length)?btn('library',icon('FileDown')+' Voir mes fichiers','primary'):'')+
 (x.digitalPending?'<p>Contenu numérique : accès après paiement intégral confirmé. Un acompte partiel ne donne pas encore accès.</p>':'')+
 (x.techzonePending?'<p>Abonnement / installation : activation après paiement intégral confirmé par la boutique. Un acompte partiel ne les active pas encore.</p>':'')+
 (x.locationPending?'<p>Réservation location en attente de confirmation : les dates ne sont bloquées définitivement qu’après paiement intégral vérifié par la boutique.</p>':'')+
 (x.restoPending?'<p>Commande resto en attente de paiement : la cuisine ne prépare pas encore. Un acompte partiel ou une preuve ne lancent pas la préparation.</p>':'')+
 (x.resto?(x.resto.wantedTime?'<p>Heure souhaitée : '+esc(x.resto.wantedTime)+'</p>':'')+restoProgress9(x)+(demo&&!['En attente de paiement','Terminée','Annulée'].includes(x.resto.stage)?btn('demoRestoAdvance','Avancer la préparation (simulation)','alt',x.id):'')+btn('restoOrders',icon('Utensils')+' Mes commandes resto','primary')+btn('restoReorder',icon('RefreshCw')+' Recommander la même chose','text',x.id):'')+
 ((x.locationRentals?.length)?(x.locationRentals||[]).map(r=>'<p><b>'+esc(r.name)+' · '+esc(r.status)+'</b> · du '+dateFr9(r.start)+' au '+dateFr9(r.end)+(r.deposit?' · caution '+currency(r.deposit):'')+'</p>').join('')+btn('rentals',icon('Car')+' Voir mes locations','primary'):'')+
 ((x.techzoneSubs?.length||x.techzoneInstalls?.length)?(x.techzoneSubs||[]).map(sub=>'<p><b>'+esc(sub.name)+' · '+esc(sub.status)+'</b> · jusqu’au '+dateFr9(sub.end)+'</p>').join('')+(x.techzoneInstalls||[]).map(inst=>'<p>Installation : '+(inst.slot?'créneau '+dateFr9(inst.slot)+' à '+esc(inst.slot.slice(11)):'à planifier')+'</p>').join('')+btn('subs',icon('Wifi')+' Voir mes abonnements','primary'):'')+
 (demo&&due>0&&x.status==='En attente'?'<small>Simulation uniquement — aucun transfert réel :</small>'+(()=>{const ac=(x.locationRentals||[]).filter(r=>r.status!=='Annulée').reduce((n,r)=>n+(r.acompte||0),0);const need=ac-(x.paid||0);return need>0?btn('demoPartial','Simuler l’acompte de réservation · '+currency(need),'alt',x.id):(x.paid>0?'':btn('demoPartial','Simuler un acompte partiel','alt',x.id))})()+btn('demoPay','Simuler un paiement réussi · '+currency(due),'primary',x.id):'')+
 proofForm(x)+
 (x.status==='Livrée'&&!x.review?'<form class="stack" id="review-'+esc(x.id)+'" data-op="review">'+refs(x)+'<label>Évaluer cet achat<select name="stars">'+[5,4,3,2,1].map(v=>'<option value="'+v+'">'+v+' / 5</option>').join('')+'</select></label>'+field('comment','Avis public','',240)+submit('Publier mon avis')+'</form>':'')+
 (x.status==='Livrée'?btn('print','Reçu / PDF','alt',x.id):'')+btn('chat','Contacter la boutique','text',x.sid)+
 (x.status==='En attente'&&!x.files?.length&&!x.paid&&x.payment!=='À vérifier'&&!['Prête','Expédiée'].includes(x.delivery)?btn('cancel','Annuler cette commande','danger',x.id):'')+'</section>'
 }).join(''):emptyBox('Package','Aucune commande','Vos commandes apparaîtront ici.',browse()))
}
function account(){
 const p=d.profile
 let out=d.client?'<div class="box stack"><div class="row">'+icon('UserRound')+'<h2>'+esc(p.name||'Mon profil')+'</h2></div><small>'+esc(demo?'Mialy · Compte fictif':d.email)+'</small>'+(demo?'<p>Les essais restent sur cet appareil. Utilisez uniquement des données fictives.</p>':'<form class="stack" id="profile">'+field('name','Nom',p.name)+field('phone','Téléphone',p.phone,30)+field('address','Adresse',p.address,110)+submit('Enregistrer mon profil')+'</form>')+'</div>':invite()
 out+='<div class="box stack">'+(d.client?btn('library',icon('FileDown')+' '+tr9('Mes fichiers'),'primary')+btn('subs',icon('Wifi')+' Mes abonnements','alt')+btn('rentals',icon('Car')+' Mes locations','alt')+btn('restoOrders',icon('Utensils')+' Mes commandes resto','alt'):'')+btn('fav',icon('Heart')+' '+tr9('Favoris'),'alt')+btn('alerts',icon('Bell')+' Notifications','alt')+btn('comparison','Comparatif ('+compare9.length+')','alt')+btn('night',read('dark9',false)?'Mode clair':'Mode sombre','text')+btn('lite',saving?'Afficher les images':'Économiser les données','text')+btn('lang',mg?'Navigation en français':'Fikarohana amin’ny teny malagasy','text')+'</div>'
 if(d.client)out+='<div class="box stack"><h2>Messages et fidélité</h2>'+d.directory.map(s=>btn('chat',esc(s.name)+' · '+s.points+' pts · '+(d.messages||[]).filter(x=>x.sid===s.id).length+' messages','alt',s.id)).join('')+'</div>'
 if(!d.office)out+='<div class="box stack">'+btn('request',icon('Store')+' Devenir boutique','alt')+btn('shops','Boutiques et revendeurs '+icon('ChevronRight'),'text')+'</div>'
 if(!demo){
 if(!d.office)out+='<div class="box stack">'+btn('demo','Essayer le compte Mialy','alt')+link('/?gestion=1','Accès réservé à la gestion','text')+'</div>'
 if(d.client)out+=link(d.logout,icon('LogOut')+' Se déconnecter','text space')
 }else out+='<div class="box stack">'+btn(d.client?'demoGuest':'demoLogin',d.client?'Tester comme visiteur':'Utiliser le compte Mialy','alt')+btn('exit','Retour au marché en ligne','primary')+'</div>'
 return out
}
function requestShop(){
 if(!d.client)return invite()
 const select=(n,t,a)=>'<label>'+t+'<select name="'+n+'">'+a.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select></label>'
 return (d.plans.length?'<form id="request" class="box stack">'+field('name','Nom de la boutique','',70,true)+field('town','Ville','',65,true)+select('plan','Formule',d.plans)+select('period','Périodicité',['Mensuel','Annuel'])+field('detail','Précisions','',400)+'<p>Demande à examiner par le Superadmin. Aucun prélèvement automatique.</p>'+submit(demo?'Simuler la demande':'Envoyer la demande')+'</form>':'')+d.requests.map(r=>'<div class="box stack"><b>'+esc(r.name)+' · '+esc(r.status)+'</b><p>'+esc(r.reason)+'</p>'+(r.status==='À compléter'?'<form id="complete" class="stack"><input type="hidden" name="id" value="'+esc(r.id)+'">'+field('detail','Votre réponse','',400,true)+submit('Compléter')+'</form>':'')+'</div>').join('')
}
function shops(){
 return d.directory.map(s=>'<div class="box between"><div><h3>'+esc(s.name)+'</h3><small>'+esc(s.town)+' · '+s.count+' article(s)</small>'+(s.resellers?'<small>Revendeurs · '+esc(s.dealer||'Candidatures ouvertes')+'</small>':'')+'</div>'+btn('shop','Voir '+icon('ChevronRight'),'text',s.id)+'</div>').join('')||emptyBox('Store','Aucune boutique publiée','',browse())
}
function render(){
 document.body.classList.toggle('dark9',read('dark9',false))
 document.body.classList.toggle('lite9',saving)
 $('header').innerHTML=btn('reset',icon('Store')+'<span>TECH<span>BOUTIQUE</span></span>','brand')+'<div class="row">'+btn('alerts',icon('Bell'),'notify9','','Notifications')+btn('account',icon('UserRound')+esc(d.client?(demo?'Mialy':'Mon compte'):d.office?'Gestion':'Visiteur'),'pill')+'</div>'
 $('nav').innerHTML=tabs.map(([k,i,n])=>btn(k,icon(i)+tr9(n)+(k==='inbox'&&d.directory.some(s=>unread9(s.id))?'<b>•</b>':'')+(k==='cart'&&lines().length?'<b>'+lines().reduce((s,x)=>s+x.qty,0)+'</b>':''),(tab===k||tab==='chat'&&k==='inbox'||(tab==='library'||tab==='subs'||tab==='rentals'||tab==='restoOrders')&&k==='orders')?'on':'')).join('')
 const banner=(d.storageWarning?'<div class="demo" role="alert"><strong>'+esc(d.storageWarning)+'</strong></div>':'')+(demo?'<div class="demo between"><strong>Simulation</strong>'+link('/?demo=admin&boutique='+encodeURIComponent(shop||product(selected)?.sid||''),'Vue boutique','text')+btn('exit','Quitter')+'</div>':offline&&tab!=='home'?'<div class="demo">Connexion indisponible</div>':'')
 let page={chat:thread9,home:home9,inbox:messages9,alerts:alerts9,library:library9,subs:subscriptions9,rentals:rentals9,restoOrders:restoOrders9,comparison:()=>compare9.length?grid(compare9.map(product).filter(Boolean)):emptyBox('Boxes','Aucun article sélectionné','Touchez Comparer sur une fiche article.',browse()),detail,cart:basket,account,orders,shops,request:requestShop,fav:()=>{const a=d.catalog.filter(p=>fav.includes(key(p)));return a.length?grid(a):emptyBox('Heart','Aucun favori','Touchez le cœur sur une fiche pour la retrouver ici.',browse())}}
 let title=tabs.find(x=>x[0]===tab)?.[2]||({alerts:'Notifications',comparison:'Comparatif',library:tr9('Mes fichiers'),subs:'Mes abonnements',rentals:'Mes locations',restoOrders:'Mes commandes resto',fav:tr9('Favoris'),chat:'Messagerie',detail:'Fiche article',request:'Devenir boutique',shops:'Boutiques'})[tab]
 $('main').innerHTML=banner+excerptReader9()+(tab==='home'?'':'<h1 class="title row">'+btn('back',icon('ArrowLeft'),'round','','Retour')+title+'</h1>')+'<div class="'+(['home','fav'].includes(tab)?'':'narrow')+'">'+page[tab]()+'</div>'
}
async function action(op,data){
 if(demo){
 d=SimShop.client(d.client,{...data,op})
 return
 }
 if(!d.client||apk)throw Error('Connectez-vous pour continuer.')
 const retryKey='tb.pending.'+d.email
 let token=id(), fingerprint
 if(op==='order'){
 fingerprint=JSON.stringify(data)
 try{let prev=JSON.parse(sessionStorage.getItem(retryKey));if(prev?.fingerprint===fingerprint)token=prev.token;sessionStorage.setItem(retryKey,JSON.stringify({token,fingerprint}))}catch{}
 }
 let res,x
 const attached=op==='message'&&data.attachment?.size
 if(attached&&data.attachment.size>5000000)throw Error('Limite de 5 Mo par message')
 const cfg=attached?{headers:{'X-Boutique':'1'},body:new FormData()}:{headers:{'X-Boutique':'1','Content-Type':'application/json'},body:JSON.stringify({...data,op,token})}
 if(attached)for(const [k,v] of Object.entries({...data,token}))cfg.body.append(k,v)
 try{res=await fetch('/api/market'+(attached?'?message=1':''),{method:'POST',...cfg});x=await res.json()}catch{throw Error('Connexion interrompue. Vérifiez vos commandes avant de réessayer.')}
 if(!res.ok)throw Error(x.error||'Demande refusée.')
 if(op==='order')try{sessionStorage.removeItem(retryKey)}catch{}
 d=x
}
function backShop(){
 if(tab==='home'){if(shop||search||category){shop=search=category='';go('home');return true}return false}
 go(tab==='detail'&&prior!=='detail'?prior:tab==='library'||tab==='subs'||tab==='rentals'||tab==='restoOrders'?'orders':tab==='chat'?'inbox':tab==='request'?'account':'home');return true
}
window.backShop=backShop
async function handle(a,v,form){
 if(a==='reset'||a==='home'||a==='shop'||a==='cat'){visualHits9=null;sort9=city9=''}
 if(a==='inbox'||a==='library'||a==='subs'||a==='rentals'||a==='restoOrders'||a==='alerts'||a==='comparison'||a==='fav')return go(a)
 if(a==='shop'){sort9=city9=''}
 if(a==='detail')remember9('recent',[v,...list9('recent').filter(k=>k!==v)].slice(0,12))
 if(a==='lang'||a==='lite'||a==='night'){
 if(a==='lang'){mg=!mg;save('mg',mg)}
 if(a==='lite'){saving=!saving;save('lite',saving)}
 if(a==='night')save('dark9',!read('dark9',false))
 render();return
 }
 if(a==='follow'){let x=list9('follow');remember9('follow',x.includes(v)?x.filter(k=>k!==v):[...x,v]);render();return}
 if(a==='watch'){
 let x=list9('watch'),p=product(v)
 remember9('watch',x.some(z=>z.k===v)?x.filter(z=>z.k!==v):[...x,{k:v,price:p.price,stock:p.inStock}]);render();return
 }
 if(a==='compare'){
 if(compare9.includes(v))compare9=compare9.filter(x=>x!==v)
 else{if(compare9.length>=4)throw Error('Quatre articles maximum');compare9.push(v)}
 render();return
 }
 if(a==='share'){
 const url=new URL('/marche',location.origin);url.searchParams.set('article',v);if(demo)url.searchParams.set('demo','1')
 if(navigator.share)await navigator.share({title:product(v).name,url:url.href})
 else {await navigator.clipboard.writeText(url.href);toast('Lien copié')}
 return
 }
 if(a==='voice'){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech)throw Error('Recherche vocale indisponible sur ce navigateur.')
 const voice=new Speech();voice.lang='fr-FR'
 voice.onresult=e=>{search=e.results[0][0].transcript;go('home')}
 voice.onerror=()=>toast('Micro indisponible. Utilisez la recherche écrite.')
 voice.start();toast('Parlez maintenant');return
 }
 if(a==='proposal'){
 let m=d.messages.find(x=>x.id===v);units=m.qty;go('detail',m.sid+'~'+m.pid);return
 }
 if(a==='excerpt'){excerpt9=v;render();return}
 if(a==='closeExcerpt'){excerpt9='';render();return}
 if(a==='demoPay'&&demo){
 const x=d.orders.find(o=>o.id===v)
 await action('demoPay',{id:v,sid:x.sid});render();toast('Paiement simulé · aucun transfert réel');return
 }
 if(a==='demoPartial'&&demo){
 const x=d.orders.find(o=>o.id===v)
 await action('demoPartial',{id:v,sid:x.sid});render();toast('Acompte partiel simulé · accès pas encore ouvert');return
 }
 if(a==='rentDay'){
  const p=product(selected);if(!p?.location)return
  const sel=rentSelFor9(p)
  if(!sel.pickEnd||v<sel.start){sel.start=v;sel.end=v;sel.pickEnd=true}
  else{sel.end=v;sel.pickEnd=false}
  render();return
 }
 if(a==='rentAdd'){
  const p=product(v);if(!p?.location)return
  const sel=rentSelFor9(p),avail=rentAvail9(p,sel)
  if(!avail.ok)throw Error(avail.reason)
  cart[v]=sel.qty;rentCart[v]={...sel};except.delete(v);persist();go('cart')
  toast('Dates ajoutées au panier · réservation à confirmer');return
 }
 if((a==='demoCancelRental'||a==='demoExtendRental')&&demo){
  const [oid,rentalId]=v.split('~'),x=d.orders.find(o=>o.id===oid)
  if(a==='demoCancelRental'){
   const b=document.querySelector('button[data-act="demoCancelRental"][data-v="'+CSS.escape(v)+'"]')
   if(b&&b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent='Confirmer l’annulation';return}
  }
  await action(a,{id:oid,sid:x.sid,rentalId});render()
  toast(a==='demoCancelRental'?'Réservation annulée en simulation':'Location prolongée d’un jour en simulation');return
 }
 if(a==='restoPortion'||a==='restoSide'||a==='restoCooking'||a==='restoExtra'||a==='restoFulfill'){
  const p=product(selected);if(!p?.resto)return
  const sel=restoSelFor9(p)
  if(a==='restoPortion')sel.portion=v
  else if(a==='restoSide')sel.side=v
  else if(a==='restoCooking')sel.cooking=sel.cooking===v?'':v
  else if(a==='restoFulfill')sel.fulfillment=v
  else sel.extras=(sel.extras||[]).includes(v)?sel.extras.filter(x=>x!==v):[...(sel.extras||[]),v]
  render();return
 }
 if(a==='restoAdd'){
  const p=product(v);if(!p?.resto)return
  const sel=restoSelFor9(p)
  if(p.resto.unavailableToday||!p.inStock)throw Error('Rupture du jour : ce plat n’est plus commandable aujourd’hui.')
  if(p.resto.sideRequired&&!sel.side)throw Error('Choisissez d’abord un accompagnement.')
  if(units>p.resto.remaining)throw Error('Il ne reste que '+p.resto.remaining+' portion(s) aujourd’hui.')
  cart[v]=units;restoCart[v]={...sel,extras:[...(sel.extras||[])]};except.delete(v);persist();go('cart')
  toast('Plat ajouté au panier avec vos options');return
 }
 if(a==='demoRestoAdvance'&&demo){
  const x=d.orders.find(o=>o.id===v)
  await action('demoRestoAdvance',{id:v,sid:x.sid});render();toast('Préparation avancée en simulation');return
 }
 if(a==='restoReorder'){
  const x=d.orders.find(o=>o.id===v);if(!x?.resto)return
  let added=0
  for(const l of x.resto.lines){
   const p=product(x.sid+'~'+l.pid);if(!p||!p.inStock)continue
   const k=key(p)
   cart[k]=Math.min(999,(cart[k]||0)+l.qty)
   restoCart[k]={portion:l.portion||'',side:l.side||'',cooking:l.cooking||'',extras:[...(l.extras||[])],
    note:l.note||'',fulfillment:x.resto.fulfillment||'retrait',wantedTime:x.resto.wantedTime||''}
   except.delete(k);added++
  }
  if(!added)throw Error('Ces plats sont en rupture du jour, impossible de recommander maintenant.')
  persist();go('cart');toast('Même commande remise au panier (simulation)');return
 }
 if(a==='demoRenew'&&demo){
  const [oid,subId]=v.split('~'),x=d.orders.find(o=>o.id===oid)
  await action('demoRenew',{id:oid,sid:x.sid,subId});render();toast('Abonnement renouvelé en simulation · aucun transfert réel');return
 }
 if(a==='demoInstallSlot'&&demo){
  const [oid,installId,slot]=v.split('~'),x=d.orders.find(o=>o.id===oid)
  await action('demoInstallSlot',{id:oid,sid:x.sid,installId,slot});render();toast('Créneau d’installation choisi en simulation');return
 }
 if(a==='copyLicence'){
 try{await navigator.clipboard.writeText(v);toast('Licence copiée')}catch{toast('Copie impossible sur cet appareil')}
 return
 }
 if(a==='download'||a==='zip'){
 const [oid,n]=v.split('~'),o=d.orders.find(x=>x.id===oid)
 if(a==='zip'){
 const zip=Object.create(null)
 for(const f of o.files)zip[(f.index+1)+'-'+f.name]=new Uint8Array(await (await fetch9(o,f)).arrayBuffer())
 download9(new Blob([SimShop.zipSync(zip,{level:0})]),'TECHBOUTIQUE-'+code(o.id)+'.zip')
 }else{
 let f=o.files[+n]
 if(demo)download9(await fetch9(o,f),f.name)
 else {const el=document.createElement('a');el.href=fileUrl9(o,f);el.download=f.name;el.click()}
 await action('downloadLog',{id:o.id,sid:o.sid,index:+n});render()
 }
 return
 }

 if(tabs.some(t=>t[0]===a)){if(a==='home')category=shop=search='';return go(a)}
 if(a==='reset'){category=shop=search='';return go('home')}
 if(a==='detail'){units=1;modeSel={series:'',size:'',color:''};go(a,v);return}
 if(a==='chat'){read9(v);thread=tab==='detail'?product(selected)?.name+' · ':'';go('chat',v);return}
 if(a==='print'){let panel=document.querySelector('section[data-order="'+CSS.escape(v)+'"]');panel.classList.add('print8');window.print();panel.classList.remove('print8');return}
 if(a==='coupon'){
 let x=draft[v];if(!x.coupon){x.percent=0;render();return}
 let p=demo?SimShop.percent(v,x.coupon):(await (await fetch('/api/market?discount='+encodeURIComponent(x.coupon)+'&sid='+encodeURIComponent(v))).json()).percent
 x.percent=p||0;if(!p)x.coupon='';render();toast(p?'Remise de '+p+' %':'Coupon non valable');return
 }
 if(a==='up'||a==='down'){units=Math.max(1,Math.min(999,units+(a==='up'?1:-1)));render();return}
 if(a==='pick'||a==='now'){
 let p=product(v),q=Math.min(qtyLimit9(p),a==='now'?units:(cart[v]||0)+units)
 if(!p?.inStock||q>999||p.freeLimit&&!p.price&&q>p.freeLimit)throw Error('Quantité indisponible ou limite atteinte')
 cart[v]=q;except.delete(v);persist()
 if(a==='now'){except=new Set(Object.keys(cart).filter(k=>k!==v));go('cart')}else{render();toast('Article ajouté au panier')}
 return
 }
 if(a==='variant'){units=1;selected=v;render();return}
 if(a==='modeSize'||a==='modeColor'){
  const cur=product(selected);if(!cur?.mode)return
  if(modeSel.series!==cur.series)modeSel={series:cur.series,size:'',color:''}
  if(a==='modeSize')modeSel.size=v;else modeSel.color=v
  const group=d.catalog.filter(x=>x.sid===cur.sid&&x.series===cur.series&&x.mode)
  const target=modeSel.size&&modeSel.color?group.find(x=>x.mode.size===modeSel.size&&x.mode.color===modeSel.color):null
  if(target){if(!target.inStock){toast('Variante épuisée, choisissez-en une autre');if(a==='modeSize')modeSel.size='';else modeSel.color='';render();return}units=1;selected=key(target)}
  render();return
 }
 if(a==='back'){backShop();return}
 if(a==='resetDemo'){try{localStorage.removeItem('tb.shops.v9');localStorage.removeItem('tb.sim.orders.v1');localStorage.removeItem('tb.demoBag9')}catch{}location.reload();return}
 if(a==='demo'||a==='demoLogin'||a==='demoGuest'){sort9=city9='';visualHits9=null;compare9=[];startDemo(a!=='demoGuest');return}
 if(a==='exit'){compare9=[];sort9=city9='';draft={};except.clear();contact='';
 if(!apk&&params.has('demo')){location.replace('/marche.html');return}
 d=empty();ready=false;tab='home';shop=category=search='';cart={};periods={};fav=[];rentCart={};restoCart={};$('main').innerHTML='<p>Ouverture du marché…</p>';return live()
 }

 if(a==='reload'){if(!demo)await live();else{hydrate(demoData(d.client));render()};return}
 if(a==='cat'){category=v;render();scrollTo(0,0);return}
 if(a==='shop'){shop=v;category=search='';go('home');return}
 if(a==='shops'||a==='request'&&!form){go(a);return}
 if(['short','long'].includes(a)){periods[v]=Math.min(365,Math.max(1,(periods[v]||1)+(a==='long'?1:-1)));persist();render();return}
 if(['add','more','less','remove'].includes(a)){
 if(!product(v))return
 let n=(cart[v]||0)+(a==='less'?-1:1)
 if(n<=0||a==='remove'){delete cart[v];delete periods[v];delete restoCart[v]}
 else if(n<=999&&product(v).inStock){cart[v]=n;if(a==='add')toast('Article ajouté au panier')}
 else toast('Quantité indisponible')
 persist();render();return
 }
 if(a==='heart'){
 const next=fav.includes(v)?fav.filter(k=>k!==v):[...fav,v]
 if(next.length>100)throw Error('Maximum de 100 favoris.')
 if(d.client)await action('profile',{...d.profile,favorites:next})
 fav=next;persist();render();return
 }
 if(a==='cancel'||a==='dealer'||a==='clearConfirm'){
 const b=$('button[data-act="'+a+'"][data-v="'+CSS.escape(v)+'"]')
 if(b&&b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent=a==='cancel'?'Confirmer l’annulation':'Confirmer la demande';return}
 if(a==='cancel'){let x=d.orders.find(y=>y.id===v);await action(a,{id:v,sid:x.sid})}
 else await action(a,{sid:v})
 render();toast(demo?'Simulation enregistrée':'Enregistré');return
 }
 if(form){
 const data=Object.fromEntries(new FormData(form).entries())
 if(a==='profile')data.favorites=fav
 if(a==='order'){
 data.lines=chosen()
 data.rentals=data.lines.filter(l=>product(l.sid+'~'+l.pid)?.location&&rentCart[l.sid+'~'+l.pid]).map(l=>({sid:l.sid,pid:l.pid,...rentCart[l.sid+'~'+l.pid]}))
 data.resto=data.lines.filter(l=>product(l.sid+'~'+l.pid)?.resto&&restoCart[l.sid+'~'+l.pid]).map(l=>({sid:l.sid,pid:l.pid,qty:l.qty,...restoCart[l.sid+'~'+l.pid]}))
 if(!data.note.trim()||!data.lines.length)throw Error('Vérifiez les coordonnées et les articles.')
 data.checkout=groups().filter(x=>x.included.length).map(({s,a,expected,ship})=>{
 if(expected&&!a.method)throw Error('Sélectionnez le paiement pour '+s.name)
 if(a.coupon&&!a.percent)throw Error('Appliquez ou effacez le coupon.')
 if(ship&&!a.address.trim())throw Error('Adresse de livraison requise.')
 return {sid:s.id,...a,expected}
 })
 }
 if(a==='proof'){
 const file=data.proofFile;delete data.proofFile
 if(!demo&&file?.size){
 if(file.size>3000000)throw Error('Justificatif supérieur à 3 Mo.')
 const response=await fetch('/api/market?proof='+encodeURIComponent(data.id)+'&sid='+encodeURIComponent(data.sid),{method:'POST',headers:{'X-Boutique':'1'},body:file})
 const up=await response.json()
 if(!up.key)throw Error(up.error||'Envoi impossible')
 data.proof=up.key
 }
 }
 await action(a,data)
 if(a==='message')thread=''
 if(a==='order'){for(let l of data.lines){let k=l.sid+'~'+l.pid;delete cart[k];delete periods[k];delete rentCart[k];delete restoCart[k]}draft={};except.clear();contact='';persist();go('orders');toast(demo?'Commande fictive créée':'Commande envoyée')}
 else{render();toast(demo?'Simulation enregistrée':'Enregistré')}
 }
}
async function dispatch(...args){
 if(busy&&args[0]!=='demo')return
 busy=true;document.body.classList.add('busy')
 try{await handle(...args)}catch(e){toast(e.message)}finally{busy=false;document.body.classList.remove('busy')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]')
 if(b)dispatch(b.dataset.act,b.dataset.v)
 const a=e.target.closest('a')
 if(a&&!demo&&!apk&&!d.client&&a.getAttribute('href')===d.login)try{sessionStorage.setItem('transfer',JSON.stringify({cart,fav,periods}))}catch{}
})
document.addEventListener('change',e=>{
 const t=e.target,k=t.dataset.qty
 if(t.id==='byPic9'&&t.files[0]){toast('Comparaison sur votre appareil…');byPicture9(t.files[0]).then(()=>toast('Résultats par ressemblance')).catch(e=>toast(e.message));return}
 if(t.id==='sort9'||t.id==='city9'){if(t.id==='sort9')sort9=t.value;else city9=t.value;render();return}
 if(k!==undefined){let q=Math.min(999,Math.max(1,Math.floor(+t.value||1)));if(k){cart[k]=q;persist();render()}else{units=q;t.value=q}return}
 if(t.dataset.cart){if(t.checked)except.delete(t.dataset.cart);else except.add(t.dataset.cart);render();return}
 if(t.name==='method'&&t.form?.dataset.op==='proof'){const x=d.orders.find(o=>o.id===t.form.elements.namedItem('id').value),m=x.accounts.find(z=>z.id===t.value);t.form.querySelector('.settle8').textContent=m.holder+' · '+m.number}
 if(t.dataset.rent){
  const p=product(selected);if(!p?.location)return
  const sel=rentSelFor9(p),k=t.dataset.rent
  if(k==='delivery')sel.delivery=t.checked
  else if(k==='hours'||k==='qty')sel[k]=Math.max(k==='qty'?1:0,Math.floor(+t.value||0))
  else{const iso=parseFrDate9(t.value);if(!iso){toast('Date invalide : saisissez JJ/MM/AAAA, par exemple 15/01/2027.');render();return}sel[k]=iso;sel.pickEnd=k==='start'}
  if(sel.end<sel.start)sel.end=sel.start
  render();return
 }
 if(t.dataset.shop&&t.tagName==='SELECT'){draft[t.dataset.shop][t.dataset.key]=t.value;if(t.dataset.key==='method')draft[t.dataset.shop].methodChosen=true;render()}
})
document.addEventListener('input',e=>{
 const t=e.target
 if(t.dataset.qty===''){
 units=Math.min(999,Math.max(1,Math.floor(+t.value||1)))
 const p=product(selected);if(p&&$('#qtyTotal'))$('#qtyTotal').textContent=priceLabel(cost(p,qtyLimit9(p)===1?1:units)*(qtyLimit9(p)===1?1:units))
 }
 if(t.dataset.shop){const data=draft[t.dataset.shop];if(t.dataset.key==='start'){const iso=parseFrDate9(t.value);if(iso)data.start=iso}else data[t.dataset.key]=t.value;if(t.dataset.key==='coupon')data.percent=0}
 if(t.name==='note')contact=t.value
 if(t.dataset.resto){const p=product(selected);if(p?.resto)restoSelFor9(p)[t.dataset.resto]=t.value}
})
document.addEventListener('submit',e=>{e.preventDefault();dispatch(e.target.dataset.op||e.target.id,'',e.target)})
document.addEventListener('input',e=>{if(e.target.id==='q'){visualHits9=null;search=e.target.value;$('#results').innerHTML=results9()}})
window.addEventListener('pageshow',e=>{if(e.persisted&&!apk){if(demo){hydrate(demoData(d.client));render()}else location.reload()}})
setInterval(async()=>{
 if(!d.client||busy||document.hidden||offline||apk)return
 try{
 const fresh=demo?demoData(true):await (await fetch('/api/market',{cache:'no-store'})).json()
 if(!fresh.client){if(!demo&&fresh.directory)location.reload();return}
 // Fusion, jamais remplacement : une commande déjà affichée ne doit
 // pas disparaître parce qu'une copie périmée a écrasé le stockage.
 const mergedOrders=[...fresh.orders]
 for(const o of d.orders)if(!mergedOrders.some(x=>x.id===o.id))mergedOrders.push(o)
 const mergedMessages=[...(fresh.messages||[])]
 for(const m of d.messages||[])if(!mergedMessages.some(x=>x.id===m.id))mergedMessages.push(m)
 if(JSON.stringify([d.orders,d.messages])!==JSON.stringify([mergedOrders,mergedMessages])){if(!$('form input:focus')&&!$('details[open]')){d.orders=mergedOrders;d.messages=mergedMessages;if(['orders','chat','inbox','alerts','library','subs','rentals','restoOrders'].includes(tab))render()}}
 }catch{}
},9000)
if(params.has('demo')){startDemo(params.get('demo')!=='visitor');if(['library','subs','rentals','inbox','orders'].includes(params.get('page')))go(params.get('page'))}
else if(apk){live()}
else live()
