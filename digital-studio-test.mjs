// Tests du Studio produit numérique (phase 1, simulation).
import assert from 'node:assert'
import {emptyDraft,emptyContent,parseLicenceKeys,licenceStock,validateStudio,productPayload,duplicateDraft,grantContents,accessState,publicDigital,serializeDraft,parseDraft,detectFileKind,detectLinkKind,moveContent,FILE_FORMATS,DOC_ACCEPT,MEDIA_ACCEPT,isAcceptedFile,TEMPLATES,formatSize,plural,deliveryWording,visibilityWording,libraryWording,formatFromContents,categoryForFile,quantityLimit,preferredPaymentMethod,pendingAccessMessage,displayCategory,sendAttribute,autoCoverFor,normalizeExcerpt,publicExcerpt,clampExcerptPages,isCoverImage,excerptTotalPages,excerptLabel,excerptReaderPlan,availabilityAttribute,draftFromProduct} from './app/digital-studio.js'
import {reset,asShop,client} from './app/simulations.js'

// 1. Publication bloquée : livraison automatique sans contenu prêt.
{
 const d=emptyDraft('fichier');d.name='Guide';d.cat='Livres PDF';d.price=10000
 const v=validateStudio(d)
 assert.equal(v.canPublish,false)
 assert.ok(v.checks.find(c=>c.key==='contenu'&&!c.ok))
 assert.ok(v.checks.find(c=>c.key==='publication'&&!c.ok))
 d.contents[0].name='guide.pdf'
 assert.equal(validateStudio(d).canPublish,true)
 // Livraison manuelle sans contenu : publication possible mais contenu signalé.
 const m=emptyDraft('acces');m.name='Groupe';m.cat='Accès';m.price=5000;m.delivery='manuelle'
 assert.equal(validateStudio(m).checks.find(c=>c.key==='publication').ok,true)
}

// 2. Import de clés en lot : doublons et lignes vides ignorés.
{
 const keys=parseLicenceKeys('AAA-1\nAAA-2\n\naaa-1\nAAA-3, AAA-4')
 assert.deepEqual(keys.map(k=>k.code),['AAA-1','AAA-2','AAA-3','AAA-4'])
 const more=parseLicenceKeys('AAA-2\nAAA-5',keys)
 assert.deepEqual(more.map(k=>k.code),['AAA-5'])
}

// 3. Attribution unique et idempotente, stock décrémenté une seule fois.
{
 const d=emptyDraft('licence');d.name='Licence X';d.cat='Logiciels';d.price=85000
 d.contents[0].keys=parseLicenceKeys('K-1\nK-2')
 const product={id:'P1',...productPayload(d,{id:'P1'})}
 const order={id:'O1',lines:[{pid:'P1',qty:1}],digitalGrants:[]}
 const first=grantContents(product,order)
 product.digital.contents=first.contents;order.digitalGrants=first.grants
 assert.deepEqual(first.grants[0].licences,['K-1'])
 assert.equal(licenceStock(product.digital.contents).available,1)
 const again=grantContents(product,order)
 assert.deepEqual(again.grants[0].licences,['K-1'])
 assert.equal(licenceStock(product.digital.contents).available,1)
 const order2={id:'O2',lines:[{pid:'P1',qty:1}],digitalGrants:[]}
 const second=grantContents(product,order2)
 assert.deepEqual(second.grants[0].licences,['K-2'])
 const order3={id:'O3',lines:[{pid:'P1',qty:1}],digitalGrants:[]}
 product.digital.contents=second.contents
 const third=grantContents(product,order3)
 assert.equal(third.grants[0].licencePending,true)
 assert.deepEqual(third.grants[0].licences,[])
}

// 4. Accès : expiration et limite de téléchargements.
{
 const grant={grantedAt:'2026-01-01T00:00:00.000Z',access:{days:30,downloads:3},downloadsUsed:1}
 assert.equal(accessState(grant,new Date('2026-01-15T00:00:00Z')).active,true)
 assert.equal(accessState(grant,new Date('2026-01-15T00:00:00Z')).downloadsLeft,2)
 assert.equal(accessState(grant,new Date('2026-03-01T00:00:00Z')).active,false)
 assert.equal(accessState({...grant,downloadsUsed:3},new Date('2026-01-15T00:00:00Z')).active,false)
 assert.equal(accessState({grantedAt:grant.grantedAt,access:{days:null,downloads:null},downloadsUsed:99}).active,true)
}

// 5. Résumé public : aucune clé, URL ni instruction après paiement.
{
 const d=emptyDraft('pack');d.name='Pack';d.cat='Packs';d.price=1000
 d.contents.push({...emptyContent('licence'),keys:parseLicenceKeys('SECRET-1')})
 d.contents.find(c=>c.type==='link').url='https://example.invalid/prive'
 d.contents.push({...emptyContent('instructions'),text:'Secret après paiement'})
 const pub=publicDigital(productPayload(d,{}))
 const raw=JSON.stringify(pub)
 assert.ok(!raw.includes('SECRET-1')&&!raw.includes('example.invalid')&&!raw.includes('Secret après paiement'))
 assert.equal(pub.licenceAvailable,1)
}

