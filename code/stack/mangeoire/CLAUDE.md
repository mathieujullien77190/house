# mangeoire – firmware de la carte Freenove ESP32-S3 WROOM CAM

Programme PlatformIO de la carte de la mangeoire de la volière (caméra de la gamelle + servos). Hors Docker : flashée en USB depuis le PC (port **COM4** en dur dans `platformio.ini`). Montage, broches, matériel et reste à faire : `../docs/mangeoire.md`.

## Routes HTTP (port 80, `mangeoire.local`)

- `/` page de commande, `/capture` une image JPEG, `/stream` MJPEG : **bloque le serveur** tant qu'un client le regarde (un seul client) ; la page utilise `/capture` en boucle.
- `/servo?n=<1|2>&deg=<0-180>` (servo 1) ; `/servo?n=2&step=<410-1966>` : un **pas de signal** (14 bits sur 20 ms, environ 0,11°). Le signal n'est jamais coupé : le servo garde sa position, même s'il force.
- `/shake?n=2` (va-et-vient, puis **signal coupé** pour que le servo ne bourdonne plus) et `/shake?n=2&slow=1` : **bloquent le serveur** pendant leur durée.

## Servos

- Servo 1 (GPIO 1) : la trémie. Servo 2 (GPIO 2) : réglé **en pas du signal**, position de repos prise au démarrage.
- Canaux LEDC 2 et 4 : le canal 0 et le timer 0 sont pris par l'horloge de la caméra.

## Commandes

```
cd code/stack/mangeoire
python -m platformio run                # compile
python -m platformio run -t upload      # flashe par COM4
python -m platformio device monitor     # port série, 115200
```

## Pièges

- Le capteur de la carte reçue est un **GC0308** (PID 0x9B), pas l'OV2640 prévu : pas de JPEG, image 320x240 en RGB565 compressée par la carte (`frame2jpg`).
- Rendre le tampon caméra (`esp_camera_fb_return`) **avant** l'envoi, et copier l'image hors PSRAM (dans un `String`) avant l'envoi WiFi : sinon la carte se bloque.
- Aucun secret dans le code : le mot de passe WiFi est saisi dans le portail WiFiManager (`mangeoire-setup`) et gardé en flash.
- Pas de tests unitaires, pas de CI pour ce dossier.
