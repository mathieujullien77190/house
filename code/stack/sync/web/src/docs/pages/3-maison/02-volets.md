# Volets

Les volets roulants se commandent depuis la WebApp, par deux montages différents selon la marque du moteur : une radio Somfy pour la cuisine, des servos qui appuient sur les télécommandes Nice pour les autres.

## Les quatre volets

| Volet | Moteur et télécommande | Commandé par |
|---|---|---|
| Cuisine | Somfy RTS (télécommande Somfy RTS) | l'ESP32 + radio CC1101, depuis le 9 novembre 2026 |
| Salon | Nice (télécommande murale NiceWay WM001G) | la boîte à servos |
| PC | Nice (télécommande murale NiceWay WM001G) | la boîte à servos |
| Porte | Nice (télécommande murale NiceWay WM001G) | la boîte à servos |

Les boutons de la WebApp (Monter, Stop, Descendre, Fermer à moitié, action au soleil) sont décrits dans [l'onglet Volet](#webapp-volet). Les volets se cliquent aussi dans la vue 3D de la Home, et la page invité [Chez Matou](#chez-matou) peut les proposer.

> **Aucun retour d'état.** Ni le Somfy RTS ni les télécommandes Nice ne disent où est le volet. House affiche seulement le **dernier ordre** et son heure, jamais « ouvert » ou « fermé ». Un ordre donné à la télécommande murale n'est pas vu.

## Le volet de la cuisine : Somfy RTS

{{schema:volets-materiel}}

- Une carte **ESP32** avec un module radio **CC1101** (433 MHz) se fait passer pour une télécommande Somfy de plus. Elle tourne sous le firmware libre **ESPSomfy-RTS** (v2.4.6).
- Adresse : **192.168.1.144** (bail réservé dans la Freebox), sa page de réglages s'ouvre sur `http://192.168.1.144`.
- La radio est réglée sur **433,36 MHz** : c'est la fréquence mesurée de la télécommande Somfy (hors de la bande par défaut, rien ne marchait avant ce réglage).
- Le volet a été appairé comme une télécommande de plus avec le bouton PROG au dos de la vraie télécommande. « Invert Commands » est coché (haut et bas étaient inversés).
- Câblage détaillé : [ESP32 + CC1101](#elec-volets-somfy).

{{schema:volets-logiciel}}

- House API envoie l'ordre à l'ESP32 par le réseau de la maison (Monter, Descendre ; Stop part comme la touche « My » de Somfy).
- Sans adresse d'ESP32 configurée (`SHUTTERS_ESP_URL`), l'API est en **simulation** : l'ordre est noté au journal, aucun signal radio ne part, et l'onglet Volet l'écrit en tête.

> Reflasher l'ESP32 efface ses volets appairés : faire d'abord une sauvegarde depuis l'onglet System de sa page.

## Les volets salon, PC et porte : la boîte à servos

Les télécommandes Nice sont à **code tournant** : elles ne peuvent pas être copiées par radio. La solution retenue appuie donc physiquement sur leurs touches.

- **9 servos MF90** (trois par télécommande : Monter, Stop, Descendre), branchés sur une carte **PCA9685** et commandés par une **seconde ESP32** (à part de celle des volets Somfy).
- Adresse : **192.168.1.115** (`servo-page.local`), qui sert aussi une petite page de réglage et se met à jour sans fil.
- Pour un ordre, le servo va à sa position de départ, appuie (position d'arrivée), attend, revient, puis est **relâché** (plus d'impulsion : ni ronronnement, ni effort sur le support). Un nouvel ordre au même volet annule celui en cours.
- Les angles, vitesses et attentes de chaque touche se règlent dans House Sync, onglet Réglages, bloc « Volets à servos », avec un bouton **Tester** et **Origine** par touche : voir [Réglages de House Sync](#sync-reglages).
- État : le **salon** est réglé et marche. Les touches du **PC** et de la **porte** ont encore des angles à 0 (rien ne bouge tant qu'ils ne sont pas saisis).
- Câblage détaillé : [ESP32 + PCA9685 + 9 servos](#elec-servos-nice).

> Le support des servos doit être rigide : un servo qui force sur du bois se fatigue. Garder la course la plus courte qui fait réagir la touche.

## Les automatismes

- **Au soleil** : pour chaque volet, deux options séparées, « Ouvrir au lever du soleil » et « Fermer au coucher du soleil » (coupées par défaut). Le soleil est calculé pour la maison.
  - Les volets partent l'un après l'autre, à une minute d'écart, pour ne pas tous partir en même temps.
  - Un lever ou un coucher manqué (API arrêtée) est rattrapé pendant 2 h ; activer l'option après le lever n'ouvre pas le volet ce jour-là.
  - Elles se voient aussi dans [l'onglet Automatisations](#webapp-automatisations).
- **Fermer à moitié** (volet cuisine) : le RTS ne connaît pas les positions, c'est le temps qui fait la moitié. L'API monte à fond, attend, descend la moitié du temps de fermeture (19 s pour la cuisine), puis arrête. Tout autre ordre au même volet l'annule.

## Le journal

Chaque ordre (bouton, action au soleil, simulation) est noté dans la table **`shutter_log`** de House Sync : heure, volet, ordre, réussi ou non, note (« auto : lever du soleil », « simulation »…). Voir [Base](#sync-base).

## En place, en projet, coûts

- **En place** : volet cuisine (Somfy) depuis le 9 novembre 2026 ; boîte à servos reçue, câblée, volet salon réglé.
- **À faire** : régler les servos des volets PC et porte ; fixer les servos sur un support rigide.
- **Non géré** : une autre télécommande, WW001C (433,92 MHz), n'est pas reconnue par ESPSomfy.

Coût de la boîte à servos (prix Amazon du 12 novembre 2026) :

| Pièce | Prix |
|---|---|
| Servos Miuzei MF90, lot de 10 (9 et 1 de rechange) | 29,99 € |
| Carte PCA9685 Hailege 16 canaux, lot de 2 | 13,99 € |
| ESP32 NodeMCU 38 broches USB-C, lot de 2 | 18,98 € |
| Alimentation 5 V 3 A, fiche jack 5,5 × 2,1 mm | 13,98 € |
| Connecteurs DC à bornes à vis, lot de 4 | 6,99 € |
| **Total** | **83,93 €** |

Le prix de l'ESP32 et du CC1101 du volet cuisine n'a pas été relevé.
