// Sas d'ouverture Superadmin (simulation, aperçu uniquement).
//
// Quatrième passe après trois corrections insuffisantes dans le vrai
// navigateur (écran blanc « This page couldn't load » à chaque
// ouverture ?demo=superadmin avec anciennes données, alors que le
// sélecteur et les boutiques fonctionnent). Le point commun des
// échecs : React et tout le bundle de gestion se chargeaient avant
// le moindre contrôle des données locales, donc aucun message ne
// pouvait s'afficher si le navigateur mourait pendant le parse ou
// le premier rendu.
//
// Ici, le Worker sert une page légère autonome (aucun bundle, aucun
// asset externe) AVANT l'application :
// - ?demo=superadmin&diagnostic=1 : inventaire des clés locales de
//   simulation avec leur taille (longueur seulement, aucun parse),
//   puis réparation étape par étape avec journal visible.
// - ?demo=superadmin : même sas en mode automatique, progression
//   visible, puis redirection vers ?demo=superadmin&pret=1 qui
//   charge l'application avec des données bornées.
// Une clé énorme ou illisible est mise de côté sous une clé
// d'archive datée (tb.archive.<date>.<clé>) et régénérée proprement
// par l'application ; les produits TEST et commandes d'essai sont
// préservés quand la clé est lisible (allègement plutôt qu'archive).
// Actif uniquement quand TECHBOUTIQUE_PREVIEW_DEMO=1 : le Worker
// réel n'est jamais concerné.

export const BOOT_VERSION = 'diag2'
export const MAX_PARSE_CHARS = 2500000
export const HARD_CHARS = 4000000

