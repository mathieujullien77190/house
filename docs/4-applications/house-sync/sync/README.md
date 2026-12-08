[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# House Sync : la page

House Sync est le programme du mini PC qui copie les clips et les images des caméras et tient la base de la maison ; sa page sert à voir ce qu'il fait et à régler les caméras.

## Ce que fait House Sync

- Toutes les 5 s, il interroge l'enregistreur (conteneur `motion`) : liste des caméras, nouveaux mouvements, clips terminés.
- Il copie chaque clip sur le disque du mini PC (20 s après la fin du mouvement), garde une image de chaque caméra à intervalle régulier, et range tout dans la base SQLite `events.db`.
- C'est le **seul programme qui écrit les observations** dans la base (mouvements, journaux des lampes, du chauffage et des volets, appareils de la box, consommation, températures). La WebApp lit ; elle n'écrit que les actions de l'utilisateur.
- Il applique les réglages des caméras (clips, détection, cadence des directs), fait le ménage chaque nuit et allume les lampes au coucher du soleil.

Le détail de la chaîne : [Comment tout s'enchaîne](../../../1-vue-ensemble/chaine/README.md).

## L'ouvrir

- Depuis la maison : `https://mini.local:8081` (ou `https://192.168.1.139:8081`).
- Hors de la maison, par le VPN WireGuard : `https://192.168.27.139:8081` (voir [Sécurité](../../../6-exploitation/securite/README.md)).
- Le cadenas n'apparaît que si la CA de la maison est installée sur l'appareil (voir [Sécurité](../../../6-exploitation/securite/README.md), « HTTPS »).

## La clé

À la première visite, la page demande la **clé secrète** : la même que celle de la WebApp (`API_KEY` du fichier `.env` du mini PC).

- Champ « Clé secrète », bouton « Entrer ». Sous le champ : « La même clé que la WebApp (API_KEY dans le fichier .env du PC). La session reste dans ce navigateur. »
- La clé n'est pas gardée : elle ouvre une **session par cookie** de 30 jours. Rouvrir la page plus tard ne redemande rien.
- Une clé de moins de 8 caractères n'ouvre jamais de session. Après 10 essais ratés depuis la même adresse en 15 min, la page refuse les essais un moment.
- Changer `API_KEY` sur le mini PC ferme toutes les sessions ouvertes.

## La barre du haut

Toujours visible, de gauche à droite :

- le titre **House Sync** ;
- les **onglets** (sur PC) ;
- l'**état** : « Entrez votre clé. » avant la connexion, « Vérification… » pendant, puis plus rien une fois connecté. Un message d'erreur s'affiche à la même place, en rouge ;
- le bouton du **thème** : 🌙 en thème clair (passe en sombre), ☀️ en thème sombre (passe en clair) ;
- **Quitter** : ferme la session et revient au formulaire de la clé.

Le thème est **clair par défaut**, quel que soit le réglage du système. Le choix est gardé dans ce navigateur.

## Sur téléphone

Sous 1024 px de large, la barre se resserre : le titre, l'état, le bouton du thème, puis un bouton **sandwich** (« Menu ») en haut à droite. Il ouvre un menu avec les onglets et le bouton « Quitter ». Le menu se ferme dès qu'on choisit un onglet, qu'on touche ailleurs ou qu'on appuie sur Échap.

## Les onglets

| Onglet | Ce qu'on y trouve |
|---|---|
| Base | les tables de la base SQLite, une par une : [Base](../sync-base/README.md) |
| Disque | les clips copiés, en deux versions : [Disque](../sync-disque/README.md) |
| Consommation | la consommation électrique : graphique dans le temps, arbre des appareils : [Consommation](../sync-consommation/README.md) |
| Machine | le mini PC : matériel, réseau, courbes : [Machine](../sync-machine/README.md) |
| Docker | les conteneurs et le moteur Docker : [Docker](../sync-docker/README.md) |
| Automatisations | tout ce qui tourne tout seul dans la maison : [Automatisations](../sync-automatisations/README.md) |
| Réglages | les réglages de chaque caméra et de la maison : [Réglages](../sync-reglages/README.md) |
| Documentation | cette documentation, avec sommaire et recherche : [Documentation](../sync-documentation/README.md) |

La page s'ouvre sur **Base**.

## Chargement et rafraîchissement

- Seul l'onglet affiché est chargé ; il est relu **toutes les 15 s**.
- Quand un clip ou une image est ouvert dans le panneau, le rafraîchissement s'arrête pour ne pas couper la lecture.
- Si la session a expiré (ou la clé a changé), la page revient d'elle-même au formulaire de la clé.
- Une mesure secondaire qui ne répond pas (par exemple le pont Hue) n'empêche pas le reste de s'afficher.

## Blocs repliables

Presque tout est rangé dans des blocs qui se replient : un clic sur le titre ouvre ou ferme. À droite du titre, un petit texte gris (le « détail ») résume le contenu : un chemin, un nombre de lignes, un état.

## Le panneau des médias

Un bouton « voir » (dans Base ou Disque) ouvre le clip ou l'image dans un panneau qui reste en place quand on fait défiler la page. La vidéo démarre tout de suite ; « Fermer » l'arrête. Une caméra réglée en portrait est montrée droite.

---

Précédente : [Les récaps de Claude](../../webapp/webapp-recaps/README.md) · Suivante : [Onglet Base](../sync-base/README.md)
