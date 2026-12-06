# volet-clim – boîtier volet + clim sur un seul ESP32

Firmware (Arduino, PlatformIO) d'un boîtier **indépendant de la pile de la maison**, pour la maison d'un proche (Freebox). Un ESP32 sert une page web et pilote des **volets Somfy RTS** (module radio **CC1101**, 433 MHz, `src/somfy.cpp`) et une **pompe à chaleur Mitsubishi sans Wi-Fi** par LED **infrarouge** (`src/aircon.cpp`, IRremoteESP8266).

Câblage et schémas : `docs/5-electronique/elec-volet-clim/README.md`, à garder d'accord avec `src/config.h`. Maquette de la page sans matériel : `node tools/mock-server.cjs` (http://localhost:8099).

## État

Testé sur le matériel : appairage et ordres d'un volet RTS ; LED infrarouge sur une MSZ-AY et sur la MSZ-SF35VE du proche (famille `mitsubishi_ac`, mais seulement à courte distance). **Pas encore testés** : horaires du volet et programmes de la clim. Chaque moitié marche seule (sans LED IR, ou sans CC1101).

## Broches (ESP32 à 38 broches)

CC1101 : SCK 18, MISO 19, MOSI 23, CSN 5, GDO0 13 (émission), GDO2 12 (réception, inutilisée) ; alimenté en **3,3 V**. LED IR : G26 vers la base d'un 2N2222 (330 Ω), LED en série avec 22 Ω sur le 5V. Variante à deux LED : une seconde LED en parallèle avec sa propre 22 Ω (même collecteur), environ 320 mA par à-coups, donc chargeur mural 5 V / 1 A.

## API (HTTP, sans authentification : jamais sur internet, seulement derrière le VPN)

- `GET /` la page, `GET /api/state` : `{radio, mhz, shutters, protocols, ac, schedule, programs}`.
- `POST /api/shutter?id=0&cmd=up|down|my|prog` (`my` = stop).
- `POST /api/schedule?up=07:30&down=19:00` : horaires du volet (vide = aucun ; en flash ; heure NTP de Paris, ordre une fois par jour, **pas de rattrapage** si le boîtier était éteint).
- `POST /api/ac?power=1&mode=heat&temp=21&fan=auto&vane=auto&protocol=heavy152`.
- `POST /api/ac/program?time=07:30&mode=heat&temp=21&fan=auto&vane=auto` (huit programmes au plus, en flash, envoyés clim allumée) ; `POST /api/ac/program/delete?index=0`.
- `POST /api/ir/test?seconds=60` : fait clignoter la LED (`&steady=1` : allumée), à regarder à travers l'appareil photo d'un téléphone.
- `POST /api/name?id=&name=`, `POST /api/frequency?mhz=433.42`.
- `POST /api/update` (en-tête `X-Update-Key` = `OTA_PASSWORD`, `.bin` en multipart) : mise à jour depuis la page, la NVS (Wi-Fi, codes tournants) est conservée.

## Mise en route

```
python -m pip install --user platformio
python -m platformio run -e esp32dev -t upload     # USB, première fois
python -m platformio run -e ota -t upload          # ensuite, sans fil (mot de passe : config.h)
```

Au premier démarrage le boîtier crée le Wi-Fi `volet-clim-reglage` : choisir le Wi-Fi de la maison, puis `http://volet-clim.local`.

## Pièges

- **Reflash par USB** : l'image complète (`dist/volet-clim-complet.bin`, adresse 0x0) **efface la NVS** : Wi-Fi perdu et codes tournants remis à 1 (volets à réappairer). Pour garder l'existant, flasher seulement `dist/volet-clim-mise-a-jour.bin` à **0x10000**, ou passer par la page. Ne pas faire `erase_flash`.
- **Code tournant** : en flash (`Preferences`, clé `rcN`) ; remis à 1, le volet ne répond plus (réappairer ou `somfy::setRollingCode`).
- **Appairage** : appui long sur PROG de la télécommande d'origine (va-et-vient du volet), puis « Appairage » dans la page (réglages, section Volet). Adresse RTS d'un volet = `SHUTTER_ADDRESS_BASE + n`, unique par volet.
- **Fréquence** : 433,42 MHz par défaut, 433,36 sur certains boîtiers.
- **Clim** : la famille de télécommande (`mitsubishi_ac` par défaut, puis `mitsubishi112`, `heavy152`, `heavy88`) dépend du modèle ; le boîtier garde la dernière envoyée (`protocol`), qui était restée sur `heavy152` après des essais, ce qui ne marche pas sur une Mitsubishi Electric : la vérifier. L'IR est à sens unique : l'état réel de la clim est inconnu.
- **Résistances** : lire l'étiquette du sachet (22 kΩ au lieu de 22 Ω : la LED ne s'allume pas) ; vérifier avec `/api/ir/test`.
- **Ligne de mire et portée** : la LED doit viser l'unité intérieure. Portée d'environ 1 m mesurée avec 47 Ω sur l'USB d'un PC, puis 22 Ω (à remesurer, vérifier le courant de crête de la LED). Pistes pas encore essayées : viser le récepteur, LED 940 nm à faisceau étroit (TSAL6100/6200) ou deux LED en série, alimentation murale 5 V / 1 A (pointes d'environ 500 mA avec l'ESP32 en Wi-Fi).
- Changer les mots de passe de `config.h` (mise à jour sans fil) avant de donner le boîtier.
