[← Documentation](../../README.md) · [↑ Maison](../README.md)

# Caméra du salon (ESP32)

Une petite **carte ESP32-S3 avec caméra** (la carte de l'ancien projet de mangeoire), qui sert de **neuvième caméra** de la maison : la caméra **« salon »**. Elle est dans la maison (elle regarde une pièce où rien ne bouge d'habitude) : elle montre son **direct** comme les autres caméras et **repère un mouvement**, tant que l'interrupteur **Détection d'intrusion** est activé.

Elle ne commande plus de servos : le programme de la carte a été refait pour ne faire que la caméra.

## Ce qu'elle fait

- **Le direct** : dans l'onglet Caméras, comme les autres, avec la même mosaïque et les mêmes réglages de cadence. L'image est petite (320 × 240) et fluide à quelques images par seconde, bien en dessous d'une Reolink : la carte n'a ni 4K ni son.
- **Une photo gardée** : une photo **toutes les 5 secondes** (deux fois plus souvent que les autres caméras), gardée le temps réglé (onglet Base de House Sync, table des images).
- **La détection de mouvement**, très simple : House Sync demande à la carte, chaque seconde, quelle part de l'image a changé depuis la seconde d'avant. Si c'est plus que le seuil, c'est un **mouvement** ; il se termine après 5 secondes calmes. Chaque mouvement est noté dans l'onglet Base (table `feeder_motion` : début, fin et part maximale de l'image changée).
- **Lumières et volets** : quand une lampe s'allume ou s'éteint (10 secondes) ou qu'un volet reçoit un ordre (40 secondes), le mouvement n'est pas compté : la lumière ou le volet change l'image sans que personne ne bouge. Cela évite aussi que l'alerte intrusion, qui allume puis remet les lampes, se relance toute seule.
- **Seulement avec la détection d'intrusion** : la caméra ne marche que quand la **Détection d'intrusion** (onglet Automatisations, groupe Absence) est sur **Sirène** ou **Muet**. **Coupé, elle est éteinte** : pas de direct (la vignette affiche « caméra éteinte »), pas de photo, pas de détection. Les boutons **Je pars** et **mode vacances** l'activent tout seuls. Activée, un mouvement s'affiche sur la vidéo par une pastille rouge « Mouvement détecté » et chaque mouvement est noté dans la base.
- **Pas de fausse alerte, pas de boucle** : l'alarme d'intrusion ne part que si le mouvement dure au moins **3 secondes** (un parasite d'une seconde ne compte pas), et après une intrusion la détection se repose **10 minutes** (un mouvement pendant ce temps ne relance rien). Si l'API redémarre pendant une intrusion, elle remet les lampes comme avant au démarrage.
- **Protégée par un jeton** : la carte refuse toute demande (page, photo, mouvement, flux) qui n'a pas le jeton secret, que seul le mini PC connaît. Quelqu'un sur ton WiFi qui trouve son adresse ne voit rien.
- **Rien d'enregistré** : pas de vidéo, pas de clip, pas d'analyse par Claude.

## Régler la sensibilité

Dans House Sync, onglet **Caméras**, le curseur **Sensibilité du mouvement** de la caméra « salon » (de 1 à 5, 3 par défaut). Plus il est haut, plus un petit changement compte :

| Réglage | Part de l'image qui doit changer |
|---|---|
| 1 | 12 % (très peu sensible) |
| 2 | 6 % |
| 3 | 3 % (par défaut) |
| 4 | 1,5 % |
| 5 | 0,6 % (très sensible) |

À vide, la carte « voit » moins de 0,1 % de changement : même le réglage 5 ne se déclenche pas tout seul. Un changement de lumière franc (une lampe qui s'allume, le soleil qui passe) compte comme un mouvement.

## Le matériel

| Pièce | Détail |
|---|---|
| Carte Freenove ESP32-S3 WROOM CAM | 8 Mo de flash, 8 Mo de mémoire, Wi-Fi 2,4 GHz, caméra intégrée, deux prises USB-C |
| Chargeur USB-C 5 V | 2 A au moins, câble court |

- La caméra est un **GC0308** (image 320 × 240), mise au point fixe, réglable à la main avec la bague.
- Adresse **`192.168.1.31`** (réservée sur la box). Sa page de test (`http://192.168.1.31`) montre une image qui se rafraîchit.
- Le programme se téléverse par USB depuis le PC ; le mot de passe Wi-Fi se saisit une fois dans son portail de réglage (`camera-salon-setup`).

> La carte n'a ni mot de passe ni clé : comme tout le réseau local, elle ne doit jamais être ouverte à internet.

## Les anciens servos

Le projet d'origine (remplir et vider la gamelle des perruches par deux servos) est mis de côté : le programme actuel ne les commande plus. Le câblage est gardé dans [ESP32-S3 CAM + 2 servos](../../5-electronique/elec-mangeoire/README.md) au cas où.

---

Précédente : [Box, appareils et invités](../box-invites/README.md) · Suivante : [La WebApp](../../4-applications/webapp/webapp/README.md)
