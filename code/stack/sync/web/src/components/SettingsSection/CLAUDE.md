# SettingsSection – l'onglet Réglages

**Tous** les réglages de House Sync, en blocs repliables, **tous fermés à l'ouverture de la page** (un clic ouvre) : **un bloc par caméra** (titre = son nom), **Page invité** (accès de la page du réseau « Chez Matou »), **Allumage au coucher du soleil**, **Volets**. Chaque clic ou curseur relâché est enregistré tout de suite ; un échec s'affiche. Effet côté service : `../../../../src/CLAUDE.md`.

## Un bloc par caméra

- **Durée de garde** (7, 15, 30, 60, 90 ou 180 jours, `clip_retention_days`) et **images par seconde de la page invité** (curseur de 1 à 25, `guest_fps`, pour « Chez Matou ») sont **propres à chaque caméra** (`PUT /api/settings`) ; plus de bloc « Général ».
- **Mode vent** (`wind_mode`, OFF par défaut) sous le mode pluie : au-dessus de 20 km/h (`WIND_THRESHOLD_KMH`), pas de clips et une image toutes les 5 s, comme la pluie ; symbole 💨 à côté du nom de la caméra quand il s'applique.
- **Mode brouillard** (`fog_mode`, OFF par défaut) sous le mode vent : brouillard de la météo **la nuit seulement** (du coucher au lever du soleil), même effet que la pluie ; symbole 🌫️ quand il s'applique. Le mode pluie ne suit plus le brouillard.
- **Feuillage** : curseur de 0 (coupé) à 60 zones (`foliage_zones`), dans le bloc « Détection du mouvement » : un mouvement qui fait au moins ce nombre de zones sur 30 % de ses images est étiqueté feuillage, vert dans la frise.
- **Pluie (zones allongées)** : deux curseurs dans le bloc « Détection du mouvement », sous le feuillage : nombre de zones (`streak_zones`, 0 = coupé à 60) et hauteur minimale d'une zone en % de la hauteur de l'image (`streak_height`, 1 à 100). Un mouvement dont la moyenne de zones hautes par minute (total divisé par la durée de son clip : 6 par minute sur 2 min = 12 zones) atteint ce nombre est étiqueté pluie, bleu dans la frise.
- **Recherche des yeux** (`eyes_mode`, OFF par défaut) à côté du mode pluie, sans ligne d'aide (les libellés sont seulement « Mode pluie », « Mode vent » et « Mode brouillard ») : `../../../../src/CLAUDE.md`.

- **Clip sur la caméra liée** (`link_mode`, OFF par défaut) : la caméra est **liée** aux autres de son groupe (`LINKS` du compose : `voliere-toit` et `voliere-interieur`) : un mouvement ou des yeux qu'elle voit font aussi un clip sur les autres caméras **liées** du groupe, et elle reçoit les leurs. **OFF = indépendante** : elle ne déclenche rien, ne reçoit rien et ne réagit qu'à ses propres mouvements. Sans effet sur une caméra hors groupe.

**Enregistrement : clips et images**

- Clips : Toujours / La nuit / Jamais (hors des clips gardés, la détection est éteinte).
- Plus de rythme des images (retiré le 1er déc 2026) : une image toutes les 10 s pour toutes les caméras (`../../../../src/CLAUDE.md`).
- Mode pluie (OFF / ON) : texte « Pluie en ce moment : mode pluie actif » quand il s'applique (`rain_now`). Il coupe les clips.
- Orientation (Paysage / Portrait) : s'applique aux nouveaux événements.

**Détection du mouvement**

- Sensibilité de 1 à 5.
- Durée minimale d'un mouvement : 0 (« aucune ») à 30 s, 1 s au départ.

**Direct dans la WebApp**

- Quatre curseurs de 1 à 25 images/s : 4K et léger, chacun pour PC (1024 px et plus) et téléphone.
- Envoyés au relâchement, seulement si la valeur a changé.

**Pictogramme du titre** : 🌧️ pluie et mode actif, ☔ pluie forte ; rien sinon.

## Volets

- Un seul bloc « Volets » : adresse de l'ESP32 des servos, puis trois sous-titres (Salon, PC, Porte), sans sous-blocs repliables, avec, pour Monter / Descendre / Stop, canal, départ, arrivée, vitesse, attente (`GET`/`PUT /api/servos`). Détail : `../ServosSettings/CLAUDE.md`.

## Page invité

- Seulement `LanAccess` (`../LanAccess/CLAUDE.md`). L'interrupteur et le lien de la page invité publique (`GuestLink`) ont été supprimés avec elle le 30 nov 2026.
