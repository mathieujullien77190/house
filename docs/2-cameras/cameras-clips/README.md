[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Clips, garde et ménage

House Sync copie les clips et les images de chaque caméra sur le SSD du mini PC, et efface chaque nuit ce qui a dépassé la durée de garde. Un clip sauvegardé n'est jamais effacé.

## La copie

- Toutes les **5 secondes**, House Sync demande à l'enregistreur les événements nouveaux.
- Un clip est copié **20 secondes après la fin** du mouvement (le temps que l'enregistreur l'ait fini), avec sa copie légère H.264 et son son s'il en a un.
- Tant que le clip n'est pas là, la WebApp affiche un cadre noir qui dit pourquoi : mouvement **en cours**, clip **en copie** (fini depuis moins de 10 min), ou **pas de clip pour de bon** (mode pluie ou brouillard, ou réglage de la caméra).
- Un événement en cours est déjà noté (bloc rayé rouge dans la frise), puis complété à la fin.
- Si House Sync a été arrêté, il **rattrape** tout au redémarrage tant que l'enregistreur garde les clips (6 h). Les images de la période d'arrêt, elles, sont perdues.
- L'**étiquette** (vert, bleu) est calculée par l'enregistreur 1 min environ après la fin : House Sync la recopie dans les secondes qui suivent.

## Les images de la frise

- House Sync garde une **image** par caméra (720 px) toutes les **10 secondes**, pour toutes les caméras. Environ 110 Ko l'image, soit à peu près 1 Go par caméra et par jour.
- Dans la frise, un clic entre deux clips montre l'image gardée la plus proche (5 min au plus d'écart).
- Chaque image a un **code permanent** (affiché en bas à gauche) : une lettre par caméra (`a` voliere-interieur, `b` voliere-exterieur, `c` salon-de-jardin, `d` voliere-toit, puis `e`, `f`… pour les suivantes) et un numéro en lettres (`aa`, `bz`, `daa`). Un code n'est jamais réutilisé : il sert à retrouver une image précise.
- En mode pluie, vent ou brouillard actif, une image est gardée **toutes les 5 s** à la place des clips.

## La durée de garde

- Réglée **par caméra** dans House Sync (Réglages, bloc de la caméra, « Durée de garde (clips, images, événements de la caméra) ») : 7, 15, 30, 60, 90 ou 180 jours. **15 jours** au départ.
- Le **ménage** passe **une fois par jour vers 4 h** (heure de Paris), ou dès que possible si House Sync était arrêté. Un élément vit donc N jours plus presque 24 h.
- Il efface, au-delà de la durée de garde :
  - les clips **non sauvegardés** (original, copie légère, son) ;
  - les images ;
  - les événements sans clip ;
  - le journal des lampes Hue (qui suit la durée la plus longue).

## Les clips vides

En plus du ménage de la nuit, un clip (de toute couleur) où Claude est sûr de ne rien voir, ou un clip orange ou vert où il doute, est **supprimé tout de suite**, avec son événement (sauf s'il est sauvegardé, repéré ou en cours). Voir [Claude](../cameras-claude/README.md) ; l'interrupteur est dans l'onglet Automatisations de la WebApp.

## Ce qui n'est jamais effacé

- **Un clip sauvegardé** : l'interrupteur « Sauvegardé / Non sauvegardé » de la page d'une caméra (PC), ou un clip enregistré à la main (sauvegardé d'office). Les clips sauvegardés sont listés sous la mosaïque de l'onglet Caméras.
- **Un clip fusionné** : les clips qui se chevauchent sont réunis 30 minutes après ; les clips sauvegardés ne le sont jamais (un clip violet l'est, et le clip réuni reste violet) ([Enregistrement](../cameras-enregistrement/README.md)).
- **Un clip repéré par Claude** : il est **gardé** d'office, jamais effacé par le ménage, et reste visible sur la frise avec la couleur de sa catégorie. Voir [Claude](../cameras-claude/README.md).
- **Garde-fou** : si la liste des clips sauvegardés ne peut pas être lue (dossier absent, document abîmé), le ménage n'efface **rien** et réessaie 10 minutes plus tard.

> Changer le réglage « Clips vidéo » n'efface rien : seule la durée de garde efface. Repasser de « Jamais » à « Toujours » fait copier les clips des dernières heures qui existent encore chez l'enregistreur.

## Notes, noms, clips lus

Sur un clip, dans la WebApp :

- une **note** (200 caractères au plus) ;
- un **nom** (pour un clip sauvegardé, 60 caractères au plus), proposé par Claude puis modifiable : voir [Clips sauvegardés](../../4-applications/webapp/webapp-cameras/README.md) ;
- **Non lu / Lu ✓** : un clip ouvert sur un appareil est marqué lu pour tous ;
- **Partager** (téléphone) : envoie la vidéo légère par le menu de partage du téléphone.

## Où sont les fichiers

Sur le SSD du mini PC, dans `data/backup` : la base `events.db`, les clips (`clips/<caméra>/`) et les images (`snapshots/<caméra>/`). L'onglet [Disque](../../4-applications/house-sync/sync-disque/README.md) de House Sync les liste ; l'onglet [Base](../../4-applications/house-sync/sync-base/README.md) montre la table des événements. Sauvegarde et précautions : [données](../../6-exploitation/donnees/README.md).

> Ces données sont irremplaçables : ne jamais supprimer ni écraser `events.db` ou un clip sans en avoir fait une copie.

---

Précédente : [Enregistrement et détection](../cameras-enregistrement/README.md) · Suivante : [Les réglages des caméras](../cameras-reglages/README.md)
