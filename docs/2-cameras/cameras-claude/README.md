[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Le scan des clips par Claude et les alertes

Le Claude du mini PC regarde chaque nouveau clip du jardin et dit ce qu'il y voit, rangé dans une **catégorie** : humain, oiseau, chat, autre animal ou autre. Les clips repérés prennent la couleur de leur catégorie dans la frise, sont gardés, et donnent une alerte dans le chat de Claude sauf pour un chat ou un oiseau. Les clips où il est sûr de ne **rien** voir sont supprimés, comme les clips orange ou verts où il doute.

## Les catégories et leurs couleurs

| Catégorie | Couleur dans la frise et la vue 3D | Icône | Alerte dans le chat |
|---|---|---|---|
| **Humain** (homme, femme, enfant) | rouge | 👤 | oui |
| **Oiseau** | cyan | 🐦 | non (ils passent tous les jours) |
| **Chat** | jaune | 🐈 | non (ils passent tous les jours) |
| **Autre animal** (renard, hérisson, chien, rongeur…) | marron | 🦊 | oui |
| **Autre** : quelque chose de franchement inhabituel, ni personne ni animal | fuchsia à petits pois blancs | ❓ | oui |

- **Autre** reste rare : jamais pour la pluie, le vent, les insectes, les ombres, les phares ou les feuilles (par exemple un drone, de la fumée, un objet qui bouge seul).
- Plusieurs choses dans un clip : une seule catégorie, dans l'ordre d'importance **humain, autre animal, oiseau, chat, autre**.
- **Clips fusionnés** : les clips qui se chevauchent sont fusionnés 30 minutes après ([Enregistrement et détection](../cameras-enregistrement/README.md)). Le clip fusionné prend la **catégorie la plus importante** parmi ses clips qui en ont une (même ordre), avec la note de ce clip. Si aucun n'a été regardé, il est regardé comme un nouveau clip. Un clip en doute et un clip « rien » supprimé : le clip fusionné reste regardé, rien de repéré. Le journal des analyses garde une ligne par clip regardé, aussi pour ceux qui ont été absorbés.

## Quels clips sont regardés

- **Oui** : tous les clips, **quelle que soit leur couleur** : orange (mouvement), violet (yeux), bleu (pluie) et vert (feuillage), de toutes les caméras sauf celle de l’intérieur de la volière.
- **Non** : la caméra `voliere-interieur` (les perruches bougent tout le temps).
- Le quota de l'abonnement Claude est plus sollicité (une nuit de pluie peut donner des centaines de clips) : c'est un essai, « on verra si ça tient ».
- Les clips de plus de 30 minutes sont ignorés.

## Quand

- Un clip orange peut encore devenir bleu ou vert tant que l'enregistreur ne l'a pas étiqueté (1 à 2 minutes après la fin). Le scan attend donc que le clip soit **copié et étiqueté** : il regarde aussi les clips de pluie et de feuillage.
- Il passe **toutes les minutes** : un clip est regardé 1 à 3 minutes après sa fin. Le bloc prend la couleur de sa catégorie à ce moment-là.
- Sans nouveau clip, le passage s'arrête tout de suite, sans appeler Claude.

## Comment Claude regarde

1. Le clip est découpé en **planches** de 9 images (une image par seconde, ou une toutes les 5 secondes pour un clip de pluie ou de feuillage, 15 planches au plus ; un clip plus long prend une image toutes les N secondes).
2. Les planches sont montrées à Claude (modèle **Sonnet** : le plus petit modèle avait raté un chat en plein jour).
3. En cas de doute, Claude demande une image en pleine résolution.
4. Il répond par une catégorie et une note courte : « chat roux », « homme », « 2 merles », « renard ».
5. Un clip où il voit quelque chose est **marqué** dans House API, avec sa catégorie, la note et le modèle.
6. Un clip où Claude répond clairement « rien » est **signalé vide** (voir plus bas). Un doute (« forme sombre ») sur un clip **orange** ou **vert** est signalé vide aussi ; sur un clip violet ou bleu, il est gardé.
7. Enfin, chaque clip qu'il a regardé (une catégorie, rien ou doute) est **marqué regardé** : la WebApp peut le montrer.

8. Son résultat est **journalisé** : une ligne par clip regardé dans la table `claude_scans` de la base (l'heure, la caméra, **positif** s'il a vu quelque chose, **négatif** s'il n'a rien vu, ou doute). Un clip qu'il n'a pas pu lire n'y est pas.

Claude ne lit jamais le disque directement : il passe par House API avec **sa propre clé**, qui ne permet que de lister les clips, les lire et en marquer un (repéré, vide ou regardé).

## Le journal des analyses

Chaque fois que Claude regarde un clip, une ligne est ajoutée à la table `claude_scans`, visible dans l'onglet [Base](../../4-applications/house-sync/sync-base/README.md) de House Sync : **l'heure** où il l'a regardé, **la caméra**, et le résultat : **positif** (il a vu quelque chose : humain, oiseau, chat, autre animal ou autre), **négatif** (rien) ou **doute**. Le journal est gardé : le ménage de la durée de garde ne l'efface pas, même quand le clip est supprimé. Les analyses d'avant le journal ne sont reprises que pour les clips où Claude avait vu quelque chose ou les avait dits vides.

## Les clips vides sont supprimés

- Quand Claude est **sûr** de ne rien voir dans un clip (de toute couleur), House API note la décision et **House Sync supprime**, quelques secondes plus tard, le clip (ses deux versions, son son et ses contours) **et son événement** : il disparaît de la frise. Une ligne est écrite dans le journal de House Sync pour chaque clip supprimé.
- **Volière extérieure** : un clip **vert** (feuillage) où Claude doute est supprimé aussi ; un orange où il doute est gardé.
- **Jamais supprimés** : un clip **sauvegardé** (dont ceux enregistrés à la main), un clip encore **en cours**, un clip **repéré** (quelle que soit sa catégorie), un clip **violet** ou **bleu** où Claude a **douté**, un clip qu'il n'a **pas pu regarder** (erreur, réponse illisible ou absente), et les clips qu'il ne regarde pas (caméra `voliere-interieur` : ils suivent le ménage habituel).
- L'enregistreur garde encore sa propre copie 6 heures, comme pour tout clip, puis l'efface ; House Sync ne la recopie pas.

## Le nom des clips sauvegardés

À chaque passage, Claude regarde aussi les clips **sauvegardés qui n'ont pas encore de nom** et leur propose une description très simple (un à quatre mots : « chat noir et blanc », « corneille »). Le nom apparaît dans la minute qui suit la sauvegarde, sous le clip dans [Clips sauvegardés](../../4-applications/webapp/webapp-cameras/README.md) ; tu peux le changer, et Claude ne remplace jamais un nom que tu as écrit. Sans clip à nommer, il n'est pas appelé.

## Dans la WebApp

- **Un clip n'apparaît qu'une fois regardé par Claude** (1 à 3 minutes après sa fin) : on ne voit jamais un clip qui va être supprimé vide. Cela vaut pour la frise, la mosaïque de l'onglet Caméras, les triangles de la vue 3D et les compteurs de clips non lus.
  - Un mouvement **en cours** n'apparaît pas non plus dans la frise : le direct le montre ; son clip arrive une fois regardé.
  - Rien ne change pour la caméra `voliere-interieur` : tous leurs clips, tout de suite, même en cours. Apparaissent aussi tout de suite : les clips sauvegardés (dont ceux enregistrés à la main).
  - **Scan en panne ou coupé** : un clip pas regardé apparaît quand même **15 minutes** après sa fin (de même pour les clips que Claude n'a pas pu lire).
- **Frise** : un clip repéré a la **couleur de sa catégorie** (tableau plus haut), avant toute autre couleur, et la garde : un clip repéré est **gardé** (jamais effacé par le ménage).
- **Vue 3D** de Home : les clips repérés y apparaissent comme avertissements, de la couleur de leur catégorie.
- House Sync **n'efface jamais** un clip repéré, même au-delà de la durée de garde.

## Les alertes

- Un clip où Claude voit un **humain**, un **autre animal** ou **autre chose d'inhabituel** ajoute un message dans le **chat de Claude**, avec la catégorie et son icône, par exemple : « 🚨 🦊 Autre animal · potager · 22:05 : renard. Voir le clip ».
- **Un humain vu quand la maison est « État : présent »** (ni « Je pars », ni mode vacances) ne donne pas d'alerte : c'est quelqu'un de la maison. Son clip reste repéré et gardé. La nuit à la maison compte aussi comme présent.
- **Pas d'alerte** pour un chat ni pour un oiseau : ils passent tous les jours ; leurs clips restent repérés (gardés, de leur couleur sur la frise).
- Le lien « Voir le clip » ouvre la caméra sur ce clip.
- Le bouton de Claude (barre ou rond en bas à droite) porte une **pastille** avec le nombre de messages pas vus.

## Allumer ou couper

Dans la WebApp, onglet **Automatisations**, groupe **Claude** :

- **Alertes des caméras** (ON au départ) : coupée, plus aucune alerte n'arrive dans le chat ; le scan continue de marquer les clips.
- **Supprimer les clips vides** (ON au départ) : coupée, le scan continue mais plus aucun clip n'est supprimé. Les clips dits vides pendant la coupure ne sont pas supprimés quand on la rallume.

Voir [Automatisations](../../4-applications/webapp/webapp-automatisations/README.md).

## Pour aller plus loin

- Le chat avec Claude : [chat de Claude](../../4-applications/webapp/webapp-chat/README.md). Les récaps de la nuit et de la journée : [récaps](../../4-applications/webapp/webapp-recaps/README.md).
- Comment Claude tourne sur le mini PC, en lecture seule : [Claude sur le mini PC](../../6-exploitation/claude-mini-pc/README.md).
- Journal du scan, sur le mini PC : `journalctl -u house-claude-live`. La consommation de chaque passage y est écrite à la fin.

---

Précédente : [Allumer et éteindre une caméra (PoE)](../cameras-poe/README.md) · Suivante : [Lumières](../../3-maison/lumieres/README.md)
