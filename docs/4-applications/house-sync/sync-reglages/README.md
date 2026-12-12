[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Réglages

L'onglet Réglages réunit tous les réglages de House Sync : un bloc par caméra, puis l'invité du réseau, l'allumage au coucher du soleil et les volets à servos.

## Comment ça s'enregistre

- Tous les blocs sont **fermés à l'ouverture** : un clic sur le titre ouvre.
- Un bouton choisi est enregistré **tout de suite**. Un curseur est enregistré **quand on le relâche**, et seulement si la valeur a changé.
- En cas d'échec : « Ce réglage n'a pas pu être enregistré : House Sync ne répond pas. Réessaie. » et le curseur revient à la valeur vraiment gardée. Réglages illisibles : « Les réglages n'ont pas pu être lus. »
- Les choix se font avec des boutons groupés : le bouton surligné est la valeur actuelle.

```mermaid
flowchart LR
  subgraph p_clips["Clips et détection de mouvement (par caméra)"]
    b_setting["<b>Réglage « Clips vidéo »</b><br/>Toujours · La nuit · Jamais<br/>gardé par House Sync<br/>(SQLite, table settings)"]
    b_always["<b>Toujours</b><br/>détection de mouvement allumée en permanence<br/>chaque mouvement : un événement et un clip (4K et H.264)<br/>House Sync copie le clip sur le SSD du mini PC"]
    b_night["<b>La nuit</b><br/>de 30 min avant le coucher du soleil à 30 min après le lever<br/>dans cette fenêtre : comme « Toujours »<br/>en dehors : comme « Jamais » (soleil calculé pour la maison)"]
    b_never["<b>Jamais</b><br/>détection éteinte : ffmpeg du flux léger arrêté<br/>aucun événement, aucun clip, moins de processeur<br/>les clips déjà gardés ne sont pas effacés"]
    n_clips["<i>House Sync dit à motion</i><br/><i>d’allumer ou d’éteindre</i><br/><i>la détection (chaque minute).</i>"]
  end
  subgraph p_snap["Images de la frise"]
    b_snapset["<b>Une image toutes les</b><br/>10 s<br/>5 s en pluie, vent, brouillard"]
    b_snapout["<b>SSD · snapshots</b><br/>une image par caméra, bande bleue de la frise<br/>gardée comme les clips"]
  end
  subgraph p_live["Directs : images par seconde"]
    b_slider["<b>Curseur « Direct 4K »</b><br/>1 à 25 images/s"]
    b_slider_light["<b>Curseur « Direct léger »</b><br/>1 à 25 images/s"]
    b_go2rtc_4k["<b>go2rtc · #lt;caméra#gt;_main_mjpeg</b><br/>flux principal 4K H.265 recodé en JPEG"]
    b_go2rtc_light["<b>go2rtc · #lt;caméra#gt;_sub_mjpeg</b><br/>flux secondaire H.264 recodé en JPEG"]
    n_live["<i>Moins d’images : moins d’encodage JPEG et de débit.</i><br/><i>Le décodage de la caméra reste complet.</i><br/><i>Le direct en cours repart quand le réglage change.</i>"]
  end
  b_setting --> b_always
  b_setting --> b_night
  b_setting --> b_never
  b_snapset -->|"10 s · (Pas de réglage : toutes les caméras) · (gardent une image toutes les 10 s.)"| b_snapout
  b_slider -->|"PATCH"| b_go2rtc_4k
  b_slider_light -->|"PATCH"| b_go2rtc_light
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_setting,b_always,b_slider,b_slider_light green
  class b_night warm
  class b_never dashed
  class b_snapset,b_snapout,b_go2rtc_4k,b_go2rtc_light plain
  classDef note fill:#fff,stroke:#bbb,color:#444,stroke-dasharray:2 2
  class n_clips,n_live note
```

## Un bloc par caméra

Le titre est le nom de la caméra (`voliere-interieur`, `voliere-exterieur`, `salon-de-jardin`, `voliere-toit`…). À côté, un pictogramme quand un mode météo agit **en ce moment** : 🌧️ pluie, ☔ pluie forte, 🌫️ brouillard, 💨 vent (rien si le mode est allumé sans que la météo le déclenche).

### Enregistrement : clips et images

Toutes les caméras gardent une image toutes les 10 s.

| Réglage | Choix | Effet |
|---|---|---|
| Clips vidéo | Toujours / La nuit / Jamais | quand les mouvements donnent un clip. « La nuit » : de 30 min avant le coucher à 30 min après le lever du soleil. Hors des moments gardés, la **détection est coupée** (inutile de chercher un mouvement sans clip). Ce réglage n'efface rien. |
| Mode pluie | OFF / ON | sur ON, quand la météo dit pluie ou pluie forte : plus de clips et une image toutes les 5 s, jusqu'à la fin de la pluie |
| Mode vent | OFF / ON | pareil quand le vent dépasse 20 km/h |
| Mode brouillard | OFF / ON | pareil quand la météo dit brouillard, **la nuit seulement** (du coucher au lever du soleil) |
| Recherche des yeux (la nuit) | OFF / ON | la nuit (30 min après le coucher à 30 min avant le lever), des reflets d'yeux dans l'infrarouge comptent comme un mouvement et sont entourés sur la vidéo |
| Orientation | Paysage / Portrait / Portrait droit | Paysage : l'image telle quelle. Portrait : caméra posée de côté, l'image est tournée d'un quart de tour. Portrait droit : la caméra envoie déjà une image en portrait (réglée dans ses propres réglages). Les clips déjà pris gardent leur orientation. |
| Durée de garde (clips, images, événements de la caméra) | 7, 15, 30, 60, 90, 180 jours | au-delà, le ménage de 04:00 efface les clips non sauvegardés, les images et les événements sans clip de cette caméra |

Sous le mode pluie, un texte dit ce qui agit maintenant :

- « 🌧️ Pluie en ce moment : mode pluie actif »
- « ☔ Pluie forte en ce moment : mode pluie actif »
- « 💨 Vent fort en ce moment : mode vent actif »
- « 🌫️ Brouillard cette nuit : mode brouillard actif »

La pluie passe avant le brouillard, le brouillard avant le vent. Les modes ne changent jamais les réglages gardés : la pluie finie, tout revient comme avant. La météo est relue toutes les 10 min.

> Les clips sauvegardés depuis la WebApp et les clips repérés par Claude ne sont **jamais** effacés par la durée de garde.

### Détection du mouvement

| Curseur | Plage | Effet |
|---|---|---|
| Sensibilité du mouvement | 1 à 5 : faible, moyenne −, normale (3, au départ), élevée, très élevée | 1 ignore les petits mouvements ; 5 voit un chat ou un oiseau la nuit |
| Durée minimale d'un mouvement | « aucune » (0) à 30 s ; 1 s au départ | un mouvement plus court n'ouvre pas d'événement |
| Feuillage : nombre de zones à partir duquel le mouvement est du feuillage | « coupé » (0) à 60 | un mouvement qui touche au moins ce nombre de zones sur 30 % de ses images est étiqueté feuillage, en **vert** dans la frise de la WebApp |
| Pluie : nombre moyen de zones hautes par minute à partir duquel c'est de la pluie | « coupé » (0) à 60 | au-delà, le mouvement est étiqueté pluie, en **bleu** dans la frise |
| Pluie : hauteur minimale d'une zone (en % de la hauteur de l'image) | 1 à 100 %, 10 au départ | ce qui compte comme « zone haute » (une goutte éclairée fait un trait vertical) |

