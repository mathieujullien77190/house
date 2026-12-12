[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Box

L'onglet **Box** de la WebApp montre la Freebox : l'état de la ligne, le WiFi (et son interrupteur), le WiFi invité, les appareils de la maison et les appareils invités, qu'on peut exclure. Comment la maison suit la box et ce qu'est un « invité » : [Box, appareils et invités](../../../3-maison/box-invites/README.md).

## Ce que montre l'onglet

Sous le titre **Freebox**, quatre blocs l'un sous l'autre. La box est relue toutes les **12 secondes**, les invités toutes les **30 secondes**.

Chaque bloc a un cadre : **gris** quand tout va bien, **rouge** pour le bloc d'état quand la box ne répond pas.

> L'onglet n'existe pas dans la démo en ligne.

## État de la box

Titre **État de la box · Freebox Pop** (le modèle lu sur la box), puis :

| Ligne | Ce qu'elle dit |
|---|---|
| **Ligne** | l'état de la connexion internet et son type : En ligne (ethernet), Coupée, Connexion…, Déconnexion… |
| **Adresse IP** | l'adresse publique de la box |
| **Débit descendant** | le débit en cours vers la maison, en Mb/s (kb/s sous 1 Mb/s) |
| **Débit montant** | le débit en cours vers internet |
| **Allumée depuis** | la durée depuis le dernier démarrage de la box, par exemple « 6 j 14 h 34 min » |
| **Firmware** | la version du logiciel de la box |

Un « – » veut dire « inconnu ». Si la box ne répond pas : **La box ne répond pas.** en rouge.

## WiFi

- Titre **WiFi** et l'interrupteur **Allumé / Coupé** à droite (la case mise en avant est l'état actuel).
- En dessous : **Le WiFi est allumé.** ou **Le WiFi est coupé.**, puis l'aide : « Allume ou coupe le WiFi de la box. Les appareils branchés par câble ne sont pas touchés. »
- **Allumer** est direct.
- **Couper demande une confirmation** : « Couper le WiFi ? Les appareils sans câble perdront le réseau. », avec **Couper** (texte rouge) et **Annuler**.
- Pendant l'ordre, l'interrupteur est grisé et la ligne dit **Envoi à la box…**.
- **L'ordre n'est pas parti (la box ne répond pas ou refuse).** : en rouge si la box a refusé.

> Couper le WiFi coupe aussi tout ce qui passe par lui : prise du chauffage, clims, ESP32 des volets, téléphone à la maison. Les caméras et le mini PC sont en câble.

### WiFi invité

En bas du bloc WiFi, sous un trait, **WiFi invité** : « Le réseau pour les invités de la box. Le mot de passe n'est lu qu'à ta demande. »

- **Afficher le mot de passe** : lit sur la box le **Nom du réseau**, le **Mot de passe** et, si la box limite le nombre d'appareils, **Appareils** (par exemple « 2 / 10 »). Pendant la lecture : « Lecture du mot de passe… ».
- **QR code** : affiché avec le mot de passe. L'appareil photo du téléphone le scanne et rejoint le WiFi invité sans rien taper. Il n'apparaît pas si la box ne donne pas le nom du réseau.
- **Copier** : copie le mot de passe ; le bouton dit **Copié** ensuite.
- **Masquer** : efface le mot de passe de l'écran ; il n'est gardé nulle part et ne se relit jamais tout seul.
- **La box n'a pas de WiFi invité.** : aucun réseau invité n'est créé sur la box.
- **La box ne répond pas ou refuse de donner le mot de passe.** : en rouge.

## Appareils du réseau

Titre **Appareils du réseau (12 / 15)** : connectés sur total. La liste contient les appareils **de la maison** et ceux qui ont une **adresse réservée** (bail statique), connectés ou non : le Freebox Player, souvent éteint, y reste. Un invité n'y est pas. La **prise « prise-chauffage-perruche »** (celle du radiateur de la volière) y figure toujours, chauffage allumé ou éteint : elle passe par le répéteur WiFi, la box ne la voit pas, le système l'ajoute lui-même (grise si elle ne répond plus).

