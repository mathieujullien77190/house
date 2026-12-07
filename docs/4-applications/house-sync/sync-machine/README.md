[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Machine

L'onglet Machine montre l'état du mini PC : son matériel, son réseau, le pont Hue, la place sur le disque, le processeur et la mémoire en direct, et une estimation de la consommation électrique de la maison.

Les blocs, de haut en bas (sur PC, certains sont côte à côte) :

## Caractéristiques

Ouvert au départ sur PC, fermé sur téléphone.

| Ligne | Contenu |
|---|---|
| Machine | nom de la machine et version du BIOS |
| Système | Ubuntu, version du noyau, architecture |
| Processeur | modèle, cœurs, threads, fréquence maximale |
| Mémoire | la mémoire vue par le système |
| Disque | modèle, taille, « SSD » ou « disque dur » |
| Allumé depuis | durée depuis le dernier démarrage (« 2 j 3 h 12 min ») |

Une ligne absente veut dire que la mesure ne se lit pas. Tout manque : « Caractéristiques indisponibles. »

## Place sur le disque

Un camembert du disque des sauvegardes, avec au centre l'espace libre (« 412,3 Go libres sur 937,4 Go »).

| Part | Couleur | Ce que c'est |
|---|---|---|
| Clips vidéo | bleu | les clips copiés par House Sync |
| Images (toutes les 10 s) | vert | les images gardées des caméras |
| Base SQLite | orange | le fichier `events.db` |
| Autres fichiers (système, enregistrements) | gris | Ubuntu, Docker, les segments de l'enregistreur… |
| Réservé au système (ext4) | rouge | la réserve du système de fichiers |
| Libre | gris clair | ce qui reste |

Si le libre devient petit, voir [Dépannage](../../../6-exploitation/depannage/README.md) (« Disque plein »).

## Réseau

Une ligne par carte : « RJ45 (nom) » et « WiFi (nom) », avec l'état, l'adresse MAC et le trafic depuis le démarrage (↓ reçu, ↑ envoyé).

- RJ45 : « Connecté · 1 Gb/s · full duplex » ou « Câble débranché ».
- WiFi : « Connecté » avec le signal en dBm, « Non connecté » ou « Éteint ».

Le résumé à droite du titre dit l'essentiel : « RJ45 connecté · WiFi éteint ». Le mini PC est normalement relié en RJ45.

## Pont Hue

Seulement si l'adresse du pont est réglée. À droite : « joignable » ou « injoignable ». Lignes : État, Adresse, puis, quand il répond, Nom, Modèle, API, Logiciel.

## Adresses IP de la maison

Un tableau **écrit à la main** (détail : « récapitulatif ») : Adresse, Matériel, Port. On y retrouve la box, le mini PC (aussi vu du VPN), le switch, les caméras, le pont Hue, l'ESP32 des servos, la prise Kasa, et les réseaux de la maison, du VPN et de Docker.

> Ce tableau n'est pas mesuré : il peut être en retard sur la réalité. La liste de référence des adresses est dans [Réseau et adresses](../../../1-vue-ensemble/reseau/README.md).

## En direct (2 dernières minutes)

Deux courbes relues **toutes les 2 s**, de « −2 min » à « maintenant » :

- **Processeur** (orange) : la part du processeur utilisée, en %.
- **Mémoire (RAM)** (bleu) : la part de la mémoire utilisée, en %.

La valeur actuelle est écrite au-dessus de chaque courbe (« — » tant qu'il n'y a pas de mesure). Les courbes repartent de zéro quand on change d'onglet.

## Processeur par thread (2 dernières minutes)

Replié au départ. Une petite courbe orange par thread du processeur (« Thread 0 », « Thread 1 »…), pour voir si un seul cœur est saturé.

## Processeur et mémoire (RAM)

Deux camemberts :

- processeur : « Utilisé » (orange) et « Libre » ; au centre le pourcentage, le nombre de threads et la charge moyenne sur une minute ;
- mémoire : « Utilisée » (bleu) et « Disponible » ; au centre ce qui reste disponible.

« Mesure indisponible. » si la lecture échoue.

## Consommation électrique (estimation)

Un arbre qui se déplie, **tous les groupes fermés au départ**. Chaque ligne d'appareil montre quatre chiffres : puissance actuelle, énergie depuis le début du suivi, coût et temps allumé (« 7,0 W · 1,000 kWh · 0,16 € · allumé 3 j 04 h 12 »). Un groupe montre les trois premiers, plus le nombre d'appareils allumés en ce moment (« 6 / 8 allumés »).

- **Consommation électrique (estimation)** : la somme de tout.
  - **Caméras** : une ligne par caméra, d'après la puissance mesurée par le switch PoE.
  - **Lampes Hue** : une ligne par lampe, puissance estimée d'après sa luminosité et son modèle.
  - **Mini PC (processeur seul)** : la puissance du processeur seulement (ni disque, ni carte mère, ni ventilateur : la vraie consommation est plus haute).
  - **Chauffage (prise volière)** : 2000 W pendant une activation, 0 sinon.
  - **Pompes à chaleur** : une ligne par unité, d'après la puissance que chaque unité annonce elle-même, relevée chaque minute. Les trois unités partagent un seul groupe extérieur : la ligne « Chambre Matou + groupe extérieur » porte la puissance du groupe entier (le compresseur dehors), même quand cette chambre est éteinte ; les lignes « (ventilateur) » ne comptent que le ventilateur intérieur de l'unité (1 W à l'arrêt, une vingtaine à fond). Il n'y a donc pas de consommation par pièce. Ces valeurs ont été comparées au compteur Linky de la maison : les unités annoncent environ 30 % de plus que le compteur. La puissance et la consommation sont gardées telles quelles, sans correction, donc un peu trop hautes. Le coût s'affiche deux fois : « brut » (calculé sur ces valeurs) et « estimé » (le brut ramené à ce que voit le compteur, soit 77 % du brut). Le total de l'arbre compte le coût brut. Elles redescendent aussi plus lentement que le compteur après un arrêt.
- Un groupe additionne ses lignes ; une puissance inconnue s'écrit « — W » et compte pour 0. Les durées ne s'additionnent pas.
- **Allumé** veut dire : pour une caméra, alimentée par le switch avec une puissance mesurée au-dessus de 0 ; pour une lampe, allumée (une lampe éteinte mais joignable, en veille, n'est pas allumée) ; pour le mini PC, en marche tant que House Sync tourne ; pour le chauffage, la durée des activations commandées ; pour une pompe à chaleur, commandée en marche (même si le compresseur est à l'arrêt).
- Le temps allumé n'est compté que depuis le début de son suivi : passer la souris sur « allumé … » donne « depuis le … ». Avant cette date il n'a pas été mesuré et rien n'est deviné (« allumé — » tant qu'aucun relevé n'existe). Pour le chauffage, il remonte à la première activation ; pour les pompes à chaleur, au 7 décembre 2026. Une caméra à puissance estimée n'a pas de temps allumé.
- Une source qui ne répond pas n'a pas de branche ; aucune source : « Consommation électrique (estimation) indisponible. »
- Les coûts suivent le tarif heures creuses / heures pleines de la maison (0,1589 et 0,2142 €/kWh, heures creuses de 23:10 à 07:10).
- Une caméra pas encore mesurée par son switch reçoit la puissance d'une caméra du même modèle : c'est une estimation.

> Tous ces chiffres sont des **estimations**, utiles pour comparer, pas une facture.

---

Précédente : [Onglet Disque](../sync-disque/README.md) · Suivante : [Onglet Docker](../sync-docker/README.md)
