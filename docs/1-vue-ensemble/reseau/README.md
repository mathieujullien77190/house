[← Documentation](../../README.md) · [↑ Vue d’ensemble](../README.md)

# Réseau et adresses

Toutes les adresses du réseau de la maison, et ce qui est ouvert sur chacune.

## Le réseau

- **Réseau de la maison** : `192.168.1.0/24`, donné par la Freebox (`192.168.1.254`). Le DHCP de la box distribue les adresses ; les appareils importants ont un **bail statique** (une adresse réservée dans Freebox OS : Paramètres > Mode avancé > DHCP > Baux statiques), pour que leur adresse ne change jamais.
- **Réseau du VPN** : `192.168.27.0/24`. Un téléphone connecté au VPN WireGuard de la Freebox reçoit une adresse de ce réseau et voit le mini PC à `192.168.27.139`.
- **IPv6** : la Freebox donne aussi une adresse IPv6 publique à chaque appareil ; le préfixe de la maison est `2a01:e0a:a16:58d0::/64` (utilisé par la page « Chez Matou » pour reconnaître un appareil de la maison).
- **Réseaux Docker** : à l'intérieur du mini PC, les conteneurs se parlent sur des réseaux privés (`172.17` à `172.21.x.x`), invisibles depuis la maison.

## Les adresses

| Adresse | Appareil | Ports utiles |
|---|---|---|
| `192.168.1.254` | Freebox (la box), aussi `mafreebox.freebox.fr` | 80 (Freebox OS) |
| `192.168.1.139` | Mini PC ACEMAGIC K1, aussi `mini.local` et `chezmatou.local` | 22 (SSH), 8080 (WebApp), 8081 (House Sync), 8082 (galerie 3D) |
| `192.168.27.139` | Le même mini PC, vu depuis le VPN | 8080, 8081, 8082 |
| `192.168.1.33` | Switch PoE n° 1 (TP-Link ES208GP) | 80 (page d'administration) |
| `192.168.1.143` | Switch PoE n° 2 (TP-Link ES208GP) | 443 (page d'administration en HTTPS) |
| `192.168.1.141` | Caméra `voliere-exterieur` (RLC-810A) | 554 (RTSP) |
| `192.168.1.52` | Caméra `voliere-interieur` (RLC-810A) | 554 |
| `192.168.1.57` | Caméra `voliere-toit` (RLC-810A) | 554 |
| `192.168.1.116` | Caméra `pommier` (RLC-811A, zoom) | 80 (zoom), 554, 9000 |
| `192.168.1.178` | Caméra `pommier-inverse` (RLC-810A) | 554, 9000 |
| `192.168.1.81` | Pont Philips Hue | 80, 443 |
| `192.168.1.144` | ESP32 des volets Somfy (ESPSomfy-RTS), volet cuisine | 80 (page de réglage) |
| `192.168.1.115` | ESP32 des servos des volets Nice (`servo-page.local`) | 80 (page de réglage) |
| `192.168.1.200` | Prise TP-Link Tapo P110 « chauffage perruche » (chauffage de la volière) | 80 |
| `192.168.1.101` | Prise TP-Link Tapo P110 du frigo (mesure de la consommation ; ne se coupe qu'à la main, par le bouton « Frigo » des Automatisations) | 80 |
| `192.168.1.7` | Prise TP-Link Tapo P110 du bureau : PC fixe, deux écrans, deux cartes ESP32 (mesure de la consommation, jamais commandée) | 80 |
| `192.168.1.136` | Prise TP-Link Tapo P110 de la machine à laver (mesure de la consommation, jamais commandée) | 80 |
| `192.168.1.114` | Prise TP-Link Tapo P110 de la baie réseau (mesure de la consommation, jamais commandée) | 80 |
| `192.168.1.130` | Clim chambre invité (module MAC-577IF-E) | 80 |
| `192.168.1.91` | Clim chambre Matou | 80 |
| `192.168.1.6` | Clim salon | 80 |
| `192.168.1.97` | Télé : Chromecast (« chromecast ») | 8009 |
| `192.168.1.31` | Caméra du salon, ESP32-S3 (`camera-salon.local`) | 80, 81 |
| `192.168.1.171` | Caméra Reolink salon-de-jardin | 554 |
| `192.168.1.80` | Caméra Reolink potager | 554 |
| `192.168.1.195` | Caméra Reolink portail | 554 |
| `192.168.1.63` | Téléphone posé sur la table ronde (Core-M6) | — |
| `192.168.1.67` | Enceinte Google Home Mini (alarmes) | 8009 |
| `192.168.1.47` | Freebox Player POP (box de la télé) | — |
| `192.168.1.113` | Répéteur WiFi | — |
| `192.168.1.186` | Répéteur WiFi du relais de chauffage | — |
| `192.168.1.66` | PC fixe | — |
| `192.168.1.72` | PC portable | — |

- Les comptes des appareils (caméras, switchs) sont dans le `.env` du mini PC, jamais dans la doc.

> Une adresse change ? Mets à jour son bail statique dans la Freebox, puis la variable correspondante du `.env` du mini PC. Pour le mini PC lui-même : `CERT_HOSTS` doit contenir sa nouvelle adresse (le certificat HTTPS est refait au démarrage suivant). Le tableau « Adresses IP de la maison » de l'onglet [Machine](../../4-applications/house-sync/sync-machine/README.md) est écrit à la main : à tenir à jour aussi.

## Ce qui est ouvert, et à qui

- **Sur internet** : rien, sauf le port UDP du VPN WireGuard sur la Freebox. Aucune redirection de ports.
- **Sur le mini PC** : seulement SSH (22), la WebApp (8080), House Sync (8081) et la galerie des objets 3D (8082). Le pare-feu (`ufw`) ne les ouvre qu'au réseau de la maison et au VPN. S'y ajoute le port 8083, qui n'envoie que la vidéo à la télé ([Sécurité](../../6-exploitation/securite/README.md)).
- **Jamais publiés** : go2rtc (ports 1984 et 8554) et l'enregistreur `motion` (8080 interne). Ils n'ont pas de mot de passe : seuls les autres conteneurs les joignent.
- La page « Chez Matou » (`https://chezmatou.local:8080/chezmatou`) n'accepte que les appareils du réseau de la maison.

Détail : [sécurité](../../6-exploitation/securite/README.md).

## Ouvrir depuis le téléphone, hors de la maison

1. Dans l'appli **WireGuard**, active le tunnel de la maison (créé une fois en scannant le QR code d'un utilisateur WireGuard de Freebox OS : Paramètres > Mode avancé > Serveur VPN > WireGuard).
2. Ouvre `https://192.168.27.139:8080` (WebApp) ou `https://192.168.27.139:8081` (House Sync).
3. Un téléphone perdu : supprime son utilisateur WireGuard dans Freebox OS.

---

Précédente : [Matériel](../materiel/README.md) · Suivante : [Applications](../applications/README.md)
