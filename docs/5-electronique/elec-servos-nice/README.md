[← Documentation](../../README.md) · [↑ Schémas électroniques](../README.md)

# Volets Nice : ESP32 + PCA9685 + 9 servos

Les volets salon, PC et porte ont des télécommandes murales Nice à code tournant, impossibles à copier par radio. On les commande donc à la main… par des servos : neuf petits moteurs appuient sur les touches des trois télécommandes.

## À quoi ça sert, où ça en est

- Une touche = un servo : monter, stop, descendre, pour chacune des trois télécommandes (salon, PC, porte). La cuisine reste en Somfy RTS (voir [les volets Somfy](../elec-volets-somfy/README.md)).
- **État** : matériel reçu et câblé le 15 novembre 2026, carte en service à `192.168.1.115`. **Le salon est réglé** et se commande depuis la WebApp ; pour le PC et la porte, les angles des servos sont encore à zéro (rien ne bouge tant qu’ils ne sont pas saisis).
- Point faible connu : le servo force sur le bois de la boîte ; il faut une structure rigide et la course la plus courte possible.

Utilisation : [Volets](../../3-maison/volets/README.md), [l’onglet Volet de la WebApp](../../4-applications/webapp/webapp-volet/README.md). Les angles se règlent dans [les réglages de House Sync](../../4-applications/house-sync/sync-reglages/README.md) (bloc des volets à servos).

## Les composants

