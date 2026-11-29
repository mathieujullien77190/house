# PlugPanel – l'onglet Prise

La prise connectée (`/plug`, 5 s). Ce que fait l'API et le minuteur de la prise : `../../../../api/src/routes/CLAUDE.md`.

## Bloc

- Même forme qu'une clim (`AcPanel`) : nom et **interrupteur On / Off** (`Toggle` de `@house/ui`) dans l'en-tête, puis tableau d'état et réglages.
- Tableau : État, S'éteint dans, Allumée depuis, Éteinte au mouvement. Les durées défilent chaque seconde entre deux lectures.
- Interrupteur sur On : éteint. Sur Off : allume pour la durée du curseur (**jamais d'allumage sans fin**).
- Curseur de 1 à 30 min (5 au départ) et bouton « Allumer pendant N min ».
- Interrupteur « Protection : éteindre le chauffage si le détecteur intérieur voit un mouvement » : **persistant**, c'est `motionGuard` des réglages du chauffage (coupé par défaut). Lu une fois (`fetchHeating` ; une erreur le laisse coupé), sauvegardé à chaque changement (`saveHeating`, retour arrière si l'enregistrement échoue), puis le bloc du chauffage est relu. Actif, il arme aussi l'allumage manuel (`offOnMotion` envoyé avec le minuteur) et la règle automatique ; coupé, l'API désarme une garde en cours.
- Messages : `PLUG_HOST` manquant (503), prise muette.

## Chauffage automatique

`HeatingSection`, rendu par `HeatingPanel` de `@house/ui`, sous la commande manuelle, sans titre ni journal (le journal est dans l'onglet Base de House Sync, table `heating_log`).

- Règle de l'API (`GET` et `PUT /plug/heating`) : case « Activer la règle », **Température (°C)**, **Durée (min)**, **Délai avant réactivation (min)**, « Enregistrer » (erreur de l'API affichée telle quelle).
- La règle chauffe sa durée entière, sauf si la protection (l'interrupteur ci-dessus) est active : un mouvement la coupe alors.
- Relu à l'ouverture et après chaque commande ; champs remplis à la première lecture seulement. Rien sans pont Hue (503).
- Valeurs par défaut : `../../../../api/src/routes/CLAUDE.md`.
- **Constantes de l'API, pas des champs** : tarif 0,1589 EUR creux / 0,2142 EUR plein, heures creuses 23:10 à 07:10, puissance 2000 W.

## `embedded`

Sans titre ni marge du haut : c'était le bloc de la carte de Home, plus d'appelant.
