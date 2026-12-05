[← Documentation](../../README.md) · [↑ Schémas électroniques](../README.md)

# Boîtier volet + clim

Un petit boîtier autonome, fait pour la maison d’un proche : une seule carte ESP32 commande un volet Somfy par radio et une pompe à chaleur Mitsubishi sans Wi-Fi par infrarouge, depuis sa propre page web.

## À quoi ça sert, où ça en est

- Le boîtier est **indépendant de la pile de la maison** : pas de mini PC, pas de House API. Il rejoint la box en Wi-Fi et sert lui-même sa page (`http://volet-clim.local`).
- **Volet** : il imite une télécommande Somfy RTS de plus, comme [le montage des volets Somfy](../elec-volets-somfy/README.md) (même module radio CC1101, mêmes broches). Boutons ▲ Ouvrir, ■ Stop, ▼ Fermer, plus une ouverture et une fermeture automatiques à heure fixe.
- **Clim** : une LED infrarouge remplace la télécommande. Marche ou arrêt, mode (Chaud, Froid, Sec, Ventilation, Auto), consigne, ventilateur, ailettes, et jusqu’à huit programmes horaires.
- **Testé sur le matériel** : appairage et ordres d’un volet Somfy ; la LED infrarouge sur une Mitsubishi MSZ-AY de la maison (le 27 novembre 2026) et sur la clim du proche (MSZ-SF35VE), où les ailettes bougent, mais seulement de près. **Pas encore testés** : les horaires du volet et les programmes de la clim.
- Les deux sorties sont à sens unique : le boîtier ne sait ni si le volet est ouvert, ni si la clim a bien reçu l’ordre.

```mermaid
flowchart LR
  subgraph p_power["Alimentation"]
    b_outlet["<b>Prise murale</b><br/>230 V"]
    b_charger["<b>Chargeur USB</b><br/>5 V · 1 A<br/>chargeur de téléphone"]
  end
  subgraph p_box["Boîtier"]
    b_esp32["<b>ESP32 WROOM-32</b><br/>Wi-Fi 2,4 GHz<br/>firmware maison<br/>USB-C · 5 V"]
    b_cc1101["<b>CC1101</b><br/>433,42 MHz · antenne<br/>3,3 V (ESP32)"]
    b_ir["<b>Émetteur infrarouge</b><br/>2N2222 ou BC337<br/>LED 940 nm<br/>5 V (ESP32)"]
  end
  subgraph p_devices["Appareils"]
    b_motor["<b>Volet Somfy</b><br/>moteur RTS<br/>433,42 MHz"]
    b_remote["<b>Télécommande</b><br/>Somfy RTS<br/>déjà là"]
    b_ac["<b>Pompe à chaleur</b><br/>Mitsubishi sans Wi-Fi<br/>récepteur infrarouge de l’unité"]
  end
  subgraph p_network["Réseau de la maison et accès à distance"]
    b_freebox["<b>Freebox</b><br/>Wi-Fi 2,4 GHz<br/>serveur WireGuard"]
    b_phone["<b>Téléphone</b><br/>page de l’ESP32<br/>WireGuard hors de la maison"]
  end
  b_outlet -->|"230 V"| b_charger
  b_charger -->|"USB-C"| b_esp32
  b_esp32 <-->|"8 fils"| b_cc1101
  b_esp32 -->|"3 fils"| b_ir
  b_cc1101 -.->|"433 MHz"| b_motor
  b_ir -.->|"infrarouge"| b_ac
  b_remote -.-> b_motor
  b_esp32 <-.->|"Wi-Fi"| b_freebox
  b_freebox <-.->|"WireGuard"| b_phone
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_esp32,b_cc1101,b_ir green
  class b_outlet,b_charger,b_motor,b_remote,b_ac,b_freebox,b_phone plain
```

