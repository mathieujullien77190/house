[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# La WebApp

La WebApp est l'application de tous les jours : on y regarde les caméras, on allume les lumières, on baisse les volets, on règle les clims, la prise, la box et la télé, et on parle au Claude du mini PC. Elle marche sur ordinateur comme sur téléphone.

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

## Où l'ouvrir

La WebApp est servie par House API, sur le **port 8080** du mini PC, toujours en **HTTPS**.

| Depuis | Adresse |
|---|---|
| La maison (WiFi ou câble) | `https://mini.local:8080` |
| La maison, si `mini.local` ne répond pas | `https://192.168.1.139:8080` |
| Dehors, par le VPN WireGuard de la Freebox | `https://192.168.27.139:8080` |

Elle n'est **jamais ouverte sur internet** : hors de la maison, il faut d'abord allumer le tunnel WireGuard du téléphone (voir [Sécurité](../../../6-exploitation/securite/README.md)). Sans VPN, la page ne répond pas.

> L'adresse doit être une de celles du certificat de la maison (`mini.local`, `192.168.1.139`, `192.168.27.139`, `mini`, `localhost`). Une autre adresse donne une alerte de sécurité du navigateur.

## Installer le certificat (une fois par appareil)

Le HTTPS de la maison est signé par sa propre autorité (la « CA de la maison »). Tant que l'appareil ne la connaît pas, le navigateur affiche « connexion non privée » et certaines fonctions (partage d'un clip, plein écran, son) peuvent refuser de marcher.

1. Ouvrir `https://<adresse>:8080/rootCA.crt` (par exemple `https://192.168.1.139:8080/rootCA.crt`) et télécharger le fichier. C'est le certificat **public** : il ne contient aucun secret.
2. L'installer comme **certificat d'autorité (CA)** :
  - Android : Paramètres, Sécurité, Chiffrement et identifiants, Installer un certificat, Certificat CA.
  - iPhone : ouvrir le profil téléchargé dans Réglages, l'installer, puis Réglages, Général, Informations, Réglages des certificats, et activer la confiance totale pour la CA de la maison.
  - Ordinateur : l'importer dans le magasin des « autorités de certification racines de confiance » (ou laisser le navigateur l'importer dans ses réglages de certificats).
3. Recharger la WebApp : le cadenas doit être normal.

## La clé et la session

À la première ouverture, la page montre un champ **« Clé secrète »** et un bouton **« Entrer »**, avec ce rappel : « La clé de House API (API_KEY dans le fichier .env du PC). Elle reste dans cet onglet. »

