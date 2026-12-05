# motion/src – ce que fait l'enregistreur

Vue d'ensemble et réglages : `../CLAUDE.md`. Par caméra de `CAMERAS` :

## 1. Segments

- Flux `rtsp://go2rtc:8554/<caméra>_main` (4K H.265), `-c copy -f segment`, segments de `SEGMENT_SECONDS` (10 s).
- Fichiers `data/recordings/<caméra>/<heure en secondes>.ts`, gardés `RETENTION_HOURS` (6 h), nettoyage chaque minute.

## 2. Détection

- Flux léger `<caméra>_sub` : images grises 160×90, 5 par seconde, comparées à la précédente (`detector.ts`).
- Un événement s'ouvre quand le mouvement dure au moins `minSeconds` (1 par défaut, 0 à 30 par caméra : `PUT /api/cameras/<caméra>/min-seconds?seconds=N`, 0 = le premier mouvement compte). Il commence à l'instant où le mouvement a commencé.
- Un calme de plus de `GAP_SECONDS` (1 s) avant `minSeconds` fait oublier le début (goutte, insecte, parasite). Pas de filtre pluie : la durée minimale s'en charge.
- Fermeture après `END_SECONDS` de calme, ou au bout de `MAX_EVENT_SECONDS` (5 min, `detector.ts`) même si ça bouge encore : un mouvement qui continue ouvre alors un nouvel événement (un bruit continu gardait un événement ouvert plus de 30 min, 30 nov 2026). Une part de pixels au-delà de `lightChangeThreshold` = changement de lumière, ignoré.
- Un ffmpeg sans image depuis 20 s est relancé ; un mouvement ouvert quand ffmpeg s'arrête est fermé.

## 3. Clips

- Fait quand tous les segments sont écrits (`postSeconds` après la fin + un segment + 3 s).
- Segments de `start − PRE_SECONDS` à `end + POST_SECONDS` mis bout à bout, MP4 sans transcodage (`-tag:v hvc1` pour H.265, `VIDEO_TAG`), dans `<CLIPS_DIR>/<id>.mp4` (sur le mini PC `data/clips/clips/`).
- Début réel gardé dans `clip_start`, envoyé à House Sync dans l'en-tête `X-Clip-Start`.
- **Copie légère** `<id>.h264.mp4` : H.264 720p, 300 kb/s à 1 Mb/s (`buildWebClip`, `libx264 veryfast crf 28`, écrite en `.part.mp4` puis renommée). Nécessaire : la 4K H.265 n'est lue que par Safari et quelques Chrome.
- Les clips sans copie la reçoivent au démarrage ; un clip illisible n'est pas réessayé avant le prochain démarrage ; les segments vides sont sautés.

## 4. Fusion après coup (`merge.ts`)

