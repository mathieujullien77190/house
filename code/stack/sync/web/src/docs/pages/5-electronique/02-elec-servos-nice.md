# Volets Nice : ESP32 + PCA9685 + 9 servos

Les volets salon, PC et porte ont des télécommandes murales Nice à code tournant, impossibles à copier par radio. On les commande donc à la main… par des servos : neuf petits moteurs appuient sur les touches des trois télécommandes.

## À quoi ça sert, où ça en est

- Une touche = un servo : monter, stop, descendre, pour chacune des trois télécommandes (salon, PC, porte). La cuisine reste en Somfy RTS (voir [les volets Somfy](#elec-volets-somfy)).
- **État** : matériel reçu et câblé le 15 novembre 2026, carte en service à `192.168.1.115`. **Le salon est réglé** et se commande depuis la WebApp ; pour le PC et la porte, les angles des servos sont encore à zéro (rien ne bouge tant qu’ils ne sont pas saisis).
- Point faible connu : le servo force sur le bois de la boîte ; il faut une structure rigide et la course la plus courte possible.

Utilisation : [Volets](#volets), [l’onglet Volet de la WebApp](#webapp-volet). Les angles se règlent dans [les réglages de House Sync](#sync-reglages) (bloc des volets à servos).

## Les composants

Prix relevés sur Amazon le 12 novembre 2026.

| Pièce | Rôle | Prix |
|---|---|---|
| [Servos Miuzei MF90, lot de 10](https://www.amazon.fr/dp/B0C1N8VZ1S) | 9 servos, un par touche, et 1 de rechange ; micro servo 9 g à engrenages métal, 180° | 29,99 € |
| [Carte PCA9685 Hailege, 16 canaux, lot de 2](https://www.amazon.fr/dp/B07Y9PTY12) | commande les servos en I2C et leur distribue le 5 V (61 × 25 mm) ; 1 de rechange | 13,99 € |
| [ESP32 NodeMCU 38 broches, USB-C, lot de 2](https://www.amazon.fr/dp/B0DB8F8MKH) | une seconde ESP32, à part de celle des volets Somfy (Heemol, WROOM-32, CP2102) ; 1 de rechange | 18,98 € |
| [Alimentation 5 V 3 A, fiche 5,5 × 2,1 mm](https://www.amazon.fr/dp/B0DF59ZRSD) | le 5 V des servos seulement (Security-01, centre +) | 13,98 € |
| [Connecteurs DC à bornes à vis, Lunpog, lot de 4](https://www.amazon.fr/dp/B0DKJ5HKPM) | une prise femelle reçoit la fiche de l’alimentation et donne deux bornes à visser | 6,99 € |

Total : **83,93 €**. Les fils (4 Dupont, 2 de 0,5 mm²) étaient déjà là.

## L’alimentation

- Les **servos** ont leur propre alimentation 5 V 3 A : son + va sur la borne V+ du bornier vert de la carte PCA9685, sa masse sur l’autre borne (fils Dupont coupés et dénudés, 0,5 mm² au plus dans les bornes de la prise).
- La **logique** de la carte PCA9685 est en 3,3 V, fournie par l’ESP32 (broche VCC).
- L’**ESP32** est alimentée à part, par son câble USB-C.
- La masse de l’ESP32 est reliée à la broche GND de la carte : la masse est commune.
- Un servo tire de 0,2 à 0,7 A quand il bouge ; ils ne bougent pas tous ensemble.

> Le 5 V des servos entre **uniquement** par le bornier vert, jamais par une broche de l’ESP32. Ne dépasse jamais 6 V : les servos ne le supportent pas (même si l’annonce de la carte dit « 5 à 10 V »).

## Le brochage

### L’ESP32 et la carte PCA9685 (4 fils)

| Broche ESP32 | Broche PCA9685 | Couleur du fil | Rôle |
|---|---|---|---|
| 3V3 | VCC | orange | alimentation de la logique de la carte (3,3 V) |
| GND | GND | gris | masse commune |
| G21 | SDA | bleu | données I2C |
| G22 | SCL | jaune | horloge I2C |

La carte répond à l’adresse I2C **0x40**.

### L’alimentation et le bornier

| Fil de la prise | Borne de la carte | Rôle |
|---|---|---|
| + (rouge) | V+ du bornier vert | 5 V des servos |
| − (noir) | l’autre borne du bornier | masse des servos |

### Les 9 servos

Chaque canal de la carte a trois broches côte à côte : signal, +, GND. La prise du servo s’y enfiche directement, **fil marron côté GND** (fil orange = signal, rouge = +, marron = −). Correspondance retenue par House :

| Canal | Volet | Touche |
|---|---|---|
| 0 | salon | descendre |
| 1 | salon | monter |
| 2 | salon | stop |
| 3 | PC | descendre |
| 4 | PC | monter |
| 5 | PC | stop |
| 6 | porte | descendre |
| 7 | porte | monter |
| 8 | porte | stop |

{{schema:cablage-servos-nice}}

## Le montage

1. Câble les 4 fils entre l’ESP32 et le connecteur de commande de la carte (tableau ci-dessus), **USB débranché**.
2. Visse les deux fils de la prise à bornes sur le bornier vert : + sur V+, − sur l’autre borne.
3. Enfiche les 9 servos sur les canaux 0 à 8, fil marron côté GND.
4. Fixe chaque servo face à sa touche, corne au repos à côté de la touche.
5. Branche l’alimentation 5 V, puis l’USB-C de l’ESP32.
6. Dans les réglages de House Sync, ajuste pour chaque touche l’angle de départ, l’angle d’arrivée, la vitesse et l’attente.

## Le firmware et l’adresse

- Programme Arduino maison, compilé avec PlatformIO (carte `esp32dev`). Il sert sa propre page de réglage et se met à jour **sans fil** par sa page (`/update`).
- Adresse : **`192.168.1.115`**, nom `servo-page.local`.
- House API lui envoie, pour un ordre : un mouvement vers l’angle de départ à la vitesse réglée, puis vers l’angle d’arrivée, une attente en bas de course (0,5 s par défaut), le retour au départ, puis il **relâche** le servo (plus d’impulsion : ni ronronnement ni effort sur le bois). Un nouvel ordre au même volet annule la suite du précédent.
- Les angles sont en degrés signés (0 = le milieu, de −90 à +90). Réglages validés pour le salon : descendre de −42° à −50°, monter de 41° à 50°, stop de −42° à −50°, 10° par seconde.

## Pièges

- **Débranche les servos pendant un flash par USB** : un servo alimenté par l’USB de l’ESP32 fait échouer l’envoi (« Invalid head of packet »).
- Teste la carte PCA9685 dès réception : des clients en ont reçu en panne ou mal soudées (le lot de 2 donne une rechange).
- N’utilise pas l’ESP32 des volets Somfy pour les servos : son firmware (ESPSomfy-RTS) ne pilote pas cette carte.
- Les broches VCC de la carte sont la logique : 3,3 V, jamais 5 V.
