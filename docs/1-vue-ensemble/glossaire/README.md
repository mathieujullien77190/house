[← Documentation](../../README.md) · [↑ Vue d’ensemble](../README.md)

# Glossaire

Les mots techniques qu'on croise dans cette documentation et les applications, par ordre alphabétique.

## A à D

- **AAC** : format de son compressé. Le son du direct et des clips de `voliere-interieur` est en AAC, dans un fichier à part de la vidéo.
- **API** : la porte d'entrée d'un programme pour les autres programmes. **House API** est celle de la maison : la WebApp lui demande tout (événements, direct, ordres aux lampes…).
- **Bail DHCP statique** : une adresse IP réservée dans la Freebox pour un appareil, reconnu par son adresse MAC. Son adresse ne change plus.
- **CA (autorité de certification)** : l'autorité de la maison signe le certificat HTTPS du mini PC. Une fois son certificat public installé sur un appareil (téléchargeable sur `https://mini.local:8080/rootCA.crt`), le navigateur affiche le cadenas au lieu d'une alerte. Sa clé privée ne quitte jamais le mini PC.
- **CC1101** : petit module radio 433 MHz, branché sur l'ESP32 des volets pour parler aux volets Somfy.
- **Clip** : la vidéo d'un mouvement, fabriquée par l'enregistreur, avec 5 s avant et après.
- **Conteneur** : un programme qui tourne isolé dans Docker, avec seulement ce dont il a besoin.
- **Cookie de session** : petit jeton posé par le serveur dans le navigateur après la clé ; il évite de retaper la clé pendant 30 jours.
- **DHCP** : le service de la box qui donne une adresse IP à chaque appareil qui se branche.
- **Docker, Docker Compose** : Docker fait tourner les conteneurs ; Compose les décrit tous dans un seul fichier (`docker-compose.yml`) et les lance ensemble.

## E à L

- **ESP32** : une petite carte électronique avec WiFi, qu'on programme. Il y en a une pour les volets Somfy, une pour les servos des volets Nice, une (avec caméra, ESP32-S3) pour la mangeoire.
- **ESPSomfy-RTS** : le programme libre installé sur l'ESP32 des volets Somfy ; il imite une télécommande Somfy RTS.
- **Événement** : un mouvement repéré par l'enregistreur, de son début à sa fin. Un événement fini a en général un clip.
- **ffmpeg** : le programme qui lit, coupe, assemble et recode les vidéos (enregistreur, go2rtc, scan de Claude).
- **Frise** : la ligne du temps d'une caméra dans la WebApp, avec un bloc de couleur par événement.
- **go2rtc** : le conteneur qui ouvre une seule connexion vers chaque caméra et partage son flux.
- **Fusion (des clips)** : des clips d'une même caméra qui se chevauchent sont réunis en un seul 30 minutes après le dernier ; la catégorie la plus importante de Claude l'emporte (humain, autre animal, oiseau, chat, autre). Les clips sauvegardés ne sont jamais fusionnés ; avec un clip violet, le clip réuni reste violet.
- **Événement** : deux formats de vidéo compressée. Le H.265 (HEVC) est plus compact et sert au 4K des caméras, mais peu de navigateurs le lisent ; le H.264 est lu partout, d'où la **copie légère** de chaque clip en H.264 720p.
- **HTTPS** : HTTP chiffré. Toutes les pages de la maison sont en HTTPS.
- **Hue** : les lampes connectées Philips. Elles parlent **Zigbee** au **pont Hue**, qui est sur le réseau de la maison.
- **Infrarouge (IR)** : la lumière invisible des LED des caméras la nuit. Les gouttes, le brouillard et les yeux des animaux la renvoient très fort.
- **IP (adresse)** : le numéro d'un appareil sur le réseau, par exemple `192.168.1.139` pour le mini PC.
- **Tapo** : une gamme de prises connectées TP-Link. La P110 se commande en local (avec le compte Tapo) et mesure la consommation de ce qui y est branché. La maison en a cinq : celle du chauffage de la volière, celle de la baie réseau, celle du frigo, celle du bureau et celle de la machine à laver (les quatre dernières en mesure seule).