- On tape la clé `API_KEY` de la maison (sa valeur n'est écrite nulle part dans cette doc) puis « Entrer ».
- Pendant la vérification, la barre affiche « Vérification de la clé… ». Sans clé valide : « Entrez votre clé. » ; une clé refusée affiche son message en rouge.
- Une clé acceptée ouvre une **session par cookie** valable **30 jours** : le navigateur ne garde jamais la clé elle-même, et une page rouverte se reconnecte seule avec le cookie.
- Changer `API_KEY` sur le mini PC ferme toutes les sessions : il faut retaper la nouvelle clé sur chaque appareil.

C'est la même clé que pour la page House Sync (voir [House Sync](../../house-sync/sync/README.md)). Le détail (cookie signé, HttpOnly, Secure) est dans [Sécurité](../../../6-exploitation/securite/README.md).

## La barre du haut

Elle reste collée en haut de la page.

- **« House »** : le titre. Un clic **rafraîchit la page**, qui se rouvre sur Home.
- **Les onglets** (sur grand écran) : la liste plus bas. L'onglet ouvert est mis en couleur.
- **La météo** : un emoji du temps qu'il fait (le brouillard est dessiné : trois traits sous un nuage), la température dehors, puis « · 🏠 22° » : la température du **salon**, lue par sa clim toutes les 30 s (rien si la clim ne répond pas). Le survol donne le détail (temps, degrés, vent en km/h, intérieur). La météo vient d'Open-Meteo, relue toutes les 15 min, pour un point de la commune (pas l'adresse de la maison).
  - Un clic ouvre les **prévisions des 24 h** sous la barre : une case par heure (heure, emoji, température, chance de pluie, vent « 💨 X km/h »). L'heure en cours est sur fond grisé ; une chance de pluie de **50 % ou plus** est écrite en gras, en bleu. Les flèches « Heures précédentes » et « Heures suivantes » (ou le doigt) font défiler. Un clic ailleurs ou Échap ferme le panneau.
- **Le bouton du thème** : 🌙 en thème clair (il passe en sombre), ☀️ en thème sombre (il passe en clair).
- **Le bouton de Claude** (icône orange de Claude) : il ouvre le chat de Claude. Sur téléphone il est dans la barre ; sur grand écran, c'est un **bouton rond fixé en bas à droite** de l'écran. Une **pastille rouge** avec un nombre compte les messages pas encore vus (réponses, alertes, récaps). Voir [Chat de Claude](../webapp-chat/README.md).
- **Un message à droite** : l'état de la connexion ou une erreur (en rouge).

## Sur téléphone : le menu

Sous 1024 px de large, les onglets ne tiennent pas dans la barre. Ils passent dans un **menu « sandwich »** (trois traits, nom « Menu ») à droite :

- un toucher ouvre la liste des pages, en un seul bloc ; la page ouverte est en bleu sur fond bleu pâle ;
- les trois traits deviennent une croix quand le menu est ouvert ;
- la météo, le bouton du thème et le bouton de Claude restent visibles dans la barre, juste à gauche du sandwich.

Un écran prend alors tout le téléphone, sans barre ni menu : la page d'une caméra (sa croix en haut à gauche ramène à la mosaïque).

## Le thème clair ou sombre

- Par défaut, la WebApp est en **clair** (fond gris très pâle). Le réglage clair/sombre du système n'est **pas** suivi.
- Le bouton 🌙 / ☀️ bascule ; le choix est **gardé sur l'appareil** (chaque téléphone, chaque navigateur a le sien).
- Tout suit le thème, y compris la vue 3D de Home en vue Matrix.

## Les onglets

La WebApp s'ouvre toujours sur **Home**. Dix onglets, dans cet ordre :

| Onglet | Ce qu'on y fait | Page |
|---|---|---|
| Home | la maison et le jardin en 3D, qui suivent la maison et se cliquent | [Home et vue 3D](../webapp-home/README.md) |
| Caméras | la mosaïque des directs, les clips sauvegardés | [Onglet Caméras](../webapp-cameras/README.md) |
| Lumière | les lampes Hue par zone | [Lumière](../webapp-lumiere/README.md) |
| Volet | les volets roulants | [Volet](../webapp-volet/README.md) |
| Clim | les climatisations | [Clim](../webapp-clim/README.md) |
| Volière | la prise du chauffage de la volière | [Volière](../webapp-prise/README.md) |
| Box | la Freebox, ses appareils, le WiFi | [Box](../webapp-box/README.md) |
| Invité | le QR code et l'aperçu de la page « Chez Matou » | [Invité](../webapp-invite/README.md) |
| Automatisations | les règles automatiques, chacune avec son ON / OFF | [Automatisations](../webapp-automatisations/README.md) |
| Réveil | faire sonner l'enceinte Google Home à des heures choisies | [Réveil](../webapp-alarmes/README.md) |

Le chat de Claude n'est pas un onglet : c'est une fenêtre, ouverte par le bouton de Claude ([Chat de Claude](../webapp-chat/README.md)). Les récaps de la nuit et de la journée arrivent dedans ([Récaps de Claude](../webapp-recaps/README.md)).

> Home reste chargée en arrière-plan quand on change d'onglet : en y revenant, la vue 3D garde son point de vue, sans attendre.

## Économie quand la page est cachée

Quand l'onglet du navigateur passe en arrière-plan ou que le téléphone est verrouillé, la WebApp **arrête tout** : plus aucune lecture de l'API, directs vidéo coupés. Tout reprend au retour. Plusieurs vignettes qui montrent la même chose ne font qu'une seule lecture.

## La démo publique

La même WebApp peut tourner avec des **données fictives**, choisies au chargement de la page : elle est publiée ainsi sur GitHub Pages, et sur l'écran de la clé un bouton « Voir la démo » la lance chez soi (« Quitter la démo », dans le bandeau, revient à la vraie maison). Elle s'annonce par un bandeau « Démo : données fictives, rien n'est commandé ni envoyé. » et un lien « Le projet sur GitHub ».

- Sept pages y marchent : Home (avec la vue 3D), Caméras, Lumière, Volet, Clim, Volière et [Automatisations](../webapp-automatisations/README.md). Pas la Box, les onglets Invité et Alarmes ni le chat de Claude.
- La page d'une caméra s'ouvre. Chaque caméra montre une **photo fixe** (jardin ou volière, prise un jour), toujours la même : dans le direct, la mosaïque, la page de la caméra et sa frise, quel que soit l'instant choisi. Il n'y a pas de clip, et le zoom optique est absent.
- La démo est en thème sombre par défaut. Ce qu'on y change (une lampe, un volet) reste changé jusqu'au rechargement, sans rien envoyer à la maison.

---

Précédente : [Caméra du salon](../../../3-maison/camera-salon/README.md) · Suivante : [Home et la vue 3D](../webapp-home/README.md)
