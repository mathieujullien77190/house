# Home – le premier onglet

Premier onglet de la barre et onglet d'ouverture (`DEFAULT_TAB` de `App/constants.ts`, y compris au rechargement et au clic sur le titre « House », qui rafraîchit la page).

- **La maison et le jardin en 3D** (`components/House3D`, `../House3D/CLAUDE.md`) : rien d'autre. Il n'y a plus de plan 2D ni de carte.
- **Chargée à part** : `React.lazy` dans `Home.tsx` (Three.js n'est pas dans le premier paquet), « Chargement de la vue 3D… » en attendant (`LOADING_3D_TEXT`).
- **Clics** : ampoules, clims et volets se commandent dans la scène ; un clic sur une caméra de la scène ouvre l'onglet Caméras sur elle (`onOpenCamera`, câblé par `App/UI.tsx`).
- **Home reste montée quand on change d'onglet** (`App/UI.tsx` : seulement `hidden`) : la scène et le point de vue restent toute la session. Cachée, la vue n'est plus dessinée (`IntersectionObserver`), ne relit plus l'API (`active` faux, `PollActive` de `lib/sharedPoll.ts` : les dernières valeurs restent) et sa largeur nulle est ignorée ; elle reprend sa taille au retour (`ResizeObserver`).
- Sur téléphone, l'écran d'une caméra prend toute la page (position fixe, par-dessus la barre) : la Home reste montée dessous, cachée ; la fermer ne reconstruit pas la scène.
- Les clips sauvegardés sont en bas de l'onglet Caméras (`../SavedClips/CLAUDE.md`).
