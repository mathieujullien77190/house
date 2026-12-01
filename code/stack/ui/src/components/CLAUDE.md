# ui/src/components – les composants de @house/ui

Règles du paquet : `../../CLAUDE.md`. Ici, les options non évidentes. Liste exacte : `ls`.

## Page

- `Page`, `PageHeader` (`onTitle` rend le titre cliquable), `PageFrame`, `SectionTitle`, `Notice`, `Collapsible`.
- `TopBar` : barre collée en haut (titre, onglets `tabs` en `Tabs block`, état, boutons). Sous 1024 px : titre + bouton « sandwich » qui ouvre un menu dont les pages forment un seul bloc groupé.
- `Tabs` : `compact` (haut comme un `Button`), `tiny` (32 px, pour « L / 4K » sur téléphone), `block` (un seul rectangle arrondi, onglets carrés séparés par un trait ; avec `tiny`, de la taille d'un bouton de la vidéo), `disabled` (tous grisés). Par option : `icon` (devant le texte, seule si `label` est vide, `ICON_LABEL_CLASS`) et `title` (infobulle et nom accessible, indispensable pour une icône seule) ; le menu de `TopBar` les suit. Hauteurs alignées : `Button` `min-h-10` (`lg:min-h-8`), onglets 2,125 rem (`lg:` 1,625 rem), en bloc 2,375 rem (`lg:` 1,875 rem). Aussi `Button` (défaut et danger sur fond `bg-card`, pas de variante `card`), `KeyForm`, `Pager`.
- `Toggle` : interrupteur Marche / Arrêt (textes `onText` / `offText`) fait d'un `Tabs block` ; `onChange` n'est appelé que si l'état change ; `small` : onglets `tiny` (case étroite, celle d'une lampe). `ToggleField` : texte à gauche et `Toggle` Oui / Non à droite (remplace `Checkbox` partout sauf sur la carte de la Home).

## Formulaires

- `Checkbox` (case native, gardée pour les calques de la carte de la Home), `Select` (remplace le `<select>` natif, clavier compris). `ToggleField` : voir plus haut.
- Curseurs (`input[type=range]`) : barre blanche, remplie d'accent jusqu'à la poignée (variable CSS `--p`, `tokens.css`) ; `watchRangeFill()` (`src/rangeFill.ts`, à appeler une fois au démarrage de l'app) la tient à jour pour tous les curseurs, au doigt comme par le code.
- `HeatingPanel` : règle de chauffage automatique de la prise. Champs `number` / `decimal` / `time` en texte, le parent convertit. `number` et `decimal` ont un « − » et un « + » de part et d'autre (pas de 1, ou de 0,5 ; l'entier ne passe pas sous 0 ; `helpers.ts`). Sans titre, état ni journal. `compact` : bloc étroit (320 px), deux colonnes, plus petit.

## Données

