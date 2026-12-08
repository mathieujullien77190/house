[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Disque

L'onglet Disque liste les clips vidéo que House Sync a copiés sur le disque du mini PC, pour les retrouver et les regarder.

## Le bloc « Disque backup »

Un bloc avec, à droite, le chemin du dossier des sauvegardes. Dedans, une seule table **clips** :

« Les vidéos copiées depuis l'enregistreur, une ligne par événement, avec ses deux versions : la copie légère en H.264 720p, lisible sur tous les appareils, et l'original en H.265 4K. Du plus récent au plus ancien. »

À droite du titre : le nombre de clips (« 312 clip(s) »).

## Les colonnes

| Colonne | Ce qu'elle montre |
|---|---|
| clip | le nom du clip (caméra et identifiant de l'événement) |
| H.264 · 720p | la copie légère : bouton « voir » et sa taille ; « — » si elle n'existe pas |
| H.265 · 4K | l'original : bouton « voir » et sa taille ; « — » s'il manque |
| modifié | la date du fichier, sur deux lignes |

« voir » ouvre la vidéo dans le panneau collant ; elle démarre tout de suite, « Fermer » l'arrête. La copie légère se lit partout ; l'original 4K H.265 ne se lit pas dans tous les navigateurs.

## Les filtres et les vues

- **Affichage** : « Sauvegardés » (au départ) ou « Les autres ».
  - Sauvegardés : les clips gardés depuis la WebApp (bouton de sauvegarde d'un clip). Le ménage ne les efface **jamais**.
  - Les autres : tous les autres clips, effacés au bout de la durée de garde de leur caméra.
- **Caméra** : « Toutes » ou une caméra.
- **Date** : un jour.
- « Effacer les filtres » remet tout à zéro.

20 clips par page ; changer de vue revient à la première page.

## D'où viennent les deux versions

- L'enregistreur fait l'original (la vidéo 4K de la caméra, sans réencodage), puis une copie légère H.264 720p et, pour certaines caméras, le son.
- House Sync copie l'original 20 s après la fin du mouvement, puis la copie légère dès qu'elle est prête (il réessaie tant que l'enregistreur garde le clip, 6 h).
- Les clips très anciens n'ont parfois que l'original.

Plus de détails : [Clips, garde et ménage](../../../2-cameras/cameras-clips/README.md).

## Combien de place

La place prise par les clips, les images et la base se voit dans l'onglet [Machine](../sync-machine/README.md), camembert « Place sur le disque ».

---

Précédente : [Onglet Base](../sync-base/README.md) · Suivante : [Onglet Consommation](../sync-consommation/README.md)
