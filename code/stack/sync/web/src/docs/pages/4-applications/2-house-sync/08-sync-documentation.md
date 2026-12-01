# Onglet Documentation

L'onglet Documentation est cette documentation : tout ce qu'il faut savoir sur la maison, son matériel, ses applications et leur entretien, lisible depuis House Sync.

## Le sommaire

Sur grand écran (dès 1024 px), le sommaire reste à gauche de la page, même quand on fait défiler le texte. Il range les pages par rubrique, dans l'ordre où l'on a besoin d'elles : d'abord le système en général, puis chaque écran des applications, puis les montages électroniques, enfin l'entretien.

| Rubrique | Contenu |
|---|---|
| Vue d'ensemble | la maison, le matériel, le réseau, les applications, la chaîne, le glossaire |
| Caméras | direct, enregistrement, clips, réglages, météo, zoom, PoE, Claude |
| Maison | lumières, volets, clims, chauffage, box et invités, mangeoire |
| Applications | la WebApp (un groupe), House Sync (un groupe), Chez Matou |
| Schémas électroniques | le câblage des boîtiers et du réseau PoE |
| Exploitation | déploiement, sécurité, session Claude, données, coupure de courant, dépannage |

Un clic sur un titre ouvre la page ; la page ouverte est **en bleu sur fond bleu pâle** dans le sommaire. On commence par [La maison et son système](#systeme).

En bas de chaque page, deux boutons **← Précédente** et **Suivante →** mènent aux pages voisines, dans l'ordre du sommaire : on peut lire toute la documentation d'un bout à l'autre.

## Chercher

Le champ **Chercher dans les titres**, en haut du sommaire, le réduit pendant qu'on tape aux pages qui répondent. La recherche lit :

- le titre de chaque page et ses intertitres (les titres en bleu dans la page) ;
- le nom de sa rubrique et de son groupe (« WebApp », « House Sync »…).

Les accents et les majuscules ne comptent pas (« camera » trouve « Caméras »), et plusieurs mots doivent tous être trouvés (« clim prise »). Effacer le champ remet tout le sommaire. Si rien ne répond : « Aucune page ne correspond. ». La recherche ne fouille pas le texte des paragraphes.

## Sur téléphone

Le sommaire ne tient pas à côté de la page : il se replie derrière le bouton **▶ Sommaire**, au-dessus du texte, qui rappelle en gris le titre de la page ouverte. Un toucher le déplie (▼), avec la recherche ; choisir une page le referme et remonte en haut de la nouvelle page. Les tableaux et les schémas larges défilent de côté dans leur bloc, sans faire déborder la page.

## Les liens

- Un lien vers une autre page de la documentation (souligné en pointillés) l'ouvre dans ce même onglet.
- Un lien vers un site extérieur s'ouvre dans un nouvel onglet du navigateur.
- L'adresse de la page se termine par `#doc/<page>` (par exemple `#doc/reseau`) : on peut la garder en favori ou l'envoyer ; en l'ouvrant, House Sync va directement sur l'onglet Documentation, à cette page (après la clé si la session a expiré).
- Des **schémas** dessinés montrent le matériel, les logiciels et les câblages ; ils suivent le thème clair ou sombre. Sur un schéma de câblage, laisser le doigt ou la souris sur un fil montre d'où il part et où il arrive.

## À savoir

- La documentation est livrée avec House Sync : elle se met à jour à chaque déploiement de House Sync. Elle ne demande rien au mini PC : une fois la page ouverte, elle se lit même si un service ne répond plus.
- Elle décrit la maison **telle qu'elle est** : si un écran diffère de ce qui est écrit, c'est l'écran qui a raison et la page qui est à corriger.
- Aucun mot de passe ni aucune clé n'y figure : ils restent dans le fichier `.env` du mini PC.
