# motion/src – ce que fait l'enregistreur

Vue d'ensemble et réglages : `../CLAUDE.md`. Les numéros de section sont cités ailleurs : ne pas les renuméroter (§ 10 bis a disparu).

## 1. Segments

- Par caméra : flux `<caméra>_main` de go2rtc, `-c copy -f segment` dans `data/recordings/<caméra>/<heure en secondes>.ts`, gardés `RETENTION_HOURS` (6 h). Tout ce qui est refait « après coup » (clips, fusion) dépend de cette fenêtre.

## 2. Détection

- Sur le flux léger `<caméra>_sub` (`detector.ts`). Un événement s'ouvre quand le mouvement dure `minSeconds` (réglable par caméra, `PUT /api/cameras/<caméra>/min-seconds?seconds=N`, 0 = le premier mouvement compte) et commence à l'instant où le mouvement a commencé. Pas de filtre pluie : la durée minimale s'en charge.
- Un événement est fermé après `END_SECONDS` de calme ou au bout de `MAX_EVENT_SECONDS` (un mouvement continu ouvre alors un nouvel événement : un bruit continu avait gardé un événement ouvert plus de 30 min). Un changement de lumière (part de pixels au-delà de `lightChangeThreshold`) est ignoré.
- ffmpeg du flux léger relancé s'il s'arrête ; un mouvement ouvert à ce moment est fermé.

## 3. Clips

- Faits quand tous les segments sont écrits : segments de `start − PRE_SECONDS` à `end + POST_SECONDS` mis bout à bout, MP4 sans transcodage (`-tag:v hvc1` pour H.265, `VIDEO_TAG`), `<CLIPS_DIR>/<id>.mp4`. Début réel dans `clip_start`, envoyé à House Sync (`X-Clip-Start`).
- **Copie légère** `<id>.h264.mp4` (`buildWebClip`, H.264 720p, écrite en `.part.mp4` puis renommée) : indispensable, la 4K H.265 n'est lue que par Safari et quelques Chrome. Les clips sans copie la reçoivent au démarrage ; un clip illisible n'est pas réessayé avant le prochain démarrage.

## 4. Fusion après coup (`merge.ts`)

Deux clips d'une même caméra qui se chevauchent sont réunis en un seul **30 min après la fin du dernier** (`MERGE_DELAY_MINUTES`). Retirée puis remise en décembre 2026 : l'étiquette et le scan par Claude restent à 60 s, la fusion vient après (la fusion directe les retardait).

