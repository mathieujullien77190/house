# Kitchen3D – la maison en 3D (Home)

Toute la maison et son jardin en Three.js (mètres) : c'est ce que montre **Home** (`../Home/CLAUDE.md`), qui la charge à part (`React.lazy` dans `Home/Home.tsx`). Au-dessus de la vue : le titre, des boutons (« Vue du dessus », « Réinitialiser la vue », « Vue Matrix » / « Vue normale », voir « La vue Matrix », et en vue normale « Légende », voir « La légende des plantes » ; sur téléphone, ni « Vue Matrix » ni « Légende » : la scène n'y est qu'en vue Matrix) et le compte des lampes allumées, puis le choix de la lumière (« Jour » ou « Heure actuelle », voir « Lumière ») ; dessous, la ligne d’aide (pas de texte d’introduction) ; la vue d’arrivée (et « Réinitialiser la vue ») part de `START` et regarde `START_TARGET` (champ de 35°), la vue du dessus part de `TOP` et regarde `TARGET` (`constants.ts`, `lookFrom(from, target)` de `engine.ts`) ; la hotte est toujours dessinée (`hood` de `buildScene` ne sert plus à la cacher) et les volets suivent toujours ceux de la maison. La scène est construite une fois, démontée avec `forceContextLoss`, dessinée seulement quand quelque chose change, et jamais hors écran (voir « Performance »).

- **L'espace de vie**, meublé : la cuisine, le coin repas, l'entrée, le salon et le bureau.
- **Le reste de la maison** : la chambre d'invité, la salle de bain et le sas de l'entrée (meublés, `furniture/`) ; la chambre de Matou n'a que sa clim et sa suspension (`furniture/matouRoom.ts`) ; le couloir, le placard de Matou et la cage d'escalier (buanderie) sont vides.
- **Les murs extérieurs** : 30 cm (`OUTER_WALL`), percés aux fenêtres, sur un soubassement en retrait (`BASE` : le sol de la maison est 33 cm au-dessus du terrain), en pierres (voir `outer.ts`).
- **Le jardin** (`garden/`), d'après le plan de la maison : pelouse sur deux niveaux (murs de soutènement), terrasses, pavage, chemins et allée du garage en contrebas (voir « Le relief du jardin »), haies, portail, cage à perruches et ses bacs, poubelles, table, pompe à chaleur, ligne électrique, terrasse en ipé et son salon de jardin, pergola, potager (bacs, cuves, vignes, pêchers), arbres, massifs, herbes.

## Architecture

Le composant est découpé pour que le moteur 3D ne sache rien de React.

