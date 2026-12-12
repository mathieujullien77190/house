# CameraCard – le détail d'une caméra

Conteneur de `CameraCard` de `@house/ui` (`../../../../ui/src/components/CLAUDE.md`). Depuis la mosaïque : `../CameraMosaic/CLAUDE.md`. Frise : `../Timeline/CLAUDE.md`. Comportement visible : `docs/`. Le bouton de Claude (téléphone, `onAskAi`) est un `Tabs` d'une option jamais allumée dans `qualityRow`.

`App` donne une `key` par caméra : l'écran est recréé à chaque changement, rien de la précédente ne reste (lampe, prise, zone, clip, son, état de `CleanToggle`).

## Direct

- `<img src="/stream?camera=…">` : MJPEG relayé par l'API depuis go2rtc, session par cookie. **4K par défaut** (`&quality=hd`, recodé par le mini PC : lourd) : le flux léger s'affiche d'abord, le 4K le remplace à sa première image (`HD_PRELOAD_CLASS`, `hdReady`). Sous 1024 px, `&screen=mobile` (`lib/live.ts`).

## Image passée et clips

- `ClipPlayer` : `<video>` lu en continu depuis `/clips/id` (morceaux demandés, cookie suffisant), en sourdine et `playsInline`. **Pas de choix de version** : H.265 (original) sur PC, H.264 (copie légère) sur téléphone, original partout sans copie légère.
- **Son des clips** : `voliere-interieur` a un fichier à part (`clip_audio`, `/clips/<id>/audio`) joué avec la vidéo ; si le navigateur refuse (téléphone), bouton « Activer le son ».
- **Contours du mouvement** (`/clips/<id>/shapes`, `clip_shapes`) : polygones posés sur la vidéo (`shapesAt` : image notée la plus proche avant la lecture). Rien sur le direct ni sur les clips d'avant. Les cadres des yeux (👁️, `camera.eyes` de `GET /direct`, réglage : `../../../../sync/src/CLAUDE.md`) y sont aussi.

## Sauvegarde, partage, enregistrement

- **Partager** (`ShareButton`, `lib/shareClip.ts`) : la vidéo légère est téléchargée puis `navigator.share({ files })` ; sans partage de fichier, téléchargée. Si le chargement a pris trop de temps, le navigateur refuse (`NotAllowedError`) : le bouton garde le fichier et passe à « Prêt : touche pour partager » (le second toucher ouvre le menu aussitôt). Pas de lien : le clip n'est lisible qu'avec la session. Dans le détail d'une caméra, seulement sur téléphone.
- **Enregistrer** (`lib/useRecording.ts`, `/record`, `components/RecordButton`) : arrêt automatique à 3 min ; le clip est copié par House Sync quel que soit le réglage « Clips vidéo » et **sauvegardé d'office** ; une page rouverte retrouve un enregistrement en cours.

## Son du direct

- `components/LiveAudio` ouvre `/audio?camera=` (AAC relayé de go2rtc) à la demande, rien avant le clic.
- **Le son se garde** d'une caméra à l'autre (`initialSound`, `openSound` de `App`) et en vue en grand sans coupure : le lecteur est tenu hors du composant (`LiveAudio/session.ts`), le nouveau bouton le reprend, la coupure du premier a lieu après un court délai.
- Micro Reolink très faible : gain ×32 et limiteur (Web Audio). Le micro doit être activé dans l'appli Reolink, sinon le cadre devient rouge (« Pas de son »).

## Passer à une autre caméra

