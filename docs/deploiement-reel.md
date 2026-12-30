# Déploiement réel TECHBOUTIQUE (préparation, pas encore ouvert)

État au 2026-12-30 : la base de données réelle existe, les migrations y
sont appliquées, la bascule de la gestion sur les comptes natifs est
construite et testée, et la configuration du Worker réel est prête dans
le dépôt — mais **rien de réel n'est déployé ni ouvert au public**.
L'aperçu public reste en simulation verrouillée. Ce document décrit ce
qui est prêt, la procédure guidée avec Mpividy, et ce qui bloque encore
l'ouverture.

## Base de données D1 créée

- Compte Cloudflare : `mamiambroise@gmail.com` (compte de Mpividy).
- Nom : `techboutique-db` — plan gratuit, **aucune carte demandée**.
- Database ID : `9f67d374-f7b7-4a2a-bda2-f1e7f28a8482`
  (identifiant public de la base, pas un secret).
- Région : Europe de l'Ouest. Créée le 2026-12-30 par Mpividy.
- **Migrations appliquées le 2026-12-30** dans la console D1 et
  vérifiées : 6 tables (`records`, `users`, `sessions`,
  `shop_memberships`, `password_resets`, `login_attempts`), plus la table
  interne Cloudflare `_cf_KV`. Aucune donnée, aucun compte pour l'instant.

## Deux déploiements, deux configurations

| | Aperçu (en ligne) | Réel (préparé, non déployé) |
|---|---|---|
| Fichier | `wrangler.apercu.jsonc` | `wrangler.production.jsonc` |
| Worker | `techboutique-apercu` | `techboutique` |
| Adresse | `techboutique-apercu.mamiambroise.workers.dev` | aucune par défaut (`workers_dev: false`) |
| Base D1 | aucune liaison | `DB` → `techboutique-db`, `migrations_dir: drizzle` |
| Verrouillage | `TECHBOUTIQUE_PREVIEW_DEMO=1` : toutes les `/api/*` en 403 | aucune variable de simulation |
| Données | fictives, locales au navigateur | réelles, une fois déployé |

Le nom `wrangler.production.jsonc` a été choisi plutôt que
`wrangler.jsonc` pour qu'aucun outil ne déploie le réel par défaut :
chaque déploiement doit nommer explicitement sa configuration
(`--config wrangler.apercu.jsonc` pour l'aperçu, comme aujourd'hui ;
`--config wrangler.production.jsonc` pour le réel, le jour venu).
Le build est le même (`npm run build`, sortie `dist/`).

Aucune liaison D1 n'a été ajoutée à `wrangler.apercu.jsonc` : les modes
démo n'en ont pas besoin, le verrouillage 403 suffit, et l'aperçu ne
doit jamais pouvoir toucher la base réelle.

Aucun secret dans ces configurations. Les secrets
(`TECHBOUTIQUE_BOOTSTRAP_TOKEN` temporaire, futur fournisseur e-mail,
Papi sandbox plus tard) se définissent uniquement dans les réglages
Cloudflare du Worker réel, jamais dans le code, jamais dans le chat.

## Migrations D1 (appliquées le 2026-12-30)

Procédure suivie avec Mpividy, écran par écran, dans son tableau de bord
Cloudflare, sans jeton API ni mot de passe dans le chat. Elle reste
documentée ci-dessous pour une éventuelle nouvelle base ; le SQL est
idempotent (`IF NOT EXISTS`).

1. Cloudflare → **Workers & Pages → D1 → `techboutique-db` → Console**.
2. Coller tout le **BLOC 1** de
   `docs/migrations-d1-a-appliquer.sql`, exécuter.
   Ce bloc reprend dans l'ordre `drizzle/0000_zippy_night_thrasher.sql`
   (table `records`, qui porte le JSON `pilot`) puis
   `drizzle/0001_comptes_techboutique.sql` (tables `users`, `sessions`,
   `shop_memberships`, `password_resets`, `login_attempts`), avec
   `IF NOT EXISTS` partout : ré-exécutable sans erreur.
3. Coller la requête du **BLOC 2** du même fichier, exécuter.
   Résultat attendu : exactement 6 tables —
   `login_attempts`, `password_resets`, `records`, `sessions`,
   `shop_memberships`, `users`.
4. Noter la date d'application ici même, dans ce document.

Base vérifiée le 2026-12-30 : les 6 tables attendues sont présentes.
Aucun compte réel n'existe encore : l'amorçage Superadmin se fera après
le déploiement réel en accès contrôlé.

## Déploiement réel contrôlé et amorçage du Superadmin (guidé, sur téléphone)

Aucun appel API manuel, aucun secret dans le chat : la page
`public/amorcage.html` (servie en `/amorcage.html`) génère les secrets
**localement dans le navigateur de Mpividy** (`crypto.getRandomValues`,
aucun envoi par le générateur, prouvé par `amorcage-test.mjs`) et
présente le formulaire de création du Superadmin. Sur l'aperçu de
simulation, la page s'affiche mais l'API répond 403 : aucun compte réel.

### Procédure écran par écran

1. **Créer le Worker réel depuis GitHub** : Cloudflare → Workers & Pages
   → Créer → connecter le dépôt `mamiambroise/techboutique`, branche
   `main`. Nom du Worker : `techboutique`. Commande de build :
   `npm run build`. Commande de déploiement :
   `npx wrangler deploy --config wrangler.production.jsonc`.
   Attention : ce Worker est distinct de `techboutique-apercu` ; ne pas
   toucher à l'aperçu. Si une carte ou un plan payant est demandé,
   s'arrêter.
