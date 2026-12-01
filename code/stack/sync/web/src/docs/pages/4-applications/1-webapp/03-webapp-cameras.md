# L'onglet Caméras

L'onglet Caméras montre le direct de toutes les caméras en mosaïque, puis les clips sauvegardés et les clips repérés par Claude. Un clic sur une vignette ouvre la [page de la caméra](#webapp-camera). Le fonctionnement des caméras elles-mêmes est dans [Le direct](#cameras-direct) et [Enregistrement et détection](#cameras-enregistrement).

Sans aucune caméra connue, l'onglet dit « Aucune caméra : House Sync n'a encore rien écrit. »

## La mosaïque

Une vignette par caméra, toujours dans le même ordre : `voliere-interieur`, `voliere-toit`, `voliere-exterieur`, `salon-de-jardin`, `potager`, `portail`, `pommier-inverse`, `pommier`, puis toute autre caméra.

- **Grand écran** (1024 px et plus) : trois colonnes. À gauche l'intérieur de la volière avec le toit dessous ; au milieu l'extérieur de la volière, en portrait (la caméra est posée de côté) ; à droite le salon de jardin avec le potager dessous. Deuxième rangée : portail, pommier-inverse (en portrait, sous l'extérieur), pommier.
- **Téléphone** : une seule colonne, dans le même ordre de haut en bas.
- Le direct des vignettes est le flux léger. Il est coupé quand la page est cachée et quand on ouvre la page d'une caméra.

### Une vignette

| Élément | Sens |
|---|---|
| Image | le direct de la caméra (une caméra posée de côté est tournée d'un quart de tour) |
| Pastille devant le nom | **verte** : caméra allumée ; **rouge** : caméra éteinte (son port PoE est coupé) |
| Bordure rouge | la caméra est éteinte |
| Cadre noir « Caméra éteinte » | port PoE coupé ; sous le nom, « Éteinte » |
| Cadre noir « Caméra en démarrage… » | elle vient d'être rallumée et n'envoie pas encore d'image ; sous le nom, « Démarrage… » |
| « Direct indisponible : go2rtc ne répond pas. » | la caméra est allumée mais le relais vidéo (go2rtc) ne donne pas d'image |
| Cadre noir « Pas encore de flux » | caméra prévue mais pas encore branchée (potager, portail, pommier, pommier-inverse tant que House Sync ne les connaît pas) ; un clic ne fait rien ; pied « Aucun événement » |
| Bordure bleue au survol | la vignette est cliquable |

### Les indicateurs posés sur l'image

En bas à gauche du direct, selon la caméra. Un toucher sur un indicateur ouvre une **infobulle** qui l'explique (elle se ferme par un autre clic, Échap, ou seule après 6 s) ; ce toucher n'ouvre pas la caméra.

| Indicateur | Sens |
|---|---|
| Bloc de température (« 9,5° ») | la température du détecteur Hue de la caméra : « motion exterieur » pour `voliere-exterieur`, « motion interieur » pour `voliere-interieur` ; infobulle « Température 9,5 °C » |
| 🌧️ | mode pluie actif : il pleut, la détection de mouvement est coupée, une image est gardée toutes les 5 s |
| ☔ | forte pluie, même effet |
| 🌫️ | mode brouillard actif (la nuit) : détection coupée, une image toutes les 5 s |
| 💨 | mode vent actif (vent fort, au-dessus de 20 km/h) : détection coupée, une image toutes les 5 s |
| 🏃 | « Détection de mouvement active » : la caméra enregistre des clips en ce moment, selon ses réglages |
| 👁️ | « Recherche des yeux active » : la nuit, la caméra cherche les reflets des yeux à l'infrarouge |
| Rond avec une ampoule | la lampe « Perruche » (sur `voliere-interieur`) : ampoule **orange** (ou la couleur de la lampe) allumée, plus pâle quand la luminosité baisse ; **grise** éteinte ; **rouge** injoignable |
| Rond avec un radiateur | le chauffage de la volière (sur `voliere-interieur`) : pastille **verte** allumé, **rouge** éteint |

La lampe et le radiateur se **commandent** d'un clic, au lieu d'une infobulle :

- la lampe s'allume ou s'éteint (rien si elle est injoignable) ;
- le chauffage allumé s'éteint ; éteint, le clic propose une durée de **5, 15 ou 30 min** (il ne s'allume jamais sans durée). Le survol rappelle l'état (« Chauffage allumé »).

Les modes pluie, brouillard, vent et yeux sont expliqués dans [Météo et yeux](#cameras-meteo).

### Le pied de la vignette

Sous le nom, le dernier événement de la caméra : « Dernier : person · 25/10/2026 14:51 · 15 s » (l'étiquette du mouvement, le début du **clip** et sa durée ; la durée n'apparaît qu'une fois la vidéo lue). Sans événement : « Aucun événement ».

- **« Non lu »** (pastille bleue) : le clip n'a encore été ouvert sur **aucun** appareil.
- **« Lu ✓ »** (gris) : il a été ouvert, ici ou sur un autre appareil.
- Un clic sur cette ligne ouvre la caméra **directement sur ce clip** ; un clic ailleurs sur la vignette ouvre la caméra en direct.

## Clips sauvegardés

Sous la mosaïque, la section « Clips sauvegardés » : les clips gardés **pour toujours** (jamais effacés par le ménage, voir [Clips, garde et ménage](#cameras-clips)).

- Une vignette par clip (une image fixe du clip), quatre par rangée sur grand écran.
- Vide : « Aucun clip sauvegardé : ouvre un clip dans une caméra et choisis « Sauvegardé » pour le garder pour toujours. »
- Un clic ouvre la page de la caméra sur ce clip, lancé.
- En haut à droite de chaque clip, un **rond d'emoji** : « ＋ » tant qu'il n'y en a pas. Un clic ouvre un petit champ d'**un seul emoji** (le clavier du système) ; Entrée ou un clic ailleurs l'enregistre, Échap annule, un champ vide le retire. Il est visible sur tous les appareils.
- Un clip ouvert sur place (lecture dans la section) a : « ⛶ » pour le plein écran, l'interrupteur « Non sauvegardé / Sauvegardé » (passer à « Non sauvegardé » le rend au ménage habituel ; il quitte la liste au retour) et le bouton de partage. Retour : « ← Clips sauvegardés ».
- Messages : « Chargement des clips sauvegardés… », « Les clips sauvegardés n'ont pas pu être lus. », « Le clip n'a pas pu être libéré. »

## Repérés par Claude

Encore dessous, la section **« Repérés par Claude »**, seulement quand des clips attendent : « Le Claude du mini PC a vu quelque chose dans ces clips : un humain, un oiseau, un chat, un autre animal ou autre chose d'inhabituel. « Garder » les met dans les clips sauvegardés, « Jeter » les rend au ménage habituel. »

- Chaque clip : une image fixe, l'icône de la catégorie devant le nom de la caméra (👤 humain, 🐦 oiseau, 🐈 chat, 🦊 autre animal, ❓ autre), une pastille de la couleur de la catégorie (celle de la frise) avec son nom et la note courte (« Chat : chat roux »), le modèle qui l'a vu.
- Un clic sur l'image ouvre la caméra sur ce clip.
- **Garder** : le clip est aussi sauvegardé (il apparaît dans les clips sauvegardés au prochain chargement de l'onglet).
- **Jeter** : il retourne au ménage habituel (il sera effacé après la durée de garde).
- Dans les deux cas il quitte la liste. Un échec affiche « La décision n'a pas pu être envoyée. »
- Tant qu'il n'est pas jugé, un clip repéré n'est **jamais effacé**.

Un clip repéré garde la couleur de sa catégorie sur la frise même après la décision. Comment Claude regarde les clips : [Claude et les clips](#cameras-claude).
