# Comptes TECHBOUTIQUE natifs

Étape 1 de la phase serveur, validée par Mpividy le 2026-12-30.
Objectif : remplacer la dépendance aux en-têtes d'identité de l'ancien
hébergement Sites/ChatGPT (`oai-authenticated-user-*`, usurpables sur un
hébergement indépendant) par des comptes propres à TECHBOUTIQUE.

**État** : comptes natifs ET bascule de la gestion `/api/store` sur ces
comptes, construits et testés côté serveur. Les migrations sont appliquées
dans la vraie base D1 `techboutique-db` (2026-12-30, 6 tables vérifiées).
L'aperçu public reste en simulation (`TECHBOUTIQUE_PREVIEW_DEMO=1` :
toutes les `/api/*`, y compris `/api/auth`, répondent 403 ; aucun vrai
compte n'y est créé, aucune liaison D1). Le Worker réel
`wrangler.production.jsonc` n'est pas encore déployé : rien de réel n'est
ouvert au public.

## Modèle

- Identifiant : **e-mail + mot de passe**. Le téléphone est un champ de
  profil optionnel ; la connexion par SMS viendra plus tard (coût d'envoi
  à Madagascar, à décider avec Mpividy).
- Rôles plateforme (`users.platform_role`) : `client` et `superadmin`.
- Rôles boutique (`shop_memberships`, une ligne par boutique) :
  `Admin boutique`, `Revendeur`, `Stagiaire`, `Vendeuse`, `Caissier`,
  `Responsable de vente`, `Responsable boutique`, `Comptable`.
  L'isolation entre boutiques est vérifiée côté serveur à chaque action :
  un Admin boutique ne peut créer un employé que dans sa propre boutique.
  Le Superadmin n'a aucune appartenance boutique : il ne voit ni produits,
  ni fichiers privés, ni messages commerciaux, ni données internes.
