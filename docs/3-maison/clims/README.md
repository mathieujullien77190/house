[← Documentation](../../README.md) · [↑ Maison](../README.md)

# Clims

Trois climatisations Mitsubishi (pompes à chaleur) se pilotent depuis la WebApp, en local, par leur module Wi-Fi, sans compte ni cloud.

## Les unités

| Unité | Adresse du module |
|---|---|
| Salon | 192.168.1.6 |
| Chambre invité | 192.168.1.130 |
| Chambre Matou | 192.168.1.91 |

- Chaque clim a un module Wi-Fi **Mitsubishi MAC-577IF-E**. House API lui parle directement, en local (`AC_UNITS` dans le `.env` du mini PC : identifiant, nom, adresse). Réserver l'adresse de chaque module dans la Freebox.

## Ce qu'on peut régler

Les boutons sont décrits dans [l'onglet Clim](../../4-applications/webapp/webapp-clim/README.md). En résumé :

- marche ou arrêt ;
- le mode : Chaud, Froid, Sec, Ventilation, Auto ;
- la consigne, de 16 à 31 °C par pas de 0,5 °C ;
- le ventilateur : Auto, Silence, 1 à 4 ;
- l'ailette : haut / bas au salon, gauche / droite dans les chambres.

Ce que House lit : marche, mode, consigne, ventilateur, ailettes, la **température de la pièce** et la force du signal Wi-Fi du module.

- Le module met 2 à 3 s à appliquer un ordre. Un changement fait à la télécommande infrarouge se voit à la lecture suivante (10 s).
- Un module muet est affiché « Le module Wi-Fi de cette unité ne répond pas ».
- Le module accepte n'importe quelle valeur d'ailette sans dire si l'ailette a vraiment bougé : seul un coup d'œil le confirme.

## Où on les retrouve

- Dans la vue 3D de la Home : chaque clim se clique, avec sa température et son signal Wi-Fi (voir [Home et vue 3D](../../4-applications/webapp/webapp-home/README.md)).
- La température du salon, lue par sa clim, s'affiche dans la barre du haut de la WebApp (« 🏠 22° »).
- House Sync relève chaque heure la température de chaque pièce par sa clim, avec la météo et les détecteurs Hue (table `temperature_log`, graphique sous la table : voir [Base](../../4-applications/house-sync/sync-base/README.md)).
- La page invité [Chez Matou](../../4-applications/chez-matou/chez-matou/README.md) peut proposer les clims : marche, consigne de 18 à 24 °C, ventilateur, mode chaud ou froid seulement, sans ailettes.

## Les clims programmées

Une automatisation de House API allume et éteint les clims des chambres à heure fixe :

- par défaut **chambre invité et chambre Matou**, allumées à **08:00** et éteintes à **10:00** (heure de Paris), activé ;
- à l'allumage, chaque clim reprend **son dernier mode et sa consigne** ;
- une heure manquée (API arrêtée à cette minute) n'est pas rattrapée.

Elle s'active ou se coupe dans [l'onglet Automatisations de la WebApp](../../4-applications/webapp/webapp-automatisations/README.md).

## La pompe à chaleur du salon selon le dehors

Une règle de House API règle la clim du salon d'après la **température du dehors**, mesurée par la sonde du groupe extérieur de la pompe à chaleur :

| Dehors | Clim du salon |
|---|---|
| 0 °C ou moins | Chaud, 22,5 °C, ventilateur 3, ailette en va-et-vient |
| Entre 0 et 5 °C | Chaud, 22,5 °C, ventilateur 2, ailette en va-et-vient |
| De 5 à 15 °C | Chaud, 22 °C, ventilateur Auto, ailette Auto |
| Plus de 15 °C | Éteinte |

- **Activée par défaut.** Elle s'active ou se coupe dans [l'onglet Automatisations de la WebApp](../../4-applications/webapp/webapp-automatisations/README.md), qui montre la température du dehors et le palier en cours.
- La température est vérifiée **toutes les 3 minutes**.
- Un ordre part **seulement quand le palier change**. Un réglage fait à la main (WebApp, télécommande) reste donc jusqu'au palier suivant ; même un arrêt à la main est suivi d'un rallumage au palier suivant.
- **Marge de 0,5 °C** : pour quitter un palier, il faut dépasser sa limite d'au moins 0,5 °C (une température qui hésite autour d'une limite ne fait pas changer la clim sans cesse).
- Couper la règle n'envoie rien : la clim reste comme elle est. La rallumer envoie aussitôt les réglages du palier du moment.
- Température du dehors illisible : rien n'est envoyé.
- La règle ne connaît pas les saisons : **l'été, la couper**, sinon une soirée à 15 °C ou moins lance le chauffage.

## En place et en projet

- **En place** : les trois clims dans la WebApp, la vue 3D, la page Chez Matou et le relevé des températures ; les clims programmées des chambres ; la règle du salon selon le dehors.
- **À côté** : un boîtier séparé (ESP32, LED infrarouge et radio Somfy), prévu pour la maison d'un proche, commande une clim Mitsubishi **sans module Wi-Fi** par infrarouge, comme sa télécommande. Il n'est pas relié à la pile de la maison : voir [le boîtier volet + clim](../../5-electronique/elec-volet-clim/README.md).
- **Matériel** : rien à ajouter pour House ; les modules Wi-Fi étaient déjà sur les clims.

---

Précédente : [Volets](../volets/README.md) · Suivante : [Chauffage de la volière](../chauffage/README.md)
