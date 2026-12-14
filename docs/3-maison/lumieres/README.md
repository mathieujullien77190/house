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
| Volière | 1 (« Perruche », la lampe de la cage, seule à avoir un curseur de luminosité) | motion interieur |
| Salon | 4 | |
| Cuisine | 4 | |
| Entrée | 1 | |
| Sas (« Sas ») | 1 | |
| Dehors (« Entrée dehors ») | 1 | aucun |
| SdB | 7 | motion sdb |
| Couloir | 1 | |

Soit 20 lampes. « Tout allumer » et « Tout éteindre » ne touchent jamais la volière : la lampe des perruches reste à part.

> La lampe du bar de la cuisine s'appelle **« Bar 2 »** et celle du WC **« WC »**. L'application range « Bar 2 » dans la zone **Cuisine** et « WC » dans la zone **SdB**, quelle que soit la pièce du pont où elles sont rangées : le pont garde « Bar 2 » dans sa pièce « wc ».

## Les détecteurs de mouvement

Trois détecteurs Hue donnent mouvement, température, luminosité et état de la pile :

- **motion interieur** (dans la cage) : il commande la lumière de la volière la nuit, sert de thermomètre au [chauffage de la volière](../chauffage/README.md) et peut couper le chauffage s'il voit un mouvement.
- **Portes et portails** (détecteurs d'ouverture), la nuit seulement :
  - **porte d'entrée** ouverte : les lampes « Entrée dehors » et « Entrée » et le projecteur (pas le sas) ; refermée, tout s'éteint **2 minutes** après (la lampe « Entrée » déjà allumée à la main reste allumée) ;
  - **porte du sas** ouverte : la lampe du sas seule ; refermée, elle s'éteint 2 minutes après ;
  - **portillon** ouvert : « Entrée dehors » et le projecteur ; refermé, ils s'éteignent 2 minutes après ;
  - **portail** ouvert : « Entrée dehors » et le projecteur, pendant 10 minutes ; **refermé** (même en partant), « Entrée dehors » et le projecteur s'allument encore **2 minutes**, puis tout s'éteint.
  - Tant que la porte d'entrée, le portillon ou le portail reste **ouvert**, la lampe « Entrée dehors » reste allumée (pas le projecteur).
- **motion sdb** (salle de bain) : allume la SdB, et l'éteint après 10 minutes sans mouvement.

Leurs températures s'affichent aussi sur le direct des caméras de la volière (voliere-interieur avec motion interieur) et sont relevées chaque heure par House Sync.

## Les automatismes

Deux sortes : les **règles du pont** (réglées dans l'appli Hue, House les lit et peut seulement les activer ou les couper) et l'**allumage au coucher du soleil** de House Sync. Tout se voit et s'active dans [l'onglet Automatisations de la WebApp](../../4-applications/webapp/webapp-automatisations/README.md).

### Les règles du pont

| Règle | Ce qu'elle fait |
|---|---|
| « Allume perruche 8h » | tous les jours à 08:00, allume la scène « Lumineux » de la Volière |
| « Eteind perruche 18h » | tous les jours à 18:00, éteint la lampe de la cage d'un coup, sans transition |
| « Capteur perruche milieu » (motion interieur) | de 18:00 à 08:00 seulement : un mouvement allume la scène « Lumineux » de la Volière, 20 min sans mouvement l'éteignent ; de 08:00 à 18:00 il ne fait rien |
| « Capteur SdB » (motion sdb) | à toute heure, un mouvement allume « Lumineux » dans la SdB ; sans mouvement pendant 10 min, tout s'éteint |

### L'entrée : dehors et sas

| Règle | Ce qu'elle fait |
|---|---|
| « Sas: mouvement la nuit » | du coucher au lever du soleil, un mouvement dehors allume le sas |
| « Dehors: mouvement la nuit » | du coucher au lever du soleil, un mouvement dehors allume la lampe de dehors en blanc chaud |
| « Dehors: mouvement night club » | pendant le night club, un mouvement la nuit allume la lampe de dehors en rose |
| « Night club: rose » | pendant le night club, la lampe de dehors rallumée redevient rose |

La nuit, ce même détecteur allume aussi le **projecteur de la caméra « pommier »** (c'est House qui le fait, pas le pont). Son extinction est laissée à la caméra : House ne l'éteint jamais.

- La lampe de dehors et celle du sas s'éteignent **10 minutes** après avoir été allumées, **quelle que soit la façon**. C'est House qui compte, pas le pont.
- **Night club** (onglet Automatisations) : **juste une couleur**. Activé, la lampe de dehors est **rose** quand elle s'allume (à la main ou par une porte) ; il ne l'allume pas, et elle s'éteint au bout de 10 minutes comme d'habitude. Coupé, elle redevient blanche (si elle avait gardé le rose, elle clignote une fois). Le sas n'est pas concerné.
- Ces règles ne sont pas des interrupteurs de l'onglet Automatisations.

- La règle « Eteind tout" (extinction de toutes les pièces à 10:00) a été supprimée le 12 décembre 2026, à ta demande : plus aucune extinction automatique à 10 h pour les pièces de la maison.
- Le pont n'accepte **qu'une règle par détecteur**, et une règle vise une pièce entière.

> **Heures fixes.** Le détecteur de la cage ne prend la main qu'après l'extinction du soir (**18:00**) et jusqu'à l'allumage du matin (**08:00**). En journée la lampe reste allumée, avec ou sans mouvement. Ces heures sont à changer en même temps que celles des règles d'allumage et d'extinction.

### L'allumage au coucher du soleil (House Sync)

House Sync calcule lui-même le coucher du soleil et fait allumer **à pleine puissance**, une fois par jour, le **salon, la cuisine et l'entrée**, **30 minutes avant le coucher**.

- S'il était arrêté à l'heure prévue, il rattrape jusqu'à une heure après, jamais plus tard.
- Un redémarrage ne répète pas l'allumage du jour.
- Il s'active ou se coupe dans les réglages de House Sync (bloc « Allumage au coucher du soleil », qui montre la prochaine heure prévue) : voir [Réglages de House Sync](../../4-applications/house-sync/sync-reglages/README.md).

### La lampe de la perruche suit le soleil

- **Le matin**, 30 minutes avant le lever du soleil, la lampe de la cage s'allume à sa luminosité minimale puis **monte progressivement jusqu'à la pleine luminosité en 30 minutes**.
- **Le soir**, 30 minutes après le coucher du soleil, elle **descend progressivement jusqu'à l'extinction en 30 minutes**.
- C'est le pont qui fait chaque transition : elle se termine même si House s'arrête entre-temps. Une fois par jour ; si House était arrêté à l'heure prévue, il rattrape jusqu'à 10 minutes après, jamais plus tard. Une lampe déjà dans l'état voulu n'est pas touchée.
- **Le détecteur de mouvement de la cage** (la règle « Capteur perruche », qui rallume la lampe quand quelque chose bouge) n'est **activé que lorsque la lampe est effectivement éteinte** : de la fin de la descente du soir jusqu'au début de la montée du matin. Le reste du temps il est coupé, pour qu'un mouvement ne rallume pas la lampe pendant la descente.
- C'est la seule automatisation qui commande la lampe de la volière (les autres ne la touchent jamais). Elle n'a pas d'interrupteur pour l'instant. Elle remplace les règles à heure fixe du pont « Allume perruche 8h » et « Eteind perruche 18h », qui sont coupées.

### L'extinction en douceur de la perruche

Depuis l'onglet Lumière, la lampe de la cage peut s'éteindre progressivement en 15 minutes (bouton « Éteindre la lumière en 15 min »). C'est le pont qui fait la transition et l'extinction : elle a lieu même si House s'arrête entre-temps. Annuler rend la luminosité d'avant.

## Le journal des lampes

Le pont ne garde aucun historique et ne dit jamais qui a donné un ordre. House Sync écoute donc en continu ses événements et tient la table **`hue_events`** (onglet Base de House Sync, voir [Base](../../4-applications/house-sync/sync-base/README.md)) : allumages, luminosité, couleur, scènes lancées, appuis sur un interrupteur, mouvements, liaisons radio.

Chaque ligne porte une **origine devinée** d'après ce qui s'est passé juste avant :

| Origine | Ce que ça veut dire |
|---|---|
| `app` | un ordre de House : WebApp, page invité, allumage au coucher du soleil, Google Home |
| `switch` | un interrupteur ou une télécommande Hue |
| `sensor` | un détecteur de mouvement (la règle du pont) |
| `rule` | une règle à heure fixe du pont (son nom est dans le détail) |
| `scene` | une scène lancée, sans savoir par quoi |
| `power` | la lampe vient de se reconnecter : **retour du courant** (elle revient allumée en blanc) |
| `device` | l'appareil lui-même (interrupteur, détecteur, liaison radio) |
| `unknown` | rien d'autre ne l'explique : l'appli Hue ou un autre appareil du réseau |

- **Un allumage général inexpliqué** : beaucoup de lampes allumées dans la même seconde. Précédées de reconnexions (`power`), c'est une coupure de courant ; précédées d'une scène, c'est cette scène ; sans rien avant, c'est un ordre direct (`app` s'il vient de House, sinon `unknown`).
- Le journal ne voit rien pendant que House Sync est arrêté. Les lignes sont effacées après la durée de garde des clips (15 jours par défaut), au ménage de 4 h.

## La consommation

House estime la puissance de chaque lampe d'après son modèle et sa luminosité (0,4 W en veille) : une approximation, pas une mesure. House Sync cumule l'énergie et le coût par heure (table `lamp_energy`).

## En place et en projet

- **En place** : le pont et ses 20 lampes dans House, les trois détecteurs, les règles du pont, l'allumage au coucher du soleil, l'extinction en douceur, le journal.

---

Précédente : [Le scan des clips par Claude et les alertes](../../2-cameras/cameras-claude/README.md) · Suivante : [Volets](../volets/README.md)
