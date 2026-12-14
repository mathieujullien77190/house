# TableSection – une table de la base

Une table de `events.db`, **repliée par défaut** (la page ne se charge qu'une fois dépliée), paginée (20 lignes). Aucune exception : toutes sont repliées à l'ouverture. `claude_scans` (le journal des analyses de Claude, première table de la liste, `TABLES` de `sync/src/data.ts`) : ses colonnes `result` (pastille : positif vert, négatif gris, doute orange) et `kind` (icône et nom de la catégorie) sont rendues par `renderCell` (`RESULT_*`, `KIND_LABELS`).

## Filtres

`TableFilters` de `@house/ui`, requête refaite à chaque choix (`lib/filter.ts`).

- `events`, `snapshots`, `merges` : caméra et date.
- `hue_events` : nom du matériel et date.
- `temperature_log` : date seule (une ligne par heure, une colonne par source). Pas de graphique ici : les températures se lisent sur le graphique de consommation (`EnergyChart`, échelle de droite).
- `heating_log` : pas de filtre (date seule).

## Cas particuliers

- **`heating_log`** : l'en-tête montre le temps activé (« activé 2 h 05 », `sumsText` de `helpers.ts`) ; la colonne `cost` reste en base mais n'est pas montrée (`HIDDEN_COLUMNS`). Dépliée : celles du filtre ; repliée : celles de toute la table (`sums` de `GET /api/tables`, calculé par `sumsOf` de `sync/src/data.ts`).
- `heating_log`, `camera_energy`, `lamp_energy` n'ont pas de description.

## Rendu des cellules (`UI.tsx`)

- Horodatage : deux lignes (`StackedDate`).
- `opening_log` : `open` et `away` (1 ou 0 en base) écrits `true` / `false`.
- Nombre à virgule (hors `cost`, à deux décimales) : arrondi à 3 décimales à l'affichage (`decimalText`), jamais dans la base.
- Clip ou image : bouton « voir » ; adresse : lien ; étiquette : pastille ; adresse IP : une ligne, jamais coupée.
- **Colonne calculée** (`DERIVED_COLUMNS`) : `ac_energy.cost_estimated` = `cost` × `AC_LINKY_RATIO` (`lib/energyTree.ts`), ajoutée à droite de la ligne à l’affichage seulement (absente de la base : ni filtre ni tri).

- **Courbe du détail** (`CURVE_COLUMNS`) : `heating_log.watts` (puissances d'une chauffe, une toutes les 10 s, écrites par `sync/src/heatingSamples.ts`) est dessinée sous le détail de la ligne avec sa moyenne, son minimum et son maximum ; les valeurs sous 5 W (descente à zéro) ne sont ni dessinées ni comptées.
