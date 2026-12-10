# Sécurité et accès distant de la pile

Pour tout ce qui touche à l'accès, au pare-feu, à la clé, aux certificats. Les règles d'architecture de la pile : `../CLAUDE.md`.

## Accès distant

Les applications ne sont **jamais ouvertes sur internet**, aucune redirection de ports. Hors de la maison, un téléphone ouvre un tunnel **WireGuard** vers la Freebox (serveur VPN intégré, un utilisateur WireGuard par appareil, un seul port UDP ouvert sur la box) : il reçoit une adresse du réseau `192.168.27.0/24` et voit le mini PC à **`192.168.27.139`** (`https://192.168.27.139:8080` pour la WebApp, `:8081` pour House Sync, `:8082` pour la galerie des objets ; cette adresse est dans `CERT_HOSTS`). Alternative : Tailscale. Jamais de redirection de ports.

Seule la page invité du réseau local, « Chez Matou » (plus bas), est une page invité.

## Ce qui est publié

Seulement l'API (8080), la page de House Sync (8081), la vidéo pour la télé (8083, plus bas) et la galerie des objets 3D (8082 : `nginx` sans droits root, fichiers statiques de `objects/`, HTTPS avec le certificat de la maison, sans clé ; elle ne monte que `data/certs` en lecture seule, comme l'API, et la clé de l'autorité, en mode 600, lui est illisible ; réseau Docker à part). go2rtc et l'API de l'enregistreur n'ont pas de mot de passe et ne sont joignables que par les autres conteneurs.

## Pare-feu du mini PC

`ufw`, entrant refusé par défaut. SSH (22), 8080, 8081 et 8082 ne sont ouverts qu'au réseau de la maison (`192.168.1.0/24`, et en IPv6 son préfixe local et les adresses `fe80::/10`) et au VPN WireGuard de la Freebox (`192.168.27.0/24`).

Docker contourne `ufw` pour les ports qu'il publie en IPv4 : un bloc `DOCKER-USER` en fin de `/etc/ufw/after.rules` refuse 8080, 8081 et 8082 à tout ce qui n'est ni du réseau de la maison ni de son VPN. Il ne vise que les ports publiés : **un port publié de plus s'ajoute aux lignes de ce bloc** (puis `sudo ufw reload`), en plus des règles `sudo ufw allow from <réseau> to any port <port> proto tcp`. Exception : 8083, qui a sa propre règle (ci-dessous).

## Vidéo pour la télé et sons de l'enceinte (port 8083, HTTP sans chiffrement)

Le Chromecast ne fait pas confiance au certificat de la maison : l'API ouvre pour lui un **second serveur, en HTTP** (`api/src/lib/castMedia.ts`), seulement si `CAST_HOST` et `CAST_MEDIA_HOST` sont donnés, ou `ALARM_HOST` et `CAST_MEDIA_HOST` (l'enceinte Google Home des alarmes : le même serveur lui sert quatre sons fabriqués, `/alarm/<n>.wav`, sans jeton ni secret, à **son adresse seulement** ; la télé n'y a pas accès et l'enceinte n'a pas accès à la vidéo : `../api/src/routes/CLAUDE.md`, « Alarmes de l'enceinte »). Le compose publie 8083 en **IPv4 seulement**.

