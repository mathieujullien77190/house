# volet-clim – boîtier volet + clim sur un seul ESP32

Firmware (Arduino, PlatformIO) d'un boîtier **indépendant de la pile de la maison** : prévu pour la maison d'un proche (Freebox, rien à voir avec nos conteneurs). Un ESP32 sert une page web et pilote :

- des **volets Somfy RTS** par un module radio **CC1101** (433 MHz), comme une télécommande de plus (`src/somfy.cpp`) ;
- une **pompe à chaleur Mitsubishi sans Wi-Fi** par une LED **infrarouge** (`src/aircon.cpp`, bibliothèque IRremoteESP8266).

Câblage et schémas : page « Boîtier volet + clim » de la Documentation de House Sync (`code/stack/sync/web/src/docs/pages/5-electronique/04-elec-volet-clim.md`, schémas `voletclim-*` et `cablage-emetteur-ir` dans `sync/web/src/docs/diagrams/`), à garder d'accord avec `src/config.h`.

## État

Compile (PlatformIO, ESP32 `esp32dev`). **Testé sur le matériel** : appairage et ordres d'un volet Somfy RTS (radio CC1101). **Testé aussi** (27 nov. 2026) : la LED infrarouge, sur une Mitsubishi Electric MSZ-AY de la maison, avec la famille `mitsubishi_ac` : l'ordre est reçu en ligne de mire (vérifié en relisant la clim par son module Wi-Fi, qui met une quinzaine de secondes à annoncer le changement). **Testée aussi** : la clim du proche (MSZ-SF35VE, 2013), famille `mitsubishi_ac` : les ailettes bougent, mais seulement à courte distance (il a fallu rapprocher le boîtier). **Pas encore testés** : les horaires du volet et les programmes de la clim. Chaque moitié se teste seule (le boîtier marche sans LED IR, et sans CC1101).

## Fichiers

```
platformio.ini     carte, bibliothèques, mise à jour sans fil (env ota)
src/config.h       broches, nombre de volets (1 pour l'instant), adresse RTS de base, noms réseau
src/somfy.*        la télécommande Somfy RTS (trame, code tournant en flash, CC1101)
src/aircon.*       la clim : état voulu vers la télécommande infrarouge
src/page.h         la page web (HTML + JS embarqués)
src/main.cpp       Wi-Fi, OTA, API JSON, serveur web
tools/mock-server.cjs  maquette de la page sur le PC (`node tools/mock-server.cjs`, http://localhost:8099) : simule l'API, sans matériel
```

## Broches (ESP32 à 38 broches)

CC1101 : SCK 18, MISO 19, MOSI 23, CSN 5, GDO0 13 (émission), GDO2 12 (réception, inutilisée) ; alimenté en **3,3 V**. LED IR : G26 vers la base d'un 2N2222 (330 Ω), LED en série avec 22 Ω sur le 5V (47 Ω jusqu'au 29 nov. 2026, remplacée pour la portée). Variante à deux LED pour la portée : une seconde LED en parallèle avec sa propre 22 Ω (même collecteur), environ 320 mA par à-coups, donc chargeur mural 5 V / 1 A ; trou par trou dans la vue `IrBreadboard3D` du site.

## API (HTTP, sans authentification : à ne jamais exposer sur internet, seulement derrière le VPN)

- `GET /` : la page. `GET /api/state` : `{radio, mhz, shutters: [{id, name, code}], protocols, ac}`.
- `POST /api/shutter?id=0&cmd=up|down|my|prog` (`my` = stop).
- `POST /api/schedule?up=07:30&down=19:00` : heures de montée et de descente du volet (vide = aucune ; gardées en flash ; fuseau de Paris, heure prise sur internet en NTP, ordre envoyé une fois par jour à la minute près, pas de rattrapage si le boîtier était éteint). `schedule` dans `/api/state`.
- `POST /api/ac/program?time=07:30&mode=heat&temp=21&fan=auto&vane=auto` : ajoute un programme de la clim (huit au plus, rangés par heure, gardés en flash) ; à l'heure dite, ces réglages sont envoyés, clim allumée, avec la famille de télécommande en cours. `POST /api/ac/program/delete?index=0` le supprime. `programs` dans `/api/state`.
- `POST /api/name?id=&name=`, `POST /api/frequency?mhz=433.42`.
- `POST /api/update` (en-tête `X-Update-Key` = `OTA_PASSWORD`, fichier `.bin` en multipart) : met à jour le programme depuis la page ; la mémoire NVS (Wi-Fi, codes tournants) est conservée.
- `POST /api/ac?power=1&mode=heat&temp=21&fan=auto&vane=auto&protocol=heavy152`.
- `POST /api/ir/test?seconds=60` : essai du montage de la LED infrarouge, sans code de télécommande. Pendant la durée demandée (60 s par défaut, 600 au plus, `0` arrête), la broche de la LED clignote une fois par seconde (0,5 s allumée, 0,5 s éteinte) (ou allumée sans interruption avec `&steady=1`) : à regarder à travers l'appareil photo d'un téléphone, qui voit l'infrarouge.

