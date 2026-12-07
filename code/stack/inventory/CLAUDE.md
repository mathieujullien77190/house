# Inventory – inventaire de la maison (maquettes)

Projet : répertorier tout ce qu'il y a dans la maison (objets, boîtes, meubles, pièces). **Rien n'est codé ni déployé** : ce dossier ne contient que des maquettes SVG (`design/`) et le `package.json` de la future app (dépendances jamais installées, aucun fichier de configuration encore).

## Pile prévue

`package.json` : Next 16 (React 19), TypeScript ~6.0, Tailwind 4 (par `@tailwindcss/postcss`), ESLint 10 (`eslint-config-next`, `typescript-eslint`, `eslint-config-prettier`), Prettier (`prettier-plugin-tailwindcss`), `@house/ui` pour les couleurs et composants. Mêmes versions que `web/`.

- **SQLite** : `node:sqlite` de Node 24, comme `api/` et `sync/` ; aucune dépendance npm.
- **Vite** : Next compile avec son propre outil (Turbopack), Vite ne sert qu'aux tests (Vitest, Testing Library, jsdom, comme `web/`).
- Port 8082 en développement (8080 : WebApp, 8081 : House Sync).

## Maquettes

`design/` : maquettes SVG, toutes réunies dans `design/index.html` (à ouvrir dans un navigateur ; boutons Les deux / Téléphone / Ordinateur), liste et aperçu dans `design/README.md`. Douze écrans téléphone (`design/mobile/`, 360 px) et onze écrans ordinateur (`design/desktop/`, 1280 px ; l'écran « Plus » y devient le menu de gauche).

- **Ne pas modifier les SVG à la main** : ils sont produits, avec `index.html`, par `design/generate.mjs` (`node design/generate.mjs`, sans dépendance). Les blocs de contenu y sont écrits une fois et posés dans les deux largeurs, ce qui garde le mobile et le bureau d'accord (app responsive : une colonne jusqu'à 1024 px, colonnes ensuite, `lg:` seulement).
- **Repères des composants existants** (bouton « Composants existants » de `index.html`, groupes `class="hl"` cachés dans chaque SVG) : rouge plein = composant de `@house/ui` utilisable tel quel (`ui()` dans le script) ; orange pointillé « ≈ » = composant qui fait presque le travail, à adapter (`near()`) ; sans repère = à créer. La liste et ce qui manque à chacun : légende de `index.html`. À tenir à jour quand `@house/ui` gagne un composant.
- SVG sans mise en page automatique : les largeurs de texte sont estimées (`tw`), un texte trop long est coupé (`fit`).
- Couleurs : copie en dur du thème clair de `ui/src/tokens.css`. QR codes et codes-barres : dessins tirés au sort, non lisibles.
