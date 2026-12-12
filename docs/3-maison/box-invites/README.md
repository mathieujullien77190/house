[← Documentation](../../README.md) · [↑ Maison](../README.md)

# Box, appareils et invités

La Freebox relie la maison à internet et porte le Wi-Fi. House lit son état, liste les appareils du réseau, repère les appareils invités et peut couper le Wi-Fi ou exclure un invité.

## La box

- Une **Freebox Pop** (Freebox Server et Freebox Player POP). Elle donne internet, le Wi-Fi, les adresses du réseau local (192.168.1.x) et le **VPN WireGuard** qui permet d'ouvrir la WebApp hors de la maison (voir [Sécurité](../../6-exploitation/securite/README.md) et [Réseau](../../1-vue-ensemble/reseau/README.md)).
- House API parle à la box par son API locale (`http://mafreebox.freebox.fr`), avec une application Freebox « House » autorisée une fois sur la box. Son jeton est un secret du `.env` du mini PC (`FREEBOX_APP_TOKEN`), jamais affiché.
- Les **adresses réservées** (baux DHCP statiques) se règlent dans l'interface de la Freebox : c'est là qu'on fixe l'adresse des ESP32, des modules de clim et de la prise.

## Ce que House en montre

Dans [l'onglet Box](../../4-applications/webapp/webapp-box/README.md) :

- le modèle, le firmware, la durée d'allumage ;
- la ligne : état, adresse IP publique, débits descendant et montant ;
- l'**interrupteur du Wi-Fi** : le couper demande une confirmation (on perd aussitôt les appareils en Wi-Fi, téléphone compris s'il n'est pas sur la 4G) ;
- les **appareils du réseau** (ceux de la maison et les baux statiques) avec leur état, leur adresse, leur type et la **force du signal Wi-Fi** (3 barres vertes dès −60 dBm, 2 orange jusqu'à −72 dBm, 1 rouge en dessous) ;
- le **Wi-Fi invité** de la box : nom et mot de passe, lus à la demande pour les copier, avec un **QR code** à scanner pour s'y connecter.

Si l'application House n'a pas le droit de lire les stations Wi-Fi, une ligne le dit et les signaux restent vides. Box muette : « La box ne répond pas. ».

## Les appareils invités

House Sync lit la box **toutes les 15 secondes** et range ce qu'il voit dans sa base :

- **La maison** : la photo des appareils connectés au tout premier tour de House Sync. Elle ne change ensuite que par un geste de l'utilisateur.
- **Un invité** : tout appareil qui n'est pas de la maison. Dès qu'il se connecte, il entre dans la liste et y reste, même hors ligne, jusqu'à ce qu'on l'ajoute à la maison.
- Chaque **connexion** et **déconnexion** d'un invité est notée (table `box_connections`, avec `box_known` et `box_guests` : voir [Base](../../4-applications/house-sync/sync-base/README.md)).

Dans le bloc « Appareils invités » de l'onglet Box, chaque invité a :

- **Exclure** : la box bloque l'appareil par son filtrage d'adresse MAC **du Wi-Fi** (un appareil branché par câble n'est pas touché). Si la box est en mode « liste blanche », l'exclusion est refusée sans rien changer. [Bloquer les nouveaux appareils](../../4-applications/webapp/webapp-automatisations/README.md) le fait tout seul.
- **Réadmettre** : retire le blocage.
- L'ajout à la maison (il quitte la liste des invités, son historique de connexions est effacé).

Limites : une connexion ou déconnexion pendant un redémarrage de House Sync n'est pas notée ; un appareil qui change d'adresse MAC (adresse aléatoire des téléphones) revient comme un nouvel invité.

## La page invité « Chez Matou »

Pour un invité présent dans la maison, une page à part montre les caméras des perruches et, si on l'autorise, les volets, les lampes et les clims. Elle n'est joignable que depuis le **réseau local**, avec sa propre clé. Voir [Chez Matou](../../4-applications/chez-matou/chez-matou/README.md) et [l'onglet Invité](../../4-applications/webapp/webapp-invite/README.md).

> Rien de la maison n'est ouvert à internet.

---

Précédente : [Chauffage de la volière](../chauffage/README.md) · Suivante : [Caméra du salon](../camera-salon/README.md)
