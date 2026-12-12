[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Les caméras en direct

Le direct montre l'image de chaque caméra en ce moment, dans la mosaïque de l'onglet Caméras et sur la page de chaque caméra de la WebApp.

## Comment ça marche

- Le direct vient de **go2rtc**, qui garde une seule connexion vers chaque caméra. Il transforme le flux en **MJPEG** (une suite d'images JPEG) **seulement tant que quelqu'un regarde** : une caméra que personne ne regarde ne coûte rien au mini PC.
- **House API** relaie ce flux à la WebApp, derrière la clé. Toutes les caméras d'un onglet passent par une seule connexion (HTTP/2) : toutes peuvent être en direct en même temps.
- Une page cachée (onglet en arrière-plan, téléphone verrouillé) coupe ses directs ; ils reviennent tout seuls au retour.

## Deux qualités

| Choix | Flux | À savoir |
|---|---|---|
| **L** (léger) | Le flux léger de la caméra, recodé en JPEG | Rapide, peu de débit : la mosaïque l'utilise |
| **4K** | Le flux principal 4K, recodé en JPEG | Choix par défaut sur la page d'une caméra ; lourd pour le mini PC et le réseau |
| **Off** | Aucun | Coupe le courant de la caméra (PoE). Voir [le PoE](../cameras-poe/README.md) |

Le sélecteur **L / 4K / Off** est en haut à droite de la vidéo (la caméra du salon n'en a pas : elle n'a qu'un flux léger, pas de 4K ni de coupure ; elle n'a pas non plus de zone de surveillance, d'enregistrement, de Chromecast, de bouton du son ni de boutons précédent et suivant ; dans la mosaïque elle est posée juste sous le portail). En 4K, l'image légère s'affiche tout de suite, puis la 4K la remplace dès sa première image.

## La cadence

- Chaque direct a sa cadence, de **1 à 25 images par seconde** (25 au départ), réglée par caméra dans House Sync (Réglages, bloc de la caméra, « Direct dans la WebApp »).
- Quatre curseurs : « Direct 4K · PC », « Direct 4K · téléphone », « Direct léger · PC », « Direct léger · téléphone ». Le téléphone (écran de moins de 1024 px) a ses propres flux : la 4K à 10 images/s fait déjà 17 Mb/s, trop pour un téléphone (l'image devient à moitié grise).
- Moins d'images par seconde : moins de travail pour le mini PC et moins de débit. L'image de la caméra reste aussi nette.
- Après un redémarrage de go2rtc, les directs repartent à 25 images/s pendant moins d'une minute, le temps que House Sync remette les réglages.
- La page Chez Matou a sa propre cadence (`Images par seconde (Chez Matou)`, 2 au départ) : un invité ne change rien au direct de la maison.

Voir [les réglages des caméras](../cameras-reglages/README.md).

## Le son

- Le haut-parleur en bas à droite de la vidéo ouvre le son du direct (rien n'est écouté avant le clic).
- Le micro des Reolink est très faible : la WebApp l'amplifie fortement. Le micro doit être activé dans l'appli Reolink, sinon le cadre devient rouge : « Pas de son ».
- Le son se garde quand on passe d'une caméra à l'autre.

## Ce qu'on voit sur l'image

Des petits indicateurs se posent à gauche de la vidéo. Un clic sur chacun l'explique.

| Indicateur | Sens |
|---|---|
| Température | Celle du détecteur Hue le plus proche (`voliere-exterieur` : « motion exterieur », `voliere-interieur` : « motion interieur ») |
| 🏃 | La détection de mouvement tourne vraiment sur cette caméra |
| 🌧️ / ☔ | Mode pluie actif : il pleut (☔ : pluie forte), pas de clips |
| 💨 | Mode vent actif : vent de plus de 20 km/h, pas de clips |
| 🌫️ | Mode brouillard actif : brouillard la nuit, pas de clips |
| 👁️ | La recherche des yeux tourne (la nuit) |
| Rond de lampe, carré de prise | Sur `voliere-interieur` : la lampe « Perruche » et la prise du chauffage (vert allumée, rouge éteinte) ; un clic les commande |

Voir [pluie, brouillard, vent, feuillage et yeux](../cameras-meteo/README.md).

## Caméra éteinte ou sans flux

- **Caméra éteinte ou en démarrage** : cadre noir avec un message ; le direct revient seul quand elle répond.
- **« Pas encore de flux »** : une caméra prévue que House Sync ne connaît pas encore (pas branchée ou pas encore ajoutée). Un clic ne fait rien.

## Ce qu'on peut faire sur le direct

- **Voir sur la télé** : le direct de la caméra sur le Chromecast, sans le son. Voir [la page d'une caméra](../../4-applications/webapp/webapp-camera/README.md).
- **Enregistrer un clip à la main** : le rond en haut à gauche (rouge qui pulse pendant l'enregistrement, arrêt automatique à 3 min). Voir [l'enregistrement](../cameras-enregistrement/README.md).
- **Zoomer** : pincer, double toucher ou molette (en vue en grand) pour le zoom numérique ; boutons ×1 à ×5 pour le zoom optique de `pommier`. Voir [le zoom](../cameras-zoom/README.md).
- **Cacher tout** : l'œil en haut à gauche cache d'un coup tout ce qui est posé sur la vidéo.
- **Zone de surveillance** (PC seulement) : dessiner la partie de l'image où un mouvement compte.

Le détail des boutons de la page d'une caméra est dans [la page d'une caméra](../../4-applications/webapp/webapp-camera/README.md) ; la mosaïque dans [l'onglet Caméras](../../4-applications/webapp/webapp-cameras/README.md).

---

Précédente : [Glossaire](../../1-vue-ensemble/glossaire/README.md) · Suivante : [Enregistrement et détection](../cameras-enregistrement/README.md)
