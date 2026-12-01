# Caméras, switchs PoE et câblage réseau

Toutes les caméras sont reliées par un seul câble réseau (RJ45) chacune : il porte les images et le courant (PoE, « Power over Ethernet »). Les câbles arrivent sur deux switchs PoE, reliés à la box, comme le mini PC.

## Ce qui est branché

{{schema:cablage-poe}}

- **Freebox** (`192.168.1.254`) : internet, Wi-Fi, VPN. Le mini PC et les deux switchs y sont branchés en RJ45.
- **Mini PC** (ACEMAGIC K1, `mini.local`) : la pile de la maison (enregistreur, House Sync, House API). Il lit les caméras par le réseau et commande le PoE des switchs.
- **Switch PoE 1** : TP-Link ES208GP, `192.168.1.33`, 8 ports dont les ports PoE alimentent les caméras.
- **Switch PoE 2** : même modèle, `192.168.1.143`, pour les quatre caméras suivantes.

## Les caméras et leurs ports

| Caméra | Modèle | Switch | Port |
|---|---|---|---|
| voliere-exterieur | Reolink RLC-810A | 1 | 3 |
| voliere-interieur | Reolink RLC-810A | 1 | 4 |
| salon-de-jardin | Reolink RLC-810A | 1 | 7 |
| voliere-toit | Reolink RLC-810A | 1 | 8 |
| potager | Reolink RLC-810A | 2 | dans `SWITCH2_PORTS` |
| pommier-inverse | Reolink RLC-810A | 2 | dans `SWITCH2_PORTS` |
| pommier | Reolink RLC-811A (zoom optique) | 2 | dans `SWITCH2_PORTS` |
| portail | Reolink RLC-811A (zoom optique) | 2 | dans `SWITCH2_PORTS` |

Les ports du switch 1 sont ceux de la configuration par défaut (`SWITCH_PORTS`). Ceux du switch 2 se règlent dans la configuration du mini PC (`SWITCH2_PORTS`, sous la forme `caméra:port`) : la page [Caméras et PoE](#cameras-poe) les montre. Si une caméra change de port, il faut changer ce réglage aussi, sinon la WebApp coupe le mauvais port.

## L’alimentation

- Chaque switch a son bloc secteur ; il fournit jusqu’à **64 W** au total pour ses ports PoE, et jusqu’à 30 W par port (classe 4).
- Une RLC-810A ou une RLC-811A ne demande qu’une partie de cela : la page de chaque switch (PoE Config) affiche en direct la puissance, le courant et la tension de chaque port, et la WebApp les reprend.
- **Couper le PoE d’un port éteint la caméra** ; l’enregistreur réessaie tout seul jusqu’au retour du courant. C’est le bouton de la [page d’une caméra](#webapp-camera).

## Le montage

1. Un câble RJ45 de la box vers un port du switch, un autre vers le mini PC.
2. Chaque caméra sur un port PoE du switch, avec un seul câble RJ45 (pas de bloc secteur à la caméra).
3. Réserve l’adresse de chaque caméra dans la Freebox (bail DHCP statique) : le mini PC les trouve par leur adresse.
4. Note le port de chaque caméra dans la configuration (`SWITCH_PORTS` ou `SWITCH2_PORTS`), puis redéploie l’API.
5. Vérifie dans la WebApp que la caméra est alimentée et que son direct démarre.

## Le pilotage par House

- House API ouvre la page web du switch avec son **compte admin** (le mot de passe est dans la configuration du mini PC, jamais dans le dépôt) et active ou coupe le PoE d’un port.
- Pas d’API officielle : l’API imite la page web du firmware 1.0.1 des switchs. Une mise à jour du firmware du switch peut casser cette commande.
- Le switch 2 parle en HTTPS avec un certificat auto-signé : House vérifie son empreinte (`SWITCH2_FINGERPRINT`) avant d’envoyer quoi que ce soit.
- Après un refus de connexion, House attend 1 minute avant de réessayer, pour que le switch ne verrouille pas le compte. Le switch refuse aussi les connexions quand trop de sessions s’empilent : jamais deux programmes en même temps sur sa page.
- Une caméra connue mais branchée sur aucun port réglé s’affiche sans mesure : seul son flux dit si elle marche, et elle ne se pilote pas.

## Pièges

- **PoE Auto Recovery** (page PoE du switch) : si on l’active, l’adresse à surveiller doit être exactement celle de la caméra du port, sinon le switch la redémarre sans fin.
- Une caméra qui ne démarre pas sur un long câble : essaie d’abord un autre câble (c’est arrivé avec la deuxième caméra).
- Au premier branchement, une Reolink n’ouvre que peu de services réseau : il faut la régler (compte, flux) avant que l’enregistreur la voie ; voir [Réglages des caméras](#cameras-reglages).
- Plan d’ensemble du réseau et des adresses : [Réseau et adresses](#reseau).
