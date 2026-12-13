[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Lumière

L'onglet **Lumière** de la WebApp commande les lampes Philips Hue de la maison, rangées par zone, et montre les détecteurs de mouvement. Ce que sont les lampes, le pont et ses règles : [Lumières](../../../3-maison/lumieres/README.md).

## Ce que montre l'onglet

L'onglet lit le pont Hue toutes les **5 secondes** (seulement quand la page est visible). Un changement fait ailleurs (appli Hue, interrupteur, règle du pont) apparaît donc au plus 5 s après.

De haut en bas :

1. deux boutons, **Tout allumer** et **Tout éteindre** ;
2. un rectangle par **zone**, dans un ordre fixe : Volière, Salon, Cuisine, Entrée, Sas, Dehors, SdB, Couloir.

Il n'y a pas de plan dans cet onglet : les lampes se voient à leur place dans la vue 3D de [Home](../webapp-home/README.md).

> Une lampe du pont qui n'est dans aucune zone n'existe pas dans l'application : ni ici, ni dans la vue 3D, ni dans la consommation de House Sync. La zone SdB contient aussi la lampe du WC.

## Tout allumer, Tout éteindre

| Bouton | Couleur | Ce qu'il fait |
|---|---|---|
| **Tout allumer** | fond bleu, texte blanc | allume toutes les lampes des zones, **à pleine puissance et en blanc « Lumineux »** (le blanc de la scène du même nom de l'appli Hue) |
| **Tout éteindre** | fond de carte, texte rouge | éteint toutes les lampes des zones |

- **La Volière n'est jamais touchée** : la lampe des perruches reste comme elle est.
- Les lampes sont commandées une par une. Une lampe qui ne répond pas est sautée et ne bloque pas les autres.
- Pendant l'envoi, les deux boutons sont grisés.

## Une zone

Chaque zone est un rectangle repliable (ouvert au départ). Un clic sur son titre le replie ou le rouvre.

- **Le nom** de la zone, puis le **compte** : par exemple « 2/7 allumée(s) ».
- **ON / OFF de la zone**, à droite : deux cases accolées.
  - **ON** est mis en avant (texte gras, fond plus clair, légère ombre) quand toutes les lampes qui répondent sont allumées.
  - **OFF** est mis en avant quand aucune n'est allumée.
  - **Aucun des deux** n'est mis en avant quand la zone est mélangée (certaines allumées, d'autres non) : les deux restent cliquables.
  - **ON** allume toutes les lampes de la zone à pleine puissance et en blanc « Lumineux » (une lampe restée en couleur ou en veilleuse revient à un blanc clair), **OFF** les éteint.
- Puis la **grille des lampes** : 3 cases par ligne sur téléphone, 4 sur tablette, 6 sur grand écran.

## Une lampe

Chaque case contient :

- **le nom** de la lampe (coupé s'il est trop long ; le nom entier s'affiche au survol) ;
- **un petit interrupteur ON / OFF** juste dessous (ON allume à pleine puissance, en blanc « Lumineux ») ;
- **un rond avec une ampoule**, en haut à droite (le même dessin que dans la vue 3D) ;
- **un curseur de luminosité**, seulement pour une lampe qui varie.

### Les couleurs d'une case

| Ce qu'on voit | Ce que ça veut dire |
|---|---|
| Ampoule **orange** (ou la couleur de la lampe, pour une lampe de couleur), **bordure de la même couleur** | allumée à fond |
| Ampoule et bordure **plus pâles, presque blanches** | allumée, luminosité basse (plus elle est basse, plus c'est pâle) |
| Ampoule **grise**, bordure grise normale | éteinte |
| Ampoule **rouge**, interrupteur grisé | injoignable : la lampe ne répond pas au pont (souvent coupée à l'interrupteur mural) |
| Bordure **bleue** au survol | la souris est sur la case |

Une lampe injoignable est toujours montrée **éteinte**, même si le pont la croit allumée : coupée au mur, elle est éteinte.

### Les gestes

- **ON** : allume la lampe à **pleine puissance** (toujours, quelle que soit sa luminosité d'avant).
- **OFF** : l'éteint.
- **Le curseur** (barre remplie de bleu jusqu'à la poignée, de 1 à 100 %) : on le fait glisser, la couleur de l'ampoule suit tout de suite, et la valeur part au pont **au relâchement** seulement (le pont n'aime pas recevoir des dizaines d'ordres). Le pourcentage s'affiche au survol.
- Pendant l'envoi, l'interrupteur de la lampe est grisé.

## La lampe des perruches

La lampe « Perruche » de la Volière a un bouton en plus sous sa case, visible seulement quand elle est allumée :

- **Éteindre la lumière en 15 min** : la luminosité descend doucement jusqu'au minimum en 15 minutes, puis la lampe s'éteint. C'est le pont qui fait tout : l'extinction a lieu même si le mini PC s'arrête.
- Pendant la descente, le bouton devient rouge et affiche **Annuler l'extinction (14:32)**, avec le temps restant en minutes et secondes (relu toutes les 10 s). Le curseur descend en même temps, en ligne droite.
- Un clic sur **Annuler l'extinction** arrête la descente et rend la luminosité d'avant en 2 secondes.
- **Extinction impossible** (en rouge) : le pont a refusé (lampe éteinte ou injoignable).

Le même bouton existe sur la page de la caméra de l'intérieur de la volière : [Page d'une caméra](../webapp-camera/README.md).

## Les projecteurs des caméras

Sous les lampes, un cadre **Projecteurs des caméras** : un interrupteur **Oui / Non** par caméra équipée d'un projecteur (lumière blanche) : `pommier` et `potager`.

- **Oui** allume le projecteur, **Non** l'éteint, comme une lampe. L'état est relu toutes les 10 secondes.
- Seul l'allumage à la main est commandé : le mode automatique du projecteur (la nuit, sur détection) et sa luminosité restent ceux réglés dans l'application de la caméra.
- **(injoignable)**, interrupteur grisé : la caméra ne répond pas. Il faut qu'elle soit alimentée et que son accès HTTP (port 80) soit activé dans ses réglages réseau.
- Le même projecteur se commande aussi depuis sa caméra (`pommier`, `potager`) : un rond **ampoule** posé sur la vidéo en direct (orange allumé, gris éteint, rouge injoignable), un clic l'allume ou l'éteint.
- Dans la vue 3D de Home, un projecteur allumé se voit : un disque jaune sous l'objectif de la caméra et sa lumière sur le jardin (en vue Matrix, le disque seul). Il ne se commande pas depuis la vue 3D.

## Les détecteurs de mouvement

Sous la grille de certaines zones, une ligne par détecteur :

- **Volière** : le détecteur de la cage, « motion interieur » ;
- **Dehors** : « motion exterieur », sous la fenêtre du PC ;
- **SdB** : le détecteur de la salle de bain et du WC, « motion sdb ».

Chaque ligne donne :

| Indication | Ce que ça veut dire |
|---|---|
| **Mouvement** (pastille orange, texte gras) | le détecteur voit un mouvement en ce moment |
| **Calme depuis 02/11 15:44** (texte gris) | pas de mouvement depuis cette date et cette heure |
| **Mouvement inconnu** | le pont ne dit pas l'état |
| **4,5 °C** | la température mesurée par le détecteur |
| **12 lx** et **· sombre** | la luminosité ambiante en lux ; « sombre » quand le pont juge qu'il fait noir |
| **Pile 80 %** | la charge de la pile |
| **· injoignable** après le nom | le détecteur ne répond plus au pont |

Les règles qui allument ou éteignent à partir de ces détecteurs vivent dans le pont ; on les active ou les coupe dans l'onglet [Automatisations](../webapp-automatisations/README.md).

## Messages

| Message | Cause |
|---|---|
| Chargement des lumières… | première lecture en cours |
| Le pont Hue n'a pas répondu. | le pont ne répond pas (en bandeau au-dessus de la liste si une liste était déjà affichée) |
| Le pont Hue n'est pas configuré (HUE_APP_KEY). | la clé du pont manque dans la configuration du mini PC |
| Aucune lampe trouvée. | le pont répond mais aucune lampe n'est dans une zone |

---

Précédente : [La page d'une caméra](../webapp-camera/README.md) · Suivante : [Onglet Volet](../webapp-volet/README.md)
