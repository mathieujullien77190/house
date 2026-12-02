# sync/web – la page de House Sync

Projet Vite + React + TypeScript à part, mêmes conventions que la WebApp (`../../../../CLAUDE.md`). Compilé dans l'image de House Sync, servi sur le port 8081 (clé et session : `../../docs/securite.md`). Le rendu vient de **`@house/ui`** (`../../ui`) : ici, seulement les conteneurs.

## Structure

- `lib/api.ts` : services de House Sync, session par cookie.
- `components/App` : `TopBar` toujours visible (titre, onglets, heure de mise à jour, bouton 🌙 / ☀️ du thème, « Quitter » ; sur téléphone, un menu « sandwich »), la clé, puis six onglets.
- **Thème** : clair par défaut, choisi par le bouton de la barre (pas le réglage du système), gardé dans `localStorage` (`house-theme`, `lib/useTheme.ts`) et posé en `data-theme` sur la page, comme la WebApp (`../web/CLAUDE.md`).
- Tous les blocs se replient (`Collapsible`) ; « Caractéristiques » l'est au départ.

## Onglets

- **Base** : tables de la base (`TableSection` : `components/TableSection/CLAUDE.md`).
- **Disque** : clips du disque backup (`ClipsSection`).
  - Une table, deux vues (« Sauvegardés » / « Les autres », filtres caméra et date), une ligne par événement.
  - Deux versions par ligne (légère H.264 720p, original H.265 4K), regroupées par `groupClips`.
- **Machine** : caractéristiques, réseau, pont Hue (si adresse réglée), adresses IP, courbes, camemberts, arbre de consommation.
  - Courbes en direct relues toutes les 2 s ; « Processeur par thread » repliée par défaut (`cpu.perThread`, 2 min d'historique).
  - **Adresses IP de la maison** : tableau écrit à la main (`ADDRESS_ROWS` dans `App/constants.ts`) : **à tenir à jour quand une adresse change**.
  - **Arbre unique** « Consommation électrique (estimation) » (`components/EnergyTree`, `lib/energyTree.ts` : `buildEnergyTree`) :
    - racine = somme ; branches Caméras, Lampes Hue, Mini PC (processeur seul) ; une feuille par caméra et par lampe ;
    - chaque nœud : puissance (W), énergie (kWh) et coût (€) depuis le début du suivi ; un groupe somme ses enfants (puissance inconnue = 0) ;
    - une feuille ajoute « allumé 3 j 04 h 12 » (`formatDuration` de `lib/format.ts` : jours, heures, minutes ; secondes sous 1 min ; « allumé — » si jamais relevé), avec en infobulle « depuis le 2 déc. 2026 » (`onSince`) ; un groupe **ne somme pas** les durées, il montre « 6 / 8 allumés » (appareils dont l'état `on` est connu) ;
    - **groupes fermés au départ** ; source absente = pas de branche ; aucune source = un message.
- **Docker** : une fiche par conteneur.
- **Automatisations** : tout ce qui agit ou tourne tout seul dans la maison (House Sync, enregistreur, House API, pont Hue, systemd, Docker), un bloc par service (`components/Automations/CLAUDE.md`). Catalogue écrit à la main (`AUTOMATIONS`) : **à tenir à jour quand une automatisation change**.
- **Réglages** : `SettingsSection` (`components/SettingsSection/CLAUDE.md`).

## Documentation

La documentation pour l'utilisateur n'est plus dans House Sync : elle est dans **`docs/` à la racine du dépôt**, en `README.md` qui renvoient les uns aux autres (lisibles sur GitHub, sans site ni onglet).

- **Règle** : tout changement visible (écran, bouton, couleur, réglage, adresse, montage, automatisation) met à jour la page concernée de `docs/`, ses liens et son sommaire. Les `CLAUDE.md` restent la doc pour développeur.
- **Pages** : `docs/<N-rubrique>/[<groupe>/]<id>/README.md`, une par sujet, listée dans le `README.md` de sa rubrique (titre et une ligne). En haut : liens vers `docs/README.md` et la rubrique ; en bas : « Précédente » / « Suivante ». Liens entre pages : chemins relatifs vers le `README.md` cible.
- **Fond** : français simple pour l'utilisateur, sans nom de fichier source ni secret (adresses du réseau local permises). **Pas de coût ni de prix d'achat** (demande de l'utilisateur) ; le coût estimé d'une fonction de l'application (journal du chauffage, arbre de consommation) se décrit.
- **Schémas** : blocs ```` ```mermaid ```` `flowchart` (un `subgraph` par panneau ou carte, libellés entre guillemets doubles). Câblage : une liaison par fil (« broche → broche · fil couleur ») et, dans la page, le tableau de brochage, qui reste la référence exacte. **À tenir à jour avec la pile** (caméras, conteneurs, ports).
- **Contrôle** : `node code/stack/tools/check-docs.mjs` (sans dépendance) vérifie que chaque lien relatif mène à un fichier (et son ancre à un intertitre), que chaque rubrique est dans `docs/README.md` et chaque page dans le sommaire de sa rubrique, et que les blocs sont fermés. À lancer avant de pousser.

## Chargement

- **Seule la page affichée est chargée** (`loadTab` dans `App.tsx`), puis relue toutes les 15 s (sauf média ouvert) ; `refreshTick` fait recharger les tableaux.
- Base et Disque : `GET /api/overview?part=database` (sans parcourir le disque). Machine : disque, processeur, caractéristiques, réseau, Hue en plus. Docker : Docker seul. Réglages et Automatisations : se lisent eux-mêmes.
- `MediaPanel` : clip ou image ouvert dans le panneau collant de `@house/ui` ; la vidéo démarre à l'ouverture, Fermer l'arrête.

## Tests et développement

- `npm test` (Vitest, jsdom, Testing Library) ; `npm run test:coverage` **échoue sous 100 %** sur `src/**` (pas `@house/ui`, qui a ses essais). Config dans `vite.config.ts` (clé `test`).
- `lib/api.ts` se teste avec un `fetch` simulé, les conteneurs avec `vi.mock('@/lib/api')`.
- Hors couverture : `main.tsx`, `types.ts`, `lib/fixtures.ts`, `test-setup.ts`.
- Dev : `npm run dev` (HTTPS sur 5181 avec le certificat de `data/certs`, services relayés vers House Sync).
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage && npm run build`.
