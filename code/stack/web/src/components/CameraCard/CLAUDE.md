# CameraCard – le détail d'une caméra

Conteneur de `CameraCard` de `@house/ui` (`../../../../ui/src/components/CLAUDE.md`). Depuis la mosaïque : `../CameraMosaic/CLAUDE.md`. Frise : `../Timeline/CLAUDE.md`.

`App` donne une `key` par caméra : l'écran est recréé à chaque changement, rien de la précédente ne reste (lampe, prise, zone, clip, son).

## Direct

- `<img src="/stream?camera=…">` : MJPEG relayé par l'API depuis go2rtc, session par cookie (`../../../../docs/securite.md`).
- Sélecteur **L / 4K / Off** sur la vidéo, en haut à droite (`LiveChoice`). **4K par défaut** (`&quality=hd`, recodé par le mini PC : lourd).
- **Sur téléphone seulement**, bouton de **Claude** à côté de « L / 4K / Off », dans les actions (`qualityRow`, un `Tabs` d'une seule option jamais allumée : icône `SiClaude`, `title` « Poser une question à Claude »), seul sur une image passée ou un clip. Il ouvre la fenêtre du chat, le champ de la question prêt (`onAskAi`, `aiFocus` de `components/App`) ; sans `onAskAi`, pas de bouton. Sur grand écran, pas de bouton : le bouton rond de Claude flotte déjà en bas à droite.
- **Sur téléphone, « Caméra suivante »** (triangle, `NEXT_ICON_*`, `NEXT_TITLE`) après le bouton de Claude : ouvre la caméra suivante dans l'ordre de la mosaïque (prop `next`, donnée par `App/UI.tsx`, la première après la dernière) au même instant (image ou clip regardés) et avec le son ; il remplace les repères des autres caméras.
- Le 4K démarre par le flux léger affiché tout de suite ; le 4K le remplace à sa première image (`HD_PRELOAD_CLASS`, `hdReady`).
- Sous 1024 px l'adresse ajoute `&screen=mobile` (`lib/live.ts`).
- Caméra éteinte ou en démarrage : image noire avec le message, retour automatique du direct.

## Image passée et clips

- `SnapshotImage` : image gardée à l'instant choisi. En bas à gauche, son code permanent (en-tête `X-Snapshot-Code` de `GET /snapshot`).
- `ClipPlayer` : `<video>` lu en continu depuis `/clips/id` (morceaux demandés, cookie suffisant), en sourdine et `playsInline`.
- **Pas de choix de version** : H.265 (original) sur PC, H.264 (copie légère) sur téléphone, original partout sans copie légère.
- Appareil qui ne décode pas : un message le dit, avec « Fermer ».
- Événement sans clip : cadre noir qui dit pourquoi.
  - en cours (le clip arrive à la fin du mouvement) ;
  - en copie par House Sync (fini depuis moins de 10 min, `CLIP_WAIT_SECONDS`) ;
  - sans clip pour de bon (`NEVER_CLIP_TEXT` : mode pluie ou brouillard, ou réglage de la caméra).
- **Son des clips** : `voliere-interieur` a un fichier à part (`clip_audio`, `/clips/<id>/audio`) joué avec la vidéo. Si le navigateur refuse (téléphone), bouton « Activer le son ».
- **Contours du mouvement** (`/clips/<id>/shapes`, `clip_shapes`) : polygones rouges posés par-dessus la vidéo. `shapesAt` prend l'image notée la plus proche avant la lecture (0,5 s au plus). Rien sur le direct ni sur les clips d'avant.

## Clips : sauvegarde, partage, enregistrement

- Interrupteur **Sauvegardé / Non sauvegardé** (`PUT /clips/<id>/saved`), grand écran seulement. Un clip sauvegardé n'est jamais effacé ; les autres le sont après la durée de garde de House Sync (15 jours par défaut). L'état s'affiche tout de suite (`savedChoice`) et revient en arrière si l'API refuse.
- **Partager** (`ShareButton`, `lib/shareClip.ts` ; un bouton **icône** de partage, étiquette « Partager » en info-bulle) : clips sauvegardés dans SavedClips ; dans le détail d'une caméra, **seulement sur téléphone**, pour le clip regardé (vidéo légère).
  - La vidéo légère est téléchargée, puis `navigator.share({ files })` ; sans partage de fichier (ordinateurs), elle est téléchargée.
  - Si la vidéo a mis trop de temps à charger, le navigateur refuse le menu (`NotAllowedError`) : le bouton garde le fichier et passe à « Prêt : touche pour partager » ; le second toucher ouvre le menu aussitôt.
  - Demande HTTPS avec la CA de la maison. Un lien ne servirait à rien : le clip n'est lisible qu'avec la session.
- **Enregistrer** (`lib/useRecording.ts`, `/record`, `components/RecordButton`) : rond en haut à gauche de la vidéo, aussi sur téléphone.
  - Gris au repos, rouge qui pulse en cours ; un clic commence, un second termine ; arrêt automatique à 3 min.
  - Le clip est copié par House Sync quel que soit le réglage « Clips vidéo », visible dans la frise en environ 1 min, **sauvegardé d'office**.
  - Une page rouverte retrouve un enregistrement en cours.

## Cacher les composants

- `components/CleanToggle` : un œil en haut à gauche de la vidéo (à côté du rond d'enregistrement), **cache d'un coup** tout ce qui est posé sur la vidéo : repères des autres caméras et leur bouton, indicateurs (température, lampe, prise, pluie, yeux), heure, retour (✕ sur téléphone), actions (« L / 4K », Claude, caméra suivante, sauvegarde, partage, zone…), « ⛶ », son, rond d'enregistrement, **barre d'avancement et contours du mouvement** du clip (`clean` de `ClipPlayer`, `hideControls` de `@house/ui`). Un clic sur la vidéo lance ou arrête toujours le clip.
- Montré par défaut ; l'état est celui de l'écran (la `key` par caméra le remet à zéro).

## Œil de la recherche des yeux

- 👁️ dans les indicateurs (`CameraIndicators`, à gauche de la vidéo comme 🌧️ et 💨), quand la recherche des yeux tourne sur la caméra (`camera.eyes`, champ `eyes` de `GET /direct`, rangé par House Sync). Réglage et heures : `../../../../sync/src/CLAUDE.md`. Cliquable (infobulle).
- Les cadres des yeux sont dans les contours du clip (même polygones rouges que le mouvement).

## Son du direct

- `components/LiveAudio` : haut-parleur sur la vidéo, en bas à droite (slot `sound`) ; caméra allumée, pas pendant un clip.
- Ouvre `/audio?camera=` (flux AAC relayé de go2rtc) à la demande ; rien avant le clic.
- **Le son se garde** d'une caméra à l'autre (`initialSound`, `openSound` de `App`) et en vue en grand sans coupure : le lecteur est tenu hors du composant (`LiveAudio/session.ts`), le nouveau bouton le reprend, la coupure du premier a lieu après 400 ms.
- Micro Reolink très faible (-50 à -60 dB) : gain ×32 et limiteur (Web Audio). Le micro doit être activé dans l'appli Reolink, sinon le cadre devient rouge ("Pas de son").

## Repères des autres caméras

- La boîte du média (`MEDIA_HOST_CLASS`) arrondit et rogne : images et vidéos n'ont ni bordure ni arrondi propres.
- Les icônes posées sur la vidéo (repères, lampe, chauffage) ont le même rond que sur la carte (`components/MapIcon`).
- `components/CameraMarkers` : une icône par **autre caméra**, sur le direct, l'image passée et les clips (pas pendant la modification de la zone). **Grand écran seulement** (`markersAvailable = !mobile && …`) : sur téléphone, ni repères ni leur bouton, « Caméra suivante » les remplace.
- Un clic ouvre cette caméra **à la même seconde** et avec le son (`onOpenCamera(nom, instant, undefined, son)`, `initialCursor` ; `initialRate` n'est plus lu).
- **Une caméra éteinte (PoE coupé, `lib/useOffCameras.ts`) a un repère grisé mais cliquable** (`inactive`) : on l'ouvre pour la rallumer.
- Sous 1024 px, un repère hors de l'image est collé au bord (`max-lg:` + `clamp`, `CameraMarkers/constants.ts`) ; la place enregistrée ne change pas.
- **Orientation** : `MARKER_ROTATIONS` (`CameraMarkers/constants.ts`), par caméra regardée puis caméra du repère (l'icône de base regarde à droite). Sur `voliere-toit` : `salon-de-jardin` 180°, `voliere-exterieur` 90° (vers le bas), `voliere-interieur` 270° (vers le haut). Sur `voliere-interieur` : `salon-de-jardin` 180°, `voliere-exterieur` 90°. Sur `voliere-exterieur` : `voliere-toit` 90°, `voliere-interieur` 90°. Sur `salon-de-jardin` : `voliere-exterieur` 270° (quart de tour à gauche), `voliere-toit` et `voliere-interieur` 90° (à droite).
- Places : `lib/useMarkers.ts` (`GET /markers`, `PUT /markers/<caméra>`) ; sans liste, alignés en haut.
- `MARKERS_EDITABLE` est à `false` : places figées. À `true` : glisser (au-delà de 5 px), clic droit pour retirer.
- `components/MarkersToggle` (à côté du son) les cache ; choix dans `localStorage` `house-markers-hidden`.

## Mesures posées sur la vidéo

- **Température du détecteur** en bas à gauche, en direct seulement. `CAMERA_SENSOR` (`constants.ts`) : `voliere-exterieur` donne « motion exterieur » (57), `voliere-interieur` donne « motion interieur » (54). Lue par `lib/useSensors.ts` (`/hue/sensors`, 30 s).
- **À côté, pour `voliere-interieur`** (`CameraIndicators`) :
  - le rond de la lampe « Perruche » (`CAMERA_LAMP` = 26, `lib/useLamp.ts`, 5 s) ;
  - le carré de la prise (`PlugSquare`, vert allumée, rouge éteinte) ;
  - Les symboles 🌧️ / ☔ / 🌫️ / 💨 / 🏃 / 👁️ sont posés seuls (`SYMBOL_CLASS`, sans boîte) ; seules les températures gardent leur boîte.
  - 🌧️ / ☔ si le champ `rain` de `GET /direct` est vrai (mode pluie allumé et il pleut) ; 💨 pour le mode vent (au-dessus de 20 km/h) ; 🌫️ pour le mode brouillard (la nuit seulement) ;
  - 🏃 (« Détection de mouvement active ») si le champ `motion` de `GET /direct` est vrai : House Sync a allumé la détection chez l'enregistreur (`settings.motion_now` : clips gardés maintenant selon les réglages, ni pluie, ni brouillard, ni vent) et le zoom optique ne la met pas en pause ; rien sinon.
- Chaque indicateur est cliquable (`components/IndicatorHint`) : infobulle fermée par un autre clic, Échap ou 6 s ; le clic n'ouvre pas la caméra. **Sauf la lampe et le chauffage** (vignettes de la mosaïque et page de la caméra) : un clic allume ou éteint la lampe Hue (`useLampControl`, rien si injoignable) ou la prise (`usePlugControl`) : éteinte, le clic propose 5, 15 ou 30 min (`PLUG_MINUTES`, l'API ne l'allume jamais sans durée), allumée il l'éteint ; l'état rendu par l'API s'affiche tout de suite, l'explication reste en titre (survol).
- **Heure** (`lib/useClock.ts`, `clock`) : en vue en grand, en bas à droite, **date avec l'année puis heure avec secondes** (`formatStamp(t, true)` : « 02/12/2026 18:30:05 ») ; direct = maintenant, **pendant un clip l'heure de sa lecture** (début du clip, puis `playhead` qui avance avec la vidéo), sur une image l'heure du curseur. Hors vue en grand, la frise a un bloc date et heure après les durées (`formatStamp(t)` : « 02/12 18:30:05 », sans l'année ; pleine largeur sur téléphone).

## Alimentation

- **« Off » coupe le PoE du port du switch** (`/poe`, `lib/usePower.ts`) ; « L » ou « 4K » le rend. Plus de bouton Éteindre / Allumer.
- « Off » n'existe que si le switch est configuré. Un ordre en route ignore les autres clics. Switch muet : « Le switch n'a pas répondu. »
- État lu toutes les 10 s (3 s pendant un démarrage), dans la lecture partagée de `/poe` (`powerPoll`) : un ordre met à jour toutes les vignettes.
- Page cachée : le direct est coupé (`usePageVisible`), il revient au retour.

## Zone de surveillance

- `lib/useZone.ts`, `ZoneEditor`, `/zones` : bouton « Zone de surveillance » en direct, grand écran seulement.
- Polygone à réduire en glissant les coins ; rond au milieu d'un côté = nouveau sommet ; double clic ou clic droit sur un sommet = retrait ; « Toute l'image » remet tout.
- Enregistrée au relâchement (`PUT /zones/<caméra>`, `null` = toute l'image), appliquée par l'enregistreur dans la minute. Zoom au doigt coupé pendant le dessin.

## Caméra posée de côté

- Orientation « portrait » réglée dans House Sync : `camera.orientation` (direct), `event.orientation` (clip) ; une image prend celle de l'événement le plus récent avant son instant (`orientationShown`).
- Le média est tourné d'un quart de tour horaire (`components/RotatedMedia`, cadre 9/16, 298 px de large au plus). Textes remis droits (`upright`).
- Commandes du clip droites sous la vidéo (`controlsHost`).
- Sur téléphone, la vue en grand reste en portrait (`useBigView(turned)`, `portraitMedia`).
- Dans Home : `components/PortraitClip` (`../Home/CLAUDE.md`).

## Vue en grand et zoom

- `lib/useBigView.ts` : état de la page d'abord, puis `requestFullscreen` et verrou paysage ; un refus ne gêne pas.
- Verrou refusé et écran droit : le plein écran réel est quitté (il imposerait `transform: none`, cas du mode mobile de Chrome). Écran resté en portrait : vue tournée par CSS (`portrait:`).
- Zoom (`lib/usePinchZoom.ts`, jusqu'à ×6, `mediaGesture`) :
  - doigts : pincer, déplacer, double toucher (×5 sur le point touché, `DOUBLE_TAP_SCALE`) ; actif en vue en grand et sur la vidéo du téléphone ;
  - molette : **seulement en vue en grand** (sinon la page défile) ;
  - remis à zéro à l'entrée, à la sortie et au changement de média.
- **Zoom optique** (`lib/useOpticalZoom.ts`, `GET`/`PUT /cameras/<nom>/zoom` ; en production pour `pommier` seulement, `CAMERA_ZOOMS=pommier:7`, voir `api/src/routes/CLAUDE.md`) : pour une caméra à objectif motorisé, **sur le direct, caméra allumée** (ni clip ni image passée).
  - **Boutons ×1 à ×5** (`OPTICAL_ZOOM_OPTIONS`, `goTo`) sous « L / 4K » sur la vidéo (dans les actions sur téléphone) : l'objectif va droit au niveau, le plus proche est allumé. Pendant le zoom, et 20 s après le retour à ×1 (trajet et mise au point), l'API met en pause la détection de mouvement de la caméra.
  - La position est lue à l'ouverture de la vue en grand ; si l'API ne répond pas (404 : pas d'objectif motorisé, 502 : caméra muette), il n'y a pas d'étage optique et rien ne change.
  - `CameraCard` ne donne **pas** l'étage optique à `usePinchZoom` : molette, pincement et déplacement sont numériques. L'étage (`OpticalStage`) ne sert que si on le passe : alors le double toucher à l'échelle 1 zoome l'objectif à fond (`zoomBy(5)`) ou le ramène en grand angle (`zoomBy(1/5)`), puis `commit()` ; sur une image déjà zoomée numériquement, il revient à la taille normale. Le niveau « Zoom ×N » reste affiché si le hook lit une position.
  - La position visée change tout de suite à l'écran et part à l'API 300 ms après le dernier cran de molette, ou dès que les doigts se lèvent ; une requête à la fois, la dernière valeur gagne ; un échec est ignoré. L'objectif met quelques secondes à suivre.
  - Le niveau (« Zoom ×3,2 », de ×1 à ×5, calculé de la position sur sa plage : `zoomLabel`) s'affiche en bas à gauche pendant le geste et s'efface en fondu après 1,5 s, même quand les composants sont cachés.
  - Le zoom optique n'est pas remis à zéro à la sortie : c'est l'objectif de la caméra, l'enregistrement le suit aussi.

## Frise : image choisie

- **Plus de défilement des images** (`FastScroll` supprimé) : la frise reçoit `rate={0}` et pas de `stepRef` ; une image choisie sur la frise reste affichée (`SnapshotImage`, `fadeFor(0)`).
- Sous la vidéo (pas en vue en grand), seulement l'heure (`ValueChips`) à côté des raccourcis de la frise. Le filtre « Tous / Claude » (`localStorage` `house-clips-filter`, plus lu) a été retiré le 1er déc 2026 : la frise ne montre de toute façon que les clips regardés par Claude (`lib/clipShown.ts`, voir `../Timeline/CLAUDE.md`).
