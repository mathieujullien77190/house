[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# L'onglet Caméras

L'onglet Caméras montre le direct de toutes les caméras en mosaïque, puis les clips sauvegardés. Un clic sur une vignette ouvre la [page de la caméra](../webapp-camera/README.md). Le fonctionnement des caméras elles-mêmes est dans [Le direct](../../../2-cameras/cameras-direct/README.md) et [Enregistrement et détection](../../../2-cameras/cameras-enregistrement/README.md).

Sans aucune caméra connue, l'onglet dit « Aucune caméra : House Sync n'a encore rien écrit. »

## La mosaïque

Une vignette par caméra, toujours dans le même ordre : `voliere-interieur`, `voliere-toit`, `voliere-exterieur`, `salon-de-jardin`, `potager`, `portail`, `salon`, `pommier-inverse`, `pommier`, puis toute autre caméra.

- **Grand écran** (1024 px et plus) : trois colonnes. À gauche l'intérieur de la volière avec le toit dessous ; au milieu l'extérieur de la volière, en portrait (la caméra est posée de côté) ; à droite le salon de jardin avec le potager dessous. Deuxième rangée : le portail avec le salon collé dessous, pommier-inverse (en portrait, sous l'extérieur), pommier.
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

Les modes pluie, brouillard, vent et yeux sont expliqués dans [Météo et yeux](../../../2-cameras/cameras-meteo/README.md).

### Le pied de la vignette

Sous le nom, le dernier événement de la caméra : « Dernier : person · 25/10/2026 14:51 · 15 s » (l'étiquette du mouvement, le début du **clip** et sa durée ; la durée n'apparaît qu'une fois la vidéo lue). Sans événement : « Aucun événement ». La caméra du salon n'a pas de ligne du tout (elle n'a ni clip ni événement).

- **« Non lu »** : le clip n'a encore été ouvert sur **aucun** appareil. La pastille a la **couleur du mouvement** : humain rouge, oiseau cyan, chat jaune, autre animal marron, autre fuchsia, yeux violet, mouvement ordinaire orange.
- **« Lu ✓ »** (gris) : il a été ouvert, ici ou sur un autre appareil.
- Un clic sur cette ligne ouvre la caméra **directement sur ce clip** ; un clic ailleurs sur la vignette ouvre la caméra en direct.

## Clips sauvegardés

Sous la mosaïque, la section « Clips sauvegardés » : les clips gardés **pour toujours** (jamais effacés par le ménage, voir [Clips, garde et ménage](../../../2-cameras/cameras-clips/README.md)).

- Une vignette par clip (une image fixe du clip), quatre par rangée sur grand écran.
- Vide : « Aucun clip sauvegardé : ouvre un clip dans une caméra et choisis « Sauvegardé » pour le garder pour toujours. »
- Un clic ouvre la page de la caméra sur ce clip, lancé.
- Sous chaque vignette (et au-dessus du lecteur d'un clip ouvert), le **nom du clip**, un champ texte que tu peux changer : 60 caractères au plus ; Entrée ou un clic ailleurs l'enregistre, Échap annule, un champ vide retire le nom. Il est visible sur tous les appareils.
  - **Claude propose le nom** tout seul, dans la minute qui suit la sauvegarde : une description très simple, de un à quatre mots (« chat noir et blanc », « corneille », « personne en rouge », « hérisson »). Tant qu'il n'a pas répondu, le champ est vide avec « nom en cours… ».
  - Un nom que tu as écrit n'est **jamais remplacé** par Claude. Si tu vides le champ, Claude en reproposera un.
- Un clip ouvert sur place (lecture dans la section) a : « ⛶ » pour le plein écran, l'interrupteur « Non sauvegardé / Sauvegardé » (passer à « Non sauvegardé » le rend au ménage habituel ; il quitte la liste au retour) et le bouton de partage. Retour : « ← Clips sauvegardés ».
- Messages : « Chargement des clips sauvegardés… », « Les clips sauvegardés n'ont pas pu être lus. », « Le clip n'a pas pu être libéré. »

---

Précédente : [Home et la vue 3D](../webapp-home/README.md) · Suivante : [La page d'une caméra](../webapp-camera/README.md)
