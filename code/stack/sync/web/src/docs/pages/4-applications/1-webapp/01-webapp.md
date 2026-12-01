# La WebApp

La WebApp est l'application de tous les jours : on y regarde les caméras, on allume les lumières, on baisse les volets, on règle les clims, la prise, la box et la télé, et on parle au Claude du mini PC. Elle marche sur ordinateur comme sur téléphone.

{{schema:arch-interfaces}}

## Où l'ouvrir

La WebApp est servie par House API, sur le **port 8080** du mini PC, toujours en **HTTPS**.

| Depuis | Adresse |
|---|---|
| La maison (WiFi ou câble) | `https://mini.local:8080` |
| La maison, si `mini.local` ne répond pas | `https://192.168.1.139:8080` |
| Dehors, par le VPN WireGuard de la Freebox | `https://192.168.27.139:8080` |

Elle n'est **jamais ouverte sur internet** : hors de la maison, il faut d'abord allumer le tunnel WireGuard du téléphone (voir [Sécurité](#securite)). Sans VPN, la page ne répond pas.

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

C'est la même clé que pour la page House Sync (voir [House Sync](#sync)). Le détail (cookie signé, HttpOnly, Secure) est dans [Sécurité](#securite).

## La barre du haut

Elle reste collée en haut de la page.

- **« House »** : le titre. Un clic **rafraîchit la page**, qui se rouvre sur Home.
- **Les onglets** (sur grand écran) : la liste plus bas. L'onglet ouvert est mis en couleur.
- **La météo** : un emoji du temps qu'il fait (le brouillard est dessiné : trois traits sous un nuage), la température dehors, puis « · 🏠 22° » : la température du **salon**, lue par sa clim toutes les 30 s (rien si la clim ne répond pas). Le survol donne le détail (temps, degrés, vent en km/h, intérieur). La météo vient d'Open-Meteo, relue toutes les 15 min, pour un point de la commune (pas l'adresse de la maison).
  - Un clic ouvre les **prévisions des 24 h** sous la barre : une case par heure (heure, emoji, température, chance de pluie, vent « 💨 X km/h »). L'heure en cours est sur fond grisé ; une chance de pluie de **50 % ou plus** est écrite en gras, en bleu. Les flèches « Heures précédentes » et « Heures suivantes » (ou le doigt) font défiler. Un clic ailleurs ou Échap ferme le panneau.
- **Le bouton du thème** : 🌙 en thème clair (il passe en sombre), ☀️ en thème sombre (il passe en clair).
- **Le bouton de Claude** (icône orange de Claude) : il ouvre le chat de Claude. Sur téléphone il est dans la barre ; sur grand écran, c'est un **bouton rond fixé en bas à droite** de l'écran. Une **pastille rouge** avec un nombre compte les messages pas encore vus (réponses, alertes, récaps). Voir [Chat de Claude](#webapp-chat).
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

La WebApp s'ouvre toujours sur **Home**. Neuf onglets, dans cet ordre :

| Onglet | Ce qu'on y fait | Page |
|---|---|---|
| Home | la maison et le jardin en 3D, qui suivent la maison et se cliquent | [Home et vue 3D](#webapp-home) |
| Caméras | la mosaïque des directs, les clips sauvegardés, les clips repérés par Claude | [Onglet Caméras](#webapp-cameras) |
| Lumière | les lampes Hue par zone | [Lumière](#webapp-lumiere) |
| Volet | les volets roulants | [Volet](#webapp-volet) |
| Clim | les climatisations | [Clim](#webapp-clim) |
| Prise | la prise du chauffage de la volière | [Prise](#webapp-prise) |
| Box | la Freebox, ses appareils, le WiFi | [Box](#webapp-box) |
| Invité | le QR code et l'aperçu de la page « Chez Matou » | [Invité](#webapp-invite) |
| Automatisations | les règles automatiques, chacune avec son ON / OFF | [Automatisations](#webapp-automatisations) |

Le chat de Claude n'est pas un onglet : c'est une fenêtre, ouverte par le bouton de Claude ([Chat de Claude](#webapp-chat)). Les récaps de la nuit et de la journée arrivent dedans ([Récaps de Claude](#webapp-recaps)).

> Home reste chargée en arrière-plan quand on change d'onglet : en y revenant, la vue 3D garde son point de vue, sans attendre.

## Économie quand la page est cachée

Quand l'onglet du navigateur passe en arrière-plan ou que le téléphone est verrouillé, la WebApp **arrête tout** : plus aucune lecture de l'API, directs vidéo coupés. Tout reprend au retour. Plusieurs vignettes qui montrent la même chose ne font qu'une seule lecture.

## La démo publique

Une copie de la WebApp, avec des **données fictives**, est publiée sur GitHub Pages. Elle s'annonce par un bandeau « Démo : données fictives, rien n'est commandé ni envoyé. » et un lien « Le projet sur GitHub ».

- Six pages y marchent : Home (avec la vue 3D), Caméras, Lumière, Volet, Clim, Prise. Pas la Box, l'onglet Invité ni le chat de Claude.
- Pas de page de caméra : un clic sur une vignette reste sur la mosaïque. Les images sont des dessins ou des vues de la scène 3D, jamais une vraie image.
- La démo est en thème sombre par défaut. Ce qu'on y change (une lampe, un volet) reste changé jusqu'au rechargement, sans rien envoyer à la maison.
