[← Documentation](../../README.md) · [↑ Schémas électroniques](../README.md)

# Volets Somfy : ESP32 + CC1101

Une carte ESP32 et un petit module radio CC1101 jouent le rôle d’une télécommande Somfy de plus : House envoie les ordres des volets par le réseau, la carte les émet en radio vers les moteurs.

## À quoi ça sert, où ça en est

- **En service depuis le 9 novembre 2026** : le volet de la cuisine se pilote depuis la WebApp (onglet Volet), avec la même portée que la télécommande d’origine.
- Les volets salon, PC et porte n’ont pas de moteur Somfy RTS mais des télécommandes murales Nice : ils passent par un autre montage, à servos (voir [les servos des volets Nice](../elec-servos-nice/README.md)).
- Le Somfy RTS est **à sens unique** : le volet ne répond pas. House ne sait donc jamais s’il est ouvert ou fermé, il retient seulement le dernier ordre envoyé.

Utilisation au quotidien : [Volets](../../3-maison/volets/README.md) et [l’onglet Volet de la WebApp](../../4-applications/webapp/webapp-volet/README.md).

```mermaid
flowchart LR
  subgraph p_power["Alimentation"]
    b_outlet["<b>Prise murale</b><br/>230 V"]
    b_charger["<b>Chargeur USB</b><br/>5 V · 1 A<br/>chargeur de téléphone"]
  end
  subgraph p_radio["Module radio"]
    b_esp32["<b>ESP32 WROOM-32</b><br/>ESPSomfy-RTS<br/>192.168.1.144<br/>USB-C · 5 V"]
    b_cc1101["<b>CC1101</b><br/>433 MHz<br/>antenne SMA<br/>3,3 V (ESP32)"]
  end
  subgraph p_shutters["Volets"]
    b_motor["<b>Moteur du volet</b><br/>Somfy RTS<br/>433,42 MHz"]
    b_remote["<b>Télécommande</b><br/>Somfy RTS<br/>déjà là"]
    b_ww001c["<b>Télécommande WW001C</b><br/>433,92 MHz · code à identifier"]
  end
  subgraph p_network["Réseau de la maison"]
    b_mini["<b>Mini PC</b><br/>House API<br/>service des volets"]
    b_box["<b>Box</b><br/>Wi-Fi 2,4 GHz<br/>internet"]
  end
  b_outlet -->|"230 V"| b_charger
  b_charger -->|"USB-C"| b_esp32
  b_esp32 <-->|"8 fils"| b_cc1101
  b_cc1101 <-.->|"433 MHz"| b_motor
  b_remote -.-> b_motor
  b_esp32 <-.->|"Wi-Fi"| b_box
  b_mini <-->|"RJ45"| b_box
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_esp32,b_cc1101 green
  class b_ww001c dashed
  class b_outlet,b_charger,b_motor,b_remote,b_mini,b_box plain
```

## Les composants

| Pièce | Détail |
|---|---|
| Carte | ESP32 NodeMCU WROOM-32, 38 broches, prise USB-C, puce USB CP2102 |
| Module radio | CC1101 433 MHz (Binghe), 8 broches en deux rangées de 4, antenne à visser (prise SMA) |
| Fils | 8 câbles Dupont femelle-femelle |
| Alimentation | n’importe quel chargeur de téléphone 5 V, 1 A suffit, et un câble USB-C **de données** |

## L’alimentation

1. Prise murale 230 V.
2. Chargeur USB 5 V (1 A suffit).
3. Câble USB-C du chargeur à l’ESP32 : 5 V.
4. L’ESP32 fabrique le 3,3 V et le donne au CC1101 par le fil VCC : le module n’a pas d’autre alimentation. Il consomme très peu.

> **3V3, jamais 5 V** : le fil VCC du CC1101 va sur la broche 3V3, tout en haut de la colonne de gauche de l’ESP32. La broche 5V, tout en bas de la même colonne, grille le module.

## Le brochage

Les numéros du CC1101 suivent la numérotation courante des modules à 8 broches, par paires côte à côte : 1 et 2 à un bout du module, 7 et 8 à l’autre. Les couleurs sont celles des fils du montage.

| Broche ESP32 | Broche CC1101 | Couleur du fil | Rôle |
|---|---|---|---|
| 3V3 | 2 VCC | rouge | alimentation 3,3 V du module |
| GND | 1 GND | noir | masse |
| G23 | 6 MOSI | bleu | données de l’ESP32 vers le module (bus SPI) |
| G19 | 7 MISO | vert | données du module vers l’ESP32 (bus SPI) |
| G18 | 5 SCK | jaune | horloge du bus SPI |
| G5 | 4 CSN | orange | sélection du module sur le bus SPI |
| G13 | 3 GDO0 | violet | émission : le signal radio à envoyer |
| G12 | 8 GDO2 | blanc | réception : sert au scan de fréquence et aux journaux du firmware |