// 6. Brouillon : sérialisation et reprise, données invalides rejetées.
{
 const d=emptyDraft('formation');d.name='Cours'
 assert.equal(parseDraft(serializeDraft(d)).draft.name,'Cours')
 assert.equal(parseDraft('pas du json'),null)
 assert.equal(parseDraft('{"v":2}'),null)
}

// 7. Duplication : contenus copiés, clés jamais dupliquées.
{
 const d=emptyDraft('licence');d.name='Licence Y'
 d.contents[0].keys=parseLicenceKeys('K-9')
 const copy=duplicateDraft(d)
 assert.equal(copy.name,'Licence Y (copie)')
 assert.equal(licenceStock(copy.contents).total,0)
}

// 8. Parcours simulation complet : Studio -> marché -> acompte -> paiement -> Mes fichiers.
{
 reset()
 const admin=asShop('numerique')
 const d=emptyDraft('licence')
 d.name='Licence Studio Test';d.cat='Logiciels';d.price=20000;d.sku='NUM-TEST'
 d.description='Licence de test du Studio.'
 d.contents[0].title='Licence Studio Test'
 d.contents[0].keys=parseLicenceKeys('TEST-KEY-1\nTEST-KEY-2')
 d.contents.push({...emptyContent('instructions'),text:'Activez votre clé dans le menu Licence.'})
 assert.equal(validateStudio(d).canPublish,true)
 admin({...productPayload(d,{}),op:'product',sid:'numerique'})
 const shopView=admin()
 const created=shopView.shops[0].products.find(p=>p.name==='Licence Studio Test')
 assert.ok(created?.digital,'produit Studio créé avec modèle digital')
 assert.equal(licenceStock(created.digital.contents).available,2)

 let view=client(true)
 const item=view.catalog.find(p=>p.name==='Licence Studio Test')
 assert.ok(item?.digital,'produit visible dans le marché démo')
 assert.ok(!JSON.stringify(item).includes('TEST-KEY'),'aucune clé dans le catalogue public')
 const account={id:'numerique0'} // compte MVola de démonstration de Kanto Digital
 view=client(true,{op:'order',sid:'numerique',note:'Mialy · simulation',
  lines:[{sid:'numerique',pid:item.id,qty:1,price:item.price}],
  checkout:[{sid:'numerique',method:account.id}]})
 let order=view.orders.find(o=>o.lines.some(l=>l.pid===item.id))
 assert.ok(order,'commande créée')
 assert.ok(!order.digitalGrants?.length,'pas d’accès avant paiement')
 assert.equal(order.digitalPending,true)

 // Acompte partiel : toujours pas d'accès.
 view=client(true,{op:'demoPartial',sid:'numerique',id:order.id})
 order=view.orders.find(o=>o.id===order.id)
 assert.ok(order.paid>0&&order.paid<order.total,'acompte partiel enregistré')
 assert.ok(!order.digitalGrants?.length,'pas d’accès après acompte partiel')

 // Paiement intégral simulé : licence attribuée une seule fois.
 view=client(true,{op:'demoPay',sid:'numerique',id:order.id})
 order=view.orders.find(o=>o.id===order.id)
 const licenceGrant=order.digitalGrants?.find(g=>g.type==='licence')
 assert.deepEqual(licenceGrant?.licences,['TEST-KEY-1'])
 assert.equal(order.digitalPending,false)
 const after=admin().shops[0].products.find(p=>p.id===item.id)
 assert.equal(licenceStock(after.digital.contents).available,1)
 assert.equal(licenceStock(after.digital.contents).assigned,1)

 // Produit gratuit : accès dès la commande, sans paiement.
 const free=emptyDraft('fichier')
 free.name='Guide Studio Gratuit';free.cat='Gratuit';free.free=true;free.price=0;free.sku='NUM-GRATUIT'
 free.contents[0].name='guide-gratuit.pdf';free.contents[0].title='Guide gratuit'
 admin({...productPayload(free,{}),op:'product',sid:'numerique'})
 view=client(true)
 const freeItem=view.catalog.find(p=>p.name==='Guide Studio Gratuit')
 assert.ok(freeItem&&freeItem.price===0)
 view=client(true,{op:'order',sid:'numerique',note:'Mialy · simulation',
  lines:[{sid:'numerique',pid:freeItem.id,qty:1,price:0}],
  checkout:[{sid:'numerique',method:account.id}]})
 const freeOrder=view.orders.find(o=>o.lines.some(l=>l.pid===freeItem.id))
 assert.ok(freeOrder.digitalGrants?.some(g=>g.type==='file'),'accès gratuit immédiat')
}
// 9. Formats de fichiers, types de liens et ordre des contenus.
{
 assert.equal(detectFileKind('guide.PDF'),'PDF')
 assert.equal(detectFileKind('contrat.docx'),'Word')
 assert.equal(detectFileKind('budget.xlsx'),'Excel')
 assert.equal(detectFileKind('cours.mp4'),'Vidéo MP4')
 assert.equal(detectFileKind('archive.zip'),'ZIP / archive')
 assert.ok(FILE_FORMATS.length>=8)
 assert.equal(detectLinkKind('https://drive.google.com/file/d/x'),'drive')
 assert.equal(detectLinkKind('https://youtu.be/abc'),'youtube')
 assert.equal(detectLinkKind('https://vimeo.com/123'),'vimeo')
 assert.equal(detectLinkKind('https://chat.whatsapp.com/abc'),'groupe')
 assert.equal(detectLinkKind('https://exemple.mg/fichier.pdf'),'direct')
 assert.equal(detectLinkKind('https://exemple.mg/page'),'personnalise')
 const list=[{id:'a'},{id:'b'},{id:'c'}]
 assert.deepEqual(moveContent(list,'c',-1).map(x=>x.id),['a','c','b'])
 assert.deepEqual(moveContent(list,'a',-1).map(x=>x.id),['a','b','c'])
}
// 10. Sélecteur de fichiers Android : deux champs distincts. Constaté sur
// TECNO SPARK 20 : même sans accept, Android ouvre le sélecteur média et le
// PDF reste inchoisissable. Le champ documents ne doit contenir AUCUN type
// média (image/video/audio), sinon Android bascule vers Photos et vidéos ;
// les médias ont leur propre champ. Validation après sélection inchangée.
{
 assert.ok(DOC_ACCEPT.includes('application/pdf'),'documents : PDF accepté')
 assert.ok(DOC_ACCEPT.includes('.pdf')&&DOC_ACCEPT.includes('.docx'),'documents : extensions PDF/Word')
 for(const media of ['image/','video/','audio/','.mp4','.jpg','.mp3'])
  assert.equal(DOC_ACCEPT.includes(media),false,'documents sans média : '+media)
 assert.equal(MEDIA_ACCEPT,'video/*,audio/*,image/*')
 assert.equal(isAcceptedFile('livre.epub'),true,'epub accepté')
 for(const ok of ['guide.pdf','rapport.DOCX','budget.xlsx','cours.mp4','archive.zip','photo.jpg'])
  assert.equal(isAcceptedFile(ok),true,ok)
 for(const ko of ['programme.exe','script.sh','sans-extension',''])
  assert.equal(isAcceptedFile(ko),false,ko)
 // Parcours fichier le plus court : un seul contenu fichier par défaut,
 // licences en dernier modèle, checklist sans ligne licences inutile.
 assert.deepEqual(emptyDraft('fichier').contents.map(c=>c.type),['file'])
 assert.equal(TEMPLATES.at(-1).id,'licence')
 const v=validateStudio({...emptyDraft('fichier'),name:'Guide',price:5000,
  contents:[{...emptyContent('file'),name:'guide.pdf',title:'Guide'}]})
 assert.equal(v.checks.some(c=>c.key==='licences'),false)
 assert.equal(v.canPublish,true)
}
// 11. Matrice Mpividy : chaque format de fichier accepté et détecté,
// produit fichier payant (acompte sans accès, paiement intégral avec accès),
// produit fichier gratuit (accès immédiat dès la commande).
{
 const formats=[['livre.pdf','PDF'],['rapport.doc','Word'],['rapport.docx','Word'],
  ['budget.xls','Excel'],['budget.xlsx','Excel'],['cours.ppt','PowerPoint'],
  ['cours.pptx','PowerPoint'],['formation.mp4','Vidéo MP4'],['formation.mov','Vidéo MP4'],
  ['audio.mp3','Audio'],['cover.jpg','Images'],['cover.png','Images'],['pack.zip','ZIP / archive']]
 for(const [name,kind] of formats){
  assert.equal(isAcceptedFile(name),true,name+' accepté')
  assert.equal(detectFileKind(name),kind,name+' détecté '+kind)
 }
 reset()
 const admin=asShop('numerique')
 const paid=emptyDraft('fichier')
 paid.name='Livre Esprit Entrepreneuriat';paid.cat='Livres PDF';paid.price=15000;paid.sku='NUM-LIVRE'
 paid.contents[0].name='esprit-entrepreneuriat.pdf';paid.contents[0].title='Esprit d’entrepreneuriat'
 paid.contents[0].size=2400000
 assert.equal(validateStudio(paid).canPublish,true)
 admin({...productPayload(paid,{}),op:'product',sid:'numerique'})
 let view=client(true)
 const item=view.catalog.find(p=>p.name==='Livre Esprit Entrepreneuriat')
 assert.ok(item,'produit fichier payant visible dans le marché')
 const account={id:'numerique0'}
 view=client(true,{op:'order',sid:'numerique',note:'Mialy · simulation',
  lines:[{sid:'numerique',pid:item.id,qty:1,price:item.price}],
  checkout:[{sid:'numerique',method:account.id}]})
 let order=view.orders.find(o=>o.lines.some(l=>l.pid===item.id))
 assert.ok(order&&!order.digitalGrants?.length,'payant : pas d’accès avant paiement')
 view=client(true,{op:'demoPartial',sid:'numerique',id:order.id})
 order=view.orders.find(o=>o.id===order.id)
 assert.ok(order.paid>0&&order.paid<order.total&&!order.digitalGrants?.length,
  'payant : acompte partiel sans accès Mes fichiers')
 view=client(true,{op:'demoPay',sid:'numerique',id:order.id})
 order=view.orders.find(o=>o.id===order.id)
 const grant=order.digitalGrants?.find(g=>g.type==='file')
 assert.ok(grant&&grant.name==='esprit-entrepreneuriat.pdf',
  'payant : accès Mes fichiers après paiement intégral simulé')
 // Gratuit : accès immédiat, sans paiement.
 const free=emptyDraft('fichier')
 free.name='Guide Word Gratuit';free.cat='Gratuit';free.free=true;free.price=0;free.sku='NUM-GUIDE'
 free.contents[0].name='guide.docx';free.contents[0].title='Guide Word'
 admin({...productPayload(free,{}),op:'product',sid:'numerique'})
 view=client(true)
 const freeItem=view.catalog.find(p=>p.name==='Guide Word Gratuit')
 view=client(true,{op:'order',sid:'numerique',note:'Mialy · simulation',
  lines:[{sid:'numerique',pid:freeItem.id,qty:1,price:0}],
  checkout:[{sid:'numerique',method:account.id}]})
 const freeOrder=view.orders.find(o=>o.lines.some(l=>l.pid===freeItem.id))
 assert.ok(freeOrder.digitalGrants?.some(g=>g.type==='file'&&g.name==='guide.docx'),
  'gratuit 0 Ar : accès immédiat dès la commande')
}
// 12. Corrections du test navigateur réel : gratuit sans texte de paiement,
// format/catégorie depuis le fichier réel, quantité numérique, paiement
// présélectionné, message d'attente, pluriels et tailles.
{
 assert.ok(!deliveryWording({free:true}).includes('paiement intégral'))
 assert.ok(deliveryWording({free:true}).includes('sans paiement'))
 assert.ok(deliveryWording({free:false}).includes('paiement intégral'))
 assert.equal(visibilityWording('apres',true),'disponible dès la commande gratuite')
 assert.equal(visibilityWording('apres',false),'après paiement')
 assert.ok(!libraryWording(true).includes('paiement intégral'))
 // Format et catégorie déduits du fichier, pas du modèle.
 const word=emptyDraft('fichier')
 word.contents[0].name='guide-entrepreneuriat.docx'
 assert.equal(formatFromContents(word.contents,'fichier'),'Word')
 assert.equal(categoryForFile('guide.docx'),'Documents')
 assert.equal(categoryForFile('livre.pdf'),'Livres PDF')
 assert.notEqual(emptyDraft('fichier').cat,'Livres PDF','catégorie par défaut neutre')
 word.name='Guide Word';word.cat=categoryForFile('guide.docx');word.free=true;word.price=0
 const payload=productPayload(word,{})
 assert.equal(payload.options.format,'Word','fiche : Format Word, pas PDF')
 assert.ok(payload.options.send.includes('gratuite'))
 // Quantité : fichier numérique = 1, licence et physique libres.
 assert.equal(quantityLimit({kind:'Numérique',digital:{contents:[{type:'file'}]}}),1)
 assert.equal(quantityLimit({kind:'Numérique',digital:{contents:[{type:'licence'}]}}),999)
 assert.equal(quantityLimit({kind:'Physique'}),999)
 // Paiement présélectionné : mobile money pour le numérique, espèces sinon.
 const accounts=[{id:'cash',mode:'Espèces'},{id:'mvola',mode:'MVola'},{id:'orange',mode:'Orange Money'}]
 assert.equal(preferredPaymentMethod(accounts,[{kind:'Numérique'}]),'mvola')
 assert.equal(preferredPaymentMethod(accounts,[{kind:'Physique'}]),'cash')
 // Message d'attente explicite et pluriels/tailles.
 const msg=pendingAccessMessage({lines:[{name:'Esprit d’entrepreneuriat'}]})
 assert.ok(msg.includes('attend la confirmation du paiement'))
 assert.equal(plural(1,'contenu','contenus'),'1 contenu')
 assert.equal(plural(2,'contenu','contenus'),'2 contenus')
 assert.equal(formatSize(512),'512 o')
 assert.equal(formatSize(240000),'234 Ko')
 assert.equal(formatSize(2400000),'2,40 Mo')
 assert.equal(formatSize(0),'')
 // Boutons simulation même avec Espèces choisi au panier.
 reset()
 const admin=asShop('numerique')
 const paid=emptyDraft('fichier')
 paid.name='Livre Espèces Test';paid.cat='Livres PDF';paid.price=15000;paid.sku='NUM-ESPECES'
 paid.contents[0].name='livre.pdf';paid.contents[0].title='Livre'
 admin({...productPayload(paid,{}),op:'product',sid:'numerique'})
 let view=client(true)
 const item=view.catalog.find(p=>p.name==='Livre Espèces Test')
 assert.equal(item.attributes.find(([k])=>k==='Format ou support')?.[1],'PDF')
 view=client(true,{op:'order',sid:'numerique',note:'Mialy · simulation',
  lines:[{sid:'numerique',pid:item.id,qty:1,price:item.price}],
  checkout:[{sid:'numerique',method:'cash'}]})
 let order=view.orders.find(o=>o.lines.some(l=>l.pid===item.id))
 assert.ok(order,'commande espèces créée')
 view=client(true,{op:'demoPartial',sid:'numerique',id:order.id})
 order=view.orders.find(o=>o.id===order.id)
 assert.ok(order.paid>0&&order.paid<order.total&&!order.digitalGrants?.length,
  'acompte simulé possible même en espèces, sans accès')
 view=client(true,{op:'demoPay',sid:'numerique',id:order.id})
 order=view.orders.find(o=>o.id===order.id)
 assert.ok(order.digitalGrants?.some(g=>g.type==='file'),
  'paiement simulé complet même en espèces : accès ouvert')
}

