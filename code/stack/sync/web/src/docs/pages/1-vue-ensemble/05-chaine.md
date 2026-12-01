# Comment tout s'enchaîne

Le trajet d'une image, de la caméra jusqu'à l'écran, et le rôle de chaque conteneur en chemin.

{{schema:arch-logiciel}}

## Les conteneurs

| Conteneur | Rôle | Port |
|---|---|---|
| `certs` | Crée la CA de la maison et le certificat HTTPS du mini PC, puis s'arrête | – |
| `go2rtc` | Ouvre **une seule connexion** vers chaque caméra et la partage | interne (1984, 8554) |
| `motion` | L'enregistreur : segments, détection de mouvement, clips | interne (8080) |
| `sync` | **House Sync** : copie les clips et les images, écrit la base, sert sa page | 8081 |
| `api` | **House API** : sert la WebApp, relaie le direct, commande les équipements | 8080 |

Hors Docker, sur le mini PC : deux petits services mesurent la puissance du processeur et l'état des conteneurs pour House Sync, et les services de **Claude** (scan des clips, chat, récaps) tournent sous un compte à part, en lecture seule.

## Le parcours d'une image

1. **La caméra** envoie deux flux en RTSP : le principal (4K, H.265) et le léger (H.264).
2. **go2rtc** les reçoit une fois et les partage : avec l'enregistreur, avec le direct, avec l'image à l'instant. Sans lui, chaque lecteur ouvrirait sa propre connexion vers la caméra.
3. **motion** (l'enregistreur) :
  - copie le flux principal en **segments de 10 s**, sans le recoder, gardés **6 h** ;
  - regarde le flux léger, 5 images par seconde en petit (160 × 90, en gris), et compare chaque image à la précédente ;
  - quand ça bouge, ouvre un **événement** ; quand c'est calme, le ferme ;
  - met bout à bout les segments de l'événement (avec 5 s avant et après) : c'est le **clip** MP4 4K, plus une **copie légère** H.264 720p lisible partout.
4. **House Sync** interroge l'enregistreur toutes les 5 s :
  - copie chaque clip fini (une vingtaine de secondes après la fin du mouvement) sur le SSD ;
  - note l'événement dans la base **SQLite** ;
  - garde une **image** par caméra (une toutes les 10 s) pour la frise ;
  - envoie à l'enregistreur les réglages de chaque caméra (détection, sensibilité, zone…) chaque minute.
5. **House API** lit la base et le SSD et les sert à la WebApp : liste des événements, clips lus en continu, images de la frise.
6. **La WebApp** montre la frise, le clip cliqué, l'image à l'instant choisi.

Détail : [enregistrement et détection](#cameras-enregistrement), [clips, garde et ménage](#cameras-clips).

## Le direct

Le direct ne passe ni par l'enregistreur ni par la base :

- go2rtc transforme le flux de la caméra en **MJPEG** (une suite d'images JPEG) seulement tant que quelqu'un regarde ;
- House API le relaie à la WebApp, derrière la clé ;
- la cadence (1 à 25 images par seconde) se règle dans House Sync, à part pour le PC et le téléphone.

Détail : [le direct](#cameras-direct).

## Claude

Le Claude du mini PC lit les clips par House API avec **sa propre clé**, qui ne permet que de lister les clips, les lire et en marquer un. Il ne lit rien directement sur le disque.

1. Dès qu'un clip est définitif (copié et étiqueté, 1 à 2 minutes après sa fin), le **scan** le découpe en planches d'images et demande à Claude ce qu'il voit : humain, oiseau, chat, autre animal, autre, ou rien.
2. Un clip repéré est marqué dans House API : il prend la **couleur de sa catégorie** dans la frise et apparaît dans « Repérés par Claude ».
3. Un humain, un autre animal ou autre chose d'inhabituel donne aussi une **alerte** dans le chat de Claude (pas un chat ni un oiseau).
4. Le **chat** et les **récaps** (8 h et 20 h) passent aussi par House API.

Détail : [scan des clips par Claude](#cameras-claude), [chat de Claude](#webapp-chat).

## Qui écrit quoi

- **House Sync** écrit seul les observations : événements, clips, images, journaux (lampes, chauffage, volets), mesures d'énergie et de température, connexions de la box.
- **House API** n'écrit que les actions de l'utilisateur : clip sauvegardé, note, emoji, zone de surveillance, position des lampes, réglages du chauffage, conversation avec Claude…
- **motion** garde ses segments et ses clips (6 h) dans son propre dossier.

## L'accès

- À la maison : le navigateur ouvre directement le mini PC (`mini.local`).
- Dehors : le téléphone passe par le **VPN WireGuard** de la Freebox.
- Toujours en **HTTPS**, avec le certificat de la maison.

Détail : [réseau](#reseau), [sécurité](#securite).
