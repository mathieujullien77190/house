# PlugPanel – l'onglet Volière

La prise connectée (`/plug`). Ce que fait l'API et le minuteur de la prise : `../../../../api/src/routes/CLAUDE.md`.

- Même forme qu'une clim (`AcPanel`) : interrupteur `Toggle` de `@house/ui` dans l'en-tête. Sur On : éteint. Sur Off : allume pour la durée du curseur, **jamais d'allumage sans fin**.
- **Protection** (éteindre le chauffage si le détecteur intérieur voit un mouvement) : **persistante**, c'est `motionGuard` des réglages du chauffage (coupé par défaut). Lu une fois (`fetchHeating` ; erreur : coupé), sauvegardé à chaque changement (`saveHeating`, retour arrière si l'enregistrement échoue). Active, elle arme aussi l'allumage manuel (`offOnMotion` envoyé avec le minuteur) et la règle automatique ; coupée, l'API désarme une garde en cours.
- Messages : `PLUG_HOST` manquant (503), prise muette.

## Chauffage automatique

`HeatingSection`, rendu par `HeatingPanel` de `@house/ui`, sous la commande manuelle, sans journal (il est dans l'onglet Base de House Sync, table `heating_log`).

- Règle de l'API (`GET` et `PUT /plug/heating`, valeurs par défaut : `../../../../api/src/routes/CLAUDE.md`). Erreur de l'API affichée telle quelle. Champs remplis à la première lecture seulement. Rien sans pont Hue (503).
- La règle chauffe sa durée entière, sauf si la protection est active : un mouvement la coupe alors.
- Tarifs, heures creuses et puissance sont des **constantes de l'API**, pas des champs.
