# Le scan des clips par Claude et les alertes

Le Claude du mini PC regarde chaque nouveau clip du jardin et dit ce qu'il y voit, rangé dans une **catégorie** : humain, oiseau, chat, autre animal ou autre. Les clips repérés prennent la couleur de leur catégorie dans la frise, attendent qu'on les juge, et donnent une alerte dans le chat de Claude sauf pour un chat ou un oiseau. Les clips où il est sûr de ne **rien** voir sont supprimés (essai depuis le 1er décembre 2026).

## Les catégories et leurs couleurs

| Catégorie | Couleur dans la frise et la vue 3D | Icône | Alerte dans le chat |
|---|---|---|---|
| **Humain** (homme, femme, enfant) | rouge | 👤 | oui |
| **Oiseau** | cyan | 🐦 | non (ils passent tous les jours) |
| **Chat** | jaune | 🐈 | non (ils passent tous les jours) |
| **Autre animal** (renard, hérisson, chien, rongeur…) | marron | 🦊 | oui |
| **Autre** : quelque chose de franchement inhabituel, ni personne ni animal | fuchsia à petits pois blancs | ❓ | oui |

- **Autre** reste rare : jamais pour la pluie, le vent, les insectes, les ombres, les phares ou les feuilles (par exemple un drone, de la fumée, un objet qui bouge seul).
- Plusieurs choses dans un clip : une seule catégorie, dans l'ordre humain, autre animal, autre, chat, oiseau.
- Les clips repérés avant le 1er décembre 2026 n'avaient que « personne » ou « animal » : un ancien « animal » dont la note dit un chat (« chat roux ») est montré comme **chat**, un oiseau (« pie », « 2 merles ») comme **oiseau**, les autres comme **autre animal**.

## Quels clips sont regardés

- **Oui** : tous les clips, **quelle que soit leur couleur** : orange (mouvement), violet (yeux), bleu (pluie) et vert (feuillage), de toutes les caméras sauf celles des perruches.
- **Non** : les caméras `voliere-interieur` et `voliere-exterieur` (les perruches bougent tout le temps).
- Le quota de l'abonnement Claude est plus sollicité (une nuit de pluie peut donner des centaines de clips) : c'est un essai, « on verra si ça tient ».
- Les clips de plus de 30 minutes sont ignorés.

## Quand

- Un clip orange peut encore devenir bleu ou vert tant que l'enregistreur ne l'a pas étiqueté (1 à 2 minutes après la fin). Le scan attend donc que le clip soit **copié et étiqueté** : il regarde aussi les clips de pluie et de feuillage.
- Il passe **toutes les minutes** : un clip est regardé 1 à 3 minutes après sa fin. Le bloc prend la couleur de sa catégorie quelques minutes après la fin du mouvement (2 à 5 min, selon le temps que met Claude).
- Sans nouveau clip, le passage s'arrête tout de suite, sans appeler Claude.

## Comment Claude regarde

1. Le clip est découpé en **planches** de 9 images (une image par seconde, 15 planches au plus ; un clip plus long prend une image toutes les N secondes).
2. Les planches sont montrées à Claude (modèle **Sonnet** : le plus petit modèle avait raté un chat en plein jour).
3. En cas de doute, Claude demande une image en pleine résolution.
4. Il répond par une catégorie et une note courte : « chat roux », « homme », « 2 merles », « renard ».
5. Un clip où il voit quelque chose est **marqué** dans House API, avec sa catégorie, la note et le modèle.
6. Un clip où Claude répond clairement « rien » est **signalé vide** (voir plus bas). Un doute (« forme sombre ») n'est jamais signalé vide.
7. Enfin, chaque clip qu'il a regardé (une catégorie, rien ou doute) est **marqué regardé** : la WebApp peut le montrer.

Claude ne lit jamais le disque directement : il passe par House API avec **sa propre clé**, qui ne permet que de lister les clips, les lire et en marquer un (repéré, vide ou regardé).

## Les clips vides sont supprimés

