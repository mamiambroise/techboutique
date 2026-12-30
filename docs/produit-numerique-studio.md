# Studio produit numérique — phase 1 (simulation)

Validé par Mpividy le 2026-12-30. Phase 1 : simulation uniquement dans
l'aperçu Cloudflare, testable en Admin boutique Kanto Digital puis en
Client Mialy. Aucune API réelle ouverte, aucun D1/R2, aucun paiement réel.
Le verrouillage aperçu (`TECHBOUTIQUE_PREVIEW_DEMO=1`, `/api/*` en 403)
reste intact.

## Parcours

Le Studio remplace le parcours « Numérique » **en mode démo uniquement**.
En mode réel, l'ancien éditeur reste en place tant que le serveur ne sait
pas livrer ces contenus : on ne promet pas une livraison qui n'existe pas.

1. « Qu'est-ce que le client reçoit ? » — 5 modèles : Fichier à
   télécharger (modèle principal, recommandé : l'admin boutique
   téléverse ses fichiers électroniques — PDF, vidéo, Word…), Formation
   vidéo, Clé de licence, Accès par lien, Pack numérique. Le choix
   pré-remplit catégorie et contenus. Recommandation affichée : le
   téléversement direct dans TECHBOUTIQUE (fichier privé, accès
   contrôlé après paiement) est le plus sûr ; les liens externes sont
   pratiques mais partageables par le client.
2. Présentation (nom, catégorie, description, couverture) avec aperçu
   de la fiche client en direct.
3. Contenu livré : cartes fichier / vidéo / lien / licences /
   instructions, visibilité avant ou après paiement, niveau de
   protection honnête par type, jauge de stock de licences, import de
   clés en lot (une par ligne, doublons ignorés), politique de version.
   Fichiers : formats acceptés affichés (PDF, Word, Excel, PowerPoint,
   vidéo MP4, audio, images, ZIP…), sélection multiple par l'admin
   (simulation : nom, type détecté et taille seulement, aucun envoi
   réel), plusieurs fichiers par produit, ordre modifiable (monter /
   descendre). Liens typés avec protection affichée pour chacun :
   Google Drive, vidéo YouTube, vidéo Vimeo, lien direct de fichier,
   groupe/canal (Telegram, WhatsApp, Facebook), lien personnalisé ;
   type détecté automatiquement depuis l'URL, modifiable.
4. Prix et accès : prix en ariary ou gratuit 0 Ar, livraison
   automatique ou manuelle, préréglages d'accès (à vie, 30 jours,
   3 téléchargements, personnalisé durée/limite).
5. Aperçu client : fiche marché + « Mes fichiers » après paiement,
   lien vers le compte Client Mialy pour le test réel en simulation.
6. Vérification et publication : liste de contrôle automatique,
   indicateur « Prêt à publier x/5 », publication bloquée si livraison
   automatique sans contenu prêt, enregistrement en brouillon possible.

Brouillon automatique local (`localStorage`, clé `tb.studioDraft.<boutique>`,
repris après fermeture, effacé à la publication et à la remise à zéro
des simulations). Duplication d'un produit numérique sans les clés de
licence (jamais de clé dupliquée : la copie repart sans stock).

## Modèle de données

Logique pure dans `app/digital-studio.js`, sans dépendance navigateur ni
serveur, réutilisable en phase 2. Le produit porte un objet `digital` :

```json
{
  "template": "licence",
  "description": "…",
  "cover": "vert",
  "delivery": "automatique",
  "access": { "preset": "perso", "days": 365, "downloads": null },
  "versionPolicy": "nouvelle",
  "contentVersion": 1,
  "contents": [
    { "id": "…", "type": "licence", "title": "Licence Studio Pro",
      "visibility": "apres", "version": 1,
      "keys": [{ "code": "DEMO-…", "status": "disponible",
                 "orderId": null, "assignedAt": null }] },
    { "id": "…", "type": "instructions", "title": "Instructions",
      "visibility": "apres", "version": 1, "text": "…" }
  ]
}
```

Types de contenu : `file` (name, size), `video` / `link` (url, linkKind : drive, youtube, vimeo, direct, groupe, personnalise),
`licence` (keys[] avec statut disponible/attribuée), `instructions`
(text). Chaque contenu a une visibilité `avant` (aperçu public) ou
`apres` (après paiement). Le résumé public (`publicDigital`) n'expose
jamais de clé, d'URL ni d'instructions « après paiement ».

À la commande payée intégralement (ou gratuite 0 Ar), la simulation
crée des **grants** sur la commande (`order.digitalGrants`) : un par
contenu, avec accès figé (durée, limite), version du contenu et, pour
les licences, les clés attribuées. L'attribution est idempotente par
commande : un second passage ne réattribue ni ne redécrémente le stock.
Un acompte partiel ne crée aucun grant. Un remboursement masque les
grants côté client.

## Ce qui est simulation

- Données fictives locales au navigateur (`tb.shops.v9`), partagées
  entre l'Admin démo et le Client Mialy sur le même appareil.
- Aucun fichier téléversé : seuls le nom et la taille déclarée sont
  enregistrés ; le téléchargement client produit un fichier d'exemple.
- Licences fictives ou importées par le vendeur pour l'essai, stock
  porté par les clés elles-mêmes (`options.quota: "Illimitée"` pour
  éviter un double décompte avec le stock générique).
- Paiement simulé (intégral ou acompte partiel) sans transfert d'argent ;
  la règle « une preuve client n'est pas une confirmation » reste
  appliquée par le parcours de vérification existant.
- Expiration et limite de téléchargements affichées côté client à
  partir du grant ; pas encore appliquées par un serveur.

## Reste à faire côté serveur (phase 2)

- Persister `digital.contents` et les grants en base, avec isolation
  stricte entre boutiques et non-accès du Superadmin aux contenus,
  clés et fichiers des boutiques.
- Attribution atomique des licences (transaction : une clé, un achat,
  même en achats simultanés ; rupture de stock gérée sans double vente).
- Fichiers privés sur R2 avec téléchargement contrôlé par acheteur,
  reprise par plages, archivage et versions (anciens acheteurs selon
  `versionPolicy`).
- Durée d'accès et limite de téléchargements appliquées côté serveur,
  coupure d'accès au remboursement, journal des téléchargements.
- Ouverture du Studio en mode réel seulement quand ces garanties
  existent, avec l'authentification TECHBOUTIQUE native.


## Couverture automatique et extrait gratuit (simulation, 2026-12-30)

- Au choix d'un fichier, une couverture est générée localement dans le navigateur : dessinée (titre, format, couleur, nombre de pages PDF si détectable) pour les documents, image redimensionnée si le fichier est une image. Pas de moteur PDF embarqué (poids mobile) : la vraie première page sera rendue côté serveur en phase 2. L'admin peut changer de couleur, régénérer, ou téléverser sa propre image (redimensionnée, data URL locale compressée).
- Extrait gratuit : activé par défaut pour les produits payants, nombre de premières pages réglable (1 à 10), fichier d'extrait séparé optionnel. Côté client, « Lire l'extrait gratuit » ouvre un lecteur montrant uniquement l'extrait, étiqueté simulation, sans téléchargement du fichier complet ni fuite des contenus après paiement. Masqué pour les produits gratuits. En phase serveur, les pages d'extrait seront générées et stockées côté serveur.
