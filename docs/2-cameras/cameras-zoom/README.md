[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Le zoom

Deux zooms existent sur la page d'une caméra : le zoom **numérique**, sur toutes les caméras, qui agrandit l'image à l'écran, et le zoom **optique**, sur les caméras à objectif motorisé, qui fait vraiment bouger l'objectif.

## Le zoom numérique

- Jusqu'à **×6**, sur le direct, une image passée ou un clip.
- **Doigts** : pincer pour zoomer, glisser pour se déplacer, **double toucher** pour zoomer ×5 sur le point touché (un second double toucher revient à la taille normale). Actif en vue en grand et sur la vidéo du téléphone.
- **Molette** : seulement en **vue en grand** (bouton « ⛶ »), sinon la page défile.
- Il ne touche pas la caméra : l'enregistrement ne change pas. Il revient à zéro en entrant, en sortant de la vue en grand ou en changeant d'image.

## Le zoom optique

Pour les **Reolink RLC-811A** (zoom optique ×5) : `pommier` et `potager` aujourd'hui, `portail` quand son zoom sera réglé.

- Boutons **×1 à ×5** sous « L / 4K » sur la vidéo (dans les actions sur téléphone), **sur le direct**, caméra allumée.
- Un clic envoie l'objectif droit au niveau choisi ; le bouton le plus proche de la position réelle reste allumé.
- L'objectif met **quelques secondes** à bouger et refait la mise au point tout seul.
- Le niveau (« Zoom ×3,2 ») s'affiche en bas à gauche pendant le geste, puis s'efface.
- Ce zoom **change aussi ce qu'enregistre la caméra** : il n'est pas remis à zéro en quittant la page.
- Une caméra sans objectif motorisé, ou qui ne répond pas, n'a simplement pas les boutons.

## Pendant le zoom, les analyses sont en pause

Un objectif qui bouge ferait un faux mouvement, et l'image zoomée ne correspond plus à la zone de surveillance. Donc, tant que la caméra n'est **pas au grand angle** (×1) :

- **en pause** : détection du mouvement, recherche des yeux, feuillage et pluie ; un événement ouvert est fermé tout de suite ;
- **continuent** : l'enregistrement continu (segments), les clips des mouvements déjà finis, le clip à la main.

Au retour à ×1, la pause dure encore **20 s** (le trajet de l'objectif et la mise au point), puis les analyses reprennent. L'indicateur 🏃 du direct disparaît pendant la pause.

## Retour automatique au grand angle

Si **personne ne regarde le direct** de la caméra pendant **5 minutes** (WebApp ou page Chez Matou), House API la remet à ×1 : la surveillance ne reste pas zoomée par oubli. House API vérifie aussi chaque minute la vraie position de l'objectif (par exemple après un zoom fait dans l'appli Reolink) et remet la pause en accord.

## Pour que ça marche

- Le zoom passe par l'API HTTP de la caméra (port 80), à activer dans ses réglages réseau (appli Reolink).
- La caméra doit être déclarée dans la variable `CAMERA_ZOOMS` du mini PC (`pommier:7` aujourd'hui), avec son adresse et son compte (`CAMERA7_*`).

Voir aussi [la page d'une caméra](../../4-applications/webapp/webapp-camera/README.md).

---

Précédente : [Pluie, brouillard, vent, feuillage et yeux](../cameras-meteo/README.md) · Suivante : [Allumer et éteindre une caméra (PoE)](../cameras-poe/README.md)
