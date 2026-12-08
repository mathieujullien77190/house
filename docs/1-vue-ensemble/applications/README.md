[← Documentation](../../README.md) · [↑ Vue d’ensemble](../README.md)

# Applications

Trois pages web servent à se servir du système : la **WebApp** pour tous les jours, **House Sync** pour contrôler le système, et **Chez Matou** pour les invités.

```mermaid
flowchart TB
  subgraph p_browser["Navigateur"]
    b_webapp["<b>WebApp</b><br/>https://mini.local:8080<br/>onglets · chat de Claude"]
    b_syncpage["<b>Page de House Sync</b><br/>https://mini.local:8081<br/>onglets"]
    b_matou["<b>Chez Matou</b><br/>/chezmatou · réseau local<br/>page invité"]
  end
  subgraph p_ui["@house/ui"]
    b_components["<b>Composants communs</b><br/>boutons, onglets, tableaux, vidéo, frise"]
    b_storybook["<b>Storybook</b><br/>sur le PC : npm run storybook"]
  end
  subgraph p_mini["Mini PC · Docker"]
    b_api["<b>House API</b><br/>HTTPS 8080 · clé → cookie<br/>caméras · direct · clips<br/>lumières · volets · clims<br/>prise · box · automatisations"]
    b_sync["<b>House Sync</b><br/>HTTPS 8081 · même clé<br/>polling · copie des clips<br/>seul à écrire les observations"]
    b_ext_go2rtc["<b>go2rtc et motion</b>"]
    b_ext_db["<b>SQLite et SSD (clips, images)</b>"]
    b_ext_devices["<b>Switchs, Hue, ESP32, clims, prise, box</b>"]
  end
  b_webapp -->|"clé, cookie"| b_api
  b_syncpage -->|"même clé"| b_sync
  b_matou -->|"lien avec clé (réseau local)"| b_api
  b_components -->|"rendu"| b_webapp
  b_components -->|"rendu"| b_syncpage
  b_storybook --> b_components
  b_api -.->|"relaie le direct"| b_ext_go2rtc
  b_sync -.-> b_ext_go2rtc
  b_sync -.-> b_ext_db
  b_api -.->|"lit · écrit les actions"| b_ext_db
  b_api -.->|"commande"| b_ext_devices
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_webapp,b_syncpage,b_components,b_api,b_sync green
  class b_storybook,b_ext_go2rtc,b_ext_db,b_ext_devices dashed
  class b_matou plain
  style p_mini fill:#fff3e0,stroke:#c77d0a,color:#000
```

## Les trois pages

| Page | Adresse | Pour qui | Clé |
|---|---|---|---|
| **WebApp** | `https://mini.local:8080` (VPN : `https://192.168.27.139:8080`) | L'utilisateur de la maison | La clé de la maison |
| **House Sync** | `https://mini.local:8081` (VPN : `https://192.168.27.139:8081`) | L'utilisateur, pour surveiller et régler | La même clé |
| **Chez Matou** | `https://chezmatou.local:8080/chezmatou?k=…` | Un invité, sur le réseau de la maison | Sa propre clé, dans le lien |

La clé de la maison se tape une fois sur chaque appareil : elle ouvre une session de **30 jours** (un cookie). Elle n'est jamais gardée par le navigateur. « Quitter » ou « Oublier la clé » ferme la session.

## La WebApp (port 8080)

L'application de tous les jours, servie par **House API**. Neuf onglets :

