'use client'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {FileDown,PlayCircle,KeyRound,Link2,Boxes,Plus,X,Check,Trash2,Copy,ShieldCheck,Clock,Download,Store,Smartphone,Save,ArrowUp,ArrowDown,Star} from 'lucide-react'
import {TEMPLATES,CONTENT_TYPES,ACCESS_PRESETS,emptyDraft,emptyContent,draftFromProduct,parseLicenceKeys,licenceStock,contentReady,validateStudio,productPayload,duplicateDraft,grantContents,accessState,draftKey,serializeDraft,parseDraft,detectFileKind,isAcceptedFile,DOC_ACCEPT,MEDIA_ACCEPT,LINK_KINDS,detectLinkKind,moveContent,formatSize,plural,deliveryWording,visibilityWording,libraryWording,categoryForFile,autoCoverFor,COVER_COLORS,clampExcerptPages,excerptTotalPages,excerptLabel,TEMPLATES as _T} from './digital-studio.js'

const money=n=>Number(n||0).toLocaleString('fr-FR')+' Ar'
const templateIcons={fichier:FileDown,formation:PlayCircle,licence:KeyRound,acces:Link2,pack:Boxes}
const contentIcons={file:FileDown,video:PlayCircle,link:Link2,licence:KeyRound,instructions:ShieldCheck}
const covers=[['vert','Vert'],['bleu','Bleu'],['violet','Violet'],['orange','Orange'],['rose','Rose']]
const steps=['Présentation','Contenu livré','Prix et accès','Aperçu client','Vérification']


