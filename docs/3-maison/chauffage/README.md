[← Documentation](../../README.md) · [↑ Maison](../README.md)

# Chauffage de la volière

Un radiateur branché sur une prise connectée chauffe la volière des perruches. House l'allume à la main pour une durée fixée, ou tout seul les nuits froides.

## Le matériel

- Une prise **TP-Link Tapo P110**, nommée « chauffage perruche » dans l'appli Tapo, sur le Wi-Fi de la maison (192.168.1.200 depuis le 11 décembre 2026, elle était sur 192.168.1.201 avant que la box lui change son adresse ; `PLUG_HOST` et `PLUG_TYPE=tapo` dans le `.env` du mini PC, adresse à réserver dans la Freebox). Elle remplace l'ancienne Kasa HS100. Elle **mesure** la consommation du radiateur (environ 1 750 W en chauffe). Dans l'appli Tapo, le réglage « Compatibilité tierce » (Moi → Tapo Lab) doit rester activé, sinon la maison ne peut plus la lire ni la commander.
- Le minuteur est l'**extinction automatique de la prise elle-même** (en minutes entières) : elle s'éteint seule même si le mini PC tombe. Ce réglage reste en place : allumée à la main (son bouton, l'appli Tapo), la prise s'éteint aussi au bout de la dernière durée choisie.
- House API la pilote **en local**, sans cloud.
- La prise ne mesure rien : House compte un radiateur de **2000 W**.
- Le signal Wi-Fi de la prise est faible (environ −75 dBm, derrière un répéteur) : s'il décroche, la prise est « muette » dans la WebApp.
- Le thermomètre est le détecteur Hue **motion interieur**, dans la cage (voir [Lumières](../lumieres/README.md)).

## La règle de sécurité : jamais allumée sans fin

La prise n'est **jamais allumée sans durée**. Chaque allumage pose un **compte à rebours dans la prise elle-même** : elle s'éteint seule à la fin, même si le mini PC ou l'API tombent. Si le compte à rebours ne se programme pas, la prise est rééteinte aussitôt.

Les boutons (interrupteur, curseur de 1 à 30 min, « Allumer pendant N min ») sont décrits dans [l'onglet Volière](../../4-applications/webapp/webapp-prise/README.md). Le radiateur se clique aussi dans la vue 3D de la Home.

## Le chauffage automatique

Toutes les minutes, House API allume la prise pour une durée fixe quand **tout** est vrai :

1. la règle est activée ;
2. la température de la volière est **sous le seuil** ;
3. il fait **nuit** (du coucher au lever du soleil, calculés pour la maison) ;
4. la prise est éteinte ;
5. le **délai avant réactivation** est passé depuis le début du dernier allumage (manuel ou automatique).

| Réglage | Par défaut |
|---|---|
| Température (seuil) | 3 °C |
| Durée | 5 min |
| Délai avant réactivation | 20 min |
| Règle | activée |
| Protection au mouvement | coupée |

- Température inconnue ou pont Hue injoignable : pas de chauffage.
- Un geste direct sur la prise (son bouton, l'appli Tapo) n'est ni vu ni noté.
- La règle s'active ou se coupe aussi dans [l'onglet Automatisations](../../4-applications/webapp/webapp-automatisations/README.md).

## Le mode bêta : garder la température

Le mode « Bêta » du chauffage automatique (onglet Volière : Rien / Règle / Bêta) remplace la durée et le délai réglés par des chauffes courtes et rapprochées (1 à 5 minutes selon l'écart au seuil, au plus une toutes les 6 minutes), pour tenir la température au plus près du seuil et consommer moins. Détail : [l'onglet Volière](../../4-applications/webapp/webapp-prise/README.md).

## La protection : éteindre au mouvement

Un interrupteur de l'onglet Volière, « Protection : éteindre le chauffage si le détecteur intérieur voit un mouvement » (coupé par défaut) :

- active, tout allumage (manuel ou automatique) est **armé** : au premier mouvement vu par motion interieur, la prise s'éteint (un mouvement déjà en cours au moment de l'allumage ne compte pas) ;
- si c'est un allumage de la règle automatique qui est coupé ainsi, **la règle se désactive** : il faut la réactiver à la main ;
- la couper désarme aussi un chauffage déjà en marche ;
- contrairement au compte à rebours, cette protection dépend de l'API et du pont Hue.

## Le journal et le coût

Chaque allumage commandé par House est noté dans la table **`heating_log`** de House Sync : heure, origine (« auto » ou « manuel »), durée, température, coût. L'en-tête de la table affiche les sommes ; House Sync en tire aussi l'énergie et le coût du chauffage. Voir [Base](../../4-applications/house-sync/sync-base/README.md).

Le coût est **calculé à l'allumage et figé** :

| | Prix du kWh (TTC) |
|---|---|
| Heures creuses (23:10 à 07:10) | 0,1589 € |
| Heures pleines | 0,2142 € |

Tarifs TotalEnergies du 8 novembre 2026. Exemple : 5 min à 2000 W en heures creuses coûtent 0,0265 €. Le tarif, les heures creuses et la puissance ne sont pas des réglages : ils sont écrits dans le programme.

## Autres prises et mesures (en projet)

Rien n'est encore en place :

| Projet | Détail |
|---|---|
| Shelly Plug M Gen3, lot de 4 | mesure de puissance lue en local (PC et écran, mini PC et switch, box, TV et box TV) |
| Shelly Plug M Gen3, à l'unité | la cinquième, pour le frigo |
| Module TIC pour le Linky | la puissance de toute la maison en direct, sans toucher au tableau |
| Compteur d'eau | module radio chiffré : piste de l'index jour par jour du compte Veolia |

> Jamais de coupure automatique prévue sur le frigo (son bouton « Frigo », dans les Automatisations, ne se commande qu'à la main), le mini PC, le switch et la box : seulement la mesure et une alerte (par exemple un frigo resté à 0 W trop longtemps).

---

Précédente : [Clims](../clims/README.md) · Suivante : [Box, appareils et invités](../box-invites/README.md)
