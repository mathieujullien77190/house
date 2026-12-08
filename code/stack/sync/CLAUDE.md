# sync – House Sync

Script TypeScript Node 24 (`src/index.ts`, simple point d'entrée), sans dépendance. Le **seul programme qui écrit les observations** dans la base et sur le disque backup (`/data` = `data/backup`) : `events.db` (SQLite), `clips/`, `snapshots/`. Règles de la pile : `../CLAUDE.md`.

## Deux rôles

- **Tour de polling** (`POLL_INTERVAL_SECONDS`) : étapes et réglages dans `src/CLAUDE.md`.
- **Page** (port 8081, HTTPS) : services de données derrière la session, plus la page React `web/dist` (`web/CLAUDE.md`).
- Journal des lampes Hue : en continu, hors polling (`../docs/hue.md`).

## Services de la page

`web/dist` est **public** (il contient le texte de l'onglet Documentation, compilé depuis `../../docs`). Le reste exige la session (clé et cookie : `../docs/securite.md`).

- `POST /login` avec `HOUSE_KEY` = `API_KEY` : clé de moins de 8 caractères = aucune session ; trop d'essais ratés par adresse : 429 (`attempts.ts`, `session.ts`).
- Réglages : `/api/settings`, `/api/servos`, `/api/lan-access`, `/api/sunset-lights` (`src/CLAUDE.md`).
- `/api/overview?part=database` évite de parcourir le disque ; sinon `clips/` et `snapshots/` sont listés à part et mis en cache (~140 000 fichiers : 2 à 4 s sans cache).
- `/api/camera-energy`, `/api/lamp-energy`, `/api/machine-energy`, `/api/heating-energy`, `/api/ac-energy`, `/api/rack-energy` : arbre de consommation de l'onglet Consommation ; `/api/energy-series?from=&to=` (secondes) : énergie et coût par source et par heure, pour son graphique (`energySeries.ts`) ; `/api/energy-live` : puissances de la dernière heure, gardées en mémoire (`liveSeries.ts`, vue « Instant »).
- `/files/…` gère `Range` (206, `range.ts`). Pagination bornée (`data.ts`). Une erreur de requête répond 500 sans arrêter le service.

## Découpe du code

- `index.ts` ne fait qu'assembler (`startApp` de `app.ts` reçoit `process.env`, `fetch`, l'horloge, `process.exit`). Modules à dépendances injectées via un `Context` (`context.ts`).
- `config.ts` : toutes les variables, lues une fois (exceptions : `specs.ts`, `network.ts`, `hue.ts`). Défauts = ceux du compose.
- `database.ts` : schéma, colonnes ajoutées après coup (`addColumn`), migrations.
- **Copies assumées** : `sun.ts` et `cameraOrder.ts` (avec leurs jumeaux de `api/src/lib/`) : changer les deux.
- `specs.ts` et `system.ts` prennent un préfixe `root` pour `/proc` et `/sys` (essais).

## Tests

- `npm run test:coverage` **échoue sous 100 %** (lignes, fonctions, branches). Exclus : `index.ts`, `testing.ts`, `*.test.ts`. Une seule ligne `node:coverage ignore` : garde `stopped` de `connect` dans `hueStream.ts`.
- Essais à côté du code (`nom.test.ts`) : base `:memory:`, `fetch` et horloge injectés, rien hors `mkdtempSync`.
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage`. Déploiement : `../docs/deploiement.md`.
