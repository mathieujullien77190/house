[← Documentation](../../README.md) · [↑ Vue d’ensemble](../README.md)

# Matériel

Ce qui est branché dans la maison, à quoi ça sert et le modèle de chaque pièce.

```mermaid
flowchart LR
  b_switch1["<b>Switch 1 · ES208GP</b><br/>8 ports PoE+ · 64 W<br/>192.168.1.33<br/>alimentation ⚡"]
  b_switch2["<b>Switch 2 · ES208GP</b><br/>8 ports PoE+ · 64 W<br/>192.168.1.143<br/>alimentation ⚡"]
  subgraph p_cameras["Caméras"]
    b_cam1["<b>voliere-exterieur</b><br/>RLC-810A · port 3"]
    b_cam2["<b>voliere-interieur</b><br/>RLC-810A · port 4"]
    b_cam3["<b>salon-de-jardin</b><br/>RLC-810A · port 7"]
    b_cam4["<b>pommier</b><br/>RLC-811A zoom · port 5"]
    b_cam5["<b>pommier-inverse</b><br/>RLC-810A · port 6"]
    b_cams2["<b>Switch 2</b><br/>voliere-toit · port 2<br/>potager · port 3<br/>portail · port 4"]
  end
  subgraph p_pc["Mini PC"]
    b_mini["<b>Mini PC · Docker Compose</b><br/>ACEMAGIC K1 · Ryzen 5 7530U · 16 Go<br/>SSD 1 To : système, Docker, clips<br/>192.168.1.139 · mini.local"]
    n_pc["<i>go2rtc · motion · House Sync</i><br/><i>House API et WebApp · Claude (house-ai)</i>"]
  end
  subgraph p_home["Maison"]
    b_pc["<b>PC</b><br/>ouvre les applications<br/>WiFi"]
    b_box["<b>Box</b><br/>Freebox · internet<br/>WiFi · DHCP<br/>serveur WireGuard"]
    b_devices["<b>Appareils</b><br/>pont Hue · clims<br/>ESP32 des volets<br/>prises Tapo<br/>WiFi ou RJ45"]
  end
  subgraph p_outside["Hors de la maison (4G ou autre WiFi)"]
    b_remote["<b>Téléphone</b><br/>appli WireGuard · 8080 · 8081"]
    b_internet["<b>Internet</b><br/>tunnel chiffré"]
    n_outside["<i>seul port ouvert sur la box</i>"]
  end
  b_cam1 <-->|"PoE (courant et réseau)"| b_switch1
  b_cam2 <-->|"PoE (courant et réseau)"| b_switch1
  b_cam3 <-->|"PoE (courant et réseau)"| b_switch1
  b_cam4 <-->|"PoE (courant et réseau)"| b_switch1
  b_cam5 <-->|"PoE (courant et réseau)"| b_switch1
  b_cams2 <-->|"PoE (courant et réseau)"| b_switch2
  b_switch1 <-->|"RJ45"| b_mini
  b_switch1 <-->|"RJ45 · switch 1 vers la box"| b_box
  b_switch2 <-->|"RJ45 · switch 2 vers la box"| b_box
  b_pc <-->|"WiFi"| b_box
  b_devices <-.->|"WiFi"| b_box
  b_remote <==> b_internet
  b_internet <==>|"tunnel WireGuard (UDP)"| b_box
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_internet dashed
  class b_cam1,b_cam2,b_cam3,b_cam4,b_cam5,b_cams2,b_switch1,b_switch2,b_mini,b_pc,b_box,b_devices,b_remote plain
  classDef note fill:#fff,stroke:#bbb,color:#444,stroke-dasharray:2 2
  class n_pc,n_outside note
```

Le principe : les caméras n'ont qu'un câble réseau chacune. Le **switch PoE** leur donne à la fois le réseau et le courant. Le switch est relié au **mini PC**, qui enregistre tout, et à la **Freebox**, qui donne internet, le WiFi et le VPN. Les autres appareils (pont Hue, ESP32 des volets, clims, prise) sont sur le WiFi ou le réseau de la box.

## Le cœur du système

| Matériel | Modèle | Rôle | Où |
|---|---|---|---|
| Mini PC | ACEMAGIC K1 : Ryzen 5 7530U (6 cœurs, 15 W), 16 Go, SSD M.2 1 To, Ubuntu Server | Fait tourner toute la pile Docker ; garde clips, images et base sur son SSD | Rez-de-chaussée, à côté de la box |
| Switch PoE n° 1 | TP-Link ES208GP, 8 ports Gigabit PoE+, budget 64 W | Alimente et relie les caméras de la volière, du salon de jardin et du pommier ; PoE coupable port par port | À côté du mini PC |
| Switch PoE n° 2 | TP-Link ES208GP (même modèle), page d'administration en HTTPS | Alimente `voliere-toit`, `potager` et `portail` | Relié au premier |
| Box | Freebox | Internet, WiFi, DHCP, serveur VPN WireGuard | Rez-de-chaussée |
| Câble réseau | deleyCON Cat6 extérieur, 100 m, cuivre rigide | Câbles des caméras du jardin | Jardin |

## Les caméras

Huit caméras Reolink sont prévues, toutes en PoE et en 4K. Leur nom est aussi leur identifiant partout (adresses, fichiers, flux). Une neuvième, la caméra du **salon** (la carte de la [mangeoire](../../3-maison/camera-salon/README.md)), est une petite carte ESP32 en Wi-Fi : direct et photos seulement.