Où sont ces broches sur l’ESP32 (USB-C vers soi) : 3V3, G12 et G13 dans la colonne de gauche (3V3 tout en haut, G12 au-dessus du GND du bas, G13 juste sous ce GND) ; GND, G23, G19, G18 et G5 dans la colonne de droite (GND tout en haut, G23 en 2ᵉ, G19 après le 2ᵉ GND, puis G18 et G5).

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

## Le montage, étape par étape

![Schéma 3D du montage : l’ESP32, le module radio CC1101 et le chargeur USB](img/montage-3d.png)

*Vue en perspective : les 8 fils relient le module radio à l’ESP32, le chargeur USB alimente l’ESP32.*

![Schéma du montage vu du dessus, avec les noms des broches](img/montage-dessus.png)

*Vue du dessus : chaque fil du module radio arrive sur sa broche de l’ESP32 (le fil rouge sur 3V3).*

1. Visse l’antenne sur le CC1101 **avant** de brancher l’USB.
2. Repère la broche 1 (GND) du module : au multimètre, elle sonne avec la couronne extérieure du connecteur d’antenne.
3. Branche les 8 fils dans l’ordre du tableau, USB débranché.
4. Vérifie une dernière fois le fil rouge : sur 3V3, pas sur 5V.
5. Branche le câble USB-C et le chargeur.
6. Pose la carte près des volets : elle rejoint la box en Wi-Fi 2,4 GHz.

## Le firmware : ESPSomfy-RTS

La carte ne fait tourner aucun programme maison : c’est **ESPSomfy-RTS v2.4.6**, un firmware tout fait, avec sa page de réglage et son API.

- **Flasher** : fichier `SomfyController.onboard.esp32.bin`, envoyé depuis Chrome par le site web.esphome.io, la carte branchée en USB (port COM3 sous Windows ; installer le pilote CP210x si la carte n’est pas vue).
- **Adresse** : `192.168.1.144`, réservée dans la Freebox (l’adresse ne change plus). Page de réglage : `http://192.168.1.144`.
- **Broches radio** dans les réglages du firmware : SCK 18, MISO 19, MOSI 23, CSN 5, GDO0 (émission) 13, GDO2 (réception) 12. Ce sont les valeurs par défaut.
- **Fréquence** : **433,36 MHz**, mesurée avec « Scan Frequency » : la télécommande Somfy émet là, hors de la bande par défaut (433,42 MHz). Sans ce réglage, rien ne passe.
- **Volet cuisine** : volet n° 1 du firmware, appairé par le bouton PROG au dos de la télécommande Somfy, avec « Invert Commands » coché (le haut et le bas étaient inversés).

House API envoie à la carte un ordre `up`, `down` ou `my` (« stop » part comme `my`). La liste des volets et l’adresse de la carte sont dans la configuration de l’API (`SHUTTERS`, `SHUTTERS_ESP_URL`) ; sans adresse, l’API simule les volets.

### Appairer un nouveau volet

1. Crée le volet dans la page de l’ESP32 : l’ordre de création donne son numéro.
2. Appui long sur PROG de la télécommande d’origine : le volet fait un va-et-vient.
3. Lance l’appairage depuis la page de l’ESP32.
4. Ajoute le volet, avec son numéro, dans `SHUTTERS` de l’API, puis redéploie.

## Pièges

- **Un reflash efface la configuration des volets** (le flash « onboard » remet tout à zéro) : fais d’abord une sauvegarde dans l’onglet System de l’ESP32.
- Si la carte n’est pas reconnue en USB, essaie **un autre câble** d’abord : un câble défectueux a déjà fait échouer la connexion sur deux ordinateurs.
- N’utilise pas les broches G0 ni G2 pour la radio : le wiki d’ESPSomfy-RTS le déconseille.
- L’adresse de la carte et le numéro de chaque volet sont les deux liens fragiles entre House et la carte : n’en change aucun sans changer l’autre côté.
- La télécommande WW001C (433,92 MHz) n’est pas du Somfy RTS : ce montage ne la gère pas.

---

Précédente : [Chez Matou, la page invité](../../4-applications/chez-matou/chez-matou/README.md) · Suivante : [Volets Nice : ESP32 + PCA9685 + 9 servos](../elec-servos-nice/README.md)
