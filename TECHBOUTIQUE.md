# TECHBOUTIQUE V5

Projet autonome, indépendant de Techzone Cloud. Interface React et Vinext, serveur Worker, stockage D1 et R2. Node 22.13 ou plus récent.

## Essai
Installer les dépendances avec `npm ci`, lancer `npm run dev` et ouvrir la racine avec `?demo=admin`. La démonstration utilise uniquement des articles fictifs en mémoire. Un rechargement remet la session à zéro.

## Exploitation
Le déploiement hébergé attend les liaisons DB et BUCKET. La passerelle doit authentifier les visiteurs et fournir les en-têtes d’identité de confiance. Ne jamais autoriser les en-têtes d’identité venant des clients sur un hébergement indépendant. Définir TECHBOUTIQUE_OWNER_EMAIL et, si nécessaire, TECHZONE_INITIAL_ADMIN comme secrets du serveur. Le premier compte accepte le rôle plateforme. Le second accepte sa désignation dans l’interface, puis configure sa double authentification. Le partage du site privé est indépendant de la désignation métier.

Le dépôt ne contient aucun mot de passe ou accès aux comptes. Ne pas partager les données de production dans Git. La version de transfert remplace le stock de départ par une fixture synthétique.

## Tests

- `node verification.mjs` vérifie les profils, le stock, le parcours plateforme et les contrôles TOTP.
- `node integration.mjs` teste la route privée avec stockage local simulé.
- `node retail-test.mjs` vérifie les droits, le kit, la caisse, les devis et les réceptions.
- `npm run build` compile le site.

## Limites du pilote

L’état commercial partagé occupe un enregistrement avec révision et plafond de 1,8 Mo. Prévoir la séparation des tables et la migration avant une exploitation à grande échelle. Les paiements sont enregistrés après contrôle externe. Les ventes utilisent le dépôt principal. Les accès Internet sont suivis manuellement sans provisionnement réseau. Les produits numériques, personnalisés, réservations, locations et recharges disposent d’un suivi de prestation. La livraison de licences et la gestion des calendriers restent à compléter. L’APK de caisse utilise un échange manuel de lots.

## Essai Papi isolé

La route /api/papi-test reste désactivée par défaut. Le test local se lance avec `node papi-test.mjs`. Les réponses de Papi, le stockage de fichiers et la base sont simulés en mémoire. La route ne traite aucune commande du marché. Elle n’envoie aucun e-mail.

Pour un futur essai en ligne, utiliser exclusivement une application Papi dont le tableau de bord indique Sandbox. L’environnement est défini sur l’application chez Papi. Vérifier ce réglage avant chaque campagne de tests. Le serveur lit les paramètres suivants dans la configuration privée du site.

- PAPI_SANDBOX_KEY et PAPI_SANDBOX_SIGNING_SECRET pour les secrets de cette application de test
- PAPI_SANDBOX_SHOP pour l’identifiant de boutique d’essai
- PAPI_SANDBOX_TESTER_ID pour l’identifiant de connexion du seul testeur autorisé
- PAPI_SANDBOX_ORIGIN pour l’origine HTTPS canonique, sans barre finale
- PAPI_SANDBOX_CONFIRMED avec la valeur yes une fois le mode sandbox confirmé

Après connexion du testeur, ouvrir la page d’essai, créer le lien et terminer le scénario sur le formulaire de test Papi. Le retour et les notifications signées déclenchent la consultation du statut. L’écriture conditionnelle de la commande débloque deux fichiers fictifs en une opération. Le test ne modifie aucune caisse, facture ou commande réelle. Retirer la confirmation pour désactiver la route.
