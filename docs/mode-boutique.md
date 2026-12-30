# Mode boutique — vêtements, chaussures et accessoires (simulation)

Demandé par Mpividy le 2026-12-30 : créer les produits mode de A à Z
jusqu'à la publication. La boutique démo « Maison Soa » devient
**« Mode boutique »** (lien inchangé : `?demo=admin&boutique=mode`).

## Parcours Admin (simulation, aperçu)

Ajouter un produit depuis Mode boutique ouvre directement le parcours
mode : modèles **Vêtement** (tailles XS-XXL), **Chaussures** (pointures
36-45), **Accessoire mode** (taille unique ou S/M/L). Étapes :
Présentation (nom, femme/homme/enfant/mixte, catégorie, description,
photos depuis le téléphone, photo principale) ; Variantes (tailles et
couleurs à pastilles, matrice générée, stock par variante, prix
différent optionnel, variante désactivable) ; Prix et stock (ariary,
promo, coût d'achat jamais visible client, alerte stock faible) ;
Livraison (zones/frais, délai, retrait, échange de taille) ; Aperçu
client ; Vérification et publication (checklist bloquante : photo,
variante en stock, prix ; brouillon automatique, duplication).

## Côté client

Carte unique par gamme, galerie, choix taille/pointure et couleur
obligatoires avant panier, variantes en rupture grisées, guide des
tailles, « Plus que X » en stock faible, panier et commande avec la
variante choisie, échange de taille mentionné si autorisé.

## Catalogue démo

Robe fleurie été, Chemise homme lin, Jean slim stretch, Polo Tsara,
Baskets Tana, Sandales cuir, Sac bandoulière — variantes, stocks dont
ruptures, prix en ariary, visuels dessinés en SVG (aucune image
externe). En simulation, les photos téléversées restent sur l'appareil.

## Limites et suite serveur

Simulation uniquement : aucun stock réel partagé, photos locales.
Phase serveur : mêmes variantes côté D1, photos R2, stock décrémenté à
la commande confirmée, échange de taille suivi dans les commandes,
isolation entre boutiques inchangée.
