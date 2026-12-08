[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Consommation

L'onglet Consommation rassemble ce que la maison sait de sa consommation électrique : un graphique dans le temps, puis l'arbre des appareils suivis. Il se recharge toutes les 15 secondes comme le reste de House Sync.

## En direct

Tout en haut, cinq chiffres : ce que la maison mesure **en ce moment**.

- **Baie réseau (prise)** : la puissance mesurée par la prise de la baie (mini PC, switchs, caméras, box, pont Hue).
- **Frigo (prise)** : la puissance mesurée par la prise du frigo (suivi depuis le 8 décembre 2026 ; le chiffre n’apparaît qu’une fois le frigo mesuré).
- **Chauffage volière (prise)** : la puissance mesurée par la prise du radiateur (0 W quand il ne chauffe pas).
- **Pompe à chaleur (entrée principale)** : la puissance annoncée par l'unité qui porte tout le groupe extérieur (valeur brute, sans la correction du compteur).
- **Total en direct** : la somme des chiffres ci-dessus.

Ces chiffres viennent du dernier relevé (un par minute) et la page se recharge toutes les 15 secondes : ils ont donc jusqu'à une minute de retard. Une puissance inconnue s'écrit « — W ».

## Le graphique

Un graphique de la **puissance (W)**, une courbe par source (la puissance **moyenne sur un intervalle** qui dépend de la période). Le résumé à droite du titre donne l'énergie et le coût de la période affichée.

- **Instant** : à côté de « 24 h », la dernière heure mesure par mesure (une par minute, sans moyenne), pour voir la puissance évoluer. Ces mesures ne sont pas enregistrées : après un redémarrage de House Sync, la courbe se remplit à nouveau, et elle n'apparaît qu'à partir de deux mesures. Le tableau et le résumé à droite du titre comptent alors l'**heure en cours**.
- **Période** : « 24 h », « 7 jours », « 30 jours », « Tout » (depuis le premier relevé), ou « Dates… » qui fait apparaître deux champs de date (« Du … au … »). La puissance est moyennée par intervalle : **par heure** jusqu'à 3 jours (« 24 h »), **par tranche de 3 heures** jusqu'à 10 jours (« 7 jours »), **par tranche de 12 heures** jusqu'à 45 jours (« 30 jours »), **par jour** au-delà (« Tout »). La phrase sous le graphique rappelle l'intervalle. Une tranche en cours est moyennée sur ses heures déjà relevées.
- **Sources** : un bouton par source, qu'on allume ou qu'on éteint d'un clic (bouton plein : source affichée) : pompes à chaleur, chauffage de la volière, baie réseau mesurée, frigo, caméras, mini PC (processeur), lampes Hue. Au départ, les caméras et le mini PC sont éteints, parce que la baie mesurée les contient déjà. Le chauffage de la volière est une courbe comme les autres ; sur 2 jours au plus (« 24 h »), elle montre **chaque chauffe** : à zéro entre deux allumages, puis la puissance mesurée toutes les 10 secondes (des pics). Sur une période plus longue, le chauffage est moyenné par intervalle comme les autres sources.
- **Températures** : avec certaines sources, des courbes **en pointillés** se lisent sur une seconde échelle, **à droite**, en °C. « Pompes à chaleur » : le dehors (sonde du groupe extérieur, ou la météo quand la période commence avant les relevés de la sonde) et le salon. « Chauffage volière » : la volière extérieur et intérieur. Un relevé par heure.
- Sous le graphique, la **légende** rappelle la couleur de chaque courbe (en pointillés pour les températures).
- **Lire une date** : un clic (ou un toucher) sur le graphique pose un trait vertical. Sous le graphique s'affichent alors la date exacte de ce trait (jour, heure, minute, seconde) et la valeur de chaque courbe à cet instant (puissance, ou température pour les pointillés). Un autre clic déplace le trait.
- Une source n'a de courbe qu'à partir de son premier relevé : rien n'est inventé avant. Les pompes à chaleur et la baie réseau sont suivies depuis le 7 décembre 2026.
- Les pompes à chaleur sont tracées avec leurs valeurs brutes (voir plus bas : elles annoncent environ 30 % de plus que le compteur).

## Consommation par appareil

Sous le graphique, **un seul tableau** (il remplace l'ancienne liste des totaux et l'ancien arbre). Une ligne par catégorie ; un clic sur une catégorie qui porte une flèche (▸) ouvre ses sous-lignes, un autre clic les referme. Tout est fermé au départ. Sur téléphone, le tableau défile de côté dans son cadre. Six colonnes : **Appareil** ; **En ce moment** (la puissance actuelle) ; la **période du graphique** (« Sur 7 jours »… : énergie et coût sur la période choisie au-dessus) ; **Depuis le début** (énergie et coût depuis le début du suivi) ; **Par an (estimé)** (baie réseau et caméras seulement) ; **Allumé** (le temps allumé d'un appareil, ou « 3 / 4 » : le nombre d'appareils allumés d'une catégorie). La dernière ligne, **Total**, additionne les catégories. La consommation sur la période n'est connue que par catégorie : une caméra ou une lampe seule affiche « — » dans cette colonne.

- Les catégories et leurs sous-lignes :
  - **Frigo (mesuré)** : sa prise connectée relevée chaque minute.
  - **Baie réseau (mesurée)** : une prise connectée qui mesure la consommation alimente le mini PC, les deux switchs (donc toutes les caméras), la box et le pont Hue ; House Sync relève sa puissance chaque minute. C'est une vraie mesure. La branche range ce que la baie contient : **Mini PC (processeur seul)** : la puissance du processeur seulement. **Caméras** : une ligne par caméra, d'après la puissance mesurée par le switch PoE. **Reste (switchs, box, pont Hue, reste du mini PC)** : la mesure de la prise moins le processeur et les caméras. Il n'existe que depuis le début de la mesure (7 décembre 2026) ; si la puissance des caméras n'est pas lue, elle se retrouve dans le reste. La puissance de la branche est donc exactement celle que mesure la prise. Cette prise n'est jamais commandée par la maison : l'éteindre couperait tout le système. Tant qu'elle n'a aucun relevé, les caméras et le mini PC restent des lignes à part.
  - **Lampes Hue** : une ligne par lampe, puissance estimée d'après sa luminosité et son modèle.
  - **Chauffage (prise volière)** : la puissance **mesurée** par la prise du radiateur (environ 1 750 W en chauffe, 0 à l'arrêt). Avant le 7 décembre 2026, la prise ne mesurait pas : l'énergie et le coût de cette période restent estimés (minutes allumées × 2000 W).
  - **Pompes à chaleur** : une seule ligne pour les trois unités, d'après la puissance que chaque unité annonce elle-même, relevée chaque minute. Les trois unités partagent un seul groupe extérieur (le compresseur dehors), dont la puissance n'est annoncée que par l'unité de la chambre Matou, même quand cette chambre est éteinte ; les deux autres n'annoncent que leur ventilateur intérieur (1 W à l'arrêt, une vingtaine à fond). Il n'y a donc pas de consommation par pièce : la ligne montre la somme. Elle est « allumée » dès qu'une unité est en marche ; son temps allumé est celui de l'unité restée le plus longtemps en marche. Le détail par unité et par heure reste dans la table `ac_energy` de l'onglet [Base](../sync-base/README.md). Ces valeurs ont été comparées au compteur Linky de la maison : les unités annoncent environ 30 % de plus que le compteur. La puissance et la consommation sont gardées telles quelles, sans correction, donc un peu trop hautes. Le coût s'affiche deux fois : « brut » (calculé sur ces valeurs) et « estimé » (le brut ramené à ce que voit le compteur, soit 77 % du brut). Le total de l'arbre compte le coût brut. Elles redescendent aussi plus lentement que le compteur après un arrêt.
- **Par an (estimé)** : seulement pour la **baie réseau** et les **caméras**, branchées en permanence : le coût d'une année entière à la puissance du moment, au prix moyen d'une journée (8 heures creuses, 16 heures pleines). Les autres lignes portent « — ».
- Un groupe additionne ses lignes ; une puissance inconnue s'écrit « — W » et compte pour 0. Les durées ne s'additionnent pas.
- **Allumé** veut dire : pour une caméra, alimentée par le switch avec une puissance mesurée au-dessus de 0 ; pour une lampe, allumée (une lampe éteinte mais joignable, en veille, n'est pas allumée) ; pour le mini PC, en marche tant que House Sync tourne ; pour le chauffage, la durée des activations commandées ; pour une pompe à chaleur, commandée en marche (même si le compresseur est à l'arrêt).
- Le temps allumé n'est compté que depuis le début de son suivi : passer la souris sur la durée donne « suivi depuis le … ». Avant cette date il n'a pas été mesuré et rien n'est inventé.
- Une source qui ne répond pas n'a pas de ligne ; aucune source : « Consommation électrique indisponible. »
- Les coûts suivent le tarif heures creuses / heures pleines de la maison (0,1589 et 0,2142 €/kWh, heures creuses de 23:10 à 07:10).
- Une caméra pas encore mesurée par son switch reçoit la puissance d'une caméra du même modèle : c'est une estimation.

> Tous ces chiffres sont des **estimations**, utiles pour comparer, pas une facture.

---

Précédente : [Onglet Disque](../sync-disque/README.md) · Suivante : [Onglet Machine](../sync-machine/README.md)
