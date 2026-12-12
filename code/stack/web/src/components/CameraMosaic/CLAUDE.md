# CameraMosaic – la vue de l'onglet Caméras

Grille du direct de toutes les caméras : `CameraMosaic` + `LiveTile`, une `CameraTile` de `@house/ui` par caméra, avec les indicateurs de `CameraIndicators` (`../CameraCard/CLAUDE.md`). Sous la mosaïque : `../SavedClips/CLAUDE.md`.

- **Lectures partagées** (`lib/polls.ts`) : huit vignettes = une seule lecture par ressource. Page cachée : flux coupés, sondages arrêtés.
- **Caméras prévues** (`PLANNED_CAMERAS`) : l'API ne les liste pas tant que House Sync ne les connaît pas ; `plannedMissing` (`helpers.ts`) complète la liste et `CameraMosaic` les montre en cadre noir (`PLANNED_TEXT`, `CameraTile` sans `onOpen`), **sans `LiveTile`** : aucun flux ni requête, un clic ne fait rien. Dès que l'API les liste, la vignette normale les remplace.
- **Dernier événement** (`footer`) : l'heure est `clip_started_at`, la durée est lue dans la vidéo (`lib/useClipDuration.ts`, `lib/clipDurations.ts`). Partout (carte, frise, partage, Home), `describeEvent` donne début et durée **du clip**, pas du mouvement ; sans durée connue, elle n'est pas écrite.
- **Non lu / Lu ✓** : le clip a été ouvert **sur n'importe quel appareil** (`lib/useReadClips.ts` : `read` de l'API, ou ouvert ici ; envoyé une fois par `PUT /clips/:id/read`, plus de `localStorage`). `CameraCard` appelle `onRead` à l'ouverture, par n'importe quel chemin.
- **Clics** : une vignette ouvre le détail ; la ligne du dernier événement l'ouvre **sur ce clip** (`onOpenFooter`, `initialEventId`). Le direct n'est ouvert que pour ce qui est affiché : la mosaïque ferme ses flux quand un détail s'ouvre. Fil d'Ariane (`App/UI.tsx`, `CRUMB_*`) : `App` retient la caméra ouverte.

## Mise en page

Le portail et le salon forment une colonne à part (`BOTTOM_STACK_CAMERAS`, colonne 1 de la seconde rangée) : le salon est collé sous le portail (sa vignette n'a pas de pied « Aucun événement » : `LiveTile`, pas de clip ni d'événement) même quand le pommier-inverse, en portrait, rend la rangée haute. L'ordre (`MOSAIC_ORDER`) et le placement (`GRID_CLASS`, `PLACEMENT`, `STACK_CAMERAS`, `RIGHT_STACK_CAMERAS`) sont dans `constants.ts` : une colonne sous 1024 px, trois dès `lg:`. Contraintes à ne pas casser :

- **Colonnes 1 et 3 de la même largeur** (`--col1`, posé par `lib/useStackWidth.ts` qui mesure) quand l'extérieur est en portrait : deux paysage empilés doivent égaler la hauteur du portrait (`--big-h`, `TILE_PORTRAIT_CLASS`).
- Si la colonne 2 est en portrait, elle a exactement la largeur du portrait (`GRID_PORTRAIT_MIDDLE_CLASS`), sinon du vide s'ajoute.
- Une vignette prévue a le même pied que les autres (`PLANNED_FOOTER`) et, en portrait, son cadre noir est rehaussé (`PLANNED_MEDIA_FILL_CLASS`) : même hauteur que les voisines.
- Vignettes sans étirement ; même espace en horizontal et en vertical.
