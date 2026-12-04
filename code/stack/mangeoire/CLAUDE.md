# mangeoire – firmware de la carte Freenove ESP32-S3 WROOM CAM

Programme PlatformIO de la carte de la mangeoire de la volière (caméra de la gamelle + servos). Hors Docker : la carte est flashée en USB depuis le PC. Montage, broches, matériel et reste à faire : `../docs/mangeoire.md`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `platformio.ini` | carte `esp32-s3-devkitc-1`, 8 Mo de flash, PSRAM octale (`qio_opi`), WiFiManager, port **COM4** en dur (prise USB UART) |
| `src/main.cpp` | caméra, WiFi (WiFiManager, portail `mangeoire-setup`), serveur HTTP, servos |
| `src/page.h` | la page de commande `/` (image en boucle + boutons des servos) |

## Routes HTTP (port 80, `192.168.1.31`, `mangeoire.local`)

- `/` : la page de commande.
- `/capture` : une image JPEG.
- `/stream` : flux MJPEG. **Bloque le serveur** tant qu'un client le regarde (un seul client) : la page utilise `/capture` en boucle.
- `/servo?n=<1|2>&deg=<0-180>` : bouge un servo en degrés (servo 1). `/servo?n=2&step=<410-1966>` : un **pas de signal** (14 bits sur 20 ms, 1,22 µs, environ 0,11°), le plus petit réglage possible, utilisé par la page pour le servo 2. Le signal n'est jamais coupé : le servo garde sa position, même s'il force.

## Servos

- Servo 1 (GPIO 1), la trémie : ouvert 4°, fermé 94° ; ouvertures 27°, 49°, 60°.
- Servo 2 (GPIO 2) : branché le 2 déc 2026, réglé **en pas du signal** (410 à 1966 ; boutons −200, −50, −10, −5, −1, +1, +5, +10, +50, +200). **Position de repos : 1238 pas** : la carte y met le servo au démarrage et il la garde. Bouton **Va-et-vient lent** (`/shake?n=2&slow=1`) : traversée pas à pas, 5 s d'un côté à l'autre (25 ms par pas), pause 1 s à chaque bout, 5 allers-retours, retour à 1238, signal coupé (environ 70 s, le serveur est bloqué). Bouton **Va-et-vient** (`/shake?n=2`) : 1338 puis 1138, 5 fois, retour à 1238, puis **le signal est coupé** (le servo ne bourdonne plus ; fait par la carte, environ 11 s, avec une pause de 1 s de chaque côté, le serveur est bloqué pendant ce temps). Angles de la gamelle pas encore relevés. Un pas vaut 1,22 µs, soit environ 0,11°.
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
- Aucun secret dans le code : le mot de passe WiFi est saisi dans le portail WiFiManager et gardé en flash.
- `.pio/` (compilation) est ignoré par git. Pas de tests unitaires, pas de CI pour ce dossier.