Le matériel est **rangé par type** : une liste par famille, avec son titre et son nombre, dans cet ordre : **Réseau**, **Caméras**, **Lumières**, **Clims**, **Prises** (les prises connectées, icône de prise murale : le type « Prise » choisi pour l’appareil dans la box), **Modules ESP32**, **Domotique**, **Ordinateurs**, **Téléphones et tablettes**, **TV et multimédia**, **Autres**. La famille est reconnue au nom ou au fabricant de l'appareil (pont Hue, ESP32, mini PC, clim, Player), sinon au type donné par la box. Dans une famille, les adresses réservées viennent en premier, puis l'ordre alphabétique. (Dans l'aperçu de la box de la vue 3D, une seule liste, faute de place.)

| Colonne | Ce qu'elle montre |
|---|---|
| **État** | pastille **verte** : Connecté ; **grise** : Hors ligne |
| **Nom** | le nom de l'appareil sur la box |
| **Adresse IP** | son adresse sur le réseau local |
| **Bail** | **IP fixe** (réservée sur la box) ou **IP dynamique** |
| **Type** | une icône : caméra, ampoule (pont Hue), antenne (ESP32), serveur (mini PC), clim, TV (Player), routeur (box), téléphone, ordinateur, tablette… ; un point d'interrogation si inconnu |
| **Signal** | pour un appareil en WiFi : trois barres et la valeur en dBm ; pour un appareil **branché par câble**, une **prise RJ45** (« Câble (RJ45) ») ; rien s'il est hors ligne |

Les barres du signal :

| Barres | Niveau |
|---|---|
| 3 barres **vertes** | bon : −60 dBm ou mieux |
| 2 barres **orange** | moyen : de −61 à −72 dBm |
| 1 barre **rouge** | faible : sous −72 dBm |
| barres grises | inconnu |

La box ne dit pas qu'un appareil est câblé : un appareil **connecté** qui n'est **pas** dans sa liste WiFi est montré avec la prise. Le **Freebox Player** (la box de la télé) a toujours la prise, même quand la box le dit hors ligne (en veille) : il est branché par câble. Si la box refuse de donner sa liste WiFi, rien n'est montré (ni barres ni prise).

L'infobulle donne le niveau, la valeur et la bande (2,4 GHz, 5 GHz…). La colonne est vide pour un appareil câblé ou hors ligne. Si la box refuse la liste des stations WiFi, une ligne le dit sous le tableau : « Signal WiFi : la box refuse la liste des stations à l'application House (droit manquant). »

## Appareils invités

Le dernier bloc, **Appareils invités**, liste les appareils qui ne sont pas de la maison : ceux **connectés** en ce moment et ceux **exclus**. Rien de connecté : « Aucun invité connecté. »

| Colonne | Ce qu'elle montre |
|---|---|
| **Nom**, **Adresse IP**, **Type** | comme plus haut |
| **Première vue**, **Dernière vue** | quand House Sync l'a vu pour la première et la dernière fois |
| **État** | Connecté ou Hors ligne |
| **Exclu** | **Exclu**, ou « – » |
| (bouton) | **Exclure** ou **Réadmettre** |

- **Exclure** (sans confirmation) : met l'appareil sur la liste noire du **WiFi** de la box. Un appareil branché par câble n'est pas touché. L'infobulle le rappelle.
- **Réadmettre** : le retire de la liste noire et l'autorise : [Bloquer les nouveaux appareils](../webapp-automatisations/README.md) ne le reprend plus.
- En cas d'échec, en rouge : « La box est en liste blanche : l'exclusion n'est pas possible. » ou « L'action a échoué : la box ne répond pas ou le droit « Modification des réglages » manque. »

La liste complète des invités et de leurs connexions est dans la base (tables `box_guests` et `box_connections`) : [Onglet Base](../../house-sync/sync-base/README.md).

## Messages

| Message | Cause |
|---|---|
| Lecture de la box… | première lecture en cours |
| L'API ne répond pas. | House API ne répond pas |
| La box n'est pas configurée : FREEBOX_APP_TOKEN est absent du .env du mini PC. | l'application House n'est pas autorisée sur la box |

---

Précédente : [Onglet Volière](../webapp-prise/README.md) · Suivante : [Onglet Invité](../webapp-invite/README.md)
