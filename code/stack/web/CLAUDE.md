# web – la WebApp

Projet Vite + React + TypeScript à part, mêmes conventions que `sync/web` et `ui` (style commun : `../../../CLAUDE.md`). Compilé dans l'image de l'API, servi par elle sur le port 8080.

- À ouvrir en HTTPS sur l'IP du PC ou sur `localhost` : `../docs/securite.md`.
- Le rendu vient de **`@house/ui`** (`../ui`). Ici restent les **conteneurs** (état, hooks, appels) et, pour quelques écrans propres à la WebApp (`App`, `Automations`, `ChezMatou`, `GuestPanel`…), un `UI.tsx` de mise en page qui assemble les composants de `@house/ui`.

## Fichiers clés

- `lib/api.ts` : client de House API. La clé n'est jamais gardée : l'en-tête `X-House-Key` sert le temps de la saisie, `/auth` ouvre la session par cookie (`../docs/securite.md`).
- `src/demo/` : la démo (voir « Démo »).
- `lib/useHouse.ts` : la clé et son statut (essaie d'abord le cookie), caméras, et événements relus chaque seconde (une réponse identique ne refait pas le rendu), **seulement ceux à montrer** (`shownClips`, règle revue aussi chaque minute).
- `lib/clipShown.ts` : **la règle d'affichage d'un clip**, une seule, pour la mosaïque, la page d'une caméra et sa frise, les warnings de la vue 3D, les compteurs de clips non lus (pas « Clips sauvegardés », lus à part). Montré : regardé par le scan de Claude (`checked` de House API, jamais un clip qu'il dit vide), repéré, sauvegardé (dont l'enregistrement à la main), caméra que le scan ne regarde pas (`CLAUDE_SKIPPED_CAMERAS` ; `CLAUDE_SKIPPED_LABELS` est vide, un clip bleu ou vert attend donc lui aussi le scan : `voliere-interieur`, `voliere-exterieur`, tous leurs clips tout de suite, même en cours, comme avant ; copie de `--skip` de `remote/scan/house-claude-live.service`), ou fini depuis plus de 15 min (`CLAUDE_WAIT_SECONDS` : les clips d'avant la marque, et tous les clips quand le scan est en panne ou coupé). Toutes les couleurs attendent le scan, un clip bleu ou vert aussi (le scan les regarde toutes depuis le 1er déc 2026). **Jamais montré** : un événement fini depuis plus de 10 min (`CLIP_WAIT_SECONDS`) sans clip copié (clips coupés par le mode pluie ou brouillard ou le réglage de la caméra) : rien à voir derrière le bloc. **Jamais montré** : un clip bleu (pluie) que Claude n'a pas repéré (sauf `voliere-interieur` et `voliere-exterieur`). Un mouvement en cours d'une caméra regardée n'est pas montré (le direct le montre ; son clip peut encore devenir bleu, vert ou vide).
- `lib/sharedPoll.ts`, `lib/polls.ts` : **une seule lecture par ressource** (`/events`, `/direct`, `/poe`, `/hue`, `/hue/sensors`, `/plug`, `/ac`, `/shutters`, `/box` pour la vue 3D), quel que soit le nombre de composants ; chacun demande sa cadence (`usePoll`), la plus courte l'emporte. La réponse d'un ordre (`set`) remplace l'état partagé tout de suite, une lecture partie avant est ignorée. Arrêt quand la page est cachée (`lib/usePageVisible.ts`, `visibilitychange`) et sous la Home cachée (`PollActive`).
- Page cachée (onglet en arrière-plan, téléphone verrouillé) : plus aucun sondage (les autres hooks aussi : Lumière, Prise, Box, Automatisations, frise, enregistrement, extinction) et les flux MJPEG sont coupés (`LiveTile`, `CameraCard`), tout reprend au retour.
- `lib/useAcUnits.ts`, `lib/useShutters.ts` : lecture (partagée, `lib/polls.ts`) et ordres, entre l'onglet et la vue 3D de Home.
- `lib/usePinchZoom.ts`, `lib/useOpticalZoom.ts` : le zoom de la vue en grand d'une caméra (numérique, et optique pour une caméra à objectif motorisé) ; détail : `components/CameraCard/CLAUDE.md`.
- `lib/useBox.ts` : la Freebox (lecture, WiFi), pour l'onglet Box.
- `lib/useLampPlan.ts` : les lampes Hue à leur place (`LAMP_PLACES` de `components/Lights/constants.ts`, sinon l'ancien plan des lumières), pour la vue 3D.
- `lib/useClipThumb.ts`, `lib/useClipDuration.ts` : vignette (image fixe) et durée d'un clip, sans garder de vidéo ouverte (`components/SavedClips/CLAUDE.md`).
- `components/App` : barre du haut (`TopBar` de `@house/ui`), clé (`KeyForm`), neuf onglets (`TABS`, dont Invité et Automatisations ; plus de Box TV, télécommande retirée le 1er déc 2026 ; plus d'onglet IA : le chat de Claude est une fenêtre, `components/AiChat/CLAUDE.md`). Ouvre sur **Home** (`DEFAULT_TAB`), qui reste montée (cachée, sans sondage) sur les autres onglets, même sous la vue d'une caméra sur téléphone (rendue dans la page, par-dessus la barre : la fermer ne reconstruit pas la 3D).

## Barre du haut

- Le titre rafraîchit la page.
- Météo (`components/Weather`, `lib/useWeather.ts`) : Open-Meteo lu par le navigateur, sans clé, toutes les 15 min. Un emoji par temps, sauf le brouillard, dessiné (`WiFog` de `react-icons`, l'emoji 🌫️ ressemblant à un nuage sous Windows).
- Suivie de « · 🏠 22° » : la température du salon lue par sa clim (`lib/useHomeTemperature.ts`, `/ac`, toutes les 30 s ; rien si inconnue).
- Elle donne aussi le vent (km/h, `wind_speed_10m`) : « 💨 X km/h » par heure dans la prévision et dans l'infobulle.
- Un clic sur la météo ouvre la prévision des 24 h ; un clic ailleurs ou Échap la ferme.
- Sur téléphone, un menu « sandwich » regroupe les onglets ; météo, bouton du thème et bouton de Claude restent dans la barre.
- **Thème** : clair par défaut (fond `#e9ecf1`), sombre par défaut dans la démo (un choix gardé, clair ou sombre, reste suivi) ; le réglage du système n'est **pas** suivi. Le bouton 🌙 / ☀️ de la barre (à côté de celui de Claude) bascule clair/sombre ; le choix est gardé sur l'appareil (`localStorage` `house-theme`, `lib/useTheme.ts`) et posé en attribut `data-theme` sur la page : les jetons de `@house/ui/tokens.css` et le variant Tailwind `dark:` (`@custom-variant` de `src/index.css`) le suivent.

## Détail par composant

| Je travaille sur… | Je lis |
|---|---|
| Home : la maison et le jardin en 3D, qui suivent la maison (lampes Hue, volets, clims, heure) et se cliquent (ampoules, clims, caméras, radiateur de la cage, écrans, volets) ; lumière au choix (plein jour ou heure actuelle) ; dessinée à la demande, allégée sur téléphone | `Home/`, `House3D/` |
| Onglet Caméras : mosaïque, clips sauvegardés | `CameraMosaic/`, `SavedClips/` |
| Détail d'une caméra, frise | `CameraCard/`, `Timeline/` |
| Lumière, Volet, Clim, Prise, Box | `Lights/`, `ShuttersPanel/`, `AcPanel/`, `PlugPanel/`, `BoxPanel/` |
| Invité (QR code, aperçu) et la page `/chezmatou` | `GuestPanel/`, `ChezMatou/` |
| Onglet Automatisations : règles du pont Hue, clims programmées, chauffage, volets, récaps et alertes de Claude, chacun avec son ON / OFF | `Automations/` |
| Chat de Claude (fenêtre, bouton rond ou de la barre) : conversation avec le Claude du mini PC, alertes des caméras, récaps de la nuit et de la journée | `AiChat/` |

Chemins : `src/components/<nom>/CLAUDE.md`.

## La page « Chez Matou »

`main.tsx` n'affiche que `components/ChezMatou` quand le chemin est `/chezmatou` (la même application, sans clé de la WebApp : la page a sa propre clé `LAN_KEY` dans l'adresse, `lib/lanApi.ts`). L'onglet « Invité » (`GuestPanel`) donne son QR code et un aperçu. Routes et garde : `../api/src/routes/CLAUDE.md`.

## Notifications

Plus de notifications de mouvement (retirées en déc. 2026, avec `lib/useMotionNotifications.ts` et `public/sw.js`) : les alertes des caméras arrivent dans le chat de Claude (pastille du bouton de Claude, `components/AiChat/CLAUDE.md`). `main.tsx` désinscrit le service worker d'un appareil qui les avait activées et efface `localStorage` `house-notify`.

## Démo (GitHub Pages)

**La même WebApp**, vraie ou démo, choisie **à l'exécution** (plus de variable de build : le build des Pages et le build normal ont le même code, seul le chemin de base `VITE_BASE=/house/` change ; `../../../.github/workflows/pages.yml`). La démo est publiée sur https://mathieujullien77190.github.io/house/. Sept pages marchent (Home et sa vue 3D, Caméras, Lumière, Volet, Clim, Prise, **Automatisations**) sous un bandeau « Démo : données fictives… » ; **pas** la Box ni Invité (`DEMO_TABS` de `components/App/constants.ts`), ni le chat de Claude. **La page d'une caméra marche** : un clic sur une vignette de la mosaïque ou sur une caméra de la vue 3D l'ouvre, avec la photo fixe, la frise et ses rectangles ; le zoom optique répond 404 (pas d'objectif motorisé), un enregistrement à la main est fictif (sans clip). Rien ne parle à une vraie maison : une **fausse API locale** répond dans le navigateur.

- **Le choix du mode** (`isDemo()`, `src/demo/env.ts`, relu à chaque appel) : démo si l'hôte de la page se termine par `github.io`, **ou** `localStorage['house-demo'] === '1'`, **ou** `?demo=1` dans l'adresse (qui pose aussi le choix). Stockage refusé : pas de démo (sauf sur `github.io`). Sur l'écran de la clé, le bouton **« Voir la démo »** (`components/KeyForm`) pose `house-demo` et recharge ; dans le bandeau, **« Quitter la démo »** (`exitDemo`) l'efface, retire `?demo=1` et recharge. Ni l'un ni l'autre sur `github.io` (là, c'est déjà la démo, `/auth` répond 200, il n'y a pas de vraie API).
- `src/main.tsx` appelle `installDemo()` (import dynamique, seulement si `isDemo()` : en mode réel, rien du faux client ne s'installe, le code de la démo est un morceau à part du build) **avant** le premier rendu. Le thème sombre par défaut (`lib/useTheme.ts`), les onglets, le bandeau et l'absence de Claude lisent tous `isDemo()` à l'exécution.
- `src/demo/demoFetch.ts` remplace `window.fetch` : une requête vers un service de House API (`API_PREFIXES`) est servie par `src/demo/routes.ts`, un service inconnu répond 404, **toute autre requête (météo Open-Meteo, autre site, fichier) est rejetée sur place**, sans réseau ; seule exception, `demo/cameras/*.jpg` de la même origine (sous `import.meta.env.BASE_URL`), chargé avec le vrai `fetch` gardé par `installDemo`. `/auth` répond 200 : la page démarre prête.
- **Une seule mémoire** (`createDemoState`, `data.ts`) pour toutes les pages et la vue 3D : une lampe allumée dans Lumière, un volet baissé dans Volet, une clim, la prise (avec son minuteur et le chauffage), l'alimentation d'une caméra, un enregistrement, les zones et les repères restent changés jusqu'au rechargement ; la vue 3D les relit à son prochain sondage (5 à 30 s). L'extinction en douceur d'une lampe (15 min) et le minuteur de la prise suivent l'horloge.
- Les images : `lib/live.ts` garde `setLiveSources` ; la démo y met `src/demo/media.ts`. Chaque caméra a **une photo fixe**, `public/demo/cameras/<caméra>.jpg` (8 images brutes de la caméra, tournées par l'application selon l'orientation comme avec la vraie API), toujours la même quoi qu'on fasse : le direct (`demoSources.live`), la mosaïque, la page d'une caméra, `/snapshot` (quel que soit `at` ; seul l'en-tête `X-Snapshot-At` change) et `/frame`. `/snapshots` annonce une image toutes les 10 s (9 000 au plus) pour que la frise ait ses rectangles. Une caméra inconnue : l'image SVG fictive animée de `media.ts` (repli). Le son : un silence. Ces 8 photos (jardin et volière de jour, sans personne ni plaque lisible, prises le 1er déc 2026) sont **publiques par choix de l'utilisateur** ; aucune autre vraie image n'entre dans le dépôt de la démo.
- Les événements sont fictifs et **sans clip** (`clip: null`) : la page dit qu'il n'y a pas de clip. La mosaïque garde ses règles (8 caméras, l'extérieur de la volière en portrait, le pommier inversé `upright`).
- **Automatisations** : `routes.ts` sert `GET/PUT /hue/automations` (3 règles fictives avec leurs phrases), `GET/PUT /ac/schedule` (`chambre-invite`, `chambre-matou`, 8 h à 10 h), `GET/PUT /ai/automations` (`/ai` est dans `API_PREFIXES`, le reste de `/ai` répond 404), avec `/plug/heating` et `/shutters` (`auto`) déjà là. Les ON / OFF ne changent que la mémoire de la démo (comme les lampes) et reviennent au rechargement.
- `src/demo/env.ts` : `isDemo()`, `isGithubPages()`, `enterDemo()` / `exitDemo()` et le lien du dépôt.
- Les textures passent par `import.meta.env.BASE_URL`.
- Jamais de clé, mot de passe, adresse réelle, MAC ni coordonnée GPS dans `src/demo/` : le dépôt est public.
- Local : `npm run dev` puis `?demo=1` dans l'adresse (ou « Voir la démo »), ou `VITE_BASE=/house/ npm run build` puis `npx vite preview` (sous Git Bash, préfixer `MSYS_NO_PATHCONV=1` : sinon `/house/` devient un chemin Windows).

## Développement et tests

- `npm install`, `npm run dev` (port 5180, services relayés vers l'API).
- Tests : Vitest + Testing Library + jsdom, un `*.test.ts(x)` à côté du code. `npm run test:coverage` exige **100 %** sur `src/**` (hors `main.tsx`, `types.ts`, `index.ts` de réexport).
- `@house/ui` et les hooks sont simulés (`vi.mock`). Three.js est le vrai, sauf `WebGLRenderer` et `OrbitControls` (jsdom n'a pas de WebGL) ; doubles du canevas et des vidéos hors page : `src/test/canvas.ts`. React Compiler est coupé sous Vitest (`process.env.VITEST`) : il fausserait la couverture.
- Vérifications : `npm run typecheck && npm run lint && npm run test:coverage && npm run build`.
- Déploiement : `../docs/deploiement.md` (la WebApp part avec l'API).
