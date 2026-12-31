'use client'
import React,{useState,useRef} from 'react'
import {Package,FileDown,Wrench,Boxes,Wifi,Shirt,Car,Palette,Clock,Smartphone,CalendarDays,Ticket,Plus,X,Check,Trash2,Store,UtensilsCrossed,ShieldCheck} from 'lucide-react'
import {kinds,fields,defaults,units,track,attributes,parseOptions} from './api/store/catalogue.js'
import DigitalStudio from './DigitalStudio.jsx'
import ModeStudio from './ModeStudio.jsx'
import TechStudio from './TechStudio.jsx'
import LocationStudio from './LocationStudio.jsx'
import RestoStudio from './RestoStudio.jsx'
const pics={Physique:Package,Numérique:FileDown,Service:Wrench,Pack:Boxes,Abonnement:Wifi,Variantes:Shirt,Location:Car,Personnalisable:Palette,'Sur commande':Clock,Recharge:Smartphone,Réservation:CalendarDays,Ticket}
const steps=['Produit','Détails','Prix et stock','Publication']
const money=n=>Number(n).toLocaleString('fr-FR')+' Ar'
export function ProductIcon({kind}){
 const I=pics[kind]||Package
 return <span className={'pict tone'+(Object.keys(kinds).indexOf(kind)%4)}><I size={21}/></span>
}
export function DemoBar({s}){
 if(!s)return <div className="studio"><div className="studioTop"><b>Simulation · Superadmin</b><span>Données fictives locales, aucun interne de boutique</span><a href="/marche?demo=1">Vue client</a><a href="/?demo=admin">Quitter ce compte</a></div></div>
 return <div className="studio"><div className="studioTop"><b>Simulation · {s.name}</b><span>Données fictives locales</span><a href={'/marche?demo=1&boutique='+s.id}>Vue client</a><a href="/?demo=admin">Quitter ce compte</a></div></div>
}
export function DemoLogin({options,reset}){
 const [ask,set]=useState(false)
 const icons=[FileDown,Car,Shirt,Wifi,UtensilsCrossed]
 return <main className="demoLogin"><h1>TECHBOUTIQUE</h1><h2>Choisir un compte de simulation</h2><p>Chaque administrateur gère uniquement sa boutique fictive sur ce navigateur.</p><div className="switches">{options.map(([id,name],i)=>{const Icon=icons[i];return <a href={'/?demo=admin&boutique='+id} key={id}><Icon/><span>{name}<small>Admin boutique</small></span></a>})}</div>
 <div className="switches"><a href="/?demo=superadmin"><ShieldCheck/><span>Superadmin<small>Plateforme · simulation</small></span></a></div>
 <p><a href="/marche?demo=1">Essayer le compte client Mialy</a></p><button className="ghost" onClick={()=>{if(ask){reset();set(false)}else set(true)}}>{ask?'Confirmer la remise à zéro des simulations':'Réinitialiser les essais'}</button>{ask&&<button onClick={()=>set(false)}>Annuler</button>}</main>
}
export function Specifics({p,s}){
 return <div className="pDetails">{attributes(p).map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}{p.parts?.map(x=>{let q=s.products.find(z=>z.id===x.pid);return <div key={x.pid}><span>{q?.name}</span><b>{x.qty} {q?.unit}</b></div>})}</div>
}
const modeUnit={Physique:'pièce',Variantes:'pièce',Location:'jour',Abonnement:'mois',Service:'séance',Pack:'pack',Numérique:'licence',Ticket:'billet',Réservation:'place',Recharge:'forfait'}
const partsAllowed=(p,x)=>p.id!==x.id&&!p.unknown&&!['Pack','Ticket','Réservation','Location'].includes(p.kind)
const choices=(raw)=>[...new Set(raw.split(',').map(s=>s.trim()).filter(Boolean))]
const createSku=(s,offset=0)=>'REF-'+String(s.products.length+1+offset).padStart(4,'0')
function inputType(t){return ['number','percent','money'].includes(t)?'number':t}
// Type présélectionné selon la boutique : une boutique numérique ne doit pas
// ouvrir sur « Produit physique ». On prend le type majoritaire du catalogue.
function shopKind(s){
 const counts={}
 for(const x of s.products||[])counts[x.kind]=(counts[x.kind]||0)+1
 const top=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]
 return top?top[0]:'Physique'
}
export default function ProductEditor({shop:s,product:p,demo,onSave,close,busy,error}){
 const [step,setStep]=useState(0),[warn,setWarn]=useState(''),panel=useRef(null)
 const initialKind=p.kind||shopKind(s)
 // Boutique numérique en démo : on ouvre directement le Studio, sans
 // l'écran intermédiaire de choix du type (accessible depuis le Studio).
 const [studio,setStudio]=useState(!!demo&&!p.id&&initialKind==='Numérique')
 const [modeStudio,setModeStudio]=useState(!!demo&&s.id==='mode'&&(!p.id||p.mode))
 const [techStudio,setTechStudio]=useState(!!demo&&s.id==='techzone'&&(!p.id||p.techzone))
 const [rentStudio,setRentStudio]=useState(!!demo&&s.id==='location'&&(!p.id||p.location))
 const [restoStudio,setRestoStudio]=useState(!!demo&&s.id==='resto'&&(!p.id||p.resto))
 const [v,set]=useState(()=>({name:'',cat:'',unit:modeUnit[initialKind]||'pièce',sku:createSku(s),qty:0,price:'',kind:initialKind,...p,...(p.unknown?{qty:''}:{}),options:{...defaults(initialKind),...(p.id&&p.kind==='Numérique'?{quota:'Stock de licences'}:{}),...p.options},parts:p.parts||[]}))
 const [rows,setRows]=useState([]),[sizes,sizesTo]=useState(''),[colors,colorsTo]=useState('')
 const k=v.kind,o=v.options,matrix=k==='Variantes'&&!p.id,watched=track(v)
 const count=matrix?rows.length:1
 function patch(x){set(prev=>({...prev,...x}));setWarn('')}
 function pick(kind){
 if(demo&&kind==='Numérique'){setStudio(true);return}
 if(kind===k)return
 patch({kind,options:defaults(kind),parts:[],unit:modeUnit[kind]||'unité',duration:'',serial:'',variant:'',qty:0,supplier:'',warranty:'',limit:''})
 setRows([]);sizesTo('');colorsTo('')
 }
 function field(name,title,config={}){
 const {type='text',values,required=false,readOnly=false,placeholder,help,min=0,max,step:by=1,option=false,locked=false}=config
 let value=(option?o:v)[name]??''
 function change(e){
 let value=e.target.value
 if(option){
 const more={}
 if(name==='rate'&&!p.id)more.unit=value.toLowerCase()
 if(name==='period'&&!p.id)more.unit=value==='Annuelle'?'an':['Mensuelle','Fin du mois'].includes(value)?'mois':'forfait'
 if(name==='family'&&!p.id){more.unit=value==='Chaussures'?'paire':'pièce';setRows([]);sizesTo('');colorsTo('')}
 if(name==='format'&&value==='Clé de licence'&&!p.id)more.options={...o,quota:'Stock de licences'}
 patch({...more,options:{...(more.options||o),[name]:value}})
 }else patch({[name]:value})
 }
 return <label key={name}>{title}{required?' *':''}{values?<select required={required} value={value} onChange={change} disabled={locked}>{values.map(item=>{let [val,label]=Array.isArray(item)?item:[item,item];return <option key={val} value={val}>{label}</option>})}</select>:<input type={type} value={value} onChange={change} required={required} readOnly={readOnly} placeholder={placeholder} min={type==='number'?min:undefined} max={max} step={type==='number'?by:undefined} maxLength={name==='sku'?50:option?150:name==='detail'?400:120} list={name==='cat'?'catlist':undefined}/>}{help&&<small>{help}</small>}</label>
 }
 function buildRows(){
 let a=choices(sizes),b=choices(colors)
 if(!a.length&&!b.length)return setWarn('Indiquez au moins une valeur de variante.')
 if(!a.length)a=[''];if(!b.length)b=['']
 if(a.length*b.length>60)return setWarn('Maximum de 60 références par création.')
 const combinations=a.flatMap(size=>b.map(color=>[color,size?(o.family==='Chaussures'?'Pointure ':o.family==='Vêtements'?'Taille ':'')+size:''].filter(Boolean).join(' · ')))
 setRows(combinations.map((variant,i)=>rows.find(r=>r.variant===variant)||{variant,sku:createSku(s,i),qty:0,price:''}))
 setWarn('')
 }
 function changePart(i,change){patch({parts:v.parts.map((part,j)=>j===i?{...part,...change}:part)})}
 function changeRow(i,change){setRows(rows.map((r,j)=>j===i?{...r,...change}:r))}
 function move(n){setStep(n);setWarn('');panel.current.scrollTop=0}
 function next(e){
 e.preventDefault()
 try{
 if(!v.name?.trim()||!v.cat?.trim())throw Error('Indiquez le nom et la catégorie.')
 if(step===1){
 parseOptions(k,o)
 if(matrix&&!rows.length)throw Error('Générez au moins une variante.')
 if(k==='Pack'){
 if(!v.parts.length)throw Error('Ajoutez un composant au pack.')
 if(new Set(v.parts.map(x=>x.pid)).size!==v.parts.length)throw Error('Regroupez les quantités du même composant.')
 }
 }
 if(step===2){
 if(!!v.bulkPrice!==!!v.bulkQty)throw Error('Remplissez le seuil et le prix du tarif de gros.')
 if(matrix&&rows.some(r=>!r.sku.trim()))throw Error('Complétez les références des variantes.')
 const codes=matrix?rows.map(r=>r.sku.trim().toLowerCase()):[v.sku?.trim().toLowerCase()].filter(Boolean)
 if(new Set(codes).size!==codes.length||s.products.some(x=>x.id!==v.id&&codes.includes(x.sku?.toLowerCase())))throw Error('Une référence commerciale existe déjà.')
 }
 if(step!==3){move(step+1);return}
 let payload={...v,options:parseOptions(k,o),qty:watched?v.qty:0,visible:!!v.visible,resellerOnly:!!v.resellerOnly}
 if(matrix)payload.rows=rows.map(r=>({...r,price:r.price===''?v.price:r.price}))
 onSave(payload)
 }catch(e){setWarn(e.message)}
 }
 if(demo&&restoStudio)return <RestoStudio shop={s} product={p} onSave={onSave} close={close} busy={busy} error={error} onOtherTypes={!p.id?()=>setRestoStudio(false):undefined}/>
 if(demo&&rentStudio)return <LocationStudio shop={s} product={p} onSave={onSave} close={close} busy={busy} error={error} onOtherTypes={!p.id?()=>setRentStudio(false):undefined}/>
 if(demo&&techStudio)return <TechStudio shop={s} product={p} onSave={onSave} close={close} busy={busy} error={error} onOtherTypes={!p.id?()=>setTechStudio(false):undefined}/>
 if(demo&&modeStudio)return <ModeStudio shop={s} product={p} onSave={onSave} close={close} busy={busy} error={error} onOtherTypes={!p.id?()=>setModeStudio(false):undefined}/>
 if(demo&&(studio||p.kind==='Numérique'))return <DigitalStudio shop={s} product={p} onSave={onSave} close={close} busy={busy} error={error} onOtherTypes={!p.id?()=>setStudio(false):undefined}/>
 const suppliers=s.contacts.filter(x=>x.type.startsWith('Fournisseur')).map(x=>[x.id,x.name])
 const categories=[...new Set([...s.products.map(x=>x.cat),...s.biz.categories.map(x=>x.name)])]
 const sizeName=({'Chaussures':'Pointures','Vêtements':'Tailles','Électronique':'Capacités'})[o.family]||'Options'
 const partChoices=s.products.filter(x=>partsAllowed(x,v))
 const toggle=(key,t)=><label className="check"><input type="checkbox" checked={!!v[key]} onChange={e=>patch({[key]:e.target.checked})}/>{t}</label>
 return <div className="overlay wizard"><form onSubmit={next} aria-label="Fiche produit">
 <div className="wizHead"><div className="heading"><div><small>{s.name}{demo?' · Simulation':''}</small><h2>{p.id?'Modifier '+p.id:'Ajouter un produit'}</h2></div><button type="button" className="ghost" aria-label="Fermer" onClick={close}><X size={20}/></button></div>
 <div className="wizSteps">{steps.map((t,i)=><button type="button" key={t} className={i<=step?'reached':''} disabled={i>=step} onClick={()=>move(i)}><span>{i<step?<Check size={15}/>:i+1}</span>{t}</button>)}</div></div>
 <div className="wizBody" ref={panel} key={step}>
 {step===0&&<>
 {p.id?<div className="typeLine"><ProductIcon kind={k}/><b>{kinds[k][0]}</b></div>:<><h3>Que souhaitez-vous proposer ?</h3><div className="kindGrid">{Object.entries(kinds).map(([type,[title,desc]])=><button type="button" aria-pressed={k===type} key={type} onClick={()=>pick(type)}><ProductIcon kind={type}/><span>{title}<small>{desc}</small></span></button>)}</div></>}
 <div className="duo">{field('name','Désignation',{required:true,placeholder:'Nom affiché aux clients'})}{field('cat','Catégorie',{required:true,placeholder:'Choisir ou saisir'})}</div><datalist id="catlist">{categories.map(x=><option key={x} value={x}/>)}</datalist>
 {!!categories.length&&<div className="catChips">{categories.map(c=><button type="button" key={c} onClick={()=>patch({cat:c})} aria-pressed={c===v.cat}>{c}</button>)}</div>}
 <div className="duo">{!matrix&&field('sku','Référence commerciale')}{field('series',k==='Variantes'?'Nom de la gamme':'Gamme ou série',{required:k==='Variantes',placeholder:k==='Variantes'?'Ex. Collection Tsara':''})}</div>
 {field('detail','Note interne',{placeholder:'Précisions pour l’équipe'})}
 </>}
 {step===1&&<>
 <div className="typeLine"><ProductIcon kind={k}/><div><h3>{kinds[k][0]}</h3><small>Les caractéristiques de cette section apparaissent sur la fiche publiée.</small></div></div>
 <div className="duo">{fields(k,o).map(({key,label,options:t,optional})=>field(key,label,{option:true,required:!optional,...(Array.isArray(t)?{values:t,locked:!!p.id&&['quota','rate'].includes(key)}:{type:inputType(t),min:t==='number'?1:0,max:t==='percent'?100:undefined})}))}
 {['Physique','Variantes','Service','Location'].includes(k)&&field('warranty','Garantie')}
 {['Ticket','Numérique','Recharge'].includes(k)&&field('duration','Validité en jours',{type:'number',min:1})}
 {k==='Variantes'&&p.id&&field('variant','Variante',{required:true})}</div>
 {k==='Numérique'&&<p>Ne saisissez ni clé privée ni lien de téléchargement. La remise se fait dans le cadre du suivi de la prestation.</p>}
 {k==='Location'&&<p>Le tarif s’applique à une période. La vente sort le bien du stock disponible. Clôturez la location dans Prestations pour enregistrer le retour.</p>}
 {matrix&&<div className="matrix"><h3>Déclinaisons</h3><small>Séparez les valeurs par des virgules.</small><div className="duo"><label>{sizeName}<input value={sizes} placeholder={o.family==='Chaussures'?'38, 39, 40':o.family==='Vêtements'?'S, M, L':'64 Go, 128 Go'} onChange={e=>{sizesTo(e.target.value);setRows([])}}/></label><label>Couleurs ou finitions<input value={colors} placeholder="Noir, Blanc" onChange={e=>{colorsTo(e.target.value);setRows([])}}/></label></div><button type="button" onClick={buildRows}>Générer les variantes</button>{rows.length>0&&<p>{rows.length} références · {rows.map(x=>x.variant).join(' / ')}</p>}</div>}
 {k==='Pack'&&<><h3>Composition du pack</h3><p>Seuls les articles suivis en stock seront déduits. Les services et abonnements inclus seront à traiter dans Prestations.</p>
 {v.parts.map((x,i)=>{let prod=s.products.find(y=>y.id===x.pid);return <div className="partLine" key={i}><label>Composant<select required value={x.pid} onChange={e=>changePart(i,{pid:e.target.value})}><option value="">Choisir</option>{partChoices.map(z=><option value={z.id} key={z.id}>{z.name}</option>)}</select></label><label>Qté · {prod?.unit}<input type="number" min={['kg','m'].includes(prod?.unit)?0.001:1} step={['kg','m'].includes(prod?.unit)?0.001:1} required value={x.qty} onChange={e=>changePart(i,{qty:e.target.value})}/></label><button type="button" aria-label="Retirer le composant" className="ghost" onClick={()=>patch({parts:v.parts.filter((_,j)=>i!==j)})}><Trash2 size={17}/></button></div>})}
 {partChoices.length?<button type="button" onClick={()=>patch({parts:[...v.parts,{pid:'',qty:1}]})}><Plus size={16}/> Ajouter un composant</button>:<p>Créez d’abord les articles du pack.</p>}</>}
 <div className="duo">{field('supplier','Fournisseur interne',{values:[['','Aucun'],...suppliers]})}{watched&&!matrix&&field('serial','N° de série ou lot interne')}</div>
 {field('spec','Conditions internes ou fiche technique')}
 </>}
 {step===2&&<>
 <h3>Tarification en ariary</h3>{!matrix&&<label className="check"><input type="checkbox" checked={String(v.price)==='0'} onChange={e=>patch({price:e.target.checked?0:'',wholesale:'',bulkQty:'',bulkPrice:'',promoPrice:''})}/>Offrir gratuitement · 0 Ar</label>}{!matrix&&+v.price>0&&<details><summary>Promotion sur le marché</summary>{field('promoPrice','Prix temporaire, 0 pour offrir (Ar)',{type:'number',max:v.price-1})}<div className="duo">{field('promoFrom','Du',{type:'date'})}{field('promoUntil','Au inclus',{type:'date'})}</div></details>}
 {!matrix&&(String(v.price)==='0'||String(v.promoPrice)==='0')&&<div className="duo">{field('freeLimit','Limite par client (facultatif)',{type:'number',min:1})}{field('giftMinimum','Minimum d’achat dans la boutique avant remise (Ar)',{type:'number'})}</div>}
 <div className="duo">{field('price',k==='Location'?'Tarif par '+o.rate.toLowerCase()+' (Ar)':matrix?'Prix par défaut (Ar)':'Prix public (Ar)',{type:'number',required:true})}{field('cost','Coût unitaire (Ar)',{type:'number'})}
 {field('wholesale','Tarif revendeur (Ar)',{type:'number'})}{field('unit','Unité',{values:units,locked:!!p.id||k==='Location'})}
 {field('bulkQty','Seuil du tarif de gros',{type:'number',min:1})}{field('bulkPrice','Prix unitaire de gros (Ar)',{type:'number',min:1})}</div>
 {watched?<><h3>{matrix?'Stock et prix par référence':'Disponibilité'}</h3>
 {matrix?rows.map((r,i)=><div className="matrix" key={i}><div className="heading"><b>{r.variant}</b><button type="button" disabled={rows.length<=1} className="ghost" aria-label="Retirer cette variante" onClick={()=>setRows(rows.filter((_,j)=>i!==j))}><Trash2 size={16}/></button></div>
 <div className="trio">{['sku','qty','price'].map((name,j)=><label key={name}>{['Référence','Stock initial','Prix spécifique'][j]}<input type={j?'number':'text'} required={j!==2} min="0" maxLength={50} placeholder={j===2?v.price:''} value={r[name]} onChange={e=>changeRow(i,{[name]:e.target.value})}/></label>)}</div></div>):
 p.id&&!p.unknown?<p>Stock en cours · {p.qty} {k==='Location'?'bien(s)':p.unit}. Utilisez les mouvements pour l’ajuster.</p>:field('qty',p.unknown?'Stock au 14/12/2026 avant mouvements':k==='Réservation'?'Nombre de places':k==='Location'?'Biens disponibles':'Stock initial',{type:'number',step:['kg','m'].includes(v.unit)?0.001:1,required:true})}
 {field('limit','Seuil d’alerte',{type:'number'})}</>:<p>{k==='Pack'?'La disponibilité dépend des composants en stock.':'Cette offre n’entraîne aucune sortie de stock.'}</p>}
 </>}
 {step===3&&<><div className="typeLine"><ProductIcon kind={k}/><div><h3>{v.name}</h3><small>{kinds[k][0]} · {v.cat}</small></div><b>{money(v.price)}</b></div>
 <Specifics p={v} s={s}/>
 {matrix?rows.map((r,i)=><div className="row" key={i}><span>{r.sku} · {r.variant}</span><b>{r.qty} {v.unit} · {money(r.price||v.price)}</b></div>):<p>{v.sku}{watched?' · '+v.qty+' '+(k==='Location'?'bien(s)':v.unit):''}</p>}
 {toggle('visible',demo?'Afficher dans le marché de simulation':'Publier sur le marché')}{v.visible&&toggle('resellerOnly','Réserver aux revendeurs agréés')}
 <p>{!v.visible?'La fiche restera interne à cette boutique.':demo?'Seul le marché de démonstration de ce navigateur sera mis à jour.':'Les clients autorisés verront la fiche dès son enregistrement.'}</p>
 </>}
 </div>
 <div className="wizFoot">{(warn||error)&&<div role="alert" className="warning">{warn||error}</div>}<div className="heading"><button type="button" disabled={busy} className="ghost" onClick={()=>step?move(step-1):close()}>{step?'Précédent':'Annuler'}</button><button type="submit" disabled={busy}>{step<3?'Continuer':busy?'Enregistrement…':p.id?'Enregistrer':count>1?'Créer les '+count+' références':'Créer le produit'}</button></div></div>
 </form></div>
}
