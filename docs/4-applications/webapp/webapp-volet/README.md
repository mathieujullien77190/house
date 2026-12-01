[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Volet

L'onglet **Volet** de la WebApp commande les volets roulants : monter, arrêter, descendre, fermer à moitié, et l'ouverture et la fermeture automatiques avec le soleil. Comment marchent les volets (Somfy RTS par radio, ou servos qui appuient sur une télécommande Nice) : [Volets](../../../3-maison/volets/README.md).

## Ce que montre l'onglet

Sous le titre **Volets roulants**, un bloc par volet (une colonne sur téléphone, trois par ligne sur grand écran). La liste est relue toutes les **10 secondes** : un ordre donné depuis un autre appareil, ou par l'action automatique, apparaît donc vite.

> **Les volets ne disent jamais où ils sont.** La radio Somfy RTS et les télécommandes Nice ne marchent que dans un sens : la maison sait quel ordre elle a envoyé, pas si le volet est ouvert ou fermé. L'onglet montre donc le **dernier ordre**, jamais une position.

## Un volet

### Le cadre

| Couleur du cadre | Ce que ça veut dire |
|---|---|
| **Violet** | le dernier ordre était **Descendre** : le volet est sans doute baissé |
| **Bleu pâle** | le dernier ordre était Monter ou Stop (ou aucun ordre encore) : le volet est sans doute ouvert |

Les mêmes couleurs servent pour les volets dans la vue 3D de [Home](../webapp-home/README.md).

### Les boutons

| Bouton | Ce qu'il fait |
|---|---|
| **▲ Monter** | ouvre le volet jusqu'en haut |
| **■ Stop** | arrête le volet là où il est (et annule un « Fermer à moitié » en cours) |
| **▼ Descendre** | ferme le volet jusqu'en bas |
| **◧ Fermer à moitié** | seulement pour un volet dont on connaît le temps de fermeture : voir plus bas |

Pendant qu'un ordre part, les boutons du volet sont grisés.

### Le dernier ordre

Sous les boutons, une ligne grise :

- **Dernier ordre : Monter, à 08:12** : l'ordre et son heure (heure de l'appareil) ;
- **Aucun ordre envoyé pour l'instant.** : la maison n'a encore rien envoyé à ce volet.

### Fermer à moitié

Comme le volet ne dit pas où il est, la moitié se fait **au temps** :

1. le volet monte jusqu'en haut ;
2. la maison attend le temps d'une fermeture complète, plus quelques secondes ;
3. il redescend pendant la moitié de son temps de fermeture ;
4. puis il s'arrête.

Pendant ce temps, le bouton est grisé et le bloc affiche **Ouvre à fond, puis ferme à moitié… (Stop l'arrête)** ; la liste est relue toutes les 2 s. **Stop**, ou tout autre ordre au même volet, annule la suite. Un redémarrage de House API pendant la manœuvre la perd aussi.

### L'action automatique

Deux lignes avec un interrupteur **Oui / Non** :

- **Ouvrir au lever du soleil** ;
- **Fermer au coucher du soleil**.

Les deux sont indépendantes, volet par volet. Les heures du soleil sont calculées chaque jour pour la maison. Les volets ne partent pas tous à la même seconde : chacun est décalé d'une minute après le précédent. Un lever manqué (House API arrêtée) est rattrapé s'il date de moins de 2 h ; mais activer l'option après le lever n'ouvre pas le volet ce jour-là.

L'interrupteur change tout de suite. Si House API refuse, il revient en arrière et **Le réglage n'a pas été enregistré.** s'affiche en rouge. Un volet sans action automatique prévue n'a pas ces deux lignes.

Les mêmes interrupteurs se retrouvent dans l'onglet [Automatisations](../webapp-automatisations/README.md).

## Messages

| Message | Cause |
|---|---|
| Lecture des volets… | première lecture en cours |
| Aucun volet configuré : SHUTTERS est vide dans le .env du mini PC. | aucun volet n'est déclaré |
| Les volets ne répondent pas. | House API ne répond pas |
| Mode simulation : aucun signal radio n'est envoyé… | l'adresse de l'ESP32 des volets Somfy n'est pas réglée : les ordres sont notés dans le journal mais rien ne part |
| L'ordre n'est pas parti (l'ESP32 ne répond pas). | en rouge sous un volet : le boîtier radio (ou celui des servos) n'a pas répondu |

## Où sont les réglages

- Les réglages des servos des volets Nice (positions, vitesses, durée d'appui) sont dans House Sync : [Réglages de House Sync](../../house-sync/sync-reglages/README.md).
- Chaque ordre est noté dans la table `shutter_log` de la base : [Onglet Base](../../house-sync/sync-base/README.md).
- Le câblage des boîtiers : [ESP32 + CC1101](../../../5-electronique/elec-volets-somfy/README.md) et [Servos Nice](../../../5-electronique/elec-servos-nice/README.md).

---

Précédente : [Onglet Lumière](../webapp-lumiere/README.md) · Suivante : [Onglet Clim](../webapp-clim/README.md)
