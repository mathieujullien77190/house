# House – système domotique de la maison

House est le système domotique d'une maison, fait maison : il surveille la volière et le jardin avec des caméras, et commande les lumières, les volets, les climatisations et le chauffage de la volière, depuis une seule application, sans aucun cloud. Tout tourne dans la maison, sur un petit ordinateur.

- **Voir** : les caméras en direct, et les clips enregistrés quand quelque chose bouge, triés par Claude (personne, animal…).
- **Commander** : lumières, volets, clims et chauffage, depuis le téléphone ou le PC, avec la maison et le jardin en **3D** qui suivent l'état réel.
- **Automatiser** : les clims des chambres le matin, les volets au lever et au coucher du soleil, le chauffage de la volière quand il fait froid.
- **Garder** : la sauvegarde des clips et des images, l'état de la machine, les réglages.

## Liens

- **Documentation** (tout le système, écran par écran, avec les schémas) : [`docs/README.md`](docs/README.md)
- **La démo**, avec des données fictives : https://mathieujullien77190.github.io/house/

## Ce que contient le dépôt

| Dossier | Contenu |
|---|---|
| `code/stack/` | la **vraie pile**, en service sur le mini PC : Docker Compose, enregistreur, House Sync, House API, WebApp, `@house/ui` |
| `docs/` | la documentation pour l'utilisateur, en `README.md` qui renvoient les uns aux autres (schémas en Mermaid) |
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

- [`docs/README.md`](docs/README.md) : la doc pour l'utilisateur (le système, chaque écran, les montages, l'exploitation), à lire sur GitHub. Contrôle des liens : `node code/stack/tools/check-docs.mjs`.
- `CLAUDE.md` : les règles du dépôt, les conventions de code et la carte de la doc pour développeur.
- `code/stack/README.md` : démarrer la pile. `code/stack/CLAUDE.md` : son architecture, l'accès distant, le pare-feu, les données.
- Un `CLAUDE.md` par service dans `code/stack/` (`api`, `web`, `sync`, `sync/web`, `motion`, `go2rtc`, `certs`, `power`, `ui`).
- `code/stack/docs/hue.md` : les lumières Hue et leurs automatisations. `code/stack/remote/README.md` : la session Claude du mini PC.
