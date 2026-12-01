# Applications

Trois pages web servent à se servir du système : la **WebApp** pour tous les jours, **House Sync** pour contrôler le système, et **Chez Matou** pour les invités.

{{schema:arch-interfaces}}

## Les trois pages

| Page | Adresse | Pour qui | Clé |
|---|---|---|---|
| **WebApp** | `https://mini.local:8080` (VPN : `https://192.168.27.139:8080`) | L'utilisateur de la maison | La clé de la maison |
| **House Sync** | `https://mini.local:8081` (VPN : `https://192.168.27.139:8081`) | L'utilisateur, pour surveiller et régler | La même clé |
| **Chez Matou** | `https://chezmatou.local:8080/chezmatou?k=…` | Un invité, sur le réseau de la maison | Sa propre clé, dans le lien |

La clé de la maison se tape une fois sur chaque appareil : elle ouvre une session de **30 jours** (un cookie). Elle n'est jamais gardée par le navigateur. « Quitter » ou « Oublier la clé » ferme la session.

## La WebApp (port 8080)

L'application de tous les jours, servie par **House API**. Neuf onglets :

- **Home** : la maison et le jardin en 3D, qui suivent les lampes, volets, clims et l'heure. Voir [Home](#webapp-home).
- **Caméras** : la mosaïque du direct, les clips sauvegardés et ceux repérés par Claude. Voir [Caméras](#webapp-cameras) et [la page d'une caméra](#webapp-camera).
- **Lumière**, **Volet**, **Clim**, **Prise** : commander les lampes Hue, les volets, les climatisations, la prise du chauffage. Voir [Lumière](#webapp-lumiere), [Volet](#webapp-volet), [Clim](#webapp-clim), [Prise](#webapp-prise).
- **Box** : les appareils de la Freebox et le WiFi invité. Voir [Box](#webapp-box).
- **Invité** : le QR code et l'aperçu de la page Chez Matou (titre « Invité du réseau »). Voir [Invité](#webapp-invite).
- **Automatisations** : allumer ou couper chaque automatisation (règles du pont Hue, clims programmées, chauffage, volets, récaps et alertes de Claude). Voir [Automatisations](#webapp-automatisations).

Le bouton de **Claude** (rond en bas à droite sur PC, dans la barre sur téléphone) ouvre le [chat de Claude](#webapp-chat), où arrivent aussi les alertes des caméras et les [récaps](#webapp-recaps). Général (clé, barre, thème) : [WebApp](#webapp).

> Une démo de la WebApp, avec des données fictives, est publiée sur GitHub Pages : elle ne parle à aucune vraie maison.

## House Sync (port 8081)

La page de contrôle du programme **House Sync**, celui qui copie les clips et remplit la base. Onglets :

- **Base** : chaque table de la base SQLite, page par page. Voir [Base](#sync-base).
- **Disque** : les clips gardés sur le SSD. Voir [Disque](#sync-disque).
- **Machine** : processeur, mémoire, disque, réseau, adresses IP, consommation électrique. Voir [Machine](#sync-machine).
- **Docker** : l'état de chaque conteneur. Voir [Docker](#sync-docker).
- **Automatisations** : tout ce qui tourne tout seul dans la maison. Voir [Automatisations](#sync-automatisations).
- **Réglages** : les réglages de chaque caméra, de la page invité (bloc « Invité »), de l'allumage au coucher du soleil, des volets à servos. Voir [Réglages](#sync-reglages) et [les réglages des caméras](#cameras-reglages).
- **Documentation** : ces pages. Voir [Documentation](#sync-documentation).

Général : [House Sync](#sync).

## Chez Matou

Une page simple pour un invité : les deux caméras des perruches (`voliere-interieur` et `voliere-exterieur`), les volets, les lampes par pièce et les climatisations (chaud ou froid, 18 à 24 °C). Elle ne marche que **depuis le réseau de la maison** et avec le lien qui contient sa clé. Tout est **coupé par défaut** : chaque partie s'active dans House Sync (Réglages, bloc « Invité »). Voir [Chez Matou](#chez-matou).

## Ce qu'il y a derrière

- **House API** : le serveur de la WebApp. Il lit la base et les clips, relaie le direct des caméras, et commande les équipements (switchs, zoom, pont Hue, prise, clims, volets, Freebox). Il n'écrit dans la base que les actions de l'utilisateur.
- **House Sync** : le seul à écrire les observations (événements, clips, images, journaux, mesures).
- **@house/ui** : les composants d'affichage communs aux deux pages (mêmes boutons, mêmes couleurs, même thème clair ou sombre).
- **Swagger** : la liste de tous les services de House API, sur `https://mini.local:8080/docs`, derrière la même clé.

Comment ils s'enchaînent : [la chaîne](#chaine).
