# sync/src – le tour de polling et les réglages

Vue d'ensemble, page, découpe, tests : `../CLAUDE.md`. Les constantes et durées sont dans le code (`config.ts`, `poll.ts`, `settings.ts`) ; ici, seulement les règles et pièges.

## Le tour (`poll.ts`)

1. **Enregistreurs** (`RECORDER_URLS`) : un enregistreur muet est signalé sans bloquer les autres ; une caméra qui ne répond pas est sautée (PoE coupé ne fige pas le tour). Copie en `.part` renommé à la fin ; un clip qui échoue est retenté.
2. **Événements terminés** : le clip n'est copié qu'un peu après la fin de l'événement (`clip_path` NULL entre-temps, retenté pendant la garde de l'enregistreur). Copie légère H.264 puis son : retentées tant que l'enregistreur garde le clip ; un 404 du son n'est plus redemandé jusqu'au redémarrage.
3. **Événements en cours** : insérés sans fin ni clip pour la frise, complétés à la fin, effacés si l'enregistreur répond 404.
4. **Étiquettes** (`syncLabels`) : calculées par l'enregistreur après la fin (`../../motion/src/CLAUDE.md` § 10) ; Sync met à jour `events.label` (et redemande les contours) et pose `events.labelled_at` **une seule fois**. L'API en tire `labelled`, que le scan de Claude attend.
5. **Fusions** (`syncMerges`, `../../motion/src/CLAUDE.md` § 4) : à chaque tour Sync (1) envoie `PUT /api/merge-guard` `{saved, gone}` (clips sauvegardés et supprimés comme vides) ; **une liste illisible : rien n'est envoyé** (l'enregistreur finit par ne plus rien fusionner) ; (2) inscrit chaque **absorbé** dans `merges`, le retire de `events`, efface ses fichiers, et redemande clip et copies du **survivant**. **Sans perte** : un absorbé n'est retiré que si le survivant est dans la base (supprimé comme vide : les absorbés restent tels quels) et que ni l'un ni l'autre n'est sauvegardé. La catégorie de Claude du survivant n'est **pas écrite ici** : l'API la calcule depuis `merges` (`../../api/src/routes/CLAUDE.md`).
6. **Réglages** (`control.ts`), box (`boxWatcher.ts`), ménage quotidien, journal des analyses (`scanLog.sync`), clips vides (`purgeEmptyClips`) : sections plus bas.
7. **Images** (minuteur d'1 s, `snapshots.ts`) : une cadence **unique** pour toutes les caméras (`SNAPSHOT_INTERVAL_SECONDS`, plus rapide en mode actif) ; **pas de réglage par caméra** (un `snapshot_seconds` reçu au `PUT` est ignoré ; colonnes `snapshot_seconds` et `link_mode` supprimées de la base au démarrage, `dropColumn`).

**Code permanent des images** (`snapshots.code`, `snapshotCodes.ts`) : lettre de la caméra puis numéro en lettres (`aa`, `bz`). Compteur `snapshot_seq_<caméra>` qui **ne fait que monter** : un code n'est jamais réutilisé. Aucun fichier renommé.

Le mouvement du salon : `ended_at` suit le mouvement chaque seconde (il vaut `started_at` à l'ouverture) ; l'API ne réagit qu'à un mouvement d'au moins 3 s.

## Fond rouge d'une intrusion (`intrusionAlert.ts`)

Le document `intrusion-alert` `{since}` de `house_state` : **House API l'écrit** au départ d'une intrusion (`api/src/services/intrusionService.ts`), **House Sync le lit** pour sa page (`GET /api/intrusion-alert`) et **le remet à zéro** (`POST /api/intrusion-alert/reset`, bouton des réglages : action de l'utilisateur). La WebApp le relit par `GET /intrusion/alert`. Les deux pages posent l'attribut `data-intrusion` sur `<html>` tant que `since` n'est pas null : `ui/src/tokens.css` passe alors `--bg` au rouge.

## Caméra du salon (`feederCamera.ts`)

Caméra `salon` : carte ESP32-S3 (`../../camera-salon/`, ancienne carte du projet de mangeoire), **sans enregistreur** : ni segments, ni clips, ni analyse de Claude. `FEEDER_URL` (compose, `http://192.168.1.31` par défaut, vide : désactivée) ; flux `salon_*` dans `go2rtc/go2rtc.yaml`.

- **Inscription** : au démarrage, une ligne dans `last_images` (`/api/frame.jpeg?src=salon_sub` de go2rtc) et `live_streams` : la caméra apparaît dans `/direct`, `/image` et la page de réglages. `poll.ts` et `control.ts` ne la voient pas (ils ne parcourent que les caméras de l'enregistreur) : rien n'est poussé vers `motion`.
- **Photos** : une `GET <carte>/capture` toutes les 5 s (`SNAPSHOT_SECONDS`, fixe, pas les 10 s des autres caméras) dans `snapshots/salon/` et la table `snapshots` (ménage commun).
- **Lampes et volets** : un changement de lampe (`hue_events`, ressource `light`) ou un ordre à un volet (`shutter_log`) coupe le comptage du mouvement pendant 10 s (lampe) ou 40 s (volet) : la lumière ou le volet change l'image sans que rien ne bouge (`disturbed`, `LIGHT_PAUSE_SECONDS`, `SHUTTER_PAUSE_SECONDS`). La carte reste interrogée pendant la pause, pour que la comparaison reparte de l'image d'avant. Cela évite aussi qu'une intrusion (lampes allumées puis remises) se relance seule.
- **Mouvement** : chaque seconde, **seulement si l'interrupteur « Détection d'intrusion » est activé** (document `motion-intrusion` `{enabled}` de `house_state`, écrit par l'API ; « Je pars » et le mode vacances l'activent). **Coupé : ni mesure, ni photo, aucun appel à la carte, mouvement en cours fermé, et l'API éteint le direct** (`wanted` de `poeService`, la caméra apparaît « éteinte »). `GET <carte>/diff?px=25` rend la part de l'image changée ; au-dessus du seuil de `motion_sensitivity` de la caméra (`THRESHOLDS` : 1 → 12 %, 2 → 6 %, 3 → 3 %, 4 → 1,5 %, 5 → 0,6 %), un mouvement commence, il finit après 5 s calmes. Une ligne par mouvement dans `feeder_motion` (`camera`, `started_at`, `ended_at`, `peak`) ; carte muette : rien n'est ouvert ni fermé, une ligne de journal par panne ; mouvement en cours fermé quand la maison n'est plus vide.
- Les réglages de clips, pluie, yeux… de la page ne servent pas pour cette caméra ; seule la sensibilité compte.

## Réglages par caméra (table `settings`)

`GET`/`PUT /api/settings` `{camera, …}` (champs : `settings.ts`). Interface : `../web/src/components/SettingsSection/CLAUDE.md`. `control.ts` renvoie à l'enregistreur le réglage à chaque changement **et chaque minute** (il l'oublie s'il redémarre) : détection, sensibilité, durée minimale, zone, feuillage, pluie (`streak_*`), yeux.

- **Clips** `clips_mode` : `always`, `night` (de 30 min avant le coucher à 30 min après le lever : `sun.ts`, **copie de `api/src/lib/sun.ts`**) ou `off`. Hors clips gardés, `copyClip` ne copie rien et la **détection est coupée** (économise le décodage). Ce réglage n'efface rien. La copie d'un clip que l'enregistreur a déjà fait ignore le mode pluie/brouillard/vent du moment (`keepsClip(…, false)`) : la pluie venue après ne doit pas laisser « Pas de clip ».
- **Clip à la main** (`manual`) : toujours copié, sauvegardé d'office par l'API.
- **Zone** : lit le document `zones` de `house_state` (écrit par l'API). Dossier non monté ou fichier abîmé : rien n'est envoyé.
- **Directs** `live_fps` / `light_fps` (+ `*_mobile`) : changés à chaud par `PATCH /api/streams` de go2rtc (modèle dans `go2rtc/go2rtc.yaml`), revérifiés chaque minute (go2rtc qui redémarre revient à sa cadence par défaut). **Caméra `upright`** (flux portrait 2160 x 3840) : les sources 4K reçoivent en plus `#height=2040` (le tuyau RTP/JPEG interne de go2rtc ne porte pas plus de 2040 points : l'image sortait rognée) ; la source est reprise si la présence de `height=2040` ne correspond pas à l'orientation.
- **Orientation** : chaque événement garde celle de sa caméra à son début (`events.orientation`, déclencheur SQLite `events_orientation`). Migration unique (`app_settings.orientation_migrated`, copie `VACUUM INTO` avant).
- **Ordre des caméras** : `cameraOrder.ts`, **copie de `api/src/lib/cameraOrder.ts`** : changer les deux.

### Modes météo

- `rain_mode`, `fog_mode`, `wind_mode` : par caméra, `off`/`on`. `weather.ts` (Open-Meteo, position de la maison) en tire `none`, `rain`, `heavy`, `fog` ou `wind` ; `settings.setWeatherRain` range le niveau applicable (`rain_now`), l'API le rend dans `GET /direct`. Priorité : pluie > brouillard > vent.
- Mode actif (`effectiveSettings`) : **pas de clips** (détection coupée) et images plus rapides ; les réglages gardés ne changent jamais.
- **Pluie** : le mode ne suit que `rain` et `heavy` ; **ne comptent pas** : bruine (51 à 57) et pluie verglaçante faible (66). Pluie faible (61) et averses faibles (80) comptent.
- **Brouillard** (codes 45, 48 : les gouttelettes éclairées par l'infrarouge déclenchent la détection) : seulement la **nuit** (`isNight`, sans marge) ; `rain_now` recalculé à chaque lecture météo, donc jour/nuit pris avec ce retard. Migration unique (création de `fog_mode`) : les caméras en mode pluie ont reçu `fog_mode = on` (le mode pluie suivait alors le brouillard).
- **Vent** : au-dessus de `WIND_THRESHOLD_KMH`, sans hystérésis (peut basculer d'une lecture à l'autre).
- **Détection en route** : `settings.motion_now` = ce que `control.ts` a envoyé à l'enregistreur (`keepsClip`) ; l'API en tire `motion` de `GET /direct`.
- **Yeux** `eyes_mode` : envoyé seulement si `on`, détection en marche et nuit (`eyesNight`) ; résultat dans `settings.eyes_now`.
- À ne pas confondre : `streak_zones` / `streak_height` règlent l'**étiquette bleue** (pluie vue par l'enregistreur), pas `rain_mode`.

## Réglages globaux (table `app_settings`)

### Durée de garde

- **Une durée par caméra** (`clip_retention_days`) ; sans valeur propre : la valeur de `app_settings`, sinon `CLIP_RETENTION_DAYS`. Le journal des lampes et les fusions suivent la **plus longue**.
- **Ménage une fois par jour à 04:00 Paris** (`purgeOldClips`), ou dès que possible si Sync était arrêté (`app_settings.clips_purged_on`). Un élément vit N jours plus presque 24 h : voulu.
- Il efface : clips non sauvegardés (un fichier qui ne s'efface pas garde sa ligne, réessayé), images, journal Hue, événements sans clip (jamais ceux dont le clip est sauvegardé), lignes de `merges`.
- **Jamais effacés** : clips sauvegardés (`saved-clips`, écrit par l'API) et clips repérés par Claude (`claude-clips`, tous gardés ; seules d'anciennes entrées `decision: "drop"` suivent le ménage). Un clip que Claude dit vide part plus tôt (plus bas). Le journal des analyses n'est jamais purgé.
- **Garde-fou** : dossier non monté ou fichier abîmé (`readSavedIds` rend null) : **rien n'est effacé**, jour non marqué, nouvel essai plus tard. Fichier absent dans un dossier existant = aucun clip sauvegardé.

### Clips où Claude ne voit rien

- Le scan (`../../remote/README.md`) dit **vide** un clip s'il est sûr de ne rien voir, ou s'il doute sur un clip orange ou vert (jamais pour une erreur). L'API range la décision (`claude-empty-clips`) **seulement si** l'interrupteur « Supprimer les clips vides » (`emptyClips`, par défaut activé) l'est ; coupé, rien n'est rattrapé à la réactivation.
- `purgeEmptyClips` (`clips.ts`, chaque tour) supprime les fichiers puis **l'événement**. **Jamais supprimés** : clip sauvegardé, repéré par Claude (toute entrée de `claude-clips`), en cours, ni **fusionné** dont un absorbé est repéré. **Une liste illisible** (`claude-empty-clips`, `saved-clips`, `claude-clips`) : rien n'est supprimé.
- Pour que l'original de l'enregistreur ne soit pas recopié, `syncEvents` saute un événement inconnu dont l'id est dans `claude-empty-clips`.

### Journal des analyses de Claude

- Table `claude_scans` : une ligne par clip regardé (`positive`/`negative`/`doubt`). Un clip **non lu** n'est **pas** journalisé (il sera réessayé).
- L'API garde le résultat dans le document `claude-scan-log` (`../../api/src/routes/CLAUDE.md`, « Journal des analyses ») ; **`scanLog.ts`** le recopie chaque tour **avant `purgeEmptyClips`** (qui efface l'événement d'un clip vide) par `INSERT OR IGNORE`, sans jamais rien effacer (la durée de garde non plus). Caméra : celle de l'événement, sinon le nom après le temps dans l'id `<secondes>-<caméra>` (le nom contient des tirets).
- Reprise unique de l'historique depuis `claude-clips` et `claude-empty-clips` ; `claude-checked` (sans heure ni résultat) n'est **pas** repris : rien n'est inventé.
- Clips fusionnés : une ligne par clip analysé ; la catégorie affichée du fusionné est calculée par l'API.

### Page invité du réseau

- `GET`/`PUT /api/lan-access` (`lanAccess.ts`) : les interrupteurs de la page « Chez Matou » (servie par l'API sur `/chezmatou`) et son adresse **sans la clé**. `PUT` partiel de booléens (400 sinon). Document `lan-access` de `house_state`, **écrit ici**, **relu par l'API à chaque demande** ; **tout coupé par défaut**. `LAN_KEY` n'est jamais lue ni affichée par Sync.
- `guest_fps` : cadence des flux de cette page, par caméra ; `syncLiveFps` règle les flux `_guest_` de go2rtc. La page invité **publique** n'existe plus ; la table `guest_visits` reste, plus lue ni écrite.

### Volets à servos

- `GET`/`PUT /api/servos` (`servos.ts`) : adresse de l'ESP32 et, par volet (n° de `SHUTTERS` de l'API), `up`/`down`/`stop`. `PUT` partiel fusionné, validé (400). Volets PC et porte : angles à 0 par défaut (rien ne bouge tant qu'ils ne sont pas saisis). Document `servos` de `house_state`, écrit ici, relu par l'API à chaque ordre.
- `POST /api/servos/test` (`servoTest.ts`) joue la séquence **directement** vers l'ESP32 avec les réglages enregistrés, puis **relâche le servo** (`/off`, sinon il ronronne et force sur le bois). Même séquence que `api/src/lib/servoDriver.ts` (**copie assumée : changer les deux**). Suite en tâche de fond, annulée par un nouveau test sur le même canal.

### Allumage au coucher du soleil

- `sunsetLights.ts` : le pont Hue n'a pas de position, **Sync calcule le coucher** (`sun.ts`) et fait allumer **une fois par jour** les lampes de `SUNSET_LIGHTS` (**copie des `ZONES` de la WebApp : tenir d'accord**) par l'API. Rattrape après un arrêt de Sync, pas au-delà de `CATCH_UP_SECONDS` ; le jour n'est marqué fait que si **au moins une lampe a répondu**.
- `PUT /api/sunset-lights` n'accepte que `{enabled: bool}`. Interface : `../web/src/components/SunsetLights/CLAUDE.md`.

## Imports des autres services

`house_state` (`houseState.ts`) : un document JSON par clé, écrit par l'API ; reprise unique au démarrage des anciens fichiers de `data/house` et `servos.json` dont la clé manque (un fichier absent ou abîmé ne touche pas la table).

- **Journaux du chauffage, des volets et des ouvertures** : l'API envoie chaque activation, chaque ordre et chaque ouverture ou fermeture à `POST /api/journal/heating`, `/shutters` et `/openings` (table `opening_log`, `openingLog.ts`) (et, pour les lampes, `/lights`, voir « Journal des lampes Hue ») ; Sync les range (`cost` **calculé par l'API**, recopié tel quel). Règles : `../../api/src/routes/CLAUDE.md`.
- **Box** (`boxWatcher.ts`, Sync surveille lui-même) : `GET /box` de l'API (le jeton reste chez l'API). L'API écrit seulement l'ajout d'un appareil à la maison (« Invités de la box »).

## Énergie (estimations)

Hors polling (minuteur d'1 min, `app.ts`). Entre deux relevés : **dernière valeur connue** × temps écoulé, **plafonné** (un trou après panne n'est pas rattrapé). Source absente : tour sauté, rien d'inventé. Tables par heure cumulées par UPSERT.

- **Prix et heures creuses** (`cameraEnergy.ts`) **identiques à `api/src/lib/heatingSettings.ts` : à tenir d'accord**.
- **Caméras sans mesure** (`ESTIMATED_WATTS`) : `potager` et `portail` sont sur le second switch, non lu par l'API ; on leur compte la puissance d'une caméra du même modèle : **estimation, pas mesure** (durée allumée NULL). À retirer quand le second switch est lu.
- **Temps allumé** (`onTime.ts`, `seconds_on`) : « allumé » = caméra alimentée et puissance > 0 ; lampe `on` et joignable ; mini PC = Sync tourne ; **chauffage** = somme des `minutes` de `heating_log` (commandé, pas mesuré). Lignes d'avant la colonne : NULL, rien n'est deviné.
- Lampes : `watts` **calculé par l'API** (`hueWatts.ts`) ; lampe hors `PLACED_LAMPS` de `power.ts` ignorée (**copie de `ZONES` dans `web/src/components/Lights/constants.ts` : changer les deux**). Mini PC : RAPL, **processeur seul** (la conso réelle est plus haute).
- **Pompes à chaleur** (`acEnergy.ts`, table `ac_energy`, une ligne par unité et par heure) : `watts` de `GET /ac` (trame 0x06 du module). **Un seul groupe extérieur** : l'unité `chambre-matou` porte la puissance du **groupe entier** (même éteinte), les autres seulement leur ventilateur intérieur ; l'arbre de l'onglet Consommation n'a donc qu'**une seule ligne** « Pompes à chaleur » (somme des unités, allumée dès qu'une l'est, temps allumé de l'unité la plus longtemps en marche : `web/src/lib/energyTree.ts`), le détail par unité reste dans la table. Échelle en watts confirmée au Linky, valeur brute (surestime d'environ 30 % à faible puissance, juste à pleine puissance : détail dans le commentaire de `AC_LINKY_RATIO`), gardée brute dans la base (`../../api/src/routes/CLAUDE.md`) et **lue × `AC_LINKY_RATIO` (= 1 depuis le 11 décembre, `acEnergy.ts`)** partout où la page la reçoit : `readAcEnergy` (kWh, coût), `current()` (watts), séries de `energySeries.ts` ; la page n'applique rien (la table brute de l'onglet Base garde sa colonne `cost_estimated`). « Allumée » = commandée en marche ; temps suivi depuis `ac_energy_since`. Unité qui ne répond pas : pas comptée.
- **Baie réseau** (`rackEnergy.ts`) : la prise Tapo P110 qui alimente mini PC, switchs (caméras PoE), box et pont Hue ; `watts` de `GET /rack` de l'API, **mesure**, rangée dans `machine_energy` sous l'appareil `baie` (`readMachineEnergy` ne lit que `mini-pc`), début dans `rack_energy_since`. Elle **contient** les caméras et le mini PC : dans l'arbre, la branche « Baie réseau (mesurée) » les range avec un « Reste » = mesure − processeur − caméras (`web/src/lib/energyTree.ts` ; `inside` de `GET /api/rack-energy` = ce qu'ils ont consommé depuis le début de la mesure). Sans prise configurée (503), rien n'est compté ni journalisé.
- **Valeurs d'une chauffe** (`heatingSamples.ts`) : pendant une activation de `heating_log` (et 30 s après), `GET /plug` est relu toutes les 10 s et la puissance ajoutée à la colonne `watts` de la ligne (watts entiers séparés par des virgules) ; hors activation, rien n'est lu.
- **Chauffes du graphique** : `GET /api/energy-series` rend aussi `runs` (`readHeatingRuns` : début, durée, puissances de chaque chauffe) (mesures détaillées jusqu'à 8 jours, la moyenne seule au-delà) ; la page y dessine les pics du chauffage au lieu de sa moyenne par heure.
- **Bureau** (`createDeskEnergy` de `rackEnergy.ts`) : `watts` de `GET /desk` **moins** la puissance estimée des deux lampes Hue `ordi 1` et `ordi 2` (`DESK_LAMPS`, branchées sur la prise mais comptées dans les lampes ; dernière valeur de `lampEnergy.current`, jamais sous zéro), appareil `bureau` de `machine_energy`, début dans `desk_energy_since` ; hors de la baie (exclu de `inside` et de la source `machine`). Page : `/api/desk-energy`.
- **Box TV + télé** (`createTvEnergy` de `rackEnergy.ts`) : pas de prise ni de route de l'API : `GET /box` (état `active` du `Freebox Player POP`), 93 W allumée (`TV_ON_WATTS`), 1 W sinon (`TV_OFF_WATTS`), appareil `television` de `machine_energy`, clé `tv_energy_since`, page `/api/tv-energy`, source `tv` ; exclue du « mini PC » et de ce que contient la baie.
- **Machine à laver** (`createWasherEnergy` de `rackEnergy.ts`) : `watts` de `GET /washer`, appareil `lave-linge` de `machine_energy`, clé `washer_energy_since`, page `/api/washer-energy`, source `washer` ; exclue du « mini PC » (`machine`) et de ce que contient la baie. Lecture seule.
- **Frigo** (`createFridgeEnergy` de `rackEnergy.ts`) : `watts` de `GET /fridge`, appareil `frigo` de `machine_energy`, début dans `fridge_energy_since` ; hors de la baie (exclu de `inside` et de la source `machine`). Page : `/api/fridge-energy`.
- **Chauffage mesuré** (`createHeatingMeter` de `rackEnergy.ts`) : `watts` de `GET /plug` (prise Tapo ; une Kasa n'en a pas : rien n'est relevé), appareil `chauffage` de `machine_energy`, début dans `heating_measured_since`. `readHeatingEnergy` et `energySeries.ts` prennent le journal `heating_log` **avant** cette date et la mesure **après**.
- Formes des réponses `GET /api/*-energy` et `temperatureLog.ts` : dans les modules.

## Journal des lampes Hue

Flux d'événements du pont (`hueStream.ts`, API v2 HTTPS, certificat non vérifié) vers `hue_events` (`hueLog.ts`). Nom de lampe = nom de son **appareil**. Origine **devinée** (`hueOrigin.ts`) : le pont ne dit jamais qui commande. Les ordres de House API sont `app` : l'API les annonce à `POST /api/journal/lights` `{target: "/lights/N" | "/groups/N"}` (`hueLog.command`, fenêtre 5 s, rien n'est rangé en base). Sans `HUE_BRIDGE_IP` ou `HUE_APP_KEY` : inactif. Limites : `../../docs/hue.md`.
