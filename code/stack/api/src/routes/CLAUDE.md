# api/src/routes – les services de House API

Vue d'ensemble : `../../CLAUDE.md`. Clé, session, certificat : `../../../docs/securite.md`.

## Sans clé

- `GET /welcome`, `GET /rootCA.crt` (certificat **public** de la CA, `CA_CERT`), `/logout`.
- Exception : `/lan/*` et `/chezmatou` ont leur propre garde (réseau local et `LAN_KEY`, voir « Page invité du réseau »).
- Le reste est derrière la clé ou la session (`SECURED_PATHS`), y compris `GET /openapi.json` (document OpenAPI 3) et `GET /docs` (Swagger UI).
- **Chaque route est décrite dans `../openapi/routes.ts`** (méthode, chemin `/x/{id}`, groupe, `secured`, paramètres, corps, erreurs) : à mettre à jour avec la route, un test le vérifie.
- `/auth` vérifie la clé et ouvre la session par cookie (renouvelée à chaque appel).

## Page invité du réseau (`/lan/*`, `/guest-lan/link`)

La page « Chez Matou » (`https://chezmatou.local:8080/chezmatou?k=<LAN_KEY>`, composant `web/src/components/ChezMatou`) : les deux caméras des perruches, les volets, les lampes par zone et les climatisations pour un appareil du **réseau local** qui connaît la clé de la page. Fichiers : `routes/lan.ts`, `routes/guestLan.ts`, `middleware/lanGuard.ts`, `lib/lanNetwork.ts`, `lib/lanAccess.ts`, `lib/lanToken.ts`.

