# House3D – la maison et le jardin en 3D (Home)

Toute la maison et son jardin en Three.js (en mètres), montrés par **Home** (`../Home/CLAUDE.md`) qui la charge à part (`React.lazy`). Scène **finie** : cotes, couleurs et places relevées sur photos sont dans les commentaires du code, pas ici. Le comportement visible (boutons, couleurs, traits) est décrit pour l'utilisateur dans `docs/` (page de l'accueil de la WebApp).

## Architecture

- **Le moteur ne sait rien de React** : `engine.ts` (`createEngine(host, quality, hooks)` → `{ handle, dispose }`). Le conteneur `House3D.tsx` lui parle par la poignée (`SceneHandle`, `types.ts`) et par les rappels (`EngineHooks`, relus à chaque clic). Ajouter une donnée de la maison = un état dans `sceneState.ts` + un effet dans `useSceneBindings` (`bindings.ts`), jamais de React dans `engine.ts`.
- `UI.tsx` : rendu pur. Dans un sous-dossier : voisins par `./`, le reste par `@/components/House3D/…`.
- `helpers.ts` (`buildScene`) assemble `shell`, `furniture`, `garden` (leur **genre**, `kindOf` de `merge.ts`), partage les matériaux et fond le statique.
- **Objets dans `@house/objects`** (`../../../../objects/CLAUDE.md`) : les formes qui tiennent seules (arbres, plantes, pergola, meubles, cuisine, bacs, poubelles, oiseaux, `primitives`…) sont dans ce paquet, construites autour de leur propre origine ; ici, seulement leur **place** (`place.ts` : `shifted`, `spread`) et les marques propres à la scène. Ne pas les recopier ; leurs valeurs par défaut sont celles de la maison.
- `libraryData.ts` : bibliothèque **générée** depuis le projet « order » (copie à sa date).
- **Axes** : x croît vers le nord, z vers l'est (pas ceux du plan). Le jardin vient du plan de la maison à 39 unités le mètre (`gardenX`, `gardenZ`).
- **L'ordre compte** : un tirage `seeded(n)` se consomme dans l'ordre des appels. Déplacer du code qui partage un tirage change les formes ; un nouvel objet tire dans son propre `seeded`.
- Le jardin ne change pas (ni saisons, ni météo) ; seuls ses oiseaux bougent.

## La scène suit la maison (marques `userData`)

Ce qui s'anime ou se clique est **marqué** dans `userData` par son constructeur, puis retrouvé en parcourant la scène (`mergeStatic` fond tout ce qui n'est pas marqué). Pour savoir qui pose et qui lit une marque : `grep -rn "userData.<marque>"`. Marques : `fixture`/`fixtureName`/`lampBulb` (lampes), `shutter`/`area` (volets), `acUnit`/`acLed`, `camera`, `warning`, `clockHand`, `tv`/`tvFacing`, `portSwitch` (voyants de port), `laptop`, `phone`, `googleHome`, `plug`/`plugLed`, `espBoard`, `freebox`, `tvBox`, `hueBridge`, `solid` (blanc plein en vue Matrix), `plant`/`plantBox` (légende), `noShadow`, `bird`, `cable`, `birdPerch`, `foxRoof`, `feederTray`.

Règles et pièges :

