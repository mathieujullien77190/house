# House3D – la maison et le jardin en 3D (Home)

Toute la maison et son jardin en Three.js (en mètres) : c'est ce que montre **Home** (`../Home/CLAUDE.md`), qui la charge à part (`React.lazy`). La scène est construite une fois, dessinée seulement quand quelque chose change, jamais hors écran, et démontée avec `forceContextLoss`.

La scène est **finie** : le détail de chaque objet (cotes, couleurs, places relevées sur photos) est dans les commentaires du code, pas ici. Cette page ne garde que ce qu'il faut savoir pour y toucher sans rien casser.

## Architecture

Le moteur 3D ne sait rien de React.

- `House3D.tsx` : **le conteneur**. État React (lumière, vue Matrix, légende), hooks de la maison (`useLampPlan`, `useShutters`, `useAcUnits`, `usePlugControl`, `useSensors`, `useWeather`), dérivations pures dans `sceneState.ts`, répercutées par `bindings.ts` (un effet par source de données).
- `UI.tsx` (`House3DUI`) : le rendu pur. Boutons « Vue du dessus », « Réinitialiser la vue », « Vue Matrix », « Légende » (hors vue Matrix seulement), compte des lampes allumées, choix de la lumière.
- `engine.ts` (`createEngine(host, quality, hooks)` → `{ handle, dispose }`) : rendu WebGL, caméra et contrôles, rendu à la demande, pendule, vue Matrix, légende, jour.
- `picking.ts` : souris et clics ; `warnings.ts` : warnings de mouvement ; `ports.ts` : voyants de port des deux switchs ; `linkIcons.ts` : icônes du type de liaison des traits ; `tv.ts` : écrans ; `matrix.ts` : vue Matrix ; `legend.ts` : légende des plantes ; `layers.ts`, `spill.ts` : les deux couches.

**Règle** : le composant parle au moteur par la poignée (`SceneHandle`, `types.ts`) et par les rappels (`EngineHooks`, relus à chaque clic). Ajouter une donnée de la maison = un état dans `sceneState.ts` + un effet dans `useSceneBindings`, jamais de React dans `engine.ts`.

## Fichiers

À la racine, ce qui sert à toute la scène ; un sous-dossier par partie. Dans un sous-dossier : voisins par `./`, le reste par `@/components/House3D/…`.

- `helpers.ts` (`buildScene`) : assemble `shell`, `furniture`, `garden` (leur **genre**), partage les matériaux, fond le statique, règle les ombres. `merge.ts` : `shareMaterials`, `mergeStatic`, `kindOf`.
- `constants.ts` (pièces, caissons, fenêtres, `QUALITY`, textes), `primitives.ts` (pavé, cylindre, matériau, `fixtureBulb`, `noShadow`, prises), `textures.ts` (textures dessinées et photos de `web/public/house3d/`), `materials.ts`, `lighting.ts`, `shutters.ts`, `live.ts`, `light.ts`, `reolink.ts`, `library.ts` + `libraryData.ts` (bibliothèque **générée** depuis le projet « order », copie à sa date).
- `kitchen/` : la cuisine. `house/` : le gros œuvre (`shell.ts` appelle les constructeurs ; `walls.ts` : les outils ; `parquet.ts` : un seul `InstancedMesh` pour toutes les pièces de `shell.floors`). `furniture/` : le mobilier, une pièce par fichier. `garden/` : le jardin (`garden.ts` appelle les constructeurs ; `plan.ts` : du plan à la scène ; `layout.ts` : repères `SITE` ; `branches.ts` : plantes par lots).

**Axes** : x croît vers le nord, z vers l'est (pas les axes du plan). Le jardin vient du plan de la maison à 39 unités le mètre (`gardenX`, `gardenZ`).

**L'ordre compte** : un tirage `seeded(n)` se consomme dans l'ordre des appels. Déplacer du code qui partage un tirage change les formes ; un nouvel objet tire dans son propre `seeded`.

## La scène suit la maison

Ce qui s'anime ou se clique est marqué dans `userData` par son constructeur et retrouvé par un parcours de la scène.