```mermaid
flowchart LR
  subgraph p_client["Téléphone"]
    b_phone["<b>Navigateur</b><br/>page HTML + JS<br/>volets · clim"]
  end
  subgraph p_net["Accès"]
    b_freebox["<b>Freebox</b><br/>Wi-Fi<br/>WireGuard"]
  end
  subgraph p_esp["ESP32 · firmware maison"]
    b_web["<b>Serveur web</b><br/>page HTML + JS embarquée<br/>API JSON : /shutter · /ac"]
    b_shutters["<b>Module volets</b><br/>Somfy RTS<br/>code tournant en flash<br/>haut · bas · stop · prog"]
    b_aircon["<b>Module clim</b><br/>IRremoteESP8266<br/>mode · consigne<br/>ventilateur · ailettes"]
    b_system["<b>Système</b><br/>Wi-Fi réglé au premier démarrage<br/>mise à jour sans fil (OTA)<br/>mémoire flash : codes et état"]
  end
  subgraph p_out["Sorties"]
    b_cc1101["<b>CC1101</b><br/>433,42 MHz"]
    b_motors["<b>Volets</b><br/>moteurs RTS"]
    b_led["<b>LED IR</b><br/>940 nm<br/>transistor"]
    b_unit["<b>Clim</b><br/>Mitsubishi"]
  end
  b_phone <-->|"HTTP"| b_freebox
  b_freebox <-->|"Wi-Fi"| b_web
  b_web --> b_shutters
  b_web --> b_aircon
  b_shutters -->|"SPI"| b_cc1101
  b_aircon -->|"GPIO 26"| b_led
  b_cc1101 -.->|"433 MHz"| b_motors
  b_led -.->|"infrarouge"| b_unit
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_phone green
  class b_freebox,b_web,b_shutters,b_aircon,b_system,b_cc1101,b_motors,b_led,b_unit plain
  style p_esp fill:#fff3e0,stroke:#c77d0a,color:#000
```

- Sans retour d’état : ni le volet ni la clim ne répondent.
- Appairage : bouton PROG de la télécommande Somfy, volet par volet.
- Protocole de la clim : à confirmer avec le modèle exact.

## Les composants

| Pièce | Détail |
|---|---|
| Carte | ESP32 WROOM-32, 38 broches, USB-C |
| Module radio | CC1101 433 MHz, 8 broches, antenne |
| Transistor | NPN **2N2222** (ou BC337, dont les pattes sont dans l’autre sens) |
| Résistances | 330 Ω (orange, orange, noir, noir, marron) ; 22 Ω par LED (rouge, rouge, noir, or, marron) |
| LED | infrarouge 940 nm, 5 mm (une, ou deux pour la portée) |
| Plaque | plaque d’essai de 400 points, sans soudure |
| Fils | 8 Dupont pour le CC1101 ; 3 Dupont femelle-mâle et 2 fils courts mâle-mâle pour l’émetteur |
| Alimentation | chargeur mural 5 V, **1 A** au moins, et câble USB-C de données |

## L’alimentation

- Chargeur mural 5 V, câble USB-C vers l’ESP32.
- L’ESP32 donne le **3,3 V** au CC1101 (fil VCC) et le **5 V** à l’émetteur infrarouge (broche 5V), qui a besoin de plus de courant.
- Chaque LED tire environ 160 mA par à-coups très courts ; avec deux LED, environ 320 mA : trop pour le port USB d’un PC, d’où le chargeur mural de 1 A.

> 3V3 pour le CC1101, jamais 5 V : il grille. L’émetteur infrarouge, lui, prend le 5V : une LED branchée directement sur une broche de l’ESP32 porte à peine à un mètre, le transistor lui donne tout le courant.

## Le brochage

### Le module radio (8 fils)

![Schéma 3D du boîtier : l’ESP32, le module radio CC1101, l’émetteur infrarouge et le chargeur](img/boitier-3d.png)

*Vue en perspective de l’ensemble du boîtier.*

![Schéma du boîtier vu du dessus, avec les noms des broches](img/boitier-dessus.png)

