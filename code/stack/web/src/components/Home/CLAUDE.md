# Home – le premier onglet

Onglet d'ouverture (`DEFAULT_TAB` de `App/constants.ts`). Contenu : la barre `HomeBar` (éteindre toutes les lumières sauf la volière, Je pars / Je reviens, état du mode vacances : `../HomeBar/CLAUDE.md`) puis la maison et le jardin en 3D (`components/House3D`, `../House3D/CLAUDE.md`), et sous elle « Ouvertures » (`components/OpeningsPanel`, replié : l'état des détecteurs d'ouverture de `GET /zigbee`, « Associer » / « Annuler » par `POST`/`DELETE /zigbee/pair`, titre et ligne en rouge pour une alerte ; rien si l'API ne répond pas).

- **Chargée à part** : `React.lazy` dans `Home.tsx` (Three.js n'est pas dans le premier paquet), `LOADING_3D_TEXT` en attendant.
- Un clic sur une caméra de la scène ouvre l'onglet Caméras sur elle (`onOpenCamera`, câblé par `App/UI.tsx`).
- **Home reste montée quand on change d'onglet** (`App/UI.tsx` : seulement `hidden`) : la scène et le point de vue restent toute la session. Cachée, la vue n'est plus dessinée (`IntersectionObserver`), ne relit plus l'API (`active` faux, `PollActive` de `lib/sharedPoll.ts`) et sa largeur nulle est ignorée ; elle reprend sa taille au retour (`ResizeObserver`). Même chose sous l'écran d'une caméra sur téléphone (position fixe par-dessus la barre) : la fermer ne reconstruit pas la scène.
