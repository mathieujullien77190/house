[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Le chat de Claude

Le chat de Claude est une conversation avec le **Claude du mini PC** : on lui pose n'importe quelle question sur la maison, il lit la doc, le code et la base, lance au besoin ses propres scripts, et répond. **Il ne modifie rien.** Le même fil reçoit aussi les alertes des caméras et les récaps de la nuit et de la journée.

## Ouvrir et fermer

- **Grand écran** : le **bouton rond** fixé en bas à droite de l'écran (icône orange de Claude) ouvre la fenêtre juste au-dessus, par-dessus la page ; son cadre est bleu quand elle est ouverte. Un nouveau clic la ferme.
- **Téléphone** : le bouton de Claude est dans la barre du haut, à gauche du menu ; la fenêtre prend tout l'écran.
- Depuis la page d'une caméra, sur téléphone : le bouton de Claude de la caméra (« Poser une question à Claude ») ouvre la fenêtre, le curseur déjà dans le champ.
- **« Fermer »** (la croix) ou Échap ferment la fenêtre.
- Le chat n'existe pas dans la démo publique.

En haut de la fenêtre, le titre « Claude » et le rappel : « Pose n'importe quelle question sur la maison : le Claude du mini PC lit la doc, le code et la base, et peut lancer ses propres scripts pour trouver la réponse. Il ne modifie rien. »

## La pastille des non lus

Une **pastille rouge** avec un nombre, sur le bouton de Claude (barre et bouton rond), compte ce qui est arrivé depuis la dernière fois que la fenêtre a été ouverte **sur n'importe lequel de tes appareils** : réponses, alertes, récaps. Ouvrir le chat sur le téléphone remet donc aussi la pastille du PC à zéro (au plus 30 s plus tard, c'est le temps de sa relecture). Ouvrir la fenêtre la remet à zéro.

## Poser une question

- Le champ en bas (« Ta question… (Ctrl+Entrée pour envoyer) ») grandit avec le texte, jusqu'à 6 lignes.
- **« Envoyer »** ou **Ctrl+Entrée** (⌘+Entrée sur Mac) envoie ; Entrée seule va à la ligne.
- **Une seule question à la fois**, pour toute la maison : tant qu'une question est en cours (même posée d'un autre appareil), l'envoi est impossible (« Une question est déjà en cours. »).
- Le **brouillon** est gardé sur l'appareil : on peut fermer la fenêtre et revenir finir la question.

Pendant que Claude travaille, sous la question :

- « En attente du mini PC… » : la question attend que le service du mini PC la prenne (il regarde toutes les 3 s) ;
- puis « Claude travaille · 1 min 05 s », le temps écoulé, et ses **6 dernières étapes** (fichiers lus, commandes lancées) ;
- **« Annuler »** arrête Claude ; la question finit avec « Question annulée. »

Une question dure **20 min au plus** ; au-delà, elle s'arrête avec « Trop long : arrêté au bout de 20 min. » La conversation est relue toutes les 2 s pendant une question, toutes les 20 s sinon.

## La conversation

- **Une seule conversation**, la même sur tous les appareils : Claude se souvient de tout le fil. Il n'y a pas de bouton pour en recommencer une.
- Tes questions sont à droite, sur fond bleu pâle ; les réponses de Claude à gauche, dans un cadre. Une réponse en erreur est encadrée de rouge.
- Sous chaque message, son heure (avec la date s'il n'est pas d'aujourd'hui).
- Les **20 derniers** éléments sont montrés ; « Messages plus anciens (N) » en montre 20 de plus.
- Seule la liste des messages défile, le champ reste en bas. À l'ouverture, elle descend tout en bas ; ensuite elle ne bouge plus seule (une réponse qui arrive ne fait pas sauter la lecture).
- Les réponses sont mises en forme : titres, listes, **gras**, `code`, blocs de code, liens.

### Les liens de Claude

Les liens (soulignés, en bleu) mènent dans la WebApp :

- vers un **onglet** (par exemple Lumière) ;
- vers un **clip** : la page de la caméra s'ouvre sur ce clip, même ancien ;
- vers **l'image d'une caméra à un instant** : la page de la caméra s'ouvre sur cette image ;
- vers une page web, dans un nouvel onglet.