// Couverture générée localement (simulation) : dessinée sur canvas, sauf
// image téléversée qui est redimensionnée. Aucun moteur PDF embarqué :
// la vraie première page sera rendue côté serveur en phase 2.
function wrapText(ctx,text,x,y,maxWidth,lineHeight,maxLines){
 const words=String(text||'').split(/\s+/).filter(Boolean);let line='',lines=0
 for(const w of words){
  const test=line?line+' '+w:w
  if(ctx.measureText(test).width>maxWidth&&line){
   ctx.fillText(line,x,y);y+=lineHeight;lines++;line=w
   if(lines>=maxLines-1)break
  }else line=test
 }
 if(line&&lines<maxLines)ctx.fillText(line,x,y)
 return y
}
function drawCover({title,format,color,pages,fileName}){
 const canvas=document.createElement('canvas');canvas.width=480;canvas.height=640
 const ctx=canvas.getContext('2d')
 const [a,b]=COVER_COLORS[color]||COVER_COLORS.vert
 const grad=ctx.createLinearGradient(0,0,480,640);grad.addColorStop(0,a);grad.addColorStop(1,b)
 ctx.fillStyle=grad;ctx.fillRect(0,0,480,640)
 ctx.fillStyle='rgba(255,255,255,.14)';ctx.beginPath();ctx.arc(410,80,150,0,7);ctx.fill()
 ctx.beginPath();ctx.arc(40,590,120,0,7);ctx.fill()
 ctx.fillStyle='rgba(255,255,255,.92)';ctx.font='700 25px system-ui,sans-serif'
 ctx.fillText('TECHBOUTIQUE',42,66)
 ctx.font='800 46px system-ui,sans-serif';ctx.fillStyle='#fff'
 const endY=wrapText(ctx,title||'Produit numérique',42,190,396,56,5)
 ctx.font='600 27px system-ui,sans-serif';ctx.fillStyle='rgba(255,255,255,.92)'
 ctx.fillText(format||'Fichier numérique',42,Math.min(520,endY+92))
 if(pages)ctx.fillText(pages+(pages>1?' pages':' page'),42,Math.min(562,endY+134))
 ctx.font='500 20px system-ui,sans-serif';ctx.fillStyle='rgba(255,255,255,.75)'
 wrapText(ctx,fileName||'',42,600,396,24,1)
 return canvas.toDataURL('image/jpeg',.82)
}
async function resizeImage(file,max=600){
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
async function pdfPages(file){
 try{
  if(!/\.pdf$/i.test(file.name)||file.size>25e6)return 0
  const text=new TextDecoder('latin1').decode(await file.arrayBuffer())
  const count=(text.match(/\/Type\s*\/Page(?![a-zA-Z])/g)||[]).length
  if(count)return count
  const m=text.match(/\/Count\s+(\d+)/);return m?+m[1]:0
 }catch{return 0}
}
async function makeAutoCover(file,productName,color){
 const meta=autoCoverFor(file.name,productName,color)
 if(meta.source==='image'){
  try{return {coverImage:await resizeImage(file),coverSource:'image'}}catch{}
 }
 const pages=await pdfPages(file)
 return {coverImage:drawCover({...meta,pages,fileName:file.name}),coverSource:'auto',pages}
}

export default function DigitalStudio({shop:s,product:p,onSave,close,busy,error,onOtherTypes}){
 const isNew=!p.id
 const storageKey=draftKey(s.id)+(isNew?'':'-'+p.id)
 const [phase,setPhase]=useState(isNew?'template':'steps')
 const [step,setStep]=useState(0)
 const [warn,setWarn]=useState('')
 const [restored,setRestored]=useState(false)
 const [d,setD]=useState(()=>{
  try{
   const saved=parseDraft(localStorage.getItem(storageKey))
   if(saved){return saved.draft}
  }catch{}
  return isNew?emptyDraft('fichier'):draftFromProduct(p)
 })
 const panel=useRef(null)
 const fileInputs=useRef({})
 const coverInput=useRef(null),excerptDocInput=useRef(null),excerptMediaInput=useRef(null)
 const check=useMemo(()=>validateStudio(d),[d])
 const stock=licenceStock(d.contents)
 // Total réel récupéré où qu'il soit stocké (ancien produit : métadonnées
 // du fichier), pour borner/avertir dès la réouverture dans le Studio.
 const excerptTotal=excerptTotalPages(d)
 const excerptPages=clampExcerptPages(d.excerpt?.pages,excerptTotal)

 useEffect(()=>{
  try{
   if(parseDraft(localStorage.getItem(storageKey)))setRestored(true)
  }catch{}
 },[])
 useEffect(()=>{
  try{localStorage.setItem(storageKey,serializeDraft(d))}catch{}
 },[d,storageKey])

 const patch=x=>{setD(prev=>({...prev,...x}));setWarn('')}
 const patchContent=(id,x)=>patch({contents:d.contents.map(c=>c.id===id?{...c,...x}:c)})
 const removeContent=id=>patch({contents:d.contents.filter(c=>c.id!==id)})
 const addContent=type=>patch({contents:[...d.contents,emptyContent(type)]})
 function move(n){setStep(n);setWarn('');panel.current?.scrollTo(0,0)}
 function chooseTemplate(id){
  const base=emptyDraft(id)
  setD(prev=>({...base,name:prev.name,cat:base.cat,description:prev.description,cover:prev.cover,coverImage:prev.coverImage,coverSource:prev.coverSource,excerpt:prev.excerpt,sku:prev.sku,price:prev.price,free:prev.free}))
  setPhase('steps');move(0)
 }
 function clearDraft(){
  try{localStorage.removeItem(storageKey)}catch{}
  setRestored(false)
  setD(isNew?emptyDraft(d.template):draftFromProduct(p))
 }
 function save(visible){
  const draft={...d,visible}
  const v=validateStudio(draft)
  if(visible&&!v.canPublish){
   setWarn('Publication bloquée : '+v.checks.filter(c=>!c.ok).map(c=>c.detail).join(' '))
   move(4);return
  }
  if(!draft.name.trim()||!draft.cat.trim()){setWarn('Indiquez le nom et la catégorie du produit.');move(0);return}
  const existing=isNew?{}:{...p}
  if(!isNew&&p.digital&&JSON.stringify(p.digital.contents)!==JSON.stringify(draft.contents)){
   existing.digital={...p.digital,contentVersion:(p.digital.contentVersion||1)+1}
  }
  const payload=productPayload(draft,existing)
  if(isNew&&!payload.sku)payload.sku='NUM-'+String(s.products.length+1).padStart(3,'0')
  try{localStorage.removeItem(storageKey)}catch{}
  onSave(payload)
 }
 function duplicate(){
  const copy=duplicateDraft(d)
  copy.sku='NUM-'+String(s.products.length+1).padStart(3,'0')
  const payload=productPayload({...copy,visible:false},{})
  payload.id=undefined
  onSave(payload)
 }
 const field=(label,node,hint)=><label>{label}{node}{hint&&<small>{hint}</small>}</label>
 const text=(key,label,props={})=>field(label,<input value={d[key]??''} onChange={e=>patch({[key]:e.target.value})} {...props}/>,props.hint)

 function regenerateCover(color=d.cover||'vert'){
  const file=d.contents.find(c=>c.type==='file'&&c.name)
  const meta=autoCoverFor(file?.name||'',d.name,color)
  patch({cover:color,coverSource:'auto',coverImage:drawCover({...meta,pages:excerptTotalPages(d),fileName:file?.name||''})})
 }
 async function pickCoverImage(e){
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  try{patch({coverImage:await resizeImage(file),coverSource:'custom'})}
  catch{setWarn('Image de couverture illisible : choisissez une image JPG, PNG ou WebP.')}
 }
 async function pickExcerptFile(e){
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  if(!isAcceptedFile(file.name)){setWarn('Format d’extrait non accepté : '+file.name);return}
  let image=''
  if(detectFileKind(file.name)==='Images'){try{image=await resizeImage(file)}catch{}}
  patch({excerpt:{...d.excerpt,enabled:true,fileName:file.name,fileSize:file.size,image}})
 }
 function contentCard(c){
  const Icon=contentIcons[c.type]||FileDown
  const meta=CONTENT_TYPES[c.type]
  return <div className="matrix studioCard" key={c.id}>
   <div className="heading"><span className="typeLine studioType"><Icon size={18}/><b>{meta.label}</b><span className={contentReady(c)?'chip':'chip chipWarn'}>{contentReady(c)?'Prêt':'À compléter'}</span></span>
   <span className="inline">
   <button type="button" className="ghost" aria-label="Monter ce contenu" onClick={()=>patch({contents:moveContent(d.contents,c.id,-1)})}><ArrowUp size={15}/></button>
   <button type="button" className="ghost" aria-label="Descendre ce contenu" onClick={()=>patch({contents:moveContent(d.contents,c.id,1)})}><ArrowDown size={15}/></button>
   <button type="button" className="ghost" aria-label="Retirer ce contenu" onClick={()=>removeContent(c.id)}><Trash2 size={16}/></button></span></div>
   {c.type==='file'&&<>
    {(()=>{const pick=e=>{
      const picked=[...(e.target.files||[])];e.target.value=''
      if(!picked.length)return
      const files=picked.filter(f=>isAcceptedFile(f.name))
      const refused=picked.filter(f=>!isAcceptedFile(f.name))
      if(refused.length)setWarn('Format non accepté : '+refused.map(f=>f.name).join(', ')+'. Formats acceptés : PDF, Word, Excel, PowerPoint, vidéo, audio, images, ZIP.')
      if(!files.length)return
      const label=f=>f.name.replace(/\.[^.]+$/,'')
      const [first,...rest]=files
      const templateCat=_T.find(t=>t.id===d.template)?.cat
      patch({name:d.name||label(first),
       cat:(!d.cat||d.cat===templateCat||d.cat==='Livres PDF')?categoryForFile(first.name):d.cat,
       contents:d.contents.flatMap(x=>x.id===c.id?
       [{...x,name:first.name,size:first.size,title:x.title&&x.title!==x.name?x.title:label(first)},
        ...rest.map(f=>({...emptyContent('file'),name:f.name,size:f.size,title:label(f)}))]:[x])})
      makeAutoCover(first,d.name||label(first),d.cover||'vert').then(cover=>{
       const pages=cover.pages||0;delete cover.pages
       setD(prev=>({...prev,...(prev.coverSource==='custom'?{}:cover),
        contents:prev.contents.map(x=>x.name===first.name&&x.type==='file'?{...x,pages:pages||x.pages||0}:x),
        excerpt:{...prev.excerpt,totalPages:pages||prev.excerpt?.totalPages||0,
         pages:clampExcerptPages(prev.excerpt?.pages,pages||prev.excerpt?.totalPages||0)}}))
      }).catch(()=>{})
     }
     return <>
    <input ref={el=>{fileInputs.current[c.id+'-doc']=el}} type="file" multiple hidden accept={DOC_ACCEPT} aria-label="Choisir un document PDF, Word, Excel" onChange={pick}/>
    <input ref={el=>{fileInputs.current[c.id+'-media']=el}} type="file" multiple hidden accept={MEDIA_ACCEPT} aria-label="Choisir une vidéo, un audio ou une image" onChange={pick}/>
    <button type="button" onClick={()=>fileInputs.current[c.id+'-doc']?.click()}><FileDown size={16}/> {c.name?'Changer de document ou en ajouter':'Choisir un document (PDF, Word, Excel…)'}</button>
    <button type="button" className="ghost" onClick={()=>fileInputs.current[c.id+'-media']?.click()}><FileDown size={16}/> Choisir une vidéo, un audio ou une image</button>
     </>})()}
    <small>Pour un PDF ou un Word, utilisez le premier bouton : le gestionnaire de fichiers s'ouvrira. Plusieurs fichiers possibles. En simulation, seuls le nom, le type et la taille sont enregistrés : aucun envoi réel.</small>
    {!!c.name&&<p><b>{c.name}</b><small> · {detectFileKind(c.name)}{c.size?' · '+formatSize(c.size):''}</small></p>}
   </>}
   {(c.type==='video'||c.type==='link')&&<>
    {field(c.type==='video'?'Lien de la vidéo ou du cours':'Lien externe',
     <input value={c.url} placeholder="https://…" inputMode="url" onChange={e=>patchContent(c.id,{url:e.target.value,linkKind:detectLinkKind(e.target.value)})}/>)}
    <p className="studioProtect"><ShieldCheck size={15}/> {LINK_KINDS[c.linkKind||detectLinkKind(c.url)].label} — protection {LINK_KINDS[c.linkKind||detectLinkKind(c.url)].level.toLowerCase()} : {LINK_KINDS[c.linkKind||detectLinkKind(c.url)].protection}</p>
   </>}
   {c.type==='instructions'&&field('Instructions pour le client',
    <textarea rows={3} value={c.text} placeholder="Ex. Après paiement, ouvrez le fichier et suivez le guide…" onChange={e=>patchContent(c.id,{text:e.target.value})}/>)}
   {c.type==='licence'&&<LicenceBox c={c} patchContent={patchContent}/>}
   <details className="studioAdvanced"><summary>Options avancées</summary>
    <div className="duo">
     {field('Titre vu par le client',<input value={c.title} placeholder={meta.label} onChange={e=>patchContent(c.id,{title:e.target.value})}/>)}
     {field('Visibilité',<select value={c.visibility} onChange={e=>patchContent(c.id,{visibility:e.target.value})}>
      <option value="apres">{d.free?'Dès la commande gratuite':'Après paiement'}</option><option value="avant">Avant commande (aperçu)</option></select>)}
    </div>
    {(c.type==='video'||c.type==='link')&&field('Type de lien',<select value={c.linkKind||detectLinkKind(c.url)} onChange={e=>patchContent(c.id,{linkKind:e.target.value})}>
     {Object.entries(LINK_KINDS).map(([id,k])=><option key={id} value={id}>{k.label}</option>)}</select>)}
    {!['video','link'].includes(c.type)&&<p className="studioProtect"><ShieldCheck size={15}/> Protection {meta.level.toLowerCase()} — {meta.protection}</p>}
   </details>
  </div>
 }

 function previewCard(){
  const Icon=templateIcons[d.template]||FileDown
  return <div className={'studioPreview cover-'+(d.cover||'vert')}>
   {d.coverImage?<img className="studioCoverImg" src={d.coverImage} alt="Couverture du produit"/>:<div className="studioCover"><Icon size={34}/></div>}
   <small>{s.name} · {d.cat||'Catégorie'}</small>
   <h3>{d.name||'Nom du produit'}</h3>
   <p>{d.description||'La description du produit apparaîtra ici.'}</p>
   <b>{d.free?'Gratuit · 0 Ar':money(d.price)}</b>
   <div className="catChips">{d.contents.map(c=><span className="chip" key={c.id}>{CONTENT_TYPES[c.type].label}{c.visibility==='avant'?' · aperçu':''}</span>)}{!d.free&&d.excerpt?.enabled&&<span className="chip">{excerptLabel({...d.excerpt,pages:excerptPages,totalPages:excerptTotal})}</span>}</div>
  </div>
 }
 function libraryPreview(){
  const fakeProduct=productPayload(d,{id:p.id||'APERCU'})
  const fakeOrder={id:'apercu',lines:[{pid:fakeProduct.id,qty:1}],digitalGrants:[]}
  const {grants}=grantContents(fakeProduct,fakeOrder)
  return <div className="studioPreview">
   <small>{libraryWording(d.free)}</small>
   <h3>{d.name||'Nom du produit'}</h3>
   {grants.length?grants.map(g=>{
    const state=accessState(g)
    return <div className="row" key={g.id}><div><strong>{g.title}</strong>
     <small>{g.type==='licence'?(g.licences?.length?'Licence : '+g.licences[0]:'Licence en attente de stock'):g.type==='instructions'?g.text:g.type==='file'?((g.title&&g.name&&g.title!==g.name&&g.title!==g.name.replace(/\.[^.]+$/,''))?g.name+' · ':'')+detectFileKind(g.name||'')+(g.size?' · '+formatSize(g.size):''):g.url||CONTENT_TYPES[g.type].label}</small>
     <small>{state.expiresAt?'Expire le '+new Date(state.expiresAt).toLocaleDateString('fr-FR'):'Accès sans expiration'}{state.downloadsLeft!=null?' · '+state.downloadsLeft+' '+(state.downloadsLeft>1?'téléchargements restants':'téléchargement restant'):''}</small></div>
     <span className="chip">{g.type==='file'?'Télécharger':g.type==='licence'?'Copier':'Ouvrir'}</span></div>
   }):<p>Aucun contenu prêt pour le moment : ajoutez un contenu à l’étape 2.</p>}
  </div>
 }

 return <div className="overlay wizard"><form aria-label="Studio produit numérique" onSubmit={e=>{e.preventDefault();if(step<4)move(step+1);else save(true)}}>
  <div className="wizHead">
   <div className="heading"><div><small>{s.name} · Simulation</small><h2>Studio produit numérique</h2></div>
   <button type="button" className="ghost" aria-label="Fermer" onClick={close}><X size={20}/></button></div>
   {phase==='steps'&&<><div className="wizSteps studioSteps">{steps.map((t,i)=>
    <button type="button" key={t} className={i<=step?'reached':''} onClick={()=>move(i)}><span>{i<step?<Check size={15}/>:i+1}</span>{t}</button>)}</div>
   <p className="studioReady">Prêt à publier : {check.ready}/{check.total} · Brouillon enregistré automatiquement sur cet appareil</p></>}
  </div>
  <div className="wizBody" ref={panel}>
   {restored&&phase==='steps'&&<div className="warning">Brouillon repris automatiquement. <button type="button" className="link" onClick={clearDraft}>Recommencer à zéro</button></div>}
   {phase==='template'&&<>
    <h3>Qu’est-ce que le client reçoit ?</h3>
    <p>Choisissez un modèle : le Studio prépare les bons contenus, vous pourrez tout ajuster ensuite.</p>
    <p className="studioProtect"><Star size={15}/> Notre recommandation : téléversez vos fichiers (PDF, vidéo, Word…) directement dans TECHBOUTIQUE — fichier privé, accès contrôlé après paiement confirmé (ou dès la commande si le produit est gratuit). Les liens externes sont pratiques, mais le client peut les repartager.</p>
    <div className="kindGrid studioTemplates">{TEMPLATES.map(t=>{
     const Icon=templateIcons[t.id]
     return <button type="button" key={t.id} aria-pressed={d.template===t.id} onClick={()=>chooseTemplate(t.id)}>
      <span className="pict"><Icon size={20}/></span><span>{t.label}{t.recommended?' ★':''}<small>{t.desc}</small></span></button>
    })}</div>
    {onOtherTypes&&<p><button type="button" className="link" onClick={onOtherTypes}>Créer un autre type de produit (physique, service, location…)</button></p>}
   </>}
   {phase==='steps'&&step===0&&<>
    <div className="duo">{text('name','Nom du produit',{required:true,placeholder:'Ex. Formation photo sur mobile'})}
    {text('cat','Catégorie',{required:true})}</div>
    {field('Description pour le client',<textarea rows={3} value={d.description} placeholder="Ce que le client va apprendre ou recevoir…" onChange={e=>patch({description:e.target.value})}/>)}
    <h3>Couverture</h3>
    {d.coverImage?<img className="studioCoverImg studioCoverBig" src={d.coverImage} alt="Couverture du produit"/>
     :<p className="studioProtect">La couverture sera créée automatiquement quand vous choisirez un fichier à l’étape 2. En simulation, elle est dessinée sur cet appareil (titre et format) ; la vraie première page du PDF sera générée côté serveur en phase réelle.</p>}
    {!!d.coverImage&&<small>{d.coverSource==='custom'?'Votre image de couverture':d.coverSource==='image'?'Couverture : votre image téléversée':'Couverture automatique dessinée en simulation (titre + format). En phase serveur : première page réelle du document.'}</small>}
    {field('Couleur de la couverture automatique',<div className="catChips">{covers.map(([id,label])=>
     <button type="button" key={id} aria-pressed={(d.cover||'vert')===id} onClick={()=>d.coverSource==='custom'?patch({cover:id}):regenerateCover(id)}>{label}</button>)}</div>)}
    <input ref={coverInput} type="file" hidden accept="image/*" aria-label="Choisir ma propre image de couverture" onChange={pickCoverImage}/>
    <div className="catChips">
     <button type="button" className="ghost" onClick={()=>coverInput.current?.click()}>Téléverser ma propre couverture</button>
     {d.coverSource==='custom'&&<button type="button" className="ghost" onClick={()=>regenerateCover()}>Revenir à la couverture automatique</button>}
    </div>
    <h3>Aperçu de la fiche client</h3>{previewCard()}
   </>}
   {phase==='steps'&&step===1&&<>
    <h3>Contenu livré au client</h3>
    {d.contents.map(contentCard)}
    <div className="catChips">
     <button type="button" onClick={()=>addContent('file')}><Plus size={15}/> Ajouter un fichier</button>
    </div>
    <div className="matrix studioCard">
     <div className="heading"><span className="typeLine studioType"><FileDown size={18}/><b>Extrait gratuit</b></span>
     {!d.free&&d.excerpt?.enabled&&<span className="chip">Visible avant achat</span>}</div>
     {d.free?<p>Produit gratuit : l’extrait est inutile, le client reçoit tout dès la commande gratuite.</p>:<>
     <label className="check"><input type="checkbox" checked={!!d.excerpt?.enabled}
      onChange={e=>patch({excerpt:{...d.excerpt,enabled:e.target.checked}})}/>Proposer un extrait gratuit avant l’achat</label>
     {!!d.excerpt?.enabled&&<>
      {field('Premières pages offertes en extrait',<select value={excerptPages}
       onChange={e=>patch({excerpt:{...d.excerpt,totalPages:excerptTotal,pages:clampExcerptPages(+e.target.value,excerptTotal)}})}>
       {[1,2,3,5,10].filter(n=>!excerptTotal||n<=excerptTotal||n===excerptPages).map(n=><option key={n} value={n}>{n} {n>1?'pages':'page'}</option>)}</select>,
       'Le client lit seulement cet extrait : jamais le fichier complet, jamais les contenus après paiement.')}
      {!!excerptTotal&&<p className="studioProtect">Ce document compte {excerptTotal} {excerptTotal>1?'pages':'page'} : l’extrait montrera {excerptPages} {excerptPages>1?'pages':'page'}{d.excerpt.pages>excerptPages?' (borné au document réel)':''}.</p>}
      {!excerptTotal&&<p className="studioProtect">Nombre de pages du document inconnu : côté client, aucun nombre de pages ne sera annoncé tant que le fichier n’aura pas été re-choisi.</p>}
      <input ref={excerptDocInput} type="file" hidden accept={DOC_ACCEPT} aria-label="Choisir un fichier d’extrait document" onChange={pickExcerptFile}/>
      <input ref={excerptMediaInput} type="file" hidden accept="image/*" aria-label="Choisir une image d’extrait" onChange={pickExcerptFile}/>
      <div className="catChips">
       <button type="button" className="ghost" onClick={()=>excerptDocInput.current?.click()}>Fichier d’extrait séparé (document)</button>
       <button type="button" className="ghost" onClick={()=>excerptMediaInput.current?.click()}>Image d’extrait</button>
       {!!d.excerpt.fileName&&<button type="button" className="ghost" onClick={()=>patch({excerpt:{...d.excerpt,fileName:'',fileSize:0,image:''}})}>Retirer le fichier d’extrait</button>}
      </div>
      {!!d.excerpt.fileName&&<p><b>{d.excerpt.fileName}</b><small> · {detectFileKind(d.excerpt.fileName)}{d.excerpt.fileSize?' · '+formatSize(d.excerpt.fileSize):''}</small></p>}
      {!!d.excerpt.image&&<img className="studioCoverImg" src={d.excerpt.image} alt="Aperçu de l’extrait"/>}
      <small>En simulation, l’extrait est généré localement et clairement étiqueté ; en phase serveur, les pages d’extrait seront générées et stockées côté serveur, sans exposer le fichier complet.</small>
     </>}
     </>}
    </div>
    <details className="studioAdvanced"><summary>Autres contenus et options</summary>
     <div className="catChips">{Object.entries(CONTENT_TYPES).filter(([type])=>type!=='file').map(([type,meta])=>
      <button type="button" key={type} onClick={()=>addContent(type)}><Plus size={15}/> {meta.add}</button>)}</div>
     {field('Si le contenu est mis à jour',<select value={d.versionPolicy} onChange={e=>patch({versionPolicy:e.target.value})}>
      <option value="nouvelle">Les anciens acheteurs reçoivent la nouvelle version</option>
      <option value="ancienne">Les anciens acheteurs gardent leur version</option></select>)}
    </details>
   </>}
   {phase==='steps'&&step===2&&<>
    <h3>Prix et accès</h3>
    <label className="check"><input type="checkbox" checked={!!d.free} onChange={e=>patch({free:e.target.checked,price:e.target.checked?0:d.price})}/>Offrir gratuitement · 0 Ar</label>
    {!d.free&&field('Prix public (Ar)',<input type="number" min="0" step="1" value={d.price} onChange={e=>patch({price:e.target.value})}/>)}
    {d.free?<p className="studioProtect"><Check size={15}/> Produit gratuit : {deliveryWording({free:true})}. Aucun paiement, aucune preuve à vérifier.</p>
    :field('Livraison',<select value={d.delivery} onChange={e=>patch({delivery:e.target.value})}>
     <option value="automatique">Automatique après paiement intégral confirmé</option>
     <option value="manuelle">Manuelle : la boutique active l’accès</option></select>,
     'Une preuve de paiement du client ne confirme jamais automatiquement le paiement : la boutique vérifie.')}
    <h3>Durée et limites d’accès</h3>
    <div className="kindGrid studioTemplates">{ACCESS_PRESETS.map(a=>
     <button type="button" key={a.id} aria-pressed={d.access.preset===a.id}
      onClick={()=>patch({access:{preset:a.id,days:a.days,downloads:a.downloads}})}>
      <span className="pict">{a.id==='3dl'?<Download size={20}/>:<Clock size={20}/>}</span><span>{a.label}</span></button>)}</div>
    {d.access.preset==='perso'&&<div className="duo">
     {field('Durée d’accès (jours, vide = à vie)',<input type="number" min="1" value={d.access.days??''} onChange={e=>patch({access:{...d.access,days:e.target.value?+e.target.value:null}})}/>)}
     {field('Téléchargements max (vide = illimité)',<input type="number" min="1" value={d.access.downloads??''} onChange={e=>patch({access:{...d.access,downloads:e.target.value?+e.target.value:null}})}/>)}
    </div>}
   </>}
   {phase==='steps'&&step===3&&<>
    <h3>Ce que voit le client</h3>
    <div className="duo studioPreviews"><div><small>Fiche dans le marché</small>{previewCard()}</div>
    <div><small>{d.free?'Dès la commande gratuite':'Après paiement'}</small>{libraryPreview()}</div></div>
    <p>Le test réel se fait après publication : ouvrez le compte Client Mialy, commandez ce produit{d.free?', l’accès est immédiat':', simulez le paiement'}, puis vérifiez « Mes fichiers ».</p>
    <a className="testShop" href={'/marche?demo=1&boutique='+s.id} target="_blank" rel="noreferrer"><Smartphone size={16}/> Ouvrir le compte Client Mialy</a>
   </>}
   {phase==='steps'&&step===4&&<>
    <h3>Vérification avant publication</h3>
    <p>Prêt à publier : <b>{check.ready}/{check.total}</b></p>
    {check.checks.map(c=><div className="row" key={c.key}><div><strong>{c.ok?'✓':'✕'} {c.label}</strong><small>{c.detail}</small></div>
     {!c.ok&&<button type="button" className="link" onClick={()=>move({presentation:0,contenu:1,licences:1,prix:2,publication:1}[c.key]??0)}>Corriger</button>}</div>)}
    <label className="check"><input type="checkbox" checked={!!d.visible} onChange={e=>patch({visible:e.target.checked})}/>Afficher dans le marché de simulation</label>
    <p>Simulation uniquement : aucun fichier n’est téléversé, aucun paiement réel, les licences sont fictives ou importées par vous pour l’essai.</p>
    {!isNew&&<button type="button" className="ghost" disabled={busy} onClick={duplicate}><Copy size={16}/> Dupliquer ce produit (sans les clés de licence)</button>}
   </>}
  </div>
  <div className="wizFoot">
   {(warn||error)&&<div role="alert" className="warning">{warn||error}</div>}
   <div className="heading">
    <button type="button" className="ghost" disabled={busy} onClick={()=>phase==='template'?close():step?move(step-1):isNew?setPhase('template'):close()}>
     {phase==='template'?'Annuler':'Précédent'}</button>
    {phase==='steps'&&<button type="button" className="ghost" disabled={busy} onClick={()=>save(false)}><Save size={16}/> Enregistrer sans publier</button>}
    {phase==='steps'&&<button type="submit" disabled={busy||(step===4&&!check.canPublish)}>
     {step<4?'Continuer':busy?'Publication…':check.canPublish?'Publier le produit':'Publication bloquée'}</button>}
   </div>
  </div>
 </form></div>
}

function LicenceBox({c,patchContent}){
 const [text,setText]=useState('')
 const stock=licenceStock([c])
 const pct=stock.total?Math.round(100*stock.available/stock.total):0
 return <div>
  <p>Stock : <b>{plural(stock.available,'disponible','disponibles')}</b> sur {stock.total} · {plural(stock.assigned,'attribuée','attribuées')}</p>
  <progress value={pct} max="100" aria-label="Stock de licences disponible"/>
  <label>Importer des clés, une par ligne
   <textarea rows={3} value={text} placeholder={'DEMO-AAAA-1111\nDEMO-BBBB-2222'} onChange={e=>setText(e.target.value)}/></label>
  <button type="button" disabled={!text.trim()} onClick={()=>{
   const added=parseLicenceKeys(text,c.keys||[])
   patchContent(c.id,{keys:[...(c.keys||[]),...added]})
   setText('')
  }}><Plus size={15}/> Ajouter les clés</button>
  {!!(c.keys||[]).length&&<div className="studioKeys">{c.keys.slice(0,20).map(k=>
   <div className="row" key={k.code}><span>{k.code}</span><span className="chip">{k.status}</span>
   {k.status==='disponible'&&<button type="button" className="link" onClick={()=>patchContent(c.id,{keys:c.keys.filter(x=>x.code!==k.code)})}>Retirer</button>}</div>)}
   {c.keys.length>20&&<small>… et {plural(c.keys.length-20,'autre clé','autres clés')}</small>}</div>}
 </div>
}
