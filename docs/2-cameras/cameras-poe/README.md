[← Documentation](../../README.md) · [↑ Caméras](../README.md)

# Allumer et éteindre une caméra (PoE)

Les caméras n'ont pas d'interrupteur : elles sont alimentées par leur câble réseau, depuis un port du switch PoE. Couper le PoE de ce port éteint vraiment la caméra ; le rendre la rallume.

## Depuis la WebApp

- Sur la page d'une caméra, le sélecteur **L / 4K / Off** en haut à droite de la vidéo :
  - **Off** coupe le PoE du port de la caméra ;
  - **L** ou **4K** le rend (et choisit la qualité du direct).
- « Off » n'existe que si le switch de la caméra est configuré.
- Un ordre en route ignore les autres clics. Si le switch ne répond pas : « Le switch n'a pas répondu. »
- Après un rallumage, la caméra met environ une minute à démarrer : cadre noir avec un message, puis le direct revient seul.
- Une caméra éteinte garde un **repère grisé** sur les autres caméras (PC) : un clic l'ouvre pour la rallumer.
- L'état de toutes les caméras est relu toutes les 10 s (3 s pendant un démarrage).

## Ce qui se passe quand une caméra est éteinte

- Plus de direct, plus d'enregistrement, plus de clip pour elle.
- L'enregistreur réessaie sa connexion en boucle jusqu'au retour du courant ; les autres caméras ne sont pas gênées.
- Les clips et images déjà gardés restent.

## Les switchs et les ports

| Switch | Adresse | Caméras (port) |
|---|---|---|
| ES208GP n° 1 | `192.168.1.33` (page web en HTTP) | `voliere-exterieur` (3), `voliere-interieur` (4), `salon-de-jardin` (7) |
| ES208GP n° 2 | `192.168.1.143` (page web en HTTPS) | `voliere-toit` (2), `potager` (3), `portail` (4), et les caméras du pommier |

- Chaque switch a **8 ports PoE+** et un budget de **64 W**. Une RLC-810A consomme environ 5 W, une RLC-811A environ 7 W.
- La liste caméra → port est dans le `.env` du mini PC (`SWITCH_PORTS` pour le switch 1, `SWITCH2_PORTS` pour le switch 2). Une caméra branchée sur un port qui n'est pas listé apparaît **sans mesure** et ne se pilote pas.
- Le second switch parle en HTTPS avec un certificat à lui : House API vérifie son **empreinte** avant d'envoyer le compte (`SWITCH2_FINGERPRINT`), pour ne jamais parler à un faux switch.

## Ce qu'il faut savoir sur le switch

- Il n'a pas d'API officielle : House API imite sa page web (firmware 1.0.1). Une mise à jour du firmware peut casser la commande.
- Il n'accepte qu'**une session à la fois** : si tu ouvres sa page web, déconnecte-toi proprement (Logout), sinon la WebApp peut échouer.
- Après un refus de connexion, House API attend **1 minute** avant de réessayer (le switch pourrait verrouiller le compte).
- À la main : page web du switch, menu **PoE > PoE Config**, colonne PoE Status du port.

## La consommation

House Sync lit la puissance de chaque port (en watts) et l'additionne dans l'onglet [Machine](../../4-applications/house-sync/sync-machine/README.md), branche « Caméras ». Une caméra que House API ne lit pas encore est comptée à la puissance mesurée sur une caméra du même modèle : c'est une **estimation**, pas une mesure.

Câblage et brochage : [caméras et PoE](../../5-electronique/elec-poe/README.md).

---

Précédente : [Le zoom](../cameras-zoom/README.md) · Suivante : [Le scan des clips par Claude et les alertes](../cameras-claude/README.md)