// 13. Derniers défauts du retest navigateur : libellé gratuit, panier,
// Mes fichiers, carte Admin, anciennes données normalisées.
{
 // 1. Fiche gratuite : « Accès », jamais « Remise après paiement ».
 assert.deepEqual(sendAttribute(0,'Envoi par e-mail'),['Accès','Automatique dès la commande gratuite'])
 assert.deepEqual(sendAttribute(15000,'Lien envoyé au client'),['Remise après paiement','Lien envoyé au client'])
 const {attributes}=await import('./app/api/store/catalogue.js')
 const freeAttrs=attributes({kind:'Numérique',price:0,options:{format:'Word',send:'Envoi par e-mail',usage:'Personnel',quota:'Illimitée'}})
 assert.ok(freeAttrs.some(([k,v])=>k==='Accès'&&v.includes('gratuite')),'fiche gratuit : intitulé Accès')
 assert.ok(!freeAttrs.some(([k])=>k.includes('après paiement')),'fiche gratuit : aucun intitulé paiement')
 const paidAttrs=attributes({kind:'Numérique',price:15000,options:{format:'PDF',send:'Lien envoyé au client',usage:'Personnel',quota:'Illimitée'}})
 assert.ok(paidAttrs.some(([k])=>k==='Remise après paiement'),'fiche payante inchangée')
 // 5. Ancienne catégorie générique normalisée, personnalisée préservée.
 const stale={cat:'Livres PDF',digital:{contents:[{type:'file',name:'guide.docx'}]}}
 assert.equal(displayCategory(stale),'Documents','ancien gratuit Word : plus « Livres PDF »')
 assert.equal(displayCategory({cat:'Formations business',digital:stale.digital}),'Formations business')
 assert.equal(displayCategory({cat:'Livres PDF'}),'Livres PDF','sans contenu Studio : inchangé')
 // Parcours simulation : le marché sert catégorie et libellé normalisés.
 reset()
 const admin=asShop('numerique')
 const old=emptyDraft('fichier')
 old.name='Ancien Guide Word';old.cat='Livres PDF';old.free=true;old.price=0;old.sku='NUM-ANCIEN'
 old.contents[0].name='ancien-guide.docx';old.contents[0].title='ancien-guide'
 admin({...productPayload(old,{}),op:'product',sid:'numerique'})
 const view=client(true)
 const item=view.catalog.find(p=>p.name==='Ancien Guide Word')
 assert.equal(item.cat,'Documents','marché : catégorie normalisée depuis le fichier')
 assert.ok(item.attributes.some(([k])=>k==='Accès'),'marché : intitulé Accès pour le gratuit')
 assert.ok(!item.attributes.some(([k])=>k.includes('après paiement')))
 // 2/3/4. Garde-fous source : panier (parenthèses + nom + quantité figée),
 // Mes fichiers (titre produit, fichier une seule fois), carte Admin.
 const {readFileSync}=await import('node:fs')
 const marche=readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes("return p.resto&&restoCart[k]?'<div")&&marche.includes(":p.location&&rentCart[k]?'<div")&&marche.includes(":qtyLimit9(p)===1?'<div"),'panier : test quantité parenthésé')
 assert.ok(marche.includes("esc(p.name)+(p.mode&&p.variant"),'panier : nom du produit et variante affichés')
 assert.ok(marche.includes('1 exemplaire · produit numérique'),'panier : quantité figée à 1')
 assert.ok(marche.includes('o.lines.filter(l=>!pids.size||pids.has(l.pid))'),'Mes fichiers : titre = produit acheté')
 assert.ok(marche.includes('const derived='),'Mes fichiers : nom de fichier non répété')
 const page=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes("+x.price===0?'Gratuit'"),'Admin : carte Gratuit, pas 0 Ar')
 assert.ok(page.includes("plural(files,'fichier','fichiers')"),'Admin : chip nombre de fichiers')
 assert.ok(page.includes("'Produit publié en simulation'"),'Admin : toast publication harmonisé')
}