## M à R

- **mDNS** : le nom d'un appareil sur le réseau local, en `.local` (`mini.local`, `chezmatou.local`), sans serveur DNS.
- **MJPEG** : une vidéo faite d'images JPEG envoyées l'une après l'autre. Simple et lu partout : c'est le format du direct.
- **motion** : le conteneur enregistreur de la maison (segments, détection, clips). Il ne reconnaît pas les objets : un mouvement est un mouvement.
- **MP4** : le fichier vidéo des clips.
- **Open-Meteo** : le service météo gratuit lu par House Sync (pluie, vent, brouillard) et par la WebApp (météo de la barre).
- **PCA9685** : une carte qui commande jusqu'à 16 servos ; elle sert à la boîte des volets Nice.
- **PoE (Power over Ethernet)** : le câble réseau transporte aussi le courant (norme 802.3af, jusqu'à 15 W par port). Une caméra n'a besoin que d'un câble RJ45. Couper le PoE d'un port éteint la caméra.
- **Polling** : interroger un service à intervalle régulier (House Sync interroge l'enregistreur toutes les 5 s).
- **Pont Hue** : le boîtier Philips qui commande les lampes Hue et garde leurs automatisations.
- **Portrait, paysage** : l'orientation d'une caméra. Une caméra posée de côté est en portrait.
- **Repéré par Claude** : un clip où le scan de Claude a vu quelque chose, rangé dans une catégorie (humain, oiseau, chat, autre animal, autre), chacune de sa couleur dans la frise. Voir [Claude et les clips](../../2-cameras/cameras-claude/README.md).
- **RJ45** : la prise des câbles réseau.
- **RLC-810A, RLC-811A** : les caméras Reolink 4K de la maison ; la 811A a un zoom optique ×5.
- **RTSP** : le protocole standard pour recevoir le flux vidéo d'une caméra (adresse `rtsp://…`, port 554).

## S à Z

- **Segment** : un morceau de 10 s du flux 4K, copié tel quel par l'enregistreur et gardé 6 h. Les clips sont faits de segments.
- **Servo** : un petit moteur qui tourne à un angle précis ; ceux des volets Nice appuient sur les touches des télécommandes.
- **Somfy RTS** : le protocole radio (433 MHz) des volets Somfy, comme celui de la cuisine.
- **SQLite** : une base de données dans un seul fichier (`events.db`), sur le SSD du mini PC.
- **SSD** : le disque du mini PC (1 To), où sont clips, images et base.
- **SSH** : la connexion en ligne de commande au mini PC, par clé seulement.
- **Switch** : le boîtier qui relie plusieurs câbles réseau ; ceux de la maison (ES208GP) alimentent aussi les caméras en PoE.
- **systemd** : le gestionnaire de services d'Ubuntu ; il lance Docker, les services de Claude, les mesures de puissance.
- **VPN** : réseau privé virtuel, un tunnel chiffré par internet qui amène un appareil de l'extérieur sur le réseau de la maison.
- **WebApp** : l'application web de la maison, sur le port 8080.
- **WireGuard** : le VPN de la maison, intégré à la Freebox. Chaque appareil a sa clé (un QR code à scanner dans l'appli WireGuard) ; un seul port UDP est ouvert sur la box.
- **Zigbee** : la radio basse consommation entre les lampes Hue, leurs détecteurs et le pont.
- **Zone de surveillance** : la partie de l'image où un mouvement compte ; le reste est ignoré.

---

Précédente : [Comment tout s'enchaîne](../chaine/README.md) · Suivante : [Les caméras en direct](../../2-cameras/cameras-direct/README.md)
