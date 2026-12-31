# Boutique Mada Location — véhicules, matériel, salles, décoration (simulation)

Demandé par Mpividy le 2026-12-31 : créer les produits location de A à Z
jusqu'à la publication et la réservation client. Boutique démo
**Mada Location** (`?demo=admin&boutique=location`), client **Mialy**
(`/marche?demo=1`).

Tous les prix du catalogue démo sont de **démonstration**
(`demoPrice`) et étiquetés « Prix de démonstration (simulation) » côté
client : Mpividy n'a pas donné de tarifs réels de location.

## Parcours Admin (simulation, aperçu)

Ajouter un produit depuis Mada Location ouvre directement les modèles
**Véhicule** (places, carburant, boîte, climatisation, chauffeur,
kilométrage), **Matériel événementiel** (vidéoprojecteur, sono,
éclairage — puissance, résolution, accessoires), **Salle** (capacité,
équipements, horaires, parking) et **Décoration / Pack événement**
(composition, thème, montage). Aucun champ taille ni couleur.

Étapes : Présentation (nom, catégorie, description, photos téléphone
ou visuel de démonstration) ; Caractéristiques selon le modèle ;
Tarifs et caution (prix par jour et/ou par heure, forfait événement,
dégressif plusieurs jours, caution remboursable ou mention « sans
caution », acompte de réservation en %, livraison/installation,
pénalité de retard, coût interne jamais visible client) ;
Disponibilité (exemplaires, blocages maintenance, délai minimum,
durée min/max) ; Conditions (annulation et remboursement, pièce
d'identité, permis, contrat, état des lieux) ; Aperçu client avec
exemple de devis ; Vérification et publication (checklist bloquante :
photo, prix, caution ou sans caution, disponibilité ; brouillon
automatique, duplication).

Gestion : liste regroupée par type, résumé des réservations à venir
et en attente, départs/retours du jour, retards, cautions en attente
de restitution, écran **Planning** existant alimenté par les
réservations.

Catalogue démo : voiture citadine, minibus 15 places, 4×4,
vidéoprojecteur HD, sono complète, salle Ravinala, salle de réunion
à l'heure, pack décoration mariage, lot tables et chaises, visite de
salle gratuite. Des réservations de démonstration déjà confirmées et
un blocage maintenance créent des dates indisponibles visibles au
calendrier.

## Côté client Mialy

Fiche avec caractéristiques, tarifs jour/heure/événement, caution,
acompte, annulation, pièces requises et **calendrier de
disponibilité** (28 prochains jours, dates complètes ou bloquées
grisées). Choix des dates début/fin, heures si location horaire,
exemplaires, livraison/installation ; calcul automatique durée ×
prix, remise dégressive, livraison, **caution affichée séparément**,
acompte à payer maintenant et reste.

Réservation simulée : un **acompte partiel** met la réservation
« En attente de confirmation », les dates ne sont pas bloquées
définitivement ; le **paiement intégral confirmé** par la boutique
confirme la réservation et bloque les dates au calendrier. Une
preuve de paiement envoyée par le client ne confirme jamais la
réservation. Double réservation impossible : deux clients ne peuvent
pas confirmer le même exemplaire aux mêmes dates, quantité prise en
compte, contrôle aussi au moment du paiement intégral.

**« Mes locations »** : réservations à venir avec dates, statut,
caution, reste à régler, annulation simulée selon les conditions
(remboursement de l'acompte si annulation à temps, dates libérées),
prolongation simulée d'un jour si le lendemain est libre.

## Simulation, honnêtement

Données fictives locales au navigateur, versionnées (`SIM_VERSION` 6 :
ancien catalogue location migré, produits créés par l'utilisateur en
simulation préservés, commandes et réservations dans la clé dédiée
persistante). Photos locales, aucun véhicule ni salle réellement
réservé, aucune caution réellement encaissée, paiement simulé sans
transfert.

## Limites et suite serveur

Phase serveur : mêmes modèles en D1, photos R2, calendrier et
anti-double-réservation appliqués côté serveur avec verrouillage des
dates à la confirmation du paiement par la boutique, caution suivie
(encaissement/restitution), contrat et état des lieux signés,
rappels départ/retour, isolation entre boutiques inchangée,
Superadmin sans accès à l'interne des boutiques.
