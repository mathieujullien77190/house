# ShuttersPanel – l'onglet Volet

Volets roulants Somfy RTS (`/shutters`) : un bloc par volet (Monter, Stop, Descendre, dernier ordre et son heure). `lib/useShutters.ts` est **partagé** avec la vue 3D de Home (`../House3D/CLAUDE.md`).

- **Sens unique** : le Somfy RTS ne renvoie rien. On n'affiche que le dernier ordre (`lastCommand`, `lastAt`), jamais « ouvert » ou « fermé ».
- **Volets salon (2), PC (5) et porte (6)** : servos qui appuient sur une télécommande Nice, pas le Somfy ; même bloc (`../../../../api/src/routes/CLAUDE.md`, « Volets à servos » ; réglages dans House Sync, onglet Réglages).
- **Simulation** : sans `SHUTTERS_ESP_URL`, l'API est en `mock: true` (aucun signal radio) ; l'onglet l'écrit en tête. `SHUTTERS` vide : 503. ESP32 muet : 502, « L'ordre n'est pas parti ».
- Chaque ordre est envoyé par l'API à House Sync (`POST /api/journal/shutters`, table `shutter_log`).
- API, pilote radio, réglages : `../../../../api/src/routes/CLAUDE.md` (« Les volets roulants »).
- **Action automatique** : deux interrupteurs par volet (`auto`, `PUT /shutters/<id>/auto`), affichés tout de suite et remis si l'API refuse ; un volet absent de `SHUTTERS_AUTO` n'en a pas.
- **Fermer à moitié** (volet avec `closeSeconds`, `POST /shutters/<id>/half`) : l'API monte à fond, attend, redescend la moitié du temps de fermeture, puis arrête. Pendant ce temps, bouton grisé et liste relue vite (`halfRunning`) ; **Stop** annule la suite.
