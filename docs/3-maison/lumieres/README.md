[← Documentation](../../README.md) · [↑ Maison](../README.md)

# Lumières

Les lampes de la maison sont des Philips Hue, reliées à leur pont. House les lit et les commande par le réseau local, sans passer par internet ; les règles automatiques, elles, vivent dans le pont.

## Comment ça marche

- Le **pont Philips Hue** est branché sur la box. House API lui parle avec une clé d'application (`HUE_APP_KEY`, dans le `.env` du mini PC) : allumer, éteindre, régler la luminosité, lire les détecteurs et les règles.
- La WebApp montre les lampes dans l'onglet **Lumière** et à leur place dans la vue 3D de la Home : voir [l'onglet Lumière](../../4-applications/webapp/webapp-lumiere/README.md) et [Home et vue 3D](../../4-applications/webapp/webapp-home/README.md).
- House Sync dit dans son onglet Machine si le pont répond (voir [Machine](../../4-applications/house-sync/sync-machine/README.md)).
- Sans pont joignable, l'onglet Lumière affiche « Le pont Hue n'a pas répondu. » ; sans clé configurée, « Le pont Hue n'est pas configuré (HUE_APP_KEY). ».

## Les lampes, par zone

House range les lampes en **zones** fixes. Une lampe du pont qui n'est dans aucune zone n'existe pas pour House (ni liste, ni vue 3D, ni consommation).

| Zone | Lampes | Détecteur |
|---|---|---|
| Volière | 1 (« Perruche », la lampe de la cage, seule à avoir un curseur de luminosité) | motion interieur, motion exterieur |
| Salon | 4 | |
| Cuisine | 4 | |
| Entrée | 1 | |
| Chambre 1 | 1 | |
| Chambre Matou | 1 | |
| SdB (salle de bain et WC) | 7 | motion sdb |
| Couloir | 1 | |

Soit 20 lampes. « Tout allumer » et « Tout éteindre » ne touchent jamais la volière : la lampe des perruches reste à part.

> La lampe du bar de la cuisine s'appelle **« Bar 2 »** et celle du WC **« WC »**. L'application range « Bar 2 » dans la zone **Cuisine** et « WC » dans la zone **SdB**, quelle que soit la pièce du pont où elles sont rangées : le pont garde « Bar 2 » dans sa pièce « wc ».

## Les détecteurs de mouvement

Trois détecteurs Hue donnent mouvement, température, luminosité et état de la pile :

- **motion interieur** (dans la cage) : il commande la lumière de la volière la nuit, sert de thermomètre au [chauffage de la volière](../chauffage/README.md) et peut couper le chauffage s'il voit un mouvement.
- **motion exterieur** (devant la cage) : il est lu et journalisé, mais **ne commande rien**.
- **motion sdb** (salle de bain et WC, depuis le 17 novembre 2026) : allume la salle de bain et le WC.

Leurs températures s'affichent aussi sur le direct des caméras de la volière (voliere-interieur avec motion interieur, voliere-exterieur avec motion exterieur) et sont relevées chaque heure par House Sync.

## Les automatismes

Deux sortes : les **règles du pont** (réglées dans l'appli Hue, House les lit et peut seulement les activer ou les couper) et l'**allumage au coucher du soleil** de House Sync. Tout se voit et s'active dans [l'onglet Automatisations de la WebApp](../../4-applications/webapp/webapp-automatisations/README.md).

### Les règles du pont

| Règle | Ce qu'elle fait |
|---|---|
| « Eteind tout » | tous les jours à 10:00, éteint toutes les pièces, cage comprise |
| « Allume perruche 16h » | tous les jours à 16:00, allume la scène « Lumineux » de la Volière |
| « Eteind perruche 18h » | tous les jours à 18:00, éteint la lampe de la cage en douceur, sur 15 minutes |
| « Capteur perruche milieu » (motion interieur) | la nuit, un mouvement allume la scène « Lumineux » de la Volière ; sans mouvement, tout s'éteint après 20 min la nuit, 40 min le jour |
| « Capteur sdb et wc » (motion sdb) | à toute heure, un mouvement allume « Lumineux » dans la salle de bain et le WC ; sans mouvement pendant 10 min, tout s'éteint |

