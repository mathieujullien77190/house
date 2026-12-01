[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Les réglages des caméras

Chaque caméra a son bloc de réglages dans House Sync (onglet **Réglages**, un bloc repliable par caméra, titré de son nom). Chaque clic ou curseur relâché est enregistré tout de suite ; un échec s'affiche (« Ce réglage n'a pas pu être enregistré : House Sync ne répond pas. Réessaie. »).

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
| **Orientation** | Paysage / Portrait / Portrait droit | Portrait : caméra posée de côté, l'image est tournée d'un quart de tour. Portrait droit : caméra tournée dans ses propres réglages, son flux est déjà en portrait |

- « La nuit » est pensé pour la volière : le jour, tout y bouge ; la nuit, un mouvement compte.
- Sous le mode pluie, une ligne dit ce qui est actif en ce moment, par exemple « 🌧️ Pluie en ce moment : mode pluie actif » ou « 🌫️ Brouillard cette nuit : mode brouillard actif ». Le titre du bloc porte le même pictogramme.
- L'orientation ne s'applique qu'aux **nouveaux** événements : un clip garde celle qu'avait la caméra quand il a été pris.
- Les modes météo ne changent jamais les réglages gardés : quand il ne pleut plus, tout revient comme avant.

Détail des modes : [pluie, brouillard, vent, feuillage, yeux](../cameras-meteo/README.md).

## Détection du mouvement

| Réglage | Choix | Effet |
|---|---|---|
| **Sensibilité du mouvement** | 1 faible, 2 moyenne −, 3 normale (défaut), 4 élevée, 5 très élevée | Plus haut : de plus petits mouvements comptent |
| **Durée minimale d'un mouvement** | 0 (« aucune ») à 30 s, 1 s au départ | Un mouvement plus court est ignoré |
| **Feuillage** | 0 (coupé, défaut) à 60 zones | Un mouvement qui fait au moins ce nombre de zones sur 30 % de ses images devient vert (feuillage) dans la frise |
| **Pluie : nombre moyen de zones hautes par minute** | 0 (coupé, défaut) à 60 | Un mouvement qui atteint cette moyenne devient bleu (pluie) |
| **Pluie : hauteur minimale d'une zone** | 1 à 100 % de la hauteur de l'image, 10 % au départ | Taille à partir de laquelle une zone compte comme un trait de pluie |

Ces réglages sont renvoyés à l'enregistreur chaque minute. Voir [enregistrement et détection](../cameras-enregistrement/README.md).

## Direct dans la WebApp

Quatre curseurs, de 1 à 25 images par seconde (25 au départ ; « toutes » à 25) :

- **Direct 4K · PC** et **Direct 4K · téléphone** ;
- **Direct léger · PC** et **Direct léger · téléphone**.

« PC » = écran de 1024 px et plus ; « téléphone » = en dessous. La valeur part au relâchement du curseur, seulement si elle a changé, et s'applique tout de suite au flux de go2rtc. Moins d'images : moins de travail pour le mini PC et moins de débit.

Un dernier curseur, **Images par seconde (Chez Matou)** (1 à 25, 2 au départ), règle les directs de la page invité pour cette caméra.

Voir [le direct](../cameras-direct/README.md).

## Ce qui n'est pas ici

- La **zone de surveillance** se dessine dans la WebApp (page de la caméra, bouton « Zone de surveillance », PC seulement).
- Le **zoom optique** se commande dans la WebApp. Voir [le zoom](../cameras-zoom/README.md).
- Le **PoE** (allumer, éteindre) se commande dans la WebApp. Voir [le PoE](../cameras-poe/README.md).
- Les autres blocs de l'onglet Réglages (Invité, Allumage au coucher du soleil, Volets) : voir [Réglages de House Sync](../../4-applications/house-sync/sync-reglages/README.md).

---

Précédente : [Clips, garde et ménage](../cameras-clips/README.md) · Suivante : [Pluie, brouillard, vent, feuillage et yeux](../cameras-meteo/README.md)
