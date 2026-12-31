'use client'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Car,Projector,Building2,Flower2,X,Check,Copy,Trash2,Star,Camera} from 'lucide-react'
import {RENT_TEMPLATES,RENT_CATEGORIES,RENT_SPECS,emptyRentDraft,validateRent,rentPayload,rentQuote,rentDraftKey,serializeRentDraft,parseRentDraft,duplicateRentDraft,rentStepDone,rentPlaceholder,addDays} from './location-studio.js'

const money=n=>Number(n||0).toLocaleString('fr-FR')+' Ar'
const icons={vehicule:Car,materiel:Projector,salle:Building2,decoration:Flower2}
const steps=['Présentation','Caractéristiques','Tarifs et caution','Disponibilité','Conditions','Aperçu client','Vérification']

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
 const z=p.location||{}
 const base=emptyRentDraft(z.template||'vehicule')
 const specs={}
 for(const [label,value] of z.specs||[]){
  const field=(RENT_SPECS[z.template]||[]).find(([,l])=>l===label)
  if(field)specs[field[0]]=value
 }
 return {...base,name:p.name,cat:p.cat,description:z.description||'',photos:z.photos||[],specs,
  rateUnit:z.rateUnit||'jour',priceDay:z.priceDay??p.price,priceHour:z.priceHour||'',priceEvent:z.priceEvent||'',
  discountDays:z.discountDays||0,discountPct:z.discountPct||0,
  deposit:z.deposit??'',depositWaived:!!z.depositWaived,depositTerms:z.depositTerms||base.depositTerms,
  acomptePct:z.acomptePct??30,deliveryFee:z.deliveryFee||0,deliveryZone:z.deliveryZone||base.deliveryZone,
  lateFee:z.lateFee||0,cancelDays:z.cancelDays??3,cancelRefundPct:z.cancelRefundPct??100,
  qty:z.qty??p.qty??1,blocks:structuredClone(z.blocks||[]),leadDays:z.leadDays??1,
  minDuration:z.minDuration||1,maxDuration:z.maxDuration||30,
  requirements:{...base.requirements,...z.requirements},conditions:z.conditions||'',
  cost:p.cost||'',demoPrice:!!z.demoPrice,visible:!!p.visible}
}