- « Eteind tout » ne vise que des pièces du pont : une lampe qui n'est dans aucune pièce du pont n'est pas éteinte par elle.
- Le pont n'accepte **qu'une règle par détecteur**, et une scène ne couvre qu'une pièce ou une zone : c'est pourquoi la salle de bain et le WC forment une zone « SdB et WC » dans le pont.

> **Jour et nuit à heures fixes.** Le pont n'a pas de localisation : il ne sait pas calculer le soleil. Le jour du détecteur de la cage commence à **07:39** et la nuit à **17:27** (heures du 3 novembre 2026). Elles ne suivent pas les saisons (mi-décembre, le soleil se lève vers 08:40 et se couche vers 16:55). Pour les rendre automatiques : renseigner la localisation du pont dans l'appli Hue, puis remplacer les heures par « lever » et « coucher du soleil ».

### L'allumage au coucher du soleil (House Sync)

House Sync calcule lui-même le coucher du soleil et fait allumer **à pleine puissance**, une fois par jour, le **salon, la cuisine et l'entrée**, **30 minutes avant le coucher**.

- S'il était arrêté à l'heure prévue, il rattrape jusqu'à une heure après, jamais plus tard.
- Un redémarrage ne répète pas l'allumage du jour.
- Il s'active ou se coupe dans les réglages de House Sync (bloc « Allumage au coucher du soleil », qui montre la prochaine heure prévue) : voir [Réglages de House Sync](../../4-applications/house-sync/sync-reglages/README.md).

### L'extinction en douceur de la perruche

Depuis l'onglet Lumière, la lampe de la cage peut s'éteindre progressivement en 15 minutes (bouton « Éteindre la lumière en 15 min »). C'est le pont qui fait la transition et l'extinction : elle a lieu même si House s'arrête entre-temps. Annuler rend la luminosité d'avant.

## Le journal des lampes

Le pont ne garde aucun historique et ne dit jamais qui a donné un ordre. House Sync écoute donc en continu ses événements et tient la table **`hue_events`** (onglet Base de House Sync, voir [Base](../../4-applications/house-sync/sync-base/README.md)) : allumages, luminosité, couleur, scènes lancées, appuis sur un interrupteur, mouvements, liaisons radio.

Chaque ligne porte une **origine devinée** d'après ce qui s'est passé juste avant :

| Origine | Ce que ça veut dire |
|---|---|
| `switch` | un interrupteur ou une télécommande Hue |
| `sensor` | un détecteur de mouvement (la règle du pont) |
| `rule` | une règle à heure fixe du pont (son nom est dans le détail) |
| `scene` | une scène lancée, sans savoir par quoi |
| `power` | la lampe vient de se reconnecter : **retour du courant** (elle revient allumée en blanc) |
| `device` | l'appareil lui-même (interrupteur, détecteur, liaison radio) |
| `unknown` | rien d'autre ne l'explique : l'appli Hue, la WebApp ou un autre appareil |

- **Un allumage général inexpliqué** : beaucoup de lampes allumées dans la même seconde. Précédées de reconnexions (`power`), c'est une coupure de courant ; précédées d'une scène, c'est cette scène ; sans rien avant, c'est un ordre direct (`unknown`).
- Le journal ne voit rien pendant que House Sync est arrêté. Les lignes sont effacées après la durée de garde des clips (15 jours par défaut), au ménage de 4 h.

## La consommation

House estime la puissance de chaque lampe d'après son modèle et sa luminosité (0,4 W en veille) : une approximation, pas une mesure. House Sync cumule l'énergie et le coût par heure (table `lamp_energy`).

## En place et en projet

- **En place** : le pont et ses 20 lampes dans House, les trois détecteurs, les cinq règles du pont, l'allumage au coucher du soleil, l'extinction en douceur, le journal.
- **En projet** : lever et coucher du soleil automatiques dans le pont (localisation à renseigner, voir plus haut).

---

Précédente : [Le scan des clips par Claude et les alertes](../../2-cameras/cameras-claude/README.md) · Suivante : [Volets](../volets/README.md)
