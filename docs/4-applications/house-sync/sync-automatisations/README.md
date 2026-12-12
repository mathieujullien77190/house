[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Automatisations

L'onglet Automatisations recense tout ce qui agit ou tourne tout seul dans la maison, sans clic, service par service, avec l'état du moment quand House Sync le connaît.

En haut : « Tout ce qui agit ou tourne tout seul, sans clic. La liste est écrite d'après le code ; l'état en direct ne vient que des réglages que House Sync connaît (caméras, allumage au coucher du soleil). »

## Comment lire une ligne

Un bloc repliable par service ; à droite du titre, son origine et le nombre d'automatisations (« conteneur sync · 20 automatisations »). Chaque ligne donne :

- le **nom** en gras ;
- à droite, en bleu, l'**état en direct** s'il est connu (par exemple « Activé : voliere-toit · en cours : voliere-toit (pluie) », « Coupé partout », « voliere-interieur : toujours · voliere-exterieur : la nuit ») ;
- ce que fait l'automatisation ;
- « Quand : » son rythme ;
- « Code : » le fichier qui la contient.

L'état en direct n'existe que pour les réglages de caméra (clips, sensibilité, yeux, cadences, images, modes pluie, brouillard, vent, durée de garde, étiquettes) et l'allumage au coucher du soleil (« Activé · prochain : mercredi 18 nov. à 17:12 » ou « Coupé »). Le reste est une description fixe. Si les réglages ne se lisent pas, l'état reste vide.

## Les services

| Bloc | Ce qu'on y trouve |
|---|---|
| House Sync (conteneur sync) | copie des événements et des clips, détection selon les clips, réglages de détection renvoyés chaque minute, yeux la nuit, cadence des directs, images toutes les 10 s, modes pluie, brouillard et vent, suppression des clips vides (scan de Claude), ménage quotidien de 04:00, allumage au coucher du soleil, surveillance de la box (15 s), consommation, températures, journal Hue, journaux du chauffage et des volets |
| Enregistreur (conteneur motion) | segments continus de 10 s, détection (5 images/s), fabrication des clips, étiquettes feuillage et pluie (1 min après la fin), ménage des 6 heures, fin d'un enregistrement manuel après 3 min, son des clips |
| House API (conteneur api) | chauffage automatique de la volière, minuteur de la prise, coupure du chauffage au mouvement, blocage des nouveaux appareils sur le Wi-Fi (5 s), volets automatiques au lever et au coucher, pause des analyses pendant le zoom, retour du zoom à ×1 |
| Pont Hue | les règles de l'appli Hue : « Allume perruche 8h », « Eteind perruche 18h », capteur de la volière, capteur salle de bain et WC |
| Mini PC (services systemd) | `house-power` (puissance du processeur), `house-docker` (état des conteneurs), `house-claude-live` (le [scan des clips](../../../2-cameras/cameras-claude/README.md)), `house-ai` et `house-recap` ([Claude sur le mini PC](../../../6-exploitation/claude-mini-pc/README.md)) |
| Docker | redémarrage des conteneurs, contrôles de santé toutes les 30 s, certificats |

## À savoir

- La liste est **écrite à la main** d'après le code : si une automatisation change, cette liste doit être mise à jour.
- Les règles du pont Hue vivent dans le pont ; leur ligne reprend l'état noté dans la doc, pas une lecture du pont. Voir [Lumières](../../../3-maison/lumieres/README.md).
- Rien ne s'allume ni ne se coupe ici. Pour activer ou couper une automatisation : la WebApp ([Automatisations de la WebApp](../../webapp/webapp-automatisations/README.md)) ou l'onglet [Réglages](../sync-reglages/README.md).
- Les clims programmées des chambres (8 h à 10 h), la clim du salon selon le dehors et les automatisations de Claude (récaps, alertes) se gèrent dans la WebApp et ne figurent pas encore dans cette liste.

---

Précédente : [Onglet Docker](../sync-docker/README.md) · Suivante : [Onglet Réglages](../sync-reglages/README.md)
