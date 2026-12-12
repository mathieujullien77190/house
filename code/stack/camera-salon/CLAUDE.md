# camera-salon – firmware de la carte Freenove ESP32-S3 WROOM CAM

**Caméra seule depuis le 12 déc 2026** (carte de l'ancien projet de mangeoire : les servos et leur page ne sont plus dans le programme ; câblage gardé dans `docs/mangeoire.md`). La carte est une caméra de la pile : `go2rtc/go2rtc.yaml` (flux `salon_*`) et `sync/src/feederCamera.ts` (inscription, photos, mouvement).

Programme PlatformIO de la carte (caméra seule, dans la maison). Hors Docker : flashée en USB depuis le PC (port **COM4** en dur dans `platformio.ini`). Montage, broches, matériel et reste à faire : `../docs/mangeoire.md`.

## Routes HTTP

- **Port 80** (`WebServer`, mono-tâche) : `/` une image qui se rafraîchit, `/capture` une image JPEG (qualité 80), `/diff?px=<1-255>` la part de l'image (0 à 1) **qui a changé depuis l'appel précédent** : image réduite à 80 x 60 en niveaux de gris (un point sur quatre, RGB565 octet de poids fort en premier), un point compte au-delà de `px` (25 pour House Sync) ; le premier appel rend 0, un capteur JPEG répond 501. Bruit à vide mesuré : sous 0,001.
- **Port 81** : `/stream`, le flux MJPEG (qualité JPEG 60 ; elle était à 12, trop basse : le direct était bien moins net que les photos de `/capture`, à 80), **dans sa propre tâche** (`streamTask`, un client à la fois : go2rtc, qui n'ouvre qu'une connexion). Le port 80 reste libre pendant le flux. Une même exclusion (`cameraLock`) protège la caméra entre le flux, `/capture` et `/diff`. Environ 3 à 5 images/s en 320 x 240.

## Commandes

```
cd code/stack/camera-salon
python -m platformio run                # compile
python -m platformio run -t upload      # flashe par COM4
python -m platformio device monitor     # port série, 115200
```

## Pièges

- Le capteur de la carte reçue est un **GC0308** (PID 0x9B), pas l'OV2640 prévu : pas de JPEG, image 320x240 en RGB565 compressée par la carte (`frame2jpg`).
- Rendre le tampon caméra (`esp_camera_fb_return`) **avant** l'envoi, et copier l'image hors PSRAM (dans un `String`) avant l'envoi WiFi : sinon la carte se bloque.
- Aucun secret dans le code : le mot de passe WiFi est saisi dans le portail WiFiManager (`camera-salon-setup`) et gardé en flash.
- Pas de tests unitaires, pas de CI pour ce dossier.
