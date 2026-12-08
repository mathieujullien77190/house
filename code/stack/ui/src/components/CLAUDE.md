# ui/src/components – les composants de @house/ui

Règles du paquet : `../../CLAUDE.md`. Ici, les règles et pièges non évidents. Liste exacte : `ls`, props : les `types.ts`.

## Règles transversales

- **Le média n'a ni bordure ni arrondi propre** (`MEDIA_INNER_CLASS`, pour `SnapshotImage` et `ClipPlayer`) : la boîte qui l'héberge arrondit et rogne.
- **Hauteurs alignées** : `Button` `min-h-10` (`lg:min-h-8`), onglets 2,125 rem (`lg:` 1,625 rem), en bloc 2,375 rem (`lg:` 1,875 rem). `Button` : défaut et danger sur fond `bg-card`, pas de variante `card`.
- **Boutons sur la vidéo** (`CameraCard`) : une seule taille, carré de 32 px (`size-8`, `rounded-md`), y compris « L / 4K » (`Tabs` `tiny`) ; les blocs et ronds posés dessus aussi (`ValueChips` en `h-8`, `MapIcon` en `size-8`).
- `Tabs` : `icon` seule (`label` vide) exige `title` (nom accessible) ; `TopBar` suit ces options dans son menu sous 1024 px.
- `Toggle` (Marche / Arrêt, fait d'un `Tabs block`) : `onChange` n'est appelé que si l'état change. `ToggleField` (texte + Oui / Non) remplace `Checkbox` partout sauf sur les calques de la carte de la Home. `Select` remplace le `<select>` natif.
- **Curseurs** (`input[type=range]`) : remplissage via la variable CSS `--p` (`tokens.css`) ; `watchRangeFill()` (`src/rangeFill.ts`) doit être appelée une fois au démarrage de l'app.
- **ON = puissance max** : `{ on: true, bri: MAX_BRI }` (254).

## Pièges par composant

- `HeatingPanel` : les champs `number` / `decimal` / `time` sont du texte, le parent convertit.
- `SnapshotImage` : au démontage, `src` devient un GIF d'un pixel, car un flux MJPEG ne se termine jamais et le navigateur n'ouvre que 6 connexions par hôte. `upright` remet le texte droit dans un cadre tourné.
- `MediaPanel` `rotated` : une vidéo tournée a ses propres commandes, droites sous le cadre (les natives tourneraient avec elle). `ZoneEditor` : `quarterTurn` si le parent est tourné.
- `ClipPlayer` : pas de commandes natives, barre maison ; `overlay` posé dans le cadre exact de la vidéo ; `controlsHost` pour des commandes droites même vidéo tournée ; `audioSrc` : `<audio>` caché qui suit la vidéo, bouton « Activer le son » si le navigateur refuse.
- `CameraCard` : `layer` est `pointer-events-none` (ses enfants se déclarent cliquables) et n'existe pas en vue « en grand » ; en `screen`, `onBack` est un bouton fixe en haut à gauche ; `portraitMedia` garde l'écran droit pour un média portrait ; `mediaGesture` vient du parent.
- `Timeline` : `frames` remplace `coverage` quand la frise est assez zoomée ; `TimelineMarker.claude` prend le pas sur toute autre couleur (`MARKER_CLAUDE_CLASS`, exportées pour les apps ; le motif à pois de « autre » le distingue du violet des yeux).
- `LightsPanel` : `showAll={false}` cache « Tout allumer / éteindre » (page Chez Matou) ; état de zone `groupState` : ON si toutes les lampes joignables sont allumées, OFF si aucune, aucun des deux si mixte ; une lampe injoignable garde son ON / OFF grisé.
- `MultiLineChart` : une série `bars` est dessinée en bâtons verticaux ; une série `axis: 'right'` se lit sur une seconde échelle à droite (`rightUnit`), en pointillés. `zoomable` : zoom au doigt dans le sens du temps (`useChartZoom.ts` : pincer, déplacer, double toucher ; molette et glisser à la souris), graphique plus haut, redessiné dans la fenêtre (échelle verticale resserrée sur le visible), bouton « Tout voir » ; `zoomKey` change : retour à la vue entière. `pickable` : un clic pose un trait vertical ; sa date exacte et la valeur de chaque courbe à cet instant (entre les deux points voisins) s'affichent sous le graphique.