- Statuts : `actif`, `invité` (compte créé par invitation, sans mot de
  passe utilisable tant que le jeton n'est pas consommé), `suspendu`
  (prévu au schéma).
- Schéma D1 versionné : `drizzle/0001_comptes_techboutique.sql`
  (tables `users`, `sessions`, `shop_memberships`, `password_resets`,
  `login_attempts`), séparé du JSON `pilot`. Miroir Drizzle dans
  `db/schema.ts`.

## Qui crée qui

- **Inscription publique** (`/compte.html`) : compte **client** uniquement.
  Tout rôle injecté dans la demande est ignoré.
- **Premier Superadmin** : amorçage sécurisé, une seule fois (voir plus bas).
  Jamais par inscription publique.
- **Admin boutique** : créé par le Superadmin (`createShopAdmin`), ou à
  terme via « Devenir boutique » validé par la plateforme. Si la personne
  n'a pas encore de compte, elle reçoit un jeton d'invitation à usage
  unique (7 jours) remis une seule fois au créateur pour transmission ;
  elle définit elle-même son mot de passe.
- **Employés** : créés/invités par l'Admin de leur boutique uniquement
  (`createEmployee`), même mécanisme d'invitation.

## Sécurité

- Mots de passe : **PBKDF2-SHA256** via WebCrypto (adapté à Workers),
  sel unique de 16 octets, **210 000 itérations** (compromis entre le
  budget CPU des Workers et la robustesse ; à relever quand le plan le
  permet), comparaison à temps constant. Politique en français : au moins
  10 caractères, une lettre et un chiffre, pas l'adresse e-mail dedans.
- Sessions : jeton opaque aléatoire de 32 octets, seul son **SHA-256**
  est stocké ; cookie `__Host-tb-session` **HttpOnly, Secure,
  SameSite=Lax**, expiration **14 jours**, révocation par session
  (déconnexion) ou pour tous les appareils, rotation à la connexion et
  au changement de mot de passe (les autres appareils sont déconnectés).
- CSRF : double envoi (cookie `tb-csrf` + en-tête `x-csrf-token`) et
  contrôle d'origine sur toutes les actions authentifiées.
- Tentatives de connexion : blocage progressif par compte **et** par IP
  (5 échecs → 15 minutes, puis doublement jusqu'à 4 heures). Messages
  génériques : « E-mail ou mot de passe incorrect », identique que
  l'e-mail existe ou non.
- Réinitialisation : jeton à **usage unique**, expirant (2 heures),
  stocké haché ; la demande répond toujours le même message générique.
  **Aucun e-mail n'est envoyé pour l'instant et aucun envoi n'est simulé** :
  le point d'accroche est `options.sendResetEmail` dans
  `app/api/store/native-auth.js`, à brancher sur un fournisseur d'e-mail
  à l'étape suivante. La vérification d'adresse e-mail viendra avec.
- TOTP / appareils de gestion (`app/api/store/second.js`) : raccordés aux
  sessions natives (état rattaché à l'identifiant du compte,
  `guard:native:<id>` ; le TOTP s'ajoute à la session, nouvel appareil
  verrouillé jusqu'au code). Secret **chiffré au repos en AES-GCM** dès que
  la clé serveur `TECHBOUTIQUE_TOTP_KEY` (32 octets en base64, réglages
  Cloudflare uniquement) est définie ; un secret historique en clair est
  chiffré à la première écriture suivante. Sans clé, l'ancien comportement
  en clair subsiste pour l'ancien hébergement : le déploiement réel doit
  définir la clé avant d'activer le TOTP. Un secret chiffré illisible
  (clé absente ou changée) bloque proprement, sans contournement.

## API (`/api/auth`)

- `GET` : session courante (`{user: null}` ou identité, rôles, boutiques).
- `POST {action: "register"}` : inscription client.
- `POST {action: "login"}` / `"logout"` / `"logoutAll"`.
- `POST {action: "changePassword"}` : mot de passe actuel exigé.
- `POST {action: "resetRequest"}` / `"resetConfirm"` : réinitialisation
  et acceptation d'invitation.
- `POST {action: "bootstrapSuperadmin"}` : amorçage (en-tête
  `x-bootstrap-token`), fermé dès qu'un Superadmin existe.
- `POST {action: "createShopAdmin"}` : Superadmin uniquement.
- `POST {action: "createEmployee"}` : Admin de la boutique uniquement.
- Sans base D1 branchée : `503` explicite, aucune fausse réussite.

Interface : `public/compte.html` (français, mobile d'abord), liée depuis
le marché et la porte de gestion. En aperçu simulation, elle affiche
clairement qu'aucun vrai compte n'est créé.

## Amorçage du premier Superadmin

1. Brancher D1 et appliquer les migrations (voir ci-dessous).
2. Définir la variable serveur `TECHBOUTIQUE_BOOTSTRAP_TOKEN` avec une
   valeur aléatoire longue, dans les réglages Cloudflare (jamais dans le
   code, jamais dans le chat).
3. Appeler une fois `POST /api/auth` avec l'action `bootstrapSuperadmin`,
   l'en-tête `x-bootstrap-token`, le nom, l'e-mail et le mot de passe
   choisis par Mpividy lui-même.
4. **Retirer immédiatement la variable** `TECHBOUTIQUE_BOOTSTRAP_TOKEN`.
   De toute façon, l'amorçage se ferme dès qu'un Superadmin existe.

## Variables serveur (noms seulement)

- `TECHBOUTIQUE_BOOTSTRAP_TOKEN` : amorçage du premier Superadmin, temporaire.
- `TECHBOUTIQUE_TRUST_LEGACY_HEADERS` : `1` uniquement sur l'ancien
  hébergement Sites, derrière sa passerelle de confiance. **Désactivée par
  défaut** : partout ailleurs, les en-têtes `oai-*` sont ignorés, donc
  inusurpables.
- `TECHBOUTIQUE_PREVIEW_DEMO` : verrouillage simulation de l'aperçu.
- `TECHBOUTIQUE_TOTP_KEY` : clé AES-GCM (32 octets, base64) chiffrant le
  secret TOTP au repos. À définir dans les réglages Cloudflare du Worker
  réel avant le premier déploiement contrôlé, et à conserver précieusement
  (la perdre rend les secrets TOTP illisibles : réinitialisation par la
  plateforme nécessaire).
- `TECHBOUTIQUE_OWNER_EMAIL`, `TECHZONE_INITIAL_ADMIN` : existantes
  (ancien modèle, ancien hébergement uniquement).
- `TECHBOUTIQUE_AUTH_DEV_RETURN_RESET` : développement/tests uniquement,
  renvoie le jeton de réinitialisation dans la réponse. **Jamais en
  production.**

## Bascule gestion sur les comptes natifs (faite, testée)

- **Correspondance boutiques** : l'identifiant stable d'une boutique est
  son `id` dans le JSON `pilot` ; c'est exactement le `shop_id` de
  `shop_memberships`. Aucun second identifiant.
- **Autorisation `/api/store` par session native**
  (`app/api/store/native-access.js`) : Superadmin = vue plateforme
  métadonnées seulement (`shops: []`, jamais produits, fichiers, messages
  ni gestion interne) ; Admin/employé = uniquement la boutique de
  l'appartenance active, choisie dans l'interface (sélecteur si plusieurs
  boutiques) et **vérifiée serveur à chaque requête** (`?shop=` et `sid`
  forgés refusés) ; client sans appartenance = aucune gestion. Le rôle
  vient de `shop_memberships`, pas de la liste `members` du pilot.
  Écritures natives protégées par CSRF double envoi + origine, comme
  `/api/auth`.
- **Création de boutique par le Superadmin** et **« Devenir boutique »
  validé** écrivent la boutique dans le pilot ET l'appartenance Admin dans
  `shop_memberships`. Les appartenances sont écrites **avant** la
  persistance du pilot : si elles échouent, rien n'est persisté ; si le
  pilot échoue ensuite, l'appartenance orpheline est inerte (boutique
  absente du pilot = aucun accès) et la ré-exécution est idempotente.
  Même synchronisation pour désignation/remplacement d'Admin, acceptation
  et personnel (création, changement de rôle, retrait, suspension).
  L'Admin invité sans compte reçoit un jeton d'invitation à usage unique
  (7 jours), remis une seule fois au créateur dans la réponse de gestion
  pour transmission ; aucun e-mail n'est envoyé pour l'instant.
- **Ancien hébergement** : avec `TECHBOUTIQUE_TRUST_LEGACY_HEADERS=1`
  (passerelle Sites uniquement), l'ancien modèle continue de fonctionner
  (tests d'intégration inchangés). Par défaut, seuls les comptes natifs
  ouvrent la gestion ; un en-tête `oai-*` forgé est refusé (testé).
- **Retour arrière** : redéployer le commit précédent, ou réactiver
  temporairement `TECHBOUTIQUE_TRUST_LEGACY_HEADERS=1` sur l'ancien
  hébergement. Les appartenances natives déjà écrites restent inertes
  sans session native ; aucune donnée pilot n'est détruite par la bascule.
- Prouvé par `native-access-test.mjs` (dans `npm test`) : Superadmin sans
  interne, création boutique + Admin, isolation lecture/écriture entre
  boutiques, employé limité à son rôle, client refusé, en-têtes forgés
  refusés, « Devenir boutique » validé, TOTP natif chiffré et nouvel
  appareil verrouillé, sessions expirée/révoquée refusées.

## Limites honnêtes

- D1 réel créé et migrations appliquées, mais le Worker réel n'est pas
  déployé et aucun compte réel n'existe encore (amorçage Superadmin à
  faire en accès contrôlé). R2 non activé : pas encore de vrais fichiers
  privés.
- Pas d'envoi d'e-mail ni de SMS, pas de vérification d'adresse ; les
  invitations se transmettent manuellement par le créateur.
- Le secret TOTP n'est chiffré au repos que si `TECHBOUTIQUE_TOTP_KEY`
  est définie sur le Worker réel.
- PBKDF2 à 210 000 itérations : en dessous des recommandations les plus
  récentes, choix assumé pour le budget CPU Workers gratuit ; à relever
  ou remplacer (scrypt/argon2 via service dédié) si le plan évolue.
