[← Documentation](../../README.md) · [↑ Vue d’ensemble](../README.md)

# Comment tout s'enchaîne

Le trajet d'une image, de la caméra jusqu'à l'écran, et le rôle de chaque conteneur en chemin.

```mermaid
flowchart LR
  b_switch["<b>Switch ES208GP</b><br/>PoE port par port<br/>alimente les caméras"]
  b_browser["<b>Utilisateur</b><br/>ouvre la WebApp<br/>à la maison"]
  b_vpn["<b>Box · VPN</b><br/>serveur WireGuard<br/>192.168.27.0/24"]
  b_remote["<b>Téléphone 4G</b><br/>appli WireGuard"]
  subgraph p_cam["Caméras"]
    b_stream1["<b>voliere-exterieur</b><br/>Reolink · 4K principal<br/>flux léger"]
    b_stream2["<b>voliere-interieur</b><br/>Reolink · 4K principal<br/>flux léger"]
    b_stream3["<b>salon-de-jardin</b><br/>Reolink · 4K principal<br/>flux léger"]
    b_stream4["<b>et les autres</b><br/>voliere-toit · potager<br/>portail · pommier…"]
  end
  subgraph p_pc["Mini PC"]
    b_ai["<b>Claude · house-ai</b><br/>service de l’hôte<br/>scan des clips · alertes<br/>chat · récaps"]
    n_pc["<i>docker compose :</i><br/><i>cinq conteneurs (+ certs, éphémère).</i><br/><i>go2rtc et motion : non publiés,</i><br/><i>seuls 8080 et 8081 (clé) et 8082 (galerie 3D) sont publiés.</i>"]
    subgraph p_docker_unit["Docker · go2rtc + motion (toutes les caméras)"]
      b_go2rtc["<b>go2rtc</b><br/>partage les flux<br/>MJPEG · image"]
      b_motion["<b>motion</b><br/>mouvement<br/>clips · 6 h<br/>toutes les caméras"]
    end
    subgraph p_docker_sync["Docker · House Sync"]
      b_sync["<b>House Sync</b><br/>interroge motion et la box<br/>copie clips + images<br/>écrit SQLite (observations)"]
      d_backup[("<b>SSD du mini PC</b><br/>clips · images/minute")]
      d_sqlite[("<b>SQLite</b><br/>événements · appareils de la box<br/>images toutes les 10 s<br/>actions de l’utilisateur")]
    end
    subgraph p_docker_house["Docker · API + WebApp"]
      b_webapp["<b>WebApp</b><br/>onglets · chat de Claude<br/>appelle l’API"]
      b_api["<b>House API</b><br/>auth : clé → cookie 30 jours<br/>stream : direct MJPEG<br/>frame : image à l’instant<br/>events · clips · automatisations<br/>poe : coupe / relance"]
    end
  end
  b_stream1 -->|"RTSP"| b_go2rtc
  b_go2rtc -->|"RTSP"| b_motion
  b_stream2 -->|"RTSP"| b_go2rtc
  b_stream3 -->|"RTSP"| b_go2rtc
  b_stream4 -->|"RTSP"| b_go2rtc
  b_sync -->|"polling · interne"| b_motion
  b_api <-->|"stream.mjpeg · flux d’images JPEG · frame.jpeg · une image (1984, réseau Docker)"| b_go2rtc
  b_webapp -->|"auth · events · poe"| b_api
  b_webapp <-->|"stream · frame"| b_api
  b_browser <-->|"HTTP"| b_webapp
  b_sync -->|"write"| d_backup
  b_sync -->|"write"| d_sqlite
  b_api -->|"read (clips, images)"| d_backup
  b_api <-->|"read · write (actions)"| d_sqlite
  b_api -->|"poe on/off · (page web · compte (env.))"| b_switch
  b_remote <==>|"tunnel"| b_vpn
  b_vpn ==>|"192.168.27.139 : 8080 · 8081"| p_pc
  b_ai <-->|"clé de Claude"| b_api
  classDef green fill:#d8f3dc,stroke:#2d6a4f,color:#000
  classDef warm fill:#ffe8cc,stroke:#c77d0a,color:#000
  classDef dashed fill:#f3f3f3,stroke:#777,stroke-dasharray:4 3,color:#000
  classDef plain fill:#fff,stroke:#555,color:#000
  class b_webapp,b_api,b_sync green
  class b_ai dashed
  class b_stream1,b_stream2,b_stream3,b_stream4,b_go2rtc,b_motion,b_switch,b_browser,b_vpn,b_remote plain
  classDef note fill:#fff,stroke:#bbb,color:#444,stroke-dasharray:2 2
  class n_pc note
  style p_docker_unit fill:#fff3e0,stroke:#c77d0a,color:#000
  style p_docker_sync fill:#fff3e0,stroke:#c77d0a,color:#000
  style p_docker_house fill:#fff3e0,stroke:#c77d0a,color:#000
```

