# stack – la pile en service sur le mini PC

Conteneurs Docker (`docker-compose.yml`) sur le mini PC (ACEMAGIC K1, Ubuntu Server), 4 Reolink RLC-810A en service sur le switch PoE ES208GP ; 4 de plus prévues (potager, pommier-inverse : RLC-810A ; pommier, portail : RLC-811A à zoom optique) sur un second ES208GP, pas encore branchées.

| Conteneur | Rôle | Port |
|---|---|---|
| `certs` | éphémère : CA de la maison + certificat du mini PC | – |
| `go2rtc` | une connexion RTSP par caméra, partagée | interne |
| `motion` | enregistreur : segments (6 h), détection, clips MP4 | interne |
| `sync` | House Sync : copie clips et images, SQLite, sa page | 8081 |
| `api` | House API (Express) + WebApp compilée | 8080 |

Hors Docker, `power/` : deux services systemd (puissance CPU par RAPL, état des conteneurs) lus par House Sync. Les clims des chambres de 8 h à 10 h : programmées par House API (onglet Automatisations, `api/src/routes/CLAUDE.md`).

## Huit caméras prévues, quatre en service, une unité

- Un seul `go2rtc` et un seul `motion` pour `voliere-exterieur`, `voliere-interieur`, `salon-de-jardin`, `voliere-toit` (en service) et `potager`, `pommier-inverse`, `pommier`, `portail` (prévues, pas encore branchées ; ordre d'affichage : `sync/src/cameraOrder.ts`).
- Réglage : `CAMERAS` dans le compose (défaut : les quatre en service ; le `.env` y ajoute les nouvelles une fois branchées) ; flux dans `go2rtc/go2rtc.yaml` (huit par caméra, voir `go2rtc/CLAUDE.md`) ; adresse et compte dans `.env` (`CAMERA2_*` à `CAMERA8_*`) ; port PoE dans `SWITCH_PORTS` (switch 1) ou `SWITCH2_PORTS` (switch 2, voir `api/src/routes/CLAUDE.md`) ; zoom optique des RLC-811A dans `CAMERA_ZOOMS` (`pommier:7` en production, boutons ×1 à ×5 de la WebApp ; l'API lit `CAMERA7_*`, même fichier ; tant qu'une caméra est zoomée, et 20 s après le retour au grand angle, l'API met en pause ses analyses dans `motion`).
- Segments et clips partagent les mêmes dossiers (`data/recordings/<caméra>`, `data/clips`).
- Plusieurs machines : `RECORDER_URLS` (House Sync) et `GO2RTC_URLS` (API), une unité go2rtc + motion par machine.

**Sur le mini PC, ce dossier s'appelle `~/house/code/phase0`** (ancien nom jamais renommé : `power/` et `remote/` (le compte `claude`) en dépendent). Ce n'est pas un dépôt git, on y envoie les fichiers à la main. Copie lecture seule du dépôt : `~/house-repo`.

## Où est le détail

| Sujet | Fichier |
|---|---|
| Accès distant, pare-feu, SSH, clé et cookie, HTTPS, secrets | `docs/securite.md` |
| Déploiement (`deploy.sh`, retour arrière) | `docs/deploiement.md` |
| La documentation pour l'utilisateur (README, aussi en onglet Documentation de House Sync) | `../../docs/README.md`, contrôle : `tools/check-docs.mjs`, onglet : `sync/web/CLAUDE.md` « Documentation » |
| Lumières Hue, `hue_events` | `docs/hue.md` |
| Mangeoire (carte ESP32-S3 caméra + 2 servos, montage) | `docs/mangeoire.md` |
| Firmware de la mangeoire (PlatformIO, hors Docker) | `mangeoire/CLAUDE.md` |
| Claude du mini PC (scan, chat, récaps ; lecture seule) | `remote/README.md` (`claude-rules.md` n'est pas un `CLAUDE.md` exprès) |
| Un service | `CLAUDE.md` de son dossier |

Règle « le code fait foi » et mise à jour de la doc : `../../CLAUDE.md`.

## Règles

- **Santé** : `api`, `sync`, `motion`, `go2rtc` ont un `healthcheck`. Journaux Docker limités à 3 × 20 Mo par conteneur (`x-logging` du compose). Les images n'embarquent pas les tests (`.dockerignore`). `deploy.sh` fait le ménage après chaque déploiement réussi (images remplacées, cache de build de plus de 24 h) ; `docker builder prune -af` vide tout le cache sans toucher aux données.
- **Qui écrit la base** (`data/backup/events.db`) : House Sync écrit toutes les **observations** (événements, connexions des appareils de la box, journaux, mesures) et les clips et images sauvegardés ; l'enregistreur écrit ses segments et clips. **L'API n'écrit dans la base que pour une action de l'utilisateur** (la WebApp lui demande de changer quelque chose) ; toute autre modification de la base est faite ailleurs (Sync). Migration en cours : les fichiers JSON de `data/house` ci-dessous deviennent des tables (une étape à la fois).
- **L'API** n'écrit jamais le disque backup, et n'expose jamais la base brute. Dans la base, elle écrit **les actions de l'utilisateur** : la table `house_state` (un document JSON par clé : positions des ampoules, clips sauvegardés, notes et noms des clips, clips lus, clips repérés par Claude, clips qu'il dit vides (`claude-empty-clips`), clips qu'il a regardés (`claude-checked`) et le journal de ses analyses (`claude-scan-log`, recopié par House Sync dans la table `claude_scans`), conversation du chat de Claude et récaps de Claude (`ai-chat`, `ai-recaps`), zones, repères, réglages du chauffage, volets automatiques, garde de la prise ; `lan-access` est écrit par **House Sync** et seulement lu par l'API), et l'ajout d'un appareil à la maison (tables de la box). House Sync écrit **seul** les observations et les journaux (l'API lui envoie chaque activation du chauffage et chaque ordre de volet) et lit les documents dont il a besoin (zones pour l'enregistreur, clips sauvegardés et repérés par Claude pour le ménage, clips dits vides par Claude, qu'il supprime avec leur événement : `sync/src/CLAUDE.md`).
  - Elle relaie go2rtc et commande switch PoE, pont Hue, prise.
  - `data/house` n'est plus lu : ses anciens `*.json` ont été repris une fois dans la base (copies dans `data/backup/manual/`) ; `tv/` (certificat de l'ancienne télécommande du Player, secret) y reste, sans usage.
- **Direct** : l'API relaie go2rtc (`go2rtc:1984`, jamais publié) : `/stream` (MJPEG, un ffmpeg tant qu'un onglet regarde) et `/frame`, via le réseau `sync_net`.
- **Page invité** : seulement celle du réseau local, « Chez Matou » (`/chezmatou`, servie par l'API : `api/src/routes/CLAUDE.md`). La page invité publique (conteneur `guest`, port 8090, Tailscale Funnel) a été **supprimée le 30 nov 2026** : rien de la pile n'est ouvert à internet.
- **Mobile et bureau** : mobile de 360 à 1024 px (une colonne, cibles tactiles), bureau dès 1024 px (`lg:` seulement, jamais `sm:` ni `md:`). Pas de défilement horizontal de la page à 360 px : un contenu large défile dans son bloc.
- **Données** dans `data/` (ignoré) : `recordings`, `clips`, `backup`, `certs`, `power`, `house`, `servos` (ancien fichier des réglages des servos, repris dans la base : plus lu ; à créer à la main avant le premier lancement). `guest` et `guest-visits` (page invité publique supprimée) ne sont plus montés ni lus ; la table `guest_visits` reste dans la base, plus lue ni écrite.
- **`data/` est irremplaçable** : ne jamais supprimer, déplacer ni écraser un fichier (ni `events.db`) sans copie préalable et accord de l'utilisateur.
- Un changement visible pour l'utilisateur met à jour la page concernée de `../../docs/` (règle de `../../CLAUDE.md`), puis `node tools/check-docs.mjs`.

## Commandes

Déployer : `./deploy.sh`. À la main sur le mini PC :

```
docker compose up -d --build                  # tout
docker compose up -d --build api              # api/ ou web/
docker compose up -d --build --no-deps sync   # sync/ ou sync/web/ (sans --no-deps, motion redémarre aussi)
docker compose up -d --build motion           # motion/
docker compose restart go2rtc                 # go2rtc/go2rtc.yaml
docker compose logs -f motion                 # mouvements, clips
docker compose logs -f sync
```

Vérifications (typecheck et lint partout) :

- `npm run test:coverage` (seuil 100 %) dans `api/`, `sync/`, `sync/web/`, `web/`, `ui/`.
- `npm test` dans `motion/`.
- `npm run build` dans `web/` et `sync/web/`, `npm run build-storybook` dans `ui/`.

## Réglages

Variables dans `docker-compose.yml` (défauts commentés) et `.env.example` (secrets). Seuils de détection : `motion/CLAUDE.md`. Images, clips, cadence du direct : `sync/CLAUDE.md`.