## Mise en route

```
python -m pip install --user platformio
python -m platformio run -e esp32dev -t upload     # USB, première fois
python -m platformio run -e ota -t upload          # ensuite, sans fil (mot de passe : config.h)
```

Au premier démarrage le boîtier crée le Wi-Fi `volet-clim-reglage` : s'y connecter et choisir le Wi-Fi de la maison. Puis `http://volet-clim.local`.

## Pièges

- **Reflash par USB** : l'image complète (`dist/volet-clim-complet.bin` à l'adresse 0x0) **efface la mémoire NVS** : Wi-Fi perdu et codes tournants remis à 1 (les volets ne répondent plus, à réappairer). Pour garder l'existant, ne flasher que le programme `dist/volet-clim-mise-a-jour.bin` à l'adresse **0x10000**, ou passer par la page (« Mise à jour du programme »).

- **Code tournant** : gardé en flash (`Preferences`, clé `rcN`). Un effacement complet de la flash le remet à 1 : le volet ne répond plus, il faut le réappairer (ou `somfy::setRollingCode`). Ne pas faire `erase_flash`.
- **Appairage** : appui long sur PROG de la télécommande d'origine (va-et-vient du volet), puis le bouton « Appairage » de la page (roue des réglages, section Volet). Adresse RTS d'un volet = `SHUTTER_ADDRESS_BASE + n`, unique par volet.
- **Fréquence** : 433,42 MHz par défaut, 433,36 sur certains boîtiers (réglage dans la page).
- **Clim** : la famille de télécommande (`mitsubishi_ac` par défaut : Mitsubishi Electric, comme la MSZ-SF35VE ; puis `mitsubishi112`, `heavy152`, `heavy88`) dépend du modèle ; la page les laisse essayer une à une. L'IR est à sens unique : le boîtier ne sait pas l'état réel de la clim.
- **Résistances** : bien lire l'étiquette du sachet : une 22 kΩ à la place de la 22 Ω (ou 330 kΩ pour 330 Ω) et la LED ne s'allume pas. `POST /api/ir/test` sert à vérifier le montage à travers l'appareil photo d'un téléphone.
- **Ligne de mire** : l'infrarouge ne passe pas les obstacles ; la LED doit viser l'unité intérieure.
- **Portée** : mesurée à environ 1 m seulement sur la MSZ-SF35VE (27 nov. 2026, boîtier sur l'USB d'un PC, 47 Ω, ordre reçu seulement de près). **47 Ω → 22 Ω fait le 29 nov. 2026** (environ 160 mA dans la LED, vérifier son courant de crête) : portée pas encore remesurée, le boîtier n'est pas chez le proche. Autres pistes, dans l'ordre : viser précisément le récepteur de l'unité ; LED 940 nm à faisceau étroit (TSAL6100/6200) ou deux LED en série ; alimentation murale 5 V / 1 A au lieu de l'USB d'un PC (pointes d'environ 500 mA avec l'ESP32 en Wi-Fi). Pas encore essayées.
- **Famille mémorisée** : le boîtier garde la dernière famille envoyée (`protocol` dans `/api/state`) ; elle était restée sur `heavy152` après des essais, ce qui ne marche pas sur une Mitsubishi Electric. Vérifier qu'elle est sur `mitsubishi_ac`.
- Les mots de passe de `config.h` (mise à jour sans fil) sont à changer avant de donner le boîtier.
