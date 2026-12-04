[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Home et la vue 3D

Home est le premier onglet, celui sur lequel la WebApp s'ouvre. Il montre **la maison et le jardin en 3D**, qui suivent l'état réel de la maison (lampes, volets, clims, caméras, heure) et qui se cliquent pour commander.

## Ouverture

- La vue 3D se charge à part : « Chargement de la vue 3D… » s'affiche le temps qu'elle arrive.
- Un navigateur sans WebGL affiche « La vue 3D demande WebGL, que ce navigateur ne propose pas. »
- Home reste chargée quand on va sur un autre onglet (cachée, sans rien relire) : en revenant, la scène et le point de vue sont restés les mêmes. Sur téléphone, la page d'une caméra et la télécommande de la TV remplacent tout l'écran ; en revenant de la télécommande, la scène est reconstruite.

## Les boutons au-dessus de la scène

Sous le titre « La maison en 3D » :

| Bouton | Ce qu'il fait |
|---|---|
| Vue du dessus | place la caméra au-dessus de l'espace de vie, comme un plan |
| Réinitialiser la vue | revient à la vue d'arrivée (de biais, depuis le jardin) |
| Vue Matrix / Vue normale | passe en vue « fil de fer » (Matrix) puis revient à la vue normale ; sur téléphone, la scène s'ouvre en vue Matrix, sur ordinateur en vue normale |
| Légende | montre ou cache le nom des plantes du jardin ; vue normale seulement ; bleu quand elle est montrée |

À côté, un compte : « 3 lampes allumées sur 12 dans la pièce » (les lampes allumées et joignables, sur celles de la scène).

Dessous, le choix **« Lumière »** :

- **Jour** (par défaut) : plein jour forcé, quels que soient l'heure, la météo et les volets ;
- **Heure actuelle** : le jour qui entre vraiment par les vitres, d'après l'heure, le ciel et la part de vitre découverte par les volets ; la nuit, seules les lampes allumées éclairent.

Le choix est gardé sur l'appareil.

## Se déplacer dans la scène

Le rappel sous la scène dit : « Glisse (clic gauche ou clic molette) pour tourner, clic droit pour déplacer, molette (ou pincement) pour zoomer. »

- Souris : glisser avec le clic gauche (ou la molette enfoncée) pour tourner, clic droit pour déplacer, molette pour avancer vers le pointeur.
- Doigts : glisser pour tourner, pincer pour zoomer.
- Un appui qui glisse de plus de quelques pixels compte comme un déplacement, pas comme un clic.

## Ce qui se clique

Dans cet ordre de priorité, quand plusieurs choses sont sous le pointeur :

1. **Un triangle d'alerte** au-dessus d'une caméra : ouvre la caméra sur ce clip (voir plus bas).
2. **Une ampoule** : allume ou éteint la lampe Hue.
3. **Une clim** : l'allume ou l'éteint.
4. **Une caméra** (la plus proche de l'œil) : ouvre l'onglet Caméras sur sa page ([page d'une caméra](../webapp-camera/README.md)).
5. **Le radiateur de la cage** : commande la prise du chauffage de la volière (voir [Chauffage](../../../3-maison/chauffage/README.md)).
6. **Un écran** (télé, écrans du bureau) : y montre ce que voit une caméra de la scène, la suivante à chaque clic.
7. **Une fenêtre à volet** : donne l'ordre contraire du dernier (monter s'il était descendu, descendre s'il était monté). Le volet s'anime pendant 15 s.

## Ce que la scène montre

- **Lampes Hue** : chaque lampe allumée éclaire depuis son luminaire, avec sa couleur et sa luminosité ; éteinte, elle n'éclaire pas. La lumière sort aussi par les fenêtres.
- **Volets** : à la hauteur de leur **dernier ordre** (pas une position mesurée).
- **Clims** : leur voyant et leur état, relus régulièrement.
- **Pendule** : à l'heure.
- Le jardin ne change pas avec les saisons ni la météo.

### Les triangles d'alerte

Au-dessus de chaque caméra dont le **dernier clip n'a pas encore été lu** (sur aucun appareil), un triangle s'affiche :

| Couleur | Sens |
|---|---|
| Rouge, cyan, jaune, marron, fuchsia | Claude a repéré dans ce clip un humain, un oiseau, un chat, un autre animal ou autre chose ([Claude et les clips](../../../2-cameras/cameras-claude/README.md)) |
| Violet | des yeux qui brillent vus la nuit ([Météo et yeux](../../../2-cameras/cameras-meteo/README.md)) |
| Orange | un mouvement ordinaire |

Pas de triangle pour un clip de pluie ou de feuillage (sauf s'il est repéré par Claude), pour un clip effacé, pour un clip pas encore regardé par Claude ni pour un mouvement en cours (sauf sur les caméras des perruches, voir [Claude et les clips](../../../2-cameras/cameras-claude/README.md)), ni pour une caméra en mode pluie ou vent. Les triangles sont relus toutes les 5 s. Un clic ouvre la caméra sur ce clip, qui devient lu.

## La vue Matrix

Les objets ne sont plus que leurs arêtes : vertes sur fond noir en thème sombre, grises sur fond clair en thème clair (une teinte par genre : maison, mobilier, arbres, jardin). Ce qu'on peut piloter dit son état en couleur :

| Objet | Couleur |
|---|---|
| Caméra | trois cercles : **vert** allumée, **orange** en démarrage, **rouge** éteinte ou inconnue |
| Lampe pilotable | trois cercles **jaunes** si elle est allumée, **rouges** si elle est éteinte ou injoignable ; l'ampoule garde la couleur de sa lampe |
| Volet | **violet** fermé (au moins à moitié), **bleu ciel** ouvert |
| Clim, radiateur de la cage | cercles **verts** en marche, **rouges** à l'arrêt |
| Températures | au-dessus de chaque clim et aux détecteurs Hue (salle de bain, cage) : en **vert** si l'appareil tourne, **rouge** s'il est arrêté, **orange** pour une simple mesure ; « – » si inconnue |
| Signal WiFi | trois barres au-dessus des clims, du radiateur de la cage et de la télé du salon (Freebox Player) : **3 vertes** bon signal (−60 dBm ou mieux), **2 orange** moyen (jusqu'à −72 dBm), **1 rouge** faible, **grises** inconnu |

Les étiquettes et les barres se voient à travers les murs.

> Sur téléphone (moins de 1024 px de large), la scène **s'ouvre en vue Matrix** : elle est bien plus légère à dessiner. Le bouton « Vue normale » affiche la scène complète (ombres, herbe et haies un peu allégées pour ne pas ralentir le téléphone), et « Vue Matrix » y revient. Sur ordinateur, la scène s'ouvre en vue normale.

## Économie

La scène n'est redessinée que quand quelque chose change (pas en boucle) et jamais quand elle est hors de l'écran ou que la page est cachée. Sur téléphone, la qualité est réduite (ombres, herbe).

---

Précédente : [La WebApp](../webapp/README.md) · Suivante : [L'onglet Caméras](../webapp-cameras/README.md)