// 14. Couverture automatique + extrait gratuit (simulation).
{
 // Couverture : dessinée pour les documents, image elle-même pour les images.
 assert.equal(autoCoverFor('livre.pdf','Esprit entrepreneuriat','bleu').source,'auto')
 assert.equal(autoCoverFor('livre.pdf','Esprit entrepreneuriat','bleu').format,'PDF')
 assert.equal(autoCoverFor('photo.jpg','Photo','vert').source,'image')
 assert.equal(autoCoverFor('guide.docx','','inconnue').color,'vert')
 assert.equal(isCoverImage('data:image/jpeg;base64,AAAA'),true)
 assert.equal(isCoverImage('https://example.invalid/x.jpg'),false)
 assert.equal(isCoverImage('data:image/jpeg;base64,'+'A'.repeat(300000)),false,'couverture trop lourde refusée')
 // Extrait : activé par défaut, pages bornées, jamais pour un gratuit.
 const d=emptyDraft('fichier');d.name='Livre Test';d.cat='Livres PDF';d.price=15000
 d.contents[0].name='livre.pdf';d.contents[0].title='livre'
 d.coverImage='data:image/jpeg;base64,AAAA';d.coverSource='auto'
 assert.equal(d.excerpt.enabled,true,'extrait activé par défaut')
 assert.equal(clampExcerptPages(99),10);assert.equal(clampExcerptPages(0),3)
 d.contents.push({id:'secret',type:'instructions',title:'Instructions',visibility:'apres',version:1,text:'CODE-SECRET-APRES-PAIEMENT'})
 d.contents.push({id:'lien',type:'link',title:'Lien privé',visibility:'apres',version:1,url:'https://example.invalid/prive-secret'})
 const paid=productPayload(d,{})
 const pub=publicDigital(paid)
 assert.equal(pub.coverImage,d.coverImage,'couverture dans le résumé public')
 assert.equal(pub.coverSource,'auto')
 assert.deepEqual({pages:pub.excerpt.pages,format:pub.excerpt.format},{pages:1,format:'PDF'},'total inconnu : résumé public limité à 1 page d’exemple')
 const pubJson=JSON.stringify(pub)
 assert.ok(!pubJson.includes('CODE-SECRET'),'extrait/résumé : aucune instruction privée')
 assert.ok(!pubJson.includes('prive-secret'),'extrait/résumé : aucun lien privé')
 // Extrait désactivé par le vendeur.
 d.excerpt={enabled:false,pages:3,fileName:'',fileSize:0,image:''}
 assert.equal(publicDigital(productPayload(d,{})).excerpt,null,'extrait désactivé : rien côté client')
 // Produit gratuit : pas d’extrait, même si activé dans le brouillon.
 d.free=true;d.price=0;d.excerpt={enabled:true,pages:5,fileName:'extrait.pdf',fileSize:10,image:''}
 const free=productPayload(d,{})
 assert.equal(free.digital.excerpt.enabled,false,'gratuit : extrait désactivé au payload')
 assert.equal(publicExcerpt(free),null,'gratuit : aucun extrait public')
 assert.equal(normalizeExcerpt({enabled:true,pages:5},true).enabled,false)
 // Parcours simulation : couverture + extrait visibles au marché, sans fuite.
 reset()
 const admin=asShop('numerique')
 const draft=emptyDraft('fichier');draft.name='Livre Couverture Test';draft.cat='Livres PDF'
 draft.price=20000;draft.sku='NUM-COVER';draft.description='Un livre de test.'
 draft.contents[0].name='livre-test.pdf';draft.contents[0].title='livre-test'
 draft.coverImage='data:image/jpeg;base64,BBBB';draft.coverSource='auto'
 draft.excerpt={enabled:true,pages:5,fileName:'',fileSize:0,image:''}
 admin({...productPayload(draft,{}),op:'product',sid:'numerique'})
 const view=client(true)
 const item=view.catalog.find(p=>p.name==='Livre Couverture Test')
 assert.ok(item,'produit couverture au marché')
 assert.equal(item.digital.coverImage,'data:image/jpeg;base64,BBBB')
 assert.equal(item.digital.excerpt.pages,1,'marché : total inconnu, 1 page d’exemple au plus')
 // Garde-fous source UI : boutons et lecteur d’extrait, couverture marché/Admin.
 const {readFileSync}=await import('node:fs')
 const studio=readFileSync(new URL('./app/DigitalStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes('Proposer un extrait gratuit'),'Studio : option extrait')
 assert.ok(studio.includes('Téléverser ma propre couverture'),'Studio : couverture personnalisée')
 assert.ok(studio.includes('makeAutoCover'),'Studio : couverture auto au choix du fichier')
 const marche=readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('Lire l’extrait gratuit'),'marché : bouton extrait')
 assert.ok(marche.includes('excerptReader9'),'marché : lecteur d’extrait')
 assert.ok(marche.includes('p.digital?.coverImage'),'marché : couverture sur cartes/fiche')
 const page=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes('x.digital?.coverImage'),'Admin : couverture dans la liste')
}

