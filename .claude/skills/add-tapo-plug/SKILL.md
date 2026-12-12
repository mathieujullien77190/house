---
name: add-tapo-plug
description: Ajouter une prise Tapo P110 (mesure seule) à la maison. Trouve son adresse, réserve son bail DHCP sur la Freebox, la câble dans l'API, House Sync, l'onglet Consommation, la liste des adresses et la doc, l'ajoute aux appareils de la maison (Box), puis déploie. À utiliser quand l'utilisateur dit "j'ai ajouté une prise", "nouvelle prise Tapo", "rajoute une prise pour ...". Ce skill est tenu à jour au fil des demandes.
---

# Ajouter une prise Tapo P110 (mesure seule)

Modèle : la prise du **bureau** (`DESK_HOST`, `/desk`, appareil `bureau`, source `desk`), copie de celle du **frigo** (`FRIDGE_HOST`, `/fridge`, `frigo`, `fridge`). Pour retrouver tous les points à toucher : `git show d2b63bb 1234ae1 b7dd144 90a3099` (frigo) et `grep -rn -i "desk" code/stack --include=*.ts --include=*.tsx --include=*.yml -l` (bureau).

**Toujours en lecture seule** (seule exception, voulue par l'utilisateur le 12 déc 2026 : la prise du frigo a un `PUT /fridge {on}`, bouton « Frigo » du groupe Vacances) : jamais d'ordre marche / arrêt (couper une prise de mesure peut tout couper). Une prise commandée (comme celle du chauffage) est un autre travail.

Demander à l'utilisateur seulement ce qu'on ne peut pas trouver : ce que la prise alimente (nom court et liste de ce qui est branché).

## 1. Trouver la prise

La prise doit déjà être dans l'appli Tapo (même compte, « compatibilité tierce » activée : Moi → Tapo Lab). Son adresse est inconnue : balayer le réseau depuis le mini PC puis lire le voisinage ARP ; les Tapo ont la MAC `60:15:6f:…`.

```
ssh mathieu@192.168.1.139 'for i in $(seq 1 254); do ping -c1 -W1 192.168.1.$i >/dev/null 2>&1 & done; wait; ip -4 neigh show | grep -i 60:15:6f'
```

Mieux : balayer aussi le `handshake1` (200 = Tapo prête, 403 = Tapo à qui il manque la manip du 5 bis) : `for i in $(seq 2 254); do (curl -s -m 1 -o /dev/null -w "%{http_code} 192.168.1.$i\n" -X POST http://192.168.1.$i/app/handshake1 --data-binary 0123456789abcdef | grep -v ^000) & done; wait`. Écarter les adresses déjà connues (`.114` baie, `.101` frigo, `.7` bureau, `.136` machine à laver, `.200` chauffage). Une seule nouvelle : c'est elle ; sinon demander. **Piège** : une prise derrière le répéteur WiFi (`repeteur-relais-chauffage`) apparaît avec la MAC du répéteur ; ne jamais réserver un bail avec elle. Demander la vraie MAC (appli Tapo) ou rapprocher la prise de la box.

## 2. Bail DHCP (Freebox)

Réserver l'adresse trouvée pour la MAC (l'application « House » de la box a le droit). Depuis le mini PC, dans le conteneur `api` (le jeton reste dans son environnement, ne jamais l'afficher) : défi `GET /login/`, session `HMAC-SHA1(FREEBOX_APP_TOKEN, défi)`, puis `POST /dhcp/static_lease/` `{mac, ip, comment}` après avoir vérifié (`GET`) que le bail n'existe pas. Script de référence : `lib/freebox.ts` pour la connexion. Lancer par `cat script.js | ssh mathieu@192.168.1.139 'cd ~/house/code/phase0 && docker compose exec -T api node -'`.

## 3. `.env` du mini PC

Ajouter `<NOM>_HOST=<ip>` au `.env` de `~/house/code/phase0` (jamais le réécrire : ajouter une ligne, sans afficher les secrets). Le compte `TAPO_EMAIL` / `TAPO_PASSWORD` est déjà là.

## 4. Code (même schéma que le frigo et le bureau)

- **API** : `config.ts` (`<nom>Plug`), `app.ts`, `routes/<nom>.ts` (copie de `desk.ts`), `routes/index.ts` (import, `Services`, `SECURED_PATHS`, `router.use`), `openapi/routes.ts` ; `routes/CLAUDE.md`.
- **Compose** : `docker-compose.yml` (variable de l'`api`) et `.env.example` ; un changement du compose se déploie avec `./deploy.sh --skip-checks --compose`.
- **House Sync** : `power.ts` (`fetch<Nom>Power`), `rackEnergy.ts` (appareil, clé `<nom>_energy_since`, `read…`, `create…`, et l'ajouter à l'exclusion de `readRackInside`), `energySeries.ts` (source, exclue de `machine`), `page.ts` (`/api/<nom>-energy`), `app.ts` (relevé chaque minute, `liveSeries`, `watts` de la page) ; `sync/src/CLAUDE.md`.
- **House Sync (page)** : `types.ts` (`EnergySource`), `lib/api.ts`, `App.tsx` / `UI.tsx` / `types.ts` du composant `App`, `EnergyChart/constants.ts` (source et défaut), `lib/energyTree.ts`, `lib/liveWatts.ts`, `App/constants.ts` (`ADDRESS_ROWS`, la liste des adresses de l'onglet Box).
- **Doc pour l'utilisateur** (`docs/`) : glossaire (nombre de prises Tapo), matériel, réseau (adresse), `sync-base` (`machine_energy`), `sync-consommation` (chiffre du haut, bouton de source, ligne de l'arbre). Puis `node code/stack/tools/check-docs.mjs`.

## 5. Appareils de la maison (Box)

Ajouter la prise aux appareils de la maison pour qu'elle ne passe pas pour un invité : `PUT /box/known` `{"mac": "<MAC>"}` (derrière la clé de l'API ; depuis le conteneur `api`, avec `X-House-Key`, sur son port local). Vérifier avec `GET /box/known`.

**Type « Prise »** : une nouvelle prise arrive avec le type `workstation` (famille « Ordinateurs » de l'onglet Box). Le passer à `outlet` sur la Freebox (même `PUT /lan/browser/pub/<id>`, `{host_type: "outlet"}`) : elle range alors l'appareil dans la famille « Prises ».

**Nom lisible** : toutes les Tapo s'appellent « P110 » dans l'onglet Box de la WebApp. Les renommer sur la Freebox (`PUT /lan/browser/pub/<id>` `{primary_name}`, id `ether-<mac>`, même session que le bail) : `prise-baie-reseau`, `prise-frigo`, `prise-bureau`, `prise-<nom>`. L'onglet Box de la WebApp (`BoxPanel`) liste les appareils de la maison et les baux statiques : la prise y apparaît seule une fois le bail et l'ajout faits.

## 5 bis. Dire à l'utilisateur de faire la manip « Compatibilité tierce »

**Toujours le demander**, dès que le bail est réservé, sans attendre de constater le 403 : une prise ajoutée après l'activation du réglage répond 403 à `handshake1` (`/desk` ou `/<nom>` en 502, « — W » dans House Sync) tant que le réglage n'a pas été coupé puis rallumé. Seul l'utilisateur peut le faire : dans l'appli Tapo, Moi → Tapo Lab → Compatibilité tierce, **désactiver, attendre quelques secondes, réactiver**. Ensuite reteste : `curl -s -o /dev/null -w "%{http_code}" -X POST http://<ip>/app/handshake1 --data-binary 0123456789abcdef` depuis le mini PC doit rendre 200.

## 6. Déployer et vérifier

Skill **deploy** (`--compose` s'il y a eu un changement de compose). Puis, depuis le conteneur `api`, `GET /<nom>` doit rendre `watts`, `on`, `rssi` ; sinon : 403 = la manip du 5 bis n'est pas faite ; 502 = prise injoignable.

Les tests unitaires (fixtures `config.test.ts`, `app.test.ts`, `liveSeries.test.ts`, etc.) et la couverture à 100 % ne se font qu'au **push** (skill push).

## 7. Mémoire

Noter dans `tapo-p110-rack-plug.md` (mémoire) : adresse, MAC, ce qu'elle alimente, date.

## Prises connues

| Prise | Adresse | MAC | Variable | Appareil Sync |
|---|---|---|---|---|
| Baie réseau | .114 | 60:15:6f:65:89:46 | `TAPO_HOST` | `baie` |
| Frigo | .101 | 60:15:6f:65:91:d0 | `FRIDGE_HOST` | `frigo` |
| Bureau (PC fixe, 2 écrans, 2 ESP32) | .7 | 60:15:6f:65:94:8c | `DESK_HOST` | `bureau` |
| Machine à laver | .136 | 60:15:6f:65:8d:4e | `WASHER_HOST` | `lave-linge` |
| Chauffage volière (commandée, derrière le répéteur ; passée de .201 à .200 le 11 déc) | .200 | 60:15:6f:65:80:21 | `PLUG_HOST` | `chauffage` |

## Journal des demandes

- 11 déc 2026 : prise de la machine à laver (`WASHER_HOST`, `/washer`, source `washer`, appareil `lave-linge`, ligne « Machine à laver (mesurée) », bail `.136`, `outlet`, `prise-machine-a-laver`). Le tableau « Par an » prend la moyenne mesurée dès 6 h (pas la puissance du moment : au repos elle ne dit rien). Pour tout appareil sur une prise : penser aussi à `readRackInside` et à l'exclusion « machine » de `energySeries.ts`.
- 11 déc 2026 : la manip « Compatibilité tierce » est à demander à l'utilisateur à chaque nouvelle prise (étape 5 bis) ; elle avait manqué pour le bureau.
- 11 déc 2026 : prise du bureau (premier passage par ce skill ; bail réservé par script via l'API Freebox, ajout aux appareils de la maison, renommage des trois prises sur la Freebox, type `outlet` pour la famille « Prises » de l'onglet Box).
