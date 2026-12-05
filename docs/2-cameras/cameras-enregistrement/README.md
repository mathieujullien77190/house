[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Enregistrement et détection

L'enregistreur (le conteneur `motion`) filme tout en continu, repère les mouvements et en fait des clips. Il ne reconnaît pas les objets : pour lui, un mouvement est un mouvement (c'est Claude qui regarde ensuite ce qu'il y a dans le clip).

## L'enregistrement continu

- Le flux principal 4K de chaque caméra est copié tel quel (sans le recoder, donc sans perte et sans effort) en **segments de 10 s**.
- Les segments sont gardés **6 heures**, puis effacés. Ce n'est pas une archive : la 4K en continu ferait environ 65 Go par jour et par caméra.
- Ces 6 heures laissent le temps à House Sync de copier les clips même s'il a été arrêté un moment.

## La détection de mouvement

- L'enregistreur lit le **flux léger** de la caméra, **5 images par seconde**, réduites à **160 × 90** points en gris.
- Il compare chaque image à la précédente. Un point a « bougé » si sa luminosité a changé de plus de **25** (sur 255). Il y a mouvement quand au moins **0,5 %** des points de la zone surveillée ont bougé.
- Si plus de **60 %** de l'image change d'un coup, c'est un **changement de lumière** (lampe allumée, passage jour-nuit de l'infrarouge) : ignoré.
- Un **événement** s'ouvre quand le mouvement dure au moins la **durée minimale** (1 s par défaut). Un calme de plus d'1 s avant fait oublier le début (une goutte, un insecte).
- Il se ferme après **5 s** de calme, ou au bout de **5 minutes** même si ça bouge encore : un mouvement qui continue ouvre alors un nouvel événement.
- Seule la **zone de surveillance** compte (dessinée dans la WebApp, page de la caméra, sur PC) : le reste de l'image est ignoré.

## Les réglages de la détection

Par caméra, dans House Sync (Réglages, bloc de la caméra, « Détection du mouvement ») :

| Réglage | Valeurs | Effet |
|---|---|---|
| Sensibilité du mouvement | 1 (faible) à 5 (très élevée), 3 « normale » | 5 : les seuils tombent à 0,45 fois l'écart de gris et 0,3 fois la part de points (un chat, un oiseau, la nuit) ; 1 : 1,6 et 3 fois (ignore feuilles et insectes) |
| Durée minimale d'un mouvement | 0 (« aucune ») à 30 s, 1 s au départ | Un mouvement plus court n'ouvre aucun événement |
| Feuillage, pluie | 0 (coupé) à 60 zones | Étiquettes vert et bleu, voir [météo](../cameras-meteo/README.md) |

House Sync renvoie ces réglages à l'enregistreur **chaque minute** : un redémarrage ne les perd pas.

## La détection suit les clips

La détection ne tourne que si la caméra garde des clips **maintenant** :

- réglage « Clips vidéo » sur **Jamais** : détection éteinte ;
- sur **La nuit** : éteinte le jour ;
- **mode pluie, vent ou brouillard** actif : éteinte ;
- **zoom optique** pas au grand angle : analyses en pause (voir [le zoom](../cameras-zoom/README.md)).

Un mouvement sans clip ne servirait à rien, et l'arrêt économise le mini PC. L'indicateur 🏃 du direct dit quand la détection tourne vraiment. Les segments, eux, sont toujours enregistrés.

## Le clip

- Quand l'événement est fini et que ses segments sont écrits, l'enregistreur les met bout à bout, de **5 s avant** le début à **5 s après** la fin : un MP4 4K H.265.
- Il fait aussi une **copie légère** en H.264 720p : la 4K H.265 n'est lue que par Safari et quelques navigateurs. La WebApp lit l'original sur PC et la copie légère sur téléphone.
- Les **contours du mouvement** (les zones qui bougent) sont gardés à part : la WebApp les dessine en rouge par-dessus le clip.
- `voliere-interieur` garde aussi le **son** de ses clips, amplifié (le micro est très faible), dans un fichier à part.

## Clips qui se suivent

Un mouvement qui reprend peu après le précédent donne deux clips qui se chevauchent un peu (les 5 s de marge). Les clips qui se chevauchent sont **fusionnés 30 minutes après** la fin du dernier, en un seul clip qui va du début du premier à la fin du dernier ; la **catégorie la plus importante** l'emporte (voir [Claude et les clips](../cameras-claude/README.md)).

- Une même caméra seulement, et une suite de clips fusionnée ne dépasse pas **10 minutes** : le reste fait un autre clip.
- **Jamais fusionnés** : un groupe qui contient un clip **sauvegardé** (dont ceux enregistrés à la main) reste tel quel, clip par clip. Un clip **violet** (yeux qui brillent) se fusionne, et le clip réuni reste violet. Les clips déjà supprimés parce que Claude n'y voyait rien ne comptent pas.
- Avant la fusion, chaque clip a déjà sa couleur (vert, bleu) 1 à 2 minutes après sa fin et est regardé par Claude ; après, le clip fusionné est refait et sa couleur recalculée sur le tout.
- **Les anciens clips** (plus de 6 h : l'enregistreur n'a plus les morceaux d'origine) se fusionnent par une commande lancée à la main, qui assemble les fichiers de clip sans doublon d'image. Elle ne supprime aucun original : ils sont rangés dans `data/backup/manual/merged-originals/` ; l'option `--dry-run` montre ce qui serait fait. Détail : `code/stack/motion/src/CLAUDE.md` (§ 4 bis).

## Clip à la main

Le rond **Enregistrer** en haut à gauche de la vidéo (WebApp) lance un clip tout de suite : gris au repos, rouge qui pulse en cours ; un second clic l'arrête, sinon il s'arrête seul à 3 minutes. Ce clip est **toujours copié**, quel que soit le réglage des clips, et **sauvegardé d'office** (jamais effacé). Il arrive dans la frise en environ une minute.

## Les couleurs de la frise

| Couleur | Sens |
|---|---|
| Rayé rouge | Événement en cours |
| Orange | Mouvement ordinaire |
| Vert | Feuillage |
| Bleu | Pluie |
| Violet | Des yeux qui brillent vus pendant le mouvement |
| Rouge | Repéré par Claude : un humain |
| Cyan | Repéré par Claude : un oiseau |
| Jaune | Repéré par Claude : un chat |
| Marron | Repéré par Claude : un autre animal |
| Fuchsia à petits pois | Repéré par Claude : autre chose d'inhabituel |

Priorité : une couleur de Claude > violet > bleu > vert > orange. Le vert et le bleu arrivent **1 à 2 minutes** après la fin du mouvement ; les couleurs de Claude 1 à 3 minutes après la fin (le temps que Claude regarde). Voir [météo et étiquettes](../cameras-meteo/README.md) et [Claude](../cameras-claude/README.md).

## Suite

Ce que deviennent les clips (copie, garde, ménage) : [clips, garde et ménage](../cameras-clips/README.md).

---

Précédente : [Les caméras en direct](../cameras-direct/README.md) · Suivante : [Clips, garde et ménage](../cameras-clips/README.md)