- **Chaîne** (`findMergeGroups`) : un événement rejoint la chaîne tant que son clip commence avant la fin possible du précédent. Un événement encore ouvert coupe la chaîne. Plafond `MAX_MERGED_SECONDS` : la suite fait une autre chaîne (23 clips s'étaient fusionnés en 1 h 15).
- **Le plus ancien survit** (même identifiant), fin repoussée ; ses clips (original, copie légère, son, contours) sont effacés et **refaits au tour suivant pour toute la plage**, l'étiquette recalculée sur le tout (`labelled_at` effacé puis reposé). Les autres sont **absorbés** (`merged_into`, `merged_at`) : plus listés, sans clip, gardés pour que House Sync les retire (`GET /api/events?merged_after=`, § 8).
- **Jamais fusionné** : un groupe qui contient un clip **sauvegardé** (dont ceux enregistrés à la main) ou **lancé à la main**. Un clip **violet** (`eyes`) se fusionne et le survivant reste violet (`merge()` de `events.ts`, `updateSurvivor` de `retroMerge.ts`).
- **Garde** : l'enregistreur ne connaît pas les clips sauvegardés ; House Sync envoie chaque minute `PUT /api/merge-guard` `{"saved": [...], "gone": [...]}` (identifiants récents, 8 h). **Sans liste reçue depuis moins de 5 min, rien n'est fusionné.** Un clip `gone` (supprimé par House Sync car Claude n'y voyait rien) ne relie pas ses voisins et n'est fusionné avec rien.
- **Catégorie** : calculée par House API sur les clips fusionnés (`api/src/routes/CLAUDE.md`) ; House Sync garde le lien dans sa table `merges` (`sync/src/CLAUDE.md`).

## 4 bis. Rattrapage pour les anciens clips (à la main, `retroMerge.ts`)

La fusion normale refait le clip depuis les **segments** (6 h). Pour un clip plus vieux, `retro-merge.ts` fusionne **d'après les fichiers clip**. **Jamais lancé automatiquement** ; l'utilisateur le déclenche après le rattrapage du scan.

```
cd ~/house/code/phase0
docker compose run --rm --no-deps --user "$(id -u)" -v "$PWD/data/backup:/backup" motion node src/retro-merge.ts --dry-run   # liste, ne touche à rien
docker compose run --rm --no-deps --user "$(id -u)" -v "$PWD/data/backup:/backup" motion node src/retro-merge.ts             # fait
```

Options : `--dry-run`, `--camera <nom>`, `--before <secondes depuis 1970>` (défaut : il y a 7 h, ce que la fusion normale ne peut plus faire). Avant le vrai passage : copie cohérente de `events.db` (`sqlite3.backup`).

- **Mêmes règles** que la fusion normale (`findMergeGroups`, plafond, délai, clip sauvegardé jamais fusionné via `saved-clips` de `house_state` : liste illisible, rien n'est fait). Un événement sans fichier clip ou sans `clip_started_at` n'entre pas dans une chaîne.
- Assemblage `ffmpeg -f concat -c copy` avec un `inpoint` par clip suivant pour ne pas doubler les images déjà couvertes ; coupes sur images clés. Le survivant reçoit clip, copie légère (refaite), son **si tous les clips en ont** (sinon abandonné : il ne serait plus calé), contours décalés. Son étiquette ne change pas. Les absorbés vont dans `merges`, leurs événements sont retirés : l'API en tire la catégorie la plus importante (§ 4).
- **Aucun original supprimé** : tous les fichiers du groupe sont **déplacés** dans `data/backup/manual/merged-originals/<AAAAMMJJ>/<caméra>/`. Ordre : temporaires construits, originaux déplacés, nouveaux fichiers en place, puis la base (une transaction). Un échec avant le déplacement laisse tout tel quel ; si la base échoue après, le journal le dit.
- Écrit dans `events.db` pendant que House Sync tourne (attente 10 s si occupée). `retroMerge.ts` est testé à 100 % (ffmpeg et horloge injectés) ; `retro-merge.ts` (branchement) ne l'est pas.

## 5. Commandes de House Sync

- **Détection** : `PUT /api/cameras/<caméra>/detection?enabled=0|1`. Éteinte : ffmpeg du flux léger arrêté, événement ouvert fermé. House Sync la coupe si les clips de la caméra ne sont pas gardés.
- **Sensibilité** (`sensitivity.ts`) : `PUT .../sensitivity?level=1..5` (3 = seuils de base), sans relancer ffmpeg.
- **Zone** (`zone.ts`) : `PUT .../zone` avec `{"points": [[x, y], ...]}` (parts de 0 à 1) ou `{"points": null}` (toute l'image). La part de pixels changés ne se calcule que dans la zone.
- Zone, sensibilité, durée minimale, feuillage et pluie sont gardés dans `detection.json` (`/data/detection.json`), repris au démarrage, et renvoyés par House Sync chaque minute. Sans ce fichier (premier démarrage) : défauts jusqu'au premier envoi, ce qui a déjà ouvert un événement de feuillage hors zone.

## 5 bis. Pause des analyses (House API, zoom optique)

- `PUT /api/cameras/<caméra>/pause?enabled=0|1` (`GET` rend `{camera, paused}` ; `GET /api/config` porte `paused`). Demandée par House API tant que le zoom optique n'est pas au grand angle (`../../api/src/routes/CLAUDE.md`, « Zoom optique ») : l'objectif qui bouge ferait un clip et l'image zoomée ne correspond plus à la zone.
- **À part de la détection** (§ 5) : House Sync répète `detection`, `eyes`… chaque minute et ne peut pas lever la pause. La détection ne tourne que si elle est allumée **et** non en pause.
- En pause : flux léger et recherche des yeux arrêtés, événement ouvert **fermé tout de suite**. **Continuent** : segments, clips des événements finis, enregistrement à la main (§ 6).
- **En mémoire seulement** (`paused` dans `index.ts`, pas dans `detection.json`) : après un redémarrage, pas de pause tant que l'API ne l'a pas redite (chaque minute).

## 6. Enregistrement manuel

- `GET`, `POST`, `DELETE /api/cameras/<caméra>/record`. `POST` ouvre un événement `manual: true` ; `DELETE` le ferme, sinon arrêt à `MAX_MANUAL_SECONDS`. Un redémarrage le ferme (`closeOrphans`).

## 7. Son des clips (`audio.ts`)

- `AUDIO_CAMERAS` (compose : `voliere-interieur`). Le micro doit être activé dans l'appli Reolink (sinon silence pur).
- Les `.aac` viennent du flux léger, gardés 6 h ; **le son n'est gardé que pour les clips de mouvement**. `buildAudioClip` produit `<CLIPS_DIR>/<id>.aac` calé sur `clip_start` ; l'événement porte `has_audio`. Amplifié de `AUDIO_GAIN_DB`. Segments, clips et copies restent sans son (`-an`).

## 8. API pour House Sync (`server.ts`)

Forme de l'ancienne API Frigate, gardée pour que House Sync n'ait pas changé.

- `GET /api/config`, `GET /api/events` (`after`, `before`, `has_clip`, `in_progress`, `limit`, `merged_after` : événements fusionnés après cet instant, absorbés compris, § 4 ; `labelled_after` : étiquetés après cet instant, § 10), `GET /api/events/<id>`.
- `/clip.mp4`, `/clip.h264.mp4` (404 tant que non faite), `/clip.aac` (404 sans son), `PUT /api/merge-guard` (§ 4), `GET /api/<caméra>/latest.jpg?h=`.

## 9. Recherche des yeux (`eyes.ts`)

- Réglage de House Sync par caméra (éteint par défaut) : `PUT /api/cameras/<caméra>/eyes?enabled=0|1`, répété chaque minute. House Sync ne l'allume que de 30 min après le coucher du soleil à 30 min avant son lever, détection allumée.
- ffmpeg sur les **images clés seulement** du flux principal (peu de processeur). Un reflet est un pixel dans la zone surveillée, clair et bien plus clair que ses voisins de l'image d'avant ; une tache de taille intermédiaire donne un cadre (`findEyes`) : plus petite, du bruit ; plus grande, le corps du chat.
- **Un reflet compte comme un mouvement** (détecteur forcé) et son cadre s'ajoute aux contours (§ 11). L'événement prend l'étiquette `eyes` (violet, `store.setLabel`). Certains passages ne donnent qu'un ou deux reflets (le chat doit regarder la caméra).
- Les anciens événements de `label` `eyes` restent lisibles.

## 10. Étiquette d'un mouvement : feuillage et pluie (`stats.ts`)

**Calculée après coup, pas à la volée** : un événement reste orange (`motion`) jusqu'à ce qu'il soit fini depuis `LABEL_DELAY_SECONDS` (60 s). `classifyEvents` (`index.ts`, toutes les 5 s) étiquette alors sur **tout le mouvement** et pose `labelled_at` (une seule fois : l'étiquette ne change plus). House Sync recopie (`labelled_after`) ; House API en tire `labelled`, que le scan par Claude attend (`../../remote/README.md`).

- **Pourquoi 60 s** : les zones sont notées à l'arrivée du flux léger, en retard sur la 4K (`SHAPES_DELAY_SECONDS`), et le clip se fait quelques secondes après la fin. Si le délai est réglé trop court, ou si le clip n'est pas fait, l'événement est réessayé au tour suivant (bornes `ZONES_SETTLE_SECONDS`, `LABEL_CLIP_WAIT_SECONDS`).
- **Journal des hauteurs** : `appendStats` écrit, par image avec mouvement, la hauteur de **toutes** les zones cherchées **dans la zone surveillée** dans `<RECORDINGS_DIR>/<caméra>/stats/*.jsonl` (6 h). Le journal des contours (§ 11) n'en garde que 8 : pour un événement d'avant le journal des hauteurs, le calcul relit les contours ; `labelled_from` dit d'où viennent les zones (`stats`, `shapes`, `none`).
- **Fenêtre** de calcul décalée de `SHAPES_DELAY_SECONDS` (images notées en retard sur l'événement, qui a été avancé).
- **Aucune zone dans la fenêtre** (clip manuel sans mouvement propre, mouvement hors zone, journaux effacés) : l'étiquette ne bouge pas, `labelled_from: none`, `labelled_at` posé quand même (le scan peut regarder le clip).
- **Feuillage** (réglage par caméra, `PUT .../foliage?zones=0..60`, 0 = coupé, par défaut) : au moins `zones` zones sur une part des images (`FOLIAGE_SHARE`) : étiquette `foliage` (vert).
- **Priorité** : `eyes` (posé en direct, jamais écrasé) > `rain` > `foliage` > `motion`.

## 10 ter. Pluie

- Réglage par caméra (`PUT .../rain?zones=0..60&height=1..100`, zones 0 = coupé, par défaut) : la pluie fait des zones **allongées à la verticale** (les mêmes que les contours rouges du clip).
- **`zones` par minute, en moyenne** : toutes les zones d'au moins `height` % de hauteur, toutes images confondues, divisées par la durée **du clip** (marges comprises, au moins `MIN_RAIN_SECONDS`) et ramenées à la minute (`tallPerMinute`) ; au-dessus de `zones` : `rain` (bleu). Une zone qui reste plusieurs images compte à chaque image. Un long et un court mouvement se comparent donc au même seuil. Calculé une fois, avec l'étiquette.

## 11. Contours du mouvement (`shapes.ts`)

- `changedShapes` (`detector.ts`) donne les enveloppes convexes des zones changées ; `index.ts` les découpe par la zone (`clipToZone`) et les note dans `<RECORDINGS_DIR>/<caméra>/shapes/*.jsonl` (6 h). `buildShapesClip` produit `<id>.shapes.json` (`has_shapes`).
- **Décalage** : le flux léger arrive environ 2,8 s après la 4K. `SHAPES_DELAY_SECONDS` (réglé à l'œil) avance les contours **et** le début et la fin de l'événement (`store.open`, `store.close`) : la barre orange de la frise commence au premier contour.
- Clips antérieurs : pas de contours (404), rien n'est retraité. **Jamais écrits dans la vidéo** : House Sync copie le fichier, House API le sert (`/clips/<id>/shapes`), la WebApp dessine par-dessus.
