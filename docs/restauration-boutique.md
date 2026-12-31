# Boutique restauration « Saveurs Mada » (simulation)

Cinquième boutique de simulation TECHBOUTIQUE, après Kanto Digital,
Mode boutique, TECHZONE et Mada Location. Tout est fictif et local au
navigateur : aucun plat réel, aucune cuisine réelle, aucun paiement réel.

## Parcours Admin

`/?demo=admin&boutique=resto` → « Ajouter un produit » ouvre directement
les modèles **Plat, Menu complet, Boisson, Dessert, Snack/Gourmandise**,
sans champ taille ni couleur. Six étapes, téléphone d’abord :

1. **Présentation** — nom, catégorie de la carte, description appétissante,
   plat du jour, photos du téléphone ou visuel de démonstration.
2. **Ingrédients et options** — ingrédients, allergènes, niveau de piment,
   accompagnements au choix (riz, frites, salade…), suppléments payants
   (œuf, fromage, sauce, viande en plus), cuisson au choix,
   portions petit/normal/grand à prix différents. Pour un menu complet :
   composants choisis dans la carte (entrée, plat, boisson, dessert).
3. **Prix et disponibilité** — prix en ariary (0 Ar = produit gratuit
   d’appel), promo, portions disponibles aujourd’hui, rupture du jour
   sans supprimer, horaires de service (déjeuner/dîner), délai de
   préparation, coût interne jamais visible par le client.
4. **Livraison et service** — zones et frais, retrait au restaurant,
   commande à l’avance avec heure souhaitée.
5. **Aperçu client** — la fiche telle que Mialy la verra.
6. **Vérification** — publication bloquée sans photo, prix ou catégorie ;
   brouillon automatique, duplication, enregistrement sans publier.

**Gestion cuisine** (liste produits Admin) : commandes par statut
(en attente de paiement, en préparation, prêtes, en livraison/à retirer),
portions restantes du jour, plats en rupture, ventes du jour, bouton
« Avancer » pour faire progresser chaque commande.

## Catalogue de démonstration

Romazava, ravitoto, vary amin’anana, brochettes de zébu, poulet rôti,
poisson grillé (**rupture du jour**), soupe chinoise, jus naturel,
mofo gasy, salade de crudités, menu du jour complet (26 000 Ar au lieu
de 32 000 Ar de composants), thé de bienvenue gratuit à 0 Ar.
Tous les prix sont étiquetés **« Prix de démonstration (simulation) »** :
ce ne sont pas les tarifs réels d’un restaurant.

## Parcours Client (Mialy)

`/marche?demo=1` → accès rapide « Resto » ou boutique Saveurs Mada.
Carte par catégories, fiche plat avec ingrédients, allergènes et piment,
choix portion/accompagnement (obligatoire quand la boutique l’exige),
cuisson, suppléments, quantité, note pour la cuisine (« sans piment »,
allergies), livraison ou retrait, heure souhaitée. Le panier détaille
les options choisies, les frais et le délai ; le total est recalculé
exactement (portion + accompagnement + suppléments, × quantité).

Commande simulée : **un acompte partiel ou une preuve de paiement ne
lancent pas la cuisine** ; seul le paiement intégral confirmé démarre la
préparation. Suivi en étapes : Commande reçue → En préparation → Prête →
En livraison / À retirer → Terminée, avançant en simulation côté client
et côté Admin. « Mes commandes resto » garde l’historique et permet de
**recommander la même chose** en un geste. Les portions restantes
baissent à chaque commande ; un plat en rupture du jour reste visible
mais non commandable.

## Données et migration

Données fictives locales versionnées (`SIM_VERSION` 8), clé commandes
dédiée persistante comme les autres boutiques. Les anciennes données
(4 boutiques) migrent vers 5 sans perdre produits ni commandes
d’essai ; les produits restauration créés par l’utilisateur
(`RESTO-####`) sont préservés.

## Limites et suite serveur

Simulation uniquement : photos locales, portions non partagées entre
appareils, aucun stock réel, aucune notification cuisine. Suite serveur
prévue : modèles en D1, photos R2, portions et rupture du jour
appliquées côté serveur, file cuisine temps réel, impressions tickets,
notifications, vrais tarifs du restaurant.
