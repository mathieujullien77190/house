# api/src/routes – les services de House API

Vue d'ensemble : `../../CLAUDE.md`. Clé, session, certificat : `../../../docs/securite.md`.

Les chemins, paramètres, corps et codes d'erreur de chaque route sont dans `../openapi/routes.ts` (un test le vérifie) : ce fichier ne garde que ce qui ne se lit pas dans le code.

## Sans clé

- `GET /welcome`, `GET /rootCA.crt` (certificat **public**), `/logout`. Exception : `/lan/*` et `/chezmatou` ont leur propre garde.
- Tout le reste est dans `SECURED_PATHS` (clé ou session), `/openapi.json` et `/docs` compris.

## Page invité du réseau (`/lan/*`, `/guest-lan/link`)

La page « Chez Matou » (`/chezmatou?k=<LAN_KEY>`, `web/src/components/ChezMatou`) : caméras des perruches, volets, lampes, clims pour un appareil du **réseau local** qui connaît la clé de la page.

- **Deux garde-fous** (`lanGuard`, pas `requireKey` : `/lan` n'est pas dans `SECURED_PATHS`) : (1) réseau local, jugé sur `req.ip` (l'adresse TCP du client, donnée par le relais HTTP/2 de `server.ts` ; un `X-Forwarded-For` du client est écrasé) : adresses privées, lien local, unique locale ou préfixe de `LAN_IPV6_PREFIXES`, sinon **403** ; (2) `LAN_KEY` (**distincte** d'`API_KEY`) dans `X-Lan-Key`, en temps constant, sinon 401, avec le même limiteur que la clé de la WebApp (429). Sans `LAN_KEY` : 503 partout.
- **Interrupteurs** : le document `lan-access` (`{enabled, cameras, shutters, lights, ac}`, **tout coupé par défaut**) est **écrit par House Sync** et **relu à chaque demande** (jamais gardé). Coupé : 403 `désactivé`.
- **Jeton de flux** : une balise `<img>` n'envoie pas d'en-tête et la clé ne doit jamais être dans une adresse (journaux). `GET /lan/token` échange la clé contre un jeton signé de courte durée, valable seulement pour `/lan/stream/:camera` et `/lan/frame/:camera` (`?t=`), et seulement pour `voliere-interieur` et `voliere-exterieur`. `?quality=hd` donne le 4K, **un seul flux 4K à la fois** (un nouveau coupe l'ancien). Le direct de la page utilise les flux `*_guest_*` (cadence `guest_fps` de House Sync), jamais la variante téléphone.
- **Lampes exclues** : `LAN_EXCLUDED_LIGHTS` (`routes/lan.ts`) retire des lampes de `/lan/state` seulement ; `/lan/lights/:id` ne les refuse pas. De même, **le serveur ne limite ni mode ni consigne de clim** : seule la page restreint.
- Ces routes **n'écrivent jamais dans la base**.
- `GET /guest-lan/link` (derrière la clé de la WebApp) : **seule route qui rend `LAN_KEY`** (dans `url`) ; sert l'onglet « Invité » de la WebApp. `GET /chezmatou` est servie sans `X-Frame-Options` ni CSP (l'onglet l'aperçoit dans un cadre de même origine) ; `/invite` y redirige.
- **Pas joignable depuis internet.** Limite : une connexion d'adresse privée (passerelle Docker `172.x` si un redirecteur réécrit l'origine) passe le filtre réseau, la clé reste la seconde barrière.

## Caméras, événements, images

- `/direct` : `motion` n'est vrai que si la détection tourne vraiment (`settings.motion_now` de House Sync, `rain` = `off`, pas de pause pour le zoom).
- Orientation `portrait` : la vidéo se lit tournée d'un quart de tour horaire ; null (base ancienne) = paysage.
- `/audio` et `/stream` ne tournent que tant que le client reste connecté ; la WebApp n'ouvre l'audio qu'au clic.
- Les `PUT /clips/:id/...` répondent 404 si le clip n'existe pas.
- `PUT /clips/:id/saved` : House Sync n'efface jamais un clip sauvegardé (il lit le document `saved-clips` avant le ménage). `clip-notes` : House Sync ne le lit pas.
- **Documents de clips** (`house_state`) : un document illisible n'est **jamais écrasé** (lecture : vide ; écriture : 500). Ceux qui sont bornés gardent les plus récents.
- **Noms** (`PUT /clips/:id/name`, `lib/clipNamesStore.ts`) : avec la clé de l'utilisateur, il gagne toujours ; avec la **clé de Claude**, c'est une proposition posée seulement si le clip n'a pas de nom ou si le nom vient de Claude (`by: "claude"`), jamais par-dessus celui de l'utilisateur (`stored` faux). Le document `clip-emojis` (ancien) n'est plus lu ni touché.
- **Repérés par Claude** (`lib/claudeClipsStore.ts`, document `claude-clips`) : `PUT /clips/:id/claude` marque un clip où le scan du mini PC (`../../../remote/scan/`) voit quelque chose, avec une catégorie (`person`, `animal`, `bird`, `cat`, `other`). Un clip repéré est **gardé** (House Sync ne l'efface jamais). Les anciennes entrées `animal` sont relues `cat` ou `bird` d'après leur note (`kindOfNote`, `lib/aiAlerts.ts`) à la lecture, sans réécriture en masse ; `decision` n'est plus écrite, seulement lisible.
- **Clips vides** (`lib/claudeEmptyClips.ts`, document `claude-empty-clips`) : `PUT /clips/:id/claude` avec `kind: "none"` quand le scan est **sûr** de ne rien voir, ou doute sur un clip orange ou vert (`../../../remote/README.md`). `stored` faux si l'interrupteur `emptyClips` est coupé, ou si le clip est sauvegardé ou déjà repéré. **L'API ne supprime rien** : House Sync supprime clip et événement au tour suivant (`../../../sync/src/CLAUDE.md`, « Clips où Claude ne voit rien »).
- **Clips regardés** (`lib/claudeCheckedStore.ts`, document `claude-checked`) : `PUT /clips/:id/checked`. `checked` d'un événement = regardé ou repéré **et** pas dit vide. La WebApp ne montre un clip qu'une fois regardé (`web/src/lib/clipShown.ts`). Un clip que le scan n'a pas pu lire n'est ni marqué ni journalisé.
- **Clips fusionnés** (`../../../motion/src/CLAUDE.md` § 4) : l'enregistreur réunit les clips qui se chevauchent, House Sync range les absorbés dans `merges`. L'API **calcule** `claude` et `checked` du survivant à partir de ses clips (`absorbedBy`, `claudeOf` de `services/eventsService.ts`), **sans réécrire** les documents : catégorie la plus importante (`KIND_IMPORTANCE` : humain > autre animal > oiseau > chat > autre) avec la note, le modèle et l'heure du clip gagnant ; `checked` ignore les clips dits vides. Aucun clip analysé : le survivant reste « pas regardé ».
- **Journal des analyses** (`lib/claudeScanLog.ts`, document `claude-scan-log`) : le corps facultatif de `PUT /clips/:id/checked` (`result`, `kind`, `note`, `model`) est rangé avec l'heure du serveur, une entrée par clip ; sans corps (ancien scan) : marqué regardé, rien de journalisé. **L'API n'écrit pas la table** : House Sync recopie le document dans `claude_scans` (`../../../sync/src/CLAUDE.md`, « Journal des analyses de Claude »).
- **Clé de Claude** (`CLAUDE_KEY`, `X-Claude-Key`, `middleware/claudeKey.ts`) : liste blanche de routes (scan des clips, `PUT /clips/:id/name`, service du chat `/ai/next` et `/ai/:id/...`, `POST /recaps`, `GET /recaps/feedback`, `GET /ai/automations`). Toute autre route avec elle : **403** ; mauvaise clé : 401 ; sans `CLAUDE_KEY`, l'en-tête est ignoré. Sans en-tête : la clé de la WebApp.

## Switch (PoE)

- Une caméra connue (`CAMERA_ORDER`) branchée sur aucun port listé (son switch n'est pas relié) est rendue **sans mesure** (`port` 0, `on` et `powered` = `streaming`) et ne se pilote pas (`POST /poe/:camera` la refuse). **Mangeoire** (carte ESP32, `FEEDER_URL`) : go2rtc n'a pas de flux permanent pour elle (pas d'enregistreur), son `streaming` vient d'un `GET` de sa page (répond en 2 s ou non) ; **le salon est éteint (`on` faux, sans interroger la carte) quand l'interrupteur de la détection d'intrusion est coupé** (`wanted`, 7e paramètre de `createPoeService`).
- **Deuxième switch** (facultatif) : `SWITCH2_*` (même format que `SWITCH_*`), ignoré sans le premier. Une caméra est pilotée par le switch où elle est listée (le premier si les deux) ; `GET /poe` les rassemble et la panne d'un switch fait échouer toute la liste.
- **Switch en https** (`SWITCH2_URL=https://…`, certificat auto-signé) : `SWITCH2_FINGERPRINT` (SHA-256). La connexion TLS est ouverte sans valider la chaîne, puis l'empreinte est comparée **avant d'envoyer quoi que ce soit** (identifiant, cookie) ; différente ou absente : la demande échoue. La requête est écrite à la main sur la connexion épinglée (le switch réinitialise une requête `node:http` sur une connexion TLS ouverte), réponse lue jusqu'à la fermeture, `chunked` décodé (`unchunk`). En http, le client garde `node:http`.
- Pas d'API officielle : le client imite la page web du firmware 1.0.1 (`logon.cgi`, `poe_port_config.cgi`, `logout.cgi`) ; un autre firmware peut casser. Le switch ne libère jamais ses sessions seul (`switchClient` réessaie `logout.cgi`). Après un refus de connexion, pas de nouvel essai pendant 1 min (risque de verrouillage du compte).
- Couper le PoE éteint la caméra ; l'enregistreur réessaie jusqu'au retour du courant.

## Zoom optique des caméras (`/cameras/<nom>/zoom`)

Fichiers : `lib/reolinkClient.ts`, `services/zoomService.ts`, `zoomPauseService.ts`, `zoomIdleService.ts`, `liveViewersService.ts`. Pour les RLC-811A (objectif motorisé).

- `CAMERA_ZOOMS="nom:n,..."` (n = numéro de `CAMERA<n>_*`, les mêmes variables que go2rtc, passées aussi au service `api` du compose) ; `none` le coupe (404). Après un changement : `docker compose up -d api`. L'API HTTP de la caméra (port 80) est à activer dans ses réglages réseau.
- `PUT` : position hors plage ramenée à la borne ; la réponse rend la position demandée **sans relire** (l'objectif met quelques secondes).
- **Pause des analyses** : tant que le zoom n'est pas au grand angle, l'enregistreur met en pause **toutes** les analyses de la caméra (`../../../motion/src/CLAUDE.md` § 5 bis). Pause tout de suite au zoom ; levée seulement après un délai (`GRACE_MS`) au retour au grand angle. Un tour périodique relit la vraie position (zoom changé depuis l'appli Reolink, redémarrage de `motion` ou de l'API). Enregistreur muet : le `PUT` répond quand même 200. État en mémoire ; sans `RECORDER_URL` : ni pause ni tour.
- **Retour à ×1 sans spectateur** : les directs MJPEG ouverts (`/stream`, `/lan/stream/:camera` ; pas `/frame` ni `/audio`) sont comptés ; une caméra zoomée sans direct depuis un délai est remise au grand angle. Le compte repart de zéro au redémarrage.
- **Secret** : le compte est dans l'adresse de l'appel. `ReolinkError` ne porte que des textes fixes (jamais l'adresse ni l'erreur de `fetch`) et la route ne journalise rien.

## Direct sur la télé (`/cast`)

Fichiers : `routes/cast.ts`, `services/castService.ts`, `lib/castClient.ts`, `lib/castHls.ts`, `lib/castMedia.ts`. Chromecast (Google Cast), lecteur standard (Default Media Receiver).

- **Config** : `CAST_HOST` (la télé) et `CAST_MEDIA_HOST` (le mini PC vu d'elle), deux adresses IPv4 ; `CAST_PORT` (8083, à changer aussi dans le compose). Absent : 503.
- **Une seule diffusion**, au plus 1 h ; un nouveau `POST` remplace. Les ordres passent un par un. **Ni pause ni volume** (demande de l'utilisateur).
- **Sans le son de la caméra** : go2rtc est appelé avec `video=h264` et ffmpeg ne prend que l'image (`-map 0:v`). La piste AAC des segments est **muette** : le lecteur de la télé refuse une vidéo sans piste son.
- **HLS fait par ffmpeg** (dans l'image de l'API) : `/api/stream.mp4` de go2rtc réencodé en H.264 Main 3.1, segments MPEG-TS de 2 s (6 gardés) dans un dossier temporaire supprimé à l'arrêt. La liste n'est servie qu'à 3 segments : démarrage de quelques secondes (la télé a 45 s pour répondre). Ni le MP4 continu ni le HLS de go2rtc (une seconde d'avance) : la télé reste en chargement.
- **Flux léger seulement** : le principal des caméras est en H.265, que ce Chromecast ne lit pas. L'image n'est pas tournée pour une caméra « portrait ».
- **Client Cast écrit à la main** (`castv2` n'est plus entretenu, n'est pas typé et amène une vieille version de protobufjs). La connexion reste ouverte pendant la diffusion (battement) : télé reprise par une autre application ou muette = jeton révoqué.
- La télé compte comme spectateur (`liveViewersService`) du lancement à la révocation du jeton : le zoom optique ne revient pas à ×1 pendant la diffusion.
- Port 8083 et jeton : `../../../docs/securite.md`. Rien n'est journalisé (jeton dans l'adresse), les erreurs portent des textes fixes.

## Alarmes de l'enceinte Google Home (`/alarms`)

Fichiers : `routes/alarms.ts`, `services/alarmService.ts`, `lib/alarmSounds.ts` ; le client Cast de la télé (`lib/castClient.ts`) et le serveur HTTP du port 8083 (`lib/castMedia.ts`) servent aussi à l'enceinte.

- **Pas une alarme native** : l'enceinte reçoit un son par le protocole Cast (lecteur standard), comme la télé reçoit une vidéo. Elle n'apparaît pas dans l'appli Google Home. Elle **sonne en boucle** (`loop` de `CastMedia` : le client relance le son à chaque fin) jusqu'à un ordre vocal « Ok Google, arrête » (le lecteur finit avec une autre raison que `FINISHED`), `DELETE /alarms/ring`, une autre alarme, ou `MAX_RING_MS` (30 min, sécurité). Rien ne sonne si l'API est arrêtée à l'heure : **pas de rattrapage**.
- **Config** : `ALARM_HOST` (l'enceinte, IPv4 réservée sur la box) avec `CAST_MEDIA_HOST` et `CAST_PORT` (8083) comme pour la télé, sans avoir besoin de `CAST_HOST`. Sans les deux : le planning se règle (`GET`/`PUT /alarms` marchent, `configured` est faux) mais `POST /alarms/ring` répond 503 et rien ne sonne.
- **Planning** : document `alarms` de `house_state`, `{slots}` (`« HH:00 »` ou `« HH:30 »`, heure de Paris → son 1 à 5 ; absent = coupé), le même chaque jour. `PUT /alarms {"slots": {"08:00": 2, "08:30": null}}` ne change que les créneaux donnés ; un créneau, un son ou un corps faux : 400, rien n'est écrit (48 créneaux au plus par appel). Un tour toutes les 20 s (`TICK_MS`), un créneau ne sonne qu'une fois par minute.
- **Sons** : cinq WAV 16 bits mono 44,1 kHz fabriqués par `lib/alarmSounds.ts` (Bip, Carillon, Sirène, Coucou, Intrusion ; 4 à 7 s ; la WebApp n'attribue aux créneaux que les quatre premiers, `SOUND_COUNT`, l'Intrusion ne sert qu'aux essais, `POST /alarms/ring {sound: 5}`), calculés à la première demande et gardés. Servis par `castMedia` en `/alarm/<n>.wav` **à l'adresse de l'enceinte seulement** (celle de la connexion TCP, comme pour la télé) ; ni jeton ni secret, la télé n'y a pas droit et l'enceinte n'a pas droit au HLS.
- **Volume au maximum** pendant le son (`volume: 1` de `CastMedia`) : le client lit l'état de l'enceinte (`GET_STATUS`), note son volume, lance le lecteur, envoie `SET_VOLUME` **une fois le lecteur lancé** (envoyé avant, l'enceinte répondait `LAUNCH_ERROR CAST_INIT_TIMEOUT`), puis **remet l'ancien volume** à la fin du son, à l'arrêt ou à la perte de connexion (s'il l'a lu). Le client Cast reste sans pause ni volume pour la télé.
- **Une alarme à la fois** : un nouvel essai ou un nouveau créneau remplace celui en cours ; `ringing` (dans `GET /alarms`) est le son qui joue. Le lancement attend 15 s au plus l'enceinte (`timeoutMs`), pour qu'une page ne reste pas bloquée.
- Erreurs : 503 sans service ou sans enceinte (essai), 502 `speaker unreachable` si elle ne répond pas (texte fixe, jamais son adresse), 400 pour un corps faux.

## Pont Hue

- **Allumer en « Lumineux »** : les boutons ON de la WebApp (zones, lampes, plan, vue 3D ; `BRIGHT_ON` de `@house/ui`) envoient `{on: true, bri: 254, ct: 367}` : pleine luminosité et le blanc de la scène « Lumineux » de l'appli Hue (367 mireds), pour qu'une lampe restée en couleur ou en veilleuse revienne à un blanc clair. `PUT /hue/lights|rooms/:id` accepte `ct` (153 à 500). Les remises d'état (absence, intrusion) n'envoient jamais `ct` de cette façon : elles rendent la couleur d'avant.

Automatisations et journal : `../../../docs/hue.md` (le journal est tenu par House Sync). Chaque ordre de lampe, de pièce ou d'extinction en douceur est annoncé à House Sync juste avant d'aller au pont (`note` de `createHueService`, `POST /api/journal/lights` `{target}` par `lib/journalClient.ts`) pour que le journal le classe en `app` ; envoi sans attente, une erreur ne gêne jamais l'ordre.

- **Couper une règle de détecteur** (`PUT /hue/automations/<id>`) : le pont refuse `enabled: false` (« The instance doesn't support triggers. »). L'API met toutes ses tranches sur « ne rien faire » et garde les vraies dans le document `hue-paused-rules` (`lib/pausedRulesStore.ts`), remises au rallumage. `GET /hue/automations` la montre coupée avec ses vraies tranches ; une action remise dans l'appli Hue la rend de nouveau active.
- `watts` est **estimé** (`lib/hueWatts.ts`). `/hue/automations` : API v2, certificat non vérifié (équipement du réseau). 503 sans `HUE_BRIDGE_IP` et `HUE_APP_KEY`.
- **Extinction en douceur** (`/hue/lights/<id>/fade`) : transition du pont plus **minuteur du pont** (`house-fade-<id>`) qui éteint puis rend la luminosité d'avant (gardée dans sa description, `bri=<n>`) ; l'API peut s'arrêter.

- **Température du dehors** (`outsideTemp` de `GET /ac`) : mesurée par le groupe extérieur, relayée par chaque unité (trame 0x03, octet 5) ; House Sync la range dans `temperature_log.clim_exterieur`, la vue 3D l'affiche au-dessus du groupe extérieur.

## Prise du chauffage (Tapo P110, ou Kasa HS100)

- `PLUG_HOST` (absent : 503), fixe (réservée sur la box), sans recherche réseau. `PLUG_TYPE=tapo` avec `TAPO_EMAIL` et `TAPO_PASSWORD` : Tapo P110 (`createTapoPlugClient` de `lib/tapoClient.ts`, en service depuis le 7 déc 2026 : commandée **et mesurée**, `watts` dans `GET /plug`) ; sinon l'ancienne Kasa HS100 (`lib/kasaClient.ts`, sans mesure). Les deux ont la même forme (`PlugClient` de `services/plugService.ts`).
- **Minuteur Tapo** : l'extinction automatique de la prise (`set_auto_off_config`, minutes entières, la durée demandée arrondie au-dessus). `startTimer` éteint, règle, rallume puis vérifie que le décompte tourne (sinon rééteint). Le réglage reste dans la prise : allumée à la main ensuite, elle s'éteint au bout de la dernière durée.
- **Allumer sans durée est refusé (400)** : jamais allumée sans fin. La durée est le **minuteur de la prise** (extinction automatique Tapo, `count_down` Kasa), pas de l'API : l'extinction a lieu même si l'API tombe. Si le minuteur ne se programme pas, la prise est rééteinte. Allumer ou éteindre pour de bon annule le minuteur.
- **« Éteindre au mouvement »** (`offOnMotion`, `services/plugService.ts`) : lit le détecteur `PLUG_MOTION_SENSOR` et éteint au premier **front montant** (un mouvement déjà en cours à l'armement ne compte pas), puis l'option s'efface ; état dans le document `plug-guard` (survit au redémarrage) ; dépend de l'API et du pont, contrairement au minuteur. `plug.disarm()` l'efface (appelé quand `motionGuard` est coupé).
- Un mouvement qui coupe un chauffage de la règle (`origin: 'auto'` dans `plug-guard`) désactive aussi la règle (`onAutoCut`) ; un allumage manuel coupé ne touche pas à la règle.

## Prise Tapo P110 du frigo (`/fridge`)

- `FRIDGE_HOST` (même compte `TAPO_*`) : mêmes champs et mêmes codes que `/rack`. Mesure ; **`PUT /fridge {on}`** allume ou éteint la prise (bouton « Frigo » du groupe Vacances de l'onglet Automatisations, demandé par l'utilisateur le 12 décembre 2026 pour les vacances ; `createTapoSwitchClient`, rend la mesure après le changement). **Jamais depuis une automatisation** (le mode vacances n'y touche pas) : éteinte, le frigo ne refroidit plus.

## Prise Tapo P110 du bureau (`/desk`)

- `DESK_HOST` (même compte `TAPO_*`) : PC fixe, deux écrans, deux ESP32. Mêmes champs et mêmes codes que `/rack`. **Lecture seule**, aucun ordre à ajouter.

## Prise Tapo P110 de la machine à laver (`/washer`)

- `WASHER_HOST` (même compte `TAPO_*`). Mêmes champs et mêmes codes que `/rack`. **Lecture seule**, aucun ordre à ajouter.

## Prise Tapo P110 de la baie réseau (`/rack`)

- Elle alimente le mini PC, les deux switchs, la box et le pont Hue : **lecture seule**. `lib/tapoClient.ts` n'a **aucun ordre** marche / arrêt et il ne faut pas en ajouter (l'éteindre couperait toute la pile, sans moyen de la rallumer à distance).
- `GET /rack` : `watts`, `todayWh`, `monthWh`, `on`, `rssi`, `model`. Sans `TAPO_HOST`, `TAPO_EMAIL`, `TAPO_PASSWORD` : 503 ; prise muette : 502.
- Protocole local KLAP (port 80, firmware 1.4) : session dérivée du compte Tapo (jamais journalisé ni rendu), gardée et rouverte une fois si la prise la refuse ; une lecture à la fois. **L'appli Tapo doit avoir « compatibilité tierce » activée** (Moi → Tapo Lab), sinon `handshake1` répond 403.
- House Sync la lit chaque minute pour l'arbre de consommation (`../../../sync/src/CLAUDE.md`, « Énergie »).

## Projecteur des caméras (`/spotlights`)

Fichiers : `routes/spotlight.ts`, `services/spotlightService.ts`, `lib/reolinkClient.ts` (`getSpotlight`, `setSpotlight` : `GetWhiteLed` / `SetWhiteLed` de l'API HTTP de la caméra, port 80 à activer sur elle, même compte que go2rtc).

- Derrière la clé. Corps faux : 400 ; caméra sans projecteur : 404 ; caméra muette : 502, sans le détail (le compte est dans l’adresse appelée).
- `CAMERA_SPOTLIGHTS` (défaut `pommier:7,potager:5`, écriture de `CAMERA_ZOOMS`). `GET /spotlights` : `[{camera, on}]`, `on` null si la caméra ne répond pas ; `PUT /spotlights/<caméra>` `{on}`. Seul l'état manuel est commandé : mode automatique et luminosité restent ceux de l'appli de la caméra.
- Commandé depuis l'onglet Lumière de la WebApp ; la vue 3D ne fait que le montrer.

## Chauffage automatique

Fichiers : `services/heatingService.ts`, `lib/heatingSettings.ts`, `heatingLog.ts`, `heatingCost.ts`, `sun.ts`.

- **Règle** : un tour par minute ; `plug.startTimer(minutes, motionGuard)` quand règle activée, température de la volière sous le seuil (de jour comme de nuit), prise éteinte, et délai écoulé depuis le **début** de la dernière activation du journal (toute origine). C'est le minuteur de la prise qui éteint. Un geste direct sur la prise (bouton, appli Kasa) n'est ni vu ni noté. `night` du statut (soleil pour `HOUSE_LATITUDE` / `HOUSE_LONGITUDE`) n'est qu'une information.
- **Mode bêta « maintien »** (`beta` des réglages, coupé par défaut) : mêmes conditions (règle activée, sous le seuil, prise éteinte), mais la durée vaut `betaMinutes` (1 min par demi-degré sous le seuil, de 1 à 5 min) et le délai depuis le début de la dernière activation vaut `BETA_GAP_SECONDS` (6 min) ; `minutes` et `cooldownMinutes` ne servent pas tant qu'il est actif.
- **Température** : détecteur Hue `PLUG_TEMPERATURE_SENSOR` (défaut : le nom de `PLUG_MOTION_SENSOR`). Inconnue ou pont injoignable : pas de chauffage. Sans `HUE_*`, la règle ne tourne pas.
- `PUT /plug/heating` : une valeur absente garde l'ancienne. Tarifs et puissance ne sont **pas** des réglages (ignorés). Document `heating` (absent ou abîmé = défauts).
- **Journal** `heating_log` : une ligne par activation commandée par notre système, envoyée à House Sync (`POST /api/journal/heating`, `lib/journalClient.ts`) à chaque `startTimer` réussi ; une erreur d'envoi ne gêne jamais la prise. Seul House Sync écrit la base (`../../../sync/src/CLAUDE.md`) ; l'API relit la table.
- **Coût** : calculé **à l'activation** et figé (un tarif changé ne modifie pas le passé) ; anciennes lignes : `cost: null`. Les constantes de `lib/heatingSettings.ts` sont **recopiées dans `sync/src/cameraEnergy.ts` : à tenir d'accord**.

## Chat de Claude et récaps (`/ai`, `/recaps`)

Fichiers : `routes/ai.ts`, `routes/recaps.ts`, `lib/aiChatStore.ts`, `lib/recapStore.ts`, `lib/aiAlerts.ts`. Le chat de la WebApp discute avec le Claude du mini PC (`claude -p`, lecture seule, hors Docker : `../../../remote/README.md`). L'API écrit les documents `ai-chat` et `ai-recaps` pour l'utilisateur et pour ce service ; d'elle-même, elle n'ajoute au chat que les alertes des caméras et les messages de la maison (départs et retours, appareil WiFi bloqué, ouverture pendant une absence).

- **Une seule conversation, une seule question ouverte à la fois** (409 sinon). `progress` n'est gardé qu'en mémoire. 409 du service : la question n'est plus ouverte (annulée), il arrête Claude.
- **Alertes des caméras** : après chaque `PUT /clips/:id/claude`, un clip `person`, `animal` ou `other` ajoute un message de Claude ; **pas d'alerte pour un humain quand la maison est « présent »** (ni « Je pars » ni mode vacances, `isHouseholdClip`, jugé au moment du marquage : ni un clip d'avant le départ, ni un clip d'absence marqué après le retour) ; **pas d'alerte** pour `cat` ni `bird` (y compris un ancien `animal` dont la note le dit). Une alerte ratée est avalée : le clip reste repéré. Coupée par l'interrupteur `alerts`.
- **Récaps** : même sorte et même période : remplace l'ancien ; un point au texte identique garde sa note. `focus` est la **mémoire de Claude**, réécrite à chaque récap (absente : l'ancienne est gardée).

## Automatisations (onglet de la WebApp)

Fichiers : `routes/automations.ts`, `services/acScheduleService.ts`, `services/acOutdoorService.ts`, `lib/claudeAutomations.ts`. Chaque automatisation garde ses réglages, l'onglet ne fait qu'activer ou couper.

- **Clims programmées** (document `ac-schedule`) : une minute manquée (API arrêtée) n'est pas rattrapée. Remplace les minuteurs systemd `house-ac-on|off` du mini PC (retirés).
- **Clim du salon selon le dehors** (`/ac/outdoor-rule`, document `ac-outdoor` `{enabled, step}`, activée par défaut ; paliers et ordres : `STEP_PATCHES` de `services/acOutdoorService.ts`, recopiés en phrases dans `OUTDOOR_STEPS` de la WebApp). Le dehors est celui de la première unité qui répond et le donne (comme `clim_exterieur`). Un tour toutes les 3 min ; un ordre **seulement au changement de palier** (hystérésis 0,5 °C), `step` gardé dans le document pour ne pas écraser un réglage manuel après un redémarrage ; **l'API écrit donc ce document d'elle-même**. Module muet : rien n'est noté, réessayé au tour suivant. Base pas prête : aucun ordre. Dehors inconnu : rien. Journal : la console (`clim selon le dehors : …`). 503 sans unité `salon` dans `AC_UNITS`.
- **Absence** (`services/absenceService.ts`, `GET / PUT /absence {away}`, document `absence` `{away, since, saved}`) : « Je pars » (`away: true`) garde dans `saved` les lumières Hue et les clims allumées puis les éteint (`setLight`, `update power false`) ; « Je reviens » les remet (lumières allumées, clims rallumées avec leur dernier mode) ; sans changement d'état, rien. Jamais la volière (`isAviary`). Ne règle aucune automatisation (mode vacances). `failed` : ordres sans réponse. Chaque départ et retour (bouton ou voiture) ajoute un message au chat (`absenceMessage`, `app.ts`) ; une conversation illisible ne gêne rien.
- **Départ en voiture** (`services/carAbsenceService.ts`, `lib/driveway.ts`, `GET / PUT /absence/car {enabled}`, document `car-absence`, coupé par défaut) : active **Je pars** (jamais « Je reviens », voulu : le retour est un geste) d'après la caméra `portail`. **Pas d'IA ni de quota Claude** (le scan tourne chez l'utilisateur `claude`, hors Docker, et ne dit pas le sens d'une voiture) : toutes les 20 s, une image du direct (`live.frame`) est découpée par ffmpeg (zone pavée de l'allée, 44 x 22 gris) et sa corrélation de Pearson avec l'**allée vide** (`EMPTY_DRIVEWAY_SEED`, image du 6 décembre 2026) et avec la **voiture garée** (apprise) donne l'état : garée sous 0,25 (mesures sur les clips : 0,03 à 0,2), partie au-dessus de 0,45 (0,5 à 1,0) ou plus semblable à la voiture (< 0,2) ; entre les deux rien ne change. 3 relevés de suite pour changer d'état ; premier état appris sans rien commander ; références renouvelées toutes les 10 min quand rien ne bouge. Départ seulement si l'absence est « présent ». La rue (haut de l'image) n'est pas dans la zone : les voitures de passage ne comptent pas. Image absente, noire ou illisible : relevé sauté. `parked` de `GET` : null tant qu'aucun état n'est appris.
- **Intrusion** (`services/intrusionService.ts`, `GET / PUT /intrusion {active}`, bouton de Home) : geste manuel, **sauf deux exceptions voulues par l'utilisateur** : une porte ou une fenêtre ouverte pendant une absence (`../../CLAUDE.md`, « Détecteurs d'ouverture ») ; un mouvement de la caméra `salon` lance l'intrusion quand l'interrupteur « détection d'intrusion » est activé (`GET / PUT /intrusion/detection {enabled, siren?}`, document `motion-intrusion` `{enabled, siren}`, coupé par défaut ; `siren` faux (« Muet » de la WebApp) : tout sauf l'alarme sur l'enceinte ; vrai par défaut, gardé quand il n'est pas envoyé ; groupe Absence de l'onglet Automatisations ; **« Je pars » ou le mode vacances l'activent, et il se coupe quand les deux sont coupés** : `onChange` d'`absenceService` et de `vacationService`, `syncDetection` d'`app.ts`), dès que House Sync le note (`services/motionIntrusionService.ts`, `routes/motionIntrusion.ts`, un tour toutes les 2 s sur la table `feeder_motion` ; **le mouvement doit durer au moins 3 s** (House Sync met `ended_at` à jour chaque seconde, `CONFIRM_SECONDS`) ; **repos de 10 min** après une intrusion (`COOLDOWN_SECONDS`, il court pendant l'intrusion et après son arrêt : un mouvement pendant ce temps est ignoré et journalisé) ; le suivi se fait sur `started_at` (pas sur un numéro de ligne) ; les mouvements déjà notés au démarrage ne comptent pas ; une intrusion en cours n'est pas relancée). Actif : fait sonner l'alarme d'intrusion (son 5) en boucle sur l'enceinte Google Home et **allume à fond** (un ordre par lampe, tous envoyés ensemble, sans fondu) toutes les lampes **joignables** du pont **sauf la volière** (lampe ou pièce nommée « perruche » ou « volière », `isAviary`) : les lampes en couleur (`type` « Extended color light ») en **rouge** (teinte 0, saturation 254), les autres en blanc « Lumineux » (367 mireds). **Pas de clignotement** : essayé (groupe temporaire du pont, ordres toutes les 0,15 s) mais le pont ne tient pas la cadence, les ordres s'empilent, le rythme devient irrégulier et l'arrêt attendait 20 à 30 s derrière eux. **Un seul projecteur de caméra : celui du `pommier`** (`INTRUSION_SPOTLIGHTS`, demande de l'utilisateur), allumé en même temps que les lampes **seulement s'il était éteint** et éteint à l'arrêt ; jamais les autres (celui du potager reste tel quel). **L'alarme et les lampes partent indépendamment** : l'enceinte (une Google Home débranchée met longtemps à répondre) n'est pas attendue, `alarm` de la réponse vaut null tant qu'elle n'a pas répondu. **L'arrêt n'attend pas non plus l'enceinte** : `alarmService.stop` n'est pas dans la file des ordres de l'enceinte, il coupe tout de suite (`ring` coupe sa session s'il n'est plus en cours une fois lancé) ; l'arrêt répond tout de suite, la remise des lampes (toutes ensemble) se fait en tâche de fond et un nouveau départ l'attend. **Fond rouge** : le départ écrit le document `intrusion-alert` `{since}` (`GET /intrusion/alert`) ; la WebApp et House Sync colorent leur fond en rouge tant que `since` n'est pas null, House Sync le remet à zéro (réglages). L'arrêt (second appui) ou 20 minutes plus tard : alarme coupée, chaque lampe remise comme avant (allumée ou éteinte, luminosité, blanc ou couleur). L'état d'avant (lampes, projecteur) est gardé dans `intrusion-alert` (`restore`) : au démarrage, `recover()` remet tout si l'API a redémarré en pleine intrusion.
- **Anti-voleur** (`services/antiTheftService.ts`, `GET / PUT /anti-theft {enabled}`, document `anti-theft`, coupé par défaut ; `services/vacationLightsService.ts`) : **indépendant du mode vacances**. Activé, un tour par minute pilote des pièces du pont Hue trouvées par leur nom : 1 h après le coucher du soleil la cuisine 2 h, puis la salle de bain 1 h ; le matin la salle de bain de 1 h avant le lever jusqu'au lever (`PRESENCE_SLOTS`). Un ordre seulement au changement d'état ; à la coupure, les pièces allumées par la simulation sont éteintes au tour suivant ; un ordre raté est retenté. Jamais la volière.
- **Mode vacances** (`services/vacationService.ts`, `GET / PUT /vacation {enabled}`, document `vacation` `{enabled, since, saved}`) : un interrupteur qui **règle** les autres automatisations, sans commander d'appareil. Activer : garde d'abord dans `saved` ce qui était activé, puis coupe les alarmes de l'enceinte (tous les créneaux actifs, gardés puis remis à la sortie), les clims programmées, la clim du salon selon le dehors, les règles du pont Hue (`setAutomation`) et les deux options de chaque volet automatique. Couper : ne rallume que ce qui était activé (alarmes comprises). **Tout ce qui cite la volière ou les perruches (`isAviary`, nom ou phrases de la règle) n'est jamais touché**, y compris une règle commune qui la citerait. `failed` : règles du pont sans réponse. Fichiers : `routes/automations.ts`, `services/vacationService.ts`.
- **Night club** (`services/nightClubService.ts`, `GET / PUT /nightclub {enabled}`) : la lampe « Entrée dehors » en rose quand elle est allumée ; l'état est le témoin virtuel `night club` du pont, rien dans la base ; témoin absent : 503. **Entrée** (`services/entranceService.ts`, sans route) : extinction au bout de 10 min des lampes de dehors et du sas, projecteur du `pommier` la nuit. Détail des deux : `../../../docs/hue.md`, « Entrée : dehors, sas et night club ».
- **Claude** (`claude-automations`, activés par défaut, manquant ou abîmé : activé) : `GET /ai/automations` aussi avec la clé de Claude. `emptyClips` faux : le scan continue mais `kind: "none"` ne range rien ; un clip dit vide pendant la coupure n'est pas rattrapé.

## Zones, repères, câbles

Documents `zones`, `markers`, `cables` de `house_state` (`lib/cablesStore.ts` ; câbles dessinés dans le mode édition de la vue 3D de Home). `zones` est lu par House Sync, qui le donne à l'enregistreur. Bornes dans les stores.

## Clip à la main (`routes/record.ts`)

`/record/<caméra>` relaie l'enregistreur (`RECORDER_URL`). Au `POST`, l'API **ajoute le clip aux clips sauvegardés** : un clip voulu n'est jamais effacé.

## Climatisations Mitsubishi (`/ac`)

Fichiers : `services/acService.ts`, `lib/mitsubishiClient.ts`.

- Module Wi-Fi MAC-577IF-E, API **locale** : XML chiffré AES-128-CBC (clé par défaut d'un module non enregistré), trames CN105. Le module refuse `fetch` (403) : le client passe par `node:http`, une file par module. Réserver l'adresse de chaque module dans la Freebox.
- `POST /ac/<id>` rend l'état avec le changement, **sans relire** (le module met 2 à 3 s).
- **Consommation** (`watts`, `energyKwh` de `GET /ac`, trame 0x06) : un seul groupe extérieur pour les trois unités. Le module de la **chambre Matou** donne la puissance du **groupe entier**, même quand cette unité est éteinte ; salon et chambre invité ne donnent que leur ventilateur intérieur (1 à 20 W). Essai piloté du 7 décembre 2026 ; échelle en watts **confirmée au Linky** le même jour, mais le module **surestime d'environ 30 %** (rapport Linky / module de 0,78, 0,78 puis 0,76 sur trois mesures entre 300 et 550 W ; House Sync en tire un coût « estimé » à l'affichage). **Valeur gardée brute, sans facteur** (choix de l'utilisateur) : à revoir avec une mesure à forte puissance. Elle redescend lentement après l'arrêt (4 min). House Sync en tire la table `ac_energy` (`../../../sync/src/acEnergy.ts`).
- Autres octets vus, non lus : trame 0x03 octet 5 (température extérieure), octets 11 à 13 (minutes de marche du compresseur) ; trame 0x06 octet 4 (compresseur en marche).

## Freebox (`/box`)

Fichiers : `lib/freebox.ts`, `services/boxService.ts`, `routes/box.ts`. API locale v16 (HTTP).

- `FREEBOX_APP_TOKEN` : **secret**, jamais dans une réponse ni un log ; absent : 200 avec `configured: false`.
- **Prise du chauffage** (`PLUG_HOST`) : derrière le répéteur WiFi, qui la présente avec sa propre MAC, elle n'est pas un appareil pour la box. `GET /box` l'ajoute à `devices` (`mac` vide, `home` vrai, signal = son `rssi` ; `active` faux si elle ne répond pas), sauf si la box liste elle-même une prise à cette adresse. Ni `/box/known` ni House Sync ne la voient.
- Une lecture de signal WiFi ratée ne fait jamais tomber `GET /box`. `PUT /box/wifi` demande le droit `settings` de l'application.

## Invités de la box (`/box/guests`, `/box/known`)

**House Sync surveille la box** (`sync/src/boxWatcher.ts`) et range ce qu'il voit dans `box_known` (la maison), `box_guests` (invités), `box_connections`. **L'API les lit** (`repositories/boxRepository.ts`) et n'y écrit que pour une action de l'utilisateur. Lecture de la Freebox en GET seulement, sauf l'exclusion d'un invité.

- **La maison** : photo des appareils actifs au tout premier tour de Sync (table vide), jamais réécrite ensuite. Les anciens `box-known.json` et `box-guests.json` ne sont plus lus.
- **Invité** = tout appareil dont la MAC n'est pas dans la maison ; il reste dans `box_guests` **même hors ligne** jusqu'à son ajout à la maison.
- **Compromis** : l'état précédent n'est gardé qu'en mémoire de Sync : la première lecture après un démarrage ne note rien, une connexion pendant un redémarrage n'est pas notée ; une lecture qui échoue ne change rien (pas de fausse déconnexion).
- `PUT /box/known` (action de l'utilisateur) : ajoute à la maison, retire de `box_guests` et **efface ses lignes de `box_connections`** ; la box n'est pas touchée.
- `PUT /box/guests/<mac>/exclude` : **seule écriture de la box de ce bloc**, par le filtrage MAC **du WiFi** (un appareil câblé n'est pas touché). Exclure : passe le mode de filtrage de `disabled` à `blacklist` si besoin, puis ajoute la MAC ; mode `whitelist` : **409**, box intacte. Réadmettre : supprime les entrées liste noire de la MAC, sans remettre le mode à `disabled`. Refus (400) pour une MAC de la maison (mini PC et box compris).

- **Bloquer les nouveaux appareils** (`services/wifiGuardService.ts`, `GET` / `PUT /box/guest-only`, document `wifi-guard` `{enabled, allowed}`, coupé par défaut) : toutes les 5 s, exclut sans limite de durée toute station WiFi notée dans `box_guests`, absente de `box_known` et de `allowed`, quel que soit le mot de passe. `PUT /box/guests/<mac>/exclude` tient `allowed` : réadmettre ajoute, exclure retire. Liste de la maison vide : rien. Chaque appareil exclu ajoute un message au chat (`wifiBlockedMessage`).

## Volets roulants (`/shutters`)

Somfy RTS via ESP32 + CC1101 (firmware ESPSomfy-RTS). **Simulation tant que `SHUTTERS_ESP_URL` est absent.**

- Le RTS ne dit pas où est le volet : le dernier ordre vient du journal au démarrage.
- Configuration : `SHUTTERS="1:Salon:19,..."` (numéro dans le firmware = identifiant, nom, temps de fermeture facultatif : sans lui, pas de bouton « moitié ») et `SHUTTERS_ESP_URL`.
- **Fermer à moitié** (`POST /shutters/<id>/half`) : le RTS est à sens unique, c'est le **temps** qui fait la moitié (monter, attendre, descendre, attendre la moitié, `stop`). Le premier ordre part avant la réponse, la suite tourne en tâche de fond (`closeHalf`, `services/shuttersService.ts`) ; **tout autre ordre au même volet l'annule** ; un redémarrage de l'API perd la suite.
- **Action automatique** (`services/shuttersAutoService.ts`, document `shutters-auto`, désactivée par défaut) : ouvrir au lever, fermer au coucher, par volet, pour `SHUTTERS_AUTO`. Les volets partent décalés (`STAGGER_SECONDS` × rang) pour ne pas tous partir d'un coup. Un lever manqué (API arrêtée) est joué s'il est récent ; **activer après un lever ne l'ouvre pas**. Ancien document à case unique `enabled` : vaut pour les deux options.
- **Pilote** (`lib/shutterDriver.ts`) : simulation ou ESPSomfy (`PUT /shadeCommand`, sans authentification, `stop` envoyé comme `my`).
- **Volets à servos** (`lib/servoDriver.ts`, `lib/servoConfig.ts`) : les volets de `SHUTTERS_SERVO` n'utilisent pas l'ESP32 Somfy mais un second ESP32 (mDNS `servo-page.local`) dont des servos MF90 sur un PCA9685 appuient sur les touches des télécommandes murales Nice. Le premier `/set` part avant la réponse (502 s'il échoue), la suite est en tâche de fond ; **tout nouvel ordre au même volet l'annule** ; le servo est **relâché** à la fin (`/off`, plus d'impulsion : ni ronronnement ni effort sur le bois). Réglages par volet : document `servos` de `house_state`, écrit par House Sync (`sync/src/CLAUDE.md`), relu **à chaque ordre** ; volet sans réglage : 502. `mock` de `GET /shutters` n'est vrai que si aucun volet n'est à servos.
- **Journal** `shutter_log` : envoyé par l'API à House Sync (`POST /api/journal/shutters`), qui le range ; l'API relit la table au démarrage.
