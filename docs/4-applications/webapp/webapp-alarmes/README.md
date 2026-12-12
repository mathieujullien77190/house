[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Réveil

L'onglet **Réveil** fait sonner l'enceinte **Google Home** à des heures choisies. On règle des **créneaux toutes les 30 minutes** sur la journée (8 h 00, 8 h 30… 18 h 00) et on active ou coupe chacun d'un clic. À l'heure d'un créneau activé, l'enceinte joue un son d'alarme, **en boucle, jusqu'à ce qu'on l'arrête**.

## Ce que ce n'est pas

Ce n'est **pas une vraie alarme de la Google Home** : la maison envoie un son à l'enceinte, comme on envoie une vidéo à une télé. Donc :

- elle n'apparaît pas dans l'appli Google Home ;
- une heure manquée (maison éteinte ou redémarrée à cet instant) n'est pas rattrapée ;
- l'enceinte doit être allumée et sur le même Wi-Fi que la maison.

Le **volume** passe au maximum pendant l'alarme, puis revient à ce qu'il était juste avant.

## Arrêter le son

L'alarme sonne **sans s'arrêter** tant qu'on ne l'arrête pas :

- en disant à la Google Home de s'arrêter (« Ok Google, arrête ») ;
- avec le bouton **Arrêter** de l'onglet (grisé quand rien ne joue).

Par sécurité, elle s'arrête d'elle-même au bout de **30 minutes**. Si un autre créneau arrive pendant qu'une alarme sonne, le nouveau son remplace l'ancien.

## Ce que montre l'onglet

Si l'enceinte n'est pas réglée sur la maison, un avertissement le dit : le planning se prépare, mais rien ne sonnera.

En haut, deux boutons :

- **Essai** : fait sonner l'enceinte tout de suite, pour vérifier que tout marche. Le bouton est en couleur tant que le son joue ;
- **Arrêter** : coupe le son en cours.

Dessous, la liste **Alarmes** : le nombre de créneaux activés, puis une ligne par demi-heure de la journée (de 00:00 à 23:30), avec son interrupteur **ON / OFF**.

Le son est choisi **tout seul** : les quatre sons (un bip, un carillon, une sirène, un « coucou ») se suivent d'un créneau à l'autre. Un cinquième son, l'alarme d'intrusion (un trille aigu qui monte et descend cinq fois par seconde), existe pour les essais seulement : il n'est jamais choisi pour un créneau. Le planning est le même **tous les jours**.

Chaque changement part tout de suite ; si la maison ne répond pas, la ligne revient comme avant avec un message. La page se met à jour toute seule toutes les 30 secondes.

## À savoir

- Le planning est gardé par la maison : il survit à un redémarrage.
- Dans la démo, l'onglet n'existe pas : il commande une vraie enceinte.
- Les sons sont fabriqués par la maison, rien à envoyer ni à héberger.

---

Précédente : [Onglet Automatisations](../webapp-automatisations/README.md) · Suivante : [Le chat de Claude](../webapp-chat/README.md)
