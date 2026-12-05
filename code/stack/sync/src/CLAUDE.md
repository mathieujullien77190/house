# sync/src – le tour de polling et les réglages

Vue d'ensemble, page, découpe, tests : `../CLAUDE.md`.

## Le tour (`poll.ts`, toutes les `POLL_INTERVAL_SECONDS`)

1. **Enregistreurs** (`RECORDER_URLS`, défaut `http://motion:8080`, interne) : liste des caméras et quel enregistreur gère laquelle. Un enregistreur muet est signalé sans bloquer les autres. Écrit `last_images` et `live_streams` (adresse go2rtc, flux dans `?src=`).
2. **Événements terminés avec clip** (`after` = dernier connu − 1 h, pages de 50) : copie chaque clip inconnu, insère ou complète `events` (dont `clip_started_at`, lu dans l'en-tête `X-Clip-Start`).
   - Un clip n'est copié que **20 s après la fin** de l'événement ; d'ici là `clip_path` reste NULL, retenté à chaque tour pendant 6 h.
3. **Événements en cours** (`in_progress=1`) : insérés sans fin ni clip pour la frise ; complétés à la fin, effacés si l'enregistreur répond 404.
4. **Copie légère** H.264 720p (`clips/<caméra>/<id>.h264.mp4`, colonne `clip_web_path`) : retentée tant que l'enregistreur garde le clip (6 h). Les clips plus anciens n'en ont que convertis à la main.
5. **Son** (`syncAudioClips`, `clip_audio_path`, `<id>.aac`) : demandé après la copie légère ; un 404 n'est plus redemandé jusqu'au redémarrage.
6. **Étiquettes** (`syncLabels`) : l'enregistreur calcule l'étiquette (pluie bleue, feuillage vert) 1 min environ après la fin du mouvement (`LABEL_DELAY_SECONDS`, `../../motion/src/CLAUDE.md` § 10) ; House Sync relit les 6 dernières heures (`labelled_after`), met à jour `events.label` (et redemande les contours, qui portent alors le type des zones) et note `events.labelled_at` (l'instant du calcul, posé une seule fois, aussi à la première copie si l'étiquette est déjà là). House API en tire `labelled`, que le scan par Claude attend.
   - **Fusions** (`syncMerges`, 2 déc 2026, `../../motion/src/CLAUDE.md` § 4) : l'enregistreur réunit les clips qui se chevauchent 30 min après le dernier. À chaque tour House Sync (1) **lui envoie** `PUT /api/merge-guard` `{saved, gone}` : les clips sauvegardés (`saved-clips`, jamais fusionnés) et supprimés comme vides (`claude-empty-clips`), ceux des 8 dernières heures ; une des deux listes illisible : rien n'est envoyé (l'enregistreur ne fusionne plus rien au bout de 5 min) ; (2) relit les fusions des 6 dernières heures (`merged_after`) : chaque **absorbé** est inscrit dans la table **`merges`** (`absorbed_id`, `kept_id`, `camera`, début, fin, `merged_at`), retiré de `events` et ses fichiers (original, copie légère, son, contours) sont effacés ; le **survivant** voit sa fin, son clip recopié (même chemin) et ses copies (légère, son, contours) redemandées. **Sans perte** : un absorbé n'est retiré que si le survivant est dans la base (supprimé comme vide, il n'y est plus : les absorbés restent alors tels quels, chacun avec son clip) et que ni l'un ni l'autre n'est sauvegardé. Un absorbé n'apparaît plus dans la WebApp. L'**étiquette** du survivant est recalculée par l'enregistreur et recopiée comme les autres (§ 6) ; `labelled_at` garde sa première valeur. La **catégorie** de Claude du survivant n'est pas écrite ici : l'API la calcule à partir de `merges` (`../../api/src/routes/CLAUDE.md`). Les événements d'avant ont `labelled_at` NULL (ceux des 6 dernières heures le reçoivent au premier tour).
7. **Réglages** (`control.ts`), surveillance de la box (`boxWatcher.ts`), puis ménage quotidien.
8. **Journal des analyses** (`scanLog.sync`, à chaque tour, juste avant les clips vides) : voir « Journal des analyses de Claude » plus bas.
9. **Clips vides** (`purgeEmptyClips`, à chaque tour) : voir « Clips où Claude ne voit rien » plus bas.
10. **Images** toutes les `SNAPSHOT_INTERVAL_SECONDS` (10 s, la même cadence pour toutes les caméras, 5 s en mode pluie, brouillard ou vent : `settings.snapshotSeconds` ; minuteur d'1 s) : dernière image de chaque caméra (720 px) dans `snapshots`. Plus de réglage par caméra depuis le 1er déc 2026 (~110 Ko l'image, ~1 Go par caméra et par jour).

**Code permanent des images** (`snapshots.code`, `snapshotCodes.ts`) :

- Lettre de la caméra (a `voliere-interieur`, b `voliere-exterieur`, c `salon-de-jardin`, d `voliere-toit` ; une autre prend e, f… dans `app_settings` `snapshot_camera_<caméra>`), puis numéro d'ordre en lettres (1 = a, 26 = z, 27 = aa, 703 = aaa) : `aa`, `bz`, `daa`.
- Compteur `snapshot_seq_<caméra>` : ne fait que monter, un code n'est jamais réutilisé ; un doublon `(caméra, instant)` n'en consomme pas.
- Au démarrage (`initDatabase`) : colonne et index unique ajoutés, images sans code numérotées par `taken_at`. Aucun fichier renommé.

**Délais** : requête vers un enregistreur coupée à 15 s (120 s pour un clip). Une caméra qui ne répond pas est sautée sans bloquer les autres (PoE coupé ne fige pas le tour). Copie en `.part` renommé à la fin ; un clip qui échoue est retenté.

## Réglages par caméra (table `settings`)

`GET`/`PUT /api/settings` avec `{camera, clips_mode?, live_fps?, light_fps?, live_fps_mobile?, light_fps_mobile?, motion_sensitivity?, motion_min_seconds?, rain_mode?, orientation?}`. Interface : `../web/src/components/SettingsSection/CLAUDE.md`.

- **Clips** `clips_mode` : `always` (défaut), `night` ou `off` (`clips_enabled` pour les anciennes bases).
  - `night` : seuls les événements commençant entre 30 min avant le coucher et 30 min après le lever ont leur clip (`sun.ts`, copie de `api/src/lib/sun.ts` ; `HOUSE_LATITUDE` / `HOUSE_LONGITUDE`, 48,52 et 2,64).
  - `off` ou hors nuit : `copyClip` ne copie rien, les événements restent sans clip ; ceux des dernières heures sont copiés si on rallume.
  - Ce réglage n'efface rien (seule la durée de garde efface).
  - La copie d'un clip que l'enregistreur a déjà fait ne tient pas compte du mode pluie, brouillard ou vent du moment (`keepsClip(…, false)`) : la pluie venue après le mouvement ne doit pas laisser « Pas de clip » à un événement dont le clip existe.
- **Clip à la main** (`manual`) : toujours copié, quel que soit `clips_mode` (`isManual` dans `copyClip`) ; sauvegardé d'office par l'API.
- **Détection** (`control.ts`) : `PUT <enregistreur>/api/cameras/<caméra>/detection?enabled=0|1` à chaque changement et chaque minute. Elle suit les clips (éteinte en `off`, et en `night` hors nuit) : un mouvement sans clip n'a pas d'intérêt et la coupure économise le décodage.
- **Sensibilité** `motion_sensitivity` (1 à 5, défaut 3) : `PUT …/sensitivity?level=N`, à chaque changement et chaque minute (l'enregistreur la perd s'il redémarre). Détail : `../../motion/src/CLAUDE.md`.
- **Durée minimale** `motion_min_seconds` (0 à 30 s, défaut 1) : `PUT …/min-seconds?seconds=N`, même rythme. Un mouvement plus court n'ouvre aucun événement ; 0 = le premier compte.
- **Zone** : lit le document `zones` de `house_state` (écrit par l'API) et envoie `PUT …/zone` `{"points": ...}` au changement et chaque minute (`null` = toute l'image). Dossier non monté ou fichier abîmé : rien n'est envoyé.
- **Images** : plus de réglage (`snapshot_seconds` retiré le 1er déc 2026, toutes les caméras à `SNAPSHOT_INTERVAL_SECONDS`, 10 s). Un `snapshot_seconds` encore envoyé au `PUT` est ignoré ; les colonnes `settings.snapshot_seconds` et `settings.link_mode` (clip sur la caméra liée, retiré aussi) sont **supprimées de la base** au démarrage (`dropColumn` de `database.ts`, 2 déc 2026 ; copie avant la migration : `data/backup/manual/events-before-drop-columns-20261202.db`).
- **Directs** `live_fps` (4K) et `light_fps` (léger), de 1 à 25 (défaut 25), plus `*_mobile` pour les écrans de moins de 1024 px (flux `_m`).
  - Changés à chaud par `PATCH /api/streams` de go2rtc (`GO2RTC_URL`, défaut `http://go2rtc:1984`) : source `ffmpeg:<caméra>_main#video=mjpegN` (ou `_sub`), modèle déclaré dans `go2rtc/go2rtc.yaml`.
  - Caméra `upright` (flux déjà en portrait, 2160 x 3840) : les sources 4K (`_main_mjpeg`, `_main_mjpeg_m`, `_guest_main_mjpeg`) reçoivent en plus `#height=2040` (le tuyau RTP/JPEG interne de go2rtc ne porte pas plus de 2040 points : l'image sortait rognée, 112 x 1792). La source est reprise si la cadence diffère ou si la présence de `height=2040` ne correspond pas à l'orientation.
  - Vérifié chaque minute (go2rtc qui redémarre revient à 25).
- **Orientation** (`landscape` par défaut, ou `portrait`) : chaque événement garde celle de sa caméra à son début (`events.orientation`, posée par le déclencheur SQLite `events_orientation`).
  - **Migration unique** (`app_settings.orientation_migrated`, après copie `events.db.pre-orientation-<date>` par `VACUUM INTO`) : `voliere-exterieur` en paysage avant le 8 nov. 2026 11 h (Paris), portrait après ; tout le reste en paysage ; la caméra passe en portrait.
- **Ordre des caméras** : partout, ordre d'arrivée (`voliere-interieur`, `voliere-exterieur`, `salon-de-jardin`, `voliere-toit`) puis alphabétique : `cameraOrder.ts` (copie de `api/src/lib/cameraOrder.ts`).

### Mode pluie

- `rain_mode` par caméra : `off` ou `on` (anciens `auto`, `rain`, `heavy` valent `on`) ; il ne suit que `rain` et `heavy`.
- `weather.ts` lit Open-Meteo toutes les 10 min (position de la maison) et en tire `none`, `rain`, `heavy` ou `fog` d'après le code météo et le cumul horaire :
  - brouillard : 45, 48 (les gouttelettes éclairées par l'infrarouge déclenchent la détection) : seulement pour le **mode brouillard** (ci-dessous) ;
  - forte : 65, 67, 82, 95 à 99 ; normale : 61, 63, 80, 81 ou au moins 2,5 mm ;
  - pluie faible (61) et averses faibles (80, « pluie avec soleil ») comptent comme pluie ; **ne comptent pas** : bruine (51 à 57) et pluie verglaçante faible (66).
- **Mode brouillard** : réglage **par caméra** `fog_mode` (`off` par défaut, `on`) dans `GET`/`PUT /api/settings`. Allumé, la caméra prend `rain_now = fog` quand la météo dit brouillard **et qu'il fait nuit** (`isNight` de `sun.ts`, position de la maison, sans marge : du coucher au lever du soleil) ; même effet que la pluie. `createSettings` reçoit l'horloge (`now`) pour cela ; `rain_now` est recalculé à chaque lecture de la météo (10 min), donc le passage jour/nuit est pris au plus 10 min après.
  - **Migration unique** (à la création de la colonne `fog_mode`, `database.ts`) : les caméras dont le mode pluie était allumé (il suivait alors aussi le brouillard) reçoivent `fog_mode = on`. Décidé par l'utilisateur le 30 nov 2026.
- Ordre : pluie (`rain`, `heavy`) > brouillard > vent.
- `settings.setWeatherRain` range le niveau applicable (`rain_now`, `off` si aucun mode ne s'applique) ; l'API le rend dans `GET /direct`.
- **Détection en route** : `control.ts` range dans `settings.motion_now` (0 ou 1) l'état qu'il a envoyé à l'enregistreur (`keepsClip` : clips gardés maintenant, mode pluie, brouillard ou vent compris) ; l'API en tire le champ `motion` de `GET /direct` (symbole 🏃 du direct), en y ajoutant la pause du zoom.
- `effectiveSettings` : en mode actif, **pas de clips** (détection coupée) ; `snapshotSeconds` : **une image toutes les 5 s**. Les réglages gardés ne changent jamais.

### Yeux qui brillent : retirés

**Historique** : la recherche des yeux qui brillent avait été retirée le 17 novembre 2026, puis **remise en service** ; elle tourne aujourd'hui (`eyes_mode` des réglages, `control.ts`, `motion/src/eyes.ts`). Au retrait, **ses anciennes données avaient été supprimées** à la demande de l'utilisateur : table `eye_detections`, colonnes `settings.eyes_mode` et `eyes_now`, événements de `label` `eyes` avec leurs clips et images. Copies sur le mini PC : `data/backup/events.db.before-eyes-removal-20261117` et `data/clips/events.json.before-eyes-removal-20261117`.

## Réglages globaux (table `app_settings`)

### Durée de garde

- **Une durée par caméra** : réglage `clip_retention_days` de la caméra (`PUT /api/settings`, de 1 à 3650 ; la page propose 7, 15, 30, 60, 90, 180). Sans valeur propre, la caméra prend la durée de départ : la valeur gardée en base (`app_settings`, plus de route pour la changer), sinon `CLIP_RETENTION_DAYS` (15 par défaut). Le ménage applique à chaque caméra sa durée à ses clips, ses images et ses événements sans clip ; le journal des lampes et les fusions suivent la **plus longue** durée.
- **Ménage une fois par jour à 04:00 Paris** (`purgeOldClips`, `PURGE_AT`), ou dès que possible si House Sync était arrêté ; jour fait noté dans `app_settings.clips_purged_on`. Un élément vit donc N jours plus presque 24 h : voulu.
- Il efface, au-delà de maintenant − N jours :
  - **clips non sauvegardés** (original, copie légère, son) dont `ended_at` est dépassé ; un fichier qui ne s'efface pas garde sa ligne (réessayé) ;
  - **images** (`purgeSnapshots`, fichiers et lignes, `taken_at`) ;
  - **journal Hue** (`hue_events`, `purgeHueLog`) ;
  - **événements sans clip** (`started_at`), y compris ceux dont le clip vient de partir ; un événement dont le clip est sauvegardé reste ;
  - lignes de `merges` (`merged_at`).
- Un clip **sauvegardé** n'est jamais effacé : document `saved-clips` de `house_state` (écrit par l'API, `savedClips.ts`).
- Un clip **repéré par Claude** (document `claude-clips`, entrée sans `decision` : tous les nouveaux, `readClaudePendingIds`) n'est pas effacé non plus : il est **gardé** (la WebApp ne propose plus de le garder ou jeter, elle le montre sur la frise de la couleur de sa catégorie). Seules les anciennes entrées à `decision: "drop"` (jetées avant la suppression de la section « Repérés par Claude », 1er déc 2026) suivent le ménage habituel ; `keep` est devenu sauvegardé. Document abîmé : rien n'est effacé, comme pour les sauvegardés.
- Un clip **que le scan de Claude dit vide** part bien plus tôt : section suivante.
- **Garde-fou** : dossier non monté ou fichier abîmé (`readSavedIds` rend null) : **rien n'est effacé**, jour non marqué, nouvel essai dans 10 min. Fichier absent dans un dossier existant = aucun clip sauvegardé.
- Anciennes variables supprimées : `SNAPSHOT_RETENTION_DAYS`, `HUE_LOG_DAYS`.

### Clips où Claude ne voit rien (essai depuis le 1er déc 2026)

- Le scan du mini PC (`../../remote/README.md`, « Scan des clips ») dit **vide** un clip (de toute couleur : orange, violet, bleu ou vert) où il est sûr de ne voir ni personne ni animal (jamais pour un doute, une réponse manquante ou une erreur) : `PUT /clips/:id/claude` `{kind: "none"}`. House API range la décision dans le document `claude-empty-clips` de `house_state` (`{clips: {<id>: {at, model}}}`, 2000 au plus), **seulement si** l'interrupteur « Supprimer les clips vides » (`emptyClips` de `claude-automations`, onglet Automatisations de la WebApp, activé par défaut) est activé : coupé, le scan continue mais rien n'est rangé, donc rien n'est supprimé (rien de rattrapé à la réactivation).
- **House Sync** (`purgeEmptyClips` de `clips.ts`, chaque tour) supprime ses fichiers du disque backup (original H.265, copie légère H.264, son, contours ; un chemin inattendu est sauté) puis **l'événement** (la frise ne le montre plus) ; une ligne de journal par clip : « Clip vide supprimé (Claude n'y voit rien) : <id> (<caméra>) ». Un fichier qui résiste garde la ligne, nouvel essai au tour suivant.
- **Jamais supprimés** : un clip sauvegardé (`saved-clips`, dont ceux enregistrés à la main, sauvegardés d'office par l'API), repéré par Claude (toute entrée de `claude-clips`, même une ancienne jetée : `readClaudeSpottedIds`), encore en cours (`ended_at` NULL), ni un clip **fusionné** dont un clip absorbé (table `merges`) est repéré par Claude. L'étiquette ne compte plus (`purgeEmptyClips` ne la teste pas : orange, violet, bleu ou vert). Les clips jamais regardés (caméras de la volière) ne sont jamais signalés. Une liste illisible (`claude-empty-clips`, `saved-clips` ou `claude-clips`) : rien n'est supprimé (une ligne de journal).
- **L'original de l'enregistreur** (`data/clips/<id>.mp4` de `motion`, et ses `.h264.mp4`, `.aac`, `.shapes.json`) reste jusqu'à sa propre garde (6 h, `RETENTION_HOURS`), comme tout clip : rien à ajouter côté enregistreur. Pour qu'il ne soit pas recopié, `syncEvents` saute un événement inconnu de la base dont l'identifiant est dans `claude-empty-clips` (`readClaudeEmptyIds`).

### Journal des analyses de Claude (depuis le 2 déc 2026)

- Table `claude_scans` (créée par `database.ts`, visible dans l'onglet Base) : **une ligne par clip regardé par le scan** (`../../remote/README.md`). Colonnes : `clip_id` (clé primaire), `camera`, `scanned_at` (secondes : l'heure où Claude a regardé, celle du serveur API), `clip_started_at` (début du clip : celui de son événement, sinon tiré de l'identifiant), `result`, `kind`, `note`, `model`.
- `result` : `positive` (Claude a vu quelque chose : `kind` = `person`, `bird`, `cat`, `animal` ou `other`), `negative` (il n'a rien vu), `doubt` (doute : ni l'un ni l'autre). Un clip **non lu** (erreur de téléchargement, réponse illisible ou absente) n'est **pas** journalisé : il sera réessayé.
- **Qui écrit** : le scan envoie son résultat à l'API avec `PUT /clips/:id/checked`, l'API le garde dans le document `claude-scan-log` de `house_state` (`../../api/src/routes/CLAUDE.md`, « Journal des analyses ») ; **`scanLog.ts`** le relit à chaque tour (avant `purgeEmptyClips`, qui efface l'événement d'un clip vide) et recopie les entrées nouvelles par `INSERT OR IGNORE` (jamais de doublon, jamais d'effacement). Une ligne de journal par analyse recopiée (« Analyse de Claude : <id> : positive (cat) »). Document illisible : rien n'est recopié, une ligne de journal par panne.
- Caméra : celle de l'événement s'il existe encore, sinon le nom après le temps dans l'identifiant (`<secondes>-<caméra>`, le nom peut contenir des tirets : `voliere-exterieur`). Un identifiant sans cette forme et sans événement n'est pas rangé.
- **Historique** : au premier tour après la mise en service (marque `app_settings.claude_scans_history`, une seule fois), les clips **repérés** (`claude-clips` : positifs, avec leur heure, catégorie, note et modèle) et **signalés vides** (`claude-empty-clips` : négatifs, avec leur heure et modèle) sont repris. Les clips seulement dans `claude-checked` (marqués regardés, **sans heure ni résultat**) ne sont **pas** repris : rien n'est inventé. Un de ces deux documents illisible : la reprise attend (la marque n'est pas posée).
- **Le ménage de la durée de garde ne les efface pas**, ni avec le clip ni avec l'événement : un journal d'analyses est petit (quelques lignes par minute au plus), il est gardé.
- **Clips fusionnés** : une ligne par clip analysé, **aucune suppression** : l'historique d'un clip absorbé reste, avec sa propre ligne (son résultat, sa catégorie, sa note, son modèle). La catégorie du clip fusionné qu'affiche la WebApp est calculée par l'API, pas écrite ici.
- Le document `claude-scan-log` garde les 5000 plus récentes entrées : bien plus que ce qui s'écrit entre deux tours.

### Page invité

- `guest_fps` (1 à 25, défaut 2) : images par seconde des flux de la page invité du réseau « Chez Matou » (`/lan/stream` de l'API ; vignettes légères et caméra agrandie 4K) ; propre à chaque caméra (`guest_fps` de ses réglages ; sans valeur, celle de `app_settings`) ; `syncLiveFps` règle `<caméra>_guest_sub_mjpeg` et `_guest_main_mjpeg` de go2rtc.
- La page invité publique (conteneur `guest`) a été supprimée le 30 nov 2026, avec `/api/guest` (interrupteur et lien), `guestState.ts` et l'import de ses visites (`guestVisits.ts`). La table `guest_visits` reste dans la base (rien d'effacé), plus lue ni écrite, absente de l'onglet Base.

### Volets à servos

- `GET`/`PUT /api/servos` (`servos.ts`) : `{url, shutters: {"2": {up, down, stop}, "5": ..., "6": ...}}` : l'adresse de l'ESP32 des servos (commune, défaut `http://192.168.1.115`) et, par volet (n° dans `SHUTTERS` de l'API : 2 salon, 5 PC, 6 porte), `up` (Monter), `down` (Descendre), `stop` : `{channel, start, end, speed, hold}`. Défauts : salon = réglages validés à la main (canaux 0, 1, 2) ; PC (canaux 3, 4, 5) et porte (6, 7, 8) avec angles à 0 (rien ne bouge tant qu'ils ne sont pas saisis). Le `PUT` accepte un corps partiel (fusionné avec l'existant) ; refus 400 si un volet est inconnu, si l'adresse n'est pas http, le canal n'est pas un entier de 0 à 15, un angle sort de −90..90, ou la vitesse ou l'attente sont négatives ou non finies.
- `POST /api/servos/test` `{shutter, command, origin?}` (`servoTest.ts` ; `origin: true` met seulement le servo à 0° à la vitesse réglée, bouton « Origine ») : bouton « Tester » des réglages. Joue la séquence de l'ordre avec les réglages enregistrés, **directement** vers l'ESP32 des servos (même séquence que `api/src/lib/servoDriver.ts`, copie assumée : changer les deux) : `/set` vers le départ (vitesse réglée), attente, `/set` vers l'arrivée, attente, attente `hold`, retour au départ à vitesse 0, puis **relâche le servo** (`GET /off?ch=` après `ms + 800` : plus d'impulsion, donc ni ronronnement ni effort sur le bois). Répond 200 après le premier `/set` ; 502 si l'ESP32 ne répond pas, 400 si volet ou ordre inconnu. La suite est en tâche de fond ; un nouveau test sur le même canal l'annule.
- Stockage : le document `servos` de `house_state` (`servos.ts`), écrit ici, relu par l'API à chaque ordre. Le volume `./data/servos` n'est plus que l'ancien `servos.json`, repris une seule fois au démarrage. Sans document ou document faux : valeurs par défaut ; ancienne forme `{url, up, down, stop}` (salon seul) encore lue ; volets manquants aux défauts.

### Allumage au coucher du soleil

- `sunsetLights.ts` : le pont Hue n'a pas de position, donc **House Sync calcule le coucher** (`sun.ts`) et fait allumer, **une fois par jour**, les lampes de `SUNSET_LIGHTS` (défaut : salon `11,16,18,22`, cuisine `13,14,3,5`, entrée `27`, **copie des `ZONES` de la WebApp** : tenir d'accord) à pleine puissance (`{on: true, bri: 254}`) par House API (`PUT /hue/lights/:id`, `sendApi` de `power.ts`). Décalage : `SUNSET_LIGHTS_OFFSET_MINUTES` (défaut du compose : -30, soit 30 min avant le coucher ; 0 sans compose).
- Un tour par minute (`app.ts`). L'allumage est dû à l'heure prévue ; si House Sync était arrêté, il **rattrape jusqu'à 60 minutes après**, jamais plus tard. Une lampe qui échoue ne gêne pas les autres ; le jour n'est marqué fait que si au moins une lampe a répondu (sinon on retente au tour suivant). Une ligne de journal par exécution.
- État : `app_settings` `sunset_lights_enabled` (`1` par défaut ; `0` coupe) et `sunset_lights_last_day` (jour UTC de la dernière exécution : un redémarrage ne répète pas l'allumage). C'est ici qu'on écrit : aucune table d'observations.
- **Mode vent** : réglage **par caméra** `wind_mode` (`off` par défaut, `on`), à côté du mode pluie dans `PUT /api/settings`. `weather.ts` lit aussi `wind_speed_10m` (km/h, Open-Meteo, toutes les 10 min) ; au-dessus de `WIND_THRESHOLD_KMH` (20 par défaut) une caméra en mode vent prend `rain_now = wind` et agit **comme en mode pluie** (pas de clips, détection coupée, une image toutes les 5 s) ; l'API en tire le symbole 💨 du direct. La pluie l'emporte sur le vent quand les deux s'appliquent. Le vent du moment seul décide : pas d'hystérésis, il peut basculer d'une lecture à l'autre autour du seuil.
- **Feuillage** : réglage **par caméra** `foliage_zones` (0 = coupé par défaut, jusqu'à 60) dans `PUT /api/settings` ; `control.ts` l'envoie à l'enregistreur (`PUT /api/cameras/<caméra>/foliage?zones=`, changement et chaque minute). Règle côté enregistreur (calculée 1 min après la fin) : `motion/src/CLAUDE.md` § 10.
- **Pluie (étiquette bleue)** : réglages **par caméra** `streak_zones` (0 = coupé par défaut, jusqu'à 60) et `streak_height` (1 à 100 %, 10 par défaut) dans `PUT /api/settings` ; `control.ts` les envoie à l'enregistreur (`PUT /api/cameras/<caméra>/rain?zones=&height=`, changement et chaque minute). À ne pas confondre avec le mode pluie météo (`rain_mode`). Moyenne de zones hautes par minute, calculée 1 min après la fin : `motion/src/CLAUDE.md` § 10 ter.
- **Recherche des yeux** : réglage **par caméra** `eyes_mode` (`off` par défaut, `on`), à côté du mode pluie dans `GET`/`PUT /api/settings` (page Réglages, bloc de la caméra). `control.ts` envoie `PUT /api/cameras/<caméra>/eyes?enabled=` à l'enregistreur (changement et chaque minute) quand le réglage est `on`, que la détection de la caméra tourne et qu'on est dans la nuit (`eyesNight` : de 30 min après le coucher à 30 min avant le lever), et range le résultat dans `settings.eyes_now` (lu par l'API pour l'œil du direct).
- `GET`/`PUT /api/sunset-lights` : `{enabled, lights, offset_minutes, next_run (ISO UTC ou null), catch_up_minutes}` ; le `PUT` n'accepte que `{enabled: bool}` (400 sinon). Interface : `../web/src/components/SunsetLights/CLAUDE.md`.

### Page invité du réseau

- `GET`/`PUT /api/lan-access` (`lanAccess.ts`) : `{enabled, cameras, shutters, lights, ac, address}` : les cinq interrupteurs de la page « Chez Matou » (servie par House API sur `/chezmatou`) et son adresse **sans la clé** (`LAN_PAGE_URL`, `https://chezmatou.local:8080/chezmatou` par défaut). Le `PUT` accepte un corps partiel de booléens (400 sinon, une clé absente garde sa valeur).
- Stockage : le document `lan-access` de `house_state`, **écrit ici** (action de l'utilisateur sur sa page), **relu par l'API à chaque demande** ; **tout coupé par défaut**. La clé `LAN_KEY` n'est jamais lue ni affichée par Sync (elle reste dans le `.env` du mini PC).

## Imports des autres services

**`house_state`** (`houseState.ts`) : une ligne par document de l'utilisateur (`key`, `value` JSON, `updated_at`), écrite par l'API ; au démarrage, Sync reprend une seule fois chaque ancien fichier de `data/house` (`HOUSE_DIR`) et `servos.json` dont la clé manque. Journaux du chauffage et des volets : `POST /api/journal/…` (plus bas).

Tous idempotents, fichiers lus en lecture seule. Un fichier absent ou abîmé ne touche pas la table.

- **Journaux du chauffage et des volets** (plus d'import de fichier) : House API envoie chaque activation et chaque ordre à `POST /api/journal/heating` et `/api/journal/shutters` (clé `X-House-Key` ou session ; `heatingLog.ts`, `shutterLog.ts`), que Sync range dans `heating_log` (unicité `started_at`, `origin` ; `cost` **calculé par l'API** à l'activation, recopié tel quel) et `shutter_log` (`happened_at`, `shutter`, `name`, `command`, `ok`, `note` ; unicité `happened_at`, `shutter`, `command` ; `ok` à 0 : ESP32 muette ; `note` `simulation` sans radio). L'en-tête de la table du chauffage affiche les sommes (`sumsOf` de `data.ts`). Règles : `../../api/src/routes/CLAUDE.md`.
- **Box** (`boxWatcher.ts`, **pas un import** : Sync surveille lui-même) : toutes les 15 s, `GET /box` de l'API (`apiTargetOf`, `fetchApi` ; le jeton de la box reste chez l'API) vers `box_known` (la maison, photo des appareils actifs au premier tour), `box_guests` (les invités vus connectés) et `box_connections` (`happened_at`, `event` `connect`/`disconnect`, `mac`, `name`, `ip`, `type`, `vendor` ; unicité `happened_at`, `mac`, `event`). Au démarrage, reprise unique des anciens `box-known.json` et `box-guests.json` (`BOX_KNOWN_FILE`, `BOX_GUESTS_FILE`) si les tables sont vides. L'API écrit seulement l'ajout d'un appareil à la maison (action de l'utilisateur). Règles : `../../api/src/routes/CLAUDE.md` (« Invités de la box »).

## Énergie (estimations)

Hors polling : minuteur d'une minute dans `app.ts`. Entre deux relevés, on compte la **dernière valeur connue** × le temps écoulé, **plafonné à 5 min** (un trou après panne n'est pas rattrapé). Source absente : le tour est sauté, aucune valeur inventée. Tranches coupées à la minute entière, chacune dans une heure et un tarif (heure de Paris, `slicesOf` de `cameraEnergy.ts`).

- **Prix et heures creuses constants** : 0,1589 / 0,2142 €/kWh, 23:10 à 07:10 (`cameraEnergy.ts`), **identiques à `api/src/lib/heatingSettings.ts` : à tenir d'accord**.
- **Caméras sans mesure** (`ESTIMATED_WATTS` de `cameraEnergy.ts`) : `potager` et `portail` sont sur le second switch, que l'API ne lit pas encore (HTTPS auto-signé, en attente). Tant que `GET /poe` ne les rend pas, on leur compte la puissance mesurée sur une caméra du même modèle (5,1 W pour la RLC-810A, 7,1 W pour la RLC-811A) : **une estimation, pas une mesure**. Dès que l'API les rend, la vraie valeur passe devant. Les retirer de la table quand le second switch est lu.
- Tables (onglet Base), une ligne par entité et par heure, cumulées par UPSERT : colonnes `hour` (début d'heure ISO UTC), `wh_offpeak`, `wh_peak`, `cost`. Début du suivi : `app_settings.<x>_energy_since`.
- Chaque `GET /api/*-energy` rend aussi `watts`, la puissance actuelle (`create*Energy().current()`, null sans relevé), et `on` : l'appareil est allumé en ce moment (null : inconnu).
- **Temps allumé** (`onTime.ts`) : colonne `seconds_on REAL` (nullable, ajoutée par `addColumn`) des trois tables, cumulée dans le même UPSERT que l'énergie, avec les mêmes règles (au plus 5 min par relevé, un tour sauté ne compte pas). « Allumé » veut dire : **caméra** alimentée par le PoE et puissance > 0 (`powered`, `watts` de `GET /poe`) ; **lampe** `on` du pont et joignable (`on` de `GET /hue`, pas la veille à 0,4 W) ; **mini PC** House Sync tourne, donc le temps écoulé du relevé. Une caméra à puissance **estimée** (`ESTIMATED_WATTS`) n'a pas d'état mesuré : sa durée n'est pas comptée (NULL). **Chauffage** : somme des `minutes` de `heating_log` (ce qui est commandé), pas d'une mesure.
- **Historique du temps allumé** : les lignes d'avant la colonne restent NULL, rien n'est deviné ; le total d'un appareil est la somme des `seconds_on` connus (`onSeconds`, null si aucune) et `onSince` est `app_settings.on_time_since`, posée une fois au premier relevé qui compte le temps (pour le chauffage : la première activation du journal, durée exacte depuis le début).
- Chaque `GET /api/*-energy` rend par appareil `onSeconds` et `onSince` (ISO ou null).

| Module | Source | Table | Réponse |
|---|---|---|---|
| `cameraEnergy.ts` | `GET /poe` de l'API (`apiTargetOf`, `fetchCameraPower`) | `camera_energy` | `{since, cameras: [{camera, kwh, cost, watts, on, onSeconds, onSince}], total}` |
| `temperatureLog.ts` | météo (Open-Meteo), `GET /ac` (`roomTemp` de chaque pompe à chaleur), `GET /hue/sensors` (température de chaque détecteur) | `temperature_log` (`taken_at` début d'heure, puis une colonne par source : `meteo`, `clim_<nom>`, `hue_<nom>`, ajoutée au premier relevé) ; l'ancienne forme (une ligne par source) est gardée dans `temperature_log_long` | une ligne par heure (relevé tenté chaque minute tant que l'heure n'a aucune ligne) ; `/api/temperatures?days=7` → `{points}` pour le graphique sous la table |
| `heatingEnergy.ts` | la table `heating_log` (minutes allumées × 2000 W, coût du journal) | aucune (lecture seule) | `{since, kwh, cost, watts, on, onSeconds, onSince}` (watts : 2000 pendant une activation, 0 sinon ; onSeconds : minutes du journal × 60), `/api/heating-energy` |
| `lampEnergy.ts` | `GET /hue` de l'API (`fetchLampPower`) | `lamp_energy` | `{since, lamps: [{lamp, kwh, cost, watts, on, onSeconds, onSince}], total}`, gourmande d'abord |
| `machineEnergy.ts` | `readCpuPower(config.powerFile)` (RAPL, `power/house-power.sh`) | `machine_energy` (`device` = `mini-pc`) | `{since, kwh, cost, watts, on, onSeconds, onSince}` |

- **Lampes** : `watts` est **calculé par l'API** (`hueWatts.ts`) ; lampe sans estimation ignorée, comme le groupe « À placer » (hors de `PLACED_LAMPS` de `power.ts`, **copie de `ZONES` dans `web/src/components/Lights/constants.ts`** : changer les deux) ; lampe citée par plusieurs pièces comptée une fois.
- **Mini PC** : **processeur seul** (pas de carte mère, SSD, ventilateurs) : la conso réelle est plus haute. Mesure absente ou de plus de 60 s : tour sauté.

## Journal des lampes Hue

- Flux d'événements du pont (`hueStream.ts`, API v2 HTTPS, certificat non vérifié, reconnexion auto) vers `hue_events` (`hueLog.ts`) : lampes, scènes, interrupteurs, mouvements, reconnexions. Températures, luminosité ambiante et piles ne sont pas gardées.
- Nom de lampe = nom de son **appareil**, comme la page Lumière.
- Origine **devinée** (`hueOrigin.ts` : `switch`, `sensor`, `rule`, `scene`, `power`, `device`, `unknown`) : le pont ne dit jamais qui commande ; `unknown` = appli Hue, WebApp, autre.
- Sans `HUE_BRIDGE_IP` ou `HUE_APP_KEY` : inactif (un message de log). Limites et origines : `../../docs/hue.md`.