- Quand Claude est **sûr** de ne rien voir dans un clip (de toute couleur), House API note la décision et **House Sync supprime**, quelques secondes plus tard, le clip (ses deux versions, son son et ses contours) **et son événement** : il disparaît de la frise. Une ligne est écrite dans le journal de House Sync pour chaque clip supprimé.
- **Jamais supprimés** : un clip **sauvegardé** (dont ceux enregistrés à la main), un clip encore **en cours**, un clip **repéré** (quelle que soit sa catégorie), un clip où Claude a **douté**, un clip qu'il n'a **pas pu regarder** (erreur, réponse illisible ou absente), et les clips qu'il ne regarde pas (caméras des perruches : ils suivent le ménage habituel).
- L'enregistreur garde encore sa propre copie 6 heures, comme pour tout clip, puis l'efface ; House Sync ne la recopie pas.
- Rien n'est supprimé en arrière : seuls les clips regardés après la mise en service le sont.

## Dans la WebApp

- **Un clip n'apparaît qu'une fois regardé par Claude** (1 à 3 minutes après sa fin) : on ne voit jamais un clip qui va être supprimé vide. Cela vaut pour la frise, la mosaïque de l'onglet Caméras, les triangles de la vue 3D et les compteurs de clips non lus.
  - Un mouvement **en cours** n'apparaît pas non plus dans la frise : le direct le montre ; son clip arrive une fois regardé.
  - Rien ne change pour les caméras des perruches (`voliere-interieur`, `voliere-exterieur`) : tous leurs clips, tout de suite, même en cours. Apparaissent aussi tout de suite : les clips sauvegardés (dont ceux enregistrés à la main).
  - **Scan en panne ou coupé** : un clip pas regardé apparaît quand même **15 minutes** après sa fin (de même pour les clips d'avant le 1er décembre 2026 et ceux que Claude n'a pas pu lire).
- **Frise** : un clip repéré a la **couleur de sa catégorie** (tableau plus haut), avant toute autre couleur, et la garde même après avoir été jugé.
- **Onglet Caméras, « Repérés par Claude »** (sous les clips sauvegardés) : les clips pas encore jugés, avec l'icône de la catégorie devant le nom de la caméra, une pastille de sa couleur et son nom (« Chat : chat roux »), la note et le modèle. Un clic ouvre la caméra sur ce clip.
  - **Garder** : le clip est sauvegardé (jamais effacé).
  - **Jeter** : il retourne au ménage habituel.
- **Vue 3D** de Home : les clips repérés y apparaissent comme avertissements, de la couleur de leur catégorie.
- Tant qu'un clip repéré n'est pas jugé, House Sync **ne l'efface jamais**, même au-delà de la durée de garde.

## Les alertes

- Un clip où Claude voit un **humain**, un **autre animal** ou **autre chose d'inhabituel** ajoute un message dans le **chat de Claude**, avec la catégorie et son icône, par exemple : « 🚨 🦊 Autre animal · potager · 22:05 : renard. Voir le clip ».
- **Pas d'alerte** pour un chat ni pour un oiseau : ils passent tous les jours ; leurs clips restent repérés (frise, « Repérés par Claude »).
- Le lien « Voir le clip » ouvre la caméra sur ce clip.
- Le bouton de Claude (barre ou rond en bas à droite) porte une **pastille** avec le nombre de messages pas vus.
- Les alertes remplacent les anciennes notifications du téléphone (retirées).

## Allumer ou couper

Dans la WebApp, onglet **Automatisations**, groupe **Claude** :

- **Alertes des caméras** (ON au départ) : coupée, plus aucune alerte n'arrive dans le chat ; le scan continue de marquer les clips.
- **Supprimer les clips vides** (ON au départ) : coupée, le scan continue mais plus aucun clip n'est supprimé. Les clips dits vides pendant la coupure ne sont pas supprimés quand on la rallume.

Voir [Automatisations](#webapp-automatisations).

## Pour aller plus loin

- Le chat avec Claude : [chat de Claude](#webapp-chat). Les récaps de la nuit et de la journée : [récaps](#webapp-recaps).
- Comment la session de Claude tourne sur le mini PC, en lecture seule : [session Claude](#session-claude).
- Journal du scan, sur le mini PC : `journalctl -u house-claude-live`. La consommation de chaque passage y est écrite à la fin.