| Marque (`userData`) | Posée par | Lue par |
|---|---|---|
| `fixture`, `fixtureName` | `fixtureBulb` | `lighting.ts` |
| `shutter`, `area` | `windowOnWall` | `shutters.ts` |
| `acUnit`, `acLed` | les pièces à clim | `live.ts` |
| `camera` (nom de la vraie caméra) | `reolink` | `live.ts`, `warnings.ts` |
| `warning` (`{ camera, id }`) | `warnings.ts` | `picking.ts` |
| `clockHand` | `furniture/nook.ts` | `live.ts` |
| `tv`, `tvFacing` | `furniture/living.ts`, `office.ts` | `tv.ts`, `picking.ts` |
| `portSwitch` (1 ou 2 : l'`InstancedMesh` des huit voyants de port d'un switch) | `library.ts` (`portLightsOf` de `ports.ts`) | `ports.ts` (`createPortLights` : vert si le switch alimente la caméra du port d'après `/poe`, `usePortStates`, sombre sinon ; `CAMERA_SWITCH` dit quelle caméra est sur quel switch) |
| `laptop` (le portable ouvert sur la table basse) | `furniture/living.ts` | `picking.ts` (trait WiFi depuis la box ; `reachOf` : appareil de la box `pc-portable`) ; il porte aussi `solid` |
| `phone` (le téléphone à plat sur la table ronde) | `furniture/dining.ts` | `picking.ts` (trait WiFi depuis la box ; `reachOf` : appareil de la box `Core-M6`) ; il porte aussi `solid` |
| `solid` (le switch 1, le switch 2, le mini PC, le portable) | `library.ts` | `matrix.ts` (blanc plein) |
| `googleHome` (le galet de l’enceinte Google Home Mini, à côté de l’aloès sur le meuble télé) | `furniture/living.ts` | `matrix.ts` (blanc plein), `picking.ts` (trait WiFi depuis la box) |
| `plug`, `plugLed` | `cageComfort` (`garden/aviary.ts`) | `picking.ts`, `bindings.ts`, `matrix.ts` |
| `espBoard` (`shutters`, `servos`) | `furniture/office.ts` | `matrix.ts`, `picking.ts` |
| `freebox` (le groupe du boîtier de la box) | `library.ts` | `matrix.ts` (blanc plein), `picking.ts` |
| `tvBox` (la box de la télé, dans le meuble télé) | `furniture/living.ts` | `matrix.ts` (blanc plein), `picking.ts` (un trait vers l'écran de la télé, branchée par câble) |
| `hueBridge` (le groupe du pont Hue : carré et anneau) | `library.ts` | `matrix.ts` (blanc plein), `picking.ts` (traits vers toutes les lampes de la scène, `lighting.lamps()`, couleur de leur état : `HUE_LINK_COLORS` jaune allumée, gris éteinte, rouge injoignable) |
| `lampBulb` | `lighting.ts` | `matrix.ts` |
| `plant`, `plantBox` | `named`, `plantAt` (`legend.ts`) | `legend.ts` |
| `noShadow` | `noShadow` | `buildScene` |

- **Lampes Hue** : une `PointLight` par lampe, partant du luminaire qui porte son nom (sinon le plus proche, sinon une ampoule nue) ; éteinte, elle est cachée. Une lampe hors de l'espace de vie n'est là que si son luminaire est nommé (`LAMP_FIXTURES`).
- **Volets** : la part fermée d'après leur **dernier ordre** (`SHUTTER_KEYS`). **Clims**, **prise de la cage**, **pendule**, **état des caméras** (switch PoE, vue Matrix), **températures** (vue Matrix) : relus par les hooks.
- **Warnings de mouvement** (`motionKindsOf`, relus toutes les 5 s) : un triangle au-dessus de chaque caméra dont le **dernier** clip n'est pas lu (la couleur de la **catégorie** s'il est repéré par Claude, `claudeKindOf` de `lib/claudeFlag.ts`, même bleu ou vert : humain rouge, oiseau cyan, chat jaune, autre animal marron, autre fuchsia, `WARNING_COLORS` de `warnings.ts`, les teintes des blocs de la frise ; violet si `eyes` ; orange sinon) ; ignorés : `rain`, `foliage` (sauf repérés par Claude), clip effacé, caméra en mode pluie ou vent (`rain` de `/direct` autre que `off`), clip pas encore montrable (`isClipShown` de `lib/clipShown.ts` : pas regardé par Claude, mouvement en cours ; sauf caméras des perruches). Un clic ouvre la caméra sur ce clip.
- **Clics**, dans cet ordre : oiseau du jardin ou renard (vue normale, voir « Suivi » plus bas), warning, ampoule (allume/éteint), clim, caméra (la plus proche de l'œil, pas derrière un écran ; ouvre l'onglet Caméras), radiateur de la cage, **source de traits** (vue Matrix seulement, voir « Les traits »), écran (montre la vue 3D prise d'une caméra de la scène, la suivante à chaque clic), fenêtre à volet (ordre contraire du dernier).
- **Lumière** : « Jour » (plein jour forcé, par défaut) ou « Heure actuelle » (le jour qui entre par les vitres, d'après météo et heure, et **le soleil à sa vraie place** : `sunPosition.ts` d'après la date, l'heure, `HOUSE_LATITUDE` et `HOUSE_LONGITUDE`, posé par `handle.setSun` d'`engine.ts` avec une zone d'ombre de 28 m au lieu de 16 ; pris **une fois à l'ouverture** (`sunAt` de `House3D.tsx`), jamais rafraîchi : recharger la page ; « Jour » : soleil fixe) ; gardé dans `localStorage` `house-3d-light`.
- **Vue Matrix** : les arêtes seules, une teinte par genre, couleurs selon le thème de la page ; ce qu'on pilote dit son état en couleur. Sur téléphone, la scène **s'ouvre** en vue Matrix (`QUALITY.phone.matrixStart`) ; sur ordinateur, en vue normale ; le bouton passe de l'une à l'autre sur les deux.
- **Vue Matrix, couleurs d'une clim** : cercles (`deviceRings`), température (`createAcLabels`) et barres de signal (`createSignalLabels.apply(signals, powers)`) : vert en marche, orange éteinte, rouge injoignable (`acPowersOf` : `true`, `false`, `null`) ; le radiateur de la cage reste vert ou rouge.
- **Signal WiFi** (vue Matrix, `createSignalLabels` de `matrix.ts`) : trois barres comme sur un téléphone (`lib/wifiSignal.ts` : 3 vertes dès −60 dBm, 2 orange jusqu'à −72, 1 rouge, grises inconnu), `Sprite` de la taille des étiquettes de température, vus à travers les murs. Au-dessus de chaque clim (`rssi` de `/ac`), du radiateur de la cage (`rssi` de `/plug`), de la télé du salon (Freebox Player : appareil de `/box` dont le nom contient « Player », `boxPoll` toutes les 30 s) et des **deux cartes ESP32** (`esp-shutters`, `esp-servos` : appareils de `/box` dont le nom commence par `esp32` ; celle dont le nom contient « volet » est la carte des volets ; barres à deux hauteurs pour ne pas se mêler ; grises si la box la connaît sans signal, rien si elle ne la connaît pas). État : `signalsOf` (`sceneState.ts`) → `signalsKey` → `handle.signals`.
- **Les traits (vue Matrix seulement)** : un clic sur une **source** (`picking.setMatrix`) tire des traits à travers les murs vers ses **cibles** ; un second clic les enlève, quitter la vue Matrix aussi. Les sources, toutes en blanc plein (`solid`) :
  - **carte ESP32 du bureau** (`ESP_CONTROLS`) : vers les volets qu'elle commande (Somfy : cuisine ; servos : salon, PC, porte), chaque trait à la couleur de son volet (`MATRIX_SHUTTER` : violet fermé, bleu ciel ouvert, relue à chaque `tintLamps`) ;
  - **box** : vers les trois clims, les deux cartes, le radiateur de la cage, l'enceinte Google Home, le portable et le téléphone, **verts s'ils répondent, orange pour une clim éteinte, rouges s'ils ne répondent pas** (`reachOf` de `sceneState.ts` → `reachKey` → `handle.reach`). Pas de trait vers le Player (câblé) ;
  - **pont Hue** : vers toutes les lampes de la scène (`lighting.lamps()`), couleur de leur état (`HUE_LINK_COLORS` : jaune allumée, gris éteinte, rouge injoignable) ;
  - **box de la télé** (`tvBox`) : un trait blanc vers l'écran de la télé (HDMI).

  Sur chaque trait, un `Sprite` (`linkIcons.ts`, au milieu, dessiné par-dessus tout) dit la liaison : WiFi (box vers clims, cartes, radiateur, Google Home, portable, téléphone), Zigbee (pont Hue), RJ45 (les câbles dessinés), roue crantée (cartes ESP32 vers leurs volets : Somfy par radio, servos Nice ; pas du WiFi), HDMI. Pas de trait PoE.
  - **Câbles** : rose-rouge (`CABLE_COLOR`, 0xff3d81), une icône RJ45 au milieu, cachés par défaut ; montrés **en mode édition ou au clic sur la box** (`cableMode` d'`engine.ts`, `picking` `onBox`, `handle.cableEdit`). Le câble 1 est le lien de la box à la box de la télé (plus de trait droit).
- **Mode édition des câbles** (bouton « Câbles » de `UI.tsx`, **pas sur téléphone** : `canEdit = !mobile`, les câbles gardés s'y voient quand même) :
  - tous partent de `CABLE_START` (coin intérieur à droite quand on regarde le bureau, à terre : `ROOM.xMin + 0.05`, `ROOM.zMax - 0.05`) et avancent de `CABLE_STEP` (5 cm) par flèche (`CABLE_DIRECTIONS` : droite = −x, gauche = +x, avant = +z, arrière = −z, haut, bas) ; `extendCable` (`cables.ts`) n'ajoute un sommet qu'à un changement de direction, `shortenCable` est son inverse ;
  - « Ajouter un câble » crée le brouillon ; « Annuler » retire le dernier pas ; « Zoom sur le bout » approche la vue (`handle.focus`, `focusOn` : cible sur le point, caméra à 1,2 m dans la même direction) ; « Fini » le garde (`useCables` : `GET`/`PUT /cables` de l'API, tout remplacé d'un coup ; hors ligne, ils restent à l'écran) ;
  - un câble gardé se reprend (boutons « Câble N » : il devient le brouillon, garde son identifiant, `finishCable` le remet à sa place ; réduit à son départ il disparaît) et se supprime (« Supprimer » : `deleteCable`, retiré de l'API, sans confirmation) ;
  - `createCables` (`handle.cables.apply`) dessine un cylindre de 6 mm par tronçon et un nœud par sommet, marqués `userData.cable` : la vue Matrix les laisse tels quels.
- Le jardin ne change pas : ni saisons, ni météo. Seuls ses oiseaux bougent (voir « Les oiseaux du jardin »).

## Les oiseaux du jardin (`garden/birds/`)

Six oiseaux (`FLOCK` de `constants.ts` : deux moineaux, une mésange charbonnière, une mésange huppée, un chardonneret, un pigeon ramier) et un renard, à leur taille réelle, en vue normale seulement. Un décor : ils ne lisent rien de la maison. Ce sont des **oiseaux animés** (`animated/`), aux modèles et animations du banc d'essai `testObj`. L'ancien corps commun (testRetro) ne sert plus qu'au pic épeiche, prêt (allure, plan) mais absent de `FLOCK`.

| Fichier | Rôle |
|---|---|
| `types.ts` | tous les types (`BirdKind`, `Look`, `BirdModel`, `Pose`, `Perch`, `Trunk`, `Feeder`, `Places`, `Plan`, `PlanMaker`, `LiveBird`, `Flock`) |
| `constants.ts` | `SPECIES` (nom, longueur réelle, longueur du modèle : l'échelle est leur rapport), `FLOCK`, seuils des perchoirs et des troncs |
| `looks.ts` | `LOOKS` : l'allure de chaque espèce (couleurs, taches peintes, œil, bec, huppe, ailes). **Une nouvelle espèce de même corps = une entrée ici**, dans `SPECIES`, dans `FLOCK` et dans `PLANS` (`index.ts`) |
| `animated/` | les oiseaux animés : `data.ts` (**généré** par `code/stack/tools/build-birds.mjs <testObj>`, après le `build.mjs` de ce dossier : maillages, palettes, squelettes, animations à 24 images/s), `model.ts` (`buildAnimated` : maillages skinnés ; `apply` d'une `AnimatedPose` : deux animations mêlées, ailes ouvertes ou fermées, tassement du repos), `script.ts` (rester, sauter, marcher, voler : le déroulé d'une vie), `spots.ts` (les endroits : pelouse, barre de pergola, fil, table, arbre proche, mangeoire), `ground.ts` (une série au sol), `sparrow.ts`, `visitor.ts` (mésanges), `goldfinch.ts`, `pigeon.ts`, `fox.ts` (leurs vies), `bird.ts` (`createAnimated`) |
| `model.ts` | `buildBird(kind)` : un seul corps pour toutes les espèces (anneaux entre des sections tracées, peinture projetée de côté, bec à charnière, ailes, queue, pattes aux doigts articulés) |
| `pose.ts` | `applyPose` : les articulations d'après une `Pose` (marche, picorer, chanter, ailes, queue, sommeil, agrippé à un tronc…) ; `poseAt`, `restPose` |
| `flight.ts` | `arcOf` (la courbe d'un vol, au-dessus de la maison si elle est sur le chemin), `flyAt` (place, cap et pose en vol) |
| `steps.ts` | `createSchedule` (les étapes d'un plan mises bout à bout, oubliées une fois finies), `nap` (le somme) |
| `places.ts` | `placesOf(root)` : où vivent les oiseaux. Perchoirs = branches presque à plat des arbres (`limbsOf` de `branches.ts` : chaque `woodOf` garde ses tronçons) + endroits marqués par `markPerch` (`garden/perches.ts` : fil électrique, pergola, table, poubelles, bacs) ; troncs = tronçons épais et presque debout ; toit de la cage = `markRoof` ; mangeoire = `userData.feederTray` |
| `plans/woodpecker.ts` | la vie d'une espèce : un `PlanMaker` (`{ places, scale, seed }` → `Plan`, ou null si le jardin n'a pas ce qu'il lui faut). `plan.at(t)` rend la place des pieds, le cap et la pose |
| `notes.ts` | les notes de musique du chant (des `Sprite`) |
| `bird.ts` | `createBird(kind, plan)` : le modèle posé à chaque image là où le plan le dit |
| `index.ts` | `createFlock(root)` : la volée (`group`, `birds`, `update(dt)`, `show(on)`) |

- **Moteur** (`engine.ts`) : `createFlock` avant `splitLayers` (le groupe, nommé `garden`, est dessiné avec le jardin ; marqué, il n'est jamais fondu). `flock.update` au plus 30 fois par seconde, seulement quand la vue est à l'écran et que les oiseaux sont montrés. **C'est la seule chose qui redessine la scène en continu.**
- **Vue Matrix** : `flock.show(false)` : cachés, immobiles ; leurs maillages (`userData.bird`) ne sont pas redessinés en traits (`matrix.ts`).
- **Suivi** (`birdFollow.ts`) : un clic sur le corps d'un oiseau ou du renard (boule autour de son milieu, au moins 40 px ; passé à `createPicking` par `bird`, avant tout autre clic) amène la vue à 1,50 m (trois longueurs pour le renard) et la fait le suivre ; un clic sur lui ou ailleurs le lâche, et le pivot reprend sa distance d'avant.
- Les oiseaux ne portent **pas d'ombre** (l'ombre du soleil n'est refaite que sur demande).
- Un nouvel endroit où se poser : `markPerch(groupe, de, à, rayon, fil, étiquette)` dans le constructeur de l'objet (rayon 0 : une surface plate ; étiquette `'pergola'` ou `'table'`).
- Un nouvel oiseau animé : une entrée dans `BIRDS` du générateur, `AnimatedKind`, `SPECIES`, `FLOCK`, `PLANS` (`animated/bird.ts`).
- Moineaux : par terre, au plus 3 sauts de suite, 1 ou 2 coups de bec après chacun (`bout` de `ground.ts`) ; parfois se penchent, regardent ou se reposent ; après 10 à 18 séries, vol plus loin dans l'herbe ou sur la pergola (barre la plus proche du jardin, part sans glycine : `BAR` de `spots.ts`) et repos.
- Chardonneret : sauts comme les moineaux, mais il picore doucement et longtemps, chante parfois au repos, et va de temps en temps dans la mangeoire.
- Renard : sur le toit de la cage (`markRoof` d'`aviary.ts`) : d'un bout à l'autre d'une ligne du tour du toit (`ring` de `spots.ts`), parfois avec un virage arrondi, toujours au pas ; pause de 5 à 15 s au bout puis demi-tour (`pivot`) ; toutes les 3 à 5 lignes un long arrêt : assis (1 min au plus), couché (5 min au plus), ou debout (30 s au plus) (postures `POSTURES` de `model.ts`, ajustées par calcul).
- Mésanges : attente sur le fil, la pergola, la table ou un arbre proche, puis droit dans le plateau de la mangeoire : 1 à 3 coups de bec aussitôt (`PECK` de `visitor.ts`), avancer, demi-tour ou les deux, de nouveau 1 à 3, et retour à l'écart, où elles restent longtemps (`AWAY`).
- Pigeon ramier : un moment sur le fil, puis longtemps dans l'herbe : marcher, picorer (3 à 4 fois de suite), autre chose, et de nouveau ; puis le fil.

## Performance (à respecter)

- **Rendu à la demande** : pas de boucle (sauf les oiseaux du jardin, 30 images par seconde en vue normale : voir plus haut). Tout ce qui change la scène doit appeler `invalidate()` (`invalidate(true)` refait aussi l'ombre du soleil, qui n'est jamais refaite autrement).
- **Deux couches** (`layers.ts`) : la maison et le jardin ; une lampe n'éclaire que sa couche. Par les fenêtres, `spill.ts` fait sortir la lumière des lampes allumées.
- **Peu d'appels de dessin** : une plante = bois fondu (`woodOf`) + touffes en `InstancedMesh` (`tuftsOf`). **Jamais un `Mesh` par touffe ou par brindille.** Un objet fait de plusieurs pièces d'une même matière : les fondre en une géométrie (comme `fused` dans `garden.ts`).
- `mergeStatic` fond tout ce qui ne bouge pas : un objet qui doit bouger, se cacher ou se cliquer doit être **marqué** dans `userData`.
- `shareMaterials` partage les matériaux de même allure : un objet qui change de couleur seul doit garder son matériau (second argument de `shareMaterials`) ou être cloné après coup.
- **Budgets tenus par les tests** : moins de 500 matériaux distincts dans la scène, moins de 3 000 maillages dans le jardin avant fusion. Réutiliser couleurs et rugosités existantes plutôt qu'en créer.
- **Téléphone** (`QUALITY`, moins de 1024 px) : vue Matrix à l'ouverture, vue normale au choix (ombre en 2048 px, herbe réduite, haies sans feuilles) ; choisie à l'ouverture.

## Tests

- **Pour savoir ce qu'un objet doit être** (taille, place, intention) : les titres des `it(...)` du test voisin en font la liste, vérifiée (`grep "it('" fichier.test.ts`) ; entre deux pushes (les tests ne sont mis à jour qu'au push), le code et ses commentaires font foi.
- Un `*.test.ts` à côté de chaque module. Les constructeurs sont du three.js sans WebGL, testés sous jsdom (objets, places, marques, matériaux partagés, même forme pour la même graine).
- Le conteneur : `WebGLRenderer` et `OrbitControls` simulés, observateurs et `requestAnimationFrame` remplacés (file d'images `frame()`), hooks simulés ; la scène est la vraie.
- Oiseaux : un jardin factice (`src/test/birds.ts`) et un faux déroulé qui note ses appels (`src/test/script.ts`) ; les vies sont aussi jouées sur le vrai jardin (`garden/birds/index.test.ts`).
- Plantes par lots : `src/test/batched.ts` (`tuftsIn`, `limbsIn`). Pas de contexte 2D sous jsdom : faux canevas de `src/test/canvas.ts`.
