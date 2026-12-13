# web – la WebApp

Projet Vite + React + TypeScript à part, mêmes conventions que `sync/web` et `ui` (style commun : `../../../CLAUDE.md`). Compilé dans l'image de l'API, servi par elle sur le port 8080. À ouvrir en HTTPS sur l'IP du PC ou sur `localhost` : `../docs/securite.md`.

Les objets 3D qui tiennent seuls viennent de **`@house/objects`** (`../objects`, `../objects/CLAUDE.md`), lu en source comme `@house/ui` ; `vite.config.ts` impose une seule copie de three.js (`dedupe`). Le rendu vient de **`@house/ui`** (`../ui`). Ici restent les **conteneurs** (état, hooks, appels) et, pour quelques écrans propres à la WebApp (`App`, `Automations`, `ChezMatou`, `GuestPanel`…), un `UI.tsx` de mise en page.

## Fichiers clés

- `lib/api.ts` : client de House API. La clé n'est jamais gardée : l'en-tête `X-House-Key` sert le temps de la saisie, `/auth` ouvre la session par cookie (`../docs/securite.md`).
- `lib/useHouse.ts` : la clé et son statut, caméras, événements relus chaque seconde, **seulement ceux à montrer** (`shownClips`).
- `lib/clipShown.ts` : **la règle d'affichage d'un clip**, une seule, pour la mosaïque, la page d'une caméra et sa frise, les warnings de la vue 3D, les compteurs de non lus (pas « Clips sauvegardés », lus à part). Ne pas la dupliquer : le code et ses commentaires font foi. Pièges : `CLAUDE_SKIPPED_CAMERAS` est une copie de `--skip` de `remote/scan/house-claude-live.service` (à changer des deux côtés) ; un événement fini depuis longtemps sans clip n'est **jamais** montré ; un clip bleu (pluie) que Claude n'a pas repéré non plus.
- `lib/sharedPoll.ts`, `lib/polls.ts` : **une seule lecture par ressource** (`/events`, `/direct`, `/poe`, `/hue`, `/plug`, `/ac`, `/shutters`, `/spotlights`, `/box`, `/zigbee`…), quel que soit le nombre de composants ; chacun demande sa cadence (`usePoll`), la plus courte l'emporte. La réponse d'un ordre (`set`) remplace l'état partagé, une lecture partie avant est ignorée. **Page cachée** (`lib/usePageVisible.ts`) : plus aucun sondage ni flux MJPEG (`LiveTile`, `CameraCard`), tout reprend au retour ; de même sous la Home cachée (`PollActive`). Tout nouveau hook périodique doit respecter ça.
- `components/App` : barre du haut (`TopBar` de `@house/ui`), clé (`KeyForm`), onglets (`TABS`). Ouvre sur **Home** (`DEFAULT_TAB`), qui reste montée (cachée, sans sondage) sur les autres onglets, même sous la vue d'une caméra sur téléphone : la fermer ne reconstruit pas la 3D. Le chat de Claude est une fenêtre, pas un onglet.

## Barre du haut

- Météo : Open-Meteo lu **par le navigateur**, sans clé (`lib/useWeather.ts`) ; le brouillard est dessiné (`WiFog`), l'emoji 🌫️ ressemblant à un nuage sous Windows. Température du salon lue par sa clim (`lib/useHomeTemperature.ts`).
- **Thème** : clair par défaut, sombre par défaut dans la démo ; le réglage du système n'est **pas** suivi. Choix gardé dans `localStorage` `house-theme` (`lib/useTheme.ts`) et posé en `data-theme` : les jetons de `@house/ui/tokens.css` et le variant Tailwind `dark:` (`@custom-variant` de `src/index.css`) le suivent.

## Détail par composant

| Je travaille sur… | Je lis |
|---|---|
| Home : la maison et le jardin en 3D, les ouvertures | `Home/`, `House3D/`, `OpeningsPanel/` |
| Onglet Caméras : mosaïque, clips sauvegardés | `CameraMosaic/`, `SavedClips/` |
| Détail d'une caméra, frise | `CameraCard/`, `Timeline/` |
| Lumière, Volet, Clim, Prise, Box | `Lights/`, `ShuttersPanel/`, `AcPanel/`, `PlugPanel/`, `BoxPanel/` |
| Invité (QR code, aperçu) et la page `/chezmatou` | `GuestPanel/`, `ChezMatou/` |
| Automatisations | `Automations/` |
| Alarmes (enceinte Google Home) | `Alarms/` |
| Chat de Claude | `AiChat/` |

