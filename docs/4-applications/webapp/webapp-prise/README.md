[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Volière

L'onglet **Volière** de la WebApp (appelé « Prise » jusqu'au 8 décembre 2026) commande la prise connectée TP-Link Tapo P110 sur laquelle est branché le chauffage de la volière, et règle son chauffage automatique. Le pourquoi et le comment du chauffage : [Chauffage de la volière](../../../3-maison/chauffage/README.md).

## Ce que montre l'onglet

Sous le titre **Prise connectée**, un seul bloc, de la même forme qu'une clim. La prise est relue toutes les **5 secondes** ; entre deux lectures, les durées défilent à la seconde.

> **La prise ne s'allume jamais sans fin.** Allumer, c'est toujours allumer **pour une durée** : c'est le minuteur interne de la prise qui l'éteint ensuite, même si le mini PC ou House API tombe.

### Le cadre

| Couleur du cadre | Ce que ça veut dire |
|---|---|
| Gris normal | la prise est allumée (le chauffage chauffe) |
| **Rouge** | la prise est éteinte |

### L'en-tête

- **Le nom** de la prise (celui donné dans l'appli Tapo : « chauffage perruche »).
- **L'interrupteur On / Off** : la case mise en avant est l'état actuel.
  - Cliquer **On** allume la prise **pour la durée du curseur** (plus bas).
  - Cliquer **Off** l'éteint tout de suite et annule le minuteur.

### Le tableau d'état

| Ligne | Ce qu'elle dit |
|---|---|
| **État** | Allumée ou Éteinte |
| **S'éteint dans** | le temps restant avant que le minuteur l'éteigne, par exemple « 3 min 25 s » (seulement allumée) |
| **Allumée depuis** | depuis combien de temps elle chauffe, par exemple « 1 min 35 s » (seulement allumée) |
| **Éteinte au mouvement** : oui, au prochain mouvement | la protection est armée sur ce chauffage (voir plus bas) |

## La protection au mouvement

Une ligne avec un interrupteur **Oui / Non** : **Protection : éteindre le chauffage si le détecteur intérieur voit un mouvement**.

- **Oui** : dès que le détecteur « motion interieur » de la cage voit un mouvement, la prise est éteinte. Cela vaut pour un allumage à la main comme pour le chauffage automatique. Un mouvement déjà en cours au moment de l'allumage ne compte pas : il faut un nouveau mouvement.
- Si un mouvement coupe un chauffage **automatique**, la règle automatique est aussi **désactivée** (pour qu'elle ne relance pas tout de suite) : il faut la réactiver à la main.
- **Non** (par défaut) : le chauffage va au bout de sa durée. Couper la protection désarme aussi un chauffage en cours.
- Le réglage est gardé par House API (il survit à un redémarrage). En cas d'échec d'enregistrement, l'interrupteur revient en arrière.

La protection dépend de House API et du pont Hue, contrairement au minuteur, qui est dans la prise.

## Allumer pour une durée

- **Durée** et sa valeur (« 5 min ») : un curseur de **1 à 30 minutes**, 5 au départ. La valeur choisie est gardée sur l'appareil ; c'est aussi la durée d'un clic sur le chauffage dans la page de la caméra de la volière et dans la vue 3D.
- **Allumer pendant 5 min** : allume la prise pour la durée du curseur (le bouton affiche la durée choisie). Sur une prise déjà allumée, le minuteur repart de cette durée.

Chaque allumage commandé par la maison est noté dans le journal du chauffage (table `heating_log`, avec son coût estimé) : [Onglet Base](../../house-sync/sync-base/README.md).

## Le chauffage automatique

Sous la commande à la main, sans titre, la règle automatique. Elle tourne dans House API, une vérification par minute, et allume la prise quand **tout** est vrai :

- la règle est activée ;
- la température de la volière (lue par le détecteur Hue de la cage) est **sous le seuil** ;
- il fait **nuit** (du coucher au lever du soleil) ;
- la prise est éteinte ;
- le délai depuis le **début** du dernier chauffage est passé.

Les réglages :

| Réglage | Ce qu'il règle | Défaut |
|---|---|---|
| **Mode** : Rien / Règle / Bêta | **Rien** : aucun chauffage automatique. **Règle** : sous la température, chauffe pendant la durée réglée, puis attend le délai. **Bêta** (essai) : garde la température au plus près par des chauffes courtes et rapprochées (1 minute par demi-degré manquant, de 1 à 5 minutes, au plus une toutes les 6 minutes) ; la durée et le délai ne servent pas et leurs champs disparaissent | Règle |
| **Température (°C)** | le seuil sous lequel on chauffe ; − et + par 0,5 | 3 |
| **Durée (min)** | combien de temps chaque chauffage dure ; − et + par 1 | 5 |
| **Délai avant réactivation (min)** | compté depuis le début d'une activation ; au moins égal à la durée | 20 |

- Les changements ne partent qu'au clic sur **Enregistrer**, y compris le choix du mode.
- Pourquoi le mode Bêta : la cage perd d'autant plus de chaleur qu'elle est chaude. Tenir juste la température consomme moins que monter bien au-dessus puis laisser redescendre. Le détecteur ne redonne sa température que toutes les quelques minutes : elle oscille encore un peu. Les autres conditions ne changent pas (nuit, protection au mouvement, minuteur de la prise).
- **Vérifiez les valeurs : des nombres entiers pour les durées, un nombre pour la température.** : un champ n'est pas lisible (la virgule et le point sont acceptés pour la température).
- Si House API refuse une valeur (hors bornes : seuil de −30 à 30 °C, durée de 1 à 120 min, délai de la durée à 1440 min), son message s'affiche en rouge.
- Sans pont Hue (pas de température), le bloc du chauffage n'apparaît pas.

Le prix du kWh, les heures creuses et la puissance du radiateur (2000 W) ne sont pas des réglages : ils servent seulement à estimer le coût de chaque chauffage. La règle s'active ou se coupe aussi dans l'onglet [Automatisations](../webapp-automatisations/README.md).

## Messages

| Message | Cause |
|---|---|
| Lecture de la prise… | première lecture en cours |
| Aucune prise configurée : PLUG_HOST est absent du .env du mini PC. | aucune prise n'est déclarée |
| La prise ne répond pas (éteinte, hors du WiFi ou adresse changée : voir PLUG_HOST dans .env). | la prise est injoignable ; son signal WiFi est faible, et son adresse doit rester réservée sur la box |

Un geste fait directement sur la prise (son bouton, l'appli Tapo) n'est pas noté dans le journal ; l'onglet le voit seulement à la lecture suivante.

---

Précédente : [Onglet Clim](../webapp-clim/README.md) · Suivante : [Onglet Box](../webapp-box/README.md)