2. **Activer temporairement l'adresse workers.dev** : Worker
   `techboutique` → Réglages → Domaines et routes → activer le
   sous-domaine `workers.dev`. La configuration du dépôt garde
   `workers_dev: false` : un redéploiement peut donc refermer l'adresse,
   ce qui est le comportement sûr par défaut. Noter l'adresse affichée
   (`techboutique.<compte>.workers.dev`), sans la publier.
3. **Générer les secrets** : ouvrir `https://<adresse temporaire>/amorcage.html`
   sur le téléphone. Étape A de la page : « Générer la clé TOTP »
   (32 octets, base64) puis « Générer le jeton d'amorçage » (valeur
   aléatoire longue), bouton Copier pour chacun.
4. **Coller les secrets dans Cloudflare** : Worker `techboutique` →
   Réglages → Variables et secrets → Ajouter, type « Secret » :
   `TECHBOUTIQUE_TOTP_KEY` = clé générée (permanente, chiffrement du
   secret TOTP), puis `TECHBOUTIQUE_BOOTSTRAP_TOKEN` = jeton généré
   (temporaire). Enregistrer/déployer si Cloudflare le demande, puis
   réactiver l'adresse workers.dev si le redéploiement l'a refermée.
5. **Créer le Superadmin** : revenir sur `/amorcage.html`, étape C :
   nom, e-mail, mot de passe choisi par Mpividy (+ confirmation),
   jeton d'amorçage collé. Toucher « Créer le compte Superadmin ».
   Succès attendu : « Superadmin créé. Retirez maintenant le jeton
   d'amorçage de Cloudflare. »
6. **Retirer immédiatement le jeton** : Réglages → Variables et secrets
   → supprimer `TECHBOUTIQUE_BOOTSTRAP_TOKEN`. Garder
   `TECHBOUTIQUE_TOTP_KEY`. L'amorçage est de toute façon fermé dès
   qu'un Superadmin existe (409), et refusé sans jeton serveur (403).
7. **Tester les trois rôles** sur l'adresse temporaire : Superadmin
   (plateforme, sans interne des boutiques), Admin boutique (créé par
   le Superadmin, sa boutique seulement), Client (inscription publique,
   marché, « Mes fichiers »). Ne pas annoncer l'adresse.
8. **Fermer ou protéger l'adresse temporaire** : une fois les tests
   finis, décider avec Mpividy : désactiver le sous-domaine workers.dev
   (Réglages → Domaines et routes) jusqu'au domaine définitif, ou le
   protéger par Cloudflare Access. Ne pas laisser l'adresse ouverte
   sans décision explicite.

### Risques de l'adresse temporaire et garde-fous

Pendant la fenêtre d'amorçage, `/api/auth` et `/api/store` du réel sont
joignables par qui connaît l'adresse. Risques et réponses :

- **Amorçage par un tiers** : impossible sans le jeton fort défini par
  Mpividy ; fermé définitivement après la première création ; jeton
  retiré aussitôt après.
- **Inscriptions publiques** : client uniquement, aucun rôle injectable ;
  blocage progressif des connexions échouées.
- **Gestion** : session native obligatoire, isolation entre boutiques
  vérifiée serveur, Superadmin sans accès à l'interne, en-têtes de
  l'ancien hébergement refusés, CSRF sur les écritures.
- **Exposition durable** : adresse non publiée, fenêtre courte, puis
  désactivation ou Cloudflare Access avant toute ouverture. Le marché
  réel ne doit pas être annoncé tant que e-mail, R2 et sauvegardes ne
  sont pas traités.

Le mot de passe, la clé TOTP et le jeton ne transitent jamais par le
chat, et l'assistant ne les voit pas : génération locale, copie directe
dans les réglages Cloudflare de Mpividy.

## Ce qui bloque encore l'ouverture publique

Ne pas déployer le Worker réel en public, ni retirer le verrouillage
de l'aperçu, tant que ces points ne sont pas traités :

1. ~~Migrations D1 appliquées~~ — fait et vérifié le 2026-12-30.
2. ~~Bascule gestion `/api/store` sur les comptes natifs~~ — faite et
   prouvée par `native-access-test.mjs` : correspondance boutique
   `pilot.id` = `shop_memberships.shop_id`, création de boutique et
   « Devenir boutique » validé écrivant l'appartenance Admin, isolation
   stricte entre boutiques, Superadmin sans accès à l'interne, TOTP
   raccordé aux sessions natives et secret chiffré AES-GCM dès que
   `TECHBOUTIQUE_TOTP_KEY` est définie. Reste le **déploiement réel en
   accès contrôlé** (adresse temporaire protégée, pas encore public),
   l'amorçage Superadmin par Mpividy, puis un test guidé des trois rôles
   sur le réel avant toute ouverture.
3. **E-mail** : aucun envoi réel pour l'instant (réinitialisation de
   mot de passe, vérification d'adresse, invitations). Choisir un
   fournisseur, brancher `sendResetEmail`, tester.
4. **R2 fichiers privés** : pas encore activé (peut demander un moyen
   de paiement enregistré même à 0 $ : expliquer à Mpividy avant toute
   saisie). Nécessaire pour les vrais fichiers numériques, couverture
   première page réelle et extraits générés côté serveur.
5. **Sauvegardes et restauration** D1 testées, puis domaine définitif
   éventuel et décision d'ouverture.

Papi reste en mode test/sandbox uniquement, aucun paiement réel, tant
que Mpividy n'a pas de compte marchand.
