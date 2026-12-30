'use client'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Router,Wifi,Boxes,Wrench,X,Check,Copy,Trash2,Star,Camera} from 'lucide-react'
import {TECH_TEMPLATES,TECH_CATEGORIES,MATERIEL_TYPES,emptyTechDraft,validateTech,techPayload,packMath,techDraftKey,serializeTechDraft,parseTechDraft,duplicateTechDraft,techStepDone,techPlaceholder} from './techzone-studio.js'

const money=n=>Number(n||0).toLocaleString('fr-FR')+' Ar'
const icons={materiel:Router,abonnement:Wifi,pack:Boxes,service:Wrench}
const steps=['Présentation','Détails','Prix et stock','Livraison','Aperçu client','Vérification']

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
 const z=p.techzone||{}
 const base=emptyTechDraft(z.template||'materiel')
 const specs={}
 for(const [label,value] of z.specs||[]){
  const field=(MATERIEL_TYPES[z.materielType]||[]).find(([,l])=>l===label)
  if(field)specs[field[0]]=value
 }
 return {...base,name:p.name,cat:p.cat,description:z.description||'',photos:z.photos||[],
  materielType:z.materielType||'Routeur',brand:z.brand||p.options?.brand||'',model:z.model||p.options?.model||'',
  specs,state:p.options?.state||'Neuf',warranty:z.warranty||p.warranty||'',warrantyTerms:z.warrantyTerms||'',
  volume:z.volume||'Illimité',speed:z.speed||'',devices:z.devices||3,days:z.days||30,
  renew:z.renew||'Sur demande',zones:z.zones||base.zones,conditions:z.conditions||base.conditions,
  activation:z.activation||'automatique',parts:structuredClone(p.parts||[]),installFree:z.installFree!==false,
  mode:z.mode||'À domicile',minutes:z.minutes||120,place:z.place||base.place,install:z.install!==false,
  price:p.price,cost:p.cost||'',qty:p.qty||0,lowStock:z.lowStock??2,
  delivery:z.delivery||base.delivery,demoPrice:!!z.demoPrice,visible:!!p.visible}
}