Exemple pour la pluie : 6 zones hautes par minute pendant un clip de 2 min, c'est 12 zones au total, soit une moyenne de 6.

Les étiquettes feuillage et pluie sont posées 1 à 2 min après la fin du mouvement. Elles ne coupent rien : elles servent à trier la frise (Claude regarde ces clips comme les autres). À ne pas confondre avec le **mode pluie** (la météo). Plus de détails : [Pluie, brouillard, vent, feuillage, yeux](../../../2-cameras/cameras-meteo/README.md).

### Direct dans la WebApp

Quatre curseurs de 1 à 25 images par seconde (25 s'affiche « toutes ») :

- « Direct 4K · PC » et « Direct 4K · téléphone » ;
- « Direct léger · PC » et « Direct léger · téléphone ».

« PC » = écran de 1024 px de large et plus ; « téléphone » = en dessous. Moins d'images par seconde allège le réseau et le mini PC (un direct 4K à 10 images/s fait environ 17 Mb/s, trop pour un téléphone). Le changement vaut tout de suite, sans couper le direct.

### Invité

« Images par seconde (Chez Matou) » : de 1 à 25 (2 au départ), pour les vignettes et la vue agrandie de la page [Chez Matou](../../chez-matou/chez-matou/README.md), sur PC comme sur téléphone.

## Invité

Le bloc « Invité » décide de ce que permet la page [Chez Matou](../../chez-matou/chez-matou/README.md). Cinq interrupteurs « Activé » / « Coupé », **tout coupé au départ** :

| Interrupteur | Aide affichée |
|---|---|
| Invité du réseau | « Interrupteur général : coupé, la page et toutes ses fonctions sont refusées. » |
| Voir les deux caméras des perruches | « Seulement voliere-interieur et voliere-exterieur, en direct léger. » |
| Ouvrir et fermer les volets | « Monter, descendre, stop. » |
| Allumer et éteindre les lampes | « Par zone, sans réglage de luminosité. » |
| Gérer les climatisations | « Marche, consigne, mode et ventilateur (pas les ailettes). » |

Le changement vaut aussitôt : la page invité relit ces interrupteurs à chaque demande. Dessous, l'adresse de la page (`https://chezmatou.local:8080/chezmatou`, sans la clé) et le rappel : « La clé de la page (LAN_KEY) reste dans le .env du mini PC : elle n'est jamais affichée ici. » Le lien complet avec la clé est dans le QR code de l'onglet [Invité](../../webapp/webapp-invite/README.md) de la WebApp.

## Alerte d'intrusion

Après une intrusion (le bouton rouge de Home, ou la détection d'intrusion du salon), **le fond de la WebApp et celui de House Sync passent au rouge** et le restent jusqu'à ce que tu les remettes à zéro ici.

- Une ligne dit « Intrusion le … : le fond est rouge. » ou « Aucune intrusion : le fond est normal. ».
- Le bouton **Remettre le fond à zéro** (grisé quand il n'y a rien à remettre) rend aux deux pages leur fond normal, au plus 15 secondes plus tard sur celle qui est ouverte.

## Allumage au coucher du soleil

- « Allumer les lampes au coucher du soleil » : Activé (au départ) / Coupé. Aide : « Chaque jour, le salon, la cuisine et l'entrée s'allument à pleine puissance. House Sync calcule l'heure du coucher (le pont Hue n'a pas de position). »
- « Prochain allumage » : jour et heure de Paris (« mercredi 18 nov. à 17:12 »), ou « aucun (coupé) ».
- « Décalage » : par exemple « 30 min avant le coucher » (réglé dans la configuration du mini PC, pas ici).

L'allumage a lieu une fois par jour. Si House Sync était arrêté à l'heure prévue, il rattrape jusqu'à 60 min après, jamais plus tard. Les lampes concernées sont fixées dans la configuration ; voir [Lumières](../../../3-maison/lumieres/README.md).

## Volets

Les réglages des volets à servos (les volets Nice, pilotés par des servos qui appuient sur les télécommandes murales ; voir [Volets](../../../3-maison/volets/README.md)).

- « Adresse de l'ESP32 des servos » : `http://192.168.1.115` au départ.
- Trois sous-titres : **Salon**, **PC**, **Porte**. Pour chacun, trois ordres : **Monter**, **Descendre**, **Stop**, avec cinq champs :

| Champ | Sens |
|---|---|
| Canal (0-15) | la sortie de la carte des servos où est branché ce servo |
| Départ (°) | l'angle de repos, de −90 à 90 |
| Arrivée (°) | l'angle qui appuie sur la touche |
| Vitesse (°/s, 0 = max) | la vitesse du mouvement |
| Attente (s) | combien de temps la touche reste appuyée |

- Un champ est enregistré quand on le quitte (ou avec Entrée). Valeur refusée : « Ce réglage n'a pas pu être enregistré (valeur refusée ou House Sync muet). Réessaie. » et le champ revient à la valeur gardée.
- **Tester** (en bout de ligne) : joue l'ordre avec les réglages enregistrés (aller, attente, retour, puis le servo est relâché pour ne pas forcer).
- **Origine** : met seulement le servo à 0°, à la vitesse réglée.
- Les deux boutons sont grisés pendant l'essai. Si l'ESP32 ne répond pas : « L'ESP32 des servos ne répond pas : le test n'est pas parti. »
- Au départ, PC et Porte ont des angles à 0 : rien ne bouge tant qu'ils ne sont pas saisis.

La WebApp utilise ces mêmes réglages à chaque ordre de volet.

---

Précédente : [Onglet Automatisations](../sync-automatisations/README.md) · Suivante : [Onglet Documentation](../sync-documentation/README.md)
