# House – système domotique de la maison

Dépôt du **système domotique** de la maison (caméras, lumières, volets, clims, prise). Tout est dans `code/stack/` : la **pile** Docker en service sur le mini PC (go2rtc, enregistreur `motion`, House Sync, House API et sa WebApp), le paquet de composants `@house/ui`, le paquet d'objets 3D `@house/objects` (et sa galerie), le Claude du mini PC (scan des clips, chat, récaps ; lecture seule). À côté, `code/volet-clim/` (boîtier ESP32 pour un proche). La racine ne garde que cette doc, `.github/` et `.claude/`.

```
Caméras Reolink RLC-810A / RLC-811A (PoE, un RJ45 chacune)
   ▼
Deux switchs PoE TP-Link ES208GP, reliés à la box
   ▼
Mini PC ACEMAGIC K1 (Ubuntu Server) : Docker Compose
   │   WebApp (https://mini.local:8080) · House Sync (https://mini.local:8081)
   ▼
Box Freebox : internet, WiFi, VPN WireGuard (un seul port UDP)
   ▲
Téléphone, hors de la maison
```

## Deux documentations

- **Pour le développeur** : les `CLAUDE.md` (un par dossier) et `code/stack/docs/*.md`. Ils décrivent le code, ses règles et ses pièges.
- **Pour l'utilisateur** : le dossier **`docs/`** à la racine, des `README.md` qui renvoient les uns aux autres (lisibles sur GitHub **et affichés dans l'onglet Documentation de House Sync, généré à partir d'eux** : `docs/README.md`, une rubrique par dossier, une page par sujet, schémas en Mermaid). Elle explique le système, chaque écran (boutons, indicateurs, couleurs, réglages), les montages électroniques et l'exploitation, en français simple, sans nom de fichier source ni secret, sans coût ni prix d'achat. Règles : `code/stack/sync/web/CLAUDE.md`, « Documentation ».

## Où est la doc pour développeur

| Sujet | Fichier |
|---|---|
| Pile Docker (conteneurs, règles, commandes) | `code/stack/CLAUDE.md`, `code/stack/README.md` |
| Accès distant, pare-feu, SSH, HTTPS | `code/stack/docs/securite.md` |
| Déploiement | `code/stack/docs/deploiement.md` |
| Un service | `CLAUDE.md` de son dossier (`api/`, `web/`, `sync/`, `sync/web/`, `motion/`, `go2rtc/`, `certs/`, `power/`, `ui/`) |
| La documentation pour l'utilisateur (README) | `docs/README.md`, règles et contrôle (`node code/stack/tools/check-docs.mjs`) : `code/stack/sync/web/CLAUDE.md`, « Documentation » |
| Composants partagés et Storybook | `code/stack/ui/CLAUDE.md` |
| Objets 3D partagés et leur galerie (.glb) | `code/stack/objects/CLAUDE.md` |
| Lumières Hue | `code/stack/docs/hue.md` |
| Mangeoire de la volière (ancien projet à servos : montage, broches) | `code/stack/docs/mangeoire.md` |
| Caméra du salon (carte ESP32, firmware PlatformIO) | `code/stack/camera-salon/CLAUDE.md` |
| Démo en ligne de la WebApp (GitHub Pages, données fictives) | `code/stack/web/CLAUDE.md` (« Démo »), `.github/workflows/pages.yml` |
| Claude du mini PC (scan, chat, récaps) | `code/stack/remote/README.md` |
| Boîtier volet + clim (ESP32, Somfy RTS + infrarouge, pour un proche) | `code/volet-clim/CLAUDE.md` |

## Règles

- **Le code fait foi** : si la doc le contredit, corriger la doc.
- Une information vit à **un seul endroit**, les autres fichiers y renvoient. Les `CLAUDE.md` restent la doc pour développeur ; `docs/` est la doc pour l'utilisateur (elle reprend les faits utiles avec ses mots, sans renvoyer au code).
- Tout changement de comportement met à jour le `CLAUDE.md` du dossier.
- **Tout changement de comportement visible** (un écran, un bouton, une couleur, un réglage, une adresse, un montage, une automatisation) met aussi à jour **la page concernée de `docs/`**, ses liens et son sommaire, puis `node code/stack/tools/check-docs.mjs` doit passer.
- **Jamais supprimer ni écraser** de `code/stack/data/` sans copie préalable et accord de l'utilisateur.

## Commandes

Pile Docker et déploiement : `code/stack/CLAUDE.md`. Dans chaque paquet (`code/stack/api`, `sync`, `sync/web`, `web`, `ui`, `objects`, `motion`) :

```
npm ci                    # une fois
npm run typecheck         # tsc
npm run lint              # eslint
npm run test:coverage     # seuil de 100 % (api, sync, sync/web, web, ui, objects) ; motion : npm test
npm run build             # web, sync/web, objects ; ui : npm run build-storybook
```

## Conventions de code

Communes à `code/stack/web`, `sync/web` et `ui` (composants dumb des deux apps, avec Storybook).

- **Un dossier par composant** : `Nom.tsx` (conteneur : état, hooks, handlers), `UI.tsx` (rendu pur), `helpers.ts`, `constants.ts` (valeurs, classes Tailwind), `types.ts`, `index.ts` (export par défaut + types).
- `UI.tsx` n'a ni état métier ni calcul.
- Fonctions fléchées partout, jamais `function`. `export default` en fin de fichier de composant.
- Alias `@/` = `src/` du paquet hors du dossier courant, `./` dedans, jamais `../` (sauf entre composants de `ui`, et dans `api/` qui n'a pas d'alias : Node sans compilation). On importe le dossier d'un composant.
- Tailwind uniquement, couleurs de la maison dans `code/stack/ui/src/tokens.css` (clair et sombre). Une seule classe par propriété sur un élément.
- TypeScript strict, pas de `any`.
- Mobile de 360 à 1024 px, puis `lg:` seulement (jamais `sm:` ni `md:`).

## Pièges

- `typescript` bloqué en **~6.0** (`typescript-eslint` n'accepte pas la 7).
- Shell Bash de Claude Code : éviter les gros heredocs avec apostrophes.
- Fins de ligne : beaucoup de fichiers sont en CRLF, les garder.
