# House3D – la maison et le jardin en 3D (Home)

Toute la maison et son jardin en Three.js (en mètres) : c'est ce que montre **Home** (`../Home/CLAUDE.md`), qui la charge à part (`React.lazy`). La scène est construite une fois, dessinée seulement quand quelque chose change, jamais hors écran, et démontée avec `forceContextLoss`.

La scène est **finie** : le détail de chaque objet (cotes, couleurs, places relevées sur photos) est dans les commentaires du code, pas ici. Cette page ne garde que ce qu'il faut savoir pour y toucher sans rien casser.

## Architecture

Le moteur 3D ne sait rien de React.

- `House3D.tsx` : **le conteneur**. État React (lumière, vue Matrix, légende), hooks de la maison (`useLampPlan`, `useShutters`, `useAcUnits`, `usePlugControl`, `useSensors`, `useWeather`), dérivations pures dans `sceneState.ts`, répercutées par `bindings.ts` (un effet par source de données).
- `UI.tsx` (`House3DUI`) : le rendu pur. Boutons « Vue du dessus », « Réinitialiser la vue », « Vue Matrix », « Légende » (hors vue Matrix seulement), compte des lampes allumées, choix de la lumière.
- `engine.ts` (`createEngine(host, quality, hooks)` → `{ handle, dispose }`) : rendu WebGL, caméra et contrôles, rendu à la demande, pendule, vue Matrix, légende, jour.
- `picking.ts` : souris et clics ; `warnings.ts` : warnings de mouvement ; `blink.ts` : voyants du switch ; `tv.ts` : écrans ; `matrix.ts` : vue Matrix ; `legend.ts` : légende des plantes ; `layers.ts`, `spill.ts` : les deux couches.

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
| `blink` | `library.ts` | `blink.ts` |
| `plug`, `plugLed` | `cageComfort` (`garden/aviary.ts`) | `picking.ts`, `bindings.ts`, `matrix.ts` |
| `lampBulb` | `lighting.ts` | `matrix.ts` |
| `plant`, `plantBox` | `named`, `plantAt` (`legend.ts`) | `legend.ts` |
| `noShadow` | `noShadow` | `buildScene` |

- **Lampes Hue** : une `PointLight` par lampe, partant du luminaire qui porte son nom (sinon le plus proche, sinon une ampoule nue) ; éteinte, elle est cachée. Une lampe hors de l'espace de vie n'est là que si son luminaire est nommé (`LAMP_FIXTURES`).
- **Volets** : la part fermée d'après leur **dernier ordre** (`SHUTTER_KEYS`). **Clims**, **prise de la cage**, **pendule**, **état des caméras** (switch PoE, vue Matrix), **températures** (vue Matrix) : relus par les hooks.
- **Warnings de mouvement** (`motionKindsOf`, relus toutes les 5 s) : un triangle au-dessus de chaque caméra dont le **dernier** clip n'est pas lu (la couleur de la **catégorie** s'il est repéré par Claude, `claudeKindOf` de `lib/claudeFlag.ts`, même bleu ou vert : humain rouge, oiseau cyan, chat jaune, autre animal marron, autre fuchsia, `WARNING_COLORS` de `warnings.ts`, les teintes des blocs de la frise ; violet si `eyes` ; orange sinon) ; ignorés : `rain`, `foliage` (sauf repérés par Claude), clip effacé, caméra en mode pluie ou vent (`rain` de `/direct` autre que `off`), clip pas encore montrable (`isClipShown` de `lib/clipShown.ts` : pas regardé par Claude, mouvement en cours ; sauf caméras des perruches). Un clic ouvre la caméra sur ce clip.
- **Clics**, dans cet ordre : warning, ampoule (allume/éteint), clim, caméra (la plus proche de l'œil, pas derrière un écran ; ouvre l'onglet Caméras), radiateur de la cage, écran (montre la vue 3D prise d'une caméra de la scène, la suivante à chaque clic), fenêtre à volet (ordre contraire du dernier).
- **Lumière** : « Jour » (plein jour forcé, par défaut) ou « Heure actuelle » (le jour qui entre par les vitres, d'après météo et heure) ; gardé dans `localStorage` `house-3d-light`.
- **Vue Matrix** : les arêtes seules, une teinte par genre, couleurs selon le thème de la page ; ce qu'on pilote dit son état en couleur. Sur téléphone, la scène **s'ouvre** en vue Matrix (`QUALITY.phone.matrixStart`) ; sur ordinateur, en vue normale ; le bouton passe de l'une à l'autre sur les deux.
- **Signal WiFi** (vue Matrix, `createSignalLabels` de `matrix.ts`) : trois barres comme sur un téléphone (`lib/wifiSignal.ts` : 3 vertes dès −60 dBm, 2 orange jusqu'à −72, 1 rouge, grises inconnu), `Sprite` de la taille des étiquettes de température, vus à travers les murs. Au-dessus de l'étiquette de chaque clim (`rssi` de `/ac`), du radiateur de la cage (`rssi` de `/plug`) et de la télé du salon pour le Freebox Player (appareil de `/box` dont le nom contient « Player », `boxPoll` toutes les 30 s ; pas de barres s'il n'a pas de signal WiFi). État : `signalsOf` (`sceneState.ts`) → `signalsKey` → `handle.signals`.
- Le jardin ne change pas : ni saisons, ni météo.

## Performance (à respecter)

- **Rendu à la demande** : pas de boucle. Tout ce qui change la scène doit appeler `invalidate()` (`invalidate(true)` refait aussi l'ombre du soleil, qui n'est jamais refaite autrement).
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
- Plantes par lots : `src/test/batched.ts` (`tuftsIn`, `limbsIn`). Pas de contexte 2D sous jsdom : faux canevas de `src/test/canvas.ts`.
