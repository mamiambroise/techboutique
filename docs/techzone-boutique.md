# Boutique TECHZONE — matériel, abonnements, pack (simulation)

Demandé par Mpividy le 2026-12-30 : créer les produits TECHZONE de A à Z
jusqu'à la publication et l'achat client. Boutique démo **TECHZONE**
(`?demo=admin&boutique=techzone`), client **Mialy** (`/marche?demo=1`).

## Prix réels de référence (Mpividy)

- **Pack Connectivité : 349 000 Ar** = capteur KuWFi point à point
  900 Mbps 5,8 GHz (sans référence modèle), routeur Tenda F3, 10 m de
  câble RJ45, abonnement illimité Écono, installation gratuite.
- **Internet illimité Écono : 49 000 Ar**, jusqu'à 3 appareils, 30 jours.
- **Internet illimité Premium : 65 000 Ar**, jusqu'à 5 appareils, 30 jours.
- **Routeur Tenda F3 : 65 000 Ar**.

Tous les autres prix du catalogue démo sont de **démonstration**
(`demoPrice`) et étiquetés « Prix de démonstration (simulation) » côté
client. Aucun autre prix n'est présenté comme réel.

## Parcours Admin (simulation, aperçu)

Ajouter un produit depuis TECHZONE ouvre directement les modèles
**Matériel** (routeur, capteur/CPE, caméra, accessoire — caractéristiques
structurées débit/fréquence/portée/ports/alimentation, **aucun champ
taille ni couleur**), **Abonnement Internet** (volume, débit, appareils,
durée en jours, zones couvertes, conditions, activation automatique ou
manuelle), **Pack connectivité** (composants choisis dans le catalogue
avec quantités, somme des composants, économie affichée, stock limité
par le composant le plus faible, installation gratuite ou en option) et
**Service / Installation** (mode, durée, zone, créneau à planifier).

Étapes : Présentation (nom, catégorie, description, photos téléphone ou
visuel de démonstration) ; Détails selon le modèle ; Prix et stock (promo,
coût d'achat jamais visible client, stock matériel, alerte stock faible) ;
Livraison et conditions ; Aperçu client ; Vérification et publication
(checklist bloquante : photo, prix, et stock, composants ou
durée/appareils selon le type ; brouillon automatique, duplication).

Gestion : liste produits regroupée par type (Matériel / Abonnements /
Packs / Services), stock et ruptures, résumé abonnements vendus et
renouvellements sous 7 jours, installations à planifier (écrans
**Internet** et **Installations** alimentés par les ventes simulées).

## Côté client Mialy

Fiches matériel avec caractéristiques lisibles, garantie, stock
(« Plus que X ») et quantité ; fiche abonnement (appareils, durée, zones,
conditions, ce qui se passe après paiement) ; fiche pack (contenu
composant par composant, économie, installation gratuite, bouton
« Vérifier ma zone couverte » via la messagerie).

Panier mixte matériel + abonnement + pack, commande simulée, paiement
simulé. **Après paiement intégral confirmé uniquement** : abonnement
actif dans **« Mes abonnements »** avec date de fin et bouton
« Renouveler en simulation » (prolonge la date), installation à planifier
avec choix de créneau simulé, matériel en suivi de commande. Acompte
partiel ou simple preuve client : **aucune activation**, message
d'attente clair. La preuve du client ne confirme jamais le paiement.

## Simulation, honnêtement

Données fictives locales au navigateur (versionnées, `SIM_VERSION` 3 :
l'ancien catalogue est migré, les produits créés par l'utilisateur en
simulation sont préservés). Photos locales, aucun stock réel partagé,
aucun abonnement réseau réel, aucun technicien envoyé, paiement simulé
sans transfert.

## Limites et suite serveur

Phase serveur : mêmes modèles en D1, photos R2, stock décrémenté à la
commande confirmée, activation d'abonnement et planification
d'installation côté serveur après vérification du paiement par la
boutique, renouvellements réels, isolation entre boutiques inchangée,
Superadmin sans accès à l'interne des boutiques.
