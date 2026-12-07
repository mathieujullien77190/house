# Inventaire – maquettes

Maquettes SVG de l'inventaire de la maison. Une seule application, **responsive** : le même contenu en une colonne sur téléphone (360 px, onglets en bas) et en colonnes sur ordinateur (1280 px, menu à gauche).

Pour tout voir d'un coup : ouvrir `index.html` dans un navigateur. Son bouton « Composants existants » entoure en rouge les composants déjà dans `@house/ui` (Storybook) et en orange pointillé ceux qui font presque le travail.

Les fichiers SVG et `index.html` sont produits par `generate.mjs` (`node generate.mjs`), qui pose les mêmes blocs dans les deux largeurs. Pour changer un écran, modifier ce script puis le relancer.

| N° | Écran | Téléphone | Ordinateur |
|---|---|---|---|
| 1 | Accueil | [svg](mobile/01-accueil.svg) | [svg](desktop/01-accueil.svg) |
| 2 | Scanner (code-barres ou QR code) | [svg](mobile/02-scanner.svg) | [svg](desktop/02-scanner.svg) |
| 3 | Ajouter un objet | [svg](mobile/03-ajouter.svg) | [svg](desktop/03-ajouter.svg) |
| 4 | Recherche et filtres | [svg](mobile/04-recherche.svg) | [svg](desktop/04-recherche.svg) |
| 5 | Recherche avec Claude | [svg](mobile/05-recherche-claude.svg) | [svg](desktop/05-recherche-claude.svg) |
| 6 | Fiche d'un objet | [svg](mobile/06-fiche-objet.svg) | [svg](desktop/06-fiche-objet.svg) |
| 7 | Maison 3D | [svg](mobile/07-maison-3d.svg) | [svg](desktop/07-maison-3d.svg) |
| 8 | Générer des QR codes | [svg](mobile/08-etiquettes-qr.svg) | [svg](desktop/08-etiquettes-qr.svg) |
| 9 | Emplacements | [svg](mobile/09-emplacements.svg) | [svg](desktop/09-emplacements.svg) |
| 10 | Contenu d'une boîte | [svg](mobile/10-contenu-boite.svg) | [svg](desktop/10-contenu-boite.svg) |
| 11 | Suivi (garanties, stock, prêts) | [svg](mobile/11-suivi.svg) | [svg](desktop/11-suivi.svg) |
| 12 | Plus | [svg](mobile/12-plus.svg) | le menu de gauche le remplace |

## Aperçu

### Accueil

<img src="mobile/01-accueil.svg" width="240"> <img src="desktop/01-accueil.svg" width="640">

### Recherche et filtres

<img src="mobile/04-recherche.svg" width="240"> <img src="desktop/04-recherche.svg" width="640">

### Maison 3D

<img src="mobile/07-maison-3d.svg" width="240"> <img src="desktop/07-maison-3d.svg" width="640">

### Générer des QR codes

<img src="mobile/08-etiquettes-qr.svg" width="240"> <img src="desktop/08-etiquettes-qr.svg" width="640">

## Ce qui change entre les deux largeurs

- **Navigation** : cinq onglets en bas sur téléphone ; menu à gauche sur ordinateur, où l'écran « Plus » disparaît (ses entrées sont dans le menu).
- **Recherche** : filtres dans un volet qui monte du bas, liste en cartes ; sur ordinateur, filtres toujours visibles à gauche et liste en tableau.
- **Scanner** : caméra du téléphone ; sur ordinateur, webcam ou douchette USB, avec la liste des codes lus dans la session.
- **Maison 3D** : vue au-dessus de la sélection ; sur ordinateur, vue large à gauche, sélection et contenu à droite.
- **Fiche, boîte, étiquettes** : une colonne ; sur ordinateur, deux colonnes (photo ou réglages d'un côté, détails de l'autre).

## Limites des dessins

Données inventées. La vue 3D est un dessin simplifié, pas la vraie maison. Les QR codes et codes-barres sont des dessins tirés au sort, non lisibles. Thème clair seulement.

## Idées non maquettées

- Photo d'une étagère : Claude reconnaît les objets et propose les fiches.
- Ranger ou déplacer en deux scans : QR de l'objet puis QR de la boîte.
- Boîtes créées d'avance : planche de QR vierges, la boîte prend son nom au premier scan.
- Listes à thème (valise, camping) qui pointent vers les objets.
- Export pour l'assurance : PDF par pièce avec photos et numéros de série.
- Inventaire dans le chat Claude de la WebApp ; appareils connectés de la maison déjà fichés.
- Hors ligne : scanner au garage sans WiFi, envoi au retour du réseau.