*Vue du dessus : les fils du module radio à droite, ceux de l’émetteur infrarouge à gauche.*

| Broche ESP32 | Broche CC1101 | Couleur du fil | Rôle |
|---|---|---|---|
| 3V3 | VCC | rouge | alimentation 3,3 V |
| GND | GND | noir | masse |
| G23 | MOSI | bleu | bus SPI |
| G19 | MISO | vert | bus SPI |
| G18 | SCK | jaune | horloge SPI |
| G5 | CSN | orange | sélection du module |
| G13 | GDO0 | violet | émission |
| G12 | GDO2 | blanc | réception (pas utilisée ici) |

Le schéma est le même que celui des volets Somfy :

```mermaid
flowchart LR
  subgraph p_esp["<b>ESP32 WROOM-32</b><br/>38 broches · USB-C<br/>ESPSomfy-RTS"]
    n_e_3v3(["3V3"])
    n_e_gnd(["GND"])
    n_e_g23(["G23"])
    n_e_g19(["G19"])
    n_e_g18(["G18"])
    n_e_g5(["G5"])
    n_e_g13(["G13"])
    n_e_g12(["G12"])
    n_e_usb(["USB-C"])
  end
  subgraph p_cc["<b>CC1101 433 MHz</b><br/>8 broches · antenne<br/>3,3 V seulement"]
    n_c_vcc(["VCC (2)"])
    n_c_gnd(["GND (1)"])
    n_c_mosi(["MOSI (6)"])
    n_c_miso(["MISO (7)"])
    n_c_sck(["SCK (5)"])
    n_c_csn(["CSN (4)"])
    n_c_gdo0(["GDO0 (3)"])
    n_c_gdo2(["GDO2 (8)"])
  end
  subgraph p_charger["<b>Chargeur USB 5 V</b><br/>1 A · câble USB-C de données"]
    n_p_usb(["5 V"])
  end
  n_e_3v3 ---|"3V3 → VCC · fil rouge"| n_c_vcc
  n_e_gnd ---|"GND → GND · fil noir"| n_c_gnd
  n_e_g23 ---|"G23 → MOSI · fil bleu"| n_c_mosi
  n_e_g19 ---|"G19 → MISO · fil vert"| n_c_miso
  n_e_g18 ---|"G18 → SCK · fil jaune"| n_c_sck
  n_e_g5 ---|"G5 → CSN · fil orange"| n_c_csn
  n_e_g13 ---|"G13 → GDO0 (émission) · fil violet"| n_c_gdo0
  n_e_g12 ---|"G12 → GDO2 (réception) · fil blanc"| n_c_gdo2
  n_p_usb ---|"Câble USB-C → ESP32 · fil gris"| n_e_usb
  classDef pin fill:#fff,stroke:#555,color:#000
  class n_e_3v3,n_e_gnd,n_e_g23,n_e_g19,n_e_g18,n_e_g5,n_e_g13,n_e_g12,n_e_usb,n_c_vcc,n_c_gnd,n_c_mosi,n_c_miso,n_c_sck,n_c_csn,n_c_gdo0,n_c_gdo2,n_p_usb pin
```

- 8 fils Dupont
- bus SPI : G18 · G19 · G23 · G5
- VCC sur 3V3 : le 5 V grille le module
- Visser l’antenne avant l’USB

### L’émetteur infrarouge (3 fils)

| Broche ESP32 | Va sur | Couleur du fil | Rôle |
|---|---|---|---|
| G26 | résistance 330 Ω, puis base (B) du transistor | rose (violet sur le schéma) | le signal de la télécommande |
| 5V | résistance 22 Ω, puis patte longue (+) de la LED | orange | courant de la LED |
| GND | émetteur (E) du transistor | gris | masse |

La patte courte (−) de la LED va au collecteur (C) du transistor. Variante à deux LED : la seconde est en parallèle, avec **sa propre** 22 Ω, et sa patte courte sur le même collecteur.

