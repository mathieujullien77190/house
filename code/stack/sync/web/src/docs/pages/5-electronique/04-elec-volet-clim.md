# Boîtier volet + clim

Un petit boîtier autonome, fait pour la maison d’un proche : une seule carte ESP32 commande un volet Somfy par radio et une pompe à chaleur Mitsubishi sans Wi-Fi par infrarouge, depuis sa propre page web.

## À quoi ça sert, où ça en est

- Le boîtier est **indépendant de la pile de la maison** : pas de mini PC, pas de House API. Il rejoint la box en Wi-Fi et sert lui-même sa page (`http://volet-clim.local`).
- **Volet** : il imite une télécommande Somfy RTS de plus, comme [le montage des volets Somfy](#elec-volets-somfy) (même module radio CC1101, mêmes broches). Boutons ▲ Ouvrir, ■ Stop, ▼ Fermer, plus une ouverture et une fermeture automatiques à heure fixe.
- **Clim** : une LED infrarouge remplace la télécommande. Marche ou arrêt, mode (Chaud, Froid, Sec, Ventilation, Auto), consigne, ventilateur, ailettes, et jusqu’à huit programmes horaires.
- **Testé sur le matériel** : appairage et ordres d’un volet Somfy ; la LED infrarouge sur une Mitsubishi MSZ-AY de la maison (le 27 novembre 2026) et sur la clim du proche (MSZ-SF35VE), où les ailettes bougent, mais seulement de près. **Pas encore testés** : les horaires du volet et les programmes de la clim.
- Les deux sorties sont à sens unique : le boîtier ne sait ni si le volet est ouvert, ni si la clim a bien reçu l’ordre.

{{schema:voletclim-materiel}}

{{schema:voletclim-logiciel}}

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

Les prix ne sont pas notés dans le dépôt.

## L’alimentation

- Chargeur mural 5 V, câble USB-C vers l’ESP32.
- L’ESP32 donne le **3,3 V** au CC1101 (fil VCC) et le **5 V** à l’émetteur infrarouge (broche 5V), qui a besoin de plus de courant.
- Chaque LED tire environ 160 mA par à-coups très courts ; avec deux LED, environ 320 mA : trop pour le port USB d’un PC, d’où le chargeur mural de 1 A.

> 3V3 pour le CC1101, jamais 5 V : il grille. L’émetteur infrarouge, lui, prend le 5V : une LED branchée directement sur une broche de l’ESP32 porte à peine à un mètre, le transistor lui donne tout le courant.

## Le brochage

### Le module radio (8 fils)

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

{{schema:cablage-volets-somfy}}

### L’émetteur infrarouge (3 fils)

| Broche ESP32 | Va sur | Couleur du fil | Rôle |
|---|---|---|---|
| G26 | résistance 330 Ω, puis base (B) du transistor | rose (violet sur le schéma) | le signal de la télécommande |
| 5V | résistance 22 Ω, puis patte longue (+) de la LED | orange | courant de la LED |
| GND | émetteur (E) du transistor | gris | masse |

La patte courte (−) de la LED va au collecteur (C) du transistor. Variante à deux LED : la seconde est en parallèle, avec **sa propre** 22 Ω, et sa patte courte sur le même collecteur.

{{schema:cablage-emetteur-ir}}

## Le montage de l’émetteur, trou par trou

Sur la plaque de 400 points, chiffres en haut, lettres a à e en bas (côté des lignes rouge et bleue). Dans une même colonne, les trous a à e sont reliés entre eux.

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
