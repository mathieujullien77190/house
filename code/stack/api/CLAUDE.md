# api – House API

Express 5 en TypeScript, Node 24 (pas de compilation). Sert aussi la WebApp compilée (`web/dist`) sur le port 8080.

- Règles de la pile (qui écrit quoi, direct, données) : `../CLAUDE.md`.
- Clé, session par cookie, HTTPS, pare-feu : `../docs/securite.md`.
- Les routes une à une et les équipements : `src/routes/CLAUDE.md`.

## Rôle

- Lit `events.db` et le disque backup. **N'écrit dans la base que pour une action de l'utilisateur** (tables d'actions, `Database.run`) ; jamais le disque backup, jamais une observation (c'est House Sync).
- Relaie go2rtc pour le direct : `GO2RTC_URLS` (un par enregistreur, le premier par défaut, `http://go2rtc:1984`, réseau `sync_net`).
- Pilote le PoE du switch, le zoom optique des caméras qui en ont un, le pont Hue, la prise Kasa, les climatisations, les volets, la Freebox (WiFi, appareils) ; relaie l'enregistreur pour les clips à la main.
- Ses seules écritures : les ordres aux équipements (dont ceux de la page « Chez Matou », qui n'écrit jamais la base), la table `house_state` (les documents de l'utilisateur, `lib/docStore.ts`), l'ajout d'un appareil à la maison.
- `data/house` est à créer avec l'utilisateur qui lance Docker : le conteneur écrit en `node` (uid 1000).
- `STATE_DIR` (`/state`, volume `data/house`) n'est plus écrit : la télécommande du Player (son seul contenu, `tv/`, certificat client **secret**) a été retirée le 1er déc 2026 ; le dossier reste sur le mini PC. Tous les documents sont dans `house_state` (positions des ampoules, clips sauvegardés, notes et noms des clips (`clip-names`), clips lus (`clip-read`), clips repérés par Claude (`claude-clips`), dits vides par son scan (`claude-empty-clips`) et regardés par lui (`claude-checked`), conversation du chat de Claude (`ai-chat`) et récaps (`ai-recaps`), zones, repères, garde de la prise, `heating`, volets automatiques, `servos`).

## Fichiers clés

