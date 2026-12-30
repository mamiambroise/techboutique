# Aperçu TECHBOUTIQUE sur Cloudflare Workers (gratuit, simulation uniquement)

But : voir et tester TECHBOUTIQUE directement sur téléphone, dans les rôles
Admin boutique et Client, avec des données fictives, pendant le développement.

> **Avertissement simulation uniquement.** L'authentification actuelle fait
> confiance aux en-têtes d'identité `oai-authenticated-*` fournis par
> l'ancien hébergement (Sites/ChatGPT). Sur Cloudflare public, n'importe quel
> visiteur pourrait forger ces en-têtes. L'aperçu est donc verrouillé par la
> variable `TECHBOUTIQUE_PREVIEW_DEMO=1` : toutes les routes `/api/*` réelles
> répondent 403, seules les pages et les modes démo (données fictives locales
> au navigateur) fonctionnent. Aucune donnée réelle, aucun paiement réel.
> Ne jamais retirer cette variable sur un déploiement public tant que
> l'authentification TECHBOUTIQUE native n'existe pas. La vue Superadmin réelle
> n'est donc pas exposée dans l'aperçu ; elle sera testable quand les comptes
> TECHBOUTIQUE propres remplaceront les en-têtes d'identité.

## Principe

- `npm run build` (Vinext + Vite) génère `dist/server/index.js` (le Worker)
  et `dist/client/` (les fichiers statiques, dont le marché public).
- Le déploiement utilise la configuration dédiée `wrangler.apercu.jsonc`
  (nom du Worker : `techboutique-apercu`), sans toucher à la configuration
  générée par le build (`dist/server/wrangler.json`, réservée à l'ancien
  hébergement et au lancement local `npm start`).
- Liaisons déclarées : D1 `DB` (base `techboutique-apercu`) et R2 `BUCKET`
  (bucket `techboutique-apercu`), comme le code l'attend. En mode simulation
  verrouillé, les API qui les utilisent sont refusées ; les ressources sont
  créées dès maintenant pour préparer l'étape suivante et vérifier le compte.
- Adresse attendue : `https://techboutique-apercu.<sous-domaine-du-compte>.workers.dev`
  (le sous-domaine est choisi à la première activation de Workers sur le compte).

## Prérequis

- Node.js `>=22.13.0`, dépendances installées (`npm ci`).
- Un compte Cloudflare gratuit, connecté à Wrangler soit par
  `npx wrangler login` (navigateur), soit par un jeton API limité
  (`CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`, jamais dans Git ni dans un chat).

## Procédure (première fois)

```sh
npm ci
npm test
npm run build

# 1. Créer la base D1, puis copier le database_id retourné dans
#    wrangler.apercu.jsonc (remplacer le placeholder 00000000-...)
npx wrangler d1 create techboutique-apercu

# 2. Créer le bucket R2
#    (l'activation de R2 peut demander un moyen de paiement enregistré,
#     même avec un usage à 0 $ dans les limites gratuites)
npx wrangler r2 bucket create techboutique-apercu

# 3. Appliquer le schéma D1 (table records)
npx wrangler d1 migrations apply techboutique-apercu --remote --config wrangler.apercu.jsonc

# 4. Déployer l'aperçu
npx wrangler deploy --config wrangler.apercu.jsonc
```

Wrangler affiche l'adresse `workers.dev` du déploiement.

## Redéployer après chaque étape de développement

```sh
npm test && npm run build && npx wrangler deploy --config wrangler.apercu.jsonc
```

## Liens de test par rôle

Remplacer `<adresse>` par l'adresse `workers.dev` obtenue :

- Choix du compte de simulation (4 admins de boutique fictifs) :
  `https://<adresse>/?demo=admin`
- Admin boutique Kanto Digital (produits numériques) :
  `https://<adresse>/?demo=admin&boutique=numerique`
- Admin Mada Location : `https://<adresse>/?demo=admin&boutique=location`
- Admin Maison Soa : `https://<adresse>/?demo=admin&boutique=mode`
- Admin TECHZONE : `https://<adresse>/?demo=admin&boutique=techzone`
- Client Mialy (marché, panier, commandes, Mes fichiers) :
  `https://<adresse>/marche?demo=1`
- Visiteur : `https://<adresse>/marche?demo=visitor`

Les données de simulation vivent dans le navigateur du téléphone ; chaque
appareil a sa propre copie, réinitialisable depuis l'écran de choix du compte.

Vérification du verrouillage (doit répondre 403) :

```sh
curl -i https://<adresse>/api/store -H "oai-authenticated-user-email: test@example.com"
```

## Variables

| Variable | Aperçu | Production future |
|---|---|---|
| `TECHBOUTIQUE_PREVIEW_DEMO` | `1` (obligatoire, dans `wrangler.apercu.jsonc`) | absente |
| `TECHBOUTIQUE_OWNER_EMAIL` | inutile en simulation | secret du serveur |
| `TECHZONE_INITIAL_ADMIN` | inutile en simulation | secret du serveur, si besoin |
| `PAPI_SANDBOX_*` | ne pas définir | sandbox uniquement, secrets du serveur |

Aucun secret dans Git. Les secrets se définissent avec
`npx wrangler secret put <NOM> --config wrangler.apercu.jsonc` le moment venu.

## Limites du plan gratuit (à revérifier chez Cloudflare)

- Workers Free : 100 000 requêtes/jour, 10 ms de CPU par requête ;
  les fichiers statiques ne comptent pas dans le quota. Quota atteint =
  requêtes en échec jusqu'au lendemain 00 h UTC, sans facture surprise.
- D1 Free : 5 millions de lignes lues/jour, 100 000 écrites/jour, 5 Go.
- R2 : 10 Go-mois gratuits/mois, transfert sortant gratuit ; l'activation
  peut exiger un moyen de paiement enregistré même à 0 $ d'usage.

## Questions ouvertes

- Si l'activation R2 exige une carte et que ce n'est pas souhaité pour
  l'instant : l'aperçu simulation peut être déployé sans le bucket (retirer
  `r2_buckets` de `wrangler.apercu.jsonc`), car les modes démo n'appellent
  aucune API et n'utilisent ni D1 ni R2. Les liaisons seront ajoutées quand
  les comptes TECHBOUTIQUE natifs permettront d'ouvrir les API réelles.
- Le passage en production réelle demandera : authentification TECHBOUTIQUE
  native (remplacement des en-têtes `oai-authenticated-*`), domaine propre
  (coût séparé), sauvegardes testées, puis retrait du verrouillage.
