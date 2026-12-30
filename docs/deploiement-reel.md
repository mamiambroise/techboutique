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

## Amorçage du Superadmin (après déploiement réel en accès contrôlé)

Uniquement quand le Worker réel `techboutique` sera déployé en accès
contrôlé (adresse temporaire ou domaine, pas encore public) et les
migrations appliquées. Détail dans `docs/comptes-techboutique.md` :

1. Définir `TECHBOUTIQUE_TOTP_KEY` (32 octets aléatoires en base64,
   chiffrement du secret TOTP au repos) puis
   `TECHBOUTIQUE_BOOTSTRAP_TOKEN` (valeur aléatoire longue)
   dans les réglages Cloudflare du Worker réel. Ces valeurs ne transitent
   jamais par le chat.
2. Appeler une fois `POST /api/auth` avec l'action
   `bootstrapSuperadmin`, l'en-tête `x-bootstrap-token`, et le nom,
   l'e-mail et le mot de passe choisis par Mpividy lui-même.
3. Retirer immédiatement la variable. L'amorçage se ferme de toute
   façon dès qu'un Superadmin existe.

Le mot de passe et le jeton ne transitent jamais par le chat.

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