// Réparation bornée, étape par étape. Fonction autonome (aucune
// référence externe), conservée en CHAÎNE VERBATIM et insérée telle
// quelle dans la page sas. Ne jamais revenir à
// repairSimStorage.toString() : le Worker est re-bundlé par
// Wrangler/esbuild avec keepNames, la fonction sérialisée appelle
// alors l'helper __name, absent de la page sas, et la réparation
// meurt avant le premier inventaire (« __name is not defined »,
// vu dans le vrai navigateur). Le contenu d'une chaîne n'est
// jamais transformé par le bundler. String.raw préserve les
// antislashs des expressions régulières. Les tests automatisés
// évaluent cette même chaîne en Node (jamais dans le Worker, où
// la génération de code depuis une chaîne est interdite).
// storage : interface localStorage (getItem/setItem/removeItem,
// key(i)/length ou Object.keys). log(message) : journal visible.
// tick() : laisse le navigateur peindre entre deux étapes.
export const repairSimStorageSource = String.raw`
async function repairSimStorage(storage, log, tick) {
  const CAT = 'tb.shops.v9', ORD = 'tb.sim.orders.v1'
  const MAX = 2500000, HARD = 4000000, DRAFT_MAX = 400000
  const report = { archived: [], removed: [], slimmed: [], preserved: { testProducts: 0, orders: 0 }, sizes: {} }
  const say = m => { try { log(m) } catch {} }
  const pause = async () => { try { await tick() } catch {} }
  const ko = n => Math.round(n / 102.4) / 10 + ' Ko'
  const keysOf = () => {
    const out = []
    try {
      if (typeof storage.key === 'function' && typeof storage.length === 'number') {
        for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k) out.push(k) }
      } else out.push(...Object.keys(storage))
    } catch {}
    return out.filter(k => k.startsWith('tb.'))
  }
  const sizeOf = k => { try { const v = storage.getItem(k); return v == null ? null : v.length } catch { return null } }
  const inventory = label => {
    const rows = keysOf().map(k => [k, sizeOf(k)]).filter(([, n]) => n != null)
      .sort((a, b) => b[1] - a[1])
    report.sizes = Object.fromEntries(rows)
    say(label + ' : ' + rows.length + ' clé(s) de simulation, total ' +
      ko(rows.reduce((n, [, s]) => n + s, 0)) + ' (caractères stockés).')
    for (const [k, n] of rows) say('• ' + k + ' — ' + n.toLocaleString('fr-FR') + ' caractères (' + ko(n) + ')')
    return rows
  }
  const archive = (key, value, reason) => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
    const name = 'tb.archive.' + stamp + '.' + key
    const tryPut = () => { try { storage.setItem(name, value); return storage.getItem(name)?.length === value.length } catch { return false } }
    let ok = tryPut()
    if (!ok) {
      // Quota plein : libérer d'abord brouillons et anciennes archives,
      // puis réessayer une fois. Jamais de boucle.
      for (const k of keysOf())
        if (k.startsWith('tb.archive.') || /Draft\.|tb\.pending\.|tb\.demoBag9/.test(k))
          try { storage.removeItem(k) } catch {}
      ok = tryPut()
    }
    if (ok) {
      try { storage.removeItem(key) } catch {}
      report.archived.push(name)
      say('Clé mise de côté : ' + key + ' → ' + name + ' (' + reason + '). Elle sera régénérée proprement ; l’archive reste dans ce navigateur.')
      return name
    }
    // Archive impossible (quota) : retirer quand même la clé fautive,
    // sinon l'ouverture reste bloquée. Dit honnêtement à l'écran.
    try { storage.removeItem(key) } catch {}
    report.removed.push(key)
    say('Archive impossible (stockage plein) : ' + key + ' retirée sans copie (' + reason + '). Données de simulation seulement, aucun compte réel.')
    return null
  }
  const countPreserved = d => {
    let test = 0, orders = 0
    for (const s of Array.isArray(d?.shops) ? d.shops : []) {
      for (const p of Array.isArray(s?.products) ? s.products : [])
        if (/TEST/i.test(String(p?.name || '')) || /^(TZ|REF|RENT|RESTO)-/.test(String(p?.sku || ''))) test++
      orders += Array.isArray(s?.orders) ? s.orders.length : 0
    }
    return { test, orders }
  }
  const cap = (list, n) => Array.isArray(list) && list.length > n ? list.slice(0, n) : list
  const slimCatalog = d => {
    if (Array.isArray(d.seen)) d.seen = d.seen.slice(-1000)
    const o = d.office
    if (o && typeof o === 'object') {
      o.audit = cap(o.audit, 1200); o.history = cap(o.history, 1000)
      o.notes = cap(o.notes, 300); o.promos = cap(o.promos, 300)
      o.bills = cap(o.bills, 1000); o.payments = cap(o.payments, 1000)
      o.ads = cap(o.ads, 500)
      if (Array.isArray(o.tickets)) o.tickets = cap(o.tickets, 500).map(t =>
        t && Array.isArray(t.messages) && t.messages.length > 50
          ? { ...t, messages: t.messages.slice(-50) } : t)
      // Anciennes sauvegardes embarquées : métadonnées seulement,
      // le contenu (parfois énorme) ne sert pas à l'ouverture.
      if (Array.isArray(o.copies)) o.copies = cap(o.copies, 20).map(c =>
        c && c.snap && c.snap.v !== 4 ? { ...c, snap: undefined } : c)
    }
    if (Array.isArray(d.requests)) d.requests = cap(d.requests, 1000)
    for (const s of Array.isArray(d.shops) ? d.shops : []) {
      if (!s || typeof s !== 'object') continue
      s.log = cap(s.log, 2000); s.audit = cap(s.audit, 1000)
      const b = s.biz
      if (b && typeof b === 'object' && Array.isArray(b.inbox)) b.inbox = cap(b.inbox, 1000)
      for (const p of Array.isArray(s.products) ? s.products : []) {
        for (const z of [p?.mode, p?.techzone, p?.location, p?.resto])
          if (z && Array.isArray(z.photos))
            z.photos = z.photos.filter(x => typeof x === 'string' &&
              !x.startsWith('data:image/svg') && x.length <= 90000)
        if (p?.digital) {
          if (typeof p.digital.coverImage === 'string' && p.digital.coverImage.length > 90000) p.digital.coverImage = ''
          if (p.digital.excerpt && typeof p.digital.excerpt.image === 'string' &&
              p.digital.excerpt.image.length > 90000) p.digital.excerpt.image = ''
        }
      }
    }
    return d
  }
  const slimOrders = d => {
    if (Array.isArray(d.seen)) d.seen = d.seen.slice(-1000)
    if (Array.isArray(d.requests)) d.requests = cap(d.requests, 1000)
    for (const v of Object.values(d.shops && typeof d.shops === 'object' ? d.shops : {}))
      if (v && Array.isArray(v.inbox)) v.inbox = cap(v.inbox, 1000)
    return d
  }
  // Commandes embarquées dans le catalogue (ancien format) : les
  // extraire vers la clé dédiée si elle est absente, avant tout
  // allègement, pour ne perdre aucune commande d'essai.
  const extractEmbeddedOrders = d => {
    if (sizeOf(ORD) != null) return false
    const shops = {}; let found = false
    for (const s of Array.isArray(d.shops) ? d.shops : []) {
      const b = s?.biz || {}
      const entry = { orders: s?.orders || [], subscriptions: b.subscriptions || [],
        installs: b.installs || [], inbox: b.inbox || [], rentals: b.rentals || [] }
      if (entry.orders.length || entry.subscriptions.length || entry.installs.length ||
          entry.inbox.length || entry.rentals.length) found = true
      shops[s.id] = entry
    }
    if (!found) return false
    try {
      storage.setItem(ORD, JSON.stringify({ v: 1, rev: d.rev || 0,
        simVersion: d.simVersion || 9, shops, buyers: d.buyers || [],
        requests: d.requests || [], seen: d.seen || [] }))
      say('Commandes d’essai extraites du catalogue vers ' + ORD + ' (préservées).')
      return true
    } catch { return false }
  }
  const processKey = async (key, kind) => {
    const size = sizeOf(key)
    if (size == null) { say(key + ' : absente, rien à réparer.'); return }
    await pause()
    if (size > HARD) {
      say(key + ' : ' + ko(size) + ', trop grosse pour être lue sans risque. Mise de côté sans lecture.')
      archive(key, storage.getItem(key), 'clé énorme, non lue')
      return
    }
    let parsed
    try { parsed = JSON.parse(storage.getItem(key)) }
    catch { archive(key, storage.getItem(key), 'contenu illisible'); return }
    await pause()
    const valid = kind === 'catalog'
      ? parsed && Array.isArray(parsed.shops)
      : parsed && parsed.shops && typeof parsed.shops === 'object' && !Array.isArray(parsed.shops)
    if (!valid) { archive(key, storage.getItem(key), 'forme inattendue'); return }
    if (kind === 'catalog') {
      const kept = countPreserved(parsed)
      report.preserved.testProducts += kept.test
      report.preserved.orders += kept.orders
      extractEmbeddedOrders(parsed)
      // Le catalogue régénérable ne transporte plus les commandes :
      // elles vivent dans la clé dédiée.
      if (sizeOf(ORD) != null)
        for (const s of parsed.shops) {
          if (s && typeof s === 'object') {
            s.orders = []
            if (s.biz && typeof s.biz === 'object') {
              s.biz.subscriptions = []; s.biz.installs = []
              s.biz.inbox = []; s.biz.rentals = []
            }
          }
        }
      slimCatalog(parsed)
    } else {
      let orders = 0
      for (const v of Object.values(parsed.shops)) orders += Array.isArray(v?.orders) ? v.orders.length : 0
      report.preserved.orders = Math.max(report.preserved.orders, orders)
      slimOrders(parsed)
    }
    await pause()
    const json = JSON.stringify(parsed)
    if (json.length > MAX) {
      say(key + ' : encore ' + ko(json.length) + ' après allègement. Mise de côté.')
      archive(key, storage.getItem(key), 'trop grosse après allègement')
      return
    }
    if (json.length < size * 0.98) {
      try {
        storage.setItem(key, json)
        report.slimmed.push(key)
        say(key + ' : allégée de ' + ko(size) + ' à ' + ko(json.length) + ', produits TEST et commandes préservés.')
      } catch { archive(key, storage.getItem(key), 'réécriture impossible') }
    } else say(key + ' : lisible et bornée (' + ko(size) + '), conservée telle quelle.')
  }

  inventory('Inventaire avant réparation (tailles seulement, aucun contenu lu)')
  await pause()
  await processKey(CAT, 'catalog')
  await pause()
  await processKey(ORD, 'orders')
  await pause()
  // Brouillons et paniers d'essai énormes : régénérables, mis de côté.
  for (const k of keysOf()) {
    if (!/Draft\.|tb\.pending\.|tb\.demoBag9/.test(k)) continue
    const n = sizeOf(k)
    if (n != null && n > DRAFT_MAX) archive(k, storage.getItem(k), 'brouillon énorme')
  }
  await pause()
  inventory('Inventaire après réparation')
  say('Préservé quand lisible : ' + report.preserved.testProducts +
    ' produit(s) TEST/utilisateur, ' + report.preserved.orders + ' commande(s) d’essai.')
  if (report.archived.length)
    say('Clé(s) archivée(s) : ' + report.archived.join(', ') +
      '. L’application régénérera des données de démonstration propres.')
  return report
}
`

