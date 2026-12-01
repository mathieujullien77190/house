# Lights – l'onglet Lumière

Lampes du pont Hue (`/hue`, 5 s), rendues par `LightsPanel` de `@house/ui`. Pont et règles : `../../../../docs/hue.md`.

- **Allumer = puissance max** : `{ on: true, bri: 254 }` (`MAX_BRI`) pour une case, une zone, « Tout allumer ». Éteindre : `{ on: false }`.
- **Seule la lampe « Perruche » (`dimmable`) a un curseur de luminosité**, envoyé au relâchement.
- Sans pont (503) : un message. Erreur passagère : un bandeau. Une lampe qui échoue dans « Tout allumer » ne bloque pas les autres.
- « Tout allumer / éteindre » ne touchent pas la volière.
- Il n'y a **pas de carte** : les lampes se voient à leur place dans la vue 3D de Home (`../House3D/CLAUDE.md`).

## La liste

- Rangée par **zone** (`ZONES`, `constants.ts`, par identifiant de lampe), ordre fixe : Volière, Salon, Cuisine, Entrée, Chambre 1, Chambre Matou, SdB (avec la lampe du WC), Couloir.
- **Une lampe d'aucune zone n'existe pas dans l'application** (ni liste, ni carte, ni consommation de House Sync).
- Zone repliable, ouverte au départ : compte et boutons ON / OFF pour toute la zone (pas de curseur de zone), grille de cases (3, 4 dès `sm:`, 6 dès `lg:`).
- Le groupe « Volière » contient aussi les détecteurs de la cage, et le groupe « SdB » celui de la salle de bain et du WC (« motion sdb », identifiant 60) : mouvement, température, luminosité, pile.
- Plus de section « Automatisations » : les règles du pont sont dans l'onglet Automatisations (`../Automations`), avec leur ON / OFF.
- Chaque lampe a le même bloc : ON / OFF, bordure jaune allumée qui pâlit avec la luminosité, rond de la carte en haut à droite, curseur dedans.

## Extinction de la perruche

- `components/FadeButton`, `lib/useFade.ts`, `/hue/lights/26/fade` : « Éteindre la lumière en 15 min » devient « Annuler l'extinction (14:32) » (relu toutes les 10 s). Liste de bureau seulement.
- Le curseur descend en ligne droite sur les 15 min (`fadeLevel`, d'après `started_at`, `duration_seconds`, `from_bri`) : le pont annonce tout de suite la cible, sans ce calcul le curseur tombait d'un coup à 0.

## Positions des lampes

- Les places posées à la main sur l'ancienne carte sont reprises une fois en dur (`LAMP_PLACES`, `constants.ts`) : plus rien ne les garde ni ne les modifie.
- **Migration sans perte** (`planLamps`, `helpers.ts`) : sans place dans `LAMP_PLACES`, la lampe prend dans l'ordre la place de départ de la cage, `/hue/positions` (puis `localStorage` `house-lights-positions-v1`, `lib/useLegacyPositions.ts`), puis `LAMP_POSITIONS`, le tout converti à la lecture. Une ancienne position dans « À placer » (x >= `SIDE_ZONE.x`) compte pour non placée.
- `/hue/positions` n'est plus écrit.
