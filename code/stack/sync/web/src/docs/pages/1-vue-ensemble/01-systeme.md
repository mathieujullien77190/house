# La maison et son système

Le système domotique de la maison surveille la volière et le jardin avec des caméras, et commande les lumières, les volets, les climatisations, le chauffage de la volière et la box, depuis une seule application web.

## Ce que fait le système

- **Caméras** : huit caméras Reolink sont déclarées (quatre autour de la volière, quatre au jardin). Le mini PC enregistre leur image en continu, repère les mouvements, fabrique un **clip** vidéo pour chaque mouvement et garde une **image** par caméra à intervalle régulier. Voir [les caméras en direct](#cameras-direct) et [l'enregistrement](#cameras-enregistrement).
- **Claude regarde les clips** : chaque nouveau clip du jardin est regardé par Claude, qui signale ce qu'il voit : humain, oiseau, chat, autre animal ou autre. Voir [le scan par Claude](#cameras-claude).
- **Lumières** : les lampes Philips Hue, par pièce, avec les automatisations du pont. Voir [les lumières](#lumieres).
- **Volets** : le volet de la cuisine par radio Somfy RTS, les volets salon, PC et porte par des servos qui appuient sur leur télécommande. Voir [les volets](#volets).
- **Climatisations** : les pompes à chaleur Mitsubishi des chambres et du salon. Voir [les clims](#clims).
- **Chauffage de la volière** : une prise connectée allume un radiateur la nuit quand il fait froid. Voir [le chauffage](#chauffage).
- **Box** : les appareils connectés à la Freebox et le WiFi invité. Voir [la box](#box-invites).
- **Invités** : la page « Chez Matou », pour qu'un invité de la maison voie les perruches et commande quelques lampes, volets et clims. Voir [Chez Matou](#chez-matou).

## Où tout tourne

Tout tourne sur un **mini PC** posé à la maison (ACEMAGIC K1, Ubuntu Server), relié à la box. Il fait tourner des **conteneurs Docker** : chacun est un petit programme isolé qui a un seul rôle. Aucun service dans le cloud : les images restent à la maison.

```
Caméras Reolink (PoE)
   ▼
Switchs PoE TP-Link ES208GP
   ▼
Mini PC : go2rtc, motion, House Sync, House API + WebApp
   ▼
Freebox : internet, WiFi, VPN WireGuard
   ▲
Téléphone, hors de la maison (par le VPN)
```

Le détail du matériel est dans [Matériel](#materiel), les adresses dans [Réseau et adresses](#reseau), et le trajet d'une image dans [Comment tout s'enchaîne](#chaine).

## Les deux applications

| Application | Adresse | À quoi elle sert |
|---|---|---|
| **WebApp** | `https://mini.local:8080` | L'application de tous les jours : caméras, lumières, volets, clims, prise, box, chat de Claude |
| **House Sync** | `https://mini.local:8081` | Le contrôle du système : base de données, disque, machine, Docker, automatisations, réglages, cette documentation |

Les deux demandent la même **clé** une fois ; ensuite un cookie de 30 jours garde la session. Voir [Applications](#applications).

## Depuis l'extérieur

Rien n'est ouvert sur internet. Hors de la maison, le téléphone ouvre un tunnel **VPN WireGuard** vers la Freebox, puis ouvre la WebApp comme s'il était à la maison (`https://192.168.27.139:8080`). Voir [la sécurité](#securite).

## Les grands principes

- **Une seule base de données** (SQLite) : House Sync y écrit tout ce qui est observé (événements, mesures, journaux) ; House API n'y écrit que ce que l'utilisateur demande (une note, un clip sauvegardé, un réglage).
- **Les données sont irremplaçables** : clips, images et base sont sur le SSD du mini PC. Rien n'est effacé sans copie. Voir [les données](#donnees).
- **Rien ne dépend d'internet** pour fonctionner, sauf la météo (Open-Meteo, pour les modes pluie, vent et brouillard) et Claude.
- **Après une coupure de courant**, tout repart seul. Voir [après une coupure](#coupure).

> Une page ne marche pas comme prévu ? Commence par [le dépannage](#depannage).