- **Home** : la maison et le jardin en 3D, qui suivent les lampes, volets, clims et l'heure. Voir [Home](../../4-applications/webapp/webapp-home/README.md).
- **Caméras** : la mosaïque du direct, les clips sauvegardés. Voir [Caméras](../../4-applications/webapp/webapp-cameras/README.md) et [la page d'une caméra](../../4-applications/webapp/webapp-camera/README.md).
- **Lumière**, **Volet**, **Clim**, **Volière** : commander les lampes Hue, les volets, les climatisations, la prise du chauffage. Voir [Lumière](../../4-applications/webapp/webapp-lumiere/README.md), [Volet](../../4-applications/webapp/webapp-volet/README.md), [Clim](../../4-applications/webapp/webapp-clim/README.md), [Prise](../../4-applications/webapp/webapp-prise/README.md).
- **Box** : les appareils de la Freebox et le WiFi invité. Voir [Box](../../4-applications/webapp/webapp-box/README.md).
- **Invité** : le QR code et l'aperçu de la page Chez Matou (titre « Invité du réseau »). Voir [Invité](../../4-applications/webapp/webapp-invite/README.md).
- **Automatisations** : allumer ou couper chaque automatisation (règles du pont Hue, clims programmées, chauffage, volets, récaps et alertes de Claude). Voir [Automatisations](../../4-applications/webapp/webapp-automatisations/README.md).

Le bouton de **Claude** (rond en bas à droite sur PC, dans la barre sur téléphone) ouvre le [chat de Claude](../../4-applications/webapp/webapp-chat/README.md), où arrivent aussi les alertes des caméras et les [récaps](../../4-applications/webapp/webapp-recaps/README.md). Général (clé, barre, thème) : [WebApp](../../4-applications/webapp/webapp/README.md).

> Une démo de la WebApp, avec des données fictives, est publiée sur GitHub Pages : elle ne parle à aucune vraie maison.

## House Sync (port 8081)

La page de contrôle du programme **House Sync**, celui qui copie les clips et remplit la base. Onglets :

- **Base** : chaque table de la base SQLite, page par page. Voir [Base](../../4-applications/house-sync/sync-base/README.md).
- **Disque** : les clips gardés sur le SSD. Voir [Disque](../../4-applications/house-sync/sync-disque/README.md).
- **Consommation** : la consommation électrique, en graphique et par appareil. Voir [Consommation](../../4-applications/house-sync/sync-consommation/README.md).
- **Machine** : processeur, mémoire, disque, réseau, adresses IP. Voir [Machine](../../4-applications/house-sync/sync-machine/README.md).
- **Docker** : l'état de chaque conteneur. Voir [Docker](../../4-applications/house-sync/sync-docker/README.md).
- **Automatisations** : tout ce qui tourne tout seul dans la maison. Voir [Automatisations](../../4-applications/house-sync/sync-automatisations/README.md).
- **Réglages** : les réglages de chaque caméra, de la page invité (bloc « Invité »), de l'allumage au coucher du soleil, des volets à servos. Voir [Réglages](../../4-applications/house-sync/sync-reglages/README.md) et [les réglages des caméras](../../2-cameras/cameras-reglages/README.md).

Général : [House Sync](../../4-applications/house-sync/sync/README.md).

## Chez Matou

Une page simple pour un invité : les deux caméras des perruches (`voliere-interieur` et `voliere-exterieur`), les volets, les lampes par pièce et les climatisations (chaud ou froid, 18 à 24 °C). Elle ne marche que **depuis le réseau de la maison** et avec le lien qui contient sa clé. Tout est **coupé par défaut** : chaque partie s'active dans House Sync (Réglages, bloc « Invité »). Voir [Chez Matou](../../4-applications/chez-matou/chez-matou/README.md).

## Ce qu'il y a derrière

- **House API** : le serveur de la WebApp. Il lit la base et les clips, relaie le direct des caméras, et commande les équipements (switchs, zoom, pont Hue, prise, clims, volets, Freebox). Il n'écrit dans la base que les actions de l'utilisateur.
- **House Sync** : le seul à écrire les observations (événements, clips, images, journaux, mesures).
- **@house/ui** : les composants d'affichage communs aux deux pages (mêmes boutons, mêmes couleurs, même thème clair ou sombre).
- **Swagger** : la liste de tous les services de House API, sur `https://mini.local:8080/docs`, derrière la même clé.

Comment ils s'enchaînent : [la chaîne](../chaine/README.md).

---

Précédente : [Réseau et adresses](../reseau/README.md) · Suivante : [Comment tout s'enchaîne](../chaine/README.md)