- `server.ts` : en HTTPS, **HTTP/2** (et HTTP/1.1 pour les clients qui ne le parlent pas) : tous les directs MJPEG d'un onglet passent par une seule connexion (plus de limite de 6). Express ne répond pas aux requêtes HTTP/2 de Node : un relais, dans le même processus, les renvoie au serveur Express qui n'écoute que sur `127.0.0.1` (port libre). Le relais écrase les `X-Forwarded-*` reçus et donne l'adresse du client ; Express ne les croit que de `127.0.0.1` (`trust proxy` loopback, `app.ts`) : `req.ip` (clé, `lanGuard`) est l'adresse du client. Sans certificat (développement) : HTTP/1.1 direct.
- `config.ts` : environnement validé (`API_KEY` de 8 caractères au moins) ; seul endroit qui lit les variables.
- `routes/index.ts` : monte les routes ; `SECURED_PATHS` liste ce qui exige la clé (`/openapi.json` et `/docs` compris).
- `openapi/` : `routes.ts` (liste de toutes les routes, source), `spec.ts` (document OpenAPI 3), `docs.ts` (`GET /openapi.json` et Swagger UI sur `GET /docs`, fichiers du paquet `swagger-ui-dist` servis par l'API, aucun CDN).
- `routes/lan.ts`, `routes/guestLan.ts`, `middleware/lanGuard.ts`, `lib/lanNetwork.ts`, `lib/lanAccess.ts`, `lib/lanToken.ts` : la page invité du réseau (`/lan/*`, réseau local **et** `LAN_KEY`, interrupteurs `lan-access` lus à chaque demande) ; `LAN_KEY`, `LAN_HOST`, `LAN_IPV6_PREFIXES` dans `config.ts`. Détail : `src/routes/CLAUDE.md`.
- `middleware/requireKey` : `X-House-Key` en temps constant, ou la session ; 10 clés fausses par adresse en 15 min, puis 429.
- `middleware/claudeKey.ts`, `lib/claudeClipsStore.ts`, `lib/claudeEmptyClips.ts`, `lib/claudeCheckedStore.ts` : la clé du Claude du mini PC (`CLAUDE_KEY`, `X-Claude-Key`, une liste blanche de routes : scan des clips, chat de Claude, récaps), les clips qu'il a repérés (document `claude-clips`), ceux où il ne voit rien (document `claude-empty-clips`, que House Sync supprime) et tous ceux qu'il a regardés (document `claude-checked`, champ `checked` des événements), plus `lib/claudeScanLog.ts` : le journal de ses analyses (document `claude-scan-log`, recopié par House Sync dans la table `claude_scans`). Détail : `src/routes/CLAUDE.md` (« Repérés par Claude »).
- `routes/ai.ts`, `routes/recaps.ts`, `lib/aiChatStore.ts`, `lib/recapStore.ts`, `lib/aiAlerts.ts` : le chat de Claude de la WebApp (une seule conversation, une question à la fois, posée au Claude du mini PC, document `ai-chat` ; les alertes des caméras s'y ajoutent) et les récaps de la nuit et de la journée (points notés par l'utilisateur, mémoire `focus` de Claude, document `ai-recaps`). Détail : `src/routes/CLAUDE.md` (« Chat de Claude et récaps »).
- `db/database.ts` : SQLite (lecture, et écriture des actions de l'utilisateur, `run`) ; base pas prête : 503.
- `services/poe` : caméra vers port du switch, état en cache 3 s.
- `lib/freebox.ts` : client de la Freebox (session HMAC en cache, renouvelée) ; secret `FREEBOX_APP_TOKEN`.
- `lib/journalClient.ts` : envoie à House Sync (`POST /api/journal/heating|shutters`, `SYNC_URL`) chaque activation du chauffage et chaque ordre de volet ; `lib/heatingLog.ts` et `lib/shutterLog.ts` les relisent dans les tables `heating_log` et `shutter_log`.
- `repositories/boxRepository.ts` : les appareils de la box (maison, invités, connexions), lus dans les tables que House Sync remplit ; écrit seulement l'ajout ou le retrait d'un appareil de la maison (action de l'utilisateur). Détail : `src/routes/CLAUDE.md` (« Invités de la box »).
- `lib/*Client.ts` : clients des équipements (Hue, Kasa, switch ES208GP, climatisations Mitsubishi, zoom optique des caméras Reolink). Le switch ES208GP limite ses sessions et ne les libère jamais seul : `switchClient` réessaie la fermeture (`logout.cgi`) 3 fois, 1 s d'intervalle, sans jamais lever d'erreur.
- `services/zoomService.ts`, `routes/zoom.ts` : le zoom optique des caméras à objectif motorisé (`CAMERA_ZOOMS`, `pommier:7` en production ; `none` le coupe) ; le mot de passe de la caméra n'est jamais journalisé ni rendu.
- `services/zoomPauseService.ts` : tant qu'une caméra n'est pas au grand angle, l'enregistreur (`RECORDER_URL`) met ses analyses en pause ; un tour au démarrage puis chaque minute (minuteur `unref`, comme les autres). Détail : `src/routes/CLAUDE.md` (« Zoom optique »).
- `services/zoomIdleService.ts`, `services/liveViewersService.ts` : le zoom d'une caméra dont personne n'a ouvert le direct depuis 5 min revient au grand angle (tour toutes les 30 s). Détail : `src/routes/CLAUDE.md` (« Zoom optique »).
- `lib/backupFiles.ts` : envoi d'un fichier du disque backup, jamais hors du disque, avec `Range`.

## Swagger

- `GET /docs` (Swagger UI) et `GET /openapi.json` : **derrière la même protection** que le reste (cookie de session ou `X-House-Key`), jamais publics. Ouvrir d'abord la WebApp (le cookie est posé), puis `https://<adresse>:8080/docs` ; « Authorize » accepte aussi la clé (`X-House-Key`).
- Fichiers de Swagger UI : `/docs/swagger-ui.css` et `/docs/swagger-ui-bundle.js`, pris dans `node_modules/swagger-ui-dist`. L'image Docker supprime les `.map` et les bundles inutilisés.
- L'API ne pose aucun en-tête `Content-Security-Policy` : la page `/docs` a un script en ligne, à adapter si une CSP est ajoutée un jour.

## Copies assumées

À changer des deux côtés :

- `lib/sun.ts` et `sync/src/sun.ts`.
- `lib/cameraOrder.ts` et `sync/src/cameraOrder.ts`.

## Ajouter un service

- Requête dans `repositories/`, règle dans `services/`, fichier dans `routes/` monté dans `routes/index.ts`.
- Son chemin dans `SECURED_PATHS` s'il exige la clé.
- Sa ligne dans `openapi/routes.ts` (chemin au format `/x/{id}`, méthode, groupe, `secured`, paramètres, corps, codes d'erreur) : `openapi/docs.test.ts` échoue si une route montée n'est pas décrite, si une route décrite n'existe pas ou si `secured` contredit `SECURED_PATHS`.
- Ce qu'il change pour l'utilisateur dans la page concernée de `../../docs/` (règle de `../../../CLAUDE.md`).

## Tests

- `npm test` (`node:test`, un `nom.test.ts` à côté de chaque fichier) ; `npm run test:coverage` échoue sous 100 % (hors `src/testing/` et `src/index.ts`).
- Aucun réseau réel : tous les équipements sont simulés.
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage`.
- Déploiement : `../docs/deploiement.md`.