- `Kitchen3D.tsx` : **le conteneur**. Il garde l'état React (lumière choisie, vue Matrix, légende), lit la maison par les hooks (`useLampPlan`, `useShutters`, `useAcUnits`, `usePlug`, `useSensors`, `useWeather`), en tire l'état de la scène avec `sceneState.ts` et le répercute avec `bindings.ts`.
- `UI.tsx` (`Kitchen3DUI`) : **le rendu pur**, sans logique (convention du dépôt : un `UI.tsx` par composant).
- `engine.ts` (`createEngine(host, quality, hooks)` rend `{ handle, dispose }`) : **le moteur**, sans React. Rendu WebGL, caméra et contrôles, rendu à la demande, taille de la vue, visibilité, pendule, vue Matrix, légende (`handle.legend`, replacée après chaque image), jour (`handle.setDaylight`), libération. Il construit la scène une fois (`helpers.ts`).
- `picking.ts` (`createPicking`) : la souris dans la scène (molette à pas fixe, main au-dessus d'une cible, clics sur warning de mouvement, lampe, clim, caméra (sauf derrière un écran), radiateur, écran, volet) ; elle appelle les `Actions` du moment.
- `warnings.ts` (`createMotionWarnings`) : les warnings de mouvement au-dessus des caméras (voir « Les warnings de mouvement »).
- `blink.ts` (`createSwitchBlink`) : les voyants du switch.
- `bindings.ts` : `useCameraStates` (l'état des caméras lu sur le switch PoE), `useMotionKinds` (les warnings de mouvement, d'après les événements), `usePageTheme` (l'attribut `data-theme` de la page) et `useSceneBindings` (**un effet par source** de données, qui règle la scène par sa poignée).
- `sceneState.ts` : les dérivations pures (`acPowersOf`, `temperaturesOf`, `sceneLampsOf`, `shutterOf`, `closedStatesOf`, `motionKindsOf`).

**Règle** : le moteur ne connaît pas React. Le composant lui parle par la poignée (`SceneHandle`, `types.ts` : `invalidate`, `resetView`, `topView`, `matrix`, `legend`, `setDaylight`, `tint*`…) et par les rappels qu'il lui donne (`EngineHooks` : les actions du moment, relues à chaque clic et non figées, et l'heure de la pendule). Les paramètres de la vue (position, cible…) ne sont pas montrés : ni texte sous la scène, ni « Copier la vue », ni « Aller à cette vue ». Ajouter une donnée de la maison à la scène = un état dans `sceneState.ts` + un effet dans `useSceneBindings`, pas de code React dans `engine.ts`.

## D'où viennent les formes

- **Les cotes générales** : le modèle SketchUp de la maison (`cuisine.skp`, exporté en Collada et lu une fois ; il n'est pas dans le dépôt). Murs, cuisine (2,86 m sur 4,59 m (longueur mesurée), plan de travail à 92 cm, côtés du U de 2,50 m), mur plein de 1,58 m puis bar de 1,24 m entre cuisine et salon, retour de mur à droite du frigo (mesuré : 61 cm côté entrée), salon de 7,45 m (mesuré) sur 3,90 m, plafond à 2,36 m (mesuré), entrée, claustra, cellier, poteau et poutres.
- **Le reste de la maison** : des mesures (`REST`, `SAS`, `WC_ALCOVE`, les fenêtres `GUEST_WINDOW`, `MATOU_WINDOW`, `BATH_WINDOW` dans `constants.ts`) et des photos.
- **La forme d'ensemble** recoupe le plan de la maison (`PLAN_ROOMS`, `../Lights/constants.ts`) : cuisine au nord, salon en L au sud, escalier à l'est de la cuisine, chambres et salle de bain à l'ouest.
- **Les axes de la scène ne sont pas ceux du plan** : x croît vers le nord, z vers l'est (`ROOM`, `KITCHEN`, `ENTRY` dans `constants.ts`). Le mur ouest de la cuisine est 30 cm plus à l'est que celui du salon.
- **Le jardin** : le plan de la maison, à 39 unités le mètre (`gardenX`, `gardenZ` : sous la maison, le plan est ramené aux murs de la scène ; dehors, il est à l'échelle).
- **Les meubles et le détail de la cuisine** : des photos. Largeurs des caissons (`RUNS`) et places des meubles (`LAYOUT`) sont **estimées**, à corriger.
- **Les images accrochées aux murs** (cadres, puzzle) : des photos dans `web/public/kitchen3d/`, chargées comme textures par `photoTexture` (`textures.ts`).

## Fichiers

À la racine, ce qui sert à toute la scène ; un sous-dossier par partie. Dans un sous-dossier, on importe ses voisins par `./` et le reste par `@/components/Kitchen3D/…`.

- `Kitchen3D.tsx`, `UI.tsx`, `engine.ts`, `picking.ts`, `warnings.ts`, `blink.ts`, `bindings.ts`, `sceneState.ts` : le composant et ses modules (voir « Architecture ») ; `lib/three.ts` : libération d'une scène et test de WebGL (fait une seule fois).
- `helpers.ts` : `buildScene`, qui assemble le gros œuvre, le mobilier, le jardin et les files de caissons, puis partage les matériaux identiques, fond ce qui ne bouge pas et règle qui porte une ombre. Les trois premières parties sont nommées `shell`, `furniture` et `garden` : c'est leur **genre** (voir `kindOf`).
- `merge.ts` : `shareMaterials` (un seul matériau par allure) et `mergeStatic` (un maillage par matériau **et par genre** pour tout ce qui ne bouge jamais ; le maillage fondu porte le nom de son genre). `KINDS` (`shell`, `furniture`, `tree`, `garden`) et `kindOf(objet)` : le genre d'un objet est le nom du groupe le plus proche qui en porte un, sinon `furniture` (les caissons de cuisine). Les arbres du jardin sont des groupes nommés `tree` (`garden/garden.ts`).
- `legend.ts` : la légende des plantes (`named`, `plantAt`, `createLegend`, voir « La légende des plantes »).
- `matrix.ts` : la vue Matrix (`createMatrix`, `createAcLabels`, `MATRIX_COLORS`, `MATRIX_LIGHT`, `MATRIX_CAMERA`, `MATRIX_SHUTTER`, voir « La vue Matrix »).
- `layers.ts` : les deux couches de la scène, la maison et le jardin ; `spill.ts` : la lumière des lampes qui sort par les fenêtres (voir « Deux couches »).
- `tv.ts` : la télé et les écrans du bureau, qui montrent la vue d'une caméra de la scène (voir « Les écrans »).
- `constants.ts` : pièces, caissons, meubles, fenêtres, repères du gros œuvre (`SHELL`, `PASSAGE`, baies), la qualité selon l'appareil (`QUALITY`), textes, classes.
- `primitives.ts` : pavé, cylindre, boule, matériau, texture sur canevas, bois veiné (`woodTexture`), `facing`, `fixtureBulb`, `noShadow`, les prises et interrupteurs (`wallSocket`, `wallSwitch`, matériaux partagés).
- `textures.ts` : les textures dessinées (sisal, plan de travail, carrelages, lambris, terre cuite, grillage, grillage à poule, cadran, béton banché : une image couvre 1 m ; sauf `stoneWallTexture(length, tall, seed)`, le soubassement de pierre : **une image par muret, à sa taille** (`STONE_PX` pixels par mètre), des pierres blanches ou gris clair sans forme, de toutes tailles, dans un béton gris, tirées de sa graine) et les photos (`photoTexture` ; `onPhotoLoad` prévient quand l'une a fini de se charger).
- `materials.ts` : un jeu de matériaux par partie (cuisine et gros œuvre, mobilier, pièces, jardin), créé une fois par scène.
- `library.ts`, `libraryData.ts` : la bibliothèque (voir plus bas).
- `lighting.ts` : les lampes Hue dans la scène.
- `shutters.ts` : les volets roulants et le jour qui entre.
- `live.ts` : la pendule, le voyant des clims, les clims et les caméras à cliquer.
- `light.ts` : le choix de la lumière (« Jour », « Heure actuelle »), gardé sur l'appareil.
- `reolink.ts` : le modèle d'une caméra Reolink, marqué du nom de la vraie.

`kitchen/` (la cuisine) :

- `units.ts` : les caissons (façades à cadre, poignées, four, range-bouteilles, panneau de bout).
- `worktop.ts` : le plan de travail, l'évier de ferme, la plaque, la hotte à trois pans adossée au mur.
- `runs.ts` : une file de caissons et ce qu'elle porte.
- `decor.ts` : la crédence, les étagères, les petites fenêtres, la suspension.
- `counter.ts` : les objets du plan de travail.

`house/` (le gros œuvre, tout dans un seul groupe) :

- `shell.ts` : `buildShell`, qui appelle les constructeurs dans l'ordre.
- `walls.ts` : les outils (`wallKit` : plinthe, pan lisible de l'intérieur seulement, dalle, mur percé de baies ou de portes, mur épais plein, pièce vide) et ce que les constructeurs partagent (`Shell`).
- `parquet.ts` : le parquet lame par lame (un seul maillage `InstancedMesh`, posé au tiers, la même trame pour toute la maison).
- `living.ts` : l'espace de vie (sols, murs, plafond en lambris sauf la cuisine en plaque de plâtre, bar, mur de l'escalier et ses niches, entrée, plinthes, poutres).
- `rest.ts` : le reste de la maison (chambre d'invité, salle de bain, couloir, chambre de Matou et son placard, buanderie).
- `outer.ts` : les murs extérieurs, le soubassement, le sas et ses marches. **Le soubassement** de chaque mur est en pierres (`stoneWallTexture`, une graine par muret, `400 + n` dans l'ordre de construction) et descend de `BASE.rise + LOW` : jusqu'à la bande de béton du nord, la plus basse autour de la maison (ailleurs, le bas est sous terre) ; le paramètre `rendered` de `outer` le crépit comme la façade (le mur du sas, sous sa fenêtre). À côté des marches du sas, côté est (`entrySteps`) : un bloc crépi de 45 × 45 cm coiffé de terre cuite, 10 cm au-dessus du seuil ; 90 cm au sud des marches, dans le soubassement de la façade est, la grille d'aération de la cave (cadre brun, grillage sombre) et un tube blanc qui descend à côté. Dehors, pas de cadre autour des fenêtres : sous chacune, un rebord blanc qui couvre le mur dans toute son épaisseur et déborde de 4 cm. Contre le mur nord, entre les deux fenêtres de la cuisine : la descente de la gouttière (`gutter`, tuyau beige, colliers, coude en haut et coude du pied qui rentre dans le sol) et, à 1 m d'elle côté soupirail, le robinet du jardin sur le soubassement (laiton, poignée rouge). Les marches et la lanterne de l'entrée sont dans un groupe nommé `garden` : elles sont dehors (voir « Deux couches »).

`furniture/` (le mobilier) :

- `furniture.ts` : `buildFurniture` ; `rooms.ts` : `buildRooms` (chambre d'invité, salle de bain, sas, chambre de Matou).
- `living.ts` (canapé, table basse, fauteuil, coin télé, buffet), `dining.ts` (table ronde, chaises), `office.ts` (bureau, écrans, clim, plafonnier à cinq pétales), `lamps.ts` (plafonniers à pétales, dont on choisit le nombre : `petalLamp(…, petals = 8)` ; suspensions).
- `windows.ts` : les fenêtres (`windowOnWall` : le cadre dans l'embrasure, les lames du volet cachées s'il n'y a pas de volet relié ; une lame est un profil et une âme plus mince fondus en une géométrie, l'âme touche ses voisines : fermé, le volet ne laisse aucun jour) et les rideaux.
- `nook.ts` : le coin repas (bistrot, cellier, niche à verres, frigo, pendule) ; `entry.ts` : l'entrée et la porte du couloir ; `decor.ts` : cadres et étagères décorées.
- **Prises et interrupteurs** (d'après photos ; `wallSocket`, `wallSwitch` de `primitives.ts`) : sur le muret du claustra côté salon, près du passage ; sur le bout de mur entre la porte d'entrée et le claustra (un interrupteur double, un simple, une prise basse) ; sur le rebord côté cuisine sous les pots à épices et près du bout du bar (`furniture/decor.ts`) ; dans la crédence du fond, à droite de l'inox de la plaque (`kitchen/decor.ts`).
- `guestRoom.ts`, `bathroom.ts`, `sas.ts`, `matouRoom.ts` : le mobilier de ces quatre pièces. Sur l'étagère haute de la salle de bain (d'après photo) : six serviettes roulées et tassées, de la même taille (32 cm) et espacées de 8 cm, depuis le bout de la porte, une plante en pot aux tiges retombantes au bout de la fenêtre, et dessous le détecteur Hue « motion sdb ». Le receveur de la douche est bordé d'une barre de seuil en chêne devant et sur le côté de la paroi de verre. Sur le coffre des WC, six rouleaux de papier en pyramide (trois, deux, un). L'alcôve des WC a son spot (`wc`, la lampe 28 du pont) ; l'ampoule de l'applique à cage de jute du sas est un luminaire sans nom (`fixtureBulb`).

`garden/` (le jardin, tout dans un seul groupe) :

- `garden.ts` : `buildGarden`, qui appelle les constructeurs dans l'ordre et plante les arbres.
- `constants.ts` : le terrain sur le plan de la maison ; `plan.ts` : du plan à la scène (`gardenX`, `gardenZ`, et l'inverse `planOf` ; `flat` : une surface à plat ; `quad` : un pan dans l'espace, vu des deux côtés, avec des coordonnées de texture en mètres si `textured` ; `along` : des tronçons le long d'une ligne) ; `layout.ts` : les repères calculés (`SITE`).
- `ground.ts` : pelouses, mur et trottoir côté rue, marches de soutènement, terrasses, pavage, chemin du portillon, chemin de béton le long de la haie, allée du garage et son renfoncement au robinet (voir « Le relief du jardin ») ; la bande de béton de derrière la maison passe 5 cm sous le muret, en trois morceaux autour de l'ouverture de la cour anglaise (`LIGHT_WELL.hole`) ; la pelouse basse est percée par cette ouverture, la pelouse principale sous toute la maison (`SITE.house` en retrait de 15 cm), et le bord nord des deux pelouses suit exactement le nu du soubassement (`flat(points, material, y, holes)`, `plan.ts` : trous rectangulaires en coordonnées de la scène) ; au bout nord de la terrasse surélevée de l'ouest, deux marches carrelées (30 cm de giron, un tiers de la hauteur chacune) descendent vers cette bande (`raisedTerrace`) ; la pelouse remontée à la hauteur des carreaux (`SITE.raised`) au nord du muret de soutènement, où s'ouvre la fosse (`SITE.pit`, voir « Le potager ») ; `borders.ts` : haies, murets, portail et portillon.
- `aviary.ts` : la cage à perruches (pans de bois à planches, deux portes l'une en face de l'autre, bacs creux, outils pendus ; trois panneaux d'OSB debout sur la limite entre le toit de tôle et le toit grillagé, `SITE.turnZ` ; `cageComfort` : la lampe des perruches, une boule d'osier posée par terre, luminaire `perruche`, et contre les panneaux le radiateur blanc de la prise connectée) ; `equipment.ts` : poubelles (trois grises, une verte ; la jaune voisine de la verte est 20 cm plus basse), poubelle renversée derrière la cage, table blanche (`gardenTable(group, toward)` : un groupe tourné le long de la haie de l'arc, rapproché d'elle puis de 70 cm vers l'arbre donné, le conifère), pompe à chaleur sur sa dalle, terrasse en ipé (`deck`, voir « La terrasse en ipé »), la bande de béton au pied de la haie du nord et celle de 50 cm (`PATH_STRIP`) qui traverse l'herbe du cerisier du fond jusqu'à elle, ligne électrique (son poteau est sur le trottoir), caméras du jardin et de la cage ; `lounge.ts` : le salon de jardin et sa moustiquaire (voir « La terrasse en ipé ») ; `pergola.ts` : la pergola (d’après son modèle SketchUp).
- `branches.ts` : de quoi dessiner une plante par lots (`woodOf` : tout son bois en un maillage fondu ; `tuftsOf` : ses touffes en un `InstancedMesh` par teinte ; `piecesOf`, fleurs, fruits) ; `trees.ts` (cerisier, pommier, pêcher `peachTree(seed, trunk)`, prunus, arbre taillé, néflier), `potager.ts` (le potager, voir « Le potager » ; `potagerZone`, `potagerCameraPlace`, `lightWell`), `laurel.ts` (`laurelBush` : le laurier en cépée, dont on choisit les verts et la hauteur ; `roundLaurel(seed, radius, tall, colors, hollowBase, tufts, tuftSize = 1, thick = 1)` : une couronne ovale feuillue dès le sol ; `tuftSize` règle la taille des touffes, `thick` l'épaisseur du bois), `plants.ts` (fougère à folioles, choisya, hortensia, passiflore, haies de spirées ou de lierre (`spireaHedge`, dont le dernier paramètre `block` est la hauteur du bloc vert, 2,10 m par défaut), glycine, buissons, massifs de fleurs, arche de vigne, conifère jamais taillé, arbre clair, romarin, buis `boxwood` : une petite boule taillée, posée dans le coin de la jardinière côté chemin du portillon par `garden.ts`), `grass.ts` (touffes d’herbe et fleurs de la pelouse).

**L'ordre compte** : les constructeurs ajoutent leurs objets à un groupe dans un ordre fixe, et un tirage `seeded(n)` est consommé dans l'ordre des appels. Déplacer du code qui partage un tirage change les formes.

## La scène suit la maison

Ce que la scène anime ou rend cliquable est marqué dans `userData` par les constructeurs, et retrouvé par un parcours de la scène.

| Marque (`userData`) | Posée par | Lue par |
|---|---|---|
| `fixture`, `fixtureName` | `fixtureBulb` | `lighting.ts` |
| `shutter`, `area` (le groupe des lames) | `windowOnWall` | `shutters.ts` |
| `acUnit`, `acLed` (identifiant de la clim) | `furniture/office.ts`, `furniture/guestRoom.ts`, `furniture/matouRoom.ts` | `live.ts` |
| `camera` (nom de la vraie caméra, sur le groupe du modèle) | `reolink` (`reolink.ts`) | `live.ts` (`cameraMeshes`), `warnings.ts` |
| `warning` (sur le sprite d'un warning montré : `{ camera, id }`, le clip à ouvrir) | `warnings.ts` (`apply`) | `picking.ts` |
| `clockHand` | `furniture/nook.ts` | `live.ts` |
| `tv` (un écran à cliquer), `tvFacing` (−1 : il regarde vers −z) | `furniture/living.ts`, `furniture/office.ts` | `tv.ts`, `picking.ts` |
| `blink` (le rang d'un voyant du switch) | `library.ts` | `blink.ts` |
| `plug` (le radiateur de la cage), `plugLed` (son voyant) | `cageComfort` (`garden/aviary.ts`) | `picking.ts`, `bindings.ts`, `matrix.ts` |
| `lampBulb` (l'ampoule nue d'une lampe sans luminaire) | `lighting.ts` | `matrix.ts` |
| `plant` (le nom d'une plante), `plantBox` (l'étiquette se pose au-dessus de la boîte du parent) | `named`, `plantAt` (`legend.ts`), dans `garden.ts`, `potager.ts`, `ground.ts`, `aviary.ts` | `legend.ts` |
| `noShadow` (l'objet ne porte pas d'ombre) | `noShadow` (`primitives.ts`) : voir « Performance » | `buildScene` (`helpers.ts`) |

- **Volets** (`useShutters`) : les fenêtres « cuisine », « salon », « pc » et « porte » (`SHUTTER_KEYS` : le mot cherché dans le nom du volet de la maison) montrent la part fermée de leur volet d'après son **dernier ordre** (descendu, monté, sinon à moitié : les Somfy RTS ne disent pas où ils sont).
- **Jour** : voir « Lumière ».
- **Pendule** de la cuisine : à l'heure, remise à jour toutes les 15 s.
- **Clims** (`useAcUnits`) : le voyant du salon, de la chambre d'invité et de la chambre de Matou est vert en marche, rouge à l'arrêt, gris si l'état est inconnu.
- **Prise connectée** (`usePlug`, relue toutes les 5 s) : le voyant du radiateur de la cage est rouge quand la prise est allumée, gris éteinte ou inconnue.
- **Voyants du switch** (dans la bibliothèque) : une minuterie de 60 ms les fait clignoter comme ceux de prises RJ45. Rang pair : voyant de lien, vert, allumé 2 à 7 s puis éteint 0,1 s ; rang impair : voyant d'activité, jaune, qui change toutes les 60 à 400 ms. Rien hors de l'écran.
- **Températures** (vue Matrix) : celle de chaque pièce lue par sa clim, et celles des détecteurs Hue (`useSensors` : le 60 pour la salle de bain ; les 54 et 57 pour la cage, celui dont le nom contient « ext » étant dehors).
- **État des caméras** (vue Matrix) : lu sur le switch PoE (`fetchPower`) toutes les 5 s ; une lecture ratée garde le dernier état.
- **Warnings de mouvement** (les deux vues) : voir « Les warnings de mouvement ».

## Les warnings de mouvement

`warnings.ts`, `motionKindsOf` (`sceneState.ts`), `useMotionKinds` (`bindings.ts`).

- **Quand** : au-dessus de chaque caméra de la scène (le groupe marqué `userData.camera`, 50 cm plus haut) dont un clip n'est **pas encore lu**, sur aucun appareil (`read` des événements, voir `../CameraMosaic/CLAUDE.md`). Les événements (`fetchEvents`) sont relus toutes les 5 s, sans recharger la page ; une lecture ratée garde le dernier état. Sont ignorés : les étiquettes `rain` et `foliage`, un événement fini sans clip (il ne pourra pas être lu).
- **Un seul par caméra, sans nombre** : son dernier clip non lu (le plus récent). Sa **couleur** est celle de ce clip : violet (`#a855f7`) s'il a l'étiquette `eyes`, orange (`#ff9a1f`) sinon (`WARNING_COLORS`, celles de la frise). Un triangle d'alerte bordé de noir, un « ! » noir ; redessiné seulement quand la couleur change.
- **Pluie et vent, par caméra** : le warning d'une caméra est caché seulement quand **son** mode pluie ou vent s'applique en ce moment, c'est-à-dire quand son champ `rain` de `GET /direct` (`fetchLive`, relu toutes les 5 s avec les événements par `useMotionKinds`) vaut autre chose que `off` (House Sync ne le remplit que si le mode pluie ou vent de la caméra est allumé **et** que la météo le dit : `../../../../sync/CLAUDE.md`). Une caméra sans `rain` ou à `off` montre ses warnings quel que soit le temps ; la météo de la page n'y joue aucun rôle. Une lecture ratée de `/direct` garde le dernier état connu (au départ : rien n'est caché).
- **Dessin** : un `Sprite` (comme les étiquettes de température), toujours face à l'utilisateur, visible à travers les murs (`depthTest: false`, `renderOrder` 11), dans les deux vues.
- **Clic** : testé avant tout le reste (il est dessiné par-dessus) ; la souris devient une main. Il appelle `onOpenCamera(nom, idDuClip)` : `Home` et `App` ouvrent l'onglet Caméras sur ce clip (`openCameraWith`). Le `Raycaster` reçoit la caméra (`raycaster.camera`) : un `Sprite` ne se vise qu'avec elle.

## Les écrans

`tv.ts` (`createTv`). La télé du salon et les deux écrans du bureau sont éteints au départ (dalles noires, `SCREEN_OFF`).

- **Un clic** y montre ce que « voit » une caméra de la scène : pas la vraie image, mais la vue 3D prise de la place du modèle de la caméra, 25 cm devant son objectif. Chaque clic passe à la caméra suivante (dans l'ordre où la scène les porte) ; après la dernière, l'écran s'éteint. Un seul écran à la fois : cliquer un autre écran éteint le premier.
- **La vue se place en face de l'écran cliqué** (d'autant plus près qu'il est petit) ; la vue d'avant est gardée et retrouvée quand l'écran s'éteint.
- L'image est dessinée dans une texture de 1920 × 1080 (`WebGLRenderTarget`), **avant chaque image** tant qu'un écran est allumé.
- `TUNING` : les réglages par caméra (angle plus serré, direction, image en portrait au milieu de l'écran entre deux bandes noires).
- **La nuit** (soleil éteint) : l'image est grise et une lumière posée sur la caméra fait ses LED infrarouges, le temps de l'image.
- Chaque écran a son propre matériau (cloné par `createTv`) : `shareMaterials` avait fondu ceux des écrans éteints.

## Deux couches

Une `PointLight` sans ombre ne connaît pas les murs : la nuit, les lampes de la maison éclairaient le jardin. La scène est donc dessinée en deux couches (`layers.ts`).

- **`INDOOR` (0)** : la maison ; **`OUTDOOR` (1)** : le jardin (`splitLayers` : tout objet de genre `garden` ou `tree`). L'ambiance et le soleil éclairent les deux.
- Une lampe est dans la couche de sa place (`indoors(x, z)` : dans les murs extérieurs ou le sas) : elle n'éclaire que la maison, ou que le jardin.
- `renderLayers` dessine le jardin puis la maison par-dessus, sans effacer ; quand l'ombre du soleil est à refaire, une première passe, toutes couches vues, la met à jour. Les matériaux transparents du jardin (le grillage) n'écrivent plus dans la profondeur.
- **Par les fenêtres** (`spill.ts`, `createSpill`) : devant chaque fenêtre à volet, une lumière du dehors, dosée par les lampes allumées du dedans à moins de 6 m et par la part ouverte du volet ; elle prend leur couleur.

## Lumière

Au-dessus de la vue : **Lumière** (`LIGHT_OPTIONS`), deux choix. Le choix est gardé sur l'appareil (`localStorage` `house-3d-light`, `light.ts` ; sans choix ou illisible : « Jour »).

- **Jour** (au départ) : plein jour forcé, quels que soient l'heure, la météo et les volets (plus simple pour regarder la scène).
- **Heure actuelle** : le jour qui entre vraiment. La part de vitre découverte, fois la clarté du ciel (`skyOf` : météo de `useWeather`, sinon l'heure, relue avec la pendule toutes les 15 s), dose l'ambiance et le soleil (`DAYLIGHT`). Pas de rayon par fenêtre. La nuit, le jardin est sombre et seules les lampes allumées éclairent.
- Changer de choix redemande une image **et l'ombre du soleil** (`invalidate(true)`) : le soleil s'allume ou s'éteint.

## Le jardin ne change pas

Il n'y a plus ni saisons, ni pluie, ni neige, ni vent : le jardin reste tel qu'il était au printemps par beau temps (l'ancien choix `house-garden-climate` du `localStorage` n'est plus lu).

- En fleurs : les cerisiers (blanc), les spirées (blanc), la glycine, les choisyas, l'hortensia, le buisson jaune, la passiflore, les massifs fuchsia sous les arbres, les petites fleurs de couleur et les pâquerettes de la pelouse. Les cerisiers portent leurs cerises, le néflier ses nèfles. **Le pommier n'a pas de fleurs** : il porte des pommes orange, sous une touffe sur trois (`fruitsOf`). **Le prunus n'a pas de fleurs** (son bois et son feuillage bordeaux).
- Ce qui ne se voyait qu'à une autre saison n'est plus construit : bois nu des choisyas et de l'hortensia.
- **Les formes n'ont pas bougé** : les fleurs, les cerises et les pommes ont leur propre tirage (`seed + 5000`, `+ 6000`, `+ 7000`), et le pommier tire toujours un nombre par touffe dans le tirage de sa forme (`cherryTree(seed, true)`) ; retirer ce tirage changerait l'arbre. Le troisième paramètre, `prune(at)`, taille l'arbre là où il répond vrai (ni bois ni touffe, donc ni fleur ni fruit) : les touffes taillées tirent les mêmes nombres dans un lot jeté, le reste de la forme ne change pas (le cerisier du fond est taillé à moins de 90 cm de l'objectif de la caméra du potager, `CAMERA_CLEARANCE` de `garden.ts`).

## Le potager

`garden/potager.ts` : le coin nord-ouest du jardin, d'après photos. Rien n'y bouge ni ne s'y clique, sauf la caméra.

- **Les bacs** (`BEDS`, cotes en mètres depuis le coin nord-ouest de la maison, décalées de `POTAGER_SHIFT`) : cinq bacs bas (45 cm) en planches empilées, un large plat de bois grisé qui les coiffe (`BOARD.cap`), une bâche (grise ou blanche) et la terre ; deux hauts (85 cm) contre le grillage du nord. Du paillis d'écorce entre eux, bordé à l'ouest d'une bordure de rondins ; un muret de béton la prolonge vers le sud.
- **Les deux grands bacs** (`big` de `Bed`) : planches de deux teintes qui se croisent aux angles (un rang sur deux s'arrête avant l'angle et laisse voir le montant sombre), plat du même bois, bâche qui descend jusqu'à la terre, 12 cm sous le bord. Dans chacun, un cadre de bois : deux poteaux côté haie, chacun avec deux bras (une paire de lames) soutenus par une jambe de force, et des fers à béton gris d'un bras à l'autre du même bac ; des concombres y grimpent (feuilles, fleurs jaunes, concombres qui pendent).
- **Ce qui y pousse** : un treillis de fers à béton en chapelle sur le long bac, avec ses haricots ; une courgette dans le bac carré ; six tomates sur tuteurs d'acier en spirale ; des fraisiers ; des salades sur trois rangs dans le bac voisin des fraisiers (`BEDS[0]`, vertes et quelques rouges) ; une rose trémière de 3 m, 70 cm plus au sud qu'avant.
- **Le puits de lumière** (`lightWell`, cotes dans `LIGHT_WELL`, `lightWellPlace.ts` : nu du soubassement, largeur, avancée, épaisseur des parois, sol, fond et ouverture du sol) : une cour anglaise creusée d'1 m sous la bande de béton ; parois de béton sur toute la hauteur (devant et sur les côtés jusqu'à 12 cm au-dessus du sol, au fond, sous la maison, du fond jusqu'au sol), faces intérieures tachées de vert, fond clair avec une flaque ; la fenêtre (tableaux, linteau, appui, volet roulant baissé) monte de 30 cm au-dessus du fond jusque sous le crépi de l'isolation (`BASE.rise - 0.05`). Tous les tirages sont locaux (`seeded`), chaque plante est un lot (`woodOf`, `tuftsOf`).
- **Le local des cuves** : un claustra en équerre (`tankCorner`, avancé de 1 m vers les bacs et de 50 cm vers la maison), deux cuves cubiques d'un mètre dans une cage d'acier, chacune sur trois palettes empilées (`pallet(…, wide)` : rétrécies le long de x pour s'arrêter 5 mm avant le béton du muret de soutènement, 1,5 cm au-delà de `SITE.stepLine`, sans quoi les deux faces se battaient) qui partent de la terre jusqu'à la pelouse remontée à la hauteur des carreaux (`SITE.raised`) ; la cuve, 2 mm au-dessus du muret, déborde sur lui ; un tas de compost entre elles et la haie, une vigne sur le claustra.
- **Les arbres** : un pêcher dans le coin (`peachTree(61)`, tronc de 2,10 m), un second sur la pelouse remontée (`peachTree(67, 1.4)`, tronc court, tourné vers l'allée), un arbuste de 2,60 m derrière les cuves et un petit arbuste rond (Arbuste 7 : `roundLaurel(179, 0.5, 1.5, undefined, false, 110, 0.35, 0.4)`, petites touffes et bois fin, 20 cm au sud du milieu de sa pelouse), un buisson rectangulaire en boules de feuilles au bord de la terrasse, un arbuste ras dont les branches retombent sur le mur de l'allée, et une vigne sur un panneau de treillis à béton le long de la bordure. Les quatre arbres portent le nom `tree` (vue Matrix).
- **La fosse** (`SITE.pit`, `layout.ts`) : une tranchée de 50 cm de large au pied de la haie, au niveau du trottoir (`pit.floor`), entre le mur de l'allée du garage et le muret des cuves (elle s'arrête 60 cm avant lui). Le mur nord de l'allée est ouvert sur sa largeur (`paving`, `ground.ts`) ; son dessus monte à la pelouse remontée (`SITE.raised + 0.01`), sauf le bout entre le portail et la fosse, sous la haie, arrêté à -0,02 (il ne dépasse plus) ; la pelouse basse est échancrée de son bord (`lawns`) ; les brins d'herbe n'y poussent pas (`grassLevel`). Les murs qui la ferment sont dans `potager.ts`.
- **La bande de béton** (`PATH_STRIP` de `garden/constants.ts`) : 50 cm de large, de la bande derrière la maison à celle de la haie du nord ; `equipment.ts` (`deck`) la dessine, `grass.ts` n'y met pas d'herbe, `garden.ts` n'y met pas de fleurs. Entre le muret des cuves et celui de la bande, à l'ouest de la maison, c'est de la terre (pas d'herbe).
- **La caméra** (`POTAGER_CAMERA` = `potager`, `Kitchen3D/constants.ts`) : un modèle Reolink (`reolink.ts`) en haut du coin du claustra (`potagerCameraPlace`, exportée : `garden.ts` s'en sert pour tailler le cerisier), tournée vers les bacs. Cliquable comme les autres caméras (voir « Les clics »).
- Sous le cerisier du fond (`backCherry`, `garden.ts`), à 2,40 m de la maison et 30 cm de la cage : des fleurs fuchsia dans l'herbe seulement, et une rangée de trois buissons le long du muret de la bande de béton.

## Le relief du jardin

Le terrain n'est pas plat côté rue : des chemins descendent sous la pelouse, dont le contour fait un creux à chacun (pas de trou pour eux : `lawns`, `ground.ts` ; les seuls trous sont la cour anglaise et le dessous de la maison, voir `ground.ts` plus haut). Les brins d'herbe et les pâquerettes s'arrêtent 25 cm avant ces creux (`nearInside`, `grass.ts`).

- **Le chemin du portillon** : de plain-pied depuis le pavage, puis trois marches de 17 cm (`PATH_STEPS`, à 1,50 m du néflier), puis en contrebas (`PATH_DROP`, 51 cm) jusqu'au portillon. Ses murets gardent leur dessus au même niveau : seul leur pied descend.
- **L'allée du garage** (`PLAN_GARAGE_CORNERS`, `../Lights/constants.ts`) : une rampe au sol uni, du portail (`GATE_DROP` : 50 cm plus bas que le portillon) jusqu'au pied de la terrasse, 2 m sous le terrain (`GARAGE_DEPTH`) ; puis du béton à plat sous la terrasse, jusqu'au portail en bois du garage (trois vantaux de planches, entre deux murs de béton). Côté rue, elle continue à plat jusqu'au trottoir. Ses murs sont en béton banché (`formedConcreteTexture`) : 20 cm au-dessus du terrain le long de la rampe, arrêtés sous le bloc de la terrasse ensuite. Au milieu du tronçon du mur nord qui suit la fosse, un renfoncement de 1 m de haut, 60 cm de large et 20 cm de profondeur depuis le sol de la rampe (mur coupé de part et d'autre, linteau au-dessus ; fond, sol, côtés et dessous du linteau crépis) avec un robinet au fond, à 60 cm du sol (col de cygne en laiton, poignée rouge). Au fond, entre le caniveau et le portail, chaque mur est percé d'une entrée (un rectangle noir : la petite pièce derrière n'est pas dessinée). En bas de la pente, un caniveau à grille ; au-dessus, au bord du carrelage, une barrière noire de 1 m à barreaux.
- **Le chemin de béton le long de la haie** (`WALK`, `walkOutline`) : un tronçon droit part de l'angle de la terrasse carrelée et descend en biais vers la haie, puis quatre longues marches de 25 cm suivent la haie jusqu'à l'allée du garage, où un palier avance dans la rampe. Il est bordé de murets de béton banché ; le muret du bac de la terrasse est prolongé jusqu'à la haie.
- **Dans la descente de l'allée**, contre le mur de droite : un muret, une bande de terre, un arbre étroit (`roundLaurel`) et du lierre (sur le mur, la barrière et l'épaisseur de la terrasse). Entre l'allée, l'escalier et la terrasse, **un lopin enclavé** : de la terre sans herbe, et un gros buisson à feuilles claires (`laurelBush`, à demi enterré).
- **Côté rue** : un mur descend de la pelouse jusqu'à 2,20 m plus bas tout autour de la propriété (on ne voit pas sous le sol) ; il s'abaisse au portail du garage (entre ses poteaux) et au portillon. Le long de l'arc, un trottoir de 1 m monte du niveau du portail du garage à celui du portillon ; le poteau électrique y est planté. Au coin nord-ouest, où l'arc s'arrête, il continue tout droit le long de la limite ouest, au niveau du portail. La pelouse basse et le mur qui l'entoure s'arrêtent au même rayon que l'arc (`LAWN_RADIUS`).
- **Portails** : le portail du garage (2,10 m) et le portillon (`GATE_HEIGHT`, 1,65 m) sont en contrebas, au niveau de leur sol ; leurs poteaux de béton (2,20 m et 2 m, ceux du portillon écartés de 15 cm) descendent avec eux, même sommet. Les deux poteaux du portail du garage sont mangés de lierre : 150 boules de feuilles vert sombre chacun sur leurs faces et leur dessus (`tuftsOf`, tirage `seeded(91)`, sans ombre).
- **Haies de l'arc** : du lierre de part et d'autre du portail du garage (3 m d'un côté, jusqu'au cerisier de l'autre), des spirées ailleurs. Côté rue (l'arc et le bord ouest), les spirées sont plus basses : bloc vert de 1,80 m (`STREET_BLOCK`, 2,10 m ailleurs) et rameaux réduits dans le même rapport (`STREET_CANES`, `borders.ts`). Là où deux haies se suivent, leurs bouquets se mêlent sur 75 cm mais leurs blocs verts se relaient exactement à la limite (`blockPoints`, `flush` de `spireaHedge`).
- **Grillage de la haie du nord** (`northFence`, `borders.ts`) : un grillage à poule blanc de 1,20 m (mailles hexagonales de 15 cm, `hexWireTexture`), collé à la face côté jardin de la haie sur toute sa longueur, tenu par des poteaux carrés blancs de 6 cm tous les 2,50 m environ.
- **Les framboisiers** (`potager.ts`) : une rangée entre le panneau de treillis à béton de la vigne et la bordure de rondins, à 15 cm des rondins, sur toute la longueur du panneau (cannes arquées de 1,10 à 1,60 m, feuilles, framboises).
- **La souche** (`stump`, `garden.ts`) : 20 cm de diamètre, 10 cm de haut, sur la pelouse entre la rangée d'arbustes du muret et la haie du nord (50 cm plus près de la maison que leur milieu), 1,50 m plus près du potager que l'arche de vigne ; elle penche de 20° vers la cage à perruches, et de l'herbe plus haute et plus serrée l'entoure (`tuftsAround`, `grass.ts`).
- **À droite du portillon** : un conifère sombre et un laurier palme, ronds (`roundLaurel`), en dedans de la haie ; la table blanche est près du conifère (`frontTrees` rend sa place à `gardenTable`).

## La terrasse en ipé

`deck` (`garden/equipment.ts`), devant le long bac de la cage ; `DECK` (`garden/constants.ts`) : rangées de 4 m (`DECK.long`), dessus des lattes à `DECK.top`.

- **Étendue** : du mur de la maison (le nu du soubassement, `SITE.house[1] - BASE.setback + 0.005`, par-dessus la bande de béton) jusqu'à la haie du fond ; les rangées qui passent devant la cage continuent jusqu'au bout de la dalle de la pompe à chaleur (`nookNear`), jusqu'au grand bac de la cage (`nookTo`) : ce coin et le bord côté cage (`edgeNear`) s'arrêtent contre les bacs sans les chevaucher.
- **Bois** : ipé uni, brun moyen (`0x9a714f`), sans texture.
- **Lattes** : rangées de lattes de 3 m bout à bout, 4 mm de jour aux joints, décalés d'un tiers de latte d'une rangée à la suivante ; coupées autour du carré de l'arbre ; un seul `InstancedMesh`.
- **Bords** : planches de rive tout autour (coin compris), du dessus jusqu'à `-LOW` ; sur le dessus, une planche de 14 cm fait tout le tour, coupée en onglet aux angles (une `ExtrudeGeometry` par côté), 3 mm au-dessus des lattes.
- **Marche** : une marche de bois (30 cm de giron, trois lattes) descend vers la bande de béton de derrière la maison, côté fenêtre de la cave.
- **Bac de l'arbre** : planches de douglas à la hauteur du long bac des fougères (`GRASS + 0.225`), terre au même niveau que la sienne.
- **Salon de jardin** (`lounge.ts`) : 20 % plus petit que ses cotes (`set.scale.setScalar(0.8)`), resté à 3 m du bord côté cage. **Moustiquaire** : quatre chevrons de pin de 6 × 6 cm, 2 m au-dessus de la terrasse, qui la traversent jusqu'au sol, sans cadre ; un voile blanc presque transparent accroché à leur tête, qui pend (`sagAt` : bords creusés entre deux piquets, dessus plus encore au milieu ; chaque pan est une `PlaneGeometry` déformée, `sheet`) jusqu'à la terrasse ; côté maison, fendu au milieu (l'entrée : 40 cm d'ouverture au pied, fermé en haut).

## La molette et la vue Matrix

- **Molette** (`onWheel`) : un pas fixe de `WHEEL_STEP` (0,5 m) par cran, vers ce qui est sous la souris (au plus trois pas par coup de molette), **sans limite de zoom** (`minDistance` 0, `maxDistance` infinie) ; la caméra et le pivot avancent ensemble, la distance au pivot ne change pas. Le zoom de `OrbitControls` est un facteur (plus on s'approche, moins il avance) : il est coupé par `stopImmediatePropagation`.
- **La vue Matrix** (`matrix.ts`, bouton « Vue Matrix » / « Vue normale », éteinte à chaque ouverture, rien n'est gardé) : toute la scène est réduite à ses arêtes sur un fond opaque (`setClearColor`), une teinte par genre ; les copies (herbe, feuilles, fleurs) sont cachées. Les arêtes sont calculées à la première demande puis seulement montrées ou cachées ; ce qui était caché avant (volets relevés) le reste. `SceneHandle.matrix(on)` l'active.
  - **Thème** : elle suit celui de la page (son attribut `data-theme`, observé). Sombre : des verts (`MATRIX_COLORS`) sur fond noir ; clair, ou sans attribut : des gris sur fond clair, les objets pleins en gris foncé (`MATRIX_LIGHT`).
  - **Ce qu'on pilote dit son état** (rouge : `MATRIX_CAMERA`) :

    | Objet | Dessin | Couleur |
    |---|---|---|
    | Caméra | pleine, trois cercles | verts en marche, orange en démarrage, rouges coupée ou sans état |
    | Clim, radiateur de la cage | pleins, trois cercles | verts en marche, rouges à l'arrêt ou sans état |
    | Lampe (`fixture`, `lampBulb`) | son ampoule, trois cercles | jaunes allumée, rouges éteinte ou injoignable (l'ampoule d'une injoignable est rouge aussi) |
    | Volet et cadre de sa fenêtre | fil de fer, arêtes | violet fermé, bleu ciel ouvert (`MATRIX_SHUTTER`, d'après `userData.goal`) |
    | Voyant du radiateur | plein | vert allumé, rouge éteint |

  - **Étiquettes de température** (`createAcLabels`) : au-dessus de chaque clim (verte en marche, rouge sinon) et aux places des détecteurs Hue (orange) ; « – » si la température est inconnue. Ce sont des `Sprite` : toujours face à l'utilisateur, visibles à travers les murs.
  - Les états reçus avant la première ouverture de la vue sont gardés, et appliqués quand les cercles sont créés.
  - **Sur téléphone**, la scène s'ouvre en vue Matrix et y reste (`QUALITY.phone.matrixOnly`) : pas d'onglets d'images.

## La légende des plantes

`legend.ts`, bouton « Légende » (vue normale seulement, pas sur téléphone ; éteinte à chaque ouverture, et quand on passe en vue Matrix).

- Les plantes sans nom propre sont numérotées : Arbuste 1 à 7, Arbre 1 et 2, Gros buisson 1, Arbre à feuilles claires 1 (`garden.ts`, `ground.ts`, `potager.ts`).
- Les constructeurs nomment leurs plantes : `named(groupe, nom)` ajoute au groupe un repère vide (`userData.plant`, `plantBox`) dont l'étiquette se pose au-dessus de la boîte englobante du groupe ; `plantAt(groupe, nom, point)` pose un repère à un point (des touffes sans groupe à elles : salades, concombres, vigne…). Le repère n'a pas de maillage : la fusion (`merge.ts`) ne le voit pas.
- `createLegend(host, root, camera)` rend `{ show, update, dispose }` : les étiquettes sont des `div` HTML (blanches, bord et texte noirs, `LEGEND_LABEL_CLASS`) dans un calque posé sur la scène (`LEGEND_LAYER_CLASS` ; `HOST_CLASS` est `relative`), créées à la première demande. `update` les replace d'après la caméra après chaque image (`engine.ts`, après `renderLayers`) ; une étiquette est cachée quand sa plante est derrière la caméra ou hors du cadre.

## Les clics

Un clic sans glisser (moins de `CLICK_SLOP` pixels) ; la souris devient une main au-dessus de ce qui se clique. Dans cet ordre :

0. **Un warning de mouvement** : ouvre la caméra sur son clip (voir « Les warnings de mouvement »).
1. **Une ampoule** : allume ou éteint sa lampe Hue (`toggle` de `useLampPlan`). `lighting.pick` vise l'ampoule la plus près du rayon, même derrière un abat-jour ou un mur.
2. **Une clim** : l'allume ou l'éteint (`change(id, { on })`) ; rien si son état est inconnu.
3. **Une caméra** (les modèles Reolink : `MAST_CAMERA` sur le mât de l'entrée, `GARDEN_CAMERA` au coin de la cage, `CAGE_CAMERA` à l'autre coin, `INNER_CAGE_CAMERA` (`voliere-interieur`) dans la cage, `POTAGER_CAMERA` en haut du coin du claustra des cuves, et les deux du pommier ; avec deux modèles sur le même rayon, c'est **le plus proche de l'œil** qui s'ouvre ; une caméra de la scène **derrière un écran** (la télé, un écran du bureau) n'est pas visée quand l'écran est devant elle sur le rayon, c'est l'écran qui reçoit le clic, point 5) : appelle `onOpenCamera(nom)` ; `App` ouvre l'onglet Caméras sur elle (la mosaïque si la maison n'a pas de caméra de ce nom). Sans `onOpenCamera`, rien.
4. **Le radiateur de la cage** : allume ou éteint la prise connectée (`setPlug`) ; rien si son état est inconnu.
5. **Un écran** (la télé, un écran du bureau) : voir « Les écrans ».
6. **Une fenêtre à volet** : envoie l'ordre contraire du dernier (`send` de `useShutters`). Pendant `SHUTTER_ANIMATE_MS`, le changement d'état qui suit est animé (`stepShutters`) ; un changement venu d'ailleurs se place d'un coup.

## Tests

- Un `*.test.ts` à côté de chaque module, dans son dossier. Les constructeurs de scène (`helpers.ts`, `merge.ts`, `kitchen/`, `house/`, `furniture/`, `garden/`, `library.ts`, `lighting.ts`, `shutters.ts`, `live.ts`, `light.ts`, `primitives.ts`, `textures.ts`, `materials.ts`, `reolink.ts`, `matrix.ts`, `layers.ts`, `spill.ts`, `tv.ts`) sont du three.js sans WebGL : testés tels quels sous jsdom (objets, places, marques, matériaux partagés, même forme pour la même graine, appariement lampe–luminaire, rayons).
- Un test par module (le potager : `garden/potager.test.ts`) : `sceneState`, `blink`, `picking` (caméra, canevas et cibles de vrais objets three.js ; une caméra derrière un écran, devant un écran), `bindings` (hooks avec une poignée factice) et `UI` sont testés seuls ; le moteur l'est par le conteneur.
- Le conteneur (et le moteur qu'il crée) : `WebGLRenderer` et `OrbitControls` simulés, `ResizeObserver`, `IntersectionObserver` et `requestAnimationFrame` remplacés, les hooks de la maison simulés (et `fetchPower`, `fetchEvents`, `setPlug`) ; la scène est la vraie. Le faux rendu retient chaque passe (`h.shots` : couches vues, cible, ombre) : une image dessinée, c'est la passe de la maison à l'écran (`drawn()`). Pour cliquer un objet, le test place la caméra face à lui et clique au milieu de la vue. Le choix de la lumière y est posé dans le `localStorage` avant le rendu (« Heure actuelle » par défaut dans ces tests, pour voir le jour qui entre). Les images demandées (`requestAnimationFrame`) attendent dans une file que le test fait passer une à une (`frame()`) : il vérifie qu'une image est dessinée quand il le faut, et seulement alors ; `useMobile` y est simulé pour choisir la qualité.
- Les plantes sont dessinées par lots : `src/test/batched.ts` en retrouve les morceaux (`tuftsIn` : les touffes, copie par copie ; `limbsIn` : les tronçons du bois fondu).
- jsdom n'a pas de contexte 2D et ne charge pas les images : les textures et les étiquettes restent vides, sauf avec le faux contexte de `src/test/canvas.ts`.

## Les lampes Hue éclairent la scène

- `useLampPlan` donne les lampes du pont et leur place (`LAMP_PLACES`), relues toutes les 5 s.
- `lampPlace` convertit une place du plan en place dans la scène ; une lampe hors de l'espace de vie (chambres, salle de bain, escalier, jardin) n'y est pas, **sauf si son luminaire est nommé** dans la scène (`LAMP_FIXTURES` : couloir, chambre, spots de la salle de bain, lampe de la cage…).
- Chaque lampe a une `PointLight` : couleur de la lampe (blanc chaud sans couleur), intensité selon sa luminosité ; éteinte ou injoignable, sa source est cachée (voir « Performance »). Pas d'ombres portées par les lampes (seul le soleil en porte) : elles n'éclairent que leur couche (voir « Deux couches »).
- **Luminaires** : une ampoule dessinée est marquée par `fixtureBulb(mesh, nom)`. Une lampe prend d'abord le luminaire qui porte son nom (nom du pont, en minuscules), sinon le luminaire le plus proche (à moins de `LAMP_LIGHT.matchDistance`, un par lampe) : la lumière part de lui et son ampoule prend la couleur de la lampe. Sans luminaire, une ampoule nue pend du plafond à la place de la lampe.
- La lumière d'ambiance de nuit est volontairement faible : ce sont les lampes qui éclairent.

## Performance

La vue doit rester fluide sur téléphone. Les règles :

- **Rendu à la demande** (`engine.ts`) : pas de boucle permanente. `invalidate()` demande une image ; elle n'est dessinée que si quelque chose a changé : la caméra (`change` des contrôles, y compris tant qu'elle finit sa course), une lampe, une clim, la prise, un volet, la pendule, un voyant du switch, l'état d'une caméra, le choix de la lumière ou du thème, la taille de la vue, une photo qui finit de se charger, le retour à l'écran. Une image suit l'autre seulement tant qu'un volet bouge (`stepShutters`). Au repos : aucun `requestAnimationFrame`, aucun rendu. **Tout ce qui change la scène doit appeler `invalidate`**, sinon l'écran ne le montre pas.
- **Ombre du soleil** : `shadowMap.autoUpdate = false`. Elle n'est refaite que sur `invalidate(true)` : à la première image, quand une lame de volet apparaît ou disparaît, quand le choix de la lumière change, quand la pendule avance, quand le soleil revient. Ni la caméra, ni les lampes ne la refont. Un soleil d'intensité nulle est caché (`sun.visible`).
- **Ne portent pas d'ombre** (`noShadow`) : les bouquets d'herbe, les fleurs de la pelouse, les massifs de fleurs, les fleurs et les fruits des arbres (`blossomOf`, `berriesOf`, `fruitsOf`), les bouquets et les fleurs des spirées (leur bloc en porte une), les grappes de la glycine, le grillage de la cage (il laisse passer le soleil) ; et, comme avant, les ampoules. Tout le reste en porte.
- **Peu d'appels de dessin** (environ 550 au lieu de 7 300) :
  - une plante tient en une poignée de maillages : son bois fondu en un seul (`woodOf`), ses touffes en un `InstancedMesh` par teinte (`tuftsOf`), ses fleurs et ses fruits en un chacun. **Ne jamais créer un `Mesh` par touffe ou par brindille.**
  - `buildScene` partage les matériaux identiques (`shareMaterials`), puis fond en un maillage par matériau tout ce qui ne bouge jamais (`mergeStatic`, groupe `static`). Restent à part : ce qui est marqué dans `userData` (lui ou un parent), les fenêtres à volet et la hotte, ce qui est caché, les `InstancedMesh`, les matériaux transparents. Un objet qui doit bouger, se cacher ou se cliquer après coup doit donc être **marqué** (ou passé à `mergeStatic`), sinon il est fondu.
- **Lampes** : une lampe éteinte ou injoignable a sa `PointLight` cachée (`visible = false`). three.js ne compte dans ses programmes que les lumières visibles, et chaque pixel boucle sur toutes : une lampe d'intensité nulle coûtait autant qu'une allumée. En échange, quand le **nombre** de lampes allumées change, three.js recompile ses programmes (un à-coup d'une image, au clic ou à la relecture du pont).
- **Téléphone** (`QUALITY`, `useMobile` : moins de 1024 px) : la vue Matrix seule (`matrixOnly` : des traits, bien moins lourds que la scène pleine), donc à la même définition qu'un bureau (2 pixels dessinés par pixel d'écran au plus, lissage MSAA) ; carte d'ombre de 2048 px (4096), un bouquet d'herbe sur deux, les haies de spirées réduites à leur bloc vert (`leafyHedges`), les mêmes feuilles de passiflore que sur un bureau. La qualité est choisie **à l'ouverture de la vue** : tourner le téléphone ou redimensionner la fenêtre ne reconstruit rien.
- Dans la boucle : rien n'est créé ni recherché à chaque image (les volets sont retrouvés une fois : `shutterSlats`).
- **Piège** : `shareMaterials` ne laisse leur propre matériau qu'aux ampoules (`fixture`) et aux voyants des clims (`acLed`). Les six voyants du switch (et celui de la box, de la même couleur) n'en ont donc qu'un : ils changent de couleur ensemble. Le voyant du radiateur (`plugLed`) partage aussi le sien avec un autre maillage gris de la scène. Pour qu'un objet change de couleur seul, lui garder son matériau (le second argument de `shareMaterials`, dans `buildScene`) ou le cloner après coup (ce que fait `createTv`).

## La bibliothèque

- `library.ts` dessine la bibliothèque du salon le long du mur des baies : les caisses en bois dans le coin du mur est, puis le meuble noir.
- `libraryData.ts` est **généré** depuis le projet « order » (`C:\projet\order`, base MongoDB : caisses et livres), en lecture seule : chaque caisse devient cinq panneaux, chaque livre un bloc de sa couleur, debout côte à côte ou à plat en piles. Quatre livres qui ne rentraient pas dans ce rangement simplifié n'y sont pas.
- Ce n'est qu'une copie à sa date (en tête du fichier) : elle ne suit pas la base. Pour la refaire, relire la base et régénérer le fichier.
- Trois maillages de copies (`InstancedMesh`) : panneaux de bois, panneaux noirs, livres.
- La caisse du coin (la plus basse, contre le mur est) est vidée de ses livres : elle porte le switch PoE (six voyants marqués `blink`) et le mini PC. Sur le meuble noir le plus haut : la box (ronde, blanche, barrée de noir) et, posé sur elle, le pont Hue.