Retirée le 1er déc 2026 (elle retardait l'étiquette et le scan par Claude), **remise le 2 déc 2026** : l'étiquette et le scan restent à 60 s, et la fusion vient ensuite. Un mouvement qui reprend peu après un autre donne deux clips qui se chevauchent un peu (marges 5 s, segments 10 s) ; ils sont réunis en un seul **30 min après la fin du dernier**.

- **Chaîne** (`findMergeGroups`) : des événements d'une **même caméra** forment une chaîne tant que le clip du suivant commence avant la fin possible du précédent (fin + marge d'après + un segment ; sans `clip_start`, 25 s avant le mouvement). Un événement encore ouvert coupe la chaîne. Une chaîne couvre au plus `MAX_MERGED_SECONDS` (600 s, du début du premier à la fin du dernier) : la suite fait une autre chaîne (30 nov 2026 : 23 clips s'étaient fusionnés en 1 h 15).
- **Quand** : `mergeOverlaps` (`index.ts`), **chaque minute** ; un groupe est fusionné quand son dernier événement est fini depuis `MERGE_DELAY_MINUTES` (30, compose).
- **Le plus ancien survit** (même identifiant) : fin repoussée à la fin du dernier, clips effacés (original, copie légère, son, contours) et **refaits au tour suivant pour toute la plage**, étiquette (pluie, feuillage) recalculée sur le tout (`labelled_at` effacé, puis posé de nouveau). Les autres sont **absorbés** (`merged_into`, `merged_at`) : plus listés, sans clip, gardés pour que House Sync les retire (`GET /api/events?merged_after=`, § 8).
- **Jamais fusionnés** : un groupe qui contient un clip **sauvegardé** (clips à garder, dont ceux enregistrés à la main), ou un clip **lancé à la main**. Le groupe entier reste tel quel. Un clip **violet** (`eyes`) se fusionne : le survivant reste violet (`merge()` de `events.ts`, `updateSurvivor` de `retroMerge.ts`). L'enregistreur ne connaît pas les clips sauvegardés : House Sync lui envoie chaque minute `PUT /api/merge-guard` `{"saved": [id…], "gone": [id…]}` (les identifiants récents seulement, 8 h). **Sans cette liste récente (jamais reçue, ou depuis plus de 5 min), rien n'est fusionné.**
- **Clips supprimés** (`gone`) : un clip que House Sync a supprimé parce que Claude n'y voyait rien n'existe plus : il n'entre dans aucune chaîne (il ne relie pas ses voisins) et rien n'est fusionné avec lui.
- **Catégorie** : l'enregistreur ne sait rien de ce que Claude voit. La catégorie du clip fusionné est **calculée par House API** à partir des clips fusionnés (`api/src/routes/CLAUDE.md`) ; House Sync garde le lien dans sa table `merges` (`sync/src/CLAUDE.md`).
- Anciens événements d'avant le 1er déc 2026 : un absorbé d'avant reste caché comme un absorbé d'aujourd'hui.

## 4 bis. Rattrapage pour les anciens clips (à la main, `retroMerge.ts`)

La fusion normale refait le clip depuis les **segments**, gardés 6 h. Pour un clip plus vieux, il ne reste que les fichiers clip : `retro-merge.ts` les fusionne **d'après ces fichiers**. **Jamais lancé automatiquement** (pas de minuteur) ; l'utilisateur le déclenche après le rattrapage du scan.

```
cd ~/house/code/phase0
docker compose run --rm --no-deps --user "$(id -u)" -v "$PWD/data/backup:/backup" motion node src/retro-merge.ts --dry-run   # liste, ne touche à rien
docker compose run --rm --no-deps --user "$(id -u)" -v "$PWD/data/backup:/backup" motion node src/retro-merge.ts             # fait
```

Options : `--dry-run`, `--camera <nom>`, `--before <secondes depuis 1970>` (défaut : il y a 7 h, donc ce que la fusion normale ne peut plus faire). Avant le vrai passage : copie cohérente de `events.db` (`sqlite3.backup`), comme pour tout changement de la base.

- **Mêmes règles** que la fusion normale (`findMergeGroups`, mêmes marges, `MAX_MERGED_SECONDS`, délai de 30 min) : même caméra, groupe avec un clip sauvegardé (`saved-clips` de `house_state`, liste illisible : rien n'est fait) jamais fusionné (un violet l'est, le survivant devient violet), chaîne de 10 min au plus. Un événement sans fichier clip ou sans `clip_started_at` n'entre pas dans une chaîne.
- **Sans doublon d'image** : l'assemblage (`ffmpeg -f concat -c copy`, sans transcodage) donne à chaque clip suivant un `inpoint` : ce que le précédent couvre déjà (d'après `clip_started_at` et la durée lue par `ffprobe`) est rogné. Un clip entièrement couvert n'ajoute rien. Les coupes tombent sur les images clés (segments de 10 s alignés) ; au pire quelques images en trop ou en moins.
- Le survivant (le plus ancien) reçoit le clip assemblé, sa copie légère H.264 (`buildWebClip`, refaite), le son **si tous les clips en ont** (sinon abandonné : il ne serait plus calé), les contours de tous (décalés du début de chaque clip). Sa fin est celle du dernier ; son étiquette (couleur) ne change pas. Les absorbés vont dans la table `merges` et leurs événements sont retirés : **l'API en tire la catégorie la plus importante**, les notes du gagnant (§ 4).
- **Aucun original supprimé** : tous les fichiers des clips du groupe, le survivant d'avant compris (clip, copie légère, son, contours), sont **déplacés** dans `data/backup/manual/merged-originals/<AAAAMMJJ>/<caméra>/`. Ordre : fichiers temporaires construits, originaux déplacés, nouveaux fichiers en place, puis la base (une transaction). Un échec avant le déplacement laisse tout tel quel ; si la base échoue après, le journal le dit et les originaux sont dans ce dossier.
- Écrit dans `events.db` pendant que House Sync tourne (attente de 10 s si la base est occupée). Rien d'autre n'est modifié. Code `retroMerge.ts` (ffmpeg et horloge injectés, testé à 100 % dans `retroMerge.test.ts`), `retro-merge.ts` (branchement, non testé : ffmpeg réel).

## 5. Commandes de House Sync

- **Détection** : `PUT /api/cameras/<caméra>/detection?enabled=0|1`. Éteinte : ffmpeg du flux léger arrêté, événement ouvert fermé. Allumée par défaut ; House Sync la coupe si les clips de la caméra ne sont pas gardés et répète son état chaque minute.
- **Sensibilité** (`sensitivity.ts`) : `PUT .../sensitivity?level=1..5` (3 = seuils de base). Niveau 5 : seuils à 0,45 et 0,3 fois la base ; niveau 1 : 1,6 et 3 fois. Appliqué sans relancer ffmpeg.
- **Zone** (`zone.ts`) : `PUT .../zone` avec `{"points": [[x, y], ...]}` (3 à 1000 sommets, parts de 0 à 1) ou `{"points": null}` (toute l'image).
  - Polygone converti en masque sur l'image 160×90 ; la part de pixels changés ne se calcule que dans la zone.
  - Un polygone qui couvre tout ou rien ne met pas de masque.
- Zone, sensibilité et durée minimale sont gardées dans `detection.json` (à côté de `events.json`, `/data/detection.json`) et reprises au démarrage ; House Sync les renvoie chaque minute. Sans ce fichier (premier démarrage), retour aux défauts (3, toute l'image) jusqu'au premier envoi : un mouvement de feuillage hors zone pouvait alors ouvrir un événement (vu le 19 nov. 2026 à 2 h 48).


## 5 bis. Pause des analyses (House API, zoom optique)

- `PUT /api/cameras/<caméra>/pause?enabled=0|1` (400 sans `enabled` valant 0 ou 1, 404 caméra inconnue) ; `GET` sur la même adresse rend `{camera, paused}` ; `GET /api/config` porte aussi `paused` par caméra.
- Demandée par House API tant que le zoom optique de la caméra n'est pas au grand angle (`../../api/src/routes/CLAUDE.md`, « Zoom optique ») : l'objectif qui bouge ferait un clip, et l'image zoomée ne correspond plus à la zone.
- **À part de la détection** (§ 5) : House Sync répète `detection`, `eyes`… chaque minute et ne peut pas lever la pause. La détection ne tourne que si elle est allumée **et** que la caméra n'est pas en pause.
- En pause : flux léger arrêté (pas de mouvement, pas de contours ni de hauteurs notés, donc pas de feuillage ni de pluie), recherche des yeux arrêtée, aucun événement ouvert (celui qui l'est est **fermé tout de suite**).
- **Continuent** : les segments, les clips des événements déjà finis, l'enregistrement à la main (§ 6).
- **En mémoire seulement** (`paused` dans `index.ts`, pas dans `detection.json`) : après un redémarrage, pas de pause tant que l'API ne l'a pas redite (elle la redit chaque minute). Une ligne de journal par changement (`analyses en pause`, `analyses reprises`).

## 6. Enregistrement manuel

- `GET`, `POST`, `DELETE /api/cameras/<caméra>/record` (bouton « Enregistrer un clip »).
- `POST` ouvre un événement `manual: true` ; `DELETE` le ferme, sinon arrêt à 3 minutes (`MAX_MANUAL_SECONDS`). Clip fait comme un vrai mouvement. Un redémarrage le ferme (`closeOrphans`).

## 7. Son des clips (`audio.ts`)

- `AUDIO_CAMERAS` (vide par défaut ; compose : `voliere-interieur`). Le micro doit être activé dans l'appli Reolink (sinon silence pur, −91 dB).
- ffmpeg copie la piste audio du flux léger (AAC 16 kHz mono) en fichiers `.aac` de `AUDIO_SEGMENT_SECONDS` (10 s) dans `<RECORDINGS_DIR>/<caméra>/audio/`, gardés 6 h. **Le son n'est gardé que pour les clips de mouvement.**
- `buildAudioClip` produit `<CLIPS_DIR>/<id>.aac` : fichiers concaténés, coupés au début de la vidéo (`clip_start`, à 64 ms près) et à sa fin. L'événement porte `has_audio`.
- Amplifié de `AUDIO_GAIN_DB` (24 dB, avec limiteur ; 0 = tel quel). Segments, clips et copies restent sans son (`-an`).

## 8. API pour House Sync (`server.ts`)

Forme de l'ancienne API Frigate, gardée pour que House Sync n'ait pas changé.

- `GET /api/config`, `GET /api/events` (`after`, `before`, `has_clip`, `in_progress`, `limit`, `merged_after` : les événements fusionnés après cet instant, absorbés compris, au lieu de la liste normale, § 4 ; `labelled_after` : ceux dont l'étiquette a été calculée après cet instant, § 10), `GET /api/events/<id>`. Chaque événement porte `labelled_at` une fois étiqueté.
- `/clip.mp4` (original), `/clip.h264.mp4` (copie légère, 404 tant que non faite), `/clip.aac` (404 sans son).
- `PUT /api/merge-guard` (House Sync, § 4).
- `GET /api/<caméra>/latest.jpg?h=` : image du flux principal prise par go2rtc.

## 9. Recherche des yeux (`eyes.ts`)

- **Réglage de House Sync** (réglage « Recherche des yeux » de chaque caméra, à côté du mode pluie, éteint par défaut) : `PUT /api/cameras/<caméra>/eyes?enabled=0|1`, répété chaque minute. House Sync ne l'allume que **de 30 min après le coucher du soleil à 30 min avant son lever**, quand la détection de la caméra tourne.
- Allumée, un ffmpeg lit le flux principal `<caméra>_main` en **images clés seulement** (`-skip_frame nokey`, une toutes les 2 s : peu de processeur), réduites à 1280×720 en gris. Chacune est comparée à la précédente (au moins 1,5 s avant).
- Un pixel est un reflet s'il est **dans la zone surveillée**, clair (≥ 235) et d'au moins 150 plus clair que tous les pixels voisins (±2 px) de l'image d'avant. Les pixels voisins (2 px) sont groupés ; une tache de 2 à 150 pixels donne un cadre (`findEyes`). Plus petite : bruit ; plus grande : le corps du chat.
- **Un reflet compte comme un mouvement** (le détecteur est forcé tant que des yeux ont été vus depuis 1,5 s) et son cadre est ajouté aux contours (§11) : la vidéo des clips le dessine en rouge comme le mouvement.
- L'événement où des yeux sont vus prend l'étiquette `eyes` (`store.setLabel`) : la frise de la WebApp le montre en violet.
- Les yeux n'apparaissent que quand le chat regarde la caméra : à 1 image toutes les 2 s, certains passages ne donnent qu'un ou deux reflets.
- La suppression de l'ancienne recherche (`POST /api/eyes`, `trigger.ts`) date de novembre 2026 ; les anciens événements de `label` `eyes` restent lisibles.

## 10. Étiquette d'un mouvement : feuillage et pluie (`stats.ts`)

**Calculée après coup, pas à la volée** : un événement reste orange (`motion`) jusqu'à ce qu'il soit fini depuis `LABEL_DELAY_SECONDS` (60 s, compose). `classifyEvents` (`index.ts`, **toutes les 5 s**, au début du tour des clips) donne alors à chaque événement non étiqueté son étiquette, calculée sur **tout le mouvement**, et note `labelled_at` (une seule fois : l'étiquette ne change plus). House Sync recopie les étiquettes et cet instant (`GET /api/events?labelled_after=`) ; House API en tire `labelled`, que le scan par Claude attend (`../../remote/README.md`).

- **Pourquoi 60 s** : les zones sont notées à l'arrivée du flux léger, au plus tard `SHAPES_DELAY_SECONDS` + 1 s après la fin (la fenêtre ci-dessous ; l'événement se ferme d'ailleurs `END_SECONDS` = 5 s après le dernier mouvement, donc la fenêtre est en général complète à sa fermeture) ; le clip est fait `postSeconds` + un segment + 3 s après la fin (18 s, plus la file des clips). 60 s laisse une large marge. En pratique : étiquette 60 à 65 s après la fin.
- **Réessais** : tant que des zones peuvent encore s'écrire (moins de `ZONES_SETTLE_SECONDS` = 5 s après la fin de la fenêtre, si le délai est réglé trop court), ou tant que le clip n'est pas fait (au plus `LABEL_CLIP_WAIT_SECONDS` = 10 min : sa durée réelle compte pour la pluie et `tagShapesClip` donne leur type aux contours du clip), l'événement est réessayé au tour suivant.

- **Journal des hauteurs** : à chaque image avec mouvement, `appendStats` écrit `{t, h: [hauteur en % de l'image de chaque zone]}` (**toutes** les zones cherchées, jusqu'à 60, `COUNTED_SHAPES` ; le journal des contours § 11 n'en garde que 8) dans `<RECORDINGS_DIR>/<caméra>/stats/<tranche de 10 min>.jsonl`, gardé comme les segments (6 h). Les zones sont celles **dans la zone surveillée**.
- **Fenêtre** : de `start_time + SHAPES_DELAY_SECONDS − 1` à `end_time + SHAPES_DELAY_SECONDS + 1` (les images sont notées à l'arrivée du flux léger, en retard sur l'événement qui a été avancé).
- **Feuillage** (réglage par caméra de House Sync, `PUT /api/cameras/<caméra>/foliage?zones=0..60`, 0 = coupé, par défaut) : au moins `zones` zones sur **30 % des images** du mouvement (`FOLIAGE_SHARE`, au moins 5 images) : étiquette `foliage` (vert dans la frise).
- **Pluie** (§ 10 ter) : étiquette `rain` (bleu). **Priorité** : `eyes` (violet, posé en direct, jamais écrasé) > `rain` > `foliage` > `motion`.
- **Événement d'avant le journal des hauteurs** : le calcul relit le journal des contours (§ 11, `readShapeStats`, 8 zones par image au plus, les plus grandes) ; `labelled_from` dit d'où viennent les zones (`stats`, `shapes` ou `none`).
- **Aucune zone dans la fenêtre** une fois les réessais passés (clip manuel sans mouvement propre, mouvement hors zone, journaux effacés au bout de 6 h) : il ne peut plus s'en écrire, l'étiquette ne bouge pas, `labelled_from: none`, `labelled_at` posé (le scan peut regarder le clip).
- Gardé dans `detection.json` avec la zone et la sensibilité (clés `foliage` et `rain`).

## 10 ter. Pluie

- Réglage par caméra de House Sync (`PUT /api/cameras/<caméra>/rain?zones=0..60&height=1..100`, zones 0 = coupé, par défaut ; hauteur de 10 % par défaut) : la pluie fait des zones **allongées à la verticale** (les mêmes que les contours rouges du clip, regroupement à 3 pixels, `GROUP_DISTANCE`).
- **`zones` par minute, en moyenne** : on compte toutes les zones d'au moins `height` % de hauteur, toutes images confondues, on les divise par la durée **du clip** (marges de début et de fin comprises, au moins 10 s, `MIN_RAIN_SECONDS`) et on ramène à la minute : sur un clip de 2 min, 6 par minute demandent 12 zones (`tallPerMinute`, `stats.ts`) ; si la moyenne atteint `zones`, l'étiquette est `rain` (**bleu** dans la frise). Une zone qui reste plusieurs images compte à chaque image. Un long mouvement et un court se comparent donc au même seuil.
- Calculé une fois, 1 min après la fin (§ 10), sur le mouvement et la durée de son seul clip.

## 10 bis. Retiré

Le déclenchement d'événement de l'extérieur (`trigger.ts`, `POST …/trigger`) a été retiré en novembre 2026. Les numéros de section sont gardés pour que les renvois ne bougent pas. Les anciens événements de `label` `eyes` restent lisibles dans le fichier.

## 11. Contours du mouvement (`shapes.ts`)

- Par image avec mouvement (assez de pixels, pas un changement de lumière), `changedShapes` (`detector.ts`) regroupe les pixels changés à 3 pixels ou moins (`GROUP_DISTANCE`) et en fait l'enveloppe convexe : 8 polygones au plus, les plus grands.
- `index.ts` découpe chaque polygone par la zone (`clipToZone`, Sutherland-Hodgman) et le note dans `<RECORDINGS_DIR>/<caméra>/shapes/<tranche de 10 min>.jsonl` (gardé comme les segments).
- `buildShapesClip` produit `<id>.shapes.json` : `{frames: [[secondes depuis le début du clip, [[[x, y], ...], ...]], ...]}`. L'événement porte `has_shapes`.
- **Décalage** : le flux léger livre ses images environ 2,8 s après la 4K. `SHAPES_DELAY_SECONDS` (2,77, réglé à l'œil) avance les contours **et** le début et la fin de l'événement (`store.open`, `store.close`) : la barre orange de la frise commence au premier contour.
- Clips antérieurs : pas de contours (404), rien n'est retraité. Jamais écrit dans la vidéo : House Sync copie le fichier, House API le sert (`/clips/<id>/shapes`), la WebApp dessine par-dessus.
