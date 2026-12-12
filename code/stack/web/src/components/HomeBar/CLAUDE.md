# HomeBar – la barre au-dessus de la vue 3D de Home

Trois éléments (`UI.tsx`, rendu pur ; `HomeBar.tsx` : état et ordres) :

- **Éteindre toutes les lumières** : `POST /hue/lights/off` (`lightsOffAll` de `lib/api.ts`) éteint toutes les lampes allumées **sauf la volière** (nom contenant « perruche » ou « volière », `api/src/lib/aviary.ts`) ; le texte dit combien (« 3 lumières éteintes », ou « Aucune lumière allumée »).
- **Je pars / Je reviens** : le bouton de l'absence (`/absence`, `PUT {away}` ; `../Automations/CLAUDE.md`, `api/src/routes/CLAUDE.md`) ; il change de nom et se colore quand tu es parti. Caché tant que l'absence n'est pas lue.
- **État : présent / absent / vacances** : une pastille, jamais un interrupteur. Vacances si le mode vacances est actif (`/vacation`), sinon absent si « Je pars » est actif (`/absence`), sinon présent.

Relue toutes les 30 s (`POLL_MS`), seulement page visible et Home affichée (`active`). Montée par `../Home/Home.tsx`, au-dessus de la scène.
