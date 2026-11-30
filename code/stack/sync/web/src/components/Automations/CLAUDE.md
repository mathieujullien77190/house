# Automations – l'onglet « Automatisations »

Toutes les automatisations de la maison : ce qui agit ou tourne tout seul, sans clic de l'utilisateur. Un bloc repliable par service (House Sync, Enregistreur, House API, Pont Hue, Mini PC, Docker), une ligne par automatisation : nom, état du moment (s'il est connu), ce qu'elle fait, quand, fichier du code.

- **Catalogue** : `AUTOMATIONS` de `constants.ts`, écrit à la main d'après le code (chaque ligne cite son fichier, chemin depuis `code/stack`). **Seule source de cette liste** : l'ajouter, la retirer ou changer son rythme quand le code change.
- Les règles du pont Hue vivent dans le pont (appli Hue) : leur ligne reprend l'état de `../../../../../docs/hue.md`, pas une lecture du pont.
- La page invité publique n'y est pas (supprimée le 30 nov 2026).
- **État en direct** (`live` d'une ligne, `liveText` de `helpers.ts`) : seulement ce que House Sync connaît déjà, relu à chaque rafraîchissement de la page : `GET /api/settings` (mode de clips, sensibilité, liaison, yeux, cadences, images, modes pluie, brouillard et vent avec ce qui agit en ce moment, durée de garde, étiquettes) et `GET /api/sunset-lights` (activé, prochain allumage). Une lecture ratée laisse l'état vide ; le reste (chauffage, volets, règles Hue…) est statique.
