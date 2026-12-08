# sync/web – la page de House Sync

Projet Vite + React + TypeScript à part, mêmes conventions que la WebApp (`../../../../CLAUDE.md`). Compilé dans l'image de House Sync, servi sur le port 8081 (clé et session : `../../docs/securite.md`). Le rendu vient de **`@house/ui`** (`../../ui`) : ici, seulement les conteneurs.

## Structure

- `lib/api.ts` : services de House Sync, session par cookie. `components/App` : barre du haut, clé, huit onglets.
- **Thème** : clair par défaut, choisi par le bouton de la barre (pas le réglage du système), `localStorage` `house-theme` (`lib/useTheme.ts`), `data-theme` sur la page, comme la WebApp.
- **Seule la page affichée est chargée** (`loadTab` dans `App.tsx`), relue toutes les 15 s (sauf média ouvert). Base et Disque : `GET /api/overview?part=database` (sans parcourir le disque).

## Onglets

- **Base** : `TableSection` (`components/TableSection/CLAUDE.md`). **Disque** : `ClipsSection`. **Docker** : une fiche par conteneur. **Réglages** : `components/SettingsSection/CLAUDE.md`.
- **Machine** : adresses IP de la maison = tableau écrit à la main (`ADDRESS_ROWS` dans `App/constants.ts`) : **à tenir à jour quand une adresse change**.
- **Consommation** : en haut, les puissances mesurées en direct (`lib/liveWatts.ts` : baie, chauffage, pompe à chaleur = unité `chambre-matou` qui porte le groupe extérieur, et leur somme) ; puis graphique dans le temps (`components/EnergyChart` : « Instant » (dernière heure, une mesure par minute, `GET /api/energy-live` ; le tableau compte alors l'heure en cours), période fixe ou deux dates, sources à cocher ; lit `GET /api/energy-series`, des points par heure et les chauffes ; le total ne compte pas deux fois ce que la baie mesurée contient ; températures de `GET /api/temperatures` en pointillés sur une échelle de droite, selon les sources cochées, `TEMPERATURES` de ses constantes) puis **un seul tableau** (`components/EnergyTable`, rendu par `EnergyChart` qui lui passe la période) : les lignes sont les nœuds de l'arbre de `lib/energyTree.ts` (sous-lignes au clic), colonnes puissance du moment, énergie et coût de la période du graphique (par source ; le « reste » de la baie = baie − mini PC − caméras ; « — » pour une caméra ou une lampe seule), énergie et coût depuis le début, coût estimé par an (baie et caméras seulement : puissance du moment sur 365 jours au prix moyen d’une journée, tarifs recopiés de `../src/cameraEnergy.ts` dans `EnergyTable/constants.ts`, à changer des deux côtés), temps allumé. Un groupe somme puissances, énergies et coûts de ses enfants mais **ne somme pas** les durées (« n / m »). Le graphique ne montre que la puissance, moyennée par intervalle selon la période (`STEPS` de `EnergyChart/constants.ts` : 1 h, 3 h, 12 h, 1 jour ; les chauffes une à une seulement jusqu'à 2 jours), sans zoom ; un clic y pose un trait de lecture (`pickable` de `MultiLineChart`).
- **Automatisations** : catalogue écrit à la main (`AUTOMATIONS`) : **à tenir à jour quand une automatisation change** (`components/Automations/CLAUDE.md`).
- **Documentation** : README de `docs/` (ci-dessous) ; adresse `#doc/<page>[#<ancre>]` (`DOCS_HASH` dans `App/constants.ts`) : ouvre sur l'onglet, sauf au **rechargement** de la page, qui revient à Base et retire l'adresse (`firstTab` de `App.tsx`) ; chargé à l'ouverture seulement (`lazy`).

## Documentation

La documentation pour l'utilisateur est dans **`docs/` à la racine du dépôt**, en `README.md` qui renvoient les uns aux autres : lisible **telle quelle sur GitHub** et **dans l'onglet Documentation de House Sync, généré à partir de ces mêmes README** (une seule source : on édite les README, **jamais l'onglet**, qui n'a aucun texte en propre).

- **Génération** : `src/docs/index.ts` lit `docs/**/README.md` à la compilation (`import.meta.glob` en `?raw`), `src/docs/helpers.ts` (`buildCatalog`) en tire le sommaire : les rubriques sont les liens de `docs/README.md`, les pages et groupes (`- **Groupe**`) ceux du README de chaque rubrique, dans leur ordre. Un README absent des sommaires n'est pas dans l'onglet (le contrôle `check-docs.mjs` l'interdit).
- **Accès à `docs/` au build** : en local et sur GitHub (job `sync/web` de `.github/workflows/stack.yml`) le chemin relatif suffit. **Docker** : `docs/` est hors du contexte (`code/stack`) ; `deploy.sh` l'envoie dans `house-docs` (copie neuve à chaque envoi de `sync`, jamais dans `data/`) et le `Dockerfile` de `sync` le copie en `/repo/docs` en reproduisant la disposition du dépôt (`/repo/code/stack/sync/web`) pour que le même chemin relatif marche. Un changement dans `docs/` désigne `sync` pour `deploy.sh` en mode auto.
- **Rendu** : `components/Markdown` (analyseur maison : titres avec ancre `doc-<slug>`, listes sur deux niveaux, tableaux, citations, code, liens, images `![texte](img/x.png)` des dossiers `img/` de `docs/` compilées avec l'onglet ; **pas de HTML**), `components/Mermaid` (`securityLevel: 'strict'`, chargé au premier schéma, code affiché si le dessin échoue). Liens relatifs `../x/README.md#ancre` résolus depuis la page ouverte ; un lien qui sort de `docs/` s'affiche en texte simple.
- **Public** : les fichiers de la page sont servis sans session (`web/dist`) : le texte de la documentation (adresses du réseau local comprises) est lisible sans la clé par qui atteint le port 8081. Rien de secret n'y figure.
- **Règle** : tout changement visible (écran, bouton, couleur, réglage, adresse, montage, automatisation) met à jour la page concernée de `docs/`, ses liens et son sommaire. Les `CLAUDE.md` restent la doc pour développeur.
- **Pages** : `docs/<N-rubrique>/[<groupe>/]<id>/README.md`, une par sujet, listée dans le `README.md` de sa rubrique (titre et une ligne). En haut : liens vers `docs/README.md` et la rubrique ; en bas : « Précédente » / « Suivante ». Liens entre pages : chemins relatifs vers le `README.md` cible.
- **Fond** : français simple pour l'utilisateur, sans nom de fichier source ni secret (adresses du réseau local permises). **Pas de coût ni de prix d'achat** (demande de l'utilisateur) ; le coût estimé d'une fonction de l'application (journal du chauffage, arbre de consommation) se décrit.
- **Schémas** : blocs ```` ```mermaid ```` `flowchart` (un `subgraph` par panneau ou carte, libellés entre guillemets doubles). Câblage : une liaison par fil (« broche → broche · fil couleur ») et, dans la page, le tableau de brochage, qui reste la référence exacte. **À tenir à jour avec la pile** (caméras, conteneurs, ports).
- **Contrôle** : `node code/stack/tools/check-docs.mjs` (sans dépendance ; la même structure fait marcher l'onglet) vérifie que chaque lien relatif mène à un fichier (et son ancre à un intertitre), que chaque rubrique est dans `docs/README.md` et chaque page dans le sommaire de sa rubrique, et que les blocs sont fermés. À lancer avant de pousser.

## Tests et développement

- `npm run test:coverage` **échoue sous 100 %** sur `src/**` (pas `@house/ui`). Config dans `vite.config.ts` (clé `test`). Hors couverture : `main.tsx`, `types.ts`, `lib/fixtures.ts`, `test-setup.ts`.
- `lib/api.ts` se teste avec un `fetch` simulé, les conteneurs avec `vi.mock('@/lib/api')` ; `mermaid` est simulé (rien ne se dessine sous jsdom) ; `docs/helpers.test.ts` vérifie aussi que le vrai sommaire se construit.
- Dev : `npm run dev` (HTTPS sur 5181 avec le certificat de `data/certs`, services relayés vers House Sync).
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage && npm run build`.
