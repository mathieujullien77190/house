[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Documentation

L'onglet Documentation montre cette documentation dans House Sync, avec son sommaire, sa recherche et ses schémas : tout ce qu'il faut savoir sur la maison, sans quitter la page.

## D'où vient le texte

Ce sont les mêmes pages que celles qu'on lit sur GitHub : il n'y en a qu'un seul exemplaire. Chaque fois que House Sync est déployé sur le mini PC, l'onglet est refait à partir de ces pages. Une page corrigée n'apparaît donc dans l'onglet qu'après le déploiement suivant de House Sync ; sur GitHub, elle est lisible tout de suite.

Une fois l'onglet ouvert, la lecture ne demande plus rien au mini PC : elle marche même si un service ne répond plus.

## Le sommaire

Sur grand écran (dès 1024 px), le sommaire reste à gauche de la page, même quand on fait défiler le texte. Il commence par **l'accueil**, puis range les pages par rubrique, dans le même ordre que cette documentation :

| Rubrique | Contenu |
|---|---|
| Vue d'ensemble | la maison, le matériel, le réseau, les applications, la chaîne, le glossaire |
| Caméras | direct, enregistrement, clips, réglages, météo, zoom, PoE, Claude |
| Maison | lumières, volets, clims, chauffage, box et invités, mangeoire |
| Applications | la WebApp, House Sync et Chez Matou, chacune avec une page par écran |
| Schémas électroniques | le câblage des boîtiers et du réseau PoE |
| Exploitation | déploiement, sécurité, session Claude, données, coupure de courant, dépannage |

Un clic sur le nom d'une rubrique ouvre sa page d'accueil, un clic sur un titre ouvre la page ; la page ouverte est **en bleu sur fond bleu pâle**. Chaque page se termine par ses liens « Précédente » et « Suivante », comme sur GitHub.

## Chercher

Le champ **Chercher dans les titres**, en haut du sommaire, le réduit pendant qu'on tape aux pages qui répondent. La recherche lit :

- le titre de chaque page et ses intertitres ;
- le nom de sa rubrique et de son groupe (« WebApp », « House Sync »…).

Les accents et les majuscules ne comptent pas (« camera » trouve « Caméras »), et plusieurs mots doivent tous être trouvés (« clim prise »). Effacer le champ remet tout le sommaire. Si rien ne répond : « Aucune page ne correspond. ». La recherche ne fouille pas le texte des paragraphes.

## Sur téléphone

Le sommaire ne tient pas à côté de la page : il se replie derrière le bouton **▶ Sommaire**, au-dessus du texte, qui rappelle en gris le titre de la page ouverte. Un toucher le déplie (▼), avec la recherche ; choisir une page le referme et remonte en haut de la nouvelle page. Les tableaux et les schémas larges défilent de côté dans leur bloc, sans faire déborder la page.

## Les liens et les schémas

- Un lien vers une autre page de la documentation (souligné en pointillés) l'ouvre dans ce même onglet, au bon intertitre si le lien en vise un.
- Un lien vers un site extérieur s'ouvre dans un nouvel onglet du navigateur.
- Un lien qui mène ailleurs que dans la documentation (le dépôt GitHub, par exemple) n'est pas cliquable dans l'onglet : son texte reste, sans lien.
- L'adresse de la page se termine par `#doc/<page>` : on peut la garder en favori ou l'envoyer ; en l'ouvrant, House Sync va directement sur l'onglet Documentation, à cette page (après la clé si la session a expiré). **Recharger la page** (F5) ramène en revanche toujours à l'onglet Base.
- Les **schémas** sont dessinés à l'ouverture de la page et suivent le thème clair ou sombre de House Sync. Le premier schéma met un instant à apparaître (« Schéma en cours de dessin… »). Si un schéma ne peut pas être dessiné, son code s'affiche à la place.

---

Précédente : [Onglet Réglages](../sync-reglages/README.md) · Suivante : [Chez Matou, la page invité](../../chez-matou/chez-matou/README.md)