export default function LocationStudio({shop:s,product:p,onSave,close,busy,error,onOtherTypes}){
 const isNew=!p.id
 const storageKey=rentDraftKey(s.id)
 const [phase,setPhase]=useState(isNew?'template':'steps')
 const [step,setStep]=useState(0),[maxStep,setMaxStep]=useState(isNew?0:6),[warn,setWarn]=useState(''),[restored,setRestored]=useState(false)
 const panel=useRef(null),photoInput=useRef(null)
 const [d,setD]=useState(()=>{
  if(isNew){try{const saved=parseRentDraft(localStorage.getItem(storageKey));if(saved)return saved}catch{}}
  if(p.id&&p.location)return draftFromProduct(p)
  return emptyRentDraft('vehicule')
 })
 const check=useMemo(()=>validateRent(d),[d])
 const todayStr=new Date(Date.now()+10800000).toISOString().slice(0,10)
 const example=useMemo(()=>rentQuote(d,{start:addDays(todayStr,7),end:addDays(todayStr,9),hours:4,qty:1,delivery:true}),[d])
 useEffect(()=>{if(isNew){try{if(parseRentDraft(localStorage.getItem(storageKey)))setRestored(true)}catch{}}},[])
 useEffect(()=>{if(isNew){try{localStorage.setItem(storageKey,serializeRentDraft(d))}catch{}}},[d])
 const patch=x=>{setD(prev=>({...prev,...x}));setWarn('')}
 function move(n){setStep(n);setMaxStep(m=>Math.max(m,n));setWarn('');panel.current?.scrollTo(0,0)}
 function chooseTemplate(id){
  const base=emptyRentDraft(id)
  setD(prev=>({...base,name:prev.name,description:prev.description,photos:prev.photos}))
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
  const v=validateRent(final)
  if(visible&&!v.ready){setWarn('Publication bloquée : '+v.checks.filter(c=>!c.ok).map(c=>c.label).join(', ')+'.');move(6);return}
  try{localStorage.removeItem(storageKey)}catch{}
  const payload=rentPayload(final,s)
  if(p.id)payload.id=p.id
  onSave(payload)
 }
 const tpl=RENT_TEMPLATES.find(t=>t.id===d.template)
 const num=(label,key,props={})=><label key={key}>{label}<input type="number" min="0" value={d[key]} onChange={e=>patch({[key]:e.target.value})} {...props}/></label>
 return <div className="overlay wizard"><form aria-label="Boutique Mada Location" onSubmit={e=>e.preventDefault()}>
  <div className="wizHead"><div className="heading"><div><small>{s.name} · Simulation</small><h2>Mada Location</h2></div>
  <button type="button" className="ghost" aria-label="Fermer" onClick={close}><X size={20}/></button></div>
  {phase==='steps'&&<><div className="wizSteps studioSteps modeSteps">{steps.map((t,i)=>{const reached=i<=maxStep,done=reached&&rentStepDone(d,i);return <button type="button" key={t} className={(reached?'reached ':'')+(done?'stepDone':'stepTodo')} disabled={!reached} onClick={()=>move(i)} title={!reached?t+' : à voir':done?t+' : fait':t+' : à compléter'}><span>{done?<Check size={15}/>:i+1}</span>{t}<small>{!reached?'À voir':done?'Fait':'À compléter'}</small></button>})}</div>
  <p className="studioReady">Prêt à publier : {check.done}/{check.total} · Brouillon enregistré automatiquement sur cet appareil{restored?' · brouillon repris':''}</p></>}
  </div>
  <div className="wizBody" ref={panel}>
  {phase==='template'&&<><h3>Qu’est-ce que vous louez ?</h3>
   <div className="kindGrid studioTemplates">{RENT_TEMPLATES.map(t=>{const Icon=icons[t.id];return <button type="button" key={t.id} onClick={()=>chooseTemplate(t.id)}><Icon size={26}/><span>{t.label}<small>{t.desc}</small></span></button>})}</div>
   {onOtherTypes&&<p><button type="button" className="ghost" onClick={onOtherTypes}>Créer un autre type de produit</button></p>}
  </>}
  {phase==='steps'&&step===0&&<>
   <div className="duo">
    <label>Nom du bien à louer *<input value={d.name} maxLength={90} placeholder={d.template==='vehicule'?'Ex. Minibus 15 places':d.template==='salle'?'Ex. Salle Ravinala':d.template==='decoration'?'Ex. Pack décoration mariage':'Ex. Vidéoprojecteur HD'} onChange={e=>patch({name:e.target.value})}/></label>
    <label>Catégorie<select value={d.cat} onChange={e=>patch({cat:e.target.value})}>{(RENT_CATEGORIES[d.template]||[]).map(c=><option key={c}>{c}</option>)}</select></label>
   </div>
   <label>Description<textarea rows={3} maxLength={600} value={d.description} placeholder="État, usages, ce qui est inclus, pour quel événement…" onChange={e=>patch({description:e.target.value})}/></label>
   <h3>Photos *</h3>
   <p><small>La première photo est la photo principale. En simulation, les photos restent sur cet appareil.</small></p>
   <input ref={photoInput} type="file" accept="image/*" multiple className="modePhotoInput" aria-label="Choisir des photos" onChange={e=>{addPhotos(e.target.files);e.target.value=''}}/>
   <div className="toolbar">
    <button type="button" onClick={()=>{if(photoInput.current){photoInput.current.value='';photoInput.current.click()}}}><Camera size={17}/> Ajouter des photos</button>
    <button type="button" className="ghost" onClick={()=>patch({photos:[rentPlaceholder(d.name||tpl.label),...d.photos].slice(0,6)})}>Utiliser un visuel de démonstration</button>
   </div>
   <div className="modePhotos">{d.photos.map((src,i)=><figure key={i}><img src={src} alt={'Photo '+(i+1)}/>{i===0&&<figcaption><Star size={13}/> Principale</figcaption>}
    <div>{i>0&&<button type="button" className="ghost" onClick={()=>patch({photos:[src,...d.photos.filter((_,j)=>j!==i)]})}>Mettre en principale</button>}
    <button type="button" className="ghost" aria-label="Retirer la photo" onClick={()=>patch({photos:d.photos.filter((_,j)=>j!==i)})}><Trash2 size={15}/></button></div></figure>)}</div>
  </>}
  {phase==='steps'&&step===1&&<>
   <h3>Caractéristiques — {tpl.label}</h3>
   <p><small>Aucun champ taille ou couleur pour la location : uniquement les caractéristiques du bien.</small></p>
   <div className="duo">
    {(RENT_SPECS[d.template]||[]).map(([key,label,ph])=>
     <label key={key}>{label}<input value={d.specs?.[key]||''} maxLength={120} placeholder={ph} onChange={e=>patch({specs:{...d.specs,[key]:e.target.value}})}/></label>)}
   </div>
  </>}
  {phase==='steps'&&step===2&&<>
   <h3>Tarifs, caution et acompte</h3>
   <div className="duo">
    <label>Tarif principal<select value={d.rateUnit} onChange={e=>patch({rateUnit:e.target.value})}>
     <option value="jour">Par jour</option><option value="heure">Par heure</option><option value="événement">Par événement (forfait)</option></select></label>
    {num('Prix par jour (Ar)'+(d.rateUnit==='jour'?' *':''),'priceDay')}
    {num('Prix par heure (Ar, optionnel)'+(d.rateUnit==='heure'?' *':''),'priceHour')}
    {d.rateUnit==='événement'&&num('Prix par événement (Ar) *','priceEvent')}
    {num('Dégressif : à partir de (jours, 0 = aucun)','discountDays')}
    {num('Dégressif : remise (%)','discountPct',{max:90})}
    {num('Acompte de réservation (% du total)','acomptePct',{max:100})}
    {num('Frais de livraison / installation (Ar)','deliveryFee')}
    {num('Pénalité de retard (Ar par jour/heure)','lateFee')}
    {num('Coût interne (optionnel, Ar)','cost')}
   </div>
   <p><small>Le coût interne n’est jamais visible par le client. L’acompte bloque la demande ; la réservation n’est confirmée qu’après paiement intégral vérifié par la boutique.</small></p>
   <label className="check"><input type="checkbox" checked={d.depositWaived} onChange={e=>patch({depositWaived:e.target.checked})}/>Sans caution</label>
   {!d.depositWaived&&<div className="duo">
    {num('Caution remboursable par exemplaire (Ar) *','deposit')}
    <label>Conditions de caution<input value={d.depositTerms} maxLength={240} onChange={e=>patch({depositTerms:e.target.value})}/></label>
   </div>}
   <label>Zone de livraison<input value={d.deliveryZone} maxLength={160} onChange={e=>patch({deliveryZone:e.target.value})}/></label>
   <label className="check"><input type="checkbox" checked={d.demoPrice} onChange={e=>patch({demoPrice:e.target.checked})}/>Prix de démonstration (simulation) — affiché comme tel au client</label>
   <p>Exemple : 3 jours avec livraison = <b>{money(example.total)}</b>
    {example.discount>0?' (remise dégressive '+money(example.discount)+')':''}
    {' · acompte '+example.acomptePct+' % = '+money(example.acompte)+' · reste '+money(example.reste)}
    {example.deposit>0?' · caution séparée '+money(example.deposit):' · sans caution'}</p>
  </>}
  {phase==='steps'&&step===3&&<>
   <h3>Disponibilité</h3>
   <div className="duo">
    {num('Exemplaires louables en même temps *','qty',{min:1})}
    {num('Délai minimum de réservation (jours)','leadDays')}
    {num('Durée minimum ('+(d.rateUnit==='heure'?'heures':'jours')+')','minDuration',{min:1})}
    {num('Durée maximum ('+(d.rateUnit==='heure'?'heures':'jours')+')','maxDuration',{min:1})}
   </div>
   <h3>Blocages (maintenance, indisponible)</h3>
   {(d.blocks||[]).map((b,i)=><div className="duo" key={i}>
    <label>Du<input type="date" value={b.start} onChange={e=>patch({blocks:d.blocks.map((x,j)=>j===i?{...x,start:e.target.value}:x)})}/></label>
    <label>Au<input type="date" value={b.end} onChange={e=>patch({blocks:d.blocks.map((x,j)=>j===i?{...x,end:e.target.value}:x)})}/></label>
    <label>Motif<input value={b.reason} maxLength={120} placeholder="Ex. Maintenance" onChange={e=>patch({blocks:d.blocks.map((x,j)=>j===i?{...x,reason:e.target.value}:x)})}/></label>
    <button type="button" className="ghost" onClick={()=>patch({blocks:d.blocks.filter((_,j)=>j!==i)})}><Trash2 size={15}/> Retirer le blocage</button>
   </div>)}
   <button type="button" className="ghost" onClick={()=>patch({blocks:[...(d.blocks||[]),{start:addDays(todayStr,14),end:addDays(todayStr,16),reason:'Maintenance'}]})}>Ajouter un blocage</button>
   <p><small>Les dates bloquées et les réservations déjà confirmées seront grisées dans le calendrier du client. Deux clients ne pourront pas confirmer le même exemplaire aux mêmes dates.</small></p>
  </>}
  {phase==='steps'&&step===4&&<>
   <h3>Conditions de location</h3>
   <div className="duo">
    {num('Annulation gratuite jusqu’à (jours avant le début)','cancelDays')}
    {num('Remboursement de l’acompte si annulation à temps (%)','cancelRefundPct',{max:100})}
   </div>
   {[['idDoc','Pièce d’identité requise à la remise'],['licence','Permis de conduire requis'],['contract','Contrat de location à signer'],['etatLieux','État des lieux au départ et au retour']].map(([key,label])=>
    <label className="check" key={key}><input type="checkbox" checked={!!d.requirements?.[key]} onChange={e=>patch({requirements:{...d.requirements,[key]:e.target.checked}})}/>{label}</label>)}
   <label>Autres conditions<textarea rows={3} maxLength={400} value={d.conditions} placeholder="Carburant, nettoyage, horaires de remise et de retour…" onChange={e=>patch({conditions:e.target.value})}/></label>
   <p><small>Une preuve de paiement envoyée par le client ne confirme pas la réservation : seule la vérification du paiement intégral par la boutique bloque définitivement les dates.</small></p>
  </>}
  {phase==='steps'&&step===5&&<>
   <div className="studioPreview">
    {d.photos[0]?<img className="studioCoverImg" src={d.photos[0]} alt="Photo principale"/>:<div className="studioCover">Photo à ajouter</div>}
    <small>{d.cat} · {tpl.label} · {s.name}</small>
    <h3>{d.name||'Nom du bien à louer'}</h3>
    <p>{d.description}</p>
    <b>{money(d.rateUnit==='heure'?d.priceHour:d.rateUnit==='événement'?d.priceEvent:d.priceDay)} / {d.rateUnit}</b>
    {d.demoPrice&&<p><small>Prix de démonstration (simulation)</small></p>}
    {(RENT_SPECS[d.template]||[]).filter(([k])=>d.specs?.[k]).map(([k,label])=><div className="row" key={k}><span>{label}</span><b>{d.specs[k]}</b></div>)}
    <p><small>{d.depositWaived?'Sans caution':'Caution remboursable '+money(d.deposit)+' par exemplaire, séparée du prix'} · acompte {d.acomptePct} % · {d.qty} exemplaire(s) · annulation {d.cancelDays} jour(s) avant, remboursement {d.cancelRefundPct} %</small></p>
    <p>Exemple client, 3 jours avec livraison : <b>{money(example.total)}</b> · acompte {money(example.acompte)} · reste {money(example.reste)}{example.deposit>0?' · caution '+money(example.deposit):''}</p>
   </div>
  </>}
  {phase==='steps'&&step===6&&<>
   <h3>Vérification avant publication</h3>
   {check.checks.map(c=><div className="row" key={c.id}><span>{c.ok?'✅':'⚠️'} {c.label}{!c.ok&&<small>{c.hint}</small>}</span><b>{c.ok?'Prêt':'À compléter'}</b></div>)}
   <p>{tpl.label} · {money(d.rateUnit==='heure'?d.priceHour:d.rateUnit==='événement'?d.priceEvent:d.priceDay)} / {d.rateUnit} · {d.qty} exemplaire(s) · {d.depositWaived?'sans caution':'caution '+money(d.deposit)}</p>
   <div className="toolbar">
    <button type="button" disabled={busy||!check.ready} onClick={()=>publish(true)}>Publier maintenant</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>publish(false)}>Enregistrer sans publier</button>
    <button type="button" className="ghost" onClick={()=>{setD(duplicateRentDraft(d));move(0)}}><Copy size={15}/> Dupliquer ce produit</button>
   </div>
   {!check.ready&&<p className="warning">Publication bloquée tant que la liste n’est pas complète : photo, prix, caution ou mention sans caution, et disponibilité sont obligatoires.</p>}
  </>}
  </div>
  <div className="wizFoot">{(warn||error)&&<div role="alert" className="warning">{warn||error}</div>}
   {phase==='steps'&&<div className="heading">
    <button type="button" className="ghost" onClick={()=>step?move(step-1):isNew?setPhase('template'):close()}>{step?'Précédent':'Retour'}</button>
    {step<6&&<button type="button" onClick={()=>move(step+1)}>Continuer</button>}
   </div>}
  </div>
 </form></div>
}
