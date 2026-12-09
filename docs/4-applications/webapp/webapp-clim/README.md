[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Clim

L'onglet **Clim** de la WebApp commande les climatisations Mitsubishi de la maison : marche, mode, consigne, ventilateur et ailette. Les appareils, leurs modules WiFi et leurs adresses : [Climatisations](../../../3-maison/clims/README.md).

## Ce que montre l'onglet

Sous le titre **Climatisations**, un bloc par unité (une colonne sur téléphone, trois par ligne sur grand écran). **Le salon est toujours en premier.** L'état est relu toutes les **10 secondes** : un changement fait à la télécommande infrarouge apparaît donc au plus 10 s après.

## Une climatisation

### Le cadre

| Couleur du cadre | Ce que ça veut dire |
|---|---|
| Gris normal | la clim est allumée et répond |
| **Rouge** | la clim est éteinte, ou son module WiFi ne répond pas |

### L'en-tête

- **Le nom** de l'unité (par exemple Salon, Chambre invité, Chambre Matou).
- **L'interrupteur On / Off**, à droite : la case mise en avant (texte gras, fond plus clair) est l'état actuel. Un clic sur l'autre case allume ou éteint. En rallumant, la clim reprend son dernier mode et sa dernière consigne.

### La ligne d'état

Une phrase grise, par exemple **Allumée · Chaud · pièce 19 °C** :

- **Allumée** ou **Éteinte** ;
- le mode en cours ;
- **pièce 19 °C** : la température mesurée par la clim dans la pièce (absente si inconnue).

La température du salon est aussi celle affichée dans la barre du haut de la WebApp (« 🏠 22° ») : [La WebApp](../webapp/README.md).

### Les réglages

Chaque groupe a un petit titre gris. Le bouton du choix actuel est **bleu plein, texte blanc** ; les autres ont un fond normal.

| Groupe | Boutons | Ce que ça règle |
|---|---|---|
| **Mode** | 🔥 Chaud, ❄ Froid, 💧 Sec, 🌀 Ventil., ⟳ Auto | le mode de fonctionnement (Sec : déshumidification ; Ventil. : ventilation seule) |
| **Consigne** | − et +, la valeur au milieu (par exemple « 21,5 °C ») | la température voulue, par pas de 0,5 °C, de 16 à 31 °C ; « – » si inconnue (− et + sont alors grisés) |
| **Ventilateur** | Auto, Silence, 1, 2, 3, 4 | la vitesse du ventilateur |
| **Ailette haut / bas** (salon) | Va-et-vient, Auto, 1 haut, 2, 3, 4, 5 bas | l'orientation verticale du souffle |
| **Ailette gauche / droite** (chambres) | Va-et-vient, Gauche, Milieu gauche, Milieu, Milieu droite, Droite | l'orientation horizontale du souffle |

Chaque clic envoie **un seul réglage** à la fois ; les autres ne bougent pas. Pendant l'envoi, tous les boutons du bloc sont grisés. L'écran montre tout de suite le changement, sans attendre la relecture (le module met 2 à 3 s à l'appliquer).

> Le module accepte n'importe quelle position d'ailette sans dire si l'ailette a vraiment bougé : seul un coup d'œil à l'appareil le confirme.

## Messages

| Message | Cause |
|---|---|
| Lecture des climatisations… | première lecture en cours |
| Aucune climatisation configurée : AC_UNITS est absent du .env du mini PC. | aucune clim n'est déclarée |
| Les climatisations ne répondent pas. | House API ne répond pas |
| Le module Wi-Fi de cette unité ne répond pas. | en rouge, à la place des réglages : le module de cette clim est injoignable (ni interrupteur ni réglage) |
| L'ordre n'est pas parti (le module ne répond pas). | en rouge sous le bloc : le dernier ordre a échoué |

## Programmation

Les clims des chambres s'allument à 8 h et s'éteignent à 10 h, chaque jour : cette programmation s'active ou se coupe dans l'onglet [Automatisations](../webapp-automatisations/README.md).

La clim du salon suit aussi la température du dehors (chaud par paliers, éteinte au-dessus de 15 °C) : un réglage fait ici reste jusqu'au palier suivant. Voir [Clims](../../../3-maison/clims/README.md) ; l'interrupteur est dans le même onglet Automatisations.

La page des invités « Chez Matou » reprend le même bloc, sans les ailettes et avec moins de choix : [Chez Matou](../../chez-matou/chez-matou/README.md).

---

Précédente : [Onglet Volet](../webapp-volet/README.md) · Suivante : [Onglet Volière](../webapp-prise/README.md)
