# SettingsSection – l'onglet Réglages

**Tous** les réglages de House Sync, en blocs repliables, **tous fermés à l'ouverture** : un bloc par caméra (titre = son nom), **Page invité** (`LanAccess`, `../LanAccess/CLAUDE.md`), **Alerte d'intrusion** (`IntrusionAlert` : depuis quand le fond est rouge et le bouton « Remettre le fond à zéro » ; l'état et la remise à zéro viennent de `useIntrusionAlert` dans `App`, `POST /api/intrusion-alert/reset`), **Allumage au coucher du soleil** (`../SunsetLights/CLAUDE.md`), **Volets** (`../ServosSettings/CLAUDE.md`). Chaque clic ou curseur relâché est enregistré tout de suite (seulement si la valeur a changé) ; un échec s'affiche. Effet côté service et valeurs : `../../../../src/CLAUDE.md`.

## Un bloc par caméra

- Durée de garde, images/s de la page invité, modes pluie, vent et brouillard, feuillage, pluie (zones allongées), yeux : tous **propres à chaque caméra** (`PUT /api/settings`) ; plus de bloc « Général ».
- Les libellés des modes sont seulement « Mode pluie », « Mode vent », « Mode brouillard » (et yeux), sans ligne d'aide. Un mode qui s'applique en ce moment le dit (`rain_now`) et met un symbole à côté du nom de la caméra (🌧️ pluie, ☔ pluie forte, 💨 vent, 🌫️ brouillard).
- Le mode pluie ne suit plus le brouillard : réglage à part, la nuit seulement.
- Feuillage et pluie vivent dans le bloc « Détection du mouvement » (feuillage d'abord) : la règle d'étiquetage est celle de l'enregistreur (`../../../../../motion/src/CLAUDE.md` § 10 et 10 ter), pas à redire ici.
- Plus de réglage du rythme des images (une cadence unique pour toutes les caméras).
- Orientation (Paysage / Portrait) : s'applique aux nouveaux événements seulement.
- Direct dans la WebApp : quatre curseurs (4K et léger, chacun pour PC et téléphone).
