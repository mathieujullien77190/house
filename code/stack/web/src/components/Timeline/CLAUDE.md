# Timeline – la frise d'une caméra

Conteneur de `Timeline` de `@house/ui` (option `vertical` : `../../../../ui/src/components/CLAUDE.md`). Calculs purs dans `helpers.ts`. Comportement visible : `docs/`.

## Fenêtre, curseur, images

- Le curseur reste sur l'image choisie : `CameraCard` donne `rate={0}` (sinon il avancerait seul et l'image ne changerait qu'à chaque image gardée). `rate` (négatif : recule) et `stepRef` (`stepBy`) restent des props de la frise, sans appelant (`FastScroll` supprimé).
- `initialCursor` : la frise s'ouvre sur cet instant (image d'une autre caméra).
- **Un rectangle par image gardée** (`buildFrames`, `frames` de `@house/ui`) seulement quand la fenêtre est assez zoomée (`frameWindowFor`, `frameSecondsOf` : écart médian des images, `DEFAULT_FRAME_SECONDS` sans assez d'images) ; sinon la bande `coverage`. Un trou reste vide.
- Clic sur l'axe, rectangles visibles : l'image cliquée (`frameAt`, son instant exact), qui reste affichée. Fenêtre trop large : **même chose** (image la plus proche et trait), sans zoom ; la fenêtre ne bouge pas.
- Clic dans un bloc : le clip repart **toujours du début**, la fenêtre se recadre sur le bloc (`focusOn`), le curseur suit la lecture.

## Bloc d'un événement

- Couvre **tout le clip** (`buildMarkers`), même là où rien ne bouge : de `clip_started_at` (à défaut `started_at` moins `MARKER_LEAD_SECONDS`) à `ended_at` plus `MARKER_TAIL_SECONDS`. `clipSpan` reste `null`, la prop `clipRange` n'est plus lue.
- **Clips montrés** : seulement ceux de `shownClips` (`lib/clipShown.ts`, règle unique, voir `../../../CLAUDE.md`). Plus de filtre `claudeOnly`.
- **Couleurs**, priorité : Claude (catégorie du champ `claude.kind`, `claudeKindOf` de `lib/claudeFlag.ts`, `MARKER_CLAUDE_CLASS`) > violet `eyes` (`motion/src/CLAUDE.md` §9) > bleu `rain` (§10 ter) > vert `foliage` (§10) > orange. Un événement en cours reste rayé rouge. Les classes sont dans `@house/ui` (`MARKER_*_CLASS`).
- **Les couleurs arrivent après coup** : l'enregistreur calcule l'étiquette environ 1 min après la fin du mouvement (`LABEL_DELAY_SECONDS`), House Sync la recopie ensuite ; la couleur de Claude vient du scan (`remote/README.md`, « Scan des clips ») après la copie du clip. Avant, le bloc est orange.

## Données

- **TanStack Query** (`lib/queryClient.ts`, client unique sans fournisseur) : une fenêtre déjà vue revient du cache, l'ancienne reste affichée pendant l'arrivée de la nouvelle (`keepPreviousData`).
- `/events?camera=&from=&to=` : tout de suite à l'ouverture puis après un temps de calme (`lib/useDebounced.ts`), réunis aux événements récents relus chaque seconde.

## Téléphone (sous 1024 px, `lib/useMobile.ts`)

Frise **verticale, le plus récent en haut**, vue d'une caméra en écran fixe (vidéo en haut, frise en bas, `AppUI` ne rend que `CameraCard`, jamais « Éteindre » : `hideOff`). Mêmes gestes lus le long de l'axe (`alongOf`, `fractionAlong`, `shiftSeconds`), positions en % (`vertical`).