- `SimpleTable` (une fiche par ligne sur téléphone), `DataTable` (`details`, `openKey`, `onRowClick`, `filters`), `TableFilters`, `StackedDate`.
- `CodeBlock`, `Totals`, `PieChart`, `LineChart`, `MultiLineChart` (plusieurs courbes sur une échelle, légende ; une série `bars` est dessinée en bâtons : un trait vertical du bas du graphique à chaque valeur, comme la météo du graphique des températures de House Sync), `SpecList`, `ValueChips` (`stretch` : collé à droite de sa ligne, 40 px comme un `Button` ; l'heure de la frise sur téléphone).

## Médias

- `MediaPanel` : `rotated` (caméra portrait) tourne le média d'un quart de tour horaire dans un cadre portrait ; une vidéo tournée a ses propres commandes (lecture, barre de temps), droites sous le cadre, au lieu des natives qui tourneraient avec elle.
- `SnapshotImage` : `upright` remet le texte droit dans un cadre tourné. Au démontage, `src` devient un GIF d'un pixel : un flux MJPEG ne se termine jamais et le navigateur n'ouvre que 6 connexions par hôte.
- **Le média n'a ni bordure ni arrondi propre** (`MEDIA_INNER_CLASS`, pour `SnapshotImage` et `ClipPlayer`) : la boîte qui l'héberge arrondit et rogne.
- `ClipPlayer` : pas de commandes natives, barre maison (lecture, temps) posée en bas de l'image, sans fond ; un clic sur la vidéo lance ou arrête.
  - `overlay` : posé dans le cadre exact de la vidéo (contours du mouvement).
  - `barInset` : la barre s'arrête avant les boutons du bas à droite. `controlsHost` : commandes posées dans un élément du parent (droites même si la vidéo est tournée).
  - `audioSrc` : `<audio>` caché qui suit la vidéo (écart de moins de 0,4 s non corrigé), bouton « Activer le son » si le navigateur refuse.
- `ZoneEditor` : polygone sur la vidéo (extérieur assombri, sommets à glisser, rond au milieu d'un côté pour ajouter, double clic ou clic droit pour retirer). `quarterTurn` si le parent est tourné. Aucune donnée.

## Caméras et lumières

- `CameraTile` : `onOpen` facultatif (sans lui, pas de bouton), `overlay` en bas à gauche, `footer` sous le nom, `alert` (bordure rouge si éteinte), bouton transparent couvrant tout.
- `CameraCard` :
  - **Taille unique** des boutons sur la vidéo : carré de 32 px (`size-8`, `rounded-md`), y compris « L / 4K » (`Tabs` `tiny`). Les blocs et ronds posés dessus font aussi 32 px (`ValueChips` en `h-8`, `MapIcon` en `size-8`).
  - `screen` (téléphone) : vidéo 16/9 pleine largeur (un média portrait garde la moitié haute), `actions`, `details`, « ⛶ » dessus, `timeline` dessous, `onBack` en bouton fixe en haut à gauche, une croix (`BACK_ICON_*`, `backLabel`), sans titre ni légende.
  - Vue « en grand » : plein écran paysage, tournée d'un quart de tour si l'écran reste droit. `details` : mesures sous le média (téléphone : en bas à gauche de la vidéo). `portraitMedia` garde l'écran droit pour un média portrait. « Réduire » n'affiche que ✕ (`COLLAPSE_ICON`), `COLLAPSE_LABEL` = nom accessible.
  - `mediaGesture` : gestes et style du zoom au doigt venant du parent.
  - Positions sur la vidéo : « ⛶ » en bas à droite ; `topLeft` en haut à gauche (rond d'enregistrement, grand écran) ; `videoActions` en haut à droite (grand écran, « L / 4K » ; sur téléphone dans `actions`) ; `sound` en bas à droite à gauche de « ⛶ ».
  - `layer` : couche sur toute la vidéo en vue normale (pas en vue en grand), `pointer-events-none`, ses enfants se déclarent cliquables (repères de caméra).
- `Timeline` : `vertical` (téléphone, récent en haut) et `fill` pour remplir la hauteur du parent ; positions en % (`pointStyle`, `spanStyle` les retournent). `frames` (`TimelineFrame` : `at`, `x`, `width`, `alt`, `selected`) : un rectangle par image, deux couleurs qui alternent, l'image montrée plus franche (`FRAME_*_CLASS`), à la place de `coverage` quand la frise est assez zoomée. `TimelineMarker.claude` (`TimelineClaudeKind` : `person`, `bird`, `cat`, `animal`, `other`, ou null) : la couleur de la catégorie vue par Claude, avant toute autre (`MARKER_CLAUDE_CLASS` / `MARKER_CLAUDE_SELECTED_CLASS`, exportées pour les apps : humain rouge, oiseau cyan, chat jaune, autre animal marron, autre fuchsia à pois blancs, le motif le distingue du violet des yeux).
- `LampDot` : orange allumée, gris éteinte, contour rouge pâle injoignable ; `brightness` = opacité. `PlugSquare` : vert allumée, rouge éteinte.
- `StatusDot` : pastille d'état de 9 px (verte `on`, rouge `off`, grise `missing`, liseré noir de 1 px). `CameraTile` la reçoit en prop `dot` devant le nom.
- `LightsPanel` : lumières par zone (`showAll={false}` cache « Tout allumer / éteindre », pour la page Chez Matou).
  - Un rectangle repliable par zone (nom, compte, `Tabs block` ON / OFF de la zone : ON si toutes les lampes joignables sont allumées, OFF si aucune, aucun des deux si mixte, `groupState`), grille de cases (3 colonnes téléphone, 4 dès `sm:`, 6 dès `lg:`), une par lampe. Les zones gardent l'ordre du parent, les lampes ne bougent pas. Détecteurs de mouvement en lignes sous la grille.
  - Case d'une lampe : fond neutre, bordure jaune quand allumée (pâlit avec la luminosité), rond en haut à droite (comme sur la carte), `Toggle` `small` ON / OFF sous le nom (une lampe injoignable garde son ON / OFF, grisé `disabled`, sans texte « injoignable » : son rond est rouge pâle), curseur de luminosité (bleu) si la lampe varie (`bri` non nul). `lampExtra` : bouton d'action sous la case.
  - **ON = puissance max** (`{ on: true, bri: MAX_BRI }`, 254).

## Documentation

- `ArchDiagram` : schéma en blocs et flèches décrit par un `ArchView` (cadres `panel` / `warm`, blocs `plain` / `warm` / `green` / `dashed`, disques, flèches `dashed`, `vpn` bleu à longs tirets, `live` violet, `both` = deux pointes, libellés `note` / `vpn` / `live`). `id` unique dans la page (nom de la pointe des flèches). Sous 1024 px : 720 px de large au moins, défile dans son bloc.
- `WiringDiagram` : schéma de câblage (`WiringView`) : pièces (`board`, `module`, `device`, `power`, `dashed`), broches (rond de la couleur du fil, texte à gauche ou à droite, texte vide permis), fils (`WireColor`, vraies couleurs, mêmes en clair et en sombre, infobulle `label`), notes. Fils sous les pièces, broches dessus.
- `Markdown` : rendu maison sans bibliothèque (`parseMarkdown`, `parseInline` dans `helpers.ts`) ; `schemas` remplace les lignes `{{schema:id}}`, `onLink` reçoit les liens `#id` (sinon ancre ordinaire) ; liens externes dans un nouvel onglet.
- `DocsLayout` : sommaire par rubriques et groupes (filtré par le parent), recherche, page, boutons « Précédente » / « Suivante ». Dès 1024 px sommaire à gauche (collant) ; dessous, replié derrière le bouton « Sommaire » (`menuOpen`, tenu par le parent).