- La boîte du média (`MEDIA_HOST_CLASS`) arrondit et rogne : images et vidéos n'ont ni bordure ni arrondi propres.
- Plus de repères sur la vidéo (composants supprimés ; les routes `/markers` de l'API et `fetchMarkers`/`putMarkers` restent). À la place « Caméra précédente / suivante » (`previous`, `next` de `App/UI.tsx`, ordre de la mosaïque, circulaire) : ouvrent la voisine **à la même seconde** et avec le son (`onOpenCamera(nom, instant, undefined, son)`).

## Mesures posées sur la vidéo

- `CAMERA_SENSOR` (`constants.ts`) associe une caméra à son détecteur Hue (`lib/useSensors.ts`, `/hue/sensors`). Pour `voliere-interieur`, `CameraIndicators` ajoute la lampe « Perruche » (`CAMERA_LAMP`, `lib/useLamp.ts`) et le carré de la prise. Dès `lg`, un curseur d'intensité de cette lampe (`../LampSlider`) suit le rond, sur la vignette comme sur la caméra ouverte ; le pont n'est appelé qu'au relâchement, une lampe éteinte s'allume. Les symboles 🌧️ ☔ 🌫️ 💨 🏃 👁️ sont posés seuls (`SYMBOL_CLASS`).
- Champs de `GET /direct` : `rain`, `motion` (`settings.motion_now` de House Sync, et le zoom optique ne la met pas en pause), `eyes`.
- Chaque indicateur est cliquable (`components/IndicatorHint`) sans ouvrir la caméra, **sauf la lampe et le chauffage** : un clic allume / éteint la lampe (`useLampControl`) ou la prise (`usePlugControl` : éteinte, le clic propose `PLUG_MINUTES`, **l'API ne l'allume jamais sans durée**) ; l'état rendu par l'API s'affiche tout de suite.

## Télé

`components/CastButton`, `lib/useCast.ts` (`/cast`, `castPoll`) : « Voir sur la télé » / « Arrêter sur la télé », à côté du rond d'enregistrement. Absent si `/cast` répond 503 et dans la démo (aucune lecture) ; la page « Chez Matou » n'utilise pas ce conteneur. Montré en direct caméra allumée, et partout tant que cette caméra est sur la télé. Un échec n’affiche aucun texte. Ni pause ni volume.

## Alimentation

**La caméra du salon** (`LIGHT_ONLY_CAMERAS`, **ignorée par « Caméra suivante » et « précédente »** : `neighbour` de `App/helpers.ts`, carte ESP32 sans 4K ni PoE) n'a ni ce sélecteur, ni zone de surveillance, ni bouton d'enregistrement, ni Chromecast, ni bouton du son, ni précédent / suivant : direct léger seulement. **« Off » coupe le PoE du port du switch** (`/poe`, `lib/usePower.ts`) ; « L » ou « 4K » le rend. « Off » n'existe que si le switch est configuré ; un ordre en route ignore les autres clics.

## Zone de surveillance

- `lib/useZone.ts`, `ZoneEditor`, `/zones` (`zoneTab`, slot `sound`), direct et grand écran seulement. Enregistrée au relâchement (`PUT /zones/<caméra>`, `null` = toute l'image), appliquée par l'enregistreur dans la minute. Zoom au doigt coupé pendant le dessin.

## Caméra posée de côté

- Orientation « portrait » réglée dans House Sync : `camera.orientation` (direct), `event.orientation` (clip) ; une image prend celle de l'événement le plus récent avant son instant (`orientationShown`).
- Le média est tourné d'un quart de tour (`components/RotatedMedia`, cadre 9/16), textes remis droits (`upright`), commandes du clip droites sous la vidéo (`controlsHost`). Sur téléphone la vue en grand reste en portrait (`useBigView(turned)`, `portraitMedia`). Dans Home : `components/PortraitClip`.

## Vue en grand et zoom

- `lib/useBigView.ts` : état de la page d'abord, puis `requestFullscreen` et verrou paysage ; un refus ne gêne pas. Verrou refusé et écran droit : le plein écran réel est quitté (il imposerait `transform: none`, cas du mode mobile de Chrome). Écran resté en portrait : vue tournée par CSS (`portrait:`).
- Zoom numérique (`lib/usePinchZoom.ts`, `mediaGesture`) : la molette **seulement en vue en grand** (sinon la page défile) ; remis à zéro à l'entrée, à la sortie et au changement de média.
- **Zoom optique** (`lib/useOpticalZoom.ts`, `GET`/`PUT /cameras/<nom>/zoom`, `CAMERA_ZOOMS` : `api/src/routes/CLAUDE.md`) : sur le direct, caméra allumée seulement. L'API met en pause la détection de mouvement pendant le zoom et un moment après le retour à ×1.
  - Position lue à l'ouverture de la vue en grand ; 404 (pas d'objectif motorisé) ou 502 (caméra muette) : pas d'étage optique, rien ne change.
  - `CameraCard` ne donne **pas** l'étage optique (`OpticalStage`) à `usePinchZoom` : molette et pincement sont numériques. Avec l'étage, le double toucher à l'échelle 1 zoome l'objectif (`zoomBy`) puis `commit()`.

## Frise

La frise reçoit `rate={0}` et pas de `stepRef` : une image choisie reste affichée (`SnapshotImage`).