export function bootPage(diagnostic) {
  const title = diagnostic
    ? 'Diagnostic Superadmin (simulation)'
    : 'Ouverture du Superadmin (simulation)'
  const intro = diagnostic
    ? 'Cette page légère s’affiche avant tout chargement de l’application. Elle liste d’abord la taille des données locales de simulation, sans les lire, puis les répare étape par étape.'
    : 'Préparation des données locales de simulation, étape par étape, avant l’ouverture de l’espace Superadmin.'
  // Le script est autonome : aucun asset externe, aucun parse avant
  // le premier affichage (démarrage après deux frames peintes).
  const script = `
${repairSimStorageSource}
const diagnostic=${diagnostic ? 'true' : 'false'};
const logEl=document.getElementById('log'),bar=document.getElementById('bar'),
  statusEl=document.getElementById('status'),openEl=document.getElementById('open');
let steps=0;
const log=m=>{steps++;const li=document.createElement('li');li.textContent=m;
  logEl.appendChild(li);bar.style.width=Math.min(95,steps*7)+'%';
  li.scrollIntoView({block:'nearest'})};
const tick=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));
const openUrl='/?demo=superadmin&pret=1&v=${BOOT_VERSION}';
openEl.href=openUrl;
async function run(){
  await tick();await tick();
  let report=null,error=null;
  try{report=await repairSimStorage(localStorage,log,tick)}
  catch(e){error=e}
  bar.style.width='100%';
  openEl.hidden=false;
  if(error){
    const message='Réparation interrompue : '+((error&&error.message)||error)+
      '. Aucune donnée réelle touchée. Ouvrez le Superadmin, ou rechargez cette page pour réessayer.';
    log(message);
    statusEl.textContent=message;
    return;
  }
  const touched=report.archived.length||report.removed.length;
  statusEl.textContent=touched
    ?'Réparation terminée. Une clé a été mise de côté ou retirée (voir journal) : ouvrez le Superadmin quand vous êtes prêt.'
    :'Réparation terminée, données bornées. '+(diagnostic?'Ouvrez le Superadmin quand vous êtes prêt.':'Ouverture du Superadmin…');
  if(!diagnostic&&!touched)setTimeout(()=>location.replace(openUrl),700);
}
run();
`
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} — TECHBOUTIQUE</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;padding:20px;background:#f6f7f9;color:#16233a}
main{max-width:640px;margin:0 auto;background:#fff;border:1px solid #dde3ec;border-radius:16px;padding:20px}
h1{font-size:20px;margin:0 0 8px}p{line-height:1.5}
.track{height:10px;background:#e6ebf2;border-radius:99px;overflow:hidden;margin:16px 0}
#bar{height:100%;width:4%;background:#0b6e4f;transition:width .3s}
#log{line-height:1.55;padding-left:20px;word-break:break-word}
a.btn{display:inline-block;background:#0b6e4f;color:#fff;text-decoration:none;
  padding:12px 18px;border-radius:12px;font-weight:600;margin-top:12px}
a.alt{color:#0b6e4f}
small{color:#5a6a82}
</style></head><body><main>
<h1>${title}</h1>
<p>${intro}</p>
<p><small>Simulation uniquement : données fictives de ce navigateur, aucun compte réel, aucune API appelée.</small></p>
<div class="track"><div id="bar"></div></div>
<p id="status">Inventaire des données locales…</p>
<ol id="log"></ol>
<a class="btn" id="open" href="/?demo=superadmin&pret=1&v=${BOOT_VERSION}" hidden>Ouvrir le Superadmin (simulation)</a>
<p><a class="alt" href="/?demo=admin">Choisir un autre compte de simulation</a> ·
<a class="alt" href="/marche?demo=1">Marché client Mialy</a></p>
</main>
<script>${script}</script>
</body></html>`
}

// Retourne la page sas si la requête vise l'entrée Superadmin de
// simulation pas encore préparée, sinon null (application normale).
export function superadminBoot(request, env) {
  const preview = env?.TECHBOUTIQUE_PREVIEW_DEMO
  if (!(preview === '1' || preview === 'true' || preview === true)) return null
  if (request.method !== 'GET') return null
  let url
  try { url = new URL(request.url) } catch { return null }
  if (url.pathname !== '/') return null
  if (url.searchParams.get('demo') !== 'superadmin') return null
  const diagnostic = url.searchParams.get('diagnostic') === '1'
  if (!diagnostic && url.searchParams.get('pret') === '1') return null
  return new Response(bootPage(diagnostic), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Jamais en cache : le nouveau code doit réellement arriver
      // dans le navigateur, même après les plantages précédents.
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'X-Techboutique-Boot': BOOT_VERSION,
    },
  })
}
