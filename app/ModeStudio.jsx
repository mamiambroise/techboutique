'use client'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Shirt,Footprints,ShoppingBag,X,Check,Copy,Trash2,Star,Camera} from 'lucide-react'
import {MODE_TEMPLATES,AUDIENCES,MODE_CATEGORIES,MODE_COLORS,colorHex,emptyModeDraft,buildVariants,totalStock,validateMode,modePayload,modeDraftKey,serializeModeDraft,parseModeDraft,duplicateModeDraft,sizeLabel,modeStepDone} from './mode-studio.js'

const money=n=>Number(n||0).toLocaleString('fr-FR')+' Ar'
const icons={vetement:Shirt,chaussures:Footprints,accessoire:ShoppingBag}
const steps=['Présentation','Variantes et stock','Prix et récapitulatif','Livraison','Aperçu client','Vérification']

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

export default function ModeStudio({shop:s,product:p,onSave,close,busy,error,onOtherTypes}){
 const isNew=!p.id
 const storageKey=modeDraftKey(s.id)
 const [phase,setPhase]=useState(isNew?'template':'steps')
 const [step,setStep]=useState(0),[maxStep,setMaxStep]=useState(0),[warn,setWarn]=useState(''),[restored,setRestored]=useState(false)
 const panel=useRef(null),photoInput=useRef(null)
 const [d,setD]=useState(()=>{
  if(isNew){try{const saved=parseModeDraft(localStorage.getItem(storageKey));if(saved)return saved}catch{}}
  if(p.id&&p.mode){
   const group=s.products.filter(x=>x.series===p.series&&x.kind==='Variantes')
   const stock={},disabled={},priceOverrides={}
   for(const x of group){
    const color=(p.mode.colors||[]).find(c=>String(x.variant||'').startsWith(c+' ·'))||''
    const size=(p.mode.sizes||[]).find(z=>String(x.variant||'').endsWith(sizeLabel(p.mode.template,z)))||''
    if(size&&color){const k=size+'|'+color;stock[k]=x.qty;if(+x.price!==+p.price)priceOverrides[k]=x.price}
   }
   return {...emptyModeDraft(p.mode.template),name:p.series||p.name,audience:p.mode.audience||'Femme',
    cat:p.cat,description:p.mode.description||'',material:p.mode.material||'',photos:p.mode.photos||[],
    sizes:p.mode.sizes||[],colors:p.mode.colors||[],stock,disabled,priceOverrides,
    price:p.price,cost:p.cost||'',lowStock:p.mode.lowStock??2,delivery:p.mode.delivery||emptyModeDraft().delivery,
    visible:!!p.visible}
  }
  return emptyModeDraft('vetement')
 })
 const check=useMemo(()=>validateMode(d),[d])
 const rows=useMemo(()=>buildVariants(d),[d])
 useEffect(()=>{if(isNew){try{if(parseModeDraft(localStorage.getItem(storageKey)))setRestored(true)}catch{}}},[])
 useEffect(()=>{if(isNew){try{localStorage.setItem(storageKey,serializeModeDraft(d))}catch{}}},[d])
 const patch=x=>{setD(prev=>({...prev,...x}));setWarn('')}
 const toggleIn=(field,value)=>patch({[field]:d[field].includes(value)?d[field].filter(x=>x!==value):[...d[field],value]})
 function move(n){setStep(n);setMaxStep(m=>Math.max(m,n));setWarn('');panel.current?.scrollTo(0,0)}
 function chooseTemplate(id){
  const base=emptyModeDraft(id)
  setD(prev=>({...base,name:prev.name,description:prev.description,photos:prev.photos,price:prev.price}))
  setPhase('steps');move(0)
 }
 async function addPhotos(files){
  const images=[]
  for(const f of [...files].slice(0,6)){
   if(!/^image\//.test(f.type)){setWarn('Choisissez des photos (image) uniquement.');continue}
   try{images.push(await resizeImage(f))}catch{
    // Repli Android (HEIC et formats que decode() refuse) : lecture directe.
    try{images.push(await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)}))}
    catch{setWarn('Photo illisible, essayez une autre image.')}
   }
  }
  if(images.length)setD(prev=>({...prev,photos:[...prev.photos,...images].slice(0,6)}))
 }
 function publish(visible){
  const final={...d,visible}
  const v=validateMode(final)
  if(visible&&!v.ready){setWarn('Publication bloquée : '+v.checks.filter(c=>!c.ok).map(c=>c.label).join(', ')+'.');move(5);return}
  try{localStorage.removeItem(storageKey)}catch{}
  onSave(modePayload(final,s))
 }
 const tpl=MODE_TEMPLATES.find(t=>t.id===d.template)
 return <div className="overlay wizard"><form aria-label="Mode boutique" onSubmit={e=>e.preventDefault()}>
  <div className="wizHead"><div className="heading"><div><small>{s.name} · Simulation</small><h2>Mode boutique</h2></div>
  <button type="button" className="ghost" aria-label="Fermer" onClick={close}><X size={20}/></button></div>
  {phase==='steps'&&<><div className="wizSteps studioSteps modeSteps">{steps.map((t,i)=>{const done=modeStepDone(d,i);return <button type="button" key={t} className={(i<=maxStep?'reached ':'')+(done?'stepDone':'stepTodo')} disabled={i>maxStep} onClick={()=>move(i)} title={done?t+' : fait':t+' : à compléter'}><span>{done?<Check size={15}/>:i+1}</span>{t}<small>{done?'Fait':'À compléter'}</small></button>})}</div>
  <p className="studioReady">Prêt à publier : {check.done}/{check.total} · Brouillon enregistré automatiquement sur cet appareil{restored?' · brouillon repris':''}</p></>}
  </div>
  <div className="wizBody" ref={panel}>
  {phase==='template'&&<><h3>Qu’est-ce que vous vendez ?</h3>
   <div className="kindGrid studioTemplates">{MODE_TEMPLATES.map(t=>{const Icon=icons[t.id];return <button type="button" key={t.id} onClick={()=>chooseTemplate(t.id)}><Icon size={26}/><span>{t.label}<small>{t.desc}</small></span></button>})}</div>
   {onOtherTypes&&<p><button type="button" className="ghost" onClick={onOtherTypes}>Créer un autre type de produit</button></p>}
  </>}
  {phase==='steps'&&step===0&&<>
   <div className="duo">
    <label>Nom du produit *<input value={d.name} maxLength={90} placeholder="Ex. Robe fleurie été" onChange={e=>patch({name:e.target.value})}/></label>
    <label>Pour qui<select value={d.audience} onChange={e=>patch({audience:e.target.value})}>{AUDIENCES.map(a=><option key={a}>{a}</option>)}</select></label>
    <label>Catégorie<select value={d.cat} onChange={e=>patch({cat:e.target.value})}>{(MODE_CATEGORIES[d.template]||[]).map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Matière<input value={d.material} maxLength={80} placeholder="Ex. Coton, cuir, toile" onChange={e=>patch({material:e.target.value})}/></label>
   </div>
   <label>Description<textarea rows={3} maxLength={600} value={d.description} placeholder="Coupe, style, occasion, entretien…" onChange={e=>patch({description:e.target.value})}/></label>
   <h3>Photos *</h3>
   <p><small>La première photo est la photo principale. En simulation, les photos restent sur cet appareil.</small></p>
   <input ref={photoInput} type="file" accept="image/*" multiple className="modePhotoInput" aria-label="Choisir des photos" onChange={e=>{addPhotos(e.target.files);e.target.value=''}}/>
   <button type="button" onClick={()=>{if(photoInput.current){photoInput.current.value='';photoInput.current.click()}}}><Camera size={17}/> Ajouter des photos</button>
   <div className="modePhotos">{d.photos.map((src,i)=><figure key={i}><img src={src} alt={'Photo '+(i+1)}/>{i===0&&<figcaption><Star size={13}/> Principale</figcaption>}
    <div>{i>0&&<button type="button" className="ghost" onClick={()=>patch({photos:[src,...d.photos.filter((_,j)=>j!==i)]})}>Mettre en principale</button>}
    <button type="button" className="ghost" aria-label="Retirer la photo" onClick={()=>patch({photos:d.photos.filter((_,j)=>j!==i)})}><Trash2 size={15}/></button></div></figure>)}</div>
  </>}
  {phase==='steps'&&step===1&&<>
   <h3>{d.template==='chaussures'?'Pointures':'Tailles'}</h3>
   <div className="catChips">{tpl.sizes.map(size=><button type="button" key={size} aria-pressed={d.sizes.includes(size)} className={d.sizes.includes(size)?'modeOn':''} onClick={()=>toggleIn('sizes',size)}>{size}</button>)}</div>
   <h3>Couleurs</h3>
   <div className="modeColors">{MODE_COLORS.map(c=><button type="button" key={c.name} aria-pressed={d.colors.includes(c.name)} className={d.colors.includes(c.name)?'modeOn':''} onClick={()=>toggleIn('colors',c.name)}><i style={{background:c.hex}}/>{c.name}</button>)}</div>
   <h3>Stock par variante</h3>
   <p><small>Matrice générée automatiquement : {rows.length} variante(s), stock total {totalStock(d)}. Désactivez une variante ou mettez 0 pour la rupture.</small></p>
   {rows.map(r=><div className="matrix" key={r.key}><div className="heading"><b><i className="modeDot" style={{background:colorHex(r.color)}}/> {r.variant}</b>
    <label className="check"><input type="checkbox" checked={!r.disabled} onChange={e=>patch({disabled:{...d.disabled,[r.key]:!e.target.checked}})}/>Active</label></div>
    <div className="duo">
     <label>Stock<input type="number" min="0" value={d.stock[r.key]??0} onChange={e=>patch({stock:{...d.stock,[r.key]:e.target.value}})}/></label>
     <label>Prix différent (optionnel, Ar)<input type="number" min="0" placeholder={d.price||'Prix général'} value={d.priceOverrides[r.key]??''} onChange={e=>patch({priceOverrides:{...d.priceOverrides,[r.key]:e.target.value}})}/></label>
    </div></div>)}
  </>}
  {phase==='steps'&&step===2&&<>
   <div className="duo">
    <label>Prix de vente (Ar) *<input type="number" min="0" value={d.price} onChange={e=>patch({price:e.target.value})}/></label>
    <label>Prix promo (optionnel, Ar)<input type="number" min="0" value={d.promoPrice} placeholder="Prix barré affiché au client" onChange={e=>patch({promoPrice:e.target.value})}/></label>
    <label>Coût d’achat (optionnel, Ar)<input type="number" min="0" value={d.cost} onChange={e=>patch({cost:e.target.value})}/><small>Jamais visible par le client.</small></label>
    <label>Alerte stock faible<input type="number" min="0" value={d.lowStock} onChange={e=>patch({lowStock:e.target.value})}/><small>Le client verra « Plus que X » à ce seuil.</small></label>
   </div>
   <p>Stock total : <b>{totalStock(d)}</b> · {rows.filter(r=>!r.disabled&&r.qty===0).length} variante(s) en rupture</p>
   <h3>Récapitulatif du stock par variante</h3>
   {rows.map(r=><div className="row" key={r.key}><span>{r.variant}{r.disabled?' · désactivée':''}</span><b>{r.disabled?'—':r.qty>0?r.qty+' en stock':'Rupture'}</b></div>)}
   <p><small>Pour modifier les stocks, revenez à l’étape « Variantes et stock » : vos données sont conservées.</small></p>
  </>}
  {phase==='steps'&&step===3&&<>
   <label>Zones et frais de livraison<input value={d.delivery.zones} maxLength={160} onChange={e=>patch({delivery:{...d.delivery,zones:e.target.value}})}/></label>
   <label>Délai<input value={d.delivery.delay} maxLength={60} placeholder="Ex. 24 à 48 h" onChange={e=>patch({delivery:{...d.delivery,delay:e.target.value}})}/></label>
   <label className="check"><input type="checkbox" checked={d.delivery.pickup} onChange={e=>patch({delivery:{...d.delivery,pickup:e.target.checked}})}/>Retrait à la boutique possible</label>
   <label className="check"><input type="checkbox" checked={d.delivery.exchange} onChange={e=>patch({delivery:{...d.delivery,exchange:e.target.checked}})}/>Échange de taille/pointure possible</label>
  </>}
  {phase==='steps'&&step===4&&<>
   <div className="studioPreview">
    {d.photos[0]?<img className="studioCoverImg" src={d.photos[0]} alt="Photo principale"/>:<div className="studioCover">Photo à ajouter</div>}
    <small>{d.cat} · {d.audience} · {s.name}</small>
    <h3>{d.name||'Nom du produit'}</h3>
    <p>{d.description}</p>
    <b>{+d.promoPrice>0&&+d.promoPrice<+d.price?<><s>{money(d.price)}</s> {money(d.promoPrice)}</>:money(d.price)}</b>
    <p><small>{d.template==='chaussures'?'Pointures':'Tailles'} : {d.sizes.join(', ')||'—'} · Couleurs : {d.colors.join(', ')||'—'}</small></p>
    <p><small>{d.delivery.zones}{d.delivery.pickup?' · Retrait boutique':''} · {d.delivery.delay}{d.delivery.exchange?' · Échange de taille possible':''}</small></p>
   </div>
   <p><small>Le client devra choisir {d.template==='chaussures'?'pointure':'taille'} et couleur avant d’ajouter au panier. Les variantes en rupture seront grisées.</small></p>
  </>}
  {phase==='steps'&&step===5&&<>
   <h3>Vérification avant publication</h3>
   {check.checks.map(c=><div className="row" key={c.id}><span>{c.ok?'✅':'⚠️'} {c.label}{!c.ok&&<small>{c.hint}</small>}</span><b>{c.ok?'Prêt':'À compléter'}</b></div>)}
   <p>{rows.filter(r=>!r.disabled).length} variante(s) active(s) · stock total {totalStock(d)} · {money(d.price)}</p>
   <div className="toolbar">
    <button type="button" disabled={busy||!check.ready} onClick={()=>publish(true)}>Publier maintenant</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>publish(false)}>Enregistrer sans publier</button>
    <button type="button" className="ghost" onClick={()=>{setD(duplicateModeDraft(d));move(0)}}><Copy size={15}/> Dupliquer ce produit</button>
   </div>
   {!check.ready&&<p className="warning">Publication bloquée tant que la liste n’est pas complète : photo, variante en stock et prix sont obligatoires.</p>}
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
