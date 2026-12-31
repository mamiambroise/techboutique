'use client'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {UtensilsCrossed,ConciergeBell,CupSoda,CakeSlice,Beef,X,Check,Copy,Trash2,Star,Camera,Plus} from 'lucide-react'
import {RESTO_TEMPLATES,RESTO_CATEGORIES,SPICE_LEVELS,SERVICE_TIMES,emptyRestoDraft,validateResto,restoPayload,menuSum,menuSaving,restoDraftKey,serializeRestoDraft,parseRestoDraft,duplicateRestoDraft,restoStepDone,restoPlaceholder,defaultPortions} from './resto-studio.js'

const money=n=>Number(n||0).toLocaleString('fr-FR')+' Ar'
const icons={plat:UtensilsCrossed,menu:ConciergeBell,boisson:CupSoda,dessert:CakeSlice,snack:Beef}
const steps=['Présentation','Ingrédients et options','Prix et disponibilité','Livraison et service','Aperçu client','Vérification']

async function resizeImage(file,max=800){
 const url=URL.createObjectURL(file)
 try{
  const img=new Image();img.src=url;await img.decode()
  const scale=Math.min(1,max/Math.max(img.width,img.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/jpeg',.82)
 }finally{URL.revokeObjectURL(url)}
}
function draftFromProduct(p){
 const z=p.resto||{}
 const base=emptyRestoDraft(z.template||'plat')
 return {...base,name:p.name,cat:p.cat,description:z.description||'',photos:z.photos||[],
  ingredients:z.ingredients||'',allergens:z.allergens||'',spice:z.spice||'Moyen',
  sides:structuredClone(z.sides||[]),sideRequired:!!z.sideRequired,
  extras:structuredClone(z.extras||[]),cooking:!!z.cooking,
  portions:structuredClone(z.portions||[]),components:structuredClone(z.components||[]),
  price:z.price??p.price,promoPrice:z.promoPrice??'',cost:p.cost||'',
  demoPrice:!!z.demoPrice,visible:!!p.visible,
  portionsToday:z.portionsToday??p.qty??20,unavailableToday:!!z.unavailableToday,
  dishOfDay:!!z.dishOfDay,service:z.service||'Déjeuner et dîner',
  prepMinutes:z.prepMinutes||20,deliveryZones:z.deliveryZones||base.deliveryZones,
  pickup:z.pickup!==false,advanceOrder:z.advanceOrder!==false}
}

export default function RestoStudio({shop:s,product:p,onSave,close,busy,error,onOtherTypes}){
 const isNew=!p.id
 const storageKey=restoDraftKey(s.id)
 const [phase,setPhase]=useState(isNew?'template':'steps')
 const [step,setStep]=useState(0),[maxStep,setMaxStep]=useState(isNew?0:5),[warn,setWarn]=useState(''),[restored,setRestored]=useState(false)
 const panel=useRef(null),photoInput=useRef(null)
 const [d,setD]=useState(()=>{
  if(isNew){try{const saved=parseRestoDraft(localStorage.getItem(storageKey));if(saved)return saved}catch{}}
  if(p.id&&p.resto)return draftFromProduct(p)
  return emptyRestoDraft('plat')
 })
 const check=useMemo(()=>validateResto(d),[d])
 const carte=useMemo(()=>(s.products||[]).filter(x=>x.resto&&x.resto.template!=='menu'&&x.id!==p.id),[s,p.id])
 useEffect(()=>{if(isNew){try{if(parseRestoDraft(localStorage.getItem(storageKey)))setRestored(true)}catch{}}},[])
 useEffect(()=>{if(isNew){try{localStorage.setItem(storageKey,serializeRestoDraft(d))}catch{}}},[d])
 const patch=x=>{setD(prev=>({...prev,...x}));setWarn('')}
 function move(n){setStep(n);setMaxStep(m=>Math.max(m,n));setWarn('');panel.current?.scrollTo(0,0)}
 function chooseTemplate(id){
  const base=emptyRestoDraft(id)
  setD(prev=>({...base,name:prev.name,description:prev.description,photos:prev.photos,price:prev.price}))
  setPhase('steps');move(0)
 }
 async function addPhotos(files){
  const images=[]
  for(const f of [...files].slice(0,6)){
   if(!/^image\//.test(f.type)){setWarn('Choisissez des photos (image) uniquement.');continue}
   try{images.push(await resizeImage(f))}catch{
    try{images.push(await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)}))}
    catch{setWarn('Photo illisible, essayez une autre image.')}
   }
  }
  if(images.length)setD(prev=>({...prev,photos:[...prev.photos,...images].slice(0,6)}))
 }
 function publish(visible){
  const final={...d,visible}
  const v=validateResto(final)
  if(visible&&!v.ready){setWarn('Publication bloquée : '+v.checks.filter(c=>!c.ok).map(c=>c.label).join(', ')+'.');move(5);return}
  try{localStorage.removeItem(storageKey)}catch{}
  const payload=restoPayload(final,s)
  if(p.id)payload.id=p.id
  onSave(payload)
 }
 const tpl=RESTO_TEMPLATES.find(t=>t.id===d.template)
 const num=(label,key,props={})=><label key={key}>{label}<input type="number" min="0" value={d[key]} onChange={e=>patch({[key]:e.target.value})} {...props}/></label>
 const optList=(title,key,hint)=><>
  <h3>{title}</h3><p><small>{hint}</small></p>
  {(d[key]||[]).map((o,i)=><div className="duo" key={o.id||i}>
   <label>Nom<input value={o.label} maxLength={60} onChange={e=>patch({[key]:d[key].map((x,j)=>j===i?{...x,label:e.target.value}:x)})}/></label>
   <label>Supplément de prix (Ar)<input type="number" min="0" value={o.price} onChange={e=>patch({[key]:d[key].map((x,j)=>j===i?{...x,price:e.target.value}:x)})}/></label>
   <button type="button" className="ghost" onClick={()=>patch({[key]:d[key].filter((_,j)=>j!==i)})}><Trash2 size={15}/> Retirer</button>
  </div>)}
  <button type="button" className="ghost" onClick={()=>patch({[key]:[...(d[key]||[]),{id:key+Date.now(),label:'',price:0}]})}><Plus size={15}/> Ajouter</button>
 </>
 return <div className="overlay wizard"><form aria-label="Boutique Saveurs Mada" onSubmit={e=>e.preventDefault()}>
  <div className="wizHead"><div className="heading"><div><small>{s.name} · Simulation</small><h2>Saveurs Mada</h2></div>
  <button type="button" className="ghost" aria-label="Fermer" onClick={close}><X size={20}/></button></div>
  {phase==='steps'&&<><div className="wizSteps studioSteps modeSteps">{steps.map((t,i)=>{const reached=i<=maxStep,done=reached&&restoStepDone(d,i);return <button type="button" key={t} className={(reached?'reached ':'')+(done?'stepDone':'stepTodo')} disabled={!reached} onClick={()=>move(i)} title={!reached?t+' : à voir':done?t+' : fait':t+' : à compléter'}><span>{done?<Check size={15}/>:i+1}</span>{t}<small>{!reached?'À voir':done?'Fait':'À compléter'}</small></button>})}</div>
  <p className="studioReady">Prêt à publier : {check.done}/{check.total} · Brouillon enregistré automatiquement sur cet appareil{restored?' · brouillon repris':''}</p></>}
  </div>
  <div className="wizBody" ref={panel}>
  {phase==='template'&&<><h3>Qu’est-ce que vous servez ?</h3>
   <div className="kindGrid studioTemplates">{RESTO_TEMPLATES.map(t=>{const Icon=icons[t.id];return <button type="button" key={t.id} onClick={()=>chooseTemplate(t.id)}><Icon size={26}/><span>{t.label}<small>{t.desc}</small></span></button>})}</div>
   {onOtherTypes&&<p><button type="button" className="ghost" onClick={onOtherTypes}>Créer un autre type de produit</button></p>}
  </>}
  {phase==='steps'&&step===0&&<>
   <div className="duo">
    <label>Nom du plat *<input value={d.name} maxLength={90} placeholder={d.template==='menu'?'Ex. Menu du jour complet':d.template==='boisson'?'Ex. Jus naturel du jour':d.template==='dessert'?'Ex. Mofo gasy':'Ex. Romazava'} onChange={e=>patch({name:e.target.value})}/></label>
    <label>Catégorie *<select value={d.cat} onChange={e=>patch({cat:e.target.value})}>{(RESTO_CATEGORIES[d.template]||[]).map(c=><option key={c}>{c}</option>)}</select></label>
   </div>
   <label>Description appétissante<textarea rows={3} maxLength={600} value={d.description} placeholder="Goût, cuisson, ce qui rend ce plat spécial…" onChange={e=>patch({description:e.target.value})}/></label>
   <label className="check"><input type="checkbox" checked={d.dishOfDay} onChange={e=>patch({dishOfDay:e.target.checked})}/>Plat du jour (mis en avant sur la carte)</label>
   <h3>Photos *</h3>
   <p><small>La première photo est la photo principale. En simulation, les photos restent sur cet appareil.</small></p>
   <input ref={photoInput} type="file" accept="image/*" multiple className="modePhotoInput" aria-label="Choisir des photos" onChange={e=>{addPhotos(e.target.files);e.target.value=''}}/>
   <div className="toolbar">
    <button type="button" onClick={()=>{if(photoInput.current){photoInput.current.value='';photoInput.current.click()}}}><Camera size={17}/> Ajouter des photos</button>
    <button type="button" className="ghost" onClick={()=>patch({photos:[restoPlaceholder(d.name||tpl.label),...d.photos].slice(0,6)})}>Utiliser un visuel de démonstration</button>
   </div>
   <div className="modePhotos">{d.photos.map((src,i)=><figure key={i}><img src={src} alt={'Photo '+(i+1)}/>{i===0&&<figcaption><Star size={13}/> Principale</figcaption>}
    <div>{i>0&&<button type="button" className="ghost" onClick={()=>patch({photos:[src,...d.photos.filter((_,j)=>j!==i)]})}>Mettre en principale</button>}
    <button type="button" className="ghost" aria-label="Retirer la photo" onClick={()=>patch({photos:d.photos.filter((_,j)=>j!==i)})}><Trash2 size={15}/></button></div></figure>)}</div>
  </>}
  {phase==='steps'&&step===1&&d.template!=='menu'&&<>
   <h3>Ingrédients, allergènes et piment</h3>
   <label>Ingrédients *<textarea rows={2} maxLength={300} value={d.ingredients} placeholder="Ex. Bœuf, brèdes mafana, tomate, oignon, gingembre" onChange={e=>patch({ingredients:e.target.value})}/></label>
   <div className="duo">
    <label>Allergènes<input value={d.allergens} maxLength={200} placeholder="Ex. Gluten, œuf, poisson — ou aucun allergène majeur" onChange={e=>patch({allergens:e.target.value})}/></label>
    <label>Niveau de piment<select value={d.spice} onChange={e=>patch({spice:e.target.value})}>{SPICE_LEVELS.map(x=><option key={x}>{x}</option>)}</select></label>
   </div>
   <p><small>Le client pourra toujours demander « sans piment » dans ses notes pour la cuisine. Aucun champ taille ou couleur pour un plat.</small></p>
   {optList('Accompagnements au choix','sides','Riz, frites, salade… 0 Ar si inclus dans le prix du plat.')}
   <label className="check"><input type="checkbox" checked={d.sideRequired} onChange={e=>patch({sideRequired:e.target.checked})}/>Accompagnement obligatoire (le client doit choisir)</label>
   {optList('Suppléments payants','extras','Œuf, fromage, sauce, viande en plus… facturés en plus du plat.')}
   <label className="check"><input type="checkbox" checked={d.cooking} onChange={e=>patch({cooking:e.target.checked})}/>Cuisson au choix (saignant / à point / bien cuit)</label>
   <h3>Portions</h3>
   <p><small>Laissez vide pour une portion unique au prix de base, ou proposez petit / normal / grand à des prix différents.</small></p>
   {(d.portions||[]).map((o,i)=><div className="duo" key={o.id||i}>
    <label>Portion<input value={o.label} maxLength={60} onChange={e=>patch({portions:d.portions.map((x,j)=>j===i?{...x,label:e.target.value}:x)})}/></label>
    <label>Prix de la portion (Ar)<input type="number" min="0" value={o.price} onChange={e=>patch({portions:d.portions.map((x,j)=>j===i?{...x,price:e.target.value}:x)})}/></label>
    <button type="button" className="ghost" onClick={()=>patch({portions:d.portions.filter((_,j)=>j!==i)})}><Trash2 size={15}/> Retirer</button>
   </div>)}
   <div className="toolbar">
    <button type="button" className="ghost" onClick={()=>patch({portions:defaultPortions(d.price||10000)})}>Proposer petit / normal / grand</button>
    {(d.portions||[]).length>0&&<button type="button" className="ghost" onClick={()=>patch({portions:[]})}>Revenir à la portion unique</button>}
   </div>
  </>}
  {phase==='steps'&&step===1&&d.template==='menu'&&<>
   <h3>Composants du menu</h3>
   <p><small>Choisissez les composants dans votre carte : entrée, plat, boisson, dessert. Le client verra la somme des composants et l’économie du menu.</small></p>
   {['Entrée','Plat','Boisson','Dessert'].map(role=>{
    const cur=(d.components||[]).find(c=>c.role===role)
    return <label key={role}>{role}<select value={cur?.pid||''} onChange={e=>{
     const prod=carte.find(x=>x.id===e.target.value)
     const rest=(d.components||[]).filter(c=>c.role!==role)
     patch({components:prod?[...rest,{pid:prod.id,name:prod.name,price:prod.price,qty:1,role}]:rest})
    }}><option value="">— Aucun —</option>{carte.map(x=><option key={x.id} value={x.id}>{x.name} · {money(x.price)}</option>)}</select></label>
   })}
   <label>Ingrédients / allergènes du menu<textarea rows={2} maxLength={300} value={d.ingredients} placeholder="Selon les composants du menu" onChange={e=>patch({ingredients:e.target.value})}/></label>
   <p>Somme des composants : <b>{money(menuSum(d))}</b>
    {d.price!==''&&menuSaving(d)>0?' · prix du menu '+money(d.price)+' · le client économise '+money(menuSaving(d)):''}</p>
   {carte.length<2&&<p className="warning">Créez d’abord au moins deux plats, boissons ou desserts dans la carte, puis revenez composer le menu.</p>}
  </>}
  {phase==='steps'&&step===2&&<>
   <h3>Prix et disponibilité du jour</h3>
   <div className="duo">
    {num('Prix (Ar) * — 0 pour un produit gratuit d’appel','price')}
    {num('Prix promo (Ar, optionnel)','promoPrice')}
    {num('Portions disponibles aujourd’hui *','portionsToday')}
    {num('Coût interne (optionnel, Ar)','cost')}
    {num('Délai de préparation estimé (minutes)','prepMinutes',{min:1})}
    <label>Horaires de service<select value={d.service} onChange={e=>patch({service:e.target.value})}>{SERVICE_TIMES.map(x=><option key={x}>{x}</option>)}</select></label>
   </div>
   <p><small>Le coût interne n’est jamais visible par le client. Les portions baissent à chaque commande confirmée ; à zéro, le plat passe en rupture du jour sans être supprimé.</small></p>
   <label className="check"><input type="checkbox" checked={d.unavailableToday} onChange={e=>patch({unavailableToday:e.target.checked})}/>Indisponible temporairement (rupture du jour) — visible sur la carte mais non commandable</label>
   <label className="check"><input type="checkbox" checked={d.demoPrice} onChange={e=>patch({demoPrice:e.target.checked})}/>Prix de démonstration (simulation) — affiché comme tel au client</label>
   {d.template==='menu'&&<p>Somme des composants {money(menuSum(d))} · prix du menu {money(d.price)} · économie client <b>{money(menuSaving(d))}</b></p>}
  </>}
  {phase==='steps'&&step===3&&<>
   <h3>Livraison, retrait et commande à l’avance</h3>
   <label>Zones et frais de livraison<input value={d.deliveryZones} maxLength={160} onChange={e=>patch({deliveryZones:e.target.value})}/></label>
   <label className="check"><input type="checkbox" checked={d.pickup} onChange={e=>patch({pickup:e.target.checked})}/>Retrait au restaurant possible</label>
   <label className="check"><input type="checkbox" checked={d.advanceOrder} onChange={e=>patch({advanceOrder:e.target.checked})}/>Commande à l’avance avec heure souhaitée</label>
   <p><small>La préparation ne démarre qu’après paiement intégral confirmé par la boutique. Un acompte partiel ou une preuve envoyée par le client ne lancent pas la cuisine.</small></p>
  </>}
  {phase==='steps'&&step===4&&<>
   <div className="studioPreview">
    {d.photos[0]?<img className="studioCoverImg" src={d.photos[0]} alt="Photo principale"/>:<div className="studioCover">Photo à ajouter</div>}
    <small>{d.cat} · {tpl.label} · {s.name}{d.dishOfDay?' · Plat du jour':''}</small>
    <h3>{d.name||'Nom du plat'}</h3>
    <p>{d.description}</p>
    <b>{+d.price===0?'Gratuit · 0 Ar':money(d.price)}{d.promoPrice!==''&&+d.promoPrice>0?' · promo '+money(d.promoPrice):''}</b>
    {d.demoPrice&&<p><small>Prix de démonstration (simulation)</small></p>}
    {d.ingredients&&<p><small>Ingrédients : {d.ingredients}{d.allergens?' · Allergènes : '+d.allergens:''} · Piment : {d.spice}</small></p>}
    {(d.sides||[]).length>0&&<p><small>Accompagnement{d.sideRequired?' (obligatoire)':''} : {d.sides.map(x=>x.label+(+x.price?' +'+money(x.price):'')).join(' · ')}</small></p>}
    {(d.extras||[]).length>0&&<p><small>Suppléments : {d.extras.map(x=>x.label+' +'+money(x.price)).join(' · ')}</small></p>}
    {(d.portions||[]).length>0&&<p><small>Portions : {d.portions.map(x=>x.label+' '+money(x.price)).join(' · ')}</small></p>}
    {d.template==='menu'&&(d.components||[]).map(c=><div className="row" key={c.role+c.pid}><span>{c.role} · {c.name}</span><b>{money(c.price)}</b></div>)}
    {d.template==='menu'&&<p><small>Somme {money(menuSum(d))} · économie {money(menuSaving(d))}</small></p>}
    <p><small>{d.unavailableToday?'Rupture du jour':d.portionsToday+' portion(s) aujourd’hui'} · {d.service} · préparation environ {d.prepMinutes} min · {d.pickup?'retrait possible · ':''}{d.deliveryZones}</small></p>
   </div>
  </>}
  {phase==='steps'&&step===5&&<>
   <h3>Vérification avant publication</h3>
   {check.checks.map(c=><div className="row" key={c.id}><span>{c.ok?'✅':'⚠️'} {c.label}{!c.ok&&<small>{c.hint}</small>}</span><b>{c.ok?'Prêt':'À compléter'}</b></div>)}
   <p>{tpl.label} · {+d.price===0?'Gratuit':money(d.price)} · {d.portionsToday} portion(s) aujourd’hui · {d.service}</p>
   <div className="toolbar">
    <button type="button" disabled={busy||!check.ready} onClick={()=>publish(true)}>Publier maintenant</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>publish(false)}>Enregistrer sans publier</button>
    <button type="button" className="ghost" onClick={()=>{setD(duplicateRestoDraft(d));move(0)}}><Copy size={15}/> Dupliquer ce plat</button>
   </div>
   {!check.ready&&<p className="warning">Publication bloquée tant que la liste n’est pas complète : photo, prix et catégorie sont obligatoires.</p>}
  </>}
  </div>
  <div className="wizFoot">{(warn||error)&&<div role="alert" className="warning">{warn||error}</div>}
   {phase==='steps'&&<div className="heading">
    <button type="button" className="ghost" onClick={()=>step?move(step-1):isNew?setPhase('template'):close()}>{step?'Précédent':'Retour'}</button>
    {step<5&&<button type="button" onClick={()=>move(step+1)}>Continuer</button>}
   </div>}
  </div>
 </form></div>
}
