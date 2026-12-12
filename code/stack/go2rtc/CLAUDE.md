# go2rtc – les flux des caméras

Image `alexxit/go2rtc`, config `go2rtc.yaml`. **Une seule connexion RTSP** par caméra, partagée : `motion` lit son RTSP interne (8554), House API relaie son API (1984). Aucun des deux n'est publié (`../docs/securite.md`).

## Flux (huit par caméra)

| Flux | Rôle |
|---|---|
| `<nom>_main` | principal 4K H.265, enregistré en copie par `motion` |
| `<nom>_sub` | léger, pour la détection |
| `<nom>_sub_mjpeg`, `<nom>_main_mjpeg` | MJPEG du direct (léger, ou 4K bien plus lourd), seulement tant qu'un onglet regarde |
| `…_sub_mjpeg_m`, `…_main_mjpeg_m` | mêmes flux pour écrans de moins de 1024 px, cadence propre (la 4K à cadence élevée est trop lourde pour un téléphone : image à moitié grise) |
| `<nom>_guest_sub_mjpeg`, `<nom>_guest_main_mjpeg` | page « Chez Matou » (`/lan/stream` de l'API, `../api/src/routes/CLAUDE.md`), cadence `guest_fps` de House Sync |

## Règles

- **Caméra du salon** (`salon`, la carte ESP32 de la mangeoire, pas une Reolink) : `salon_sub` est le flux MJPEG de la carte (`http://192.168.1.31:81/stream`, **un seul client** : go2rtc), `salon_main` en reprend la copie, les flux `…_mjpeg` en dérivent (mêmes noms et cadence réglable que les autres). Pas dans `CAMERAS` de l'enregistreur : ni segments ni clips ; House Sync l'inscrit (`sync/src/CLAUDE.md`, « Caméra du salon »).

- **Cadence du direct** : la section `ffmpeg` déclare des modèles `mjpeg1` à `mjpeg24`. House Sync change à chaud la source d'un flux `…_mjpeg` par `PATCH /api/streams` (en mémoire : le fichier est monté en lecture seule). Après un redémarrage, les flux reviennent aux valeurs du fichier jusqu'à ce que House Sync les remette (moins d'une minute).
- **Secrets** : le mot de passe vient de `REOLINK_PASSWORD` (`.env`), jamais du fichier. Adresse et compte : `CAMERA2_*` à `CAMERA8_*` (`.env`, adresse vide par défaut pour les caméras pas encore branchées ; go2rtc ne se connecte qu'à la demande, une caméra absente ne coûte rien). IP fixée par bail DHCP statique sur la box.
- **Télé** : le ffmpeg de House API lit `/api/stream.mp4?src=<nom>_sub&video=h264` (H.264, image seule) ; rien à déclarer.
- **Son du direct** : House API lit `/api/stream.aac?src=<nom>_sub` ; rien à déclarer.
- **Ajouter une caméra** : huit lignes dans `streams` (les `_m` sont indispensables au téléphone, les `guest` à la page « Chez Matou »), puis son nom dans `CAMERAS` (enregistreur) et son port dans `SWITCH_PORTS` ou `SWITCH2_PORTS` (API).

Après un changement : `docker compose restart go2rtc`.
