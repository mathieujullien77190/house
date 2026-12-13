# objects – les objets 3D de la maison (`@house/objects`) et leur galerie

Les objets qui tiennent seuls de la scène 3D, en fonctions three.js, **seule source** : la WebApp les importe (`file:../objects`, lus en source), la galerie les montre et les exporte en `.glb`.

## Disposition

- `src/builders/` : les objets, à plat. Imports **relatifs `./` seulement** (la WebApp les compile, où `@/` désigne son propre `src/`), uniquement `three`. Importés par `@house/objects/<fichier>` (`@house/objects/birds/model`). Entre autres : `devices` (appareils connectés), `appliances` (machine à laver, radiateur d’appoint), `home` (petits meubles et objets), `vegetables` (potager, claustras), `lamps`.
- `src/gallery/` : la galerie (Vite + React + Tailwind, couleurs de `../ui/src/tokens.css`, mêmes conventions que la WebApp) : `catalog/` (une fiche par objet : réglages et construction), `scene/` (vue, affichages, export `.glb`, animations), `components/`.
- `src/test/` : doubles de test (`batched.ts` sert aussi aux tests de la WebApp).

## Règles des objets

- Tout constructeur d’objet est enveloppé par `lib()` (`builders/tag.ts`), qui marque ce qu’il dessine (`userData.lib`, objet ou liste) : la vue 3D de la maison peut le cacher, pour voir ce qui n’est pas encore dans la bibliothèque. Les animaux sont marqués par `birds/model.ts`, et `fixtureBulb` marque un globe rond, auquel il ajoute le culot d’une ampoule Hue (`hueBase`).
- Un objet rend un `THREE.Group` autour de **sa propre origine** (au sol en général ; chaque commentaire le dit). La place reste dans la WebApp (`House3D/place.ts`).
- Les réglages sont facultatifs et **leurs valeurs par défaut redonnent exactement la maison**. Changer un objet change la scène.
- **Un modèle par famille** (toutes les poubelles : `wheelieBin` ; les bacs : `raisedBed` et `trellisBed`).
- Les matériaux que la scène partage d'un objet à l'autre sont **passés par l'appelant** : la scène a des budgets serrés de maillages et de matériaux (tests de la WebApp). Pas de maillage ni de matériau de plus sans nécessité.
- L'ordre des tirages `seeded` et des `add` fait la forme et les tests : ne pas le changer sans raison.
- `birds/data.ts` est **généré** (`node code/stack/tools/build-birds.mjs`, voir `../web/src/components/House3D/CLAUDE.md`) : jamais à la main.

## Galerie

- Une fiche de plus : dans `catalog/` ; le test du catalogue construit chaque fiche avec chaque réglage.
- L'ordre de `catalog/catalog.ts` est celui de la liste : le premier objet (les animaux) est montré à l'ouverture, et seul son rayon est déplié. Les rayons suivent leur première fiche dans la liste. « Domotique » (`catalog/connected.ts`, et les fiches d’appareils de `indoor.ts`) réunit les appareils connectés ; « Potager » (`outdoor.ts`) les légumes et les plantes, chacun avec son tirage.
- Les photos des tableaux sont celles de la WebApp (`../web/public/house3d/`, `catalog/pictures.ts`) : le `Dockerfile` les copie, `deploy.sh` redéploie la galerie quand elles changent.
- Vue : clic gauche et clic molette tournent, molette approche, clic droit déplace.
- Les affichages (`scene/displayMode.ts`) posent d'autres matières, sans jamais modifier celles d'origine. « Matrix » imite la vue de la maison : remplissage sombre et arêtes vertes sur fond noir ; un objet du rayon Domotique est en blanc plein à l’écran (pas dans le `.glb`, exporté en vert). Les lots (`InstancedMesh`) restent pleins, sans arêtes.
- Export (`scene/exportGlb.ts`) : un exemplaire neuf ; les `InstancedMesh` sont fondus ; en fil de fer, des segments ; les noms et `userData` restent. Animaux : une animation par rôle ; les ailes ouvertes ou fermées (visibilité, impossible en glTF) passent par une copie du squelette dont l'échelle s'anime (`scene/birdClips.ts`).
- Servie sur le mini PC en HTTPS au port **8082** (`Dockerfile`, `nginx.conf`, service `objects` du compose ; `../docs/securite.md`) et publiée sous `/house/objets/` (`../../../.github/workflows/pages.yml`, `VITE_BASE`). Page d'utilisateur : `docs/4-applications/objets/galerie/`.

## Commandes

```
npm ci
npm run dev                # galerie sur http://localhost:5190
npm run typecheck && npm run lint && npm run test:coverage && npm run build
```