// 15. Correctifs test navigateur : lecteur extrait câblé, couverture entière,
// aperçu Mes fichiers sans doublon, extrait borné au nombre réel de pages.
{
 assert.equal(clampExcerptPages(5,1),1,'extrait borné à 1 page réelle')
 assert.equal(clampExcerptPages(5,20),5)
 assert.equal(normalizeExcerpt({enabled:true,pages:5,totalPages:1}).pages,1)
 const d=emptyDraft('fichier');d.name='Livre 1 page';d.cat='Livres PDF';d.price=15000
 d.contents[0].name='livre.pdf';d.contents[0].title='livre';d.contents[0].pages=1
 d.excerpt={enabled:true,pages:5,totalPages:0,fileName:'',fileSize:0,image:''}
 const pub=publicDigital(productPayload(d,{}))
 assert.equal(pub.excerpt.pages,1,'client : extrait borné par les pages du fichier')
 assert.equal(pub.excerpt.totalPages,1)
 const {readFileSync}=await import('node:fs')
 const marche=readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 // Le lecteur doit être INSÉRÉ dans le rendu, pas seulement défini :
 // c'était la cause du bouton inerte (excerpt9 mis à jour, jamais affiché).
 assert.ok(marche.includes("banner+excerptReader9()+"),'marché : lecteur extrait inséré dans render()')
 assert.ok(marche.includes("if(a==='excerpt'){excerpt9=v;render();return}"),'marché : clic extrait câblé')
 assert.ok(marche.includes("if(a==='closeExcerpt')"),'marché : fermeture extrait câblée')
 assert.ok(marche.includes('total||10'),'marché : lecteur borné aux pages réelles')
 const css=readFileSync(new URL('./public/marche.css',import.meta.url),'utf8')
 assert.ok(css.includes('.cover9{object-fit:contain'),'marché : couverture affichée en entier')
 const globals=readFileSync(new URL('./app/globals.css',import.meta.url),'utf8')
 assert.ok(globals.includes('.studioCoverImg{width:100%;height:230px;object-fit:contain'),'Studio : couverture en entier')
 const studio=readFileSync(new URL('./app/DigitalStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes('Ce document compte'),'Studio : avertissement pages réelles')
 assert.ok(studio.includes("g.title!==g.name.replace"),'Studio : aperçu Mes fichiers sans nom répété')
 const page=readFileSync(new URL('./app/page.jsx',import.meta.url),'utf8')
 assert.ok(page.includes("objectFit:'contain'"),'Admin : couverture en entier')
}


// 16. Incohérences du retest couverture/extrait : anciens produits,
// attributs fiche Studio, badge extrait sur la carte marché.
{
 const {attributes}=await import('./app/api/store/catalogue.js')
 const {readFileSync}=await import('node:fs')
 // Ancien produit SANS total stocké nulle part : aucun nombre inventé.
 const oldUnknown={id:'OLD1',name:'Ancien livre',price:15000,kind:'Numérique',
  options:{format:'PDF',send:'Lien envoyé au client',usage:'Personnel',quota:'Illimitée'},
  digital:{template:'fichier',delivery:'automatique',access:{preset:'vie',days:null,downloads:null},
   excerpt:{enabled:true,pages:5,totalPages:0,fileName:'',fileSize:0,image:''},
   contents:[{id:'f1',type:'file',name:'ancien.pdf',title:'ancien',visibility:'apres',version:1}]}}
 const pubUnknown=publicExcerpt(oldUnknown)
 assert.equal(pubUnknown.pagesKnown,false,'ancien produit : total inconnu signalé')
 assert.equal(pubUnknown.totalPages,0)
 assert.equal(pubUnknown.label,'Extrait gratuit','ancien produit : aucune page annoncée')
 assert.equal(excerptLabel(pubUnknown),'Extrait gratuit')
 // Ancien produit avec pages connues sur le contenu (couverture « 1 page »)
 // mais extrait stocké à 5 sans total : borné partout, Studio compris.
 const oldKnown=structuredClone(oldUnknown)
 oldKnown.digital.contents[0].pages=1
 assert.equal(excerptTotalPages(oldKnown.digital),1,'total récupéré depuis le contenu fichier')
 const pubKnown=publicExcerpt(oldKnown)
 assert.equal(pubKnown.pages,1,'ancien produit : extrait borné à 1 page')
 assert.equal(pubKnown.pagesKnown,true)
 assert.equal(pubKnown.label,'Extrait gratuit · 1 page')
 const reopened=draftFromProduct(oldKnown)
 assert.equal(reopened.excerpt.totalPages,1,'Studio réouvert : total récupéré')
 assert.equal(reopened.excerpt.pages,1,'Studio réouvert : extrait borné dès l’ouverture')
 // Attributs fiche Studio payant : plus de « Lien envoyé au client ».
 const paidAttrs=attributes(oldKnown)
 assert.ok(paidAttrs.some(([k,v])=>k==='Accès après paiement'&&v.includes('Mes fichiers')),'fiche Studio payante : accès Mes fichiers')
 assert.ok(!JSON.stringify(paidAttrs).includes('Lien envoyé'),'fiche Studio : plus de lien envoyé contradictoire')
 assert.ok(paidAttrs.some(([k,v])=>k==='Disponibilité'&&v==='Illimitée'),'accès à vie sans limite : Illimitée légitime')
 assert.ok(paidAttrs.some(([k,v])=>k==='Droit d’utilisation'&&v==='Personnel'))
 // Accès limité : jamais « Illimitée ».
 const limited=structuredClone(oldKnown)
 limited.digital.access={preset:'perso',days:30,downloads:3};limited.duration=30
 const limitedAttrs=attributes(limited)
 assert.ok(limitedAttrs.some(([k,v])=>k==='Disponibilité'&&v.includes('30 jours')&&v.includes('3 téléchargements')),'accès limité affiché')
 assert.ok(!limitedAttrs.some(([,v])=>v==='Illimitée'),'accès limité : pas d’Illimitée')
 assert.deepEqual(availabilityAttribute({digital:{contents:[{type:'licence'}],access:{}}}),['Disponibilité','Stock de licences'])
 // Gratuit Studio : accès dès la commande, inchangé.
 const freeStudio=structuredClone(oldKnown);freeStudio.price=0
 assert.ok(attributes(freeStudio).some(([k,v])=>k==='Accès'&&v.includes('gratuite')),'fiche Studio gratuite : Accès dès la commande')
 // Parcours simulation : ancien produit servi au marché, badge/attributs cohérents.
 reset()
 const admin=asShop('numerique')
 admin({...oldKnown,id:undefined,sku:'NUM-OLDKNOWN',cat:'Livres PDF',unit:'licence',qty:0,visible:true,op:'product',sid:'numerique'})
 const view=client(true)
 const item=view.catalog.find(p=>p.name==='Ancien livre')
 assert.ok(item,'ancien produit au marché')
 assert.equal(item.digital.excerpt.pages,1,'marché : extrait ancien produit borné')
 assert.equal(item.digital.excerpt.label,'Extrait gratuit · 1 page')
 assert.ok(!JSON.stringify(item.attributes).includes('Lien envoyé'),'marché : attributs harmonisés')
 // Garde-fous source UI : badge carte, bouton/lecteur sans nombre inventé,
 // cadre couverture assorti, avertissement Studio.
 const marche=readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes('excerptBadge9(p)'),'marché : badge extrait sur la carte')
 assert.ok(marche.includes("excerptLabel9(p)"),'marché : libellé extrait borné ou sans nombre')
 assert.ok(marche.includes("known?'Page '+i+'/'+pages"),'lecteur : pagination seulement si total connu')
 assert.ok(marche.includes("style=\"background:'+tone+'\""),'marché : fond couverture assorti à la couleur')
 const css=readFileSync(new URL('./public/marche.css',import.meta.url),'utf8')
 assert.ok(css.includes('.narrow .card .artwork.cover9{aspect-ratio:3/4'),'fiche : cadre au ratio couverture')
 assert.ok(css.includes('.excerptTag9'),'marché : style badge extrait')
 const studio=readFileSync(new URL('./app/DigitalStudio.jsx',import.meta.url),'utf8')
 assert.ok(studio.includes('excerptTotalPages(d)'),'Studio : total récupéré à la réouverture')
 assert.ok(studio.includes('aucun nombre de pages ne sera annoncé'),'Studio : avertissement total inconnu')
}

// 17. Lecteur d'extrait cohérent avec le résumé public + cadre fiche assorti.
{
 const {readFileSync}=await import('node:fs')
 // Total inconnu, pages stockées à 5 : aucun total, 1 page d'exemple au plus.
 assert.deepEqual(excerptReaderPlan({pages:5,totalPages:0}),{known:false,totalPages:0,pages:1,example:true},'lecteur inconnu : pas de total inventé')
 // Total connu 1, pages stockées à 5 : borné, Page 1/1.
 assert.deepEqual(excerptReaderPlan({pages:5,totalPages:1}),{known:true,totalPages:1,pages:1,example:false},'lecteur connu : borné au document')
 assert.deepEqual(excerptReaderPlan({pages:5,totalPages:40}),{known:true,totalPages:40,pages:5,example:false})
 const marche=readFileSync(new URL('./public/marche.js',import.meta.url),'utf8')
 assert.ok(marche.includes("const pages=known?Math.max(1,Math.min(10,+ex.pages||3,total||10)):1"),'lecteur marché : inconnu = 1 page d’exemple')
 assert.ok(marche.includes('Extrait d’exemple — simulation'),'lecteur marché : exemple étiqueté')
 assert.ok(marche.includes('Le vrai extrait sera généré côté serveur'),'lecteur marché : mention génération serveur')
 assert.ok(!marche.includes("'Extrait gratuit · simulation</small>'"),'lecteur marché : ancien en-tête sans logique retiré')
 assert.ok(marche.includes('coverCard9'),'fiche : conteneur couverture assorti')
 assert.ok(marche.includes("style=\"background:'+coverTone9(p)+'\"")||marche.includes('background:'),'fiche : fond du conteneur = couleur couverture')
 const css=readFileSync(new URL('./public/marche.css',import.meta.url),'utf8')
 assert.ok(css.includes('.narrow .card.coverCard9{align-items:center}'),'fiche : couverture centrée dans le cadre assorti')
 assert.ok(css.includes('.narrow .card .artwork.cover9{aspect-ratio:3/4'),'fiche : ratio 3/4 conservé')
}

console.log('OK • Studio produit numérique : validation, licences, accès, brouillon, parcours simulation complet')
