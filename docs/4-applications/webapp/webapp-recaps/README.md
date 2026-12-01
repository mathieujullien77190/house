[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Les récaps de Claude

Deux fois par jour, le Claude du mini PC passe en revue tout ce que la maison a noté et écrit un **récap** : ce qui s'est passé, en quelques points, avec des liens vers les clips. Les récaps arrivent dans le [chat de Claude](../webapp-chat/README.md).

## Quand

| Récap | Écrit à | Période couverte |
|---|---|---|
| 🌙 La nuit | 8 h (heure de Paris) | de 20 h la veille à 8 h |
| ☀️ La journée | 20 h | de 8 h à 20 h |

- Un passage manqué (mini PC éteint, coupure) est **rattrapé** au démarrage suivant.
- Un nouveau récap de la même période remplace l'ancien.
- La pastille rouge du bouton de Claude compte un récap arrivé comme un message pas vu.

## Ce qu'il contient

Chaque récap est un cadre bordé de bleu, rangé dans la conversation à l'heure où Claude l'a écrit :

1. En tête, la période : « 🌙 Nuit du lundi 30 novembre au mardi 1 décembre » ou « ☀️ Journée du mardi 1 décembre », puis « Écrit : » et l'heure d'écriture.
2. Un titre court et un résumé de deux ou trois phrases.
3. Les **points** (3 à 12), du plus marquant au moins marquant. Chaque point est une phrase, avec un emoji en tête, l'heure, et souvent un lien vers le clip ou l'image (il ouvre la page de la caméra à cet instant).
4. **« Voir plus (N) »** : les autres points, ceux que Claude juge peu intéressants pour toi. Rien n'est omis : tout ce qu'il a trouvé est soit montré, soit rangé ici. « Voir moins » les replie.

Pour l'écrire, Claude lit **toutes les tables de la base** sur la période (événements des caméras, clips repérés, lumières, chauffage, volets, appareils de la box…), en lecture seule.

## Noter les points

Sous chaque point, deux boutons :

- **👍 Intéressant**
- **👎 Pas intéressant**

Un clic note le point (le bouton choisi passe en bleu) ; un second clic sur le même bouton retire la note. La note s'affiche tout de suite ; si l'API la refuse, elle revient comme avant avec « La note n'a pas pu être envoyée. »

## Comment Claude apprend

- À chaque récap, Claude reçoit les **80 derniers points notés** et sa **mémoire** : quelques lignes où il garde ce qui compte pour toi (les sources et les genres d'événements à mettre en avant, ce qui t'est égal).
- Il met en avant ce qui a été noté 👍 et en cherche d'autres du même genre ; il range sous « Voir plus » le genre de ce qui a été noté 👎.
- Il réécrit sa mémoire à chaque récap. Plus on note, plus les récaps suivants visent juste.

## Couper les récaps

Dans l'onglet Automatisations, groupe « Claude », la ligne « Récaps de la nuit et de la journée » (« À 8 h et à 20 h, dans le chat de Claude. ») a son ON / OFF. Sur OFF, le passage de 8 h ou de 20 h ne fait rien. Voir [Automatisations](../webapp-automatisations/README.md).

## Bon à savoir

- Les récaps tournent sur le mini PC (service `house-recap`, minuteur de 8 h et 20 h), avec l'abonnement Claude, dans la même boîte en lecture seule que le chat : Claude ne peut rien changer dans la maison.
- Le chat garde les 30 derniers récaps visibles ; l'API en garde 120.
- Un récap peut prendre quelques minutes à s'écrire (30 min au plus).
- Le journal, sur le mini PC : `journalctl -u house-recap`.

---

Précédente : [Le chat de Claude](../webapp-chat/README.md) · Suivante : [House Sync : la page](../../house-sync/sync/README.md)
