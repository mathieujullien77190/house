# House – système domotique de la maison

La domotique d'une maison, faite maison, qui tourne sur un mini PC (Docker Compose) sans aucun cloud :

- **Caméras** Reolink alimentées en PoE : direct, enregistrement des mouvements, clips, frise, coupure à distance par le switch.
- **Lumières** Hue, **volets** Somfy (ESP32), **clims** et **prise** pilotées en local.
- Une **WebApp** qui réunit tout, avec la maison et le jardin en **3D** qui suivent l'état réel (lampes, volets, clims, caméras, heure du jour).
- **House Sync** (`https://mini.local:8081`) : la sauvegarde des clips, l'état de la machine, les réglages, et la **Documentation** de tout le système (schémas d'architecture et de câblage compris).

**L'app (démo, données fictives)** : https://mathieujullien77190.github.io/house/

## Ce que contient le dépôt

| Dossier | Contenu |
|---|---|
| `code/stack/` | la **vraie pile**, en service sur le mini PC : Docker Compose, enregistreur, House Sync, House API, WebApp, `@house/ui` |
| `code/stack/sync/web/src/docs/` | la Documentation pour l'utilisateur (pages Markdown, schémas), servie par House Sync |
| `code/stack/remote/` | la session Claude Code permanente du mini PC (sans droit de suppression) |
| `code/volet-clim/` | le boîtier volet + clim (ESP32) d'un proche |

## Démo en ligne

https://mathieujullien77190.github.io/house/ : la **WebApp** avec des données fictives. Six pages marchent (Home et sa **vue 3D de la maison et du jardin**, Caméras, Lumière, Volet, Clim, Prise) grâce à une **fausse API locale** qui tourne dans le navigateur : on peut allumer une lampe, baisser un volet, régler une clim, allumer la prise ou couper une caméra, et c'est la **vue 3D** qui réagit à vue d'œil (les pages se lisent dans la même mémoire). Les images des caméras sont des dessins fictifs. **Rien n'est envoyé à House API ni ailleurs** : tout ce qui n'est pas un service de la maison est refusé (pas même la météo), et un rechargement remet tout à zéro. La Box, l'onglet Invité et le chat de Claude n'y sont pas.

- GitHub Actions la construit à chaque push sur `main` qui touche la WebApp ou `ui` (`.github/workflows/pages.yml`, à activer une fois : Settings > Pages > Source « GitHub Actions »).
- En local : `cd code/stack/web && VITE_DEMO=1 VITE_BASE=/house/ npm run build` (puis `npx vite preview`), ou `VITE_DEMO=1 npm run dev`.
- Détail : `code/stack/web/CLAUDE.md`, section « Démo ».

## Commandes

Dans chaque paquet de `code/stack` (`api`, `sync`, `sync/web`, `web`, `ui`, `motion`) :

```
npm ci
npm run typecheck    # tsc
npm run lint         # eslint
npm run test:coverage   # seuil de 100 % (motion : npm test)
npm run build        # web et sync/web ; ui : npm run build-storybook
```

Démarrer et déployer la pile : `code/stack/README.md`, `code/stack/docs/deploiement.md`.

## Documentation

- L'onglet **Documentation** de House Sync : la doc pour l'utilisateur (le système, chaque écran, les montages, l'exploitation).
- `CLAUDE.md` : les règles du dépôt, les conventions de code et la carte de la doc pour développeur.
- `code/stack/README.md` : démarrer la pile. `code/stack/CLAUDE.md` : son architecture, l'accès distant, le pare-feu, les données.
- Un `CLAUDE.md` par service dans `code/stack/` (`api`, `web`, `sync`, `sync/web`, `motion`, `go2rtc`, `certs`, `power`, `ui`).
- `code/stack/docs/hue.md` : les lumières Hue et leurs automatisations. `code/stack/remote/README.md` : la session Claude du mini PC.
