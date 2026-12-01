# Les réglages des caméras

Chaque caméra a son bloc de réglages dans House Sync (onglet **Réglages**, un bloc repliable par caméra, titré de son nom). Chaque clic ou curseur relâché est enregistré tout de suite ; un échec s'affiche (« Ce réglage n'a pas pu être enregistré : House Sync ne répond pas. Réessaie. »).

{{schema:arch-reglages}}

## Enregistrement : clips et images

Le rythme des images n'est plus réglable : une image toutes les 10 s pour toutes les caméras (5 s en mode pluie, vent ou brouillard).

| Réglage | Choix | Effet |
|---|---|---|
| **Clips vidéo** | Toujours (défaut) / La nuit / Jamais | Toujours : chaque mouvement donne un clip. La nuit : seulement de 30 min avant le coucher du soleil à 30 min après son lever (soleil calculé pour la maison). Jamais : pas de clip, et la détection est éteinte |
| **Durée de garde (clips, images, événements de la caméra)** | 7, 15 (défaut), 30, 60, 90, 180 jours | Au-delà, le ménage de 4 h efface les clips non sauvegardés, les images et les événements sans clip |
| **Mode pluie** | OFF / ON | ON : quand la météo dit pluie, pas de clips et une image toutes les 5 s |
| **Mode vent** | OFF / ON | ON : au-dessus de 20 km/h, comme la pluie |
| **Mode brouillard** | OFF / ON | ON : brouillard la nuit, comme la pluie |
| **Recherche des yeux (la nuit)** | OFF / ON | ON : la nuit, des reflets d'yeux comptent comme un mouvement |
| **Clip sur la caméra liée** | OFF / ON | ON : un mouvement de cette caméra fait aussi un clip sur les autres caméras liées de son groupe (`voliere-toit` et `voliere-interieur`), et elle reçoit les leurs |
| **Orientation** | Paysage / Portrait / Portrait droit | Portrait : caméra posée de côté, l'image est tournée d'un quart de tour. Portrait droit : caméra tournée dans ses propres réglages, son flux est déjà en portrait |

- « La nuit » est pensé pour la volière : le jour, tout y bouge ; la nuit, un mouvement compte.
- Sous le mode pluie, une ligne dit ce qui est actif en ce moment, par exemple « 🌧️ Pluie en ce moment : mode pluie actif » ou « 🌫️ Brouillard cette nuit : mode brouillard actif ». Le titre du bloc porte le même pictogramme.
- L'orientation ne s'applique qu'aux **nouveaux** événements : un clip garde celle qu'avait la caméra quand il a été pris.
- Les modes météo ne changent jamais les réglages gardés : quand il ne pleut plus, tout revient comme avant.

Détail des modes : [pluie, brouillard, vent, feuillage, yeux](#cameras-meteo).

## Détection du mouvement

| Réglage | Choix | Effet |
|---|---|---|
| **Sensibilité du mouvement** | 1 faible, 2 moyenne −, 3 normale (défaut), 4 élevée, 5 très élevée | Plus haut : de plus petits mouvements comptent |
| **Durée minimale d'un mouvement** | 0 (« aucune ») à 30 s, 1 s au départ | Un mouvement plus court est ignoré |
| **Feuillage** | 0 (coupé, défaut) à 60 zones | Un mouvement qui fait au moins ce nombre de zones sur 30 % de ses images devient vert (feuillage) dans la frise |
| **Pluie : nombre moyen de zones hautes par minute** | 0 (coupé, défaut) à 60 | Un mouvement qui atteint cette moyenne devient bleu (pluie) |
| **Pluie : hauteur minimale d'une zone** | 1 à 100 % de la hauteur de l'image, 10 % au départ | Taille à partir de laquelle une zone compte comme un trait de pluie |

Ces réglages sont renvoyés à l'enregistreur chaque minute. Voir [enregistrement et détection](#cameras-enregistrement).

## Direct dans la WebApp

Quatre curseurs, de 1 à 25 images par seconde (25 au départ ; « toutes » à 25) :

- **Direct 4K · PC** et **Direct 4K · téléphone** ;
- **Direct léger · PC** et **Direct léger · téléphone**.

« PC » = écran de 1024 px et plus ; « téléphone » = en dessous. La valeur part au relâchement du curseur, seulement si elle a changé, et s'applique tout de suite au flux de go2rtc. Moins d'images : moins de travail pour le mini PC et moins de débit.

Un dernier curseur, **Images par seconde (Chez Matou)** (1 à 25, 2 au départ), règle les directs de la page invité pour cette caméra.

Voir [le direct](#cameras-direct).

## Ce qui n'est pas ici

- La **zone de surveillance** se dessine dans la WebApp (page de la caméra, bouton « Zone de surveillance », PC seulement).
- Le **zoom optique** se commande dans la WebApp. Voir [le zoom](#cameras-zoom).
- Le **PoE** (allumer, éteindre) se commande dans la WebApp. Voir [le PoE](#cameras-poe).
- Les autres blocs de l'onglet Réglages (Invité, Allumage au coucher du soleil, Volets) : voir [Réglages de House Sync](#sync-reglages).