- **Deux garde-fous avant toute route `/lan`** (`lanGuard`, pas `requireKey` : `/lan` n'est pas dans `SECURED_PATHS`) : (1) le **réseau local** : adresse du **client** (`req.ip` : celle de la connexion TCP, donnée par le relais HTTP/2 de `server.ts` ; un `X-Forwarded-For` envoyé par le client est écrasé, Express ne croit cet en-tête que de 127.0.0.1) privée (10/8, 172.16/12, 192.168/16, bouclage, `::ffff:` de ces plages), IPv6 de lien local `fe80::/10`, unique locale `fc00::/7`, ou dans un préfixe `/64` de `LAN_IPV6_PREFIXES` (par défaut `2a01:e0a:a16:58d0::/64`, le réseau de la maison) ; sinon **403** `réseau local seulement` ; (2) la **clé** `LAN_KEY` (16 caractères au moins, **distincte** d'`API_KEY`) dans l'en-tête `X-Lan-Key`, comparée en temps constant ; sinon **401** ; 10 clés fausses par adresse en 15 min puis **429** (le limiteur de la clé de la WebApp). Sans `LAN_KEY` : **503** partout.
- **L'interrupteur de ce que la route touche** : le document `lan-access` de `house_state` (`{enabled, cameras, shutters, lights, ac}`, **tout coupé par défaut**), **écrit par House Sync** (page de ses réglages), **relu par l'API à chaque demande** (jamais gardé). Coupé (général ou fonction) : **403** `{"error":"désactivé"}`.
- **Direct de la page du réseau** : `/lan/stream/:camera` relaie les flux go2rtc `<caméra>_guest_sub_mjpeg` (`_guest_main_mjpeg` en 4K) : cadence réglée dans House Sync (`guest_fps`), jamais la variante téléphone.
- `GET /lan/state` : `{access, cameras (id, name, **orientation** réglée dans House Sync, lue comme `/direct`), shutters, lights, ac}` (une partie coupée ou illisible : `null` ; clim sans les ailettes). `GET /lan/token` : `{token, expiresIn: 60}` : une balise `<img>` ne peut pas envoyer d'en-tête et la clé ne doit jamais être dans une adresse (elle finirait dans les journaux) : la page échange sa clé contre un **jeton signé de 60 s** (HMAC-SHA256 avec la clé) qui ne vaut que pour `GET /lan/stream/:camera` (MJPEG léger) et `GET /lan/frame/:camera` (`?t=`), seulement `voliere-interieur` et `voliere-exterieur` (404 sinon), qualité légère par défaut ; `GET /lan/stream/:camera?quality=hd` donne le **direct 4K** (la vue agrandie de la page) pour ces deux caméras seulement, **un seul flux 4K à la fois** (un nouveau coupe l'ancien), toujours derrière le réseau local, le jeton et l'interrupteur des caméras.
- **Lampes exclues** : la constante unique `LAN_EXCLUDED_LIGHTS` de `routes/lan.ts` (`['26']`, la lampe « Perruche » de la zone « Volière ») : retirée de `/lan/state` (une pièce qui n'a plus de lampe disparaît de la page). **Restriction côté page seulement** : `/lan/lights/:id` ne la refuse pas.
- `POST /lan/shutters/:id` `{command: up|down|stop}` ; `PUT /lan/lights/:id` `{on: bool}` seulement (allumer = `bri` 254) ; `POST /lan/ac/:id` `{on, mode, temperature, fan}` (pas d'ailettes ; mêmes bornes que `/ac` ; **aucune restriction de mode ni de consigne côté serveur : la page ne propose que chaud/froid et 18 à 24 °C**). Ces routes **n'écrivent jamais dans la base**.
- `GET /guest-lan/link` (**derrière la clé de la WebApp**, `SECURED_PATHS`) : `{configured, url, enabled, cameras, shutters, lights, ac}` ; **seule route qui rend `LAN_KEY`** (dans `url`, `https://<LAN_HOST>:<port>/chezmatou?k=<clé>`) ; sert l'onglet « Invité » de la WebApp (QR code et aperçu).
- `GET /chezmatou` (la WebApp elle-même, sans en-tête `X-Frame-Options` ni CSP : l'onglet « Invité » l'aperçoit dans un cadre de même origine) ; `GET /invite` redirige vers `/chezmatou` en gardant la query. Pas de cache, pas de référent.
- **Pas joignable depuis internet** : rien de la pile n'est ouvert à internet (la page invité publique et son Funnel Tailscale ont été supprimés le 30 nov 2026). Seule limite : une connexion qui arrive d'une adresse privée (par exemple la passerelle Docker `172.x` si un redirecteur de ports réécrit l'origine) passe le filtre réseau : la clé reste la seconde barrière.

## Caméras, événements, images

- `GET /direct` : par caméra, orientation (réglage de House Sync, paysage par défaut), `rain` (`off`, `rain`, `heavy`, `fog`, `wind`), `eyes` (0 ou 1) et `motion` (booléen : la détection de mouvement tourne vraiment : `settings.motion_now` écrit par House Sync, c'est-à-dire ce que `control.ts` a envoyé à l'enregistreur, clips gardés maintenant selon le mode de clips et ni pluie, ni brouillard, ni vent ; **et** `rain` = `off` ; **et** pas de pause pour le zoom optique, `zoomPause.paused`).
- `/events` : les 200 derniers ; `?last=1` ; `?saved=1` ; `?camera=&from=&to=` (secondes, 1000 au plus, `&limit=`).
- Un événement porte `saved`, `clip` (original H.265 4K), `clip_h264` (720p, null si absente), `clip_audio`, `clip_shapes`, `note`, `name`, `read` (clip déjà lu, sur n'importe quel appareil), `orientation`.
- Orientation `portrait` : la vidéo se lit tournée d'un quart de tour horaire ; null (base ancienne) = paysage.
- `GET /clips/:id`, `/h264`, `/audio` (AAC à part, lu dans `events.clip_audio_path`), `/shapes` (contours du mouvement, 404 pour un clip ancien).
- `PUT /clips/:id/saved` `{"saved": bool}` : House Sync n'efface jamais un clip sauvegardé ; le document `saved-clips` de `house_state` est lu par lui avant le ménage.
- `PUT /clips/:id/note` `{"note"}` : 200 caractères au plus, vide = supprime ; document `clip-notes` de `house_state` (à part, House Sync ne le lit pas).
- `PUT /clips/:id/name` `{"name"}` : le **nom** d'un clip sauvegardé (« chat noir et blanc »), 60 caractères au plus (nettoyé : espaces simples, sans caractère de contrôle), vide ou `null` = retire ; document `clip-names` de `house_state` (`lib/clipNamesStore.ts`, `{names: {<id>: {text, by: "user"|"claude"}}}`, un document illisible n'est jamais écrasé). Avec la **clé de l'utilisateur** : pose ou remplace (il gagne toujours), rend `{id, name}`. Avec la **clé de Claude** (`res.locals.claude`) : une **proposition**, posée si le clip n'a pas de nom **ou si son nom a été posé par Claude** (`by: "claude"` : il peut le corriger, par exemple `--rename-generic`), jamais par-dessus celui de l'utilisateur ; rend `{id, name, stored}` (`stored` faux : nom de l'utilisateur, ou même nom, gardé tel quel) ; un nom vide ou `null` : 400. Remplace l'ancien emoji (`PUT /clips/:id/emoji`, retiré le 2 déc 2026) : le document `clip-emojis` n'est plus lu ni touché (il reste dans `house_state`, sans perte) ; un clip qui n'avait qu'un emoji n'a pas de nom, que Claude propose dans la minute (`--name-saved` pour tout rattraper, `../../../remote/README.md`).
- **Repérés par Claude** (`lib/claudeClipsStore.ts`, document `claude-clips` de `house_state`, `{clips: {<id>: {kind, note, model, at, decision?}}}`, les 2000 plus récents, un document illisible n'est jamais écrasé) : `PUT /clips/:id/claude` `{"kind": "person"|"bird"|"cat"|"animal"|"other", "note" (200 car.), "model" (40 car.)}` marque un clip où le scan du mini PC (`../../../remote/scan/`) voit quelque chose, avec sa **catégorie** (`ClaudeKind` : humain, oiseau, chat, autre animal, autre = franchement inhabituel ; un ancien jugement est gardé ; ordre d'importance, pour un clip fusionné comme pour le scan : humain, autre animal, oiseau, chat, autre). **Anciens repérés** (avant le 1er déc 2026, `person` ou `animal` seulement) et ancien scan : un `animal` est relu `cat` si sa note dit un chat (`isCatNote`), `bird` si elle dit un oiseau (`isBirdNote` : oiseau, pie, merle, pigeon, mésange…), sinon reste `animal` (`kindOfNote` de `lib/aiAlerts.ts`, à la lecture du document et au marquage : le document n'est pas réécrit en masse, une entrée relue est écrite avec sa catégorie au prochain enregistrement, rien n'est effacé). Chaque événement porte `claude` (ou null). **Plus de jugement** (`PUT /clips/:id/claude/decision` et `GET /events?claude=1` retirés le 1er déc 2026, avec la section « Repérés par Claude » de la WebApp) : un clip repéré est **gardé**, House Sync ne l'efface jamais, la frise le montre de la couleur de sa catégorie. `decision` (`keep`/`drop`) reste lisible dans les anciennes entrées, plus écrite.
- **Clips vides** (essai, `lib/claudeEmptyClips.ts`, document `claude-empty-clips`, `{clips: {<id>: {at, model}}}`, les 2000 plus récents, un document illisible n'est jamais écrasé) : `PUT /clips/:id/claude` `{"kind": "none", "note": "", "model"}` : le scan est **sûr** de ne rien voir (jamais pour un doute). Rend `{id, kind: "none", stored}` ; `stored` faux (rien de rangé) si l'interrupteur `emptyClips` est coupé (« Automatisations » plus bas), si le clip est sauvegardé ou déjà repéré ; 404 sans clip ; pas d'alerte. L'API ne supprime rien : **House Sync** supprime au tour suivant le clip (deux versions, son, contours) et l'événement, jamais un clip sauvegardé, repéré ou en cours, quelle que soit son étiquette (`../../../sync/src/CLAUDE.md`, « Clips où Claude ne voit rien »).
- **Clips regardés** (`lib/claudeCheckedStore.ts`, document `claude-checked`, `{ids}`, les 5000 plus récents, un document illisible n'est jamais écrasé) : `PUT /clips/:id/checked` (corps facultatif, voir « Journal des analyses ») : le scan a regardé le clip, quoi qu'il y ait vu (personne, animal, rien, doute ; jamais un clip qu'il n'a pas pu lire). Rend `{id, checked: true}` ; 404 sans clip. Chaque événement de `GET /events` porte `checked` : regardé ou repéré (`claude`), **et** pas dit vide (`claude-empty-clips` : House Sync va le supprimer). La WebApp ne montre un clip qu'une fois regardé (`web/src/lib/clipShown.ts`).
- **Clips fusionnés** (2 déc 2026, `../../../motion/src/CLAUDE.md` § 4) : l'enregistreur réunit les clips qui se chevauchent ; House Sync range les absorbés dans la table `merges` (`../../../sync/src/CLAUDE.md`) et l'API **calcule** `claude` et `checked` du survivant à partir de ses clips (le sien et les absorbés, `eventsRepository.absorbedBy`, `claudeOf` de `services/eventsService.ts`), **sans réécrire** les documents `claude-clips`, `claude-checked` ni `claude-scan-log` : `claude` est la catégorie la plus importante parmi ceux qui en ont, dans l'ordre **humain > autre animal > oiseau > chat > autre** (`KIND_IMPORTANCE`, `mostImportant` de `lib/claudeClipsStore.ts` ; à égalité le plus ancien), avec la **note, le modèle et l'heure du clip gagnant** ; `checked` est vrai dès qu'un des clips a été regardé ou repéré **et** n'est pas dit vide (un clip dit vide ne compte pas : un membre en doute et un autre « négatif supprimé » donne un clip regardé, rien repéré, le doute reste un doute). **Aucun clip analysé** : le survivant reste « pas regardé » et le scan le regarde comme un nouveau clip. Un clip absorbé n'est plus dans `events` : la WebApp ne le montre jamais. Le journal des analyses garde une ligne par clip analysé.
- **Journal des analyses** (`lib/claudeScanLog.ts`, document `claude-scan-log`, `{entries: [{id, at, result, kind, note, model}]}`, les 5000 plus récentes, un document illisible n'est jamais écrasé) : le corps facultatif de `PUT /clips/:id/checked` `{"result": "positive"|"negative"|"doubt", "kind" (positif : person, bird, cat, animal, other ; sinon null), "note" (200 car.), "model" (40 car.)}` est rangé **avec l'heure du serveur** (`at`) : une entrée par clip (un clip déjà journalisé n'est pas réécrit). 400 si le résultat, la catégorie, la note ou le modèle sont invalides ; **sans corps** (ancien scan), le clip est marqué regardé et rien n'est journalisé. Un clip que le scan n'a pas pu lire n'est ni marqué ni journalisé. **L'API n'écrit pas la table** (règle de la pile : House Sync écrit les observations) : House Sync recopie le document dans `claude_scans` à chaque tour (`../../../sync/src/CLAUDE.md`, « Journal des analyses de Claude »).
- **Clé de Claude** (`CLAUDE_KEY`, 16 caractères au moins, en-tête `X-Claude-Key`, `middleware/claudeKey.ts`) : elle ne vaut que pour `GET /events`, `GET /clips/:id`, `GET /clips/:id/h264`, `PUT /clips/:id/claude` et `PUT /clips/:id/checked` (le scan des clips) et `PUT /clips/:id/name` (proposer le nom d'un clip sauvegardé : la route n'écrase jamais un nom de l'utilisateur), `GET /ai/next` et `PUT /ai/:id/start|progress|answer` (le service du chat de Claude), `POST /recaps` et `GET /recaps/feedback` (les récaps) ; toute autre route avec elle : **403** ; mauvaise clé : 401. Sans en-tête, la clé de la WebApp (`requireKey`). Sans `CLAUDE_KEY`, l'en-tête est ignoré.
- `PUT /clips/:id/read` `{"read": bool}` (400 sinon) : le clip est lu (ou non lu) pour tous les appareils ; document `clip-read` de `house_state` (`lib/clipReadStore.ts`, `{ids}`, les 5000 plus récents, un document illisible n'est jamais écrasé).
- 404 pour ces `PUT` si le clip n'existe pas.
- `/snapshots?camera=&from=&to=` : les instants des images (une toutes les 10 s), 20 000 au plus : une fenêtre plus longue (14 jours de frise = 121 000 images) en rend une par tranche de (fenêtre / 20 000) s, sur toute la fenêtre (`snapshotsRepository.times`) ; `/snapshot?camera=&at=` : image la plus proche (tolérance 5 min), en-têtes `X-Snapshot-At` et `X-Snapshot-Code` (code posé par House Sync, l'API ne l'écrit pas).
- `/stream?camera=` : MJPEG relayé de go2rtc tant que le client reste connecté. `&quality=hd` : flux `<nom>_main_mjpeg` ; `&screen=mobile` : flux `…_mjpeg_m`.
- `/frame?camera=` : image à l'instant.
- `/audio?camera=` : AAC en flux continu (`/api/stream.aac` de go2rtc), seulement tant que le client reste connecté ; la WebApp l'ouvre au clic, jamais avant.

## Switch (PoE)

- `GET /poe` : par caméra, PoE activé, alimentée, watts, `streaming` (octets go2rtc qui augmentent = démarrée).
- Une caméra connue (`CAMERA_ORDER`, `lib/cameraOrder.ts`) branchée sur aucun port listé (son switch n'est pas relié) est rendue **sans mesure** : `port` 0, 0 W, `on` et `powered` égaux à `streaming` (son flux seul dit si elle marche) ; elle ne se pilote pas (`POST /poe/:camera` la refuse comme une caméra inconnue).
- `POST /poe/:camera` `{"on": bool}` ; 503 sans switch.
- Variables : `SWITCH_URL`, `SWITCH_USER`, `SWITCH_PASSWORD` (absent = PoE désactivé), `SWITCH_PORTS` (`voliere-exterieur:3,voliere-interieur:4`).
- **Deuxième switch** (facultatif, même modèle) : `SWITCH2_URL`, `SWITCH2_USER` (défaut `admin`), `SWITCH2_PASSWORD`, `SWITCH2_PORTS` (même format, p. ex. `potager:1,pommier-inverse:2`). Ignoré sans adresse ni mot de passe, et sans le premier switch (`SWITCH_PASSWORD`) : le comportement est alors celui d'un seul switch. Une caméra est pilotée par le switch où elle est listée ; `GET /poe` les rassemble toutes (le premier switch d'abord) et la panne d'un switch fait échouer toute la liste. Une caméra listée dans les deux est pilotée sur le premier.
- **Switch en https** (`SWITCH2_URL=https://…`, certificat auto-signé) : `SWITCH2_FINGERPRINT`, l'empreinte SHA-256 de son certificat (deux-points, espaces et casse ignorés). La connexion TLS est ouverte sans valider la chaîne, puis l'empreinte du certificat reçu est comparée **avant d'envoyer quoi que ce soit** (identifiant, cookie) : différente ou absente, la demande échoue. La requête est alors écrite à la main sur la connexion épinglée (le switch réinitialise une requête de `node:http` posée sur une connexion TLS déjà ouverte), lue jusqu'à la fermeture, `Transfer-Encoding: chunked` décodé (`unchunk`) ; réponse coupée = erreur. En http, le client garde `node:http`.
- Pas d'API officielle : le client imite la page web du firmware 1.0.1 (`logon.cgi`, `poe_port_config.cgi`, `logout.cgi`). Un autre firmware peut casser.
- Après un refus de connexion, aucun nouvel essai pendant 1 min (le switch pourrait verrouiller le compte).
- Couper le PoE éteint la caméra ; l'enregistreur réessaie jusqu'au retour du courant.

## Zoom optique des caméras (`/cameras/<nom>/zoom`)

Fichiers : `lib/reolinkClient.ts`, `services/zoomService.ts`, `services/zoomPauseService.ts`, `routes/zoom.ts`. Pour les caméras à objectif motorisé (RLC-811A, zoom ×5) : `pommier`, et `portail` quand elle sera branchée.

- `GET /cameras/<nom>/zoom` : `{pos, min, max, paused}` ; position et plage lues sur la caméra (0 à 28 sur la RLC-811A), `paused` = les analyses de l'enregistreur sont en pause pour cette caméra (état de l'API, sans appel à l'enregistreur ; toujours `false` sans `RECORDER_URL`).
- `PUT /cameras/<nom>/zoom` `{"pos": entier}` : une position hors de la plage est **ramenée à sa borne** ; rend `{pos, min, max, paused}` avec la position demandée, sans relire (l'objectif met quelques secondes à bouger et refait la mise au point tout seul). La plage est lue une fois puis gardée.
- 404 : la caméra n'a pas de zoom optique configuré ; 400 : `pos` absent ou pas entier ; 502 : la caméra ne répond pas ou refuse.
- En production depuis le 30 nov 2026 : `CAMERA_ZOOMS=pommier:7` dans le `.env` du mini PC (copie d'avant : `.env.bak-zoom-20261130`) ; `portail:8` à ajouter quand elle répondra (PoE coupé). `none` le coupe (l'API répond 404). Après un changement : `docker compose up -d api`.
- Configuration : `CAMERA_ZOOMS="pommier:7,portail:8"` (défaut du code et du compose ; nom de la caméra puis numéro de ses variables) ; l'adresse et le compte viennent de `CAMERA<n>_IP`, `CAMERA<n>_USER` (défaut `admin`), `CAMERA<n>_PASSWORD`, les mêmes que go2rtc, passées aussi au service `api` du compose. Sans adresse ou sans mot de passe, la caméra est ignorée (404).
- API HTTP de la caméra (port 80, à activer dans ses réglages réseau), vérifiée sur le firmware v3.1.0.4695 : `POST http://<ip>/cgi-bin/api.cgi?cmd=GetZoomFocus&user=&password=` avec `[{"cmd":"GetZoomFocus","action":1,"param":{"channel":0}}]`, et `cmd=StartZoomFocus` avec `[{"cmd":"StartZoomFocus","action":0,"param":{"ZoomFocus":{"channel":0,"pos":<n>,"op":"ZoomPos"}}}]`. Délai de 5 s.
- **Pause des analyses pendant le zoom** (`services/zoomPauseService.ts`) : tant que le zoom n'est pas au grand angle (`min`), l'enregistreur met en pause **toutes** les analyses de la caméra (mouvement, yeux, feuillage et pluie ; les segments continuent) : `PUT <RECORDER_URL>/api/cameras/<caméra>/pause?enabled=0|1` (`../../../motion/src/CLAUDE.md` § 5 bis ; sans clé, réseau `sync_net`, comme `/record`).
  - Après un `PUT` réussi : position au-dessus de `min` → pause **tout de suite** ; position `min` → la pause n'est levée qu'après **20 s** (`GRACE_MS` : trajet de l'objectif et mise au point), et un nouveau zoom avant d'ici là annule la levée. Un `PUT` à `min` alors que rien n'est en pause ne fait rien.
  - **Tour** au démarrage puis chaque minute : relit la vraie position de chaque caméra (`GetZoomFocus`) et redit l'état à l'enregistreur (redémarrage de `motion` ou de l'API, zoom changé depuis l'appli Reolink). Pendant les 20 s qui suivent un `PUT`, la caméra n'est pas relue (position de passage) : l'état voulu est seulement redit. Un `GET` du zoom met aussi l'état à jour avec la position qu'il vient de lire.
  - **Retour à ×1 quand personne ne regarde** (`services/zoomIdleService.ts`, `services/liveViewersService.ts`) : chaque direct MJPEG ouvert (`/stream` de la WebApp, `/lan/stream/:camera` de la page invité du réseau ; pas `/frame` ni `/audio`) compte de la réponse 200 de go2rtc à sa fermeture. Toutes les 30 s, une caméra de `CAMERA_ZOOMS` sans direct ouvert depuis **5 min** (depuis la fermeture du dernier direct, le dernier `PUT` du zoom, ou le démarrage de l'API) est relue (`GetZoomFocus`) ; au-dessus de `min`, le service du zoom la remet à `min` (la pause des analyses est levée 20 s après, comme pour un `PUT`). Après une lecture, la caméra n'est pas relue avant 5 min. Caméra muette : une ligne de journal au début de la panne, une à la fin, texte fixe. Minuteur `unref`, `start()` rend de quoi l'arrêter. Le compte repart de zéro au redémarrage de l'API.
  - Caméra muette : l'état connu est gardé. Enregistreur muet : le `PUT` du zoom répond quand même 200 (l'envoi n'est pas attendu), le tour le redira. Une ligne de journal quand une panne commence, une quand elle finit, plus une par changement de pause ; texte fixe, jamais l'erreur.
  - L'état n'est qu'en mémoire : l'API qui redémarre le retrouve au premier tour. Sans `RECORDER_URL` : pas de pause, pas de tour.
- **Secret** : le compte est dans l'adresse de l'appel. Le client ne lève que des erreurs à texte fixe (`ReolinkError`, jamais l'adresse ni l'erreur de `fetch`), la route répond `camera unreachable` sans détail et ne passe rien au journal.

## Pont Hue

Détail des automatisations et du journal : `../../../docs/hue.md` (le journal est tenu par House Sync).

- `GET /hue` : pièces et lampes `{id, name, on, bri, reachable, color, watts}`.
- `color` : `#rrggbb` à pleine luminosité (`lib/hueColor.ts`), null sans couleur.
- `watts` : puissance **estimée** par `lib/hueWatts.ts` (0 si injoignable, 0,4 en veille, sinon veille + (max − veille) × (bri/254)², max par modèle) ; null si modèle inconnu. Une approximation.
- `GET /hue/sensors` : détecteurs avec température et luminosité.
- `GET /hue/automations` : règles du pont en phrases (API v2, certificat non vérifié : équipement du réseau).
- `GET`/`PUT /hue/positions` : positions fusionnées avec celles gardées (document `lights-positions` de `house_state`).
- `PUT /hue/rooms/:id`, `PUT /hue/lights/:id` : `{"on"}` et/ou `{"bri": 1..254}`.
- 503 sans `HUE_BRIDGE_IP` et `HUE_APP_KEY` (clé : bouton du pont puis `POST http://<pont>/api` avec `{"devicetype":"house#mini"}`).

**Extinction en douceur** : `GET`/`POST`/`DELETE /hue/lights/<id>/fade`.

- Rend `{fading, ends_at, started_at, duration_seconds, from_bri}` (le pont annonce tout de suite la cible, la WebApp interpole).
- `POST {"minutes": 1..60}` (15 par défaut ; 409 si éteinte ou injoignable) : transition du pont (`transitiontime`) plus **minuteur du pont** (`house-fade-<id>`) qui éteint puis rend la luminosité d'avant (gardée dans la description : `bri=<n>`). L'API peut s'arrêter.
- `DELETE` supprime le minuteur et rend la luminosité d'avant en 2 s.

## Prise Kasa HS100

- `PLUG_HOST` (absent = 503), `PLUG_PORT` (9999). Protocole local (`lib/kasaClient.ts`), sans cloud.
- `GET /plug` : `{alias, model, on, rssi, onTime, timerSeconds, offOnMotion}`.
- `POST /plug {"on": false}` éteint (502 si muette).
- **Allumer sans durée est refusé (400)** : jamais allumée sans fin.
- `{"on": true, "minutes": 1..120}` (curseur WebApp 1 à 30) : c'est le **minuteur de la prise** (`count_down` Kasa), pas de l'API ; l'extinction a lieu même si l'API tombe.
- Si le minuteur ne se programme pas, la prise est rééteinte.
- Allumer ou éteindre pour de bon annule le minuteur en cours.

**Option « éteindre au mouvement »** (`"offOnMotion": true`, `services/plugService.ts`) :

- Lit toutes les 3 s le détecteur `PLUG_MOTION_SENSOR` (défaut `motion interieur`) et éteint au premier front montant (un mouvement déjà en cours à l'armement ne compte pas).
- Puis l'option s'efface ; état dans le document `plug-guard` de `house_state` (survit au redémarrage) ; 503 sans pont Hue. Dépend de l'API et du pont, contrairement au minuteur.
- **Le chauffage automatique l'arme selon la protection** `motionGuard` de ses réglages (fausse par défaut, `startTimer(minutes, rule.motionGuard)`). Un mouvement qui coupe un chauffage de la règle (`origin: 'auto'` dans le document `plug-guard`) désactive aussi la règle (`enabled: false`, `onAutoCut`) ; un allumage manuel coupé ne touche pas à la règle.
- `plug.disarm()` efface l'option (garde en cours comprise) : appelé quand la protection est coupée (`PUT /plug/heating {"motionGuard": false}`), un chauffage déjà en marche n'est plus éteint au mouvement.

**Adresse de la prise** : `PLUG_HOST`, fixe (réservée sur la box) ; pas de recherche sur le réseau si elle ne répond pas.

## Chauffage automatique

Fichiers : `services/heatingService.ts`, `lib/heatingSettings.ts`, `heatingLog.ts`, `heatingCost.ts`, `sun.ts`.

**Règle** : un tour toutes les 60 s ; elle fait `plug.startTimer(minutes, motionGuard)` (« éteindre au mouvement » armé si la protection est active) quand tout est vrai :

- règle activée ;
- température de la volière sous le seuil ;
- nuit (coucher à lever du soleil pour `HOUSE_LATITUDE` / `HOUSE_LONGITUDE`, 48,52 et 2,64 par défaut) ;
- prise éteinte ;
- au moins `cooldownMinutes` depuis le **début** de la dernière activation du journal (toute origine).

Défauts : seuil 3 °C, 5 min allumée, délai 20 min, règle activée, protection coupée (`motionGuard: false`). C'est le minuteur de la prise qui éteint. Un geste direct sur la prise (bouton, appli Kasa) n'est ni vu ni noté.

**Température** : détecteur Hue `PLUG_TEMPERATURE_SENSOR` (défaut : le nom de `PLUG_MOTION_SENSOR`). Inconnue ou pont injoignable : pas de chauffage, une ligne de log par panne. Sans `HUE_*`, la règle ne tourne pas.

**Routes** :

- `GET /plug/heating` : `{enabled, thresholdC, minutes, cooldownMinutes, motionGuard, lastActivationAt, nextAllowedAt, temperature, night, cold}` ; 503 sans prise ou sans pont.
- `PUT /plug/heating` : une valeur absente garde l'ancienne ; 400 sinon : `thresholdC` de -30 à 30, `minutes` entier 1 à 120, `cooldownMinutes` entier entre `minutes` et 1440, `enabled` et `motionGuard` booléens. Couper `motionGuard` désarme la garde en cours (`plug.disarm()`).
- Prix, heures creuses et puissance ne sont **pas** des réglages (ignorés). Document `heating` de `house_state` (absent ou abîmé = défauts).
- `GET /plug/log?limit=50` : journal, récent d'abord (1 à 500, 400 sinon ; 503 sans prise).

**Journal** `heating_log` :

- Une ligne par activation commandée par notre système : `{at, origin: "auto"|"manuel", minutes, temperature, note, cost}`.
- Envoyé par `plugService` à chaque `startTimer` réussi à House Sync (`POST /api/journal/heating`, `lib/journalClient.ts` ; une erreur d’envoi ne gêne jamais la prise) ; l’API relit la table.
- Seul House Sync écrit la base : il range la ligne dans `heating_log` (`../../../sync/src/CLAUDE.md`).

**Coût** (`cost`) : calculé **à l'activation** et figé (le tarif d'aujourd'hui ne change pas le passé).

- `HEATER_WATTS` / 1000 × heures × prix du kWh, 4 décimales (5 min à 2000 W en heures creuses : 0,0265 €).
- Constantes de `lib/heatingSettings.ts`, **recopiées dans `sync/src/cameraEnergy.ts` : à tenir d'accord**.
- Prix TTC : 0,1589 €/kWh en heures creuses, 0,2142 € en heures pleines (TotalEnergies, tarifs du 8 nov. 2026).
- Heures creuses 23:10 à 07:10, heure de Paris (Enedis). Chauffage 2000 W (`HEATER_WATTS` ; la HS100 ne mesure rien).
- Anciennes lignes sans coût : `cost: null`.

## Chat de Claude et récaps (`/ai`, `/recaps`)

Fichiers : `routes/ai.ts`, `routes/recaps.ts`, `lib/aiChatStore.ts`, `lib/recapStore.ts`, `lib/aiAlerts.ts`. Le chat de Claude de la WebApp (une fenêtre, `web/src/components/AiChat`) discute avec le Claude du mini PC (`claude -p`, lecture seule), qui tourne hors Docker : `../../../remote/README.md` (« Chat de Claude de la WebApp », « Récaps »). Comme pour les clips repérés, l'API écrit ces deux documents pour l'utilisateur (questions, notes) et pour le service du mini PC (réponses, récaps), jamais d'elle-même. Sans store (tests) : **503**.

- **Conversation** : document `ai-chat` de `house_state`, `{session, messages: [{id, role: user|assistant|reset, text, at, status?}]}` (2000 messages au plus ; question 8000 caractères, réponse 100 000, session 100). `status` d'une question : `pending` (posée), `working` (prise par le service), `done`, `error` (échec ou annulée). **Une seule question ouverte à la fois** (`pending` ou `working`). `session` : la session de `claude -p` reprise par `--resume` ; **une seule conversation** (plus de `POST /ai/reset` ni de « Nouvelle conversation » : le rôle `reset` ne reste que dans les anciens messages). Un document illisible n'est jamais écrasé (lecture : vide ; écriture : 500).
- **WebApp** (403 avec la clé de Claude) : `GET /ai` : `{messages, seenAt, recaps (les 30 derniers), progress}` (`seenAt` : jusqu'où le chat a été vu **sur n'importe quel appareil**, secondes depuis 1970, gardé dans le document `ai-chat` ; `PUT /ai/seen` le fait avancer à l'heure du serveur, sans corps, 403 avec la clé de Claude) ; `progress` : `{id, startedAt, steps}` de la question ouverte (`startedAt` null tant que le service ne l'a pas prise), null sans question. `POST /ai` `{"text"}` (1 à 8000 caractères après `trim`, 400 sinon ; 409 si une question est ouverte). `POST /ai/cancel` : la question passe en `error` avec la réponse « Question annulée. » (409 sans question). Chacune rend l'état comme `GET /ai`.
- **Alertes des caméras** (`lib/aiAlerts.ts`, `aiChatStore.notify`) : après chaque `PUT /clips/:id/claude` réussi (`eventsRouter(events, files, onSpotted)`, branché dans `routes/index.ts`), un clip où le scan voit un **humain** (`person`), un **autre animal** (`animal`) ou **autre chose** (`other`) ajoute un message de Claude (`assistant`, `done`, même pendant une question) ; **pas d'alerte** pour un chat (`cat`) ni un oiseau (`bird`, ils passent tous les jours), y compris un ancien `animal` dont la note dit un chat ou un oiseau (`kindOfNote`). Le titre porte la catégorie et son icône (`KIND_TEXT` : 👤 Humain, 🐦 Oiseau, 🐈 Chat, 🦊 Autre animal, ❓ Autre) : « 🚨 **🦊 Autre animal · potager · 22:05** : renard. [Voir le clip](house:clip/potager/<id>?at=<instant>) » (heure de Paris ; caméra et instant tirés de l'identifiant du clip, `clipOfId` ; un identifiant inattendu : pas d'alerte). Une alerte ratée (conversation illisible, pas de store) est avalée : le clip reste repéré.
- **Service du mini PC** (clé de Claude) : `GET /ai/next` : `{id, text, session, status}` de la question ouverte, **204** sans question. `PUT /ai/:id/start` (passe en `working`), `PUT /ai/:id/progress` `{"step"}` (200 caractères, les 30 dernières gardées **en mémoire seulement**, perdues au redémarrage de l'API), `PUT /ai/:id/answer` `{"text", "session"?, "error"?}`. **409** quand la question n'est plus ouverte (annulée depuis la WebApp) : le service arrête Claude. Identifiant `[\w-]{1,64}`, 400 sinon.
- **Récaps** : document `ai-recaps` de `house_state`, `{focus, recaps}` (120 récaps au plus, le plus récent d'abord par fin de période). Un récap : `{id, kind: night|day, from, to, at, title, summary, points: [{id, text, rating: interesting|boring|null, more}]}` (titre 200 caractères, résumé 4000, 80 points de 2000). `more` : Claude juge le point pas intéressant pour l'utilisateur (rangé sous « Voir plus »). Les anciennes notes à quatre boutons sont relues : `exceptional` et `weird` → `interesting`, `boring` → `boring`, `normal` → null. Un récap de **même sorte et même période** remplace l'ancien ; un point au texte identique garde sa note. `focus` : la **mémoire de Claude** (6000 caractères), ce qu'il a appris des notes, réécrite à chaque récap (absente : l'ancienne est gardée).
- `GET /recaps` et `PUT /recaps/:id/points/:point` `{"rating": "interesting"|"boring"|null}` : WebApp (403 avec la clé de Claude ; 404 point inconnu). `POST /recaps` `{kind, from, to, title, summary, points: ["…" | {text, more}], focus?}` (`from < to`, 80 points au plus, 400 sinon) et `GET /recaps/feedback` (`{points: les 80 derniers points notés {at, kind, text, rating, more}, focus}`) : service du mini PC (clé de Claude).

## Automatisations (onglet de la WebApp)

Fichiers : `routes/automations.ts`, `services/acScheduleService.ts`, `lib/claudeAutomations.ts` ; l'onglet : `web/src/components/Automations`. Chaque automatisation garde ses réglages, l'onglet ne fait qu'activer ou couper.

- **Lumières** : `PUT /hue/automations/:id` `{"enabled": bool}` → `PUT /clip/v2/resource/behavior_instance/<id>` du pont (400 corps faux, 502 refus du pont).
- **Clims programmées** : document `ac-schedule` de `house_state`, `{enabled, units, on, off}` (« HH:MM », heure de Paris ; défaut : `chambre-invite` et `chambre-matou`, 08:00 et 10:00, activé). Un tour toutes les 30 s : à la minute de `on`, `power: true` (dernier mode et consigne gardés), à celle de `off`, `power: false` ; une minute manquée (API arrêtée) n'est pas rattrapée. `GET /ac/schedule`, `PUT /ac/schedule` `{"enabled"}` (400, 503 sans clims). A remplacé, le 1er déc 2026, les minuteurs systemd `house-ac-on` / `house-ac-off` du mini PC (retirés).
- **Chauffage** et **volets** : leurs routes d'avant (`PUT /plug/heating` `{"enabled"}`, `PUT /shutters/:id/auto` `{"open"|"close"}`).
- **Claude** : document `claude-automations`, `{recaps, alerts, emptyClips}` (activés par défaut ; manquant ou abîmé : activé). `GET /ai/automations` (aussi avec la clé de Claude : `remote/ai/house-ai.py --recap` ne fait rien quand `recaps` est faux), `PUT /ai/automations` `{"recaps"?, "alerts"?, "emptyClips"?}` (au moins un, 400 sinon ; WebApp ; 403 avec la clé de Claude). `alerts` faux : plus d'alerte des caméras dans le chat (`routes/index.ts`). `emptyClips` faux (« Supprimer les clips vides ») : le scan continue, mais `PUT /clips/:id/claude` `{kind: "none"}` ne range rien, donc House Sync ne supprime rien ; un clip dit vide pendant la coupure n'est pas rattrapé à la réactivation.

## Zones de surveillance

- `GET /zones` : `{"<caméra>": [[x, y], ...]}` (3 à 1000 sommets, parts de l'image 0 à 1).
- `PUT /zones/<caméra>` `{"points": [...]}` ou `null` (toute l'image).
- document `zones` de `house_state` ; House Sync le lit et le donne à l'enregistreur.

## Repères de caméras

- `GET /markers` : `{"<caméra>": [{target, x, y}, ...]}`, 8 au plus, `x` et `y` de -0,5 à 1,5 (hors vidéo permis).
- `PUT /markers/<caméra>` `{"markers": [...]}` ou `null` (places de départ). Document `markers` de `house_state`.
- `GET /cables` : `{"cables": [{id, points: [[x, y, z], ...]}]}` ; `PUT /cables` `{"cables": [...]}` remplace tout (200 câbles au plus, de 2 à 2000 sommets, coordonnées de -100 à 100 m, identifiants distincts, sommets arrondis au mm ; `lib/cablesStore.ts`, document `cables` de `house_state`). Les câbles dessinés dans le mode édition de la vue 3D de Home.

## Clip à la main (`routes/record.ts`)

- `GET`/`POST`/`DELETE /record/<caméra>` relaient l'enregistreur (`RECORDER_URL`, `http://motion:8080`) : 503 sans lui, 502 s'il ne répond pas, 409 à l'arrêt sans enregistrement, arrêt auto à 3 min.
- Au `POST`, l'API **ajoute le clip aux clips sauvegardés** : un clip voulu n'est jamais effacé.

## Climatisations Mitsubishi (`/ac`)

Fichiers : `services/acService.ts`, `lib/mitsubishiClient.ts`.

- Module Wi-Fi MAC-577IF-E, API **locale** sans cloud : `POST http://<ip>/smart`, XML chiffré AES-128-CBC (clé par défaut d'un module non enregistré), IV devant le chiffré, base64 dans `<ESV>`.
- Réponse en trames hexadécimales (CN105) : type `0x02` (alimentation, mode, consigne, ventilateur), `0x03` (température). Octet de contrôle : `0xFC` moins la somme des octets.
- Le module refuse (403) `fetch` : le client passe par `node:http`. Une file par module.
- `AC_UNITS="chambre-invite:Chambre invité:192.168.1.130"` (id, nom, adresse) ; vide = 503. Réserver l'adresse de chaque module dans la Freebox.
- `GET /ac` : `{units: [{id, name, reachable, power, mode, targetTemp, roomTemp, fan, vane, wideVane, rssi}]}` (`rssi` : signal WiFi du module en dBm, null inconnu) ; injoignable : `reachable: false`. État en cache 3 s.
- Valeurs : `mode` heat/cool/dry/fan/auto ; `fan` auto/quiet/1 à 4 ; `vane` auto/1 (haut) à 5 (bas)/swing ; `wideVane` left/left-center/center/right-center/right/swing.
- `POST /ac/<id>` : un ou plusieurs de `on`, `mode`, `temperature` (16 à 31, pas de 0,5), `fan`, `vane`, `wideVane` ; les autres ne bougent pas (trame `0x41`, octets de drapeaux).
- Rend l'état d'avant avec le changement appliqué, **sans relire** (le module met 2 à 3 s). 404 unité inconnue, 400 corps vide ou faux, 502 injoignable.

## Freebox (`/box`)

Fichiers : `lib/freebox.ts` (client), `services/boxService.ts`, `routes/box.ts`. API locale v16 de la box (Freebox Pop v8), HTTP, sans cloud.

- `FREEBOX_URL` (défaut `http://mafreebox.freebox.fr`, joignable depuis le conteneur), `FREEBOX_APP_ID` (`fr.house.home`), `FREEBOX_APP_TOKEN` (**secret**, `.env` du mini PC, jamais dans une réponse ni un log). Jeton absent : non configurée.
- Session : défi de `/login/`, mot de passe = HMAC-SHA1(jeton, défi) en hexadécimal, `/login/session/` ; `session_token` en cache dans l'en-tête `X-Fbx-App-Auth`, renouvelé une fois sur 403 / `auth_required`. Délai de 5 s par requête.
- `GET /box` : `{configured, reachable, model, firmware, uptime, connection: {state, type, ipv4, rateDown, rateUp}, wifi: {enabled}, devices: [{name, ip, mac, active, staticLease, home, type, vendor, signal, band}], signalAccess}`. Débits en octets par seconde, `uptime` en secondes. Appareils actifs d'abord, puis par nom.
- **Signal WiFi** : `GET /wifi/ap/` puis `GET /wifi/ap/{id}/stations/` (champ `signal` en dBm, relié à l'appareil par sa MAC) ; `band` : `2.4GHz`, `5GHz`, `6GHz` ou `60GHz` (bande du point d'accès). `signal: null` : câblé, absent ou stations illisibles. En cache 10 s (un refus de droit, 5 min). `signalAccess` : `ok`, `denied` (la box répond `insufficient_rights`), `error` ; une lecture ratée ne fait jamais tomber `GET /box`.
- Sans jeton : 200 avec `configured: false`. Les quatre lectures (`/system/`, `/connection/`, `/wifi/config/`, `/lan/browser/pub/`) sont indépendantes ; aucune ne répond : `reachable: false`.
- `PUT /box/wifi` `{"enabled": bool}` (droit `settings` de l'application) : rend `{enabled}` ; 400 corps faux, 503 non configurée, 502 box muette ou droit refusé.


## Invités de la box (`/box/guests`, `/box/known`)

**House Sync surveille la box** (`sync/src/boxWatcher.ts`, une lecture de `GET /box` toutes les 15 s) et range ce qu'il voit dans SQLite : `box_known` (la maison), `box_guests` (les invités), `box_connections` (leurs connexions). **L'API les lit** (`repositories/boxRepository.ts`) et n'y écrit que pour une action de l'utilisateur. Lecture de la Freebox en GET seulement, sauf l'exclusion d'un invité (plus bas).

- **La maison** (`box_known`) : au tout premier tour de Sync (table vide), la photo des appareils **actifs** à cet instant (MAC, nom, IP) ; Sync ne la réécrit jamais ensuite. Les anciens fichiers `box-known.json` et `box-guests.json` ont été repris une fois dans les tables (ils ne sont plus lus ni écrits).
- **Invité** = tout appareil dont la MAC n'est pas dans la maison. Dès qu'il est vu connecté il entre dans `box_guests` (`mac`, `name`, `ip`, `type`, `vendor`, `first_seen`, `last_seen` en secondes), y reste **même hors ligne** jusqu'à ce qu'on l'ajoute à la maison ; `last_seen`, nom et adresse sont remis à jour à chaque lecture où il est actif. `active` (dans la réponse) : vu il y a moins de 45 s. Un invité déjà connecté au démarrage de Sync entre dans la liste dès la première lecture, sans ligne de connexion.
- Un tour toutes les 15 s : pour chaque invité **actif** qui ne l'était pas à la lecture d'avant, une ligne `connect` dans `box_connections` ; pour chaque invité parti, une ligne `disconnect`. Colonnes : `happened_at`, `event`, `mac`, `name`, `ip`, `type`, `vendor`.
- **Compromis** : l'état précédent n'est gardé qu'en mémoire de Sync. La première lecture après un démarrage ne note rien ; une connexion ou déconnexion pendant un redémarrage n'est pas notée. Une lecture qui échoue ne change rien (pas de fausse déconnexion).
- `GET /box/guests?limit=100` (1 à 500, 400 sinon ; 503 sans box) : `{filterState, guests: [{mac, name, ip, type, vendor, firstSeen, lastSeen, active, excluded}], events}`, invités les plus récemment vus d'abord, événements du plus récent au plus ancien. `filterState` (`disabled`, `blacklist`, `whitelist`) et `excluded` viennent de la box (lecture) ; null quand elle ne répond pas.
- `GET /box/known` : `{home: [{mac, name, ip}]}`. `PUT /box/known` `{"mac"}` (**action de l'utilisateur**, écrite par l'API dans la base) : ajoute l'appareil à la maison, le retire de `box_guests` et **efface ses lignes de `box_connections`** (la box n'est pas touchée) ; rend `{mac, name, ip}` (nom et adresse pris à la box si elle le voit, sinon à l'invité) ; 400 MAC fausse, 503 sans box ou maison encore vide. `DELETE /box/known/<mac>` le retire de la maison (il redevient invité à la lecture suivante) ; 404 s'il n'y était pas.
- `PUT /box/guests/<mac>/exclude` `{"excluded": bool}` : **seule écriture de la box de ce bloc**, par le filtrage MAC **du WiFi** (un appareil branché par câble n'est pas touché). Droit « Modification des réglages » de l'application Freebox requis.
  - Exclure : si le mode du filtrage (`/wifi/config/` `mac_filter_state`) est `disabled`, `PUT /wifi/config/` `{mac_filter_state: "blacklist"}` ; puis `POST /wifi/mac_filter/` `{mac, type: "blacklist", comment: "House : invité exclu"}` (rien si la MAC y est déjà). Mode `whitelist` : **409**, la box n'est pas modifiée.
  - Réadmettre : `DELETE /wifi/mac_filter/<id>` de chaque entrée liste noire de la MAC. Le mode du filtrage n'est pas remis à `disabled`.
  - 400 MAC fausse, corps faux, ou MAC de la maison (dont le mini PC et la box : ils y sont) ; 404 si ce n'est pas un invité de la liste ; 502 box muette ou droit refusé (message lisible) ; 503 sans box.

## Volets roulants (`/shutters`)

Somfy RTS via ESP32 + CC1101 (firmware ESPSomfy-RTS ; onglet Architecture, vue « Volet »). **Simulation tant que `SHUTTERS_ESP_URL` est absent.**

- `GET /shutters` : `{mock, shutters: [{id, name, lastCommand, lastAt, closeSeconds, halfRunning, auto}]}` ; 503 sans volet.
- `POST /shutters/<id>` `{"command": "up"|"down"|"stop"}` ; 400 ordre inconnu, 404 volet inconnu, 502 ESP32 muette.
- Le RTS ne dit pas où est le volet : le dernier ordre vient du journal au démarrage.
- Configuration : `SHUTTERS="1:Salon,2:Chambre"` (numéro dans le firmware = identifiant, puis nom ; défaut : PC 1, salon 2, porte 3, cuisine 4) et `SHUTTERS_ESP_URL` (ex. `http://192.168.1.60`).

**Fermer à moitié** : `POST /shutters/<id>/half` (202 ; 404, 409 sans temps de fermeture, 502).

- Le RTS est à sens unique : c'est le **temps** qui fait la moitié.
- `up`, attente temps de fermeture **+ 6 s**, `down`, attente de la moitié du temps, `stop` (19 s : monter 25 s, descendre 9 s).
- Le premier ordre part avant la réponse ; la suite tourne en tâche de fond (`closeHalf` de `services/shuttersService.ts`) et chaque ordre est journalisé.
- **Tout autre ordre au même volet l'annule.** Un redémarrage de l'API perd la suite.
- Temps de fermeture dans `SHUTTERS` : `SHUTTERS="1:Volet cuisine:19"` (3ᵉ partie facultative ; sans elle, pas de bouton).

**Action automatique** (`services/shuttersAutoService.ts`, le document `shutters-auto` de `house_state`, désactivée par défaut) :

- Pour les volets de `SHUTTERS_AUTO` (défaut tous) : **ouvrir au lever**, **fermer au coucher**, deux options séparées, volet par volet.
- `auto` de `GET /shutters` : `null` (pas d'action) ou `{open, close}`. `PUT /shutters/<id>/auto` `{"open"?, "close"?}` ; 404 / 400.
- **Décalage** : le volet n° i de `SHUTTERS_AUTO` (à partir de 0) part i minutes après le lever ou le coucher (`STAGGER_SECONDS`), pour ne pas tous les envoyer d'un coup.
- Un tour par minute (`crossedEvents`, `lib/sun.ts`) ; notes de journal « auto : lever du soleil » / « coucher ».
- Un lever manqué (API arrêtée) est joué s'il date de moins de 2 h. **Activer après un lever ne l'ouvre pas.**
- Ancien document avec une seule case `enabled` : vaut pour les deux options.

**Pilote** (`lib/shutterDriver.ts`) : `createMockDriver` (simulation) et `createEspSomfyDriver` (HTTP `PUT /shadeCommand` `{"shadeId": 1, "command": "up"}`, sans authentification, `stop` envoyé comme `my` ; vérifié sur le volet cuisine).

**Volets à servos** (`lib/servoDriver.ts`, `lib/servoConfig.ts`) : les volets de `SHUTTERS_SERVO` (numéros, défaut `2,5,6` = salon, PC, porte) n'utilisent pas l'ESP32 Somfy mais un second ESP32 (`http://192.168.1.115`, mDNS `servo-page.local`) dont neuf servos MF90 (canaux 0 à 8, trois par volet) sur un PCA9685 appuient sur les touches des télécommandes murales Nice. `up` = Monter, `down` = Descendre, `stop` = Stop.

- Séquence d'un ordre : `GET /set?ch=&us=&speed=` vers `start` (vitesse réglée), attente `ms + 200`, `/set` vers `end`, attente `ms`, attente `hold` s, retour à `start` à vitesse 0, puis **relâche le servo** (`GET /off?ch=` après `ms + 800` : plus d'impulsion, donc ni ronronnement ni effort sur le bois). Le premier `/set` part avant la réponse (502 s'il échoue) ; la suite est en tâche de fond et **tout nouvel ordre au même volet l'annule**. Un redémarrage de l'API perd la suite.
- Réglages par volet (clé = numéro du volet) : document `servos` de `house_state`, écrit par House Sync (`sync/src/CLAUDE.md`), relu **à chaque ordre** ; valeurs par défaut s'il manque ; volet sans réglage : 502. `mock` de `GET /shutters` n'est vrai que si aucun volet n'est à servos (le pilote des servos n'est jamais simulé).

**Journal** `shutter_log` : `{at, shutter, name, command, ok, note}`, envoyé par l’API à House Sync (`POST /api/journal/shutters`), qui le range dans `shutter_log` ; l’API relit la table au démarrage.