```mermaid
flowchart LR
  subgraph p_esp["<b>ESP32 WROOM-32</b><br/>boîtier volet + clim<br/>volet-clim.local"]
    n_e_5v(["5V"])
    n_e_g26(["G26"])
    n_e_gnd(["GND"])
  end
  subgraph p_r1["<b>R 330 Ω</b>"]
    n_r1_a(["●"])
    n_r1_b(["●"])
  end
  subgraph p_r2["<b>R 22 Ω</b><br/>LED 1"]
    n_r2_a(["●"])
    n_r2_b(["●"])
  end
  subgraph p_led1["<b>LED IR 940 nm</b><br/>5 mm"]
    n_l1_a(["+ longue"])
    n_l1_k(["− courte"])
  end
  subgraph p_q["<b>NPN 2N2222</b><br/>ou BC337"]
    n_q_c(["C"])
    n_q_b(["B"])
    n_q_e(["E"])
  end
  subgraph p_r3["<b>R 22 Ω</b><br/>LED 2"]
    n_r3_a(["●"])
    n_r3_b(["●"])
  end
  subgraph p_led2["<b>LED IR n° 2</b><br/>pour la portée"]
    n_l2_a(["+"])
    n_l2_k(["−"])
  end
  n_e_5v ---|"5V → résistance 22 Ω de la LED 1 · fil orange"| n_r2_a
  n_r2_b ---|"22 Ω → + de la LED 1 · fil rouge"| n_l1_a
  n_l1_k ---|"− de la LED 1 → collecteur · fil noir"| n_q_c
  n_e_g26 ---|"G26 → résistance 330 Ω · fil violet"| n_r1_a
  n_r1_b ---|"330 Ω → base du transistor · fil violet"| n_q_b
  n_q_e ---|"Émetteur du transistor → GND · fil gris"| n_e_gnd
  n_e_5v ---|"5V → résistance 22 Ω de la LED 2 · fil orange"| n_r3_a
  n_r3_b ---|"22 Ω → + de la LED 2 · fil rouge"| n_l2_a
  n_l2_k ---|"− de la LED 2 → collecteur · fil noir"| n_q_c
  classDef pin fill:#fff,stroke:#555,color:#000
  class n_e_5v,n_e_g26,n_e_gnd,n_r1_a,n_r1_b,n_r2_a,n_r2_b,n_l1_a,n_l1_k,n_q_c,n_q_b,n_q_e,n_r3_a,n_r3_b,n_l2_a,n_l2_k pin
```

- Environ 160 mA par LED, par à-coups : chargeur mural 5 V / 1 A
- En pointillés : la variante à deux LED, chacune avec sa 22 Ω

## Le montage de l’émetteur, trou par trou

Sur la plaque de 400 points, chiffres en haut, lettres a à e en bas (côté des lignes rouge et bleue). Dans une même colonne, les trous a à e sont reliés entre eux.

![Schéma 3D de la plaque d’essai : transistor, résistances et LED infrarouges, reliés à l’ESP32](img/plaque-3d.png)

*Vue en perspective de la plaque d’essai et de ses trois fils vers l’ESP32.*

![Schéma de la plaque d’essai vu du dessus, avec les lettres et les chiffres des trous](img/plaque-dessus.png)

*Vue du dessus : repère les trous (chiffres en haut, lettres a à e) pour poser chaque pièce.*

1. Transistor BC337, face plate vers toi : C en e10, B en e11, E en e12 (un 2N2222 a ses pattes dans l’autre sens : E, B, C).
2. Résistance 330 Ω : de d5 à d11 (elle relie le fil G26 à la base).
3. LED 1 : patte courte en c10 (colonne du collecteur), patte longue en c16.
4. Résistance 22 Ω (R2) : de b16 à b22.
5. LED 2 : patte courte en a10, patte longue en a17 (écarte un peu ses pattes, elle passe devant la LED 1).
6. Résistance 22 Ω (R3) : de d17 à d22.
7. Fil noir court : de a12 (l’émetteur) à la ligne bleue. Fil rouge court : de a22 à la ligne rouge.
8. Dupont femelle-mâle vers l’ESP32 : G26 vers a5, GND vers la ligne bleue, 5V vers la ligne rouge.
9. Alimente l’ESP32 avec le chargeur mural.