Sur téléphone, un lien ferme la fenêtre pour montrer la page ; sur grand écran, la fenêtre reste ouverte.

## Départs et retours

Chaque **départ** et chaque **retour** (bouton « Je pars » / « Je reviens » ; le départ aussi quand la caméra du portail voit la voiture partir) ajoute un message : « 🚪 **Départ** · 12/12/2026 15:18 », « 🏠 **Retour** · 12/12/2026 18:02 ».

## Appareil Wi-Fi bloqué

Quand [Bloquer les nouveaux appareils](../webapp-automatisations/README.md) exclut un appareil, un message l'annonce avec son nom et son adresse : « 📵 **Nouvel appareil WiFi bloqué** · téléphone (AA:BB:CC:DD:EE:FF) · 13/12/2026 11:42 ».

## Les alertes des caméras

Quand le scan des clips voit un **humain** (👤), un **autre animal** (🦊) ou **autre chose d'inhabituel** (❓), Claude écrit un message dans la conversation, avec la catégorie, par exemple :

« 🚨 **🦊 Autre animal · potager · 30/11/2026 22:05** : renard. Voir le clip »

« Voir le clip » ouvre la caméra sur ce clip. **Un humain vu quand la maison est « État : présent »** (ni « Je pars », ni mode vacances) ne donne pas d'alerte : c'est quelqu'un de la maison. Les chats et les oiseaux passent tous les jours : ils ne donnent pas d'alerte (le clip reste repéré, jaune ou cyan sur la frise, et gardé). Une alerte arrive 1 à 3 minutes après la fin du clip, une fois regardé (voir [Claude et les clips](../../../2-cameras/cameras-claude/README.md)).

Les alertes se coupent dans l'onglet Automatisations, groupe « Claude », ligne « Alertes des caméras » ([Automatisations](../webapp-automatisations/README.md)).

## La copie sur Telegram

Les messages de la maison (**alertes des caméras**, **départs** et **retours**, **appareil Wi-Fi bloqué**, **ouverture pendant une absence**, **portail ou portillon ouvert** quand tu es à la maison) peuvent aussi arriver sur le téléphone, dans l'application **Telegram**, par un bot qui n'appartient qu'à toi. Le texte est le même, sans le lien vers le clip.

- **Envoi seulement** : écrire au bot ne commande rien.
- Les réponses aux questions et les récaps ne sont pas envoyés.
- Les messages envoyés **passent par les serveurs de Telegram** : ils sortent de la maison.
- Une alerte coupée (onglet Automatisations) ne part ni dans le chat ni sur Telegram.
- Tant que le bot n'est pas réglé sur le mini PC, rien n'est envoyé. Si l'envoi échoue (internet coupé), le message reste dans le chat.

## Les récaps

À 8 h et à 20 h, Claude écrit un récap de la nuit ou de la journée, rangé dans la conversation à l'heure où il l'a écrit. Tout est expliqué dans [Récaps de Claude](../webapp-recaps/README.md).

## Ce que Claude peut faire, et pas

- Il tourne sur le mini PC, hors Docker, avec l'abonnement Claude (pas de clé API), modèle Opus.
- Il **lit** la doc, le code et la base ; il peut écrire et lancer des scripts dans son propre dossier de travail.
- Il **ne peut rien modifier** : le disque est en lecture seule pour lui, il n'a pas `sudo`, et il ne joint pas les appareils de la maison (prise, lampes, caméras). Il ne peut donc ni allumer une lampe ni effacer un clip.
- Il tourne sur le mini PC, en lecture seule, sans session ouverte à distance : voir [Claude sur le mini PC](../../../6-exploitation/claude-mini-pc/README.md).

## Messages d'erreur

| Message | Sens |
|---|---|
| Chargement de la conversation… | première lecture |
| Aucun message pour l'instant. | conversation vide |
| La conversation n'a pas pu être lue. | l'API n'a pas répondu |
| La question n'a pas pu être envoyée. | échec de l'envoi |
| Une question est déjà en cours. | attendre la fin ou « Annuler » |
| L'onglet IA n'est pas configuré sur l'API. | le chat n'est pas en service sur ce mini PC |

---

Précédente : [Onglet Réveil](../webapp-alarmes/README.md) · Suivante : [Les récaps de Claude](../webapp-recaps/README.md)
