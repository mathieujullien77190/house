# Sécurité et accès distant de la pile

Pour tout ce qui touche à l'accès, au pare-feu, à la clé, aux certificats. Les règles d'architecture de la pile : `../CLAUDE.md`.

## Accès distant

Les applications ne sont **jamais ouvertes sur internet**, aucune redirection de ports. Hors de la maison, un téléphone ouvre un tunnel **WireGuard** vers la Freebox (serveur VPN intégré, un utilisateur WireGuard par appareil, un seul port UDP ouvert sur la box) : il reçoit une adresse du réseau `192.168.27.0/24` et voit le mini PC à **`192.168.27.139`** (`https://192.168.27.139:8080` pour la WebApp, `:8081` pour House Sync ; cette adresse est dans `CERT_HOSTS`). Alternative : Tailscale. Jamais de redirection de ports.

Aucune exception : la page invité publique (conteneur `guest`, port 8090, ouverte à internet par Tailscale Funnel) a été supprimée le 30 nov 2026 (si elle était compromise, elle joignait toute l'API de go2rtc, sans mot de passe). Seule reste la page invité du réseau local, « Chez Matou » (plus bas).

## Ce qui est publié

Seulement l'API (8080) et la page de House Sync (8081). go2rtc et l'API de l'enregistreur n'ont pas de mot de passe et ne sont joignables que par les autres conteneurs.

## Pare-feu du mini PC

`ufw`, entrant refusé par défaut. SSH (22), 8080 et 8081 ne sont ouverts qu'au réseau de la maison (`192.168.1.0/24`, et en IPv6 son préfixe local et les adresses `fe80::/10`) et au VPN WireGuard de la Freebox (`192.168.27.0/24`).

Docker contourne `ufw` pour les ports qu'il publie en IPv4 : un bloc `DOCKER-USER` en fin de `/etc/ufw/after.rules` refuse 8080 et 8081 à tout ce qui n'est ni du réseau de la maison ni de son VPN. Il ne vise que ces deux ports (aucun autre n'est publié).

**À faire à la main** (le site du port 8082 a été supprimé le 1er décembre 2026) : retirer les règles `ufw` de 8082 (`sudo ufw status numbered`, puis `sudo ufw delete <numéro>`, en commençant par le plus grand) et 8082 du bloc `DOCKER-USER` de `/etc/ufw/after.rules`, puis `sudo ufw reload`. Tant que c'est en place, rien n'écoute sur 8082 : sans risque, juste inutile.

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

**Ancienne télécommande du Player** (retirée le 1er déc 2026) : son certificat client et sa **clé privée** restent sur le mini PC (`data/house/tv/client.key`, `client.crt`), plus lus par l'API. C'est toujours un secret (le Player retient le certificat : qui l'a peut piloter la TV depuis le réseau de la maison) : ne pas le copier ailleurs ; pour le révoquer, retirer l'appareil dans les réglages du Player, puis supprimer le dossier (après copie et accord, règle de `data/`).