**Test** : envoie un ordre de clim, ou l’essai de la LED, et regarde les LED à travers l’appareil photo d’un téléphone : l’infrarouge y apparaît en violet. Une seule s’allume : vérifie sa résistance et le sens de ses pattes. Aucune : retourne le transistor (sans danger).

## Le firmware

Programme maison (Arduino, PlatformIO, carte `esp32dev`), avec les bibliothèques WiFiManager, IRremoteESP8266 et SmartRC-CC1101.

```
python -m pip install --user platformio
python -m platformio run -e esp32dev -t upload     # USB, la première fois
python -m platformio run -e ota -t upload          # ensuite, sans fil
```

- **Premier démarrage** : le boîtier crée le Wi-Fi `volet-clim-reglage` ; s’y connecter et choisir le Wi-Fi de la maison. Puis ouvrir `http://volet-clim.local`.
- **Mise à jour** : sans fil (PlatformIO, environnement `ota`) ou depuis la page (« Envoyer et redémarrer »), avec le fichier `volet-clim-mise-a-jour.bin`. Le Wi-Fi et les codes du volet sont gardés.
- **Appairage du volet** : appui long sur PROG de la télécommande d’origine (le volet fait un va-et-vient), puis le bouton « Appairage » de la page (roue ⚙ des réglages, section Volet).
- **Fréquence** : 433,42 MHz par défaut, 433,36 sur certains moteurs (réglage « Fréquence (MHz) » dans la page).
- **Famille de télécommande de la clim** : `mitsubishi_ac` par défaut (Mitsubishi Electric), puis `mitsubishi112`, `heavy152`, `heavy88` : la page les laisse essayer une à une. Le boîtier garde la dernière envoyée.
- **Essai de la LED** : un bouton de la page la fait clignoter une fois par seconde (60 s par défaut), sans code de télécommande, pour vérifier le montage au téléphone.
- Les horaires du volet et les programmes de la clim suivent l’heure de Paris, prise sur internet ; un ordre manqué pendant une coupure n’est pas rattrapé.

## Pièges

- **Reflash par USB** : l’image complète (`volet-clim-complet.bin`, adresse 0x0) **efface la mémoire** : Wi-Fi perdu et volet à réappairer. Pour garder l’existant, ne flashe que `volet-clim-mise-a-jour.bin` à l’adresse 0x10000, ou passe par la page. Jamais d’effacement complet de la flash.
- **Résistances** : lis bien le sachet : une 22 kΩ à la place de la 22 Ω (ou 330 kΩ pour 330 Ω) et la LED ne s’allume pas.
- **Ligne de mire** : l’infrarouge ne passe pas les obstacles ; la LED doit viser le récepteur de l’unité intérieure.
- **Portée** : environ 1 m seulement mesuré sur la MSZ-SF35VE avec l’ancienne résistance de 47 Ω ; passée à 22 Ω le 29 novembre 2026, portée pas encore remesurée. Pistes suivantes : viser précisément, LED à faisceau étroit (TSAL6100/6200), deux LED, chargeur mural plutôt que l’USB d’un PC.
- **Famille mémorisée** : après des essais, vérifie qu’elle est revenue sur `mitsubishi_ac`.
- La page n’a **aucun mot de passe** : à ne jamais ouvrir sur internet, seulement derrière le VPN de la box. Change le mot de passe de mise à jour sans fil avant de donner le boîtier.

---

Précédente : [Mangeoire : ESP32-S3 CAM + 2 servos](../elec-mangeoire/README.md) · Suivante : [Caméras, switchs PoE et câblage réseau](../elec-poe/README.md)