- **Ce qu'il expose** : en `GET`/`HEAD`/`OPTIONS`, l'image du flux léger d'**une** caméra en HLS, avec une piste son muette (jamais le micro) : `/cast/<jeton>/index.m3u8` et ses segments `/cast/<jeton>/segment<n>.ts`, fabriqués par ffmpeg (`api/src/lib/castHls.ts`), avec CORS ouvert (le lecteur de la télé l'exige). Ni API, ni WebApp, ni cookie, ni clé ; tout autre chemin : 404.
- **Qui** : seule l'adresse de la télé (celle de la connexion TCP, aucun en-tête n'est cru) ; les autres connexions sont coupées sans réponse.
- **Jeton** : 24 octets aléatoires, lié à la caméra, en mémoire seulement ; révoqué à l'arrêt, au changement de caméra, quand la télé passe à autre chose ou ne répond plus, au redémarrage de l'API, et au plus tard après **1 h** (la diffusion s'arrête). Jamais journalisé ni rendu par l'API.
- **Limites** : l'image et le jeton circulent **en clair** sur le réseau de la maison (qui peut l'écouter voit ce que voit la télé) ; une machine qui usurpe l'adresse de la télé et lit le jeton peut regarder le flux tant que la diffusion dure. Si Docker réécrivait l'adresse d'origine, la télé serait refusée (jamais un accès plus large).
- **Pare-feu** : Docker contournant `ufw`, 8083 répond à la télé sans aucune règle. Pour le fermer aussi au pare-feu, ajouter dans le bloc `DOCKER-USER` de `/etc/ufw/after.rules`, **avant** les lignes qui acceptent le réseau de la maison (l'adresse après `-s` est celle du Chromecast), puis `sudo ufw reload` (avec l'enceinte des alarmes, **autoriser aussi son adresse** : le même refus bloquerait ses sons, donc une règle `ACCEPT` de plus pour elle, avant le `DROP`) : `-A DOCKER-USER -p tcp -m conntrack --ctorigdstport 8083 --ctdir ORIGINAL ! -s 192.168.1.97 -j DROP`
- La commande de la télé (`/cast`) est, elle, sur 8080 derrière la clé. La connexion vers la télé (port 8009, TLS) ne vérifie pas son certificat (propre à l'appareil).

## SSH par clé seulement

Depuis le 7 novembre 2026 : `/etc/ssh/sshd_config.d/00-house-hardening.conf` (`PasswordAuthentication no`, il passe avant `50-cloud-init.conf` qui autorisait les mots de passe) ; la seule clé autorisée est celle de `mathieu`. Pour revenir en arrière, supprimer ce fichier puis `sudo systemctl reload ssh`. Pour changer ce réglage sans risque : programmer d'abord un retour en arrière automatique (`systemd-run --on-active=300`), tester une nouvelle connexion, puis l'annuler.

## Une seule clé, session par cookie

`API_KEY` (en-tête `X-House-Key`) protège l'API et la page de House Sync. La saisie de la clé ouvre une **session par cookie** (`GET /auth` pour l'API, `POST /login` pour House Sync) : un jeton signé avec la clé (HMAC) et daté, valable **30 jours**, HttpOnly et Secure, rien en mémoire (il survit à un redémarrage). Le navigateur ne garde jamais la clé : une page rouverte se reconnecte avec le cookie. Changer `API_KEY` invalide tous les cookies ; « Oublier la clé » ou « Quitter » efface celui du navigateur. Le cookie sert aussi à ce qu'une balise `<img>` ou `<video>` charge sans en-tête, dont le direct.

**Swagger** : `/docs` (Swagger UI) et `/openapi.json` sont derrière la même clé ou session que le reste (401 sinon) ; aucun fichier ne vient d'internet.

**Page « Chez Matou »** (`https://chezmatou.local:8080/chezmatou?k=<LAN_KEY>`, QR code de l'onglet « Invité » de la WebApp) : une **troisième clé**, `LAN_KEY` (`.env` du mini PC, 16 caractères au moins, distincte d'`API_KEY`), plus un filtre **réseau local** sur l'adresse de la connexion TCP du client (`req.ip`, donnée par le relais HTTP/2 de l'API ; un `X-Forwarded-For` envoyé par le client est écrasé) : la page n'est pas joignable depuis internet. Tout est coupé par défaut : House Sync (Réglages, bloc « Invité », « Invité du réseau ») active la page puis chaque fonction. Le nom `chezmatou.local` est un **alias mDNS** du mini PC (service systemd `chezmatou-mdns`, `docs/deploiement.md`) : le certificat de la maison doit le contenir (`CERT_HOSTS`). Détail : `api/src/routes/CLAUDE.md`.

**Clé de Claude** (`CLAUDE_KEY`, `.env` du mini PC, 16 caractères au moins, en-tête `X-Claude-Key`) : la clé du scan des clips du mini PC (`remote/scan/`, copiée dans `~claude/.config/house/claude-key`, droits `0600`). Elle ne permet que de lister les événements, lire un clip et marquer un clip repéré ; toute autre route avec elle : 403. Vide : l'en-tête est ignoré. Détail : `api/src/routes/CLAUDE.md`.

## HTTPS

Certificat de la CA de la maison (`data/certs/rootCA.pem`, à installer une fois par appareil ; créé par `certs/`). Pour un téléphone, l'API propose le certificat **public** au téléchargement : `https://<adresse>:8080/rootCA.crt` (jamais la clé `rootCA-key.pem`). La WebApp marche sur n'importe quel hôte du certificat (IP du PC ou `localhost`).

## Secrets

Dans `.env` (ignoré par git), modèle dans `.env.example`. Jamais de mot de passe dans le code, la doc ou les commits : go2rtc lit celui de la caméra dans `REOLINK_PASSWORD`.
