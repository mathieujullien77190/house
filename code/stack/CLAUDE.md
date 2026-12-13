# stack – la pile en service sur le mini PC

Conteneurs Docker (`docker-compose.yml` : `certs`, `go2rtc`, `motion`, `sync` (8081), `api` (8080, avec la WebApp compilée ; 8083, la vidéo pour la télé), `objects` (8082, la galerie des objets 3D, statique)) sur le mini PC (ACEMAGIC K1, Ubuntu Server). Hors Docker, `power/` : deux services systemd (puissance CPU par RAPL, état des conteneurs) lus par House Sync. Les clims des chambres de 8 h à 10 h : programmées par House API (`api/src/routes/CLAUDE.md`).

## Neuf caméras prévues, quatre en service (plus le salon), une unité

- Un seul `go2rtc` et un seul `motion` pour toutes les caméras (ordre d'affichage : `sync/src/cameraOrder.ts`). Segments et clips partagent les mêmes dossiers (`data/recordings/<caméra>`, `data/clips`).
- Réglage : `CAMERAS` du compose (défaut : les quatre en service ; le `.env` y ajoute les nouvelles une fois branchées) ; flux dans `go2rtc/go2rtc.yaml` (`go2rtc/CLAUDE.md`) ; adresse et compte dans `.env` (`CAMERA2_*` à `CAMERA8_*`) ; port PoE dans `SWITCH_PORTS` (switch 1) ou `SWITCH2_PORTS` (switch 2, `api/src/routes/CLAUDE.md`) ; zoom optique des RLC-811A dans `CAMERA_ZOOMS` (l'API lit aussi `CAMERA7_*` ; tant qu'une caméra est zoomée, et 20 s après le retour au grand angle, l'API met en pause ses analyses dans `motion`).
- **Salon** (`salon`) : une neuvième caméra, une carte ESP32 sans enregistreur (direct, photos, mouvement ; seulement quand l'interrupteur « Détection d'intrusion » est activé) : `camera-salon/CLAUDE.md`, `sync/src/CLAUDE.md`. Hors `CAMERAS`.
- Plusieurs machines : `RECORDER_URLS` (House Sync) et `GO2RTC_URLS` (API), une unité go2rtc + motion par machine.

**Sur le mini PC, ce dossier s'appelle `~/house/code/phase0`** (ancien nom jamais renommé : `power/` et `remote/` (le compte `claude`) en dépendent). Ce n'est pas un dépôt git, on y envoie les fichiers à la main. Copie lecture seule du dépôt : `~/house-repo`.

## Où est le détail

| Sujet | Fichier |
|---|---|
| Accès distant, pare-feu, SSH, clé et cookie, HTTPS, secrets | `docs/securite.md` |
| Déploiement (`deploy.sh`, retour arrière) | `docs/deploiement.md` |
| Documentation pour l'utilisateur | `../../docs/README.md`, contrôle : `tools/check-docs.mjs` |
| Lumières Hue, `hue_events` | `docs/hue.md` |
| Caméra du salon (firmware PlatformIO hors Docker) | `camera-salon/CLAUDE.md` |
| Mangeoire de la volière (ancien projet à servos) | `docs/mangeoire.md` |
| Claude du mini PC (scan, chat, récaps ; lecture seule) | `remote/README.md` (`claude-rules.md` n'est pas un `CLAUDE.md` exprès) |
| Un service | `CLAUDE.md` de son dossier |
| Objets 3D partagés (la scène de la WebApp les importe) et leur galerie | `objects/CLAUDE.md` |

Règles « le code fait foi » et mise à jour de la doc : `../../CLAUDE.md`.

## Règles

- **Santé** : `api`, `sync`, `motion`, `go2rtc`, `objects` ont un `healthcheck`. `deploy.sh` fait le ménage après chaque déploiement réussi ; `docker builder prune -af` vide tout le cache sans toucher aux données.
- **Qui écrit la base** (`data/backup/events.db`) : House Sync écrit **seul** les observations (événements, connexions, journaux, mesures) et les clips et images sauvegardés ; l'enregistreur écrit ses segments et clips. **L'API n'écrit dans la base que ses propres états, jamais une observation** : table `house_state` (un document JSON par clé : réglages sur action de l'utilisateur, mais aussi l'état des automatisations qui tournent seules, `ac-outdoor`, `perruche-lamp`, `intrusion-alert`, `plug-guard`...), et l'ajout d'un appareil à la maison. Elle n'écrit jamais le disque backup et n'expose jamais la base brute ; elle envoie à Sync chaque activation du chauffage et chaque ordre de volet. Clés de `house_state` écrites par Sync, seulement lues par l'API : `lan-access`. Sync lit les documents dont il a besoin (zones, clips sauvegardés, repérés ou dits vides par Claude : `sync/src/CLAUDE.md`).
- `data/house` n'est plus lu (ses `*.json` ont été repris dans la base, copies dans `data/backup/manual/`) ; `data/servos` (ancien fichier des servos) aussi, mais à créer à la main avant le premier lancement ; `guest*` ne sont plus montés.
- **Direct** : l'API relaie go2rtc (`go2rtc:1984`, jamais publié) via le réseau `sync_net` : `/stream` (MJPEG, un ffmpeg tant qu'un onglet regarde) et `/frame`.
- **Page invité** : seulement celle du réseau local, « Chez Matou » (`/chezmatou`, servie par l'API). Rien de la pile n'est ouvert à internet.
- **Mobile et bureau** : mobile de 360 à 1024 px (une colonne, cibles tactiles), bureau dès 1024 px (`lg:` seulement, jamais `sm:` ni `md:`). Pas de défilement horizontal de la page à 360 px : un contenu large défile dans son bloc.
- **`data/` est irremplaçable** (ignoré par git : `recordings`, `clips`, `backup`, `certs`, `power`, `house`, `servos`) : ne jamais supprimer, déplacer ni écraser un fichier (ni `events.db`) sans copie préalable et accord de l'utilisateur.
- Un changement visible pour l'utilisateur met à jour la page concernée de `../../docs/`, puis `node tools/check-docs.mjs`.

## Commandes

Déployer : `./deploy.sh`. À la main sur le mini PC :

```
docker compose up -d --build                  # tout
docker compose up -d --build api              # api/, web/ ou objects/
docker compose up -d --build --no-deps objects # objects/ (la galerie)
docker compose up -d --build --no-deps sync   # sync/ ou sync/web/ (sans --no-deps, motion redémarre aussi)
docker compose up -d --build motion           # motion/
docker compose restart go2rtc                 # go2rtc/go2rtc.yaml
docker compose logs -f motion                 # mouvements, clips
```

Vérifications (typecheck et lint partout) : `npm run test:coverage` (seuil 100 %) dans `api/`, `sync/`, `sync/web/`, `web/`, `ui/`, `objects/` ; `npm test` dans `motion/` ; `npm run build` dans `web/`, `sync/web/` et `objects/`, `npm run build-storybook` dans `ui/`.

Réglages : variables de `docker-compose.yml` (défauts commentés) et `.env.example` (secrets). Seuils de détection : `motion/CLAUDE.md`. Images, clips, cadence du direct : `sync/CLAUDE.md`.

## Zigbee (détecteurs d'ouverture)

`mosquitto` et `zigbee2mqtt` (profil `zigbee` du compose, rien de publié, données dans `data/zigbee`) : démarrés seulement quand `.env` a `COMPOSE_PROFILES=zigbee` et `ZIGBEE_DEVICE` (voir `.env.example`). Côté API : `api/CLAUDE.md`.