Chemins : `src/components/<nom>/CLAUDE.md`.

## La page « Chez Matou » et les notifications

- `main.tsx` n'affiche que `components/ChezMatou` quand le chemin est `/chezmatou` : même application, sans clé de la WebApp (clé `LAN_KEY` dans l'adresse, `lib/lanApi.ts`). Routes et garde : `../api/src/routes/CLAUDE.md`.
- Plus de notifications de mouvement (les alertes arrivent dans le chat de Claude, `components/AiChat/CLAUDE.md`). `main.tsx` désinscrit le service worker d'un appareil qui les avait activées et efface `localStorage` `house-notify`.

## Démo (GitHub Pages)

La galerie de `@house/objects` est publiée à côté, sous `/house/objets/`. **La même WebApp**, vraie ou démo, choisie **à l'exécution** (aucune variable de build : seul le chemin de base `VITE_BASE=/house/` change ; `../../../.github/workflows/pages.yml`). Publiée sur https://mathieujullien77190.github.io/house/. Une **fausse API locale** répond dans le navigateur : rien ne parle à une vraie maison. Pages de la démo : `DEMO_TABS` de `components/App/constants.ts` (pas de Box, d'Invité ni de chat de Claude ; pas de bouton de la télé non plus).

- **Le choix du mode** (`isDemo()`, `src/demo/env.ts`, relu à chaque appel) : démo si l'hôte se termine par `github.io`, **ou** `localStorage['house-demo'] === '1'`, **ou** `?demo=1` (qui pose aussi le choix). Stockage refusé : pas de démo (sauf sur `github.io`). « Voir la démo » (`components/KeyForm`) et « Quitter la démo » (`exitDemo`) posent / effacent le choix et rechargent ; pas de bouton sur `github.io` (déjà la démo, `/auth` répond 200).
- `main.tsx` appelle `installDemo()` (import dynamique, seulement si `isDemo()` : le code de la démo est un morceau à part du build) **avant** le premier rendu. Thème, onglets, bandeau et absence de Claude lisent tous `isDemo()` à l'exécution.
- `src/demo/demoFetch.ts` remplace `window.fetch` : un service de House API (`API_PREFIXES`) est servi par `src/demo/routes.ts`, un service inconnu répond 404, **toute autre requête (météo, autre site, fichier) est rejetée sur place**, sans réseau ; seule exception, `demo/cameras/*.jpg` de la même origine (sous `import.meta.env.BASE_URL`, `fetch` d'origine gardé par `installDemo`).
- **Une seule mémoire** (`createDemoState`, `data.ts`) pour toutes les pages et la vue 3D : les changements restent jusqu'au rechargement, y compris les ON / OFF des automatisations.
- Les images : `lib/live.ts` garde `setLiveSources`, la démo y met `src/demo/media.ts`. Chaque caméra a **une photo fixe** `public/demo/cameras/<caméra>.jpg` (toujours la même quoi qu'on fasse : direct, mosaïque, page d'une caméra, `/snapshot`, `/frame`) ; caméra inconnue : image SVG de repli. Ces photos sont **publiques mais floutées** (demande de l'utilisateur : flouter toute photo avant de l'ajouter) ; aucune autre vraie image n'entre dans le dépôt de la démo. Les textures passent par `import.meta.env.BASE_URL`.
- **Jamais de clé, mot de passe, adresse réelle, MAC ni coordonnée GPS dans `src/demo/`** : le dépôt est public.
- Local : `npm run dev` puis `?demo=1`, ou `VITE_BASE=/house/ npm run build` puis `npx vite preview` (sous Git Bash, préfixer `MSYS_NO_PATHCONV=1` : sinon `/house/` devient un chemin Windows).

## Développement et tests

- `npm install`, `npm run dev` (port 5180, services relayés vers l'API).
- Tests : Vitest + Testing Library + jsdom, un `*.test.ts(x)` à côté du code. `npm run test:coverage` exige **100 %** sur `src/**` (hors `main.tsx`, `types.ts`, `index.ts` de réexport).
- `@house/ui` et les hooks sont simulés (`vi.mock`). Three.js est le vrai, sauf `WebGLRenderer` et `OrbitControls` (pas de WebGL dans jsdom) ; doubles du canevas et des vidéos : `src/test/canvas.ts`. React Compiler est coupé sous Vitest (`process.env.VITEST`) : il fausserait la couverture.
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage && npm run build`. Déploiement : `../docs/deploiement.md`.
