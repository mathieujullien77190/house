# Matériel

Ce qui est branché dans la maison, à quoi ça sert et ce que ça a coûté quand le prix est connu.

{{schema:arch-materiel}}

Le principe : les caméras n'ont qu'un câble réseau chacune. Le **switch PoE** leur donne à la fois le réseau et le courant. Le switch est relié au **mini PC**, qui enregistre tout, et à la **Freebox**, qui donne internet, le WiFi et le VPN. Les autres appareils (pont Hue, ESP32 des volets, clims, prise) sont sur le WiFi ou le réseau de la box.

## Le cœur du système

| Matériel | Modèle | Rôle | Où | Prix connu |
|---|---|---|---|---|
| Mini PC | ACEMAGIC K1 : Ryzen 5 7530U (6 cœurs, 15 W), 16 Go, SSD M.2 1 To, Ubuntu Server | Fait tourner toute la pile Docker ; garde clips, images et base sur son SSD | Rez-de-chaussée, à côté de la box | 479 € |
| Switch PoE n° 1 | TP-Link ES208GP, 8 ports Gigabit PoE+, budget 64 W | Alimente et relie les caméras de la volière ; PoE coupable port par port | À côté du mini PC | 69,99 € |
| Switch PoE n° 2 | TP-Link ES208GP (même modèle), page d'administration en HTTPS | Alimente les caméras du jardin et `voliere-toit` | Relié au premier | 69,99 € |
| Box | Freebox | Internet, WiFi, DHCP, serveur VPN WireGuard | Rez-de-chaussée | abonnement |
| Câble réseau | deleyCON Cat6 extérieur, 100 m, cuivre rigide | Câbles des caméras du jardin | Jardin | 84,26 € |

## Les caméras

Huit caméras Reolink sont prévues, toutes en PoE et en 4K. Leur nom est aussi leur identifiant partout (adresses, fichiers, flux).

| Caméra | Modèle | Ce qu'elle regarde | Branchement |
|---|---|---|---|
| `voliere-interieur` | RLC-810A | L'intérieur de la volière ; la seule avec le son | Switch 1, port 4 |
| `voliere-exterieur` | RLC-810A | La volière de l'extérieur ; posée de côté (image en portrait) | Switch 1, port 3 |
| `salon-de-jardin` | RLC-810A | Le salon de jardin, à côté de la cage | Switch 1, port 7 |
| `voliere-toit` | RLC-810A | La volière vue du toit | Switch 2, port 2 |
| `pommier` | RLC-811A, zoom optique ×5 | Le pommier ; seule caméra à zoom en service | Switch 2 |
| `pommier-inverse` | RLC-810A | Le pommier dans l'autre sens ; tournée dans ses réglages (portrait droit) | Switch 2 |
| `potager` | RLC-810A | Le potager | Switch 2, port 3 |
| `portail` | RLC-811A, zoom optique ×5 | Le portail | Switch 2, port 4 |

- **Prix** : RLC-810A à 74,50 € pièce (lot de 2 à 149 €). Une RLC-810A consomme environ 5 W (12 W au plus, norme 802.3af) ; une RLC-811A environ 7 W.
- **Flux** : chaque caméra donne un flux **principal** 4K en H.265 (enregistré) et un flux **léger** en H.264 (détection, direct léger).
- **Infrarouge** : la nuit, l'image passe en noir et blanc éclairée par les LED infrarouges de la caméra (d'où la pluie et le brouillard qui « brillent » et les reflets d'yeux).

> L'état exact des caméras du jardin (lesquelles ont un flux, lesquelles ont le PoE coupé) se voit dans la WebApp : une caméra sans flux affiche « Pas encore de flux », une caméra éteinte a son PoE sur « Off ». Voir [le PoE des caméras](#cameras-poe).

## La maison connectée

| Matériel | Modèle | Rôle | Prix connu |
|---|---|---|---|
| Pont Philips Hue | Pont Hue (Zigbee) | Commande les lampes Hue et lit les deux détecteurs de mouvement de la volière (`motion interieur`, `motion exterieur` : mouvement, température, luminosité) | – |
| ESP32 + CC1101 | ESP32 (CP2102) et module radio 433 MHz, firmware ESPSomfy-RTS | Se fait passer pour une télécommande Somfy RTS : volet de la cuisine | – |
| Boîte à servos | 2e ESP32 + carte PCA9685 + 9 servos Miuzei MF90 + bloc 5 V 3 A | Appuie sur les touches des télécommandes Nice des volets salon, PC et porte | 83,93 € |
| Télécommandes Nice | NiceWay WM001G, 433,92 MHz, code tournant | Les télécommandes murales des trois volets Nice (non copiables par radio) | – |
| Climatisations | Mitsubishi, module WiFi MAC-577IF-E | Chambre invité, chambre Matou, salon ; commandées en local | – |
| Prise connectée | TP-Link Kasa HS100, nommée « chauffage » | Allume le radiateur de la volière (2000 W) avec un minuteur | – |
| Répéteur WiFi | TP-Link RE365 | Porte le WiFi jusqu'à la prise | – |
| Mangeoire (projet) | Freenove ESP32-S3 WROOM CAM + 2 servos | Remplir et vider la gamelle des perruches, avec une photo | 20,95 € (carte) |

Les schémas de câblage sont dans la rubrique électronique : [volets Somfy](#elec-volets-somfy), [servos Nice](#elec-servos-nice), [mangeoire](#elec-mangeoire), [boîtier volet + clim](#elec-volet-clim), [caméras et PoE](#elec-poe).

## Côté utilisateur

- **PC de la maison** : ouvre la WebApp et House Sync par le WiFi de la box.
- **Téléphone** : à la maison par le WiFi ; dehors par l'appli **WireGuard** (VPN de la Freebox).
- Chaque appareil doit avoir installé une fois le **certificat de la maison** pour avoir le cadenas HTTPS. Voir [la sécurité](#securite).

## Consommation

House Sync estime la consommation dans l'onglet [Machine](#sync-machine) : caméras (puissance PoE mesurée par le switch), lampes Hue (estimée d'après la luminosité), processeur du mini PC (mesuré, processeur seul) et chauffage. Ce sont des **estimations** : la consommation réelle du mini PC (carte mère, SSD, ventilateur) est plus haute.
