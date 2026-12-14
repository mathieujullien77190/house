[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Base

L'onglet Base montre la base SQLite de la maison (`events.db`), table par table, pour vérifier ce que House Sync a noté.

## Le bloc « Base SQLite »

Un seul grand bloc, avec à droite le chemin du fichier de la base. Dedans, une sous-section par table, **toutes repliées au départ** : une table ne se charge qu'une fois dépliée (la page reste rapide).

- Titre : le nom de la table ; à droite, le nombre de lignes (« 1234 ligne(s) »).
- 20 lignes par page, avec des boutons de pagination en bas.
- Les tables se rechargent toutes les 15 s, avec le reste de la page.

## Les filtres

Au-dessus des lignes, selon la table :

- **Caméra** (« Toutes » ou une caméra) et **Date** : `events`, `snapshots`, `merges`, `claude_scans`, `feeder_motion`.
- **Matériel Hue** (une lampe ou un détecteur) et **Date** : `hue_events`.
- Un nom d'appareil et **Date** : `box_connections`.
- Une porte ou une fenêtre et **Date** : `opening_log`.
- **Date** seule : `heating_log`, `shutter_log`, `temperature_log`.
- « Effacer les filtres » remet tout à zéro. Chaque choix relance la recherche sur toute la table, pas seulement la page affichée.

## Lire une cellule

| Ce qu'on voit | Ce que c'est |
|---|---|
| `null` en italique gris | la valeur est vide |
| une date sur deux lignes (jour, puis heure) | un horodatage (colonnes en `_at`) |
| un chemin suivi d'un bouton « voir » | un clip (`clip_path`, `clip_web_path`) ou une image (`path`) : « voir » l'ouvre dans le panneau |
| un nom de caméra en bleu gras | la colonne `camera` |
| une pastille verte | une étiquette (colonne `label` : pluie, feuillage…) |
| un lien souligné en pointillés | une adresse (`url`) |
| un montant à deux décimales | un coût en euros (`cost`) |
| un nombre arrondi à trois décimales | tout autre nombre à virgule (« 47,734 ») ; la base garde la valeur complète |

Les adresses IP et les identifiants restent sur une seule ligne ; si la table est trop large, elle défile dans son bloc.

Pour les tables de consommation (`camera_energy`, `lamp_energy`, `machine_energy`, `ac_energy` pour les pompes à chaleur), du chauffage (`heating_log`) et des analyses de Claude (`claude_scans`), la ligne ne montre que les colonnes principales ; **un clic sur la ligne** ouvre le détail des autres colonnes, un second clic le referme.

## Les tables

| Table | Ce qu'elle garde |
|---|---|
| `events` | chaque mouvement détecté : caméra, début, fin, clip (original 4K et copie légère), son, étiquette, orientation |
| `last_images` | la dernière image connue de chaque caméra |
| `live_streams` | l'adresse du direct de chaque caméra dans go2rtc |
| `snapshots` | les images gardées à intervalle régulier, avec leur code permanent (`aa`, `bz`, `daa`…) |
| `hue_events` | le journal des lampes Hue : allumages, scènes, interrupteurs, mouvements, avec une origine devinée |
| `merges` | les clips **absorbés** par une fusion (clips qui se chevauchent, réunis 30 minutes après) : l'identifiant du clip absorbé et celui du clip qui reste, la caméra, le début et la fin de l'absorbé, l'heure de la fusion. Le clip absorbé n'est plus dans `events` ni dans la WebApp ; l'API s'en sert pour la catégorie du clip fusionné |
| `claude_scans` | le journal des analyses de Claude : une ligne par clip regardé, avec l'heure où il l'a regardé (`scanned_at`), la caméra, le début du clip (`clip_started_at`) et le résultat : `positive` (il a vu quelque chose, `kind` dit quoi : `person`, `bird`, `cat`, `animal`, `other`), `negative` (rien) ou `doubt` (doute) ; `note` et `model` en complément. Les plus récentes d'abord, jamais effacée par le ménage |
| `settings` | les réglages de chaque caméra (ceux de l'onglet [Réglages](../sync-reglages/README.md)) |
| `heating_log` | chaque activation du chauffage de la volière : début, origine, minutes, température, et `watts` : la puissance mesurée par la prise toutes les 10 secondes pendant la chauffe. Un clic sur la ligne dessine la courbe de cette chauffe, avec sa moyenne, son minimum et son maximum ; cette courbe se zoome au doigt comme le graphique de l'onglet Consommation |
| `shutter_log` | chaque ordre de volet : heure, volet, ordre, réussi ou non (`ok` à 0 : l'ESP32 ne répondait pas) |
| `opening_log` | chaque ouverture et fermeture d'une porte ou d'une fenêtre : heure, nom, ouvert (`open` à 1) ou fermé (0), pile, et `away` à 1 si c'était pendant une absence |
| `box_connections` | chaque connexion et déconnexion d'un appareil sur la Freebox |
| `camera_energy` | énergie des caméras, une ligne par caméra et par heure (heures creuses, pleines, coût) |
| `lamp_energy` | la même chose pour chaque lampe Hue |
| `machine_energy` | la même chose pour le processeur du mini PC (appareil `mini-pc`) et pour les quatre prises qui mesurent : la baie réseau (appareil `baie`), le frigo (appareil `frigo`), le bureau (appareil `bureau`), la machine à laver (appareil `lave-linge`) et le chauffage de la volière (appareil `chauffage`) |
| `ac_energy` | la même chose pour chaque pompe à chaleur (la ligne `chambre-matou` porte le groupe extérieur entier) ; `cost` est le coût brut, `cost_estimated` le coût estimé (le brut ramené à ce que voit le compteur Linky, calculé à l'affichage) |
| `feeder_motion` | chaque mouvement vu par la caméra du salon (seulement quand la « Détection d'intrusion » est activée) : caméra, début, fin et part maximale de l'image changée |
| `temperature_log` | une ligne par heure : météo, chaque clim, le dehors mesuré par le groupe extérieur de la pompe à chaleur (`clim_exterieur`), chaque détecteur Hue |

### Le journal des analyses de Claude

`claude_scans` est la **première table** de l'onglet, repliée au départ comme les autres : le résultat y est une pastille de couleur (**positif** en vert, **négatif** en gris, **doute** en orange) et la catégorie vue est écrite avec son icône (👤 humain, 🐦 oiseau, 🐈 chat, 🦊 autre animal, ❓ autre). Elle s'alimente toute seule : à chaque clip regardé, une ligne apparaît en 1 minute environ (le temps que House Sync recopie le résultat). Les clips que Claude n'a pas pu lire n'y sont pas : il les reprend plus tard. À la mise en service, ont été reprises les analyses déjà connues : les clips où Claude avait vu quelque chose et ceux qu'il avait dits vides ; les clips seulement marqués regardés, dont on ne sait ni l'heure ni le résultat, n'y sont pas. Voir [le scan des clips](../../../2-cameras/cameras-claude/README.md).

### Le chauffage : les sommes

L'en-tête de `heating_log` ajoute le total : « · activé 2 h 05 ». Table repliée : le total de toute la table ; dépliée : celui du filtre choisi.

Les températures se lisent en courbes sur le [graphique de consommation](../sync-consommation/README.md).

## À savoir

- Rien ne se modifie ici : l'onglet ne fait que lire.
- Les clips eux-mêmes se regardent mieux dans l'onglet [Disque](../sync-disque/README.md).

---

Précédente : [House Sync : la page](../sync/README.md) · Suivante : [Onglet Disque](../sync-disque/README.md)
