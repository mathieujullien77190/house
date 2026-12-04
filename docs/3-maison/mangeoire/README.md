[← Documentation](../../README.md) · [↑ Maison](../README.md)

# Mangeoire

Un projet en cours : une mangeoire de la volière qui distribue les graines par un servo, vide la gamelle par un second, et montre une photo de la gamelle pour décider quoi faire.

## Le besoin

Les perruches laissent les coques dans la gamelle : un capteur de poids ne dirait pas si elle est vide. Une **photo de la gamelle** suffit, et c'est la personne qui la regarde qui décide de **remplir** ou de **vider**. Aucune analyse d'image.

- **Servo 1, remplir** : ouvre la trémie, attend, referme.
- **Servo 2, vider** : bascule la gamelle, attend, la remet en place.
- Les deux servos **ne bougent jamais en même temps** : le courant reste celui d'un seul servo.
- **Une seule carte** fait tout : la caméra est dessus, les servos se branchent sur deux broches.

## Le matériel

| Pièce | Détail |
|---|---|
| Carte Freenove ESP32-S3 WROOM CAM | 8 Mo de flash, 8 Mo de mémoire, Wi-Fi 2,4 GHz, caméra intégrée, deux prises USB-C |
| 2 servos MF90 | pris dans le lot de 10 de la [boîte à servos des volets](../volets/README.md) |
| Chargeur USB-C 5 V | 2 A au moins (3 A de préférence), câble court et épais |

- La caméra reçue est un **GC0308** (image 320 × 240), pas l'OV2640 attendu ; mise au point fixe, réglable à la main avec la bague.
- Pas de condensateur ni de convertisseur : les servos ne tournent pas ensemble. Si la carte redémarre un jour quand un servo force, ajouter un condensateur de 470 à 1000 µF près des servos.
- Câblage, broches (servo 1 sur GPIO 1, servo 2 sur GPIO 2, 5 V et masse de la carte) : [ESP32-S3 CAM + 2 servos](../../5-electronique/elec-mangeoire/README.md).

## La page de la carte

La carte a sa propre page, à ouvrir depuis le réseau de la maison : **`http://192.168.1.31`** ou `http://mangeoire.local`.

- En haut, la **photo de la gamelle**, rafraîchie en boucle (case « direct » pour l'arrêter).
- **Trémie (servo 1)** : « Ouvert », « Fermé », « Grande ouverture », « Ouverture moyenne », « Petite ouverture ».
- **Servo 2 (vider)** : un curseur libre de 0 à 180°, avec −10, −1, +1, +10 et 0°, 90°, 180° ; ses positions ne sont pas encore réglées.
- Le signal d'un servo n'est jamais coupé : il garde sa position après un mouvement. Un servo qui pousse contre une butée chauffe : règle les positions sans le forcer. Le servo 2 se règle en « pas » du signal (le plus petit réglage possible, environ 0,11 degré), pas en degrés. Au démarrage, le servo 2 se place à sa position de repos ; un bouton « Va-et-vient » le fait aller et venir 5 fois autour de cette position, puis le ramène au repos et coupe son signal (il ne bourdonne plus ; le prochain réglage le remet sous tension). Un bouton « Va-et-vient lent » fait la même chose en traversant très lentement, 5 secondes d'un côté à l'autre (environ 70 secondes en tout).

> La carte n'a ni mot de passe ni clé : comme tout le réseau local, elle ne doit jamais être ouverte à internet. Le mot de passe Wi-Fi se saisit une fois dans son portail de réglage (`mangeoire-setup`).

## Où on en est (1er décembre 2026)

- **Fait** : carte reçue et programmée, photo et servo 1 (trémie) réglés.
- **À faire sur la carte** : régler le servo 2 (arrivé la semaine du 30 novembre) ; la mise à jour sans fil (aujourd'hui, programmation par USB seulement).
- **À faire dans House** : la carte n'est **pas encore reliée** à la pile. Prévu :
  - une **cinquième source** dans go2rtc (photo de la gamelle), vue dans la WebApp avec le direct et la frise ;
  - deux boutons « Remplir » et « Vider » dans la WebApp ;
  - plus tard, peut-être, une ration automatique (par exemple deux fois par jour).
- **Boîtier** : à imprimer en 3D, étanche, avec une vitre devant l'objectif et des aérations, à l'abri de la pluie. Vérifier le signal Wi-Fi à l'endroit de la mangeoire avant de la fixer.

---

Précédente : [Box, appareils et invités](../box-invites/README.md) · Suivante : [La WebApp](../../4-applications/webapp/webapp/README.md)