| Pièce | Rôle |
|---|---|
| [Servos Miuzei MF90, lot de 10](https://www.amazon.fr/dp/B0C1N8VZ1S) | 9 servos, un par touche, et 1 de rechange ; micro servo 9 g à engrenages métal, 180° |
| [Carte PCA9685 Hailege, 16 canaux, lot de 2](https://www.amazon.fr/dp/B07Y9PTY12) | commande les servos en I2C et leur distribue le 5 V (61 × 25 mm) ; 1 de rechange |
| [ESP32 NodeMCU 38 broches, USB-C, lot de 2](https://www.amazon.fr/dp/B0DB8F8MKH) | une seconde ESP32, à part de celle des volets Somfy (Heemol, WROOM-32, CP2102) ; 1 de rechange |
| [Alimentation 5 V 3 A, fiche 5,5 × 2,1 mm](https://www.amazon.fr/dp/B0DF59ZRSD) | le 5 V des servos seulement (Security-01, centre +) |
| [Connecteurs DC à bornes à vis, Lunpog, lot de 4](https://www.amazon.fr/dp/B0DKJ5HKPM) | une prise femelle reçoit la fiche de l’alimentation et donne deux bornes à visser |

Les fils (4 Dupont, 2 de 0,5 mm²) étaient déjà là.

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

```mermaid
flowchart LR
  subgraph p_esp["<b>ESP32 des servos</b><br/>192.168.1.115<br/>servo-page.local"]
    n_e_3v3(["3V3"])
    n_e_gnd(["GND"])
    n_e_g21(["G21"])
    n_e_g22(["G22"])
  end
  subgraph p_supply["<b>Alimentation 5 V</b><br/>3 A · jack 5,5 × 2,1<br/>prise à bornes à vis"]
    n_a_plus(["+ 5 V"])
    n_a_minus(["−"])
  end
  subgraph p_pca["<b>PCA9685 · 16 canaux</b><br/>I2C 0x40<br/>canaux 0 à 8"]
    n_p_vcc(["VCC"])
    n_p_gnd(["GND"])
    n_p_sda(["SDA"])
    n_p_scl(["SCL"])
    n_p_vplus(["V+ (bornier)"])
    n_p_vminus(["GND (bornier)"])
    n_p_c0(["C0"])
    n_p_c1(["C1"])
    n_p_c2(["C2"])
    n_p_c3(["C3"])
    n_p_c4(["C4"])
    n_p_c5(["C5"])
    n_p_c6(["C6"])
    n_p_c7(["C7"])
    n_p_c8(["C8"])
  end
  subgraph p_s0["<b>Salon · descendre</b>"]
    n_v_s0(["signal"])
  end
  subgraph p_s1["<b>Salon · monter</b>"]
    n_v_s1(["signal"])
  end
  subgraph p_s2["<b>Salon · stop</b>"]
    n_v_s2(["signal"])
  end
  subgraph p_s3["<b>PC · descendre</b>"]
    n_v_s3(["signal"])
  end
  subgraph p_s4["<b>PC · monter</b>"]
    n_v_s4(["signal"])
  end
  subgraph p_s5["<b>PC · stop</b>"]
    n_v_s5(["signal"])
  end
  subgraph p_s6["<b>Porte · descendre</b>"]
    n_v_s6(["signal"])
  end
  subgraph p_s7["<b>Porte · monter</b>"]
    n_v_s7(["signal"])
  end
  subgraph p_s8["<b>Porte · stop</b>"]
    n_v_s8(["signal"])
  end
  n_e_3v3 ---|"3V3 → VCC (logique de la carte) · fil orange"| n_p_vcc
  n_e_gnd ---|"GND → GND (masse commune) · fil gris"| n_p_gnd
  n_e_g21 ---|"G21 → SDA · fil bleu"| n_p_sda
  n_e_g22 ---|"G22 → SCL · fil jaune"| n_p_scl
  n_a_plus ---|"+ 5 V → V+ du bornier · fil rouge"| n_p_vplus
  n_a_minus ---|"− → GND du bornier · fil noir"| n_p_vminus
  n_p_c0 ---|"Canal 0 → servo salon, descendre · fil orange"| n_v_s0
  n_p_c1 ---|"Canal 1 → servo salon, monter · fil orange"| n_v_s1
  n_p_c2 ---|"Canal 2 → servo salon, stop · fil orange"| n_v_s2
  n_p_c3 ---|"Canal 3 → servo PC, descendre · fil orange"| n_v_s3
  n_p_c4 ---|"Canal 4 → servo PC, monter · fil orange"| n_v_s4
  n_p_c5 ---|"Canal 5 → servo PC, stop · fil orange"| n_v_s5
  n_p_c6 ---|"Canal 6 → servo porte, descendre · fil orange"| n_v_s6
  n_p_c7 ---|"Canal 7 → servo porte, monter · fil orange"| n_v_s7
  n_p_c8 ---|"Canal 8 → servo porte, stop · fil orange"| n_v_s8
  classDef pin fill:#fff,stroke:#555,color:#000
  class n_e_3v3,n_e_gnd,n_e_g21,n_e_g22,n_a_plus,n_a_minus,n_p_vcc,n_p_gnd,n_p_sda,n_p_scl,n_p_vplus,n_p_vminus,n_p_c0,n_p_c1,n_p_c2,n_p_c3,n_p_c4,n_p_c5,n_p_c6,n_p_c7,n_p_c8,n_v_s0,n_v_s1,n_v_s2,n_v_s3,n_v_s4,n_v_s5,n_v_s6,n_v_s7,n_v_s8 pin
```

- ESP32 : son propre câble USB-C
- Chaque prise de servo : signal orange, + rouge, − marron (côté GND du canal)
- Le 5 V des servos entre seulement par le bornier ; VCC de la carte en 3,3 V

## Le montage

![Schéma 3D des servos des volets Nice : l’ESP32, la carte PCA9685, le bloc 5 V et les 9 servos](img/montage-3d.png)

*Vue en perspective : l’ESP32 pilote la carte PCA9685, qui commande les 9 servos ; le bloc 5 V alimente la carte et les servos.*

![Schéma des servos Nice vu du dessus](img/montage-dessus.png)

*Vue du dessus : les 4 fils entre l’ESP32 et la carte, le bornier vert du 5 V, et un fil de signal par servo.*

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

---

Précédente : [Volets Somfy : ESP32 + CC1101](../elec-volets-somfy/README.md) · Suivante : [Mangeoire : ESP32-S3 CAM + 2 servos](../elec-mangeoire/README.md)
