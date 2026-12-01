[← Documentation](../../README.md) · [↑ Maison](../README.md)

# Volets

Les volets roulants se commandent depuis la WebApp, par deux montages différents selon la marque du moteur : une radio Somfy pour la cuisine, des servos qui appuient sur les télécommandes Nice pour les autres.

## Les quatre volets

| Volet | Moteur et télécommande | Commandé par |
|---|---|---|
| Cuisine | Somfy RTS (télécommande Somfy RTS) | l'ESP32 + radio CC1101, depuis le 9 novembre 2026 |
| Salon | Nice (télécommande murale NiceWay WM001G) | la boîte à servos |
| PC | Nice (télécommande murale NiceWay WM001G) | la boîte à servos |
| Porte | Nice (télécommande murale NiceWay WM001G) | la boîte à servos |

Les boutons de la WebApp (Monter, Stop, Descendre, Fermer à moitié, action au soleil) sont décrits dans [l'onglet Volet](../../4-applications/webapp/webapp-volet/README.md). Les volets se cliquent aussi dans la vue 3D de la Home, et la page invité [Chez Matou](../../4-applications/chez-matou/chez-matou/README.md) peut les proposer.

> **Aucun retour d'état.** Ni le Somfy RTS ni les télécommandes Nice ne disent où est le volet. House affiche seulement le **dernier ordre** et son heure, jamais « ouvert » ou « fermé ». Un ordre donné à la télécommande murale n'est pas vu.

## Le volet de la cuisine : Somfy RTS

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

- Une carte **ESP32** avec un module radio **CC1101** (433 MHz) se fait passer pour une télécommande Somfy de plus. Elle tourne sous le firmware libre **ESPSomfy-RTS** (v2.4.6).
- Adresse : **192.168.1.144** (bail réservé dans la Freebox), sa page de réglages s'ouvre sur `http://192.168.1.144`.
- La radio est réglée sur **433,36 MHz** : c'est la fréquence mesurée de la télécommande Somfy (hors de la bande par défaut, rien ne marchait avant ce réglage).
- Le volet a été appairé comme une télécommande de plus avec le bouton PROG au dos de la vraie télécommande. « Invert Commands » est coché (haut et bas étaient inversés).
- Câblage détaillé : [ESP32 + CC1101](../../5-electronique/elec-volets-somfy/README.md).

```mermaid
flowchart LR
  subgraph p_client["Navigateur"]
    b_webapp["<b>WebApp</b><br/>onglet Volet<br/>haut · bas · stop"]
  end
  subgraph p_pc["Mini PC"]
    b_api["<b>House API</b><br/>service des volets<br/>clé puis cookie de session<br/>envoie les ordres à l’ESP32"]
  end
  subgraph p_esp["ESP32 · ESPSomfy-RTS"]
    b_esp_api["<b>Interface web et API</b><br/>reçoit les ordres<br/>page de réglage"]
    b_somfy["<b>Moteur Somfy RTS</b><br/>un volet = une télécommande<br/>code tournant gardé en flash<br/>haut · bas · stop"]
    b_driver["<b>Pilote radio CC1101</b><br/>SPI : G18 · G19 · G23 · G5<br/>GDO0 (G13) : émission<br/>GDO2 (G12) : réception"]
  end
  subgraph p_radio["Radio"]
    b_cc1101["<b>CC1101</b><br/>433,42 MHz<br/>antenne"]
    b_motors["<b>Volets</b><br/>moteurs<br/>Somfy RTS"]
  end
  b_webapp -->|"HTTPS"| b_api
  b_api -->|"Wi-Fi"| b_esp_api
  b_esp_api --> b_somfy
  b_somfy --> b_driver
  b_driver -->|"SPI"| b_cc1101
  b_cc1101 -.->|"433 MHz"| b_motors
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_webapp,b_api green
  class b_esp_api,b_somfy,b_driver,b_cc1101,b_motors plain
  style p_esp fill:#fff3e0,stroke:#c77d0a,color:#000
```

- Sans retour d’état : House ne sait pas si le volet est ouvert ou fermé.
- Appairage : bouton PROG de la télécommande Somfy, volet par volet.
- L’alimentation et les 8 fils sont dans le schéma matériel.

- House API envoie l'ordre à l'ESP32 par le réseau de la maison (Monter, Descendre ; Stop part comme la touche « My » de Somfy).
- Sans adresse d'ESP32 configurée (`SHUTTERS_ESP_URL`), l'API est en **simulation** : l'ordre est noté au journal, aucun signal radio ne part, et l'onglet Volet l'écrit en tête.

> Reflasher l'ESP32 efface ses volets appairés : faire d'abord une sauvegarde depuis l'onglet System de sa page.

## Les volets salon, PC et porte : la boîte à servos

Les télécommandes Nice sont à **code tournant** : elles ne peuvent pas être copiées par radio. La solution retenue appuie donc physiquement sur leurs touches.

- **9 servos MF90** (trois par télécommande : Monter, Stop, Descendre), branchés sur une carte **PCA9685** et commandés par une **seconde ESP32** (à part de celle des volets Somfy).
- Adresse : **192.168.1.115** (`servo-page.local`), qui sert aussi une petite page de réglage et se met à jour sans fil.
- Pour un ordre, le servo va à sa position de départ, appuie (position d'arrivée), attend, revient, puis est **relâché** (plus d'impulsion : ni ronronnement, ni effort sur le support). Un nouvel ordre au même volet annule celui en cours.
- Les angles, vitesses et attentes de chaque touche se règlent dans House Sync, onglet Réglages, bloc « Volets à servos », avec un bouton **Tester** et **Origine** par touche : voir [Réglages de House Sync](../../4-applications/house-sync/sync-reglages/README.md).
- État : le **salon** est réglé et marche. Les touches du **PC** et de la **porte** ont encore des angles à 0 (rien ne bouge tant qu'ils ne sont pas saisis).
- Câblage détaillé : [ESP32 + PCA9685 + 9 servos](../../5-electronique/elec-servos-nice/README.md).

> Le support des servos doit être rigide : un servo qui force sur du bois se fatigue. Garder la course la plus courte qui fait réagir la touche.

## Les automatismes

- **Au soleil** : pour chaque volet, deux options séparées, « Ouvrir au lever du soleil » et « Fermer au coucher du soleil » (coupées par défaut). Le soleil est calculé pour la maison.
  - Les volets partent l'un après l'autre, à une minute d'écart, pour ne pas tous partir en même temps.
  - Un lever ou un coucher manqué (API arrêtée) est rattrapé pendant 2 h ; activer l'option après le lever n'ouvre pas le volet ce jour-là.
  - Elles se voient aussi dans [l'onglet Automatisations](../../4-applications/webapp/webapp-automatisations/README.md).
- **Fermer à moitié** (volet cuisine) : le RTS ne connaît pas les positions, c'est le temps qui fait la moitié. L'API monte à fond, attend, descend la moitié du temps de fermeture (19 s pour la cuisine), puis arrête. Tout autre ordre au même volet l'annule.

## Le journal

Chaque ordre (bouton, action au soleil, simulation) est noté dans la table **`shutter_log`** de House Sync : heure, volet, ordre, réussi ou non, note (« auto : lever du soleil », « simulation »…). Voir [Base](../../4-applications/house-sync/sync-base/README.md).

## En place, en projet

- **En place** : volet cuisine (Somfy) depuis le 9 novembre 2026 ; boîte à servos reçue, câblée, volet salon réglé.
- **À faire** : régler les servos des volets PC et porte ; fixer les servos sur un support rigide.
- **Non géré** : une autre télécommande, WW001C (433,92 MHz), n'est pas reconnue par ESPSomfy.

---

Précédente : [Lumières](../lumieres/README.md) · Suivante : [Clims](../clims/README.md)
