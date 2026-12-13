# Lights – l'onglet Lumière

Lampes du pont Hue (`/hue`), rendues par `LightsPanel` de `@house/ui`. Pont et règles : `../../../../docs/hue.md`. Pas de carte : les lampes se voient à leur place dans la vue 3D de Home (`../House3D/CLAUDE.md`).

- **Allumer = puissance max** : `{ on: true, bri: 254 }` (`MAX_BRI`) pour une case, une zone, « Tout allumer ». Éteindre : `{ on: false }`. Une lampe qui échoue dans « Tout allumer » ne bloque pas les autres ; « Tout allumer / éteindre » ne touchent pas la volière (`EXCLUDED_FROM_ALL`).
- **Seule la lampe « Perruche » (`dimmable`) a un curseur de luminosité**, envoyé au relâchement.
- Rangée par **zone** (`ZONES`, `constants.ts`, par identifiant de lampe). **Une lampe d'aucune zone n'existe pas dans l'application** (ni liste, ni vue 3D, ni consommation de House Sync). Les détecteurs de mouvement sont rattachés à leur zone (`sensors`) : la cage, la salle de bain et « Dehors » (la lampe « Entrée dehors » et le détecteur sous la fenêtre du PC).
- Sous les lampes : les projecteurs des caméras (`../CameraSpotlights`).
- Les règles du pont sont dans l'onglet Automatisations (`../Automations`).

## Extinction de la perruche

`components/FadeButton`, `lib/useFade.ts`, `/hue/lights/26/fade`. Le curseur descend en ligne droite (`fadeLevel`, d'après `started_at`, `duration_seconds`, `from_bri`) : le pont annonce tout de suite la cible, sans ce calcul le curseur tombait d'un coup à 0.

## Positions des lampes

- Les places posées à la main sur l'ancienne carte sont reprises en dur (`LAMP_PLACES`, `constants.ts`) : plus rien ne les garde ni ne les modifie ; `/hue/positions` n'est plus écrit.
- **Migration sans perte** (`planLamps`, `helpers.ts`) : sans place dans `LAMP_PLACES`, la lampe prend dans l'ordre `/hue/positions`, puis `localStorage` `house-lights-positions-v1` (`lib/useLegacyPositions.ts`), puis `LAMP_POSITIONS`. Une ancienne position dans « À placer » (x >= `SIDE_ZONE.x`) compte pour non placée.