- Un objet qui doit bouger, se cacher ou se cliquer doit être **marqué**, sinon `mergeStatic` le fond.
- Lampes Hue : une `PointLight` par lampe, partant du luminaire qui porte son nom (`LAMP_FIXTURES`), cachée éteinte. Une lampe hors de l'espace de vie n'est là que si son luminaire est nommé.
- Volets : la part fermée vient du **dernier ordre** (`SHUTTER_KEYS`), pas d'une position lue.
- Warnings de mouvement (`warnings.ts`) : filtres communs avec la frise (`lib/claudeFlag.ts`, `lib/clipShown.ts`) ; un clic ouvre la caméra sur ce clip.
- Zoom (`ZOOM`, `picking.ts`) : la molette avance d'une part de la distance au premier objet sous la souris (rayon gardé 120 ms) ; au doigt, `OrbitControls` zoome et déplace d'une part de la distance au pivot, donc le pivot est replacé au centre de l'écran à chaque appui tactile (sans cela, il bloque loin devant). Un clic sur le décor (rien d'autre à faire, dernier de l'ordre des clics) glisse le pivot vers le point touché (`pivotOn`, `PIVOT_GLIDE_MS`).
- Ordre des clics (`picking.ts`) : oiseau ou renard, warning, ampoule, clim, caméra, radiateur de la cage, écran, fenêtre à volet.
- Lumière « Heure actuelle » : le soleil est pris **une fois à l'ouverture** (`sunAt`), jamais rafraîchi ; réglage gardé dans `localStorage` `house-3d-light`.
- Vue Matrix : arêtes seules, une teinte par genre. Les traits (source → cibles, à travers les murs), choisis par le sélecteur au-dessus de la vue (`LINK_OPTIONS`, `handle.links` → `showLinks` ; la box relie aussi le frigo, `userData.fridge`, d’après `GET /fridge` ; aucun au départ, les sources ne se cliquent pas) et leurs icônes de liaison sont dans `picking.ts`, `linkIcons.ts` ; les états (joignable, signal WiFi) passent par `sceneState.ts` (`reachOf`, `signalsOf`) → `handle`. Pas de trait PoE ; pas de trait vers le Freebox Player (câblé).
- Projets (bouton « Projets », actif à l'ouverture, dans les deux vues) : ce qui n'existe pas encore est dans un groupe marqué `userData.project` (pergola et sa glycine, terrasse en ipé + salon de jardin et moustiquaire dans `garden/garden.ts` ; lit, chevet, bureau, chaise et rideau dans `furniture/matouRoom.ts`). `buildScene` fond chaque groupe à part (`mergeStatic(projet)`), `handle.projects(on)` change leur `visible`. Un projet de plus : le construire dans un groupe marqué. Les oiseaux ne vont qu'au sol, dans la mangeoire ou sur le fil électrique (jamais sur la pergola, la table ni un arbre). Les petits oiseaux (`Manner.swoop`) qui montent ou descendent de plus de 0,6 m le font par paliers en arc de cercle (`flight.ts` : `swoopOf` ; le pigeon, `Manner.sweep` → `sweepOf` : arc, battements, plané, battements), sauf les moineaux (jamais de paliers) et le chardonneret : un seul palier pour entrer dans la mangeoire, aucun pour la quitter. Moineaux et chardonneret se penchent en plus de l'animation pour picorer (`Manner.stoop`). Les petits oiseaux picorent au hasard devant, à droite ou à gauche (`AnimatedPose.aside`), 3 coups au plus à la suite. En vol le dos suit la pente (`pitch`) ; en montée les ailes battent tout du long. Sur le fil ils se posent dos au jardin (`spots.wire`) et se retournent une fois sur place, sans saut (`script.about`) avant d'en redescendre et se tiennent à 50 cm au moins les uns des autres (`spots.ts`, places tenues `Held`). Un moineau au sol ne fait que sautiller et picorer ; moineaux et chardonneret enchaînent 3 à 10 sauts (`ground.ts`).
- Projecteur des caméras (`spotlights.ts`, `useSpotlights` / `useSpotlightBinding` de `bindings.ts`) : `spotlightsPoll` (partagé) ; allumé, un disque à l'objectif (non redessinés par la vue Matrix, `userData.spotlight`) et une `SpotLight` sur la couche du jardin (`SPOTLIGHT`), créés au premier allumage. Pas de clic : il se commande dans l'onglet Lumière (`../CameraSpotlights`).
- Champ des caméras (`fields.ts`, bouton en vue Matrix seulement) : la pyramide de vue de chaque `userData.camera`, translucide, avec ses arêtes et le trait de chaque troncature (ouverture `CAMERA_FIELD`, `CAMERA_FIELDS` pour les RLC-811A au grand angle ; portée dessinée `CAMERA_FIELD_RANGE`), coupée par les plans de `fieldLimits` (sol du jardin, celui du portail côté rue pour la caméra du portail, hauteur de la maison `CAMERA_FIELD_TOP`, côté intérieur des haies, l'arc côté rue en `CAMERA_FIELD_ARC` cordes ; la coupe est faite sur la géométrie, `cutFaces`, une fois : des coordonnées fixes, pas de plan de coupe au rendu ; `ownLimits` : par caméra, ce qu'un obstacle cache : portail devant les cuves à eau, salon de jardin à la maison et au cerisier du fond, pommier à la maison, pommier-inverse au « Gros buisson 1 » (`PATCH_BUSH`), voliere-toit au coin du sas et au bout de la cage, et pour elle seule la limite de l'est est celle de la propriété, pas la haie (`fieldLimits(true)`) ; `trimRight` de `CAMERA_FIELDS` retire des degrés à droite : pommier-inverse et potager, `trimLeft` à gauche : voliere-toit et pommier-inverse ; `CAMERA_FIELD_NONE` : pas de champ pour les deux caméras de la volière), calculée à la première demande dans un groupe ajouté à la scène, marquée `userData.field` (ignorée par le balayage Matrix et par les clics), cachée en quittant la vue Matrix. Elle ne tient pas compte des murs ni du zoom.
- Câbles (`cables.ts`) : lus par `GET /cables` (`lib/useCables.ts`), montrés avec les liaisons de la box ; **plus d'éditeur** dans la WebApp (un onglet resté ouvert réécrivait les anciens câbles) : on les change par `PUT /cables` (tout remplacé d'un coup). Marqués `userData.cable`, la vue Matrix les laisse tels quels.

## Les oiseaux du jardin (`garden/birds/`)

Un décor : les oiseaux ne lisent rien de la maison. Tous sont des **oiseaux animés** (`animated/`) : maillages skinnés et animations d'un banc d'essai externe.

- **Modèles** : les maillages, leurs animations (`model.ts`) et les espèces sont dans `@house/objects` (`src/builders/birds/`).
- **Génération** : `data.ts` de ce dossier du paquet est produit par `node code/stack/tools/build-birds.mjs C:\projet\testObj` (lancer d'abord le `build.mjs` de ce dossier). Ne pas l'éditer à la main.
- **Architecture** : `places.ts` (`placesOf(root)`) relève où ils peuvent vivre (perchoirs : branches presque à plat des arbres via `limbsOf` + endroits marqués par `markPerch`/`markRoof` de `garden/perches.ts` ; mangeoire : `userData.feederTray`). `animated/spots.ts` en tire les **places** (pelouse, fil, mangeoire, toit de la cage pour le renard) ; `animated/script.ts` donne le **déroulé** d'une vie (rester, sauter, marcher, voler) ; chaque espèce a son fichier de vie (`sparrow.ts`, `visitor.ts`, `goldfinch.ts`, `pigeon.ts`, `fox.ts`) ; `@house/objects/birds/model` joue les clips (`apply` d'une `AnimatedPose`) ; `animated/bird.ts` (`createAnimated`) assemble le tout ; `index.ts` (`createFlock`) fait la volée. `flight.ts` (`arcOf`, `flyAt`, `headingTo`) et `steps.ts` (`createSchedule`) sont communs.
- **Une espèce de plus** : une entrée dans `BIRDS` du générateur, `AnimatedKind`, `SPECIES`, `FLOCK`, `PLANS` (`animated/bird.ts`). **Un endroit de plus où se poser** : `markPerch(...)` dans le constructeur de l'objet.
- **Maillages cachés** (`HIDDEN` de `@house/objects/birds/model`) : les plumes de vol du pigeon (`feathers_mesh`, qui clignotaient au décollage, en vol et à l'atterrissage) ne sont jamais montrées ; les données générées ne changent pas.
- Une espèce à qui le jardin n'offre pas ce qu'il lui faut (pas de toit de cage, pas de mangeoire…) n'est simplement pas créée (`null`), jamais d'erreur.
- **Moteur** : `createFlock` avant `splitLayers` ; le groupe (`garden`, marqué `birds`) est dessiné avec le jardin et jamais fondu. `flock.update` est limité par seconde et seulement quand la vue est à l'écran et les oiseaux montrés. **C'est la seule chose qui redessine la scène en continu.**
- Vue Matrix : `flock.show(false)` (cachés, immobiles ; leurs maillages `userData.bird` ne sont pas redessinés en traits). Les oiseaux ne portent **pas d'ombre**.
- Suivi (`birdFollow.ts`) : clic sur le corps d'un animal → la vue le suit ; passé à `createPicking` par `bird`, avant tout autre clic.

## Performance (à respecter)

- **Rendu à la demande** : pas de boucle (sauf les oiseaux). Tout ce qui change la scène appelle `invalidate()` (`invalidate(true)` refait aussi l'ombre du soleil, jamais refaite autrement).
- **Deux couches** (`layers.ts`) : maison et jardin ; une lampe n'éclaire que sa couche. `spill.ts` fait sortir la lumière par les fenêtres.
- **Peu d'appels de dessin** : une plante = bois fondu (`woodOf`) + touffes en `InstancedMesh` (`tuftsOf`). **Jamais un `Mesh` par touffe ou brindille.** Pièces d'une même matière : les fondre en une géométrie.
- `shareMaterials` partage les matériaux de même allure : un objet qui change de couleur seul garde son matériau (second argument) ou est cloné après coup.
- **Budgets tenus par les tests** : moins de 500 matériaux distincts, moins de 3 000 maillages dans le jardin avant fusion. Réutiliser couleurs et rugosités existantes.
- Téléphone (`QUALITY`, moins de 1024 px) : qualité réduite, vue Matrix à l'ouverture, choisie à l'ouverture.
- La scène est démontée avec `forceContextLoss`.

## Tests

- Pour savoir ce qu'un objet doit être (taille, place, intention) : les titres des `it(...)` du test voisin (`grep "it('" fichier.test.ts`) ; entre deux pushes les tests ne sont mis à jour qu'au push, le code et ses commentaires font foi.
- Constructeurs testés sous jsdom (three.js sans WebGL). Conteneur : `WebGLRenderer` et `OrbitControls` simulés, `requestAnimationFrame` remplacé (`frame()`), hooks simulés, scène vraie.
- Oiseaux : jardin factice `src/test/birds.ts`, faux déroulé `src/test/script.ts` ; plantes par lots `@house/objects/test/batched` ; pas de contexte 2D sous jsdom : `src/test/canvas.ts`.

- **Groupe extérieur de la pompe à chaleur** (`garden/equipment.ts`, `heatPump`) : un groupe marqué `userData.solid` (blanc plein en vue Matrix), `userData.heatPump` (la box y tire un trait WiFi de la couleur de la clim `HEAT_PUMP_UNIT`, qui relaie sa puissance et sa température) et `userData.temperatureId = "outside"` (étiquette de la température du dehors, `outsideTemp` de `/ac`, `temperaturesOf`).
