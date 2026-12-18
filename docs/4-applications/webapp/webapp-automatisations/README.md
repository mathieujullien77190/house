[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Automatisations

L'onglet **Automatisations** de la WebApp réunit tout ce que la maison fait toute seule (règles des lumières, clims programmées, clim du salon selon le dehors, chauffage, volets, récaps, alertes et suppression des clips vides de Claude) avec un interrupteur **ON / OFF** pour chacun. La liste complète de ce qui tourne tout seul dans la pile, côté technique, est dans [l'onglet Automatisations de House Sync](../../house-sync/sync-automatisations/README.md).

## Ce que montre l'onglet

Sous le titre **Automatisations** (sans phrase d'introduction), un groupe par sorte, dans cet ordre : **WiFi**, **Absence**, **Vacances**, **Lumières**, **Clim**, **Chauffage**, **Volets**, **Claude**. Chaque groupe est une liste encadrée, une ligne par automatisation :

- à gauche, **le nom** (texte normal) et, dessous, **ce qu'elle fait** (texte gris) ;
- à droite, un petit interrupteur **ON / OFF** : la case mise en avant (texte gras, fond plus clair) est l'état actuel.

L'onglet est relu toutes les **30 secondes** (page visible) : un changement fait ailleurs (appli Hue, onglet Volet, onglet Volière) s'y voit.

> **L'interrupteur n'active ou ne coupe que l'automatisation.** Les heures, seuils et durées ne changent pas ici : ils se règlent là où l'automatisation vit (appli Hue, onglet Volière…), ou restent fixes.

### Bloquer les nouveaux appareils

Dans le groupe **WiFi**, un interrupteur (coupé par défaut). Activé, House exclut du WiFi **tout appareil qui n'est pas de la maison et que tu n'as pas autorisé**, quel que soit le mot de passe utilisé (principal ou invité). Compte jusqu'à 20 secondes après sa connexion.

- Dans l'[onglet Box](../webapp-box/README.md), **Réadmettre** débloque l'appareil et l'autorise pour de bon ; **Exclure** le rebloque.
- Chaque blocage est annoncé dans le [chat de Claude](../webapp-chat/README.md) (et sur Telegram si le bot est réglé).
- Un appareil branché par câble n'est pas touché.
- Couper l'interrupteur ne réadmet personne.

### Absence : « Je pars » / « Je reviens »

Le groupe **Absence** n'a pas d'interrupteur mais **un bouton** qui change de nom : **Je pars**, puis **Je reviens**.

- **Je pars** : House garde d'abord la liste des lumières et des clims allumées, puis les éteint. Le bouton devient **Je reviens** (en couleur) et la ligne dit « Parti ».
- **Je reviens** : House remet les clims qui étaient allumées au départ et allume **seulement la lampe de l'entrée** (les autres lumières restent éteintes). Rien d'autre n'est allumé, rien n'est rouvert.
- Les lumières de la volière ne sont jamais éteintes ni rallumées. Aucune automatisation n'est réglée ici : c'est le rôle du mode vacances, que tu peux combiner avec l'absence.
- Un appareil qui ne répond pas n'empêche pas les autres.

### Départ en voiture

Dans le groupe **Absence**, un interrupteur **Départ en voiture** (coupé par défaut) active tout seul « Je pars » :

- La **caméra du portail** regarde l'allée où ta voiture est garée. Quand la voiture **quitte l'allée**, House active « Je pars ». Son **retour ne fait rien** : appuie sur « Je reviens » toi-même, **avant d'ouvrir une porte ou le portail**, sinon l'alarme part.
- Ce n'est pas une IA : House compare chaque 20 secondes la zone pavée de l'image à des images de référence de l'allée vide et de la voiture garée. Une voiture qui passe dans la rue ne déclenche rien, car la rue n'est pas dans la zone regardée.
- Un changement doit tenir environ une minute avant d'être pris en compte. Le départ n'agit que si tu es « présent ». À l'activation, House apprend d'abord si la voiture est là, sans rien commander.
- Si la caméra ne répond pas ou si l'image est noire, rien ne change.
- La ligne dit si la voiture est vue dans l'allée ou absente.

### Détection d'intrusion

Dans le groupe **Absence**, **Détection d'intrusion** a trois positions : **Sirène**, **Muet** et **OFF**. **Muet** fait tout pareil (lumières, projecteur, fond rouge) mais sans le son sur l'enceinte : utile pour repérer les fausses alertes. Le choix Sirène ou Muet est gardé quand « Je pars » ou le mode vacances activent la détection : repasse sur **Sirène** avant de partir si tu veux le son. Elle est coupée par défaut (mais **« Je pars » et le mode vacances l'activent tout seuls** ; il se coupe quand « Je reviens » et la fin des vacances l'ont tous deux coupé, et tu peux le changer à la main entre-temps). Activé, un **mouvement vu par la caméra du salon** lance l'alerte intrusion, la même que le bouton rouge de Home : l'alarme sonne sur l'enceinte et les lumières s'allument à fond, en rouge pour les lampes en couleur (jamais la volière), et le projecteur de la caméra du pommier s'allume aussi. Elle s'arrête par le bouton de Home ou au bout de 20 minutes, et une alerte déjà en cours n'est pas relancée. **Coupé, la caméra du salon est éteinte** (pas de direct, de photo ni de détection). Activé chez toi, ton passage déclenche l'alarme : pense à le couper.

### Anti-voleur et mode vacances

Le groupe **Vacances** a trois interrupteurs indépendants : **Anti-voleur**, **Mode vacances** et **Frigo (prise)**.

**Frigo (prise)** : ON, la prise du frigo est alimentée ; OFF, elle est coupée et **le frigo ne refroidit plus** : à ne faire que frigo vidé, pour les vacances. C'est un geste direct : le mode vacances ne le touche pas.

**Anti-voleur** : simule une présence avec des lumières. Une heure après le coucher du soleil, la cuisine s'allume 2 heures, puis la salle de bain 1 heure. Le matin, la salle de bain s'allume 1 heure, de 1 heure avant le lever du soleil jusqu'au lever. Chaque lumière ne reçoit un ordre qu'au moment de changer d'état. Quand tu le coupes, les lumières qu'il avait allumées s'éteignent dans la minute. Il n'a pas de lien avec le mode vacances : tu peux l'activer sans lui, et le mode vacances ne l'active pas. Il ne touche jamais à la volière.

**Mode vacances** :

- **ON** : coupe les **alarmes** de l'enceinte Google Home (tous les créneaux actifs, mémorisés) et les automatisations des clims (clims programmées, clim du salon selon le dehors), des lumières (règles du pont Hue, horaires et détecteurs) et des volets (ouverture et fermeture automatiques). **Rien n'est éteint ni fermé** : le mode ne fait que régler les autres interrupteurs, que l'onglet relit tout de suite et montre sur OFF.
- **OFF** : seules les automatisations et les alarmes qui étaient activées avant le mode sont rallumées. Rien n'est rallumé ni rouvert : les lumières, les clims et les volets restent comme ils sont.
- **La volière n'est jamais touchée** : ses lumières, ses règles Hue (celles qui citent la volière ou les perruches), son chauffage. Les automatismes de Claude non plus.
- Une règle du pont Hue qui ne répond pas n'empêche pas les autres d'être réglées. Les ordres directs (lumières, clims, volets) restent possibles pendant le mode.

### Les gestes

- Un clic sur **ON** ou **OFF** change l'interrupteur tout de suite et envoie l'ordre ; l'interrupteur est grisé pendant l'envoi.
- Si l'ordre est refusé, l'interrupteur revient comme avant et **Le changement n'a pas pu être envoyé.** s'affiche en rouge sous l'introduction.

### Groupes absents

Chaque groupe est lu à part. Une source qui ne répond pas (pont Hue injoignable, pas de clim, pas de prise…) **fait seulement disparaître son groupe** ; les autres restent. Pendant la première lecture : « Lecture des automatisations… » ; si rien ne répond : « Aucune automatisation. »

## Lumières

La première ligne est **Night club** (coupé par défaut) : quand la lampe de dehors s'allume, elle est **rose** ; rien d'autre ne change. OFF : blanche. Voir [Lumières](../../../3-maison/lumieres/README.md).

Ensuite, une ligne par **règle du pont Hue** (celles qu'on crée dans l'appli Hue), les actives d'abord, puis par nom. Le texte gris décrit la règle en une ligne, morceaux séparés par « · » :

- **une règle à heure fixe** : par exemple « Tous les jours à 10:00 · Pièces : Salon, Cuisine… · Action : éteindre » ; « (en 15 min) » quand l'action est progressive ; « Une fois » pour une règle sans jour ;
- **une règle de détecteur** : une tranche horaire par morceau, par exemple « À partir de 18:00 : mouvement → scène « Lumineux » ; sans mouvement pendant 20 min → tout éteindre ».

Couper une règle de détecteur la met au repos : elle ne fait plus rien, et retrouve ses réglages quand on la rallume. Le détecteur continue de mesurer. Dans l'appli Hue, la règle reste affichée active.

Pour une règle à heure fixe, ON / OFF active ou désactive **la règle dans le pont** lui-même : le changement se voit aussi dans l'appli Hue. Les règles en place et leur histoire : [Lumières](../../../3-maison/lumieres/README.md).

## Clim

Deux lignes.

### Les clims programmées

**Chambre invite, Chambre matou** (les clims programmées, nommées d'après leur identifiant), « Allumées à 8 h, éteintes à 10 h, avec leur dernier réglage. »

- Chaque jour, à 8 h (heure de Paris), House API allume ces clims avec leur dernier mode et leur dernière consigne ; à 10 h elle les éteint.
- Une minute manquée (House API arrêtée à 8 h ou à 10 h) n'est pas rattrapée.
- Activé par défaut. Les heures et les clims ne se changent pas depuis l'onglet.

### Pompe à chaleur du salon selon le dehors

Une règle, avec son interrupteur **ON / OFF** (ON par défaut). La ligne montre, de haut en bas :

- l'état du moment, par exemple « Dehors : 3 °C · palier actif : entre 0 et 5 °C. » ;
- les **quatre paliers**, celui en cours **en gras** :
  - 0 °C ou moins : chaud 22,5 °C, ventilateur 3, ailette en va-et-vient ;
  - Entre 0 et 5 °C : chaud 22,5 °C, ventilateur 2, ailette en va-et-vient ;
  - De 5 à 15 °C : chaud 22 °C, ventilateur silencieux, ailette en auto ;
  - Plus de 15 °C : éteinte ;
- « Un ordre seulement quand le palier change (marge de 0,5 °C) : un réglage fait à la main reste jusque-là. »

L'état peut aussi dire « aucun ordre envoyé pour l'instant » (juste après l'avoir rallumée), « règle coupée », ou « Dehors : température inconnue, aucun ordre envoyé. »

Le détail de la règle : [Clims](../../../3-maison/clims/README.md).

Commander une clim à la main : [Onglet Clim](../webapp-clim/README.md).

## Chauffage

Une ligne : **Chauffage de la volière**, par exemple « Sous 3 °C : 5 min de chauffage, au plus une fois toutes les 20 min. » (le texte suit les réglages).

ON / OFF correspond au mode de l'onglet Volière (OFF : « Rien » ; ON : « Règle », ou « Bêta » s'il était choisi), où se règlent le seuil, la durée et le délai : [Onglet Volière](../webapp-prise/README.md). Si la protection au mouvement coupe un chauffage automatique, la règle passe d'elle-même sur OFF. Le fonctionnement : [Chauffage de la volière](../../../3-maison/chauffage/README.md).

## Volets

Deux lignes par volet qui a une action automatique : le nom du volet avec « ouvrir au lever du soleil », puis avec « fermer au coucher du soleil ».

Ce sont les mêmes interrupteurs que **Ouvrir au lever du soleil** et **Fermer au coucher du soleil** de l'onglet Volet : [Onglet Volet](../webapp-volet/README.md). Les volets partent l'un après l'autre, une minute d'écart.

## Claude

Trois lignes :

| Ligne | Ce qu'elle fait | Défaut |
|---|---|---|
| **Scan des clips** | « Claude regarde chaque nouveau clip pour dire ce qu’il voit (personne, oiseau, chat…) et nomme les clips sauvegardés. » Sur OFF, plus aucun appel automatique à Claude pour les caméras : les nouveaux clips ne sont plus repérés, nommés ni supprimés, et ils ne seront pas repris au rallumage | ON |
| **Récaps de la nuit et de la journée** | « À 8 h et à 20 h, dans le chat de Claude. » Sur OFF, le Claude du mini PC ne fait plus de récap | ON |
| **Alertes des caméras** | « Un humain (seulement si absent ou en vacances), un autre animal ou quelque chose d’inhabituel vu par Claude : un message dans le chat (pas pour un chat ni un oiseau). » Sur OFF, plus aucune alerte n'arrive dans le chat ; les clips restent repérés | ON |
| **Supprimer les clips vides** | « Un clip où Claude est sûr de ne voir ni personne ni animal (ou, orange ou vert, un doute) est supprimé, avec son événement. Jamais un clip sauvegardé, repéré ou en cours. » Toutes les couleurs comptent (orange, violet, bleu, vert) Sur OFF, le scan continue mais rien n'est supprimé | ON |

Les récaps : [Récaps de Claude](../webapp-recaps/README.md). Le chat et ses alertes : [Chat de Claude](../webapp-chat/README.md). Le scan des clips : [Claude et les clips](../../../2-cameras/cameras-claude/README.md).

> Dans la démo, l'onglet marche avec des règles fictives : les ON / OFF ne commandent rien et reviennent au rechargement.

---

Précédente : [Onglet Invité](../webapp-invite/README.md) · Suivante : [Onglet Réveil](../webapp-alarmes/README.md)
