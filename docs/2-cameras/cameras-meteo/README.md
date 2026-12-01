[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Pluie, brouillard, vent, feuillage et yeux

Dehors, la pluie, le brouillard, le vent et les feuilles font bouger l'image et donnent des clips inutiles. Plusieurs réglages par caméra les évitent ou les signalent ; la nuit, la recherche des yeux fait l'inverse : elle attrape un animal qui bouge à peine.

Il y a deux familles :

- les **modes météo** (pluie, vent, brouillard) **coupent les clips** quand la météo le dit ;
- les **étiquettes** (feuillage, pluie) **gardent les clips** mais les colorent dans la frise.

## Les modes météo

House Sync lit la météo d'**Open-Meteo** toutes les **10 minutes**, pour la position de la maison.

| Mode | Quand il s'applique | Pictogramme |
|---|---|---|
| **Mode pluie** | Pluie (y compris pluie faible et averses faibles) ou au moins 2,5 mm dans l'heure ; ☔ pour la pluie forte (fortes pluies, averses violentes, orage) | 🌧️ ou ☔ |
| **Mode vent** | Vent de plus de **20 km/h** | 💨 |
| **Mode brouillard** | Brouillard, **la nuit seulement** (du coucher au lever du soleil) : les gouttelettes éclairées par l'infrarouge déclenchent la détection | 🌫️ |

- La bruine et la pluie verglaçante faible ne comptent pas comme pluie.
- Quand un mode s'applique : **pas de clips** (la détection est coupée) et **une image toutes les 5 s** à la place, pour ne rien rater.
- Quand la météo redevient calme, les réglages de la caméra reviennent tout seuls.
- Si plusieurs s'appliquent : pluie avant brouillard avant vent.
- Le vent n'a pas de marge : autour de 20 km/h, le mode peut basculer d'une lecture à l'autre.
- Chaque mode s'allume par caméra (Réglages, bloc de la caméra : « Mode pluie », « Mode vent », « Mode brouillard »), OFF au départ.
- Le pictogramme apparaît sur le direct de la caméra dans la WebApp et dans le titre de son bloc de réglages.

> Un clip manque une nuit de pluie ? C'est voulu : regarde les images de la frise, gardées toutes les 5 s pendant le mode.

## L'étiquette feuillage (vert)

Des feuilles qui bougent font **beaucoup de petites zones** partout dans l'image.

- Réglage **Feuillage** : de 0 (coupé, défaut) à 60 zones.
- Un mouvement est étiqueté **feuillage** s'il compte au moins ce nombre de zones sur au moins **30 % de ses images** (et au moins 5 images).
- Le clip est gardé, mais **vert** dans la frise.

## L'étiquette pluie (bleu)

La pluie fait des **traits verticaux** (les gouttes éclairées).

- Deux réglages : **nombre moyen de zones hautes par minute** (0 = coupé, défaut, jusqu'à 60) et **hauteur minimale d'une zone** (en % de la hauteur de l'image, 10 % au départ).
- On compte toutes les zones au moins aussi hautes, sur toutes les images, divisées par la durée du clip et ramenées à la minute. Exemple : sur un clip de 2 min, un seuil de 6 par minute demande 12 zones.
- Atteint : le clip est **bleu** dans la frise.
- À ne pas confondre avec le **mode pluie** : l'étiquette ne coupe rien, elle dit seulement « c'était sûrement de la pluie ».

## Quand les couleurs arrivent

Les étiquettes sont calculées **1 à 2 minutes après la fin** du mouvement (le temps que toutes ses zones soient notées et que son clip soit fait), sur tout le mouvement. Avant, le bloc est orange. Le scan de Claude attend l'étiquette, puis regarde aussi les clips verts et bleus.

## La recherche des yeux (violet)

La nuit, les yeux d'un chat ou d'un renard renvoient l'infrarouge de la caméra : deux petits points très clairs qui apparaissent d'un coup.

- Réglage **Recherche des yeux (la nuit)**, OFF au départ.
- Elle ne tourne que de **30 min après le coucher** du soleil à **30 min avant son lever**, et seulement quand la détection de la caméra tourne. L'indicateur 👁️ du direct le montre.
- L'enregistreur regarde une image 4K toutes les 2 s environ (peu de travail). Un point compte s'il est très clair et beaucoup plus clair qu'à l'image d'avant ; une tache de 2 à 150 points est un reflet (plus petit : du bruit ; plus grand : le corps de l'animal).
- **Un reflet compte comme un mouvement** : il ouvre un événement, donc un clip. Son cadre est dessiné en rouge sur la vidéo comme les autres contours.
- Le clip est **violet** dans la frise.
- Les yeux ne se voient que quand l'animal regarde la caméra : certains passages ne donnent qu'un ou deux reflets.

## Priorité des couleurs

Couleurs de Claude (rouge humain, cyan oiseau, jaune chat, marron autre animal, fuchsia autre) > violet (yeux) > bleu (pluie) > vert (feuillage) > orange (mouvement). Voir [l'enregistrement](../cameras-enregistrement/README.md) et [les réglages](../cameras-reglages/README.md).

---

Précédente : [Les réglages des caméras](../cameras-reglages/README.md) · Suivante : [Le zoom](../cameras-zoom/README.md)
