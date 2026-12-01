# Mangeoire : ESP32-S3 CAM + 2 servos

Une seule carte fait tout : sa caméra regarde la gamelle des perruches, et deux servos branchés dessus la remplissent et la vident.

## À quoi ça sert, où ça en est

- On regarde la photo de la gamelle : vide, pleine de graines ou pleine de coques (les perruches laissent les coques, un capteur de poids ne marcherait pas). C’est la personne qui décide de remplir ou de vider, aucune analyse d’image.
- **Servo 1** : remplit la gamelle (ouvre la trémie, attend, referme).
- **Servo 2** : vide la gamelle (la bascule, attend, la remet en place).
- Les deux servos **ne bougent jamais en même temps**.
- **État au 25 novembre 2026** : carte reçue et flashée ; la caméra et le servo 1 marchent. Le servo 2 n’est pas encore arrivé (ses angles sont à régler). L’intégration dans la pile (cinquième caméra, boutons « Remplir » et « Vider » dans la WebApp) reste à faire.

Utilisation : [Mangeoire](#mangeoire).

## Les composants

| Pièce | Détail | Prix |
|---|---|---|
| Carte | **Freenove ESP32-S3 WROOM CAM** (Amazon, vendue par Freenove-EU) : ESP32-S3, 8 Mo de flash, 8 Mo de PSRAM, Wi-Fi 2,4 GHz, caméra intégrée sur nappe, deux prises USB-C, 2,8 × 5,7 cm | 20,95 € (18 nov. 2026) |
| Caméra | capteur **GC0308** sur la carte reçue (et non l’OV2640 annoncé) : image 320 × 240, mise au point fixe réglable à la main avec la bague | fournie |
| Servos | deux **MF90** (micro servo 9 g, 5 V), pris dans le lot de 10 des [servos des volets Nice](#elec-servos-nice) | – |
| Alimentation | chargeur **USB-C 5 V, 2 A au moins** (3 A de préférence), câble court et épais | – |

Pas de condensateur ni de convertisseur : les servos ne tournent pas ensemble, un bon chargeur suffit. Si la carte redémarre un jour quand un servo force, ajoute un condensateur de 470 à 1000 µF entre 5V et GND, près des servos.

## L’alimentation

- Le chargeur USB-C alimente la carte.
- Les fils rouges des servos vont sur la broche **5V** de la carte : c’est le 5 V de l’USB, il ne passe pas par le régulateur de la carte.
- Un seul servo bouge à la fois : le courant est celui d’un servo, 0,2 à 0,7 A.

> Jamais un fil rouge sur **3V3**. Les servos veulent du 5 V.

## Le brochage

| Broche de la carte | Fil | Couleur | Rôle |
|---|---|---|---|
| GPIO 1 (rangée de droite, en haut, sous RX et TX) | signal du servo 1 | orange | remplir (trémie) |
| GPIO 2 (juste sous la broche 1) | signal du servo 2 | orange | vider (bascule) |
| 5V (bas de la rangée de gauche) | + des deux servos | rouge | 5 V de l’USB |
| GND (bas de la rangée de droite) | − des deux servos | marron | masse commune |

Rangée de gauche de la carte : 3V3, EN, 4, 5, 6, 7, 15, 16, 17, 18, 8, 3, 46, 9, 10, 11, 12, 13, 14, 5V. Rangée de droite : RX, TX, 1, 2, 42, 41, 40, 39, 38, 37, 36, 35, 0, 45, 48, 47, 21, 20, 19, GND.

À éviter : 4 à 13 et 15 à 18 (la caméra), 35, 36, 37 (mémoire PSRAM), 19 et 20 (USB), 0 et 45 (démarrage), 48 (LED RGB). Les broches 38 à 40 sont celles du lecteur de carte mémoire : libres sans carte insérée.

{{schema:cablage-mangeoire}}

## Le montage

1. Carte débranchée, branche le servo 1 : orange sur GPIO 1, rouge sur 5V, marron sur GND.
2. Branche le servo 2 de la même façon, orange sur GPIO 2 (les fils rouges et marron rejoignent ceux du servo 1).
3. Oriente l’objectif vers la gamelle, à moins de 20 cm ; règle la netteté avec la bague.
4. Vérifie le Wi-Fi 2,4 GHz à l’endroit de la mangeoire avant de tout fixer.
5. Branche le chargeur USB-C.

## Le firmware

Programme maison (PlatformIO, framework Arduino), flashé en USB depuis le PC par le port **COM4** (prise USB UART de la carte). Pas encore de mise à jour sans fil.

```
python -m platformio run                # compile
python -m platformio run -t upload      # flashe par COM4
python -m platformio device monitor     # port série, 115200
```

- **Wi-Fi** : au premier démarrage, la carte ouvre le Wi-Fi `mangeoire-setup` ; s’y connecter et choisir le Wi-Fi de la maison. Le mot de passe reste dans la carte, pas dans le programme.
- **Adresse** : `192.168.1.31`, nom `mangeoire.local`.
- **Page de commande** `http://192.168.1.31/` : la photo de la gamelle rafraîchie en boucle et les boutons des servos (trémie : Fermé, Petite ouverture, Ouverture moyenne, Grande ouverture, Ouvert ; servo 2 : curseur et pas de ±1 ou ±10°).
- **Photo seule** : `/capture` (une image JPEG). `/stream` donne un flux vidéo mais **bloque la carte** tant qu’on le regarde (un seul spectateur) : la page utilise donc `/capture`.
- **Servo** : `/servo?n=1&deg=90` (servo 1 ou 2, de 0 à 180°). Un seul à la fois ; le signal est coupé 1,2 s après chaque mouvement.
- Réglages du servo 1 (trémie) : ouvert 4°, fermé 94° ; ouvertures 27°, 49° et 60°.

## Pièges

- La caméra reçue est un GC0308, sans JPEG : la carte compresse elle-même l’image, d’où la taille réduite (320 × 240). Pour une gamelle très proche, un module OV5640 autofocus pourrait le remplacer (compatibilité à vérifier).
- L’ESP32 des volets n’a ni prise caméra ni PSRAM : elle ne convient pas ici.
- Un boîtier étanche doit avoir une vitre devant l’objectif et quelques aérations, à l’abri de la pluie.
