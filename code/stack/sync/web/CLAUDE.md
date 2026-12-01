# sync/web – la page de House Sync

Projet Vite + React + TypeScript à part, mêmes conventions que la WebApp (`../../../../CLAUDE.md`). Compilé dans l'image de House Sync, servi sur le port 8081 (clé et session : `../../docs/securite.md`). Le rendu vient de **`@house/ui`** (`../../ui`) : ici, seulement les conteneurs.

## Structure

- `lib/api.ts` : services de House Sync, session par cookie.
- `components/App` : `TopBar` toujours visible (titre, onglets, heure de mise à jour, bouton 🌙 / ☀️ du thème, « Quitter » ; sur téléphone, un menu « sandwich »), la clé, puis sept onglets.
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
    - **groupes fermés au départ** ; source absente = pas de branche ; aucune source = un message.
- **Docker** : une fiche par conteneur.
- **Automatisations** : tout ce qui agit ou tourne tout seul dans la maison (House Sync, enregistreur, House API, pont Hue, systemd, Docker), un bloc par service (`components/Automations/CLAUDE.md`). Catalogue écrit à la main (`AUTOMATIONS`) : **à tenir à jour quand une automatisation change**.
- **Réglages** : `SettingsSection` (`components/SettingsSection/CLAUDE.md`).
- **Documentation** : la doc du système **pour l'utilisateur** (voir plus bas).

## Documentation

- **Règle** : tout changement de comportement visible (écran, bouton, couleur, réglage, adresse, montage, automatisation) met à jour la page concernée de `src/docs/pages/`. Les `CLAUDE.md` restent la doc pour développeur ; ces pages disent les mêmes faits pour l'utilisateur, en français simple, sans nom de fichier source ni secret (adresses du réseau local permises).
- **Pages** : `src/docs/pages/<rubrique>/[<groupe>/]NN-<id>.md`, une par sujet. `NN` = ordre, `<id>` unique dans toute la doc (liens `[texte](#id)`). Première ligne `# Titre` (le sommaire), intertitres `##` (lus par la recherche). Titres des dossiers : `FOLDER_TITLES` (`src/docs/constants.ts`). Le catalogue (`src/docs/index.ts`, `buildCatalog`) les lit par `import.meta.glob` (`?raw`) : ajouter un fichier suffit.
- **Rubriques**, dans cet ordre : vue d'ensemble, caméras, maison (le général), applications (un écran par page : WebApp, House Sync, Chez Matou), schémas électroniques, exploitation.
- **Markdown** : rendu maison (`Markdown` de `@house/ui`) : titres, paragraphes, listes (un niveau), gras, italique, code, tableaux, encadrés `>`, liens ; une ligne seule `{{schema:<id>}}` pose un schéma.
- **Schémas** (`src/docs/diagrams/`) : `architecture.ts` (`arch-materiel`, `arch-interfaces`) et `architectureParts.ts` (`arch-logiciel`, `arch-reglages`), `shutters.ts` (`volets-*`, `voletclim-*`), dessinés par `ArchDiagram` ; `wiring.ts` (`cablage-*`), dessinés par `WiringDiagram`. Repris de l'ancien site du port 8082 (supprimé), **à tenir à jour avec la pile** (caméras, conteneurs, ports).
- `helpers.test.ts` vérifie que chaque lien interne mène à une page et chaque `{{schema:…}}` à un schéma.
- **Conteneur** `components/Documentation` : page affichée (gardée dans l'adresse, `#doc/<id>` ; une telle adresse ouvre directement l'onglet), recherche (`filterSections` : titres, intertitres, rubriques, sans accents), menu du sommaire sur téléphone ; rendu `DocsLayout` + `Markdown`. Chargé à la demande (`lazy`, son propre fichier JS : le texte pèse ~300 ko).

## Chargement

- **Seule la page affichée est chargée** (`loadTab` dans `App.tsx`), puis relue toutes les 15 s (sauf média ouvert) ; `refreshTick` fait recharger les tableaux.
- Base et Disque : `GET /api/overview?part=database` (sans parcourir le disque). Machine : disque, processeur, caractéristiques, réseau, Hue en plus. Docker : Docker seul. Réglages et Automatisations : se lisent eux-mêmes. Documentation : rien à lire (seule la session est vérifiée).
- `MediaPanel` : clip ou image ouvert dans le panneau collant de `@house/ui` ; la vidéo démarre à l'ouverture, Fermer l'arrête.

## Tests et développement

- `npm test` (Vitest, jsdom, Testing Library) ; `npm run test:coverage` **échoue sous 100 %** sur `src/**` (pas `@house/ui`, qui a ses essais). Config dans `vite.config.ts` (clé `test`).
- `lib/api.ts` se teste avec un `fetch` simulé, les conteneurs avec `vi.mock('@/lib/api')`.
- Hors couverture : `main.tsx`, `types.ts`, `lib/fixtures.ts`, `test-setup.ts`.
- Dev : `npm run dev` (HTTPS sur 5181 avec le certificat de `data/certs`, services relayés vers House Sync).
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage && npm run build`.
