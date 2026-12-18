[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# La page d'une caméra

La page d'une caméra montre son direct, les images gardées et les clips, avec une **frise** du temps pour naviguer. On l'ouvre depuis la mosaïque de l'onglet Caméras, depuis une caméra de la vue 3D, depuis un lien de Claude ou depuis une autre caméra.

Sur grand écran, la page s'affiche sous la barre, avec un **fil d’Ariane « Caméras › nom de la caméra »** (un clic sur « Caméras » ramène à la liste) au-dessus, puis la vidéo (plus de titre : le nom est dans le fil d’Ariane). Sur téléphone, elle prend **tout l'écran** : la vidéo en haut, la frise en bas, une croix **✕** en haut à gauche pour revenir à la mosaïque.

Ouvrir une autre caméra recrée l'écran : rien de la précédente ne reste (zone, clip, réglages de l'écran), sauf le son du direct.

## Ce que montre la vidéo

Trois choses possibles, selon l'endroit choisi sur la frise :

- **Le direct** (à l'ouverture, ou après « Direct ») : l'image en temps réel.
- **Une image gardée** : House Sync garde une image toutes les 10 s (5 s en mode pluie, vent ou brouillard). En bas à gauche, son **code permanent** (par exemple `bz`), qui ne change jamais et sert à la retrouver. Sans image à cet instant : « Pas d'image gardée à cet instant (une toutes les 10 s, quelques jours). »
- **Un clip** : la vidéo d'un événement. Une barre de lecture maison est posée en bas de l'image (« Lecture » / « Pause », position) ; un clic sur la vidéo lance ou arrête le clip.

Pendant un clip, des **contours rouges** (polygones rouges à fond rouge pâle) entourent ce qui bouge, image par image ; les yeux vus la nuit sont entourés de la même façon. Rien sur le direct.

Un clip qui ne se lit pas affiche un message avec « Fermer » : « Le clip n'a pas pu être chargé : le réseau a coupé. Réessaie. », « Cet appareil n'arrive pas à décoder cette vidéo. Essaie sur un ordinateur. », « Cet appareil ne lit pas ce format de vidéo. Essaie dans un autre navigateur. » Sur ordinateur, c'est le clip original (H.265, 4K) ; sur téléphone, la copie légère (H.264).

Un événement sans clip montre un cadre noir qui dit pourquoi :

- « Événement en cours : le clip arrivera à la fin du mouvement. »
- « Clip en cours de copie par House Sync… Il apparaîtra dès qu'il est prêt. » (fini depuis moins de 10 min)
- « Pas de clip pour cet événement. Les clips étaient coupés : mode pluie ou brouillard, ou réglage de la caméra. »

## Les boutons sur la vidéo

Tous les boutons posés sur la vidéo sont de petits carrés de même taille. La couleur du cadre dit souvent l'état : **bleu** actif, gris neutre, **rouge** en échec.

### En haut à gauche

- **L'œil** (« Cacher les composants sur la vidéo » / « Afficher les composants sur la vidéo ») : cache **d'un coup** tout ce qui est posé sur la vidéo (indicateurs, heure, boutons, barre de lecture, contours rouges), pour voir l'image seule. Cadre bleu quand tout est montré. Un clic sur la vidéo lance ou arrête toujours le clip.
- **Le rond d'enregistrement** (direct seulement, « Enregistrer un clip » / « Arrêter l'enregistrement ») : rond gris au repos, **rouge plein qui pulse** pendant l'enregistrement. Un clic commence, un second termine ; arrêt seul au bout de **3 min**. Le clip est **sauvegardé d'office**, copié par House Sync quel que soit le réglage des clips de la caméra, et visible sur la frise en une minute environ (« Clip en cours de copie par House Sync… Il apparaîtra dès qu'il est prêt. »). Échec : « Enregistrement impossible ». Une page rouverte retrouve un enregistrement en cours.
- **La télé** (« Voir sur la télé » / « Arrêter sur la télé ») : met le **direct** de cette caméra sur la télé (Chromecast). Icône grise au repos, **en couleur** tant que cette caméra est sur la télé. Détail plus bas, « Sur la télé ». Si la télé ne répond pas, rien ne s'affiche : l'icône reste grise (voir le [dépannage](../../../6-exploitation/depannage/README.md)).

### En haut à droite (sur téléphone : dans la rangée de boutons)

- **« L / 4K / Off »** (« Qualité du direct », direct seulement) :
  - **L** : le flux léger, rapide et peu gourmand ;
  - **4K** (par défaut) : la pleine définition, recodée par le mini PC (lourd). Le flux léger s'affiche d'abord et le 4K le remplace à sa première image ;
  - **Off** : **éteint la caméra** en coupant son port PoE sur le switch ; « L » ou « 4K » la rallume (« Caméra en démarrage… » le temps qu'elle démarre, puis le direct revient seul). « Off » n'existe que si le switch de la caméra est configuré. Switch muet : « Le switch n'a pas répondu. » Voir [PoE](../../../2-cameras/cameras-poe/README.md).
- **« ×1 » à « ×5 »** (« Zoom optique ») : seulement pour une caméra à objectif motorisé (aujourd'hui `pommier`), en direct, caméra allumée. L'objectif va droit au niveau choisi ; le plus proche de sa position est allumé. Pendant le zoom et 20 s après le retour à ×1, la détection de mouvement de cette caméra est en pause. Voir [Zoom](../../../2-cameras/cameras-zoom/README.md).

### Sur téléphone seulement (rangée de boutons)

- **Le bouton de Claude** (icône orange, « Poser une question à Claude ») : ouvre le chat de Claude, le champ de la question prêt ([Chat de Claude](../webapp-chat/README.md)).
- **« Caméra précédente »** (un triangle vers la gauche, grand écran) et **« Caméra suivante »** (un triangle vers la droite) : ouvrent la caméra voisine dans l'ordre de la mosaïque (la première après la dernière, et inversement ; **la caméra du salon est sautée**), **au même instant** (la même image ou le même moment du clip) et avec le son s'il était ouvert. Sur téléphone, seul « Caméra suivante » est là.
- **Le partage** (trois points reliés, « Partager ») pendant un clip : télécharge la vidéo légère puis ouvre le menu de partage du téléphone (sans partage possible, le fichier est téléchargé). « Préparation… » pendant le téléchargement ; si c'était trop long, le bouton affiche « Prêt : touche pour partager » et un second toucher ouvre le menu. Échec : « Partage impossible. » Il faut le certificat de la maison installé.

### En bas à gauche

Les **indicateurs** de la caméra, comme sur la mosaïque : température, 🌧️ ☔ 🌫️ 💨, 🏃, 👁️, rond de la lampe « Perruche », rond du chauffage. Un toucher ouvre l'infobulle ; la lampe et le chauffage se commandent d'un clic (le chauffage propose 5, 15 ou 30 min). Le détail : [Onglet Caméras](../webapp-cameras/README.md). La température ne s'affiche qu'en direct.

Sur **ordinateur**, un **curseur d'intensité** suit le rond de la lampe « Perruche » (caméra voliere-interieur, en direct), avec le pourcentage. La lampe change quand on relâche ; éteinte, elle s'allume à cette intensité. Le même curseur est sur sa vignette de la mosaïque.

Pendant un geste de zoom optique, le niveau « Zoom ×3,2 » s'y affiche puis s'efface en 1,5 s.

### En bas à droite

- **Le haut-parleur** (« Activer le son du direct » / « Couper le son du direct ») : le son du direct, ouvert seulement au clic, caméra allumée et hors clip. Cadre bleu quand le son passe ; **rouge** avec « Pas de son : le micro de la caméra est-il activé ? » s'il ne démarre pas (le micro s'active dans l'appli Reolink). Le micro des Reolink est très faible : le son est amplifié environ 32 fois. Le son **reste ouvert** quand on passe à une autre caméra.
- **« ⛶ »** (« Afficher en grand ») : la vue en grand (plus bas).

## Sous la vidéo

- **« Non sauvegardé / Sauvegardé »** (« Sauvegarder le clip (jamais effacé) », grand écran, pendant un clip) : un clip sauvegardé n'est **jamais effacé** et apparaît dans les clips sauvegardés de l'onglet Caméras ; les autres sont effacés après la durée de garde de House Sync (15 jours par défaut, voir [Clips, garde et ménage](../../../2-cameras/cameras-clips/README.md)). Le choix s'affiche tout de suite et revient en arrière si l'API refuse.
- **« Zone de surveillance »** (grand écran, direct ; une icône de cadre en bas à droite de la vidéo ; « Toute l’image » apparaît en haut à gauche pendant le dessin) : montre le polygone de la zone où l'on cherche le mouvement (par défaut toute l'image) ; bleu tant qu'on le modifie. L'extérieur de la zone est assombri. Glisser un coin le déplace ; le rond au milieu d'un côté ajoute un sommet ; double clic ou clic droit sur un sommet le retire. **« Toute l'image »** remet la zone entière. La zone est enregistrée au relâchement et appliquée par l'enregistreur dans la minute ; échec : « Zone non enregistrée ».
- Pour le clip de `voliere-interieur` (la seule caméra qui a un son enregistré), un bouton **« Activer le son »** si le navigateur a refusé de lancer le son tout seul.

## Sur la télé

Le bouton de la télé n'apparaît que si la maison a un Chromecast configuré ; il n'existe ni dans la démo ni sur la page Chez Matou. Il se montre en direct, caméra allumée ; tant que la caméra est sur la télé, il reste là (même pendant un clip) pour l'arrêter.

- La télé montre le direct **en qualité légère** et **sans le son**. Il n'y a ni pause ni réglage du volume : seulement lancer et arrêter.
- Le démarrage prend plusieurs secondes (le mini PC prépare la vidéo), et l'image a quelques secondes de retard.
- **Une seule caméra à la fois** : en lancer une autre la remplace.
- La diffusion **s'arrête seule au bout d'une heure**, ou si la télé passe à autre chose.
- Une caméra posée de côté apparaît couchée sur la télé.
- Quitter la page ou fermer le téléphone n'arrête pas la télé. Le bouton marche aussi hors de la maison, par le VPN : c'est bien la télé de la maison qui s'allume.

## La vue en grand

« ⛶ » met la vidéo en plein écran, en paysage (un téléphone tenu droit voit la vue tournée d'un quart de tour ; une caméra en portrait reste droite). « ✕ » (« Réduire ») en sort.

- **La date et l'heure** s'affichent en bas à droite (« 02/12/2026 18:30:05 »), avec les secondes : maintenant pour le direct, l'heure de la lecture pendant un clip, l'instant de l'image sinon.
- **Zoom numérique** jusqu'à ×6 : pincer, déplacer avec les doigts, **double toucher** (×5 sur le point touché, un second double toucher revient). La molette zoome seulement en vue en grand. Le zoom revient à ×1 à l'entrée, à la sortie et au changement d'image. Sur téléphone, le pincement marche aussi sur la vidéo hors vue en grand.
- Le zoom optique, lui, n'est pas remis à zéro : c'est l'objectif de la caméra, l'enregistrement le suit aussi.

## La frise

La frise est la ligne du temps sous la vidéo : **horizontale** sur grand écran (le passé à gauche), **verticale** sur téléphone (le plus récent **en haut**). Elle montre les événements, les images gardées, et l'instant regardé.

### Les commandes

- **« 10 min », « 1 h », « 6 h », « 24 h »** (« Fenêtre ») : la durée visible de la frise.
- **« Direct »** : revient au direct et zoome sur 60 s, « maintenant » au centre (c'est aussi la vue d'arrivée).
- Sur grand écran, hors vue en grand, la date et l'heure de l'instant regardé (« 02/12 18:30:05 ») s'affichent à côté des durées.

### Ce qu'on y voit

| Élément | Sens |
|---|---|
| Trait **bleu** vertical | « maintenant » |
| Zone **hachurée grise** à droite (en haut sur téléphone) | le futur, vide |
| Trait **rouge** | le curseur : l'instant regardé (il suit la lecture d'un clip) |
| Graduations grises et heures | l'échelle du temps, adaptée au zoom |
| Mince bande **bleu pâle** en bas | les périodes où des images ont été gardées (frise peu zoomée) |
| Petits **rectangles bleus** en bas | une image gardée chacun, deux tons de bleu qui alternent ; l'image montrée est bleu franc, cerclée ; un trou veut dire qu'aucune image n'a été gardée |
| Blocs de couleur | un événement chacun : il couvre **tout le clip**, des 5 s d'avant le mouvement à la fin du clip |

Les rectangles d'images n'apparaissent que si la frise est assez zoomée pour qu'ils fassent au moins 10 px chacun ; sinon, c'est la bande bleu pâle.

### Quels clips sont sur la frise

Un clip n'apparaît sur la frise qu'une fois **regardé par Claude**, 1 à 3 minutes après sa fin : on ne voit jamais un clip qu'il va supprimer parce qu'il est vide. Apparaissent tout de suite : les clips de la caméra intérieure de la volière (même en cours), les clips sauvegardés. Si le scan est en panne, un clip apparaît quand même 15 minutes après sa fin. Voir [Claude et les clips](../../../2-cameras/cameras-claude/README.md).

### La couleur des blocs

| Bloc | Sens |
|---|---|
| **Rouge** | Claude a vu un **humain** dans ce clip |
| **Cyan** | Claude a vu un **oiseau** |
| **Jaune** | Claude a vu un **chat** |
| **Marron** | Claude a vu un **autre animal** (renard, hérisson, chien…) |
| **Fuchsia à petits pois blancs** | Claude a vu **autre chose** de franchement inhabituel (rare) |
| **Violet** | des yeux qui brillent ont été vus pendant le mouvement (la nuit) |
| **Bleu** | pluie : des zones de mouvement allongées à la verticale (gouttes) |
| **Vert** | feuillage : beaucoup de zones de mouvement à la fois (feuilles agitées) |
| **Orange** | un mouvement ordinaire |
| **Rayé rouge qui pulse** | un événement **en cours** ; le bloc s'allonge jusqu'à « maintenant ». Seulement sur les caméras des perruches : ailleurs, un clip n'apparaît qu'une fois regardé par Claude |

- Un clip repéré par Claude garde sa couleur (il est gardé, jamais effacé) ; elle arrive 1 à 3 minutes après la fin du clip. Voir [Claude et les clips](../../../2-cameras/cameras-claude/README.md).
- Priorité quand plusieurs s'appliquent : la couleur de Claude, puis violet, puis bleu, puis vert, puis orange.
- **Clips fusionnés** : des clips qui se chevauchent n'en font plus qu'un bloc 30 minutes après ; il prend la couleur de la catégorie la plus importante de ses clips (humain, autre animal, oiseau, chat, autre). Les clips absorbés ne sont plus montrés. Voir [Claude et les clips](../../../2-cameras/cameras-claude/README.md).
- Le bloc ouvert est plus franc (couleur pleine) ; les autres sont un peu transparents.
- **Le bleu et le vert arrivent après coup** : l'enregistreur étiquette un clip 1 à 2 min après sa fin ; avant, le bloc est orange. Voir [Météo et yeux](../../../2-cameras/cameras-meteo/README.md) et [Enregistrement et détection](../../../2-cameras/cameras-enregistrement/README.md).
- Le survol d'un bloc donne l'étiquette, le début et la durée du clip (« person · 25/10/2026 14:51 · 15 s »).

### Les gestes

- **Molette** (grand écran) : zoomer la frise (de 20 s à 14 jours).
- **Glisser** : déplacer la fenêtre dans le temps (de haut en bas sur téléphone). Près du bord « maintenant », la fenêtre s'y accroche et suit l'heure.
- **Clic dans un bloc** : lance le clip **depuis le début** ; la frise se recadre pour que le clip occupe 90 % de la largeur ; le clip devient « Lu ✓ » sur tous les appareils.
- **Clic sur l'axe, frise assez zoomée** : affiche l'image du rectangle cliqué, qui **reste affichée** (le temps ne défile pas tout seul).
- **Clic sur l'axe, frise trop large** : affiche aussi l'image la plus proche de l'instant cliqué, avec le trait, **sans zoomer**. À cette échelle on vise à peu près : pour choisir une image précise, zoomer d'abord.

## Caméra posée de côté

Une caméra réglée « portrait » dans House Sync (comme `voliere-exterieur`) a sa vidéo tournée d'un quart de tour, dans un cadre en hauteur ; les textes et les commandes restent droits. Sur téléphone, sa vue en grand reste en portrait.

---

Précédente : [L'onglet Caméras](../webapp-cameras/README.md) · Suivante : [Onglet Lumière](../webapp-lumiere/README.md)
