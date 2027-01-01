# Espace Superadmin TECHBOUTIQUE

## Simulation

Lien : `/?demo=superadmin` (aussi depuis l'écran de choix de compte
`/?demo=admin`). Données fictives locales au navigateur : les 5
boutiques de démonstration (Kanto Digital, Mode boutique, TECHZONE,
Mada Location, Saveurs Mada), une boutique suspendue, demandes
« Devenir boutique », abonnements et paiements plateforme à vérifier,
publicités à valider, tickets d'assistance et journal d'activité.
Aucune API n'est appelée ; l'aperçu reste verrouillé (`/api/*` en 403).

## Règle d'isolation

Le Superadmin ne voit que des métadonnées de boutiques (nom, ville,
type, forfait, échéance, statut, Admin désigné, dernière activité) et
des totaux agrégés anonymes. Jamais les produits, fichiers privés,
messages commerciaux ni la gestion interne des boutiques : la vue
plateforme renvoie `shops: []`, et la sauvegarde plateforme exclut
l'interne. Vérifié par `superadmin-test.mjs`.

## Fonctions

Tableau de bord (boutiques actives/en attente/suspendues,
renouvellements sous 7 jours, paiements à vérifier, tickets,
publicités), file unique « À traiter » triée par urgence avec
validation/refus motivé, création de boutique guidée par type avec
aperçu de l'invitation Admin, demandes, cycle de vie
(activer/suspendre/archiver avec motif et confirmation), forfaits,
abonnements, factures, vérification des paiements plateforme
(la preuve ne vaut pas confirmation), publicités et modération avec
vues/clics, promotions, notifications ciblées, assistance, santé de
la plateforme en totaux anonymes, revenus et impayés, personnel
plateforme avec droits par rubrique, sécurité, journal lisible,
sauvegardes, paramètres, profil, recherche globale. Bandeau
permanent simulation ou réel.

## Réel

Le Superadmin réel n'est pas encore amorcé : création par Mpividy
lui-même via la page d'amorçage et les secrets Cloudflare, jamais
dans le chat. Ensuite test guidé des trois rôles, fermeture ou
protection de l'adresse temporaire, e-mail, fichiers privés R2 et
sauvegardes testées avant toute ouverture publique.

## Anciennes données locales

L'ouverture Superadmin avec d'anciennes données de simulation
(plateforme ensemencée ou partielle, produits d'essai) ne doit
jamais afficher l'écran d'erreur générique : la forme de toutes les
entrées plateforme et du répertoire des boutiques est normalisée
côté moteur (`setup`/`entry` dans `app/api/store/office.js`), la
Console garde chaque champ au rendu, et une frontière d'erreur
React affiche un message clair avec Réessayer conservant
`?demo=superadmin`. Vérifié par le rendu React réel de
`superadmin-render-test.mjs` (19 rubriques × variantes anciennes,
produits TEST préservés, aucune réinitialisation nécessaire).

## Sas diagnostic (quatrième passe, plantage persistant)

Trois corrections n'ont pas suffi dans le vrai navigateur : écran
blanc « This page couldn't load » à chaque `?demo=superadmin` avec
anciennes données, sélecteur et boutiques OK. Depuis, le Worker
d'aperçu sert une page légère autonome avant le bundle de gestion
(`lib/superadmin-boot.mjs`, aperçu uniquement, `no-store`) :

- `?demo=superadmin&diagnostic=1` : inventaire des clés locales de
  simulation avec leur taille (longueur seulement, aucun parse),
  puis réparation étape par étape avec journal visible.
- `?demo=superadmin` : même sas automatique avec progression, puis
  redirection `?demo=superadmin&pret=1` vers l'application.
- Clé énorme (> 4 M caractères, non lue) ou illisible : mise de
  côté sous `tb.archive.<date>.<clé>` et régénérée proprement.
  Clé lisible mais gonflée : allégée (journaux plafonnés, photos
  démo retirées, commandes extraites vers `tb.sim.orders.v1`,
  anciennes sauvegardes complètes réduites aux métadonnées),
  produits TEST et commandes d'essai préservés.
- Dans l'application : ouverture Superadmin progressive par étapes
  visibles, et aucune vérification périodique (pas de boucle
  effet → écriture locale → re-rendu).

Retest navigateur : d'abord `?demo=superadmin&diagnostic=1`
(lire le journal : tailles réelles des clés, archives éventuelles),
puis `?demo=superadmin`. Couvert par `superadmin-diagnostic-test.mjs`.

## Améliorations 3 à 7 (2027-01-01)

En simulation, sans aucun envoi ni paiement réel :

3. **Argent plateforme** : exports factures et paiements en CSV et
   PDF, relance d'impayé avec texte prêt à copier (unitaire et en
   lot, journalisée), prévision des renouvellements sur six mois,
   boutiques à risque de non-renouvellement avec raisons.
4. **Aide aux boutiques** : modèles de réponses modifiables et
   utilisables en un geste, délai de première réponse ou d'attente
   par ticket, historique des tickets par boutique, annonces ciblées
   par type de boutique avec aperçu avant envoi et nombre de
   boutiques concernées.
5. **Publicité** : prix et durée par emplacement modifiables,
   durée affichée, renouvellement en un geste, rapport vues/clics/
   taux de clic et montants par boutique, motifs de refus prêts,
   historique des validations, refus et renouvellements.
6. **Sécurité visible** : sessions actives de démonstration et
   révocation, double authentification guidée en simulation (tout
   code à six chiffres, aucun secret réel), alertes de connexion
   activables, journal exportable en CSV et PDF en français simple.
7. **Confort** : actions en lot (prolonger, suspendre, relancer)
   avec sélection, motif et confirmation, atomiques ; filtres
   sauvegardés par rubrique sur l'appareil ; raccourcis téléphone
   sur le tableau de bord ; mode sombre/clair.

Toutes les écritures sont journalisées, persistées après
rechargement, et un échec ne laisse aucune mutation partielle.
Vérifié par `superadmin-test.mjs` (section améliorations 3 à 7) et
le rendu React de `superadmin-render-test.mjs`.