| Caméra | Modèle | Ce qu'elle regarde | Branchement |
|---|---|---|---|
| `voliere-interieur` | RLC-810A | L'intérieur de la volière ; la seule avec le son | Switch 1, port 4 |
| `voliere-exterieur` | RLC-810A | La volière de l'extérieur ; posée de côté (image en portrait) | Switch 1, port 3 |
| `salon-de-jardin` | RLC-810A | Le salon de jardin, à côté de la cage | Switch 1, port 7 |
| `voliere-toit` | RLC-810A | La volière vue du toit | Switch 2, port 2 |
| `pommier` | RLC-811A, zoom optique ×5 | Le pommier ; zoom en service | Switch 1, port 5 |
| `pommier-inverse` | RLC-810A | Le pommier dans l'autre sens ; tournée dans ses réglages (portrait droit) | Switch 1, port 6 |
| `potager` | RLC-811A, zoom optique ×5 | Le potager | Switch 2, port 3 |
| `portail` | RLC-811A, zoom optique ×5 | Le portail | Switch 2, port 4 |

- **Consommation** : une RLC-810A consomme environ 5 W (12 W au plus, norme 802.3af) ; une RLC-811A environ 7 W.
- **Flux** : chaque caméra donne un flux **principal** 4K en H.265 (enregistré) et un flux **léger** en H.264 (détection, direct léger).
- **Infrarouge** : la nuit, l'image passe en noir et blanc éclairée par les LED infrarouges de la caméra (d'où la pluie et le brouillard qui « brillent » et les reflets d'yeux).

> L'état exact des caméras du jardin (lesquelles ont un flux, lesquelles ont le PoE coupé) se voit dans la WebApp : une caméra sans flux affiche « Pas encore de flux », une caméra éteinte a son PoE sur « Off ». Voir [le PoE des caméras](../../2-cameras/cameras-poe/README.md).

## La maison connectée

| Matériel | Modèle | Rôle |
|---|---|---|
| Pont Philips Hue | Pont Hue (Zigbee) | Commande les lampes Hue et lit les détecteurs de mouvement (`motion interieur` dans la volière, température, luminosité) |
| ESP32 + CC1101 | ESP32 (CP2102) et module radio 433 MHz, firmware ESPSomfy-RTS | Se fait passer pour une télécommande Somfy RTS : volet de la cuisine |
| Boîte à servos | 2e ESP32 + carte PCA9685 + 9 servos Miuzei MF90 + bloc 5 V 3 A | Appuie sur les touches des télécommandes Nice des volets salon, PC et porte |
| Télécommandes Nice | NiceWay WM001G, 433,92 MHz, code tournant | Les télécommandes murales des trois volets Nice (non copiables par radio) |
| Climatisations | Mitsubishi, module WiFi MAC-577IF-E | Chambre invité, chambre Matou, salon ; commandées en local |
| Prise connectée du chauffage | TP-Link Tapo P110, nommée « chauffage perruche » | Allume le radiateur de la volière avec un minuteur et mesure sa consommation |
| Prise connectée de la baie | TP-Link Tapo P110 | Mesure la consommation du mini PC, des switchs, de la box et du pont Hue ; jamais commandée |
| Prise connectée du frigo | TP-Link Tapo P110 | Mesure la consommation du frigo ; ne se coupe qu'à la main, par le bouton « Frigo » des Automatisations |
| Prise connectée du bureau | TP-Link Tapo P110 | Mesure la consommation du PC fixe, des deux écrans et des deux cartes ESP32 ; jamais commandée |
| Prise connectée de la machine à laver | TP-Link Tapo P110 | Mesure la consommation de la machine à laver ; jamais commandée |
| Répéteur WiFi | TP-Link RE365 | Porte le WiFi jusqu'à la prise |
| Caméra du salon | Freenove ESP32-S3 WROOM CAM | Neuvième caméra : direct, photos et mouvement quand la maison est vide |

Les schémas de câblage sont dans la rubrique électronique : [volets Somfy](../../5-electronique/elec-volets-somfy/README.md), [servos Nice](../../5-electronique/elec-servos-nice/README.md), [mangeoire](../../5-electronique/elec-mangeoire/README.md), [boîtier volet + clim](../../5-electronique/elec-volet-clim/README.md), [caméras et PoE](../../5-electronique/elec-poe/README.md).

## Côté utilisateur

- **PC de la maison** : ouvre la WebApp et House Sync par le WiFi de la box.
- **Téléphone** : à la maison par le WiFi ; dehors par l'appli **WireGuard** (VPN de la Freebox).
- Chaque appareil doit avoir installé une fois le **certificat de la maison** pour avoir le cadenas HTTPS. Voir [la sécurité](../../6-exploitation/securite/README.md).

## Consommation

House Sync estime la consommation dans l'onglet [Consommation](../../4-applications/house-sync/sync-consommation/README.md) : caméras (puissance PoE mesurée par le switch), lampes Hue (estimée d'après la luminosité), processeur du mini PC (mesuré, processeur seul), chauffage et pompes à chaleur (puissance annoncée par les unités, groupe extérieur compris, sur une seule ligne). La baie réseau (mini PC, switchs, box, pont Hue) est en plus **mesurée** par une prise TP-Link Tapo P110, en lecture seule. Les autres chiffres sont des **estimations** : la consommation réelle du mini PC (carte mère, SSD, ventilateur) est plus haute.

---

Précédente : [La maison et son système](../systeme/README.md) · Suivante : [Réseau et adresses](../reseau/README.md)
