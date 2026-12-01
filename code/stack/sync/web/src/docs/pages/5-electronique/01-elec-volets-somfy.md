# Volets Somfy : ESP32 + CC1101

Une carte ESP32 et un petit module radio CC1101 jouent le rôle d’une télécommande Somfy de plus : House envoie les ordres des volets par le réseau, la carte les émet en radio vers les moteurs.

## À quoi ça sert, où ça en est

- **En service depuis le 9 novembre 2026** : le volet de la cuisine se pilote depuis la WebApp (onglet Volet), avec la même portée que la télécommande d’origine.
- Les volets salon, PC et porte n’ont pas de moteur Somfy RTS mais des télécommandes murales Nice : ils passent par un autre montage, à servos (voir [les servos des volets Nice](#elec-servos-nice)).
- Le Somfy RTS est **à sens unique** : le volet ne répond pas. House ne sait donc jamais s’il est ouvert ou fermé, il retient seulement le dernier ordre envoyé.

Utilisation au quotidien : [Volets](#volets) et [l’onglet Volet de la WebApp](#webapp-volet).

{{schema:volets-materiel}}

## Les composants

| Pièce | Détail |
|---|---|
| Carte | ESP32 NodeMCU WROOM-32, 38 broches, prise USB-C, puce USB CP2102 |
| Module radio | CC1101 433 MHz (Binghe), 8 broches en deux rangées de 4, antenne à visser (prise SMA) |
| Fils | 8 câbles Dupont femelle-femelle |
| Alimentation | n’importe quel chargeur de téléphone 5 V, 1 A suffit, et un câble USB-C **de données** |

Les prix d’achat de ces pièces ne sont pas notés dans le dépôt.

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

{{schema:cablage-volets-somfy}}

## Le montage, étape par étape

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
