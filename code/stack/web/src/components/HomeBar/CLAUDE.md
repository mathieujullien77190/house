# HomeBar – la barre au-dessus de la vue 3D de Home

Cinq éléments (`UI.tsx`, rendu pur ; `HomeBar.tsx` : état et ordres) :

- **Éteindre toutes les lumières** : `POST /hue/lights/off` (`lightsOffAll` de `lib/api.ts`) éteint toutes les lampes allumées **sauf la volière** (nom contenant « perruche » ou « volière », `api/src/lib/aviary.ts`) ; le texte dit combien (« 3 lumières éteintes », ou « Aucune lumière allumée »).
- **Warnings lus (n)** : visible seulement s'il y a des warnings de mouvement dans la vue 3D (`motionKindsOf`, mêmes lectures partagées `/events` et `/direct`) ; marque lus (`PUT /clips/:id/read`) le clip de chaque warning, qui disparaissent (lus aussi sur les autres appareils).
- **Je pars / Je reviens** : le bouton de l'absence (`/absence`, `PUT {away}` ; `../Automations/CLAUDE.md`, `api/src/routes/CLAUDE.md`) ; il change de nom et se colore quand tu es parti. Caché tant que l'absence n'est pas lue.
- **État : présent / absent / vacances** : une pastille, jamais un interrupteur. Vacances si le mode vacances est actif (`/vacation`), sinon absent si « Je pars » est actif (`/absence`), sinon présent.
- **Intrusion** (bouton `danger`) : en deux clics, le premier demande « Confirmer : alarme et lumières ? » (avec un bouton Annuler), le second envoie `PUT /intrusion {active: true}` : l'alarme d'intrusion sonne sur l'enceinte Google Home et toutes les lampes s'allument à fond sauf la volière (les lampes en couleur en rouge, les autres en blanc), sans clignotement, pas les projecteurs des caméras. Une fois active, le bouton devient « Arrêter l'intrusion » (un seul clic) : alarme coupée et lampes remises. Relue avec le reste (`/intrusion`).

Relue toutes les 30 s (`POLL_MS`), seulement page visible et Home affichée (`active`). Montée par `../Home/Home.tsx`, au-dessus de la scène.