- pare-feu : maison + VPN

## Les conteneurs

| Conteneur | Rôle | Port |
|---|---|---|
| `certs` | Crée la CA de la maison et le certificat HTTPS du mini PC, puis s'arrête | – |
| `go2rtc` | Ouvre **une seule connexion** vers chaque caméra et la partage | interne (1984, 8554) |
| `motion` | L'enregistreur : segments, détection de mouvement, clips | interne (8080) |
| `sync` | **House Sync** : copie les clips et les images, écrit la base, sert sa page | 8081 |
| `api` | **House API** : sert la WebApp, relaie le direct, commande les équipements | 8080 |
| `objects` | La [galerie des objets 3D](../../4-applications/objets/galerie/README.md) : des pages fixes | 8082 |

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

Détail : [enregistrement et détection](../../2-cameras/cameras-enregistrement/README.md), [clips, garde et ménage](../../2-cameras/cameras-clips/README.md).

## Le direct

Le direct ne passe ni par l'enregistreur ni par la base :

- go2rtc transforme le flux de la caméra en **MJPEG** (une suite d'images JPEG) seulement tant que quelqu'un regarde ;
- House API le relaie à la WebApp, derrière la clé ;
- la cadence (1 à 25 images par seconde) se règle dans House Sync, à part pour le PC et le téléphone.

Détail : [le direct](../../2-cameras/cameras-direct/README.md).

## Claude

Le Claude du mini PC lit les clips par House API avec **sa propre clé**, qui ne permet que de lister les clips, les lire et en marquer un. Il ne lit rien directement sur le disque.

1. Dès qu'un clip est définitif (copié et étiqueté, 1 à 2 minutes après sa fin), le **scan** le découpe en planches d'images et demande à Claude ce qu'il voit : humain, oiseau, chat, autre animal, autre, ou rien.
2. Un clip repéré est marqué dans House API : il prend la **couleur de sa catégorie** dans la frise, et il est **gardé** (jamais effacé par le ménage).
3. Un humain, un autre animal ou autre chose d'inhabituel donne aussi une **alerte** dans le chat de Claude (pas un chat ni un oiseau, ni un humain quand on est présent).
4. Le **chat** et les **récaps** (8 h et 20 h) passent aussi par House API.

Détail : [scan des clips par Claude](../../2-cameras/cameras-claude/README.md), [chat de Claude](../../4-applications/webapp/webapp-chat/README.md).

## Qui écrit quoi

- **House Sync** écrit seul les observations : événements, clips, images, journaux (lampes, chauffage, volets), mesures d'énergie et de température, connexions de la box.
- **House API** n'écrit que les actions de l'utilisateur : clip sauvegardé, note, nom du clip, zone de surveillance, position des lampes, réglages du chauffage, conversation avec Claude…
- **motion** garde ses segments et ses clips (6 h) dans son propre dossier.

## L'accès

- À la maison : le navigateur ouvre directement le mini PC (`mini.local`).
- Dehors : le téléphone passe par le **VPN WireGuard** de la Freebox.
- Toujours en **HTTPS**, avec le certificat de la maison.

Détail : [réseau](../reseau/README.md), [sécurité](../../6-exploitation/securite/README.md).

---

Précédente : [Applications](../applications/README.md) · Suivante : [Glossaire](../glossaire/README.md)
