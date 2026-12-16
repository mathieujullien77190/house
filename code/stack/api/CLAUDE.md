# api – House API

Express 5 en TypeScript, Node 24 (pas de compilation). Sert aussi la WebApp compilée (`web/dist`) sur le port 8080, et, pour la télé, un second serveur HTTP sur 8083 qui ne sert que la vidéo diffusée (`lib/castMedia.ts`, ouvert par `index.ts` ; `../docs/securite.md`).

- Règles de la pile (qui écrit quoi, direct, données) : `../CLAUDE.md`.
- Clé, session par cookie, HTTPS, pare-feu : `../docs/securite.md`.
- Les routes une à une et les équipements : `src/routes/CLAUDE.md` (« Repérés par Claude », « Chat de Claude et récaps », « Invités de la box », « Zoom optique »).

## Règles

- **N'écrit dans la base que ses propres états, jamais une observation** : une action de l'utilisateur ou l'état d'une automatisation qui tourne seule (`Database.run`, table `house_state` via `lib/docStore.ts`, ajout d'un appareil à la maison) ; jamais le disque backup, jamais une observation (c'est House Sync). Base pas prête : 503. Les ordres de la page « Chez Matou » n'écrivent jamais la base.
- `config.ts` est le seul endroit qui lit les variables d'environnement.
- `data/house` (volume `STATE_DIR`) est à créer avec l'utilisateur qui lance Docker : le conteneur écrit en `node` (uid 1000). Il n'est plus écrit : tous les documents sont dans `house_state`.
- **`server.ts`** : en HTTPS, HTTP/2 (tous les directs MJPEG d'un onglet sur une seule connexion). Express ne répond pas aux requêtes HTTP/2 de Node : un relais, dans le même processus, les renvoie à Express qui n'écoute que sur `127.0.0.1`. Le relais écrase les `X-Forwarded-*` reçus ; Express ne les croit que de loopback (`trust proxy`, `app.ts`) : `req.ip` (clé, `lanGuard`) est l'adresse du client. Ne pas contourner ce relais.
- **Clés** : `requireKey` compare `X-House-Key` en temps constant (ou la session) et limite les clés fausses par adresse (429). `CLAUDE_KEY` (`middleware/claudeKey.ts`) ne vaut que pour une liste blanche de routes. `LAN_KEY` : page invité du réseau (`middleware/lanGuard.ts`). Détail : `src/routes/CLAUDE.md`.
- `lib/*Client.ts` : clients des équipements. Le mot de passe d'une caméra ou le jeton de la Freebox ne sont jamais journalisés ni rendus.
- `lib/backupFiles.ts` : envoi d'un fichier du disque backup, jamais hors du disque, avec `Range`.
- Minuteurs des services : `unref`, et `start()` rend de quoi les arrêter.

## Swagger

- `GET /docs` et `GET /openapi.json` sont **derrière la même protection** que le reste (cookie de session ou `X-House-Key`), jamais publics. Fichiers de Swagger UI servis depuis `swagger-ui-dist` (aucun CDN) ; l'image Docker supprime les `.map` et les bundles inutilisés.
- L'API ne pose aucun en-tête `Content-Security-Policy` : `/docs` a un script en ligne, à adapter si une CSP est ajoutée.

## Copies assumées

À changer des deux côtés : `lib/sun.ts` et `sync/src/sun.ts` ; `lib/cameraOrder.ts` et `sync/src/cameraOrder.ts` ; les constantes de `lib/heatingSettings.ts` et `sync/src/cameraEnergy.ts`.

## Ajouter un service

- Requête dans `repositories/`, règle dans `services/`, fichier dans `routes/` monté dans `routes/index.ts`.
- Son chemin dans `SECURED_PATHS` s'il exige la clé.
- Sa ligne dans `openapi/routes.ts` : `openapi/docs.test.ts` échoue si une route montée n'est pas décrite, si une route décrite n'existe pas ou si `secured` contredit `SECURED_PATHS`.
- Ce qu'il change pour l'utilisateur dans la page concernée de `../../docs/` (règle de `../../../CLAUDE.md`).

## Tests

- `npm test` (`node:test`, un `nom.test.ts` à côté de chaque fichier) ; `npm run test:coverage` échoue sous 100 % (hors `src/testing/` et `src/index.ts`).
- Aucun réseau réel : tous les équipements sont simulés.
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage`. Déploiement : `../docs/deploiement.md`.

## Telegram

`lib/telegram.ts` : chaque `aiChat.notify` (alertes des caméras, départs et retours, appareil WiFi bloqué, ouverture pendant une absence, portail ou portillon ouvert ; pas les réponses ni les récaps) est copié sur le bot de l'utilisateur, branché dans `app.ts`. Envoi seul, sans attente, 10 s au plus. `TELEGRAM_BOT_TOKEN` et `TELEGRAM_CHAT_ID` dans le `.env` du mini PC ; sans les deux, rien. Le jeton est dans l'adresse de l'API : ne jamais la journaliser.

## Détecteurs d'ouverture (Zigbee)

`services/zigbeeService.ts` + `lib/zigbeeBus.ts` (MQTT) + `routes/zigbee.ts`. Zigbee2MQTT et `mosquitto` sont dans le compose sous le profil `zigbee` (`.env` : `COMPOSE_PROFILES=zigbee`, `ZIGBEE_DEVICE`) ; sans eux, `GET /zigbee` répond `online: false`.

- Les emplacements et leurs noms sont dans `OPENINGS` ; les mêmes identifiants sont dans la vue 3D de la WebApp (`contactSensorAt`). Le `friendly_name` Zigbee2MQTT d'un capteur est l'identifiant de son emplacement.
- Chaque ouverture et fermeture est envoyée à House Sync (`journalPost('openings', …)`), qui la range dans `opening_log` (avec la pile et l'absence).
- « Associer » ouvre le réseau 254 s ; le premier capteur interrogé avec succès est renommé, le réseau se referme.
- La nuit, une ouverture allume (`DOORS` d'`entranceService`) : porte d'entrée → « Entrée dehors », lampe « Entrée » et projecteur (pas le sas) ; porte du sas → sas seul ; portillon → « Entrée dehors » et projecteur ; portail → « Entrée dehors » et projecteur. 10 minutes tant que rien ne se referme ; une porte, le portillon ou le portail refermé éteint 2 minutes après ce qu'il a allumé (`farewell`). La lampe « Entrée » allumée à la main n'est jamais reprise. Ses ordres sont annoncés à House Sync (`announcedHue` d'`app.ts`). Le portail refermé la nuit rallume « Entrée dehors » et le projecteur 2 minutes, même en absence (`relight`). Tant que la porte d'entrée, le portillon ou le portail reste ouvert la nuit, « Entrée dehors » reste allumée (`keeps`).
- Hors absence, le portail ou le portillon qui s’ouvre poste un message au chat et sur Telegram, jour et nuit (`createGateNotice`, un par capteur et par minute au plus).
- Une ouverture pendant une absence (« Je pars » ou mode vacances) lance l'intrusion (`intrusionService`, alarme muette si la détection du salon est réglée muette), poste un message au chat et sur Telegram (un par capteur et par minute au plus) et signale l'emplacement (`alert`) à la vue 3D jusqu'à la fin de l'absence, même refermé (`openedAt` comparé à `awaySince`). Un capteur retiré ne garde pas son dernier état.