export default function TechStudio({shop:s,product:p,onSave,close,busy,error,onOtherTypes}){
 const isNew=!p.id
 const storageKey=techDraftKey(s.id)
 const [phase,setPhase]=useState(isNew?'template':'steps')
 const [step,setStep]=useState(0),[maxStep,setMaxStep]=useState(isNew?0:5),[warn,setWarn]=useState(''),[restored,setRestored]=useState(false)
 const panel=useRef(null),photoInput=useRef(null)
 const [d,setD]=useState(()=>{
  if(isNew){try{const saved=parseTechDraft(localStorage.getItem(storageKey));if(saved)return saved}catch{}}
  if(p.id&&p.techzone)return draftFromProduct(p)
  return emptyTechDraft('materiel')
 })
 const check=useMemo(()=>validateTech(d,s.products),[d,s.products])
 const pack=useMemo(()=>d.template==='pack'?packMath(d,s.products):null,[d,s.products])
 useEffect(()=>{if(isNew){try{if(parseTechDraft(localStorage.getItem(storageKey)))setRestored(true)}catch{}}},[])
 useEffect(()=>{if(isNew){try{localStorage.setItem(storageKey,serializeTechDraft(d))}catch{}}},[d])
 const patch=x=>{setD(prev=>({...prev,...x}));setWarn('')}
 function move(n){setStep(n);setMaxStep(m=>Math.max(m,n));setWarn('');panel.current?.scrollTo(0,0)}
 function chooseTemplate(id){
  const base=emptyTechDraft(id)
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
  const v=validateTech(final,s.products)
  if(visible&&!v.ready){setWarn('Publication bloquée : '+v.checks.filter(c=>!c.ok).map(c=>c.label).join(', ')+'.');move(5);return}
  try{localStorage.removeItem(storageKey)}catch{}
  const payload=techPayload(final,s,new Date().toISOString().slice(0,10))
  if(p.id)payload.id=p.id
  onSave(payload)
 }
 const tpl=TECH_TEMPLATES.find(t=>t.id===d.template)
 const partChoices=s.products.filter(x=>x.id!==p.id&&x.kind!=='Pack'&&!x.unknown)
 const partQty=pid=>(d.parts||[]).find(x=>x.pid===pid)?.qty||0
 function setPart(pid,qty){
  const parts=(d.parts||[]).filter(x=>x.pid!==pid)
  if(+qty>0)parts.push({pid,qty:+qty})
  patch({parts})
 }
 return <div className="overlay wizard"><form aria-label="Boutique TECHZONE" onSubmit={e=>e.preventDefault()}>
  <div className="wizHead"><div className="heading"><div><small>{s.name} · Simulation</small><h2>TECHZONE</h2></div>
  <button type="button" className="ghost" aria-label="Fermer" onClick={close}><X size={20}/></button></div>
  {phase==='steps'&&<><div className="wizSteps studioSteps modeSteps">{steps.map((t,i)=>{const reached=i<=maxStep,done=reached&&techStepDone(d,i,s.products);return <button type="button" key={t} className={(reached?'reached ':'')+(done?'stepDone':'stepTodo')} disabled={!reached} onClick={()=>move(i)} title={!reached?t+' : à voir':done?t+' : fait':t+' : à compléter'}><span>{done?<Check size={15}/>:i+1}</span>{t}<small>{!reached?'À voir':done?'Fait':'À compléter'}</small></button>})}</div>
  <p className="studioReady">Prêt à publier : {check.done}/{check.total} · Brouillon enregistré automatiquement sur cet appareil{restored?' · brouillon repris':''}</p></>}
  </div>
  <div className="wizBody" ref={panel}>
  {phase==='template'&&<><h3>Qu’est-ce que vous vendez ?</h3>
   <div className="kindGrid studioTemplates">{TECH_TEMPLATES.map(t=>{const Icon=icons[t.id];return <button type="button" key={t.id} onClick={()=>chooseTemplate(t.id)}><Icon size={26}/><span>{t.label}<small>{t.desc}</small></span></button>})}</div>
   {onOtherTypes&&<p><button type="button" className="ghost" onClick={onOtherTypes}>Créer un autre type de produit</button></p>}
  </>}
  {phase==='steps'&&step===0&&<>
   <div className="duo">
    <label>Nom du produit *<input value={d.name} maxLength={90} placeholder={d.template==='pack'?'Ex. Pack Connectivité':d.template==='abonnement'?'Ex. Internet illimité Écono':'Ex. Routeur Tenda F3'} onChange={e=>patch({name:e.target.value})}/></label>
    <label>Catégorie<select value={d.cat} onChange={e=>patch({cat:e.target.value})}>{(TECH_CATEGORIES[d.template]||[]).map(c=><option key={c}>{c}</option>)}</select></label>
    {d.template==='materiel'&&<label>Type de matériel<select value={d.materielType} onChange={e=>patch({materielType:e.target.value,specs:{}})}>{Object.keys(MATERIEL_TYPES).map(c=><option key={c}>{c}</option>)}</select></label>}
   </div>
   <label>Description<textarea rows={3} maxLength={600} value={d.description} placeholder="Ce que le client reçoit, pour qui, dans quelles conditions…" onChange={e=>patch({description:e.target.value})}/></label>
   <h3>Photos *</h3>
   <p><small>La première photo est la photo principale. En simulation, les photos restent sur cet appareil.</small></p>
   <input ref={photoInput} type="file" accept="image/*" multiple className="modePhotoInput" aria-label="Choisir des photos" onChange={e=>{addPhotos(e.target.files);e.target.value=''}}/>
   <div className="toolbar">
    <button type="button" onClick={()=>{if(photoInput.current){photoInput.current.value='';photoInput.current.click()}}}><Camera size={17}/> Ajouter des photos</button>
    <button type="button" className="ghost" onClick={()=>patch({photos:[techPlaceholder(d.name||tpl.label),...d.photos].slice(0,6)})}>Utiliser un visuel de démonstration</button>
   </div>
   <div className="modePhotos">{d.photos.map((src,i)=><figure key={i}><img src={src} alt={'Photo '+(i+1)}/>{i===0&&<figcaption><Star size={13}/> Principale</figcaption>}
    <div>{i>0&&<button type="button" className="ghost" onClick={()=>patch({photos:[src,...d.photos.filter((_,j)=>j!==i)]})}>Mettre en principale</button>}
    <button type="button" className="ghost" aria-label="Retirer la photo" onClick={()=>patch({photos:d.photos.filter((_,j)=>j!==i)})}><Trash2 size={15}/></button></div></figure>)}</div>
  </>}
  {phase==='steps'&&step===1&&d.template==='materiel'&&<>
   <h3>Caractéristiques techniques</h3>
   <p><small>Aucun champ taille ou couleur pour le matériel : uniquement la technique.</small></p>
   <div className="duo">
    <label>Marque<input value={d.brand} maxLength={60} placeholder="Ex. Tenda, KuWFi" onChange={e=>patch({brand:e.target.value})}/></label>
    <label>Modèle<input value={d.model} maxLength={60} placeholder="Ex. F3 (laisser vide si sans référence)" onChange={e=>patch({model:e.target.value})}/></label>
    <label>État<select value={d.state} onChange={e=>patch({state:e.target.value})}><option>Neuf</option><option>Occasion</option><option>Reconditionné</option></select></label>
    {(MATERIEL_TYPES[d.materielType]||[]).map(([key,label,ph])=>
     <label key={key}>{label}<input value={d.specs?.[key]||''} maxLength={90} placeholder={ph} onChange={e=>patch({specs:{...d.specs,[key]:e.target.value}})}/></label>)}
    <label>Garantie<input value={d.warranty} maxLength={60} placeholder="Ex. 6 mois" onChange={e=>patch({warranty:e.target.value})}/></label>
    <label>Conditions de garantie<input value={d.warrantyTerms} maxLength={200} placeholder="Ex. Hors surtension" onChange={e=>patch({warrantyTerms:e.target.value})}/></label>
   </div>
  </>}
  {phase==='steps'&&step===1&&d.template==='abonnement'&&<>
   <h3>Offre Internet</h3>
   <div className="duo">
    <label>Volume<input value={d.volume} maxLength={60} placeholder="Ex. Illimité" onChange={e=>patch({volume:e.target.value})}/></label>
    <label>Débit annoncé (optionnel)<input value={d.speed} maxLength={60} placeholder="Ex. 8 à 15 Mbps" onChange={e=>patch({speed:e.target.value})}/></label>
    <label>Nombre d’appareils *<input type="number" min="1" max="100" value={d.devices} onChange={e=>patch({devices:e.target.value})}/></label>
    <label>Durée (jours) *<input type="number" min="1" max="3650" value={d.days} onChange={e=>patch({days:e.target.value})}/></label>
    <label>Renouvellement<select value={d.renew} onChange={e=>patch({renew:e.target.value})}><option>Sur demande</option><option>À échéance</option></select></label>
    <label>Activation<select value={d.activation} onChange={e=>patch({activation:e.target.value})}>
     <option value="automatique">Automatique après paiement intégral confirmé</option>
     <option value="manuelle">Manuelle par la boutique après paiement</option></select></label>
   </div>
   <label>Zones couvertes *<input value={d.zones} maxLength={160} onChange={e=>patch({zones:e.target.value})}/></label>
   <label>Conditions<textarea rows={2} maxLength={300} value={d.conditions} onChange={e=>patch({conditions:e.target.value})}/></label>
   <p><small>Une preuve de paiement envoyée par le client ne confirme pas le paiement : l’abonnement ne devient actif qu’après vérification et paiement intégral par la boutique. Un acompte partiel ne l’active pas.</small></p>
  </>}
  {phase==='steps'&&step===1&&d.template==='pack'&&<>
   <h3>Composants du pack</h3>
   <p><small>Choisissez dans le catalogue de votre boutique : matériel, abonnement, installation. Quantité 0 = composant absent.</small></p>
   {partChoices.map(x=><div className="matrix" key={x.id}><div className="heading"><b>{x.name}</b><span className="chip">{x.kind} · {money(x.price)}{['Physique','Variantes'].includes(x.kind)?' · stock '+x.qty:''}</span></div>
    <label>Quantité dans le pack ({x.unit})<input type="number" min="0" step={x.unit==='m'?'1':'1'} value={partQty(x.id)} onChange={e=>setPart(x.id,e.target.value)}/></label></div>)}
   {pack&&pack.lines.length>0&&<><h3>Récapitulatif</h3>
    {pack.lines.map(l=><div className="row" key={l.pid}><span>{l.qty} {l.unit} · {l.name}</span><b>{money(l.total)}</b></div>)}
    <div className="row"><span>Somme des composants séparés</span><b>{money(pack.sum)}</b></div>
    <p>Stock du pack : <b>{pack.available==null?'selon composants':pack.available+' pack(s) possible(s)'}</b> (limité par le composant le plus faible).</p></>}
   <label className="check"><input type="checkbox" checked={d.installFree} onChange={e=>patch({installFree:e.target.checked})}/>Installation gratuite incluse dans le pack</label>
  </>}
  {phase==='steps'&&step===1&&d.template==='service'&&<>
   <h3>Prestation</h3>
   <div className="duo">
    <label>Intervention<select value={d.mode} onChange={e=>patch({mode:e.target.value})}><option>À domicile</option><option>Sur place</option><option>À distance</option><option>En atelier</option></select></label>
    <label>Durée prévue (minutes) *<input type="number" min="1" value={d.minutes} onChange={e=>patch({minutes:e.target.value})}/></label>
   </div>
   <label>Zone d’intervention *<input value={d.place} maxLength={120} onChange={e=>patch({place:e.target.value})}/></label>
   <label className="check"><input type="checkbox" checked={d.install} onChange={e=>patch({install:e.target.checked})}/>Installation à planifier après paiement (le client choisira un créneau)</label>
  </>}
  {phase==='steps'&&step===2&&<>
   <div className="duo">
    <label>Prix de vente (Ar) *<input type="number" min="0" value={d.price} onChange={e=>patch({price:e.target.value})}/></label>
    <label>Prix promo (optionnel, Ar)<input type="number" min="0" value={d.promoPrice} placeholder="Prix barré affiché au client" onChange={e=>patch({promoPrice:e.target.value})}/></label>
    <label>Coût d’achat (optionnel, Ar)<input type="number" min="0" value={d.cost} onChange={e=>patch({cost:e.target.value})}/><small>Jamais visible par le client.</small></label>
    {d.template==='materiel'&&<><label>Stock initial *<input type="number" min="0" value={d.qty} onChange={e=>patch({qty:e.target.value})}/></label>
    <label>Alerte stock faible<input type="number" min="0" value={d.lowStock} onChange={e=>patch({lowStock:e.target.value})}/><small>Le client verra « Plus que X » à ce seuil.</small></label></>}
   </div>
   <label className="check"><input type="checkbox" checked={d.demoPrice} onChange={e=>patch({demoPrice:e.target.checked})}/>Prix de démonstration (simulation) — affiché comme tel au client</label>
   {d.template==='pack'&&pack&&<><p>Somme des composants : <b>{money(pack.sum)}</b> · Prix du pack : <b>{money(d.price)}</b>
    {pack.saving>0?<span> · Économie client : <b>{money(pack.saving)} ({pack.savingPct} %)</b></span>:<span> · Aucune économie affichée (prix du pack supérieur ou égal à la somme)</span>}</p>
    <p>Stock du pack : <b>{pack.available==null?'selon composants':pack.available+' pack(s) possible(s)'}</b></p></>}
   {d.template==='abonnement'&&<p>{money(d.price)} pour {d.days} jours · jusqu’à {d.devices} appareil(s) · {d.volume}</p>}
  </>}
  {phase==='steps'&&step===3&&<>
   {d.template==='abonnement'?<><p>L’abonnement n’a pas de livraison physique : il devient actif après paiement intégral confirmé{d.activation==='manuelle'?' et activation par la boutique':''}, visible dans « Mes abonnements » du client avec sa date de fin.</p>
   <label>Zones couvertes<input value={d.zones} maxLength={160} onChange={e=>patch({zones:e.target.value})}/></label></>
   :<><label>Zones et frais de livraison<input value={d.delivery.zones} maxLength={160} onChange={e=>patch({delivery:{...d.delivery,zones:e.target.value}})}/></label>
   <label>Délai<input value={d.delivery.delay} maxLength={60} placeholder="Ex. 24 à 48 h" onChange={e=>patch({delivery:{...d.delivery,delay:e.target.value}})}/></label>
   <label className="check"><input type="checkbox" checked={d.delivery.pickup} onChange={e=>patch({delivery:{...d.delivery,pickup:e.target.checked}})}/>Retrait à la boutique possible</label>
   {d.template==='pack'&&<p><small>La zone couverte par le réseau doit être vérifiée avec la boutique via la messagerie avant l’installation.</small></p>}</>}
  </>}
  {phase==='steps'&&step===4&&<>
   <div className="studioPreview">
    {d.photos[0]?<img className="studioCoverImg" src={d.photos[0]} alt="Photo principale"/>:<div className="studioCover">Photo à ajouter</div>}
    <small>{d.cat} · {tpl.label} · {s.name}</small>
    <h3>{d.name||'Nom du produit'}</h3>
    <p>{d.description}</p>
    <b>{+d.promoPrice>0&&+d.promoPrice<+d.price?<><s>{money(d.price)}</s> {money(d.promoPrice)}</>:money(d.price)}{d.template==='abonnement'?' / '+d.days+' jours':''}</b>
    {d.demoPrice&&<p><small>Prix de démonstration (simulation)</small></p>}
    {d.template==='materiel'&&<p><small>{[d.brand,d.model].filter(Boolean).join(' ')} · Stock {d.qty||0}{d.warranty?' · Garantie '+d.warranty:''}</small></p>}
    {d.template==='abonnement'&&<p><small>{d.volume} · jusqu’à {d.devices} appareil(s) · {d.days} jours · {d.zones}</small></p>}
    {d.template==='pack'&&pack&&<>{pack.lines.map(l=><div className="row" key={l.pid}><span>{l.qty} {l.unit} · {l.name}</span><b>{money(l.total)}</b></div>)}
     {pack.saving>0&&<p>Économie par rapport aux composants séparés : <b>{money(pack.saving)}</b></p>}
     <p><small>{d.installFree?'Installation gratuite incluse':'Installation en option'} · zone à vérifier via la messagerie</small></p></>}
    {d.template==='service'&&<p><small>{d.mode} · {d.minutes} min · {d.place}</small></p>}
   </div>
  </>}
  {phase==='steps'&&step===5&&<>
   <h3>Vérification avant publication</h3>
   {check.checks.map(c=><div className="row" key={c.id}><span>{c.ok?'✅':'⚠️'} {c.label}{!c.ok&&<small>{c.hint}</small>}</span><b>{c.ok?'Prêt':'À compléter'}</b></div>)}
   <p>{tpl.label} · {money(d.price)}{d.template==='pack'&&pack?' · '+pack.lines.length+' composant(s) · stock '+(pack.available==null?'selon composants':pack.available):''}{d.template==='materiel'?' · stock '+(d.qty||0):''}{d.template==='abonnement'?' · '+d.devices+' appareil(s) · '+d.days+' jours':''}</p>
   <div className="toolbar">
    <button type="button" disabled={busy||!check.ready} onClick={()=>publish(true)}>Publier maintenant</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>publish(false)}>Enregistrer sans publier</button>
    <button type="button" className="ghost" onClick={()=>{setD(duplicateTechDraft(d));move(0)}}><Copy size={15}/> Dupliquer ce produit</button>
   </div>
   {!check.ready&&<p className="warning">Publication bloquée tant que la liste n’est pas complète : photo, prix, et stock, composants ou durée/appareils selon le type sont obligatoires.</p>}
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
