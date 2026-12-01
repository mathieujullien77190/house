# Timeline – la frise d'une caméra

Conteneur de `Timeline` de `@house/ui` (option `vertical` : `../../../../ui/src/components/CLAUDE.md`). Calculs purs dans `helpers.ts`.

## Fenêtre et curseur

- Raccourcis 10 min, 1 h, 6 h, 24 h ; molette = zoom, glisser = déplacer.
- « Direct » zoome sur 60 s, « maintenant » au centre (vue d'arrivée). Le futur est hachuré à droite.
- Un bloc par événement, hachuré rouge et allongé jusqu'au bord droit tant qu'il est en cours.
- Le curseur rouge reste sur l'image choisie (`CameraCard` donne `rate={0}`) ; avec un `rate` non nul, il avancerait seul et l'image ne changerait qu'à chaque image gardée.
- `initialCursor` : la frise s'ouvre sur cet instant (image d'une autre caméra).

## Bloc d'un événement

- Couvre **tout le clip** (`buildMarkers`), même là où rien ne bouge : de `clip_started_at` (à défaut `started_at` moins `MARKER_LEAD_SECONDS`, 5 s) à `ended_at` plus `MARKER_TAIL_SECONDS` (10 s).
- `clipSpan` reste `null`, la prop `clipRange` n'est plus lue.

## Clics

- **Un rectangle par image gardée** (`buildFrames`, `frames` de `@house/ui`, deux couleurs qui alternent, l'image montrée plus franche), de son instant à l'image suivante (au plus deux écarts habituels : un trou reste vide), **quand la fenêtre est assez zoomée** pour qu'un rectangle fasse au moins `MIN_FRAME_PX` (10 px) : fenêtre ≤ `frameWindowFor(axe, frameSecondsOf(images))` (écart médian des images, `DEFAULT_FRAME_SECONDS` = 10 s sans assez d'images, le rythme de House Sync). Sinon la bande des images gardées (`coverage`).
- Clic sur l'axe, rectangles visibles : l'image du rectangle cliqué (`frameAt`, son instant exact), qui reste affichée. Fenêtre trop large : le clic **zoome** autour de l'instant cliqué jusqu'à voir un rectangle par image, sans choisir d'image.
- **Clips montrés** : seulement ceux de `shownClips` (`lib/clipShown.ts`, sur les événements reçus et ceux de la fenêtre) : regardés par le scan de Claude (`checked` de House API), repérés, sauvegardés, ou finis depuis plus de 15 min (`CLAUDE_WAIT_SECONDS` : anciens clips, scan en panne). Un mouvement en cours n'y est pas, sauf sur `voliere-interieur` et `voliere-exterieur` (jamais regardées : tous leurs clips, tout de suite, comme avant). Plus de filtre `claudeOnly` (retiré le 1er déc 2026).
- Clic dans un bloc : le clip repart **toujours du début**. La fenêtre se recadre pour que tout le bloc occupe 90 % de l'axe (`EVENT_FOCUS_SHARE`, `focusOn`). Le curseur suit la lecture.

## Vitesse

- Plus de réglage de la vitesse dans la WebApp (`FastScroll` supprimé) : `CameraCard` donne `rate={0}` (le temps arrêté) et pas de `stepRef`.
- La frise garde les props : `rate` (secondes de frise par seconde réelle, 1 par défaut ; négatif : il recule ; le curseur va de la plus ancienne image gardée au direct, la fenêtre le suit ; à la reprise le pas repart de maintenant, sans saut) et `stepRef` (`stepBy` : saute à l'image avant ou après le curseur, rien au bord).

## Données

- **TanStack Query** (`lib/queryClient.ts`, client unique sans fournisseur) : une fenêtre déjà vue revient du cache, l'ancienne reste affichée pendant l'arrivée de la nouvelle (`keepPreviousData`).
- Événements : `/events?camera=&from=&to=`, tout de suite à l'ouverture puis après 250 ms de calme (`lib/useDebounced.ts`), réunis aux 200 récents relus chaque seconde.

## Téléphone (sous 1024 px, `lib/useMobile.ts`)

Frise **verticale, le plus récent en haut**, vue d'une caméra en écran fixe :

- moitié haute : la vidéo et ses commandes (L/4K, Allumer si éteinte, jamais Éteindre : `hideOff`, températures en `ValueChips`, « ⛶ ») ;
- moitié basse : la frise avec « Direct » et les durées ;
- bouton retour fixe en haut à gauche (carré de 32 px) ; `AppUI` ne rend que `CameraCard`.

Gestes identiques sur grand écran mais lus le long de l'axe (`alongOf`, `fractionAlong`, `shiftSeconds`) ; positions rendues en % (`vertical`).

- **Bloc violet** : un événement d'étiquette `eyes` (des yeux qui brillent vus pendant le mouvement, `motion/src/CLAUDE.md` §9) est violet à la place de l'orange (`TimelineMarker.eyes`, `MARKER_EYES_CLASS` de `@house/ui`). Un événement en cours reste rayé rouge.
- **Couleur de Claude** : un clip repéré par le Claude du mini PC a la couleur de sa **catégorie** (champ `claude.kind` de l'événement, `claudeKindOf` de `lib/claudeFlag.ts` ; un clip repéré est gardé par House Sync, jamais effacé ; `TimelineMarker.claude`, `MARKER_CLAUDE_CLASS` / `MARKER_CLAUDE_SELECTED_CLASS` de `@house/ui`) : humain rouge, oiseau cyan, chat jaune, autre animal marron, autre fuchsia à pois blancs ; avant toute autre couleur ; le scan tourne sur chaque nouveau clip (`remote/README.md`, « Scan des clips »), le bloc prend sa couleur 2 à 5 min environ après la fin du clip (le scan attend que le clip soit copié et étiqueté).
- **Bloc vert** : étiquette `foliage` (beaucoup de zones sur le mouvement, réglage de la caméra dans House Sync, `motion/src/CLAUDE.md` § 10). Priorité : rouge (Claude) > violet (`eyes`) > bleu (pluie) > vert > orange (mouvement ordinaire).
- **Les couleurs vert et bleu arrivent après coup** : l'enregistreur calcule l'étiquette 1 min environ après la fin du mouvement (`LABEL_DELAY_SECONDS`), House Sync la recopie dans les secondes qui suivent ; avant, le bloc est orange.
- **Bloc bleu** : étiquette `rain` (zones allongées à la verticale, `motion/src/CLAUDE.md` § 10 ter ; `TimelineMarker.rain`, `MARKER_RAIN_CLASS`). Il l'emporte sur le vert, pas sur le violet.
