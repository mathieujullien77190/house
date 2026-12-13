[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Home et la vue 3D

Home est le premier onglet, celui sur lequel la WebApp s'ouvre. Il montre **la maison et le jardin en 3D**, qui suivent l'état réel de la maison (lampes, volets, clims, caméras, heure) et qui se cliquent pour commander.

## Ouverture

- La vue 3D se charge à part : « Chargement de la vue 3D… » s'affiche le temps qu'elle arrive.
- Un navigateur sans WebGL affiche « La vue 3D demande WebGL, que ce navigateur ne propose pas. »
- Home reste chargée quand on va sur un autre onglet (cachée, sans rien relire) : en revenant, la scène et le point de vue sont restés les mêmes. Sur téléphone, la page d'une caméra et la télécommande de la TV remplacent tout l'écran ; en revenant de la télécommande, la scène est reconstruite.

## La barre au-dessus de la scène

Quatre éléments, juste au-dessus de la vue 3D :

- **Éteindre toutes les lumières** : éteint toutes les lampes allumées de la maison **sauf celles de la volière** (les perruches ne sont jamais touchées). Un texte dit combien de lumières ont été éteintes (« Aucune lumière allumée » s'il n'y en avait pas).
- **Je pars / Je reviens** : le même bouton que dans l'onglet Automatisations. « Je pars » éteint les lumières et les clims allumées (sauf la volière) en gardant ce qui était allumé ; « Je reviens » remet l'état d'avant le départ. Une fois parti, le bouton affiche « Je reviens » et se colore.
- **État : présent / absent / vacances** : une pastille qui dit où en est la maison. « Vacances » si le mode vacances est actif, sinon « absent » après un « Je pars », sinon « présent ». Le mode vacances se règle dans l'onglet Automatisations.
- **Intrusion** : bouton rouge à **deux clics**. Elle peut aussi partir toute seule sur un mouvement de la caméra du salon (réglage **Détection d'intrusion** sur Sirène ou Muet, groupe Absence de l'onglet Automatisations), ou quand une porte ou une fenêtre s'ouvre pendant une absence (voir « Ouvertures » plus bas). Le premier clic demande « Confirmer : alarme et lumières ? » (avec un bouton Annuler), le second lance l'alarme d'intrusion sur la Google Home, en boucle, et **allume à fond toutes les lampes** de la maison **sauf celles de la volière** : les lampes en couleur passent au **rouge**, les autres en blanc clair. Pas de clignotement. Le **projecteur de la caméra du pommier** s'allume aussi (seulement s'il était éteint), pas les autres projecteurs. L'alarme et les lampes démarrent chacune de leur côté : une Google Home débranchée peut mettre longtemps à répondre, les lampes ne l'attendent pas. Le bouton devient alors « Arrêter l'intrusion » : un clic coupe l'alarme et remet chaque lampe comme elle était et éteint le projecteur du pommier. Au bout de 20 minutes, tout s'arrête tout seul.

## Les boutons dans la scène

Tous les boutons de la vue sont des **icônes rondes posées dans la scène, en colonne en haut à droite**, sur ordinateur comme sur téléphone. Passe le doigt ou la souris dessus (ou un appui long) pour lire leur nom. Une icône est **en couleur** quand son réglage est actif. Il n'y a plus de bouton « Vue du dessus ».

| Icône | Ce qu'elle fait |
|---|---|
| ▦ Vue Matrix / Vue normale | passe en vue « fil de fer » (Matrix) puis revient à la vue normale ; sur téléphone, la scène s'ouvre en vue Matrix, sur ordinateur en vue normale |
| ⚒ Projets | montre ou cache ce qui est en projet et n'existe pas encore : la pergola et sa glycine, la terrasse en bois avec le salon de jardin et sa moustiquaire, et le mobilier de la chambre de Matou (lit, table de chevet, bureau, chaise, rideau). Bleu (montrés) à l'ouverture ; dans les deux vues. |
| ⌁ Objets de la bibliothèque | montre ou cache tout ce qui vient de la galerie d’objets 3D (meubles, électroménager, luminaires, plantes, arbres, appareils) : ce qui reste à l’écran n’y est pas encore. Montrés à l’ouverture |
| ◔ Champ des caméras | vue Matrix seulement : montre ou cache, devant chaque caméra, une pyramide bleue translucide qui dessine ce qu'elle voit (son angle de vue), arrêtée au sol, à la hauteur de la maison et aux limites du terrain (le côté intérieur des haies), avec un trait à chaque endroit où elle est coupée ; certaines s'arrêtent aussi à ce qui leur cache la vue : le portail devant les récupérateurs d'eau (et lui descend jusqu'au sol du portail, en contrebas), le salon de jardin à la maison et au cerisier, le pommier à la maison, le toit de la volière à la maison et au bout de la cage (pour elle, le champ va jusqu'à la limite de propriété à droite, par-dessus la haie), le pommier inversé au gros buisson ; les deux caméras de la volière n'en ont pas ; pratique pour voir ce qui est couvert et où deux caméras se recoupent. Elle traverse les murs et ne suit pas le zoom. Bleu quand il est montré ; éteint en revenant à la vue normale |
| ⓘ Légende | montre ou cache le nom des plantes du jardin ; vue normale seulement ; en couleur quand elle est montrée |
| ⇄ Liaisons | vue Matrix seulement : chaque appui passe au groupe de traits suivant (rien, box, ESP32, Hue, box de la télé) ; le groupe montré s'écrit à côté de l'icône |
| ☀ / ◐ Lumière | chaque appui passe de **Jour** (☀) à **Heure actuelle** (◐, en couleur) et inversement |
| ↻ Réinitialiser la vue | revient à la vue d'arrivée (de biais, depuis le jardin) |

Le choix **« Lumière »** :

- **Jour** (par défaut) : plein jour forcé, quels que soient l'heure, la météo et les volets ;
- **Heure actuelle** : le jour qui entre vraiment par les vitres, d'après l'heure, le ciel et la part de vitre découverte par les volets ; la nuit, seules les lampes allumées éclairent. Le **soleil est à sa vraie place** pour la date et l’heure de l’ouverture de la page : les ombres dehors suivent donc la saison et l’heure (longues et basses en hiver, courtes et hautes en été). La position est prise **une seule fois, à l’ouverture** : les ombres n’évoluent pas avec l’heure, il faut recharger la page pour les remettre à jour. Avec « Jour », le soleil reste fixe.

Le choix est gardé sur l'appareil.

## Les câbles

La vue 3D montre les **câbles réseau de la maison** : d’un **rose tirant sur le rouge**, avec une petite icône RJ45 au milieu. Ils ne s’affichent que **quand les liaisons « Box » sont choisies** (en vue Matrix, avec ses traits). Ils ne se modifient pas depuis la WebApp.

## Se déplacer dans la scène

Il n'y a plus de titre, de compte des lampes ni de rappel de gestes autour de la scène : seulement la scène et ses icônes. Les gestes : glisser (clic gauche ou clic molette) pour tourner, clic droit pour déplacer, molette (ou pincement) pour zoomer, cliquer une ampoule ou la clim pour l'allumer ou l'éteindre, une caméra pour l'ouvrir, une fenêtre pour monter ou descendre son volet.
- Souris : glisser avec le clic gauche (ou la molette enfoncée) pour tourner, clic droit pour déplacer, molette pour avancer vers le pointeur : d'un pas proportionnel à la distance de ce qui est sous lui (quelques crans pour traverser le jardin, un pas fin de près). Un clic sur le décor (ni lampe, ni appareil, ni fenêtre) en fait le centre de rotation : la vue glisse vers le point touché et tourne ensuite autour.
- Doigts : glisser pour tourner, pincer pour zoomer. Au début du geste, la vue tourne et zoome autour de ce qui est au centre de l'écran : on peut s'approcher aussi près qu'on veut, sans butée.
- Un appui qui glisse de plus de quelques pixels compte comme un déplacement, pas comme un clic.

## Ce qui se clique

Dans cet ordre de priorité, quand plusieurs choses sont sous le pointeur :

1. **Un oiseau du jardin ou le renard** (vue normale seulement) : la vue vient près de lui (1,50 m ; un peu plus loin pour le renard) et **le suit**, en vol comme posé ou en marche. Un clic sur lui, ou ailleurs, le lâche ; un clic sur un autre animal passe à celui-là. La cible est tout son corps, et un peu autour pour les petits.
2. **Un triangle d'alerte** au-dessus d'une caméra : ouvre la caméra sur ce clip (voir plus bas).
3. **Une ampoule** : allume ou éteint la lampe Hue.
4. **Une clim** : l'allume ou l'éteint.
5. **Une caméra** (la plus proche de l'œil ; cachée par un mur, un meuble ou un arbre, elle ne se clique pas : tourner la vue) : ouvre l'onglet Caméras sur sa page ([page d'une caméra](../webapp-camera/README.md)).
6. **Le radiateur de la cage** : commande la prise du chauffage de la volière (voir [Chauffage](../../../3-maison/chauffage/README.md)).
7. **Un écran** (télé, écrans du bureau) : y montre ce que voit une caméra de la scène, la suivante à chaque clic.
8. **Une fenêtre à volet** : donne l'ordre contraire du dernier (monter s'il était descendu, descendre s'il était monté). Le volet s'anime pendant 15 s.

### Les traits (vue Matrix)

En vue Matrix, un sélecteur **Rien / Box / ESP32 / Hue / TV box** choisit les traits montrés (**Rien** au départ, et en revenant à la vue normale). **ESP32** montre les deux cartes à la fois. Les appareils ne se cliquent pas pour cela.

Toutes ces sources sont en **blanc plein** : le pont Hue (le petit carré posé sur la caisse noire juste à côté de celle de la box), la **box** (le boîtier rond sur la bibliothèque), les **cartes ESP32** (sous le bureau, sur la tablette du pied de droite) et la **box de la télé** (le Freebox Player, rangée dans le meuble sous la télé, derrière les portes de verre).

| Source | Traits vers | Couleur du trait |
|---|---|---|
| Pont Hue | toutes les lampes de la maison | **jaune** lampe allumée, **gris** éteinte, **rouge** injoignable |
| Box | les trois clims, le groupe extérieur de la pompe à chaleur, les deux cartes, le radiateur de la cage, le frigo et le PC fixe du bureau (par leur prise connectée), la Google Home, le portable, le téléphone, le répéteur WiFi | **vert** si l’appareil répond, **orange** pour une clim éteinte, **rouge** s’il ne répond pas |
| Carte ESP32 | les volets qu’elle commande (la carte Somfy : cuisine ; la carte des servos : salon, PC et porte) | la **couleur du volet** : violet fermé, bleu ciel ouvert |
| Box de la télé | la télé | blanc |

Le **groupe extérieur de la pompe à chaleur** (le caisson blanc dehors, contre la maison) n’a pas de WiFi à lui : sa puissance et la température du dehors arrivent à la box par le module WiFi de la clim de la chambre Matou. Son trait a donc la couleur de cette clim. Il est en blanc plein en vue Matrix.

Le Player n’a pas de trait depuis la box : il est branché par câble. Les traits disparaissent en quittant la vue Matrix.

Sur chaque trait, une **petite icône** dit le type de liaison : **WiFi** (la box vers les clims, les cartes, le radiateur, le frigo, le PC fixe, la Google Home, le portable, le téléphone et le répéteur WiFi), **Zigbee** (le pont Hue vers les lampes et vers le détecteur de dehors, sous la fenêtre du PC), **roue crantée** (les cartes ESP32 vers leurs volets : la carte Somfy par radio, la carte des servos ; ce n’est pas du WiFi), **HDMI** (la box de la télé vers la télé) et **RJ45** (les câbles dessinés, par exemple celui de la box à la box de la télé).

Le **frigo** (cuisine) est en blanc en vue Matrix, ainsi que le **PC fixe et les deux écrans** du bureau.

Le **répéteur WiFi** TP-Link, posé sur le micro-ondes de la cuisine, est en blanc en vue Matrix, avec ses barres de signal ; la box le relie par le WiFi. Le **téléphone** posé sur la table ronde, le **portable** ouvert sur la table basse et la **Google Home** (le petit galet sombre au bout du meuble télé, à côté de la plante) sont en blanc en vue Matrix ; le téléphone et le portable passent au vert quand la box les voit en ligne.

**Les switchs** (les deux boîtiers noirs empilés dans la caisse du coin de la bibliothèque) et le **mini PC** à côté : blancs pleins en vue Matrix, ils ne se cliquent pas. Les huit voyants de port de chaque switch sont **verts** pour un port qui alimente une caméra et sombres sinon, d’après l’état réel du switch (le switch 1 : volières, salon de jardin, pommiers ; le switch 2 : toit de la volière, potager, portail).

## Ce que la scène montre

- **Lampes Hue** : chaque lampe allumée éclaire depuis son luminaire, avec sa couleur et sa luminosité ; éteinte, elle n'éclaire pas. La lumière sort aussi par les fenêtres.
- **Volets** : à la hauteur de leur **dernier ordre** (pas une position mesurée).
- **Clims** : leur voyant et leur état, relus régulièrement.
- **Pendule** : à l'heure.
- Le jardin ne change pas avec les saisons ni la météo.
- **Prises et caméra du salon** : les cinq prises de mesure sont dessinées à côté de ce qu'elles alimentent (machine à laver, frigo, bureau, baie réseau, chauffage de la volière), comme la caméra du salon.
- **Des oiseaux** y vivent (voir ci-dessous).

### Les oiseaux du jardin

Six oiseaux et un renard, à leur taille réelle, vivent dans le jardin en vue normale. Ils sont un décor : ils ne disent rien de la maison.

| Oiseau | Taille | Sa vie |
|---|---|---|
| Deux **moineaux** | 15 cm | Par terre autour de la mangeoire, ils ne font que sautiller (trois à dix sauts de suite) et picorer (un à trois coups de bec). De temps en temps ils s'envolent (battements d'ailes, vol plané, atterrissage) plus loin dans l'herbe ou sur le fil électrique, où seulement ils se reposent, se penchent et se retournent (sans sauter). |
| Une **mésange charbonnière** et une **mésange huppée** | 14 cm et 12 cm | Elles se posent dans la **mangeoire**, donnent un à trois coups de bec, avancent ou font demi-tour (ou les deux), picorent encore, puis repartent pour un long moment sur le fil électrique, où elles regardent, se penchent ou se reposent. |
| Un **chardonneret** | 13 cm | Il avance dans l'herbe par trois à dix petits sauts et picore à coups de bec francs, droit devant, à droite ou à gauche (trois au plus à la suite), puis s'envole sur le fil électrique ou plus loin et s'y repose, en chantant parfois. De temps en temps il va dans la mangeoire. |
| Un **pigeon ramier** | 40 cm | Posé sur le fil électrique, il descend en arc de cercle (quelques coups d'aile, un long plané, des coups d'aile pour se poser) et reste longtemps dans l'herbe : il marche, picore, marche, picore, fait une pause, recommence ; puis remonte sur le fil. |
| Un **renard** | 85 cm | Sur le toit de la cage des perruches (grillage et tôle) : il marche d'un bout à l'autre du toit en ligne droite, avec parfois un virage, sans jamais courir ; au bout il fait une pause puis demi-tour. Après quelques longueurs il s'arrête plus longtemps : assis (jusqu'à 1 minute), couché (jusqu'à 5 minutes), ou debout à regarder et flairer (jusqu'à 30 secondes). |

Quand une **mésange** ou le **chardonneret** (pas les moineaux, qui volent sans paliers) descend, il ne plonge pas droit : il suit un **arc de cercle** et descend par **paliers** (il plane, un coup d’aile le remonte un peu, il replane), deux ou trois fois (le chardonneret, lui, entre dans la mangeoire par un seul palier et la quitte sans palier).

En **montant** vers le fil, un oiseau bat des ailes tout du long (les mésanges et le chardonneret montent en plus par à-coups). En vol, le corps des oiseaux suit la pente de leur trajectoire.

En picorant, les moineaux, les mésanges et le chardonneret donnent leurs coups de bec droit devant, à droite ou à gauche.

Un oiseau se pose sur le fil **face au voisin** (dans le sens où il arrive), y reste, puis se **retourne** sur place vers le jardin avant de redescendre ; sur le fil, les oiseaux restent à **50 cm au moins** les uns des autres.

Un clic sur un oiseau fait suivre la vue (voir « Ce qui se clique »).

### Les triangles d'alerte

Au-dessus de chaque caméra dont le **dernier clip n'a pas encore été lu** (sur aucun appareil), un triangle s'affiche :

| Couleur | Sens |
|---|---|
| Rouge, cyan, jaune, marron, fuchsia | Claude a repéré dans ce clip un humain, un oiseau, un chat, un autre animal ou autre chose ([Claude et les clips](../../../2-cameras/cameras-claude/README.md)) |
| Violet | des yeux qui brillent vus la nuit ([Météo et yeux](../../../2-cameras/cameras-meteo/README.md)) |
| Orange | un mouvement ordinaire |

Pas de triangle pour un clip de pluie ou de feuillage (sauf s'il est repéré par Claude), pour un clip effacé, pour un clip pas encore regardé par Claude ni pour un mouvement en cours (sauf sur les caméras des perruches, voir [Claude et les clips](../../../2-cameras/cameras-claude/README.md)), ni pour une caméra en mode pluie ou vent. Les triangles sont relus toutes les 5 s. Un clic ouvre la caméra sur ce clip, qui devient lu.

## La vue Matrix

Les objets ne sont plus que leurs arêtes : vertes sur fond noir en thème sombre, grises sur fond clair en thème clair (une teinte par genre : maison, mobilier, arbres, jardin). Ce qu'on peut piloter dit son état en couleur :

| Objet | Couleur |
|---|---|
| Caméra | trois cercles : **vert** allumée, **orange** en démarrage, **rouge** éteinte ou inconnue |
| Lampe pilotable | trois cercles **jaunes** si elle est allumée, **rouges** si elle est éteinte ou injoignable ; l'ampoule garde la couleur de sa lampe |
| Volet | **violet** fermé (au moins à moitié), **bleu ciel** ouvert |
| Clim | trois cercles **verts** en marche, **orange** éteinte, **rouges** injoignable |
| Radiateur de la cage | cercles **verts** en marche, **rouges** à l'arrêt |
| Températures | au-dessus de chaque clim, aux détecteurs Hue (salle de bain, cage, et dehors sous la fenêtre du PC) et au-dessus du groupe extérieur de la pompe à chaleur (la température du dehors qu’il mesure, par pas de 0,5 °C) : pour une clim, en **vert** si elle tourne, **orange** si elle est éteinte, **rouge** si elle est injoignable ; **orange** aussi pour une simple mesure des détecteurs Hue ; « – » si inconnue |
| Signal WiFi | trois barres (pour les clims, **vertes** si elle est allumée, **orange** éteinte, **rouges** injoignable ; pour les autres, la couleur du signal) au-dessus des clims, du radiateur de la cage, de la télé du salon (Freebox Player) et des **deux cartes ESP32 posées sous le bureau, sur la tablette du pied de droite** (celle des volets et celle des servos, en blanc en vue Matrix ; grises si la box les voit sans signal, absentes si elle ne les voit pas) : **3 vertes** bon signal (−60 dBm ou mieux), **2 orange** moyen (jusqu'à −72 dBm), **1 rouge** faible, **grises** inconnu |

À chaque fenêtre et aux deux portes d’entrée (à l’intérieur), à la porte intérieure de la volière, au portail, au portillon et à la porte du garage, un petit boîtier gris et son aimant montrent la place d’un **détecteur d’ouverture** (voir « Ouvertures » plus bas). La clé Zigbee qui les lit est dessinée tout en haut de la bibliothèque ; en vue Matrix, la liaison **Capteurs** (bouton ⇄) tire un trait blanc de la clé à chacun d’eux.

Les étiquettes et les barres se voient à travers les murs. Les oiseaux du jardin ne sont pas montrés en vue Matrix.

> Sur téléphone (moins de 1024 px de large), la scène **s'ouvre en vue Matrix** : elle est bien plus légère à dessiner. Le bouton « Vue normale » affiche la scène complète (ombres, herbe et haies un peu allégées pour ne pas ralentir le téléphone), et « Vue Matrix » y revient. Sur ordinateur, la scène s'ouvre en vue normale.

## Économie

La scène n'est redessinée que quand quelque chose change, et jamais quand elle est hors de l'écran ou que la page est cachée. En vue normale, les oiseaux du jardin la font redessiner 30 fois par seconde tant qu'elle est à l'écran ; en vue Matrix (sans oiseaux), elle ne l'est que sur changement. Sur téléphone, la qualité est réduite (ombres, herbe).

## Ouvertures (détecteurs de porte et de fenêtre)

Sous la vue 3D, le bandeau « Ouvertures » se déplie. Il liste chaque porte et fenêtre, déjà nommée, avec son état (« Ouvert », « Fermé », pile) ou « non associé ».

| Bouton | Effet |
|---|---|
| Associer | La maison attend un capteur (4 minutes) : retirez sa languette ou maintenez son bouton 5 secondes. Il prend le nom de la ligne. |
| Annuler | Arrête l'attente. |

Pendant une absence (« Je pars » ou mode vacances), une porte ou une fenêtre qui s'ouvre :

- **déclenche l'intrusion** (alarme sur l'enceinte, lampes, projecteur), comme le bouton « Intrusion » ; on l'arrête avec ce même bouton. En rentrant à pied sans avoir touché « Je reviens », l'ouverture du portillon la déclenche aussi ;
- envoie un message dans la discussion et sur Telegram ;
- affiche un triangle rouge sur elle dans la vue 3D, tant qu'elle reste ouverte ;
- passe son nom en rouge dans la liste.

La nuit, ouvrir le **portail**, le **portillon** ou l'une des **deux portes d'entrée** allume la lampe de dehors (rose en night club), celle du sas et le projecteur pendant 10 minutes, comme le détecteur de mouvement de dehors.

Tant que la clé Zigbee n'est pas branchée au mini PC, le bandeau indique « Clé Zigbee absente ».

---

Précédente : [La WebApp](../webapp/README.md) · Suivante : [L'onglet Caméras](../webapp-cameras/README.md)
